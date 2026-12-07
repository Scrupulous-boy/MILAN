/* MILAN Music player, written from scratch for MILAN. No external API.
   Plays MILAN's own catalog (/api/tunes/*) through the browser's audio engine, so music keeps playing in the background
   and on the lock screen (Media Session API). Remembers where you stopped. Lets you upload your own music (320 kbps, stored in your DWN). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var audio = $("audio") || document.body.appendChild(document.createElement("audio"));
  audio.preload = "auto"; audio.setAttribute("playsinline", "");
  var E = { q: $("q"), results: $("results"), chips: $("chips"), note: $("note"), title: $("sectionTitle"),
    play: $("playBtn"), prev: $("prevBtn"), next: $("nextBtn"), shuffle: $("shuffleBtn"), repeat: $("repeatBtn"),
    bar: $("bar"), fill: $("fill"), dot: $("dot"), cur: $("cur"), dur: $("dur"), vol: $("vol"),
    npTitle: $("npTitle"), npArtist: $("npArtist"), npArt: $("npArt"), heroTrack: $("heroTrack"), heroArtist: $("heroArtist"),
    heroPlay: $("heroPlay"), player: $("musicPlayer") };
  ["ytwrap", "ytplayer", "mzsug"].forEach(function (id) { var e = $(id); if (e) e.style.display = "none"; });
  var LOGO = "/assets/milan-logo-circle-216.webp";
  var S = { list: [], queue: [], i: -1, shuffle: false, repeat: "off", view: "new", counted: {}, user: false };
  function store(k, v) { try { localStorage.setItem("mm_" + k, JSON.stringify(v)); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem("mm_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function token() { try { return localStorage.getItem("milan_token") || ""; } catch (e) { return ""; } }
  function hdr(h) { h = h || {}; var t = token(); if (t) h.Authorization = "Bearer " + t; return h; }
  function api(path, opt) {
    opt = opt || {}; opt.headers = hdr(opt.headers);
    return fetch(path, opt).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok) throw new Error(j.error || ("Request failed (" + r.status + ")")); return j; }); });
  }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function note(m, ok) { if (!E.note) return; E.note.style.display = m ? "" : "none"; E.note.textContent = m || ""; E.note.style.color = ok ? "#86efac" : ""; }
  function srcOf(t) { return t.src || ("/api/tunes/stream/" + encodeURIComponent(t.id)); }
  function hue(s) { var h = 0; s = String(s || ""); for (var k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) % 360; return h; }
  function art(t) { var h = hue((t.artist || "") + (t.title || "")); return "linear-gradient(135deg,hsl(" + h + ",70%,48%),hsl(" + ((h + 70) % 360) + ",70%,24%))"; }
  var css = document.createElement("style"); css.id = "milan-music-css";
  css.textContent = ".mm-chip{padding:8px 14px;border-radius:999px;border:1px solid rgba(167,139,250,.35);background:rgba(124,58,237,.12);color:#f0e6ff;font-weight:600;cursor:pointer;margin:0 6px 6px 0}" +
    ".mm-chip.on{background:#7c3aed;border-color:#7c3aed;color:#fff}" +
    ".mm-card{display:flex;align-items:center;gap:12px;padding:10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(167,139,250,.18);min-width:0}" +
    ".mm-card.playing{border-color:#a855f7;background:rgba(124,58,237,.16)}" +
    ".mm-art{width:56px;height:56px;flex:none;border-radius:12px;border:0;display:grid;place-items:center;color:#fff;font-size:18px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35)}" +
    ".mm-meta{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px}.mm-meta b{color:#f0e6ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".mm-meta small{color:#a78bfa;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mm-sub{opacity:.75}" +
    ".mm-x{background:transparent;border:0;color:#a78bfa;font-size:16px;cursor:pointer;padding:6px}" +
    ".mm-empty{grid-column:1/-1;display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:22px;border-radius:16px;background:rgba(124,58,237,.10);color:#f0e6ff}" +
    ".mm-btn{display:inline-block;padding:11px 20px;border-radius:12px;border:0;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;font-weight:700;cursor:pointer;text-decoration:none}.mm-btn:disabled{opacity:.6}" +
    ".mm-up{grid-column:1/-1;display:flex;flex-direction:column;gap:12px;max-width:560px;padding:18px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(167,139,250,.25)}" +
    ".mm-up input:not([type=checkbox]):not([type=file]){padding:12px 14px;border-radius:12px;border:1px solid rgba(167,139,250,.3);background:rgba(10,6,25,.6);color:#f0e6ff;font-size:15px}" +
    ".mm-file{display:block;padding:18px;border:1.5px dashed rgba(167,139,250,.55);border-radius:14px;color:#c4b5fd;cursor:pointer;text-align:center}.mm-file input{display:none}" +
    ".mm-check{display:flex;gap:10px;align-items:flex-start;color:#d8ccff;font-size:13px;line-height:1.45}.mm-check input{margin-top:3px}" +
    ".mm-prog{height:6px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}.mm-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#22d3ee);transition:width .2s}" +
    "#mmMsg{color:#c4b5fd}#shuffleBtn.active,#repeatBtn.active{color:#fbbf24}";
  document.head.appendChild(css);
  function setTitle(t, info) { if (E.title) E.title.innerHTML = esc(t) + ' <small id="srcInfo">' + esc(info || "") + "</small>"; }
  function tabs() {
    if (!E.chips) return;
    E.chips.innerHTML = [["new", "New"], ["popular", "Popular"], ["mine", "My Music"], ["upload", "\uFF0B Upload"]].map(function (x) {
      return '<button type="button" class="mm-chip' + (S.view === x[0] ? " on" : "") + '" data-tab="' + x[0] + '">' + x[1] + "</button>"; }).join("");
  }
  function render(items, o) {
    o = o || {}; S.list = items; if (!E.results) return;
    if (!items.length) { E.results.innerHTML = '<div class="mm-empty"><b>' + esc(o.empty || "No songs yet.") + '</b><button type="button" class="mm-btn" data-act="upload">Upload your music</button></div>'; return; }
    var playing = S.queue[S.i] && S.queue[S.i].id;
    E.results.innerHTML = items.map(function (t, k) {
      return '<div class="mm-card' + (t.id === playing ? " playing" : "") + '" data-k="' + k + '"><button type="button" class="mm-art" data-act="play" style="background:' + art(t) + '" aria-label="Play ' + esc(t.title) + '"><span>\u25B6</span></button>' +
        '<div class="mm-meta"><b title="' + esc(t.title) + '">' + esc(t.title) + "</b><small>" + esc(t.artist) + (t.genre ? " \u00B7 " + esc(t.genre) : "") + "</small>" +
        '<small class="mm-sub">' + fmt(t.duration) + (t.plays ? " \u00B7 " + t.plays + " plays" : "") + (o.mine ? (+t.is_public ? " \u00B7 Public" : " \u00B7 Private") : "") + "</small></div>" +
        (o.mine ? '<button type="button" class="mm-x" data-act="delete" aria-label="Delete this song">\u2715</button>' : '<button type="button" class="mm-x" data-act="report" title="Report" aria-label="Report this song">\u2691</button>') + "</div>";
    }).join("");
  }
  function showList(sort) {
    S.view = sort; tabs(); note(""); var name = sort === "popular" ? "Popular on MILAN" : "New on MILAN"; setTitle(name, "Loading\u2026");
    return api("/api/tunes/list?sort=" + sort + "&limit=60").then(function (j) { var it = j.items || [];
      render(it, { empty: "No songs on MILAN Music yet. Be the first to upload your music." }); setTitle(name, it.length + " songs \u00B7 320 kbps"); return it; })
      .catch(function (e) { setTitle("MILAN Music", ""); note(e.message); render([], {}); return []; });
  }
  function showMine() {
    S.view = "mine"; tabs(); note(""); setTitle("My Music", "");
    if (!token()) { render([], { empty: "Log in to MILAN to see and upload your own music." }); return Promise.resolve([]); }
    return api("/api/tunes/mine").then(function (j) { var it = j.items || [];
      render(it, { mine: true, empty: "You have not uploaded any songs yet." }); setTitle("My Music", it.length + " songs in your DWN"); return it; })
      .catch(function (e) { note(e.message); render([], {}); return []; });
  }
  function search(qs) {
    S.view = "search"; tabs(); note(""); setTitle('Results for "' + qs + '"', "Searching\u2026");
    return api("/api/tunes/search?q=" + encodeURIComponent(qs)).then(function (j) { var it = j.items || [];
      render(it, { empty: 'No songs match "' + qs + '" yet.' }); setTitle('Results for "' + qs + '"', it.length + " found"); }).catch(function (e) { note(e.message); });
  }
  function showUpload() {
    S.view = "upload"; tabs(); note(""); setTitle("Upload your music", "320 kbps \u00B7 stored in your DWN");
    if (!E.results) return;
    if (!token()) { E.results.innerHTML = '<div class="mm-empty"><b>Log in to MILAN to upload your music.</b><a class="mm-btn" href="/">Log in</a></div>'; return; }
    E.results.innerHTML = '<form class="mm-up" id="mmUp">' +
      '<label class="mm-file"><input type="file" id="mmFile" accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac"><span id="mmFileName">Choose a song: MP3, M4A, WAV or FLAC, up to 60 MB</span></label>' +
      '<input id="mmTitle" maxlength="200" placeholder="Song title" required>' +
      '<input id="mmArtist" maxlength="160" placeholder="Artist name" required>' +
      '<input id="mmGenre" maxlength="60" placeholder="Genre (optional): Hip-hop, Lo-fi, Devotional\u2026">' +
      '<label class="mm-check"><input type="checkbox" id="mmPublic" checked><span>Public: anyone on MILAN can find and play this song</span></label>' +
      '<label class="mm-check"><input type="checkbox" id="mmRights"><span>I made this music, or I have the rights to share it. Copyrighted songs uploaded without permission will be removed.</span></label>' +
      '<button type="submit" class="mm-btn" id="mmGo">Upload</button><div class="mm-prog" id="mmProg" hidden><i id="mmBar"></i></div><small id="mmMsg"></small></form>';
    var f = $("mmFile");
    f.addEventListener("change", function () { var x = f.files[0]; if (!x) return;
      $("mmFileName").textContent = x.name + " \u00B7 " + (x.size / 1048576).toFixed(1) + " MB";
      if (!$("mmTitle").value) $("mmTitle").value = x.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").slice(0, 200); });
    $("mmUp").addEventListener("submit", function (e) { e.preventDefault(); upload(); });
  }
  function upload() {
    var x = $("mmFile").files[0], msg = $("mmMsg"), btn = $("mmGo");
    if (!x) { msg.textContent = "Please choose a song file."; return; }
    if (x.size > 60 * 1048576) { msg.textContent = "This file is larger than 60 MB."; return; }
    if (!$("mmTitle").value.trim() || !$("mmArtist").value.trim()) { msg.textContent = "Please add the song title and artist name."; return; }
    if (!$("mmRights").checked) { msg.textContent = "Please confirm you have the rights to share this music."; return; }
    var qs = "?rights=1&public=" + ($("mmPublic").checked ? 1 : 0) + "&title=" + encodeURIComponent($("mmTitle").value.trim()) +
      "&artist=" + encodeURIComponent($("mmArtist").value.trim()) + "&genre=" + encodeURIComponent($("mmGenre").value.trim());
    var xhr = new XMLHttpRequest(); xhr.open("POST", "/api/tunes/upload" + qs);
    xhr.setRequestHeader("Content-Type", "application/octet-stream"); var t = token(); if (t) xhr.setRequestHeader("Authorization", "Bearer " + t);
    var prog = $("mmProg"), bar = $("mmBar"); prog.hidden = false; btn.disabled = true; msg.textContent = "Uploading\u2026";
    xhr.upload.onprogress = function (ev) { if (!ev.lengthComputable) return; var p = Math.round(ev.loaded / ev.total * 100); bar.style.width = p + "%";
      msg.textContent = p < 100 ? "Uploading " + p + "%" : "Making it 320 kbps with balanced loudness. This can take up to a minute\u2026"; };
    xhr.onload = function () { btn.disabled = false; var j = {}; try { j = JSON.parse(xhr.responseText); } catch (e) {}
      if (xhr.status >= 200 && xhr.status < 300 && j.ok) { msg.textContent = "Uploaded: " + j.track.title + " (" + fmt(j.track.duration) + ")"; setTimeout(showMine, 1200); }
      else msg.textContent = j.error || ("Upload failed (" + xhr.status + ")"); };
    xhr.onerror = function () { btn.disabled = false; msg.textContent = "Network error. Please try again."; };
    xhr.send(x);
  }
  if (E.chips) E.chips.addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (!b) return; var t = b.getAttribute("data-tab");
    if (t === "mine") showMine(); else if (t === "upload") showUpload(); else showList(t); });
  if (E.results) E.results.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return; var act = b.getAttribute("data-act");
    if (act === "upload") return showUpload();
    var card = b.closest(".mm-card"); if (!card) return; var t = S.list[+card.getAttribute("data-k")]; if (!t) return;
    if (act === "play") playList(S.list, +card.getAttribute("data-k"));
    else if (act === "delete") { if (!confirm('Delete "' + t.title + '" from your MILAN Music?')) return;
      api("/api/tunes/" + encodeURIComponent(t.id), { method: "DELETE" }).then(function () { note("Deleted.", true); showMine(); }).catch(function (er) { note(er.message); }); }
    else if (act === "report") { var why = prompt("Why are you reporting this song? For example: copyright, offensive", "copyright"); if (why == null) return;
      api("/api/tunes/report/" + encodeURIComponent(t.id), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: why }) })
        .then(function (j) { note(j.message || "Reported.", true); }).catch(function (er) { note(er.message); }); }
  });
  var pre = new Audio(); pre.preload = "auto"; pre.muted = true;
  function cur() { return S.queue[S.i]; }
  function showNow(t) {
    if (E.npTitle) E.npTitle.textContent = t.title; if (E.npArtist) E.npArtist.textContent = t.artist;
    if (E.heroTrack) E.heroTrack.textContent = t.title; if (E.heroArtist) E.heroArtist.textContent = t.artist;
    if (E.npArt) { if (E.npArt.tagName === "IMG") E.npArt.src = LOGO; else E.npArt.style.background = art(t); }
    document.title = t.title + " \u00B7 " + t.artist + " | MILAN Music";
    if ("mediaSession" in navigator && window.MediaMetadata) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: "MILAN Music",
      artwork: [{ src: LOGO, sizes: "216x216", type: "image/webp" }] }); } catch (e) {} }
    if (E.player) E.player.classList.add("is-on");
    if (E.results) Array.prototype.forEach.call(E.results.querySelectorAll(".mm-card"), function (c) { var x = S.list[+c.getAttribute("data-k")]; c.classList.toggle("playing", !!x && x.id === t.id); });
  }
  function nextIndex(dir) {
    var n = S.queue.length; if (!n) return -1;
    if (S.shuffle && n > 1 && dir > 0) { var r; do { r = Math.floor(Math.random() * n); } while (r === S.i); return r; }
    var j = S.i + (dir < 0 ? -1 : 1); if (j >= n) return S.repeat === "all" ? 0 : -1; return j < 0 ? 0 : j;
  }
  function preloadNext() { var j = nextIndex(1); if (j >= 0 && !S.shuffle && S.queue[j]) { try { pre.src = srcOf(S.queue[j]); pre.load(); } catch (e) {} } }
  function start(autoplay, at) {
    var t = cur(); if (!t) return;
    audio.src = srcOf(t);
    if (at) audio.addEventListener("loadedmetadata", function once() { audio.removeEventListener("loadedmetadata", once); try { audio.currentTime = at; } catch (e) {} });
    if (autoplay) audio.play().catch(function () { paint(); });
    showNow(t); preloadNext(); store("last", { q: S.queue.slice(0, 100), i: S.i, at: at || 0 });
  }
  function playList(list, k) { S.user = true; S.queue = list.slice(); S.i = k; start(true); }
  function go(dir) {
    if (dir < 0 && audio.currentTime > 4) { audio.currentTime = 0; return; }
    var j = nextIndex(dir); if (j < 0) { audio.pause(); return; } S.i = j; start(true);
  }
  function toggle() { S.user = true; if (!cur()) { if (S.list.length) playList(S.list, 0); return; } if (audio.paused) audio.play().catch(function () {}); else audio.pause(); }
  function paint() {
    if (E.play) { E.play.classList.toggle("is-playing", !audio.paused); E.play.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
      if (!E.play.querySelector("svg")) E.play.textContent = audio.paused ? "\u25B6" : "\u275A\u275A"; }
    if ("mediaSession" in navigator) { try { navigator.mediaSession.playbackState = audio.paused ? "paused" : "playing"; } catch (e) {} }
  }
  audio.addEventListener("play", paint); audio.addEventListener("pause", paint);
  audio.addEventListener("ended", function () { if (S.repeat === "one") { audio.currentTime = 0; audio.play().catch(function () {}); return; } go(1); });
  audio.addEventListener("error", function () { if (!S.user || !audio.src) return; note("Could not play this song. Moving to the next one\u2026"); setTimeout(function () { go(1); }, 1500); });
  var lastSave = 0, lastPos = 0;
  audio.addEventListener("timeupdate", function () {
    var d = audio.duration || (cur() && cur().duration) || 0, c = audio.currentTime || 0, p = d ? c / d * 100 : 0, now = Date.now();
    if (E.fill) E.fill.style.width = p + "%"; if (E.dot) E.dot.style.left = p + "%"; if (E.cur) E.cur.textContent = fmt(c); if (E.dur) E.dur.textContent = fmt(d);
    var t = cur(); if (t && c > 30 && !S.counted[t.id]) { S.counted[t.id] = 1; fetch("/api/tunes/play/" + encodeURIComponent(t.id), { method: "POST" }).catch(function () {}); }
    if (now - lastSave > 5000) { lastSave = now; var L = load("last", null); if (L) { L.at = c; store("last", L); } }
    if (now - lastPos > 1000 && d && "mediaSession" in navigator && navigator.mediaSession.setPositionState) { lastPos = now;
      try { navigator.mediaSession.setPositionState({ duration: d, playbackRate: audio.playbackRate || 1, position: Math.min(c, d) }); } catch (e) {} }
  });
  if (E.bar) { var seeking = false;
    var seekTo = function (ev) { var r = E.bar.getBoundingClientRect(), d = audio.duration || 0; if (!d || !r.width) return; audio.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * d; };
    E.bar.addEventListener("pointerdown", function (e) { seeking = true; seekTo(e); try { E.bar.setPointerCapture(e.pointerId); } catch (x) {} });
    E.bar.addEventListener("pointermove", function (e) { if (seeking) seekTo(e); });
    ["pointerup", "pointercancel"].forEach(function (n) { E.bar.addEventListener(n, function () { seeking = false; }); }); }
  if (E.vol) { var mx = +E.vol.max > 1 ? +E.vol.max : 1, v = load("vol", 1); audio.volume = v; E.vol.value = v * mx;
    E.vol.addEventListener("input", function () { audio.volume = Math.max(0, Math.min(1, +E.vol.value / mx)); store("vol", audio.volume); }); }
  function bind(el, fn) { if (el) el.addEventListener("click", function (e) { e.preventDefault(); e.stopImmediatePropagation(); fn(); }, true); }
  function paintModes() { if (E.shuffle) { E.shuffle.classList.toggle("active", S.shuffle); E.shuffle.setAttribute("aria-pressed", String(S.shuffle)); }
    if (E.repeat) { E.repeat.classList.toggle("active", S.repeat !== "off"); E.repeat.setAttribute("data-mode", S.repeat); E.repeat.title = "Repeat: " + S.repeat; } }
  bind(E.play, toggle); bind(E.next, function () { go(1); }); bind(E.prev, function () { go(-1); });
  bind(E.shuffle, function () { S.shuffle = !S.shuffle; store("shuffle", S.shuffle); paintModes(); preloadNext(); });
  bind(E.repeat, function () { S.repeat = S.repeat === "off" ? "all" : S.repeat === "all" ? "one" : "off"; store("repeat", S.repeat); paintModes(); });
  bind(E.heroPlay, function () { (S.list.length && S.view !== "upload" ? Promise.resolve(S.list) : showList("new")).then(function (l) { if (l && l.length) playList(l, 0); else showUpload(); }); });
  if ("mediaSession" in navigator) { var ms = navigator.mediaSession, set = function (a, f) { try { ms.setActionHandler(a, f); } catch (e) {} };
    set("play", function () { audio.play().catch(function () {}); }); set("pause", function () { audio.pause(); });
    set("previoustrack", function () { go(-1); }); set("nexttrack", function () { go(1); });
    set("seekbackward", function (d) { audio.currentTime = Math.max(0, audio.currentTime - ((d && d.seekOffset) || 10)); });
    set("seekforward", function (d) { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + ((d && d.seekOffset) || 10)); });
    set("seekto", function (d) { if (d && d.seekTime != null) audio.currentTime = d.seekTime; }); set("stop", function () { audio.pause(); }); }
  if (E.q) { var tm = 0;
    E.q.addEventListener("input", function () { clearTimeout(tm); var v = E.q.value.trim(); tm = setTimeout(function () { if (v.length >= 2) search(v); else if (!v) showList("new"); }, 300); });
    E.q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var v = E.q.value.trim(); if (v.length >= 2) search(v); } }); }
  document.addEventListener("keydown", function (e) { var tg = (document.activeElement || {}).tagName || "";
    if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(tg)) { e.preventDefault(); toggle(); } });
  S.shuffle = !!load("shuffle", false); S.repeat = load("repeat", "off"); paintModes();
  var L = load("last", null);
  if (L && L.q && L.q.length) { S.queue = L.q; S.i = Math.max(0, Math.min(L.i || 0, L.q.length - 1)); var t0 = cur();
    if (t0) { showNow(t0); audio.src = srcOf(t0); var at = L.at || 0;
      audio.addEventListener("loadedmetadata", function o() { audio.removeEventListener("loadedmetadata", o); try { if (at > 3) audio.currentTime = at; } catch (e) {} }); } }
  paint(); tabs(); showList("new");
})();
