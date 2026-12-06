"use strict";
// MILAN Live: a public discussion room for each search trending on Google somewhere in the world.
// Every 3 hours it reads Google Trends "Trending now" for 43 countries, keeps one room per topic,
// serves /live, /live/:slug and /sitemap-live.xml, and tells IndexNow about new rooms.
// A room is indexable for 72 hours after it was last seen trending, then noindex; it is deleted after 30 days.
const https = require("https"), fs = require("fs"), path = require("path");
const BASE = "https://milanlife.in", FRONT = path.join(__dirname, "..", "..", "frontend");
const GEOS = { IN: "India", US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", NZ: "New Zealand", IE: "Ireland", SG: "Singapore", MY: "Malaysia", ID: "Indonesia", PH: "Philippines", TH: "Thailand", VN: "Vietnam", JP: "Japan", KR: "South Korea", TW: "Taiwan", HK: "Hong Kong", AE: "UAE", SA: "Saudi Arabia", EG: "Egypt", IL: "Israel", NG: "Nigeria", KE: "Kenya", ZA: "South Africa", PK: "Pakistan", BD: "Bangladesh", LK: "Sri Lanka", NP: "Nepal", DE: "Germany", FR: "France", ES: "Spain", IT: "Italy", NL: "Netherlands", PL: "Poland", SE: "Sweden", PT: "Portugal", TR: "Turkey", BR: "Brazil", MX: "Mexico", AR: "Argentina", CO: "Colombia", CL: "Chile", PE: "Peru" };
const MIN_TRAFFIC = 200, LIVE_HOURS = 72, KEEP_DAYS = 30;
let state = { at: null, countries: 0, topics: 0, fresh: 0 };
let FAV = "";
try { FAV = (fs.readFileSync(path.join(FRONT, "index.html"), "utf8").match(/<link\b[^>]*rel=["'](?:shortcut icon|icon|apple-touch-icon|mask-icon|manifest)["'][^>]*>/gi) || []).join(""); } catch (e) {}

function rows(r) { return Array.isArray(r) && Array.isArray(r[0]) ? r[0] : r; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function unx(s) { return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim(); }
function tagv(x, t) { const m = x.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">")); return m ? unx(m[1]) : ""; }
function num(s) { const m = String(s || "").match(/([\d.,]+)\s*([KkMm]?)/); if (!m) return 0; const u = m[2].toLowerCase(); return Math.round(parseFloat(m[1].replace(/,/g, "")) * (u === "k" ? 1e3 : u === "m" ? 1e6 : 1)); }
function slugify(t) { return t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, ""); }
function nice(t) { return t.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bVs\b/g, "vs"); }
function tag(slug) { return "#" + slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(""); }
function fmt(n) { return n >= 1000 ? Math.round(n / 1000) + "K+" : n + "+"; }
function day(d) { try { return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); } catch (e) { return ""; } }
function where(geos) { const n = String(geos || "").split(",").filter(Boolean).map((g) => GEOS[g] || g); return n.length > 4 ? n.slice(0, 4).join(", ") + " and " + (n.length - 4) + " more countries" : n.join(", "); }
function cut(s, n) { s = String(s); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "\u2026"; }
function fresh(r) { return Date.now() - new Date(r.last_seen).getTime() < LIVE_HOURS * 3600e3; }

function get(url) { return new Promise((resolve, reject) => {
  const r = https.get(url, { headers: { "User-Agent": "Mozilla/5.0 (MILAN Live)" }, timeout: 20000 }, (res) => {
    if (res.statusCode !== 200) { res.resume(); return reject(new Error("HTTP " + res.statusCode)); }
    let b = ""; res.setEncoding("utf8"); res.on("data", (c) => (b += c)); res.on("end", () => resolve(b));
  });
  r.on("timeout", () => r.destroy(new Error("timeout"))); r.on("error", reject);
}); }

function indexNow(urls) { return new Promise((resolve) => { try {
  const f = fs.readdirSync(FRONT).find((n) => /^[a-f0-9]{32}\.txt$/.test(n)); if (!f) return resolve(0);
  const body = JSON.stringify({ host: "milanlife.in", key: f.slice(0, 32), keyLocation: BASE + "/" + f, urlList: urls.slice(0, 10000) });
  const r = https.request("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) }, timeout: 20000 }, (res) => { res.resume(); resolve(res.statusCode); });
  r.on("error", () => resolve(0)); r.on("timeout", () => r.destroy()); r.end(body);
} catch (e) { resolve(0); } }); }

async function harvest(pool) {
  const found = new Map(); let read = 0;
  for (const geo of Object.keys(GEOS)) {
    try {
      const xml = await get("https://trends.google.com/trending/rss?geo=" + geo); read++;
      for (const it of xml.split("<item>").slice(1)) {
        const title = tagv(it, "title"), traffic = num(tagv(it, "ht:approx_traffic")), slug = slugify(title);
        if (!title || slug.length < 3 || traffic < MIN_TRAFFIC) continue;
        const f = found.get(slug) || { slug, title, geos: new Set(), traffic: 0, nt: "", nu: "", ns: "" };
        f.geos.add(geo); f.traffic = Math.max(f.traffic, traffic);
        if (!f.nt) { f.nt = tagv(it, "ht:news_item_title"); f.nu = tagv(it, "ht:news_item_url"); f.ns = tagv(it, "ht:news_item_source"); }
        found.set(slug, f);
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 700));
  }
  const added = [];
  for (const f of found.values()) {
    const nt = f.nt ? f.nt.slice(0, 300) : null, nu = /^https?:\/\//.test(f.nu) ? f.nu.slice(0, 600) : null, ns = f.ns ? f.ns.slice(0, 120) : null;
    const ex = rows(await pool.query("SELECT geos FROM live_rooms WHERE slug=?", [f.slug]));
    if (ex.length) {
      const g = new Set(String(ex[0].geos || "").split(",").filter(Boolean)); f.geos.forEach((x) => g.add(x));
      await pool.query("UPDATE live_rooms SET geos=?, traffic=GREATEST(traffic,?), last_seen=NOW(), news_title=COALESCE(?,news_title), news_url=COALESCE(?,news_url), news_source=COALESCE(?,news_source) WHERE slug=?", [[...g].join(",").slice(0, 255), f.traffic, nt, nu, ns, f.slug]);
    } else {
      await pool.query("INSERT INTO live_rooms (slug,title,geos,traffic,news_title,news_url,news_source,first_seen,last_seen) VALUES (?,?,?,?,?,?,?,NOW(),NOW())", [f.slug, nice(f.title).slice(0, 200), [...f.geos].join(",").slice(0, 255), f.traffic, nt, nu, ns]);
      added.push(BASE + "/live/" + f.slug);
    }
  }
  await pool.query("DELETE FROM live_rooms WHERE last_seen < NOW() - INTERVAL " + KEEP_DAYS + " DAY");
  if (added.length) await indexNow(added.concat([BASE + "/live"]));
  state = { at: new Date().toISOString(), countries: read, topics: found.size, fresh: added.length };
  console.log("[live] read", read, "countries,", found.size, "topics,", added.length, "new rooms");
}

const CSS = ':root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#050e2b;color:#e8ecf8;font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}a{color:#7cc4ff}.lv-top{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid #1b2547}.lv-brand{font-weight:800;letter-spacing:.08em;color:#fff;text-decoration:none}.lv-cta,.lv-btn{display:inline-block;background:linear-gradient(90deg,#7c3aed,#2563eb);color:#fff;text-decoration:none;padding:9px 16px;border-radius:10px;font-weight:600}.lv{max-width:760px;margin:0 auto;padding:24px 20px 48px}.lv h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:.3em 0}.lv h2{font-size:20px;margin:1.6em 0 .4em}.crumb,.crumb a{font-size:14px;color:#8a94b8}.meta{color:#aab3d4}.card{background:#0c1838;border:1px solid #1f2b55;border-radius:14px;padding:16px 18px;margin:12px 0}.tag{font-weight:700;color:#b9a2ff}.rooms{list-style:none;padding:0;margin:0}.rooms li{padding:10px 0;border-bottom:1px solid #16213f}.rooms small{color:#8a94b8;display:block}.lv-foot{text-align:center;padding:24px;color:#8a94b8;font-size:14px;border-top:1px solid #1b2547}.lv-foot a{color:#8a94b8}';
function shell(o) {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '"><link rel="canonical" href="' + esc(o.url) + '"><meta name="robots" content="' + (o.index ? "index, follow, max-image-preview:large" : "noindex, follow") + '"><meta property="og:type" content="website"><meta property="og:site_name" content="MILAN LIFE"><meta property="og:locale" content="en_IN"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + esc(o.url) + '"><meta property="og:image" content="' + BASE + '/assets/og-cover.jpg"><meta name="twitter:card" content="summary_large_image">' + FAV + '<script type="application/ld+json">' + JSON.stringify(o.ld).replace(/</g, "\\u003c") + '</script><style>' + CSS + '</style></head><body><header class="lv-top"><a href="/" class="lv-brand">MILAN LIFE</a><a href="/app" class="lv-cta">Join MILAN</a></header><main class="lv">' + o.body + '</main><footer class="lv-foot"><a href="/">Home</a> &middot; <a href="/live">Trending now</a> &middot; <a href="/about">About</a> &middot; <a href="/privacy">Privacy</a></footer></body></html>';
}
function crumbs(list) { return { "@type": "BreadcrumbList", itemListElement: list.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: BASE + x[1] })) }; }

