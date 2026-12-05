"use strict";
// MILAN city pages: live weather, air quality and what people are reading, rendered on the server for search engines.
const fs = require("fs");
const path = require("path");

const BASE = "https://milanlife.in";
const UA = { "User-Agent": "MILAN/1.0 (https://milanlife.in)" };
const RAW = [
  ["mumbai","Mumbai","मुंबई","Maharashtra","India","IN",19.076,72.8777],
  ["delhi","Delhi","दिल्ली","Delhi","India","IN",28.6139,77.209],
  ["bengaluru","Bengaluru","बेंगलुरु","Karnataka","India","IN",12.9716,77.5946],
  ["hyderabad","Hyderabad","हैदराबाद","Telangana","India","IN",17.385,78.4867],
  ["ahmedabad","Ahmedabad","अहमदाबाद","Gujarat","India","IN",23.0225,72.5714],
  ["chennai","Chennai","चेन्नई","Tamil Nadu","India","IN",13.0827,80.2707],
  ["kolkata","Kolkata","कोलकाता","West Bengal","India","IN",22.5726,88.3639],
  ["pune","Pune","पुणे","Maharashtra","India","IN",18.5204,73.8567],
  ["jaipur","Jaipur","जयपुर","Rajasthan","India","IN",26.9124,75.7873],
  ["lucknow","Lucknow","लखनऊ","Uttar Pradesh","India","IN",26.8467,80.9462],
  ["kanpur","Kanpur","कानपुर","Uttar Pradesh","India","IN",26.4499,80.3319],
  ["nagpur","Nagpur","नागपुर","Maharashtra","India","IN",21.1458,79.0882],
  ["indore","Indore","इंदौर","Madhya Pradesh","India","IN",22.7196,75.8577],
  ["bhopal","Bhopal","भोपाल","Madhya Pradesh","India","IN",23.2599,77.4126],
  ["patna","Patna","पटना","Bihar","India","IN",25.5941,85.1376],
  ["vadodara","Vadodara","वडोदरा","Gujarat","India","IN",22.3072,73.1812],
  ["ludhiana","Ludhiana","लुधियाना","Punjab","India","IN",30.901,75.8573],
  ["agra","Agra","आगरा","Uttar Pradesh","India","IN",27.1767,78.0081],
  ["varanasi","Varanasi","वाराणसी","Uttar Pradesh","India","IN",25.3176,82.9739],
  ["prayagraj","Prayagraj","प्रयागराज","Uttar Pradesh","India","IN",25.4358,81.8463],
  ["noida","Noida","नोएडा","Uttar Pradesh","India","IN",28.5355,77.391],
  ["gurugram","Gurugram","गुरुग्राम","Haryana","India","IN",28.4595,77.0266],
  ["chandigarh","Chandigarh","चंडीगढ़","Chandigarh","India","IN",30.7333,76.7794],
  ["surat","Surat","सूरत","Gujarat","India","IN",21.1702,72.8311],
  ["visakhapatnam","Visakhapatnam","विशाखापत्तनम","Andhra Pradesh","India","IN",17.6868,83.2185],
  ["kochi","Kochi","कोच्चि","Kerala","India","IN",9.9312,76.2673],
  ["coimbatore","Coimbatore","कोयंबटूर","Tamil Nadu","India","IN",11.0168,76.9558],
  ["guwahati","Guwahati","गुवाहाटी","Assam","India","IN",26.1445,91.7362],
  ["bhubaneswar","Bhubaneswar","भुवनेश्वर","Odisha","India","IN",20.2961,85.8245],
  ["dehradun","Dehradun","देहरादून","Uttarakhand","India","IN",30.3165,78.0322],
  ["london","London","","England","United Kingdom","GB",51.5072,-0.1276],
  ["new-york","New York","","New York","United States","US",40.7128,-74.006],
  ["san-francisco","San Francisco","","California","United States","US",37.7749,-122.4194],
  ["los-angeles","Los Angeles","","California","United States","US",34.0522,-118.2437],
  ["chicago","Chicago","","Illinois","United States","US",41.8781,-87.6298],
  ["toronto","Toronto","","Ontario","Canada","CA",43.6532,-79.3832],
  ["dubai","Dubai","","Dubai","United Arab Emirates","AE",25.2048,55.2708],
  ["doha","Doha","","","Qatar","QA",25.2854,51.531],
  ["riyadh","Riyadh","","","Saudi Arabia","SA",24.7136,46.6753],
  ["singapore","Singapore","","","Singapore","SG",1.3521,103.8198],
  ["kuala-lumpur","Kuala Lumpur","","","Malaysia","MY",3.139,101.6869],
  ["sydney","Sydney","","New South Wales","Australia","AU",-33.8688,151.2093],
  ["melbourne","Melbourne","","Victoria","Australia","AU",-37.8136,144.9631],
  ["paris","Paris","","Ile-de-France","France","FR",48.8566,2.3522],
  ["berlin","Berlin","","","Germany","DE",52.52,13.405],
  ["tokyo","Tokyo","","","Japan","JP",35.6762,139.6503],
  ["kathmandu","Kathmandu","","","Nepal","NP",27.7172,85.324],
  ["dhaka","Dhaka","","","Bangladesh","BD",23.8103,90.4125],
  ["colombo","Colombo","","","Sri Lanka","LK",6.9271,79.8612]
];
const CITIES = RAW.map(c => ({ slug: c[0], name: c[1], hi: c[2], region: c[3], country: c[4], cc: c[5], lat: c[6], lon: c[7] }));
const BY = Object.fromEntries(CITIES.map(c => [c.slug, c]));
const LOCAL = { IN: "hi", JP: "ja", FR: "fr", DE: "de", NP: "ne", BD: "bn", LK: "si", MY: "ms", QA: "ar", SA: "ar", AE: "ar" };
const WX = { 0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Rain showers", 82: "Heavy rain showers", 85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail" };
const BLOCK = /(xxx|porn|sex|nude|naked|onlyfans|xnxx|xvideos|hentai|erotic|blue_film|ब्लू_मूवी|सेक्स|नग्न)/i;
const MAINPAGES = /^(Main_Page|मुखपृष्ठ|メインページ|Wikipedia)$/;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cache = new Map();
async function getJSON(url, ms) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms || 6000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function cached(key, ttl, fn) {
  const v = cache.get(key);
  if (v && Date.now() - v.t < ttl) return v.d;
  try { const d = await fn(); cache.set(key, { t: Date.now(), d }); return d; }
  catch (e) { return v ? v.d : null; }
}
const weather = c => cached("wx:" + c.slug, 20 * 60e3, () => getJSON("https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=auto&forecast_days=3"));
const air = c => cached("aq:" + c.slug, 30 * 60e3, () => getJSON("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + c.lat + "&longitude=" + c.lon + "&current=us_aqi,pm2_5,pm10&timezone=auto"));

const trendStore = new Map(), inflight = new Set();
async function fetchTrending(cc) {
  for (const back of [1, 2, 3]) {
    const d = new Date(Date.now() - back * 864e5);
    const ymd = d.getUTCFullYear() + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + String(d.getUTCDate()).padStart(2, "0");
    try {
      const j = await getJSON("https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/" + cc + "/all-access/" + ymd, 8000);
      const arts = ((j.items || [])[0] || {}).articles || [];
      const out = [];
      for (const a of arts) {
        const t = String(a.article || ""), proj = String(a.project || "en.wikipedia"), lang = proj.split(".")[0];
        if (!/wikipedia$/.test(proj) || t.includes(":") || MAINPAGES.test(t) || BLOCK.test(t) || t.length < 3) continue;
        if (lang !== "en" && lang !== LOCAL[cc]) continue;
        out.push({ title: t.replace(/_/g, " "), url: "https://" + proj + ".org/wiki/" + encodeURIComponent(t) });
        if (out.length >= 8) break;
      }
      if (out.length) return { day: ymd.replace(/\//g, "-"), items: out };
    } catch (e) {}
  }
  return null;
}
async function trendingRefresh(cc) {
  if (inflight.has(cc)) return;
  inflight.add(cc);
  try { const d = await fetchTrending(cc); if (d) trendStore.set(cc, { t: Date.now(), d }); } catch (e) {}
  inflight.delete(cc);
}
function trendingNow(cc) {
  const v = trendStore.get(cc);
  if (!v || Date.now() - v.t > 6 * 3600e3) trendingRefresh(cc);
  return v ? v.d : null;
}

function aqiBand(a) {
  if (a == null) return null;
  if (a <= 50) return { label: "Good", tone: "good", tip: "Air quality is good. A fine day to be outdoors." };
  if (a <= 100) return { label: "Moderate", tone: "ok", tip: "Acceptable for most people. Unusually sensitive people may want to limit long outdoor exertion." };
  if (a <= 150) return { label: "Unhealthy for sensitive groups", tone: "warn", tip: "Children, older adults and people with heart or lung conditions should reduce long or heavy outdoor exertion." };
  if (a <= 200) return { label: "Unhealthy", tone: "bad", tip: "Everyone may begin to feel effects. Reduce long or heavy outdoor exertion; sensitive groups should avoid it." };
  if (a <= 300) return { label: "Very unhealthy", tone: "bad", tip: "Health alert: avoid long or heavy outdoor exertion and consider keeping windows closed." };
  return { label: "Hazardous", tone: "bad", tip: "Emergency conditions: avoid outdoor activity where possible." };
}
function tips(w, aq) {
  const t = [];
  if (!w || !w.current) return t;
  const c = w.current, d = w.daily || {}, code = c.weather_code, feels = c.apparent_temperature, rain = (d.precipitation_probability_max || [])[0];
  if (feels <= 5) t.push("It feels very cold. Wear warm layers, a cap and gloves if you head out early or late.");
  else if (feels <= 14) t.push("Cool weather. A light jacket or sweater will keep you comfortable, especially in the evening.");
  else if (feels >= 40) t.push("Extreme heat. Drink water often, avoid the midday sun and check on older family members.");
  else if (feels >= 33) t.push("Hot day ahead. Stay hydrated and prefer shade between noon and 4 pm.");
  if (code === 45 || code === 48) t.push("Fog can reduce visibility. Drive slowly with low-beam lights and allow extra travel time.");
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (rain != null && rain >= 60)) t.push("Rain is likely. Carry an umbrella and expect slower traffic.");
  if (code >= 95) t.push("Thunderstorms are possible. Stay indoors during lightning and unplug sensitive electronics.");
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) t.push("Snow is expected. Wear shoes with good grip and travel only if needed.");
  if (c.wind_speed_10m >= 35) t.push("Strong winds. Secure loose items on balconies and rooftops.");
  const b = aqiBand(aq && aq.current ? aq.current.us_aqi : null);
  if (b && b.tone !== "good") t.push(b.tip);
  if (!t.length) t.push("Pleasant conditions. A good day to step out, meet friends and share the moment on MILAN.");
  return t;
}
function dist(a, b) {
  const toR = x => x * Math.PI / 180, dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}
const nearby = (c, n) => CITIES.filter(x => x !== c).map(x => ({ x, d: dist(c, x) + (x.cc === c.cc ? 0 : 20000) })).sort((a, b) => a.d - b.d).slice(0, n).map(o => o.x);

let OG_IMG = BASE + "/favicon.ico";
try {
  const h = fs.readFileSync(path.join(__dirname, "../../frontend/index.html"), "utf8");
  const m = h.match(/property=["']og:image["'][^>]*content=["']([^"']+)/i) || h.match(/content=["']([^"']+)["'][^>]*property=["']og:image/i);
  if (m) OG_IMG = /^https?:/.test(m[1]) ? m[1] : BASE + m[1];
} catch (e) {}

const CSS = ":root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;font:15px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:#070b18;background-image:radial-gradient(900px 500px at 10% -10%,rgba(139,92,246,.16),transparent 60%),radial-gradient(700px 400px at 100% 0,rgba(217,70,239,.08),transparent 60%);color:#e7e9f5}a{color:#c4b5fd;text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:980px;margin:0 auto;padding:20px 18px 60px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px}.brand{font-weight:800;letter-spacing:.08em;color:#fff;font-size:18px}.pill{display:inline-block;padding:8px 15px;border-radius:999px;background:linear-gradient(135deg,#7c3aed,#c026d3);color:#fff;font-weight:700;font-size:13px}.pill:hover{text-decoration:none;filter:brightness(1.08)}.crumb{font-size:13px;color:#8f97b8;margin:0 0 8px}h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:0 0 4px;letter-spacing:-.02em;color:#fff}.sub{color:#a7aed0;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}.card{background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid rgba(148,163,196,.14);border-radius:20px;padding:18px;margin-top:14px}.grid .card{margin-top:0}.card h2{font-size:15px;margin:0 0 12px;color:#c9cdea;letter-spacing:.02em}.big{font-size:46px;font-weight:800;color:#fff;line-height:1}.muted{color:#8f97b8;font-size:13px}.row{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid rgba(148,163,196,.1)}.row:first-of-type{border-top:0}.badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}.good{background:rgba(34,197,94,.15);color:#86efac}.ok{background:rgba(167,139,250,.16);color:#c4b5fd}.warn{background:rgba(249,115,22,.15);color:#fdba74}.bad{background:rgba(239,68,68,.16);color:#fca5a5}ul.tips,ol.trend{margin:0;padding-left:20px}ul.tips li,ol.trend li{margin:6px 0}.chips{display:flex;flex-wrap:wrap;gap:8px}.chips a{padding:7px 12px;border-radius:999px;border:1px solid rgba(139,92,246,.3);background:rgba(139,92,246,.08);font-size:13px}.faq h3{margin:14px 0 4px;font-size:14.5px;color:#fff}.faq p{margin:0;color:#c9cdea}.cta{text-align:center;padding:26px 18px}.cta h2{color:#fff;font-size:20px}.cta p{color:#b9bfe0;max-width:560px;margin:8px auto 16px}.cities{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}.city{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:16px;border:1px solid rgba(148,163,196,.14);background:rgba(255,255,255,.03);color:#e7e9f5}.city:hover{border-color:rgba(167,139,250,.5);text-decoration:none}.city span{font-size:12.5px;color:#8f97b8}footer{margin-top:28px;color:#7f87ab;font-size:13px;display:flex;flex-wrap:wrap;gap:14px;justify-content:center}";

function shell(o) {
  const ld = (o.ld || []).map(x => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, "\\u003c") + "</script>").join("");
  return '<!DOCTYPE html><html lang="' + (o.lang || "en") + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '"><link rel="canonical" href="' + o.url + '"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="MILAN"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + o.url + '"><meta property="og:image" content="' + esc(OG_IMG) + '"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#070b18"><link rel="icon" href="/favicon.ico"><style>' + CSS + "</style>" + ld + '</head><body><div class="wrap"><header class="top"><a class="brand" href="/">MILAN</a><a class="pill" href="/">Join MILAN</a></header>' + o.body + '<footer><a href="/">Home</a><a href="/cities">All cities</a><a href="/about">About MILAN</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><span>Weather data by <a href="https://open-meteo.com/" rel="noopener">Open-Meteo.com</a> · Reading trends from <a href="https://wikimedia.org/" rel="noopener">Wikimedia</a></span></footer></div></body></html>';
}

async function cityPage(c) {
  const [w, aq] = await Promise.all([weather(c), air(c)]);
  const tr = trendingNow(c.cc);
  const cur = w && w.current, d = (w && w.daily) || {}, aqc = aq && aq.current;
  const temp = cur ? Math.round(cur.temperature_2m) : null;
  const cond = cur ? (WX[cur.weather_code] || "Mixed conditions") : "";
  const aqi = aqc && aqc.us_aqi != null ? Math.round(aqc.us_aqi) : null;
  const band = aqiBand(aqi);
  const url = BASE + "/city/" + c.slug;
  const where = [c.region, c.country].filter(Boolean).join(", ");
  const title = c.name + " Weather Today, Air Quality & Trends | MILAN";
  let desc = cur ? "Live weather in " + c.name + ": " + temp + "°C, " + cond.toLowerCase() : "Weather in " + c.name + " today";
  if (aqi != null) desc += ". Air quality AQI " + aqi + " (" + band.label + ")";
  desc += ". 3-day forecast, practical tips and what people in " + c.country + " are reading.";
  const days = (d.time || []).map((t, i) => ({
    label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(t + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }),
    max: Math.round((d.temperature_2m_max || [])[i]), min: Math.round((d.temperature_2m_min || [])[i]),
    cond: WX[(d.weather_code || [])[i]] || "", rain: (d.precipitation_probability_max || [])[i]
  }));
  const guide = tips(w, aq);
  const faq = [];
  if (cur) faq.push(["What is the weather in " + c.name + " today?", "Right now it is " + temp + "°C in " + c.name + " with " + cond.toLowerCase() + ", and it feels like " + Math.round(cur.apparent_temperature) + "°C. Humidity is " + Math.round(cur.relative_humidity_2m) + "% and the wind is " + Math.round(cur.wind_speed_10m) + " km/h."]);
  if (aqi != null) faq.push(["How is the air quality in " + c.name + " today?", "The US AQI in " + c.name + " is " + aqi + ", which is rated " + band.label.toLowerCase() + ". " + band.tip]);
  if (days[1] && !isNaN(days[1].max)) faq.push(["What will the weather be like in " + c.name + " tomorrow?", "Tomorrow " + c.name + " expects " + (days[1].cond || "mixed conditions").toLowerCase() + " with a high of " + days[1].max + "°C and a low of " + days[1].min + "°C" + (days[1].rain != null ? ", with a " + days[1].rain + "% chance of rain." : ".")]);
  let body = '<p class="crumb"><a href="/">MILAN</a> › <a href="/cities">Cities</a> › ' + esc(c.name) + "</p>";
  body += "<h1>" + esc(c.name) + " weather today</h1>";
  body += '<p class="sub">' + (c.hi ? esc(c.hi) + " का आज का मौसम, हवा की गुणवत्ता और ट्रेंड्स · " : "") + esc(where) + (cur ? ' · <span class="muted">Updated ' + esc(String(cur.time).slice(11, 16)) + " local time</span>" : "") + "</p>";
  body += '<div class="grid">';
  if (cur) {
    body += '<section class="card"><h2>Right now</h2><div class="big">' + temp + '°C</div><p class="muted" style="margin:6px 0 10px">' + esc(cond) + " · feels like " + Math.round(cur.apparent_temperature) + "°C</p>";
    body += '<div class="row"><span>Humidity</span><b>' + Math.round(cur.relative_humidity_2m) + '%</b></div><div class="row"><span>Wind</span><b>' + Math.round(cur.wind_speed_10m) + " km/h</b></div></section>";
  } else {
    body += '<section class="card"><h2>Right now</h2><p>Live weather is temporarily unavailable. Please check again in a few minutes.</p></section>';
  }
  if (aqi != null) {
    body += '<section class="card"><h2>Air quality</h2><div class="big">' + aqi + '</div><p style="margin:8px 0 10px"><span class="badge ' + band.tone + '">' + esc(band.label) + '</span> <span class="muted">US AQI</span></p>';
    if (aqc.pm2_5 != null) body += '<div class="row"><span>PM2.5</span><b>' + Math.round(aqc.pm2_5) + " µg/m³</b></div>";
    if (aqc.pm10 != null) body += '<div class="row"><span>PM10</span><b>' + Math.round(aqc.pm10) + " µg/m³</b></div>";
    body += '<p class="muted" style="margin:10px 0 0">' + esc(band.tip) + "</p></section>";
  }
  body += "</div>";
  if (days.length) {
    body += '<section class="card"><h2>3-day forecast</h2>' + days.map(x => '<div class="row"><span><b>' + esc(x.label) + "</b> · " + esc(x.cond) + "</span><span>" + (isNaN(x.max) ? "" : x.max + "° / " + x.min + "°") + (x.rain != null ? ' <span class="muted">· rain ' + x.rain + "%</span>" : "") + "</span></div>").join("") + "</section>";
  }
  if (guide.length) body += '<section class="card"><h2>Today\'s guide for ' + esc(c.name) + '</h2><ul class="tips">' + guide.map(g => "<li>" + esc(g) + "</li>").join("") + "</ul></section>";
  body += '<section class="card"><h2>What people in ' + esc(c.country) + " are reading</h2>";
  if (tr && tr.items.length) body += '<p class="muted" style="margin:-6px 0 10px">Most-read Wikipedia topics in ' + esc(c.country) + " on " + esc(tr.day) + '</p><ol class="trend">' + tr.items.map(x => '<li><a href="' + esc(x.url) + '" rel="noopener">' + esc(x.title) + "</a></li>").join("") + "</ol>";
  else body += '<p class="muted">Reading trends are being refreshed. Check back shortly.</p>';
  body += "</section>";
  if (faq.length) body += '<section class="card faq"><h2>Quick answers</h2>' + faq.map(f => "<h3>" + esc(f[0]) + "</h3><p>" + esc(f[1]) + "</p>").join("") + "</section>";
  body += '<section class="card"><h2>Nearby cities</h2><div class="chips">' + nearby(c, 8).map(x => '<a href="/city/' + x.slug + '">' + esc(x.name) + "</a>").join("") + "</div></section>";
  body += '<section class="card cta"><h2>Share your city on MILAN</h2><p>MILAN is a privacy-first social network from India. Post what is happening in ' + esc(c.name) + ', chat with friends and ask Fortloom, our AI assistant, anything.</p><a class="pill" href="/">Open MILAN</a></section>';
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description: desc, url, inLanguage: "en", dateModified: new Date().toISOString(), isPartOf: { "@type": "WebSite", name: "MILAN", url: BASE + "/" }, about: { "@type": "Place", name: c.name + (where ? ", " + where : ""), geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon } } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "MILAN", item: BASE + "/" }, { "@type": "ListItem", position: 2, name: "Cities", item: BASE + "/cities" }, { "@type": "ListItem", position: 3, name: c.name, item: url } ] }
  ];
  if (faq.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } })) });
  return shell({ title, desc, url, body, ld, lang: c.cc === "IN" ? "en-IN" : "en" });
}

