/* MILAN home: Instagram-style top bar, stories and activity; profile view only from the Profile tab (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) return;
  var center = document.querySelector("section.centerRail");
  if (!center) return;
  var H = { Authorization: "Bearer " + TOKEN, Accept: "application/json" };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function api(u, o) {
    o = o || {}; o.headers = Object.assign({}, H, o.headers || {}); o.cache = "no-store";
    return fetch(u, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Something went wrong. Try again."); return j; }); });
  }
  function tq(u) { return u + (u.indexOf("?") > -1 ? "&" : "?") + "t=" + encodeURIComponent(TOKEN); }
  function ago(iso) { var s = (Date.now() - new Date(iso).getTime()) / 1000; if (s < 60) return "now"; if (s < 3600) return Math.floor(s / 60) + "m"; if (s < 86400) return Math.floor(s / 3600) + "h"; return Math.floor(s / 86400) + "d"; }
  function myAv() { return localStorage.getItem("milan_av_url") || (typeof window.milanAvatarUrl === "function" ? window.milanAvatarUrl() : ""); }
  function avImg(src, cls) { var i = document.createElement("img"); i.className = cls; i.alt = ""; if (src) i.src = src; i.onerror = function () { i.removeAttribute("src"); }; return i; }
  function toast(m) { var t = document.querySelector(".mph-toast"); if (!t) { t = el("div", "mph-toast"); t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = m; t.classList.add("in"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("in"); }, 2400); }
  function isVid(it) { var m = it && it.media; return !!(m && (m.kind === "video" || /^video\//.test(m.mime || ""))); }

  var st = el("style");
  st.textContent = `
#mig{margin:0 0 12px}
#mig .mig-bar{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 10px}
#mig .mig-logo{font:800 25px/1 system-ui,sans-serif;letter-spacing:1.5px;background:linear-gradient(90deg,#7c3aed,#2563eb,#06b6d4);-webkit-background-clip:text;background-clip:text;color:transparent}
#mig .mig-ic{position:relative;border:0;background:none;color:inherit;padding:6px;cursor:pointer;display:grid;place-items:center}
#mig .mig-dot{position:absolute;top:5px;right:4px;width:9px;height:9px;border-radius:50%;background:#ff3040;border:2px solid var(--card,#fff);display:none}
#mig .mig-dot.on{display:block}
#mig .mig-row{display:flex;gap:12px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#mig .mig-row::-webkit-scrollbar{display:none}
#mig .mig-st{flex:none;width:74px;border:0;background:none;padding:0;color:inherit;cursor:pointer;text-align:center}
#mig .mig-ring{position:relative;display:block;width:70px;height:70px;margin:0 auto;border-radius:50%;padding:3px;background:linear-gradient(45deg,#f59e0b,#ef4444,#d946ef,#7c3aed)}
#mig .mig-st.seen .mig-ring{background:rgba(127,127,127,.35)}
#mig .mig-st.none .mig-ring{background:none}
#mig .mig-av{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;background:#e5e7eb;border:3px solid var(--card,#fff)}
#mig .mig-add{position:absolute;right:0;bottom:0;width:22px;height:22px;border-radius:50%;background:#2563eb;color:#fff;border:2px solid var(--card,#fff);display:grid;place-items:center;font:700 16px/1 sans-serif}
#mig .mig-nm{display:block;margin-top:5px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.mph-on #mig{display:none!important}
body:not(.mph-on) #mph{display:none!important}
body:not(.mph-on).mph-hidefeed #milanHomeFeed,body:not(.mph-on).mph-hidefeed .centerRail>.composer{display:block!important}
.mig-prev{display:block;width:100%;max-height:48vh;object-fit:contain;border-radius:12px;background:#000;margin:0 0 12px}
.mig-prog{height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden;margin:0 0 12px;display:none}
.mig-prog i{display:block;height:100%;width:0;background:#fff;transition:width .2s}
.mig-list{max-height:55vh;overflow:auto;margin:0 0 8px}
.mig-ni{display:flex;gap:10px;align-items:center;padding:8px 0;font-size:14px;line-height:1.35}
.mig-ni .mig-nav{flex:none;width:38px;height:38px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.2)}
.mig-ni .mig-nt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.mig-ni .mig-ago{opacity:.65;margin-left:4px}
.mig-empty{opacity:.8;font-size:14px;padding:6px 0 14px}
.msv{position:fixed;inset:0;z-index:2147483002;background:#000;color:#fff;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.msv-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.msv-media{width:100%;height:100%;object-fit:contain}
.msv-top{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) 12px 20px;background:linear-gradient(rgba(0,0,0,.55),transparent);z-index:3}
.msv-bars{display:flex;gap:4px}
.msv-bar{flex:1;height:2.5px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden}
.msv-bar i{display:block;height:100%;width:0;background:#fff}
.msv-who{display:flex;align-items:center;gap:9px;margin-top:10px;font-size:14px}
.msv-who .msv-av{width:32px;height:32px;border-radius:50%;object-fit:cover;background:#333}
.msv-who span{opacity:.7}
.msv-x,.msv-more{border:0;background:none;color:#fff;font-size:26px;line-height:1;padding:4px 8px;cursor:pointer}
.msv-more{margin-left:auto;font-size:22px}
.msv-who .msv-x{margin-left:0}
.msv-who b+span+.msv-x{margin-left:auto}
.msv-nav{position:absolute;top:0;bottom:0;width:35%;z-index:2;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.msv-prev{left:0}.msv-next{right:0;width:65%}
.msv-cap{position:absolute;left:0;right:0;bottom:0;padding:26px 16px calc(20px + env(safe-area-inset-bottom));background:linear-gradient(transparent,rgba(0,0,0,.6));font-size:14px;text-align:center;z-index:3;pointer-events:none}
`;
  document.head.appendChild(st);

  function sheetOf(label) {
    var b = el("div", "mpg-back"), s = el("div", "mpg-sheet");
    s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", label);
    b.appendChild(s);
    b.close = function () { b.classList.remove("in"); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 220); };
    b.show = function () { document.body.appendChild(b); requestAnimationFrame(function () { b.classList.add("in"); }); };
    return { back: b, sheet: s };
  }

  /* ---------- top bar ---------- */
  var root = el("section"); root.id = "mig"; root.setAttribute("aria-label", "Home");
  var bar = el("div", "mig-bar");
  bar.appendChild(el("span", "mig-logo", "MILAN"));
  var heart = el("button", "mig-ic"); heart.type = "button"; heart.setAttribute("aria-label", "Activity");
  heart.innerHTML = '\x3csvg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true">\x3cpath d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/>\x3c/svg>';
  var dot = el("span", "mig-dot"); heart.appendChild(dot);
  bar.appendChild(heart); root.appendChild(bar);
  var row = el("div", "mig-row"); row.setAttribute("role", "list"); root.appendChild(row);
  center.insertBefore(root, center.firstChild);

  /* ---------- stories ---------- */
  var SEEN_K = "milan_seen_stories", seen = {};
  try { (JSON.parse(localStorage.getItem(SEEN_K) || "[]") || []).forEach(function (id) { seen[id] = 1; }); } catch (e) {}
  function markSeen(id) { if (seen[id]) return; seen[id] = 1; try { localStorage.setItem(SEEN_K, JSON.stringify(Object.keys(seen).slice(-500))); } catch (e) {} }
  var users = [];
  function allSeen(u) { return u.items.every(function (it) { return seen[it.id]; }); }
  function firstUnseen(u) { for (var k = 0; k < u.items.length; k++) if (!seen[u.items[k].id]) return k; return 0; }
  function order() {
    users.sort(function (a, b) {
      if (a.mine !== b.mine) return a.mine ? -1 : 1;
      var sa = allSeen(a), sb = allSeen(b); if (sa !== sb) return sa ? 1 : -1;
      return b.latest - a.latest;
    });
  }
  function drawRow() {
    row.innerHTML = "";
    var mine = null; users.forEach(function (u) { if (u.mine) mine = u; });
    var me = el("button", "mig-st" + (mine ? (allSeen(mine) ? " seen" : "") : " none")); me.type = "button"; me.setAttribute("role", "listitem");
    me.setAttribute("aria-label", mine ? "Your story" : "Add to your story");
    var r = el("span", "mig-ring"); r.appendChild(avImg(myAv(), "mig-av")); r.appendChild(el("span", "mig-add", "+"));
    me.appendChild(r); me.appendChild(el("span", "mig-nm", "Your story"));
    me.onclick = function (e) { if (mine && !e.target.closest(".mig-add")) openViewer(users.indexOf(mine), firstUnseen(mine)); else pick(); };
    row.appendChild(me);
    users.forEach(function (u, i) {
      if (u.mine) return;
      var b = el("button", "mig-st" + (allSeen(u) ? " seen" : "")); b.type = "button"; b.setAttribute("role", "listitem"); b.setAttribute("aria-label", "Story by " + u.name);
      var rr = el("span", "mig-ring"); rr.appendChild(avImg(u.avatar, "mig-av")); b.appendChild(rr); b.appendChild(el("span", "mig-nm", u.name));
      b.onclick = function () { openViewer(i, firstUnseen(u)); };
      row.appendChild(b);
    });
  }
  function load() {
    return api("/api/stories").then(function (j) { users = Array.isArray(j.users) ? j.users.filter(function (u) { return u.items && u.items.length; }) : []; order(); drawRow(); })
      .catch(function () { drawRow(); });
  }

  /* add to your story */
  var input = document.createElement("input"); input.type = "file"; input.accept = "image/*,video/*"; input.hidden = true; document.body.appendChild(input);
  function pick() { input.value = ""; input.click(); }
  input.onchange = function () {
    var f = input.files && input.files[0]; if (!f) return;
    if (!/^(image|video)\//.test(f.type)) { toast("Choose a photo or video."); return; }
    if (f.size > 500 * 1024 * 1024) { toast("File is too large (max 500 MB)."); return; }
    upload(f);
  };
  /* STORY-IG v1: full-screen preview, instant return, upload in background with a progress ring on your story */
  function upload(f) {
    var url = URL.createObjectURL(f), isV = /^video\//.test(f.type);
    if (!document.getElementById("mse-css")) {
      var cs = document.createElement("style"); cs.id = "mse-css";
      cs.textContent = ".mse{position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;align-items:center;justify-content:center;animation:mseIn .18s ease}@keyframes mseIn{from{opacity:0;transform:scale(1.02)}to{opacity:1;transform:none}}" +
        ".mse .mse-m{width:100%;height:100%;object-fit:contain;background:#000}" +
        ".mse button{-webkit-tap-highlight-color:transparent;border:0!important;box-shadow:none!important;margin:0!important;cursor:pointer;font-family:system-ui,-apple-system,'Segoe UI',sans-serif!important;min-height:0!important}" +
        ".mse .mse-x{position:absolute;top:calc(14px + env(safe-area-inset-top));left:14px;width:42px!important;height:42px!important;border-radius:50%!important;background:rgba(0,0,0,.45)!important;color:#fff!important;font-size:20px!important;padding:0!important;display:flex!important;align-items:center;justify-content:center}" +
        ".mse .mse-bar{position:absolute;left:0;right:0;bottom:0;padding:28px 16px calc(18px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,transparent,rgba(0,0,0,.7))}" +
        ".mse .mse-yours{display:flex!important;align-items:center;gap:8px;height:46px!important;padding:0 18px 0 7px!important;border-radius:999px!important;background:rgba(255,255,255,.97)!important;color:#111!important;font-weight:650!important;font-size:14.5px!important;width:auto!important}" +
        ".mse .mse-yours .mse-i{width:32px!important;height:32px!important;border-radius:50%!important;object-fit:cover;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;overflow:hidden}" +
        ".mse .mse-note{flex:1;color:rgba(255,255,255,.78);font:500 12px/1.3 system-ui,sans-serif}" +
        ".mse .mse-go{width:50px!important;height:50px!important;border-radius:50%!important;background:#fff!important;padding:0!important;display:flex!important;align-items:center;justify-content:center}" +
        ".mig-st.mse-up .mig-ring{padding:3px!important;box-sizing:border-box!important;background:conic-gradient(#a855f7 0,#06b6d4 calc(var(--mse-p,0)*1%),rgba(255,255,255,.16) 0)!important;animation:msePulse 1.2s ease-in-out infinite}" +
        ".mig-st.mse-up .mig-av{opacity:.8}@keyframes msePulse{50%{filter:brightness(1.3)}}" +
        ".mig-st.mse-fail .mig-ring{background:#ef4444!important;padding:3px!important;box-sizing:border-box!important}";
      document.head.appendChild(cs);
    }
    var box = el("div", "mse"); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Add to your story");
    var m = document.createElement(isV ? "video" : "img"); m.className = "mse-m";
    if (isV) { m.muted = true; m.playsInline = true; m.autoplay = true; m.loop = true; m.setAttribute("playsinline", ""); } else m.alt = "";
    m.src = url; box.appendChild(m);
    var xb = el("button", "mse-x", "\u2715"); xb.type = "button"; xb.setAttribute("aria-label", "Close"); box.appendChild(xb);
    var bar = el("div", "mse-bar");
    var yours = el("button", "mse-yours"); yours.type = "button";
    try { yours.appendChild(avImg(myAv(), "mse-i")); } catch (e) {}
    yours.appendChild(document.createTextNode("Your story"));
    var note = el("div", "mse-note", "Friends can see it for 24 hours");
    var go = el("button", "mse-go"); go.type = "button"; go.setAttribute("aria-label", "Share to your story");
    go.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    bar.appendChild(yours); bar.appendChild(note); bar.appendChild(go); box.appendChild(bar);
    document.body.appendChild(box);
    var closed = false;
    function onPop() { close(false); }
    function close(keep) { if (closed) return; closed = true; box.remove(); window.removeEventListener("popstate", onPop); if (!keep) URL.revokeObjectURL(url); }
    try { history.pushState({ mse: 1 }, ""); } catch (e) {}
    window.addEventListener("popstate", onPop);
    xb.onclick = function () { if (history.state && history.state.mse) history.back(); else close(false); };
    function share() { if (closed) return; close(true); if (history.state && history.state.mse) { try { history.back(); } catch (e) {} } send(f, url); }
    yours.onclick = share; go.onclick = share;
  }
  var upP = -1;
  function mark() { var b = row && row.querySelector(".mig-st"); if (!b) return; if (upP >= 0) { b.classList.add("mse-up"); b.style.setProperty("--mse-p", String(upP)); } else { b.classList.remove("mse-up"); b.style.removeProperty("--mse-p"); } }
  function send(f, url) {
    upP = 2; mark(); var keep = setInterval(mark, 700);
    function warn(e) { e.preventDefault(); e.returnValue = ""; }
    window.addEventListener("beforeunload", warn);
    function done() { clearInterval(keep); window.removeEventListener("beforeunload", warn); URL.revokeObjectURL(url); }
    api("/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "", accessMode: "friends", story: true, media: { name: f.name, mime: f.type, size: f.size } }) })
      .then(function (j) {
        if (!j.upload) throw new Error("Could not start the upload. Try again.");
        return new Promise(function (res, rej) {
          var q = new XMLHttpRequest(); q.open("PUT", j.upload);
          q.setRequestHeader("Authorization", "Bearer " + TOKEN); q.setRequestHeader("Content-Type", f.type);
          q.upload.onprogress = function (e) { if (e.lengthComputable) { upP = Math.max(3, Math.round(e.loaded / e.total * 97)); mark(); } };
          q.onload = function () { if (q.status >= 200 && q.status < 300) return res(); var msg = "Upload failed. Try again."; try { msg = JSON.parse(q.responseText).error || msg; } catch (e) {} rej(new Error(msg)); };
          q.onerror = function () { rej(new Error("Upload failed. Check your connection and try again.")); };
          q.send(f);
        });
      })
      .then(function () { upP = 100; mark(); setTimeout(function () { upP = -1; mark(); }, 700); done(); toast("Added to your story"); setTimeout(load, 1200); setTimeout(load, 5000); })
      .catch(function (e) { upP = -1; mark(); done(); var b = row && row.querySelector(".mig-st"); if (b) { b.classList.add("mse-fail"); setTimeout(function () { b.classList.remove("mse-fail"); }, 2500); } toast((e && e.message) || "Upload failed. Try again."); });
  }

  /* story viewer */
  var V = null;
  function vkey(e) { if (!V) return; if (e.key === "Escape") closeViewer(); else if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); }
  function openViewer(ui, ii) {
    if (V) closeViewer();
    var box = el("div", "msv"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Story");
    var stage = el("div", "msv-stage"), top = el("div", "msv-top"), bars = el("div", "msv-bars"), who = el("div", "msv-who"), cap = el("div", "msv-cap");
    top.appendChild(bars); top.appendChild(who);
    var prev = el("button", "msv-nav msv-prev"); prev.type = "button"; prev.setAttribute("aria-label", "Previous");
    var next = el("button", "msv-nav msv-next"); next.type = "button"; next.setAttribute("aria-label", "Next");
    box.appendChild(stage); box.appendChild(prev); box.appendChild(next); box.appendChild(top); box.appendChild(cap);
    document.body.appendChild(box); document.body.style.overflow = "hidden";
    V = { box: box, ui: ui, ii: ii, stage: stage, bars: bars, who: who, cap: cap, media: null, raf: 0, paused: false, held: 0, dur: 5000, elapsed: 0, last: 0 };
    prev.onclick = function () { if (V && V.held < 300) step(-1); };
    next.onclick = function () { if (V && V.held < 300) step(1); };
    box.addEventListener("pointerdown", function (e) { if (!V || e.target.closest(".msv-x,.msv-more")) return; V.down = performance.now(); pause(true); });
    function up() { if (!V || !V.down) return; V.held = performance.now() - V.down; V.down = 0; pause(false); }
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    document.addEventListener("keydown", vkey);
    show();
  }
  function stopMedia() { if (V && V.media) { V.media.pause(); V.media.removeAttribute("src"); V.media.load(); V.media = null; } }
  function show() {
    var u = users[V.ui], it = u.items[V.ii];
    cancelAnimationFrame(V.raf); stopMedia();
    V.bars.innerHTML = "";
    u.items.forEach(function (_, k) { var b = el("div", "msv-bar"), i = el("i"); i.style.width = k < V.ii ? "100%" : "0"; b.appendChild(i); V.bars.appendChild(b); });
    V.who.innerHTML = "";
    V.who.appendChild(avImg(u.mine ? myAv() : u.avatar, "msv-av"));
    V.who.appendChild(el("b", null, u.mine ? "Your story" : u.name));
    V.who.appendChild(el("span", null, ago(it.createdAt)));
    if (u.mine) { var mo = el("button", "msv-more", "⋯"); mo.type = "button"; mo.setAttribute("aria-label", "Story options"); mo.onclick = function (e) { e.stopPropagation(); del(it); }; V.who.appendChild(mo); }
    var x = el("button", "msv-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = function (e) { e.stopPropagation(); closeViewer(); }; V.who.appendChild(x);
    V.stage.innerHTML = ""; V.cap.textContent = it.text || ""; V.cap.style.display = it.text ? "" : "none";
    markSeen(it.id);
    var src = it.media ? tq(it.media.url) : "";
    /* STORY-MEDIA-2 (12 Dec 2026): real type from the server, media always on top on black, clear message if it cannot play */
    var key = V.ui + ":" + V.ii;
    var css = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;visibility:visible;opacity:1;background:#000;z-index:1";
    V.box.style.background = "#000"; V.stage.style.background = "#000"; V.stage.style.zIndex = "1";
    V.dur = 5000;
    function same() { return V && V.ui + ":" + V.ii === key; }
    function failMsg(msg) { if (!same()) return; var m = el("div", "msv-err", msg); m.style.cssText = "position:absolute;left:16px;right:16px;top:45%;text-align:center;color:#fff;font:500 15px system-ui,sans-serif;z-index:2"; V.stage.appendChild(m); }
    function asImg() {
      if (!same()) return;
      var im = document.createElement("img"); im.alt = ""; im.className = "msv-media"; im.style.cssText = css;
      im.onerror = function () { failMsg("This story could not be loaded."); };
      im.src = src; V.stage.appendChild(im); V.dur = 5000;
    }
    function asVid() {
      if (!same()) return;
      var v = document.createElement("video"); v.className = "msv-media"; v.style.cssText = css;
      v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.preload = "auto";
      v.src = src; V.media = v; V.stage.appendChild(v); V.dur = 15000;
      v.onloadedmetadata = function () { if (V && V.media === v) V.dur = Math.min(60000, (v.duration || 15) * 1000); };
      v.onended = function () { if (V && V.media === v) step(1); };
      v.onerror = function () { if (V && V.media === v) { V.media = null; if (v.parentNode) v.parentNode.removeChild(v); failMsg("This video format cannot be played on this phone."); } };
      var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () {}); });
    }
    if (!src) failMsg("This story has no media.");
    else if (isVid(it)) asVid();
    else if (it.media && /^image\//.test(it.media.mime || "")) asImg();
    else fetch(src, { headers: { Range: "bytes=0-1" } }).then(function (r) { if (/^video\//.test(r.headers.get("content-type") || "")) asVid(); else asImg(); }).catch(asImg);
    V.elapsed = 0; V.last = performance.now(); tick();
  }
  function tick() {
    V.raf = requestAnimationFrame(function (t) {
      if (!V) return;
      if (!V.paused) { if (V.media) V.elapsed = (V.media.currentTime || 0) * 1000; else V.elapsed += t - V.last; }
      V.last = t;
      var b = V.bars.children[V.ii]; if (b) b.firstChild.style.width = Math.min(100, V.elapsed / V.dur * 100) + "%";
      if (V.elapsed >= V.dur) { step(1); return; }
      tick();
    });
  }
  function pause(p) { if (!V) return; V.paused = p; if (V.media) { if (p) V.media.pause(); else V.media.play().catch(function () {}); } }
  function step(d) {
    if (!V) return;
    var u = users[V.ui], k = V.ii + d;
    if (k >= 0 && k < u.items.length) { V.ii = k; return show(); }
    var ni = V.ui + (d > 0 ? 1 : -1);
    if (ni < 0) { V.ii = 0; return show(); }
    if (ni >= users.length) return closeViewer();
    V.ui = ni; V.ii = d > 0 ? 0 : users[ni].items.length - 1; show();
  }
  function closeViewer() {
    if (!V) return;
    cancelAnimationFrame(V.raf); stopMedia();
    if (V.box.parentNode) V.box.parentNode.removeChild(V.box);
    document.body.style.overflow = ""; document.removeEventListener("keydown", vkey);
    V = null; order(); drawRow();
  }
  function del(it) {
    pause(true);
    if (!window.confirm("Delete this story? This can't be undone.")) { pause(false); return; }
    api("/api/posts/" + encodeURIComponent(it.id), { method: "DELETE" })
      .then(function () { toast("Story deleted"); closeViewer(); load(); })
      .catch(function (e) { toast(e.message); pause(false); });
  }

  /* ---------- activity (heart) ---------- */
  var NK = "milan_activity_seen";
  function activity() {
    return api("/api/posts?scope=mine&limit=20").then(function (j) {
      var posts = Array.isArray(j.items) ? j.items : [];
      var withC = posts.filter(function (p) { return p.comments > 0; }).slice(0, 8);
      return Promise.all(withC.map(function (p) {
        return api("/api/posts/" + encodeURIComponent(p.id) + "/comments").then(function (c) {
          return (c.items || []).filter(function (x) { return !x.mine; }).map(function (x) { return { who: x.name || "Someone", avatar: x.avatar, text: x.text, at: x.createdAt }; });
        }).catch(function () { return []; });
      })).then(function (ls) {
        var list = [].concat.apply([], ls).sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).slice(0, 40);
        var liked = posts.filter(function (p) { return p.likes > 0; }).slice(0, 10);
        var total = posts.reduce(function (s, p) { return s + (p.likes || 0) + (p.comments || 0); }, 0);
        return { list: list, liked: liked, total: total };
      });
    });
  }
  function checkDot() { activity().then(function (a) { dot.classList.toggle("on", a.total > Number(localStorage.getItem(NK) || 0)); }).catch(function () {}); }
  heart.onclick = function () {
    var x = sheetOf("Activity"), s = x.sheet;
    s.appendChild(el("h3", null, "Activity"));
    var list = el("div", "mig-list"); list.appendChild(el("p", "mig-empty", "Loading…")); s.appendChild(list);
    var no = el("button", "mpg-no", "Close"); no.type = "button"; no.onclick = x.back.close; s.appendChild(no);
    x.back.onclick = function (e) { if (e.target === x.back) x.back.close(); };
    x.back.show();
    activity().then(function (a) {
      try { localStorage.setItem(NK, String(a.total)); } catch (e) {}
      dot.classList.remove("on"); list.innerHTML = "";
      a.list.forEach(function (c) {
        var r = el("div", "mig-ni"); r.appendChild(avImg(c.avatar, "mig-nav"));
        var t = el("div", "mig-nt"); t.appendChild(el("b", null, c.who)); t.appendChild(document.createTextNode(" commented: " + c.text)); t.appendChild(el("span", "mig-ago", ago(c.at)));
        r.appendChild(t); list.appendChild(r);
      });
      a.liked.forEach(function (p) {
        var r = el("div", "mig-ni"); r.appendChild(avImg(myAv(), "mig-nav"));
        var what = p.text ? "“" + p.text.slice(0, 40) + (p.text.length > 40 ? "…" : "") + "”" : (isVid(p) ? "your reel" : "your post");
        r.appendChild(el("div", "mig-nt", p.likes + (p.likes === 1 ? " like on " : " likes on ") + what));
        list.appendChild(r);
      });
      if (!list.children.length) list.appendChild(el("p", "mig-empty", "No activity yet. Likes and comments on your posts show up here."));
    }).catch(function (e) { list.innerHTML = ""; list.appendChild(el("p", "mig-empty", e.message)); });
  };

  /* ---------- profile view only from the Profile tab ---------- */
  function setMode(p) {
    document.body.classList.toggle("mph-on", !!p);
    var h = location.pathname + location.search;
    try { history.replaceState(null, "", p ? h + "#profile" : h); } catch (e) {}
    window.scrollTo(0, 0);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest('button,a,[role="button"]');
    if (!b || b.closest("#mph,#mig,.mpg-back,.msv")) return;
    var tx = (b.textContent || "").replace(/\s+/g, " ").trim();
    if (tx.length > 24) return;
    if (/my posts$/i.test(tx)) { e.preventDefault(); e.stopImmediatePropagation(); setMode(true); }
    else if (/home feed$/i.test(tx)) setMode(false);
  }, true);
  setMode(location.hash === "#profile");

  load(); checkDot();
  setInterval(function () { if (!document.hidden) { load(); checkDot(); } }, 120000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && !V) load(); });
})();
/* hide the Welcome back to MILAN card (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = ".heroIntro{display:none!important}"; document.head.appendChild(s); })();
/* profile page: no tab icons, posts grid only (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mph .mph-tabs{display:none!important}#mph .mph-grid{border-top:1px solid rgba(127,127,127,.2);padding-top:2px}"; document.head.appendChild(s); })();
/* profile page: no posts/followers/following box (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mph .mph-stat{display:none!important}#mph :has(>.mph-stat){display:none!important}"; document.head.appendChild(s); })();
/* your story: plain round photo, + on the circle (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mig .mig-st:has(.mig-add) .mig-ring{background:none!important;padding:0!important;width:70px;height:70px}#mig .mig-st:has(.mig-add) .mig-av{border:0!important}#mig .mig-add{right:-2px!important;bottom:-2px!important;width:24px!important;height:24px!important;background:#111!important;color:#fff!important;border:3px solid #fff!important;font:700 17px/1 sans-serif!important}"; document.head.appendChild(s); })();
/* composer box: only on profile, not on home (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = "body:not(.mph-on) .composer.card{display:none!important}#mph .composer.card{display:block!important;margin:10px 0}";
  document.head.appendChild(s);
  function move() {
    var mph = document.getElementById("mph"), c = document.querySelector(".centerRail .composer.card");
    if (!mph || !c) return false;
    if (mph.contains(c)) return true;
    var grid = mph.querySelector(".mph-grid");
    if (grid) mph.insertBefore(c, grid); else mph.appendChild(c);
    return true;
  }
  if (!move()) { var n = 0, t = setInterval(function () { if (move() || ++n > 40) clearInterval(t); }, 250); }
})();
/* top bar: no search / web address box (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "header.topbar .search{display:none!important}"; document.head.appendChild(s); })();
/* hide chameleon "search or type a web address" bar (2026-12-11) */
(function () {
  function hide() {
    var inp = document.querySelectorAll("input[aria-label=\"Chameleon address\"]");
    for (var i = 0; i < inp.length; i++) {
      var x = inp[i], box = x.parentElement;
      if (box && box !== document.body && box.tagName !== "HEADER" && box.tagName !== "MAIN" && !box.querySelector("#mph,#mig,.composer")) box.style.setProperty("display", "none", "important");
      else x.style.setProperty("display", "none", "important");
    }
  }
  hide();
  new MutationObserver(hide).observe(document.documentElement, { childList: true, subtree: true });
})();
/* profile: remove top box (edit/share/+/get premium), keep lower box + grid (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mph>*:not(.composer):not(.mph-grid){display:none!important}"; document.head.appendChild(s); })();
/* profile: composer box full width, attached under top bar (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "@media (max-width:900px){body.mph-on .layout,body.mph-on .centerRail,body.mph-on #mph{padding:0!important;margin:0!important;max-width:none!important;width:100%!important;gap:0!important}body.mph-on #mph .composer.card{margin:0!important;width:100%!important;max-width:none!important;border-radius:0!important;border-left:0!important;border-right:0!important;box-sizing:border-box}}"; document.head.appendChild(s); })();
/* composer tools: PRO badge below the label, full text (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "button:has(.mpg-lock){display:inline-flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;height:auto!important;min-height:52px;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;max-width:none!important;text-align:center!important;line-height:1.2!important;padding:8px 12px!important;gap:4px}button:has(.mpg-lock) .mpg-lock{position:static!important;display:block!important;margin:2px auto 0!important;transform:none!important}"; document.head.appendChild(s); })();
/* composer tools: small pills (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "button:has(.mpg-lock){min-height:0!important;padding:4px 10px!important;border-radius:999px!important;font-size:11px!important;line-height:1.15!important;gap:1px!important;margin:3px!important}button:has(.mpg-lock) svg{width:14px!important;height:14px!important}button:has(.mpg-lock) .mpg-lock{font-size:8px!important;padding:1px 5px!important;line-height:1.2!important;margin:1px auto 0!important}"; document.head.appendChild(s); })();
/* drawer: premium items locked until verified (2026-12-11) -- PRO removed 12 Dec: all drawer items are free for everyone */
(function () {
  var RX = /(milan ai|fortloom api|milan live|music|chameleon|travel agent|background \/ colour)/i;
  var verified = true;
  function items() {
    var d = document.getElementById("milanMobileDrawer"); if (!d) return [];
    return Array.prototype.filter.call(d.querySelectorAll("a,button"), function (x) { return RX.test(x.textContent || ""); });
  }
  function badge() {
    items().forEach(function (x) {
      var b = x.querySelector(".mpg-lock");
      if (verified) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement("span"); b.className = "mpg-lock"; b.textContent = "PRO"; b.style.marginLeft = "6px"; x.appendChild(b); }
    });
  }
  document.addEventListener("click", function (e) {
    if (verified) return;
    var x = e.target.closest && e.target.closest("#milanMobileDrawer a, #milanMobileDrawer button");
    if (!x || !RX.test(x.textContent || "")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var name = (x.textContent || "").replace("PRO", "").trim();
    if (typeof window.milanPremiumSheet === "function") window.milanPremiumSheet(name); else location.href = "/verified";
  }, true);
  var tok = localStorage.getItem("milan_token");
  fetch("/api/verified/status", { headers: tok ? { Authorization: "Bearer " + tok } : {} })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function () { badge(); })
    .catch(function () { badge(); });
  badge();
})();
/* profile: posts/followers/following/friends box under the composer (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = "#mph>.mig-qs{display:block!important;margin:0!important;padding:0!important}";
  document.head.appendChild(s);
  function stats() {
    var q = document.querySelector(".quickStats"); if (q) return q;
    var best = null, all = document.querySelectorAll("div,section,ul");
    for (var i = 0; i < all.length; i++) {
      var e = all[i], t = e.textContent || "";
      if (e.closest("#mph") || t.length > 160) continue;
      if (/follower/i.test(t) && /following/i.test(t) && /friend/i.test(t) && /post/i.test(t)) { if (!best || t.length < best.textContent.length) best = e; }
    }
    return best;
  }
  function move() {
    var mph = document.getElementById("mph"); if (!mph) return;
    var c = mph.querySelector(".composer.card"), q = stats();
    if (!q) return;
    var w = mph.querySelector(".mig-qs");
    if (!w) { w = document.createElement("div"); w.className = "mig-qs"; }
    if (w.parentNode !== mph || (c && w.previousElementSibling !== c)) {
      if (c) mph.insertBefore(w, c.nextSibling); else mph.insertBefore(w, mph.firstChild);
    }
    if (q.parentNode !== w) w.appendChild(q);
  }
  move();
  new MutationObserver(function () { move(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
/* show follow strip under composer + hard premium lock to payment page (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = "#mph>div.mig-qs.mig-qs.mig-qs{display:block!important}#mph .mig-qs .mf-strip{display:flex!important}";
  document.head.appendChild(s);
  var TOOLS = /(smart caption|style filter|best time|translate|audience|youtube)/i;
  var MENU = /(milan ai|fortloom api|milan live|music|chameleon|travel agent|background \/ colour)/i;
  var verified = false;
  var tok = localStorage.getItem("milan_token");
  fetch("/api/verified/status", { headers: tok ? { Authorization: "Bearer " + tok } : {} })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { verified = !!(j && j.verified); })
    .catch(function () {});
  window.addEventListener("click", function (e) {
    if (verified || !e.target.closest) return;
    var x = e.target.closest("button,a,[role=button]"); if (!x) return;
    var t = x.textContent || "";
    var inMenu = !!x.closest("#milanMobileDrawer");
    if ((inMenu && MENU.test(t)) || (!inMenu && TOOLS.test(t) && t.length < 60)) {
      e.preventDefault(); e.stopImmediatePropagation();
      location.href = "/verified";
    }
  }, true);
})();
/* follow strip inside composer, right under the text box (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = ".composer .mf-strip{display:flex!important;width:100%;margin:8px 0!important}";
  document.head.appendChild(s);
  function place() {
    var mph = document.getElementById("mph"), strip = document.querySelector(".mf-strip");
    if (!mph || !strip) return;
    var c = mph.querySelector(".composer"); if (!c) return;
    var t = c.querySelector("textarea,[contenteditable=true],input[type=text]"); if (!t) return;
    var row = t; while (row.parentElement && row.parentElement !== c) row = row.parentElement;
    if (row.parentElement !== c) return;
    if (strip.parentElement === c && strip.previousElementSibling === row) return;
    c.insertBefore(strip, row.nextSibling);
  }
  place();
  new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true });
})();
/* composer tools: no blur / no shade behind pills (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "button:has(.mpg-lock),.composer-tools,.composer-tools *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important}button:has(.mpg-lock){background:transparent!important;border:1px solid rgba(127,127,127,.4)!important}.composer-tools{background:transparent!important}"; document.head.appendChild(s); })();
/* composer tools: kill blur / white shade / hover glow (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "body.map .composer-tools .tool,body.map .composer-tools .tool:hover,body.map .composer-tools .tool:focus,body.map .composer-tools .tool:active{background:transparent!important;background-image:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;transform:none!important;border:1px solid rgba(127,127,127,.4)!important}body.map .composer-tools .tool::before,body.map .composer-tools .tool::after,body.map .composer-tools::before,body.map .composer-tools::after{display:none!important;content:none!important}body.map .composer-tools{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:none!important;-webkit-mask-image:none!important;mask-image:none!important}"; document.head.appendChild(s); })();
/* premium pills: remove diagonal white sheen, match background (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = "html body .mig-nosheen.mig-nosheen.mig-nosheen::before,html body .mig-nosheen.mig-nosheen.mig-nosheen::after{display:none!important;content:none!important;animation:none!important;background:none!important}html body .mig-nosheen.mig-nosheen.mig-nosheen{animation:none!important}";
  document.head.appendChild(s);
  function imp(el, k, v) { el.style.setProperty(k, v, "important"); }
  function clean() {
    var locks = document.querySelectorAll(".mpg-lock");
    for (var i = 0; i < locks.length; i++) {
      var b = locks[i].closest("button,a,[role=button]"); if (!b || b.closest("#milanMobileDrawer")) continue;
      if (!b.classList.contains("mig-nosheen")) {
        b.classList.add("mig-nosheen");
        if (b.parentElement) b.parentElement.classList.add("mig-nosheen");
        if (b.parentElement && b.parentElement.parentElement) b.parentElement.parentElement.classList.add("mig-nosheen");
      }
      imp(b, "background", "transparent"); imp(b, "background-image", "none"); imp(b, "box-shadow", "none");
      imp(b, "backdrop-filter", "none"); imp(b, "-webkit-backdrop-filter", "none"); imp(b, "animation", "none");
      imp(b, "border", "1px solid rgba(255,255,255,.18)");
      var kids = b.querySelectorAll("*");
      for (var j = 0; j < kids.length; j++) {
        var k = kids[j];
        if (k.classList.contains("mpg-lock") || k.closest("svg")) continue;
        var cs = getComputedStyle(k);
        if ((cs.position === "absolute" || cs.position === "fixed") && !(k.textContent || "").trim()) imp(k, "display", "none");
        imp(k, "animation", "none");
      }
    }
  }
  clean();
  new MutationObserver(clean).observe(document.documentElement, { childList: true, subtree: true });
})();
/* home: no second MILAN logo; your story = clean round DP with + (2026-12-11) */
(function () {
  var s = document.createElement("style");
  s.textContent = "#mig .mig-logo{display:none!important}" +
    "#mig .mig-st:has(.mig-add){background:transparent!important}" +
    "#mig .mig-st:has(.mig-add) .mig-ring{background:transparent!important;padding:0!important;width:70px!important;height:70px!important;border-radius:50%!important;overflow:visible!important;box-shadow:none!important}" +
    "#mig .mig-st:has(.mig-add) .mig-av{width:70px!important;height:70px!important;border-radius:50%!important;object-fit:cover!important;border:0!important;background:transparent!important;box-shadow:none!important}" +
    "#mig .mig-st:has(.mig-add) .mig-add{position:absolute!important;right:-2px!important;bottom:-2px!important;width:24px!important;height:24px!important;border-radius:50%!important;background:#111!important;color:#fff!important;border:3px solid #0b1020!important;display:grid!important;place-items:center!important;font:700 17px/1 sans-serif!important;z-index:2}";
  document.head.appendChild(s);
})();
/* your story: small + at top-right (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mig .mig-st:has(.mig-add) .mig-add{top:0!important;right:0!important;bottom:auto!important;width:18px!important;height:18px!important;border-width:2px!important;font:700 13px/1 sans-serif!important}"; document.head.appendChild(s); })();
/* stories: match instagram sizes, + bottom-right (2026-12-11) */
(function () { var s = document.createElement("style"); s.textContent = "#mig .mig-st{width:86px!important}#mig .mig-st .mig-ring{width:80px!important;height:80px!important;padding:3px!important}#mig .mig-st:has(.mig-add) .mig-ring{width:80px!important;height:80px!important;padding:0!important}#mig .mig-st .mig-av{width:100%!important;height:100%!important}#mig .mig-st:has(.mig-add) .mig-add{top:auto!important;bottom:0!important;right:0!important;width:26px!important;height:26px!important;background:#000!important;color:#fff!important;border:3px solid #fff!important;font:700 18px/1 sans-serif!important}#mig .mig-nm{font-size:12px!important;margin-top:6px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"; document.head.appendChild(s); })();
