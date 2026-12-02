/* MILAN push: Web Push notifications (VAPID) for the PWA.
   One row per browser subscription. Payloads say only who did what - never message text. */
"use strict";
var webpush = require("web-push");
var crypto = require("crypto");
module.exports = function (app, pool, spMe) {
  var PUB = process.env.VAPID_PUBLIC_KEY || "", PRIV = process.env.VAPID_PRIVATE_KEY || "";
  var SUBJ = process.env.VAPID_SUBJECT || "mailto:support@milanlife.in";
  var on = !!(PUB && PRIV);
  if (on) webpush.setVapidDetails(SUBJ, PUB, PRIV); else console.warn("push: VAPID keys missing - push disabled");
  pool.execute("CREATE TABLE IF NOT EXISTS push_subscriptions (id INT AUTO_INCREMENT PRIMARY KEY, did VARCHAR(255) NOT NULL, endpoint_hash CHAR(64) NOT NULL UNIQUE, endpoint TEXT NOT NULL, p256dh VARCHAR(255) NOT NULL, auth VARCHAR(255) NOT NULL, ua VARCHAR(255) DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_ok TIMESTAMP NULL, INDEX idx_did (did)) CHARACTER SET utf8mb4")
    .catch(function (e) { console.error("push: table", e.message); });
  function hash(s) { return crypto.createHash("sha256").update(String(s)).digest("hex"); }
  async function nameOf(did) {
    try { var [r] = await pool.execute("SELECT name FROM users WHERE did = ?", [did]); return (r[0] && r[0].name) || "Someone"; }
    catch (e) { return "Someone"; }
  }
  async function notify(did, p) {
    if (!on || !did) return;
    try {
      var [subs] = await pool.execute("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE did = ?", [did]);
      var tag = String(p.tag || "milan");
      var body = JSON.stringify({ title: p.title || "MILAN", body: p.body || "", url: p.url || "/app.html", tag: tag, ts: Date.now() });
      await Promise.all(subs.map(function (s) {
        return webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body,
          { TTL: 86400, urgency: "high", topic: tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "milan" })
          .then(function () { return pool.execute("UPDATE push_subscriptions SET last_ok = NOW() WHERE id = ?", [s.id]); })
          .catch(function (e) {
            if (e && (e.statusCode === 404 || e.statusCode === 410)) return pool.execute("DELETE FROM push_subscriptions WHERE id = ?", [s.id]);
            console.error("push send", e && e.statusCode, e && String(e.body || e.message).slice(0, 200));
          });
      }));
    } catch (e) { console.error("push notify", e.message); }
  }
  app.get("/api/push/key", function (req, res) { res.json({ enabled: on, publicKey: PUB }); });
  app.post("/api/push/subscribe", async function (req, res) {
    try {
      var me = await spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      var s = (req.body || {}).subscription || {}, ep = String(s.endpoint || ""), k = s.keys || {};
      if (!/^https:\/\//.test(ep) || ep.length > 2000 || !k.p256dh || !k.auth) return res.status(400).json({ error: "Invalid subscription" });
      await pool.execute("INSERT INTO push_subscriptions (did, endpoint_hash, endpoint, p256dh, auth, ua) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE did = VALUES(did), p256dh = VALUES(p256dh), auth = VALUES(auth), ua = VALUES(ua)",
        [me.did, hash(ep), ep, String(k.p256dh).slice(0, 255), String(k.auth).slice(0, 255), String(req.headers["user-agent"] || "").slice(0, 255)]);
      res.json({ ok: true });
    } catch (e) { console.error("push subscribe", e.message); res.status(500).json({ error: "Could not save subscription" }); }
  });
  app.post("/api/push/unsubscribe", async function (req, res) {
    try {
      var me = await spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      var ep = String((req.body || {}).endpoint || "");
      if (ep) await pool.execute("DELETE FROM push_subscriptions WHERE endpoint_hash = ? AND did = ?", [hash(ep), me.did]);
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: "Could not remove subscription" }); }
  });
  app.post("/api/push/test", async function (req, res) {
    var me = await spMe(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
    await notify(me.did, { title: "MILAN", body: "Notifications are on", url: "/app.html", tag: "milan-test" });
    res.json({ ok: true });
  });
  return { notify: notify, nameOf: nameOf };
};