function hubPage() {
  const card = c => { const v = cache.get("wx:" + c.slug), cur = v && v.d && v.d.current; return '<a class="city" href="/city/' + c.slug + '"><b>' + esc(c.name) + "</b><span>" + (cur ? Math.round(cur.temperature_2m) + "°C · " + esc(WX[cur.weather_code] || "") : esc(c.region || c.country)) + "</span></a>"; };
  const india = CITIES.filter(c => c.cc === "IN"), world = CITIES.filter(c => c.cc !== "IN");
  const title = "Weather, Air Quality & Trends in " + CITIES.length + " Cities | MILAN";
  const desc = "Live weather, air quality (AQI), 3-day forecasts and what people are reading in " + india.length + " Indian cities and " + world.length + " world cities, updated through the day on MILAN.";
  let body = '<p class="crumb"><a href="/">MILAN</a> › Cities</p><h1>Weather, air quality and trends in your city</h1>';
  body += '<p class="sub">Live conditions, air quality and a practical daily guide for ' + CITIES.length + " cities, plus what people in each country are reading today. शहर चुनिए और आज का हाल देखिए।</p>";
  body += '<section class="card"><h2>India</h2><div class="cities">' + india.map(card).join("") + "</div></section>";
  body += '<section class="card"><h2>Around the world</h2><div class="cities">' + world.map(card).join("") + "</div></section>";
  body += '<section class="card cta"><h2>Talk about your city on MILAN</h2><p>MILAN is a privacy-first social network from India where your conversations stay yours. Share local moments and ask Fortloom, our AI assistant, anything.</p><a class="pill" href="/">Open MILAN</a></section>';
  const ld = [
    { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description: desc, url: BASE + "/cities", isPartOf: { "@type": "WebSite", name: "MILAN", url: BASE + "/" } },
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: CITIES.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: BASE + "/city/" + c.slug, name: c.name })) }
  ];
  return shell({ title, desc, url: BASE + "/cities", body, ld });
}

