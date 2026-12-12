"use strict";
// MILAN city and country pages. Weather from MET Norway (CC BY 4.0, adapted by MILAN), reading trends from Wikimedia.
const fs = require("fs");
const path = require("path");

const BASE = "https://milanlife.in";
const UA = { "User-Agent": "MILAN/1.0 https://milanlife.in" };
const AR = "{c}: الطقس اليوم والتوقعات والمواضيع الرائجة";
const ES = "{c}: el tiempo hoy, pronóstico y tendencias";
const C = {
  IN: ["india", "India", "भारत", "hi", "{c} का आज का मौसम, पूर्वानुमान और ट्रेंड्स"],
  US: ["united-states", "United States", "", "en", ""],
  GB: ["united-kingdom", "United Kingdom", "", "en", ""],
  CA: ["canada", "Canada", "", "en", ""],
  AU: ["australia", "Australia", "", "en", ""],
  NZ: ["new-zealand", "New Zealand", "", "en", ""],
  IE: ["ireland", "Ireland", "", "en", ""],
  AE: ["uae", "United Arab Emirates", "الإمارات", "ar", AR],
  SA: ["saudi-arabia", "Saudi Arabia", "السعودية", "ar", AR],
  QA: ["qatar", "Qatar", "قطر", "ar", AR],
  EG: ["egypt", "Egypt", "مصر", "ar", AR],
  SG: ["singapore", "Singapore", "", "en", ""],
  MY: ["malaysia", "Malaysia", "", "ms", "{c}: cuaca hari ini, ramalan dan trend"],
  ID: ["indonesia", "Indonesia", "", "id", "{c}: cuaca hari ini, prakiraan dan tren"],
  PH: ["philippines", "Philippines", "", "en", ""],
  TH: ["thailand", "Thailand", "ประเทศไทย", "th", "{c}: สภาพอากาศวันนี้ พยากรณ์ และเทรนด์"],
  VN: ["vietnam", "Vietnam", "Việt Nam", "vi", "{c}: thời tiết hôm nay, dự báo và xu hướng"],
  JP: ["japan", "Japan", "日本", "ja", "{c}の今日の天気・予報・トレンド"],
  KR: ["south-korea", "South Korea", "대한민국", "ko", "{c} 오늘 날씨, 예보, 트렌드"],
  CN: ["china", "China", "中国", "zh", "{c}今日天气、预报与热门话题"],
  RU: ["russia", "Russia", "Россия", "ru", "{c}: погода сегодня, прогноз и тренды"],
  FR: ["france", "France", "", "fr", "{c} : météo du jour, prévisions et tendances"],
  DE: ["germany", "Germany", "Deutschland", "de", "{c}: Wetter heute, Vorhersage und Trends"],
  IT: ["italy", "Italy", "Italia", "it", "{c}: meteo di oggi, previsioni e tendenze"],
  ES: ["spain", "Spain", "España", "es", ES],
  NL: ["netherlands", "Netherlands", "Nederland", "nl", "{c}: weer vandaag, verwachting en trends"],
  TR: ["turkiye", "Türkiye", "Türkiye", "tr", "{c}: bugün hava durumu, tahmin ve gündem"],
  BR: ["brazil", "Brazil", "Brasil", "pt", "{c}: previsão do tempo hoje e tendências"],
  MX: ["mexico", "Mexico", "México", "es", ES],
  AR: ["argentina", "Argentina", "", "es", ES],
  ZA: ["south-africa", "South Africa", "", "en", ""],
  NG: ["nigeria", "Nigeria", "", "en", ""],
  KE: ["kenya", "Kenya", "", "en", ""],
  NP: ["nepal", "Nepal", "नेपाल", "ne", "{c}: आजको मौसम, पूर्वानुमान र ट्रेन्ड"],
  BD: ["bangladesh", "Bangladesh", "বাংলাদেশ", "bn", "{c}: আজকের আবহাওয়া, পূর্বাভাস ও ট্রেন্ড"],
  LK: ["sri-lanka", "Sri Lanka", "", "en", ""],
  PK: ["pakistan", "Pakistan", "پاکستان", "ur", "{c}: آج کا موسم، پیشگوئی اور رجحانات"]
};
const TZC = { IN: "Asia/Kolkata", US: "America/New_York", GB: "Europe/London", CA: "America/Toronto", AU: "Australia/Sydney", NZ: "Pacific/Auckland", IE: "Europe/Dublin", AE: "Asia/Dubai", SA: "Asia/Riyadh", QA: "Asia/Qatar", EG: "Africa/Cairo", SG: "Asia/Singapore", MY: "Asia/Kuala_Lumpur", ID: "Asia/Jakarta", PH: "Asia/Manila", TH: "Asia/Bangkok", VN: "Asia/Ho_Chi_Minh", JP: "Asia/Tokyo", KR: "Asia/Seoul", CN: "Asia/Shanghai", RU: "Europe/Moscow", FR: "Europe/Paris", DE: "Europe/Berlin", IT: "Europe/Rome", ES: "Europe/Madrid", NL: "Europe/Amsterdam", TR: "Europe/Istanbul", BR: "America/Sao_Paulo", MX: "America/Mexico_City", AR: "America/Argentina/Buenos_Aires", ZA: "Africa/Johannesburg", NG: "Africa/Lagos", KE: "Africa/Nairobi", NP: "Asia/Kathmandu", BD: "Asia/Dhaka", LK: "Asia/Colombo", PK: "Asia/Karachi" };
const TZO = { "los-angeles": "America/Los_Angeles", "san-francisco": "America/Los_Angeles", "seattle": "America/Los_Angeles", "chicago": "America/Chicago", "houston": "America/Chicago", "vancouver": "America/Vancouver", "melbourne": "Australia/Melbourne" };
const COUNTRIES = Object.entries(C).map(([cc, v]) => ({ cc, slug: v[0], name: v[1], local: v[2], lang: v[3], tpl: v[4] }));
const CBY = Object.fromEntries(COUNTRIES.map(x => [x.cc, x]));
const CSLUG = Object.fromEntries(COUNTRIES.map(x => [x.slug, x]));
const RAW = [
  ["mumbai","Mumbai","मुंबई","Maharashtra","IN",19.076,72.8777],["delhi","Delhi","दिल्ली","Delhi","IN",28.6139,77.209],
  ["bengaluru","Bengaluru","बेंगलुरु","Karnataka","IN",12.9716,77.5946],["hyderabad","Hyderabad","हैदराबाद","Telangana","IN",17.385,78.4867],
  ["ahmedabad","Ahmedabad","अहमदाबाद","Gujarat","IN",23.0225,72.5714],["chennai","Chennai","चेन्नई","Tamil Nadu","IN",13.0827,80.2707],
  ["kolkata","Kolkata","कोलकाता","West Bengal","IN",22.5726,88.3639],["pune","Pune","पुणे","Maharashtra","IN",18.5204,73.8567],
  ["jaipur","Jaipur","जयपुर","Rajasthan","IN",26.9124,75.7873],["lucknow","Lucknow","लखनऊ","Uttar Pradesh","IN",26.8467,80.9462],
  ["kanpur","Kanpur","कानपुर","Uttar Pradesh","IN",26.4499,80.3319],["nagpur","Nagpur","नागपुर","Maharashtra","IN",21.1458,79.0882],
  ["indore","Indore","इंदौर","Madhya Pradesh","IN",22.7196,75.8577],["bhopal","Bhopal","भोपाल","Madhya Pradesh","IN",23.2599,77.4126],
  ["patna","Patna","पटना","Bihar","IN",25.5941,85.1376],["vadodara","Vadodara","वडोदरा","Gujarat","IN",22.3072,73.1812],
  ["ludhiana","Ludhiana","लुधियाना","Punjab","IN",30.901,75.8573],["agra","Agra","आगरा","Uttar Pradesh","IN",27.1767,78.0081],
  ["varanasi","Varanasi","वाराणसी","Uttar Pradesh","IN",25.3176,82.9739],["prayagraj","Prayagraj","प्रयागराज","Uttar Pradesh","IN",25.4358,81.8463],
  ["noida","Noida","नोएडा","Uttar Pradesh","IN",28.5355,77.391],["gurugram","Gurugram","गुरुग्राम","Haryana","IN",28.4595,77.0266],
  ["chandigarh","Chandigarh","चंडीगढ़","Chandigarh","IN",30.7333,76.7794],["surat","Surat","सूरत","Gujarat","IN",21.1702,72.8311],
  ["visakhapatnam","Visakhapatnam","विशाखापत्तनम","Andhra Pradesh","IN",17.6868,83.2185],["kochi","Kochi","कोच्चि","Kerala","IN",9.9312,76.2673],
  ["coimbatore","Coimbatore","कोयंबटूर","Tamil Nadu","IN",11.0168,76.9558],["guwahati","Guwahati","गुवाहाटी","Assam","IN",26.1445,91.7362],
  ["bhubaneswar","Bhubaneswar","भुवनेश्वर","Odisha","IN",20.2961,85.8245],["dehradun","Dehradun","देहरादून","Uttarakhand","IN",30.3165,78.0322],
  ["new-york","New York","","New York","US",40.7128,-74.006],["los-angeles","Los Angeles","","California","US",34.0522,-118.2437],
  ["chicago","Chicago","","Illinois","US",41.8781,-87.6298],["san-francisco","San Francisco","","California","US",37.7749,-122.4194],
  ["houston","Houston","","Texas","US",29.7604,-95.3698],["seattle","Seattle","","Washington","US",47.6062,-122.3321],
  ["washington-dc","Washington, D.C.","","District of Columbia","US",38.9072,-77.0369],["boston","Boston","","Massachusetts","US",42.3601,-71.0589],
  ["london","London","","England","GB",51.5072,-0.1276],["manchester","Manchester","","England","GB",53.4808,-2.2426],
  ["toronto","Toronto","","Ontario","CA",43.6532,-79.3832],["vancouver","Vancouver","","British Columbia","CA",49.2827,-123.1207],
  ["sydney","Sydney","","New South Wales","AU",-33.8688,151.2093],["melbourne","Melbourne","","Victoria","AU",-37.8136,144.9631],
  ["auckland","Auckland","","","NZ",-36.8485,174.7633],["dublin","Dublin","","","IE",53.3498,-6.2603],
  ["dubai","Dubai","دبي","Dubai","AE",25.2048,55.2708],["abu-dhabi","Abu Dhabi","أبوظبي","Abu Dhabi","AE",24.4539,54.3773],
  ["riyadh","Riyadh","الرياض","","SA",24.7136,46.6753],["jeddah","Jeddah","جدة","","SA",21.4858,39.1925],
  ["doha","Doha","الدوحة","","QA",25.2854,51.531],["cairo","Cairo","القاهرة","","EG",30.0444,31.2357],
  ["singapore","Singapore","","","SG",1.3521,103.8198],["kuala-lumpur","Kuala Lumpur","","","MY",3.139,101.6869],
  ["jakarta","Jakarta","","","ID",-6.2088,106.8456],["manila","Manila","","","PH",14.5995,120.9842],
  ["bangkok","Bangkok","กรุงเทพมหานคร","","TH",13.7563,100.5018],["hanoi","Hanoi","Hà Nội","","VN",21.0278,105.8342],
  ["ho-chi-minh-city","Ho Chi Minh City","Thành phố Hồ Chí Minh","","VN",10.8231,106.6297],
  ["tokyo","Tokyo","東京","","JP",35.6762,139.6503],["osaka","Osaka","大阪","","JP",34.6937,135.5023],
  ["seoul","Seoul","서울","","KR",37.5665,126.978],["beijing","Beijing","北京","","CN",39.9042,116.4074],["shanghai","Shanghai","上海","","CN",31.2304,121.4737],
  ["moscow","Moscow","Москва","","RU",55.7558,37.6173],["saint-petersburg","Saint Petersburg","Санкт-Петербург","","RU",59.9311,30.3609],
  ["paris","Paris","Paris","Ile-de-France","FR",48.8566,2.3522],["berlin","Berlin","Berlin","","DE",52.52,13.405],["munich","Munich","München","Bavaria","DE",48.1351,11.582],
  ["rome","Rome","Roma","Lazio","IT",41.9028,12.4964],["madrid","Madrid","Madrid","","ES",40.4168,-3.7038],["barcelona","Barcelona","Barcelona","Catalonia","ES",41.3874,2.1686],
  ["amsterdam","Amsterdam","Amsterdam","","NL",52.3676,4.9041],["istanbul","Istanbul","İstanbul","","TR",41.0082,28.9784],
  ["sao-paulo","São Paulo","São Paulo","","BR",-23.5505,-46.6333],["rio-de-janeiro","Rio de Janeiro","Rio de Janeiro","","BR",-22.9068,-43.1729],
  ["mexico-city","Mexico City","Ciudad de México","","MX",19.4326,-99.1332],["buenos-aires","Buenos Aires","Buenos Aires","","AR",-34.6037,-58.3816],
  ["johannesburg","Johannesburg","","Gauteng","ZA",-26.2041,28.0473],["cape-town","Cape Town","","Western Cape","ZA",-33.9249,18.4241],
  ["lagos","Lagos","","","NG",6.5244,3.3792],["nairobi","Nairobi","","","KE",-1.2921,36.8219],
  ["kathmandu","Kathmandu","काठमाडौं","","NP",27.7172,85.324],["dhaka","Dhaka","ঢাকা","","BD",23.8103,90.4125],["colombo","Colombo","","","LK",6.9271,79.8612],
  ["karachi","Karachi","کراچی","Sindh","PK",24.8607,67.0011],["lahore","Lahore","لاہور","Punjab","PK",31.5204,74.3587]
];
const CITIES = RAW.map(r => { const co = CBY[r[4]]; if (!co) throw new Error("unknown country " + r[4]); return { slug: r[0], name: r[1], local: r[2], region: r[3], cc: r[4], lat: r[5], lon: r[6], country: co.name, co, tz: TZO[r[0]] || TZC[r[4]] }; });
const BY = Object.fromEntries(CITIES.map(c => [c.slug, c]));
const WX = { 0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 68: "Sleet", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Light rain showers", 81: "Rain showers", 82: "Heavy rain showers", 85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm" };
const SYM = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45, lightrain: 61, rain: 63, heavyrain: 65, lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82, lightsleet: 68, sleet: 68, heavysleet: 68, lightsleetshowers: 68, sleetshowers: 68, heavysleetshowers: 68, lightsnow: 71, snow: 73, heavysnow: 75, lightsnowshowers: 85, snowshowers: 85, heavysnowshowers: 86 };
const BLOCK = /(xxx|porn|sex|nude|naked|onlyfans|xnxx|xvideos|hentai|erotic|blue_film|ब्लू_मूवी|सेक्स|नग्न)/i;
const MAINPAGES = /^(Main_Page|मुखपृष्ठ|メインページ|Wikipedia|Заглавная_страница|Página_principal)$/;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cache = new Map();
// keep the weather and air cache across restarts so no page waits after a deploy
const __CACHE_FILE = require("path").join(__dirname, "..", ".cache", "city-cache.json");
try { for (const [k, v] of JSON.parse(require("fs").readFileSync(__CACHE_FILE, "utf8"))) if (v && typeof v.t === "number") cache.set(k, v); } catch (e) {}
const __saveCache = () => {
  try {
    const fs = require("fs");
    fs.mkdirSync(require("path").dirname(__CACHE_FILE), { recursive: true });
    fs.writeFileSync(__CACHE_FILE + ".tmp", JSON.stringify([...cache.entries()]));
    fs.renameSync(__CACHE_FILE + ".tmp", __CACHE_FILE);
  } catch (e) { console.error("[city-cache] save failed:", e.message); }
};
setTimeout(__saveCache, 90e3).unref();
setInterval(__saveCache, 5 * 60e3).unref();
async function getJSON(url, ms) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms || 8000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
const __swrInflight = new Map();
function cached(key, ttl, fn) {
  // stale-while-revalidate: serve what we have at once, refresh in the background, one fetch per key at a time
  const hit = cache.get(key);
  const refresh = () => {
    if (__swrInflight.has(key)) return __swrInflight.get(key);
    const p = Promise.resolve().then(fn).then(d => { cache.set(key, { t: Date.now(), d }); return d; }).finally(() => __swrInflight.delete(key));
    __swrInflight.set(key, p);
    return p;
  };
  if (hit && Date.now() - hit.t < ttl) return Promise.resolve(hit.d);
  if (hit) { refresh().catch(() => {}); return Promise.resolve(hit.d); }
  return refresh();
}
function parts(iso, tz) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return { date: p.year + "-" + p.month + "-" + p.day, hour: +p.hour, time: p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute };
}
function symCode(s) {
  s = String(s || "").replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return 95;
  return s in SYM ? SYM[s] : 3;
}
function feelsLike(t, rh, windKmh) {
  if (t >= 27 && rh >= 40) {
    const f = t * 9 / 5 + 32;
    const hi = -42.379 + 2.04901523 * f + 10.14333127 * rh - 0.22475541 * f * rh - 0.00683783 * f * f - 0.05481717 * rh * rh + 0.00122874 * f * f * rh + 0.00085282 * f * rh * rh - 0.00000199 * f * f * rh * rh;
    return (hi - 32) * 5 / 9;
  }
  if (t <= 10 && windKmh > 4.8) { const v = Math.pow(windKmh, 0.16); return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v; }
  return t;
}
async function fetchMet(c) {
  const j = await getJSON("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + (+c.lat.toFixed(4)) + "&lon=" + (+c.lon.toFixed(4)), 9000);
  const ts = (j.properties && j.properties.timeseries) || [];
  if (!ts.length) throw new Error("empty forecast");
  const now = Date.now();
  const first = ts.find(x => Date.parse(x.time) >= now - 3600e3) || ts[0];
  const det = first.data.instant.details;
  const sum = (first.data.next_1_hours || first.data.next_6_hours || {}).summary;
  const wind = (det.wind_speed || 0) * 3.6;
  const current = { time: parts(first.time, c.tz).time, temperature_2m: det.air_temperature, relative_humidity_2m: det.relative_humidity, wind_speed_10m: wind, weather_code: symCode(sum && sum.symbol_code), apparent_temperature: feelsLike(det.air_temperature, det.relative_humidity, wind) };
  const days = new Map();
  for (const x of ts) {
    const p = parts(x.time, c.tz);
    let d = days.get(p.date);
    if (!d) { d = { max: -1e9, min: 1e9, rain: 0, sym: null, gap: 99 }; days.set(p.date, d); }
    const t = x.data.instant.details.air_temperature;
    if (t > d.max) d.max = t;
    if (t < d.min) d.min = t;
    if (x.data.next_1_hours) d.rain += (x.data.next_1_hours.details || {}).precipitation_amount || 0;
    else if (x.data.next_6_hours) d.rain += (x.data.next_6_hours.details || {}).precipitation_amount || 0;
    const s = (x.data.next_1_hours || x.data.next_6_hours || {}).summary, gap = Math.abs(p.hour - 13);
    if (s && gap < d.gap) { d.gap = gap; d.sym = s.symbol_code; }
  }
  const today = parts(new Date(now).toISOString(), c.tz).date;
  const keys = [...days.keys()].filter(k => k >= today).slice(0, 3);
  return { current, daily: { time: keys, temperature_2m_max: keys.map(k => days.get(k).max), temperature_2m_min: keys.map(k => days.get(k).min), weather_code: keys.map(k => symCode(days.get(k).sym)), precipitation_sum: keys.map(k => Math.round(days.get(k).rain * 10) / 10) } };
}
const weather = c => cached("wx:" + c.slug, 60 * 60e3, () => fetchMet(c));
// ---- Air quality via OpenAQ (needs OPENAQ_API_KEY); AQI calculated by MILAN from PM2.5 and PM10 ----
const oaqCalls = [];
async function oaq(pathq) {
  const key = process.env.OPENAQ_API_KEY;
  if (!key) throw new Error("no key");
  for (;;) {
    const now = Date.now();
    while (oaqCalls.length && now - oaqCalls[0] > 60e3) oaqCalls.shift();
    if (oaqCalls.length < 45) break;
    await sleep(60e3 - (now - oaqCalls[0]) + 50);
  }
  oaqCalls.push(Date.now());
  const r = await fetch("https://api.openaq.org/v3" + pathq, { headers: Object.assign({ "X-API-Key": key, Accept: "application/json" }, UA), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("OpenAQ " + r.status);
  return r.json();
}
const stations = c => cached("aqs:" + c.slug, 24 * 3600e3, async () => {
  if (!process.env.OPENAQ_API_KEY) return [];
  const j = await oaq("/locations?coordinates=" + c.lat + "," + c.lon + "&radius=25000&limit=50");
  const fresh = Date.now() - 6 * 3600e3;
  return (j.results || []).map(l => ({ id: l.id, name: l.name || "", provider: (l.provider || {}).name || "", last: Date.parse((l.datetimeLast || {}).utc || 0) || 0, sensors: Object.fromEntries((l.sensors || []).map(s => [s.id, (s.parameter || {}).name])) }))
    .filter(l => l.last >= fresh && Object.values(l.sensors).includes("pm25"))
    .sort((a, b) => b.last - a.last).slice(0, 3);
});
const median = arr => { const s = arr.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function lin(v, bp) { for (const [cl, ch, il, ih] of bp) if (v <= ch) return Math.round((ih - il) / (ch - cl) * (Math.max(v, cl) - cl) + il); return 500; }
const US25 = [[0, 9.0, 0, 50], [9.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 125.4, 151, 200], [125.5, 225.4, 201, 300], [225.5, 325.4, 301, 500]];
const US10 = [[0, 54, 0, 50], [55, 154, 51, 100], [155, 254, 101, 150], [255, 354, 151, 200], [355, 424, 201, 300], [425, 604, 301, 500]];
const IN25 = [[0, 30, 0, 50], [31, 60, 51, 100], [61, 90, 101, 200], [91, 120, 201, 300], [121, 250, 301, 400], [251, 500, 401, 500]];
const IN10 = [[0, 50, 0, 50], [51, 100, 51, 100], [101, 250, 101, 200], [251, 350, 201, 300], [351, 430, 301, 400], [431, 1000, 401, 500]];
const usaqi = (p25, p10) => Math.max(lin(p25, US25), p10 != null ? lin(Math.round(p10), US10) : 0);
const naqi = (p25, p10) => Math.max(lin(Math.round(p25), IN25), p10 != null ? lin(Math.round(p10), IN10) : 0);
function usBand(a) {
  if (a <= 50) return { label: "Good", tone: "good", tip: "Air quality is good. A fine day to be outdoors." };
  if (a <= 100) return { label: "Moderate", tone: "ok", tip: "Acceptable for most people. Unusually sensitive people may want to limit long outdoor exertion." };
  if (a <= 150) return { label: "Unhealthy for sensitive groups", tone: "warn", tip: "Children, older adults and people with heart or lung conditions should reduce long or heavy outdoor exertion." };
  if (a <= 200) return { label: "Unhealthy", tone: "bad", tip: "Everyone may begin to feel effects. Reduce long or heavy outdoor exertion; sensitive groups should avoid it." };
  if (a <= 300) return { label: "Very unhealthy", tone: "bad", tip: "Health alert: avoid long or heavy outdoor exertion and consider keeping windows closed." };
  return { label: "Hazardous", tone: "severe", tip: "Emergency conditions: avoid outdoor activity where possible." };
}
function naqiBand(a) {
  if (a <= 50) return { label: "Good", tone: "good", tip: "Air quality is good, with minimal impact on health." };
  if (a <= 100) return { label: "Satisfactory", tone: "good", tip: "Air is acceptable; sensitive people may feel minor breathing discomfort." };
  if (a <= 200) return { label: "Moderate", tone: "ok", tip: "People with lung or heart disease, children and older adults may feel breathing discomfort. Limit long outdoor exertion." };
  if (a <= 300) return { label: "Poor", tone: "warn", tip: "Most people may feel breathing discomfort on long exposure. Reduce outdoor activity and avoid outdoor exercise." };
  if (a <= 400) return { label: "Very Poor", tone: "bad", tip: "Long exposure can cause respiratory illness. Stay indoors where possible and keep windows closed." };
  return { label: "Severe", tone: "severe", tip: "Affects healthy people and seriously affects those with existing illness. Avoid outdoor activity." };
}
const air = c => cached("aq:" + c.slug, 60 * 60e3, async () => {
  if (!process.env.OPENAQ_API_KEY) return null;
  const st = await stations(c);
  if (!st || !st.length) return null;
  const p25 = [], p10 = [], used = [];
  let newest = 0;
  for (const s of st.slice(0, 2)) {
    try {
      const j = await oaq("/locations/" + s.id + "/latest");
      let got = false;
      for (const x of j.results || []) {
        const p = s.sensors[x.sensorsId], v = x.value, t = Date.parse((x.datetime || {}).utc || 0) || 0;
        if (t < Date.now() - 3 * 3600e3 || typeof v !== "number" || v < 0 || v > 1000) continue;
        if (p === "pm25") { p25.push(v); got = true; newest = Math.max(newest, t); }
        else if (p === "pm10") p10.push(v);
      }
      if (got) used.push(s);
    } catch (e) {}
  }
  if (!p25.length) return null;
  const v25 = Math.round(median(p25) * 10) / 10, v10 = p10.length ? Math.round(median(p10)) : null, india = c.cc === "IN";
  const aqi = india ? naqi(v25, v10) : usaqi(v25, v10);
  return { aqi, pm25: v25, pm10: v10, scale: india ? "India AQI (CPCB scale)" : "US AQI", band: india ? naqiBand(aqi) : usBand(aqi), stations: used.map(s => s.name + (s.provider ? " (" + s.provider + ")" : "")), at: newest ? parts(new Date(newest).toISOString(), c.tz).time.slice(11, 16) : "" };
});
const airBusy = new Set();
function airNow(c) {
  const v = cache.get("aq:" + c.slug);
  if ((!v || Date.now() - v.t > 60 * 60e3) && !airBusy.has(c.slug)) { airBusy.add(c.slug); air(c).catch(() => {}).then(() => airBusy.delete(c.slug)); }
  return v ? v.d : null;
}
const airFor = c => Promise.race([air(c), sleep(1500).then(() => airNow(c))]).catch(() => null);
function aqiCard(a) {
  let s = '<section class="card"><h2>Air quality</h2><div class="big">' + a.aqi + '</div><p style="margin:8px 0 10px"><span class="badge ' + a.band.tone + '" style="margin-left:0">' + esc(a.band.label) + '</span> <span class="muted">' + esc(a.scale) + "</span></p>";
  s += '<div class="row"><span>PM2.5</span><b>' + a.pm25 + " µg/m³</b></div>";
  if (a.pm10 != null) s += '<div class="row"><span>PM10</span><b>' + a.pm10 + " µg/m³</b></div>";
  s += '<p class="muted" style="margin:10px 0 0">' + esc(a.band.tip) + '</p><p class="muted" style="margin:8px 0 0;font-size:12px">Estimated from the latest hourly readings' + (a.at ? " (" + esc(a.at) + " local time)" : "") + " at " + esc(a.stations.join(", ")) + ", via OpenAQ.</p></section>";
  return s;
}


const trendStore = new Map(), inflight = new Set();
async function fetchTrending(cc) {
  const want = (CBY[cc] || {}).lang || "en";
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
        if (lang !== "en" && lang !== want) continue;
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

function tips(w, a) {
  const t = [];
  if (!w || !w.current) return t;
  const c = w.current, d = w.daily || {}, code = c.weather_code, feels = c.apparent_temperature, rain = (d.precipitation_sum || [])[0];
  if (feels <= 5) t.push("It feels very cold. Wear warm layers, a cap and gloves if you head out early or late.");
  else if (feels <= 14) t.push("Cool weather. A light jacket or sweater will keep you comfortable, especially in the evening.");
  else if (feels >= 40) t.push("Extreme heat. Drink water often, avoid the midday sun and check on older family members.");
  else if (feels >= 33) t.push("Hot day ahead. Stay hydrated and prefer shade between noon and 4 pm.");
  if (code === 45) t.push("Fog can reduce visibility. Drive slowly with low-beam lights and allow extra travel time.");
  if ((code >= 61 && code <= 68) || (code >= 80 && code <= 82) || (rain != null && rain >= 2)) t.push("Rain is likely. Carry an umbrella and expect slower traffic.");
  if (code === 95) t.push("Thunderstorms are possible. Stay indoors during lightning and unplug sensitive electronics.");
  if ((code >= 71 && code <= 75) || code === 85 || code === 86) t.push("Snow is expected. Wear shoes with good grip and travel only if needed.");
  if (c.wind_speed_10m >= 35) t.push("Strong winds. Secure loose items on balconies and rooftops.");
  if (a && a.band && a.band.tone !== "good") t.push(a.band.tip);
  if (!t.length) t.push("Pleasant conditions. A good day to step out, meet friends and share the moment on MILAN.");
  return t;
}
function dist(a, b) {
  const toR = x => x * Math.PI / 180, dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}
const nearby = (c, n) => CITIES.filter(x => x !== c).map(x => ({ x, d: dist(c, x) + (x.cc === c.cc ? 0 : 20000) })).sort((a, b) => a.d - b.d).slice(0, n).map(o => o.x);
function localLine(co, label) {
  if (!co || !co.tpl) return "";
  const dir = (co.lang === "ar" || co.lang === "ur") ? ' dir="rtl"' : "";
  return '<p class="sub local" lang="' + co.lang + '"' + dir + ">" + esc(co.tpl.replace("{c}", label)) + "</p>";
}
const rainText = mm => mm == null ? "" : mm >= 0.2 ? " · rain " + mm + " mm" : " · dry";

let OG_IMG = BASE + "/favicon.ico";
try {
  const h = fs.readFileSync(path.join(__dirname, "../../frontend/index.html"), "utf8");
  const m = h.match(/property=["']og:image["'][^>]*content=["']([^"']+)/i) || h.match(/content=["']([^"']+)["'][^>]*property=["']og:image/i);
  if (m) OG_IMG = /^https?:/.test(m[1]) ? m[1] : BASE + m[1];
} catch (e) {}

const CSS = ":root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;font:15px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:#070b18;background-image:radial-gradient(900px 500px at 10% -10%,rgba(139,92,246,.16),transparent 60%),radial-gradient(700px 400px at 100% 0,rgba(217,70,239,.08),transparent 60%);color:#e7e9f5}a{color:#c4b5fd;text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:980px;margin:0 auto;padding:20px 18px 60px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px}.brand{font-weight:800;letter-spacing:.08em;color:#fff;font-size:18px}.pill{display:inline-block;padding:8px 15px;border-radius:999px;background:linear-gradient(135deg,#7c3aed,#c026d3);color:#fff;font-weight:700;font-size:13px}.pill:hover{text-decoration:none;filter:brightness(1.08)}.crumb{font-size:13px;color:#8f97b8;margin:0 0 8px}h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:0 0 4px;letter-spacing:-.02em;color:#fff}.sub{color:#a7aed0;margin:0 0 8px}.sub.last{margin-bottom:20px}.local{font-size:16px;color:#d6d9f2}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}.card{background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid rgba(148,163,196,.14);border-radius:20px;padding:18px;margin-top:14px}.grid .card{margin-top:0}.card h2{font-size:15px;margin:0 0 12px;color:#c9cdea;letter-spacing:.02em}.big{font-size:46px;font-weight:800;color:#fff;line-height:1}.muted{color:#8f97b8;font-size:13px}.row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(148,163,196,.1)}.row:first-of-type{border-top:0}ul.tips,ol.trend,ul.facts{margin:0;padding-left:20px}ul.tips li,ol.trend li,ul.facts li{margin:6px 0}.chips{display:flex;flex-wrap:wrap;gap:8px}.chips a{padding:7px 12px;border-radius:999px;border:1px solid rgba(139,92,246,.3);background:rgba(139,92,246,.08);font-size:13px}.faq h3{margin:14px 0 4px;font-size:14.5px;color:#fff}.faq p{margin:0;color:#c9cdea}.cta{text-align:center;padding:26px 18px}.cta h2{color:#fff;font-size:20px}.cta p{color:#b9bfe0;max-width:560px;margin:8px auto 16px}.cities{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}.city{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:16px;border:1px solid rgba(148,163,196,.14);background:rgba(255,255,255,.03);color:#e7e9f5}.city:hover{border-color:rgba(167,139,250,.5);text-decoration:none}.city span{font-size:12.5px;color:#8f97b8}.card h2 a{color:#e9e7ff}.badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;margin-left:6px}.good{background:rgba(34,197,94,.15);color:#86efac}.ok{background:rgba(167,139,250,.16);color:#c4b5fd}.warn{background:rgba(249,115,22,.15);color:#fdba74}.bad{background:rgba(239,68,68,.16);color:#fca5a5}.severe{background:rgba(190,18,60,.28);color:#fecdd3}footer{margin-top:28px;color:#7f87ab;font-size:13px;display:flex;flex-wrap:wrap;gap:14px;justify-content:center}";

function shell(o) {
  const ld = (o.ld || []).map(x => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, "\\u003c") + "</script>").join("");
  const __fitT = function (t) { t = String(t || ""); const steps = [[/: Cities, Forecast & Trends \| MILAN$/, ": Cities & Forecast | MILAN"], [/: Cities & Forecast \| MILAN$/, " & Forecast | MILAN"], [/, Forecast & Trends \| MILAN$/, ", Forecast | MILAN"], [/, Forecast \| MILAN$/, " | MILAN"]]; for (const s of steps) { if (t.length <= 60) break; t = t.replace(s[0], s[1]); } return t; };
  const __fitD = function (d) { d = String(d || ""); if (d.length <= 160) return d; const c = d.slice(0, 160); const a = c.lastIndexOf(". "), b = c.lastIndexOf(", "); if (Math.max(a, b) >= 90) return a >= b ? c.slice(0, a + 1) : c.slice(0, b) + "."; return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…"; };
  o.title = __fitT(o.title); o.desc = __fitD(o.desc);
  return '<!DOCTYPE html><html lang="' + (o.lang || "en") + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '"><link rel="canonical" href="' + o.url + '"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="MILAN Life"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + o.url + '"><meta property="og:image" content="' + esc(OG_IMG) + '"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#070b18"><link rel="icon" href="/favicon.ico"><style>' + CSS + "</style>" + ld + '</head><body><div class="wrap"><header class="top"><a class="brand" href="/">MILAN</a><a class="pill" href="/">Join MILAN</a></header>' + o.body + '<footer><a href="/">Home</a><a href="/cities">All cities</a><a href="/about">About MILAN</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><span>Weather data from <a href="https://www.met.no/en" rel="noopener">MET Norway</a> (<a href="https://api.met.no/doc/License" rel="noopener">CC BY 4.0</a>), adapted by MILAN · Air quality via <a href="https://openaq.org/" rel="noopener">OpenAQ</a> · Reading trends from <a href="https://wikimedia.org/" rel="noopener">Wikimedia</a></span></footer></div></body></html>';
}
function trendBlock(co, tr) {
  let s = '<section class="card"><h2>What people in ' + esc(co.name) + " are reading</h2>";
  if (tr && tr.items.length) s += '<p class="muted" style="margin:-6px 0 10px">Most-read Wikipedia topics in ' + esc(co.name) + " on " + esc(tr.day) + '</p><ol class="trend">' + tr.items.map(x => '<li><a href="' + esc(x.url) + '" rel="noopener">' + esc(x.title) + "</a></li>").join("") + "</ol>";
  else s += '<p class="muted">Reading trends are being refreshed. Check back shortly.</p>';
  return s + "</section>";
}
const faqBlock = faq => faq.length ? '<section class="card faq"><h2>Quick answers</h2>' + faq.map(f => "<h3>" + esc(f[0]) + "</h3><p>" + esc(f[1]) + "</p>").join("") + "</section>" : "";
const faqLd = faq => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } })) });

async function cityPage(c) {
  const co = c.co;
  const [w, a] = await Promise.all([weather(c), airFor(c)]);
  const tr = trendingNow(c.cc);
  const cur = w && w.current, d = (w && w.daily) || {};
  const temp = cur ? Math.round(cur.temperature_2m) : null;
  const cond = cur ? (WX[cur.weather_code] || "Mixed conditions") : "";
  const url = BASE + "/city/" + c.slug;
  const where = [c.region, c.country].filter(Boolean).join(", ");
  const title = c.name + (a ? " Weather & AQI Today" : " Weather Today") + ", Forecast & Trends | MILAN";
  const desc = (cur ? "Live weather in " + c.name + ": " + temp + "°C, " + cond.toLowerCase() : "Weather in " + c.name + " today") + (a ? ". AQI " + a.aqi + " (" + a.band.label + ")" : "") + ". 3-day forecast, practical tips and what people in " + c.country + " are reading.";
  const days = (d.time || []).map((t, i) => ({
    label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(t + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }),
    max: Math.round((d.temperature_2m_max || [])[i]), min: Math.round((d.temperature_2m_min || [])[i]),
    cond: WX[(d.weather_code || [])[i]] || "", rain: (d.precipitation_sum || [])[i]
  }));
  const guide = tips(w, a);
  const faq = [];
  if (cur) faq.push(["What is the weather in " + c.name + " today?", "Right now it is " + temp + "°C in " + c.name + " with " + cond.toLowerCase() + ", and it feels like " + Math.round(cur.apparent_temperature) + "°C. Humidity is " + Math.round(cur.relative_humidity_2m) + "% and the wind is " + Math.round(cur.wind_speed_10m) + " km/h."]);
  if (a) faq.push(["What is the AQI in " + c.name + " today?", "The " + a.scale + " in " + c.name + " is " + a.aqi + " (" + a.band.label.toLowerCase() + "), based on PM2.5 of " + a.pm25 + " µg/m³" + (a.pm10 != null ? " and PM10 of " + a.pm10 + " µg/m³" : "") + " from nearby monitoring stations. " + a.band.tip]);
  if (days[1] && !isNaN(days[1].max)) faq.push(["What will the weather be like in " + c.name + " tomorrow?", "Tomorrow " + c.name + " expects " + (days[1].cond || "mixed conditions").toLowerCase() + " with a high of " + days[1].max + "°C and a low of " + days[1].min + "°C" + (days[1].rain != null ? (days[1].rain >= 0.2 ? ", with about " + days[1].rain + " mm of rain." : ", with little or no rain.") : ".")]);
  let body = '<p class="crumb"><a href="/">MILAN</a> › <a href="/cities">Cities</a> › <a href="/country/' + co.slug + '">' + esc(co.name) + "</a> › " + esc(c.name) + "</p>";
  body += "<h1>" + esc(c.name) + " weather today</h1>";
  body += localLine(co, c.local || c.name);
  body += '<p class="sub last">' + esc(where) + (cur ? ' · <span class="muted">Updated ' + esc(String(cur.time).slice(11, 16)) + " local time</span>" : "") + "</p>";
  if (cur) {
    body += '<div class="grid"><section class="card"><h2>Right now</h2><div class="big">' + temp + '°C</div><p class="muted" style="margin:6px 0 10px">' + esc(cond) + " · feels like " + Math.round(cur.apparent_temperature) + "°C</p>";
    body += '<div class="row"><span>Humidity</span><b>' + Math.round(cur.relative_humidity_2m) + '%</b></div><div class="row"><span>Wind</span><b>' + Math.round(cur.wind_speed_10m) + " km/h</b></div></section>";
    if (a) body += aqiCard(a);
    if (days.length) body += '<section class="card"><h2>3-day forecast</h2>' + days.map(x => '<div class="row"><span><b>' + esc(x.label) + "</b> · " + esc(x.cond) + "</span><span>" + (isNaN(x.max) ? "" : x.max + "° / " + x.min + "°") + '<span class="muted">' + esc(rainText(x.rain)) + "</span></span></div>").join("") + "</section>";
    body += "</div>";
  } else {
    body += '<section class="card"><h2>Right now</h2><p>Live weather is temporarily unavailable. Please check again in a few minutes.</p></section>';
  }
  if (guide.length) body += '<section class="card"><h2>Today\'s guide for ' + esc(c.name) + '</h2><ul class="tips">' + guide.map(g => "<li>" + esc(g) + "</li>").join("") + "</ul></section>";
  body += trendBlock(co, tr);
  body += faqBlock(faq);
  body += '<section class="card"><h2>Nearby cities</h2><div class="chips">' + nearby(c, 8).map(x => '<a href="/city/' + x.slug + '">' + esc(x.name) + "</a>").join("") + '<a href="/country/' + co.slug + '">All of ' + esc(co.name) + " ›</a></div></section>";
  body += '<section class="card cta"><h2>Share your city on MILAN</h2><p>MILAN is a privacy-first social network from India. Post what is happening in ' + esc(c.name) + ', chat with friends and ask Fortloom, our AI assistant, anything.</p><a class="pill" href="/">Open MILAN</a></section>';
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description: desc, url, inLanguage: "en", dateModified: new Date().toISOString(), isPartOf: { "@type": "WebSite", name: "MILAN Life", url: BASE + "/" }, about: { "@type": "Place", name: c.name + (where ? ", " + where : ""), alternateName: c.local && c.local !== c.name ? c.local : undefined, geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon } } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "MILAN", item: BASE + "/" }, { "@type": "ListItem", position: 2, name: "Cities", item: BASE + "/cities" }, { "@type": "ListItem", position: 3, name: co.name, item: BASE + "/country/" + co.slug }, { "@type": "ListItem", position: 4, name: c.name, item: url } ] }
  ];
  if (faq.length) ld.push(faqLd(faq));
  return shell({ title, desc, url, body, ld, lang: c.cc === "IN" ? "en-IN" : "en" });
}

