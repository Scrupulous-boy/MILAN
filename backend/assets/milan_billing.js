/* MILAN billing: Razorpay Checkout (cards incl. international, UPI, netbanking, wallets).
   Server-side orders, HMAC signature + Razorpay API verification, webhook, idempotent plan activation. */
module.exports = function (app, pool, jwt, JWT_SECRET) {
  var https = require("https"), crypto = require("crypto");
  var GB = 1024 * 1024 * 1024;
  var PLANS = {
    free:   { id: "free",   name: "Free",        bytes: 1.5 * GB, price: 0,    days: 0 },
    plus5:  { id: "plus5",  name: "MILAN 5 GB",  bytes: 5 * GB,   price: 999,  days: 365 },
    plus10: { id: "plus10", name: "MILAN 10 GB", bytes: 10 * GB,  price: 1999, days: 365 }
  };
  function env(k) { return String(process.env[k] || "").trim(); }
  function keys() { return { id: env("RAZORPAY_KEY_ID"), secret: env("RAZORPAY_KEY_SECRET"), hook: env("RAZORPAY_WEBHOOK_SECRET") }; }
  function enabled() { var k = keys(); return !!(k.id && k.secret); }
  function isAdmin(u) { return env("MILAN_ADMIN_EMAILS").toLowerCase().split(/[\s,]+/).filter(Boolean).indexOf(String(u.email || "").toLowerCase()) >= 0; }
  global.MILAN_PLAN_QUOTA = global.MILAN_PLAN_QUOTA || {};
  pool.query("CREATE TABLE IF NOT EXISTS payments (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, plan VARCHAR(20) NOT NULL, amount INT NOT NULL, currency CHAR(3) NOT NULL DEFAULT 'INR', order_id VARCHAR(40) NOT NULL UNIQUE, payment_id VARCHAR(40) NULL UNIQUE, method VARCHAR(20) NULL, status VARCHAR(12) NOT NULL DEFAULT 'created', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, paid_at DATETIME NULL, INDEX (user_id), INDEX (status))").catch(function (e) { console.error("payments table:", e.message); });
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
  function pub(p) { return { id: p.id, name: p.name, gb: p.bytes / GB, price: p.price, days: p.days }; }
  async function myPlan(u) {
    var [r] = await pool.execute("SELECT plan, quota_bytes, expires_at FROM user_plans WHERE user_id = ? AND expires_at > NOW()", [u.id]);
    return r.length ? { plan: r[0].plan, gb: Number(r[0].quota_bytes) / GB, expires_at: r[0].expires_at } : { plan: "free", gb: 1.5, expires_at: null };
  }
  function rzp(method, p, body) {
    return new Promise(function (resolve, reject) {
      var k = keys(), data = body ? JSON.stringify(body) : null;
      var h = { Authorization: "Basic " + Buffer.from(k.id + ":" + k.secret).toString("base64"), Accept: "application/json" };
      if (data) { h["Content-Type"] = "application/json"; h["Content-Length"] = Buffer.byteLength(data); }
      var rq = https.request({ host: "api.razorpay.com", path: "/v1" + p, method: method, headers: h, timeout: 15000 }, function (r) {
        var c = []; r.on("data", function (d) { c.push(d); });
        r.on("end", function () { var j = {}; try { j = JSON.parse(Buffer.concat(c).toString()); } catch (e) {}
          if (r.statusCode >= 200 && r.statusCode < 300) resolve(j); else reject(new Error((j.error && j.error.description) || ("Razorpay HTTP " + r.statusCode))); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("Razorpay timeout")); });
      rq.on("error", reject);
      if (data) rq.write(data); rq.end();
    });
  }
  function hmac(secret, s) { return crypto.createHmac("sha256", secret).update(s).digest("hex"); }
  function same(a, b) { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); }
  async function activate(orderId, pay) {
    var [r] = await pool.execute("SELECT * FROM payments WHERE order_id = ?", [orderId]);
    if (!r.length) return { ok: false, error: "Order not found." };
    var o = r[0];
    if (o.status === "paid") return { ok: true, already: true, user_id: o.user_id };
    if (String(pay.order_id) !== orderId || Number(pay.amount) !== Number(o.amount) || String(pay.currency || "INR") !== o.currency) return { ok: false, error: "This payment does not match the order." };
    var p = PLANS[o.plan]; if (!p) return { ok: false, error: "Unknown plan." };
    var c = await pool.getConnection();
    try {
      await c.beginTransaction();
      var [u] = await c.execute("UPDATE payments SET status = 'paid', payment_id = ?, method = ?, paid_at = NOW() WHERE order_id = ? AND status <> 'paid'", [String(pay.id), String(pay.method || "").slice(0, 20) || null, orderId]);
      if (u.affectedRows === 1) await c.execute("INSERT INTO user_plans (user_id, plan, quota_bytes, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY)) ON DUPLICATE KEY UPDATE plan = VALUES(plan), quota_bytes = GREATEST(IF(expires_at > NOW(), quota_bytes, 0), VALUES(quota_bytes)), expires_at = DATE_ADD(GREATEST(expires_at, NOW()), INTERVAL ? DAY)", [o.user_id, p.id, p.bytes, p.days, p.days]);
      await c.commit();
    } catch (e) { try { await c.rollback(); } catch (x) {} throw e; } finally { c.release(); }
    await refreshQuota();
    return { ok: true, user_id: o.user_id };
  }

  app.get("/api/billing/plans", wrap(async function (req, res) {
    res.set("Cache-Control", "no-store");
    var out = { plans: Object.keys(PLANS).map(function (k) { return pub(PLANS[k]); }), checkout: { enabled: enabled() } };
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (t) { try { var d = jwt.verify(t, JWT_SECRET); var [r] = await pool.execute("SELECT id, email FROM users WHERE id = ?", [d.id]);
      if (r.length) { out.current = await myPlan(r[0]); out.isAdmin = isAdmin(r[0]);
        var [o] = await pool.execute("SELECT plan, amount, currency, payment_id, method, created_at, paid_at FROM payments WHERE user_id = ? AND status = 'paid' ORDER BY id DESC LIMIT 10", [r[0].id]);
        out.payments = o.map(function (x) { x.amount = x.amount / 100; return x; }); } } catch (e) {} }
    res.json(out);
  }));

  app.post("/api/billing/checkout", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return;
    if (!enabled()) return res.status(503).json({ error: "Payments are not open yet. Please try again soon." });
    var p = PLANS[String((req.body || {}).plan || "")];
    if (!p || !p.price) return res.status(400).json({ error: "Please choose a paid plan." });
    var [n] = await pool.execute("SELECT COUNT(*) AS n FROM payments WHERE user_id = ? AND created_at > NOW() - INTERVAL 1 HOUR", [u.id]);
    if (n[0].n >= 10) return res.status(429).json({ error: "Too many payment attempts. Please wait a little and try again." });
    var amount = p.price * 100, o;
    try { o = await rzp("POST", "/orders", { amount: amount, currency: "INR", receipt: ("milan_" + u.id + "_" + Date.now()).slice(0, 40), notes: { user_id: String(u.id), plan: p.id } }); }
    catch (e) { console.error("razorpay order:", e.message); return res.status(502).json({ error: "Could not start the payment. Please try again." }); }
    await pool.execute("INSERT INTO payments (user_id, plan, amount, currency, order_id) VALUES (?, ?, ?, 'INR', ?)", [u.id, p.id, amount, String(o.id)]);
    res.json({ key: keys().id, order_id: o.id, amount: amount, currency: "INR", plan: pub(p), prefill: { name: u.name || "", email: u.email || "" } });
  }));

  app.post("/api/billing/verify", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return;
    var b = req.body || {}, oid = String(b.razorpay_order_id || ""), pid = String(b.razorpay_payment_id || ""), sig = String(b.razorpay_signature || "");
    if (!/^order_\w+$/.test(oid) || !/^pay_\w+$/.test(pid) || !/^[a-f0-9]{64}$/.test(sig)) return res.status(400).json({ error: "Invalid payment response." });
    var [r] = await pool.execute("SELECT user_id FROM payments WHERE order_id = ?", [oid]);
    if (!r.length || Number(r[0].user_id) !== Number(u.id)) return res.status(404).json({ error: "Order not found." });
    if (!same(hmac(keys().secret, oid + "|" + pid), sig)) return res.status(400).json({ error: "Payment could not be verified." });
    var pay;
    try { pay = await rzp("GET", "/payments/" + encodeURIComponent(pid));
      if (pay.status === "authorized") { try { pay = await rzp("POST", "/payments/" + encodeURIComponent(pid) + "/capture", { amount: pay.amount, currency: pay.currency }); } catch (e) { pay = await rzp("GET", "/payments/" + encodeURIComponent(pid)); } } }
    catch (e) { console.error("razorpay verify:", e.message); return res.status(502).json({ error: "We could not confirm the payment right now. If money was deducted, it will be confirmed automatically within a few minutes." }); }
    if (pay.status !== "captured") return res.status(402).json({ error: "The payment is not complete. If money was deducted, it will be confirmed automatically within a few minutes." });
    var a = await activate(oid, pay);
    if (!a.ok) return res.status(409).json({ error: a.error });
    res.json({ ok: true, plan: await myPlan(u), message: "Payment successful. Your storage has been upgraded." });
  }));

  app.post("/api/billing/webhook", wrap(async function (req, res) {
    var k = keys(), sig = String(req.headers["x-razorpay-signature"] || ""), raw = req.rawBody;
    if (!k.hook || !raw || !sig || !same(hmac(k.hook, raw), sig)) return res.status(400).json({ error: "Invalid signature." });
    var ev = req.body || {}, pay = ev.payload && ev.payload.payment && ev.payload.payment.entity;
    if ((ev.event === "payment.captured" || ev.event === "order.paid") && pay && pay.order_id && pay.status === "captured") {
      var a = await activate(String(pay.order_id), pay); if (!a.ok) console.error("webhook activate:", pay.order_id, a.error);
    } else if (ev.event === "payment.failed" && pay && pay.order_id) {
      await pool.execute("UPDATE payments SET status = 'failed' WHERE order_id = ? AND status = 'created'", [String(pay.order_id)]);
    }
    res.json({ ok: true });
  }));

  app.get("/api/billing/admin/payments", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    var st = ["paid", "created", "failed"].indexOf(String(req.query.status)) >= 0 ? String(req.query.status) : "paid";
    var [r] = await pool.execute("SELECT p.id, p.plan, p.amount, p.currency, p.order_id, p.payment_id, p.method, p.status, p.created_at, p.paid_at, u.name, u.email FROM payments p JOIN users u ON u.id = p.user_id WHERE p.status = ? ORDER BY p.id DESC LIMIT 200", [st]);
    res.json({ payments: r.map(function (x) { x.amount = x.amount / 100; return x; }) });
  }));
};
