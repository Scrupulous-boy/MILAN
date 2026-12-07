/* MILAN Music (own catalog, no external API).
   Users upload their own music; ffmpeg turns it into 320 kbps MP3 with even loudness; files live in the user's DWN space (music/),
   count against the user's storage quota, and stream from MILAN with HTTP Range support. Copyright reports hide a track after 3 reports.
   Loaded by milan_backend.js: require("./milan_tunes.js")(app, { pool, express, authFromReq, dwnSpaceDir, checkQuota, storageSummary }) */
"use strict";
module.exports = function (app, ctx) {
  const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto"), cp = require("child_process");
  const { pool, express, authFromReq, dwnSpaceDir, checkQuota, storageSummary } = ctx;
  for (const [k, v] of Object.entries({ pool, express, authFromReq, dwnSpaceDir, checkQuota, storageSummary }))
    if (!v) throw new Error("MILAN Music needs " + k);
  const FFMPEG = fs.existsSync("/usr/local/bin/ffmpeg") ? "/usr/local/bin/ffmpeg" : "ffmpeg";
  const MAX_SECONDS = 15 * 60, DAILY = 20;
  const clean = (v, n) => String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const q = async (sql, args) => { const r = await pool.query(sql, args || []); return Array.isArray(r) && Array.isArray(r[0]) ? r[0] : r; };
  const ownerOf = d => typeof d === "string" ? d : String(d.did || d.space_id || d.spaceId || d.id || JSON.stringify(d));
  const safe = fn => (req, res) => Promise.resolve().then(() => fn(req, res)).catch(e => {
    console.error("MILAN Music", req.method, req.path, e && e.message);
    if (!res.headersSent) res.status(500).json({ error: "Something went wrong. Please try again." });
  });
  const SECRET_FILE = path.join(os.homedir(), ".milan_tunes_secret");
  if (!fs.existsSync(SECRET_FILE)) fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  const SECRET = fs.readFileSync(SECRET_FILE, "utf8").trim();
  const sig = (id, exp) => crypto.createHmac("sha256", SECRET).update(id + "." + exp).digest("hex").slice(0, 32);
  const signed = id => { const exp = Math.floor(Date.now() / 1000) + 12 * 3600; return "/api/tunes/stream/" + id + "?exp=" + exp + "&sig=" + sig(id, exp); };
  const ready = (async () => {
    await q("CREATE TABLE IF NOT EXISTS milan_tracks(id CHAR(12) PRIMARY KEY, owner VARCHAR(190) NOT NULL, title VARCHAR(200) NOT NULL, " +
      "artist VARCHAR(160) NOT NULL, genre VARCHAR(60) NOT NULL DEFAULT '', duration_s INT NOT NULL DEFAULT 0, bytes INT NOT NULL DEFAULT 0, " +
      "file_path VARCHAR(500) NOT NULL, is_public TINYINT(1) NOT NULL DEFAULT 1, plays INT NOT NULL DEFAULT 0, reports INT NOT NULL DEFAULT 0, " +
      "status VARCHAR(12) NOT NULL DEFAULT 'ready', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FULLTEXT KEY ft_tracks(title, artist, genre), " +
      "KEY idx_owner(owner), KEY idx_public(is_public, status, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    await q("CREATE TABLE IF NOT EXISTS milan_track_reports(id BIGINT AUTO_INCREMENT PRIMARY KEY, track_id CHAR(12) NOT NULL, " +
      "reason VARCHAR(300) NOT NULL DEFAULT '', ip VARCHAR(64) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY idx_track(track_id)) " +
      "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    return true;
  })().catch(e => { console.error("MILAN Music tables:", e.message); return false; });
  let chain = Promise.resolve();
  function transcode(inp, out) {
    const job = chain.then(() => new Promise(resolve => {
      const args = ["-n", "10", FFMPEG, "-hide_banner", "-nostdin", "-y", "-i", inp, "-vn", "-map_metadata", "-1", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-ac", "2", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "320k", "-t", String(MAX_SECONDS), out];
      let p; try { p = cp.spawn("nice", args); } catch (e) { return resolve({ ok: false, error: "Audio processing is not available right now." }); }
      let err = ""; const timer = setTimeout(() => { try { p.kill("SIGKILL"); } catch (e) {} }, 300000);
      p.stderr.on("data", c => { if (err.length < 30000) err += c; });
      p.on("error", () => { clearTimeout(timer); resolve({ ok: false, error: "Audio processing is not available right now." }); });
      p.on("close", code => {
        clearTimeout(timer);
        const m = err.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
        const secs = m ? Math.round(+m[1] * 3600 + +m[2] * 60 + +m[3]) : 0;
        if (code === 0 && fs.existsSync(out) && fs.statSync(out).size > 5000 && secs > 0) resolve({ ok: true, seconds: Math.min(secs, MAX_SECONDS) });
        else resolve({ ok: false, error: /Invalid data|could not find|does not contain any stream/i.test(err) ? "This file is not a supported audio file." : "Could not process this audio file." });
      });
    }));
    chain = job.catch(() => {});
    return job;
  }
  const uploads = new Map();
  const tooMany = own => { const k = own + "|" + new Date().toISOString().slice(0, 10), n = (uploads.get(k) || 0) + 1;
    if (uploads.size > 5000) uploads.clear(); uploads.set(k, n); return n > DAILY; };
  const PUB = "SELECT id, title, artist, genre, duration_s AS duration, plays, UNIX_TIMESTAMP(created_at) AS added FROM milan_tracks WHERE is_public = 1 AND status = 'ready'";
  app.get("/api/tunes/status", safe(async (req, res) => {
    const ok = await ready; if (!ok) return res.status(503).json({ ok: false, error: "MILAN Music database not ready" });
    const r = await q("SELECT COUNT(*) AS n, COALESCE(SUM(plays), 0) AS plays FROM milan_tracks WHERE status = 'ready'");
    res.json({ ok: true, quality: "320 kbps MP3", tracks: Number(r[0].n), plays: Number(r[0].plays) });
  }));
  app.get("/api/tunes/list", safe(async (req, res) => {
    await ready; const sort = req.query.sort === "popular" ? "plays DESC, created_at DESC" : "created_at DESC";
    const lim = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    res.json({ items: await q(PUB + " ORDER BY " + sort + " LIMIT " + lim) });
  }));
  app.get("/api/tunes/search", safe(async (req, res) => {
    const s = clean(req.query.q, 80); if (s.length < 2) return res.json({ items: [] });
    await ready;
    const words = s.replace(/[+\-<>()~*"@]/g, " ").split(/\s+/).filter(w => w.length > 2).slice(0, 6);
    let items = words.length ? await q(PUB + " AND MATCH(title, artist, genre) AGAINST(? IN BOOLEAN MODE) ORDER BY plays DESC LIMIT 50", [words.map(w => w + "*").join(" ")]) : [];
    if (!items.length) { const like = "%" + s + "%"; items = await q(PUB + " AND (title LIKE ? OR artist LIKE ? OR genre LIKE ?) ORDER BY plays DESC LIMIT 50", [like, like, like]); }
    res.json({ items });
  }));
  app.get("/api/tunes/mine", safe(async (req, res) => {
    const d = authFromReq(req, res); if (!d) return;
    await ready;
    const rows = await q("SELECT id, title, artist, genre, duration_s AS duration, plays, is_public, status, bytes FROM milan_tracks WHERE owner = ? ORDER BY created_at DESC LIMIT 500", [ownerOf(d)]);
    res.json({ items: rows.map(r => Object.assign(r, { src: signed(r.id) })) });
  }));
  app.get("/api/tunes/stream/:id", safe(async (req, res) => {
    await ready; const id = String(req.params.id).slice(0, 12);
    const t = (await q("SELECT file_path, is_public, status FROM milan_tracks WHERE id = ?", [id]))[0];
    if (!t || t.status !== "ready") return res.status(404).end();
    if (!t.is_public) { const exp = parseInt(req.query.exp, 10) || 0;
      if (exp < Date.now() / 1000 || String(req.query.sig || "") !== sig(id, exp)) return res.status(403).end(); }
    res.sendFile(t.file_path, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": t.is_public ? "public, max-age=86400" : "private, max-age=3600" } },
      err => { if (err && !res.headersSent) res.status(404).end(); });
  }));
  app.post("/api/tunes/upload", express.raw({ type: "application/octet-stream", limit: "60mb" }), safe(async (req, res) => {
    const d = authFromReq(req, res); if (!d) return;
    let tmpIn = "", tmpOut = "";
    try {
      await ready;
      if (String(req.query.rights) !== "1") return res.status(400).json({ error: "Please confirm this is your own music or that you have the rights to share it." });
      const title = clean(req.query.title, 200), artist = clean(req.query.artist, 160), genre = clean(req.query.genre, 60);
      if (!title || !artist) return res.status(400).json({ error: "Song title and artist name are required." });
      if (!Buffer.isBuffer(req.body) || req.body.length < 10000) return res.status(400).json({ error: "Send the audio file as application/octet-stream." });
      const own = ownerOf(d);
      if (tooMany(own)) return res.status(429).json({ error: "You can upload up to " + DAILY + " songs a day." });
      const id = crypto.randomBytes(9).toString("base64url").slice(0, 12);
      tmpIn = path.join(os.tmpdir(), "mt-" + id + ".in"); tmpOut = path.join(os.tmpdir(), "mt-" + id + ".mp3");
      fs.writeFileSync(tmpIn, req.body);
      const info = await transcode(tmpIn, tmpOut);
      if (!info.ok) return res.status(400).json({ error: info.error });
      const dir = dwnSpaceDir(d), size = fs.statSync(tmpOut).size, target = path.join(dir, "music", id + ".mp3");
      const qerr = checkQuota(dir, size, 0); if (qerr) return res.status(qerr.code).json(qerr.body);
      fs.mkdirSync(path.join(dir, "music"), { recursive: true }); fs.copyFileSync(tmpOut, target);
      const pub = String(req.query.public) === "0" ? 0 : 1;
      await q("INSERT INTO milan_tracks(id, owner, title, artist, genre, duration_s, bytes, file_path, is_public) VALUES(?,?,?,?,?,?,?,?,?)",
        [id, own, title, artist, genre, info.seconds, size, target, pub]);
      res.json(Object.assign({ ok: true, track: { id, title, artist, genre, duration: info.seconds, bytes: size, is_public: pub, src: signed(id) } }, storageSummary(dir)));
    } finally { for (const f of [tmpIn, tmpOut]) if (f) { try { fs.rmSync(f, { force: true }); } catch (e) {} } }
  }));
  app.delete("/api/tunes/:id", safe(async (req, res) => {
    const d = authFromReq(req, res); if (!d) return;
    await ready; const id = String(req.params.id).slice(0, 12);
    const t = (await q("SELECT file_path FROM milan_tracks WHERE id = ? AND owner = ?", [id, ownerOf(d)]))[0];
    if (!t) return res.status(404).json({ error: "Song not found" });
    fs.rmSync(t.file_path, { force: true }); await q("DELETE FROM milan_tracks WHERE id = ?", [id]);
    res.json(Object.assign({ ok: true, deleted: id }, storageSummary(dwnSpaceDir(d))));
  }));
  const played = new Map();
  app.post("/api/tunes/play/:id", safe(async (req, res) => {
    const id = String(req.params.id).slice(0, 12), k = String(req.headers["cf-connecting-ip"] || req.ip || "") + "|" + id, now = Date.now();
    if (played.size > 20000) played.clear();
    if (!(played.has(k) && now - played.get(k) < 3600e3)) { played.set(k, now); await ready; await q("UPDATE milan_tracks SET plays = plays + 1 WHERE id = ? AND status = 'ready'", [id]); }
    res.status(204).end();
  }));
  app.post("/api/tunes/report/:id", express.json({ limit: "4kb" }), safe(async (req, res) => {
    await ready;
    const id = String(req.params.id).slice(0, 12), ip = String(req.headers["cf-connecting-ip"] || req.ip || "").slice(0, 64);
    const reason = clean((req.body || {}).reason, 300) || "copyright";
    const dup = await q("SELECT COUNT(*) AS n FROM milan_track_reports WHERE track_id = ? AND ip = ?", [id, ip]);
    if (Number(dup[0].n) === 0) {
      await q("INSERT INTO milan_track_reports(track_id, reason, ip) VALUES(?,?,?)", [id, reason, ip]);
      await q("UPDATE milan_tracks SET reports = reports + 1, status = IF(reports >= 3, 'hidden', status) WHERE id = ?", [id]);
    }
    res.json({ ok: true, message: "Thank you. MILAN will review this song." });
  }));
  console.log("MILAN Music ready: own catalog, 320 kbps, routes /api/tunes/*");
};
