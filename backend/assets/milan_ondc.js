/* MILAN-ONDC: MILAN as an ONDC buyer app on the pre-production network. Keys are read once from /etc/milan-ondc-preprod.json
   (root:ec2-user 640, never logged). Every outgoing request carries the ONDC Authorization header (BLAKE-512 digest, Ed25519).
   Callbacks are accepted only for transactions MILAN itself started. Test routes need the admin token and answer 404 otherwise.
   Next: verify each callback's signature against the registry before production. */
module.exports = function (app) {
  var crypto = require("crypto"), https = require("https"), fs = require("fs");
  var GATEWAY = "https://preprod.gateway.ondc.org/search";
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
  var txns = new Map();
  setInterval(function () { var now = Date.now(); txns.forEach(function (t, k) { if (now - t.at > 30 * 60000) txns.delete(k); }); }, 300000).unref();
  function post(url, obj) {
    return new Promise(function (resolve) {
      var body = JSON.stringify(obj), u = new URL(url);
      var rq = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: "POST", timeout: 15000,
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body), Authorization: authHeader(body) } }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (ch) { if (b.length < 4000) b += ch; });
        rs.on("end", function () { resolve({ status: rs.statusCode, body: b.slice(0, 600) }); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("timeout")); });
      rq.on("error", function (e) { resolve({ status: 0, body: e.message }); });
      rq.end(body);
    });
  }
  async function search(q, domain, city) {
    var id = crypto.randomUUID();
    var intent = { fulfillment: { type: "Delivery" }, payment: { "@ondc/org/buyer_app_finder_fee_type": "percent", "@ondc/org/buyer_app_finder_fee_amount": "3" } };
    if (q) intent.item = { descriptor: { name: q } };
    var su = (K.subscriber_urls && K.subscriber_urls[0] && K.subscriber_urls[0].subscriber_url) || "https://milanlife.in/ondc";
    var payload = { context: { domain: domain, action: "search", country: "IND", city: city, core_version: "1.2.0", bap_id: K.subscriber_id, bap_uri: su,
      transaction_id: id, message_id: crypto.randomUUID(), timestamp: new Date().toISOString(), ttl: "PT30S" }, message: { intent: intent } };
    var t = { at: Date.now(), q: q, domain: domain, city: city, callbacks: 0, providers: [], items: [], errors: [], gateway: null };
    txns.set(id, t);
    t.gateway = await post(GATEWAY, payload);
    return id;
  }
  function admin(req) { return !!ADMIN && String(req.headers["x-milan-admin"] || "") === ADMIN; }
  app.get("/api/ondc/test-search", async function (req, res) {
    if (!admin(req)) return res.status(404).end();
    if (!K) return res.status(503).json({ error: "ONDC keys not loaded" });
    res.set("Cache-Control", "no-store");
    var q = String(req.query.q || "").slice(0, 60), domain = /^ONDC:RET1[0-9A-Z]$/.test(String(req.query.domain || "")) ? String(req.query.domain) : "ONDC:RET12";
    var city = /^(std:\d{2,5}|\*)$/.test(String(req.query.city || "")) ? String(req.query.city) : "std:080";
    var id = await search(q, domain, city);
    res.json({ transaction_id: id, gateway: txns.get(id).gateway });
  });
  app.get("/api/ondc/test-results", function (req, res) {
    if (!admin(req)) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    var t = txns.get(String(req.query.txn || ""));
    if (!t) return res.status(404).json({ error: "unknown transaction" });
    var prov = t.providers.filter(function (x, i, a) { return a.indexOf(x) === i; });
    res.json({ callbacks: t.callbacks, providers: prov.length, items: t.items.length, sample: t.items.slice(0, 8), providerNames: prov.slice(0, 8), errors: t.errors.slice(0, 5) });
  });
  app.post("/ondc/:action", function (req, res) {
    var action = String(req.params.action || ""), b = req.body || {}, ctx = b.context || {};
    var t = txns.get(String(ctx.transaction_id || ""));
    if (!t) return res.status(401).json({ message: { ack: { status: "NACK" } }, error: { type: "CONTEXT-ERROR", code: "10002", message: "Unknown transaction" } });
    t.callbacks++;
    if (b.error) t.errors.push({ from: ctx.bpp_id || "", error: b.error });
    if (action === "on_search") {
      var cat = (b.message || {}).catalog || {};
      (cat["bpp/providers"] || []).forEach(function (p) {
        var pn = (p.descriptor || {}).name || p.id || "";
        t.providers.push(pn);
        (p.items || []).forEach(function (it) { if (t.items.length < 500) t.items.push({ name: (it.descriptor || {}).name || it.id, price: (it.price || {}).value, provider: pn, seller_app: ctx.bpp_id || "" }); });
      });
    }
    res.json({ message: { ack: { status: "ACK" } } });
  });
  return { ready: !!K };
};
