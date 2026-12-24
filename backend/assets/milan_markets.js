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

  /* MILAN-CRYPTO-PAGES: public, server-rendered live price pages built from the same on-chain Chainlink reads, a free public
     price API with CORS and a per-IP limit, and their sitemap. Pages answer 503 until the first on-chain read, so search
     engines never index an empty page. */
  var CP_INFO = {
    BTC: "Bitcoin is the first cryptocurrency, launched in 2009. It runs on a proof-of-work network with a fixed supply of 21 million coins.",
    ETH: "Ether is the native currency of Ethereum, the smart contract network launched in 2015 that also hosts the Chainlink feeds this page reads.",
    BNB: "BNB is the native token of BNB Chain, the network started by Binance in 2017, and is used to pay transaction fees on it.",
    SOL: "SOL is the native token of Solana, a high-throughput network that launched its mainnet beta in 2020.",
    ADA: "ADA is the native token of Cardano, a proof-of-stake network launched in 2017 that uses the Ouroboros consensus protocol.",
    DOGE: "Dogecoin started in 2013 as a joke based on a popular internet meme and grew into one of the most widely held cryptocurrencies.",
    MATIC: "MATIC is the original token of Polygon, a family of networks built to scale Ethereum with lower fees.",
    AVAX: "AVAX is the native token of Avalanche, a smart contract network that launched in 2020.",
    DOT: "DOT is the native token of Polkadot, a network launched in 2020 that connects many blockchains, called parachains, under shared security.",
    LTC: "Litecoin was created in 2011 by Charlie Lee as a lighter, faster variant of Bitcoin.",
    LINK: "LINK is the token of Chainlink, the decentralized oracle network that publishes the price feeds this page reads.",
    UNI: "UNI is the governance token of Uniswap, a decentralized exchange on Ethereum that launched in 2018.",
    AAVE: "AAVE is the governance token of Aave, a decentralized lending and borrowing protocol.",
    USDT: "Tether (USDT) is a stablecoin designed to hold a value of one US dollar, first issued in 2014.",
    USDC: "USD Coin (USDC) is a stablecoin issued by Circle, launched in 2018 and designed to hold a value of one US dollar."
  };
  var APK = "https://github.com/Scrupulous-boy/MILAN/releases/latest/download/milanlife.apk";
  function cpSlug(f) { return f[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-price"; }
  var CP_BY = {}; FEEDS.forEach(function (f) { CP_BY[cpSlug(f)] = f; });
  function cpEsc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cpFmt(p) { var d = p >= 1 ? 2 : p >= 0.01 ? 4 : 6; return "$" + Number(p).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function cpChg(s) { var l = live[s], r = ref[s]; return l && r && r.price ? (l.price - r.price) / r.price * 100 : null; }
  function cpPct(c) { return c == null ? "n/a" : (c >= 0 ? "+" : "") + c.toFixed(2) + "%"; }
  function cpSeries(s) { var a = (pts[s] || []).map(Number).filter(isFinite); if (live[s]) a = a.concat([live[s].price]); return a; }
  function cpSpark(s, w, h, big) {
    var a = cpSeries(s); if (a.length < 2) return "";
    var mn = Math.min.apply(null, a), mx = Math.max.apply(null, a), rg = mx - mn || 1;
    var line = a.map(function (v, i) { return (i ? "L" : "M") + (i / (a.length - 1) * w).toFixed(1) + " " + (h - 4 - (v - mn) / rg * (h - 8)).toFixed(1); }).join(" ");
    var c = a[a.length - 1] >= a[0] ? "#22C55E" : "#EF4444", id = "g" + s + (big ? "b" : "");
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" role="img" aria-label="24-hour price trend"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".35"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs><path d="' + line + ' L' + w + ' ' + h + ' L0 ' + h + ' Z" fill="url(#' + id + ')"/><path d="' + line + '" fill="none" stroke="' + c + '" stroke-width="' + (big ? 2.5 : 1.8) + '" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  /* MILAN-CRYPTO-TEMPLATE: crypto pages are rendered inside the same page shell as every SEO page (web5.html is read as the
     template, re-read when it changes), so they share the animated background, header, menu, join bar, sign-up box and footer.
     Only the head tags, structured data and the <main> content are replaced. */
  var CP_CSS = '.cpx{font-size:46px;font-weight:800;letter-spacing:-1px;line-height:1.1;margin:8px 0 6px;font-variant-numeric:tabular-nums}'
    + '.cchg{display:inline-block;padding:4px 12px;border-radius:999px;font-weight:700;font-size:14px}.cchg.up{background:rgba(34,197,94,.16);color:#22C55E}.cchg.dn{background:rgba(239,68,68,.16);color:#EF4444}'
    + '.cchart{margin:16px 0 10px}.cchart svg{display:block}.cmeta{font-size:12px;opacity:.75;margin-top:10px}.cmeta .live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22C55E;margin-right:6px;animation:cpl 2s infinite}'
    + '@keyframes cpl{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}70%{box-shadow:0 0 0 8px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}'
    + '.cp-coins{list-style:none;padding:0;margin:0}.cp-coins li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07)}.cp-coins li:last-child{border-bottom:0}.cp-coins .v{font-variant-numeric:tabular-nums;white-space:nowrap}.cp-coins .cchg{font-size:12px;padding:2px 8px;margin-left:8px}'
    + '.cp-tw{overflow-x:auto}.cp-table{width:100%;border-collapse:collapse}.cp-table td,.cp-table th{padding:12px 8px;border-bottom:1px solid rgba(255,255,255,.07);text-align:left}.cp-table th{font-size:12px;opacity:.65;text-transform:uppercase;font-weight:600}.cp-table .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.cp-table .cchg{font-size:12px;padding:2px 8px}'
    + '.ms-card code{background:rgba(255,255,255,.08);padding:2px 6px;border-radius:6px;font-size:13px;word-break:break-all}.ms-card pre{background:rgba(0,0,0,.3);border-radius:12px;padding:12px;overflow:auto;font-size:12px;margin-top:10px}.ms-faq h3{margin:16px 0 4px;font-size:16px}';
  var cpTpl = { m: 0, t: "" };
  function cpTemplate() {
    var fs = require("fs"), p = require("path").join(__dirname, "../../frontend/seo/web5.html");
    try { var st = fs.statSync(p); if (st.mtimeMs !== cpTpl.m) cpTpl = { m: st.mtimeMs, t: fs.readFileSync(p, "utf8") }; } catch (e) { }
    return cpTpl.t;
  }
  function cpMeta(t, k, v) {
    var e = cpEsc(v), a = new RegExp('(<meta\\s+(?:name|property)="' + k + '"\\s+content=")[^"]*(")', "i"), b = new RegExp('(<meta\\s+content=")[^"]*("\\s+(?:name|property)="' + k + '")', "i");
    if (a.test(t)) return t.replace(a, function (m, x, y) { return x + e + y; });
    if (b.test(t)) return t.replace(b, function (m, x, y) { return x + e + y; });
    var attr = (k.indexOf("og:") === 0) ? "property" : "name";
    return t.replace("</head>", function () { return '<meta ' + attr + '="' + k + '" content="' + e + '"></head>'; });
  }
  function cpBtn() { var m = cpTemplate().match(/<a class="btn primary" data-apk[\s\S]*?<\/a>/); return m ? m[0] : '<a class="btn primary" data-apk href="' + APK + '">Download for Android</a>'; }
  function cpPage(o) {
    var ld = o.ld.map(function (x) { return '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, "\\u003c") + "</script>"; }).join("");
    var t = cpTemplate();
    if (!t || t.indexOf("<main>") < 0 || t.indexOf("</main>") < 0)
      return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + cpEsc(o.title) + '</title><meta name="description" content="' + cpEsc(o.desc) + '"><link rel="canonical" href="https://milanlife.in' + o.path + '">' + ld + '<style>body{background:#090B14;color:#fff;font-family:system-ui;padding:20px}' + CP_CSS + '</style></head><body><main>' + o.main + '</main>' + (o.script || "") + '</body></html>';
    t = t.replace(/<title>[\s\S]*?<\/title>/i, function () { return "<title>" + cpEsc(o.title) + "</title>"; });
    t = t.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
    t = t.replace(/<link[^>]+hreflang=[^>]*>/gi, "");
    t = t.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, function (m, x, y) { return x + "https://milanlife.in" + o.path + y; });
    [["description", o.desc], ["keywords", o.keywords], ["og:title", o.title], ["og:description", o.desc], ["og:url", "https://milanlife.in" + o.path], ["og:image:alt", o.title], ["twitter:title", o.title], ["twitter:description", o.desc]].forEach(function (x) { t = cpMeta(t, x[0], x[1]); });
    t = t.replace("</head>", function () { return ld + "<style>" + CP_CSS + "</style></head>"; });
    var s = t.indexOf("<main>"), e = t.indexOf("</main>", s);
    t = t.slice(0, s) + "<main>" + o.main + "</main>" + t.slice(e + 7);
    if (o.script) t = t.replace(/<\/body>/i, function () { return o.script + "</body>"; });
    return t;
  }
  function cpBreadcrumb(list) { return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: list.map(function (x, i) { return { "@type": "ListItem", position: i + 1, name: x[0], item: "https://milanlife.in" + x[1] }; }) }; }
  function cpFaqLd(faq) { return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(function (q) { return { "@type": "Question", name: q[0], acceptedAnswer: { "@type": "Answer", text: q[1] } }; }) }; }
  function cpFaqHtml(faq) { return faq.map(function (q) { return '<h3>' + cpEsc(q[0]) + '</h3><p>' + cpEsc(q[1]) + '</p>'; }).join(""); }
  function cpUpd() { return new Date(lastOk || Date.now()).toISOString().replace("T", " ").slice(0, 16) + " UTC"; }
  function cpRow(g) { var c = cpChg(g[0]); return '<li><a href="/crypto/' + cpSlug(g) + '"><b>' + cpEsc(g[1]) + '</b> ' + g[0] + '</a><span class="v">' + cpFmt(live[g[0]].price) + '<span class="cchg ' + (c == null || c >= 0 ? "up" : "dn") + '">' + cpPct(c) + '</span></span></li>'; }
  function cpChips(list) { var pos = ["top:14%;left:2%", "top:12%;left:46%", "top:86%;left:4%", "top:90%;left:40%", "top:20%;right:2%", "top:80%;right:4%", "top:56%;left:-1%"]; return '<div class="chips" aria-hidden="true">' + list.map(function (x, i) { return '<span style="' + pos[i % pos.length] + '">' + x + '</span>'; }).join("") + '</div>'; }
  function cpMarq() { var x = FEEDS.filter(function (g) { return live[g[0]]; }).map(function (g) { return '<span><b>' + g[0] + '</b>' + cpFmt(live[g[0]].price) + ' &middot; ' + cpPct(cpChg(g[0])) + '</span>'; }).join(""); return '<div class="marq" aria-hidden="true"><div class="track">' + x + x + '</div></div>'; }
  function cpStrip(short) { return '<div class="strip r"><div><b>On-chain</b><span>Read from Chainlink on Ethereum</span></div><div><b>Every minute</b><span>The price updates on its own</span></div><div><b>Verifiable</b><span>' + (short ? 'Contract ' + short : 'Every feed links to Etherscan') + '</span></div><div><b>Free API</b><span>No key, CORS enabled</span></div></div>'; }
  var CP_DL = '<p class="ver" id="ver">Free download &middot; Android 7.0 and above</p><p class="note" id="dlnote" hidden>Your download is starting. Open the file when it finishes to install MILAN.</p>';
  var CP_MORE = '<h2>More from MILAN</h2><ul><li><a href="/crypto">All crypto prices</a></li><li><a href="/decentralized-social-media">Decentralized social media</a></li><li><a href="/private-social-media">Private social media</a></li><li><a href="/web5">What is Web5</a></li><li><a href="/">MILAN home</a></li></ul>';
  var CP_SCRIPT = '<script>(function(){var el=document.getElementById("px");if(!el)return;var s=el.getAttribute("data-s");function f(v){var d=v>=1?2:v>=0.01?4:6;return "$"+v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d})}function go(){fetch("/api/public/crypto/"+s).then(function(r){return r.json()}).then(function(j){if(!j||!j.price)return;el.textContent=f(j.price);var c=document.getElementById("chg");if(c&&j.change24h!=null){c.textContent=(j.change24h>=0?"+":"")+j.change24h.toFixed(2)+"% 24h";c.className="cchg "+(j.change24h>=0?"up":"dn")}if(j.updatedAt)document.getElementById("up").textContent=j.updatedAt.replace("T"," ").slice(0,16)+" UTC"}).catch(function(){})}setInterval(go,60000)})();</script>';
  function cpCoin(f) {
    var s = f[0], l = live[s], c = cpChg(s), sl = cpSlug(f), a = cpSeries(s), hi = Math.max.apply(null, a), lo = Math.min.apply(null, a);
    var others = FEEDS.filter(function (g) { return g[0] !== s && live[g[0]]; }), short = f[2].slice(0, 6) + "&hellip;" + f[2].slice(-4);
    var faq = [
      ["What is the " + f[1] + " price today?", "The " + f[1] + " (" + s + ") price right now is " + cpFmt(l.price) + " in US dollars" + (c == null ? "" : ", " + (c >= 0 ? "up " : "down ") + Math.abs(c).toFixed(2) + "% in the last 24 hours") + ". This page refreshes the price every minute."],
      ["Where does this " + f[1] + " price come from?", "It is read directly from the Chainlink " + f[3] + " price feed, a smart contract on Ethereum at " + f[2] + ". Independent Chainlink node operators write the price on-chain, so no single company sets it, and anyone can check it on Etherscan."],
      ["How often is the " + f[1] + " price updated?", "MILAN reads the on-chain feed every minute. The feed itself gets a new round whenever the market moves past its deviation threshold or its heartbeat time passes."],
      ["Does MILAN track which coins I look at?", "No. MILAN adds no advertising or analytics trackers to its crypto pages, and in the MILAN app the full price list is downloaded at once, so opening one coin sends nothing that says which coin you looked at."]
    ];
    var main = '<div class="wrap"><section class="hero">' + cpChips(["latestRoundData()", "Chainlink &middot; " + cpEsc(f[3]), "Ethereum mainnet", short, "on-chain", "every minute", "no tracking"])
      + '<div class="r"><span class="tag"><i></i>Live on-chain price</span><h1><span class="w">' + cpEsc(f[1]) + ' price</span> <span class="w grad">today.</span></h1>'
      + '<p class="lead">Live ' + s + '/USD read straight from the Chainlink ' + cpEsc(f[3]) + ' feed on Ethereum, not from one company\'s servers. Updated every minute.</p>'
      + '<div class="btns">' + cpBtn() + '<a class="btn ghost" href="/crypto">All crypto prices</a></div>' + CP_DL + '</div>'
      + '<div class="panel r glowb"><div class="ph">' + cpEsc(f[3]) + ' &middot; live</div><div class="cpx" id="px" data-s="' + s + '">' + cpFmt(l.price) + '</div>' + (c == null ? '' : '<span id="chg" class="cchg ' + (c >= 0 ? 'up' : 'dn') + '">' + cpPct(c) + ' 24h</span>')
      + '<div class="cchart">' + cpSpark(s, 600, 150, true) + '</div><div class="plat"><div><b>24h high</b>' + cpFmt(hi) + '</div><div><b>24h low</b>' + cpFmt(lo) + '</div></div><div class="cmeta"><span class="live"></span>Updated <span id="up">' + cpUpd() + '</span></div></div></section>'
      + cpMarq() + cpStrip(short)
      + '<section class="sec" id="about"><div class="ms-sec"><p class="ms-intro r">' + cpEsc(CP_INFO[s] || (f[1] + " is a cryptocurrency.")) + '</p><div class="ms-grid">'
      + '<div class="ms-card r"><h2>' + cpEsc(f[1]) + ' at a glance</h2><ul><li>Price: ' + cpFmt(l.price) + '</li><li>24h change: ' + cpPct(c) + '</li><li>24h high: ' + cpFmt(hi) + '</li><li>24h low: ' + cpFmt(lo) + '</li><li>Feed: <a href="https://etherscan.io/address/' + f[2] + '" rel="nofollow noopener" target="_blank">' + short + ' on Etherscan</a></li></ul></div>'
      + '<div class="ms-card r"><h2>Why this price is decentralized</h2><p>Most price sites show a number from one company\'s servers. This page reads it from the blockchain: MILAN calls <code>latestRoundData()</code> on the Chainlink contract <code>' + f[2] + '</code> and checks that the contract describes itself as <code>' + cpEsc(f[3]) + '</code> before trusting it. The 24-hour change and the chart come from the same contract\'s round history.</p></div>'
      + '<div class="ms-card r"><h2>Free ' + cpEsc(f[1]) + ' price API</h2><p>Use the same on-chain price in your own app, with no key: <code>GET https://milanlife.in/api/public/crypto/' + s + '</code>. It returns JSON with CORS enabled, up to 60 requests a minute. Please link back to this page when you use it.</p></div>'
      + '<div class="ms-card r"><h2>Watch it in MILAN</h2><p>Follow ' + cpEsc(f[1]) + ' and ' + (FEEDS.length - 1) + ' other coins in the MILAN app, with prices straight from the blockchain and your watchlist stored in your own decentralized web node. No ads and no tracking.</p></div></div>'
      + '<div class="ms-card r" style="margin-top:16px"><h2>Other live crypto prices</h2><ul class="cp-coins">' + others.map(cpRow).join("") + '</ul></div>'
      + '<div class="ms-card ms-faq r" id="questions"><h2>Frequently asked questions</h2>' + cpFaqHtml(faq) + CP_MORE + '</div></div></section></div>';
    return cpPage({ title: f[1] + " Price Today (" + s + "/USD) Live On-Chain | MILAN LIFE", desc: "Live " + f[1] + " price in US dollars, read straight from the Chainlink " + f[3] + " feed on Ethereum. 24-hour change, chart and contract address, updated every minute.", path: "/crypto/" + sl,
      keywords: f[1] + " price, " + s + " price, " + f[1] + " price today, " + s + " USD, live " + f[1] + " price, " + f[1] + " price chart, Chainlink " + s + " price", main: main, script: CP_SCRIPT,
      ld: [cpBreadcrumb([["MILAN LIFE", "/"], ["Crypto prices", "/crypto"], [f[1] + " price", "/crypto/" + sl]]), cpFaqLd(faq), { "@context": "https://schema.org", "@type": "WebPage", name: f[1] + " price today", url: "https://milanlife.in/crypto/" + sl, dateModified: new Date(lastOk || Date.now()).toISOString(), publisher: { "@type": "Organization", name: "MILAN LIFE", url: "https://milanlife.in/" } }] });
  }
  function cpJson(f) { return { symbol: f[0], name: f[1], pair: f[3], price: live[f[0]].price, change24h: cpChg(f[0]), updatedAt: lastOk ? new Date(lastOk).toISOString() : null, source: "Chainlink price feed on Ethereum", feed: f[2], page: "https://milanlife.in/crypto/" + cpSlug(f) }; }
  function cpHub() {
    var on = FEEDS.filter(function (f) { return live[f[0]]; });
    var rows = on.map(function (f) { var c = cpChg(f[0]); return '<tr><td><a href="/crypto/' + cpSlug(f) + '"><b>' + cpEsc(f[1]) + '</b></a> <small>' + f[0] + '</small></td><td class="n">' + cpFmt(live[f[0]].price) + '</td><td class="n"><span class="cchg ' + (c == null || c >= 0 ? "up" : "dn") + '">' + cpPct(c) + '</span></td><td style="width:130px">' + cpSpark(f[0], 120, 32, false) + '</td></tr>'; }).join("");
    var faq = [
      ["Where do these crypto prices come from?", "Every price is read directly from a Chainlink price feed contract on Ethereum. Independent node operators write the prices on-chain, so no single company sets them, and each coin page links to its contract on Etherscan."],
      ["Is the crypto price API free?", "Yes. The API needs no key, sends CORS headers so it works from a browser, and allows up to 60 requests a minute from each address."],
      ["Why is a coin missing?", "MILAN shows a coin only while its on-chain feed is verified and answering. If a feed stops, the coin is hidden instead of showing an old price."]
    ];
    var sample = on.length ? JSON.stringify(cpJson(on[0]), null, 2) : "{}";
    var main = '<div class="wrap"><section class="hero">' + cpChips(["Chainlink", "Ethereum mainnet", "latestRoundData()", on.length + " live feeds", "on-chain", "every minute", "free API"])
      + '<div class="r"><span class="tag"><i></i>Live on-chain prices</span><h1><span class="w">Live crypto prices,</span> <span class="w grad">on-chain.</span></h1>'
      + '<p class="lead">Bitcoin, Ethereum and ' + Math.max(0, on.length - 2) + ' more coins, read straight from Chainlink price feeds on Ethereum, not from one company\'s servers. Prices refresh every minute.</p>'
      + '<div class="btns">' + cpBtn() + '<a class="btn ghost" href="#api">Free price API</a></div>' + CP_DL + '</div>'
      + '<div class="panel r glowb"><div class="ph">Top coins &middot; live</div><ul class="cp-coins">' + on.slice(0, 5).map(cpRow).join("") + '</ul><div class="cmeta"><span class="live"></span>Updated ' + cpUpd() + '</div></div></section>'
      + cpMarq() + cpStrip("")
      + '<section class="sec" id="about"><div class="ms-sec"><p class="ms-intro r">Every price here comes from a Chainlink price feed, a smart contract on Ethereum that independent node operators keep up to date. MILAN reads each feed directly and checks its name on-chain before showing it.</p>'
      + '<div class="ms-card r"><h2>All live crypto prices</h2><div class="cp-tw"><table class="cp-table"><thead><tr><th>Coin</th><th class="n">Price (USD)</th><th class="n">24h</th><th>24h trend</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>'
      + '<div class="ms-grid" style="margin-top:16px"><div class="ms-card r" id="api"><h2>Free crypto price API</h2><p>Use the same on-chain prices in your own app or site, with no key and no sign-up. <code>GET https://milanlife.in/api/public/crypto</code> returns every coin, and <code>GET https://milanlife.in/api/public/crypto/BTC</code> returns one. Please link back to milanlife.in/crypto when you use it.</p><pre>' + cpEsc(sample) + '</pre></div>'
      + '<div class="ms-card r"><h2>Watch them in MILAN</h2><p>All these prices, live, in the MILAN app, with a watchlist and portfolio stored in your own decentralized web node. No ads and no tracking.</p></div></div>'
      + '<div class="ms-card ms-faq r" id="questions"><h2>Frequently asked questions</h2>' + cpFaqHtml(faq) + CP_MORE + '</div></div></section></div>';
    return cpPage({ title: "Live Crypto Prices Today, Read From the Blockchain | MILAN LIFE", desc: "Live prices for Bitcoin, Ethereum and " + Math.max(0, on.length - 2) + " more coins, read straight from Chainlink feeds on Ethereum. 24-hour change and charts, plus a free price API.", path: "/crypto",
      keywords: "crypto prices, live crypto prices, bitcoin price, ethereum price, crypto price API, on-chain prices, Chainlink price feeds", main: main,
      ld: [cpBreadcrumb([["MILAN LIFE", "/"], ["Crypto prices", "/crypto"]]), cpFaqLd(faq)] });
  }
  function cpReady(res) { if (lastOk && Object.keys(live).length) return true; res.status(503).set("Retry-After", "60").type("text/plain").send("Live prices are loading. Please try again in a minute."); return false; }
  app.get("/crypto", function (req, res) { if (!cpReady(res)) return; res.set("Cache-Control", "public, max-age=60"); res.type("html").send(cpHub()); });
  app.get("/crypto/:slug", function (req, res) {
    var f = CP_BY[String(req.params.slug || "").toLowerCase()]; if (!f) return res.status(404).type("text/plain").send("Not found");
    if (!cpReady(res)) return; if (!live[f[0]]) return res.status(503).set("Retry-After", "300").type("text/plain").send("This price is temporarily unavailable.");
    res.set("Cache-Control", "public, max-age=60"); res.type("html").send(cpCoin(f));
  });
  var cpHits = {}; setInterval(function () { cpHits = {}; }, 60000);
  function cpApi(req, res, one) {
    res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=30", "X-Robots-Tag": "noindex" });
    var ip = String(req.headers["cf-connecting-ip"] || String(req.headers["x-forwarded-for"] || "").split(",")[0] || req.ip || "").trim();
    cpHits[ip] = (cpHits[ip] || 0) + 1; if (cpHits[ip] > 60) return res.status(429).set("Retry-After", "60").json({ error: "Too many requests. The limit is 60 a minute." });
    if (!lastOk) return res.status(503).set("Retry-After", "60").json({ error: "Live prices are loading." });
    if (one) { var f = FEEDS.find(function (g) { return g[0] === String(req.params.sym || "").toUpperCase(); }); if (!f || !live[f[0]]) return res.status(404).json({ error: "Unknown symbol.", symbols: SYMS }); return res.json(cpJson(f)); }
    res.json({ source: "Chainlink price feeds on Ethereum", updatedAt: new Date(lastOk).toISOString(), docs: "https://milanlife.in/crypto#api", items: FEEDS.filter(function (g) { return live[g[0]]; }).map(cpJson) });
  }
  app.get("/api/public/crypto", function (req, res) { cpApi(req, res, false); });
  app.get("/api/public/crypto/:sym", function (req, res) { cpApi(req, res, true); });
  app.get("/sitemap-crypto.xml", function (req, res) {
    var d = new Date().toISOString().slice(0, 10), u = ["/crypto"].concat(FEEDS.filter(function (f) { return live[f[0]]; }).map(function (f) { return "/crypto/" + cpSlug(f); }));
    res.set("Cache-Control", "public, max-age=3600").type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + u.map(function (p) { return "<url><loc>https://milanlife.in" + p + "</loc><lastmod>" + d + "</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>"; }).join("") + "</urlset>");
  });

  /* MILAN-STOCKS: shares through a licensed market data API (Twelve Data). The key stays on the server and phones never contact the provider,
     so no provider learns which shares a user follows. One shared cache keeps usage inside the plan's per-minute and daily limits.
     MILAN-STOCKS-ROBUST: credits are reserved for charts, requests wait for the next minute instead of failing, transient provider
     errors are never cached, daily-interval charts are cached for hours, and the 1M charts of the main list are warmed in the background. */
  var TD = "api.twelvedata.com";
  function tdKey() { try { return require("fs").readFileSync("/etc/milan-market.key", "utf8").trim(); } catch (e) { return ""; } }
  var DEFAULT = ["AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA", "NFLX", "AMD", "INTC", "ORCL", "IBM", "ADBE", "CRM", "UBER", "DIS"];
  var RANGES = { "1D": ["5min", 80, 10], "1W": ["1h", 40, 60], "1M": ["1day", 23, 360], "1Y": ["1day", 253, 360], "5Y": ["1week", 261, 1440] };
  var qcache = {}, scache = {}, ccache = {};
  var MIN_CAP = 8, DAY_CAP = 790, BG_DAY_CAP = 650, RESERVE = 2;
  var credits = MIN_CAP, creditAt = Date.now(), dayKey = "", dayUsed = 0;
  function refill() {
    var now = Date.now(); if (now - creditAt >= 60000) { credits = MIN_CAP; creditAt = now; }
    var d = new Date().toISOString().slice(0, 10); if (d !== dayKey) { dayKey = d; dayUsed = 0; }
  }
  function avail(bg) { refill(); return Math.max(0, Math.min(credits - (bg ? RESERVE : 0), (bg ? BG_DAY_CAP : DAY_CAP) - dayUsed)); }
  function spend(n, bg) { if (avail(bg) < n) return false; credits -= n; dayUsed += n; return true; }
  async function waitSpend(n, maxMs) {
    var end = Date.now() + maxMs;
    while (true) {
      if (spend(n, false)) return true;
      var wait = Math.min(creditAt + 60000 - Date.now() + 300, end - Date.now());
      if (wait <= 0) return false;
      await new Promise(function (ok) { setTimeout(ok, wait); });
    }
  }
  function usOpen() { var d = new Date(), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return wd >= 1 && wd <= 5 && m >= 13 * 60 + 30 && m < 21 * 60 + 15; }
  function qttl(k) { return k.indexOf(":") >= 0 ? 30 * 60000 : (usOpen() ? 20 * 60000 : 180 * 60000); }
  function td(path) {
    return new Promise(function (resolve) {
      var k = tdKey(); if (!k) return resolve({ status: "error", code: 503, message: "Market data is not configured." });
      var done = false; function fin(v) { if (!done) { done = true; resolve(v); } }
      var rq = https.get({ host: TD, path: path + (path.indexOf("?") >= 0 ? "&" : "?") + "apikey=" + encodeURIComponent(k), timeout: 15000 }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (c) { b += c; });
        rs.on("end", function () {
          var j = null; try { j = JSON.parse(b); } catch (e) { }
          if (j && j.status === "error") { if (j.code === 429) credits = 0; if (j.code !== 404) console.error("stocks: provider", j.code, String(j.message || "").slice(0, 120)); }
          fin(j || { status: "error", code: 502, message: "Bad answer" });
        });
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
  function put(k, d) {
    if (!d) return;
    var o = qOut(d);
    if (!o && (d.code === 429 || d.code >= 500)) return;
    qcache[k] = { t: Date.now(), v: o, err: o ? null : String(d.message || "unavailable"), code: d.code };
  }
  function isPlan(c) { return !!(c && !c.v && /plan|upgrad/i.test(c.err || "")); }
  async function quotes(keys, bg) {
    var now = Date.now();
    var need = keys.filter(function (k) { var c = qcache[k]; if (!c) return true; return now - c.t > (isPlan(c) ? 6 * 3600000 : qttl(k)); });
    var plain = need.filter(function (k) { return k.indexOf(":") < 0; }), exk = need.filter(function (k) { return k.indexOf(":") >= 0; });
    while (plain.length) {
      var take = Math.min(8, plain.length, bg ? avail(true) : 8);
      if (take < 1) return;
      if (bg ? !spend(take, true) : !(await waitSpend(take, 15000))) return;
      var chunk = plain.splice(0, take);
      var r = await td("/quote?symbol=" + chunk.map(encodeURIComponent).join(","));
      chunk.forEach(function (k) { put(k, chunk.length === 1 || (r && r.status === "error") ? r : (r && r[k])); });
    }
    for (var j = 0; j < exk.length; j++) {
      if (bg ? !spend(1, true) : !(await waitSpend(1, 15000))) return;
      var p = exk[j].split(":"); put(exk[j], await td("/quote?symbol=" + encodeURIComponent(p[0]) + "&exchange=" + encodeURIComponent(p[1])));
    }
  }
  async function chart(sym, ex, rg) {
    var R = RANGES[rg];
    var d = await td("/time_series?symbol=" + encodeURIComponent(sym) + (ex ? "&exchange=" + encodeURIComponent(ex) : "") + "&interval=" + R[0] + "&outputsize=" + R[1]);
    if (d && Array.isArray(d.values) && d.values.length) {
      var v = d.values.slice().reverse();
      return ccache[(ex ? sym + ":" + ex : sym) + "|" + rg] = { t: Date.now(), pts: v.map(function (x) { return Number(x.close); }).filter(function (x) { return isFinite(x); }), from: v[0].datetime, to: v[v.length - 1].datetime };
    }
    return null;
  }
  setInterval(async function () {
    try {
      if (!tdKey()) return;
      var k = DEFAULT.find(function (s) { var c = ccache[s + "|1M"]; return !c || Date.now() - c.t > RANGES["1M"][2] * 60000; });
      if (k && spend(1, true)) await chart(k, "", "1M");
    } catch (e) { }
  }, 75000);
  var KEY_RE = /^[A-Z0-9.\-]{1,15}(:[A-Z]{2,10})?$/;
  app.get("/api/markets/stocks", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    if (!tdKey()) return res.json({ items: [], note: "Shares are not configured yet." });
    var extra = String(req.query.extra || "").toUpperCase().split(",").map(function (s) { return s.trim(); }).filter(function (s) { return KEY_RE.test(s); }).slice(0, 20);
    var keys = DEFAULT.concat(extra.filter(function (k, i, a) { return DEFAULT.indexOf(k) < 0 && a.indexOf(k) === i; }));
    try { await quotes(keys, true); } catch (e) { console.error("stocks:", e.message); }
    var items = [], plan = 0;
    keys.forEach(function (k) { var c = qcache[k]; if (c && c.v) items.push(Object.assign({ key: k }, c.v)); else if (isPlan(c)) plan++; });
    res.json({ items: items, source: "Licensed market data (Twelve Data)",
      note: (plan ? "Shares on NSE and BSE arrive with MILAN's upgraded market data plan. " : "") + (items.length + plan < keys.length ? "More shares are loading, they appear within a minute." : "") });
  });
  app.get("/api/markets/stock", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    var sym = String(req.query.sym || "").toUpperCase(), ex = String(req.query.ex || "").toUpperCase(), rg = RANGES[String(req.query.range || "")] ? String(req.query.range) : "1M";
    if (!/^[A-Z0-9.\-]{1,15}$/.test(sym) || (ex && !/^[A-Z]{2,10}$/.test(ex))) return res.status(400).json({ error: "bad", message: "Invalid symbol." });
    var k = ex ? sym + ":" + ex : sym;
    try { await quotes([k], false); } catch (e) { console.error("stock:", e.message); }
    var qc = qcache[k];
    if (isPlan(qc)) return res.json({ error: "plan", message: "Shares on this exchange arrive with MILAN's upgraded market data plan. Coming soon." });
    if (qc && !qc.v) return res.json({ error: "unavailable", message: "This share is not available right now." });
    var ck = k + "|" + rg, cc = ccache[ck], R = RANGES[rg];
    if (!cc || Date.now() - cc.t > R[2] * 60000) {
      try { if (await waitSpend(1, 20000)) { var fresh = await chart(sym, ex, rg); if (fresh) cc = fresh; } } catch (e) { console.error("stock chart:", e.message); }
    }
    res.json({ quote: qc && qc.v ? Object.assign({ key: k }, qc.v) : null, points: cc ? cc.pts : [], from: cc ? cc.from : "", to: cc ? cc.to : "", busy: !cc || !(qc && qc.v) });
  });
  /* MILAN-SEARCH-PLAN: every search result carries the data plan it needs. MILAN's own plan is read from the provider (free call,
     hourly), so a share that the current plan cannot serve is marked instead of spinning, and unlocks by itself after an upgrade. */
  var PLAN_RANK = { basic: 0, grow: 1, pro: 2, ultra: 3, enterprise: 4 }, myPlan = { t: 0, v: "basic" };
  function planNow() {
    if (Date.now() - myPlan.t > 3600000) { myPlan.t = Date.now(); td("/api_usage").then(function (u) { if (u && u.plan_category) myPlan.v = String(u.plan_category).toLowerCase(); }).catch(function () { }); }
    return myPlan.v;
  }
  function planOk(need) { var n = PLAN_RANK[String(need || "basic").toLowerCase()]; if (n == null) return true; var m = PLAN_RANK[planNow()]; return n <= (m == null ? 0 : m); }
  app.get("/api/markets/search", async function (req, res) {
    var me = await ctx().spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    var q = String(req.query.q || "").trim().slice(0, 30); if (!q) return res.json({ items: [] });
    var ck = q.toLowerCase(), c = scache[ck];
    if (!c || Date.now() - c.t > 86400000) {
      var d = await td("/symbol_search?symbol=" + encodeURIComponent(q) + "&outputsize=30&show_plan=true");
      if (d && Array.isArray(d.data)) c = scache[ck] = { t: Date.now(), v: d.data.map(function (x) { return { sym: x.symbol, name: x.instrument_name, exchange: x.exchange, country: x.country, currency: x.currency, type: x.instrument_type, need: (x.access && x.access.plan) || "" }; }) };
    }
    res.json({ items: c ? c.v.map(function (x) { return Object.assign({ locked: !planOk(x.need) }, x); }).sort(function (a, b) { return (a.locked ? 1 : 0) - (b.locked ? 1 : 0); }) : [] });
  });
};
