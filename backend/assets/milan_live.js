"use strict";
// MILAN Live: a public discussion room for each search trending on Google somewhere in the world.
// Every 10 minutes it reads Google Trends "Trending now" for about 100 countries, keeps one room per topic,
// serves /live, /live/:slug and /sitemap-live.xml, and tells IndexNow about new rooms.
// A room is indexable for 72 hours after it was last seen trending, then noindex; it is deleted after 30 days.
const https = require("https"), fs = require("fs"), path = require("path");
const BASE = "https://milanlife.in", FRONT = path.join(__dirname, "..", "..", "frontend");
const GEOS = { IN: "India", US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", NZ: "New Zealand", IE: "Ireland", SG: "Singapore", MY: "Malaysia", ID: "Indonesia", PH: "Philippines", TH: "Thailand", VN: "Vietnam", JP: "Japan", KR: "South Korea", TW: "Taiwan", HK: "Hong Kong", AE: "UAE", SA: "Saudi Arabia", QA: "Qatar", KW: "Kuwait", BH: "Bahrain", OM: "Oman", JO: "Jordan", EG: "Egypt", IL: "Israel", MA: "Morocco", DZ: "Algeria", TN: "Tunisia", NG: "Nigeria", GH: "Ghana", KE: "Kenya", TZ: "Tanzania", UG: "Uganda", ZA: "South Africa", PK: "Pakistan", BD: "Bangladesh", LK: "Sri Lanka", NP: "Nepal", KZ: "Kazakhstan", AZ: "Azerbaijan", DE: "Germany", FR: "France", ES: "Spain", IT: "Italy", NL: "Netherlands", BE: "Belgium", AT: "Austria", CH: "Switzerland", PL: "Poland", CZ: "Czechia", SK: "Slovakia", HU: "Hungary", RO: "Romania", BG: "Bulgaria", GR: "Greece", HR: "Croatia", RS: "Serbia", SI: "Slovenia", UA: "Ukraine", LT: "Lithuania", LV: "Latvia", EE: "Estonia", SE: "Sweden", NO: "Norway", DK: "Denmark", FI: "Finland", PT: "Portugal", TR: "Turkey", BR: "Brazil", MX: "Mexico", AR: "Argentina", CO: "Colombia", CL: "Chile", PE: "Peru", VE: "Venezuela", EC: "Ecuador", UY: "Uruguay", CR: "Costa Rica", PA: "Panama", GT: "Guatemala", DO: "Dominican Republic", PR: "Puerto Rico", AL: "Albania", AM: "Armenia", AO: "Angola", BA: "Bosnia and Herzegovina", BF: "Burkina Faso", BJ: "Benin", BO: "Bolivia", BY: "Belarus", CD: "DR Congo", CI: "Cote d'Ivoire", CM: "Cameroon", CY: "Cyprus", ET: "Ethiopia", GE: "Georgia", HN: "Honduras", HT: "Haiti", IQ: "Iraq", IR: "Iran", JM: "Jamaica", KG: "Kyrgyzstan", KH: "Cambodia", LB: "Lebanon", MD: "Moldova", MK: "North Macedonia", ML: "Mali", MM: "Myanmar", MZ: "Mozambique", NI: "Nicaragua", PS: "Palestine", PY: "Paraguay", RU: "Russia", SN: "Senegal", SV: "El Salvador", SY: "Syria", TM: "Turkmenistan", TT: "Trinidad and Tobago", UZ: "Uzbekistan", YE: "Yemen", ZM: "Zambia", ZW: "Zimbabwe", LY: "Libya" };
const MIN_TRAFFIC = 200, LIVE_HOURS = 72, KEEP_DAYS = 30, EVERY_MIN = 5, GAP_MS = 1500;
let state = { at: null, countries: 0, topics: 0, fresh: 0 };
// YouTube trending: every 2 hours, top 10 per country, 50,000+ views; uses the YOUTUBE_API_KEY the music feature already uses.
const YT_EVERY_H = 2, YT_MIN_VIEWS = 50000, YT_PER_COUNTRY = 10;
let ytState = { at: null, countries: 0, videos: 0, fresh: 0 };
let FAV = "";
try { FAV = (fs.readFileSync(path.join(FRONT, "index.html"), "utf8").match(/<link\b[^>]*rel=["'](?:shortcut icon|icon|apple-touch-icon|mask-icon|manifest)["'][^>]*>/gi) || []).join(""); } catch (e) {}

function rows(r) { return Array.isArray(r) && Array.isArray(r[0]) ? r[0] : r; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function unx(s) { return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim(); }
function tagv(x, t) { const m = x.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">")); return m ? unx(m[1]) : ""; }
function num(s) { const m = String(s || "").match(/([\d.,]+)\s*([KkMm]?)/); if (!m) return 0; const u = m[2].toLowerCase(); return Math.round(parseFloat(m[1].replace(/,/g, "")) * (u === "k" ? 1e3 : u === "m" ? 1e6 : 1)); }
function slugify(t) {
  // Latin titles keep a plain a-z slug; any other script keeps its own letters (Korean, Japanese, Arabic, Hindi, Thai ...).
  const low = String(t || "").toLowerCase().replace(/ı/g, "i").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/ł/g, "l").replace(/[đð]/g, "d").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/þ/g, "th");
  const lat = low.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const s = /[^\p{Script=Latin}\p{N}\p{P}\p{Z}\p{S}]/u.test(lat) ? low.normalize("NFC").replace(/[^\p{L}\p{N}\p{M}]+/gu, "-") : lat.replace(/[^a-z0-9]+/g, "-");
  return s.replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}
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
        if (!title || slug.length < (/[^\x00-\x7f]/.test(slug) ? 2 : 3) || traffic < MIN_TRAFFIC) continue;
        const f = found.get(slug) || { slug, title, geos: new Set(), traffic: 0, nt: "", nu: "", ns: "" };
        f.geos.add(geo); f.traffic = Math.max(f.traffic, traffic);
        if (!f.nt) { f.nt = tagv(it, "ht:news_item_title"); f.nu = tagv(it, "ht:news_item_url"); f.ns = tagv(it, "ht:news_item_source"); }
        found.set(slug, f);
      }
    } catch (e) { if (/HTTP 429/.test(e.message)) { console.error("[live] Google Trends asked us to slow down; stopping this round"); break; } }
    await new Promise((r) => setTimeout(r, GAP_MS));
  }
  const added = [];
  for (const f of found.values()) { try {
    const nt = f.nt ? f.nt.slice(0, 300) : null, nu = /^https?:\/\//.test(f.nu) ? f.nu.slice(0, 600) : null, ns = f.ns ? f.ns.slice(0, 120) : null;
    const ex = rows(await pool.query("SELECT geos FROM live_rooms WHERE slug=?", [f.slug]));
    if (ex.length) {
      const g = new Set(String(ex[0].geos || "").split(",").filter(Boolean)); f.geos.forEach((x) => g.add(x));
      await pool.query("UPDATE live_rooms SET geos=?, traffic=GREATEST(traffic,?), last_seen=NOW(), news_title=COALESCE(?,news_title), news_url=COALESCE(?,news_url), news_source=COALESCE(?,news_source) WHERE slug=?", [[...g].join(",").slice(0, 255), f.traffic, nt, nu, ns, f.slug]);
    } else {
      await pool.query("INSERT INTO live_rooms (slug,title,geos,traffic,news_title,news_url,news_source,first_seen,last_seen) VALUES (?,?,?,?,?,?,?,NOW(),NOW())", [f.slug, nice(f.title).slice(0, 200), [...f.geos].join(",").slice(0, 255), f.traffic, nt, nu, ns]);
      added.push(BASE + "/live/" + encodeURIComponent(f.slug));
    }
  } catch (e) { console.error("[live] topic", f.slug, e.message); } }
  await pool.query("DELETE FROM live_rooms WHERE last_seen < NOW() - INTERVAL " + KEEP_DAYS + " DAY");
  if (added.length) await indexNow(added.concat([BASE + "/live"]));
  state = { at: new Date().toISOString(), countries: read, topics: found.size, fresh: added.length };
  console.log("[live] read", read, "countries,", found.size, "topics,", added.length, "new rooms");
}

