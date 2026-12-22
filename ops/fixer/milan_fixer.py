#!/usr/bin/env python3
"""milan-fixer, layer 1: reads every line of MILAN's code and the recent server logs and lists
red marks (JS syntax errors, broken JSON, HTML structure errors, CSS brace errors, backend
crashes, 5xx responses). Read-only: it changes nothing and calls no AI."""
import os, re, json, subprocess, hashlib, argparse, time
from html.parser import HTMLParser
from datetime import datetime, timezone, timedelta

ROOT = os.path.expanduser("~/MILAN")
HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, "state")
SCOPE = ("backend/", "frontend/", "android/")
SKIP = re.compile(r"(^|/)(node_modules|vendor|build|dist|\.gradle|\.idea)/|\.min\.(js|css)$")
CONTAINERS = {"div", "section", "main", "header", "footer", "nav", "article", "aside", "form",
              "ul", "ol", "table", "button", "select", "textarea", "label"}
CODE_KINDS = ("js", "json", "html", "css")

def clean(s):
    s = " ".join(str(s).split())
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "[email]", s)
    s = re.sub(r"[A-Za-z0-9_\-+=]{28,}", "[hidden]", s)
    return s[:300]

def finding(kind, file, line, msg, sev="error", count=1):
    msg = clean(msg)
    key = "%s|%s|%s" % (kind, file, re.sub(r"\d+", "#", msg)[:160])
    return {"kind": kind, "file": file, "line": int(line or 0), "msg": msg, "sev": sev,
            "count": count, "fp": hashlib.sha1(key.encode()).hexdigest()[:12]}

def tracked():
    out = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"], capture_output=True, text=True, check=True).stdout
    return sorted(f for f in out.split("\0") if f.startswith(SCOPE) and not SKIP.search(f)
                  and os.path.isfile(os.path.join(ROOT, f)))

def read(f):
    with open(os.path.join(ROOT, f), encoding="utf-8", errors="replace") as h:
        return h.read()

def sh(cmd, timeout=90):
    try:
        return subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=timeout).stdout
    except subprocess.TimeoutExpired:
        return ""

class Page(HTMLParser):
    def __init__(self, name):
        HTMLParser.__init__(self, convert_charrefs=False)
        self.name, self.stack, self.issues, self.scripts, self.cur = name, [], [], [], None
    def handle_starttag(self, tag, attrs):
        line = self.getpos()[0]
        if tag == "script":
            a = dict((k, v or "") for k, v in attrs)
            text = self.get_starttag_text() or ""
            self.cur = {"type": a.get("type", "").lower().strip(), "src": a.get("src", ""),
                        "line": line + text.count("\n"), "code": []}
        elif tag in CONTAINERS:
            self.stack.append((tag, line))
    def handle_startendtag(self, tag, attrs):
        pass
    def handle_data(self, data):
        if self.cur is not None:
            self.cur["code"].append(data)
    def handle_endtag(self, tag):
        line = self.getpos()[0]
        if tag == "script":
            if self.cur is not None:
                self.cur["code"] = "".join(self.cur["code"])
                self.scripts.append(self.cur)
            self.cur = None
            return
        if tag not in CONTAINERS:
            return
        if not any(t == tag for t, _ in self.stack):
            self.issues.append(finding("html", self.name, line, "closing </%s> has no matching opening tag" % tag))
            return
        while self.stack:
            t, l = self.stack.pop()
            if t == tag:
                break
            self.issues.append(finding("html", self.name, l, "<%s> opened here is never closed (cut off by </%s> at line %d)" % (t, tag, line)))
    def close_all(self):
        for t, l in self.stack:
            self.issues.append(finding("html", self.name, l, "<%s> opened here is never closed" % t))

def css_check(name, text):
    out, opens, i, n, line = [], [], 0, len(text), 1
    while i < n:
        c = text[i]
        if c == "\n":
            line += 1
        elif c == "/" and text.startswith("/*", i):
            j = text.find("*/", i + 2)
            if j < 0:
                out.append(finding("css", name, line, "comment /* is never closed"))
                break
            line += text.count("\n", i, j)
            i = j + 2
            continue
        elif c in "\"'":
            j = i + 1
            while j < n and text[j] != c and text[j] != "\n":
                j += 2 if text[j] == "\\" else 1
            i = j if (j < n and text[j] == "\n") else j + 1
            continue
        elif c == "{":
            opens.append(line)
        elif c == "}":
            if opens:
                opens.pop()
            else:
                out.append(finding("css", name, line, "extra closing brace } with no matching {"))
        i += 1
    for l in opens[-3:]:
        out.append(finding("css", name, l, "{ opened here is never closed"))
    return out

def json_check(name, text, offset=0):
    try:
        json.loads(text)
        return []
    except ValueError as e:
        return [finding("json", name, offset + getattr(e, "lineno", 1), "invalid JSON: %s" % getattr(e, "msg", str(e)))]

