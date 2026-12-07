#!/usr/bin/env python3
"""Fortloom CLI: MILAN's agentic AI in your terminal. https://milanlife.in/developers"""
import getpass, json, os, sys, webbrowser
import urllib.error, urllib.request

VERSION = "1.0.0"
SITE = os.environ.get("FORTLOOM_SITE", "https://milanlife.in").rstrip("/")
API = SITE + "/api/fortloom/v1"
CFG = os.path.join(os.path.expanduser("~"), ".fortloom")
KEYF = os.path.join(CFG, "key")
TTY = sys.stdout.isatty()
DIM, VIO, CYN, RED, GRN, BLD = "2", "38;5;141", "36", "31", "32", "1"


def col(code, s):
    return "\033[" + code + "m" + s + "\033[0m" if TTY else s


def load_key():
    k = os.environ.get("FORTLOOM_API_KEY", "").strip()
    if k:
        return k
    try:
        with open(KEYF) as f:
            return f.read().strip()
    except OSError:
        return ""


def save_key(k):
    os.makedirs(CFG, exist_ok=True)
    fd = os.open(KEYF, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(k)


def forget_key():
    try:
        os.remove(KEYF)
    except OSError:
        pass
    print("Logged out.")


def call(method, path, key, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    rq = urllib.request.Request(API + path, data=data, method=method, headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json",
        "Accept": "application/x-ndjson, application/json", "User-Agent": "fortloom-cli/" + VERSION})
    return urllib.request.urlopen(rq, timeout=200)


def err_text(e):
    try:
        j = json.loads(e.read().decode("utf-8", "replace"))
        x = j.get("error")
        return x.get("message") if isinstance(x, dict) else str(x or e)
    except Exception:
        return str(e)


def balance(key):
    with call("GET", "/balance", key) as r:
        return json.loads(r.read().decode("utf-8")).get("balance")


def login():
    url = SITE + "/developers#access"
    print(col(BLD, "Fortloom login"))
    print("Opening " + col(CYN, url))
    print(col(DIM, "Sign in with your MILAN account, create or copy your API key, then paste it here."))
    try:
        webbrowser.open(url)
    except Exception:
        pass
    for _ in range(3):
        try:
            k = getpass.getpass("Paste your Fortloom API key (hidden): ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return ""
        if not k.startswith("fl_live_"):
            print(col(RED, "That is not a Fortloom key. Keys start with fl_live_"))
            continue
        try:
            b = balance(k)
        except urllib.error.HTTPError as e:
            print(col(RED, err_text(e)))
            continue
        except Exception as e:
            print(col(RED, "Could not reach Fortloom: " + str(e)))
            return ""
        save_key(k)
        print(col(GRN, "Logged in. Credits: " + str(b)) + col(DIM, "  (saved in " + KEYF + ")"))
        return k
    return ""


def clear_line():
    if TTY:
        sys.stdout.write("\r\033[K")


def ask(key, history):
    try:
        r = call("POST", "/chat", key, {"messages": history[-8:], "stream": True})
    except urllib.error.HTTPError as e:
        print(col(RED, err_text(e)))
        return None
    except Exception as e:
        print(col(RED, "Network error: " + str(e)))
        return None
    out, shown, credits = [], False, None
    try:
        with r:
            for raw in r:
                line = raw.decode("utf-8", "replace").strip()
                if not line:
                    continue
                try:
                    ev = json.loads(line)
                except ValueError:
                    continue
                t = ev.get("type")
                if t == "status" and not out:
                    msg = ev.get("text") or ev.get("message") or ""
                    if msg and TTY:
                        clear_line()
                        sys.stdout.write(col(DIM, "  ... " + msg))
                        sys.stdout.flush()
                        shown = True
                elif t == "delta":
                    txt = ev.get("text") or ev.get("delta") or ""
                    if not out:
                        if shown:
                            clear_line()
                        sys.stdout.write(col(VIO, "fortloom") + "  ")
                    out.append(txt)
                    sys.stdout.write(txt)
                    sys.stdout.flush()
                elif t == "done":
                    u = ev.get("usage") if isinstance(ev.get("usage"), dict) else ev
                    credits = u.get("credits")
                    full = ev.get("text") or ev.get("answer")
                    if not out and full:
                        if shown:
                            clear_line()
                        sys.stdout.write(col(VIO, "fortloom") + "  " + full)
                        out.append(full)
                elif t == "error":
                    x = ev.get("error")
                    clear_line()
                    print(col(RED, x.get("message") if isinstance(x, dict) else str(x or ev.get("message") or "error")))
                    return None
    except KeyboardInterrupt:
        print(col(DIM, "\n  (stopped)"))
        return "".join(out) or None
    if shown and not out:
        clear_line()
    print()
    if credits is not None:
        print(col(DIM, "  " + str(credits) + " credit(s) used"))
    return "".join(out)


HELP = """Fortloom CLI %s
  fortloom              start a chat
  fortloom "question"   ask once and exit
  fortloom login        sign in again with a new API key
  fortloom logout       remove the saved key
  fortloom balance      show your credits
Inside a chat: /balance  /clear  /login  /logout  /help  /exit""" % VERSION


def main():
    a = sys.argv[1:]
    cmd = a[0] if a else ""
    if cmd in ("-v", "--version"):
        print("fortloom " + VERSION)
        return
    if cmd in ("-h", "--help", "help"):
        print(HELP)
        return
    if cmd == "login":
        login()
        return
    if cmd == "logout":
        forget_key()
        return
    key = load_key() or login()
    if not key:
        sys.exit(1)
    if cmd == "balance":
        try:
            print("Credits: " + str(balance(key)))
        except urllib.error.HTTPError as e:
            print(col(RED, err_text(e)))
        return
    if a:
        r = ask(key, [{"role": "user", "content": " ".join(a)}])
        sys.exit(0 if r is not None else 1)
    print(col(VIO, "Fortloom") + col(DIM, "  MILAN's agentic AI  |  /help for commands  |  /exit to quit"))
    hist = []
    while True:
        try:
            q = input(col(CYN, "you") + "  ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not q:
            continue
        if q in ("/exit", "/quit", "exit", "quit"):
            break
        if q == "/help":
            print(HELP)
            continue
        if q == "/clear":
            hist = []
            print(col(DIM, "  new conversation"))
            continue
        if q == "/balance":
            try:
                print(col(DIM, "  credits: " + str(balance(key))))
            except Exception as e:
                print(col(RED, str(e)))
            continue
        if q == "/login":
            key = login() or key
            continue
        if q == "/logout":
            forget_key()
            break
        hist.append({"role": "user", "content": q})
        ans = ask(key, hist)
        if not ans:
            hist.pop()
            continue
        hist.append({"role": "assistant", "content": ans})
        hist = hist[-8:]


if __name__ == "__main__":
    main()
