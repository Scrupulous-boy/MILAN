/* MILAN Reels: Instagram-style actions (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) return;
  var NS = "http://www.w3.org/2000/svg";
  var IC = {
    share: ["M21 3 10 14", "M21 3l-7 18-4-7-7-4z"],
    save: ["M6 3h12v18l-6-4.5L6 21z"],
    more: ["M5 12h.01M12 12h.01M19 12h.01"],
    trash: ["M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"],
    lock: ["M6 11h12v10H6z", "M8 11V7a4 4 0 0 1 8 0v4"],
    globe: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9z"],
    link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
    eyeoff: ["M3 3l18 18", "M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-3 3.5M6.3 7.3C4.2 8.8 3 12 3 12s4 6 9 6c1.5 0 2.8-.5 4-1.2", "M9.9 9.9a3 3 0 0 0 4.2 4.2"]
  };
  var CSS = [
    ".mra-ov{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;opacity:0;transition:opacity .2s}",
    ".mra-ov.in{opacity:1}",
    ".mra-pan{width:100%;max-height:75vh;display:flex;flex-direction:column;background:#141414;color:#fff;border-radius:16px 16px 0 0;transform:translateY(100%);transition:transform .25s ease;padding-bottom:env(safe-area-inset-bottom);font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}",
    ".mra-ov.in .mra-pan{transform:none}",
    ".mra-grab{width:40px;height:4px;border-radius:4px;background:rgba(255,255,255,.3);margin:8px auto 4px;flex:none}",
    ".mra-ttl{text-align:center;font-weight:700;font-size:15px;padding:6px 0 10px;border-bottom:1px solid rgba(255,255,255,.08);flex:none}",
    ".mra-list{flex:1;min-height:140px;overflow-y:auto;padding:8px 14px}",
    ".mra-c{display:flex;gap:10px;padding:8px 0;align-items:flex-start}",
    ".mra-c .mr-av{width:32px;height:32px;font-size:13px}",
    ".mra-cb{flex:1;min-width:0;font-size:14px;line-height:1.35;overflow-wrap:anywhere}",
    ".mra-cb b{font-weight:600;margin-right:6px}",
    ".mra-cb small{display:block;opacity:.55;font-size:12px;margin-top:2px}",
    ".mra-del{background:none;border:0;color:#ff6b81;font-size:12px;padding:4px;cursor:pointer}",
    ".mra-empty{text-align:center;opacity:.6;padding:30px 0;font-size:14px}",
    ".mra-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(255,255,255,.08);flex:none}",
    ".mra-form input{flex:1;min-width:0;background:#222;border:1px solid rgba(255,255,255,.12);border-radius:999px;color:#fff;padding:10px 14px;font:15px system-ui,sans-serif;outline:none}",
    ".mra-form button{background:none;border:0;color:#60a5fa;font:600 15px system-ui,sans-serif;padding:0 6px;cursor:pointer}",
    ".mra-form button:disabled{opacity:.4}",
    ".mra-menu{padding:6px 0 10px}",
    ".mra-mi{display:flex;align-items:center;gap:14px;width:100%;background:none;border:0;color:#fff;font:15px system-ui,sans-serif;padding:14px 20px;text-align:left;cursor:pointer}",
    ".mra-mi:active{background:rgba(255,255,255,.06)}",
    ".mra-mi.red{color:#ff4d67}",
    ".mra-mi svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    ".mr-save.on svg{fill:#fff}",
    ".mr-more svg{stroke-width:3.2!important}",
    ".mra-fol{margin-left:4px;background:none;border:1px solid rgba(255,255,255,.75);color:#fff;border-radius:8px;padding:3px 10px;font:600 13px system-ui,sans-serif;cursor:pointer}",
    ".mra-fol.on{border-color:rgba(255,255,255,.35);opacity:.85}",
    ".mr-text{cursor:pointer}",
    ".mr-text.open{-webkit-line-clamp:unset!important;display:block!important;max-height:40vh;overflow-y:auto}",
    ".mra-prog{position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,.2);z-index:3;pointer-events:none}",
    ".mra-prog i{display:block;height:100%;width:0;background:#fff}",
    ".mra-toast{position:fixed;left:50%;bottom:calc(80px + env(safe-area-inset-bottom));transform:translateX(-50%);background:rgba(30,30,30,.95);color:#fff;padding:10px 16px;border-radius:10px;font:14px system-ui,sans-serif;z-index:70;opacity:0;transition:opacity .2s;pointer-events:none;max-width:86vw;text-align:center}",
    ".mra-toast.in{opacity:1}"
  ].join("");

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function icon(name) {
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    IC[name].forEach(function (d) { var p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); });
    return s;
  }
  function fmt(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n); }
  function avatar(src, name) {
    var a = el("span", "mr-av"), letter = ((name || "M").trim().charAt(0) || "M").toUpperCase();
    if (src) { var im = el("img"); im.alt = ""; im.loading = "lazy"; im.onerror = function () { a.textContent = letter; }; im.src = src; a.appendChild(im); }
    else a.textContent = letter;
    return a;
  }
  function ago(iso) {
    var t = Date.parse(iso); if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return "now";
    var m = s / 60; if (m < 60) return Math.floor(m) + "m";
    var h = m / 60; if (h < 24) return Math.floor(h) + "h";
    var d = h / 24; if (d < 7) return Math.floor(d) + "d";
    return Math.floor(d / 7) + "w";
  }
  function api(method, url, body) {
    var o = { method: method, headers: { Authorization: "Bearer " + TOKEN, Accept: "application/json" }, cache: "no-store" };
    if (body) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) {
      if (r.status === 401) { localStorage.removeItem("milan_token"); location.replace("/"); throw new Error("Please sign in again."); }
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Something went wrong. Try again."); return j; });
    });
  }
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) { toastEl = el("div", "mra-toast"); toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("in");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("in"); }, 2200);
  }
  function getList(k) { try { var a = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function putList(k, a) { try { localStorage.setItem(k, JSON.stringify(a.slice(-500))); } catch (e) {} }
  function sheet(title) {
    var ov = el("div", "mra-ov"), pan = el("div", "mra-pan");
    pan.setAttribute("role", "dialog"); if (title) pan.setAttribute("aria-label", title);
    pan.appendChild(el("div", "mra-grab"));
    if (title) pan.appendChild(el("div", "mra-ttl", title));
    ov.appendChild(pan); document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("in"); });
    function close() { ov.classList.remove("in"); setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 260); }
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    return { pan: pan, close: close };
  }
  function link(id) { return location.origin + "/reels#" + encodeURIComponent(id); }
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var a = el("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select();
      try { document.execCommand("copy"); res(); } catch (e) { rej(e); }
      a.parentNode.removeChild(a);
    });
  }
  function copyLink(id) { copy(link(id)).then(function () { toast("Link copied"); }, function () { toast("Could not copy the link"); }); }
  function share(item) {
    var id = item.getAttribute("data-id"), t = item.querySelector(".mr-text"), txt = t ? t.textContent : "";
    if (navigator.share) navigator.share({ title: "MILAN Reel", text: txt.slice(0, 100), url: link(id) }).catch(function () {});
    else copyLink(id);
  }
  function removeItem(item) { var v = item.querySelector("video"); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } if (item.parentNode) item.parentNode.removeChild(item); }

  function openComments(item, countEl) {
    var id = item.getAttribute("data-id"), base = "/api/posts/" + encodeURIComponent(id) + "/comments";
    var sh = sheet("Comments");
    var list = el("div", "mra-list"); list.appendChild(el("div", "mra-empty", "Loading..."));
    var form = el("form", "mra-form"), inp = el("input"), btn = el("button", null, "Post");
    inp.placeholder = "Add a comment..."; inp.maxLength = 1000; inp.setAttribute("enterkeyhint", "send"); btn.type = "submit"; btn.disabled = true;
    inp.oninput = function () { btn.disabled = !inp.value.trim(); };
    form.appendChild(inp); form.appendChild(btn); sh.pan.appendChild(list); sh.pan.appendChild(form);
    function setCount(n) { if (countEl && typeof n === "number") countEl.textContent = fmt(n); }
    function emptyMsg() { if (!list.querySelector(".mra-c")) list.appendChild(el("div", "mra-empty", "No comments yet. Start the conversation.")); }
    function row(c) {
      var r = el("div", "mra-c"); r.appendChild(avatar(c.avatar, c.name));
      var b = el("div", "mra-cb"); b.appendChild(el("b", null, c.name || "MILAN user")); b.appendChild(document.createTextNode(c.text || "")); b.appendChild(el("small", null, ago(c.createdAt)));
      r.appendChild(b);
      if (c.canDelete) {
        var d = el("button", "mra-del", "Delete"); d.type = "button";
        d.onclick = function () {
          if (!confirm("Delete this comment?")) return;
          d.disabled = true;
          api("DELETE", base + "/" + encodeURIComponent(c.id)).then(function (j) { r.parentNode.removeChild(r); setCount(j.comments); emptyMsg(); })
            .catch(function (e) { d.disabled = false; toast(e.message); });
        };
        r.appendChild(d);
      }
      return r;
    }
    api("GET", base).then(function (j) {
      list.textContent = "";
      var it = j.items || [];
      it.forEach(function (c) { list.appendChild(row(c)); });
      emptyMsg(); setCount(it.length);
    }).catch(function (e) { list.textContent = ""; list.appendChild(el("div", "mra-empty", e.message)); });
    form.onsubmit = function (e) {
      e.preventDefault();
      var t = inp.value.trim(); if (!t) return;
      btn.disabled = true; inp.disabled = true;
      api("POST", base, { text: t }).then(function (j) {
        var em = list.querySelector(".mra-empty"); if (em) em.parentNode.removeChild(em);
        list.appendChild(row(j.comment)); list.scrollTop = list.scrollHeight; inp.value = ""; setCount(j.comments);
      }).catch(function (er) { toast(er.message); })
        .then(function () { inp.disabled = false; btn.disabled = !inp.value.trim(); inp.focus(); });
    };
  }

  function openMore(item) {
    var id = item.getAttribute("data-id"), mine = item.getAttribute("data-mine") === "1", mode = item.getAttribute("data-mode") || "public";
    var sh = sheet(null), m = el("div", "mra-menu");
    function mi(ic, label, fn, red) {
      var b = el("button", "mra-mi" + (red ? " red" : "")); b.type = "button";
      b.appendChild(icon(ic)); b.appendChild(el("span", null, label));
      b.onclick = function () { sh.close(); fn(); };
      m.appendChild(b);
    }
    mi("link", "Copy link", function () { copyLink(id); });
    mi("share", "Share to...", function () { share(item); });
    if (mine) {
      if (mode === "public") mi("lock", "Make private (Only me)", function () { vis("private"); });
      else mi("globe", "Make public", function () { vis("public"); });
      mi("trash", "Delete reel", function () {
        if (!confirm("Delete this reel? This cannot be undone.")) return;
        api("DELETE", "/api/posts/" + encodeURIComponent(id)).then(function () { removeItem(item); toast("Reel deleted"); }).catch(function (e) { toast(e.message); });
      }, true);
    } else {
      mi("eyeoff", "Not interested", function () {
        var h = getList("milan_hidden_reels"); if (h.indexOf(id) < 0) h.push(id); putList("milan_hidden_reels", h);
        removeItem(item); toast("This reel is hidden");
      });
    }
    sh.pan.appendChild(m);
    function vis(to) {
      api("PUT", "/api/posts/" + encodeURIComponent(id) + "/visibility", { accessMode: to }).then(function () {
        item.setAttribute("data-mode", to);
        toast(to === "public" ? "Your reel is public" : "Only you can see this reel now");
      }).catch(function (e) { toast(e.message); });
    }
  }

  var fState = {}, fBtns = {};
  function followState(did) {
    if (!fState[did]) fState[did] = api("GET", "/api/follow/stats?did=" + encodeURIComponent(did)).catch(function () { delete fState[did]; return null; });
    return fState[did];
  }
  function addFollow(item) {
    var did = item.getAttribute("data-did");
    if (!did || item.getAttribute("data-mine") === "1") return;
    var who = item.querySelector(".mr-who"); if (!who) return;
    followState(did).then(function (s) {
      if (!s || s.self || !item.parentNode) return;
      var b = el("button", "mra-fol"); b.type = "button";
      (fBtns[did] = fBtns[did] || []).push(b);
      function paintAll() { fBtns[did].forEach(function (x) { x.textContent = s.iFollow ? "Following" : "Follow"; x.classList.toggle("on", !!s.iFollow); }); }
      paintAll();
      b.onclick = function (e) {
        e.stopPropagation();
        if (b.disabled) return;
        b.disabled = true;
        var p = s.iFollow ? api("DELETE", "/api/follow/" + encodeURIComponent(did)) : api("POST", "/api/follow", { did: did });
        p.then(function (j) { s.iFollow = !!j.iFollow; paintAll(); }).catch(function (er) { toast(er.message); }).then(function () { b.disabled = false; });
      };
      who.appendChild(b);
    });
  }

  var hidden = getList("milan_hidden_reels"), deep = decodeURIComponent((location.hash || "").slice(1)), deepDone = false;
  function enhance(item) {
    if (item.__mra) return; item.__mra = 1;
    var id = item.getAttribute("data-id"); if (!id) return;
    if (hidden.indexOf(id) > -1) { removeItem(item); return; }
    var side = item.querySelector(".mr-side");
    if (side) {
      var cb = side.querySelector("button[aria-label=Comments]");
      if (cb) cb.onclick = function () { openComments(item, cb.nextElementSibling); };
      var act = function (ic, label, cls) {
        var a = el("div", "mr-act"), b = el("button", "mr-ib" + (cls ? " " + cls : "")); b.type = "button"; b.setAttribute("aria-label", label);
        b.appendChild(icon(ic)); a.appendChild(b); side.appendChild(a); return b;
      };
      act("share", "Share").onclick = function () { share(item); };
      var sv = act("save", "Save", "mr-save");
      var saved = getList("milan_saved_reels");
      sv.classList.toggle("on", saved.indexOf(id) > -1);
      sv.onclick = function () {
        var L = getList("milan_saved_reels"), i = L.indexOf(id);
        if (i > -1) { L.splice(i, 1); toast("Removed from saved"); } else { L.push(id); toast("Saved"); }
        putList("milan_saved_reels", L); sv.classList.toggle("on", i < 0);
      };
      act("more", "More options", "mr-more").onclick = function () { openMore(item); };
    }
    var t = item.querySelector(".mr-text");
    if (t) t.addEventListener("click", function (e) { e.stopPropagation(); t.classList.toggle("open"); });
    var v = item.querySelector("video");
    if (v) {
      var pr = el("div", "mra-prog"), fill = el("i"); pr.appendChild(fill); item.appendChild(pr);
      v.addEventListener("timeupdate", function () { if (v.duration > 0) fill.style.width = Math.min(100, v.currentTime / v.duration * 100) + "%"; });
    }
    addFollow(item);
    if (!deepDone && deep && deep === id) { deepDone = true; setTimeout(function () { item.scrollIntoView({ block: "start" }); }, 150); }
  }
  var feed = document.querySelector("#mr .mr-feed");
  if (!feed) return;
  var st = el("style"); st.textContent = CSS; document.head.appendChild(st);
  function scan() { Array.prototype.forEach.call(feed.querySelectorAll(".mr-item[data-id]"), enhance); }
  new MutationObserver(scan).observe(feed, { childList: true });
  scan();
})();

/* MILAN Reels: autoplay guard + red like (2026-12-11) */
(function () {
  "use strict";
  var feed = document.querySelector("#mr .mr-feed");
  if (!feed) return;
  var st = document.createElement("style");
  st.textContent =
    "#mr .mr-like.on svg{fill:#ff3040!important;stroke:#ff3040!important}" +
    "#mr .mr-save.on svg{fill:#fff!important}" +
    "#mr .mr-burst svg{fill:#ff3040!important;stroke:#ff3040!important}" +
    "#mr .mr-like.pop{animation:mraPop .35s ease}" +
    "@keyframes mraPop{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}";
  document.head.appendChild(st);

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#mr .mr-like");
    if (!b) return;
    setTimeout(function () { if (b.classList.contains("on")) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); } }, 0);
  });
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var t = m.target;
      if (t.classList && t.classList.contains("mr-burst") && t.classList.contains("go")) {
        var lb = t.parentNode && t.parentNode.querySelector(".mr-like");
        if (lb) setTimeout(function () { lb.classList.remove("pop"); void lb.offsetWidth; lb.classList.add("pop"); }, 60);
      }
    });
  }).observe(feed, { subtree: true, attributes: true, attributeFilter: ["class"] });

  function current() {
    var r = feed.getBoundingClientRect(), mid = r.top + r.height / 2, best = null;
    Array.prototype.forEach.call(feed.querySelectorAll(".mr-item[data-id]"), function (it) {
      var b = it.getBoundingClientRect();
      if (b.top <= mid && b.bottom >= mid) best = it;
    });
    return best;
  }
  function tick() {
    if (document.hidden) return;
    var it = current();
    Array.prototype.forEach.call(feed.querySelectorAll(".mr-item[data-id] video"), function (v) {
      if ((!it || !it.contains(v)) && !v.paused) v.pause();
    });
    if (!it) return;
    var v = it.querySelector("video"), userPaused = it.querySelector(".mr-pause.show");
    if (!v || !v.paused || userPaused) return;
    var p = v.play();
    if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
  }
  setInterval(tick, 700);
  feed.addEventListener("scroll", function () { clearTimeout(feed.__mraT); feed.__mraT = setTimeout(tick, 120); }, { passive: true });
  document.addEventListener("loadeddata", function (e) { if (e.target && e.target.tagName === "VIDEO") tick(); }, true);
  tick();
})();

