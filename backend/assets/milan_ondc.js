/* MILAN-ONDC: MILAN as an ONDC buyer app on the pre-production network.
   Keys come from /etc/milan-ondc-preprod.json (root:ec2-user 640) and are never logged. Every outgoing request carries the ONDC
   Authorization header (BLAKE-512 digest, Ed25519). Every callback must be for a transaction MILAN started and must carry a valid
   signature from a sender found through the signed registry /v2.0/lookup; anything else gets a NACK. The signature is checked
   against the decoded body and, when the body arrived compressed, against the exact bytes that arrived (MILAN-ONDC-RAW keeps them).
   MILAN-ONDC-CATALOG: every 30 minutes MILAN searches its ONDC domains and keeps the verified catalogs in memory; the app reads
   them from GET /api/shop/ondc next to MILAN sellers. Test routes need the admin token and answer 404 otherwise. */
module.exports = function (app) {
  var crypto = require("crypto"), https = require("https"), fs = require("fs");
  var GATEWAY = "https://preprod.gateway.ondc.org/search", REGISTRY = "https://preprod.registry.ondc.org/v2.0/lookup";
  var CITIES = ["std:080"];
  var WORDS = { "ONDC:RET10": "rice", "ONDC:RET12": "shirt", "ONDC:RET13": "cream", "ONDC:RET14": "phone", "ONDC:RET15": "mixer", "ONDC:RET16": "bottle", "ONDC:RET17": "toy", "ONDC:RET18": "vitamin" };
  var CATS = { "ONDC:RET10": "Food", "ONDC:RET11": "Food", "ONDC:RET12": "Fashion", "ONDC:RET13": "Beauty", "ONDC:RET14": "Electronics", "ONDC:RET15": "Electronics", "ONDC:RET16": "Home", "ONDC:RET17": "Kids", "ONDC:RET18": "Other", "ONDC:RET1B": "Home", "ONDC:RET1C": "Home" };
  var K = null, ADMIN = "";
  try { K = JSON.parse(fs.readFileSync("/etc/milan-ondc-preprod.json", "utf8")); } catch (e) { console.error("ondc: keys not loaded:", e.code || "parse error"); }
  try { ADMIN = fs.readFileSync("/etc/milan-ondc-admin.token", "utf8").trim(); } catch (e) { }
  var SK = null;
  function signKey() {
    if (!SK) { var raw = Buffer.from(K.signing_private_key, "base64"); SK = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), raw.subarray(0, 32)]), format: "der", type: "pkcs8" }); }
    return SK;
  }
  function pubKey(b64) { return crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(b64, "base64")]), format: "der", type: "spki" }); }
  function signingString(body, created, expires) {
    return "(created): " + created + "\n(expires): " + expires + "\ndigest: BLAKE-512=" + crypto.createHash("blake2b512").update(body).digest("base64");
  }
  function authHeader(body) {
    var created = Math.floor(Date.now() / 1000), expires = created + 300;
    var sig = crypto.sign(null, Buffer.from(signingString(body, created, expires)), signKey()).toString("base64");
    return 'Signature keyId="' + K.subscriber_id + "|" + K.ukid + '|ed25519",algorithm="ed25519",created="' + created + '",expires="' + expires + '",headers="(created) (expires) digest",signature="' + sig + '"';
  }
  if (K) {
    try {
      var tb = JSON.stringify({ test: Date.now() }), c = Math.floor(Date.now() / 1000), ss = signingString(tb, c, c + 300);
      var ok = crypto.verify(null, Buffer.from(ss), pubKey(K.signing_public_key), crypto.sign(null, Buffer.from(ss), signKey()));
      console.log(ok ? "ondc: ready as " + K.subscriber_id + " (signature self-test ok)" : "ondc: signature self-test FAILED");
    } catch (e) { console.error("ondc: self-test error:", e.code || e.name); }
  }
  var txns = new Map(), catalog = new Map(), keyCache = new Map();
  var stats = { verified: 0, rejected: 0, reasons: [], how: { decoded: 0, wire: 0 }, lastRefresh: 0, lookup: null };
  setInterval(function () {
    var now = Date.now();
    txns.forEach(function (t, k) { if (now - t.at > 30 * 60000) txns.delete(k); });
    catalog.forEach(function (x, k) { if (now - x.at > 3 * 3600000) catalog.delete(k); });
  }, 300000).unref();
  function post(url, obj, max) {
    max = max || 4000;
    return new Promise(function (resolve) {
      var body = JSON.stringify(obj), u = new URL(url);
      var rq = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: "POST", timeout: 15000,
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body), "User-Agent": "MILAN-ONDC/1.0", Accept: "application/json", Authorization: authHeader(body) } }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (ch) { if (b.length < max) b += ch; });
        rs.on("end", function () { resolve({ status: rs.statusCode, body: b.slice(0, max) }); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("timeout")); });
      rq.on("error", function (e) { resolve({ status: 0, body: e.message }); });
      rq.end(body);
    });
  }
  function lookupKey(sid, ukid, domain) {
    var ck = sid + "|" + ukid, c = keyCache.get(ck);
    if (c && Date.now() - c.at < 6 * 3600000) return Promise.resolve(c.key);
    var dom = /^ONDC:[A-Z0-9]{3,8}$/.test(String(domain || "")) ? String(domain) : "ONDC:RET12";
    return post(REGISTRY, { subscriber_id: sid, country: "IND", domain: dom }, 200000).then(function (r) {
      var j = null; try { j = JSON.parse(r.body); } catch (e) { }
      var arr = Array.isArray(j) ? j : (j && Array.isArray(j.message) ? j.message : []);
      var rec = arr.filter(function (x) { return x && (x.ukId === ukid || x.unique_key_id === ukid); })[0] || null;
      if (!rec && arr.length === 1 && arr[0] && arr[0].ukId === undefined && arr[0].unique_key_id === undefined) rec = arr[0];
      var key = (rec && (rec.signing_public_key || (rec.keys && rec.keys.signing_public_key))) || "";
      stats.lookup = { status: r.status, shape: Array.isArray(j) ? "array(" + j.length + ")" : (j === null ? "not json: " + String(r.body).slice(0, 120) : typeof j), fields: rec ? Object.keys(rec).slice(0, 20) : [] };
      if (key) keyCache.set(ck, { key: key, at: Date.now() });
      return key;
    });
  }
  async function verifyReq(req, domain) {
    var h = String(req.headers.authorization || "");
    if (!/^Signature /.test(h)) return "no signature header";
    var p = {}; h.replace(/(\w+)="([^"]*)"/g, function (m, k, v) { p[k] = v; return m; });
    var kid = String(p.keyId || "").split("|");
    if (kid.length < 2 || !kid[0] || !kid[1]) return "bad keyId";
    var now = Math.floor(Date.now() / 1000), cr = parseInt(p.created, 10), ex = parseInt(p.expires, 10);
    if (!cr || !ex || cr > now + 300 || ex < now - 30) return "signature expired or not yet valid";
    if (!req.rawBody) return "no body";
    var key = await lookupKey(kid[0], kid[1], domain);
    if (!key) return "sender not found in the ONDC registry";
    var pk; try { pk = pubKey(key); } catch (e) { return "bad key format"; }
    var sig = Buffer.from(p.signature || "", "base64");
    function check(buf) { try { return crypto.verify(null, Buffer.from(signingString(buf, p.created, p.expires)), pk, sig); } catch (e) { return false; } }
    if (check(req.rawBody)) { stats.how.decoded++; return ""; }
    if (req.rawWire && req.rawWire !== req.rawBody && check(req.rawWire)) { stats.how.wire++; return ""; }
    return "signature does not match (signer " + kid[0] + ", encoding " + String(req.headers["content-encoding"] || "none") + ", wire bytes " + (req.rawWire ? "kept" : "missing") + ", auth headers " + Object.keys(req.headers).filter(function (x) { return /auth/i.test(x); }).join("+") + ")";
  }
  function domains() {
    var su = (K && K.subscriber_urls && K.subscriber_urls[0]) || {};
    var d = (su.ondc_domains || []).map(function (x) { var s = String(typeof x === "string" ? x : (x && (x.domain || x.code || x.id)) || "").trim(); if (/^RET/.test(s)) s = "ONDC:" + s; return s; })
      .filter(function (s) { return /^ONDC:RET1[0-9A-Z]$/.test(s); });
    return d.length ? d : ["ONDC:RET12", "ONDC:RET13", "ONDC:RET14", "ONDC:RET16"];
  }
  async function search(q, domain, city, kind) {
    var id = crypto.randomUUID();
    var intent = { fulfillment: { type: "Delivery" }, payment: { "@ondc/org/buyer_app_finder_fee_type": "percent", "@ondc/org/buyer_app_finder_fee_amount": "3" } };
    if (q) intent.item = { descriptor: { name: q } };
    var su = (K.subscriber_urls && K.subscriber_urls[0] && K.subscriber_urls[0].subscriber_url) || "https://milanlife.in/ondc";
    var payload = { context: { domain: domain, action: "search", country: "IND", city: city, core_version: "1.2.0", bap_id: K.subscriber_id, bap_uri: su,
      transaction_id: id, message_id: crypto.randomUUID(), timestamp: new Date().toISOString(), ttl: "PT30S" }, message: { intent: intent } };
    var t = { at: Date.now(), kind: kind, q: q, domain: domain, city: city, callbacks: 0, rejected: 0, providers: [], items: [], errors: [], gateway: null };
    txns.set(id, t);
    t.gateway = await post(GATEWAY, payload);
    return id;
  }
  async function refresh() {
    if (!K) return;
    stats.lastRefresh = Date.now();
    var doms = domains();
    for (var i = 0; i < doms.length; i++) for (var j = 0; j < CITIES.length; j++) {
      try { await search(WORDS[doms[i]] || "", doms[i], CITIES[j], "catalog"); } catch (e) { }
      await new Promise(function (r) { setTimeout(r, 1500); });
    }
  }
  setTimeout(function () { refresh(); }, 8000).unref();
  setInterval(function () { refresh(); }, 30 * 60000).unref();
  function money(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? Math.round(n) : 0; }
  function imgs(d) {
    return ((d && d.images) || []).map(function (x) { return typeof x === "string" ? x : (x && x.url) || ""; })
      .filter(function (u) { return /^https:\/\/[^\s"<>]{4,500}$/.test(u); }).slice(0, 6);
  }
  function addItem(ctx, p, pn, it) {
    if (catalog.size >= 3000) return;
    var d = it.descriptor || {}, pr = it.price || {}, im = imgs(d), price = money(pr.value);
    if (!im.length || !price || !d.name) return;
    var id = "ondc-" + crypto.createHash("sha1").update((ctx.bpp_id || "") + "|" + (p.id || "") + "|" + (it.id || "")).digest("hex").slice(0, 24);
    var st = parseInt((((it.quantity || {}).available) || {}).count, 10);
    catalog.set(id, { id: id, seller: "ondc", sellerName: String(pn || "ONDC seller").slice(0, 60) + " \u00b7 ONDC", title: String(d.name).slice(0, 120), price: price,
      mrp: Math.max(price, money(pr.maximum_value)), category: CATS[ctx.domain] || "Other",
      description: String(d.long_desc || d.short_desc || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500),
      stock: isFinite(st) && st >= 0 ? Math.min(st, 999) : 99, city: "", photos: im.length, src: im, status: "live", at: Date.now(),
      ref: { bpp_id: ctx.bpp_id || "", bpp_uri: ctx.bpp_uri || "", provider_id: p.id || "", item_id: it.id || "", domain: ctx.domain || "", city: ctx.city || "std:080",
        location_id: it.location_id || (((p.locations || [])[0]) || {}).id || "", fulfillment_id: it.fulfillment_id || "" } });
  }
  function admin(req) {
    var g = Buffer.from(String(req.headers["x-milan-admin"] || "")), a = Buffer.from(ADMIN);
    return a.length > 0 && g.length === a.length && crypto.timingSafeEqual(g, a);
  }
  app.post("/ondc/:action", async function (req, res) {
    var action = String(req.params.action || ""), b = req.body || {}, ctx = b.context || {};
    var t = txns.get(String(ctx.transaction_id || "")) || orders.get(String(ctx.transaction_id || ""));
    if (!t) return res.status(401).json({ message: { ack: { status: "NACK" } }, error: { type: "CONTEXT-ERROR", code: "10002", message: "Unknown transaction" } });
    var why = "";
    try { why = await verifyReq(req, ctx.domain || t.domain); } catch (e) { why = "verification error"; }
    if (why) {
      stats.rejected++; t.rejected++;
      if (stats.reasons.length < 10) stats.reasons.push(why + " (" + String(ctx.bpp_id || "?").slice(0, 60) + ")");
      return res.status(401).json({ message: { ack: { status: "NACK" } }, error: { type: "POLICY-ERROR", code: "10001", message: "Invalid signature" } });
    }
    stats.verified++; t.callbacks++;
    if (b.error) t.errors.push({ from: ctx.bpp_id || "", error: b.error });
    if (t.kind === "order") { t.res[action] = { at: Date.now(), message: b.message || {}, error: b.error || null }; var oo = (b.message || {}).order;
      if (oo && oo.state) t.state = oo.state; if (oo && oo.id && !t.order_id) t.order_id = oo.id; saveOrders(); }
    if (action === "on_search") {
      var cat = (b.message || {}).catalog || {};
      (cat["bpp/providers"] || []).forEach(function (p) {
        var pn = (p.descriptor || {}).name || p.id || "";
        t.providers.push(pn);
        (p.items || []).forEach(function (it) {
          if (t.items.length < 500) t.items.push({ name: (it.descriptor || {}).name || it.id, price: (it.price || {}).value, provider: pn, seller_app: ctx.bpp_id || "" });
          addItem(ctx, p, pn, it);
        });
      });
    }
    res.json({ message: { ack: { status: "ACK" } } });
  });
  /* MILAN-ONDC-IMG: the app loads ONDC photos from milanlife.in. The server fetches only photos listed in the verified catalog,
     only over https, never from private or internal addresses, only real image types up to 5 MB, and keeps a small memory cache.
     Sellers' servers never see the user's IP address. */
  var dns = require("dns"), imgCache = new Map(), imgBytes = 0, IMG_MAX = 48 * 1048576, inflight = new Map();
  function privateIp(ip) {
    ip = String(ip || "").toLowerCase().replace(/^::ffff:/, "");
    return /^(0\.|10\.|127\.|169\.254\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || ip === "::1" || ip === "::" || /^f[cd]/.test(ip) || /^fe80/.test(ip);
  }
  function safeLookup(host, opts, cb) {
    if (typeof opts === "function") { cb = opts; opts = {}; }
    dns.lookup(host, opts, function (err, addr, fam) {
      if (err) return cb(err);
      if (Array.isArray(addr)) { if (!addr.length || addr.some(function (a) { return privateIp(a.address); })) return cb(new Error("blocked address")); return cb(null, addr); }
      if (privateIp(addr)) return cb(new Error("blocked address"));
      cb(null, addr, fam);
    });
  }
  function fetchImg(url, depth) {
    return new Promise(function (resolve) {
      var u; try { u = new URL(url); } catch (e) { return resolve(null); }
      if (u.protocol !== "https:" || depth > 3) return resolve(null);
      var rq = https.get({ hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, timeout: 10000, lookup: safeLookup,
        headers: { "User-Agent": "MILAN-ONDC/1.0", Accept: "image/webp,image/jpeg,image/png,image/*" } }, function (rs) {
        if (rs.statusCode >= 300 && rs.statusCode < 400 && rs.headers.location) { rs.resume(); var nx; try { nx = new URL(rs.headers.location, url).toString(); } catch (e) { return resolve(null); } return resolve(fetchImg(nx, depth + 1)); }
        var ct = String(rs.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        if (rs.statusCode !== 200 || !/^image\/(jpeg|jpg|png|webp|gif|avif)$/.test(ct)) { rs.resume(); return resolve(null); }
        var chunks = [], n = 0;
        rs.on("data", function (c) { n += c.length; if (n > 5242880) { rq.destroy(); return resolve(null); } chunks.push(c); });
        rs.on("end", function () { resolve(n ? { type: ct === "image/jpg" ? "image/jpeg" : ct, body: Buffer.concat(chunks) } : null); });
        rs.on("error", function () { resolve(null); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("timeout")); });
      rq.on("error", function () { resolve(null); });
    });
  }
  function imgFreq() { var f = {}; catalog.forEach(function (x) { (x.src || []).forEach(function (u) { f[u] = (f[u] || 0) + 1; }); }); return f; }
  function ordered(x, f) { return (x.src || []).map(function (u, k) { return { u: u, k: k }; }).sort(function (a, b) { return (f[a.u] || 0) - (f[b.u] || 0) || a.k - b.k; }).map(function (o) { return o.u; }); }
  app.get("/api/shop/ondc-img/:id/:n", async function (req, res) {
    var x = catalog.get(String(req.params.id || "")), n = parseInt(req.params.n, 10);
    if (!x || !(n >= 0) || !x.src) return res.status(404).end();
    var url = ordered(x, imgFreq())[n];
    if (!url) return res.status(404).end();
    var hit = imgCache.get(url);
    if (hit) { imgCache.delete(url); imgCache.set(url, hit); }
    else {
      if (!inflight.has(url)) inflight.set(url, fetchImg(url, 0).finally(function () { inflight.delete(url); }));
      hit = await inflight.get(url);
      if (!hit) return res.status(502).end();
      if (!imgCache.has(url)) { imgCache.set(url, hit); imgBytes += hit.body.length; }
      while (imgBytes > IMG_MAX && imgCache.size) { var k0 = imgCache.keys().next().value; imgBytes -= imgCache.get(k0).body.length; imgCache.delete(k0); }
    }
    res.set("Content-Type", hit.type); res.set("Cache-Control", "public, max-age=86400"); res.set("X-Content-Type-Options", "nosniff");
    res.end(hit.body);
  });
  app.get("/api/shop/ondc", function (req, res) {
    var q = String(req.query.q || "").toLowerCase().trim().slice(0, 60), cat = String(req.query.cat || "");
    if (/^(all)?$/i.test(cat)) cat = "";
    var f = imgFreq(), groups = new Map();
    catalog.forEach(function (x) {
      if (cat && x.category !== cat) return;
      if (q && (x.title + " " + x.description + " " + x.sellerName).toLowerCase().indexOf(q) < 0) return;
      var g = (x.ref.bpp_id || "") + "|" + (x.ref.provider_id || "");
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(x);
    });
    var lists = Array.from(groups.values()), good = [], shared = [], r = 0, more = true;
    while (more) { more = false; lists.forEach(function (l) { if (r < l.length) { more = true; var x = l[r], im = ordered(x, f); ((f[im[0]] || 0) > 3 ? shared : good).push(x); } }); r++; }
    var out = good.concat(shared).slice(0, 400).map(function (x) {
      var imgs = (x.src || []).map(function (u, k) { return "https://milanlife.in/api/shop/ondc-img/" + x.id + "/" + k; });
      return { id: x.id, seller: x.seller, sellerName: x.sellerName, title: x.title, price: x.price, mrp: x.mrp, category: x.category, description: x.description,
        stock: x.stock, city: x.city, photos: imgs.length, images: imgs, status: x.status };
    });
    res.set("Cache-Control", "public, max-age=60");
    res.json({ items: out, source: "ONDC pre-production network" });
  });
  app.get("/api/ondc/test-search", async function (req, res) {
    if (!admin(req)) return res.status(404).end();
    if (!K) return res.status(503).json({ error: "ONDC keys not loaded" });
    res.set("Cache-Control", "no-store");
    var q = String(req.query.q || "").slice(0, 60), domain = /^ONDC:RET1[0-9A-Z]$/.test(String(req.query.domain || "")) ? String(req.query.domain) : "ONDC:RET12";
    var city = /^(std:\d{2,5}|\*)$/.test(String(req.query.city || "")) ? String(req.query.city) : "std:080";
    var id = await search(q, domain, city, "test");
    var g = txns.get(id).gateway;
    res.json({ transaction_id: id, gateway: { status: g.status, body: String(g.body).slice(0, 600) } });
  });
  app.get("/api/ondc/test-results", function (req, res) {
    if (!admin(req)) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    var t = txns.get(String(req.query.txn || ""));
    if (!t) return res.status(404).json({ error: "unknown transaction" });
    var prov = t.providers.filter(function (x, i, a) { return a.indexOf(x) === i; });
    res.json({ callbacks: t.callbacks, rejected: t.rejected, providers: prov.length, items: t.items.length, sample: t.items.slice(0, 8), providerNames: prov.slice(0, 8), errors: t.errors.slice(0, 5) });
  });
  app.get("/api/ondc/test-stats", function (req, res) {
    if (!admin(req)) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    res.json({ verified: stats.verified, rejected: stats.rejected, reasons: stats.reasons, how: stats.how, catalog: catalog.size, lastRefresh: stats.lastRefresh, domains: domains() });
  });
  app.get("/api/ondc/test-lookup", async function (req, res) {
    if (!admin(req)) return res.status(404).end();
    if (!K) return res.status(503).json({ error: "ONDC keys not loaded" });
    res.set("Cache-Control", "no-store");
    keyCache.delete(K.subscriber_id + "|" + K.ukid);
    var key = ""; try { key = await lookupKey(K.subscriber_id, K.ukid, "ONDC:RET12"); } catch (e) { }
    res.json({ found: !!key, match: !!key && key === K.signing_public_key, lookup: stats.lookup });
  });
  /* MILAN-ONDC-ORDER: the checkout half of the buyer app (select, init, confirm, status, cancel), built from the ONDC retail 1.2.0
     examples. Orders are kept in ~/.milan-ondc/orders.json (mode 600) so seller updates still land after a restart. While MILAN is on the
     pre-production network these are admin-only test routes; the app keeps showing ONDC checkout as coming soon. Payment: cash on delivery. */
  var os = require("os"), path = require("path");
  var ODIR = path.join(os.homedir(), ".milan-ondc"), OFILE = path.join(ODIR, "orders.json");
  var orders = new Map();
  try { JSON.parse(fs.readFileSync(OFILE, "utf8")).forEach(function (o) { orders.set(o.id, o); }); } catch (e) { }
  var saveTimer = null;
  function saveOrders() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = null;
      try {
        fs.mkdirSync(ODIR, { recursive: true, mode: 0o700 });
        var tmp = OFILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(Array.from(orders.values()).slice(-2000)), { mode: 0o600 }); fs.renameSync(tmp, OFILE);
      } catch (e) { console.error("ondc: orders not saved:", e.code || e.message); }
    }, 500);
  }
  function actUrl(uri, action) { return String(uri || "").replace(/\/+$/, "") + "/" + action; }
  function ctxFor(o, action) {
    var su = (K.subscriber_urls && K.subscriber_urls[0] && K.subscriber_urls[0].subscriber_url) || "https://milanlife.in/ondc";
    return { domain: o.domain, action: action, core_version: "1.2.0", bap_id: K.subscriber_id, bap_uri: su, bpp_id: o.bpp_id, bpp_uri: o.bpp_uri,
      transaction_id: o.id, message_id: crypto.randomUUID(), city: o.city, country: "IND", timestamp: new Date().toISOString(), ttl: "PT30S" };
  }
  function waitFor(o, action, since, ms) {
    return new Promise(function (resolve) {
      var end = Date.now() + ms;
      (function tick() { var r = o.res[action]; if (r && r.at >= since) return resolve(r); if (Date.now() > end) return resolve(null); setTimeout(tick, 300); })();
    });
  }
  async function step(o, action, message, ms) {
    var since = Date.now();
    var g = await post(actUrl(o.bpp_uri, action), { context: ctxFor(o, action), message: message });
    o.sent[action] = { at: since, status: g.status, ack: /"ACK"/.test(g.body) && !/"NACK"/.test(g.body), body: String(g.body).slice(0, 1500) };
    saveOrders();
    if (!o.sent[action].ack) return { sent: o.sent[action], reply: null };
    return { sent: o.sent[action], reply: await waitFor(o, "on_" + action, since, ms || 20000) };
  }
  function quoteOf(m) {
    var q = ((m || {}).order || {}).quote || {};
    return { total: (q.price || {}).value, lines: (q.breakup || []).map(function (x) { return (x.title || x["@ondc/org/title_type"] || "") + " " + ((x.price || {}).value || ""); }) };
  }
  function txt(v, d, max) { v = String(v == null || v === "" ? d : v).replace(/[\u0000-\u001f<>]/g, "").trim(); return v.slice(0, max || 80) || d; }
  function getOrder(req, res) {
    if (!admin(req)) { res.status(404).end(); return null; }
    res.set("Cache-Control", "no-store");
    var o = orders.get(String((req.body || {}).txn || req.params.txn || ""));
    if (!o) { res.status(404).json({ error: "unknown order" }); return null; }
    return o;
  }
  app.post("/api/ondc/test-order/select", async function (req, res) {
    if (!admin(req)) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    if (!K) return res.status(503).json({ error: "ONDC keys not loaded" });
    var b = req.body || {}, x = catalog.get(String(b.item || ""));
    if (!x) return res.status(404).json({ error: "unknown catalog item" });
    var qty = Math.max(1, Math.min(10, parseInt(b.qty, 10) || 1));
    var gps = /^-?\d{1,2}\.\d{3,8},-?\d{1,3}\.\d{3,8}$/.test(String(b.gps || "")) ? String(b.gps) : "12.9716,77.5946";
    var area = /^\d{6}$/.test(String(b.area_code || "")) ? String(b.area_code) : "560001";
    var o = { kind: "order", id: crypto.randomUUID(), at: Date.now(), item: x.id, title: x.title, domain: x.ref.domain, city: x.ref.city || "std:080",
      bpp_id: x.ref.bpp_id, bpp_uri: x.ref.bpp_uri, provider_id: x.ref.provider_id, location_id: x.ref.location_id || "", item_id: x.ref.item_id,
      fulfillment_id: "", pay: (b.pay === "ON-FULFILLMENT" ? "ON-FULFILLMENT" : "ON-ORDER"), qty: qty, gps: gps, area_code: area, res: {}, sent: {}, callbacks: 0, rejected: 0, errors: [], providers: [], items: [], state: "selecting" };
    orders.set(o.id, o);
    var r = await step(o, "select", { order: { provider: { id: o.provider_id, locations: [{ id: o.location_id }] },
      items: [{ id: o.item_id, location_id: o.location_id, quantity: { count: qty } }],
      fulfillments: [{ end: { location: { gps: gps, address: { area_code: area } } } }], payment: { type: o.pay } } });
    var ord = (r.reply && (r.reply.message || {}).order) || {}, it = (ord.items || [])[0] || {}, fl = (ord.fulfillments || [])[0] || {};
    if (it.fulfillment_id) o.fulfillment_id = it.fulfillment_id; else if (fl.id) o.fulfillment_id = fl.id;
    o.state = r.reply ? (r.reply.error ? "select-error" : "quoted") : (r.sent.ack ? "no-quote" : "select-nack"); saveOrders();
    res.json({ txn: o.id, title: o.title, seller: o.bpp_id, sent: r.sent, replied: !!r.reply, error: r.reply && r.reply.error,
      serviceable: ((fl.state || {}).descriptor || {}).code, tat: fl["@ondc/org/TAT"], fulfillment: o.fulfillment_id, quote: r.reply ? quoteOf(r.reply.message) : null });
  });
  app.post("/api/ondc/test-order/init", async function (req, res) {
    var o = getOrder(req, res); if (!o) return;
    if (!o.fulfillment_id) return res.status(400).json({ error: "select first" });
    var b = req.body || {}, now = new Date().toISOString();
    var phone = /^\d{10}$/.test(String(b.phone || "")) ? String(b.phone) : "9999999999";
    var addr = { name: txt(b.house, "1"), building: txt(b.building, "MILAN Test House"), locality: txt(b.locality, "MG Road"), city: txt(b.city, "Bengaluru"),
      state: txt(b.state, "Karnataka"), country: "IND", area_code: o.area_code };
    o.billing = { name: txt(b.name, "MILAN Test Buyer"), address: addr, email: txt(b.email, "support@milanlife.in", 120), phone: phone, created_at: now, updated_at: now };
    o.end = { location: { gps: o.gps, address: addr }, contact: { phone: phone } };
    var r = await step(o, "init", { order: { provider: { id: o.provider_id, locations: [{ id: o.location_id }] },
      items: [{ id: o.item_id, fulfillment_id: o.fulfillment_id, quantity: { count: o.qty } }], billing: o.billing,
      fulfillments: [{ id: o.fulfillment_id, type: "Delivery", end: o.end }] } });
    var ord = (r.reply && (r.reply.message || {}).order) || {}, pay = ord.payment || {};
    o.state = r.reply ? (r.reply.error ? "init-error" : "initialized") : (r.sent.ack ? "no-init" : "init-nack"); saveOrders();
    res.json({ txn: o.id, sent: r.sent, replied: !!r.reply, error: r.reply && r.reply.error, quote: r.reply ? quoteOf(r.reply.message) : null,
      payment: { type: pay.type, collected_by: pay.collected_by }, cancellation_terms: (ord.cancellation_terms || []).length });
  });
  app.post("/api/ondc/test-order/confirm", async function (req, res) {
    var o = getOrder(req, res); if (!o) return;
    var oi = o.res.on_init && !o.res.on_init.error && (o.res.on_init.message || {}).order;
    if (!oi) return res.status(400).json({ error: "init first" });
    var now = new Date().toISOString();
    o.order_id = o.order_id || ("MILAN" + Date.now().toString(36).toUpperCase());
    /* MILAN-ONDC-PREPAID: cash on delivery, or prepaid. MILAN has no live payment gateway yet, so a prepaid order collected by the buyer
       app is recorded as a test payment ONLY while the gateway is ONDC pre-production; anywhere else a prepaid order is refused. */
    var pay = Object.assign({}, oi.payment || {}), total = String(((oi.quote || {}).price || {}).value || "0");
    if (o.pay === "ON-FULFILLMENT") {
      delete pay.uri; delete pay.tl_method; delete pay.params; delete pay.tags;
      pay.type = "ON-FULFILLMENT"; pay.collected_by = "BPP"; pay.status = "NOT-PAID";
    } else if ((pay.collected_by || "BAP") === "BAP") {
      if (!/^https:\/\/preprod\./.test(GATEWAY)) return res.status(400).json({ error: "prepaid orders need the live payment gateway" });
      delete pay.tags;
      pay.type = "ON-ORDER"; pay.collected_by = "BAP"; pay.status = "PAID"; pay.uri = "https://milanlife.in/ondc/pay"; pay.tl_method = "http/get";
      pay.params = { currency: "INR", transaction_id: "MILANTEST" + Date.now(), amount: total };
    } else return res.status(400).json({ error: "this seller collects payment itself; not supported yet" });
    var msg = { order: { id: o.order_id, state: "Created", provider: { id: o.provider_id, locations: [{ id: o.location_id }] },
      items: [{ id: o.item_id, fulfillment_id: o.fulfillment_id, quantity: { count: o.qty } }], billing: o.billing,
      fulfillments: [{ id: o.fulfillment_id, type: "Delivery", tracking: false, end: { person: { name: o.billing.name }, contact: { phone: o.billing.phone, email: o.billing.email }, location: o.end.location } }],
      quote: oi.quote, payment: pay, created_at: now, updated_at: now } };
    if (oi.tags) msg.order.tags = oi.tags;
    var r = await step(o, "confirm", msg, 25000);
    var ord = (r.reply && (r.reply.message || {}).order) || {};
    o.state = r.reply ? (r.reply.error ? "confirm-error" : (ord.state || "Created")) : (r.sent.ack ? "no-confirm" : "confirm-nack"); saveOrders();
    res.json({ txn: o.id, order_id: o.order_id, sent: r.sent, replied: !!r.reply, error: r.reply && r.reply.error, state: ord.state,
      fulfillment: ((((ord.fulfillments || [])[0] || {}).state || {}).descriptor || {}).code });
  });
  app.post("/api/ondc/test-order/status", async function (req, res) {
    var o = getOrder(req, res); if (!o) return;
    if (!o.order_id) return res.status(400).json({ error: "confirm first" });
    var r = await step(o, "status", { order_id: o.order_id });
    var ord = (r.reply && (r.reply.message || {}).order) || {};
    if (ord.state) o.state = ord.state; saveOrders();
    res.json({ txn: o.id, sent: r.sent, replied: !!r.reply, error: r.reply && r.reply.error, state: ord.state,
      fulfillment: ((((ord.fulfillments || [])[0] || {}).state || {}).descriptor || {}).code });
  });
  app.post("/api/ondc/test-order/cancel", async function (req, res) {
    var o = getOrder(req, res); if (!o) return;
    if (!o.order_id) return res.status(400).json({ error: "confirm first" });
    /* MILAN-ONDC-CANCEL: only the buyer cancellation codes the ONDC log validator accepts (051, 052, 053, 010, 999); no descriptor in 1.2.0. */
    var rid = ["051", "052", "053", "010", "999"].indexOf(String((req.body || {}).reason || "")) >= 0 ? String(req.body.reason) : "052";
    var r = await step(o, "cancel", { order_id: o.order_id, cancellation_reason_id: rid });
    o.cancel_reason = rid;
    var ord = (r.reply && (r.reply.message || {}).order) || {};
    if (ord.state) o.state = ord.state; saveOrders();
    res.json({ txn: o.id, sent: r.sent, replied: !!r.reply, error: r.reply && r.reply.error, state: ord.state });
  });
  app.get("/api/ondc/test-orders", function (req, res) {
    if (!admin(req)) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    res.json(Array.from(orders.values()).slice(-20).reverse().map(function (o) { return { txn: o.id, at: o.at, title: o.title, seller: o.bpp_id, state: o.state, order_id: o.order_id || "" }; }));
  });
  app.get("/api/ondc/test-order/:txn", function (req, res) {
    var o = getOrder(req, res); if (!o) return;
    res.json({ txn: o.id, title: o.title, seller: o.bpp_id, state: o.state, order_id: o.order_id || "", steps: Object.keys(o.sent), replies: Object.keys(o.res), errors: o.errors.slice(0, 5) });
  });
  return { ready: !!K };
};