module.exports = function (app, ...rest) {
  const pool = rest.find((x) => x && typeof x.query === "function");
  if (!pool) { console.error("[live] no database pool, MILAN Live not started"); return; }
  pool.query("CREATE TABLE IF NOT EXISTS live_rooms (id INT AUTO_INCREMENT PRIMARY KEY, slug VARCHAR(90) NOT NULL UNIQUE, title VARCHAR(200) NOT NULL, geos VARCHAR(255) NOT NULL DEFAULT '', traffic INT NOT NULL DEFAULT 0, news_title VARCHAR(300) NULL, news_url VARCHAR(600) NULL, news_source VARCHAR(120) NULL, first_seen DATETIME NOT NULL, last_seen DATETIME NOT NULL, KEY (last_seen)) DEFAULT CHARSET=utf8mb4")
    .then(() => { setTimeout(() => harvest(pool).catch((e) => console.error("[live]", e.message)), 15000); setInterval(() => harvest(pool).catch((e) => console.error("[live]", e.message)), 3 * 3600e3).unref(); })
    .catch((e) => console.error("[live] table:", e.message));

  app.get("/api/live/status", (req, res) => res.json(state));

  app.get("/live", async (req, res) => {
    try {
      const list = rows(await pool.query("SELECT slug,title,geos,traffic FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR ORDER BY traffic DESC, last_seen DESC LIMIT 300"));
      const body = '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; Trending now</p><h1>Trending now around the world</h1><p class="meta">What people are searching for right now in ' + Object.keys(GEOS).length + ' countries, updated every 3 hours. Open any topic to talk about it live with people on MILAN LIFE, the privacy-first social network.</p>' +
        (list.length ? '<ul class="rooms">' + list.map((r) => '<li><a href="/live/' + esc(r.slug) + '">' + esc(r.title) + '</a><small>' + esc(where(r.geos)) + ' &middot; ' + fmt(r.traffic) + ' searches</small></li>').join("") + "</ul>" : '<div class="card">New topics are being collected. Please check back in a few minutes.</div>');
      res.set("Cache-Control", "public, max-age=300").type("html").send(shell({ title: "Trending Now Worldwide: Live Discussions | MILAN LIFE", desc: "See what the world is searching for right now, across " + Object.keys(GEOS).length + " countries, and join live discussions on every trending topic on MILAN LIFE.", url: BASE + "/live", index: true, body, ld: { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name: "Trending now around the world", url: BASE + "/live", isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"]])] } }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });

  app.get("/live/:slug", async (req, res) => {
    try {
      const slug = String(req.params.slug || "");
      const r = /^[a-z0-9-]{3,90}$/.test(slug) ? rows(await pool.query("SELECT * FROM live_rooms WHERE slug=?", [slug]))[0] : null;
      if (!r) return res.status(404).type("html").send(shell({ title: "Topic not found | MILAN LIFE", desc: "This trending topic is no longer available on MILAN LIFE.", url: BASE + "/live", index: false, body: '<h1>This topic is no longer trending</h1><p><a href="/live">See what is trending now</a></p>', ld: {} }));
      const live = fresh(r), t = r.title, h = tag(r.slug);
      let title = t + ": Live Fan Discussion | MILAN LIFE"; if (title.length > 60) title = t + ": Live Discussion | MILAN LIFE"; if (title.length > 60) title = cut(t, 30) + ": Live Discussion | MILAN LIFE";
      const desc = cut(t + " is trending in " + where(r.geos) + ". Talk about it live with other people on MILAN LIFE, the privacy-first social network with no ads.", 158);
      const others = rows(await pool.query("SELECT slug,title FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR AND slug<>? ORDER BY traffic DESC LIMIT 12", [slug]));
      const news = r.news_title ? '<div class="card"><p>&ldquo;' + esc(r.news_title) + '&rdquo;</p>' + (r.news_url ? '<p><a href="' + esc(r.news_url) + '" rel="nofollow noopener" target="_blank">Read the full story' + (r.news_source ? " on " + esc(r.news_source) : "") + "</a></p>" : "") + "</div>" : '<div class="card">Details are still coming in. Follow the discussion below.</div>';
      const body = '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; <a href="/live">Trending now</a> &rsaquo; ' + esc(t) + '</p><h1>' + esc(t) + ': live discussion</h1><p class="meta">' + (live ? "Trending now" : "Was trending") + " in " + esc(where(r.geos)) + " &middot; about " + fmt(r.traffic) + " searches &middot; first seen " + esc(day(r.first_seen)) + "</p>" +
        "<h2>What is happening</h2>" + news +
        '<h2>Join the conversation</h2><p>MILAN LIFE is a privacy-first social network. Share your take on ' + esc(t) + ', follow other fans and chat in real time, without ads and without anyone selling your data.</p><ol><li>Create your free MILAN account.</li><li>Post with <span class="tag">' + esc(h) + "</span> so others following " + esc(t) + " can find you.</li><li>Keep it friendly and respectful.</li></ol><p><a class=\"lv-btn\" href=\"/app\">Start the discussion</a></p>" +
        (others.length ? '<h2>Also trending</h2><ul class="rooms">' + others.map((o) => '<li><a href="/live/' + esc(o.slug) + '">' + esc(o.title) + "</a></li>").join("") + "</ul>" : "");
      res.set("Cache-Control", "public, max-age=300").type("html").send(shell({ title, desc, url: BASE + "/live/" + slug, index: live, body, ld: { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: t + ": live discussion", description: desc, url: BASE + "/live/" + slug, inLanguage: "en", dateModified: new Date(r.last_seen).toISOString(), isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"], [t, "/live/" + slug]])] } }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });

  app.get("/sitemap-live.xml", async (req, res) => {
    try {
      const list = rows(await pool.query("SELECT slug,last_seen FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR ORDER BY last_seen DESC LIMIT 5000"));
      const today = new Date().toISOString().slice(0, 10);
      res.set("Cache-Control", "public, max-age=900").type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + BASE + '/live</loc><lastmod>' + today + '</lastmod></url>\n' + list.map((r) => "  <url><loc>" + BASE + "/live/" + esc(r.slug) + "</loc><lastmod>" + new Date(r.last_seen).toISOString().slice(0, 10) + "</lastmod></url>").join("\n") + "\n</urlset>\n");
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });
};
