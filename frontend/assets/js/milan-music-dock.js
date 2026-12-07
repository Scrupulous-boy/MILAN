/* MILAN Music dock (v2). Music opens on top of MILAN's home page and keeps playing in a small floating player
   when you go back Home (MILAN logo or the phone's back button). Uses MILAN's existing music page in a same-site frame. */
(function () {
  "use strict";
  if (window.__mmDock) return; window.__mmDock = 1;
  var ORIGIN = location.origin, inFrame = true, MUSIC = /^\/music(\.html)?\/?$/;
  try { inFrame = window.top !== window.self; } catch (e) {}
  if (MUSIC.test(location.pathname)) noSideScroll();
  if (inFrame) { if (window.name === "mmDock") embed(); return; }
  if (MUSIC.test(location.pathname)) return;
  host();

  function noSideScroll() {
    var s = document.createElement("style"); s.id = "mm-noside";
    s.textContent = "html:root:root:root:root,html:root body:not(#mmw){width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;background-color:#07040f!important}" +
      "html,body{overflow-x:hidden!important;overflow-x:clip!important;max-width:100%!important;overscroll-behavior-x:none}" +
      "html{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}";
    (document.head || document.documentElement).appendChild(s);
  }

  function embed() {
    try { var rs = history.replaceState.bind(history); history.pushState = function (s, t, u) { return rs(s, t, u); }; } catch (e) {}
    var st = document.createElement("style");
    st.textContent = "html.mm-mini,html.mm-mini body{overflow:hidden!important}" +
      "html.mm-mini #ytwrap{display:block!important;position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;margin:0!important;transform:none!important;z-index:2147483647!important;background:#000!important;visibility:visible!important;opacity:1!important;border-radius:0!important}" +
      "html.mm-mini #ytwrap iframe{position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important}" +
      "html.mm-mini.mm-thumb #ytwrap{display:none!important}" +
      "html.mm-mini.mm-thumb #thumb{display:block!important;position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;object-fit:cover;margin:0!important;border-radius:0!important;z-index:2147483647!important}";
    (document.head || document.documentElement).appendChild(st);
    var miniOn = false, last = "";
    function post(m) { try { window.parent.postMessage(m, ORIGIN); } catch (e) {} }
    function applyMini() {
      var h = document.documentElement, w = document.getElementById("ytwrap");
      h.classList.toggle("mm-mini", miniOn);
      h.classList.toggle("mm-thumb", miniOn && (!w || w.style.display === "none") && !!document.getElementById("thumb"));
    }
    window.addEventListener("message", function (e) {
      if (e.origin !== ORIGIN || !e.data || !e.data.mm) return;
      if (e.data.mm === "mini" || e.data.mm === "full") { miniOn = e.data.mm === "mini"; applyMini(); }
      else if (e.data.mm === "toggle") { var b = document.getElementById("playBtn"); if (b) b.click(); }
    });
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null; if (!a) return;
      var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
      if (!/^https?:$/.test(u.protocol) || (u.origin === ORIGIN && MUSIC.test(u.pathname))) return;
      e.preventDefault(); e.stopPropagation();
      if (u.origin !== ORIGIN) window.open(u.href, "_blank", "noopener"); else post({ mm: "go", href: u.href });
    }, true);
    setInterval(function () {
      if (miniOn) applyMini();
      var t = document.getElementById("npTitle"), b = document.getElementById("playBtn");
      var m = { mm: "np", title: t ? (t.textContent || "").trim() : "", playing: !!b && /\u23F8/.test(b.textContent || "") };
      var k = m.title + "|" + m.playing; if (k !== last) { last = k; post(m); }
    }, 1000);
    post({ mm: "ready" });
  }

  function host() {
    var root = null, frame = null, titleEl = null, playEl = null, mode = "closed", pushed = false, pos = null, loads = 0;
    function send(m) { try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(m, ORIGIN); } catch (e) {} }
    function push() { try { history.pushState({ mmDock: 1 }, ""); pushed = true; } catch (e) {} }
    function build() {
      var s = document.createElement("style"); s.id = "mmd-css";
      s.textContent = ".mmd{position:fixed;z-index:2147483000;display:none;font-family:inherit}" +
        ".mmd.full{display:flex;flex-direction:column;left:0;top:0;right:0;bottom:0;width:100vw;height:100vh;height:100dvh;background:#07040f}" +
        "html.mmd-open,html.mmd-open body{background:#07040f!important}html.mmd-open body > *:not(.mmd){visibility:hidden!important}" +
        ".mmd.mini{display:flex;flex-direction:column;left:10px;right:10px;width:auto;bottom:calc(76px + env(safe-area-inset-bottom,0px));border-radius:18px;overflow:hidden;background:rgba(16,10,36,.94);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:0 14px 40px rgba(0,0,0,.55);border:1px solid rgba(167,139,250,.3)}" +
        ".mmd-view{position:relative;flex:1;min-height:0;background:#000}.mmd.mini .mmd-view{position:absolute;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;overflow:hidden}" +
        ".mmd-view iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#000}" +
        ".mmd-tap{display:none}.mmd.mini .mmd-tap{display:block;position:absolute;left:0;top:0;right:0;bottom:0;z-index:2;cursor:pointer}" +
        ".mmd-bar{display:none}.mmd.mini .mmd-bar{display:flex;align-items:center;gap:8px;height:62px;padding:0 10px 0 11px;background:transparent;color:#f0e6ff;touch-action:none;cursor:pointer}.mmd-ic{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#7c3aed,#c026d3);color:#fff;font-size:18px;box-shadow:0 6px 16px rgba(168,85,247,.45)}" +
        ".mmd-t{flex:1;min-width:0;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}" +
        ".mmd-b{background:rgba(255,255,255,.08);border:0;color:#f0e6ff;font-size:16px;width:40px;height:40px;border-radius:12px;cursor:pointer;flex:none}";
      document.head.appendChild(s);
      root = document.createElement("div"); root.className = "mmd"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "MILAN Music");
      root.innerHTML = '<div class="mmd-view"><div class="mmd-tap" data-a="expand" aria-label="Open music"></div></div>' +
        '<div class="mmd-bar"><span class="mmd-ic" data-a="expand">\u266B</span><span class="mmd-t" data-a="expand">MILAN Music</span><button type="button" class="mmd-b" data-a="toggle" aria-label="Play or pause">\u25B6</button><button type="button" class="mmd-b" data-a="expand" aria-label="Open music">\u2922</button><button type="button" class="mmd-b" data-a="close" aria-label="Stop music">\u2715</button></div>';
      document.body.appendChild(root);
      titleEl = root.querySelector(".mmd-t"); playEl = root.querySelector('[data-a="toggle"]');
      var bar = root.querySelector(".mmd-bar"), drag = null, moved = false;
      root.addEventListener("pointerdown", function () { moved = false; }, true);
      bar.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; var r = root.getBoundingClientRect();
        drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY }; try { bar.setPointerCapture(e.pointerId); } catch (x) {} });
      bar.addEventListener("pointermove", function (e) { if (!drag) return;
        if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 5) moved = true; if (!moved) return;
        var w = root.offsetWidth, h = root.offsetHeight;
        pos = { x: Math.max(4, Math.min(window.innerWidth - w - 4, e.clientX - drag.dx)), y: Math.max(4, Math.min(window.innerHeight - h - 4, e.clientY - drag.dy)) };
        root.style.left = pos.x + "px"; root.style.top = pos.y + "px"; root.style.right = "auto"; root.style.bottom = "auto"; });
      ["pointerup", "pointercancel"].forEach(function (n) { bar.addEventListener(n, function () { drag = null; }); });
      root.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (!b || moved) return; var a = b.getAttribute("data-a");
        if (a === "close") close(); else if (a === "expand") full(); else if (a === "toggle") send({ mm: "toggle" }); });
    }
    function ensureFrame() {
      if (frame) return; loads = 0;
      frame = document.createElement("iframe"); frame.name = "mmDock"; frame.title = "MILAN Music";
      frame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
      frame.addEventListener("load", function () { loads++; if (loads > 1 && mode === "full") push(); });
      frame.src = "/music"; root.querySelector(".mmd-view").appendChild(frame);
    }
    function lock(on) { document.documentElement.style.overflow = on ? "hidden" : ""; }
    function full() {
      if (!root) build(); ensureFrame(); mode = "full"; root.className = "mmd full"; document.documentElement.classList.add("mmd-open"); root.removeAttribute("style"); lock(true); send({ mm: "full" });
      if (!pushed) push();
    }
    function mini() {
      if (!root || !frame) return; mode = "mini"; root.className = "mmd mini"; document.documentElement.classList.remove("mmd-open"); lock(false); send({ mm: "mini" });
      if (pos) { root.style.left = pos.x + "px"; root.style.top = pos.y + "px"; root.style.right = "auto"; root.style.bottom = "auto"; }
    }
    function close() {
      mode = "closed";
      document.documentElement.classList.remove("mmd-open");
      if (frame) { try { frame.src = "about:blank"; } catch (e) {} frame.parentNode.removeChild(frame); frame = null; }
      if (root) { root.className = "mmd"; root.removeAttribute("style"); } lock(false);
    }
    window.addEventListener("popstate", function () { var was = pushed; pushed = false; if (was && mode === "full") mini(); });
    window.addEventListener("message", function (e) {
      if (!frame || e.source !== frame.contentWindow || e.origin !== ORIGIN || !e.data || !e.data.mm) return;
      var d = e.data;
      if (d.mm === "ready") send({ mm: mode === "mini" ? "mini" : "full" });
      else if (d.mm === "np") { titleEl.textContent = d.title || "MILAN Music"; playEl.textContent = d.playing ? "\u275A\u275A" : "\u25B6"; }
      else if (d.mm === "go") { var u; try { u = new URL(d.href); } catch (x) { return; } if (u.origin !== ORIGIN) return;
        if (/^\/(app(\.html)?)?\/?$/.test(u.pathname) && !u.hash) mini(); else location.href = u.href; }
    });
    window.MilanMusicDock = { open: function () { try { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); } catch (e) {} full(); return true; }, mini: mini, close: close };
  }
})();