async function countryPage(co) {
  const list = CITIES.filter(c => c.cc === co.cc);
  const data = await Promise.all(list.map(async c => { const w = await weather(c); return { c, cur: w && w.current, day: w && w.daily, a: airNow(c) }; }));
  const tr = trendingNow(co.cc);
  const url = BASE + "/country/" + co.slug;
  const warm = data.filter(x => x.cur).sort((a, b) => b.cur.temperature_2m - a.cur.temperature_2m);
  const wet = data.filter(x => x.day && (x.day.precipitation_sum || [])[0] >= 0.2).sort((a, b) => b.day.precipitation_sum[0] - a.day.precipitation_sum[0]);
  const T = x => Math.round(x.cur.temperature_2m) + "°C";
  const facts = [], faq = [];
  if (warm.length > 1) {
    facts.push("Warmest right now: " + warm[0].c.name + " at " + T(warm[0]) + ".");
    facts.push("Coolest right now: " + warm[warm.length - 1].c.name + " at " + T(warm[warm.length - 1]) + ".");
    faq.push(["Which city in " + co.name + " is warmest right now?", warm[0].c.name + " is the warmest of the " + warm.length + " " + co.name + " cities we track, at " + T(warm[0]) + ". The coolest is " + warm[warm.length - 1].c.name + " at " + T(warm[warm.length - 1]) + "."]);
  } else if (warm.length === 1) {
    facts.push(warm[0].c.name + " is " + T(warm[0]) + " with " + (WX[warm[0].cur.weather_code] || "mixed conditions").toLowerCase() + ".");
    faq.push(["What is the weather in " + warm[0].c.name + " today?", "It is " + T(warm[0]) + " in " + warm[0].c.name + " with " + (WX[warm[0].cur.weather_code] || "mixed conditions").toLowerCase() + "."]);
  }
  if (list.length > 1) {
    if (wet.length) facts.push("Rain expected today in " + wet.length + " of " + list.length + " cities, most in " + wet[0].c.name + " (" + wet[0].day.precipitation_sum[0] + " mm).");
    else if (warm.length) facts.push("No significant rain expected today in any of the " + list.length + " cities we track.");
    faq.push(["Will it rain in " + co.name + " today?", wet.length ? "Rain is expected today in " + wet.map(x => x.c.name).slice(0, 5).join(", ") + (wet.length > 5 ? " and other cities" : "") + ". The wettest is " + wet[0].c.name + " with about " + wet[0].day.precipitation_sum[0] + " mm." : "No significant rain is expected today in the " + co.name + " cities we track."]);
  }
  const withA = data.filter(x => x.a).sort((p, q) => p.a.aqi - q.a.aqi);
  if (withA.length > 1) {
    const lo = withA[0], hi = withA[withA.length - 1];
    facts.push("Cleanest air: " + lo.c.name + " (AQI " + lo.a.aqi + ", " + lo.a.band.label.toLowerCase() + ").");
    facts.push("Most polluted air: " + hi.c.name + " (AQI " + hi.a.aqi + ", " + hi.a.band.label.toLowerCase() + ").");
    faq.push(["Which city in " + co.name + " has the cleanest air right now?", lo.c.name + " has the cleanest air right now with an AQI of " + lo.a.aqi + " (" + lo.a.scale + "). The most polluted is " + hi.c.name + " with an AQI of " + hi.a.aqi + "."]);
  } else if (withA.length === 1) facts.push("Air quality in " + withA[0].c.name + ": AQI " + withA[0].a.aqi + " (" + withA[0].a.band.label.toLowerCase() + ").");
  if (tr && tr.items.length) faq.push(["What are people in " + co.name + " reading about today?", "The most-read Wikipedia topics in " + co.name + " on " + tr.day + " include " + tr.items.slice(0, 3).map(x => x.title).join(", ") + "."]);
  const title = co.name + " Weather Today: Cities, Forecast & Trends | MILAN";
  const desc = "Live weather in " + list.length + " " + co.name + (list.length === 1 ? " city" : " cities") + (warm.length > 1 ? ". Warmest now: " + warm[0].c.name + " " + T(warm[0]) + ", coolest: " + warm[warm.length - 1].c.name + " " + T(warm[warm.length - 1]) : "") + ", plus what people in " + co.name + " are reading today.";
  let body = '<p class="crumb"><a href="/">MILAN</a> › <a href="/cities">Cities</a> › ' + esc(co.name) + "</p>";
  body += "<h1>" + esc(co.name) + " weather today: cities and forecast</h1>";
  body += localLine(co, co.local || co.name);
  body += '<p class="sub last">Live conditions across ' + list.length + " " + (list.length === 1 ? "city" : "cities") + " in " + esc(co.name) + ", updated through the day.</p>";
  if (facts.length) body += '<section class="card"><h2>At a glance</h2><ul class="facts">' + facts.map(f => "<li>" + esc(f) + "</li>").join("") + "</ul></section>";
  body += '<section class="card"><h2>Cities in ' + esc(co.name) + "</h2>" + data.map(x => '<div class="row"><span><a href="/city/' + x.c.slug + '"><b>' + esc(x.c.name) + "</b></a>" + (x.cur ? ' <span class="muted">· ' + esc(WX[x.cur.weather_code] || "") + "</span>" : "") + "</span><span>" + (x.cur ? "<b>" + Math.round(x.cur.temperature_2m) + "°C</b>" : '<span class="muted">updating</span>') + (x.day ? '<span class="muted">' + esc(rainText((x.day.precipitation_sum || [])[0])) + "</span>" : "") + (x.a ? ' <span class="badge ' + x.a.band.tone + '">AQI ' + x.a.aqi + "</span>" : "") + "</span></div>").join("") + "</section>";
  body += trendBlock(co, tr);
  body += faqBlock(faq);
  body += '<section class="card"><h2>Other countries</h2><div class="chips">' + COUNTRIES.filter(x => x !== co).map(x => '<a href="/country/' + x.slug + '">' + esc(x.name) + "</a>").join("") + "</div></section>";
  body += '<section class="card cta"><h2>Join the conversation on MILAN</h2><p>MILAN is a privacy-first social network from India. Share what is happening where you live and ask Fortloom, our AI assistant, anything.</p><a class="pill" href="/">Open MILAN</a></section>';
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description: desc, url, inLanguage: "en", dateModified: new Date().toISOString(), isPartOf: { "@type": "WebSite", name: "MILAN Life", url: BASE + "/" }, about: { "@type": "Country", name: co.name, alternateName: co.local || undefined } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "MILAN", item: BASE + "/" }, { "@type": "ListItem", position: 2, name: "Cities", item: BASE + "/cities" }, { "@type": "ListItem", position: 3, name: co.name, item: url } ] },
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: BASE + "/city/" + c.slug, name: c.name })) }
  ];
  if (faq.length) ld.push(faqLd(faq));
  return shell({ title, desc, url, body, ld, lang: co.cc === "IN" ? "en-IN" : "en" });
}

