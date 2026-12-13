/* MILAN billing: PayU Hosted Checkout (UPI, Indian and international cards, netbanking, wallets).
   Server-side txn + SHA-512 hash, reverse-hash check on return, server-to-server verify_payment,
   idempotent plan activation and background reconciliation of pending payments. */
module.exports = function (app, pool, jwt, JWT_SECRET) {
  var https = require("https"), crypto = require("crypto"), qs = require("querystring"), express = require("express");
  var GB = 1024 * 1024 * 1024, SITE = "https://milanlife.in";
  /* PAID_ONLY: a 5 GB / 10 GB plan counts only when a real PayU payment for it is marked paid */
  var PLANS = {
    free:   { id: "free",   name: "Free",        bytes: 1.5 * GB, price: 0,    days: 0 },
    plus5:  { id: "plus5",  name: "MILAN 5 GB",  bytes: 5 * GB,   price: 1999,  days: 90 },
    plus10: { id: "plus10", name: "MILAN 10 GB", bytes: 10 * GB,  price: 3500, days: 90 },
    verified: { id: "verified", name: "MILAN Verified", bytes: 0, price: 2500, days: 30, kind: "verified" },
    wallet: { id: "wallet", name: "MILAN Wallet top-up", bytes: 0, price: 0, days: 0, kind: "wallet" }
  };
  function env(k) { return String(process.env[k] || "").trim(); }
  function keys() { return { key: env("PAYU_KEY"), salt: env("PAYU_SALT") }; }
  function enabled() { var k = keys(); return !!(k.key && k.salt); }
  function isAdmin(u) { return env("MILAN_ADMIN_EMAILS").toLowerCase().split(/[\s,]+/).filter(Boolean).indexOf(String(u.email || "").toLowerCase()) >= 0; }
  global.MILAN_PLAN_QUOTA = global.MILAN_PLAN_QUOTA || {};
  pool.query("CREATE TABLE IF NOT EXISTS payments (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, plan VARCHAR(20) NOT NULL, amount INT NOT NULL, currency CHAR(3) NOT NULL DEFAULT 'INR', order_id VARCHAR(40) NOT NULL UNIQUE, payment_id VARCHAR(40) NULL UNIQUE, method VARCHAR(20) NULL, status VARCHAR(12) NOT NULL DEFAULT 'created', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, paid_at DATETIME NULL, INDEX (user_id), INDEX (status))").catch(function (e) { console.error("payments table:", e.message); });
  pool.query("CREATE TABLE IF NOT EXISTS user_plans (user_id INT PRIMARY KEY, plan VARCHAR(20) NOT NULL, quota_bytes BIGINT NOT NULL, expires_at DATETIME NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)").catch(function (e) { console.error("user_plans:", e.message); });
  async function refreshQuota() {
    try { var [r] = await pool.query("SELECT u.space_id, p.quota_bytes FROM user_plans p JOIN users u ON u.id = p.user_id WHERE p.expires_at > NOW() AND EXISTS (SELECT 1 FROM payments y WHERE y.user_id = p.user_id AND y.status = 'paid' AND y.plan IN ('plus5','plus10'))"); var m = {}; r.forEach(function (x) { if (x.space_id) m[x.space_id] = Number(x.quota_bytes); }); global.MILAN_PLAN_QUOTA = m; }
    catch (e) { console.error("plan quota refresh:", e.message); }
  }
  pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS pay_phone VARCHAR(15) NULL").catch(function (e) { console.error("pay_phone column:", e.message); });
  pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_until DATETIME NULL").catch(function (e) { console.error("verified column:", e.message); });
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
    var [r] = await pool.execute("SELECT plan, quota_bytes, expires_at FROM user_plans WHERE user_id = ? AND expires_at > NOW() AND EXISTS (SELECT 1 FROM payments y WHERE y.user_id = user_plans.user_id AND y.status = 'paid' AND y.plan IN ('plus5','plus10'))", [u.id]);
    return r.length ? { plan: r[0].plan, gb: Number(r[0].quota_bytes) / GB, expires_at: r[0].expires_at } : { plan: "free", gb: 1.5, expires_at: null };
  }
  function sha512(s) { return crypto.createHash("sha512").update(String(s), "utf8").digest("hex"); }
  function same(a, b) { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); }
  function clean(s, n) { return String(s || "").replace(/[|<>"'\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, n); }
  function payuVerify(txnid) {
    return new Promise(function (resolve, reject) {
      var k = keys(), body = qs.stringify({ key: k.key, command: "verify_payment", var1: txnid, hash: sha512(k.key + "|verify_payment|" + txnid + "|" + k.salt) });
      var rq = https.request({ host: "info.payu.in", path: "/merchant/postservice.php?form=2", method: "POST", timeout: 15000, headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body), Accept: "application/json" } }, function (r) {
        var c = []; r.on("data", function (d) { c.push(d); });
        r.on("end", function () { try { var j = JSON.parse(Buffer.concat(c).toString()); var t = j && j.transaction_details && j.transaction_details[txnid]; if (!t) return reject(new Error("PayU verify: no details")); resolve(t); } catch (e) { reject(new Error("PayU verify: bad response")); } });
      });
      rq.on("timeout", function () { rq.destroy(new Error("PayU timeout")); });
      rq.on("error", reject); rq.write(body); rq.end();
    });
  }
  async function activate(txnid, t) {
    var [r] = await pool.execute("SELECT * FROM payments WHERE order_id = ?", [txnid]);
    if (!r.length) return { ok: false, error: "Order not found." };
    var o = r[0];
    if (o.status === "paid") return { ok: true, already: true };
    if (String(t.status || "").toLowerCase() !== "success") return { ok: false, error: "Payment not successful." };
    if (Math.round(parseFloat(t.amt || t.transaction_amount || t.amount || "0") * 100) !== Number(o.amount)) return { ok: false, error: "This payment does not match the order." };
    var p = PLANS[o.plan]; if (!p) return { ok: false, error: "Unknown plan." };
    var c = await pool.getConnection();
    try {
      await c.beginTransaction();
      var [u] = await c.execute("UPDATE payments SET status = 'paid', payment_id = ?, method = ?, paid_at = NOW() WHERE order_id = ? AND status <> 'paid'", [String(t.mihpayid || "").slice(0, 40) || null, String(t.mode || "").slice(0, 20) || null, txnid]);
      if (u.affectedRows === 1 && p.kind === "wallet") await c.execute("INSERT INTO wallet_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'topup', ?, ?)", [o.user_id, Number(o.amount), txnid, "Added via " + ({ UPI: "UPI", CC: "card", DC: "card", NB: "netbanking", CASH: "wallet app" }[String(t.mode || "").toUpperCase()] || "PayU")]);
      else if (u.affectedRows === 1 && p.kind === "verified") await c.execute("UPDATE users SET verified_until = DATE_ADD(GREATEST(COALESCE(verified_until, NOW()), NOW()), INTERVAL ? DAY) WHERE id = ?", [p.days, o.user_id]);
      else if (u.affectedRows === 1) await c.execute("INSERT INTO user_plans (user_id, plan, quota_bytes, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY)) ON DUPLICATE KEY UPDATE plan = VALUES(plan), quota_bytes = GREATEST(IF(expires_at > NOW(), quota_bytes, 0), VALUES(quota_bytes)), expires_at = DATE_ADD(GREATEST(expires_at, NOW()), INTERVAL ? DAY)", [o.user_id, p.id, p.bytes, p.days, p.days]);
      await c.commit();
    } catch (e) { try { await c.rollback(); } catch (x) {} throw e; } finally { c.release(); }
    await refreshQuota();
    if (p.kind === "verified") verifiedCache.t = 0;
    return { ok: true };
  }
  async function reconcile() {
    if (!enabled()) return;
    try {
      var [r] = await pool.query("SELECT order_id FROM payments WHERE status = 'created' AND created_at < NOW() - INTERVAL 3 MINUTE AND created_at > NOW() - INTERVAL 3 DAY ORDER BY id DESC LIMIT 25");
      for (var i = 0; i < r.length; i++) {
        try {
          var t = await payuVerify(r[i].order_id), st = String(t.status || "").toLowerCase();
          if (st === "success") { var a = await activate(r[i].order_id, t); if (!a.ok) console.error("payu reconcile:", r[i].order_id, a.error); }
          else if (st === "failure" || st === "failed") await pool.execute("UPDATE payments SET status = 'failed' WHERE order_id = ? AND status = 'created'", [r[i].order_id]);
        } catch (e) {}
      }
      await pool.query("UPDATE payments SET status = 'failed' WHERE status = 'created' AND created_at < NOW() - INTERVAL 3 DAY");
    } catch (e) { console.error("payu reconcile:", e.message); }
  }
  setTimeout(reconcile, 60000); setInterval(reconcile, 10 * 60 * 1000).unref();

  const __milanPayHand = new Map();
  const __milanTok = (x) => crypto.createHash("sha256").update(String(Math.random()) + Date.now() + String(x)).digest("hex");
  const __milanEsc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const __milanPage = (body) => '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>MILAN LIFE | Secure payment</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#050E2B;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center}main{padding:28px;max-width:420px}.r{width:58px;height:58px;margin:0 auto 20px;border-radius:50%;border:4px solid rgba(255,255,255,.12);border-top-color:#7C3AED;border-right-color:#06B6D4;animation:s .9s linear infinite}@keyframes s{to{transform:rotate(360deg)}}h1{font-size:21px;margin:0 0 8px}p{color:#94A3B8;margin:0;font-size:15px}button{margin-top:22px;border:0;border-radius:14px;padding:15px 26px;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(90deg,#7C3AED,#6366F1,#06B6D4)}</style></head><body><main>' + body + '</main></body></html>';
  app.post("/api/payu/handoff", (req, res) => {
    try {
      const b = req.body || {};
      const action = String(b.action || "");
      if (!/^https:\/\/(secure|test)\.payu\.in\/_payment$/.test(action)) return res.status(400).json({ error: "Payment link is not valid." });
      const f = b.fields && typeof b.fields === "object" ? b.fields : null;
      if (!f || !f.hash || !f.txnid) return res.status(400).json({ error: "Payment details are missing." });
      const fields = {};
      for (const k of Object.keys(f).slice(0, 60)) if (/^[A-Za-z0-9_]{1,40}$/.test(k)) fields[k] = String(f[k] == null ? "" : f[k]).slice(0, 1000);
      const now = Date.now();
      for (const [t, v] of __milanPayHand) if (v.exp < now) __milanPayHand.delete(t);
      if (__milanPayHand.size > 2000) return res.status(429).json({ error: "Too many payments right now. Try again in a minute." });
      const t = __milanTok(fields.txnid + fields.hash);
      __milanPayHand.set(t, { action, fields, exp: now + 20 * 60 * 1000 });
      res.json({ url: "https://milanlife.in/api/payu/go/" + t });
    } catch (e) { res.status(500).json({ error: "Payment could not start." }); }
  });
  app.get("/api/payu/go/:t", (req, res) => {
    const v = __milanPayHand.get(String(req.params.t || ""));
    const n = __milanTok("nonce").slice(0, 24);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" + n + "'");
    if (!v || v.exp < Date.now()) return res.status(410).type("html").send(__milanPage('<h1>This payment link has expired</h1><p>Go back to the MILAN app and tap Pay again.</p>'));
    const inputs = Object.keys(v.fields).map((k) => '<input type="hidden" name="' + __milanEsc(k) + '" value="' + __milanEsc(v.fields[k]) + '">').join("");
    res.type("html").send(__milanPage('<div class="r"></div><h1>Opening PayU secure checkout</h1><p>UPI, Google Pay, cards and netbanking</p><form id="f" method="post" action="' + __milanEsc(v.action) + '">' + inputs + '<button type="submit">Continue to PayU</button></form><script nonce="' + n + '">setTimeout(function(){document.getElementById("f").submit()},350)</script>'));
  });
  app.get("/api/billing/plans", wrap(async function (req, res) {
    res.set("Cache-Control", "no-store");
    var out = { plans: Object.keys(PLANS).filter(function (k) { return !PLANS[k].kind; }).map(function (k) { return pub(PLANS[k]); }), checkout: { enabled: enabled() } };
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (t) { try { var d = jwt.verify(t, JWT_SECRET); var [r] = await pool.execute("SELECT id, email, pay_phone, space_id FROM users WHERE id = ?", [d.id]);
      if (r.length) { out.current = await myPlan(r[0]); if (out.current.plan === "free") { try { var [ep] = await pool.execute("SELECT plan, quota_bytes, expires_at FROM user_plans WHERE user_id = ? AND expires_at <= NOW()", [r[0].id]); if (ep.length) out.ended = { plan: ep[0].plan, gb: Number(ep[0].quota_bytes) / GB, expires_at: ep[0].expires_at }; } catch (e) {} } if (typeof global.MILAN_USAGE === "function" && r[0].space_id) { try { out.usage = await global.MILAN_USAGE(r[0].space_id); } catch (e) {} } out.isAdmin = isAdmin(r[0]); out.phoneLast4 = r[0].pay_phone ? String(r[0].pay_phone).replace(/\D/g, "").slice(-4) : null;
        var [o] = await pool.execute("SELECT plan, amount, currency, payment_id, method, created_at, paid_at FROM payments WHERE user_id = ? AND status = 'paid' AND plan IN ('plus5','plus10') ORDER BY id DESC LIMIT 10", [r[0].id]);
        out.payments = o.map(function (x) { x.amount = x.amount / 100; return x; }); } } catch (e) {} }
    res.json(out);
  }));

  app.post("/api/billing/checkout", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return;
    if (!enabled()) return res.status(503).json({ error: "Payments are not open yet. Please try again soon." });
    var b = req.body || {}, p = PLANS[String(b.plan || "")];
    if (!p) return res.status(400).json({ error: "Please choose a paid plan." });
    var price = p.price;
    if (p.kind === "wallet") { price = Math.round(Number(b.amount)); if (!(price >= 1 && price <= 10000)) return res.status(400).json({ error: "You can add between \u20b91 and \u20b910,000 at a time." }); }
    if (!price) return res.status(400).json({ error: "Please choose a paid plan." });
    if (p.kind === "verified") { var [ev] = await pool.execute("SELECT email_verified FROM users WHERE id = ?", [u.id]); if (!ev.length || !Number(ev[0].email_verified)) return res.status(400).json({ error: "Please confirm your email address first, then get verified." }); }
    var phone = String(b.phone || "").replace(/\D/g, ""); if (phone.length === 12 && phone.indexOf("91") === 0) phone = phone.slice(2);
    if (!phone) { var [sp] = await pool.execute("SELECT pay_phone FROM users WHERE id = ?", [u.id]); phone = (sp.length && sp[0].pay_phone) ? String(sp[0].pay_phone) : ""; }
    if (!/^\d{7,15}$/.test(phone)) return res.status(400).json({ error: "Please enter a valid mobile number." });
    pool.execute("UPDATE users SET pay_phone = ? WHERE id = ? AND (pay_phone IS NULL OR pay_phone <> ?)", [phone, u.id, phone]).catch(function () {});
    var [n] = await pool.execute("SELECT COUNT(*) AS n FROM payments WHERE user_id = ? AND created_at > NOW() - INTERVAL 1 HOUR", [u.id]);
    if (n[0].n >= 10) return res.status(429).json({ error: "Too many payment attempts. Please wait a little and try again." });
    var k = keys(), txnid = ("MIL" + u.id + "T" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex")).toUpperCase().slice(0, 25);
    var amount = price.toFixed(2), productinfo = clean(p.kind === "wallet" ? "MILAN Wallet top-up" : p.name + (p.days === 365 ? " 1 year" : " " + p.days + " days"), 100), firstname = clean(u.name, 60) || "MILAN user", email = String(u.email || "").trim(), udf1 = p.id, udf2 = String(u.id);
    var hash = sha512([k.key, txnid, amount, productinfo, firstname, email, udf1, udf2, "", "", ""].join("|") + "||||||" + k.salt);
    await pool.execute("INSERT INTO payments (user_id, plan, amount, currency, order_id) VALUES (?, ?, ?, 'INR', ?)", [u.id, p.id, price * 100, txnid]);
    var ret = SITE + "/api/billing/payu/return";
    res.json({ action: "https://secure.payu.in/_payment", fields: { key: k.key, txnid: txnid, amount: amount, productinfo: productinfo, firstname: firstname, email: email, phone: phone, surl: ret, furl: ret, udf1: udf1, udf2: udf2, hash: hash } });
  }));

  app.post("/api/billing/payu/return", express.urlencoded({ extended: false, limit: "64kb" }), wrap(async function (req, res) {
    var b = req.body || {}, k = keys(), txnid = String(b.txnid || ""), plan = String(b.udf1 || "");
    function go(r) { res.redirect(303, "/?pay=" + r + "&for=" + encodeURIComponent(plan)); }
    if (!enabled() || !/^[A-Z0-9]{6,40}$/i.test(txnid)) return go("error");
    var s = [k.salt, b.status || "", "", "", "", "", "", b.udf5 || "", b.udf4 || "", b.udf3 || "", b.udf2 || "", b.udf1 || "", b.email || "", b.firstname || "", b.productinfo || "", b.amount || "", txnid, k.key].join("|");
    if (b.additionalCharges) s = b.additionalCharges + "|" + s;
    if (!same(sha512(s), String(b.hash || "").toLowerCase())) { console.error("payu return: hash mismatch", txnid); return go("error"); }
    var t; try { t = await payuVerify(txnid); } catch (e) { console.error("payu verify:", txnid, e.message); return go("pending"); }
    var st = String(t.status || "").toLowerCase();
    if (st === "success") { var a = await activate(txnid, t); if (!a.ok) console.error("payu activate:", txnid, a.error); return go(a.ok ? "success" : "error"); }
    if (st === "failure" || st === "failed") { await pool.execute("UPDATE payments SET status = 'failed' WHERE order_id = ? AND status = 'created'", [txnid]); return go("failed"); }
    return go("pending");
  }));

  /* MILAN Verified: the server alone decides who carries the blue tick */
  var verifiedCache = { t: 0, dids: [] };
  async function verifiedDids() {
    if (Date.now() - verifiedCache.t < 60000) return verifiedCache.dids;
    var [r] = await pool.query("SELECT did FROM users WHERE verified_until > NOW() AND did IS NOT NULL");
    verifiedCache = { t: Date.now(), dids: r.map(function (x) { return x.did; }).filter(Boolean) };
    return verifiedCache.dids;
  }
  app.get("/api/verified/dids", wrap(async function (req, res) {
    res.set("Cache-Control", "public, max-age=60");
    res.json({ dids: await verifiedDids() });
  }));
  app.get("/api/verified/status", wrap(async function (req, res) {
    res.set("Cache-Control", "no-store");
    var p = PLANS.verified, out = { price: p.price, days: p.days, checkout: { enabled: enabled() }, loggedIn: false };
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (t) { try { var d = jwt.verify(t, JWT_SECRET); var [r] = await pool.execute("SELECT id, email_verified, verified_until, pay_phone FROM users WHERE id = ?", [d.id]);
      if (r.length) { out.loggedIn = true; out.emailVerified = !!Number(r[0].email_verified); out.verifiedUntil = r[0].verified_until; out.verified = !!(r[0].verified_until && new Date(r[0].verified_until) > new Date()); out.phoneLast4 = r[0].pay_phone ? String(r[0].pay_phone).replace(/\D/g, "").slice(-4) : null; } } catch (e) {} }
    res.json(out);
  }));

  app.get("/api/billing/admin/payments", wrap(async function (req, res) {
    var u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    var st = ["paid", "created", "failed"].indexOf(String(req.query.status)) >= 0 ? String(req.query.status) : "paid";
    var [r] = await pool.execute("SELECT p.id, p.plan, p.amount, p.currency, p.order_id, p.payment_id, p.method, p.status, p.created_at, p.paid_at, u.name, u.email FROM payments p JOIN users u ON u.id = p.user_id WHERE p.status = ? ORDER BY p.id DESC LIMIT 200", [st]);
    res.json({ payments: r.map(function (x) { x.amount = x.amount / 100; return x; }) });
  }));
};
