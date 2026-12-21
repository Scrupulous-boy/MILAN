// MILAN post views: one view per viewer per post per day; the owner's own views are not counted.
module.exports = function (app, getCtx) {
  var ready = null;
  function C() { return getCtx(); }
  function ensure() {
    if (!ready) ready = C().pool.execute("CREATE TABLE IF NOT EXISTS post_views (post_id VARCHAR(255) NOT NULL, viewer VARCHAR(255) NOT NULL, day DATE NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (post_id, viewer, day), KEY idx_post (post_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")
      .catch(function (e) { ready = null; throw e; });
    return ready;
  }
  function tokenOf(req) {
    var m = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i); if (m) return m[1];
    if (req.query && req.query.t) return String(req.query.t);
    return "";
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
  async function ownerOfPost(id) {
    var sp = String(id).split("_")[0]; if (!/^[a-f0-9]{8,64}$/i.test(sp)) return null;
    var r = (await C().pool.execute("SELECT did FROM users WHERE space_id=? LIMIT 1", ["space-" + sp]))[0]; return r[0] ? r[0].did : null;
  }
  var OK = /^[A-Za-z0-9_-]{8,255}$/;
  app.get("/api/posts/views/summary", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      await ensure();
      var u = (await C().pool.execute("SELECT space_id FROM users WHERE did=? LIMIT 1", [me]))[0][0];
      var sp = u ? String(u.space_id || "").replace(/^space-/, "") : "";
      if (!/^[a-f0-9]{8,64}$/i.test(sp)) return res.json({ last30: 0, total: 0 });
      var r = (await C().pool.execute("SELECT COALESCE(SUM(day >= CURDATE() - INTERVAL 30 DAY),0) AS l30, COUNT(*) AS tot FROM post_views WHERE post_id LIKE ?", [sp + "\\_%"]))[0][0];
      res.set("Cache-Control", "no-store"); res.json({ last30: Number(r.l30) || 0, total: Number(r.tot) || 0 });
    } catch (e) { console.error("views summary:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load views." }); }
  });
  app.get("/api/insights/best-time", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      await ensure();
      var u = (await C().pool.execute("SELECT space_id FROM users WHERE did=? LIMIT 1", [me]))[0][0];
      var sp = u ? String(u.space_id || "").replace(/^space-/, "") : "";
      var spOk = /^[a-f0-9]{8,64}$/i.test(sp); if (!spOk) return res.json({ hours: [], total: 0 });
      var rows = (await C().pool.query("SELECT FLOOR(UNIX_TIMESTAMP(created_at)/3600) AS h, COUNT(*) AS n FROM post_views WHERE post_id LIKE ? AND viewer <> ? AND created_at >= NOW() - INTERVAL 90 DAY GROUP BY h ORDER BY h", [sp + "\\_%", me]))[0];
      var tot = 0; var hours = rows.map(function (x) { var n = Number(x.n) || 0; tot += n; return [Number(x.h), n]; });
      res.set("Cache-Control", "no-store"); res.json({ hours: hours, total: tot });
    } catch (e) { console.error("views summary:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load views." }); }
  });
  app.get("/api/insights/audience", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      await ensure();
      var u = (await C().pool.execute("SELECT space_id FROM users WHERE did=? LIMIT 1", [me]))[0][0];
      var sp = u ? String(u.space_id || "").replace(/^space-/, "") : "";
      var spOk = /^[a-f0-9]{8,64}$/i.test(sp); var like = spOk ? sp + "\\_%" : "nomatch"; var pl = C().pool;
      async function n1(q, a) { try { var x = (await pl.query(q, a))[0][0]; return Number(x && x.n) || 0; } catch (e) { console.error("insights:", e.message); return 0; } }
      var out = {
        followers: await n1("SELECT COUNT(*) AS n FROM follows WHERE followee = ?", [me]),
        following: await n1("SELECT COUNT(*) AS n FROM follows WHERE follower = ?", [me]),
        new7: await n1("SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND created_at >= NOW() - INTERVAL 7 DAY", [me]),
        new30: await n1("SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND created_at >= NOW() - INTERVAL 30 DAY", [me]),
        views30: await n1("SELECT COUNT(*) AS n FROM post_views WHERE post_id LIKE ? AND day >= CURDATE() - INTERVAL 30 DAY", [like]),
        viewsTotal: await n1("SELECT COUNT(*) AS n FROM post_views WHERE post_id LIKE ?", [like]),
        viewers30: await n1("SELECT COUNT(DISTINCT viewer) AS n FROM post_views WHERE post_id LIKE ? AND day >= CURDATE() - INTERVAL 30 DAY AND viewer <> ?", [like, me]),
        followerViewers30: await n1("SELECT COUNT(DISTINCT v.viewer) AS n FROM post_views v JOIN follows f ON f.follower = v.viewer AND f.followee = ? WHERE v.post_id LIKE ? AND v.day >= CURDATE() - INTERVAL 30 DAY", [me, like]),
        top: []
      };
      try { out.top = ((await pl.query("SELECT v.viewer AS did, MAX(u.name) AS name, COUNT(*) AS n FROM post_views v LEFT JOIN users u ON u.did = v.viewer WHERE v.post_id LIKE ? AND v.day >= CURDATE() - INTERVAL 30 DAY AND v.viewer <> ? GROUP BY v.viewer ORDER BY n DESC LIMIT 5", [like, me]))[0] || []).map(function (x) { return { did: x.did, name: x.name || "MILAN user", n: Number(x.n) || 0 }; }); } catch (e) { console.error("insights top:", e.message); }
      res.set("Cache-Control", "no-store"); res.json(out);
    } catch (e) { console.error("views summary:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load views." }); }
  });
  app.post("/api/posts/:id/view", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      var id = String(req.params.id || ""); if (!OK.test(id)) return res.status(400).json({ error: "Bad id" });
      await ensure();
      var o = await ownerOfPost(id); if (!o) return res.status(404).json({ error: "Post not found" });
      if (o !== me) await C().pool.execute("INSERT IGNORE INTO post_views (post_id, viewer, day) VALUES (?, ?, CURDATE())", [id, me]);
      res.json({ ok: true });
    } catch (e) { console.error("views:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not record view." }); }
  });
  /* MILAN-STORY-VIEWERS: who viewed a post or story (owner only) */
  app.get("/api/posts/:id/viewers", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      var id = String(req.params.id || ""); if (!OK.test(id)) return res.status(400).json({ error: "Bad id" });
      await ensure();
      var o = await ownerOfPost(id); if (!o) return res.status(404).json({ error: "Post not found" });
      if (o !== me) return res.status(403).json({ error: "Only the owner can see who viewed this." });
      var r = (await C().pool.query("SELECT v.viewer AS did, MAX(u.name) AS name, MAX(v.day) AS day FROM post_views v LEFT JOIN users u ON u.did = v.viewer WHERE v.post_id = ? GROUP BY v.viewer ORDER BY day DESC LIMIT 500", [id]))[0];
      res.set("Cache-Control", "no-store");
      res.json({ viewers: r.map(function (x) { return { did: x.did, name: x.name || "MILAN user" }; }) });
    } catch (e) { console.error("viewers:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load viewers." }); }
  });
  app.get("/api/posts/views", async function (req, res) {
    try {
      var me = await actor(req); if (!me) return res.status(401).json({ error: "Please sign in again." });
      var ids = String(req.query.ids || "").split(",").map(function (s) { return s.trim(); }).filter(function (s) { return OK.test(s); }).slice(0, 100);
      await ensure();
      var out = {}; ids.forEach(function (i) { out[i] = 0; });
      if (ids.length) (await C().pool.query("SELECT post_id, COUNT(*) AS n FROM post_views WHERE post_id IN (?) GROUP BY post_id", [ids]))[0].forEach(function (r) { out[r.post_id] = Number(r.n) || 0; });
      res.set("Cache-Control", "no-store"); res.json({ views: out });
    } catch (e) { console.error("views get:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load views." }); }
  });
};
