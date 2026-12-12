/* MILAN Reels: create a reel from the phone (2026-12-11) */
(function () {
  "use strict";
  var TOKEN = localStorage.getItem("milan_token");
  if (!TOKEN) return;
  var NS = "http://www.w3.org/2000/svg";
  var MAX = 500 * 1024 * 1024;
  var CSS = [
    ".mrc-sheet{position:fixed;inset:0;z-index:50;background:#000;display:none;flex-direction:column;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}",
    ".mrc-sheet.open{display:flex}",
    ".mrc-head{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 10px 8px}",
    ".mrc-head h2{flex:1;margin:0;font-size:18px;font-weight:700}",
    ".mrc-x{appearance:none;-webkit-appearance:none;background:none;border:0;color:#fff;width:40px;height:40px;display:grid;place-items:center;cursor:pointer}",
    ".mrc-x svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    ".mrc-share{appearance:none;-webkit-appearance:none;border:0;border-radius:999px;padding:9px 18px;font:600 15px system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);cursor:pointer}",
    ".mrc-share:disabled{opacity:.5}",
    ".mrc-prev{flex:1;min-height:0;display:grid;place-items:center;padding:0 12px}",
    ".mrc-prev video{max-width:100%;max-height:100%;border-radius:14px;background:#111}",
    ".mrc-foot{padding:10px 12px calc(12px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.1)}",
    ".mrc-cap{width:100%;box-sizing:border-box;min-height:64px;resize:none;background:#111;color:#fff;border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:10px 12px;font:15px/1.4 system-ui,sans-serif;outline:none}",
    ".mrc-note{margin:8px 2px 0;font-size:12px;opacity:.7}",
    ".mrc-bar{height:4px;border-radius:4px;background:rgba(255,255,255,.15);overflow:hidden;margin-top:10px;display:none}",
    ".mrc-bar.show{display:block}",
    ".mrc-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#2563eb);transition:width .2s}",
    ".mrc-err{color:#ff6b81;font-size:13px;margin-top:8px;min-height:1em}"
  ].join("");
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function svg(paths) {
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    paths.forEach(function (d) { var p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); });
    return s;
  }

  var st = el("style"); st.textContent = CSS; document.head.appendChild(st);
  var input = el("input"); input.type = "file"; input.accept = "video/*"; input.style.display = "none"; document.body.appendChild(input);

  var sheet = el("div", "mrc-sheet"); sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "Create a reel");
  var head = el("div", "mrc-head");
  var xb = el("button", "mrc-x"); xb.type = "button"; xb.setAttribute("aria-label", "Close"); xb.appendChild(svg(["M6 6l12 12M18 6 6 18"]));
  var share = el("button", "mrc-share", "Share"); share.type = "button";
  head.appendChild(xb); head.appendChild(el("h2", null, "New reel")); head.appendChild(share);
  var prev = el("div", "mrc-prev"), pv = el("video");
  pv.muted = true; pv.loop = true; pv.playsInline = true; pv.setAttribute("playsinline", ""); pv.controls = true;
  prev.appendChild(pv);
  var foot = el("div", "mrc-foot");
  var cap = el("textarea", "mrc-cap"); cap.placeholder = "Write a caption..."; cap.maxLength = 2200;
  var bar = el("div", "mrc-bar"), fill = el("i"); bar.appendChild(fill);
  var err = el("div", "mrc-err");
  foot.appendChild(cap); foot.appendChild(el("p", "mrc-note", "Your reel will be Public and show in Reels.")); foot.appendChild(bar); foot.appendChild(err);
  sheet.appendChild(head); sheet.appendChild(prev); sheet.appendChild(foot);
  document.body.appendChild(sheet);

  var file = null, url = null, xhr = null, busy = false;
  function close() {
    if (busy && !confirm("Stop uploading this reel?")) return;
    if (xhr) { try { xhr.abort(); } catch (e) {} xhr = null; }
    busy = false; sheet.classList.remove("open"); pv.pause(); pv.removeAttribute("src"); pv.load();
    if (url) { URL.revokeObjectURL(url); url = null; }
    file = null; cap.value = ""; err.textContent = ""; bar.classList.remove("show"); fill.style.width = "0";
    share.disabled = false; share.textContent = "Share";
  }
  function pick() { input.value = ""; input.click(); }
  input.onchange = function () {
    var f = input.files && input.files[0]; if (!f) return;
    if (!/^video\//i.test(f.type || "")) { alert("Please choose a video."); return; }
    if (f.size > MAX) { alert("This video is too large. The limit is 500 MB."); return; }
    file = f; url = URL.createObjectURL(f); pv.src = url;
    sheet.classList.add("open"); pv.play().catch(function () {});
    setTimeout(function () { cap.focus(); }, 300);
  };
  xb.onclick = close;
  function fail(msg) { busy = false; xhr = null; err.textContent = msg; share.disabled = false; share.textContent = "Try again"; bar.classList.remove("show"); }
  share.onclick = function () {
    if (!file || busy) return;
    busy = true; share.disabled = true; share.textContent = "Sharing..."; err.textContent = ""; bar.classList.add("show"); fill.style.width = "2%";
    fetch("/api/posts", {
      method: "POST",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ text: cap.value.trim(), accessMode: "public", media: { name: file.name || "reel.mp4", mime: file.type || "video/mp4", size: file.size } })
    })
      .then(function (r) {
        if (r.status === 401) { localStorage.removeItem("milan_token"); location.replace("/"); throw new Error(""); }
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.upload) throw new Error(j.error || "Could not start the upload."); return j; });
      })
      .then(function (j) {
        xhr = new XMLHttpRequest();
        xhr.open("PUT", j.upload);
        xhr.setRequestHeader("Authorization", "Bearer " + TOKEN);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
        xhr.upload.onprogress = function (e) { if (e.lengthComputable) fill.style.width = Math.max(2, Math.round(e.loaded / e.total * 100)) + "%"; };
        xhr.onload = function () {
          var res = {}; try { res = JSON.parse(xhr.responseText || "{}"); } catch (e) {}
          if (xhr.status >= 200 && xhr.status !== 204 && xhr.status < 300 && res.ok) {
            busy = false; fill.style.width = "100%"; share.textContent = "Shared";
            setTimeout(function () { location.reload(); }, 700);
          } else fail(res.error || "Upload failed. Please try again.");
        };
        xhr.onerror = function () { fail("Upload failed. Check your connection and try again."); };
        xhr.onabort = function () { busy = false; };
        xhr.send(file);
      })
      .catch(function (e) { if (e && e.message) fail(e.message); });
  };

  var top = document.querySelector("#mr .mr-top");
  if (top) {
    var plus = el("button", "mr-ib"); plus.type = "button"; plus.setAttribute("aria-label", "Create a reel");
    plus.appendChild(svg(["M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z", "M12 8v8M8 12h8"]));
    plus.onclick = pick;
    top.insertBefore(plus, top.lastChild);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".mr-empty button");
    if (b && /create/i.test(b.textContent || "")) { e.preventDefault(); e.stopPropagation(); pick(); }
  }, true);
  function relabel() { document.querySelectorAll(".mr-empty button").forEach(function (b) { if (/create a post/i.test(b.textContent || "")) b.textContent = "Create a reel"; }); }
  var feed = document.querySelector("#mr .mr-feed");
  if (feed) new MutationObserver(relabel).observe(feed, { childList: true });
  relabel();
})();
