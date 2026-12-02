/* MILAN music: song search through the official YouTube Data API v3.
   Playback happens in the browser through YouTube's official IFrame player.
   Needs YOUTUBE_API_KEY in backend/.env; without it search answers 503 and
   the frontend falls back to Audius. */
"use strict";
module.exports = function (app) {
  var https = require("https");
  /* The API key is locked to the server's IPv4 address, so always call Google over IPv4. */
  function getJson(url) {
    return new Promise(function (resolve, reject) {
      var req = https.get(url, { family: 4, timeout: 6000 }, function (res) {
        var b = ""; res.setEncoding("utf8");
        res.on("data", function (c) { b += c; if (b.length > 2000000) req.destroy(new Error("too large")); });
        res.on("end", function () { var j = {}; try { j = JSON.parse(b); } catch (e) {} resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, json: j }); });
      });
      req.on("timeout", function () { req.destroy(new Error("timeout")); });
      req.on("error", reject);
    });
  }
  var KEY = process.env.YOUTUBE_API_KEY || "";
  var TTL = 6 * 3600 * 1000, MAX = 500, cache = new Map(), hits = new Map();
  function clean(q) { return String(q || "").replace(/\s+/g, " ").trim().slice(0, 120); }
  function limited(ip) {
    var now = Date.now(), h = hits.get(ip) || [];
    h = h.filter(function (t) { return now - t < 600000; });
    if (h.length >= 40) { hits.set(ip, h); return true; }
    h.push(now); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return false;
  }
  app.get("/api/music/status", function (req, res) { res.json({ ok: true, youtube: !!KEY }); });
  app.get("/api/music/search", async function (req, res) {
    var q = clean(req.query.q);
    if (!q) return res.status(400).json({ error: "Missing q", items: [] });
    if (!KEY) return res.status(503).json({ error: "YouTube search is not configured", items: [] });
    var ck = q.toLowerCase(), hit = cache.get(ck);
    if (hit && Date.now() - hit.at < TTL) { res.set("Cache-Control", "public, max-age=600"); return res.json({ items: hit.items, cached: true }); }
    if (limited(req.ip || "?")) return res.status(429).json({ error: "Too many searches, try again in a few minutes", items: [] });
    try {
      var u = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoSyndicated=true&maxResults=24&safeSearch=moderate&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(KEY);
      var r = await getJson(u), j = r.json;
      if (!r.ok) { console.error("music search", r.status, j && j.error && j.error.message); return res.status(r.status === 403 ? 429 : 502).json({ error: "YouTube search unavailable", items: [] }); }
      var items = (j.items || []).filter(function (it) { return it.id && it.id.videoId; }).map(function (it) {
        var s = it.snippet || {}, th = s.thumbnails || {};
        return { id: it.id.videoId, title: s.title || "", channel: s.channelTitle || "", thumb: (th.high || th.medium || th.default || {}).url || ("https://i.ytimg.com/vi/" + it.id.videoId + "/hqdefault.jpg") };
      });
      if (cache.size >= MAX) cache.delete(cache.keys().next().value);
      cache.set(ck, { at: Date.now(), items: items });
      res.set("Cache-Control", "public, max-age=600"); res.json({ items: items });
    } catch (e) { console.error("music search", e && e.message); res.status(502).json({ error: "YouTube search unavailable", items: [] }); }
  });
};
