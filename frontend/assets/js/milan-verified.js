/* MILAN Verified: a blue tick on the profile photo of verified members.
   The list comes from the server (/api/verified/dids); the browser cannot grant a tick. */
(function () {
  "use strict";
  if (window.__milanVerified) return; window.__milanVerified = 1;
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12.00,0.60 15.33,3.96 20.06,3.94 20.04,8.67 23.40,12.00 20.04,15.33 20.06,20.06 15.33,20.04 12.00,23.40 8.67,20.04 3.94,20.06 3.96,15.33 0.60,12.00 3.96,8.67 3.94,3.94 8.67,3.96" fill="#1d9bf0" stroke="#1d9bf0" stroke-width="1.3" stroke-linejoin="round"/><path d="M7.7 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>', set = null, timer = 0, VER = null;
  var st = document.createElement("style");
  st.textContent = ".mv-tick{position:absolute;left:0;bottom:0;width:38%;min-width:12px;max-width:22px;aspect-ratio:1/1;z-index:3;pointer-events:none;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))}.mv-tick svg{display:block;width:100%;height:100%}";
  (document.head || document.documentElement).appendChild(st);
  function mark() {
    timer = 0; label(); if (!set) return;
    var imgs = document.querySelectorAll('img[src*="/avatar/did:milan:"]');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i], m = (img.getAttribute("src") || "").match(/\/avatar\/(did:milan:[0-9a-f]{32})/), host = img.parentElement;
      if (!m || !host || img.closest("#mdpAvatar,#myAvatar")) continue;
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
    var own = document.querySelectorAll("#mdpAvatar,#myAvatar");
    for (var j = 0; j < own.length; j++) {
      var hst = own[j].parentElement; if (!hst) continue;
      var t = hst.querySelector(":scope > .mv-own");
      if (!VER) { if (t) t.remove(); continue; }
      if (t) continue;
      if (getComputedStyle(hst).position === "static") hst.style.position = "relative";
      t = document.createElement("span"); t.className = "mv-tick mv-own"; t.title = "MILAN Verified"; t.setAttribute("aria-label", "MILAN Verified"); t.innerHTML = TICK;
      var cam = hst.querySelector(".mdp-cam,.milan-avatar-upload-icon");
      if (cam) {
        var cs = getComputedStyle(cam), cw = cam.offsetWidth;
        if (cs.position === "absolute" && cs.right !== "auto") { t.style.left = cs.right; t.style.bottom = cs.bottom; }
        if (cw >= 14) { t.style.width = cw + "px"; t.style.maxWidth = "none"; }
      }
      hst.appendChild(t);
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
