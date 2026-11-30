/* MILAN posts v2 (MILAN-POSTS-ENGINE): every post is a record in its owner's own DWN engine (LevelDB).
   Media files live in that user's engine folder. MySQL is only read for user names and the friend list. */
var jwt = require("jsonwebtoken");
var http = require("http");
var crypto = require("crypto");

module.exports = function (app, pool, dwnSpaceDir, path, fs, checkQuota) {
  var JWT_SECRET = process.env.JWT_SECRET || "milan-secret-2026";
  var MAX_BYTES = 500 * 1024 * 1024;
  var MODES = { private: 1, friends: 1, public: 1 };
  var TYPES = {
    "image/jpeg": ["image", "jpg"], "image/png": ["image", "png"], "image/webp": ["image", "webp"], "image/gif": ["image", "gif"], "image/avif": ["image", "avif"],
    "video/mp4": ["video", "mp4"], "video/webm": ["video", "webm"], "video/quicktime": ["video", "mov"], "video/3gpp": ["video", "3gp"],
    "audio/mpeg": ["audio", "mp3"], "audio/mp3": ["audio", "mp3"], "audio/mp4": ["audio", "m4a"], "audio/x-m4a": ["audio", "m4a"],
    "audio/aac": ["audio", "aac"], "audio/wav": ["audio", "wav"], "audio/webm": ["audio", "weba"], "audio/ogg": ["audio", "ogg"]
  };
  function typeOf(mime) {
    mime = String(mime || "").toLowerCase().split(";")[0].trim();
    var t = TYPES[mime];
    return t ? { mime: mime, kind: t[0], ext: t[1] } : { mime: "application/octet-stream", kind: "file", ext: "bin" };
  }
  var REG = "/etc/milan-dwn/registry.tsv", INST = "/etc/milan-dwn/instances", USERS = "/var/lib/milan-dwn/users";
  var PROTO = "milan-post";
  var MEDIA_RE = /^media-[0-9a-f]{24}_\d{13}_[0-9a-f]{6}\.[a-z0-9]{2,5}$/;

  function registry() {
    try {
      return fs.readFileSync(REG, "utf8").split("\n").map(function (l) { var p = l.split("\t"); return { did: p[0], port: Number(p[1]), space: p[2] }; })
        .filter(function (e) { return /^did:milan:[0-9a-f]{32}$/.test(e.did) && e.port > 0 && /^space-[0-9a-f]{24}$/.test(e.space || ""); });
    } catch (e) { return []; }
  }
  function withToken(e) {
    if (!e) return null;
    try {
      var m = /^DWN_RPC_TOKEN=([0-9a-f]+)$/m.exec(fs.readFileSync(path.join(INST, e.space + ".env"), "utf8"));
      return m ? { did: e.did, port: e.port, space: e.space, token: m[1] } : null;
    } catch (x) { return null; }
  }
  function engineByDid(did) { return withToken(registry().find(function (e) { return e.did === did; })); }
  function engineBySpace(space) { return withToken(registry().find(function (e) { return e.space === space; })); }
  function call(eng, route, body) {
    return new Promise(function (resolve, reject) {
      var data = JSON.stringify(body);
      var rq = http.request({ host: "127.0.0.1", port: eng.port, path: "/internal/records/" + route, method: "POST", timeout: 8000,
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data), Authorization: "Bearer " + eng.token } }, function (rs) {
        var buf = ""; rs.setEncoding("utf8");
        rs.on("data", function (c) { buf += c; });
        rs.on("end", function () { try { resolve({ status: rs.statusCode, body: JSON.parse(buf || "{}") }); } catch (e) { reject(e); } });
      });
      rq.on("timeout", function () { rq.destroy(new Error("engine timeout")); });
      rq.on("error", reject);
      rq.end(data);
    });
  }
  function mediaDir(space) { return path.join(USERS, space, "media"); }
  function newId(space) { return space.slice(6) + "_" + String(Date.now()).padStart(13, "0") + "_" + crypto.randomBytes(3).toString("hex"); }
  function parseId(id) {
    var m = /^([0-9a-f]{24})_(\d{13})_([0-9a-f]{6})$/.exec(String(id || ""));
    return m ? { space: "space-" + m[1], ms: Number(m[2]) } : null;
  }
  function userFrom(req, allowQuery) {
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!t && allowQuery) t = String(req.query.t || "");
    if (!t) return null;
    try {
      var d = jwt.verify(t, JWT_SECRET);
      return d && d.id && d.did ? d : null;
    } catch (e) { return null; }
  }
  async function friendDids(did) {
    var r = await pool.query("SELECT from_did, to_did FROM connections WHERE status = 'accepted' AND (from_did = ? OR to_did = ?)", [did, did]);
    return r[0].map(function (x) { return x.from_did === did ? x.to_did : x.from_did; });
  }
  async function nameMap(dids) {
    if (!dids.length) return {};
    var r = await pool.query("SELECT did, name FROM users WHERE did IN (?)", [dids]);
    var m = {}; r[0].forEach(function (u) { m[u.did] = u.name; }); return m;
  }
  function toItem(rec, name, me) {
    var p = rec.data || {}, md = p.media && p.media.file ? p.media : null;
    return {
      id: rec.recordId, did: rec.owner, name: name || "MILAN user",
      avatar: "/api/social/avatar/" + encodeURIComponent(rec.owner),
      text: p.text || "", accessMode: p.accessMode,
      createdAt: new Date(Number(rec.createdMs || p.createdMs)).toISOString(), mine: rec.owner === me.did,
      media: md ? { kind: md.kind, mime: md.mime, bytes: Number(md.bytes || 0), name: md.name, url: "/api/posts/" + encodeURIComponent(rec.recordId) + "/media" } : null
    };
  }
  async function getPost(eng, id) {
    var r = await call(eng, "read", { recordId: id });
    return r.status === 200 && r.body && r.body.data ? r.body : null;
  }
  function putPost(eng, rec) {
    return call(eng, "write", { recordId: rec.recordId, protocol: PROTO, protocolPath: "post", createdMs: rec.createdMs, data: rec.data });
  }
  function dropPost(eng, id) { return call(eng, "delete", { recordId: id }).catch(function () {}); }

  /* 1) create a post in the owner's own DWN engine */
  app.post("/api/posts", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var dir = dwnSpaceDir(d);
    if (!dir) return res.status(400).json({ error: "Invalid space" });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var b = req.body || {};
      var text = String(b.text || "").slice(0, 5000).trim();
      var mode = MODES[b.accessMode] ? b.accessMode : "private";
      var m = b.media && typeof b.media === "object" ? b.media : null;
      if (!text && !m) return res.status(400).json({ error: "Write something or choose media first." });
      var t = null, size = 0, name = null;
      if (m) {
        t = typeOf(m.mime);
        size = Number(m.size);
        if (!(size > 0) || size > MAX_BYTES) return res.status(413).json({ error: "File is too large (max 500 MB)." });
        var qerr = checkQuota(dir, size, 0);
        if (qerr) return res.status(qerr.code).json(qerr.body);
        name = String(m.name || "file").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 200);
      }
      var now = Date.now(), id = newId(d.space_id);
      var data = { text: text, accessMode: mode, createdMs: now, status: m ? "uploading" : "ready",
        media: m ? { name: name, mime: t.mime, kind: t.kind, bytes: size, file: null } : null };
      var w = await putPost(eng, { recordId: id, createdMs: now, data: data });
      if (w.status !== 201) return res.status(502).json({ error: "Your DWN could not store the post." });
      res.json({ id: id, status: data.status, upload: m ? "/api/posts/" + encodeURIComponent(id) + "/media" : null });
    } catch (e) { console.error("posts create:", e.message); res.status(500).json({ error: "Could not publish. Try again." }); }
  });

  /* background video compression: one at a time, low priority */
  var __cq = [], __cb = false;
  function milanCompress(eng, id, target) { __cq.push({ eng: eng, id: id, target: target }); if (!__cb) __cnext(); }
  function __cnext() {
    var j = __cq.shift();
    if (!j) { __cb = false; return; }
    __cb = true;
    var out = j.target + ".opt.mp4";
    var cp = require("child_process").spawn("nice", ["-n", "19", "/usr/local/bin/ffmpeg", "-y", "-i", j.target, "-vf", "scale=-2:'min(720,ih)'",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-threads", "1", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out], { stdio: "ignore" });
    cp.on("error", function () { __cnext(); });
    cp.on("close", function (code) {
      try {
        if (code === 0 && fs.existsSync(out)) {
          var a = fs.statSync(j.target).size, b = fs.statSync(out).size;
          if (b > 0 && b < a) {
            fs.renameSync(out, j.target);
            getPost(j.eng, j.id).then(function (p) {
              if (!p || !p.data.media) return;
              p.data.media.bytes = b;
              return putPost(j.eng, { recordId: j.id, createdMs: p.createdMs, data: p.data });
            }).catch(function () {});
          } else { fs.unlinkSync(out); }
        } else if (fs.existsSync(out)) { fs.unlinkSync(out); }
      } catch (e) {}
      __cnext();
    });
  }

  /* 2) stream the media file into the owner's engine folder */
  app.put("/api/posts/:id/media", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(400).json({ error: "Bad request" });
    var eng = engineByDid(d.did);
    if (!eng) return res.status(503).json({ error: "Your DWN is not available." });
    var p = null;
    try { p = await getPost(eng, id); } catch (e) { return res.status(500).json({ error: "Server error" }); }
    if (!p || p.data.status !== "uploading" || !p.data.media) return res.status(404).json({ error: "Upload not found" });
    var md = p.data.media, t = typeOf(md.mime);
    var limit = Math.min(MAX_BYTES, Number(md.bytes) + 1024);
    var cl = parseInt(req.headers["content-length"], 10) || 0;
    if (cl > limit) { dropPost(eng, id); return res.status(413).json({ error: "File is larger than declared." }); }
    var dir = mediaDir(d.space_id);
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
    var file = "media-" + id + "." + t.ext, target = path.join(dir, file), tmp = target + ".part";
    var done = false, n = 0;
    var ws = fs.createWriteStream(tmp);
    function fail(code, msg) {
      if (done) return;
      done = true;
      try { req.unpipe(ws); req.resume(); } catch (e) {}
      try { ws.destroy(); } catch (e) {}
      try { fs.unlinkSync(tmp); } catch (e) {}
      dropPost(eng, id);
      if (!res.headersSent) res.status(code).json({ error: msg });
    }
    ws.on("error", function () { fail(500, "Could not save the file."); });
    req.on("data", function (ch) { n += ch.length; if (n > limit) fail(413, "File is larger than declared."); });
    req.on("close", function () { if (!req.complete) fail(400, "Upload interrupted."); });
    ws.on("finish", async function () {
      if (done) return;
      if (!n) return fail(400, "The file is empty.");
      done = true;
      try {
        fs.renameSync(tmp, target);
        md.file = file; md.bytes = n; p.data.status = "ready";
        var w = await putPost(eng, { recordId: id, createdMs: p.createdMs, data: p.data });
        if (w.status !== 201) throw new Error("engine write " + w.status);
        res.json({ ok: true, id: id, bytes: n });
        try { if (String(md.mime) === "video/mp4" && /\.mp4$/.test(target)) milanCompress(eng, id, target); } catch (e) {}
      } catch (e) {
        console.error("posts upload:", e.message);
        try { fs.unlinkSync(target); } catch (x) {}
        dropPost(eng, id);
        if (!res.headersSent) res.status(500).json({ error: "Could not save the file." });
      }
    });
    req.pipe(ws);
  });

  /* 3) feed: gathered from each owner's own engine */
  app.get("/api/posts", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var scope = req.query.scope === "mine" || req.query.scope === "public" ? req.query.scope : "home";
      var limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 10));
      var before = parseInt(req.query.before, 10) || 0;
      var sources;
      if (scope === "mine") sources = [d.did];
      else if (scope === "public") sources = registry().map(function (e) { return e.did; });
      else sources = [d.did].concat(await friendDids(d.did));
      var seen = {};
      sources = sources.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
      var lists = await Promise.all(sources.map(async function (did) {
        var eng = engineByDid(did);
        if (!eng) return [];
        try {
          var r = await call(eng, "query", { protocol: PROTO, beforeMs: before, limit: limit + 1 });
          return ((r.body && r.body.items) || []).filter(function (it) {
            var p = it.data || {};
            if (p.status !== "ready") return false;
            if (did === d.did) return scope !== "public" || p.accessMode === "public";
            if (scope === "public") return p.accessMode === "public";
            return p.accessMode === "public" || p.accessMode === "friends";
          }).map(function (it) { it.owner = did; return it; });
        } catch (e) { return []; }
      }));
      var all = [].concat.apply([], lists).sort(function (a, b) { return b.createdMs - a.createdMs; });
      var more = all.length > limit;
      all = all.slice(0, limit);
      var owners = all.map(function (x) { return x.owner; }).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
      var names = await nameMap(owners);
      res.set("Cache-Control", "no-store");
      res.json({ items: all.map(function (x) { return toItem(x, names[x.owner], d); }), hasMore: more, nextBefore: all.length ? all[all.length - 1].createdMs : null });
    } catch (e) { console.error("posts feed:", e.message); res.status(500).json({ error: "Could not load posts." }); }
  });

  /* 4) media download / video streaming (token in header or ?t=) */
  app.get("/api/posts/:id/media", async function (req, res) {
    var d = userFrom(req, true);
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid) return res.status(400).end();
    try {
      var eng = engineBySpace(pid.space);
      if (!eng) return res.status(404).end();
      var p = await getPost(eng, id);
      var md = p && p.data && p.data.status === "ready" ? p.data.media : null;
      if (!md || !md.file || !MEDIA_RE.test(md.file)) return res.status(404).end();
      var mode = p.data.accessMode;
      var ok = mode === "public" || (d && d.did === eng.did);
      if (!ok && d && mode === "friends") ok = (await friendDids(d.did)).indexOf(eng.did) > -1;
      if (!ok) return res.status(d ? 403 : 401).end();
      var f = path.join(mediaDir(pid.space), md.file);
      if (!fs.existsSync(f)) return res.status(404).end();
      var headers = {
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
        "Content-Type": md.kind === "file" ? "application/octet-stream" : md.mime
      };
      if (md.kind === "file") headers["Content-Disposition"] = "attachment; filename*=UTF-8''" + encodeURIComponent(md.name || "file").replace(/'/g, "%27");
      res.sendFile(f, { headers: headers });
    } catch (e) { console.error("posts media:", e.message); if (!res.headersSent) res.status(500).end(); }
  });

  /* 5) delete own post from own engine */
  app.delete("/api/posts/:id", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(404).json({ error: "Post not found" });
    var eng = engineByDid(d.did);
    if (!eng) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var p = await getPost(eng, id);
      if (!p) return res.status(404).json({ error: "Post not found" });
      var md = p.data.media;
      if (md && md.file && MEDIA_RE.test(md.file)) {
        [md.file, md.file + ".part"].forEach(function (n) { try { fs.unlinkSync(path.join(mediaDir(pid.space), n)); } catch (e) {} });
      }
      await dropPost(eng, id);
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: "Could not delete." }); }
  });

  /* drop uploads that never finished (older than 6 hours) */
  setInterval(function () {
    var cutoff = Date.now() - 6 * 3600 * 1000;
    registry().forEach(function (e) {
      var eng = withToken(e);
      if (!eng) return;
      call(eng, "query", { protocol: PROTO, beforeMs: cutoff, limit: 200 }).then(function (r) {
        ((r.body && r.body.items) || []).forEach(function (it) {
          if (it.data && it.data.status === "uploading") dropPost(eng, it.recordId);
        });
      }).catch(function () {});
    });
  }, 3600 * 1000).unref();

  /* one-time copy of posts from the old MySQL table into each owner's engine */
  setTimeout(async function () {
    var flag = path.join(require("os").homedir(), ".config", "milan", "posts-migrated.flag");
    if (fs.existsSync(flag)) return;
    try {
      var r = await pool.query("SELECT * FROM posts WHERE status = 'ready' ORDER BY id ASC");
      var n = 0;
      for (var i = 0; i < r[0].length; i++) {
        var p = r[0][i];
        if (!/^space-[0-9a-f]{24}$/.test(String(p.space_id || ""))) continue;
        var eng = engineByDid(p.did);
        if (!eng) continue;
        var ms = new Date(p.created_at).getTime() || Date.now();
        var id = p.space_id.slice(6) + "_" + String(ms).padStart(13, "0") + "_" + crypto.createHash("sha1").update(String(p.id)).digest("hex").slice(0, 6);
        var media = null;
        if (p.media_file) {
          var src = path.join(dwnSpaceDir({ space_id: p.space_id }) || "/nonexistent", "posts", p.media_file);
          var t = typeOf(p.media_mime), file = "media-" + id + "." + t.ext;
          if (fs.existsSync(src)) {
            fs.mkdirSync(mediaDir(p.space_id), { recursive: true });
            fs.copyFileSync(src, path.join(mediaDir(p.space_id), file));
            media = { name: p.media_name, mime: t.mime, kind: t.kind, bytes: Number(p.media_bytes || 0), file: file };
          }
        }
        if (!p.body && !media) continue;
        var w = await putPost(eng, { recordId: id, createdMs: ms, data: { text: p.body || "", accessMode: MODES[p.access_mode] ? p.access_mode : "private", createdMs: ms, status: "ready", media: media } });
        if (w.status === 201) n++;
      }
      fs.mkdirSync(path.dirname(flag), { recursive: true });
      fs.writeFileSync(flag, String(n));
      console.log("MILAN posts migrated to DWN engines:", n);
    } catch (e) { console.error("posts migrate:", e.message); }
  }, 5000);
};
