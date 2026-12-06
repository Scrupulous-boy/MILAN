/* MILAN Wallet: a closed-loop balance for MILAN services only (no withdrawal, no transfers).
   Every change is one row in wallet_ledger; the balance is the sum of the rows. Amounts are in paise. */
module.exports = function (app, pool, jwt, JWT_SECRET) {
  pool.query("CREATE TABLE IF NOT EXISTS wallet_ledger (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, amount BIGINT NOT NULL, kind VARCHAR(16) NOT NULL, ref VARCHAR(64) NULL, note VARCHAR(120) NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX (user_id, id), UNIQUE KEY uniq_ref (kind, ref)) ENGINE=InnoDB").catch(function (e) { console.error("wallet table:", e.message); });
  function uid(req) {
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""); if (!t) return null;
    try { var d = jwt.verify(t, JWT_SECRET); return d.id || d.userId || null; } catch (e) { return null; }
  }
  app.get("/api/wallet", async function (req, res) {
    res.set("Cache-Control", "no-store");
    var id = uid(req); if (!id) return res.status(401).json({ error: "Please log in again." });
    try {
      var [b] = await pool.execute("SELECT COALESCE(SUM(amount), 0) AS bal FROM wallet_ledger WHERE user_id = ?", [id]);
      var [e] = await pool.execute("SELECT amount, kind, note, created_at FROM wallet_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 25", [id]);
      res.json({ currency: "INR", balance: Number(b[0].bal) / 100, entries: e.map(function (x) { return { amount: Number(x.amount) / 100, kind: x.kind, note: x.note, at: x.created_at }; }), topup: { enabled: true, min: 10, max: 10000 } });
    } catch (err) { res.status(500).json({ error: "Could not load your wallet." }); }
  });
};
