/* Fortloom API: paid, key-based access to MILAN's own AI (Fortloom). Prepaid credits via PayU. No external AI API. */
"use strict";
const crypto = require("crypto");
const express = require("express");
module.exports = function (app, pool, jwt, JWT_SECRET) {
  const SITE = "https://milanlife.in", AGENT = "http://127.0.0.1:7314";
  const env = (k, d) => String(process.env[k] || d || "").trim();
  const FREE = Math.max(0, parseInt(env("FORTLOOM_FREE_CREDITS", "0"), 10) || 0);
  let PACKS = { starter: { id: "starter", name: "Starter", price: 199, credits: 2000 }, builder: { id: "builder", name: "Builder", price: 499, credits: 6000 }, pro: { id: "pro", name: "Pro", price: 1499, credits: 20000 } };
  try { const p = JSON.parse(env("FORTLOOM_PACKS", "")); if (p && typeof p === "object" && Object.keys(p).length) PACKS = p; } catch (e) {}
  const TEST_PACK = { id: "test", name: "Admin test", price: 1, credits: 10 };
  const sha512 = s => crypto.createHash("sha512").update(s, "utf8").digest("hex");
  const sha256 = s => crypto.createHash("sha256").update(s, "utf8").digest("hex");
  const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  const clean = (s, n) => String(s || "").replace(/[|<>"'`\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const payuKeys = () => ({ key: env("PAYU_KEY"), salt: env("PAYU_SALT") });
  const payOn = () => { const k = payuKeys(); return !!(k.key && k.salt); };
  const isAdmin = u => env("MILAN_ADMIN_EMAILS").toLowerCase().split(/[\s,]+/).filter(Boolean).indexOf(String((u && u.email) || "").toLowerCase()) >= 0;
  const ready = (async () => {
    const q = s => pool.query(s);
    await q("CREATE TABLE IF NOT EXISTS fl_devs (user_id INT NOT NULL PRIMARY KEY, status VARCHAR(12) NOT NULL DEFAULT 'pending', company VARCHAR(120), website VARCHAR(200), use_case TEXT, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at DATETIME NULL, free_given TINYINT NOT NULL DEFAULT 0) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    await q("CREATE TABLE IF NOT EXISTS fl_keys (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, name VARCHAR(60), prefix VARCHAR(20) NOT NULL, key_hash CHAR(64) NOT NULL UNIQUE, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, last_used DATETIME NULL, revoked_at DATETIME NULL, INDEX (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    await q("CREATE TABLE IF NOT EXISTS fl_credits (user_id INT NOT NULL PRIMARY KEY, balance BIGINT NOT NULL DEFAULT 0, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB");
    await q("CREATE TABLE IF NOT EXISTS fl_ledger (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, delta BIGINT NOT NULL, reason VARCHAR(40) NOT NULL, ref VARCHAR(60), created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX (user_id, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    await q("CREATE TABLE IF NOT EXISTS fl_orders (txnid VARCHAR(40) NOT NULL PRIMARY KEY, user_id INT NOT NULL, pack VARCHAR(20) NOT NULL, amount_paise INT NOT NULL, credits INT NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'created', payu_id VARCHAR(40), created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, paid_at DATETIME NULL, INDEX (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    await q("CREATE TABLE IF NOT EXISTS fl_usage (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, key_id INT NOT NULL, ts DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, prompt_tokens INT NOT NULL DEFAULT 0, completion_tokens INT NOT NULL DEFAULT 0, credits INT NOT NULL DEFAULT 0, ms INT NOT NULL DEFAULT 0, ok TINYINT NOT NULL DEFAULT 1, INDEX (user_id, ts)) ENGINE=InnoDB");
  })().catch(e => console.error("fortloom api tables:", e.message));
  const wrap = fn => (req, res) => ready.then(() => fn(req, res)).catch(e => {
    console.error("fortloom api:", e && e.message);
    if (!res.headersSent) res.status(500).json({ error: { type: "server", message: "Something went wrong. Please try again." } }); else { try { res.end(); } catch (x) {} }
  });
  async function me(req, res) {
    const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    let d; try { d = jwt.verify(t, JWT_SECRET); } catch (e) { res.status(401).json({ error: "Please log in to MILAN first." }); return null; }
    const [r] = await pool.execute("SELECT id, name, email, pay_phone FROM users WHERE id = ?", [d.id]);
    if (!r.length) { res.status(401).json({ error: "Please log in to MILAN first." }); return null; }
    return r[0];
  }
  async function balance(uid) { const [r] = await pool.execute("SELECT balance FROM fl_credits WHERE user_id = ?", [uid]); return r.length ? Number(r[0].balance) : 0; }
  async function addCredits(uid, delta, reason, ref) {
    await pool.execute("INSERT INTO fl_credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)", [uid, delta]);
    await pool.execute("INSERT INTO fl_ledger (user_id, delta, reason, ref) VALUES (?, ?, ?, ?)", [uid, delta, reason, ref || null]);
  }
  async function canUse(u) { if (isAdmin(u)) return true; const [d] = await pool.execute("SELECT status FROM fl_devs WHERE user_id = ?", [u.id]); return d.length > 0 && d[0].status === "approved"; }

  app.get("/api/fortloom/packs", (req, res) => {
    res.set("Cache-Control", "public, max-age=300");
    res.json({ packs: Object.values(PACKS).map(p => ({ id: p.id, name: p.name, price: p.price, credits: p.credits })), freeCredits: FREE, payments: payOn(),
      pricing: "1 credit = up to 1,000 tokens (question + answer). Instant answers cost 1 credit.", limits: "20 requests per minute per key, 1 at a time." });
  });
  app.get("/api/fortloom/me", wrap(async (req, res) => {
    res.set("Cache-Control", "no-store");
    const u = await me(req, res); if (!u) return;
    const [d] = await pool.execute("SELECT status, company, website, use_case, created_at FROM fl_devs WHERE user_id = ?", [u.id]);
    const out = { user: { name: u.name, email: u.email }, isAdmin: isAdmin(u), status: d.length ? d[0].status : "none", application: d[0] || null, balance: await balance(u.id), payments: payOn() };
    if (out.status === "approved" || out.isAdmin) {
      const [k] = await pool.execute("SELECT id, name, prefix, created_at, last_used FROM fl_keys WHERE user_id = ? AND revoked_at IS NULL ORDER BY id DESC", [u.id]);
      const [s] = await pool.execute("SELECT COUNT(*) AS calls, COALESCE(SUM(credits),0) AS credits, COALESCE(SUM(prompt_tokens+completion_tokens),0) AS tokens FROM fl_usage WHERE user_id = ? AND ts > NOW() - INTERVAL 30 DAY", [u.id]);
      const [o] = await pool.execute("SELECT txnid, pack, amount_paise, credits, status, created_at, paid_at FROM fl_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 10", [u.id]);
      const [l] = await pool.execute("SELECT delta, reason, created_at FROM fl_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 20", [u.id]);
      Object.assign(out, { keys: k, usage30d: { calls: Number(s[0].calls), credits: Number(s[0].credits), tokens: Number(s[0].tokens) }, orders: o.map(x => Object.assign(x, { amount: x.amount_paise / 100 })), ledger: l });
      if (out.isAdmin) out.testPack = TEST_PACK;
    }
    res.json(out);
  }));
  app.post("/api/fortloom/apply", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return;
    const b = req.body || {};
    const company = clean(b.company, 120), website = clean(b.website, 200), use = String(b.use_case || "").replace(/\s+/g, " ").trim().slice(0, 1500);
    if (use.length < 20) return res.status(400).json({ error: "Please tell us in a few lines what you will build with Fortloom." });
    const [d] = await pool.execute("SELECT status FROM fl_devs WHERE user_id = ?", [u.id]);
    if (d.length && d[0].status === "approved") return res.json({ ok: true, status: "approved" });
    await pool.execute("INSERT INTO fl_devs (user_id, status, company, website, use_case) VALUES (?, 'pending', ?, ?, ?) ON DUPLICATE KEY UPDATE status = 'pending', company = VALUES(company), website = VALUES(website), use_case = VALUES(use_case), created_at = NOW(), decided_at = NULL", [u.id, company, website, use]);
    res.json({ ok: true, status: "pending" });
  }));
  app.post("/api/fortloom/keys", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return;
    if (!(await canUse(u))) return res.status(403).json({ error: "Your developer access is not approved yet." });
    const [pd] = await pool.execute("SELECT 1 FROM fl_orders WHERE user_id = ? AND status = 'paid' LIMIT 1", [u.id]); if (!pd.length) return res.status(402).json({ error: "Recharge credits first. An API key is created only after your first successful payment.", need_payment: true });
    const [n] = await pool.execute("SELECT COUNT(*) AS n FROM fl_keys WHERE user_id = ? AND revoked_at IS NULL", [u.id]);
    if (n[0].n >= 5) return res.status(400).json({ error: "You can have up to 5 active keys. Revoke one first." });
    const key = "fl_live_" + crypto.randomBytes(24).toString("base64url"), name = clean((req.body || {}).name, 60) || "My key";
    const [r] = await pool.execute("INSERT INTO fl_keys (user_id, name, prefix, key_hash) VALUES (?, ?, ?, ?)", [u.id, name, key.slice(0, 14), sha256(key)]);
    res.json({ ok: true, id: r.insertId, name, prefix: key.slice(0, 14), key });
  }));
  app.delete("/api/fortloom/keys/:id", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return;
    const [r] = await pool.execute("UPDATE fl_keys SET revoked_at = NOW() WHERE id = ? AND user_id = ? AND revoked_at IS NULL", [parseInt(req.params.id, 10) || 0, u.id]);
    res.json({ ok: r.affectedRows === 1 });
  }));
  app.post("/api/fortloom/recharge", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return;
    if (!payOn()) return res.status(503).json({ error: "Payments are not open yet. Please try again soon." });
    if (!(await canUse(u))) return res.status(403).json({ error: "Your developer access is not approved yet." });
    const b = req.body || {};
    const p = String(b.pack) === "test" && isAdmin(u) ? TEST_PACK : PACKS[String(b.pack || "")];
    if (!p) return res.status(400).json({ error: "Please choose a credit pack." });
    let phone = String(b.phone || u.pay_phone || "").replace(/\D/g, ""); if (phone.length === 12 && phone.indexOf("91") === 0) phone = phone.slice(2);
    if (!/^\d{7,15}$/.test(phone)) return res.status(400).json({ error: "Please enter a valid mobile number." });
    const [n] = await pool.execute("SELECT COUNT(*) AS n FROM fl_orders WHERE user_id = ? AND created_at > NOW() - INTERVAL 1 HOUR", [u.id]);
    if (n[0].n >= 10) return res.status(429).json({ error: "Too many payment attempts. Please wait a little and try again." });
    const k = payuKeys(), txnid = ("FLA" + u.id + "T" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex")).toUpperCase().slice(0, 25);
    const amount = Number(p.price).toFixed(2), productinfo = clean("Fortloom API credits " + p.name, 100), firstname = clean(u.name, 60) || "MILAN developer", email = clean(u.email, 100), udf1 = "fortloom", udf2 = clean(p.id, 20);
    const hash = sha512([k.key, txnid, amount, productinfo, firstname, email, udf1, udf2, "", "", ""].join("|") + "||||||" + k.salt);
    await pool.execute("INSERT INTO fl_orders (txnid, user_id, pack, amount_paise, credits) VALUES (?, ?, ?, ?, ?)", [txnid, u.id, p.id, Math.round(p.price * 100), p.credits]);
    const ret = SITE + "/api/fortloom/payu/return";
    res.json({ action: "https://secure.payu.in/_payment", fields: { key: k.key, txnid, amount, productinfo, firstname, email, phone, surl: ret, furl: ret, udf1, udf2, hash } });
  }));
  async function payuVerify(txnid) {
    const k = payuKeys();
    const body = new URLSearchParams({ key: k.key, command: "verify_payment", var1: txnid, hash: sha512([k.key, "verify_payment", txnid, k.salt].join("|")) });
    const r = await fetch("https://info.payu.in/merchant/postservice.php?form=2", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(15000) });
    const j = await r.json(), t = j && j.transaction_details && j.transaction_details[txnid];
    if (!t) throw new Error("no transaction details");
    return t;
  }
  app.post("/api/fortloom/payu/return", express.urlencoded({ extended: false, limit: "64kb" }), wrap(async (req, res) => {
    const b = req.body || {}, k = payuKeys(), txnid = String(b.txnid || "");
    const go = r => res.redirect(303, "/developers?result=" + r);
    if (!payOn() || !/^FLA[A-Z0-9]{4,37}$/i.test(txnid)) return go("error");
    let s = [k.salt, b.status || "", "", "", "", "", "", b.udf5 || "", b.udf4 || "", b.udf3 || "", b.udf2 || "", b.udf1 || "", b.email || "", b.firstname || "", b.productinfo || "", b.amount || "", txnid, k.key].join("|");
    if (b.additionalCharges) s = b.additionalCharges + "|" + s;
    if (!same(sha512(s), String(b.hash || "").toLowerCase())) { console.error("fortloom payu: hash mismatch", txnid); return go("error"); }
    const [o] = await pool.execute("SELECT user_id, amount_paise, credits FROM fl_orders WHERE txnid = ?", [txnid]);
    if (!o.length) return go("error");
    let t; try { t = await payuVerify(txnid); } catch (e) { console.error("fortloom payu verify:", txnid, e.message); return go("pending"); }
    const st = String(t.status || "").toLowerCase();
    if (st === "success") {
      if (Math.round(Number(t.amt || t.amount || 0) * 100) !== Number(o[0].amount_paise)) { console.error("fortloom payu: amount mismatch", txnid); return go("error"); }
      const [up] = await pool.execute("UPDATE fl_orders SET status = 'paid', payu_id = ?, paid_at = NOW() WHERE txnid = ? AND status IN ('created', 'failed')", [String(t.mihpayid || "").slice(0, 40), txnid]);
      if (up.affectedRows === 1) await addCredits(o[0].user_id, Number(o[0].credits), "recharge", txnid);
      return go("success");
    }
    if (st === "failure" || st === "failed") { await pool.execute("UPDATE fl_orders SET status = 'failed' WHERE txnid = ? AND status = 'created'", [txnid]); return go("failed"); }
    return go("pending");
  }));
  // Reconcile: honest customers whose payment was pending or reported late still get their credits, exactly once.
  async function fl_reconcile() {
    if (!payOn()) return;
    const [rows] = await pool.execute("SELECT txnid, user_id, amount_paise, credits FROM fl_orders WHERE status IN ('created', 'failed') AND created_at > NOW() - INTERVAL 3 DAY AND created_at < NOW() - INTERVAL 5 MINUTE ORDER BY created_at DESC LIMIT 20");
    for (const o of rows) {
      let t; try { t = await payuVerify(o.txnid); } catch (e) { continue; }
      if (String(t.status || "").toLowerCase() !== "success") continue;
      if (Math.round(Number(t.amt || t.amount || 0) * 100) !== Number(o.amount_paise)) { console.error("fortloom reconcile: amount mismatch", o.txnid); continue; }
      const [up] = await pool.execute("UPDATE fl_orders SET status = 'paid', payu_id = ?, paid_at = NOW() WHERE txnid = ? AND status IN ('created', 'failed')", [String(t.mihpayid || "").slice(0, 40), o.txnid]);
      if (up.affectedRows === 1) { await addCredits(o.user_id, Number(o.credits), "recharge", o.txnid); console.log("fortloom reconcile: credited late payment", o.txnid); }
    }
    console.log("fortloom reconcile: checked", rows.length, "open orders");
  }
  setTimeout(() => fl_reconcile().catch(e => console.error("fortloom reconcile:", e.message)), 60 * 1000);
  setInterval(() => fl_reconcile().catch(e => console.error("fortloom reconcile:", e.message)), 15 * 60 * 1000);
  app.get("/api/fortloom/admin/devs", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    const [r] = await pool.execute("SELECT d.user_id, d.status, d.company, d.website, d.use_case, d.created_at, u.name, u.email, COALESCE(c.balance,0) AS balance FROM fl_devs d JOIN users u ON u.id = d.user_id LEFT JOIN fl_credits c ON c.user_id = d.user_id ORDER BY FIELD(d.status,'pending','approved','rejected'), d.created_at DESC LIMIT 200");
    res.json({ devs: r });
  }));
  app.post("/api/fortloom/admin/devs/:uid", wrap(async (req, res) => {
    const u = await me(req, res); if (!u) return; if (!isAdmin(u)) return res.status(403).json({ error: "Admins only." });
    const uid = parseInt(req.params.uid, 10) || 0, action = String((req.body || {}).action || "");
    if (action !== "approve" && action !== "reject") return res.status(400).json({ error: "Unknown action." });
    const [r] = await pool.execute("UPDATE fl_devs SET status = ?, decided_at = NOW() WHERE user_id = ?", [action === "approve" ? "approved" : "rejected", uid]);
    if (!r.affectedRows) return res.status(404).json({ error: "No such application." });
    if (action === "approve" && FREE > 0) { const [g] = await pool.execute("UPDATE fl_devs SET free_given = 1 WHERE user_id = ? AND free_given = 0", [uid]); if (g.affectedRows === 1) await addCredits(uid, FREE, "welcome", null); }
    res.json({ ok: true });
  }));

  const hits = new Map(), busyKey = new Set(); let inflight = 0;
  async function keyAuth(req, res) {
    const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!/^fl_live_[A-Za-z0-9_-]{20,64}$/.test(t)) { res.status(401).json({ error: { type: "auth", message: "Missing or invalid API key. Send the header: Authorization: Bearer fl_live_..." } }); return null; }
    const [r] = await pool.execute("SELECT k.id, k.user_id, d.status, u.email FROM fl_keys k JOIN users u ON u.id = k.user_id LEFT JOIN fl_devs d ON d.user_id = k.user_id WHERE k.key_hash = ? AND k.revoked_at IS NULL", [sha256(t)]);
    if (!r.length) { res.status(401).json({ error: { type: "auth", message: "This API key is not valid or was revoked." } }); return null; }
    if (r[0].status !== "approved" && !isAdmin(r[0])) { res.status(403).json({ error: { type: "auth", message: "Developer access for this key is not approved." } }); return null; }
    return { keyId: r[0].id, userId: r[0].user_id };
  }
  app.get("/api/fortloom/v1/balance", wrap(async (req, res) => { const a = await keyAuth(req, res); if (!a) return; res.json({ balance: await balance(a.userId) }); }));
  app.post("/api/fortloom/v1/chat", wrap(async (req, res) => {
    const a = await keyAuth(req, res); if (!a) return;
    const now = Date.now(), arr = (hits.get(a.keyId) || []).filter(x => now - x < 60000);
    if (arr.length >= 20) return res.status(429).json({ error: { type: "rate_limit", message: "Up to 20 requests per minute per key." } });
    if (busyKey.has(a.keyId)) return res.status(429).json({ error: { type: "rate_limit", message: "One request at a time per key. Wait for the previous answer." } });
    if (inflight >= 2) return res.status(503).json({ error: { type: "busy", message: "Fortloom is busy. Please retry in a few seconds." } });
    const b = req.body || {};
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-8).map(m => ({ role: m && m.role === "assistant" ? "assistant" : "user", text: String((m && (m.content != null ? m.content : m.text)) || "").slice(0, 4000).trim() })).filter(m => m.text);
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") return res.status(400).json({ error: { type: "invalid_request", message: "Send messages: [{\"role\":\"user\",\"content\":\"...\"}], ending with a user message." } });
    if (await balance(a.userId) < 1) return res.status(402).json({ error: { type: "no_credits", message: "Your Fortloom credits are used up. Recharge at " + SITE + "/developers" } });
    arr.push(now); hits.set(a.keyId, arr); if (hits.size > 10000) hits.clear();
    busyKey.add(a.keyId); inflight++;
    const t0 = Date.now(), last = msgs[msgs.length - 1].text, id = "flc_" + crypto.randomBytes(9).toString("hex");
    const lang = typeof b.lang === "string" && b.lang.trim() ? b.lang.trim().slice(0, 80) : (/[\u0900-\u097F]/.test(last) ? "Hindi in Devanagari script" : "the same language as the user");
    const payload = JSON.stringify({ messages: msgs, lang, temperature: Math.min(1, Math.max(0, Number(b.temperature) || 0.3)), nolog: true });
    async function charge(usage, ok) {
      const pt = Number(usage && usage.prompt_tokens) || 0, ct = Number(usage && usage.completion_tokens) || 0, cr = ok ? Math.max(1, Math.ceil((pt + ct) / 1000)) : 0;
      if (cr) { await pool.execute("UPDATE fl_credits SET balance = balance - ? WHERE user_id = ?", [cr, a.userId]); await pool.execute("INSERT INTO fl_ledger (user_id, delta, reason, ref) VALUES (?, ?, 'api', ?)", [a.userId, -cr, id]); }
      await pool.execute("INSERT INTO fl_usage (user_id, key_id, prompt_tokens, completion_tokens, credits, ms, ok) VALUES (?, ?, ?, ?, ?, ?, ?)", [a.userId, a.keyId, pt, ct, cr, Date.now() - t0, ok ? 1 : 0]);
      pool.execute("UPDATE fl_keys SET last_used = NOW() WHERE id = ?", [a.keyId]).catch(() => {});
      return { prompt_tokens: pt, completion_tokens: ct, credits: cr };
    }
    try {
      if (b.stream) {
        const ag = await fetch(AGENT + "/answer_stream", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: AbortSignal.timeout(180000) });
        if (!ag.ok || !ag.body) throw new Error("agent " + ag.status);
        res.status(200); res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8"); res.setHeader("Cache-Control", "no-cache, no-transform"); res.setHeader("X-Accel-Buffering", "no");
        const emit = o => { res.write(JSON.stringify(o) + "\n"); if (typeof res.flush === "function") res.flush(); };
        const dec = new TextDecoder(); let buf = "", fin = null;
        for await (const chunk of ag.body) {
          buf += dec.decode(chunk, { stream: true }); let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
            let ev; try { ev = JSON.parse(line); } catch (e) { continue; }
            if (ev.t === "delta") emit({ type: "delta", text: String(ev.text || "") });
            else if (ev.t === "status") emit({ type: "status", text: String(ev.text || "").slice(0, 120) });
            else if (ev.t === "done") fin = ev;
            else if (ev.t === "error") { await charge(null, false); emit({ type: "error", error: { type: "server", message: "Fortloom could not answer right now." } }); return res.end(); }
          }
        }
        if (!fin) { await charge(null, false); emit({ type: "error", error: { type: "server", message: "Fortloom could not answer right now." } }); return res.end(); }
        const usage = await charge(fin.usage, true);
        emit({ type: "done", id, model: "fortloom-1", reply: String(fin.reply || fin.answer || fin.text || "").trim(), sources: (fin.sources || []).slice(0, 4), usage, balance: await balance(a.userId) });
        return res.end();
      }
      const ag = await fetch(AGENT + "/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: AbortSignal.timeout(180000) });
      const out = await ag.json().catch(() => ({}));
      if (!ag.ok) { await charge(null, false); return res.status(502).json({ error: { type: "server", message: "Fortloom could not answer right now." } }); }
      const usage = await charge(out.usage, true);
      res.json({ id, model: "fortloom-1", reply: String(out.reply || out.answer || out.text || "").trim(), sources: (out.sources || []).slice(0, 4), usage, balance: await balance(a.userId) });
    } finally { busyKey.delete(a.keyId); inflight--; }
  }));
};
