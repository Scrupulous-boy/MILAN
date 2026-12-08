// MILAN icons: swaps emoji icons for clean outline SVG icons. The emoji stays in the DOM (visually hidden) so button text and existing handlers are unchanged.
(function () {
  if (window.__milanIcons) return; window.__milanIcons = 1;
  var P = {"home": "<path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z\"/>", "user": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 3.6-7 8-7s8 3 8 7\"/>", "globe": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z\"/>", "bookmark": "<path d=\"M6 3h12v18l-6-4.5L6 21z\"/>", "cloud": "<path d=\"M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9.5z\"/>", "chat": "<path d=\"M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z\"/>", "bell": "<path d=\"M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z\"/><path d=\"M10 20.5a2 2 0 0 0 4 0\"/>", "edit": "<path d=\"M4 20h4L19 9l-4-4L4 16z\"/><path d=\"m14 6 4 4\"/>", "shield": "<path d=\"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z\"/>", "spark": "<path d=\"M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z\"/><path d=\"M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z\"/>", "zap": "<path d=\"M13 2 4 14h7l-1 8 9-12h-7z\"/>", "live": "<circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8\"/>", "music": "<path d=\"M9 18V5l11-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"17\" cy=\"16\" r=\"3\"/>", "send": "<path d=\"M22 2 11 13\"/><path d=\"M22 2 15 22l-4-9-9-4z\"/>", "palette": "<path d=\"M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z\"/><circle cx=\"7.5\" cy=\"11\" r=\".8\"/><circle cx=\"10\" cy=\"7\" r=\".8\"/><circle cx=\"14.5\" cy=\"7\" r=\".8\"/>", "plus": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><path d=\"M12 8v8M8 12h8\"/>", "menu": "<path d=\"M4 7h16M4 12h16M4 17h16\"/>", "compass": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m15.5 8.5-2 5-5 2 2-5z\"/>", "image": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 16-5-5L5 21\"/>", "clip": "<path d=\"M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5\"/>", "smile": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01\"/>", "lock": "<rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 0 1 8 0v4\"/>", "camera": "<path d=\"M4 8h3l2-3h6l2 3h3v12H4z\"/><circle cx=\"12\" cy=\"13.5\" r=\"3.5\"/>", "close": "<path d=\"M6 6l12 12M18 6 6 18\"/>", "refresh": "<path d=\"M20 11a8 8 0 1 0-2.3 5.7\"/><path d=\"M20 4v7h-7\"/>"}, E = {"\ud83c\udfe0": "home", "\ud83d\udc64": "user", "\ud83c\udf0d": "globe", "\ud83c\udf10": "globe", "\ud83d\udd16": "bookmark", "\u2601": "cloud", "\ud83d\udcac": "chat", "\ud83d\udd14": "bell", "\u2699": "edit", "\ud83d\udee1": "shield", "\ud83e\udd16": "spark", "\u26a1": "zap", "\ud83d\udce1": "live", "\ud83c\udfb5": "music", "\u2708": "send", "\ud83c\udfa8": "palette", "\ud83d\udcdd": "plus", "\u2630": "menu", "\ud83e\udd8e": "compass", "\ud83d\uddbc": "image", "\ud83d\udcce": "clip", "\ud83d\ude0a": "smile", "\ud83d\udd12": "lock", "\ud83d\udcf7": "camera", "\u2715": "close", "\u21bb": "refresh"};
  var NS = "http://www.w3.org/2000/svg";
  var RE = /^\s*([\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2190-\u27BF])\uFE0F?\s*/;
  var SEL = "button,a,[role=button],.milan-avatar-upload-icon,.mdp-cam";
  function svg(name) {
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "mi"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    s.innerHTML = P[name]; return s;
  }
  function fix(el) {
    if (!el || el.nodeType !== 1 || el.closest(".post-content,.post-text,.message-text,[contenteditable]")) return;
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (c.classList && c.classList.contains("mi-x")) return;
    var n = el.firstChild;
    while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    if (!n || n.nodeType !== 3) return;
    var m = n.nodeValue.match(RE); if (!m) return;
    var name = E[m[1]]; if (!name || !P[name]) return;
    var hid = document.createElement("span"); hid.className = "mi-x"; hid.setAttribute("aria-hidden", "true"); hid.textContent = m[0];
    n.nodeValue = n.nodeValue.slice(m[0].length);
    el.insertBefore(hid, n); el.insertBefore(svg(name), hid);
    var rest = (el.textContent || "").replace(m[0], "").trim();
    el.classList.add("mi-has", rest ? "mi-txt" : "mi-only");
    if (!rest && !el.getAttribute("aria-label") && el.title) el.setAttribute("aria-label", el.title);
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SEL)) fix(root);
    var l = root.querySelectorAll ? root.querySelectorAll(SEL) : [];
    for (var i = 0; i < l.length; i++) fix(l[i]);
  }
  function omni() {
    var b = document.querySelector("#milanOmniHome button.mohLink");
    if (!b || b.getAttribute("data-si")) return;
    b.setAttribute("data-si", "1");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block;width:20px;height:20px;pointer-events:none"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';
    var s = b.style;
    [["width", "38px"], ["min-width", "38px"], ["max-width", "38px"], ["height", "38px"], ["min-height", "38px"], ["padding", "0"], ["border-radius", "50%"], ["display", "grid"], ["place-items", "center"], ["flex", "none"], ["font-size", "0"], ["line-height", "0"], ["letter-spacing", "0"]].forEach(function (p) { s.setProperty(p[0], p[1], "important"); });
    b.setAttribute("aria-label", "Search"); b.title = "Search";
  }
  function avatarFix() {
    var a = document.getElementById("composerAvatar");
    if (!a) return;
    var s = a.style;
    if (s.getPropertyValue("width") === "44px" && s.getPropertyPriority("width") === "important") return;
    ["width", "height", "min-width", "max-width", "min-height", "max-height"].forEach(function (p) { s.setProperty(p, "44px", "important"); });
    s.setProperty("font-size", "17px", "important"); s.setProperty("flex", "none", "important");
    if (!a.__mav) { a.__mav = 1; new MutationObserver(avatarFix).observe(a, { attributes: true, attributeFilter: ["style"] }); }
  }
  function run() {
    scan(document.body); omni(); avatarFix();
    new MutationObserver(function (recs) {
      omni();
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.target && r.target.nodeType === 1 && r.target.matches && r.target.matches(SEL)) fix(r.target);
        for (var j = 0; j < r.addedNodes.length; j++) scan(r.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) run(); else document.addEventListener("DOMContentLoaded", run);
})();
