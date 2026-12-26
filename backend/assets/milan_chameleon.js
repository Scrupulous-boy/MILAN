/* MILAN Chameleon (MILAN-CHAMELEON): the Chameleon Browser keeps browsing history in each user's own DWN engine
   (protocol milan-history). Nothing goes to MySQL; only the signed-in owner can add, read or delete it. */
var jwt = require("jsonwebtoken");
var http = require("http");
var crypto = require("crypto");
var fs = require("fs");
var path = require("path");

module.exports = function (app) {
  var REG = "/etc/milan-dwn/registry.tsv", INST = "/etc/milan-dwn/instances", PROTO = "milan-history";
  var HID_RE = /^hist_([0-9a-f]{24})_\d{13}_[0-9a-f]{6}$/;
  function registry() {
    try {
      return fs.readFileSync(REG, "utf8").split("\n").map(function (l) { var p = l.split("\t"); return { did: p[0], port: Number(p[1]), space: p[2] }; })
        .filter(function (e) { return /^did:milan:[0-9a-f]{32}$/.test(e.did) && e.port > 0 && /^space-[0-9a-f]{24}$/.test(e.space || ""); });
    } catch (e) { return []; }
  }
  function engineByDid(did) {
    var e = registry().find(function (x) { return x.did === did; });
    if (!e) return null;
    try {
      var m = /^DWN_RPC_TOKEN=([0-9a-f]+)$/m.exec(fs.readFileSync(path.join(INST, e.space + ".env"), "utf8"));
      return m ? { did: e.did, port: e.port, space: e.space, token: m[1] } : null;
    } catch (x) { return null; }
  }
  function call(eng, route, body) {
    return new Promise(function (resolve, reject) {
      var data = JSON.stringify(body);
      var rq = http.request({ host: "127.0.0.1", port: eng.port, path: "/internal/records/" + route, method: "POST", timeout: 8000,
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data), Authorization: "Bearer " + eng.token } }, function (rs) {
        var buf = ""; rs.setEncoding("utf8");
        rs.on("data", function (c) { buf += c; });
        rs.on("end", function () { try { resolve({ status: rs.statusCode, body: JSON.parse(buf || "{}") }); } catch (e) { reject(e); } });
      });
      rq.on("timeout", function () { rq.destroy(new Error("engine timeout")); });
      rq.on("error", reject);
      rq.end(data);
    });
  }
  function userFrom(req) {
    var s = String(process.env.JWT_SECRET || ""), t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!t || s.length < 16) return null;
    try { var d = jwt.verify(t, s); return d && d.id && d.did ? d : null; } catch (e) { return null; }
  }
  function owner(req, res) {
    var d = userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) { res.status(503).json({ error: "Your DWN is not available." }); return null; }
    return { d: d, eng: eng };
  }
  function idsOf(r) { return ((r.body && r.body.items) || []).map(function (it) { return String(it.recordId || it.id || ""); }).filter(function (x) { return HID_RE.test(x); }); }
  var last = new Map();

  app.post("/api/chameleon/history", async function (req, res) {
    var m = owner(req, res); if (!m) return;
    var b = req.body || {}, url = String(b.url || "").trim().slice(0, 2000);
    /* MILAN-CHAM-E2E: the phone encrypts the visit (AES-256-GCM, key in Android Keystore); the server stores ciphertext it cannot read */
    if (typeof b.enc === "string") {
      var enc = b.enc.trim();
      if (!/^v1\.[A-Za-z0-9+\/=_-]{24,8000}$/.test(enc)) return res.status(400).json({ error: "Invalid record." });
      var nowE = Date.now();
      var idE = "hist_" + m.eng.space.slice(6) + "_" + String(nowE).padStart(13, "0") + "_" + crypto.randomBytes(3).toString("hex");
      try {
        var wE = await call(m.eng, "write", { recordId: idE, protocol: PROTO, protocolPath: "visit", createdMs: nowE, data: { enc: enc, ms: nowE } });
        if (wE.status !== 201) return res.status(502).json({ error: "Your DWN could not save this page." });
        return res.json({ ok: true, id: idE });
      } catch (e) { return res.status(502).json({ error: "Your DWN could not save this page." }); }
    }
    if (!/^https?:\/\/[^\s]+$/i.test(url)) return res.status(400).json({ error: "Only web pages can be saved." });
    var title = String(b.title || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 300);
    var prev = last.get(m.d.did), now = Date.now();
    if (prev && prev.url === url && now - prev.t < 30000) return res.json({ ok: true, dup: true });
    last.set(m.d.did, { url: url, t: now }); if (last.size > 20000) last.clear();
    var id = "hist_" + m.eng.space.slice(6) + "_" + String(now).padStart(13, "0") + "_" + crypto.randomBytes(3).toString("hex");
    try {
      var w = await call(m.eng, "write", { recordId: id, protocol: PROTO, protocolPath: "visit", createdMs: now, data: { url: url, title: title, ms: now } });
      if (w.status !== 201) return res.status(502).json({ error: "Your DWN could not save this page." });
      res.json({ ok: true, id: id });
    } catch (e) { res.status(502).json({ error: "Your DWN could not save this page." }); }
  });

  app.get("/api/chameleon/history", async function (req, res) {
    var m = owner(req, res); if (!m) return;
    var before = Math.max(0, parseInt(req.query.before, 10) || 0), limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 50));
    try {
      var q = { protocol: PROTO, limit: limit }; if (before) q.beforeMs = before;
      var r = await call(m.eng, "query", q);
      var items = ((r.body && r.body.items) || []).map(function (it) { var x = it.data || {}; return { id: String(it.recordId || it.id || ""), enc: String(x.enc || "").slice(0, 8000), url: String(x.url || ""), title: String(x.title || ""), ms: Number(x.ms || it.createdMs || 0) }; })
        .filter(function (x) { return (x.url || x.enc) && HID_RE.test(x.id); });
      items.sort(function (a, b) { return b.ms - a.ms; });
      res.set("Cache-Control", "no-store");
      res.json({ items: items, store: "dwn", protocol: PROTO });
    } catch (e) { res.status(502).json({ error: "Could not read your history." }); }
  });

  app.delete("/api/chameleon/history/:id", async function (req, res) {
    var m = owner(req, res); if (!m) return;
    var id = String(req.params.id || ""), x = HID_RE.exec(id);
    if (!x || "space-" + x[1] !== m.eng.space) return res.status(404).json({ error: "Not found" });
    try { await call(m.eng, "delete", { recordId: id }); res.json({ ok: true }); }
    catch (e) { res.status(502).json({ error: "Could not delete." }); }
  });

  app.delete("/api/chameleon/history", async function (req, res) {
    var m = owner(req, res); if (!m) return;
    try {
      var n = 0;
      for (var round = 0; round < 25; round++) {
        var ids = idsOf(await call(m.eng, "query", { protocol: PROTO, limit: 200 }));
        if (!ids.length) break;
        for (var i = 0; i < ids.length; i++) { await call(m.eng, "delete", { recordId: ids[i] }); n++; }
      }
      res.json({ ok: true, deleted: n });
    } catch (e) { res.status(502).json({ error: "Could not clear your history." }); }
  });
};
