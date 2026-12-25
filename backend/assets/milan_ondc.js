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
      stock: isFinite(st) && st >= 0 ? Math.min(st, 999) : 99, city: "", photos: im.length, images: im, status: "live", at: Date.now(),
      ref: { bpp_id: ctx.bpp_id || "", bpp_uri: ctx.bpp_uri || "", provider_id: p.id || "", item_id: it.id || "", domain: ctx.domain || "" } });
  }
  function admin(req) {
    var g = Buffer.from(String(req.headers["x-milan-admin"] || "")), a = Buffer.from(ADMIN);
    return a.length > 0 && g.length === a.length && crypto.timingSafeEqual(g, a);
  }
  app.post("/ondc/:action", async function (req, res) {
    var action = String(req.params.action || ""), b = req.body || {}, ctx = b.context || {};
    var t = txns.get(String(ctx.transaction_id || ""));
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
  app.get("/api/shop/ondc", function (req, res) {
    var q = String(req.query.q || "").toLowerCase().trim().slice(0, 60), cat = String(req.query.cat || "");
    if (/^(all)?$/i.test(cat)) cat = "";
    var out = [];
    catalog.forEach(function (x) {
      if (out.length >= 60) return;
      if (cat && x.category !== cat) return;
      if (q && (x.title + " " + x.description + " " + x.sellerName).toLowerCase().indexOf(q) < 0) return;
      out.push({ id: x.id, seller: x.seller, sellerName: x.sellerName, title: x.title, price: x.price, mrp: x.mrp, category: x.category, description: x.description,
        stock: x.stock, city: x.city, photos: x.photos, images: x.images, status: x.status });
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
  return { ready: !!K };
};