/* MILAN Reels: saved reels kept in the user's DWN (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) return;
  var feed = document.querySelector("#mr .mr-feed");
  if (!feed) return;
  var saved = null, busy = {};
  function hdr() { return { Authorization: "Bearer " + TOKEN, Accept: "application/json" }; }
  function paint() {
    if (!saved) return;
    Array.prototype.forEach.call(feed.querySelectorAll(".mr-item[data-id]"), function (it) {
      var b = it.querySelector(".mr-save"); if (b) b.classList.toggle("on", saved.indexOf(it.getAttribute("data-id")) > -1);
    });
  }
  function note(msg) {
    var t = document.querySelector(".mra-toast");
    if (!t) { t = document.createElement("div"); t.className = "mra-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("in");
    clearTimeout(note.t); note.t = setTimeout(function () { t.classList.remove("in"); }, 2200);
  }
  function toggle(id) {
    return fetch("/api/posts/" + encodeURIComponent(id) + "/save", { method: "POST", headers: hdr() })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Could not save. Try again."); return j; }); });
  }
  fetch("/api/saved", { headers: hdr(), cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || !Array.isArray(j.ids)) return;
      saved = j.ids.slice();
      var local = [];
      try { local = JSON.parse(localStorage.getItem("milan_saved_reels") || "[]"); } catch (e) {}
      var todo = (Array.isArray(local) ? local : []).filter(function (x) { return saved.indexOf(x) < 0; });
      var chain = Promise.resolve();
      todo.forEach(function (id) {
        chain = chain.then(function () { return toggle(id).then(function (x) { if (x && x.saved && saved.indexOf(id) < 0) saved.push(id); }).catch(function () {}); });
      });
      chain.then(function () { try { localStorage.removeItem("milan_saved_reels"); } catch (e) {} paint(); });
      paint();
    }).catch(function () {});

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#mr .mr-save");
    if (!b || !saved) return;
    e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault();
    var it = b.closest(".mr-item"), id = it && it.getAttribute("data-id");
    if (!id || busy[id]) return;
    busy[id] = 1;
    var was = saved.indexOf(id) > -1;
    b.classList.toggle("on", !was);
    toggle(id).then(function (j) {
      var i = saved.indexOf(id);
      if (j.saved && i < 0) saved.push(id);
      if (!j.saved && i > -1) saved.splice(i, 1);
      b.classList.toggle("on", !!j.saved);
      note(j.saved ? "Saved" : "Removed from saved");
    }).catch(function (er) { b.classList.toggle("on", was); note(er.message); })
      .then(function () { delete busy[id]; });
  }, true);
  new MutationObserver(paint).observe(feed, { childList: true });
})();