function hubPage() {
  const card = c => { const v = cache.get("wx:" + c.slug), cur = v && v.d && v.d.current; return '<a class="city" href="/city/' + c.slug + '"><b>' + esc(c.name) + "</b><span>" + (cur ? Math.round(cur.temperature_2m) + "°C · " + esc(WX[cur.weather_code] || "") : esc(c.region || c.country)) + "</span></a>"; };
  const order = [CBY.IN].concat(COUNTRIES.filter(x => x.cc !== "IN").sort((a, b) => a.name.localeCompare(b.name)));
  const title = "Weather & Trends in " + CITIES.length + " Cities and " + COUNTRIES.length + " Countries | MILAN";
  const desc = "Live weather, 3-day forecasts, practical daily tips and what people are reading in " + CITIES.length + " cities across " + COUNTRIES.length + " countries, updated through the day on MILAN.";
  let body = '<p class="crumb"><a href="/">MILAN</a> › Cities</p><h1>Weather and trends in your city</h1>';
  body += '<p class="sub last">Live conditions, 3-day forecasts and a practical daily guide for ' + CITIES.length + " cities in " + COUNTRIES.length + " countries, plus what people in each country are reading today. शहर चुनिए और आज का हाल देखिए।</p>";
  body += '<section class="card"><h2>Countries</h2><div class="chips">' + order.map(x => '<a href="/country/' + x.slug + '">' + esc(x.name) + "</a>").join("") + "</div></section>";
  for (const co of order) body += '<section class="card"><h2><a href="/country/' + co.slug + '">' + esc(co.name) + '</a></h2><div class="cities">' + CITIES.filter(c => c.cc === co.cc).map(card).join("") + "</div></section>";
  body += '<section class="card cta"><h2>Talk about your city on MILAN</h2><p>MILAN is a privacy-first social network from India where your conversations stay yours. Share local moments and ask Fortloom, our AI assistant, anything.</p><a class="pill" href="/">Open MILAN</a></section>';
  const ld = [
    { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description: desc, url: BASE + "/cities", isPartOf: { "@type": "WebSite", name: "MILAN Life", url: BASE + "/" } },
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: order.map((x, i) => ({ "@type": "ListItem", position: i + 1, url: BASE + "/country/" + x.slug, name: x.name })) }
  ];
  return shell({ title, desc, url: BASE + "/cities", body, ld });
}

