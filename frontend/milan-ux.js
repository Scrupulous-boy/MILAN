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
/* MILAN-UX-2: count the links under each link-group heading, and on pages with three or more groups add a sticky chip bar. */
(function () {
  function run() {
    var main = document.querySelector("main"); if (!main || main.__mux2) return; main.__mux2 = 1;
    var lists = Array.prototype.filter.call(main.querySelectorAll("ul"), function (u) {
      var li = u.children; if (li.length < 2) return false;
      for (var i = 0; i < li.length; i++) { var c = li[i]; if (c.tagName !== "LI" || c.children.length !== 1 || c.children[0].tagName !== "A" || c.textContent.trim() !== c.children[0].textContent.trim()) return false; }
      return true;
    });
    var groups = [];
    lists.forEach(function (u, n) {
      var h = u.previousElementSibling;
      if (!h || !/^H[23]$/.test(h.tagName)) return;
      if (!h.querySelector(".mux-count")) { var b = document.createElement("span"); b.className = "mux-count"; b.textContent = u.children.length + (u.children.length === 1 ? " page" : " pages"); h.appendChild(b); }
      if (!h.id) h.id = "g-" + (h.firstChild && h.firstChild.textContent || "group").trim().toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + "-" + n;
      groups.push(h);
    });
    if (groups.length < 3) return;
    var bar = document.createElement("nav"); bar.className = "mux-chips"; bar.setAttribute("aria-label", "Jump to a section");
    groups.forEach(function (h) {
      var a = document.createElement("a"); a.href = "#" + h.id; a.textContent = (h.firstChild && h.firstChild.textContent || "").trim();
      a.addEventListener("click", function (e) { e.preventDefault(); h.scrollIntoView({ behavior: "smooth", block: "start" }); history.replaceState(null, "", "#" + h.id); });
      bar.appendChild(a);
    });
    groups[0].parentNode.insertBefore(bar, groups[0]);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { Array.prototype.forEach.call(bar.children, function (c) { c.classList.toggle("on", c.getAttribute("href") === "#" + e.target.id); }); } }); }, { rootMargin: "-20% 0px -70% 0px" });
      groups.forEach(function (h) { io.observe(h); });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
/* MILAN-UX-5: on phones the floating sign-up and page buttons appear only after the hero, so they never cover it */
(function(){var r=document.documentElement,h=document.querySelector('main .hero');if(!h){r.classList.add('mux-past');return}
function u(){r.classList.toggle('mux-past',h.getBoundingClientRect().bottom<90)}addEventListener('scroll',u,{passive:true});addEventListener('resize',u);u()})();
