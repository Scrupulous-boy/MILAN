/* MILAN Reels: full-screen vertical video feed (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) { location.replace("/"); return; }
  var NS = "http://www.w3.org/2000/svg";
  var IC = {
    home: ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"],
    reels: ["M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z", "M3 8.5h18M8.5 3l2.5 5.5M14 3l2.5 5.5", "M10.5 12.2v5.1l4.3-2.55z"],
    chat: ["M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"],
    search: ["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "m20 20-3.6-3.6"],
    heart: ["M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"],
    back: ["M15 5l-7 7 7 7"],
    vol: ["M4 9.5h3.5L12 5.5v13l-4.5-4H4z", "M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"],
    mute: ["M4 9.5h3.5L12 5.5v13l-4.5-4H4z", "M16.5 9.5l5 5M21.5 9.5l-5 5"],
    play: ["M8 5.5v13l11-6.5z"]
  };
  var CSS = [
    "html,body{margin:0;height:100%;background:#000;overscroll-behavior:none}",
    "body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}",
    "#mr{position:fixed;inset:0;display:flex;flex-direction:column;background:#000}",
    ".mr-top{position:absolute;top:0;left:0;right:0;z-index:5;display:flex;align-items:center;gap:6px;padding:calc(8px + env(safe-area-inset-top)) 10px 10px;background:linear-gradient(rgba(0,0,0,.55),transparent);pointer-events:none}",
    ".mr-top>*{pointer-events:auto}",
    ".mr-top h1{margin:0;font-size:20px;font-weight:700;letter-spacing:.01em}",
    ".mr-ib{appearance:none;-webkit-appearance:none;background:none;border:0;padding:0;margin:0;color:#fff;width:40px;height:40px;display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,opacity .15s ease}",
    ".mr-ib:active{transform:scale(.88)}",
    "#mr svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    ".mr-feed{flex:1;min-height:0;overflow-y:auto;scroll-snap-type:y mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none}",
    ".mr-feed::-webkit-scrollbar{display:none}",
    ".mr-item{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:grid;place-items:center;background:#000;overflow:hidden}",
    ".mr-item video{width:100%;height:100%;object-fit:cover;background:#000}",
    "@media (min-width:700px){.mr-item video{object-fit:contain}}",
    ".mr-shade{position:absolute;left:0;right:0;bottom:0;height:45%;background:linear-gradient(transparent,rgba(0,0,0,.65));pointer-events:none}",
    ".mr-meta{position:absolute;left:14px;right:76px;bottom:18px;z-index:2}",
    ".mr-who{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px}",
    ".mr-av{width:34px;height:34px;border-radius:50%;overflow:hidden;flex:none;display:grid;place-items:center;font-size:14px;font-weight:600;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);box-shadow:0 0 0 1.5px rgba(255,255,255,.7)}",
    ".mr-av img{width:100%;height:100%;object-fit:cover;display:block}",
    ".mr-text{margin:8px 0 0;font-size:14px;line-height:1.4;opacity:.95;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}",
    ".mr-side{position:absolute;right:8px;bottom:22px;z-index:2;display:flex;flex-direction:column;align-items:center;gap:14px}",
    ".mr-act{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:12px;font-weight:600}",
    ".mr-act svg{width:28px!important;height:28px!important}",
    ".mr-like.on svg{fill:#ff3b5c;stroke:#ff3b5c}",
    ".mr-pause{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;opacity:0;transition:opacity .2s}",
    ".mr-pause.show{opacity:1}",
    ".mr-pause span{width:72px;height:72px;border-radius:50%;background:rgba(0,0,0,.45);display:grid;place-items:center}",
    ".mr-pause svg{width:34px!important;height:34px!important;fill:#fff!important;stroke:none!important}",
    ".mr-burst{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.4);opacity:0;pointer-events:none;transition:transform .35s cubic-bezier(.2,1.4,.4,1),opacity .35s}",
    ".mr-burst.go{transform:translate(-50%,-50%) scale(1);opacity:1}",
    ".mr-burst svg{width:96px!important;height:96px!important;fill:#fff!important;stroke:none!important;filter:drop-shadow(0 4px 18px rgba(0,0,0,.4))}",
    ".mr-empty{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;color:#cbd5e1;font-size:15px;line-height:1.5}",
    ".mr-empty button{margin-top:14px;padding:10px 18px;border-radius:999px;border:0;background:#fff;color:#000;font-weight:600;font-size:14px}",
    ".mr-spin{width:28px;height:28px;border-radius:50%;border:2.5px solid rgba(255,255,255,.25);border-top-color:#fff;animation:mrs .8s linear infinite}",
    "@keyframes mrs{to{transform:rotate(360deg)}}",
    ".mr-nav{flex:none;display:grid;grid-template-columns:repeat(5,1fr);height:calc(56px + env(safe-area-inset-bottom));padding:0 8px env(safe-area-inset-bottom);background:#000;border-top:1px solid rgba(255,255,255,.1)}",
    ".mr-nav .mr-ib{width:auto;height:56px;opacity:.72}",
    ".mr-nav .mr-ib.on{opacity:1}",
    ".mr-nav .mr-ib.on svg{stroke-width:2.2}",
    ".mr-nav .mr-av{width:26px;height:26px;font-size:12px;box-shadow:0 0 0 1.5px rgba(255,255,255,.3)}"
  ].join("");

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function icon(name) {
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    IC[name].forEach(function (d) { var p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); });
    return s;
  }
  function btn(name, label, cls) { var b = el("button", "mr-ib" + (cls ? " " + cls : "")); b.type = "button"; b.setAttribute("aria-label", label); b.appendChild(icon(name)); return b; }
  function fmt(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n); }
  function avatar(src, name) {
    var a = el("span", "mr-av"), letter = ((name || "M").trim().charAt(0) || "M").toUpperCase();
    if (src) { var im = el("img"); im.alt = ""; im.loading = "lazy"; im.onerror = function () { a.textContent = letter; }; im.src = src; a.appendChild(im); }
    else a.textContent = letter;
    return a;
  }

  var st = el("style"); st.textContent = CSS; document.head.appendChild(st);
  var root = el("div"); root.id = "mr";
  var top = el("div", "mr-top");
  var back = btn("back", "Back");
  back.onclick = function () { if (document.referrer.indexOf(location.host) > -1 && history.length > 1) history.back(); else location.href = "/app.html"; };
  var gap = el("span"); gap.style.flex = "1";
  var muteBtn = btn("mute", "Unmute");
  top.appendChild(back); top.appendChild(el("h1", null, "Reels")); top.appendChild(gap); top.appendChild(muteBtn);
  var feed = el("div", "mr-feed");
  var spin = el("div", "mr-item"); spin.appendChild(el("div", "mr-spin"));
  feed.appendChild(spin);

  var nav = el("nav", "mr-nav"); nav.setAttribute("aria-label", "Main");
  var me = localStorage.getItem("milan_av_url") || localStorage.getItem("milanAvatar") || "";
  if (!/^(\/|https:|data:image\/)/.test(me)) me = "";
  [["home", "Home", "/app.html"], ["reels", "Reels", null], ["chat", "Messages", "/chat/"], ["search", "Search", "/app.html"], ["profile", "Profile", "/app.html"]].forEach(function (t) {
    var b;
    if (t[0] === "profile") { b = el("button", "mr-ib"); b.type = "button"; b.setAttribute("aria-label", "Profile"); b.appendChild(avatar(me, "M")); }
    else b = btn(t[0], t[1], t[0] === "reels" ? "on" : "");
    b.onclick = function () { if (t[2]) location.href = t[2]; else feed.scrollTo({ top: 0, behavior: "smooth" }); };
    nav.appendChild(b);
  });
  root.appendChild(top); root.appendChild(feed); root.appendChild(nav);
  document.body.appendChild(root);

  var muted = localStorage.getItem("milan_reels_muted") === "1", current = null;
  function setMuteIcon() { muteBtn.replaceChild(icon(muted ? "mute" : "vol"), muteBtn.firstChild); muteBtn.setAttribute("aria-label", muted ? "Unmute" : "Mute"); }
  setMuteIcon();
  /* sound on by default: if the browser blocked it, the first touch turns it on (2026-12-11) */
  (function () {
    function off() { document.removeEventListener("touchstart", u, true); document.removeEventListener("mousedown", u, true); }
    function u(e) {
      off();
      if (localStorage.getItem("milan_reels_muted") === "1") return;
      if (!muted && !(current && current.muted)) return;
      if (e.target && muteBtn.contains(e.target)) return;
      muted = false; setMuteIcon();
      feed.querySelectorAll("video").forEach(function (v) { v.muted = false; });
      if (current) current.play().catch(function () {});
      if (e.target && feed.contains(e.target)) {
        var eat = function (c) { c.stopImmediatePropagation(); c.preventDefault(); document.removeEventListener("click", eat, true); };
        document.addEventListener("click", eat, true);
        setTimeout(function () { document.removeEventListener("click", eat, true); }, 800);
      }
    }
    document.addEventListener("touchstart", u, true);
    document.addEventListener("mousedown", u, true);
  })();
  muteBtn.onclick = function () {
    muted = !muted; try { localStorage.setItem("milan_reels_muted", muted ? "1" : "0"); } catch (e) {} setMuteIcon();
    feed.querySelectorAll("video").forEach(function (v) { v.muted = muted; });
    if (current && !muted) current.play().catch(function () {});
  };

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target.querySelector("video"); if (!v) return;
      if (e.isIntersecting && e.intersectionRatio >= 0.6) {
        current = v; v.muted = muted;
        if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src; var p = v.play();
        if (p && p.catch) p.catch(function () { muted = true; setMuteIcon(); v.muted = true; v.play().catch(function () {}); });
        var nx = e.target.nextElementSibling, nv = nx && nx.querySelector("video"); if (nv) { nv.preload = "auto"; if (!nv.getAttribute("src") && nv.dataset.src) nv.src = nv.dataset.src; }
        var items = feed.querySelectorAll(".mr-item[data-id]");
        if (Array.prototype.indexOf.call(items, e.target) >= items.length - 3) load(0);
      } else { v.pause(); }
    });
  }, { root: feed, threshold: [0, 0.6] });

  function card(it) {
    var s = el("section", "mr-item"); s.setAttribute("data-id", it.id); s.setAttribute("data-did", it.did || ""); s.setAttribute("data-mine", it.mine ? "1" : ""); s.setAttribute("data-mode", it.accessMode || "public");
    var v = el("video");
    v.dataset.src = it.accessMode === "public" ? "/api/m/" + encodeURIComponent(it.id) + ".mp4" : it.media.url + (it.media.url.indexOf("?") > -1 ? "&" : "?") + "t=" + encodeURIComponent(TOKEN);
    v.muted = muted; v.loop = true; v.playsInline = true; v.preload = "none"; v.controls = false;
    v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.setAttribute("disablepictureinpicture", "");
    var pz = el("div", "mr-pause"), ps = el("span"); ps.appendChild(icon("play")); pz.appendChild(ps);
    var bu = el("div", "mr-burst"); bu.appendChild(icon("heart"));
    var meta = el("div", "mr-meta"), who = el("div", "mr-who");
    who.appendChild(avatar(it.avatar, it.name)); who.appendChild(el("span", null, it.name || "MILAN user"));
    meta.appendChild(who); if (it.text) meta.appendChild(el("p", "mr-text", it.text));
    var side = el("div", "mr-side");
    var la = el("div", "mr-act"), lb = btn("heart", "Like", "mr-like" + (it.liked ? " on" : "")), lc = el("span", null, fmt(it.likes));
    la.appendChild(lb); la.appendChild(lc);
    var ca = el("div", "mr-act"), cb = btn("chat", "Comments");
    cb.onclick = function () { location.href = "/app.html"; };
    ca.appendChild(cb); ca.appendChild(el("span", null, fmt(it.comments)));
    side.appendChild(la); side.appendChild(ca);

    var stt = { liked: !!it.liked, likes: Number(it.likes) || 0, busy: false };
    function paint() { lb.classList.toggle("on", stt.liked); lc.textContent = fmt(stt.likes); }
    function like(onlyAdd) {
      if (stt.busy || (onlyAdd && stt.liked)) return;
      stt.busy = true;
      var prev = { liked: stt.liked, likes: stt.likes };
      stt.liked = !stt.liked; stt.likes = Math.max(0, stt.likes + (stt.liked ? 1 : -1)); paint();
      fetch("/api/posts/" + encodeURIComponent(it.id) + "/like", { method: "POST", headers: { Authorization: "Bearer " + TOKEN, Accept: "application/json" } })
        .then(function (r) { if (!r.ok) throw 0; return r.json().catch(function () { return {}; }); })
        .then(function (j) {
          if (j && typeof j.likes === "number") stt.likes = j.likes;
          else if (j && Array.isArray(j.likes)) stt.likes = j.likes.length;
          if (j && typeof j.liked === "boolean") stt.liked = j.liked;
          paint();
        })
        .catch(function () { stt.liked = prev.liked; stt.likes = prev.likes; paint(); })
        .then(function () { stt.busy = false; });
    }
    lb.onclick = function () { like(false); };

    var lastTap = 0, tapTimer = null;
    s.addEventListener("click", function (e) {
      if (e.target.closest(".mr-side")) return;
      var now = Date.now();
      if (now - lastTap < 280) {
        clearTimeout(tapTimer); lastTap = 0; like(true);
        bu.classList.remove("go"); void bu.offsetWidth; bu.classList.add("go");
        setTimeout(function () { bu.classList.remove("go"); }, 700);
        return;
      }
      lastTap = now;
      tapTimer = setTimeout(function () {
        if (v.paused) { v.play().catch(function () {}); pz.classList.remove("show"); }
        else { v.pause(); pz.classList.add("show"); }
      }, 280);
    });
    v.addEventListener("play", function () { pz.classList.remove("show"); });

    s.appendChild(v); s.appendChild(el("div", "mr-shade")); s.appendChild(pz); s.appendChild(bu); s.appendChild(meta); s.appendChild(side);
    io.observe(s);
    return s;
  }

  var before = 0, hasMore = true, loading = false, count = 0;
  function empty(msg, retry) {
    if (spin.parentNode) spin.parentNode.removeChild(spin);
    var box = el("div", "mr-empty");
    box.appendChild(el("div", null, msg || "No reels yet. Share a video as a Public post and it will show up here."));
    var b = el("button", null, retry ? "Try again" : "Create a post"); b.type = "button";
    b.onclick = function () { if (retry) location.reload(); else location.href = "/app.html"; };
    box.appendChild(b); feed.appendChild(box);
  }
  function load(tries) {
    if (loading || !hasMore) return;
    loading = true; spin.style.display = "";
    (function () { if (before || window.__mrCacheShown) return; window.__mrCacheShown = 1; var cj = []; try { cj = JSON.parse(localStorage.getItem("milan_reels_cache") || "[]"); } catch (e) {} cj.forEach(function (it) { if (!it || !it.id || feed.querySelector('[data-mr-id="' + String(it.id).replace(/"/g, "") + '"]')) return; try { var ce = card(it); ce.setAttribute("data-mr-id", it.id); feed.insertBefore(ce, spin); } catch (e) {} }); })();
    fetch("/api/posts?scope=public&limit=30" + (before ? "&before=" + before : ""), { headers: { Authorization: "Bearer " + TOKEN, Accept: "application/json" }, cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) { localStorage.removeItem("milan_token"); location.replace("/"); throw 0; }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (j) {
        loading = false;
        var vids = (j.items || []).filter(function (it) { return it && it.media && /^video\//i.test(it.media.mime || "") && it.media.kind !== "file"; });
        vids.forEach(function (it) { if (/^\s*milan\s*reels\s*$/i.test(it.name || "")) it.avatar = "/assets/favicon-192x192.png"; if (feed.querySelector('[data-mr-id="' + String(it.id).replace(/"/g, "") + '"]')) return; var ce = card(it); ce.setAttribute("data-mr-id", it.id); feed.insertBefore(ce, spin); }); if (!window.__mrSaved) { window.__mrSaved = 1; try { localStorage.setItem("milan_reels_cache", JSON.stringify(vids.slice(0, 8))); } catch (e) {} }
        count += vids.length;
        hasMore = !!j.hasMore && j.nextBefore != null;
        if (j.nextBefore != null) before = j.nextBefore;
        if (!vids.length && hasMore && tries < 6) return load(tries + 1);
        spin.style.display = hasMore ? "" : "none";
        if (!count && !hasMore) empty();
      })
      .catch(function (e) {
        loading = false; spin.style.display = "none";
        if (e === 0) return;
        if (!count) empty("Reels could not load. Check your connection and try again.", true);
      });
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) feed.querySelectorAll("video").forEach(function (v) { v.pause(); }); else if (current) current.play().catch(function () {}); });
  load(0);
})();
