/* MILAN billing: free UPI payments, verified and approved by an admin */
module.exports = function (app, pool, jwt, JWT_SECRET, fs, path) {
  var GB = 1024 * 1024 * 1024;
  var PLANS = {
    free:   { id: "free",   name: "Free",        bytes: 1.5 * GB, price: 0,    days: 0 },
    plus5:  { id: "plus5",  name: "MILAN 5 GB",  bytes: 5 * GB,   price: 999,  days: 365 },
    plus10: { id: "plus10", name: "MILAN 10 GB", bytes: 10 * GB,  price: 1999, days: 365 }
  };
  var CFG = path.join(process.env.HOME || "/home/ec2-user", ".config/milan/pay.json");
  function cfg() { try { return JSON.parse(fs.readFileSync(CFG, "utf8")); } catch (e) { return {}; } }
  global.MILAN_PLAN_QUOTA = global.MILAN_PLAN_QUOTA || {};
  pool.query("CREATE TABLE IF NOT EXISTS storage_orders (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, plan VARCHAR(20) NOT NULL, amount INT NOT NULL, utr VARCHAR(40) NOT NULL UNIQUE, status VARCHAR(12) NOT NULL DEFAULT 'pending', note VARCHAR(200) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, decided_at DATETIME NULL, INDEX (user_id), INDEX (status))").catch(function (e) { console.error("storage_orders:", e.message); });
  pool.query("CREATE TABLE IF NOT EXISTS user_plans (user_id INT PRIMARY KEY, plan VARCHAR(20) NOT NULL, quota_bytes BIGINT NOT NULL, expires_at DATETIME NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)").catch(function (e) { console.error("user_plans:", e.message); });
  async function refreshQuota() {
    try { var [r] = await pool.query("SELECT u.space_id, p.quota_bytes FROM user_plans p JOIN users u ON u.id = p.user_id WHERE p.expires_at > NOW()"); var m = {}; r.forEach(function (x) { if (x.space_id) m[x.space_id] = Number(x.quota_bytes); }); global.MILAN_PLAN_QUOTA = m; }
    catch (e) { console.error("plan quota refresh:", e.message); }
  }
  setTimeout(refreshQuota, 5000); setInterval(refreshQuota, 60000).unref();
  function wrap(fn) { return function (req, res) { Promise.resolve(fn(req, res)).catch(function (e) { console.error("billing:", req.method, req.originalUrl, e.message); if (!res.headersSent) res.status(500).json({ error: "Something went wrong. Please try again." }); }); }; }
  async function me(req, res) {
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!t) { res.status(401).json({ error: "Please log in again." }); return null; }
    var d; try { d = jwt.verify(t, JWT_SECRET); } catch (e) { res.status(401).json({ error: "Please log in again." }); return null; }
    var [r] = await pool.execute("SELECT id, name, email, did, space_id FROM users WHERE id = ?", [d.id]);
    if (!r.length) { res.status(401).json({ error: "Account not found." }); return null; }
    return r[0];
  }
  function isAdmin(u) { return (cfg().admin_emails || []).map(function (s) { return String(s).toLowerCase(); }).indexOf(String(u.email).toLowerCase()) >= 0; }
  function pub(p) { return { id: p.id, name: p.name, gb: p.bytes / GB, price: p.price, days: p.days }; }
  async function myPlan(u) {
    var [r] = await pool.execute("SELECT plan, quota_bytes, expires_at FROM user_plans WHERE user_id = ? AND expires_at > NOW()", [u.id]);
    return r.length ? { plan: r[0].plan, gb: Number(r[0].quota_bytes) / GB, expires_at: r[0].expires_at } : { plan: "free", gb: 1.5, expires_at: null };
  }

  app.get("/api/billing/plans", wrap(async function (req, res) {
    var c = cfg(); var out = { plans: Object.keys(PLANS).map(function (k) { return pub(PLANS[k]); }), upi: { enabled: !!c.upi_id, upi_id: c.upi_id || "", payee_name: c.payee_name || "MILAN" } };
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (t) { try { var d = jwt.verify(t, JWT_SECRET); var [r] = await pool.execute("SELECT id, email FROM users WHERE id = ?", [d.id]);
      if (r.length) { out.current = await myPlan(r[0]); out.isAdmin = isAdmin(r[0]); var [o] = await pool.execute("SELECT id, plan, amount, utr, status, created_at, decided_at FROM storage_orders WHERE user_id = ? ORDER BY id DESC LIMIT 10", [r[0].id]); out.orders = o; } } catch (e) {} }
    res.json(out);
  }));

  app.post("/api/billing/orders", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; var b = req.body || {}; var p = PLANS[String(b.plan || "")];
    if (!p || !p.price) return res.status(400).json({ error: "Please choose a paid plan." });
    if (!cfg().upi_id) return res.status(503).json({ error: "Payments are not open yet. Please try again soon." });
    var utr = String(b.utr || "").replace(/\s+/g, "").toUpperCase();
    if (!/^[A-Z0-9]{10,22}$/.test(utr)) return res.status(400).json({ error: "Enter the UTR / transaction ID shown in your UPI app (usually 12 digits)." });
    var [pend] = await pool.execute("SELECT COUNT(*) AS n FROM storage_orders WHERE user_id = ? AND status = 'pending'", [u.id]);
    if (pend[0].n >= 3) return res.status(429).json({ error: "You already have payments waiting for verification." });
    try { await pool.execute("INSERT INTO storage_orders (user_id, plan, amount, utr) VALUES (?, ?, ?, ?)", [u.id, p.id, p.price, utr]); }
    catch (e) { if (e && e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "This transaction ID was already submitted." }); throw e; }
    res.json({ ok: true, message: "Payment submitted. Your storage will be upgraded after verification, usually within 24 hours." });
  }));

  app.get("/api/billing/admin/orders", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    var st = ["pending", "approved", "rejected"].indexOf(String(req.query.status)) >= 0 ? String(req.query.status) : "pending";
    var [r] = await pool.execute("SELECT o.id, o.plan, o.amount, o.utr, o.status, o.created_at, o.decided_at, u.name, u.email, u.did FROM storage_orders o JOIN users u ON u.id = o.user_id WHERE o.status = ? ORDER BY o.id DESC LIMIT 200", [st]);
    res.json({ orders: r });
  }));

  app.post("/api/billing/admin/orders/:id/:action", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    var act = String(req.params.action); if (act !== "approve" && act !== "reject") return res.status(400).json({ error: "Unknown action." });
    var [r] = await pool.execute("SELECT * FROM storage_orders WHERE id = ?", [Number(req.params.id) || 0]);
    if (!r.length) return res.status(404).json({ error: "Order not found." }); var o = r[0];
    if (o.status !== "pending") return res.status(409).json({ error: "This order was already " + o.status + "." });
    if (act === "approve") {
      var p = PLANS[o.plan]; if (!p) return res.status(400).json({ error: "Unknown plan." });
      await pool.execute("INSERT INTO user_plans (user_id, plan, quota_bytes, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY)) ON DUPLICATE KEY UPDATE plan = VALUES(plan), quota_bytes = GREATEST(IF(expires_at > NOW(), quota_bytes, 0), VALUES(quota_bytes)), expires_at = DATE_ADD(GREATEST(expires_at, NOW()), INTERVAL ? DAY)", [o.user_id, p.id, p.bytes, p.days, p.days]);
    }
    await pool.execute("UPDATE storage_orders SET status = ?, decided_at = NOW(), note = ? WHERE id = ?", [act === "approve" ? "approved" : "rejected", String((req.body && req.body.note) || "").slice(0, 200) || null, o.id]);
    await refreshQuota();
    res.json({ ok: true, message: act === "approve" ? "Approved. Storage upgraded." : "Rejected." });
  }));
};
