// MILAN Music dock: full-screen music page inside the app that shrinks to a mini player, so music keeps playing while you use MILAN.
(function () {
  if (window.MilanMusicDock) return;
  var st = document.createElement("style");
  st.textContent = ".mmx{position:fixed;z-index:2147483000;display:none;background:#07060d}.mmx.open{display:block;top:0;left:0;right:0;bottom:0;width:100vw;height:100vh;height:100dvh}.mmx iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:#07060d}.mmx.mini{display:block;left:8px;right:8px;bottom:calc(72px + env(safe-area-inset-bottom));height:60px;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,.55);border:1px solid rgba(167,139,250,.35)}.mmx.mini iframe{opacity:0;pointer-events:none}.mmx-bar{display:none;position:absolute;top:0;left:0;right:0;bottom:0;align-items:center;gap:8px;padding:0 8px 0 14px;background:linear-gradient(135deg,#1d1633,#0f0b1d);color:#fff;font:600 14px system-ui,-apple-system,sans-serif;cursor:pointer}.mmx.mini .mmx-bar{display:flex}.mmx-t{flex:1;min-width:0}.mmx-t b,.mmx-t small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mmx-t small{font-weight:400;color:#b9b3cf;font-size:12px}.mmx-bar button{flex:none;background:rgba(255,255,255,.1);border:0;color:#fff;width:40px;height:40px;border-radius:50%;font-size:15px;cursor:pointer}html.mmx-lock,html.mmx-lock body{overflow:hidden!important}";
  document.head.appendChild(st);
  var box = null, fr = null, playing = false, title = "";
  function build() {
    box = document.createElement("div"); box.className = "mmx";
    box.innerHTML = '<iframe title="MILAN Music" allow="autoplay" src="/music?embed=1&amp;v=2"></iframe><div class="mmx-bar"><div class="mmx-t"><b>MILAN Music</b><small>Tap to open</small></div><button data-a="toggle" aria-label="Play or pause">&#9654;</button><button data-a="close" aria-label="Close">&#10005;</button></div>';
    document.body.appendChild(box); fr = box.querySelector("iframe");
    box.querySelector(".mmx-bar").addEventListener("click", function (e) {
      var b = e.target.closest("button"), a = b && b.getAttribute("data-a");
      if (a === "toggle") { e.stopPropagation(); fr.contentWindow.postMessage({ mm: "toggle" }, "*"); return; }
      if (a === "close") { e.stopPropagation(); close(); return; }
      open();
    });
  }
  function open() { if (!box) build(); box.className = "mmx open"; document.documentElement.classList.add("mmx-lock"); }
  function minimize() { if (!box) return; document.documentElement.classList.remove("mmx-lock"); if (title) box.className = "mmx mini"; else close(); }
  function close() { if (!box) return; try { fr.contentWindow.postMessage({ mm: "stop" }, "*"); } catch (e) {} box.remove(); box = fr = null; playing = false; title = ""; document.documentElement.classList.remove("mmx-lock"); }
  window.addEventListener("message", function (e) {
    if (!fr || e.source !== fr.contentWindow || !e.data) return;
    if (e.data.mm === "min") minimize();
    if (e.data.mm === "np") {
      playing = !!e.data.playing; title = e.data.title || "";
      var t = box.querySelector(".mmx-t"); t.textContent = ""; var b = document.createElement("b"), s = document.createElement("small");
      b.textContent = title || "MILAN Music"; s.textContent = e.data.artist || "Tap to open"; t.appendChild(b); t.appendChild(s);
      box.querySelector('[data-a="toggle"]').innerHTML = playing ? "&#10074;&#10074;" : "&#9654;";
    }
  });
  window.MilanMusicDock = { open: open, minimize: minimize, close: close };
})();