def js_check(items):
    if not items:
        return []
    r = subprocess.run(["node", os.path.join(HERE, "jscheck.js")], input=json.dumps(items),
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        raise RuntimeError("jscheck failed: " + r.stderr[-300:])
    return [finding("js", e["file"], e["line"], e["msg"]) for e in json.loads(r.stdout or "[]")]

def backend_logs(hours):
    lines = sh("sudo -n journalctl -u milan --since '-%dh' -o cat --no-pager 2>/dev/null | tail -n 20000" % hours).splitlines()
    err = re.compile(r"\b(TypeError|ReferenceError|SyntaxError|RangeError|Unhandled|uncaught|ER_[A-Z_]+|ECONNREFUSED|ETIMEDOUT|EADDRINUSE|FATAL)\b|Error:", re.I)
    loc = re.compile(re.escape(ROOT) + r"/((?:backend|frontend)/[^:)\s]+):(\d+)")
    groups = {}
    for i, l in enumerate(lines):
        if not err.search(l) or l.lstrip().startswith("at "):
            continue
        file, ln = "", 0
        for nxt in [l] + lines[i + 1:i + 8]:
            m = loc.search(nxt)
            if m:
                file, ln = m.group(1), int(m.group(2))
                break
        key = (file, re.sub(r"\d+", "#", l.strip())[:140])
        g = groups.setdefault(key, [file, ln, l.strip(), 0])
        g[3] += 1
    return [finding("backend-log", f, ln, msg, count=c) for f, ln, msg, c in groups.values()], len(lines)

MON = dict((m, i) for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1))

def nginx_5xx(hours):
    txt = sh("sudo -n tail -n 300000 /var/log/nginx/access.log 2>/dev/null").splitlines()
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    rx = re.compile(r'\[(\d{2})/(\w{3})/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})\] "(\w+) (\S+)[^"]*" (\d{3})')
    groups = {}
    for l in txt:
        m = rx.search(l)
        if not m or int(m.group(12)) < 500:
            continue
        off = timedelta(hours=int(m.group(8)), minutes=int(m.group(9)))
        tz = timezone(off if m.group(7) == "+" else -off)
        t = datetime(int(m.group(3)), MON.get(m.group(2), 1), int(m.group(1)), int(m.group(4)), int(m.group(5)), int(m.group(6)), tzinfo=tz)
        if t < since:
            continue
        k = (int(m.group(12)), m.group(11).split("?")[0][:120])
        groups[k] = groups.get(k, 0) + 1
    out = [finding("http-5xx", "", 0, "HTTP %d on %s" % (st, p), count=c) for (st, p), c in groups.items()]
    return out, len(txt)

def scan(hours):
    t0 = time.time()
    found, js, counts, lines, nfiles = [], [], {}, 0, 0
    for f in tracked():
        ext = f.rsplit(".", 1)[-1].lower() if "." in f.rsplit("/", 1)[-1] else ""
        if ext not in ("js", "mjs", "cjs", "html", "htm", "css", "json", "kt", "kts", "xml", "py"):
            continue
        text = read(f)
        if text.startswith("\ufeff"):
            text = text[1:]
        nfiles += 1
        lines += text.count("\n") + 1
        counts[ext] = counts.get(ext, 0) + 1
        if ext in ("js", "mjs", "cjs"):
            code = ("//" + text[2:]) if text.startswith("#!") else text
            mod = ext == "mjs" or bool(re.search(r"^\s*(import\s+[\w{*'\"]|export\s)", code, re.M))
            js.append({"file": f, "code": code, "offset": 0, "mode": "module" if mod else "file"})
        elif ext in ("html", "htm"):
            p = Page(f)
            try:
                p.feed(text)
                p.close()
            except Exception as e:
                found.append(finding("html", f, 0, "HTML could not be parsed: %s" % e))
            p.close_all()
            found += p.issues
            for s in p.scripts:
                if s["src"] or not s["code"].strip():
                    continue
                ty = s["type"]
                if ty in ("application/ld+json", "application/json", "importmap"):
                    found += json_check(f, s["code"], s["line"] - 1)
                elif ty in ("", "text/javascript", "application/javascript", "module"):
                    js.append({"file": f, "code": s["code"], "offset": s["line"] - 1,
                               "mode": "module" if ty == "module" else "script"})
        elif ext == "css":
            found += css_check(f, text)
        elif ext == "json":
            found += json_check(f, text)
    found += js_check(js)
    secs = time.time() - t0
    blog, nb = backend_logs(hours)
    hlog, nh = nginx_5xx(hours)
    found += blog + hlog
    os.makedirs(STATE, exist_ok=True)
    with open(os.path.join(STATE, "last_scan.json"), "w") as h:
        json.dump({"at": int(time.time()), "hours": hours, "files": nfiles, "lines": lines, "findings": found}, h, indent=1)
    print("READ: %d files, %d lines in %.1fs (%s)" % (nfiles, lines, secs, ", ".join("%s %d" % kv for kv in sorted(counts.items()))))
    print("CHECKED: %d JavaScript blocks; Kotlin is checked by the Android build in the next step" % len(js))
    print("LOGS: %d backend log lines, %d nginx lines (last %dh)" % (nb, nh, hours))
    kinds = {}
    for x in found:
        kinds[x["kind"]] = kinds.get(x["kind"], 0) + 1
    print("RED MARKS: %d  (%s)" % (len(found), ", ".join("%s %d" % kv for kv in sorted(kinds.items())) or "none"))
    order = sorted(found, key=lambda x: (x["kind"] not in CODE_KINDS, -x["count"], x["file"], x["line"]))
    for x in order[:25]:
        where = ("%s:%d" % (x["file"], x["line"])) if x["file"] else "-"
        print("  [%s] %s  %s%s" % (x["kind"], where, x["msg"][:150], ("  (x%d)" % x["count"]) if x["count"] > 1 else ""))
    if len(order) > 25:
        print("  ... %d more in ops/fixer/state/last_scan.json" % (len(order) - 25))

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="milan-fixer")
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("scan")
    s.add_argument("--hours", type=int, default=1)
    a = ap.parse_args()
    if a.cmd == "scan":
        scan(a.hours)
    else:
        ap.print_help()
