#!/usr/bin/env python3
"""milan-fixer: MILAN Life's code repair agent.
Layer 1 (scan): reads every line of MILAN's code and the recent server logs and lists red marks.
Layer 2 (fix): sends one real red mark to DeepSeek V3.2 on Amazon Bedrock, applies the smallest
edit, and keeps it only if the error is gone and no new error appears. Features are never added.
A hard daily budget stops all model calls once it is reached."""
import os, re, json, subprocess, hashlib, argparse, time, tempfile, shutil, difflib, base64, urllib.request, urllib.error, urllib.parse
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
READ_EXT = ("js", "mjs", "cjs", "html", "htm", "css", "json", "kt", "kts", "xml", "py")
CHECK_EXT = ("js", "mjs", "cjs", "html", "htm", "css", "json")
TRANSIENT = re.compile(r"ECONNREFUSED|ETIMEDOUT|ECONNRESET|EAI_AGAIN|socket hang up", re.I)
MODEL, REGION = "deepseek.v3.2", "ap-southeast-2"
PRICE_IN, PRICE_OUT = 0.6386, 1.9055   # USD per 1M tokens, DeepSeek V3.2 on Bedrock, Sydney
DAILY_USD = float(os.environ.get("MILAN_FIXER_DAILY_USD", "0.50"))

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

def ext_of(f):
    b = f.rsplit("/", 1)[-1]
    return b.rsplit(".", 1)[-1].lower() if "." in b else ""

def tracked(root=ROOT):
    out = subprocess.run(["git", "-C", root, "ls-files", "-z"], capture_output=True, text=True, check=True).stdout
    return sorted(f for f in out.split("\0") if f.startswith(SCOPE) and not SKIP.search(f)
                  and os.path.isfile(os.path.join(root, f)))

def read(root, f):
    with open(os.path.join(root, f), encoding="utf-8", errors="replace") as h:
        t = h.read()
    return t[1:] if t.startswith("\ufeff") else t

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

def code_findings(root, files):
    found, js = [], []
    for f in files:
        ext = ext_of(f)
        if ext not in CHECK_EXT:
            continue
        text = read(root, f)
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
    return found + js_check(js)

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
    out, quiet = [], 0
    for f, ln, msg, c in groups.values():
        if TRANSIENT.search(msg) and c < 3:
            quiet += 1
            continue
        out.append(finding("backend-log", f, ln, msg, count=c))
    return out, len(lines), quiet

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
    return [finding("http-5xx", "", 0, "HTTP %d on %s" % (st, p), count=c) for (st, p), c in groups.items()], len(txt)

def scan(hours):
    t0 = time.time()
    files = [f for f in tracked() if ext_of(f) in READ_EXT]
    counts, lines = {}, 0
    for f in files:
        lines += read(ROOT, f).count("\n") + 1
        counts[ext_of(f)] = counts.get(ext_of(f), 0) + 1
    found = code_findings(ROOT, files)
    secs = time.time() - t0
    blog, nb, quiet = backend_logs(hours)
    hlog, nh = nginx_5xx(hours)
    found += blog + hlog
    os.makedirs(STATE, exist_ok=True)
    with open(os.path.join(STATE, "last_scan.json"), "w") as h:
        json.dump({"at": int(time.time()), "hours": hours, "files": len(files), "lines": lines, "findings": found}, h, indent=1)
    print("READ: %d files, %d lines in %.1fs (%s)" % (len(files), lines, secs, ", ".join("%s %d" % kv for kv in sorted(counts.items()))))
    print("LOGS: %d backend log lines, %d nginx lines (last %dh); %d one-off connection blips ignored" % (nb, nh, hours, quiet))
    kinds = {}
    for x in found:
        kinds[x["kind"]] = kinds.get(x["kind"], 0) + 1
    print("RED MARKS: %d  (%s)" % (len(found), ", ".join("%s %d" % kv for kv in sorted(kinds.items())) or "none"))
    order = sorted(found, key=lambda x: (x["kind"] not in CODE_KINDS, -x["count"], x["file"], x["line"]))
    for x in order[:25]:
        where = ("%s:%d" % (x["file"], x["line"])) if x["file"] else "-"
        print("  [%s] %s  %s%s" % (x["kind"], where, x["msg"][:150], ("  (x%d)" % x["count"]) if x["count"] > 1 else ""))
    return found