module.exports = function (app) {
  app.get("/city", (req, res) => res.redirect(301, "/cities"));
  app.get("/country", (req, res) => res.redirect(301, "/cities"));
  app.get(["/cities", "/cities/"], (req, res) => { res.set("Cache-Control", "public, max-age=300").type("html").send(hubPage()); });
  app.get(["/city/:slug", "/city/:slug/"], async (req, res, next) => {
    const c = BY[String(req.params.slug || "").toLowerCase()];
    if (!c) return next();
    try { res.set("Cache-Control", "public, max-age=300, s-maxage=900").type("html").send(await cityPage(c)); } catch (e) { next(e); }
  });
  app.get(["/country/:slug", "/country/:slug/"], async (req, res, next) => {
    const co = CSLUG[String(req.params.slug || "").toLowerCase()];
    if (!co) return next();
    try { res.set("Cache-Control", "public, max-age=300, s-maxage=900").type("html").send(await countryPage(co)); } catch (e) { next(e); }
  });
  app.get("/sitemap-cities.xml", (req, res) => {
    const day = new Date().toISOString().slice(0, 10);
    const urls = [BASE + "/cities"].concat(COUNTRIES.map(x => BASE + "/country/" + x.slug), CITIES.map(c => BASE + "/city/" + c.slug));
    res.set("Cache-Control", "public, max-age=3600").type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => "  <url><loc>" + u + "</loc><lastmod>" + day + "</lastmod></url>").join("\n") + "\n</urlset>\n");
  });
  const warmAll = async () => {
    for (const co of COUNTRIES) { await trendingRefresh(co.cc); await sleep(1200); }
    for (const c of CITIES) { await weather(c); await sleep(700 + Math.floor(Math.random() * 600)); }
  };
  setTimeout(() => { warmAll().catch(() => {}); }, 8000);
  const warmAir = async () => { for (const c of CITIES) { await air(c); } };
  setTimeout(() => { warmAir().catch(() => {}); }, 15000);
  setInterval(() => { warmAir().catch(() => {}); }, 60 * 60e3).unref();
  setInterval(() => { warmAll().catch(() => {}); }, 6 * 3600e3).unref();
};
