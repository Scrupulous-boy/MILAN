/* MILAN-UX: page up / page down buttons on every MILAN page. Tap: one screen up or down. Hold: jump to the top or the bottom. */
(function () {
  if (window.__milanUx) return; window.__milanUx = 1;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function go(top) { window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" }); }
  function mk(dir, label, path) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "mux-btn mux-" + dir; b.setAttribute("aria-label", label); b.title = label + " (hold to jump to the " + (dir === "up" ? "top" : "end") + ")";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var held = false, t = null;
    function clear() { if (t) { clearTimeout(t); t = null; } }
    b.addEventListener("pointerdown", function () { held = false; clear(); t = setTimeout(function () { held = true; go(dir === "up" ? 0 : document.documentElement.scrollHeight); }, 450); });
    b.addEventListener("pointerup", clear); b.addEventListener("pointerleave", clear); b.addEventListener("pointercancel", clear);
    b.addEventListener("click", function () {
      if (held) { held = false; return; }
      window.scrollBy({ top: (dir === "up" ? -1 : 1) * Math.round(window.innerHeight * 0.85), behavior: reduce ? "auto" : "smooth" });
    });
    return b;
  }
  function init() {
    var w = document.createElement("div"); w.className = "mux-nav";
    var up = mk("up", "Page up", "M6 15l6-6 6 6"), dn = mk("down", "Page down", "M6 9l6 6 6-6");
    w.appendChild(up); w.appendChild(dn); document.body.appendChild(w);
    function upd() {
      var y = window.scrollY || document.documentElement.scrollTop, max = document.documentElement.scrollHeight - window.innerHeight;
      w.classList.toggle("mux-show", max > 200);
      up.classList.toggle("mux-off", y < 40); dn.classList.toggle("mux-off", y > max - 40);
    }
    window.addEventListener("scroll", upd, { passive: true }); window.addEventListener("resize", upd); upd();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
