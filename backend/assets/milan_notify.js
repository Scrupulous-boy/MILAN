// MILAN notifications: likes, comments, follows, friend requests and accepts -> a per-user inbox.
module.exports = function (app, getCtx) {
  var ready = null;
  function C() { return getCtx(); }
  function ensure() {
    if (!ready) ready = C().pool.execute("CREATE TABLE IF NOT EXISTS notifications (id BIGINT AUTO_INCREMENT PRIMARY KEY, to_did VARCHAR(255) NOT NULL, from_did VARCHAR(255) NOT NULL, type VARCHAR(24) NOT NULL, post_id VARCHAR(255) NULL, text VARCHAR(300) NULL, uk VARCHAR(600) NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, read_at TIMESTAMP NULL DEFAULT NULL, UNIQUE KEY uk_n (uk), KEY idx_to (to_did, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")
      .catch(function (e) { ready = null; throw e; });
    return ready;
  }
  function tokenOf(req) {
    var m = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i); if (m) return m[1];
    if (req.query && req.query.t) return String(req.query.t);
    var k = String(req.headers.cookie || "").match(/(?:^|;\s*)(?:milan_token|token)=([^;]+)/); return k ? decodeURIComponent(k[1]) : "";
  }
  async function actor(req) {
    var t = tokenOf(req); if (!t) return null;
    try {
      var c = C(), p = c.jwt.verify(t, c.secret);
      if (p && p.did) return String(p.did);
      if (p && p.id) { var r = (await c.pool.execute("SELECT did FROM users WHERE id=? LIMIT 1", [p.id]))[0]; return r[0] ? r[0].did : null; }
    } catch (e) {}
    return null;
  }
  function ukey(type, from, to, pid) { return [type, from, to, pid || ""].join("|"); }
  async function add(to, from, type, pid, text, dedupe) {
    if (!to || !from || to === from) return;
    await ensure();
    await C().pool.execute("INSERT INTO notifications (to_did, from_did, type, post_id, text, uk) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE created_at=CURRENT_TIMESTAMP, read_at=NULL, text=VALUES(text)",
      [to, from, type, pid || null, text || null, dedupe ? ukey(type, from, to, pid) : null]);
  }
  async function remove(to, from, type, pid) { await ensure(); await C().pool.execute("DELETE FROM notifications WHERE uk=?", [ukey(type, from, to, pid)]); }
  async function ownerOfPost(id) {
    var sp = String(id).split("_")[0]; if (!/^[a-f0-9]{8,64}$/i.test(sp)) return null;
    var r = (await C().pool.execute("SELECT did FROM users WHERE space_id=? LIMIT 1", ["space-" + sp]))[0]; return r[0] ? r[0].did : null;
  }
  async function handle(kind, req, b) {
    var me = await actor(req); if (!me) return;
    var seg = String(req.path || "").split("/"), body = req.body || {};
    if (kind === "like") { var id = decodeURIComponent(seg[3] || ""), o = await ownerOfPost(id); if (!o) return;
      if (b && b.liked === false) return remove(o, me, "like", id); if (b && b.liked) return add(o, me, "like", id, null, true); return; }
    if (kind === "comment") { var id2 = decodeURIComponent(seg[3] || ""), o2 = await ownerOfPost(id2); return add(o2, me, "comment", id2, String(body.text || "").slice(0, 140), false); }
    if (kind === "follow") return add(String(body.did || ""), me, "follow", null, null, true);
    if (kind === "unfollow") return remove(decodeURIComponent(seg[3] || ""), me, "follow", null);
    if (kind === "freq") { var to = String(body.toDid || body.did || ""); if (!to) return;
      var cid = b && (b.id || b.connectionId || (b.connection && b.connection.id));
      if (!cid) { var r = (await C().pool.execute("SELECT id FROM connections WHERE from_did=? AND to_did=? ORDER BY id DESC LIMIT 1", [me, to]))[0]; cid = r[0] && r[0].id; }
      return add(to, me, "friend_request", cid ? "conn:" + cid : null, null, true); }
    if (kind === "fupd") { var cid2 = decodeURIComponent(seg[3] || "");
      var c = (await C().pool.execute("SELECT from_did, to_did, status FROM connections WHERE id=? LIMIT 1", [cid2]))[0][0]; if (!c || c.status !== "accepted") return;
      var other = c.from_did === me ? c.to_did : c.from_did;
      await add(other, me, "friend_accept", "conn:" + cid2, null, true);
      await C().pool.execute("UPDATE notifications SET read_at=COALESCE(read_at, CURRENT_TIMESTAMP) WHERE uk=?", [ukey("friend_request", other, me, "conn:" + cid2)]); }
  }
  app.use(function (req, res, next) {
    var m = req.method, p = req.path || "", kind = null;
    if (m === "POST" && /^\/api\/posts\/[^/]+\/like$/.test(p)) kind = "like";
    else if (m === "POST" && /^\/api\/posts\/[^/]+\/comments$/.test(p)) kind = "comment";
    else if (m === "POST" && p === "/api/follow") kind = "follow";
    else if (m === "DELETE" && /^\/api\/follow\/[^/]+$/.test(p)) kind = "unfollow";
    else if (m === "POST" && p === "/api/connections") kind = "freq";
    else if ((m === "POST" || m === "PUT" || m === "PATCH") && /^\/api\/connections\/[^/]+/.test(p)) kind = "fupd";
    if (!kind) return next();
    var captured = null, oj = res.json;
    res.json = function (b) { captured = b; return oj.apply(this, arguments); };
    res.on("finish", function () { if (res.statusCode >= 200 && res.statusCode < 300) handle(kind, req, captured).catch(function (e) { console.error("notify:", e.message); }); });
    next();
  });
  async function me401(req, res) { var me = await actor(req); if (!me) { res.status(401).json({ error: "Please sign in again." }); return null; } await ensure(); return me; }
  app.get("/api/notifications", async function (req, res) {
    try {
      var me = await me401(req, res); if (!me) return;
      var lim = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 60)), pool = C().pool;
      var rows = (await pool.query("SELECT id, from_did, type, post_id, text, created_at, read_at FROM notifications WHERE to_did=? ORDER BY created_at DESC, id DESC LIMIT " + lim, [me]))[0];
      var dids = rows.map(function (r) { return r.from_did; }).filter(function (v, i, a) { return a.indexOf(v) === i; }), names = {};
      if (dids.length) (await pool.query("SELECT did, name FROM users WHERE did IN (?)", [dids]))[0].forEach(function (x) { names[x.did] = x.name; });
      var cids = rows.filter(function (r) { return /^conn:/.test(r.post_id || ""); }).map(function (r) { return r.post_id.slice(5); }), cst = {};
      if (cids.length) (await pool.query("SELECT id, status FROM connections WHERE id IN (?)", [cids]))[0].forEach(function (x) { cst[String(x.id)] = x.status; });
      var n = (await pool.execute("SELECT COUNT(*) AS n FROM notifications WHERE to_did=? AND read_at IS NULL", [me]))[0][0].n;
      res.set("Cache-Control", "no-store");
      res.json({ unread: Number(n) || 0, items: rows.map(function (r) {
        var cid = /^conn:/.test(r.post_id || "") ? r.post_id.slice(5) : null;
        return { id: String(r.id), type: r.type, from: { did: r.from_did, name: names[r.from_did] || "MILAN user", avatar: "/api/social/avatar/" + encodeURIComponent(r.from_did) },
          postId: cid ? null : r.post_id, connectionId: cid, connectionStatus: cid ? (cst[cid] || null) : null, text: r.text || "",
          createdAt: new Date(r.created_at).toISOString(), read: !!r.read_at };
      }) });
    } catch (e) { console.error("notifications:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load notifications." }); }
  });
  app.get("/api/notifications/unread-count", async function (req, res) {
    try { var me = await me401(req, res); if (!me) return;
      var n = (await C().pool.execute("SELECT COUNT(*) AS n FROM notifications WHERE to_did=? AND read_at IS NULL", [me]))[0][0].n;
      res.set("Cache-Control", "no-store"); res.json({ unread: Number(n) || 0 });
    } catch (e) { console.error("notifications count:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load count." }); }
  });
  app.post("/api/notifications/read-all", async function (req, res) {
    try { var me = await me401(req, res); if (!me) return;
      await C().pool.execute("UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE to_did=? AND read_at IS NULL", [me]); res.json({ ok: true });
    } catch (e) { console.error("notifications read:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not update." }); }
  });
};
