#!/usr/bin/env python3
"""Tell IndexNow search engines (Bing, Yandex and others) which MILAN pages changed.
  python3 backend/tools/indexnow.py              every URL in sitemap.xml and sitemap-cities.xml
  python3 backend/tools/indexnow.py URL [URL ...] only these URLs
Google does not use IndexNow; it reads the sitemaps through Search Console."""
import os, re, sys, json, glob, urllib.request, xml.etree.ElementTree as ET
SITE = 'https://milanlife.in'; HOST = 'milanlife.in'; NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
FRONT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'frontend'))
def key():
    for p in glob.glob(os.path.join(FRONT, '*.txt')):
        k = os.path.basename(p)[:-4]
        if re.fullmatch(r'[a-f0-9]{32}', k) and open(p, encoding='utf-8').read().strip() == k: return k
    sys.exit('no IndexNow key file in frontend/')
def sitemap_urls():
    out = []
    for sm in ('/sitemap.xml', '/sitemap-cities.xml'):
        with urllib.request.urlopen(urllib.request.Request(SITE + sm, headers={'User-Agent': 'MILAN-IndexNow'}), timeout=30) as r:
            out += [u.findtext(NS + 'loc').strip() for u in ET.fromstring(r.read()).findall(NS + 'url')]
    return list(dict.fromkeys(out))
urls = [u for u in sys.argv[1:] if u.startswith(SITE)] or sitemap_urls()
k = key()
body = json.dumps({'host': HOST, 'key': k, 'keyLocation': SITE + '/' + k + '.txt', 'urlList': urls[:10000]}).encode()
req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
try:
    with urllib.request.urlopen(req, timeout=30) as r: code = r.status
except urllib.error.HTTPError as e: code = e.code
why = {200: 'accepted', 202: 'accepted, key being verified', 400: 'bad request', 403: 'key not valid', 422: 'URLs do not match the host or key', 429: 'too many requests'}.get(code, 'unexpected')
print('IndexNow: %d URLs sent, answer %d (%s)' % (len(urls), code, why))
sys.exit(0 if code in (200, 202) else 1)