# ---------------- layer 2: repair with DeepSeek ----------------

SYSTEM = """You are milan-fixer, a careful code repair agent for the MILAN Life codebase.
You fix exactly one reported error. Rules:
1. Change as little as possible. Fix only the reported error. Do not refactor, rename, reformat or add features.
2. Never add new scripts, external URLs, network calls, eval, innerHTML, dependencies, secrets or credentials.
3. The file is shown with line numbers like "   12| code". Line numbers are not part of the file.
4. Reply with JSON only, no other text:
{"explain": "one or two sentences: what was wrong and what you changed", "edits": [{"search": "exact text copied from the file without line numbers, unique in the file, at most 15 lines", "replace": "corrected text"}]}
5. If you are not confident the fix is correct and safe, reply {"explain": "why not", "edits": []}."""

RISKY = [r"<script\b", r"\beval\s*\(", r"new\s+Function\b", r"\.innerHTML\b", r"https?://", r"\bchild_process\b",
         r"process\.env\b", r"\brequire\s*\(", r"\bimport\s*\(", r"document\.write\b", r"\bfetch\s*\(", r"XMLHttpRequest"]

def budget():
    p = os.path.join(STATE, "budget.json")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        with open(p) as h:
            b = json.load(h)
    except Exception:
        b = {}
    if b.get("day") != today:
        b = {"day": today, "usd": 0.0, "calls": 0}
    return b, p

def spend(b, p, tin, tout):
    b["usd"] = round(b["usd"] + tin * PRICE_IN / 1e6 + tout * PRICE_OUT / 1e6, 6)
    b["calls"] += 1
    os.makedirs(STATE, exist_ok=True)
    with open(p, "w") as h:
        json.dump(b, h)

def ask_model(system, user, max_tokens=2000):
    b, p = budget()
    if b["usd"] >= DAILY_USD:
        raise RuntimeError("daily budget reached ($%.4f of $%.2f), no model call made" % (b["usd"], DAILY_USD))
    req = {"modelId": MODEL, "system": [{"text": system}],
           "messages": [{"role": "user", "content": [{"text": user}]}],
           "inferenceConfig": {"maxTokens": max_tokens, "temperature": 0}}
    fd, rp = tempfile.mkstemp(suffix=".json")
    with os.fdopen(fd, "w") as h:
        json.dump(req, h)
    try:
        r = subprocess.run(["aws", "bedrock-runtime", "converse", "--region", REGION, "--cli-input-json", "file://" + rp,
                            "--cli-read-timeout", "120", "--output", "json"], capture_output=True, text=True, timeout=180)
    finally:
        os.unlink(rp)
    if r.returncode != 0:
        raise RuntimeError("model call failed: " + clean(r.stderr)[-200:])
    d = json.loads(r.stdout)
    u = d.get("usage", {})
    spend(b, p, u.get("inputTokens", 0), u.get("outputTokens", 0))
    parts = d.get("output", {}).get("message", {}).get("content", [])
    return "".join(x.get("text", "") for x in parts if isinstance(x, dict) and "text" in x)

def parse_json(reply):
    t = reply.strip()
    a, z = t.find("{"), t.rfind("}")
    if a < 0 or z < a:
        raise ValueError("model did not reply with JSON")
    d = json.loads(t[a:z + 1])
    if not isinstance(d, dict):
        raise ValueError("model reply is not a JSON object")
    return d

def excerpt(text, line, radius=80):
    L = text.split("\n")
    if len(L) <= 400:
        a, z = 0, len(L)
    else:
        a, z = max(0, line - 1 - radius), min(len(L), line - 1 + radius)
    return "\n".join("%5d| %s" % (i + 1, L[i]) for i in range(a, z)), a + 1, z

