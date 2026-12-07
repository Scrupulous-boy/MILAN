#!/usr/bin/env python3
"""Fortloom trends sync: copies MILAN Live trending searches and YouTube trends into Fortloom's knowledge DB every 10 minutes."""
import sqlite3, subprocess, time
DB = '/home/ec2-user/MILAN/ai/data/milan_ai.db'
SRC_S, SRC_Y = 'MILAN Live trends', 'YouTube Trending'
SQL = ("SELECT kind,slug,title,IFNULL(geos,''),IFNULL(traffic,0),IFNULL(news_title,''),IFNULL(news_source,''),IFNULL(channel,''),"
       "UNIX_TIMESTAMP(last_seen) FROM live_rooms WHERE last_seen > NOW() - INTERVAL 24 HOUR AND kind='%s' ORDER BY traffic DESC LIMIT %d")
def rows(kind, limit):
    r = subprocess.run(['sudo', '-n', 'mysql', 'milan', '-N', '-B', '-e', SQL % (kind, limit)], capture_output=True, text=True, timeout=60)
    if r.returncode: raise SystemExit('mysql failed: ' + r.stderr[:300])
    return [p for p in (l.split('\t') for l in r.stdout.splitlines()) if len(p) == 9]
def clean(s): return s.replace('\\t', ' ').replace('\\n', ' ').strip()
def main():
    now = int(time.time()); docs = []
    for k, slug, title, geos, traffic, nt, ns, ch, ts in rows('search', 500) + rows('youtube', 150):
        t = int(float(ts or now)); title, geos = clean(title), clean(geos)
        when = time.strftime('%d %b %Y %H:%M UTC', time.gmtime(t))
        if k == 'youtube':
            body = f"Trending YouTube video: {title}. Channel: {clean(ch) or 'unknown'}. Trending in: {geos}. Views: {traffic}. Seen trending at {when}."
            src = SRC_Y
        else:
            rel = clean(nt); rel += f" ({clean(ns)})" if clean(ns) else ''
            body = f"Trending search on Google: {title}. Searched in: {geos}. About {traffic}+ searches. Related headline: {rel or 'none'}. Seen trending at {when}."
            src = SRC_S
        docs.append(('https://milanlife.in/live/' + slug, 'news', src, 'trending', title, body, t, now))
    con = sqlite3.connect(DB, timeout=30)
    with con:
        con.executemany("INSERT INTO docs(url,kind,source,topic,title,body,published,fetched) VALUES(?,?,?,?,?,?,?,?) "
                        "ON CONFLICT(url) DO UPDATE SET title=excluded.title,body=excluded.body,published=excluded.published,fetched=excluded.fetched", docs)
        gone = con.execute("DELETE FROM docs WHERE source IN (?,?) AND fetched < ?", (SRC_S, SRC_Y, now - 48 * 3600)).rowcount
    total = con.execute("SELECT count(*) FROM docs WHERE source IN (?,?)", (SRC_S, SRC_Y)).fetchone()[0]
    print(f"trends synced: {len(docs)} upserted, {gone} expired removed, {total} trend docs in Fortloom knowledge")
if __name__ == '__main__':
    main()
