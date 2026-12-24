// MILAN Markets: crypto prices read directly from Chainlink price feeds on Ethereum; each user's watchlist and portfolio live in their own DWN.
var https = require("https");
module.exports = function (app, ctx) {
  var RPCS = ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com", "https://cloudflare-eth.com"];
  var FEEDS = [
    ["BTC", "Bitcoin", "0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c", "BTC / USD"],
    ["ETH", "Ethereum", "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419", "ETH / USD"],
    ["BNB", "BNB", "0x14e613AC84a31f709eadbdF89C6CC390fDc9540A", "BNB / USD"],
    ["SOL", "Solana", "0x4ffC43a60e009B551865A93d232E33Fce9f01507", "SOL / USD"],
    ["ADA", "Cardano", "0xAE48c91dF1fE419994FFDa27da09D5aC69c30f55", "ADA / USD"],
    ["DOGE", "Dogecoin", "0x2465CefD3b488BE410b941b1d4b2767088e2A028", "DOGE / USD"],
    ["MATIC", "Polygon", "0x7bAC85A8a13A4BcD8abb3eB7d6b4d632c5a57676", "MATIC / USD"],
    ["AVAX", "Avalanche", "0xFF3EEb22B5E3dE6e705b44749C2559d704923FD7", "AVAX / USD"],
    ["DOT", "Polkadot", "0x1C07AFb8E2B827c5A4739C6d59Ae3A5035f28734", "DOT / USD"],
    ["LTC", "Litecoin", "0x6AF09DF7563C363B5763b9102712EbeD3b9e859B", "LTC / USD"],
    ["LINK", "Chainlink", "0x2c1d072e956AFFC0D435Cb7AC38EF18d24d9127c", "LINK / USD"],
    ["UNI", "Uniswap", "0x553303d460EE0afB37EdFf9bE42922D8FF63220e", "UNI / USD"],
    ["AAVE", "Aave", "0x547a514d5e3769680Ce22B2361c10Ea13619e8a9", "AAVE / USD"],
    ["USDT", "Tether", "0x3E7d1eAB13ad0104d2750B8863b489D65364e32D", "USDT / USD"],
    ["USDC", "USD Coin", "0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6", "USDC / USD"]
  ];
  var SYMS = FEEDS.map(function (f) { return f[0]; });
  var live = {}, ref = {}, pts = {}, checked = {}, decs = {}, lastOk = 0, busy = false;
  var M64 = (1n << 64n) - 1n;
  function post(url, body) {
    return new Promise(function (resolve) {
      var done = false, u = new URL(url);
      function fin(v) { if (!done) { done = true; resolve(v); } }
      var rq = https.request({ host: u.hostname, path: u.pathname || "/", method: "POST", timeout: 10000, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) } }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (c) { b += c; });
        rs.on("end", function () { var j = null; try { j = JSON.parse(b); } catch (e) { } fin(Array.isArray(j) ? j : null); });
      });
      rq.on("timeout", function () { rq.destroy(); fin(null); }); rq.on("error", function () { fin(null); }); rq.end(body);
    });
  }
  async function rpc(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 40) {
      var body = JSON.stringify(list.slice(i, i + 40)), r = null;
      for (var n = 0; n < RPCS.length && !r; n++) r = await post(RPCS[n], body);
      if (r) out = out.concat(r);
    }
    var m = {}; out.forEach(function (x) { if (x && typeof x.result === "string" && x.result.length > 2) m[x.id] = x.result; }); return m;
  }
  function call(id, to, data) { return { jsonrpc: "2.0", id: id, method: "eth_call", params: [{ to: to, data: data }, "latest"] }; }
  function word(h, i) { var s = h.slice(2 + 64 * i, 2 + 64 * (i + 1)); return BigInt("0x" + (s || "0")); }
  function sint(v) { return v >= (1n << 255n) ? v - (1n << 256n) : v; }
  function str(h) { try { var off = Number(word(h, 0)) * 2, len = Number(BigInt("0x" + h.slice(2 + off, 2 + off + 64))); return Buffer.from(h.slice(2 + off + 64, 2 + off + 64 + len * 2), "hex").toString("utf8"); } catch (e) { return ""; } }
  function pad(v) { return v.toString(16).padStart(64, "0"); }
  function px(sym, h) { return Number(sint(word(h, 1))) / Math.pow(10, decs[sym] || 8); }
  async function verify() {
    var b = []; FEEDS.forEach(function (f, i) { b.push(call(i * 2, f[2], "0x7284e416")); b.push(call(i * 2 + 1, f[2], "0x313ce567")); });
    var m = await rpc(b);
    FEEDS.forEach(function (f, i) {
      if (!m[i * 2]) return;
      var d = str(m[i * 2]);
      if (d.replace(/\s+/g, "") === f[3].replace(/\s+/g, "")) { checked[f[0]] = true; decs[f[0]] = m[i * 2 + 1] ? Number(word(m[i * 2 + 1], 0)) : 8; }
      else console.error("markets: feed mismatch", f[0], JSON.stringify(d));
    });
  }
  async function latest() {
    var fl = FEEDS.filter(function (f) { return checked[f[0]]; }); if (!fl.length) return;
    var m = await rpc(fl.map(function (f, i) { return call(i, f[2], "0xfeaf968c"); }));
    fl.forEach(function (f, i) { var h = m[i]; if (!h) return; live[f[0]] = { rid: word(h, 0), price: px(f[0], h), at: Number(word(h, 3)) }; });
    if (Object.keys(live).length) lastOk = Date.now();
  }
  async function history() {
    var target = Math.floor(Date.now() / 1000) - 86400;
    var st = FEEDS.filter(function (f) { return live[f[0]]; }).map(function (f) {
      var rid = live[f[0]].rid, ag = rid & M64; return { f: f, ph: rid >> 64n, lo: ag > 3000n ? ag - 3000n : 1n, hi: ag, top: ag, best: null };
    });
    for (var it = 0; it < 14; it++) {
      var act = st.filter(function (s) { return s.lo <= s.hi; }); if (!act.length) break;
      var m = await rpc(act.map(function (s, i) { s.mid = (s.lo + s.hi) / 2n; return call(i, s.f[2], "0x9a6fc8f5" + pad((s.ph << 64n) | s.mid)); }));
      act.forEach(function (s, i) {
        var h = m[i]; if (!h) { s.lo = s.mid + 1n; return; }
        var up = Number(word(h, 3));
        if (up && up <= target) { s.best = { ag: s.mid, price: px(s.f[0], h), at: up }; s.lo = s.mid + 1n; } else s.hi = s.mid - 1n;
      });
    }
    var pb = [], meta = [];
    st.forEach(function (s) {
      if (s.best) ref[s.f[0]] = s.best;
      var a = s.best ? s.best.ag : (s.top > 24n ? s.top - 24n : 1n);
      for (var k = 0; k <= 11; k++) { var r = a + (s.top - a) * BigInt(k) / 11n; meta.push(s.f[0]); pb.push(call(pb.length, s.f[2], "0x9a6fc8f5" + pad((s.ph << 64n) | r))); }
    });
    var m2 = await rpc(pb), tmp = {};
    meta.forEach(function (sym, i) { var h = m2[i]; if (!h) return; (tmp[sym] = tmp[sym] || []).push([Number(word(h, 3)), px(sym, h)]); });
    Object.keys(tmp).forEach(function (k) { pts[k] = tmp[k].sort(function (a, b) { return a[0] - b[0]; }).map(function (p) { return Math.round(p[1] * 1e6) / 1e6; }); });
  }
  async function tick(full) {
    if (busy) return; busy = true;
    try { if (Object.keys(checked).length === 0) await verify(); await latest(); if (full) await history(); } catch (e) { console.error("markets:", e.message); }
    busy = false;
  }
  setTimeout(function () { tick(true); }, 5000);
  setInterval(function () { tick(false); }, 60000);
  setInterval(function () { tick(true); }, 30 * 60000);

  app.get("/api/markets/crypto", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    res.json({ source: "Chainlink price feeds on Ethereum", updatedAt: lastOk ? new Date(lastOk).toISOString() : null,
      items: FEEDS.filter(function (f) { return live[f[0]]; }).map(function (f) {
        var l = live[f[0]], r = ref[f[0]];
        return { sym: f[0], name: f[1], price: l.price, change24h: r && r.price ? (l.price - r.price) / r.price * 100 : null, at: l.at, points: pts[f[0]] || [], feed: f[2] };
      }) });
  });

  var PID = "markets-portfolio";
  function clean(b) {
    b = b || {};
    var watch = (Array.isArray(b.watch) ? b.watch : []).map(String).filter(function (s, i, a) { return (SYMS.indexOf(s) >= 0 || /^S:[A-Z0-9.\-]{1,15}(:[A-Z]{2,10})?$/.test(s)) && a.indexOf(s) === i; }).slice(0, 100);
    var hold = (Array.isArray(b.holdings) ? b.holdings : []).map(function (h) { return { sym: String((h && h.sym) || ""), qty: Number(h && h.qty), buy: Number(h && h.buy) }; })
      .filter(function (h) { return SYMS.indexOf(h.sym) >= 0 && isFinite(h.qty) && h.qty > 0 && h.qty < 1e12 && isFinite(h.buy) && h.buy >= 0 && h.buy < 1e12; }).slice(0, 100);
    return { watch: watch, holdings: hold };
  }
  app.get("/api/markets/portfolio", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    try {
      var r = await ctx().pfRecord(me.did, "read", { recordId: PID });
      res.set("Cache-Control", "no-store"); res.json(clean(r && r.status === 200 && r.body ? r.body.data : null));
    } catch (e) { console.error("markets portfolio:", e.message); res.status(500).json({ error: "Could not load your portfolio." }); }
  });
  app.post("/api/markets/portfolio", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    var d = clean(req.body);
    try {
      var r = await ctx().pfRecord(me.did, "write", { recordId: PID, protocol: "milan-profile", protocolPath: "markets", data: d });
      if (!r || r.status >= 300) return res.status(502).json({ error: "Your DWN could not save the portfolio." });
      res.json(Object.assign({ ok: true }, d));
    } catch (e) { console.error("markets portfolio save:", e.message); res.status(500).json({ error: "Could not save your portfolio." }); }
  });

  /* MILAN-STOCKS: shares through a licensed market data API (Twelve Data). The key stays on the server and phones never contact the provider,
     so no provider learns which shares a user follows. One shared cache keeps usage inside the plan's per-minute and daily limits. */
  var TD = "api.twelvedata.com";
  function tdKey() { try { return require("fs").readFileSync("/etc/milan-market.key", "utf8").trim(); } catch (e) { return ""; } }
  var DEFAULT = ["AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA", "NFLX", "AMD", "INTC", "ORCL", "IBM", "ADBE", "CRM", "UBER", "DIS"];
  var RANGES = { "1D": ["5min", 80, 10], "1W": ["1h", 40, 30], "1M": ["1day", 23, 30], "1Y": ["1day", 253, 120], "5Y": ["1week", 261, 720] };
  var QTTL = 45 * 60000, qcache = {}, scache = {}, ccache = {}, credits = 8, creditAt = Date.now();
  function spend(n) { var now = Date.now(); if (now - creditAt >= 60000) { credits = 8; creditAt = now; } if (credits < n) return false; credits -= n; return true; }
  function td(path) {
    return new Promise(function (resolve) {
      var k = tdKey(); if (!k) return resolve({ status: "error", code: 503, message: "Market data is not configured." });
      var done = false; function fin(v) { if (!done) { done = true; resolve(v); } }
      var rq = https.get({ host: TD, path: path + (path.indexOf("?") >= 0 ? "&" : "?") + "apikey=" + encodeURIComponent(k), timeout: 15000 }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (c) { b += c; });
        rs.on("end", function () { var j = null; try { j = JSON.parse(b); } catch (e) { } fin(j || { status: "error", code: 502, message: "Bad answer" }); });
      });
      rq.on("timeout", function () { rq.destroy(); fin({ status: "error", code: 504, message: "Timeout" }); });
      rq.on("error", function () { fin({ status: "error", code: 502, message: "Network" }); });
    });
  }
  function qOut(d) {
    if (!d || d.status === "error" || d.close == null) return null;
    var w = d.fifty_two_week || {};
    return { sym: d.symbol, name: d.name, exchange: d.exchange, currency: d.currency, price: Number(d.close), open: Number(d.open), high: Number(d.high), low: Number(d.low),
      prev: Number(d.previous_close), change: Number(d.percent_change), volume: Number(d.volume), w52low: Number(w.low), w52high: Number(w.high), at: d.datetime };
  }
  function put(k, d) { var o = qOut(d); qcache[k] = { t: Date.now(), v: o, err: o ? null : String((d && d.message) || "unavailable"), code: d && d.code }; }
  function isPlan(c) { return !!(c && !c.v && /plan|upgrad/i.test(c.err || "")); }
  async function quotes(keys) {
    var now = Date.now(), need = keys.filter(function (k) { var c = qcache[k]; return !c || now - c.t > QTTL; });
    var plain = need.filter(function (k) { return k.indexOf(":") < 0; }), exk = need.filter(function (k) { return k.indexOf(":") >= 0; });
    for (var i = 0; i < plain.length; i += 8) {
      var chunk = plain.slice(i, i + 8); if (!spend(chunk.length)) return;
      var r = await td("/quote?symbol=" + chunk.map(encodeURIComponent).join(","));
      chunk.forEach(function (k) { put(k, chunk.length === 1 ? r : (r && r[k])); });
    }
    for (var j = 0; j < exk.length; j++) {
      if (!spend(1)) return;
      var p = exk[j].split(":"); put(exk[j], await td("/quote?symbol=" + encodeURIComponent(p[0]) + "&exchange=" + encodeURIComponent(p[1])));
    }
  }
  var KEY_RE = /^[A-Z0-9.\-]{1,15}(:[A-Z]{2,10})?$/;
  app.get("/api/markets/stocks", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    if (!tdKey()) return res.json({ items: [], note: "Shares are not configured yet." });
    var extra = String(req.query.extra || "").toUpperCase().split(",").map(function (s) { return s.trim(); }).filter(function (s) { return KEY_RE.test(s); }).slice(0, 20);
    var keys = DEFAULT.concat(extra.filter(function (k, i, a) { return DEFAULT.indexOf(k) < 0 && a.indexOf(k) === i; }));
    try { await quotes(keys); } catch (e) { console.error("stocks:", e.message); }
    var items = [], plan = false;
    keys.forEach(function (k) { var c = qcache[k]; if (c && c.v) items.push(Object.assign({ key: k }, c.v)); else if (isPlan(c)) plan = true; });
    res.json({ items: items, source: "Licensed market data (Twelve Data)",
      note: (plan ? "Shares on NSE and BSE arrive with MILAN's upgraded market data plan. " : "") + (items.length < keys.length - (plan ? 1 : 0) ? "More shares are loading, they appear within a minute." : "") });
  });
  app.get("/api/markets/stock", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    var sym = String(req.query.sym || "").toUpperCase(), ex = String(req.query.ex || "").toUpperCase(), rg = RANGES[String(req.query.range || "")] ? String(req.query.range) : "1M";
    if (!/^[A-Z0-9.\-]{1,15}$/.test(sym) || (ex && !/^[A-Z]{2,10}$/.test(ex))) return res.status(400).json({ error: "bad", message: "Invalid symbol." });
    var k = ex ? sym + ":" + ex : sym;
    try { await quotes([k]); } catch (e) { console.error("stock:", e.message); }
    var qc = qcache[k];
    if (isPlan(qc)) return res.json({ error: "plan", message: "Shares on this exchange arrive with MILAN's upgraded market data plan. Coming soon." });
    if (qc && !qc.v) return res.json({ error: "unavailable", message: "This share is not available right now." });
    var ck = k + "|" + rg, cc = ccache[ck], R = RANGES[rg];
    if ((!cc || Date.now() - cc.t > R[2] * 60000) && spend(1)) {
      var d = await td("/time_series?symbol=" + encodeURIComponent(sym) + (ex ? "&exchange=" + encodeURIComponent(ex) : "") + "&interval=" + R[0] + "&outputsize=" + R[1]);
      if (d && Array.isArray(d.values)) { var v = d.values.slice().reverse(); cc = ccache[ck] = { t: Date.now(), pts: v.map(function (x) { return Number(x.close); }), from: v.length ? v[0].datetime : "", to: v.length ? v[v.length - 1].datetime : "" }; }
    }
    res.json({ quote: qc && qc.v ? Object.assign({ key: k }, qc.v) : null, points: cc ? cc.pts : [], from: cc ? cc.from : "", to: cc ? cc.to : "", busy: !cc });
  });
  app.get("/api/markets/search", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    var q = String(req.query.q || "").trim().slice(0, 30); if (!q) return res.json({ items: [] });
    var ck = q.toLowerCase(), c = scache[ck];
    if (!c || Date.now() - c.t > 86400000) {
      var d = await td("/symbol_search?symbol=" + encodeURIComponent(q) + "&outputsize=20");
      if (d && Array.isArray(d.data)) c = scache[ck] = { t: Date.now(), v: d.data.map(function (x) { return { sym: x.symbol, name: x.instrument_name, exchange: x.exchange, country: x.country, currency: x.currency, type: x.instrument_type }; }) };
    }
    res.json({ items: c ? c.v : [] });
  });
};