def apply_edits(text, edits):
    if not isinstance(edits, list) or not edits or len(edits) > 3:
        raise ValueError("expected 1 to 3 edits")
    changed = 0
    for e in edits:
        if not isinstance(e, dict):
            raise ValueError("edit is not an object")
        s, r = str(e.get("search", "")), str(e.get("replace", ""))
        if not s:
            raise ValueError("empty search text")
        n = text.count(s)
        if n != 1:
            raise ValueError("search text was found %d times in the file, it must be found exactly once" % n)
        for rx in RISKY:
            if len(re.findall(rx, r)) > len(re.findall(rx, s)):
                raise ValueError("the edit adds risky code (%s), which is not allowed" % rx)
        changed += max(s.count("\n"), r.count("\n")) + 1
        text = text.replace(s, r, 1)
    if changed > 40:
        raise ValueError("the edit is too large (%d lines), keep it under 40" % changed)
    return text

def fix_one(root, f, tries=2):
    rel = f["file"]
    path = os.path.join(root, rel)
    with open(path, encoding="utf-8") as h:
        orig = h.read()
    before = set(x["fp"] for x in code_findings(root, [rel]))
    ex, a, z = excerpt(orig, f["line"] or 1)
    user = "Reported error (%s) in %s at line %d:\n%s\n\nFile %s, lines %d-%d:\n%s" % (
        f["kind"], rel, f["line"], f["msg"], rel, a, z, ex)
    note = ""
    for t in range(1, tries + 1):
        reply = ask_model(SYSTEM, user + note)
        try:
            d = parse_json(reply)
            if not d.get("edits"):
                return {"ok": False, "tries": t, "reason": "model declined: " + clean(d.get("explain", ""))[:200]}
            new = apply_edits(orig, d["edits"])
            with open(path, "w", encoding="utf-8") as h:
                h.write(new)
            after = code_findings(root, [rel])
            if any(x["fp"] == f["fp"] for x in after):
                raise ValueError("the reported error is still there after your edit")
            extra = [x for x in after if x["fp"] not in before]
            if extra:
                raise ValueError("your edit created a new error: " + extra[0]["msg"][:150])
            diff = "".join(difflib.unified_diff(orig.splitlines(True), new.splitlines(True), "a/" + rel, "b/" + rel, n=2))
            return {"ok": True, "tries": t, "explain": clean(d.get("explain", ""))[:300], "diff": diff}
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            with open(path, "w", encoding="utf-8") as h:
                h.write(orig)
            note = "\n\nYour previous answer was rejected: %s. Try again and follow the rules exactly." % e
            last = str(e)
    return {"ok": False, "tries": tries, "reason": "rejected after %d tries: %s" % (tries, last)}

SAMPLE = """// milan-fixer selftest sample (temporary, never part of MILAN)
function countActive(list) {
  const total = list.filter(function (x) { return x.active; }).length;
  if (total > 0 {
    console.log("active: " + total);
  }
  return total;
}
module.exports = { countActive };
"""

def selftest():
    wt = tempfile.mkdtemp(prefix="milan-fixer-selftest-")
    try:
        rel = "frontend/assets/js/fixer-selftest.js"
        os.makedirs(os.path.join(wt, os.path.dirname(rel)))
        with open(os.path.join(wt, rel), "w") as h:
            h.write(SAMPLE)
        found = code_findings(wt, [rel])
        if not found:
            print("SELFTEST STOP: the scanner did not see the planted bug")
            return 1
        f = found[0]
        print("PLANTED BUG FOUND: [%s] %s:%d  %s" % (f["kind"], f["file"], f["line"], f["msg"]))
        try:
            res = fix_one(wt, f)
        except RuntimeError as e:
            res = {"ok": False, "tries": 0, "reason": str(e)}
        b, _ = budget()
        if res["ok"]:
            print("FIXED BY DEEPSEEK in %d try: %s" % (res["tries"], res["explain"]))
            print(res["diff"].rstrip())
            print("RECHECK: the error is gone and no new error appeared")
            print("SELFTEST PASSED")
        else:
            print("SELFTEST FAILED: " + res["reason"])
        print("COST TODAY: $%.4f of $%.2f daily limit (%d model calls)" % (b["usd"], DAILY_USD, b["calls"]))
        return 0 if res["ok"] else 1
    finally:
        shutil.rmtree(wt, ignore_errors=True)