module.exports = function (app) {
  app.get("/city", (req, res) => res.redirect(301, "/cities"));
  app.get(["/cities", "/cities/"], (req, res) => { res.set("Cache-Control", "public, max-age=300").type("html").send(hubPage()); });
  app.get(["/city/:slug", "/city/:slug/"], async (req, res, next) => {
    const c = BY[String(req.params.slug || "").toLowerCase()];
    if (!c) return next();
    try { const html = await cityPage(c); res.set("Cache-Control", "public, max-age=300, s-maxage=900").type("html").send(html); }
    catch (e) { next(e); }
  });
  app.get("/sitemap-cities.xml", (req, res) => {
    const day = new Date().toISOString().slice(0, 10);
    const urls = [BASE + "/cities"].concat(CITIES.map(c => BASE + "/city/" + c.slug));
    res.set("Cache-Control", "public, max-age=3600").type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => "  <url><loc>" + u + "</loc><lastmod>" + day + "</lastmod></url>").join("\n") + "\n</urlset>\n");
  });
  const warm = async () => {
    for (const cc of [...new Set(CITIES.map(c => c.cc))]) { await trendingRefresh(cc); await sleep(1500); }
    for (const c of CITIES) { await weather(c); await sleep(800); }
  };
  setTimeout(() => { warm().catch(() => {}); }, 8000);
  setInterval(() => { warm().catch(() => {}); }, 6 * 3600e3).unref();
};
