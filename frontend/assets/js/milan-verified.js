/* MILAN Verified: a blue tick on the profile photo of verified members.
   The list comes from the server (/api/verified/dids); the browser cannot grant a tick. */
(function () {
  "use strict";
  if (window.__milanVerified) return; window.__milanVerified = 1;
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"/><path fill="#fff" d="M10.54 16.2 6.8 12.46l1.41-1.41 2.26 2.25 5.25-5.79 1.48 1.35z"/></svg>', set = null, timer = 0, VER = null;
  var st = document.createElement("style");
  st.textContent = ".mv-tick{position:absolute;right:0;bottom:0;width:38%;min-width:12px;max-width:22px;aspect-ratio:1/1;z-index:3;pointer-events:none;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))}.mv-tick svg{display:block;width:100%;height:100%}";
  (document.head || document.documentElement).appendChild(st);
  function mark() {
    timer = 0; label(); if (!set) return;
    var imgs = document.querySelectorAll('img[src*="/avatar/did:milan:"]');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i], m = (img.getAttribute("src") || "").match(/\/avatar\/(did:milan:[0-9a-f]{32})/), host = img.parentElement;
      if (!m || !host) continue;
      var has = host.querySelector(":scope > .mv-tick");
      if (!set.has(m[1])) { if (has) has.remove(); continue; }
      if (has) continue;
      var a = img.getBoundingClientRect(), b = host.getBoundingClientRect();
      if (a.width < 8 || b.width > a.width * 1.6 || b.height > a.height * 1.6) continue;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      var s = document.createElement("span"); s.className = "mv-tick"; s.title = "MILAN Verified"; s.setAttribute("aria-label", "MILAN Verified"); s.innerHTML = TICK; host.appendChild(s);
    }
  }
  /* menu name follows the membership: MILAN Verified while active, MILAN Verification otherwise */
  function label() {
    if (VER === null) return;
    var txt = VER ? "MILAN Verified" : "MILAN Verification";
    var els = document.querySelectorAll('[onclick*="/verified"],a[href="/verified"],a[href^="/verified?"],a[href="/verified.html"]');
    for (var i = 0; i < els.length; i++) {
      var w = document.createTreeWalker(els[i], NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        if (/MILAN Verif(?:ied|ication)/.test(n.nodeValue) && n.nodeValue.indexOf(txt) < 0) n.nodeValue = n.nodeValue.replace(/MILAN Verif(?:ied|ication)/, txt);
      }
    }
  }
  function status() {
    var tok = ""; try { tok = localStorage.getItem("milan_token") || ""; } catch (e) {}
    if (!tok) { VER = false; label(); return; }
    fetch("/api/verified/status", { headers: { Authorization: "Bearer " + tok }, cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) { VER = !!(d && d.verified); label(); })
      .catch(function () {});
  }
  function soon() { if (!timer) timer = setTimeout(mark, 150); }
  function load() { fetch("/api/verified/dids", { cache: "default" }).then(function (r) { return r.ok ? r.json() : { dids: [] }; }).then(function (j) { set = new Set(j.dids || []); mark(); }).catch(function () {}); }
  load(); status(); setInterval(function () { load(); status(); }, 5 * 60 * 1000);
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  window.addEventListener("load", soon);
})();