# ---------------- layer 3: pull requests on GitHub ----------------

CFG = os.path.expanduser("~/.config/milan-fixer")
MAX_PRS = 2
SEEN_DAYS = 7

def gh_env():
    d = {}
    with open(os.path.join(CFG, "app.env")) as h:
        for l in h:
            if "=" in l:
                k, v = l.strip().split("=", 1)
                d[k] = v
    return d

def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def gh_api(method, path, body=None, token=None, auth=None):
    req = urllib.request.Request("https://api.github.com" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    req.add_header("User-Agent", "milan-fixer")
    req.add_header("Authorization", auth or ("token " + token))
    if body is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            t = r.read().decode()
            return json.loads(t) if t.strip() else {}
    except urllib.error.HTTPError as e:
        raise RuntimeError("GitHub %s %s failed: %d %s" % (method, path.split("?")[0], e.code, clean(e.read().decode("utf-8", "replace"))[:200]))

def gh_token():
    e = gh_env()
    now = int(time.time())
    h = b64u(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    p = b64u(json.dumps({"iat": now - 60, "exp": now + 540, "iss": e["APP_ID"]}).encode())
    sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", os.path.join(CFG, "app.pem")],
                         input=(h + "." + p).encode(), capture_output=True, check=True).stdout
    d = gh_api("POST", "/app/installations/%s/access_tokens" % e["INSTALLATION_ID"], auth="Bearer " + h + "." + p + "." + b64u(sig))
    return d["token"], e["REPO"]

def seen_load():
    try:
        with open(os.path.join(STATE, "seen.json")) as h:
            return json.load(h)
    except Exception:
        return {}

def seen_save(s):
    os.makedirs(STATE, exist_ok=True)
    with open(os.path.join(STATE, "seen.json"), "w") as h:
        json.dump(s, h, indent=1)

def open_pr(tok, repo, f, rel, new_text, res, base_sha, draft=False, title=None):
    branch = "agent/fix-%s" % f["fp"]
    gh_api("POST", "/repos/%s/git/refs" % repo, {"ref": "refs/heads/" + branch, "sha": base_sha}, token=tok)
    body = {"message": "milan-fixer: fix %s error in %s" % (f["kind"], rel), "branch": branch,
            "content": base64.b64encode(new_text.encode("utf-8")).decode()}
    try:
        cur = gh_api("GET", "/repos/%s/contents/%s?ref=%s" % (repo, urllib.parse.quote(rel), urllib.parse.quote(branch, safe="")), token=tok)
        body["sha"] = cur["sha"]
    except RuntimeError as e:
        if " 404 " not in str(e):
            raise
    gh_api("PUT", "/repos/%s/contents/%s" % (repo, urllib.parse.quote(rel)), body, token=tok)
    where = ("%s:%d" % (rel, f["line"])) if f["line"] else rel
    src = ("server log, seen %d times" % f["count"]) if f["kind"] == "backend-log" else "code scan"
    text = "\n".join([
        "**What was wrong**", "", "`[%s] %s` %s (found by %s)" % (f["kind"], where, f["msg"], src), "",
        "**What changed**", "", res["explain"], "", "```diff", res["diff"].rstrip(), "```", "",
        "**Checks passed before this PR was opened**", "",
        "- The reported error is gone when the file is checked again",
        "- No new error appeared in the file",
        "- No risky code was added (scripts, external URLs, eval, innerHTML, network calls, env access)",
        "- Only the lines needed for this fix were changed", "",
        "Opened by milan-fixer. It only fixes errors, never adds features, and cannot merge on its own. Approve to merge, or close to reject."])
    return gh_api("POST", "/repos/%s/pulls" % repo, {"title": title or ("Fix %s error in %s" % (f["kind"], rel.rsplit("/", 1)[-1])),
                  "head": branch, "base": "main", "body": text, "draft": draft}, token=tok)

def enable_automerge(tok, pr):
    q = {"query": "mutation($id:ID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:SQUASH}){clientMutationId}}",
         "variables": {"id": pr["node_id"]}}
    d = gh_api("POST", "/graphql", q, token=tok)
    if d.get("errors"):
        raise RuntimeError(clean(d["errors"][0].get("message", ""))[:200])

def eligible(found):
    out = []
    for x in found:
        if not x["file"] or not x["file"].startswith(SCOPE) or ext_of(x["file"]) not in CHECK_EXT:
            continue
        if x["kind"] in CODE_KINDS or (x["kind"] == "backend-log" and x["count"] >= 3 and x["line"] > 0):
            out.append(x)
    return out

def run(hours, max_prs=MAX_PRS):
    found = scan(hours)
    seen, now = seen_load(), int(time.time())
    todo = [x for x in eligible(found) if now - seen.get(x["fp"], {}).get("at", 0) > SEEN_DAYS * 86400]
    if not todo:
        print("NOTHING TO FIX: no new red marks that need a code change")
        return 0
    tok, repo = gh_token()
    base = gh_api("GET", "/repos/%s/git/ref/heads/main" % repo, token=tok)["object"]["sha"]
    head = subprocess.run(["git", "-C", ROOT, "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    if base != head:
        print("WAIT: server code (%s) and GitHub main (%s) differ, no PR this hour" % (head[:7], base[:7]))
        return 0
    opened = 0
    for f in todo:
        if opened >= max_prs:
            break
        tmp = tempfile.mkdtemp(prefix="milan-fixer-run-")
        try:
            rel = f["file"]
            os.makedirs(os.path.join(tmp, os.path.dirname(rel)), exist_ok=True)
            shutil.copy2(os.path.join(ROOT, rel), os.path.join(tmp, rel))
            try:
                res = fix_one(tmp, f)
            except RuntimeError as e:
                print("STOPPED: " + str(e))
                break
            seen[f["fp"]] = {"at": now, "file": rel, "ok": res["ok"]}
            if not res["ok"]:
                print("NO PR for %s:%d, %s" % (rel, f["line"], res["reason"]))
                continue
            with open(os.path.join(tmp, rel), encoding="utf-8") as h:
                new = h.read()
            try:
                pr = open_pr(tok, repo, f, rel, new, res, base)
            except RuntimeError as e:
                print("PR FAILED for %s: %s" % (rel, str(e)[:160]))
                continue
            seen[f["fp"]]["pr"] = pr.get("number")
            try:
                enable_automerge(tok, pr)
                am = "merges itself after your approval"
            except RuntimeError as e:
                am = "auto-merge not enabled: %s" % str(e)[:80]
            print("PR OPENED #%s: %s (%s)" % (pr.get("number"), pr.get("html_url"), am))
            opened += 1
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
            seen_save(seen)
    b, _ = budget()
    print("COST TODAY: $%.4f of $%.2f (%d model calls)" % (b["usd"], DAILY_USD, b["calls"]))
    return 0

def prtest():
    tok, repo = gh_token()
    base = gh_api("GET", "/repos/%s/git/ref/heads/main" % repo, token=tok)["object"]["sha"]
    tmp = tempfile.mkdtemp(prefix="milan-fixer-prtest-")
    try:
        rel = "ops/fixer/selftest/sample.js"
        os.makedirs(os.path.join(tmp, os.path.dirname(rel)))
        with open(os.path.join(tmp, rel), "w") as h:
            h.write(SAMPLE)
        found = code_findings(tmp, [rel])
        if not found:
            print("PRTEST STOP: planted bug not seen")
            return 1
        res = fix_one(tmp, found[0])
        if not res["ok"]:
            print("PRTEST FAILED: " + res["reason"])
            return 1
        with open(os.path.join(tmp, rel), encoding="utf-8") as h:
            new = h.read()
        f = dict(found[0])
        f["fp"] = "selftest-" + time.strftime("%Y%m%d-%H%M%S")
        pr = open_pr(tok, repo, f, rel, new, res, base, draft=True, title="[selftest] milan-fixer pull request test, please close")
        print("TEST PR OPENED (draft, safe to close) #%s: %s" % (pr.get("number"), pr.get("html_url")))
        b, _ = budget()
        print("COST TODAY: $%.4f of $%.2f (%d model calls)" % (b["usd"], DAILY_USD, b["calls"]))
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

# ---------------- layer 4: deploy merged bot fixes, hourly entry ----------------

REMOTE = "https://github.com/Scrupulous-boy/MILAN.git"

def git(*a, **k):
    return subprocess.run(["git", "-C", ROOT] + list(a), capture_output=True, text=True, **k)

def site_ok():
    for _ in range(15):
        r = subprocess.run(["curl", "-sk", "-o", "/dev/null", "-w", "%{http_code}", "-m", "5", "--resolve",
                            "milanlife.in:443:127.0.0.1", "https://milanlife.in/robots.txt"], capture_output=True, text=True)
        if r.stdout.strip() == "200":
            return True
        time.sleep(2)
    return False

def deploy_merged():
    if git("diff", "--quiet").returncode or git("diff", "--cached", "--quiet").returncode:
        print("DEPLOY WAIT: server has uncommitted changes")
        return
    if git("fetch", "-q", REMOTE, "main", timeout=90).returncode:
        print("DEPLOY WAIT: could not fetch GitHub main")
        return
    head, new = git("rev-parse", "HEAD").stdout.strip(), git("rev-parse", "FETCH_HEAD").stdout.strip()
    if head == new:
        print("DEPLOY: server already matches GitHub main (%s)" % head[:7])
        return
    if git("merge-base", "--is-ancestor", head, new).returncode:
        print("DEPLOY WAIT: server has commits GitHub does not yet have; the normal sync handles that")
        return
    commits = git("rev-list", head + ".." + new).stdout.split()
    others = [c for c in commits if "milan-fixer" not in git("log", "-1", "--format=%an%n%B", c).stdout]
    if others:
        print("DEPLOY WAIT: %d new GitHub commit(s) were not made by milan-fixer; left for the normal sync" % len(others))
        return
    files = git("diff", "--name-only", head, new).stdout.split()
    if git("merge", "-q", "--ff-only", new).returncode:
        print("DEPLOY FAILED: fast-forward refused")
        return
    bad = [f for f in files if f.startswith("backend/") and f.endswith(".js")
           and subprocess.run(["node", "--check", os.path.join(ROOT, f)], capture_output=True).returncode]
    restart = any(f.startswith(("backend/", "frontend/")) for f in files)
    ok = not bad
    if ok and restart:
        subprocess.run(["sudo", "-n", "systemctl", "restart", "milan"], capture_output=True)
        ok = site_ok()
    if not ok:
        git("reset", "-q", "--hard", head)
        if restart:
            subprocess.run(["sudo", "-n", "systemctl", "restart", "milan"], capture_output=True)
            site_ok()
        print("DEPLOY ROLLED BACK: merged fix failed (%s); server is back on %s" % (", ".join(bad) or "site health check", head[:7]))
        return
    print("DEPLOYED %d merged bot fix(es): %s -> %s (%s)" % (len(commits), head[:7], new[:7], ", ".join(files)[:200]))

def hourly():
    print("== milan-fixer hourly run %s ==" % datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))
    try:
        deploy_merged()
    except Exception as e:
        print("DEPLOY ERROR: " + clean(e))
    return run(1)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="milan-fixer")
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("scan")
    s.add_argument("--hours", type=int, default=1)
    sub.add_parser("selftest")
    r = sub.add_parser("run")
    r.add_argument("--hours", type=int, default=1)
    r.add_argument("--max-prs", type=int, default=MAX_PRS)
    sub.add_parser("prtest")
    sub.add_parser("deploy")
    sub.add_parser("hourly")
    a = ap.parse_args()
    if a.cmd == "scan":
        scan(a.hours)
    elif a.cmd == "selftest":
        raise SystemExit(selftest())
    elif a.cmd == "run":
        raise SystemExit(run(a.hours, a.max_prs))
    elif a.cmd == "prtest":
        raise SystemExit(prtest())
    elif a.cmd == "deploy":
        deploy_merged()
    elif a.cmd == "hourly":
        raise SystemExit(hourly())
    else:
        ap.print_help()
