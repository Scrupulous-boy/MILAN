// Voice search for the Chameleon browser: tap the mic, speak, and it searches. Uses the browser's own speech recognition; hidden where the browser has none.
(function () {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || window.__chamMic) return; window.__chamMic = 1;
  var SEL = 'input[placeholder="Search or type a web address"]', LKEY = "milan.mic.lang";
  function getLang() { try { var v = localStorage.getItem(LKEY); if (v) return v; } catch (e) {} return /^hi/i.test(navigator.language || "") ? "hi-IN" : "en-IN"; }
  function setLang(v) { try { localStorage.setItem(LKEY, v); } catch (e) {} }
  var st = document.createElement("style");
  st.textContent = ".cmic{flex:none;width:28px;height:28px;margin:0 2px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;display:inline-grid;place-items:center;cursor:pointer;opacity:.85;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:manipulation}.cmic:hover{opacity:1;background:rgba(127,127,127,.15)}.cmic svg{width:16px;height:16px}.cmic.on{color:#f43f5e;background:rgba(244,63,94,.12);opacity:1;animation:cmicp 1.4s ease-in-out infinite}@keyframes cmicp{0%,100%{opacity:1}50%{opacity:.45}}.cmic-t{position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483600;background:rgba(20,16,32,.95);color:#fff;padding:6px 12px;border-radius:999px;font:500 12px system-ui,-apple-system,sans-serif;max-width:86vw;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.3);pointer-events:none}";
  st.textContent += "html:root body .cmic.cmic{width:30px!important;height:30px!important;min-width:30px!important;max-width:30px!important;min-height:0!important;max-height:30px!important;padding:0!important;margin:0 2px!important;border:0!important;border-radius:50%!important;background:transparent!important;box-shadow:none!important;color:#9aa6c2!important;font-size:0!important;line-height:0!important;display:inline-grid!important;place-items:center!important;flex:none!important;transform:none!important}html:root body .cmic.cmic svg{width:17px!important;height:17px!important;stroke-width:1.9}html:root body .cmic.cmic:hover{background:rgba(255,255,255,.08)!important}html:root body .cmic.cmic.on{color:#f43f5e!important;background:rgba(244,63,94,.12)!important}";
  document.head.appendChild(st);
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var tt;
  function toast(m) { var d = document.querySelector(".cmic-t"); if (!d) { d = document.createElement("div"); d.className = "cmic-t"; document.body.appendChild(d); } d.textContent = m; clearTimeout(tt); tt = setTimeout(function () { d.remove(); }, 2600); }
  function untoast() { var d = document.querySelector(".cmic-t"); if (d) d.remove(); }
  function submit(inp) {
    var f = inp.form;
    if (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); return; }
    inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
  }
  var rec = null;
  function listen(inp, btn) {
    if (rec) { rec.cancelled = true; try { rec.abort(); } catch (e) {} return; }
    var r = new SR(); rec = r;
    r.lang = getLang(); r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    var before = inp.value, fin = "", failed = false;
    btn.classList.add("on"); btn.setAttribute("aria-pressed", "true");
    toast(r.lang === "hi-IN" ? "बोलिए… (हिंदी)" : "Listening… (English)");
    r.onresult = function (e) {
      var txt = ""; fin = "";
      for (var k = 0; k < e.results.length; k++) { txt += e.results[k][0].transcript; if (e.results[k].isFinal) fin += e.results[k][0].transcript; }
      inp.value = txt.trim(); inp.dispatchEvent(new Event("input", { bubbles: true }));
    };
    r.onerror = function (e) {
      var k = e && e.error; failed = true;
      if (k === "not-allowed" || k === "service-not-allowed") toast("Microphone is blocked. Allow it for milanlife.in in your browser settings.");
      else if (k === "no-speech") toast("Didn't hear anything. Tap the mic and speak.");
      else if (k === "network") toast("Voice search needs internet.");
      else if (k !== "aborted") toast("Voice search did not work. Please try again.");
    };
    r.onend = function () {
      btn.classList.remove("on"); btn.setAttribute("aria-pressed", "false"); rec = null;
      var q = (fin || inp.value || "").trim();
      if (r.cancelled || failed || !q) { inp.value = before; if (r.cancelled) untoast(); return; }
      if (q !== before.trim()) { inp.value = q; untoast(); setTimeout(function () { submit(inp); }, 150); }
    };
    try { r.start(); } catch (e) { rec = null; btn.classList.remove("on"); toast("Voice search did not work. Please try again."); }
  }
  function attach(inp) {
    if (inp.getAttribute("data-mic")) return; inp.setAttribute("data-mic", "1");
    var b = document.createElement("button"); b.type = "button"; b.className = "cmic"; b.innerHTML = ICON;
    b.setAttribute("aria-label", "Search by voice"); b.title = "Search by voice (hold to switch Hindi / English)";
    var lp = 0, held = false;
    b.addEventListener("pointerdown", function () { held = false; clearTimeout(lp); lp = setTimeout(function () { held = true; var n = getLang() === "hi-IN" ? "en-IN" : "hi-IN"; setLang(n); toast(n === "hi-IN" ? "Voice search: हिंदी" : "Voice search: English"); }, 600); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { b.addEventListener(ev, function () { clearTimeout(lp); }); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (held) { held = false; return; } listen(inp, b); });
    inp.insertAdjacentElement("afterend", b);
  }
  function scan() { [].forEach.call(document.querySelectorAll(SEL), attach); }
  scan();
  var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 300); }).observe(document.documentElement, { childList: true, subtree: true });
})();
