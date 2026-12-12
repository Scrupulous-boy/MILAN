/* MILAN mobile tab bar: same look as the Reels bar (2026-12-11) */
(function () {
  if (window.__milanTabbar) return; window.__milanTabbar = 1;
  var NS = "http://www.w3.org/2000/svg";
  var D = {
    home: ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"],
    reels: ["M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z", "M3 8.5h18M8.5 3l2.5 5.5M14 3l2.5 5.5", "M10.5 12.2v5.1l4.3-2.55z"],
    chat: ["M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"],
    search: ["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "m20 20-3.6-3.6"]
  };
  var TABS = [["home", "Home"], ["reels", "Reels"], ["chat", "Messages"], ["search", "Search"], ["profile", "Profile"]];
  var CSS = "#milanTabbar{display:none}" +
    "@media (max-width:900px){" +
    "#milanTabbar{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:grid;grid-template-columns:repeat(5,1fr);align-items:center;height:calc(56px + env(safe-area-inset-bottom));padding:0 8px env(safe-area-inset-bottom);background:#000;border-top:1px solid rgba(255,255,255,.1)}" +
    "#milanTabbar button{appearance:none;-webkit-appearance:none;background:none!important;border:0;margin:0;padding:0;width:auto;height:56px;display:grid;place-items:center;color:#fff!important;opacity:.72;box-shadow:none!important;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,opacity .15s ease}" +
    "#milanTabbar button.on{opacity:1}" +
    "#milanTabbar button:active{transform:scale(.88)}" +
    "#milanTabbar svg{width:24px!important;height:24px!important;margin:0!important;fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;stroke-linecap:round;stroke-linejoin:round}" +
    "#milanTabbar button.on svg{stroke-width:2.2!important}" +
    ".mtb-av{width:26px;height:26px;border-radius:50%;overflow:hidden;display:grid;place-items:center;font:600 12px/1 system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);box-shadow:0 0 0 1.5px rgba(255,255,255,.3)}" +
    ".mtb-av img{width:100%;height:100%;object-fit:cover;display:block}" +
    "#milanTabbar button.on .mtb-av{box-shadow:0 0 0 2px #fff}" +
    "body.has-mtb{padding-bottom:calc(64px + env(safe-area-inset-bottom))!important}" +
    "}";
  function icon(name) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    D[name].forEach(function (d) { var p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); });
    return s;
  }
  function navBtn(re) {
    return Array.prototype.find.call(document.querySelectorAll(".nav button, .milan-drawer-nav button"), function (b) { return re.test(b.textContent || ""); });
  }
  function setActive(b) {
    var all = document.querySelectorAll("#milanTabbar button");
    for (var i = 0; i !== all.length; i++) all[i].classList.toggle("on", all[i] === b);
  }
  function act(t, b) {
    if (t === "home") { var h = navBtn(/Home Feed/i); if (h) h.click(); window.scrollTo({ top: 0, behavior: "smooth" }); setActive(b); }
    else if (t === "reels") { location.href = "/reels"; }
    else if (t === "chat") { var m = document.getElementById("messagesNavBtn"); if (m) m.click(); else location.href = "/chat/"; }
    else if (t === "search") {
      var s = document.querySelector("#milanOmniHome button.mohLink"); if (s) { s.click(); return; }
      var inp = document.querySelector(".search input, input[type=search]"); if (inp) { inp.scrollIntoView({ block: "center" }); inp.focus(); }
    }
    else if (t === "profile") { var p = navBtn(/My Posts/i); if (p) p.click(); window.scrollTo({ top: 0, behavior: "smooth" }); setActive(b); }
  }
  function avUrl() {
    var a = document.getElementById("myAvatar"), im = a && a.querySelector("img");
    if (im && im.src) return im.src;
    if (a) { var m = (getComputedStyle(a).backgroundImage || "").match(/url\(["']?(.*?)["']?\)/); if (m && m[1]) return m[1]; }
    try { if (typeof window.milanAvatarUrl === "function") return window.milanAvatarUrl(); } catch (e) {}
    return "";
  }
  var lastSrc = null;
  function syncAv() {
    var t = document.getElementById("mtbAv"); if (!t) return;
    var a = document.getElementById("myAvatar");
    var letter = (((a && a.textContent) || "M").trim().charAt(0) || "M").toUpperCase();
    var src = avUrl();
    if (src === lastSrc) return;
    lastSrc = src;
    if (!t.querySelector("img")) t.textContent = letter;
    if (!src) return;
    var im = document.createElement("img"); im.alt = ""; im.decoding = "async";
    im.onload = function () { if (lastSrc !== src) return; t.textContent = ""; t.appendChild(im); try { localStorage.setItem("milan_av_url", src); } catch (e) {} };
    im.onerror = function () { if (lastSrc === src && !t.querySelector("img")) t.textContent = letter; };
    im.src = src;
  }
  function build() {
    if (document.getElementById("milanTabbar")) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var n = document.createElement("nav"); n.id = "milanTabbar"; n.setAttribute("aria-label", "Main");
    TABS.forEach(function (tab, i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("data-t", tab[0]); b.setAttribute("aria-label", tab[1]);
      if (i === 0) b.className = "on";
      if (tab[0] === "profile") { var av = document.createElement("span"); av.className = "mtb-av"; av.id = "mtbAv"; av.textContent = "M"; b.appendChild(av); }
      else b.appendChild(icon(tab[0]));
      n.appendChild(b);
    });
    document.body.appendChild(n); document.body.classList.add("has-mtb");
    n.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) act(b.getAttribute("data-t"), b); });
    syncAv(); setTimeout(syncAv, 1200); setTimeout(syncAv, 4000);
    var my = document.getElementById("myAvatar");
    if (my) new MutationObserver(syncAv).observe(my, { childList: true, subtree: true, characterData: true, attributes: true });
    addEventListener("storage", function (e) { if (e.key === "milan_avatar_v") syncAv(); });
  }
  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
