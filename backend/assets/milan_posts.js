/* MILAN posts v2 (MILAN-POSTS-ENGINE): every post is a record in its owner's own DWN engine (LevelDB).
   Media files live in that user's engine folder. MySQL is only read for user names and the friend list. */
var jwt = require("jsonwebtoken");
var http = require("http");
var crypto = require("crypto");

module.exports = function (app, pool, dwnSpaceDir, path, fs, checkQuota) {
  var JWT_SECRET = (function () { var s = process.env.JWT_SECRET || ""; if (s.length < 16) { console.error("FATAL: JWT_SECRET missing or too short - refusing to start"); process.exit(1); } return s; })();
  var MAX_BYTES = 500 * 1024 * 1024;
  var MODES = { private: 1, friends: 1, public: 1, close: 1 };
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
    var eng = engineByDid(did);
    if (!eng) return [];
    var r = await call(eng, "query", { protocol: "milan-connection", limit: 200 });
    return ((r.body && r.body.items) || []).map(function (it) { return it.data || {}; })
      .filter(function (c) { return c.status === "accepted"; }).map(function (c) { return c.fromDid === did ? c.toDid : c.fromDid; });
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
      media: md ? { kind: md.kind, mime: md.mime, bytes: Number(md.bytes || 0), name: md.name, url: "/api/posts/" + encodeURIComponent(rec.recordId) + "/media" } : null,
      youtube: ytClean(p.youtube), song: songClean(p.song),
      likes: Array.isArray(p.likes) ? p.likes.length : 0, liked: Array.isArray(p.likes) && p.likes.indexOf(me.did) > -1,
      comments: Array.isArray(p.comments) ? p.comments.length : 0,
      story: !!p.story, archived: !!p.archived, sticker: stickerOut(p, me && me.did, !!(me && rec.owner === me.did)), collab: p.collab && p.collab.ok ? { did: p.collab.did, name: p.collab.name || "" } : null,
      reposts: Array.isArray(p.reposts) ? p.reposts.length : 0, reposted: Array.isArray(p.reposts) && p.reposts.indexOf(me.did) > -1,
      mentions: Array.isArray(p.mentions) ? p.mentions.slice(0, 20) : [],
      highlight: p.hl && p.hl.id ? { id: String(p.hl.id), title: String(p.hl.title || "") } : null,
      /* MILAN-CAROUSEL: extra slides of this post */
      carousel: (Array.isArray(p.extra) ? p.extra : []).slice(0, 9).map(function (x) { return { id: x.id, kind: x.kind, mime: x.mime, url: "/api/posts/" + encodeURIComponent(x.id) + "/media" }; }),
      tags: Array.isArray(p.tags) ? p.tags.slice(0, 20) : []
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

  var BLOB_CHUNK = 512 * 1024;
  function blobReq(eng, route, headers, body) {
    return new Promise(function (resolve) {
      var isBuf = Buffer.isBuffer(body);
      var data = isBuf ? body : Buffer.from(JSON.stringify(body || {}));
      var h = Object.assign({ "Content-Type": isBuf ? "application/octet-stream" : "application/json", "Content-Length": data.length, Authorization: "Bearer " + eng.token }, headers || {});
      var rq = http.request({ host: "127.0.0.1", port: eng.port, path: "/internal/blobs/" + route, method: "POST", timeout: 15000, headers: h }, function (rs) {
        var parts = []; rs.on("data", function (c) { parts.push(c); });
        rs.on("end", function () { resolve({ status: rs.statusCode, body: Buffer.concat(parts) }); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("engine timeout")); });
      rq.on("error", function () { resolve(null); });
      rq.end(data);
    });
  }
  async function blobPutFile(eng, blobId, file, mime) {
    await blobReq(eng, "delete", null, { blobId: blobId });
    var fd = fs.openSync(file, "r"), size = fs.fstatSync(fd).size, n = Math.max(1, Math.ceil(size / BLOB_CHUNK)), buf = Buffer.alloc(BLOB_CHUNK);
    try {
      for (var i = 0; i < n; i++) {
        var got = fs.readSync(fd, buf, 0, BLOB_CHUNK, i * BLOB_CHUNK);
        var r = await blobReq(eng, "chunk", { "X-Blob-Id": blobId, "X-Blob-Index": String(i) }, Buffer.from(buf.subarray(0, got)));
        if (!r || r.status !== 201) return false;
      }
    } finally { fs.closeSync(fd); }
    var c = await blobReq(eng, "commit", null, { blobId: blobId, chunks: n, size: size, mime: mime });
    return !!(c && c.status === 201);
  }
  async function blobMeta(eng, blobId) {
    var m = await blobReq(eng, "meta", null, { blobId: blobId });
    if (!m || m.status !== 200) return null;
    try { return JSON.parse(m.body.toString("utf8")); } catch (e) { return null; }
  }
  function blobDelete(eng, blobId) { return blobReq(eng, "delete", null, { blobId: blobId }); }
  function tmpFile(id, ext) { return path.join(require("os").tmpdir(), "milan-up-" + id + "." + ext); }

  /* MILAN-VOICE: chat voice notes; the audio is a blob in the sender's own DWN, and only the sender and the one recipient can play it */
  function voiceTag(did) { return crypto.createHash("sha256").update("milan-voice|" + did).digest("hex").slice(0, 16); }
  var VOICE_MAX = 4 * 1024 * 1024;
  app.post("/api/voice", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var to = String(req.query.to || ""), t = typeOf(req.headers["content-type"]);
    if (!/^did:milan:[0-9a-f]{32}$/.test(to) || to === d.did) return res.status(400).json({ error: "Invalid recipient." });
    if (t.kind !== "audio") return res.status(415).json({ error: "Only audio can be sent as a voice message." });
    var cl = parseInt(req.headers["content-length"], 10) || 0;
    if (cl <= 0 || cl > VOICE_MAX) return res.status(413).json({ error: "Voice message is too long." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try { if ((await friendDids(d.did)).indexOf(to) < 0) return res.status(403).json({ error: "You can send voice messages only to friends." }); }
    catch (e) { return res.status(500).json({ error: "Could not check this chat." }); }
    var parts = [], n = 0, over = false;
    req.on("data", function (c) { n += c.length; if (n > VOICE_MAX) { over = true; parts = []; } else if (!over) parts.push(c); });
    req.on("error", function () { if (!res.headersSent) res.status(400).json({ error: "Upload interrupted." }); });
    req.on("end", async function () {
      if (over || n === 0) return res.status(413).json({ error: "Voice message is too long." });
      var key = crypto.randomBytes(12).toString("hex") + "-" + voiceTag(to), file = tmpFile("voice-" + key, t.ext);
      try {
        fs.writeFileSync(file, Buffer.concat(parts));
        if (!(await blobPutFile(eng, "voice-" + key, file, t.mime))) throw new Error("blob store write failed");
        res.status(201).json({ ref: d.did + "/" + key });
      } catch (e) { console.error("voice upload:", e.message); blobDelete(eng, "voice-" + key); if (!res.headersSent) res.status(500).json({ error: "Could not save the voice message." }); }
      finally { try { fs.unlinkSync(file); } catch (e) {} }
    });
  });
  app.delete("/api/voice/:did/:key", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var did = String(req.params.did || ""), key = String(req.params.key || "");
    if (did !== d.did || !/^[0-9a-f]{24}-[0-9a-f]{16}$/.test(key)) return res.status(403).json({ error: "You can remove only your own voice messages." });
    var eng = engineByDid(did); if (!eng) return res.status(503).json({ error: "Your DWN is not available." });
    try { await blobDelete(eng, "voice-" + key); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: "Could not remove the voice message." }); }
  });
  app.get("/api/voice/:did/:key", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).end();
    var did = String(req.params.did || ""), key = String(req.params.key || "");
    if (!/^did:milan:[0-9a-f]{32}$/.test(did) || !/^[0-9a-f]{24}-[0-9a-f]{16}$/.test(key)) return res.status(400).end();
    if (d.did !== did && voiceTag(d.did) !== key.slice(25)) return res.status(403).end();
    try {
      var eng = engineByDid(did); if (!eng) return res.status(404).end();
      var blob = "voice-" + key, meta = await blobMeta(eng, blob);
      if (!meta) return res.status(404).end();
      var mt = typeOf(meta.mime), size = Number(meta.size), start = 0, end = size - 1, status = 200;
      var rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
      if (rg && size > 0) {
        if (rg[1] === "") { start = Math.max(0, size - Number(rg[2] || 0)); }
        else { start = Number(rg[1]); if (rg[2] !== "") end = Math.min(end, Number(rg[2])); }
        if (start > end || start >= size) { res.set("Content-Range", "bytes */" + size); return res.status(416).end(); }
        status = 206;
      }
      res.status(status);
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Cache-Control", "private, max-age=3600");
      res.set("Accept-Ranges", "bytes");
      res.set("Content-Type", mt.kind === "audio" ? mt.mime : "audio/mp4");
      if (status === 206) res.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
      res.set("Content-Length", String(end - start + 1));
      if (req.method === "HEAD") return res.end();
      for (var ci = Math.floor(start / BLOB_CHUNK); ci <= Math.floor(end / BLOB_CHUNK); ci++) {
        if (res.writableEnded || req.destroyed) break;
        var cr = await blobReq(eng, "get", { "X-Blob-Id": blob, "X-Blob-Index": String(ci) }, Buffer.alloc(0));
        if (!cr || cr.status !== 200) break;
        var cs = ci * BLOB_CHUNK, from = Math.max(0, start - cs), to = Math.min(cr.body.length, end - cs + 1);
        if (!res.write(cr.body.subarray(from, to))) await new Promise(function (ok) { res.once("drain", ok); res.once("close", ok); });
      }
      res.end();
    } catch (e) { console.error("voice media:", e.message); if (!res.headersSent) res.status(500).end(); }
  });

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
      if (mode === "close" && !(b.story && b.media)) mode = "friends";
      var m = b.media && typeof b.media === "object" ? b.media : null;
      var yt = ytClean(b.youtube);
      if (yt) m = null;
      if (!text && !m && !yt) return res.status(400).json({ error: "Write something or choose media first." });
      var t = null, size = 0, name = null;
      if (m) {
        t = typeOf(m.mime);
        size = Number(m.size);
        if (!(size > 0) || size > MAX_BYTES) return res.status(413).json({ error: "File is too large (max 500 MB)." });
        var qerr = checkQuota(dir, size, 0);
        if (qerr) return res.status(qerr.code).json(qerr.body);
        name = String(m.name || "file").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 200);
      }
      var mentions = mentionsOf(b.mentions);
      if (mentions.length) { var mnm = await nameMap(mentions.map(function (x) { return x.did; })); mentions = mentions.filter(function (x) { return !!mnm[x.did] && text.indexOf("@" + mnm[x.did]) > -1; }).map(function (x) { return { did: x.did, name: mnm[x.did] }; }); }
      var now = Date.now(), id = newId(d.space_id);
      /* MILAN-TAGS: people tagged in a post (real MILAN users only, max 20, not yourself) */
      var tags = Array.isArray(b.tags) ? b.tags.map(function (x) { return String(x || ""); }).filter(function (x, i, arr) { return /^did:milan:[A-Za-z0-9]{6,80}$/.test(x) && x !== d.did && arr.indexOf(x) === i && !!engineByDid(x); }).slice(0, 20) : [];
      var data = { text: text, accessMode: mode, createdMs: now, status: m ? "uploading" : "ready",
        media: m ? { name: name, mime: t.mime, kind: t.kind, bytes: size, file: null } : null, youtube: yt, song: songClean(b.song), story: !!(b.story && m), tags: tags, mentions: mentions };
      /* MILAN-CAROUSEL: slides 2 to 10 are child posts linked to the first slide */
      var parentRec = null, parentId = String(b.parent || "");
      if (parentId) {
        var ppid = parseId(parentId);
        if (!m || !ppid || ppid.space !== d.space_id || (t.kind !== "image" && t.kind !== "video")) return res.status(400).json({ error: "Only photos and videos can be added to a post." });
        parentRec = await getPost(eng, parentId);
        if (!parentRec || !parentRec.data || parentRec.data.parent || parentRec.data.story || (Array.isArray(parentRec.data.extra) && parentRec.data.extra.length >= 9)) return res.status(400).json({ error: "A post can have up to 10 photos or videos." });
        data.text = ""; data.tags = []; data.song = null; data.story = false; data.accessMode = parentRec.data.accessMode; data.parent = parentId;
      }
      var w = await putPost(eng, { recordId: id, createdMs: now, data: data });
      if (w.status !== 201) return res.status(502).json({ error: "Your DWN could not store the post." });
      if (parentRec) { parentRec.data.extra = (Array.isArray(parentRec.data.extra) ? parentRec.data.extra : []).concat([{ id: id, mime: t.mime, kind: t.kind }]); await putPost(eng, { recordId: parentId, createdMs: parentRec.createdMs, data: parentRec.data }); }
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
    cp.on("error", function () { try { fs.unlinkSync(j.target); } catch (e) {} __cnext(); });
    cp.on("close", function (code) {
      try {
        if (code === 0 && fs.existsSync(out)) {
          var a = fs.statSync(j.target).size, b = fs.statSync(out).size;
          if (b > 0 && b < a) {
            var nb = "post-" + j.id + "-c";
            blobPutFile(j.eng, nb, out, "video/mp4").then(function (ok) {
              if (!ok) return;
              return getPost(j.eng, j.id).then(function (p) {
                if (!p || !p.data.media) return;
                var oldBlob = p.data.media.blob;
                p.data.media.bytes = b; p.data.media.blob = nb;
                return putPost(j.eng, { recordId: j.id, createdMs: p.createdMs, data: p.data }).then(function () { if (oldBlob && oldBlob !== nb) blobDelete(j.eng, oldBlob); });
              });
            }).catch(function () {}).then(function () { try { fs.unlinkSync(out); } catch (e) {} try { fs.unlinkSync(j.target); } catch (e) {} });
          } else { fs.unlinkSync(out); try { fs.unlinkSync(j.target); } catch (e) {} }
        } else { try { fs.unlinkSync(out); } catch (e) {} try { fs.unlinkSync(j.target); } catch (e) {} }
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
    var file = "media-" + id + "." + t.ext, target = tmpFile(id, t.ext), tmp = target + ".part";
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
        if (!(await blobPutFile(eng, "post-" + id, target, t.mime))) throw new Error("blob store write failed");
        md.file = file; md.blob = "post-" + id; md.bytes = n; p.data.status = "ready";
        var w = await putPost(eng, { recordId: id, createdMs: p.createdMs, data: p.data });
        if (w.status !== 201) throw new Error("engine write " + w.status);
        res.json({ ok: true, id: id, bytes: n });
        if (String(md.mime) === "video/mp4") milanCompress(eng, id, target); else { try { fs.unlinkSync(target); } catch (e) {} }
      } catch (e) {
        console.error("posts upload:", e.message);
        try { fs.unlinkSync(target); } catch (x) {}
        blobDelete(eng, "post-" + id);
        dropPost(eng, id);
        if (!res.headersSent) res.status(500).json({ error: "Could not save the file." });
      }
    });
    req.pipe(ws);
  });

  /* saved reels: one private record in the user's own DWN (2026-12-11) */
  var SAVE_PROTO = "milan-saved";
  function savedId(space) { return space.slice(6) + "_0000000000001_5a7ed0"; }
  async function readSaved(eng, space) {
    var r = await call(eng, "read", { recordId: savedId(space) });
    var L = r.status === 200 && r.body && r.body.data && Array.isArray(r.body.data.ids) ? r.body.data.ids : [];
    return L.filter(function (x) { return typeof x === "string" && !!parseId(x); });
  }
  /* MILAN-COLLECTIONS: named folders inside the saved record (data.cols = [{ id, name, ids }]) */
  async function readSavedFull(eng, space) {
    var r = await call(eng, "read", { recordId: savedId(space) });
    var dt = r.status === 200 && r.body && r.body.data ? r.body.data : {};
    var ids = (Array.isArray(dt.ids) ? dt.ids : []).filter(function (x) { return typeof x === "string" && !!parseId(x); });
    var cols = (Array.isArray(dt.cols) ? dt.cols : []).filter(function (c) { return c && typeof c.id === "string" && typeof c.name === "string"; }).slice(0, 50)
      .map(function (c) { return { id: c.id.slice(0, 20), name: c.name.slice(0, 40), ids: (Array.isArray(c.ids) ? c.ids : []).filter(function (x) { return ids.indexOf(x) > -1; }) }; });
    return { ids: ids, cols: cols };
  }
  function writeSaved(eng, space, full) { return call(eng, "write", { recordId: savedId(space), protocol: SAVE_PROTO, protocolPath: "saved", createdMs: 1, data: { ids: full.ids, cols: full.cols } }); }
  function colName(s) { return String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40); }
  function colOwner(req, res) {
    var d = userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) { res.status(503).json({ error: "Your DWN is not available." }); return null; }
    return { d: d, eng: eng };
  }
  app.get("/api/saved/collections", async function (req, res) {
    var c = colOwner(req, res); if (!c) return;
    try {
      var full = await readSavedFull(c.eng, c.d.space_id);
      res.set("Cache-Control", "no-store");
      res.json({ total: full.ids.length, collections: full.cols.map(function (x) { return { id: x.id, name: x.name, count: x.ids.length, ids: x.ids.slice(-500) }; }) });
    } catch (e) { console.error("collections:", e.message); res.status(500).json({ error: "Could not load collections." }); }
  });
  app.post("/api/saved/collections", async function (req, res) {
    var c = colOwner(req, res); if (!c) return;
    var name = colName((req.body || {}).name);
    if (!name) return res.status(400).json({ error: "Give the collection a name." });
    try {
      var out = await withLock("saved-" + c.d.did, async function () {
        var full = await readSavedFull(c.eng, c.d.space_id);
        if (full.cols.length >= 50) return { code: 400, error: "You can have up to 50 collections." };
        var cid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        full.cols.push({ id: cid, name: name, ids: [] });
        var w = await writeSaved(c.eng, c.d.space_id, full);
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return { code: 200, id: cid };
      });
      if (out.code !== 200) return res.status(out.code).json({ error: out.error });
      res.json({ ok: true, id: out.id });
    } catch (e) { console.error("collections new:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not create the collection." }); }
  });
  app.post("/api/saved/collections/:cid", async function (req, res) {
    var c = colOwner(req, res); if (!c) return;
    var cid = String(req.params.cid || "").slice(0, 20), b = req.body || {};
    try {
      var out = await withLock("saved-" + c.d.did, async function () {
        var full = await readSavedFull(c.eng, c.d.space_id), col = full.cols.find(function (x) { return x.id === cid; });
        if (!col) return { code: 404, error: "Collection not found." };
        if (b.delete === true) full.cols = full.cols.filter(function (x) { return x.id !== cid; });
        else {
          var nm = colName(b.name); if (nm) col.name = nm;
          var add = String(b.add || ""), rem = String(b.remove || "");
          if (add && parseId(add)) {
            if (full.ids.indexOf(add) < 0) { if (full.ids.length >= 2000) full.ids.shift(); full.ids.push(add); }
            if (col.ids.indexOf(add) < 0) col.ids.push(add);
          }
          if (rem) col.ids = col.ids.filter(function (x) { return x !== rem; });
        }
        var w = await writeSaved(c.eng, c.d.space_id, full);
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return { code: 200 };
      });
      if (out.code !== 200) return res.status(out.code).json({ error: out.error });
      res.json({ ok: true });
    } catch (e) { console.error("collections edit:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not update the collection." }); }
  });
  /* MILAN-CLOSE-FRIENDS: a private list kept as a hidden record in the owner's DWN; stories with accessMode "close" reach only these friends */
  function closeId(space) { return space.slice(6) + "_0000000000001_c105ef"; }
  async function readClose(eng, space) {
    try {
      var r = await call(eng, "read", { recordId: closeId(space) });
      var L = r.status === 200 && r.body && r.body.data && Array.isArray(r.body.data.dids) ? r.body.data.dids : [];
      return L.filter(function (x) { return typeof x === "string" && /^did:milan:[A-Za-z0-9]{6,80}$/.test(x); });
    } catch (e) { return []; }
  }
  app.get("/api/close-friends", async function (req, res) {
    var c = colOwner(req, res); if (!c) return;
    try {
      var L = await readClose(c.eng, c.d.space_id), fr = await friendDids(c.d.did), names = await nameMap(fr);
      res.set("Cache-Control", "no-store");
      res.json({ dids: L, friends: fr.map(function (x) { return { did: x, name: names[x] || "MILAN user", close: L.indexOf(x) > -1 }; }).sort(function (a, b) { return (b.close - a.close) || String(a.name).localeCompare(String(b.name)); }) });
    } catch (e) { console.error("close friends:", e.message); res.status(500).json({ error: "Could not load Close Friends." }); }
  });
  app.post("/api/close-friends", async function (req, res) {
    var c = colOwner(req, res); if (!c) return;
    var b = req.body || {}, who = String(b.did || ""), on = b.on === true;
    try {
      if (on && (await friendDids(c.d.did)).indexOf(who) < 0) return res.status(400).json({ error: "Only friends can be on your Close Friends list." });
      var out = await withLock("close-" + c.d.did, async function () {
        var L = (await readClose(c.eng, c.d.space_id)).filter(function (x) { return x !== who; });
        if (on) L.push(who);
        var w = await putPost(c.eng, { recordId: closeId(c.d.space_id), createdMs: 1, data: { status: "meta", kind: "close-friends", story: false, dids: L.slice(-500) } });
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return L.length;
      });
      res.json({ ok: true, count: out });
    } catch (e) { console.error("close friends set:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not update Close Friends." }); }
  });
  /* MILAN-MENTIONS: people named with @ in a caption (real MILAN users only, max 20; names come from the users table) */
  function mentionsOf(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    return list.filter(function (m) { if (!m || typeof m.did !== "string" || !/^did:milan:[A-Za-z0-9]{6,80}$/.test(m.did) || seen[m.did]) return false; seen[m.did] = 1; return !!engineByDid(m.did); }).slice(0, 20).map(function (m) { return { did: m.did }; });
  }
  /* MILAN-REPOST: a public post shared onto your own profile; your list is a hidden record in your DWN, the count lives on the original */
  function repostId(space) { return space.slice(6) + "_0000000000001_4e9057"; }
  async function readReposts(eng, space) {
    try {
      var r = await call(eng, "read", { recordId: repostId(space) });
      var L = r.status === 200 && r.body && r.body.data && Array.isArray(r.body.data.ids) ? r.body.data.ids : [];
      return L.filter(function (x) { return typeof x === "string" && !!parseId(x); });
    } catch (e) { return []; }
  }
  app.post("/api/posts/:id/repost", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      if (x.eng.did === x.d.did) return res.status(400).json({ error: "You cannot repost your own post." });
      if (x.p.data.accessMode !== "public" || x.p.data.story || x.p.data.parent) return res.status(400).json({ error: "Only public posts can be reposted." });
      var me = engineByDid(x.d.did);
      if (!me || me.space !== x.d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
      var on = await withLock("repost-" + x.d.did, async function () {
        var L = await readReposts(me, x.d.space_id), i = L.indexOf(x.id), now;
        if (i > -1) { L.splice(i, 1); now = false; } else { L.push(x.id); now = true; }
        var w = await putPost(me, { recordId: repostId(x.d.space_id), createdMs: 1, data: { status: "meta", kind: "reposts", story: false, ids: L.slice(-1000) } });
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return now;
      });
      var count = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p) return 0;
        var R = (Array.isArray(p.data.reposts) ? p.data.reposts : []).filter(function (v) { return v !== x.d.did; });
        if (on) R.push(x.d.did);
        p.data.reposts = R.slice(-20000);
        await savePost(x.eng, x.id, p);
        return R.length;
      });
      res.json({ reposted: on, count: count });
    } catch (e) { console.error("repost:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not repost. Try again." }); }
  });
  app.get("/api/reposts", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var did = String(req.query.did || d.did), eng = engineByDid(did);
      res.set("Cache-Control", "no-store");
      if (!eng) return res.json({ items: [] });
      var ids = (await readReposts(eng, eng.space)).slice(-60).reverse();
      var recs = (await Promise.all(ids.map(async function (id) {
        try {
          var pid = parseId(id), oe = pid ? engineBySpace(pid.space) : null; if (!oe) return null;
          var p = await getPost(oe, id);
          if (!p || !p.data || p.data.status !== "ready" || p.data.accessMode !== "public" || p.data.story || p.data.archived) return null;
          return { recordId: id, owner: oe.did, createdMs: p.createdMs, data: p.data };
        } catch (e) { return null; }
      }))).filter(Boolean);
      var names = await nameMap(recs.map(function (r) { return r.owner; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
      res.json({ items: recs.map(function (r) { return toItem(r, names[r.owner], d); }) });
    } catch (e) { console.error("reposts:", e.message); res.status(500).json({ error: "Could not load reposts." }); }
  });
  app.get("/api/saved", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try { res.set("Cache-Control", "no-store"); res.json({ ids: await readSaved(eng, d.space_id) }); }
    catch (e) { console.error("saved list:", e.message); res.status(500).json({ error: "Could not load saved reels." }); }
  });
  app.post("/api/posts/:id/save", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || "");
    if (!parseId(id)) return res.status(404).json({ error: "Post not found" });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var out = await withLock("saved-" + d.did, async function () {
        var full = await readSavedFull(eng, d.space_id), L = full.ids, i = L.indexOf(id), saved;
        if (i > -1) { L.splice(i, 1); saved = false; }
        else { if (L.length >= 2000) L.shift(); L.push(id); saved = true; }
        var w = await call(eng, "write", { recordId: savedId(d.space_id), protocol: SAVE_PROTO, protocolPath: "saved", createdMs: 1, data: { ids: L, cols: full.cols.map(function (c) { return saved ? c : { id: c.id, name: c.name, ids: c.ids.filter(function (x) { return x !== id; }) }; }) } });
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return { saved: saved, count: L.length };
      });
      res.json(out);
    } catch (e) { console.error("saved toggle:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not save. Try again." }); }
  });

  /* MILAN-HIGHLIGHTS: stories kept on the profile; each story carries hl = { id, title, at } and the 24-hour sweep skips it */
  async function hlScan(eng) {
    var out = [], before = 0;
    for (var page = 0; page < 20; page++) {
      var r = await call(eng, "query", { protocol: PROTO, beforeMs: before, limit: 100 });
      var items = (r.body && r.body.items) || [];
      items.forEach(function (it) { var p = it.data || {}; if (p.story && p.hl && p.hl.id && p.status === "ready") out.push(it); });
      if (items.length < 100 || !items[items.length - 1].createdMs) break;
      before = items[items.length - 1].createdMs;
    }
    return out;
  }
  function hlClean(s) { return String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 30); }
  async function hlOwner(req, res) {
    var d = userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) { res.status(503).json({ error: "Your DWN is not available." }); return null; }
    return { d: d, eng: eng };
  }
  app.get("/api/highlights", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var did = String(req.query.did || d.did), eng = engineByDid(did);
      res.set("Cache-Control", "no-store");
      if (!eng) return res.json({ highlights: [] });
      var own = did === d.did, list = (await hlScan(eng)).filter(function (it) { return own || it.data.accessMode === "public"; });
      list.forEach(function (it) { it.owner = did; });
      var names = await nameMap([did]), groups = {};
      list.sort(function (a, b) { return a.createdMs - b.createdMs; }).forEach(function (it) {
        var h = it.data.hl, g = groups[h.id] || (groups[h.id] = { id: h.id, title: h.title || "Highlight", at: Number(h.at) || it.createdMs, items: [] });
        g.items.push(toItem(it, names[did], d));
      });
      res.json({ highlights: Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.at - a.at; }) });
    } catch (e) { console.error("highlights:", e.message); res.status(500).json({ error: "Could not load highlights." }); }
  });
  app.post("/api/highlights/add", async function (req, res) {
    var c = await hlOwner(req, res); if (!c) return;
    try {
      var b = req.body || {}, id = String(b.postId || ""), pid = parseId(id);
      if (!pid || pid.space !== c.d.space_id) return res.status(404).json({ error: "Story not found." });
      var p = await getPost(c.eng, id);
      if (!p || !p.data || !p.data.story || p.data.status !== "ready") return res.status(404).json({ error: "Story not found." });
      var hid = String(b.id || "").replace(/[^a-z0-9]/g, "").slice(0, 20), title = hlClean(b.title);
      if (!hid) { if (!title) return res.status(400).json({ error: "Give the highlight a name." }); hid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
      p.data.hl = { id: hid, title: title || "Highlight", at: Number(b.at) || Date.now() };
      var w = await putPost(c.eng, { recordId: id, createdMs: p.createdMs, data: p.data });
      if (w.status !== 201) return res.status(502).json({ error: "Could not save the highlight." });
      res.json({ ok: true, id: hid });
    } catch (e) { console.error("highlights add:", e.message); res.status(500).json({ error: "Could not save the highlight." }); }
  });
  app.post("/api/highlights/remove", async function (req, res) {
    var c = await hlOwner(req, res); if (!c) return;
    try {
      var id = String((req.body || {}).postId || ""), pid = parseId(id);
      if (!pid || pid.space !== c.d.space_id) return res.status(404).json({ error: "Story not found." });
      var p = await getPost(c.eng, id);
      if (!p || !p.data) return res.status(404).json({ error: "Story not found." });
      delete p.data.hl;
      await putPost(c.eng, { recordId: id, createdMs: p.createdMs, data: p.data });
      res.json({ ok: true });
    } catch (e) { console.error("highlights remove:", e.message); res.status(500).json({ error: "Could not remove it." }); }
  });
  app.post("/api/highlights/edit", async function (req, res) {
    var c = await hlOwner(req, res); if (!c) return;
    try {
      var b = req.body || {}, hid = String(b.id || ""), title = hlClean(b.title), drop = b.delete === true;
      if (!hid || (!drop && !title)) return res.status(400).json({ error: "Bad request" });
      var n = 0;
      for (var it of await hlScan(c.eng)) {
        if (it.data.hl.id !== hid) continue;
        if (drop) delete it.data.hl; else it.data.hl.title = title;
        await putPost(c.eng, { recordId: it.recordId, createdMs: it.createdMs, data: it.data }); n++;
      }
      res.json({ ok: true, changed: n });
    } catch (e) { console.error("highlights edit:", e.message); res.status(500).json({ error: "Could not update the highlight." }); }
  });

  /* stories: media posts marked story, shown for 24 hours (2026-12-11) */
  app.get("/api/stories", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var since = Date.now() - (Number(process.env.STORY_TTL_MIN) || 1440) * 60 * 1000, seen = {}; /* STORY-TTL: minutes, default 24h */
      var sources = [d.did].concat(await friendDids(d.did)).filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
      { var me1 = engineByDid(d.did); if (me1 && me1.space === d.space_id) { var mu1 = (await readPriv(me1, d.space_id)).muted; if (mu1.length) sources = sources.filter(function (x) { return x === d.did || mu1.indexOf(x) < 0; }); } }
      var lists = await Promise.all(sources.map(async function (did) {
        var eng = engineByDid(did);
        if (!eng) return [];
        try {
          var r = await call(eng, "query", { protocol: PROTO, beforeMs: 0, limit: 60 });
          var cl = did === d.did ? [] : await readClose(eng, eng.space);
          return ((r.body && r.body.items) || []).filter(function (it) {
            var p = it.data || {};
            if (!p.story || p.status !== "ready" || Number(it.createdMs || p.createdMs) < since) return false;
            return did === d.did || p.accessMode === "public" || p.accessMode === "friends" || (p.accessMode === "close" && cl.indexOf(d.did) > -1);
          }).map(function (it) { it.owner = did; return it; });
        } catch (e) { return []; }
      }));
      var owners = sources.filter(function (x, i) { return lists[i].length; });
      var names = await nameMap(owners);
      var users = owners.map(function (did) {
        var L = lists[sources.indexOf(did)].sort(function (a, b) { return a.createdMs - b.createdMs; });
        return { did: did, name: names[did] || "MILAN user", avatar: "/api/social/avatar/" + encodeURIComponent(did), mine: did === d.did,
          latest: L[L.length - 1].createdMs, items: L.map(function (x) { return toItem(x, names[did], d); }) };
      }).sort(function (a, b) { if (a.mine !== b.mine) return a.mine ? -1 : 1; return b.latest - a.latest; });
      res.set("Cache-Control", "no-store");
      res.json({ users: users });
    } catch (e) { console.error("stories:", e.message); res.status(500).json({ error: "Could not load stories." }); }
  });

  /* 3) feed: gathered from each owner's own engine */
  /* MILAN-COVERR: Coverr videos streamed (not stored) in the public reels feed, credited with a Coverr link */
  var __cv = { at: 0, items: [], busy: false, keys: "", err: "" };
  var __cvDid = "did:milan:204304d6531908fb7511f68df9072881";
  function __cvGet(url, key) {
    return new Promise(function (ok, no) {
      require("https").get(url, { headers: { Authorization: "Bearer " + key, "User-Agent": "MILAN/1.0" } }, function (r) {
        var b = ""; r.on("data", function (c) { b += c; });
        r.on("end", function () { if (r.statusCode !== 200) return no(new Error("HTTP " + r.statusCode)); try { ok(JSON.parse(b)); } catch (e) { no(e); } });
      }).on("error", no);
    });
  }
  async function __cvRefresh(force) {
    return;
    var key = process.env.COVERR_API_KEY;
    if (!key || __cv.busy || (!force && Date.now() - __cv.at < 3600000)) return;
    __cv.busy = true;
    try {
      var cats = ["animals", "nature", "funny", "family"], buckets = [];
      for (var i = 0; i < cats.length; i++) {
        var j; try { j = await __cvGet("https://api.coverr.co/videos?query=" + encodeURIComponent(cats[i]) + "&page_size=15&urls=true", key); } catch (e) { __cv.err = e.message; continue; }
        var list = [];
        (j.hits || []).forEach(function (h) {
          var u = h.urls || {}; if (!__cv.keys) __cv.keys = Object.keys(u).join(",") || Object.keys(h).join(",");
          var url = u.mp4 || u.mp4_download || u.mp4_preview || "";
          if (!url) for (var k in u) if (typeof u[k] === "string" && /mp4/i.test(k + u[k])) { url = u[k]; break; }
          if (url && h.id) list.push({ id: String(h.id).replace(/[^A-Za-z0-9_-]/g, ""), title: String(h.title || "").slice(0, 120), url: url, poster: String(h.poster || h.thumbnail || ""), vertical: (Number(h.max_height) || 0) > (Number(h.max_width) || 0) || h.aspect_ratio === "9:16", cat: cats[i] });
        });
        list.sort(function (a, b) { return (b.vertical ? 1 : 0) - (a.vertical ? 1 : 0) || Math.random() - 0.5; });
        buckets.push(list);
      }
      var mixed = [], more = true;
      for (var r = 0; more; r++) { more = false; buckets.forEach(function (l) { if (l[r]) { mixed.push(l[r]); more = true; } }); }
      if (mixed.length) { __cv.items = mixed; __cv.at = Date.now(); __cv.err = ""; }
    } finally { __cv.busy = false; }
  }
  setTimeout(function () { __cvRefresh(true).catch(function () {}); }, 4000);
  setInterval(function () { __cvRefresh(false).catch(function () {}); }, 600000).unref();
  function __cvMix(out, scope, before) {
    return out;
    try {
      if (Date.now() - __cv.at > 3600000) __cvRefresh(false).catch(function () {});
      if (scope !== "public" || before || !out || !Array.isArray(out.items) || !__cv.items.length) return out;
      var tpl = out.items.find(function (x) { return x && x.media && /video/i.test(String(x.media.mime || "")); });
      if (!tpl) tpl = { id: "", did: __cvDid, owner: __cvDid, name: "MILAN Reel", body: "", accessMode: "public", status: "ready", story: false, likes: 0, liked: false, comments: 0, createdAt: Date.now(), media: { mime: "video/mp4", url: "" } };
      var abs = /^https?:/i.test(String(tpl.media.url || ""));
      var pool = __cv.items.slice().sort(function () { return Math.random() - 0.5; });
    var cv = pool.slice(0, 16).map(function (v) {
        var c = JSON.parse(JSON.stringify(tpl));
        c.id = "cv_" + v.id;
        c.media = Object.assign({}, tpl.media, { url: (abs ? "https://milanlife.in" : "") + "/api/coverr/v/" + v.id, mime: "video/mp4" });
        if ("poster" in c.media) c.media.poster = v.poster;
        c.song = null; c.mine = false; c.likes = 0; c.liked = false; c.comments = 0; if ("views" in c) c.views = 0;
        ["body", "text", "caption"].forEach(function (k) { if (k in c) c[k] = (v.title ? v.title + " \u00b7 " : "") + "Video by Coverr"; });
        ["did", "owner"].forEach(function (k) { if (k in c) c[k] = __cvDid; });
        ["name", "authorName", "userName"].forEach(function (k) { if (typeof c[k] === "string") c[k] = "MILAN Reel"; });
        ["author", "user", "profile"].forEach(function (k) { if (c[k] && typeof c[k] === "object") { if ("name" in c[k]) c[k].name = "MILAN Reel"; if ("did" in c[k]) c[k].did = __cvDid; } else if (typeof c[k] === "string") c[k] = "MILAN Reel"; });
        return c;
      });
      var all = [], ci = 0;
      out.items.forEach(function (it, n) { all.push(it); if (n % 2 === 1 && ci < cv.length) all.push(cv[ci++]); });
      while (ci < cv.length) all.push(cv[ci++]);
      out.items = all; return out;
    } catch (e) { return out; }
  }
  app.get("/api/coverr/v/:id", function (req, res) {
    var v = __cv.items.find(function (x) { return x.id === String(req.params.id); });
    if (!v) return res.status(404).json({ error: "Not found" });
    res.set("Cache-Control", "no-store"); res.redirect(302, v.url);
  });
  app.get(/^\/api\/m\/cv_([A-Za-z0-9_-]+)\.mp4$/, function (req, res) {
    var v = __cv.items.find(function (x) { return x.id === req.params[0]; });
    if (!v) return res.status(404).type("text").send("Not found");
    res.set("Cache-Control", "no-store"); res.redirect(302, v.url);
  });
  try { var __st = (app._router || app.router).stack, __L = __st.pop(), __at = 0; while (__at < __st.length && (__st[__at].name === "query" || __st[__at].name === "expressInit")) __at++; __st.splice(__at, 0, __L); } catch (e) { console.error("coverr route order:", e.message); }
  app.get("/api/coverr/status", function (req, res) { res.json({ count: __cv.items.length, urlKeys: __cv.keys, error: __cv.err, first: __cv.items[0] ? { id: __cv.items[0].id, title: __cv.items[0].title, vertical: __cv.items[0].vertical, cat: __cv.items[0].cat } : null }); });
  /* MILAN-AI-TOOLS: Smart Caption and Translate on Fortloom (runs on this server, no external AI) */
  var __flModel = "";
  function __flReq(method, path, body) {
    return new Promise(function (ok, no) {
      var r = require("http").request({ host: "127.0.0.1", port: 7312, path: path, method: method, headers: { "Content-Type": "application/json" }, timeout: 90000 }, function (res) {
        var b = ""; res.on("data", function (c) { b += c; }); res.on("end", function () { try { ok(JSON.parse(b)); } catch (e) { no(new Error("bad reply")); } });
      });
      r.on("error", no); r.on("timeout", function () { r.destroy(new Error("timeout")); });
      if (body) r.write(JSON.stringify(body)); r.end();
    });
  }
  async function __flChat(system, user, maxTokens) {
    if (!__flModel) { try { var m = await __flReq("GET", "/v1/models"); __flModel = (m.data && m.data[0] && m.data[0].id) || "fortloom"; } catch (e) { __flModel = "fortloom"; } }
    /* MILAN-FL-NOTHINK: Fortloom answers directly without hidden thinking, waits long enough, and retries once */
    var tail = "", out = "";
    for (var attempt = 0; attempt < 2 && !out; attempt++) {
      var o = await __flReq("POST", "/v1/chat/completions", { model: __flModel, messages: [{ role: "system", content: system }, { role: "user", content: user + (attempt ? " /no_think" : tail) }], temperature: 0.7, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } });
      out = String((o.choices && o.choices[0] && o.choices[0].message && o.choices[0].message.content) || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    }
    return out;
  }
  app.post("/api/milan-ai/caption", async function (req, res) {
    if (!userFrom(req)) return res.status(401).json({ error: "Please sign in again." });
    var about = String((req.body || {}).about || "").slice(0, 400).trim();
    if (!about) return res.status(400).json({ error: "Tell MILAN AI what your post is about." });
    try {
      var out = await __flChat("You write short, catchy social media captions for MILAN, a social app. Reply with exactly 4 different captions, one per line, with no numbering and no quotes. Keep each under 120 characters. Write in the same language as the user.", "My post is about: " + about, 220);
      var list = out.split("\n").map(function (l) { return l.replace(/^\s*(\d+[.)]|[-*\u2022])\s*/, "").replace(/^["']+|["']+$/g, "").trim(); }).filter(function (l) { return l.length > 2; }).slice(0, 4);
      if (!list.length) return res.status(502).json({ error: "MILAN AI could not write captions right now." });
      res.json({ captions: list });
    } catch (e) { res.status(503).json({ error: "MILAN AI is busy. Try again in a moment." }); }
  });
  app.post("/api/milan-ai/translate", async function (req, res) {
    if (!userFrom(req)) return res.status(401).json({ error: "Please sign in again." });
    var b = req.body || {}, text = String(b.text || "").slice(0, 1500).trim(), to = String(b.to || "English").replace(/[^A-Za-z ]/g, "").slice(0, 20) || "English";
    if (!text) return res.status(400).json({ error: "Write something to translate." });
    try {
      var t = await __flChat("You are a careful translator. Translate the user's text into " + to + ". Keep names, emojis and hashtags. Reply with only the translation and nothing else.", text, 400);
      if (!t) return res.status(502).json({ error: "MILAN AI could not translate right now." });
      res.json({ text: t });
    } catch (e) { res.status(503).json({ error: "MILAN AI is busy. Try again in a moment." }); }
  });
  /* MILAN-STORY-EXPIRY: a story is removed from its owner's DWN 24 hours after it was posted */
  async function __storySweep() {
    var cutoff = Date.now() - 24 * 3600 * 1000, removed = 0;
    var dids = registry().map(function (e) { return e.did; });
    for (var i = 0; i < dids.length; i++) {
      var eng = engineByDid(dids[i]); if (!eng) continue;
      var before = cutoff;
      for (var page = 0; page < 6; page++) {
        var r; try { r = await call(eng, "query", { protocol: PROTO, beforeMs: before, limit: 50 }); } catch (e) { break; }
        var items = (r && r.body && r.body.items) || [];
        if (!items.length) break;
        for (var j = 0; j < items.length; j++) {
          var it = items[j], pd = it.data || {};
          if (pd.story === true && !pd.hl && Number(it.createdMs || pd.createdMs || 0) > 0 && Number(it.createdMs || pd.createdMs) < cutoff) {
            try { if (pd.media && pd.media.blob) await blobDelete(eng, pd.media.blob); await dropPost(eng, it.recordId); removed++; } catch (e) {}
          }
        }
        var last = Number(items[items.length - 1].createdMs || 0);
        if (!last || last >= before) break;
        before = last;
      }
    }
    if (removed) console.log("stories expired:", removed);
  }
  setTimeout(function () { __storySweep().catch(function () {}); }, 20000);
  setInterval(function () { __storySweep().catch(function () {}); }, 10 * 60 * 1000).unref();
  /* MILAN-CHAMELEON-SEARCH: Chameleon Search. One query fans out to every member's decentralized web node and reads only
     posts their owners made public (ready, not archived, not a story or a reply), plus MILAN's own knowledge index (the
     crawler's Wikipedia pages and news). Results are ranked with BM25 and rendered as a page in the shared site design.
     Private, friends-only and close-friends posts are never read. */
  var CS = { at: 0, docs: [], dwns: 0 }, csHits = {}, csTpl = { m: 0, t: "" };
  setInterval(function () { csHits = {}; }, 60000);
  var CS_STOP = new Set(["the","is","are","was","were","of","a","an","who","what","which","when","where","how","why","in","on","for","to","and","or","do","does","did","me","my","you","it","this","that","with","by","at","be","kya","hai","hain","ka","ki","ke","ko","se","mein","kaun","kon","kab","kaise","aur","का","की","के","है","हैं","में","कौन","क्या","को","से","और"]);
  function csTok(s) { return (String(s || "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(function (t) { return t.length > 1 && !CS_STOP.has(t); }); }
  function csEsc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function csDay(ms) { try { return ms ? new Date(ms).toISOString().slice(0, 10) : ""; } catch (e) { return ""; } }
  async function csCorpus() {
    if (Date.now() - CS.at < 60000 && CS.at) return CS;
    var dids = registry().map(function (e) { return e.did; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    var lists = await Promise.all(dids.map(async function (did) {
      var eng = engineByDid(did); if (!eng) return [];
      try {
        var r = await call(eng, "query", { protocol: PROTO, beforeMs: 0, limit: 200 });
        return ((r && r.body && r.body.items) || []).filter(function (it) { var p = it.data || {}; return p.status === "ready" && !p.story && !p.parent && !p.archived && p.accessMode === "public" && String(p.text || "").trim(); })
          .map(function (it) { return { kind: "post", did: did, id: it.recordId, text: String(it.data.text), at: it.createdMs || 0 }; });
      } catch (e) { return []; }
    }));
    CS = { at: Date.now(), docs: [].concat.apply([], lists), dwns: dids.length };
    return CS;
  }
  function csNews(toks) {
    return new Promise(function (ok) {
      var tk = toks.filter(function (x) { return /^[\p{L}\p{M}\p{N}]+$/u.test(x) && x.length < 40; }).slice(0, 6);
      if (!tk.length) return ok([]);
      var w = tk.map(function (x) { return "(lower(title) LIKE '%" + x + "%' OR lower(body) LIKE '%" + x + "%')"; }).join(" OR ");
      var db = path.join(__dirname, "../../ai/data/milan_ai.db");
      require("child_process").execFile("sqlite3", ["-readonly", "-json", db, "SELECT url, title, source, kind, published, substr(body,1,1500) AS body FROM docs WHERE " + w + " ORDER BY published DESC LIMIT 300"], { timeout: 5000, maxBuffer: 8 * 1024 * 1024 }, function (err, out) {
        if (err) return ok([]);
        try { ok((JSON.parse(out || "[]") || []).map(function (r) { var p = Number(r.published) || 0; return { kind: "news", url: r.url, title: r.title || "", source: r.source || r.kind || "", at: p && p < 1e12 ? p * 1000 : p, text: (r.title || "") + " " + (r.body || "") }; })); } catch (e) { ok([]); }
      });
    });
  }
  function csWiki(q) {
    return new Promise(function (ok) {
      var rq = require("http").get({ host: "127.0.0.1", port: 7311, path: "/wiki?q=" + encodeURIComponent(q.slice(0, 200)), timeout: 3500 }, function (rs) {
        var b = ""; rs.setEncoding("utf8"); rs.on("data", function (c) { b += c; });
        rs.on("end", function () { if (rs.statusCode !== 200) return ok(null); try { var j = JSON.parse(b); ok({ title: j.title || j.Title || "", url: j.url || j.URL || j.Url || "", lead: j.lead || j.Lead || "", infobox: (function (x) { return typeof x === "string" ? x : (x ? JSON.stringify(x) : ""); })(j.infobox || j.Infobox) }); } catch (e) { ok(null); } });
      });
      rq.on("timeout", function () { rq.destroy(); ok(null); }); rq.on("error", function () { ok(null); });
    });
  }
  function csRank(docs, toks) {
    if (!docs.length || !toks.length) return [];
    var N = docs.length, df = {}, avg = 0;
    var tf = docs.map(function (d) { var m = {}, w = csTok(d.text); d.len = w.length || 1; avg += d.len; w.forEach(function (x) { m[x] = (m[x] || 0) + 1; }); Object.keys(m).forEach(function (x) { df[x] = (df[x] || 0) + 1; }); return m; });
    avg /= N;
    return docs.map(function (d, i) {
      var s = 0;
      toks.forEach(function (x) { var f = tf[i][x] || 0; if (!f) return; var idf = Math.log(1 + (N - df[x] + 0.5) / (df[x] + 0.5)); s += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * d.len / avg)); });
      return { d: d, s: s };
    }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
  }
  function csSnip(text, toks, n) {
    n = n || 240; var t = String(text).replace(/\s+/g, " ").trim(), low = t.toLowerCase(), at = -1;
    toks.some(function (k) { var i = low.indexOf(k); if (i >= 0) { at = i; return true; } return false; });
    var s = Math.max(0, at - 60), h = csEsc((s > 0 ? "\u2026" : "") + t.slice(s, s + n) + (s + n < t.length ? "\u2026" : ""));
    toks.forEach(function (k) { h = h.replace(new RegExp("(" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "giu"), "<mark>$1</mark>"); });
    return h;
  }
  /* MILAN-CHAMELEON-SEARCH-UI: a light page of its own for Chameleon Search, with no site header, menu, download or sign-up.
     All motion is CSS on transform and opacity (floating light orbs, a shimmering logo, staggered results, a loading bar),
     so it stays fast on phones, and it turns off for people who ask for reduced motion. */
  var CS_CSS = '*{box-sizing:border-box;margin:0;padding:0}html{-webkit-text-size-adjust:100%}body{background:#090B14;color:#E8EAF2;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;overflow-x:hidden}a{color:#C4B5FD;text-decoration:none}a:hover{text-decoration:underline}'
    + '.bg{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}.bg b{position:absolute;width:60vmax;height:60vmax;border-radius:50%;filter:blur(60px);opacity:.35;will-change:transform}'
    + '.bg b:nth-child(1){background:#7C3AED;top:-25vmax;left:-15vmax;animation:o1 18s ease-in-out infinite alternate}.bg b:nth-child(2){background:#06B6D4;bottom:-30vmax;right:-20vmax;opacity:.25;animation:o2 22s ease-in-out infinite alternate}.bg b:nth-child(3){background:#EC4899;top:30%;left:55%;width:30vmax;height:30vmax;opacity:.18;animation:o3 16s ease-in-out infinite alternate}'
    + '@keyframes o1{to{transform:translate(12vmax,8vmax) scale(1.1)}}@keyframes o2{to{transform:translate(-10vmax,-6vmax) scale(1.15)}}@keyframes o3{to{transform:translate(-14vmax,10vmax)}}'
    + '.bar{position:fixed;top:0;left:0;height:3px;width:0;background:linear-gradient(90deg,#7C3AED,#06B6D4,#EC4899);z-index:9;box-shadow:0 0 12px #7C3AED}body.ld .bar{animation:ld 1.6s cubic-bezier(.1,.7,.2,1) forwards}@keyframes ld{to{width:85%}}'
    + '.top{max-width:860px;margin:0 auto;padding:16px 18px 0}.logo{font-weight:800;font-size:18px;color:#fff;letter-spacing:.2px}.logo:hover{text-decoration:none}.logo .cl,.grad{background:linear-gradient(90deg,#A78BFA,#22D3EE,#F472B6,#A78BFA);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sh 6s linear infinite}@keyframes sh{to{background-position:300% 0}}'
    + '.wrap{max-width:860px;margin:0 auto;padding:0 18px}.hero{padding:22px 0 8px}.tag{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;letter-spacing:.4px;text-transform:uppercase;color:#C4B5FD;background:rgba(124,58,237,.14);border:1px solid rgba(167,139,250,.3);padding:5px 12px;border-radius:999px}'
    + '.tag i{width:7px;height:7px;border-radius:50%;background:#22D3EE;animation:pu 2s infinite}@keyframes pu{0%{box-shadow:0 0 0 0 rgba(34,211,238,.7)}70%{box-shadow:0 0 0 8px rgba(34,211,238,0)}100%{box-shadow:0 0 0 0 rgba(34,211,238,0)}}'
    + 'h1{font-size:clamp(30px,6vw,52px);line-height:1.1;color:#fff;margin:14px 0 4px;letter-spacing:-.5px;word-break:break-word}.w{display:inline-block;animation:up .6s cubic-bezier(.2,.8,.2,1) both}.w+.w{animation-delay:.08s}.w.grad{animation:up .6s cubic-bezier(.2,.8,.2,1) both,sh 6s linear infinite}.lead{color:#94A3B8;font-size:15px;margin-top:8px}'
    + '.cs-form{display:flex;gap:10px;margin:16px 0 4px;max-width:720px;animation:up .55s .1s cubic-bezier(.2,.8,.2,1) both}.cs-in{flex:1;min-width:0;padding:15px 20px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(20,24,38,.78);color:#fff;font-size:16px;outline:none;transition:border-color .2s,box-shadow .25s}.cs-in:focus{border-color:rgba(167,139,250,.85);box-shadow:0 0 0 4px rgba(124,58,237,.22),0 10px 40px rgba(124,58,237,.25)}'
    + '.btn{display:inline-block;border:0;cursor:pointer;font:inherit;font-weight:700;border-radius:999px;padding:0 22px;color:#fff;background:linear-gradient(135deg,#7C3AED,#06B6D4);transition:transform .15s,box-shadow .2s}.btn:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(124,58,237,.4)}.btn:active{transform:scale(.97)}'
    + '.sec{padding:8px 0 30px}.ms-card{background:rgba(20,24,38,.78);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:18px 20px;margin-top:16px}.ms-card h2{font-size:17px;color:#fff;margin-bottom:6px}.ms-card p{color:#CBD5E1}'
    + '.r{animation:up .5s cubic-bezier(.2,.8,.2,1) both}.ms-sec>.ms-card:nth-child(2){animation-delay:.07s}.ms-sec>.ms-card:nth-child(3){animation-delay:.14s}.ms-sec>.ms-card:nth-child(4){animation-delay:.21s}.ms-sec>.ms-card:nth-child(5){animation-delay:.28s}'
    + '.cs-ans{border:1px solid transparent;background:linear-gradient(rgba(20,24,38,.94),rgba(20,24,38,.94)) padding-box,linear-gradient(135deg,#7C3AED,#22D3EE,#F472B6) border-box}.cs-ans h2{font-size:20px}'
    + '.cs-list{list-style:none}.cs-list li{padding:12px 0;border-bottom:1px solid rgba(255,255,255,.06);animation:up .45s cubic-bezier(.2,.8,.2,1) both}.cs-list li:last-child{border-bottom:0}'
    + '.cs-list li:nth-child(2){animation-delay:.04s}.cs-list li:nth-child(3){animation-delay:.08s}.cs-list li:nth-child(4){animation-delay:.12s}.cs-list li:nth-child(5){animation-delay:.16s}.cs-list li:nth-child(6){animation-delay:.2s}.cs-list li:nth-child(7){animation-delay:.24s}.cs-list li:nth-child(8){animation-delay:.28s}.cs-list li:nth-child(9){animation-delay:.32s}.cs-list li:nth-child(10){animation-delay:.36s}'
    + '.cs-list .m{font-size:12px;color:#94A3B8;margin-top:4px}mark{background:rgba(167,139,250,.3);color:#fff;border-radius:4px;padding:0 2px}.ft{max-width:860px;margin:0 auto;padding:10px 18px 30px;font-size:12px;color:#64748B}'
    + '@keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@media(max-width:560px){.btn{padding:0 16px}.ms-card{padding:16px}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';
  function csPage(title, main) {
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#090B14"><title>' + csEsc(title) + '</title><style>' + CS_CSS + '</style></head>'
      + '<body><div class="bg" aria-hidden="true"><b></b><b></b><b></b></div><div class="bar" aria-hidden="true"></div><header class="top"><a class="logo" href="/search"><span class="cl">Chameleon</span> Search</a></header><main>' + main + '</main>'
      + '<footer class="ft">Chameleon Search &middot; public posts from MILAN members&#39; decentralized web nodes, MILAN&#39;s knowledge index and Wikipedia</footer>'
      + '<script>(function(){var b=document.body;function go(){b.classList.add("ld")}document.addEventListener("submit",go);document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(a&&!a.target)go()});window.addEventListener("pageshow",function(){b.classList.remove("ld")})})();</script></body></html>';
  }
  function csLatest() {
    return new Promise(function (ok) {
      require("child_process").execFile("sqlite3", ["-readonly", "-json", path.join(__dirname, "../../ai/data/milan_ai.db"), "SELECT url, title, source, kind, published FROM docs WHERE title <> '' ORDER BY published DESC LIMIT 12"], { timeout: 4000, maxBuffer: 2 * 1024 * 1024 }, function (err, out) {
        if (err) return ok([]);
        try { ok((JSON.parse(out || "[]") || []).map(function (r) { var p = Number(r.published) || 0; return { url: r.url, title: r.title, source: r.source || r.kind || "", at: p && p < 1e12 ? p * 1000 : p }; })); } catch (e) { ok([]); }
      });
    });
  }
  /* MILAN-CHAMELEON-SITES: navigational results. A query that names a well-known site gets its real link at the top, and for
     anything else the official website comes from the matching Wikipedia infobox. Links open inside Chameleon. */
  var CS_SITES = { "youtube": "youtube.com", "you tube": "youtube.com", "yt": "youtube.com", "facebook": "facebook.com", "fb": "facebook.com", "instagram": "instagram.com", "insta": "instagram.com",
    "whatsapp": "web.whatsapp.com", "whatsapp web": "web.whatsapp.com", "twitter": "x.com", "linkedin": "linkedin.com", "gmail": "mail.google.com", "google": "google.com", "google maps": "maps.google.com",
    "maps": "maps.google.com", "wikipedia": "wikipedia.org", "amazon": "amazon.in", "flipkart": "flipkart.com", "myntra": "myntra.com", "meesho": "meesho.com", "ajio": "ajio.com", "nykaa": "nykaa.com",
    "netflix": "netflix.com", "hotstar": "hotstar.com", "jiocinema": "jiocinema.com", "prime video": "primevideo.com", "spotify": "open.spotify.com", "gaana": "gaana.com", "jiosaavn": "jiosaavn.com",
    "reddit": "reddit.com", "github": "github.com", "chatgpt": "chatgpt.com", "claude": "claude.ai", "gemini": "gemini.google.com", "telegram": "web.telegram.org", "snapchat": "snapchat.com",
    "pinterest": "pinterest.com", "quora": "quora.com", "irctc": "irctc.co.in", "paytm": "paytm.com", "phonepe": "phonepe.com", "zomato": "zomato.com", "swiggy": "swiggy.com", "blinkit": "blinkit.com",
    "zepto": "zeptonow.com", "sbi": "onlinesbi.sbi", "hdfc": "hdfcbank.com", "icici": "icicibank.com", "uber": "uber.com", "ola": "olacabs.com", "rapido": "rapido.bike", "milan": "milanlife.in",
    "milan life": "milanlife.in", "cricbuzz": "cricbuzz.com", "espncricinfo": "espncricinfo.com", "bbc": "bbc.com", "ndtv": "ndtv.com", "times of india": "timesofindia.indiatimes.com", "aaj tak": "aajtak.in",
    "aajtak": "aajtak.in", "dainik bhaskar": "bhaskar.com", "microsoft": "microsoft.com", "outlook": "outlook.live.com", "yahoo": "yahoo.com", "bing": "bing.com", "duckduckgo": "duckduckgo.com",
    "brave": "search.brave.com", "canva": "canva.com", "zoom": "zoom.us", "discord": "discord.com", "twitch": "twitch.tv", "stackoverflow": "stackoverflow.com", "stack overflow": "stackoverflow.com",
    "udemy": "udemy.com", "coursera": "coursera.org", "khan academy": "khanacademy.org", "byjus": "byjus.com", "unacademy": "unacademy.com", "makemytrip": "makemytrip.com", "goibibo": "goibibo.com",
    "airbnb": "airbnb.com", "booking": "booking.com", "imdb": "imdb.com", "naukri": "naukri.com", "indeed": "indeed.com", "uidai": "uidai.gov.in", "aadhaar": "uidai.gov.in", "digilocker": "digilocker.gov.in",
    "income tax": "incometax.gov.in", "epfo": "epfindia.gov.in", "passport": "passportindia.gov.in" };
  function csSites(q, w, toks) {
    var qn = " " + String(q).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim() + " ", out = [];
    function add(d) { d = String(d).toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[\/?#].*$/, ""); if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) && out.indexOf(d) < 0) out.push(d); }
    Object.keys(CS_SITES).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { if (k.length >= 2 && qn.indexOf(" " + k + " ") > -1) add(CS_SITES[k]); });
    if (w && w.infobox && toks.some(function (x) { return csTok(w.title).indexOf(x) > -1; })) {
      var m = /website[^a-z0-9]{0,24}((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+)/i.exec(w.infobox);
      if (m) add(m[1]);
    }
    return out.slice(0, 4);
  }
  app.get("/search", async function (req, res) {
    res.set({ "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex, nofollow" });
    var ip = String(req.headers["cf-connecting-ip"] || String(req.headers["x-forwarded-for"] || "").split(",")[0] || req.ip || "").trim();
    csHits[ip] = (csHits[ip] || 0) + 1; if (csHits[ip] > 40) return res.status(429).type("text/plain").send("Too many searches. Please wait a minute.");
    var q = String(req.query.q || "").replace(/\s+/g, " ").trim().slice(0, 200), t0 = Date.now();
    var form = '<form action="/search" method="get" class="cs-form" role="search"><input class="cs-in" name="q" value="' + csEsc(q) + '" placeholder="Search MILAN and the web" autocomplete="off" aria-label="Search"><button class="btn primary" type="submit">Search</button></form>';
    var head = '<div class="wrap"><section class="hero" style="min-height:auto;padding-bottom:6px"><div class="r" style="max-width:780px"><span class="tag"><i></i>Chameleon Search</span>';
    try {
      if (!q) { var lt = await csLatest(); return res.type("html").send(csPage("Chameleon Search", head + '<h1><span class="w">Chameleon</span> <span class="w grad">Search.</span></h1>' + form + '<p class="lead">Search the public posts in every MILAN member\'s decentralized web node, MILAN\'s own news and knowledge index, and Wikipedia.</p></div></section>' + (lt.length ? '<section class="sec"><div class="ms-sec"><div class="ms-card r"><h2>Latest news</h2><ul class="cs-list">' + lt.map(function (d) { return '<li><a href="' + csEsc(d.url) + '" rel="noopener"><b>' + csEsc(d.title || d.url) + '</b></a><div class="m">' + csEsc(d.source) + (d.at ? ' &middot; ' + csDay(d.at) : '') + '</div></li>'; }).join("") + '</ul></div></div></section>' : '') + '</div>')); }
      var toks = csTok(q).filter(function (x, i, a) { return a.indexOf(x) === i && ["amp", "quot", "lt", "gt", "mark", "39"].indexOf(x) < 0; }).slice(0, 12);
      var got = await Promise.all([csCorpus(), csNews(toks), csWiki(q)]);
      var corp = got[0], posts = csRank(corp.docs, toks).slice(0, 10), news = csRank(got[1], toks).slice(0, 8), w = got[2], ms = Date.now() - t0;
      var html = head + '<h1 style="font-size:clamp(26px,5vw,40px)"><span class="w grad">' + csEsc(q) + '</span></h1>' + form
        + '<p class="lead" style="font-size:14px">Searched ' + corp.dwns + ' decentralized web nodes (' + corp.docs.length + ' public posts) and MILAN\'s knowledge index in ' + ms + ' ms.</p></div></section><section class="sec"><div class="ms-sec">';
      var sites = csSites(q, w, toks); if (sites.length) html += '<div class="ms-card r"><h2>Websites</h2><ul class="cs-list">' + sites.map(function (d) { return '<li><a href="https://' + csEsc(d) + '"><b>' + csEsc(d) + '</b></a><div class="m">https://' + csEsc(d) + '</div></li>'; }).join("") + '</ul></div>';
      if (w && w.lead) html += '<div class="ms-card r cs-ans"><h2>' + csEsc(w.title || q) + '</h2><p>' + csSnip(w.lead, toks, 700) + '</p>' + (w.url ? '<p style="opacity:.7;font-size:13px">From Wikipedia &middot; <a href="' + csEsc(w.url) + '" rel="noopener">Read more</a></p>' : '') + '</div>';
      html += '<div class="ms-card r" style="margin-top:16px"><h2>From MILAN members (decentralized web nodes)</h2>' + (posts.length ? '<ul class="cs-list">' + posts.map(function (x) { var d = x.d; return '<li><div>' + csSnip(d.text, toks) + '</div><div class="m">MILAN member &middot; ' + csEsc(String(d.did).slice(0, 20)) + '&hellip;' + (d.at ? ' &middot; ' + csDay(d.at) : '') + '</div></li>'; }).join("") + '</ul>' : '<p>No public post in any MILAN node mentions this yet.</p>') + '</div>';
      html += '<div class="ms-card r" style="margin-top:16px"><h2>News and knowledge</h2>' + (news.length ? '<ul class="cs-list">' + news.map(function (x) { var d = x.d; return '<li><a href="' + csEsc(d.url) + '" rel="noopener"><b>' + csEsc(d.title || d.url) + '</b></a><div>' + csSnip(d.text, toks) + '</div><div class="m">' + csEsc(d.source) + (d.at ? ' &middot; ' + csDay(d.at) : '') + '</div></li>'; }).join("") + '</ul>' : '<p>Nothing in MILAN\'s knowledge index matches this yet.</p>') + '</div>';
      html += '<div class="ms-card r" style="margin-top:16px"><h2>Search the wider web</h2><p>Not finding it here? <a href="https://search.brave.com/search?q=' + encodeURIComponent(q) + '" rel="noopener">Search the web with Brave Search</a>, a private search engine with its own index.</p></div></div></section></div>';
      res.type("html").send(csPage(q + " - Chameleon Search", html));
    } catch (e) { console.error("chameleon search:", e.message); res.status(500).type("text/plain").send("Search failed. Please try again."); }
  });

  app.get("/api/posts", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var scope = ["mine", "public", "tagged", "saved", "tag", "archive"].indexOf(req.query.scope) > -1 ? req.query.scope : "home";
      /* MILAN-HASHTAGS: scope=tag&tag=travel lists public posts whose caption has #travel */
      var tagQ = String(req.query.tag || "").toLowerCase().replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 50), tagRe = tagQ ? new RegExp("(^|[^\\p{L}\\p{N}_])#" + tagQ + "(?![\\p{L}\\p{N}_])", "iu") : null;
      var limit = Math.min(scope === "home" || scope === "public" ? 30 : 60, Math.max(1, parseInt(req.query.limit, 10) || 10));
      var before = parseInt(req.query.before, 10) || 0;
      var sources;
      if (scope === "mine" || scope === "archive") sources = [d.did];
      else if (scope === "public" || scope === "tagged" || scope === "saved" || scope === "tag") sources = registry().map(function (e) { return e.did; }).filter(function (x) { return x !== "did:milan:204304d6531908fb7511f68df9072881"; });
      else sources = [d.did].concat(await friendDids(d.did));
      var tagTarget = String(req.query.did || d.did), savedSet = {};
      if (scope === "saved") { var se = engineByDid(d.did); if (se && se.space === d.space_id) { var sf = await readSavedFull(se, d.space_id), sc = String(req.query.col || ""), scol = sc ? sf.cols.find(function (c) { return c.id === sc; }) : null; (scol ? scol.ids : sf.ids).forEach(function (x) { savedSet[x] = 1; }); } }
      var seen = {};
      sources = sources.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
      if (scope === "home" || scope === "public") { var me0 = engineByDid(d.did); if (me0 && me0.space === d.space_id) { var mu0 = (await readPriv(me0, d.space_id)).muted; if (mu0.length) sources = sources.filter(function (x) { return x === d.did || mu0.indexOf(x) < 0; }); } }
      var lists = await Promise.all(sources.map(async function (did) {
        var eng = engineByDid(did);
        if (!eng) return [];
        try {
          var r = await call(eng, "query", { protocol: PROTO, beforeMs: before, limit: (scope === "tagged" || scope === "saved" || scope === "tag" || scope === "archive") ? 300 : limit + 1 });
          return ((r.body && r.body.items) || []).filter(function (it) {
            var p = it.data || {};
            if (p.status !== "ready") return false;
            if (p.story) return false;
            if (p.parent) return false;
            if (scope === "archive") return !!p.archived;
            if (p.archived) return false;
            if (scope === "tag") return p.accessMode === "public" && !!tagRe && tagRe.test(String(p.text || ""));
            if (scope === "tagged") return p.accessMode === "public" && Array.isArray(p.tags) && p.tags.indexOf(tagTarget) > -1;
            if (scope === "saved") return !!savedSet[it.recordId] && (did === d.did || p.accessMode === "public");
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
      res.json(__cvMix({ items: all.map(function (x) { return toItem(x, names[x.owner], d); }), hasMore: more, nextBefore: all.length ? all[all.length - 1].createdMs : null }, scope, before));
    } catch (e) { console.error("posts feed:", e.message); res.status(500).json({ error: "Could not load posts." }); }
  });

  /* MILAN-NOTES: a short note friends see above your photo in Messages for 24 hours; kept in your DWN */
  function noteId(space) { return space.slice(6) + "_0000000000001_a07e5f"; }
  async function readNote(eng, space) {
    try {
      var r = await call(eng, "read", { recordId: noteId(space) });
      var d = r.status === 200 && r.body && r.body.data ? r.body.data : null;
      return d && typeof d.text === "string" ? { text: d.text, at: Number(d.at) || 0 } : null;
    } catch (e) { return null; }
  }
  async function notesFor(d) {
    var since = Date.now() - 24 * 3600 * 1000;
    var ids = [d.did].concat(await friendDids(d.did)).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var got = await Promise.all(ids.map(async function (did) {
      var eng = engineByDid(did); if (!eng) return null;
      var n = await readNote(eng, eng.space);
      return n && n.text && n.at > since ? { did: did, text: n.text, at: n.at } : null;
    }));
    var names = await nameMap(ids), mine = got[0];
    return { me: { did: d.did, name: names[d.did] || "", text: mine ? mine.text : "", at: mine ? mine.at : 0 },
      notes: got.slice(1).filter(Boolean).sort(function (a, b) { return b.at - a.at; }).map(function (n) { n.name = names[n.did] || "MILAN user"; return n; }) };
  }
  app.get("/api/notes", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try { res.set("Cache-Control", "no-store"); res.json(await notesFor(d)); }
    catch (e) { console.error("notes:", e.message); res.status(500).json({ error: "Could not load notes." }); }
  });
  app.post("/api/notes", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    var text = String((req.body || {}).text || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60);
    try {
      var w = await putPost(eng, { recordId: noteId(d.space_id), createdMs: 1, data: { status: "meta", kind: "note", story: false, text: text, at: Date.now() } });
      if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
      res.json(await notesFor(d));
    } catch (e) { console.error("notes save:", e.message); res.status(500).json({ error: "Could not save your note." }); }
  });

  /* MILAN-COLLAB: a friend joins your post as collaborator; it shows on both profiles once they accept */
  function cbInboxId(space) { return space.slice(6) + "_0000000000001_c011ab"; }
  function cbListId(space) { return space.slice(6) + "_0000000000001_c011ad"; }
  async function cbRead(eng, rid) {
    try {
      var r = await call(eng, "read", { recordId: rid });
      var L = r.status === 200 && r.body && r.body.data && Array.isArray(r.body.data.ids) ? r.body.data.ids : [];
      return L.filter(function (x) { return typeof x === "string" && !!parseId(x); });
    } catch (e) { return []; }
  }
  async function cbEdit(did, which, fn) {
    var eng = engineByDid(did); if (!eng) throw new Error("no engine");
    var rid = which === "inbox" ? cbInboxId(eng.space) : cbListId(eng.space);
    return withLock("cb-" + which + "-" + did, async function () {
      var L = fn(await cbRead(eng, rid));
      var w = await putPost(eng, { recordId: rid, createdMs: 1, data: { status: "meta", kind: "collab-" + which, story: false, ids: L.slice(-500) } });
      if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
      return L;
    });
  }
  async function cbItems(ids, d, ok) {
    var recs = (await Promise.all(ids.map(async function (id) {
      try {
        var pid = parseId(id), oe = pid ? engineBySpace(pid.space) : null; if (!oe) return null;
        var p = await getPost(oe, id);
        if (!p || !p.data || p.data.status !== "ready" || p.data.archived || !p.data.collab || !ok(p.data, oe.did)) return null;
        return { recordId: id, owner: oe.did, createdMs: p.createdMs, data: p.data };
      } catch (e) { return null; }
    }))).filter(Boolean);
    var owners = recs.map(function (r) { return r.owner; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var names = owners.length ? await nameMap(owners) : {};
    return recs.map(function (r) { return toItem(r, names[r.owner], d); });
  }
  app.post("/api/posts/:id/collab", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(403).json({ error: "You can add a collaborator only to your own post." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    var who = String((req.body || {}).did || "");
    try {
      if (who && (!/^did:milan:[0-9a-f]{32}$/.test(who) || who === d.did || (await friendDids(d.did)).indexOf(who) < 0)) return res.status(400).json({ error: "You can invite only your friends." });
      var nm = who ? ((await nameMap([who]))[who] || "MILAN user") : "";
      var prev = await withLock(id, async function () {
        var p = await getPost(eng, id);
        if (!p || !p.data || p.data.status !== "ready" || p.data.story || p.data.parent) return false;
        var old = p.data.collab ? p.data.collab.did : "";
        if (who) p.data.collab = { did: who, name: nm, ok: false }; else delete p.data.collab;
        await savePost(eng, id, p); return { old: old };
      });
      if (prev === false) return res.status(404).json({ error: "Post not found." });
      if (prev.old && prev.old !== who) {
        try { await cbEdit(prev.old, "inbox", function (L) { return L.filter(function (x) { return x !== id; }); }); await cbEdit(prev.old, "list", function (L) { return L.filter(function (x) { return x !== id; }); }); } catch (e) { }
      }
      if (who) await cbEdit(who, "inbox", function (L) { return L.filter(function (x) { return x !== id; }).concat([id]); });
      res.json({ ok: true });
    } catch (e) { console.error("collab invite:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not send the invite." }); }
  });
  app.get("/api/collab/invites", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var eng = engineByDid(d.did); if (!eng) return res.json({ items: [] });
    try {
      var ids = (await cbRead(eng, cbInboxId(eng.space))).slice(-50).reverse();
      res.set("Cache-Control", "no-store");
      res.json({ items: await cbItems(ids, d, function (pd) { return pd.collab.did === d.did && !pd.collab.ok; }) });
    } catch (e) { console.error("collab invites:", e.message); res.status(500).json({ error: "Could not load invites." }); }
  });
  app.post("/api/collab/respond", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var b = req.body || {}, id = String(b.postId || ""), accept = b.accept === true, pid = parseId(id), oe = pid ? engineBySpace(pid.space) : null;
    if (!oe) return res.status(404).json({ error: "Post not found." });
    try {
      var ok = await withLock(id, async function () {
        var p = await getPost(oe, id);
        if (!p || !p.data || !p.data.collab || p.data.collab.did !== d.did) return false;
        if (accept) p.data.collab.ok = true; else delete p.data.collab;
        await savePost(oe, id, p); return true;
      });
      await cbEdit(d.did, "inbox", function (L) { return L.filter(function (x) { return x !== id; }); });
      if (!ok) return res.status(404).json({ error: "This invite is no longer available." });
      if (accept) await cbEdit(d.did, "list", function (L) { return L.filter(function (x) { return x !== id; }).concat([id]); });
      res.json({ ok: true, accepted: accept });
    } catch (e) { console.error("collab respond:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not answer the invite." }); }
  });
  app.get("/api/collab/posts", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var did = String(req.query.did || d.did), eng = engineByDid(did);
    if (!eng) return res.json({ items: [] });
    try {
      var ids = (await cbRead(eng, cbListId(eng.space))).slice(-60).reverse();
      res.set("Cache-Control", "no-store");
      res.json({ items: await cbItems(ids, d, function (pd, owner) { return pd.collab.ok && pd.collab.did === did && (pd.accessMode === "public" || d.did === did || d.did === owner); }) });
    } catch (e) { console.error("collab posts:", e.message); res.status(500).json({ error: "Could not load posts." }); }
  });

  /* MILAN-PRIVACY-CONTROLS: mute, restrict and hidden words; your lists are a hidden record in your DWN */
  function privId(space) { return space.slice(6) + "_0000000000001_b10c4d"; }
  async function readPriv(eng, space) {
    try {
      var r = await call(eng, "read", { recordId: privId(space) });
      var d = r.status === 200 && r.body && r.body.data ? r.body.data : {};
      function L(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string" && x; }) : []; }
      return { muted: L(d.muted), restricted: L(d.restricted), words: L(d.words) };
    } catch (e) { return { muted: [], restricted: [], words: [] }; }
  }
  function privHit(text, words) {
    var t = String(text || "");
    for (var i = 0; i < words.length; i++) {
      var w = words[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp("(^|[^\\p{L}\\p{N}])" + w + "(?![\\p{L}\\p{N}])", "iu").test(t)) return true;
    }
    return false;
  }
  function privSees(c, pv, viewer, owner) {
    if (!c || c.did === viewer) return true;
    if (pv.restricted.indexOf(c.did) > -1 && viewer !== owner) return false;
    if (pv.words.length && privHit(c.text, pv.words)) return false;
    return true;
  }
  async function privOut(pv) {
    var ids = pv.muted.concat(pv.restricted).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var names = ids.length ? await nameMap(ids) : {};
    function P(l) { return l.map(function (x) { return { did: x, name: names[x] || "MILAN user" }; }); }
    return { muted: P(pv.muted), restricted: P(pv.restricted), words: pv.words };
  }
  app.get("/api/privacy-controls", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try { res.set("Cache-Control", "no-store"); res.json(await privOut(await readPriv(eng, d.space_id))); }
    catch (e) { console.error("privacy controls:", e.message); res.status(500).json({ error: "Could not load." }); }
  });
  app.post("/api/privacy-controls", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    var b = req.body || {}, act = String(b.action || ""), who = String(b.did || ""), bad = false;
    try {
      var out = await withLock("priv-" + d.did, async function () {
        var pv = await readPriv(eng, d.space_id);
        if (Array.isArray(b.words)) {
          pv.words = b.words.map(function (w) { return String(w || "").toLowerCase().replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 30); })
            .filter(function (w, i, a) { return w && a.indexOf(w) === i; }).slice(0, 100);
        } else {
          var k = (act === "mute" || act === "unmute") ? "muted" : (act === "restrict" || act === "unrestrict") ? "restricted" : "";
          if (!k || !/^did:milan:[0-9a-f]{32}$/.test(who) || who === d.did) { bad = true; return null; }
          pv[k] = pv[k].filter(function (x) { return x !== who; });
          if (act === "mute" || act === "restrict") pv[k].push(who);
          pv[k] = pv[k].slice(-1000);
        }
        var w = await putPost(eng, { recordId: privId(d.space_id), createdMs: 1, data: { status: "meta", kind: "privacy", story: false, muted: pv.muted, restricted: pv.restricted, words: pv.words } });
        if (w.status !== 201 && w.status !== 200) throw new Error("engine write " + w.status);
        return pv;
      });
      if (bad) return res.status(400).json({ error: "Choose a person." });
      res.json(await privOut(out));
    } catch (e) { console.error("privacy controls save:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not save." }); }
  });

  /* MILAN-STICKERS: poll, question and quiz stickers on stories; one vote per person, the owner sees every answer */
  function stClean(v, n) { return String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n); }
  function stickerOut(p, meDid, isOwner) {
    var s = p && p.sticker; if (!s || !s.type) return null;
    var o = { type: s.type, q: s.q, opts: Array.isArray(s.opts) ? s.opts : [], counts: [], total: 0, mine: -1, answer: -1, answered: false, answers: [] };
    if (s.type === "question") {
      var A = Array.isArray(p.stickerAnswers) ? p.stickerAnswers : [];
      o.total = A.length; o.answered = A.some(function (a) { return a.did === meDid; });
      if (isOwner) o.answers = A.slice(-100).reverse().map(function (a) { return { did: a.did, text: a.text }; });
      return o;
    }
    var v = p.stickerVotes && typeof p.stickerVotes === "object" ? p.stickerVotes : {};
    o.counts = o.opts.map(function () { return 0; });
    Object.keys(v).forEach(function (k) { var c = v[k]; if (c >= 0 && c < o.counts.length) { o.counts[c]++; o.total++; } });
    if (meDid && v[meDid] !== undefined) o.mine = v[meDid];
    if (s.type === "quiz" && (isOwner || o.mine > -1)) o.answer = s.answer;
    return o;
  }
  app.post("/api/posts/:id/sticker-set", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(403).json({ error: "You can add stickers only to your own story." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    var b = req.body || {}, type = String(b.type || "");
    if (["poll", "quiz", "question"].indexOf(type) < 0) return res.status(400).json({ error: "Choose a sticker type." });
    var q = stClean(b.q, 120); if (!q) return res.status(400).json({ error: "Write a question." });
    var opts = (Array.isArray(b.opts) ? b.opts : []).map(function (x) { return stClean(x, 30); }).filter(Boolean);
    if (type === "poll" && opts.length !== 2) return res.status(400).json({ error: "A poll needs two answers." });
    if (type === "quiz" && (opts.length < 2 || opts.length > 4)) return res.status(400).json({ error: "A quiz needs two to four options." });
    var ans = parseInt(b.answer, 10);
    if (type === "quiz" && !(ans >= 0 && ans < opts.length)) return res.status(400).json({ error: "Pick the right answer." });
    try {
      var ok = await withLock(id, async function () {
        var p = await getPost(eng, id); if (!p || !p.data || !p.data.story) return false;
        p.data.sticker = { type: type, q: q, opts: type === "question" ? [] : opts, answer: type === "quiz" ? ans : -1 };
        await savePost(eng, id, p); return true;
      });
      if (!ok) return res.status(404).json({ error: "Story not found." });
      res.json({ ok: true });
    } catch (e) { console.error("sticker set:", e.message); res.status(500).json({ error: "Could not add the sticker." }); }
  });
  app.post("/api/posts/:id/sticker", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var s = x.p.data.sticker;
      if (!x.p.data.story || !s || !s.type) return res.status(404).json({ error: "This story has no sticker." });
      if (x.eng.did === x.d.did) return res.status(400).json({ error: "You cannot answer your own sticker." });
      var b = req.body || {}, bad = false;
      var out = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p || !p.data || !p.data.sticker) return null;
        if (p.data.sticker.type === "question") {
          var t = stClean(b.text, 200); if (!t) { bad = true; return null; }
          var A = (Array.isArray(p.data.stickerAnswers) ? p.data.stickerAnswers : []).filter(function (a) { return a.did !== x.d.did; });
          A.push({ did: x.d.did, text: t, at: Date.now() }); p.data.stickerAnswers = A.slice(-500);
        } else {
          var c = parseInt(b.choice, 10), n = (p.data.sticker.opts || []).length;
          if (!(c >= 0 && c < n)) { bad = true; return null; }
          var V = p.data.stickerVotes && typeof p.data.stickerVotes === "object" ? p.data.stickerVotes : {};
          if (V[x.d.did] === undefined) V[x.d.did] = c;
          p.data.stickerVotes = V;
        }
        await savePost(x.eng, x.id, p);
        return stickerOut(p.data, x.d.did, false);
      });
      if (bad) return res.status(400).json({ error: "Choose an answer." });
      if (!out) return res.status(404).json({ error: "Story not found." });
      res.json({ sticker: out });
    } catch (e) { console.error("sticker vote:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not send your answer." }); }
  });

  /* MILAN-ARCHIVE: hide your own post from your profile and every feed without deleting it */
  app.post("/api/posts/:id/archive", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(403).json({ error: "You can archive only your own posts." });
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var want = !!(req.body || {}).archived;
      var on = await withLock(id, async function () {
        var p = await getPost(eng, id);
        if (!p || !p.data || p.data.status !== "ready" || p.data.story || p.data.parent) return null;
        p.data.archived = want; await savePost(eng, id, p); return want;
      });
      if (on === null) return res.status(404).json({ error: "Post not found." });
      res.json({ archived: on });
    } catch (e) { console.error("archive:", e.message); res.status(500).json({ error: "Could not archive." }); }
  });

  /* 4) media download / video streaming (token in header or ?t=) */
  /* MILAN-SHOP: every product is a record in its seller's own DWN (protocol milan-shop) and its photos are blobs in the same
     engine. The shop view is assembled from public, live listings across DWNs and cached for 60 seconds. No central catalogue. */
  var SHOP_PROTO = "milan-shop", SHOP_MAX_PHOTOS = 6, shopCache = { at: 0, list: [], warned: false };
  var SHOP_CATS = ["Fashion", "Electronics", "Home", "Beauty", "Books", "Food", "Handmade", "Sports", "Kids", "Other"];
  function shopTxt(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, n); }
  function shopWrite(eng, id, createdMs, data) { return call(eng, "write", { recordId: id, protocol: SHOP_PROTO, protocolPath: "product", createdMs: createdMs, data: data }); }
  async function shopRead(eng, id) { var r = await call(eng, "read", { recordId: id }); return r.status === 200 && r.body && r.body.data && r.body.data.kind === "milan-product" ? r.body : null; }
  function shopPublic(p, did, name) {
    return { id: p.id, seller: did, sellerName: name || "MILAN seller", title: p.title, price: p.price, mrp: p.mrp || 0, category: p.category, description: p.description || "",
      stock: p.stock, city: p.city || "", photos: (p.photos || []).length, status: p.status, createdMs: p.createdMs };
  }
  async function shopQueryEngine(eng) {
    var out = [], before = 0;
    for (var g = 0; g < 5; g++) {
      var r = await call(eng, "query", { protocol: SHOP_PROTO, beforeMs: before, limit: 100 });
      if (r.status !== 200) throw new Error("query " + r.status + " " + JSON.stringify(r.body || {}).slice(0, 120));
      var items = (r.body && r.body.items) || [];
      items.forEach(function (it) { if (it.data && it.data.kind === "milan-product") out.push(it.data); });
      if (items.length < 100 || !items[items.length - 1].createdMs) break;
      before = items[items.length - 1].createdMs;
    }
    return out;
  }
  async function shopCorpus() {
    if (Date.now() - shopCache.at < 60000) return shopCache.list;
    var all = [];
    await Promise.all(registry().map(async function (e) {
      var eng = withToken(e); if (!eng) return;
      try { (await shopQueryEngine(eng)).forEach(function (p) { if (p.status === "live" && (p.photos || []).length) all.push({ p: p, did: eng.did }); }); }
      catch (x) { if (!shopCache.warned) { shopCache.warned = true; console.error("shop query:", x.message); } }
    }));
    var names = {};
    try { var ds = all.map(function (x) { return x.did; }).filter(function (d, i, a) { return a.indexOf(d) === i; }); if (ds.length) names = await nameMap(ds); } catch (x) { }
    var list = all.map(function (x) { return shopPublic(x.p, x.did, names[x.did]); }).sort(function (a, b) { return b.createdMs - a.createdMs; });
    shopCache = { at: Date.now(), list: list, warned: shopCache.warned };
    return list;
  }
  function shopOwner(req, res) {
    var d = userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var eng = engineByDid(d.did);
    if (!eng || eng.space !== d.space_id) { res.status(503).json({ error: "Your DWN is not available." }); return null; }
    return { d: d, eng: eng };
  }
  app.get("/api/shop/products", async function (req, res) {
    try {
      res.set("Cache-Control", "no-store");
      var words = shopTxt(req.query.q, 80).toLowerCase().split(/\s+/).filter(Boolean), cat = shopTxt(req.query.cat, 30);
      var list = (await shopCorpus()).filter(function (x) {
        if (cat && x.category !== cat) return false;
        if (!words.length) return true;
        var hay = (x.title + " " + x.description + " " + x.category + " " + x.sellerName + " " + x.city).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) > -1; });
      });
      res.json({ items: list.slice(0, 200), categories: SHOP_CATS });
    } catch (e) { console.error("shop list:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load the shop." }); }
  });
  app.get("/api/shop/mine", async function (req, res) {
    var o = shopOwner(req, res); if (!o) return;
    try {
      res.set("Cache-Control", "no-store");
      var names = await nameMap([o.d.did]);
      res.json({ items: (await shopQueryEngine(o.eng)).map(function (p) { return shopPublic(p, o.d.did, names[o.d.did]); }).sort(function (a, b) { return b.createdMs - a.createdMs; }) });
    } catch (e) { console.error("shop mine:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load your shop." }); }
  });
  app.post("/api/shop/products", async function (req, res) {
    var o = shopOwner(req, res); if (!o) return;
    try {
      var b = req.body || {};
      var title = shopTxt(b.title, 120), price = Math.round(Number(b.price)), mrp = Math.round(Number(b.mrp) || 0), stock = Math.round(Number(b.stock));
      var cat = SHOP_CATS.indexOf(String(b.category)) > -1 ? String(b.category) : "";
      if (title.length < 3) return res.status(400).json({ error: "Give your product a name." });
      if (!(price >= 1 && price <= 10000000)) return res.status(400).json({ error: "Enter a price in rupees." });
      if (!cat) return res.status(400).json({ error: "Choose a category." });
      if (!(stock >= 0 && stock <= 100000)) return res.status(400).json({ error: "Enter how many you have." });
      if (!(mrp >= price && mrp <= 10000000)) mrp = 0;
      var now = Date.now(), id = String(b.id || ""), prev = null;
      if (id) {
        var pid = parseId(id);
        if (!pid || pid.space !== o.d.space_id) return res.status(400).json({ error: "Bad product." });
        prev = await shopRead(o.eng, id);
        if (!prev) return res.status(404).json({ error: "This product no longer exists." });
      } else id = newId(o.d.space_id);
      var data = { kind: "milan-product", id: id, title: title, price: price, mrp: mrp, category: cat, description: shopTxt(b.description, 2000), stock: stock,
        city: shopTxt(b.city, 60), status: b.status === "paused" ? "paused" : "live", photos: prev ? (prev.data.photos || []) : [], createdMs: prev ? prev.data.createdMs : now, updatedMs: now };
      var w = await shopWrite(o.eng, id, data.createdMs, data);
      if (w.status !== 201 && w.status !== 200) { console.error("shop write:", w.status, JSON.stringify(w.body || {}).slice(0, 160)); return res.status(502).json({ error: "Your DWN could not store the product." }); }
      shopCache.at = 0;
      res.json({ id: id });
    } catch (e) { console.error("shop save:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not save the product." }); }
  });
  app.post("/api/shop/products/:id/photo", async function (req, res) {
    var o = shopOwner(req, res); if (!o) return;
    var id = String(req.params.id || ""), pid = parseId(id), tmp = null;
    if (!pid || pid.space !== o.d.space_id) return res.status(400).json({ error: "Bad product." });
    try {
      var p = await shopRead(o.eng, id);
      if (!p) return res.status(404).json({ error: "This product no longer exists." });
      var photos = p.data.photos || [];
      if (photos.length >= SHOP_MAX_PHOTOS) return res.status(400).json({ error: "A product can have up to 6 photos." });
      var buf = Buffer.from(String((req.body || {}).jpeg || ""), "base64");
      if (buf.length < 200 || buf.length > 4 * 1024 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ error: "Please choose a photo (JPEG, up to 4 MB)." });
      var dir = dwnSpaceDir(o.d), qerr = dir ? checkQuota(dir, buf.length, 0) : null;
      if (qerr) return res.status(qerr.code).json(qerr.body);
      var blob = "shop-" + id + "-" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex");
      tmp = tmpFile(id + "-" + crypto.randomBytes(3).toString("hex"), "jpg"); fs.writeFileSync(tmp, buf);
      if (!(await blobPutFile(o.eng, blob, tmp, "image/jpeg"))) throw new Error("blob store write failed");
      p.data.photos = photos.concat([blob]); p.data.updatedMs = Date.now();
      var w = await shopWrite(o.eng, id, p.data.createdMs, p.data);
      if (w.status !== 201 && w.status !== 200) { blobDelete(o.eng, blob); throw new Error("engine write " + w.status); }
      shopCache.at = 0;
      res.json({ ok: true, photos: p.data.photos.length });
    } catch (e) { console.error("shop photo:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not save the photo." }); }
    finally { if (tmp) { try { fs.unlinkSync(tmp); } catch (x) { } } }
  });
  app.delete("/api/shop/products/:id", async function (req, res) {
    var o = shopOwner(req, res); if (!o) return;
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== o.d.space_id) return res.status(400).json({ error: "Bad product." });
    try {
      var p = await shopRead(o.eng, id);
      if (p) { (p.data.photos || []).forEach(function (bl) { blobDelete(o.eng, bl); }); await call(o.eng, "delete", { recordId: id }); }
      shopCache.at = 0;
      res.json({ ok: true });
    } catch (e) { console.error("shop delete:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not delete the product." }); }
  });
  app.get("/api/shop/photo/:id/:n", async function (req, res) {
    var id = String(req.params.id || ""), pid = parseId(id), n = parseInt(req.params.n, 10);
    if (!pid || !(n >= 0 && n < SHOP_MAX_PHOTOS)) return res.status(404).end();
    try {
      var eng = engineBySpace(pid.space); if (!eng) return res.status(404).end();
      var p = await shopRead(eng, id), bl = p && (p.data.photos || [])[n];
      if (!bl) return res.status(404).end();
      var meta = await blobMeta(eng, bl); if (!meta) return res.status(404).end();
      var size = Number(meta.size);
      res.set("Content-Type", "image/jpeg"); res.set("X-Content-Type-Options", "nosniff"); res.set("Cache-Control", "public, max-age=600"); res.set("Content-Length", String(size));
      for (var ci = 0; ci * BLOB_CHUNK < size; ci++) {
        if (res.writableEnded || req.destroyed) break;
        var cr = await blobReq(eng, "get", { "X-Blob-Id": bl, "X-Blob-Index": String(ci) }, Buffer.alloc(0));
        if (!cr || cr.status !== 200) break;
        if (!res.write(cr.body)) await new Promise(function (ok) { res.once("drain", ok); res.once("close", ok); });
      }
      res.end();
    } catch (e) { if (!res.headersSent) res.status(500).end(); else res.end(); }
  });

  app.get("/api/posts/:id/media", async function (req, res) {
    var d = userFrom(req, true);
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid) return res.status(400).end();
    try {
      var eng = engineBySpace(pid.space);
      if (!eng) return res.status(404).end();
      var p = await getPost(eng, id);
      var md = p && p.data && p.data.status === "ready" ? p.data.media : null;
      if (md && p.data.archived && !(d && d.did === eng.did)) md = null;
      if (!md || !md.blob) return res.status(404).end();
      var mode = p.data.accessMode;
      if (p.data.parent) { var pp = await getPost(eng, p.data.parent); if (!pp || !pp.data) return res.status(404).end(); mode = pp.data.accessMode; }
      var ok = mode === "public" || (d && d.did === eng.did);
      if (!ok && d && mode === "friends") ok = (await friendDids(d.did)).indexOf(eng.did) > -1;
      if (!ok && d && mode === "close") ok = (await readClose(eng, eng.space)).indexOf(d.did) > -1;
      if (!ok) return res.status(d ? 403 : 401).end();
      var meta = await blobMeta(eng, md.blob);
      if (!meta) return res.status(404).end();
      var size = Number(meta.size), start = 0, end = size - 1, status = 200;
      var rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
      if (rg && size > 0) {
        if (rg[1] === "") { start = Math.max(0, size - Number(rg[2] || 0)); }
        else { start = Number(rg[1]); if (rg[2] !== "") end = Math.min(end, Number(rg[2])); }
        if (start > end || start >= size) { res.set("Content-Range", "bytes */" + size); return res.status(416).end(); }
        status = 206;
      }
      res.status(status);
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Cache-Control", "private, max-age=3600");
      res.set("Accept-Ranges", "bytes");
      res.set("Content-Type", md.kind === "file" ? "application/octet-stream" : md.mime);
      if (md.kind === "file") res.set("Content-Disposition", "attachment; filename*=UTF-8''" + encodeURIComponent(md.name || "file").replace(/'/g, "%27"));
      if (status === 206) res.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
      res.set("Content-Length", String(end - start + 1));
      if (req.method === "HEAD") return res.end();
      for (var ci = Math.floor(start / BLOB_CHUNK); ci <= Math.floor(end / BLOB_CHUNK); ci++) {
        if (res.writableEnded || req.destroyed) break;
        var cr = await blobReq(eng, "get", { "X-Blob-Id": md.blob, "X-Blob-Index": String(ci) }, Buffer.alloc(0));
        if (!cr || cr.status !== 200) break;
        var cs = ci * BLOB_CHUNK, from = Math.max(0, start - cs), to = Math.min(cr.body.length, end - cs + 1);
        if (!res.write(cr.body.subarray(from, to))) await new Promise(function (ok) { res.once("drain", ok); res.once("close", ok); });
      }
      res.end();
    } catch (e) { console.error("posts media:", e.message); if (!res.headersSent) res.status(500).end(); }
  });

  /* 5) delete own post from own engine */
  /* MILAN-SONGS: YouTube song on a post (stored in the owner's DWN record) and the official embedded player page */
  app.put("/api/posts/:id/song", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(404).json({ error: "Post not found" });
    var eng = engineByDid(d.did);
    if (!eng) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var b = req.body || {}, sg = b.song ? songClean(b.song) : null;
      if (b.song && !sg) return res.status(400).json({ error: "Invalid song." });
      var p = await getPost(eng, id);
      if (!p) return res.status(404).json({ error: "Post not found" });
      if (sg) p.data.song = sg; else delete p.data.song;
      var w = await putPost(eng, { recordId: id, createdMs: p.createdMs, data: p.data });
      if (w.status !== 200 && w.status !== 201) return res.status(502).json({ error: "Could not update the song." });
      res.json({ ok: true, song: sg });
    } catch (e) { res.status(500).json({ error: "Could not update the song." }); }
  });
  app.get("/api/yt/player", function (req, res) {
    res.set("Cache-Control", "public, max-age=600");
    res.set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com; style-src 'unsafe-inline'; img-src https: data:; connect-src https:");
    res.type("html").send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}#p{width:100%;height:100%}</style></head><body><div id="p"></div>'
      + '<script>var P=null,pend=null,ready=false,mute=false;'
      + 'window.milanPlay=function(id){pend=id;if(ready){P.loadVideoById(id);if(mute)P.mute();else P.unMute();}};'
      + 'window.milanPause=function(){try{if(ready)P.pauseVideo();}catch(e){}};'
      + 'window.milanMute=function(m){mute=!!m;try{if(ready){if(mute)P.mute();else P.unMute();}}catch(e){}};'
      + 'window.milanToggle=function(){try{if(ready){if(P.getPlayerState()===1)P.pauseVideo();else P.playVideo();}}catch(e){}};'
      + 'window.milanSeek=function(s){try{if(ready)P.seekTo(Math.max(0,Number(s)||0),true);}catch(e){}};window.milanTime=function(){try{if(ready)return [P.getCurrentTime()||0,P.getDuration()||0,P.getPlayerState()].join(",");}catch(e){}return "";};'
      + 'function onYouTubeIframeAPIReady(){P=new YT.Player("p",{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",playerVars:{autoplay:1,playsinline:1,rel:0,modestbranding:1,controls:0},events:{onReady:function(){ready=true;if(mute)P.mute();if(pend)P.loadVideoById(pend);},onStateChange:function(e){if(e.data===0)P.playVideo();}}});}</script>'
      + '<script src="https://www.youtube.com/iframe_api"></script></body></html>');
  });
  app.get("/api/yt/embed/:id", function (req, res) {
    var id = String(req.params.id || "");
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return res.status(404).send("Not found"); var yst = Math.max(0, Math.floor(Number(req.query.start) || 0)), yen = Math.max(0, Math.floor(Number(req.query.end) || 0)); var yse = (yst > 0 ? "start=" + yst + "&" : "") + (yen > yst ? "end=" + yen + "&" : "");
    res.set("Cache-Control", "public, max-age=3600");
    res.set("Content-Security-Policy", "default-src 'none'; frame-src https://www.youtube-nocookie.com https://www.youtube.com; style-src 'unsafe-inline'");
    res.type("html").send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?' + yse + 'autoplay=1&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>');
  });
  app.put("/api/posts/:id/visibility", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var id = String(req.params.id || ""), pid = parseId(id);
    if (!pid || pid.space !== d.space_id) return res.status(404).json({ error: "Post not found" });
    var mode = String((req.body || {}).accessMode || "");
    if (["private", "friends", "public"].indexOf(mode) < 0) return res.status(400).json({ error: "Invalid visibility." });
    var eng = engineByDid(d.did);
    if (!eng) return res.status(503).json({ error: "Your DWN is not available." });
    try {
      var p = await getPost(eng, id);
      if (!p) return res.status(404).json({ error: "Post not found" });
      p.data.accessMode = mode;
      var w = await putPost(eng, { recordId: id, createdMs: p.createdMs, data: p.data });
      if (w.status !== 200 && w.status !== 201) return res.status(502).json({ error: "Could not update visibility." });
      res.json({ ok: true, accessMode: mode });
    } catch (e) { res.status(500).json({ error: "Could not update visibility." }); }
  });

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
      if (md && md.blob) await blobDelete(eng, md.blob);
      if (md && md.file && MEDIA_RE.test(md.file)) { try { fs.unlinkSync(path.join(mediaDir(pid.space), md.file)); } catch (e) {} }
      for (var cx of (Array.isArray(p.data.extra) ? p.data.extra : [])) { try { var cp2 = await getPost(eng, cx.id); if (cp2 && cp2.data && cp2.data.parent === id) { if (cp2.data.media && cp2.data.media.blob) await blobDelete(eng, cp2.data.media.blob); await dropPost(eng, cx.id); } } catch (e) {} }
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
          if (it.data && it.data.status === "uploading") { blobDelete(eng, "post-" + it.recordId); dropPost(eng, it.recordId); }
        });
      }).catch(function () {});
    });
  }, 3600 * 1000).unref();


  /* move any file-based post media into the owner's Blob store (LevelDB) */
  setTimeout(async function () {
    var moved = 0;
    for (var e of registry()) {
      var eng = withToken(e); if (!eng) continue;
      try {
        var r = await call(eng, "query", { protocol: PROTO, limit: 200 });
        for (var it of ((r.body && r.body.items) || [])) {
          var md = it.data && it.data.media;
          if (!md || md.blob || !md.file || !MEDIA_RE.test(md.file)) continue;
          var f = path.join(mediaDir(e.space), md.file);
          if (!fs.existsSync(f)) continue;
          if (await blobPutFile(eng, "post-" + it.recordId, f, md.mime)) {
            md.blob = "post-" + it.recordId;
            var w = await putPost(eng, { recordId: it.recordId, createdMs: it.createdMs, data: it.data });
            if (w.status === 201) { fs.unlinkSync(f); moved++; }
          }
        }
      } catch (x) {}
    }
    console.log("MILAN post media in Blob store, moved now:", moved);
  }, 12000);

  /* YouTube in posts: search goes through MILAN server (user IP never reaches Google); a post stores only id/title/channel */
  var https = require("https");
  var YT_ID = /^[A-Za-z0-9_-]{11}$/;
  function ytText(s, n) { return String(s || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, n).trim(); }
  function ytClean(y) {
    if (!y || typeof y !== "object" || !YT_ID.test(String(y.id || ""))) return null;
    var o = { id: String(y.id), title: ytText(y.title, 200) || "YouTube", channel: ytText(y.channel, 120) }; var st = Math.floor(Number(y.start) || 0); if (st > 0 && st <= 36000) o.start = st; var du = Number(y.dur); if (du === 15 || du === 30) o.dur = du; var en = Math.floor(Number(y.end) || 0); if (en > (o.start || 0) && en <= 36000) o.end = en; return o;
  }
  function songClean(y) {
    if (y && typeof y === "object" && y.src === "au") {
      var id = String(y.id || "");
      if (!/^[A-Za-z0-9]{2,20}$/.test(id)) return null;
      var o = { src: "au", id: id, title: ytText(y.title, 200) || "Song", channel: ytText(y.channel, 120) };
      var st = Math.floor(Number(y.start) || 0); if (st > 0 && st <= 36000) o.start = st;
      var en = Math.floor(Number(y.end) || 0); if (en > (o.start || 0) && en <= 36000) o.end = en;
      return o;
    }
    return ytClean(y);
  }
  function ytDecode(s) {
    return String(s || "").replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  }
  function ytGet(url) {
    return new Promise(function (resolve) {
      var rq = https.get(url, { timeout: 8000 }, function (rs) {
        var parts = []; rs.on("data", function (c) { parts.push(c); });
        rs.on("end", function () { resolve({ status: rs.statusCode, type: String(rs.headers["content-type"] || ""), body: Buffer.concat(parts) }); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("timeout")); });
      rq.on("error", function () { resolve(null); });
    });
  }
  var ytCache = new Map(), ytHits = new Map();
  var __ytLen = {};
  app.get("/api/yt/len/:id", async function (req, res) {
    var id = String(req.params.id || "");
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return res.status(404).json({ error: "Not found" });
    if (__ytLen[id]) return res.json({ seconds: __ytLen[id] });
    try {
      var r = await ytGet("https://www.youtube.com/watch?v=" + id + "&hl=en");
      var mm = /"lengthSeconds":"(\d+)"/.exec(String((r && r.body) || ""));
      var sec = mm ? Number(mm[1]) : 0;
      if (sec > 0) __ytLen[id] = sec;
      res.json({ seconds: sec });
    } catch (e) { res.json({ seconds: 0 }); }
  });
  var auCache = new Map();
  app.get("/api/au/search", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var q = ytText(req.query.q, 100).toLowerCase();
    if (q.length < 2) return res.json({ items: [] });
    var now = Date.now(), c = auCache.get(q);
    if (c && c.exp > now) return res.json({ items: c.items });
    try {
      var r = await ytGet("https://api.audius.co/v1/tracks/search?app_name=MILAN&query=" + encodeURIComponent(q));
      if (!r || r.status !== 200) return res.status(502).json({ error: "Song search is busy right now. Please try again in a moment." });
      var items = (JSON.parse(r.body.toString("utf8")).data || []).filter(function (t) { return t && t.id && t.is_streamable !== false; }).slice(0, 20).map(function (t) {
        return { id: String(t.id), title: ytText(t.title, 200) || "Song", channel: ytText(t.user && t.user.name, 120), duration: Math.floor(Number(t.duration) || 0) };
      });
      if (auCache.size > 500) auCache.clear();
      if (items.length) auCache.set(q, { items: items, exp: now + 6 * 3600000 });
      res.json({ items: items });
    } catch (e) { console.error("au search:", e.message); res.status(502).json({ error: "Song search is busy right now. Please try again in a moment." }); }
  });
  async function ytScrape(q) {
    try {
      var r = await ytGet("https://www.youtube.com/results?hl=en&search_query=" + encodeURIComponent(q));
      if (!r || r.status !== 200) return null;
      var html = r.body.toString("utf8"), out = [], seen = {};
      var dec = function (x) { try { return JSON.parse('"' + x + '"'); } catch (e) { return x; } };
      var parts = html.split('"videoRenderer":{"videoId":"');
      for (var k = 1; k < parts.length && out.length < 10; k++) {
        var p = parts[k], vid = p.slice(0, 11);
        if (!YT_ID.test(vid) || seen[vid]) continue;
        var t = /"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(p);
        var o = /"(?:ownerText|longBylineText)":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(p);
        var it = ytClean({ id: vid, title: t ? dec(t[1]) : "", channel: o ? dec(o[1]) : "" });
        if (it) { seen[vid] = 1; out.push(it); }
      }
      return out;
    } catch (e) { console.error("yt scrape:", e.message); return null; }
  }
  app.get("/api/yt/search", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    var key = process.env.YOUTUBE_API_KEY || "";
    var q = ytText(req.query.q, 100).toLowerCase();
    if (q.length < 2) return res.json({ items: [] });
    var now = Date.now(), c = ytCache.get(q);
    if (c && c.exp > now) return res.json({ items: c.items });
    var h = (ytHits.get(d.did) || []).filter(function (x) { return x > now - 3600000; });
    var items = null;
    if (key && h.length < 60) {
      h.push(now); ytHits.set(d.did, h);
      var r = await ytGet("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=10&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(key));
      if (r && r.status === 200) {
        try {
          items = (JSON.parse(r.body.toString("utf8")).items || []).map(function (it) {
            return ytClean({ id: it.id && it.id.videoId, title: ytDecode(it.snippet && it.snippet.title), channel: ytDecode(it.snippet && it.snippet.channelTitle) });
          }).filter(Boolean);
        } catch (e) { items = null; }
      } else console.error("yt search api:", r ? r.status : "network", "- using page search");
    }
    if (!items || !items.length) { var sc = await ytScrape(q); if (sc && sc.length) items = sc; }
    if (!items) return res.status(502).json({ error: "Song search is busy right now. Please try again in a moment." });
    if (ytCache.size > 500) ytCache.clear();
    if (items.length) ytCache.set(q, { items: items, exp: now + 6 * 3600000 });
    res.json({ items: items });
  });
  app.get("/api/yt/thumb/:id", async function (req, res) {
    var id = String(req.params.id || "");
    if (!YT_ID.test(id)) return res.status(400).end();
    var r = await ytGet("https://i.ytimg.com/vi/" + id + "/mqdefault.jpg");
    if (!r || r.status !== 200 || !/^image\//.test(r.type)) return res.status(404).end();
    res.set("Content-Type", "image/jpeg");
    res.set("Cache-Control", "public, max-age=604800");
    res.set("X-Content-Type-Options", "nosniff");
    res.end(r.body);
  });

  /* likes + comments: stored inside the post record, in the post owner's own DWN */
  var __locks = {};
  function withLock(id, fn) {
    var run = (__locks[id] || Promise.resolve()).then(fn, fn);
    var tail = run.catch(function () {});
    __locks[id] = tail;
    tail.then(function () { if (__locks[id] === tail) delete __locks[id]; });
    return run;
  }
  async function canSee(d, eng, p) {
    var mode = p.data.accessMode;
    if (d.did === eng.did || mode === "public") return true;
    if (mode === "friends") return (await friendDids(d.did)).indexOf(eng.did) > -1;
    return false;
  }
  async function loadFor(req, res) {
    var d = userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var id = String(req.params.id || ""), pid = parseId(id);
    var eng = pid ? engineBySpace(pid.space) : null;
    var p = eng ? await getPost(eng, id) : null;
    if (!p || p.data.status !== "ready" || !(await canSee(d, eng, p))) { res.status(404).json({ error: "Post not found" }); return null; }
    return { d: d, id: id, eng: eng, p: p };
  }
  async function savePost(eng, id, p) {
    var w = await putPost(eng, { recordId: id, createdMs: p.createdMs, data: p.data });
    if (w.status !== 201) throw new Error("engine write " + w.status);
  }
  app.post("/api/posts/:id/like", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var out = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p) throw new Error("post gone");
        var L = Array.isArray(p.data.likes) ? p.data.likes : [];
        var i = L.indexOf(x.d.did), liked;
        if (i > -1) { L.splice(i, 1); liked = false; }
        else { if (L.length >= 20000) throw new Error("like limit"); L.push(x.d.did); liked = true; }
        p.data.likes = L;
        await savePost(x.eng, x.id, p);
        return { liked: liked, likes: L.length };
      });
      res.json(out);
    } catch (e) { console.error("posts like:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not update like." }); }
  });
  function commentOut(c, names, me, ownerDid) {
    return { id: c.id, did: c.did, name: names[c.did] || "MILAN user", avatar: "/api/social/avatar/" + encodeURIComponent(c.did),
      text: c.text, createdAt: new Date(Number(c.ms)).toISOString(), mine: c.did === me, canDelete: c.did === me || ownerDid === me,
      likes: Array.isArray(c.likes) ? c.likes.length : 0, liked: Array.isArray(c.likes) && c.likes.indexOf(me) > -1, re: c.re || null };
  }
  app.get("/api/posts/:id/comments", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var C = Array.isArray(x.p.data.comments) ? x.p.data.comments : [];
      try { var pv0 = await readPriv(x.eng, x.eng.space); C = C.filter(function (c) { return privSees(c, pv0, x.d.did, x.eng.did); }); } catch (e) { }
      var names = await nameMap(C.map(function (c) { return c.did; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
      res.set("Cache-Control", "no-store");
      res.json({ items: C.map(function (c) { return commentOut(c, names, x.d.did, x.eng.did); }) });
    } catch (e) { console.error("posts comments:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load comments." }); }
  });
  var __cHits = new Map();
  app.post("/api/posts/:id/comments", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var text = String((req.body || {}).text || "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").slice(0, 1000).trim();
      if (!text) return res.status(400).json({ error: "Write a comment first." });
      var now = Date.now(), h = (__cHits.get(x.d.did) || []).filter(function (t) { return t > now - 600000; });
      if (h.length >= 30) return res.status(429).json({ error: "Too many comments. Try again in a few minutes." });
      h.push(now); __cHits.set(x.d.did, h);
      var out = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p) throw new Error("post gone");
        var C = Array.isArray(p.data.comments) ? p.data.comments : [];
        if (C.length >= 500) { var er = new Error("full"); er.full = true; throw er; }
        var rt = String((req.body || {}).replyTo || ""), tgt = /^[0-9a-f]{12}$/.test(rt) ? C.find(function (k) { return k.id === rt; }) : null;
        var c = { id: crypto.randomBytes(6).toString("hex"), did: x.d.did, text: text, ms: now };
        if (tgt) c.re = tgt.re || tgt.id;
        C.push(c); p.data.comments = C;
        await savePost(x.eng, x.id, p);
        return { c: c, count: C.length };
      });
      var names = await nameMap([x.d.did]);
      res.json({ comment: commentOut(out.c, names, x.d.did, x.eng.did), comments: out.count });
    } catch (e) {
      if (e && e.full) return res.status(400).json({ error: "This post has reached the comment limit." });
      console.error("posts comment:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not post comment." });
    }
  });
  /* MILAN-COMMENT-LIKES: heart a comment (toggle) */
  app.post("/api/posts/:id/comments/:cid/like", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var cid = String(req.params.cid || "");
      if (!/^[0-9a-f]{12}$/.test(cid)) return res.status(404).json({ error: "Comment not found" });
      var out = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p) throw new Error("post gone");
        var C = Array.isArray(p.data.comments) ? p.data.comments : [];
        var c = C.find(function (k) { return k.id === cid; });
        if (!c) return null;
        var L = Array.isArray(c.likes) ? c.likes : [], i = L.indexOf(x.d.did);
        if (i > -1) L.splice(i, 1); else { if (L.length >= 5000) L.shift(); L.push(x.d.did); }
        c.likes = L; p.data.comments = C;
        await savePost(x.eng, x.id, p);
        return { liked: i < 0, likes: L.length };
      });
      if (!out) return res.status(404).json({ error: "Comment not found" });
      res.json(out);
    } catch (e) { console.error("comment like:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not like the comment." }); }
  });
  app.delete("/api/posts/:id/comments/:cid", async function (req, res) {
    try {
      var x = await loadFor(req, res); if (!x) return;
      var cid = String(req.params.cid || "");
      if (!/^[0-9a-f]{12}$/.test(cid)) return res.status(404).json({ error: "Comment not found" });
      var out = await withLock(x.id, async function () {
        var p = await getPost(x.eng, x.id); if (!p) throw new Error("post gone");
        var C = Array.isArray(p.data.comments) ? p.data.comments : [];
        var i = C.findIndex(function (c) { return c.id === cid; });
        if (i < 0) return { code: 404 };
        if (C[i].did !== x.d.did && x.eng.did !== x.d.did) return { code: 403 };
        var gone = C[i].id; C = C.filter(function (k) { return k.id !== gone && k.re !== gone; }); p.data.comments = C;
        await savePost(x.eng, x.id, p);
        return { code: 200, count: C.length };
      });
      if (out.code === 404) return res.status(404).json({ error: "Comment not found" });
      if (out.code === 403) return res.status(403).json({ error: "You can only delete your own comment." });
      res.json({ ok: true, comments: out.count });
    } catch (e) { console.error("posts comment delete:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not delete comment." }); }
  });

  /* Chameleon news: publisher RSS feeds (headline, link, thumbnail), fetched by the server, refreshed every 5 minutes */
  var NEWS_SRC = [
    ["India", "The Hindu", "thehindu.com", "https://www.thehindu.com/news/national/feeder/default.rss"],
    ["India", "Hindustan Times", "hindustantimes.com", "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml"],
    ["India", "Indian Express", "indianexpress.com", "https://indianexpress.com/section/india/feed/"],
    ["World", "BBC News", "bbc.com", "https://feeds.bbci.co.uk/news/world/rss.xml"],
    ["World", "The Hindu", "thehindu.com", "https://www.thehindu.com/news/international/feeder/default.rss"],
    ["Business", "Mint", "livemint.com", "https://www.livemint.com/rss/markets"],
    ["Business", "The Hindu", "thehindu.com", "https://www.thehindu.com/business/feeder/default.rss"],
    ["Technology", "BBC News", "bbc.com", "https://feeds.bbci.co.uk/news/technology/rss.xml"],
    ["Technology", "The Hindu", "thehindu.com", "https://www.thehindu.com/sci-tech/technology/feeder/default.rss"],
    ["Sports", "The Hindu", "thehindu.com", "https://www.thehindu.com/sport/feeder/default.rss"],
    ["Sports", "Hindustan Times", "hindustantimes.com", "https://www.hindustantimes.com/feeds/rss/sports/rssfeed.xml"],
    ["Entertainment", "Hindustan Times", "hindustantimes.com", "https://www.hindustantimes.com/feeds/rss/entertainment/rssfeed.xml"],
    ["Entertainment", "Indian Express", "indianexpress.com", "https://indianexpress.com/section/entertainment/feed/"],
    ["Science", "BBC News", "bbc.com", "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"],
    ["Science", "The Hindu", "thehindu.com", "https://www.thehindu.com/sci-tech/science/feeder/default.rss"],
    ["Health", "BBC News", "bbc.com", "https://feeds.bbci.co.uk/news/health/rss.xml"],
    ["Health", "The Hindu", "thehindu.com", "https://www.thehindu.com/sci-tech/health/feeder/default.rss"]
  ];
  var newsCache = { at: 0, items: [], byId: {}, loading: null, stats: [] };
  var httpMod = require("http");
  function webGet(url, hops) {
    hops = hops || 0;
    return new Promise(function (resolve) {
      var done = false; function fin(v) { if (!done) { done = true; resolve(v); } }
      var mod = /^https:/i.test(url) ? https : /^http:/i.test(url) ? httpMod : null;
      if (!mod) return fin(null);
      var rq = mod.get(url, { timeout: 9000, headers: { "User-Agent": "Mozilla/5.0 (compatible; MILAN-Chameleon/1.0; +https://milanlife.in)", "Accept": "*/*" } }, function (rs) {
        if (rs.statusCode >= 300 && rs.statusCode < 400 && rs.headers.location && hops < 3) {
          rs.resume(); var next = null; try { next = new URL(rs.headers.location, url).href; } catch (e) {}
          return fin(next ? webGet(next, hops + 1) : null);
        }
        var parts = [], size = 0;
        rs.on("data", function (c) { size += c.length; if (size > 3000000) { fin(null); rq.destroy(); return; } parts.push(c); });
        rs.on("end", function () { fin({ status: rs.statusCode, type: String(rs.headers["content-type"] || ""), body: Buffer.concat(parts) }); });
        rs.on("error", function () { fin(null); });
        rs.on("close", function () { fin(null); });
      });
      rq.on("timeout", function () { rq.destroy(new Error("timeout")); });
      rq.on("error", function () { fin(null); });
    });
  }
  function newsText(x) { return ytDecode(String(x || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(); }
  function pickImg(it) {
    var dec = ytDecode(it.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"));
    var tries = [/<media:content[^>]*\burl="([^"]+)"/i, /<media:thumbnail[^>]*\burl="([^"]+)"/i, /<enclosure[^>]*\burl="([^"]+)"[^>]*type="image/i, /<enclosure[^>]*type="image[^"]*"[^>]*\burl="([^"]+)"/i, /<img[^>]+src=["']([^"']+)["']/i];
    for (var k = 0; k < tries.length; k++) {
      var m = tries[k].exec(k < 4 ? it : dec);
      if (m) { var u = m[1].replace(/&amp;/g, "&").trim(); if (/^https?:\/\//i.test(u) && !/\.(mp4|mp3|m3u8|webm)(\?|$)/i.test(u)) return u; }
    }
    return "";
  }
  async function loadNews() {
    var seen = {}, all = [], stats = [];
    await Promise.all(NEWS_SRC.map(async function (f) {
      var r = await webGet(f[3]);
      if (!r || r.status !== 200) { stats.push(f[0] + " / " + f[1] + ": FAILED " + (r ? r.status : "network")); return; }
      var n = 0, im = 0;
      (r.body.toString("utf8").match(/<item[\s>][\s\S]*?<\/item>/g) || []).slice(0, 30).forEach(function (it) {
        var g = function (tag) { var m = new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">").exec(it); return m ? m[1] : ""; };
        var link = newsText(g("link"));
        if (!/^https?:\/\//.test(link)) link = newsText(g("guid"));
        if (!/^https?:\/\//.test(link) || seen[link]) return;
        var title = newsText(g("title"));
        if (!title) return;
        var image = pickImg(it);
        var item = { id: crypto.createHash("sha1").update(link).digest("hex").slice(0, 12), title: title.slice(0, 300), source: f[1], domain: f[2], topic: f[0], link: link, image: image,
          ms: Date.parse(newsText(g("pubDate")) || newsText(g("dc:date"))) || 0 };
        seen[link] = item; all.push(item); n++; if (image) im++;
      });
      stats.push(f[0] + " / " + f[1] + ": " + n + " items, " + im + " images");
    }));
    all.sort(function (a, b) { return b.ms - a.ms; });
    newsCache.stats = stats;
    return all;
  }
  app.get("/api/news", async function (req, res) {
    try {
      if (Date.now() - newsCache.at > 5 * 60000 || !newsCache.items.length) {
        if (!newsCache.loading) newsCache.loading = loadNews().then(function (items) {
          if (!items.length) return;
          var byId = Object.keys(newsCache.byId).length > 3000 ? {} : newsCache.byId;
          items.forEach(function (x) { byId[x.id] = x; });
          newsCache.items = items; newsCache.byId = byId; newsCache.at = Date.now();
        }).catch(function () {}).then(function () { newsCache.loading = null; });
        if (!newsCache.items.length) await newsCache.loading;
      }
      if (req.query.debug === "1") return res.json({ count: newsCache.items.length, stats: newsCache.stats });
      var page = Math.max(0, Math.min(50, parseInt(req.query.page, 10) || 0)), size = 12;
      var topic = String(req.query.topic || "").slice(0, 20);
      var list = topic ? newsCache.items.filter(function (x) { return x.topic === topic; }) : newsCache.items;
      res.set("Cache-Control", "no-store");
      res.json({ items: list.slice(page * size, page * size + size).map(function (x) { return { id: x.id, title: x.title, source: x.source, domain: x.domain, topic: x.topic, link: x.link, img: !!x.image, time: x.ms ? new Date(x.ms).toISOString() : null }; }),
        more: (page + 1) * size < list.length, updated: newsCache.at ? new Date(newsCache.at).toISOString() : null });
    } catch (e) { console.error("news:", e.message); if (!res.headersSent) res.status(500).json({ error: "Could not load news." }); }
  });
  var newsImgCache = new Map();
  app.get("/api/news/img/:id", async function (req, res) {
    var id = String(req.params.id || "");
    var it = /^[0-9a-f]{12}$/.test(id) ? newsCache.byId[id] : null;
    if (!it || !it.image) return res.status(404).end();
    var hit = newsImgCache.get(id);
    if (!hit) {
      var r = await webGet(it.image);
      if (!r || r.status !== 200 || !/^image\//i.test(r.type) || !r.body.length) return res.status(404).end();
      hit = { type: r.type.split(";")[0], body: r.body };
      if (r.body.length <= 800000) { if (newsImgCache.size >= 150) newsImgCache.delete(newsImgCache.keys().next().value); newsImgCache.set(id, hit); }
    }
    res.set("Content-Type", hit.type);
    res.set("Cache-Control", "public, max-age=86400");
    res.set("X-Content-Type-Options", "nosniff");
    res.end(hit.body);
  });

  /* publisher logos for Chameleon news, fetched once by the server and cached */
  var iconCache = new Map();
  app.get("/api/news/icon/:d", async function (req, res) {
    var dm = String(req.params.d || "").toLowerCase();
    if (dm.length > 100 || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dm)) return res.status(400).end();
    var hit = iconCache.get(dm);
    if (!hit) {
      var r = await ytGet("https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://" + dm + "&size=64");
      if (!r || r.status !== 200 || !/^image\//.test(r.type) || r.body.length > 200000) return res.status(404).end();
      hit = { type: r.type, body: r.body };
      if (iconCache.size > 800) iconCache.clear();
      iconCache.set(dm, hit);
    }
    res.set("Content-Type", hit.type);
    res.set("Cache-Control", "public, max-age=604800");
    res.set("X-Content-Type-Options", "nosniff");
    res.end(hit.body);
  });

  /* shared DWN helpers (used by milan_travel.js) */
  /* POST-COUNT-1: every ready post of a user - text, photo, video, file and YouTube (others see only public posts) */
  var pcCache = {};
  app.get("/api/posts/count", async function (req, res) {
    var d = userFrom(req);
    if (!d) return res.status(401).json({ error: "Please sign in again." });
    try {
      var did = String(req.query.did || d.did), own = did === d.did, key = did + "|" + (own ? 1 : 0), hit = pcCache[key];
      res.set("Cache-Control", "no-store");
      if (hit && hit.t > Date.now() - 20000) return res.json(hit.v);
      var c = { total: 0, text: 0, photo: 0, video: 0, youtube: 0, file: 0 }, eng = engineByDid(did), before = 0;
      for (var page = 0; eng && page < 50; page++) {
        var r = await call(eng, "query", { protocol: PROTO, beforeMs: before, limit: 100 });
        var items = (r.body && r.body.items) || [];
        items.forEach(function (it) {
          var p = it.data || {};
          if (p.status !== "ready" || (!own && p.accessMode !== "public")) return; if (p.parent) return;
          c.total++;
          if (p.youtube) c.youtube++;
          else if (p.media && p.media.kind === "image") c.photo++;
          else if (p.media && p.media.kind === "video") c.video++;
          else if (p.media) c.file++;
          else c.text++;
        });
        if (items.length < 100 || !items[items.length - 1].createdMs) break;
        before = items[items.length - 1].createdMs;
      }
      var v = { did: did, posts: c.total, breakdown: c };
      pcCache[key] = { t: Date.now(), v: v };
      res.json(v);
    } catch (e) { console.error("post count:", e.message); res.status(500).json({ error: "Could not count posts." }); }
  });
  return { engineByDid: engineByDid, call: call, userFrom: userFrom };
};
