/* MILAN follow (Instagram-style): Posts, Followers, Following on the profile; lists with Follow back / Following / Remove; "Follows you" badges. */
(function () {
  if (window.__milanFollow) return; window.__milanFollow = 1;
  function token() {
    try { for (var i = 0; i < localStorage.length; i++) { var v = localStorage.getItem(localStorage.key(i)) || ""; if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(v)) return v; } } catch (e) {}
    return "";
  }
  function api(path, method, body) {
    var t = token(); if (!t) return Promise.reject(new Error("signed out"));
    return fetch("/api" + path, { method: method || "GET", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, cache: "no-store", body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var css = ".mf-click{cursor:pointer}.mf-click:active{opacity:.7}"
    + ".mf-fy{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(148,163,184,.18);opacity:.9;vertical-align:middle}"
    + ".mf-back{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center}"
    + ".mf-sheet{width:100%;max-width:480px;max-height:78vh;background:#0f172a;color:#e5e7eb;border-radius:16px 16px 0 0;border:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column}"
    + "@media(min-width:700px){.mf-back{align-items:center}.mf-sheet{border-radius:16px}}"
    + ".mf-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.08);font-weight:700}"
    + ".mf-x{background:none;border:0;color:inherit;font-size:24px;cursor:pointer;line-height:1}"
    + ".mf-body{overflow:auto;padding:4px 0}"
    + ".mf-row{display:flex;align-items:center;gap:10px;padding:10px 16px}"
    + ".mf-av{position:relative;width:40px;height:40px;border-radius:50%;flex:0 0 40px;background:#2a3a5a;display:grid;place-items:center;font-weight:700;overflow:hidden}"
    + ".mf-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}"
    + ".mf-name{flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".mf-btn{border:0;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}"
    + ".mf-pri{background:#0095f6;color:#fff}.mf-sec{background:rgba(148,163,184,.2);color:inherit}"
    + ".mf-empty{padding:28px 16px;text-align:center;opacity:.7;font-size:14px}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var followers = {};
  function stat(id, label, which) {
    var d = document.createElement("div"); d.className = "profile-stat mf-click"; d.setAttribute("role", "button"); d.tabIndex = 0;
    d.innerHTML = '<b id="' + id + '">0</b><span>' + label + "</span>";
    d.addEventListener("click", function () { openList(which); });
    return d;
  }
  function setup() {
    var ps = document.querySelector(".profile-stats"); if (!ps) return false; if (ps.getAttribute("data-mf")) return true;
    ps.setAttribute("data-mf", "1");
    var hide = document.createElement("div"); hide.hidden = true;
    ["peopleCount", "notifCount"].forEach(function (id) { var el = document.getElementById(id); var s = el && el.closest(".profile-stat"); if (s) hide.appendChild(s); });
    ps.appendChild(stat("followersCount", "Followers", "followers")); ps.appendChild(stat("followingCount", "Following", "following")); ps.appendChild(hide);
    return true;
  }
  function badge() {
    document.querySelectorAll("#peopleConnectList .pc-row, #peopleList .pc-row").forEach(function (r) {
      var t = r.querySelector(".pc-did-text"), info = r.querySelector(".pc-name"); if (!t || !info) return;
      var did = (t.getAttribute("title") || t.textContent || "").trim();
      if (followers[did] && !r.querySelector(".mf-fy")) { var s = document.createElement("span"); s.className = "mf-fy"; s.textContent = "Follows you"; info.appendChild(s); }
    });
  }
  function load() {
    if (!setup()) return;
    api("/follow/stats").then(function (s) {
      var a = document.getElementById("followersCount"), b = document.getElementById("followingCount");
      if (a) a.textContent = s.followers; if (b) b.textContent = s.following;
    }).catch(function () {});
    api("/follow/followers").then(function (l) { followers = {}; l.forEach(function (u) { followers[u.did] = 1; }); badge(); }).catch(function () {});
  }
  function openList(which) {
    var back = document.createElement("div"); back.className = "mf-back";
    back.innerHTML = '<div class="mf-sheet" role="dialog"><div class="mf-head"><span>' + (which === "followers" ? "Followers" : "Following") + '</span><button class="mf-x" aria-label="Close">&times;</button></div><div class="mf-body"><div class="mf-empty">Loading...</div></div></div>';
    document.body.appendChild(back);
    back.addEventListener("click", function (e) { if (e.target === back || e.target.classList.contains("mf-x")) { back.remove(); load(); } });
    var body = back.querySelector(".mf-body");
    api("/follow/" + which).then(function (list) {
      if (!list.length) { body.innerHTML = '<div class="mf-empty">' + (which === "followers" ? "No followers yet." : "You are not following anyone yet.") + "</div>"; return; }
      body.innerHTML = list.map(function (u) {
        var btn = u.self ? "" : (u.iFollow ? '<button class="mf-btn mf-sec" data-act="unfollow">Following</button>' : '<button class="mf-btn mf-pri" data-act="follow">' + (u.followsYou ? "Follow back" : "Follow") + "</button>");
        var rm = which === "followers" && !u.self ? '<button class="mf-btn mf-sec" data-act="remove">Remove</button>' : "";
        return '<div class="mf-row" data-did="' + esc(u.did) + '"><div class="mf-av"><span>' + esc((u.name || "?").charAt(0).toUpperCase()) + '</span><img alt="" src="' + esc(u.avatar) + '" onerror="this.remove()"></div><div class="mf-name">' + esc(u.name) + (which === "following" && u.followsYou ? '<span class="mf-fy">Follows you</span>' : "") + "</div>" + btn + rm + "</div>";
      }).join("");
    }).catch(function () { body.innerHTML = '<div class="mf-empty">Could not load. Please try again.</div>'; });
    body.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]"); if (!b) return;
      var row = b.closest(".mf-row"), did = row.getAttribute("data-did"), act = b.getAttribute("data-act");
      if (act === "remove" && !confirm("Remove this follower?")) return;
      b.disabled = true;
      var p = act === "follow" ? api("/follow", "POST", { did: did }) : act === "unfollow" ? api("/follow/" + encodeURIComponent(did), "DELETE") : api("/followers/" + encodeURIComponent(did), "DELETE");
      p.then(function () {
        if (act === "remove") { row.remove(); return; }
        b.disabled = false;
        if (act === "follow") { b.className = "mf-btn mf-sec"; b.setAttribute("data-act", "unfollow"); b.textContent = "Following"; }
        else { b.className = "mf-btn mf-pri"; b.setAttribute("data-act", "follow"); b.textContent = "Follow"; }
      }).catch(function () { b.disabled = false; });
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".pc-follow"); if (!b) return;
    var row = b.closest(".pc-row"), t = row && row.querySelector(".pc-did-text"), did = t && (t.getAttribute("title") || t.textContent || "").trim();
    if (did) setTimeout(function () { api("/follow", "POST", { did: did }).then(load).catch(function () {}); }, 300);
  }, true);
  function start() {
    load();
    var pl = document.getElementById("peopleConnectList") || document.getElementById("peopleList");
    if (pl) new MutationObserver(badge).observe(pl, { childList: true, subtree: true });
    setInterval(load, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 800); }); else setTimeout(start, 800);
})();
