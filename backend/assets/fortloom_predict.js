// Predictive typing: forwards a paused, half-typed question to Fortloom so it can warm knowledge before Enter.
module.exports = function (app) {
  const AGENT = process.env.FORTLOOM_AGENT_URL || "http://127.0.0.1:7314";
  const hits = new Map();
  app.post("/api/ai/prefetch", async (req, res) => {
    const ip = String(req.headers["cf-connecting-ip"] || req.ip || "");
    const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 10000);
    if (arr.length >= 8) return res.json({ ok: false, reason: "slow down" });
    arr.push(now); hits.set(ip, arr); if (hits.size > 5000) hits.clear();
    const text = String((req.body || {}).text || "").slice(0, 300).trim();
    if (text.length < 4) return res.json({ ok: false });
    try {
      const r = await fetch(AGENT + "/prefetch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(1500) });
      const d = await r.json().catch(() => ({}));
      res.json({ ok: true, intent: d.intent || null, warming: !!d.warming, cached: !!d.cached });
    } catch (e) { res.json({ ok: false }); }
  });
};