async function ytHarvest(pool) {
  const key = process.env.YOUTUBE_API_KEY; if (!key) { ytState.note = "no YOUTUBE_API_KEY"; return; }
  const found = new Map(); let read = 0;
  for (const geo of Object.keys(GEOS)) {
    try {
      const j = JSON.parse(await get("https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&maxResults=" + YT_PER_COUNTRY + "&regionCode=" + geo + "&key=" + encodeURIComponent(key))); read++;
      for (const v of j.items || []) {
        const views = parseInt((v.statistics || {}).viewCount || "0", 10), sn = v.snippet || {};
        if (!v.id || !sn.title || views < YT_MIN_VIEWS) continue;
        const f = found.get(v.id) || { id: v.id, title: sn.title, channel: sn.channelTitle || "", geos: new Set(), views: 0 };
        f.geos.add(geo); f.views = Math.max(f.views, views); found.set(v.id, f);
      }
    } catch (e) { if (/HTTP 403|HTTP 429/.test(e.message)) { console.error("[live] YouTube quota or permission problem; stopping this round"); break; } }
    await new Promise((r) => setTimeout(r, 300));
  }
  const added = [];
  for (const f of found.values()) { try {
    const ex = rows(await pool.query("SELECT geos FROM live_rooms WHERE video_id=?", [f.id]));
    if (ex.length) {
      const g = new Set(String(ex[0].geos || "").split(",").filter(Boolean)); f.geos.forEach((x) => g.add(x));
      await pool.query("UPDATE live_rooms SET geos=?, traffic=GREATEST(traffic,?), last_seen=NOW() WHERE video_id=?", [[...g].join(",").slice(0, 255), Math.min(f.views, 2147483647), f.id]);
    } else {
      const base = slugify(f.title).slice(0, 70).replace(/-+$/, ""), sid = f.id.toLowerCase().replace(/[^a-z0-9]/g, "");
      const slug = (base ? base + "-" : "video-") + sid;
      await pool.query("INSERT INTO live_rooms (slug,title,geos,traffic,news_title,news_url,news_source,first_seen,last_seen,kind,video_id,channel) VALUES (?,?,?,?,NULL,?,'YouTube',NOW(),NOW(),'youtube',?,?)", [slug, f.title.slice(0, 200), [...f.geos].join(",").slice(0, 255), Math.min(f.views, 2147483647), "https://www.youtube.com/watch?v=" + f.id, f.id, f.channel.slice(0, 150)]);
      added.push(BASE + "/live/" + encodeURIComponent(slug));
    }
  } catch (e) { console.error("[live] video", f.id, e.message); } }
  if (added.length) await indexNow(added);
  ytState = { at: new Date().toISOString(), countries: read, videos: found.size, fresh: added.length };
  console.log("[live] YouTube: read", read, "countries,", found.size, "videos,", added.length, "new rooms");
}
function views(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M views" : n >= 1e3 ? Math.round(n / 1e3) + "K views" : n + " views"; }
function ytSection(yt) {
  if (!yt.length) return "";
  return '<h2 class="sec">Trending on YouTube</h2><div class="vgrid">' + yt.map((r) => '<a class="vcard" href="/live/' + esc(encodeURIComponent(r.slug)) + '"><img src="https://i.ytimg.com/vi/' + esc(r.video_id) + '/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"><b>' + esc(r.title) + "</b><small>" + esc(r.channel || "YouTube") + " &middot; " + views(r.traffic) + "</small></a>").join("") + '</div><h2 class="sec">Trending searches</h2>';
}

const CSS = `:root{color-scheme:dark;--bg:#050b1f;--card:rgba(255,255,255,.035);--line:rgba(255,255,255,.08);--txt:#eef1fb;--mut:#9aa4c7;--a1:#8b5cf6;--a2:#3b82f6;--a3:#22d3ee}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--txt);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif;background:radial-gradient(1200px 600px at 10% -10%,rgba(139,92,246,.18),transparent 60%),radial-gradient(900px 500px at 100% 0,rgba(34,211,238,.10),transparent 60%),var(--bg)}
a{color:inherit;text-decoration:none}
.lv-top{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px clamp(16px,4vw,40px);background:rgba(5,11,31,.72);backdrop-filter:saturate(160%) blur(14px);-webkit-backdrop-filter:saturate(160%) blur(14px);border-bottom:1px solid var(--line)}
.lv-brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.18em;font-size:15px}.lv-brand img{width:34px;height:34px;border-radius:50%}
.lv-nav{display:flex;align-items:center;gap:6px}.lv-link{color:var(--mut);font-weight:600;font-size:14px;padding:8px 12px;border-radius:10px}.lv-link:hover{color:#fff;background:rgba(255,255,255,.06)}
.lv-btn{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,var(--a1),var(--a2));color:#fff;font-weight:700;font-size:14px;padding:10px 18px;border-radius:12px;box-shadow:0 8px 24px -8px rgba(99,102,241,.6);transition:transform .15s,box-shadow .15s}.lv-btn:hover{transform:translateY(-1px);box-shadow:0 12px 30px -8px rgba(99,102,241,.75)}.lv-btn.big{font-size:16px;padding:14px 24px;border-radius:14px}
.lv{max-width:1180px;margin:0 auto;padding:clamp(24px,5vw,56px) clamp(16px,4vw,40px) 64px}.lv.narrow{max-width:840px}
.badge{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#c4b5fd;background:rgba(139,92,246,.12);border:1px solid rgba(139,92,246,.35);padding:6px 12px;border-radius:999px}.badge.off{color:var(--mut);background:rgba(255,255,255,.05);border-color:var(--line)}
.dot{width:8px;height:8px;border-radius:50%;background:#ef4444;animation:pulse 1.8s infinite}.badge.off .dot{background:#64748b;animation:none}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.6)}70%{box-shadow:0 0 0 9px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}
h1.hero{font-size:clamp(34px,6vw,64px);line-height:1.05;letter-spacing:-.03em;font-weight:800;margin:18px 0 14px}h1.hero.sm{font-size:clamp(30px,5vw,50px)}
.grad{background:linear-gradient(90deg,#c4b5fd,#93c5fd 50%,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{color:var(--mut);font-size:clamp(16px,2vw,19px);max-width:720px;margin:0}
.stats{display:flex;flex-wrap:wrap;gap:10px;margin:26px 0 6px}.stat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 16px;min-width:130px}.stat b{display:block;font-size:22px;letter-spacing:-.02em}.stat span{color:var(--mut);font-size:13px}
.tools{display:flex;flex-direction:column;gap:12px;margin:28px 0 18px}
.search{display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:0 14px;max-width:520px}.search:focus-within{border-color:rgba(139,92,246,.6)}.search input{flex:1;background:none;border:0;color:var(--txt);font-family:inherit;font-size:15px;padding:13px 0;outline:none}.search svg{opacity:.6;flex:none}
.chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chip{flex:none;cursor:pointer;font-family:inherit;font-size:13px;font-weight:600;line-height:1;color:var(--mut);background:var(--card);border:1px solid var(--line);padding:9px 13px;border-radius:999px;transition:all .15s}.chip:hover{color:#fff}.chip.on{color:#fff;background:linear-gradient(135deg,rgba(139,92,246,.35),rgba(59,130,246,.35));border-color:rgba(139,92,246,.6)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.card{position:relative;display:flex;flex-direction:column;gap:10px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid var(--line);border-radius:18px;padding:18px 18px 16px;transition:transform .18s,border-color .18s,box-shadow .18s}
.card:hover{transform:translateY(-3px);border-color:rgba(139,92,246,.5);box-shadow:0 18px 40px -20px rgba(99,102,241,.55)}
.card .rk{position:absolute;top:15px;right:16px;font-size:13px;font-weight:800;color:rgba(255,255,255,.3)}
.card h3{margin:0;font-size:18px;line-height:1.3;letter-spacing:-.01em;padding-right:36px}
.card p{margin:0;color:var(--mut);font-size:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card.hot{border-color:rgba(249,115,22,.45);background:linear-gradient(180deg,rgba(249,115,22,.10),rgba(255,255,255,.02))}
.hot-tag{align-self:flex-start;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#fff;background:linear-gradient(135deg,#f97316,#ef4444);padding:4px 9px;border-radius:999px}
.row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:auto}
.cc{font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#cbd5e1;background:rgba(255,255,255,.07);border:1px solid var(--line);padding:5px 7px;border-radius:7px;letter-spacing:.04em}
.vol{margin-left:auto;display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:700;color:#fdba74}
.empty{display:none;text-align:center;color:var(--mut);padding:40px;border:1px dashed var(--line);border-radius:18px}
.crumb{font-size:14px;color:var(--mut);margin-bottom:18px}.crumb a:hover{color:#fff}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.pill{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#cbd5e1;background:var(--card);border:1px solid var(--line);padding:7px 12px;border-radius:999px}
h2.sec{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);margin:36px 0 12px;font-weight:800}
.news{background:var(--card);border:1px solid var(--line);border-left:3px solid var(--a1);border-radius:16px;padding:20px 22px}.news .q{margin:0;font-size:clamp(18px,2.4vw,22px);line-height:1.45;font-weight:600}.news a{display:inline-flex;margin-top:14px;color:#93c5fd;font-weight:600;font-size:14px}.news a:hover{color:#fff}
.join{border-radius:22px;padding:2px;background:linear-gradient(135deg,var(--a1),var(--a2),var(--a3))}.join>div{background:#0a1230;border-radius:20px;padding:clamp(20px,4vw,32px)}
.join h3{margin:0 0 8px;font-size:clamp(22px,3vw,28px);letter-spacing:-.02em}.join p{color:var(--mut);margin:0 0 18px}
.ht{display:inline-flex;align-items:center;gap:10px;background:rgba(139,92,246,.14);border:1px solid rgba(139,92,246,.4);border-radius:12px;padding:7px 7px 7px 14px;font-weight:800;color:#ddd6fe;margin-bottom:20px;max-width:100%;word-break:break-all}
.ht button{cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;color:#fff;background:rgba(255,255,255,.1);border:0;border-radius:8px;padding:8px 11px}.ht button:hover{background:rgba(255,255,255,.18)}
.steps{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px}.steps li{display:flex;gap:12px;align-items:center;color:#dbe2f5}.steps b{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-size:13px;background:linear-gradient(135deg,var(--a1),var(--a2))}
.more{display:flex;flex-wrap:wrap;gap:8px}.more a{font-size:14px;color:#cbd5e1;background:var(--card);border:1px solid var(--line);padding:9px 14px;border-radius:999px;transition:all .15s}.more a:hover{color:#fff;border-color:rgba(139,92,246,.5)}
.lv-foot{border-top:1px solid var(--line);padding:28px clamp(16px,4vw,40px);display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;color:var(--mut);font-size:14px}.lv-foot nav{display:flex;gap:18px;flex-wrap:wrap}.lv-foot a:hover{color:#fff}
.vid{position:relative;aspect-ratio:16/9;margin:22px 0 8px;border-radius:18px;overflow:hidden;border:1px solid var(--line);background:#000}.vid iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-bottom:8px}.vcard{display:flex;flex-direction:column;gap:6px;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;padding-bottom:12px;transition:transform .18s,border-color .18s}.vcard:hover{transform:translateY(-3px);border-color:rgba(139,92,246,.5)}.vcard img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#0a1230}.vcard b{padding:0 12px;font-size:15px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.vcard small{padding:0 12px;color:var(--mut);font-size:13px}
@media (max-width:640px){.lv-link{display:none}.grid{grid-template-columns:1fr}.stat{flex:1 1 40%;min-width:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
const FLAME = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2s1 3-1 6-4 4-4 8a5.5 5.5 0 0 0 11 0c0-3-2-5-2-5s0 2-2 3c0 0 1-4-2-12z"/></svg>';
const LOUPE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const CLIENT_LIST = `(function(){var q=document.getElementById('q'),cs=document.querySelectorAll('.chip'),cards=document.querySelectorAll('.card'),em=document.getElementById('empty'),g='';
function run(){var t=(q&&q.value||'').toLowerCase().trim(),n=0;cards.forEach(function(c){var ok=(!g||(','+c.getAttribute('data-g')+',').indexOf(','+g+',')>-1)&&(!t||c.getAttribute('data-t').indexOf(t)>-1);c.style.display=ok?'':'none';if(ok)n++;});if(em)em.style.display=n?'none':'block';}
if(q)q.addEventListener('input',run);cs.forEach(function(c){c.addEventListener('click',function(){cs.forEach(function(x){x.classList.remove('on')});c.classList.add('on');g=c.getAttribute('data-g')||'';run();});});})();`;
const CLIENT_ROOM = `(function(){var b=document.getElementById('cp');if(!b)return;b.addEventListener('click',function(){var t=b.getAttribute('data-t');if(!navigator.clipboard)return;navigator.clipboard.writeText(t).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1500);}).catch(function(){});});})();`;
function codes(geos, max) { const g = String(geos || "").split(",").filter(Boolean); return g.slice(0, max).map((x) => '<span class="cc" title="' + esc(GEOS[x] || x) + '">' + esc(x) + "</span>").join("") + (g.length > max ? '<span class="cc">+' + (g.length - max) + "</span>" : ""); }
function ago(t) { const m = Math.max(1, Math.round((Date.now() - new Date(t).getTime()) / 60000)); return isNaN(m) ? "recently" : m < 60 ? m + " min ago" : Math.round(m / 60) + " h ago"; }
function shell(o) {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#050b1f"><title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '"><link rel="canonical" href="' + esc(o.url) + '"><meta name="robots" content="' + (o.index ? "index, follow, max-image-preview:large" : "noindex, follow") + '"><meta property="og:type" content="website"><meta property="og:site_name" content="MILAN LIFE"><meta property="og:locale" content="en_IN"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + esc(o.url) + '"><meta property="og:image" content="' + BASE + '/assets/og-cover.jpg"><meta name="twitter:card" content="summary_large_image">' + FAV + '<script type="application/ld+json">' + JSON.stringify(o.ld).replace(/</g, "\\u003c") + '</script><style>' + CSS + '</style></head><body>' +
    '<header class="lv-top"><a href="/" class="lv-brand"><img src="/assets/milan-logo-circle.png" alt="" width="34" height="34">MILAN</a><nav class="lv-nav"><a class="lv-link" href="/live">Trending</a><a class="lv-link" href="/about">About</a><a class="lv-btn" href="/app">Join MILAN</a></nav></header>' +
    '<main class="lv' + (o.narrow ? " narrow" : "") + '">' + o.body + '</main>' +
    '<footer class="lv-foot"><span>&copy; ' + new Date().getUTCFullYear() + ' MILAN LIFE &middot; The privacy-first social network</span><nav><a href="/">Home</a><a href="/live">Trending now</a><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/contact">Contact</a></nav></footer>' +
    (o.script ? "<script>" + o.script + "</script>" : "") + "</body></html>";
}
function crumbs(list) { return { "@type": "BreadcrumbList", itemListElement: list.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: BASE + x[1] })) }; }

module.exports = function (app, ...rest) {
  const pool = rest.find((x) => x && typeof x.query === "function");
  if (!pool) { console.error("[live] no database pool, MILAN Live not started"); return; }
  pool.query("CREATE TABLE IF NOT EXISTS live_rooms (id INT AUTO_INCREMENT PRIMARY KEY, slug VARCHAR(90) NOT NULL UNIQUE, title VARCHAR(200) NOT NULL, geos VARCHAR(255) NOT NULL DEFAULT '', traffic INT NOT NULL DEFAULT 0, news_title VARCHAR(300) NULL, news_url VARCHAR(600) NULL, news_source VARCHAR(120) NULL, first_seen DATETIME NOT NULL, last_seen DATETIME NOT NULL, KEY (last_seen)) DEFAULT CHARSET=utf8mb4")
    .then(() => pool.query("ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NOT NULL DEFAULT 'search', ADD COLUMN IF NOT EXISTS video_id VARCHAR(20) NULL, ADD COLUMN IF NOT EXISTS channel VARCHAR(150) NULL, ADD INDEX IF NOT EXISTS idx_video (video_id)"))
    .then(() => { let busy = false; const run = () => { if (busy) return; busy = true; harvest(pool).catch((e) => console.error("[live]", e.message)).finally(() => { busy = false; }); }; setTimeout(run, 15000); setInterval(run, EVERY_MIN * 60e3).unref(); let ybusy = false; const yrun = () => { if (ybusy) return; ybusy = true; ytHarvest(pool).catch((e) => console.error("[live] yt", e.message)).finally(() => { ybusy = false; }); }; setTimeout(yrun, 45000); setInterval(yrun, YT_EVERY_H * 3600e3).unref(); })
    .catch((e) => console.error("[live] table:", e.message));

  app.get("/api/live/status", (req, res) => res.json(Object.assign({}, state, { youtube: ytState })));

  async function videoRoom(r, res) {
    const live = fresh(r), t = r.title, slug = r.slug, h = tag(slug.replace(/-[a-z0-9]+$/, "") || "video");
    let title = t + ": Watch and Discuss | MILAN LIFE"; if (title.length > 60) title = cut(t, 28) + ": Watch and Discuss | MILAN LIFE";
    const desc = cut(t + (r.channel ? " by " + r.channel : "") + " is trending on YouTube in " + where(r.geos) + ". Watch it and talk about it live on MILAN LIFE, the privacy-first social network.", 158);
    const others = rows(await pool.query("SELECT slug,title FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR AND slug<>? AND kind='youtube' ORDER BY traffic DESC LIMIT 14", [slug]));
    const body = '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; <a href="/live">Trending now</a> &rsaquo; YouTube</p>' +
      (live ? '<span class="badge"><span class="dot"></span>Trending on YouTube</span>' : '<span class="badge off"><span class="dot"></span>Was trending on YouTube</span>') +
      '<h1 class="hero sm">' + esc(t) + ': <span class="grad">watch and discuss</span></h1>' +
      '<div class="meta"><span class="pill">' + codes(r.geos, 6) + " " + esc(where(r.geos)) + '</span><span class="pill" style="color:#fdba74">' + FLAME + " " + views(r.traffic) + "</span>" + (r.channel ? '<span class="pill">' + esc(r.channel) + "</span>" : "") + "</div>" +
      '<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(r.video_id) + '" title="' + esc(t) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>' +
      '<p class="crumb">Video from YouTube. <a href="' + esc(r.news_url) + '" rel="nofollow noopener" target="_blank">Open on YouTube &#8599;</a></p>' +
      '<h2 class="sec">Join the conversation</h2><div class="join"><div><h3>Talk about this video on MILAN LIFE</h3><p>Share your take, follow other fans and chat in real time on the privacy-first social network. No ads, and nobody sells your data.</p>' +
      '<div class="ht">' + esc(h) + '<button id="cp" type="button" data-t="' + esc(h) + '">Copy</button></div>' +
      '<ol class="steps"><li><b>1</b>Create your free MILAN account.</li><li><b>2</b>Post with ' + esc(h) + ' so others watching this video find you.</li><li><b>3</b>Keep it friendly and respectful.</li></ol><a class="lv-btn big" href="/app">Start the discussion &rarr;</a></div></div>' +
      (others.length ? '<h2 class="sec">Also trending on YouTube</h2><div class="more">' + others.map((o) => '<a href="/live/' + esc(encodeURIComponent(o.slug)) + '">' + esc(o.title) + "</a>").join("") + "</div>" : "");
    res.set("Cache-Control", "public, max-age=300").type("html").send(shell({ title, desc, url: BASE + "/live/" + encodeURIComponent(slug), index: live, narrow: true, body, script: CLIENT_ROOM, ld: { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: t + ": watch and discuss", description: desc, url: BASE + "/live/" + encodeURIComponent(slug), inLanguage: "en", dateModified: new Date(r.last_seen).toISOString(), isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"], [t, "/live/" + encodeURIComponent(slug)]])] } }));
  }

  app.get("/live", async (req, res) => {
    try {
      const list = rows(await pool.query("SELECT slug,title,geos,traffic,news_title,last_seen FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR AND kind='search' ORDER BY traffic DESC, last_seen DESC LIMIT 300"));
      const cnt = new Map(); let newest = 0;
      list.forEach((r) => { String(r.geos || "").split(",").filter(Boolean).forEach((g) => cnt.set(g, (cnt.get(g) || 0) + 1)); newest = Math.max(newest, new Date(r.last_seen).getTime() || 0); });
      const top = [...cnt.entries()].sort((x, y) => y[1] - x[1]).slice(0, 16);
      const yt = rows(await pool.query("SELECT slug,title,traffic,video_id,channel FROM live_rooms WHERE kind='youtube' AND last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR ORDER BY traffic DESC LIMIT 24"));
      const cards = list.map((r, i) => '<a class="card' + (i < 3 ? " hot" : "") + '" href="/live/' + esc(encodeURIComponent(r.slug)) + '" data-g="' + esc(r.geos) + '" data-t="' + esc(String(r.title).toLowerCase()) + '">' + (i < 3 ? '<span class="hot-tag">Hot right now</span>' : "") + '<span class="rk">#' + (i + 1) + "</span><h3>" + esc(r.title) + "</h3>" + (r.news_title ? "<p>" + esc(r.news_title) + "</p>" : "") + '<div class="row">' + codes(r.geos, 4) + '<span class="vol">' + FLAME + fmt(r.traffic) + "</span></div></a>").join("");
      const body = '<span class="badge"><span class="dot"></span>Live &middot; updated every 10 minutes</span>' +
        '<h1 class="hero">Trending now<br><span class="grad">around the world</span></h1>' +
        '<p class="sub">What people are searching for right now across ' + Object.keys(GEOS).length + ' countries. Open any topic and talk about it live on MILAN LIFE, the privacy-first social network.</p>' +
        '<div class="stats"><div class="stat"><b>' + list.length + '</b><span>trending topics</span></div><div class="stat"><b>' + cnt.size + '</b><span>countries</span></div><div class="stat"><b>' + (newest ? ago(newest) : "now") + '</b><span>last update</span></div></div>' + ytSection(yt) +
        (list.length ? '<div class="tools"><label class="search">' + LOUPE + '<input id="q" type="search" placeholder="Search trending topics" aria-label="Search trending topics" autocomplete="off"></label><div class="chips" role="group" aria-label="Filter by country"><button class="chip on" data-g="">All countries</button>' + top.map((x) => '<button class="chip" data-g="' + esc(x[0]) + '">' + esc(GEOS[x[0]] || x[0]) + " &middot; " + x[1] + "</button>").join("") + "</div></div>" +
          '<div class="grid">' + cards + '</div><div class="empty" id="empty">No trending topic matches your search.</div>'
          : '<div class="empty" style="display:block">New topics are being collected. Please check back in a few minutes.</div>');
      res.set("Cache-Control", "public, max-age=120").type("html").send(shell({ title: "Trending Now Worldwide: Live Discussions | MILAN LIFE", desc: "See what the world is searching for right now, across " + Object.keys(GEOS).length + " countries, and join live discussions on every trending topic on MILAN LIFE.", url: BASE + "/live", index: true, body, script: CLIENT_LIST, ld: { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name: "Trending now around the world", url: BASE + "/live", isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"]])] } }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });

  // ---- MILAN Live country pages: a page for every country. Real Google trends where Google publishes them; where it does not, nearby countries, clearly labelled. ----
  const NODATA = {"AD": "Andorra", "AF": "Afghanistan", "AG": "Antigua and Barbuda", "BB": "Barbados", "BI": "Burundi", "BN": "Brunei", "BS": "Bahamas", "BT": "Bhutan", "BW": "Botswana", "BZ": "Belize", "CF": "Central African Republic", "CG": "Congo", "CN": "China", "CU": "Cuba", "CV": "Cape Verde", "DJ": "Djibouti", "DM": "Dominica", "ER": "Eritrea", "FJ": "Fiji", "FM": "Micronesia", "GA": "Gabon", "GD": "Grenada", "GM": "Gambia", "GN": "Guinea", "GQ": "Equatorial Guinea", "GW": "Guinea-Bissau", "GY": "Guyana", "IS": "Iceland", "KI": "Kiribati", "KM": "Comoros", "KN": "Saint Kitts and Nevis", "KP": "North Korea", "LA": "Laos", "LC": "Saint Lucia", "LI": "Liechtenstein", "LR": "Liberia", "LS": "Lesotho", "LU": "Luxembourg", "MC": "Monaco", "ME": "Montenegro", "MG": "Madagascar", "MH": "Marshall Islands", "MN": "Mongolia", "MR": "Mauritania", "MT": "Malta", "MU": "Mauritius", "MV": "Maldives", "MW": "Malawi", "NA": "Namibia", "NE": "Niger", "NR": "Nauru", "PG": "Papua New Guinea", "PW": "Palau", "RW": "Rwanda", "SB": "Solomon Islands", "SC": "Seychelles", "SD": "Sudan", "SL": "Sierra Leone", "SM": "San Marino", "SO": "Somalia", "SR": "Suriname", "SS": "South Sudan", "ST": "Sao Tome and Principe", "SZ": "Eswatini", "TD": "Chad", "TG": "Togo", "TJ": "Tajikistan", "TL": "Timor-Leste", "TO": "Tonga", "TV": "Tuvalu", "VA": "Vatican City", "VC": "Saint Vincent and the Grenadines", "VU": "Vanuatu", "WS": "Samoa"};
  const NEAR = {"AD": ["ES", "FR"], "AF": ["PK", "IR", "UZ", "TM", "TJ"], "AG": ["DO", "PR", "JM", "TT"], "BB": ["TT", "JM", "DO"], "BI": ["TZ", "CD", "UG", "KE"], "BN": ["MY", "SG", "ID", "PH"], "BS": ["US", "JM", "DO"], "BT": ["IN", "NP", "BD"], "BW": ["ZA", "ZW", "ZM"], "BZ": ["MX", "GT", "HN"], "CF": ["CM", "CD", "NG"], "CG": ["CD", "CM", "AO"], "CN": ["HK", "TW", "MO", "KR", "JP"], "CU": ["MX", "DO", "PR", "JM", "US"], "CV": ["SN", "PT", "BR"], "DJ": ["ET", "YE", "KE", "SA"], "DM": ["DO", "PR", "TT"], "ER": ["ET", "SA", "EG"], "FJ": ["NZ", "AU"], "FM": ["GU", "PH", "JP", "AU"], "GA": ["CM", "CD", "NG"], "GD": ["TT", "DO", "VE"], "GM": ["SN", "NG", "GH"], "GN": ["SN", "CI", "NG"], "GQ": ["CM", "NG"], "GW": ["SN", "CI", "GH"], "GY": ["TT", "VE", "BR"], "IS": ["NO", "DK", "GB"], "KI": ["AU", "NZ"], "KM": ["TZ", "KE", "ZA"], "KN": ["DO", "PR", "TT"], "KP": ["KR", "JP"], "LA": ["TH", "VN", "KH"], "LC": ["TT", "DO", "PR"], "LI": ["CH", "AT", "DE"], "LR": ["CI", "GH", "NG"], "LS": ["ZA"], "LU": ["BE", "FR", "DE"], "MC": ["FR", "IT"], "ME": ["RS", "HR", "BA"], "MG": ["ZA", "KE", "TZ"], "MH": ["GU", "AU", "US"], "MN": ["KZ", "RU", "KR", "JP"], "MR": ["MA", "SN", "DZ"], "MT": ["IT", "GB"], "MU": ["ZA", "IN", "KE"], "MV": ["IN", "LK"], "MW": ["ZM", "TZ", "MZ", "ZA"], "NA": ["ZA", "AO", "ZM"], "NE": ["NG", "DZ", "BF"], "NR": ["AU", "NZ"], "PG": ["AU", "ID", "PH"], "PW": ["PH", "GU", "JP"], "RW": ["UG", "TZ", "KE"], "SB": ["AU", "NZ"], "SC": ["KE", "IN", "ZA"], "SD": ["EG", "SA", "ET"], "SL": ["GH", "NG", "CI"], "SM": ["IT"], "SO": ["KE", "ET", "YE"], "SR": ["BR", "TT", "NL"], "SS": ["UG", "KE", "ET"], "ST": ["NG", "GH", "CM"], "SZ": ["ZA", "MZ"], "TD": ["NG", "CM", "LY"], "TG": ["GH", "BJ", "NG"], "TJ": ["UZ", "KZ", "KG"], "TL": ["ID", "AU"], "TO": ["NZ", "AU"], "TV": ["NZ", "AU"], "VA": ["IT"], "VC": ["TT", "DO"], "VU": ["AU", "NZ", "NC"], "WS": ["NZ", "AU"]};
  const flagOf = (c) => String.fromCodePoint(...String(c).split("").map((x) => 127397 + x.charCodeAt(0)));
  const cslug = (n) => String(n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ALLC = Object.assign({}, NODATA, GEOS);
  const BYSLUG = {}; Object.keys(ALLC).forEach((c) => { BYSLUG[cslug(ALLC[c])] = c; });
  const ccache = new Map();
  const geoList = (g) => String(g || "").toUpperCase().split(/[^A-Z]+/).filter((x) => x.length === 2);
  async function trendsFor(code, limit) {
    const k = code + ":" + limit, hit = ccache.get(k);
    if (hit && hit.t > Date.now()) return hit.v;
    const v = rows(await pool.query("SELECT slug,title,traffic,geos,news_title,news_source FROM live_rooms WHERE kind='search' AND last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR AND geos LIKE ? ORDER BY traffic DESC LIMIT " + ((limit | 0) * 2), ["%" + code + "%"])).filter((r) => geoList(r.geos).includes(code)).slice(0, limit);
    if (ccache.size > 800) ccache.clear();
    ccache.set(k, { t: Date.now() + 5 * 60 * 1000, v: v });
    return v;
  }
  async function ccounts() {
    const hit = ccache.get("__counts"); if (hit && hit.t > Date.now()) return hit.v;
    const n = {}; rows(await pool.query("SELECT geos FROM live_rooms WHERE kind='search' AND last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR")).forEach((r) => geoList(r.geos).forEach((g) => { n[g] = (n[g] || 0) + 1; }));
    ccache.set("__counts", { t: Date.now() + 5 * 60 * 1000, v: n }); return n;
  }
  const CCSS = '<style>.clist{list-style:none;padding:0;margin:8px 0 18px;counter-reset:c}.clist li{counter-increment:c;padding:12px 0 12px 36px;position:relative;border-bottom:1px solid rgba(255,255,255,.07)}.clist li:before{content:counter(c);position:absolute;left:0;top:12px;width:26px;text-align:right;color:#8f88a8;font-weight:700}.clist a{font-weight:600;font-size:16px}.clist .cm,.clist .cn{display:block;font-size:13px;color:#9aa3b8;margin-top:3px}.cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px;margin:12px 0 20px}.cgrid a{display:block;padding:9px 12px;border:1px solid rgba(255,255,255,.08);border-radius:12px;text-decoration:none}.cgrid a small{display:block;color:#8f88a8;font-size:12px;margin-top:2px}.cnote{padding:14px 16px;border:1px solid rgba(253,186,116,.35);border-radius:12px;background:rgba(253,186,116,.06);margin:14px 0}.cfaq h3{font-size:16px;margin:16px 0 4px}.cfaq p{margin:0;color:#c9cee0}</style>';
  function tlist(list) {
    return '<ol class="clist">' + list.map((r) => '<li><a href="/live/' + encodeURIComponent(r.slug) + '">' + esc(r.title) + '</a><span class="cm">About ' + fmt(r.traffic) + ' searches' + (r.news_source ? ' &middot; ' + esc(r.news_source) : '') + '</span>' + (r.news_title ? '<span class="cn">' + esc(r.news_title) + '</span>' : '') + '</li>').join("") + '</ol>';
  }
  const POPULAR = ["IN", "US", "GB", "BR", "ID", "PK", "NG", "DE", "JP", "MX", "PH", "BD", "FR", "ZA", "AE", "SA"];
  app.get("/live/countries", async (req, res) => {
    try {
      const n = await ccounts(), byName = (a, b) => ALLC[a].localeCompare(ALLC[b]);
      const cell = (c) => '<a href="/live/country/' + cslug(ALLC[c]) + '">' + flagOf(c) + ' ' + esc(ALLC[c]) + '<small>' + (GEOS[c] ? (n[c] ? n[c] + ' trending now' : 'Live Google trends') : 'Nearby trends') + '</small></a>';
      const withData = Object.keys(GEOS).sort(byName), without = Object.keys(NODATA).filter((c) => !GEOS[c]).sort(byName);
      const total = withData.length + without.length;
      const body = CCSS + '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; <a href="/live">Trending now</a> &rsaquo; Countries</p><h1 class="hero sm">What is trending in <span class="grad">every country</span></h1><p class="sub">Pick a country to see the searches rising fastest there right now. MILAN Live reads Google\'s public Trending now data for ' + withData.length + ' countries every few minutes. For the other ' + without.length + ', Google does not publish trends, so we show nearby countries instead and say so clearly.</p>' +
        '<h2 class="sec">Countries with live Google trends (' + withData.length + ')</h2><div class="cgrid">' + withData.map(cell).join("") + '</div>' +
        '<h2 class="sec">Countries without Google trend data (' + without.length + ')</h2><div class="cgrid">' + without.map(cell).join("") + '</div>';
      const ld = { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name: "What is trending in every country", url: BASE + "/live/countries", description: "Live Google trends for " + withData.length + " countries and nearby trends for " + without.length + " more.", isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" }, mainEntity: { "@type": "ItemList", numberOfItems: total, itemListElement: withData.concat(without).map((c, i) => ({ "@type": "ListItem", position: i + 1, name: ALLC[c], url: BASE + "/live/country/" + cslug(ALLC[c]) })) } }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"], ["Countries", "/live/countries"]])] };
      res.set("Cache-Control", "public, max-age=300");
      res.type("html").send(shell({ title: "What Is Trending in Every Country Right Now | MILAN LIFE", desc: cut("Live Google trends for " + withData.length + " countries, updated every few minutes, plus clearly labelled nearby trends for " + without.length + " more. Pick a country on MILAN LIFE.", 158), url: BASE + "/live/countries", index: true, body: body, ld: ld }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });
  app.get("/live/country/:c", async (req, res) => {
    try {
      const code = BYSLUG[String(req.params.c || "").toLowerCase()];
      if (!code) return res.status(404).type("html").send(shell({ title: "Country not found | MILAN LIFE", desc: "This country page does not exist on MILAN LIFE.", url: BASE + "/live/countries", index: false, narrow: true, body: '<h1 class="hero sm">Country not found</h1><p class="sub"><a href="/live/countries">See every country</a></p>', ld: {} }));
      const name = ALLC[code], slug = cslug(name), url = BASE + "/live/country/" + slug, has = !!GEOS[code];
      let body = CCSS + '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; <a href="/live">Trending now</a> &rsaquo; <a href="/live/countries">Countries</a> &rsaquo; ' + esc(name) + '</p><h1 class="hero sm">' + flagOf(code) + ' What is trending in ' + esc(name) + ' <span class="grad">right now</span></h1>';
      let items = [], count = 0, near = [], firstNear = null;
      if (has) {
        items = await trendsFor(code, 30); count = items.length;
        body += '<p class="sub">The searches rising fastest on Google in ' + esc(name) + ' over the last ' + LIVE_HOURS + ' hours, refreshed every few minutes. Open any topic to see why it is trending and talk about it live on MILAN.</p>';
        body += items.length ? '<h2 class="sec">Top trending searches in ' + esc(name) + '</h2>' + tlist(items) : '<div class="cnote">Nothing is trending in ' + esc(name) + ' at this moment. The list refreshes every few minutes.</div>';
      } else {
        near = (NEAR[code] || []).filter((x) => GEOS[x]).slice(0, 3);
        body += '<div class="cnote">Google does not publish live search trends for ' + esc(name) + ', so MILAN cannot show what is trending there. Below is what is trending in nearby ' + (near.length ? near.map((x) => esc(GEOS[x])).join(", ") : "countries") + ', clearly labelled as nearby.</div>';
        for (const x of near) {
          const l = await trendsFor(x, 10); count += l.length;
          if (l.length) { if (!firstNear) firstNear = { c: x, t: l[0] }; body += '<h2 class="sec">' + flagOf(x) + ' Trending in ' + esc(GEOS[x]) + ' (nearby)</h2>' + tlist(l) + '<p><a href="/live/country/' + cslug(GEOS[x]) + '">All trends in ' + esc(GEOS[x]) + ' &rarr;</a></p>'; }
        }
      }
      const faq = has ? [
        ["What is trending in " + name + " today?", items.length ? "Right now the top trending search in " + name + " is " + items[0].title + ", with about " + fmt(items[0].traffic) + " searches. The full list above is refreshed every few minutes." : "Nothing is trending in " + name + " at this exact moment. The list refreshes every few minutes."],
        ["Where does this data come from?", "From Google's public Trending now data for " + name + ". MILAN Live reads it every few minutes and opens a live discussion room for every topic."],
        ["How long does a topic stay on this page?", "A topic stays for " + LIVE_HOURS + " hours after it was last seen trending in " + name + "."]
      ] : [
        ["Why can't I see trends for " + name + "?", "Google does not publish live search trend data for " + name + ". MILAN only shows trends that come from real data, so this page shows nearby countries instead and labels them clearly."],
        ["What is trending near " + name + "?", firstNear ? "In nearby " + GEOS[firstNear.c] + ", the top trending search right now is " + firstNear.t.title + "." : "The nearby lists above refresh every few minutes."],
        ["Where does this data come from?", "From Google's public Trending now data for the nearby countries listed on this page, refreshed every few minutes."]
      ];
      body += '<h2 class="sec">Questions</h2><div class="cfaq">' + faq.map((q) => '<h3>' + esc(q[0]) + '</h3><p>' + esc(q[1]) + '</p>').join("") + '</div>';
      const more = POPULAR.filter((x) => x !== code && GEOS[x]).slice(0, 12).concat(near.filter((x) => POPULAR.indexOf(x) < 0));
      body += '<h2 class="sec">Trending in other countries</h2><div class="cgrid">' + more.map((x) => '<a href="/live/country/' + cslug(ALLC[x]) + '">' + flagOf(x) + ' ' + esc(ALLC[x]) + '</a>').join("") + '</div><p><a class="lv-btn" href="/live/countries">See all ' + Object.keys(ALLC).length + ' countries</a> <a class="lv-btn" href="/live">Trending worldwide</a></p>';
      let title = has ? "Trending in " + name + " Today: Top Google Searches | MILAN LIFE" : "What Is Trending in " + name + "? | MILAN LIFE";
      if (title.length > 65) title = has ? "Trending in " + name + " Today | MILAN LIFE" : cut(name, 30) + ": Trending Nearby | MILAN LIFE";
      const desc = has ? cut("See what " + name + " is searching for right now: the top trending Google searches in " + name + ", refreshed every few minutes, with live discussions on MILAN LIFE.", 158) : cut("Google does not publish live trends for " + name + ". See what is trending in nearby countries instead, clearly labelled and refreshed every few minutes on MILAN LIFE.", 158);
      const graph = [{ "@type": "CollectionPage", name: (has ? "Trending in " : "Trends near ") + name, url: url, description: desc, about: { "@type": "Country", name: name }, isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, { "@type": "FAQPage", mainEntity: faq.map((q) => ({ "@type": "Question", name: q[0], acceptedAnswer: { "@type": "Answer", text: q[1] } })) }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"], ["Countries", "/live/countries"], [name, "/live/country/" + slug]])];
      if (items.length) graph[0].mainEntity = { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.title, url: BASE + "/live/" + encodeURIComponent(r.slug) })) };
      res.set("Cache-Control", "public, max-age=300");
      res.type("html").send(shell({ title: title, desc: desc, url: url, index: count >= 3, body: body, ld: { "@context": "https://schema.org", "@graph": graph } }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });
  app.get("/sitemap-live-countries.xml", (req, res) => {
    const d = new Date().toISOString().slice(0, 10);
    const u = ['<url><loc>' + BASE + '/live/countries</loc><lastmod>' + d + '</lastmod><changefreq>hourly</changefreq></url>'].concat(Object.keys(ALLC).map((c) => '<url><loc>' + BASE + '/live/country/' + cslug(ALLC[c]) + '</loc><lastmod>' + d + '</lastmod><changefreq>' + (GEOS[c] ? 'hourly' : 'daily') + '</changefreq></url>'));
    res.set("Cache-Control", "public, max-age=3600");
    res.type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + u.join("") + '</urlset>');
  });
  app.get("/live/:slug", async (req, res) => {
    try {
      const slug = String(req.params.slug || "");
      const r = /^[\p{L}\p{N}\p{M}-]{2,90}$/u.test(slug) ? rows(await pool.query("SELECT * FROM live_rooms WHERE slug=?", [slug]))[0] : null;
      if (!r) return res.status(404).type("html").send(shell({ title: "Topic not found | MILAN LIFE", desc: "This trending topic is no longer available on MILAN LIFE.", url: BASE + "/live", index: false, narrow: true, body: '<span class="badge off"><span class="dot"></span>No longer trending</span><h1 class="hero sm">This topic has cooled down</h1><p class="sub">See what the world is talking about right now.</p><p style="margin-top:24px"><a class="lv-btn big" href="/live">See trending now</a></p>', ld: {} }));
      if (r.kind === "youtube") return videoRoom(r, res);
      const live = fresh(r), t = r.title, h = tag(r.slug);
      let title = t + ": Live Fan Discussion | MILAN LIFE"; if (title.length > 60) title = t + ": Live Discussion | MILAN LIFE"; if (title.length > 60) title = cut(t, 30) + ": Live Discussion | MILAN LIFE";
      const desc = cut(t + " is trending in " + where(r.geos) + ". Talk about it live with other people on MILAN LIFE, the privacy-first social network with no ads.", 158);
      const others = rows(await pool.query("SELECT slug,title FROM live_rooms WHERE last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR AND slug<>? AND kind='search' ORDER BY traffic DESC LIMIT 14", [slug]));
      const news = r.news_title ? '<div class="news"><p class="q">&ldquo;' + esc(r.news_title) + '&rdquo;</p>' + (r.news_url ? '<a href="' + esc(r.news_url) + '" rel="nofollow noopener" target="_blank">Read the full story' + (r.news_source ? " on " + esc(r.news_source) : "") + " &#8599;</a>" : "") + "</div>" : '<div class="news"><p class="q">Details are still coming in.</p></div>';
      const body = '<p class="crumb"><a href="/">MILAN LIFE</a> &rsaquo; <a href="/live">Trending now</a> &rsaquo; ' + esc(t) + "</p>" +
        (live ? '<span class="badge"><span class="dot"></span>Trending now</span>' : '<span class="badge off"><span class="dot"></span>Was trending</span>') +
        '<h1 class="hero sm">' + esc(t) + ': <span class="grad">live discussion</span></h1>' +
        '<div class="meta"><span class="pill">' + codes(r.geos, 6) + " " + esc(where(r.geos)) + '</span><span class="pill" style="color:#fdba74">' + FLAME + " about " + fmt(r.traffic) + ' searches</span><span class="pill">First seen ' + esc(day(r.first_seen)) + "</span></div>" +
        '<h2 class="sec">What is happening</h2>' + news +
        '<h2 class="sec">Join the conversation</h2><div class="join"><div><h3>Talk about ' + esc(t) + ' on MILAN LIFE</h3><p>Share your take, follow other fans and chat in real time on the privacy-first social network. No ads, and nobody sells your data.</p>' +
        '<div class="ht">' + esc(h) + '<button id="cp" type="button" data-t="' + esc(h) + '">Copy</button></div>' +
        '<ol class="steps"><li><b>1</b>Create your free MILAN account.</li><li><b>2</b>Post with ' + esc(h) + ' so others following this topic find you.</li><li><b>3</b>Keep it friendly and respectful.</li></ol><a class="lv-btn big" href="/app">Start the discussion &rarr;</a></div></div>' +
        (others.length ? '<h2 class="sec">Also trending</h2><div class="more">' + others.map((o) => '<a href="/live/' + esc(encodeURIComponent(o.slug)) + '">' + esc(o.title) + "</a>").join("") + "</div>" : "");
      const gl = String(r.geos || "").split(",").filter(Boolean), rich = !!r.news_title || Number(r.traffic) >= 1000 || gl.length >= 2;
      const hrs = Math.max(1, Math.round((new Date(r.last_seen).getTime() - new Date(r.first_seen).getTime()) / 3600e3));
      const names = gl.map((g) => GEOS[g] || ALLC[g] || g);
      const faq = [
        ["Why is " + t + " trending?", r.news_title ? "The search spike follows news coverage: \u201c" + r.news_title + "\u201d" + (r.news_source ? " (" + r.news_source + ")" : "") + "." : "People in " + where(r.geos) + " started searching for " + t + " on " + day(r.first_seen) + ". Details are still coming in."],
        ["Where is " + t + " trending?", names.length === 1 ? "In " + names[0] + "." : "In " + names.length + " countries: " + names.join(", ") + "."],
        ["How popular is " + t + "?", "About " + fmt(r.traffic) + " searches at its peak, according to Google Trends. It was first seen on " + day(r.first_seen) + (hrs > 1 ? " and stayed in the trends for about " + hrs + " hours" : "") + "."]
      ];
      let more = [];
      if (gl[0]) { try { more = (await trendsFor(gl[0], 9)).filter((o) => o.slug !== slug).slice(0, 8); } catch (e) {} }
      const extra = CCSS + (gl.length ? '<h2 class="sec">Where ' + esc(t) + ' is trending</h2><div class="cgrid">' + gl.map((g) => '<a href="/live/country/' + cslug(ALLC[g] || g) + '">' + flagOf(g) + ' ' + esc(GEOS[g] || g) + '<small>See all trends</small></a>').join("") + '</div>' : "") +
        '<h2 class="sec">Questions about ' + esc(t) + '</h2><div class="cfaq">' + faq.map((q) => '<h3>' + esc(q[0]) + '</h3><p>' + esc(q[1]) + '</p>').join("") + '</div>' +
        (more.length ? '<h2 class="sec">More trending in ' + esc(GEOS[gl[0]] || gl[0]) + '</h2>' + tlist(more) + '<p><a href="/live/country/' + cslug(ALLC[gl[0]] || gl[0]) + '">All trends in ' + esc(GEOS[gl[0]] || gl[0]) + ' &rarr;</a></p>' : "");
      const page = BASE + "/live/" + encodeURIComponent(slug);
      res.set("Cache-Control", "public, max-age=300").type("html").send(shell({ title, desc, url: page, index: live && rich, narrow: true, body: body + extra, script: CLIENT_ROOM, ld: { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: t + ": live discussion", description: desc, url: page, inLanguage: "en", datePublished: new Date(r.first_seen).toISOString(), dateModified: new Date(r.last_seen).toISOString(), about: { "@type": "Thing", name: t }, isPartOf: { "@type": "WebSite", name: "MILAN LIFE", url: BASE + "/" } }, { "@type": "FAQPage", mainEntity: faq.map((q) => ({ "@type": "Question", name: q[0], acceptedAnswer: { "@type": "Answer", text: q[1] } })) }, crumbs([["MILAN LIFE", "/"], ["Trending now", "/live"], [t, "/live/" + encodeURIComponent(slug)]])] } }));
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });

  app.get("/sitemap-live.xml", async (req, res) => {
    try {
      const list = rows(await pool.query("SELECT slug,last_seen FROM live_rooms WHERE (news_title IS NOT NULL AND news_title<>'' OR traffic>=1000 OR geos LIKE '%,%') AND last_seen > NOW() - INTERVAL " + LIVE_HOURS + " HOUR ORDER BY last_seen DESC LIMIT 5000"));
      const today = new Date().toISOString().slice(0, 10);
      res.set("Cache-Control", "public, max-age=900").type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + BASE + '/live</loc><lastmod>' + today + '</lastmod></url>\n' + list.map((r) => "  <url><loc>" + BASE + "/live/" + esc(encodeURIComponent(r.slug)) + "</loc><lastmod>" + new Date(r.last_seen).toISOString().slice(0, 10) + "</lastmod></url>").join("\n") + "\n</urlset>\n");
    } catch (e) { res.status(500).type("text").send("Temporarily unavailable"); }
  });
};
