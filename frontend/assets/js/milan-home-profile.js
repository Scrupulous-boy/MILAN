/* MILAN home: Instagram-style profile view, MILAN Premium banner, premium-only composer tools (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) return;
  var H = { Authorization: "Bearer " + TOKEN, Accept: "application/json" };
  var VER = null, onVerFns = [];
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function api(u) { return fetch(u, { headers: H, cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function svg(inner, size) { return '\x3csvg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '\x3c/svg>'; }
  var IC = {
    grid: svg('\x3crect x="3" y="3" width="18" height="18" rx="2"/>\x3cpath d="M9 3v18M15 3v18M3 9h18M3 15h18"/>'),
    reel: svg('\x3crect x="3" y="3" width="18" height="18" rx="4"/>\x3cpath d="M3 8h18M8 3l3 5M14 3l3 5"/>\x3cpath d="M10 11.5v5l4.5-2.5z" fill="currentColor"/>'),
    feed: svg('\x3cpath d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>'),
    plus: svg('\x3cpath d="M12 5v14M5 12h14"/>', 20),
    play: svg('\x3cpath d="M8 5v14l11-7z" fill="currentColor"/>', 18),
    star: '\x3csvg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">\x3cpath d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>\x3c/svg>',
    tick: '\x3csvg width="16" height="16" viewBox="0 0 24 24" aria-label="Verified">\x3ccircle cx="12" cy="12" r="11" fill="#2563eb"/>\x3cpath d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>\x3c/svg>'
  };

  var st = el("style");
  st.textContent = `
#mph{background:var(--card,#fff);border-radius:18px;padding:18px 16px 0;margin:0 0 14px;box-shadow:0 1px 3px rgba(15,23,42,.08);overflow:hidden}
#mph .mph-top{display:flex;align-items:center;gap:20px}
#mph .mph-ring{flex:none;width:90px;height:90px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#7c3aed,#2563eb,#06b6d4)}
#mph .mph-av{width:100%;height:100%;border-radius:50%;object-fit:cover;border:3px solid var(--card,#fff);background:#e5e7eb;display:block}
#mph .mph-stats{flex:1;display:flex;justify-content:space-around;text-align:center}
#mph .mph-stat b{display:block;font-size:18px;font-weight:700}
#mph .mph-stat span{font-size:13px;opacity:.7}
#mph .mph-name{margin:12px 0 2px;font-weight:700;font-size:15px;display:flex;align-items:center;gap:5px}
#mph .mph-bio{font-size:14px;opacity:.85;white-space:pre-line;margin:0}
#mph .mph-btns{display:flex;gap:8px;margin:14px 0}
#mph .mph-btn{flex:1;border:0;border-radius:10px;padding:9px 10px;font:600 14px/1.2 inherit;background:rgba(15,23,42,.07);color:inherit;cursor:pointer}
#mph .mph-btn.icon{flex:none;width:42px;padding:7px 0;display:grid;place-items:center}
#mph .mph-pro{display:flex;align-items:center;gap:12px;border-radius:16px;padding:14px;margin:0 0 14px;color:#fff;background:linear-gradient(135deg,#1e1b4b 0%,#4c1d95 45%,#7c3aed 75%,#2563eb 100%);box-shadow:0 10px 30px rgba(76,29,149,.32);position:relative;overflow:hidden;cursor:pointer}
#mph .mph-pro::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.18) 50%,transparent 70%);transform:translateX(-100%);animation:mphShine 3.6s ease-in-out infinite;pointer-events:none}
@keyframes mphShine{60%,100%{transform:translateX(100%)}}
#mph .mph-pro-ic{flex:none;width:42px;height:42px;border-radius:12px;background:rgba(255,255,255,.16);display:grid;place-items:center}
#mph .mph-pro-tx{flex:1;min-width:0}
#mph .mph-pro-tx b{display:block;font-size:15px;letter-spacing:.2px}
#mph .mph-pro-tx span{display:block;font-size:12.5px;opacity:.85;margin-top:2px}
#mph .mph-go{flex:none;border:0;border-radius:999px;padding:9px 14px;font:700 13px/1 inherit;color:#4c1d95;background:#fff;cursor:pointer;position:relative;z-index:1}
#mph .mph-tabs{display:flex;border-top:1px solid rgba(15,23,42,.1);margin:0 -16px}
#mph .mph-tab{flex:1;border:0;background:none;padding:11px 0;color:inherit;opacity:.45;cursor:pointer;border-top:2px solid transparent;margin-top:-1px;display:flex;justify-content:center}
#mph .mph-tab.on{opacity:1;border-top-color:currentColor}
#mph .mph-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin:0 -16px}
#mph .mph-cell{position:relative;aspect-ratio:1/1;background:#0f172a;overflow:hidden;cursor:pointer;border:0;padding:0;display:block;width:100%}
#mph .mph-grid.reels .mph-cell{aspect-ratio:9/16}
#mph .mph-cell video,#mph .mph-cell .mph-im{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
#mph .mph-txt{position:absolute;inset:0;padding:10px;font-size:12px;line-height:1.35;color:#fff;background:linear-gradient(135deg,#4c1d95,#2563eb);overflow:hidden;text-align:left}
#mph .mph-badge{position:absolute;top:6px;right:6px;color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
#mph .mph-empty{grid-column:1/-1;padding:34px 10px;text-align:center;opacity:.7;font-size:14px}
body.mph-hidefeed #milanHomeFeed,body.mph-hidefeed .centerRail>.composer{display:none!important}
.mpg-back{position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}
.mpg-back.in{opacity:1}
.mpg-sheet{width:100%;max-width:480px;background:linear-gradient(160deg,#1e1b4b,#4c1d95 55%,#1d4ed8);color:#fff;border-radius:22px 22px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));transform:translateY(30px);transition:transform .25s;box-shadow:0 -10px 40px rgba(0,0,0,.4)}
.mpg-back.in .mpg-sheet{transform:none}
.mpg-sheet h3{margin:0 0 4px;font-size:20px}
.mpg-sheet p{margin:0 0 14px;opacity:.85;font-size:14px}
.mpg-sheet ul{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:9px;font-size:14px}
.mpg-sheet li{display:flex;gap:10px;align-items:center}
.mpg-sheet li::before{content:"\\2713";flex:none;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:rgba(255,255,255,.18)}
.mpg-cta{width:100%;border:0;border-radius:14px;padding:14px;font:800 15px/1 inherit;color:#4c1d95;background:#fff;cursor:pointer}
.mpg-no{width:100%;border:0;background:none;color:#fff;opacity:.75;padding:12px;font:600 14px/1 inherit;cursor:pointer}
.mpg-lock{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:6px;font:800 10px/1.5 sans-serif;letter-spacing:.4px;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);vertical-align:middle}
.mph-view{align-items:center}
.mph-vbox{max-width:min(92vw,560px);max-height:88vh;overflow:auto;background:#fff;color:#0f172a;border-radius:16px}
.mph-vbox .mph-vim{display:block;width:100%;max-height:70vh;object-fit:contain;background:#000}
.mph-vbox p{margin:0;padding:12px 14px 4px;font-size:14px;white-space:pre-line}
.mph-vmeta{padding:4px 14px 12px;font-size:12.5px;opacity:.65}
.mph-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(15,23,42,.92);color:#fff;padding:9px 16px;border-radius:12px;font-size:13px;font-weight:600;z-index:2147483001;opacity:0;transition:opacity .2s;pointer-events:none}
.mph-toast.in{opacity:1}
@media(min-width:720px){.mpg-back{align-items:center}.mpg-sheet{border-radius:22px}}
`;
  document.head.appendChild(st);

  function toast(m) { var t = document.querySelector(".mph-toast"); if (!t) { t = el("div", "mph-toast"); t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = m; t.classList.add("in"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("in"); }, 2200); }

  /* ---------- MILAN Premium sheet ---------- */
  var FEAT = ["Blue verified tick on your profile", "Smart Caption", "Style Filter", "Best Time to Post", "Auto-Translate", "Audience insights", "YouTube tools"];
  function sheet(what) {
    if (document.querySelector(".mpg-back")) return;
    var b = el("div", "mpg-back"), s = el("div", "mpg-sheet");
    s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", "MILAN Premium");
    s.appendChild(el("h3", null, "MILAN Premium"));
    s.appendChild(el("p", null, what ? "Get MILAN Premium to unlock " + what + "." : "Get the extra features that make your posts stand out."));
    var ul = el("ul"); FEAT.forEach(function (f) { ul.appendChild(el("li", null, f)); }); s.appendChild(ul);
    var go = el("button", "mpg-cta", "Get Premium"); go.type = "button"; go.onclick = function () { location.href = "/verified"; };
    var no = el("button", "mpg-no", "Not now"); no.type = "button";
    function key(e) { if (e.key === "Escape") close(); }
    function close() { document.removeEventListener("keydown", key); b.classList.remove("in"); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 220); }
    no.onclick = close; b.onclick = function (e) { if (e.target === b) close(); }; document.addEventListener("keydown", key);
    s.appendChild(go); s.appendChild(no); b.appendChild(s); document.body.appendChild(b);
    requestAnimationFrame(function () { b.classList.add("in"); }); go.focus();
  }
  window.milanPremiumSheet = sheet;

  /* ---------- premium-only composer tools ---------- */
  var TOOL = /(smart caption|style filter|best time|translate|audience|youtube)/i;
  var NAMES = { "smart caption": "Smart Caption", "style filter": "Style Filter", "best time": "Best Time to Post", "translate": "Auto-Translate", "audience": "Audience", "youtube": "YouTube" };
  function toolOf(t) {
    if (!t || !t.closest || t.closest(".mpg-back,#mph")) return null;
    var b = t.closest('button,a,[role="button"],[onclick]');
    if (!b || !b.closest('.composer,[class*="composer"],[id*="composer"],[id*="Composer"]')) return null;
    var tx = (b.textContent || "").replace(/\s+/g, " ").trim();
    if (!tx || tx.length > 44) return null;
    var m = tx.match(TOOL); return m ? NAMES[m[1].toLowerCase()] : null;
  }
  document.addEventListener("click", function (e) {
    if (VER === true) return;
    var name = toolOf(e.target); if (!name) return;
    e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
    sheet(name);
  }, true);
  function badges() {
    var list = document.querySelectorAll('.composer button,.composer [role="button"],[class*="composer"] button,[id*="omposer"] button');
    Array.prototype.forEach.call(list, function (b) {
      var has = b.querySelector(".mpg-lock");
      if (VER === true) { if (has) has.parentNode.removeChild(has); return; }
      if (has) return;
      var tx = (b.textContent || "").replace(/\s+/g, " ").trim();
      if (tx && tx.length <= 40 && TOOL.test(tx)) b.appendChild(el("span", "mpg-lock", "PRO"));
    });
  }
  var bt = 0;
  new MutationObserver(function () { if (!bt) bt = setTimeout(function () { bt = 0; badges(); }, 300); }).observe(document.body, { childList: true, subtree: true });

  function launch() {
    if (VER !== false) return;
    var k = "milan_premium_sheet_day", d = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(k) === d) return;
    try { localStorage.setItem(k, d); } catch (e) {}
    setTimeout(function () { if (!document.hidden) sheet(); }, 1200);
  }
  api("/api/verified/status").then(function (d) {
    VER = !!(d && d.verified);
    badges(); onVerFns.forEach(function (f) { f(); }); launch();
  });

  /* ---------- profile home view ---------- */
  var center = document.querySelector("section.centerRail");
  if (!center) return;
  var u = {}; try { u = JSON.parse(localStorage.getItem("milan_user") || "{}") || {}; } catch (e) {}
  var name = u.name || u.username || "Your profile";
  var root = el("section"); root.id = "mph"; root.setAttribute("aria-label", "Your profile");

  var top = el("div", "mph-top"), ring = el("div", "mph-ring"), av = document.createElement("img");
  av.className = "mph-av"; av.alt = name;
  var avSrc = localStorage.getItem("milan_av_url") || (typeof window.milanAvatarUrl === "function" ? window.milanAvatarUrl() : "");
  if (avSrc) av.src = avSrc;
  av.onerror = function () { av.removeAttribute("src"); };
  ring.appendChild(av); top.appendChild(ring);
  var stats = el("div", "mph-stats");
  function stat(label) { var s = el("div", "mph-stat"), b = el("b", null, "–"); s.appendChild(b); s.appendChild(el("span", null, label)); stats.appendChild(s); return b; }
  var postsB = stat("Posts"), folB = stat("Followers"), fwgB = stat("Following");
  top.appendChild(stats); root.appendChild(top);

  var nm = el("div", "mph-name"); nm.appendChild(el("span", null, name)); root.appendChild(nm);
  if (u.bio) root.appendChild(el("p", "mph-bio", String(u.bio)));

  var btns = el("div", "mph-btns");
  var edit = el("button", "mph-btn", "Edit profile"); edit.type = "button";
  edit.onclick = function () {
    var all = document.querySelectorAll('button,a,[role="button"],[onclick]'), hit = null;
    for (var i = 0; i < all.length; i++) { if (!root.contains(all[i]) && /^edit profile$/i.test((all[i].textContent || "").trim())) { hit = all[i]; break; } }
    if (hit) hit.click(); else location.href = "/settings.html";
  };
  var share = el("button", "mph-btn", "Share profile"); share.type = "button";
  share.onclick = function () {
    var data = { title: name + " on MILAN", text: "Find me on MILAN", url: location.origin + "/" };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(data.url) : Promise.reject()).then(function () { toast("Link copied"); }, function () { toast(data.url); });
  };
  var plus = el("button", "mph-btn icon"); plus.type = "button"; plus.setAttribute("aria-label", "New post"); plus.innerHTML = IC.plus;
  plus.onclick = function () { setTab("feed"); var c = center.querySelector(".composer textarea,.composer [contenteditable],.composer input[type=text]"); if (c) { c.scrollIntoView({ block: "center" }); c.focus(); } };
  btns.appendChild(edit); btns.appendChild(share); btns.appendChild(plus); root.appendChild(btns);

  var pro = el("div", "mph-pro"); pro.setAttribute("role", "button"); pro.tabIndex = 0;
  var pic = el("div", "mph-pro-ic"); pic.innerHTML = IC.star; pro.appendChild(pic);
  var ptx = el("div", "mph-pro-tx"); ptx.appendChild(el("b", null, "MILAN Premium")); ptx.appendChild(el("span", null, "Blue tick, Smart Caption, Style Filter, Translate and more")); pro.appendChild(ptx);
  var go = el("button", "mph-go", "Get Premium"); go.type = "button"; go.onclick = function (e) { e.stopPropagation(); location.href = "/verified"; }; pro.appendChild(go);
  pro.onclick = function () { sheet(); }; pro.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sheet(); } };
  root.appendChild(pro);

  var tabs = el("div", "mph-tabs"); tabs.setAttribute("role", "tablist");
  var T = {};
  [["posts", "Posts", IC.grid], ["reels", "Reels", IC.reel], ["feed", "Feed", IC.feed]].forEach(function (x) {
    var b = el("button", "mph-tab"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-label", x[1]); b.innerHTML = x[2];
    b.onclick = function () { setTab(x[0]); }; T[x[0]] = b; tabs.appendChild(b);
  });
  root.appendChild(tabs);
  var grid = el("div", "mph-grid"); root.appendChild(grid);
  center.insertBefore(root, center.firstChild);

  onVerFns.push(function () {
    pro.style.display = VER ? "none" : "";
    if (VER && !nm.querySelector("svg")) { var t = el("span"); t.innerHTML = IC.tick; nm.appendChild(t); }
  });
  if (VER !== null) onVerFns[onVerFns.length - 1]();

  var items = [], tab = "posts";
  function isVid(it) { var m = it.media; return !!(m && (m.kind === "video" || /^video\//.test(m.mime || ""))); }
  function isImg(it) { var m = it.media; return !!(m && (m.kind === "image" || /^image\//.test(m.mime || ""))); }
  function murl(it) { var x = it.media && it.media.url; if (!x) return ""; return /[?&]t=/.test(x) ? x : x + (x.indexOf("?") > -1 ? "&" : "?") + "t=" + encodeURIComponent(TOKEN); }
  function fmt(n) { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M"; if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K"; return String(n); }
  function view(it) {
    var b = el("div", "mpg-back mph-view"), box = el("div", "mph-vbox");
    if (isImg(it)) { var im = document.createElement("img"); im.className = "mph-vim"; im.alt = ""; im.src = murl(it); box.appendChild(im); }
    if (it.text) box.appendChild(el("p", null, it.text));
    box.appendChild(el("div", "mph-vmeta", fmt(it.likes) + " likes · " + fmt(it.comments) + " comments"));
    b.appendChild(box);
    function close() { b.classList.remove("in"); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 200); }
    b.onclick = function (e) { if (e.target === b) close(); };
    document.body.appendChild(b); requestAnimationFrame(function () { b.classList.add("in"); });
  }
  function render() {
    grid.innerHTML = ""; grid.className = "mph-grid" + (tab === "reels" ? " reels" : "");
    var list = tab === "reels" ? items.filter(isVid) : items;
    if (!list.length) { grid.appendChild(el("div", "mph-empty", tab === "reels" ? "No reels yet. Tap + on Reels to share your first one." : "No posts yet. Tap + to share your first post.")); return; }
    list.forEach(function (it) {
      var c = el("button", "mph-cell"); c.type = "button"; c.setAttribute("aria-label", (it.text || "Post").slice(0, 80));
      if (isVid(it)) {
        var v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "metadata"; v.src = murl(it) + "#t=0.1"; c.appendChild(v);
        var bd = el("span", "mph-badge"); bd.innerHTML = IC.play; c.appendChild(bd);
        c.onclick = function () { location.href = "/reels#" + encodeURIComponent(it.id); };
      } else if (isImg(it)) {
        var im = document.createElement("img"); im.className = "mph-im"; im.alt = ""; im.loading = "lazy"; im.src = murl(it); c.appendChild(im);
        c.onclick = function () { view(it); };
      } else {
        c.appendChild(el("div", "mph-txt", (it.text || "").slice(0, 160)));
        c.onclick = function () { view(it); };
      }
      grid.appendChild(c);
    });
  }
  function load() {
    var acc = [], n = 0;
    function page(before) {
      return api("/api/posts?scope=mine&limit=30" + (before ? "&before=" + encodeURIComponent(before) : "")).then(function (j) {
        if (!j || !Array.isArray(j.items)) return; acc = acc.concat(j.items); n++;
        if (j.hasMore && j.nextBefore && n < 10) return page(j.nextBefore);
      });
    }
    return page().then(function () {
      items = acc; postsB.textContent = fmt(acc.length) + (n >= 10 ? "+" : "");
      if (tab !== "feed") render();
      var did = acc.length ? acc[0].did : "";
      api("/api/follow/stats" + (did ? "?did=" + encodeURIComponent(did) : "")).then(function (s) { if (!s) return; folB.textContent = fmt(s.followers); fwgB.textContent = fmt(s.following); });
    });
  }
  function setTab(t) {
    tab = t;
    Object.keys(T).forEach(function (k) { T[k].classList.toggle("on", k === t); T[k].setAttribute("aria-selected", k === t ? "true" : "false"); });
    document.body.classList.toggle("mph-hidefeed", t !== "feed");
    grid.style.display = t === "feed" ? "none" : "";
    if (t !== "feed") render();
  }
  setTab("posts"); load();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
})();
