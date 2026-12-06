#!/usr/bin/env python3
"""MILAN next-page model: learn from nginx logs which page people open after each page
(a first-order Markov chain over real visits, bots excluded) and write the top next
pages to frontend/assets/next-pages.json, which milan-nav.js uses to prefetch them."""
import collections, glob, gzip, json, os, re

LOG_GLOB = "/var/log/nginx/access.log*"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "assets", "next-pages.json")
LINE = re.compile(r'"GET (\S+) HTTP/[^"]*" (\d{3}) \S+ "([^"]*)" "([^"]*)"')
BOT = re.compile(r"bot|crawl|spider|slurp|preview|monitor|curl|python|wget|headless|lighthouse", re.I)
SKIP = re.compile(r"^/(api|admin|logout|verify-email|assets|socket\.io|cdn-cgi)|\.(css|js|png|jpe?g|webp|svg|ico|json|xml|txt|woff2?|map|mp3)$", re.I)
SITE = re.compile(r"^https?://(?:www\.)?milanlife\.in(/[^\s]*)?$")


def norm(u):
    u = u.split("#")[0].split("?")[0]
    return re.sub(r"\.html$", "", u).rstrip("/") or "/"


def main():
    pairs = collections.defaultdict(collections.Counter)
    for f in glob.glob(LOG_GLOB):
        opener = gzip.open if f.endswith(".gz") else open
        try:
            with opener(f, "rt", errors="ignore") as fh:
                for line in fh:
                    m = LINE.search(line)
                    if not m:
                        continue
                    path, status, ref, ua = m.groups()
                    if status != "200" or BOT.search(ua) or SKIP.search(path.split("?")[0]):
                        continue
                    rm = SITE.match(ref)
                    if not rm:
                        continue
                    a, b = norm(rm.group(1) or "/"), norm(path)
                    if a != b and not SKIP.search(a):
                        pairs[a][b] += 1
        except OSError:
            continue
    model = {a: [b for b, n in c.most_common(3) if n >= 2] for a, c in pairs.items()}
    model = {a: v for a, v in sorted(model.items()) if v}
    tmp = OUT + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(model, fh, separators=(",", ":"))
    os.chmod(tmp, 0o644)
    os.replace(tmp, OUT)
    print("pages with learned next pages: %d | page-to-page moves seen: %d" % (len(model), sum(sum(c.values()) for c in pairs.values())))


if __name__ == "__main__":
    main()
