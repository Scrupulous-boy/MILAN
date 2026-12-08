// MILAN follow graph (Instagram-style): one-way follows with counts, lists, follow back, unfollow and remove follower.
// Existing accepted "friends" connections are mirrored as follows in both directions.
module.exports = function (app, pool, spMe, cnList, notify) {
  var DID = /^did:[A-Za-z0-9]+:[A-Za-z0-9._:%-]{3,250}$/;
  var ready = pool.execute("CREATE TABLE IF NOT EXISTS follows (follower VARCHAR(255) NOT NULL, followee VARCHAR(255) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (follower, followee), KEY idx_followee (followee)) ENGINE=InnoDB DEFAULT CHARSET=latin1")
    .catch(function (e) { console.error("follows table:", e.message); });
  var synced = {};
  async function sync(did) {
    if (!cnList || synced[did] > Date.now() - 600000) return;
    synced[did] = Date.now();
    try {
      var list = (await cnList(did)) || [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c && c.status === "accepted" && DID.test(c.fromDid || "") && DID.test(c.toDid || ""))
          await pool.execute("INSERT IGNORE INTO follows (follower, followee) VALUES (?, ?), (?, ?)", [c.fromDid, c.toDid, c.toDid, c.fromDid]);
      }
    } catch (e) { console.error("follow sync:", e.message); }
  }
  async function who(req, res) {
    await ready;
    var me = await spMe(req);
    if (!me) { res.status(401).json({ error: "Please sign in again." }); return null; }
    return me;
  }
  app.get("/api/follow/stats", async function (req, res) {
    try {
      var me = await who(req, res); if (!me) return;
      var did = String(req.query.did || me.did);
      if (!DID.test(did)) return res.status(400).json({ error: "Invalid DID" });
      await sync(me.did); if (did !== me.did) await sync(did);
      var [r] = await pool.execute("SELECT (SELECT COUNT(*) FROM follows WHERE followee = ?) AS followers, (SELECT COUNT(*) FROM follows WHERE follower = ?) AS following, (SELECT COUNT(*) FROM follows WHERE follower = ? AND followee = ?) AS iFollow, (SELECT COUNT(*) FROM follows WHERE follower = ? AND followee = ?) AS followsYou", [did, did, me.did, did, did, me.did]);
      var a = r[0];
      res.set("Cache-Control", "no-store");
      res.json({ did: did, followers: Number(a.followers), following: Number(a.following), iFollow: !!Number(a.iFollow), followsYou: !!Number(a.followsYou), self: did === me.did });
    } catch (e) { console.error(e); res.status(500).json({ error: "Could not load follow stats." }); }
  });
  async function list(req, res, which) {
    try {
      var me = await who(req, res); if (!me) return;
      var did = String(req.query.did || me.did);
      if (!DID.test(did)) return res.status(400).json({ error: "Invalid DID" });
      await sync(did);
      var other = which === "followers" ? "f.follower" : "f.followee", key = which === "followers" ? "f.followee" : "f.follower";
      var [rows] = await pool.execute("SELECT u.did, u.name, (SELECT COUNT(*) FROM follows x WHERE x.follower = ? AND x.followee = u.did) AS iFollow, (SELECT COUNT(*) FROM follows y WHERE y.follower = u.did AND y.followee = ?) AS followsYou FROM follows f JOIN users u ON u.did = " + other + " WHERE " + key + " = ? ORDER BY f.created_at DESC LIMIT 500", [me.did, me.did, did]);
      res.set("Cache-Control", "no-store");
      res.json(rows.map(function (u) { return { did: u.did, name: u.name, avatar: "/api/social/avatar/" + encodeURIComponent(u.did), iFollow: !!Number(u.iFollow), followsYou: !!Number(u.followsYou), self: u.did === me.did }; }));
    } catch (e) { console.error(e); res.status(500).json({ error: "Could not load the list." }); }
  }
  app.get("/api/follow/followers", function (req, res) { list(req, res, "followers"); });
  app.get("/api/follow/following", function (req, res) { list(req, res, "following"); });
  app.post("/api/follow", async function (req, res) {
    try {
      var me = await who(req, res); if (!me) return;
      var to = String((req.body || {}).did || "");
      if (!DID.test(to) || to === me.did) return res.status(400).json({ error: "Invalid DID" });
      var [u] = await pool.execute("SELECT id FROM users WHERE did = ?", [to]);
      if (!u.length) return res.status(404).json({ error: "User not found" });
      var [r] = await pool.execute("INSERT IGNORE INTO follows (follower, followee) VALUES (?, ?)", [me.did, to]);
      if (r.affectedRows && notify) { try { notify(to, "follow", me.did, "/app.html#people"); } catch (e) {} }
      res.json({ ok: true, iFollow: true });
    } catch (e) { console.error(e); res.status(500).json({ error: "Could not follow." }); }
  });
  app.delete("/api/follow/:did", async function (req, res) {
    try {
      var me = await who(req, res); if (!me) return;
      await pool.execute("DELETE FROM follows WHERE follower = ? AND followee = ?", [me.did, String(req.params.did || "")]);
      res.json({ ok: true, iFollow: false });
    } catch (e) { console.error(e); res.status(500).json({ error: "Could not unfollow." }); }
  });
  app.delete("/api/followers/:did", async function (req, res) {
    try {
      var me = await who(req, res); if (!me) return;
      await pool.execute("DELETE FROM follows WHERE follower = ? AND followee = ?", [String(req.params.did || ""), me.did]);
      res.json({ ok: true });
    } catch (e) { console.error(e); res.status(500).json({ error: "Could not remove follower." }); }
  });
};
