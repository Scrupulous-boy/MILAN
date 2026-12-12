/* MILAN instagram-style home, phone only (2026-12-11) */
(function () {
  if (window.__igh) return; window.__igh = 1;
  var X = "\x3c";
  function H() { var t = localStorage.getItem("milan_token") || ""; return t ? { Authorization: "Bearer " + t } : {}; }
  function api(u, o) { o = o || {}; o.headers = Object.assign({}, H(), o.headers || {}); return fetch(u, o).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function btn(c) { var b = el("button", c); b.type = "button"; return b; }
  function p(d) { return X + "path d=\"" + d + "\"/>"; }
  function svg(inner, fill) { return X + "svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"" + (fill || "none") + "\" stroke=\"" + (fill || "currentColor") + "\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">" + inner + X + "/svg>"; }
  var D = {
    heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z",
    comment: "M21 11.5a8.5 8.5 0 0 1-12.2 7.7L3 21l1.8-5.6A8.5 8.5 0 1 1 21 11.5z",
    send1: "M22 3L2 3l7.2 7.1L11.7 20.3z", send2: "M22 3L9.2 10.1",
    save: "M19 21l-7-5-7 5V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1z",
    plus: "M12 5v14M5 12h14"
  };
  var f = el("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Grand+Hotel&display=swap"; document.head.appendChild(f);
  var st = el("style");
  st.textContent = [
    "#igh{position:fixed;top:0;left:0;right:0;bottom:64px;z-index:60;background:#fff;color:#111;overflow-y:auto;-webkit-overflow-scrolling:touch;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;display:none}",
    "body.igh-on #igh{display:block}body.igh-on{overflow:hidden}body.igh-on header.topbar,body.igh-on #milanHomeFeed{display:none!important}",
    ".igh-top{position:sticky;top:0;z-index:3;background:#fff;display:flex;align-items:center;justify-content:space-between;height:56px;padding:0 12px}",
    ".igh-top button{background:none;border:0;color:#111;padding:6px;position:relative;display:flex}",
    ".igh-logo{font-family:Grand Hotel,cursive;font-size:34px;line-height:1;color:#111}",
    ".igh-dot{position:absolute;top:5px;right:4px;width:8px;height:8px;border-radius:50%;background:#ff3040;display:none}",
    "#igh #mig{background:#fff!important;color:#111!important;margin:0!important;padding:2px 0 10px!important;border:0!important;border-radius:0!important;box-shadow:none!important;border-bottom:1px solid #efefef!important}",
    "#igh #mig .mig-nm{color:#111!important}#igh #mig .mig-st:has(.mig-add) .mig-add{border-color:#fff!important}",
    ".igh-post{border-bottom:1px solid #efefef;padding-bottom:10px}",
    ".igh-ph{display:flex;align-items:center;gap:10px;padding:10px 12px}",
    ".igh-av{width:34px;height:34px;border-radius:50%;object-fit:cover;background:#efefef;flex:none}",
    ".igh-nm{font-weight:600;font-size:14px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".igh-more{background:none;border:0;font-size:22px;color:#111;padding:0 4px}",
    ".igh-media{width:100%;background:#000;display:block;max-height:80vh;object-fit:cover}",
    ".igh-txt{padding:28px 18px;font-size:18px;line-height:1.4;background:#fafafa;white-space:pre-wrap;word-break:break-word}",
    ".igh-act{display:flex;align-items:center;gap:14px;padding:8px 12px 4px}.igh-act button{background:none;border:0;color:#111;padding:0;display:flex}.igh-act .igh-sv{margin-left:auto}",
    ".igh-lk{font-weight:600;font-size:14px;padding:2px 12px}",
    ".igh-cap{font-size:14px;padding:2px 12px;white-space:pre-wrap;word-break:break-word}.igh-cap b{font-weight:600;margin-right:6px}",
    ".igh-vc{display:block;font-size:14px;color:#737373;padding:2px 12px;background:none;border:0;text-align:left}",
    ".igh-tm{font-size:11px;color:#737373;padding:4px 12px 0;text-transform:uppercase}",
    ".igh-empty{padding:40px 20px;text-align:center;color:#737373}",
    ".igh-sh{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);display:flex;align-items:flex-end}",
    ".igh-sb{background:#fff;color:#111;width:100%;max-height:75vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column}",
    ".igh-sb h3{margin:0;padding:14px;text-align:center;font-size:15px;border-bottom:1px solid #efefef}",
    ".igh-cl{flex:1;overflow:auto;padding:8px 14px}.igh-c{padding:8px 0;font-size:14px}.igh-c b{margin-right:6px}",
    ".igh-ci{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #efefef}",
    ".igh-ci input{flex:1;border:1px solid #dbdbdb;border-radius:20px;padding:9px 14px;font-size:14px;color:#111;background:#fff}",
    ".igh-ci button{background:none;border:0;color:#0095f6;font-weight:600}"
  ].join("");
  document.head.appendChild(st);

  var root = el("section"); root.id = "igh";
  var top = el("div", "igh-top");
  var plus = btn(); plus.setAttribute("aria-label", "New post"); plus.innerHTML = svg(p(D.plus));
  var heart = btn(); heart.setAttribute("aria-label", "Notifications"); heart.innerHTML = svg(p(D.heart));
  var dot = el("span", "igh-dot"); heart.appendChild(dot);
  top.appendChild(plus); top.appendChild(el("div", "igh-logo", "Milan")); top.appendChild(heart);
  var stSlot = el("div", "igh-stories"), feed = el("div", "igh-feed");
  root.appendChild(top); root.appendChild(stSlot); root.appendChild(feed);
  document.body.appendChild(root);

  plus.onclick = function () {
    document.body.classList.add("mph-on"); window.scrollTo(0, 0);
    setTimeout(function () { var t = document.querySelector("#mph .composer textarea, #mph .composer [contenteditable=true]"); if (t) t.focus(); }, 300);
  };
  heart.onclick = function () {
    var d = document.querySelector("#mig .mig-dot"), b = d && d.closest("button");
    if (!b) { var bar = document.querySelector("#mig .mig-bar"); b = bar && bar.querySelector("button:last-of-type"); }
    if (b) b.click();
  };
  setInterval(function () { var d = document.querySelector("#mig .mig-dot"); dot.style.display = d && getComputedStyle(d).display !== "none" ? "block" : "none"; }, 3000);
  (function grab(n) { var m = document.getElementById("mig"); if (m) { if (m.parentNode !== stSlot) stSlot.appendChild(m); return; } if (n < 80) setTimeout(function () { grab(n + 1); }, 250); })(0);

  function play(m) { var pr = m.play(); if (pr && pr.catch) pr.catch(function () {}); }
  function loadBlob(m) {
    fetch(m.dataset.src, { headers: H() }).then(function (r) { return r.ok ? r.blob() : null; })
      .then(function (b) { if (!b) return; m.src = URL.createObjectURL(b); if (m.tagName === "VIDEO" && m.dataset.vis === "1") play(m); })
      .catch(function () {});
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var m = e.target;
      if (e.isIntersecting) { m.dataset.vis = "1"; if (!m.dataset.l) { m.dataset.l = "1"; loadBlob(m); } else if (m.tagName === "VIDEO") play(m); }
      else { m.dataset.vis = "0"; if (m.tagName === "VIDEO") m.pause(); }
    });
  }, { threshold: 0.4 });

  function ago(iso) {
    var t = new Date(iso).getTime(); if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000); if (s < 60) return "Just now";
    var m = Math.floor(s / 60); if (m < 60) return m + (m === 1 ? " minute ago" : " minutes ago");
    var h = Math.floor(m / 60); if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
    var d = Math.floor(h / 24); if (d < 7) return d + (d === 1 ? " day ago" : " days ago");
    return new Date(t).toLocaleDateString();
  }
  function ytId(y) { if (!y) return ""; y = String(y); var m = y.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); if (m) return m[1]; return /^[A-Za-z0-9_-]{11}$/.test(y) ? y : ""; }
  function share(it) {
    var u = location.origin + "/app.html";
    if (navigator.share) navigator.share({ title: "MILAN", text: (it.text || "").slice(0, 80), url: u }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(u);
  }
  function openComments(it, done) {
    var sh = el("div", "igh-sh"), box = el("div", "igh-sb"), list = el("div", "igh-cl");
    box.appendChild(el("h3", null, "Comments")); box.appendChild(list);
    var row = el("div", "igh-ci"), inp = el("input"), go = btn(); go.textContent = "Post";
    inp.placeholder = "Add a comment..."; inp.maxLength = 500;
    row.appendChild(inp); row.appendChild(go); box.appendChild(row); sh.appendChild(box); document.body.appendChild(sh);
    sh.onclick = function (e) { if (e.target === sh) sh.remove(); };
    function fill() {
      list.textContent = ""; list.appendChild(el("div", "igh-c", "Loading..."));
      api("/api/posts/" + encodeURIComponent(it.id) + "/comments").then(function (j) {
        var a = j && (j.comments || j.items || j.data) || (Array.isArray(j) ? j : []);
        list.textContent = "";
        if (!a.length) list.appendChild(el("div", "igh-c", "No comments yet."));
        a.forEach(function (x) { var d = el("div", "igh-c"); d.appendChild(el("b", null, x.name || x.authorName || "MILAN user")); d.appendChild(document.createTextNode(x.text || x.body || "")); list.appendChild(d); });
        if (done) done(a.length);
      });
    }
    go.onclick = function () {
      var t = inp.value.trim(); if (!t) return; go.disabled = true;
      api("/api/posts/" + encodeURIComponent(it.id) + "/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t }) })
        .then(function () { go.disabled = false; inp.value = ""; fill(); });
    };
    fill();
  }

  function card(it) {
    var c = el("article", "igh-post"), h = el("div", "igh-ph");
    var av = el("img", "igh-av"); av.alt = ""; av.loading = "lazy"; if (it.avatar) av.src = it.avatar; av.onerror = function () { av.removeAttribute("src"); };
    h.appendChild(av); h.appendChild(el("div", "igh-nm", it.name || "MILAN user"));
    var mo = btn("igh-more"); mo.textContent = "⋯";
    mo.onclick = function () {
      if (it.mine) { if (confirm("Delete this post?")) fetch("/api/posts/" + encodeURIComponent(it.id), { method: "DELETE", headers: H() }).then(function (r) { if (r.ok) c.remove(); }); }
      else share(it);
    };
    h.appendChild(mo); c.appendChild(h);
    var liked = !!it.liked, likes = Number(it.likes || 0), saved = false, nc = Number(it.comments || 0), hasMedia = false;
    if (it.media && it.media.url) {
      hasMedia = true;
      var vid = /video/i.test(it.media.mime || "") || /video/i.test(it.media.kind || "");
      var m = el(vid ? "video" : "img", "igh-media"); m.dataset.src = it.media.url;
      if (vid) { m.muted = true; m.loop = true; m.playsInline = true; m.setAttribute("playsinline", ""); m.onclick = function () { m.muted = !m.muted; }; } else m.alt = "";
      m.addEventListener("dblclick", function () { if (!liked) toggleLike(); });
      c.appendChild(m); io.observe(m);
    } else {
      var y = ytId(it.youtube);
      if (y) { hasMedia = true; var fr = el("iframe"); fr.src = "https://www.youtube.com/embed/" + y; fr.setAttribute("allowfullscreen", ""); fr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture"); fr.style.cssText = "width:100%;aspect-ratio:16/9;border:0;display:block"; c.appendChild(fr); }
    }
    if (!hasMedia) c.appendChild(el("div", "igh-txt", it.text || ""));
    var act = el("div", "igh-act"), lb = btn(), cb = btn(), sb = btn(), vb = btn("igh-sv");
    cb.innerHTML = svg(p(D.comment)); sb.innerHTML = svg(p(D.send1) + p(D.send2));
    act.appendChild(lb); act.appendChild(cb); act.appendChild(sb); act.appendChild(vb); c.appendChild(act);
    var lk = el("div", "igh-lk"); c.appendChild(lk);
    function paint() {
      lb.innerHTML = liked ? svg(p(D.heart), "#ff3040") : svg(p(D.heart));
      vb.innerHTML = saved ? svg(p(D.save), "#111") : svg(p(D.save));
      lk.textContent = likes === 1 ? "1 like" : likes + " likes"; lk.style.display = likes ? "" : "none";
    }
    function toggleLike() {
      liked = !liked; likes += liked ? 1 : -1; if (likes < 0) likes = 0; paint();
      api("/api/posts/" + encodeURIComponent(it.id) + "/like", { method: "POST" }).then(function (j) { if (j) { liked = !!j.liked; likes = Number(j.likes || 0); paint(); } });
    }
    lb.onclick = toggleLike;
    vb.onclick = function () {
      saved = !saved; paint();
      api("/api/posts/" + encodeURIComponent(it.id) + "/save", { method: "POST" }).then(function (j) { if (j && typeof j.saved === "boolean") { saved = j.saved; paint(); } });
    };
    sb.onclick = function () { share(it); };
    if (hasMedia && it.text) { var cap = el("div", "igh-cap"); cap.appendChild(el("b", null, it.name || "MILAN user")); cap.appendChild(document.createTextNode(it.text)); c.appendChild(cap); }
    var vc = btn("igh-vc");
    function showVc() { vc.textContent = nc === 1 ? "View 1 comment" : "View all " + nc + " comments"; vc.style.display = nc ? "" : "none"; }
    cb.onclick = vc.onclick = function () { openComments(it, function (n) { nc = n; showVc(); }); };
    c.appendChild(vc); showVc();
    c.appendChild(el("div", "igh-tm", ago(it.createdAt)));
    paint();
    return c;
  }

  function load() {
    feed.textContent = "";
    api("/api/posts?scope=home").then(function (j) {
      var a = j && (j.items || j.posts || j.data) || (Array.isArray(j) ? j : []);
      a = a.filter(function (x) { return x && !x.story; });
      if (!a.length) { feed.appendChild(el("div", "igh-empty", "No posts yet. Tap + to share your first post.")); return; }
      a.forEach(function (x) { feed.appendChild(card(x)); });
    });
  }
  function measure() {
    var e = document.elementFromPoint(innerWidth / 2, innerHeight - 8), h = 64;
    while (e && e !== document.body && e !== document.documentElement) {
      if (getComputedStyle(e).position === "fixed" && e !== root && !root.contains(e)) { h = Math.max(0, innerHeight - e.getBoundingClientRect().top); break; }
      e = e.parentElement;
    }
    root.style.bottom = h + "px";
  }
  var was = false;
  function sync() {
    var on = !document.body.classList.contains("mph-on") && matchMedia("(max-width:900px)").matches;
    document.body.classList.toggle("igh-on", on);
    if (on) { measure(); if (!was) load(); }
    else root.querySelectorAll("video").forEach(function (v) { v.pause(); });
    was = on;
  }
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", sync);
  sync();
})();
