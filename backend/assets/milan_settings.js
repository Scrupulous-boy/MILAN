/* MILAN settings API: settings live in user_settings (one JSON row per user) */
module.exports = function (app, pool, jwt, JWT_SECRET, bcrypt) {
  var PRIV = { profileVisibility: ["public", "connections", "private"], defaultPostAudience: ["private", "connections", "public"], whoCanFriendRequest: ["everyone", "connections_of_connections", "noone"], whoCanMessage: ["everyone", "connections", "noone"] };
  var DEF = { profile: { display_name: "", bio: "", website: "" }, account: { username: "", language: "en-US" }, privacy: { profileVisibility: "public", defaultPostAudience: "private", whoCanFriendRequest: "everyone", whoCanMessage: "everyone", searchableByEmail: false, showActivityStatus: true, showInPeopleDiscovery: true }, notifications: {}, blocked: [] };
  pool.query("CREATE TABLE IF NOT EXISTS user_settings (user_id INT PRIMARY KEY, data LONGTEXT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)").catch(function (e) { console.error("user_settings table:", e.message); });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function wrap(fn) { return function (req, res) { Promise.resolve(fn(req, res)).catch(function (e) { console.error("settings:", req.method, req.originalUrl, e.message); if (!res.headersSent) res.status(500).json({ error: "Something went wrong. Please try again." }); }); }; }
  async function me(req, res) {
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!t) { res.status(401).json({ error: "Please log in again." }); return null; }
    var d; try { d = jwt.verify(t, JWT_SECRET); } catch (e) { res.status(401).json({ error: "Please log in again." }); return null; }
    var [r] = await pool.execute("SELECT id, name, email, did, space_id, password_hashed, timestamp FROM users WHERE id = ?", [d.id]);
    if (!r.length) { res.status(401).json({ error: "Account not found." }); return null; }
    return r[0];
  }
  async function load(u) {
    var [r] = await pool.execute("SELECT data FROM user_settings WHERE user_id = ?", [u.id]);
    var s = clone(DEF);
    if (r.length) { try { var x = JSON.parse(r[0].data); ["profile", "account", "privacy", "notifications"].forEach(function (k) { if (x[k] && typeof x[k] === "object") Object.assign(s[k], x[k]); }); if (Array.isArray(x.blocked)) s.blocked = x.blocked; } catch (e) {} }
    if (!s.profile.display_name) s.profile.display_name = u.name || "";
    return s;
  }
  async function save(u, s) { await pool.execute("INSERT INTO user_settings (user_id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)", [u.id, JSON.stringify(s)]); }
  function view(u, s) { return { profile: s.profile, account: { username: s.account.username, language: s.account.language, email: u.email, did: u.did }, privacy: s.privacy, notifications: s.notifications, security: { twoFactorEnabled: false } }; }
  function soon(msg, status) { return wrap(async function (req, res) { var u = await me(req, res); if (!u) return; res.status(status || 501).json(status === 200 ? { message: msg } : { error: msg }); }); }

  app.get("/api/settings", wrap(async function (req, res) { var u = await me(req, res); if (!u) return; res.json({ settings: view(u, await load(u)) }); }));

  app.put("/api/settings/account", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {}; var s = await load(u);
    var name = String(b.display_name || "").trim(); if (!name || name.length > 80) return res.status(400).json({ error: "Display name must be 1 to 80 characters." });
    var un = String(b.username || "").trim().toLowerCase(); if (un && !/^[a-z0-9._]{3,30}$/.test(un)) return res.status(400).json({ error: "Username must be 3 to 30 characters: letters, numbers, dot or underscore." });
    if (un) { var [d] = await pool.execute("SELECT user_id FROM user_settings WHERE user_id <> ? AND data LIKE ?", [u.id, '%"username":' + JSON.stringify(un).replace(/_/g, "\\_") + '%']); if (d.length) return res.status(409).json({ error: "That username is already taken." }); }
    var bio = String(b.bio || "").trim(); if (bio.length > 300) return res.status(400).json({ error: "Bio can be at most 300 characters." });
    var web = String(b.website || "").trim(); if (web && (!/^https?:\/\/\S+$/i.test(web) || web.length > 200)) return res.status(400).json({ error: "Website must start with http:// or https://" });
    var lang = String(b.language || "en-US"); if (!/^[a-z]{2,3}(-[A-Z]{2})?$/.test(lang)) lang = "en-US";
    s.profile.display_name = name; s.profile.bio = bio; s.profile.website = web; s.account.username = un; s.account.language = lang;
    await save(u, s); if (name !== u.name) await pool.execute("UPDATE users SET name = ? WHERE id = ?", [name, u.id]);
    res.json({ ok: true, message: "Saved." });
  }));

  app.put("/api/settings/privacy", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {}; var s = await load(u);
    for (var k in PRIV) { if (b[k] !== undefined) { if (PRIV[k].indexOf(b[k]) < 0) return res.status(400).json({ error: "Invalid value for " + k + "." }); s.privacy[k] = b[k]; } }
    ["searchableByEmail", "showActivityStatus", "showInPeopleDiscovery"].forEach(function (k) { if (b[k] !== undefined) s.privacy[k] = !!b[k]; });
    await save(u, s); res.json({ ok: true, message: "Privacy saved." });
  }));

  app.put("/api/settings/notifications", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {}; var s = await load(u); var n = {};
    Object.keys(b).slice(0, 40).forEach(function (k) { if (/^[A-Za-z0-9_]{1,40}$/.test(k)) n[k] = !!b[k]; });
    s.notifications = n; await save(u, s); res.json({ ok: true, message: "Notification preferences saved." });
  }));

  app.post("/api/settings/security/password", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {};
    var cur = String(b.currentPassword || ""), nw = String(b.newPassword || "");
    if (nw.length < 8) return res.status(400).json({ error: "New password must be at least 8 characters." });
    if (!(await bcrypt.compare(cur, u.password_hashed))) return res.status(400).json({ error: "Current password is incorrect." });
    await pool.execute("UPDATE users SET password_hashed = ? WHERE id = ?", [await bcrypt.hash(nw, 10), u.id]);
    res.json({ ok: true, message: "Password changed." });
  }));

  app.post("/api/settings/security/2fa/init", soon("Two-factor authentication is coming soon."));
  app.post("/api/settings/security/2fa/enable", soon("Two-factor authentication is coming soon."));
  app.post("/api/settings/security/2fa/disable", soon("Two-factor authentication is coming soon."));
  app.get("/api/settings/security/sessions", wrap(async function (req, res) { var u = await me(req, res); if (!u) return; res.json({ recentLogins: [] }); }));
  app.post("/api/settings/security/logout-all", soon("Signing out of other devices is coming soon.", 200));

  app.get("/api/settings/blocking", wrap(async function (req, res) { var u = await me(req, res); if (!u) return; var s = await load(u); res.json({ blocked: s.blocked }); }));
  app.post("/api/settings/blocking", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {}; var s = await load(u); var item;
    if (b.did) { var did = String(b.did).trim(); if (!/^did:[a-z0-9]+:[A-Za-z0-9._:-]{4,200}$/.test(did)) return res.status(400).json({ error: "That does not look like a valid DID." }); if (did === u.did) return res.status(400).json({ error: "You cannot block yourself." }); item = { did: did }; }
    else if (b.email) { var em = String(b.email).trim().toLowerCase(); if (em.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return res.status(400).json({ error: "That does not look like a valid email." }); if (em === String(u.email).toLowerCase()) return res.status(400).json({ error: "You cannot block yourself." }); item = { email: em }; }
    else return res.status(400).json({ error: "Enter a DID or email." });
    var key = item.did || item.email; if (s.blocked.some(function (x) { return (x.did || x.email) === key; })) return res.json({ ok: true, blocked: s.blocked });
    if (s.blocked.length >= 500) return res.status(400).json({ error: "Your block list is full." });
    item.at = new Date().toISOString(); s.blocked.push(item); await save(u, s); res.json({ ok: true, blocked: s.blocked });
  }));
  app.delete("/api/settings/blocking/:id", wrap(async function (req, res) { var u = await me(req, res); if (!u) return; var s = await load(u); var id = String(req.params.id); s.blocked = s.blocked.filter(function (x) { return (x.did || x.email) !== id; }); await save(u, s); res.json({ ok: true, blocked: s.blocked }); }));

  app.get("/api/settings/data/export", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var s = await load(u);
    res.setHeader("Content-Disposition", 'attachment; filename="milan-data.json"');
    res.json({ exported_at: new Date().toISOString(), account: { id: u.id, name: u.name, email: u.email, did: u.did, space_id: u.space_id, created_at: u.timestamp }, settings: view(u, s), blocked: s.blocked });
  }));
  app.post("/api/settings/account/deactivate", soon("Account deactivation is coming soon. You have been signed out on this device.", 200));
  app.post("/api/settings/account/delete", soon("Account deletion is coming soon. To delete your account now, email support@milanlife.in."));
};
