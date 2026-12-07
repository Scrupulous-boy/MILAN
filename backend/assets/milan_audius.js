// MILAN Music: read-only bridge to Audius, the open music network. No key needed; app_name identifies MILAN.
module.exports = function (app) {
  const API = "https://api.audius.co/v1", APP = "MILAN";
  const cache = new Map(), hits = new Map();
  async function aj(path, ttl) {
    const now = Date.now(), c = cache.get(path);
    if (c && c.t > now) return c.v;
    const r = await fetch(API + path + (path.includes("?") ? "&" : "?") + "app_name=" + APP, { headers: { "User-Agent": "MILAN/1.0" }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error("audius " + r.status);
    const j = await r.json();
    if (cache.size > 300) cache.clear();
    cache.set(path, { t: now + ttl, v: j });
    return j;
  }
  const slim = t => ({ id: t.id, title: t.title || "", artist: (t.user && t.user.name) || "", art: (t.artwork && (t.artwork["480x480"] || t.artwork["150x150"])) || "", duration: t.duration || 0, genre: t.genre || "", link: t.permalink ? "https://audius.co" + t.permalink : "https://audius.co" });
  const ok = t => t && t.id && !t.is_delete && t.is_streamable !== false;
  const idOk = id => /^[A-Za-z0-9]{3,24}$/.test(id);
  const limited = req => { const ip = String(req.headers["cf-connecting-ip"] || req.ip || ""), now = Date.now(), a = (hits.get(ip) || []).filter(x => now - x < 60000); a.push(now); hits.set(ip, a); if (hits.size > 5000) hits.clear(); return a.length > 60; };
  app.get("/api/music/trending", async (req, res) => {
    try {
      const g = String(req.query.genre || "").slice(0, 40);
      const j = await aj("/tracks/trending?limit=40" + (g ? "&genre=" + encodeURIComponent(g) : ""), 10 * 60 * 1000);
      res.set("Cache-Control", "public, max-age=300");
      res.json({ tracks: (j.data || []).filter(ok).map(slim) });
    } catch (e) { res.status(502).json({ tracks: [], error: "Music is not reachable right now." }); }
  });
  app.get("/api/music/search", async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 80);
    if (q.length < 2) return res.json({ tracks: [] });
    try { const j = await aj("/tracks/search?limit=40&query=" + encodeURIComponent(q), 5 * 60 * 1000); res.set("Cache-Control", "public, max-age=120"); res.json({ tracks: (j.data || []).filter(ok).map(slim) }); }
    catch (e) { res.status(502).json({ tracks: [], error: "Search is not reachable right now." }); }
  });
  const locs = new Map();
  async function resolve(id) {
    const c = locs.get(id), now = Date.now();
    if (c && c.t > now) return c.u;
    const r = await fetch(API + "/tracks/" + id + "/stream?app_name=" + APP, { redirect: "manual", headers: { "User-Agent": "MILAN/1.0" }, signal: AbortSignal.timeout(8000) });
    const u = r.headers.get("location") || "";
    if (!/^https:\/\//.test(u)) throw new Error("no stream");
    if (locs.size > 3000) locs.clear();
    locs.set(id, { u, t: now + 150000 });
    return u;
  }
  app.get("/api/music/resolve", async (req, res) => {
    const ids = String(req.query.ids || "").split(",").filter(idOk).slice(0, 12);
    res.set("Cache-Control", "no-store");
    if (!ids.length) return res.json({ urls: {} });
    if (limited(req)) return res.status(429).json({ urls: {} });
    const urls = {};
    await Promise.all(ids.map(id => resolve(id).then(u => { urls[id] = u; }, () => {})));
    res.json({ urls });
  });
  app.get("/api/music/stream/:id", async (req, res) => {
    const id = String(req.params.id); if (!idOk(id)) return res.status(400).end();
    if (limited(req)) return res.status(429).end();
    try {
      const r = await fetch(API + "/tracks/" + id + "/stream?app_name=" + APP, { redirect: "manual", headers: { "User-Agent": "MILAN/1.0" }, signal: AbortSignal.timeout(12000) });
      const loc = r.headers.get("location");
      if (!loc) return res.status(502).end();
      res.set("Cache-Control", "no-store"); res.redirect(302, loc);
    } catch (e) { res.status(502).end(); }
  });
  app.get("/api/music/audio/:id", async (req, res) => {
    const id = String(req.params.id); if (!idOk(id)) return res.status(400).end();
    if (limited(req)) return res.status(429).end();
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
    try {
      const h = { "User-Agent": "MILAN/1.0" }; if (req.headers.range) h.Range = String(req.headers.range).slice(0, 60);
      const r = await fetch(API + "/tracks/" + id + "/stream?app_name=" + APP, { headers: h, signal: ac.signal });
      clearTimeout(t);
      res.status(r.status);
      for (const k of ["content-type", "content-length", "content-range", "accept-ranges"]) { const v = r.headers.get(k); if (v) res.set(k, v); }
      res.set("Cache-Control", "no-store");
      if (!r.body) return res.end();
      const { Readable } = require("stream");
      const s = Readable.fromWeb(r.body);
      req.on("close", () => { try { s.destroy(); ac.abort(); } catch (e) {} });
      s.on("error", () => res.end()).pipe(res);
    } catch (e) { clearTimeout(t); if (!res.headersSent) res.status(502).end(); else res.end(); }
  });
};
