/* MILAN: post composer (photo / video / audio / file upload) + home feed */
(function () {
  'use strict';
  var MAX = 500 * 1024 * 1024;
  var MODES = { private: ['🔒', 'Only me'], friends: ['👥', 'Friends'], public: ['🌍', 'Public'] };
  var EXT = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', pdf: 'application/pdf', txt: 'text/plain' };
  var input, textarea, pubBtn, vis, prev, prog, err, objUrl = null, busy = false, pubLabel = 'Publish';
  var F = { scope: 'home', before: null, loading: false, done: false, rid: 0, count: 0 };
  var feedList, feedState;

  var CSS = [
    '#selectedFileName{display:none!important}',
    '#milanFeedList{display:none!important}',
    '#mcVis{height:40px;border-radius:999px;border:1px solid var(--line,rgba(127,127,127,.3));background:var(--card,rgba(127,127,127,.12));color:inherit;font:inherit;font-size:13px;font-weight:700;padding:0 10px;margin-right:8px;max-width:140px}',
    '#mcPreview{display:none;position:relative;margin:10px 0 0;border-radius:14px;overflow:hidden;border:1px solid var(--line,rgba(127,127,127,.3));background:rgba(127,127,127,.12)}',
    '#mcPreview img,#mcPreview video{display:block;width:100%;max-height:320px;object-fit:contain;background:#000}',
    '#mcPreview audio{display:block;width:100%}',
    '#mcPreview .mc-file{display:flex;gap:10px;align-items:center;padding:14px;font-size:14px;font-weight:700;word-break:break-all}',
    '#mcPreview .mc-x{position:absolute;top:8px;right:8px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:16px;cursor:pointer}',
    '#mcProg{display:none;height:6px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden;margin-top:10px}',
    '#mcProg i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8b5cf6,#d946ef);transition:width .15s}',
    '#mcErr{display:none;color:#ef4444;font-size:13px;font-weight:700;margin-top:8px}',
    '#mcFeed{margin-top:12px}',
    '#mcFeed .mc-tabs{display:flex;gap:8px;margin-bottom:12px;overflow-x:auto}',
    '#mcFeed .mc-tab{flex:0 0 auto;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line,rgba(127,127,127,.3));background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:800;cursor:pointer}',
    '#mcFeed .mc-tab.on{background:linear-gradient(135deg,#8b5cf6,#d946ef);color:#fff;border-color:transparent}',
    '#mcFeed .mc-post{margin-bottom:14px;padding:14px;border-radius:18px;background:var(--card,rgba(127,127,127,.1));border:1px solid var(--line,rgba(127,127,127,.25))}',
    '#mcFeed .mc-ph{display:flex;align-items:center;gap:10px}',
    '#mcFeed .mc-pav{width:42px;height:42px;flex:0 0 42px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:linear-gradient(135deg,#8b5cf6,#d946ef);color:#fff;font-weight:800}',
    '#mcFeed .mc-pav img{width:100%;height:100%;object-fit:cover;display:block}',
    '#mcFeed .mc-who{flex:1;min-width:0}',
    '#mcFeed .mc-pn{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#mcFeed .mc-pt{font-size:13px;color:var(--muted,#9aa7c2)}',
    '#mcFeed .mc-del{border:0;background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:700;padding:8px;min-height:40px;cursor:pointer;opacity:.8}',
    '#mcFeed .mc-text{margin-top:10px;font-size:15px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}',
    '#mcFeed .mc-media{margin-top:10px;border-radius:14px;overflow:hidden;background:#000}',
    '#mcFeed .mc-media img,#mcFeed .mc-media video{display:block;width:100%;max-height:70vh;object-fit:contain;background:#000}',
    '#mcFeed .mc-media audio{display:block;width:100%;background:transparent}',
    '#mcFeed .mc-fcard{display:flex;gap:10px;align-items:center;padding:14px;margin-top:10px;border-radius:14px;border:1px solid var(--line,rgba(127,127,127,.3));color:inherit;text-decoration:none;font-weight:700;font-size:14px;word-break:break-all}',
    '#mcFeed .mc-fstate{text-align:center;padding:14px 8px;font-size:13px;color:var(--muted,#9aa7c2)}'
  ].join('');

  function token() { try { return localStorage.getItem('milan_token') || ''; } catch (e) { return ''; } }
  function H(x) { var h = { Authorization: 'Bearer ' + token(), Accept: 'application/json' }; for (var k in (x || {})) h[k] = x[k]; return h; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function fmtBytes(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function ago(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'Just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    return new Date(iso).toLocaleDateString();
  }
  function mimeOf(f) {
    if (f.type) return f.type.split(';')[0];
    var m = /\.([A-Za-z0-9]+)$/.exec(f.name || '');
    return (m && EXT[m[1].toLowerCase()]) || 'application/octet-stream';
  }
  function kindOf(mime) {
    return /^image\/(jpeg|png|webp|gif|avif)$/.test(mime) ? 'image'
      : /^video\/(mp4|webm|quicktime|3gpp)$/.test(mime) ? 'video'
      : /^audio\/(mpeg|mp3|mp4|aac|wav|webm|ogg|x-m4a)$/.test(mime) ? 'audio' : 'file';
  }
  function toast(text, bad) {
    var old = document.getElementById('mc-toast'); if (old) old.remove();
    var t = el('div', null, text); t.id = 'mc-toast'; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 24px);transform:translate(-50%,24px);opacity:0;z-index:2147483000;max-width:90vw;box-sizing:border-box;padding:12px 18px;border-radius:14px;color:#fff;font:700 14px/1.3 sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);transition:transform .35s cubic-bezier(.2,1.1,.3,1),opacity .25s ease;pointer-events:none;text-align:center;background:' + (bad ? '#7f1d1d' : '#14532d');
    document.body.appendChild(t);
    requestAnimationFrame(function () { requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translate(-50%,0)'; }); });
    setTimeout(function () { t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 300); }, 2600);
  }
  function showErr(msg) { if (!err) return; err.textContent = msg ? '\u26A0 ' + msg : ''; err.style.display = msg ? 'block' : 'none'; }
  function setProg(p, on) { if (!prog) return; prog.style.display = on ? 'block' : 'none'; prog.firstChild.style.width = Math.round(p * 100) + '%'; }
  function setBtn(text, dis) { pubBtn.textContent = text; pubBtn.disabled = dis; }
  function setVis(mode) { vis.value = mode; try { localStorage.setItem('milan_post_vis', mode); } catch (e) {} toast('Who can see: ' + MODES[mode][1]); }
  function block(e) { e.preventDefault(); e.stopImmediatePropagation(); }

  function clearPreview() {
    if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (e) {} objUrl = null; }
    if (prev) { prev.textContent = ''; prev.style.display = 'none'; }
  }
  function onPick() {
    var f = input.files && input.files[0];
    clearPreview();
    if (!f) return;
    if (f.size > MAX) { showErr('This file is too large (max 500 MB).'); input.value = ''; return; }
    showErr('');
    var mime = mimeOf(f), kind = kindOf(mime);
    objUrl = URL.createObjectURL(f);
    if (kind === 'image') { var im = el('img'); im.src = objUrl; im.alt = ''; prev.appendChild(im); }
    else if (kind === 'video') { var v = el('video'); v.src = objUrl + '#t=0.1'; v.controls = true; v.muted = true; v.playsInline = true; v.preload = 'metadata'; prev.appendChild(v); }
    else if (kind === 'audio') { var a = el('audio'); a.src = objUrl; a.controls = true; prev.appendChild(a); }
    else { var fr = el('div', 'mc-file'); fr.appendChild(el('span', null, '📄')); fr.appendChild(el('span', null, f.name + ' · ' + fmtBytes(f.size))); prev.appendChild(fr); }
    var x = el('button', 'mc-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Remove');
    x.addEventListener('click', function () { input.value = ''; clearPreview(); });
    prev.appendChild(x);
    prev.style.display = 'block';
  }
  function pick(accept) { input.accept = accept; input.click(); }

  function putFile(url, file, onProg) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('PUT', url, true);
      x.timeout = 1800000;
      x.setRequestHeader('Authorization', 'Bearer ' + token());
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = function (e) { if (e.lengthComputable) onProg(e.loaded / e.total); };
      x.onload = function () {
        var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300) return resolve(j);
        var m = j.error || (x.status === 413 ? 'File is too large for the server.' : 'Upload failed (' + x.status + ').');
        if (j.upgrade) m += ' Upgrade your storage to continue.';
        reject(new Error(m));
      };
      x.onerror = function () { reject(new Error('Network error during upload. Please try again.')); };
      x.ontimeout = function () { reject(new Error('Upload timed out.')); };
      x.send(file);
    });
  }

  async function publish() {
    if (busy) return;
    var text = textarea.value.trim(), f = input.files && input.files[0];
    if (!text && !f) { showErr('Write something or choose a photo/video first.'); return; }
    busy = true; showErr(''); setBtn('Publishing…', true); setProg(0, !!f);
    var postId = null;
    try {
      var r = await fetch('/api/posts', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify({ text: text, accessMode: vis.value, media: f ? { name: f.name, mime: mimeOf(f), size: f.size } : null }) });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error((j.error || 'Could not publish (' + r.status + ').') + (j.upgrade ? ' Upgrade your storage to continue.' : ''));
      postId = j.id;
      if (f) await putFile('/api/posts/' + postId + '/media', f, function (p) { setBtn('Uploading ' + Math.round(p * 100) + '%', true); setProg(p, true); });
      textarea.value = ''; textarea.dispatchEvent(new Event('input', { bubbles: true }));
      input.value = ''; clearPreview();
      toast('Posted \u2713');
      loadFeed(true);
    } catch (e) {
      if (postId && f) fetch('/api/posts/' + postId, { method: 'DELETE', headers: H() }).catch(function () {});
      showErr(e && e.message ? e.message : 'Publish failed.');
    } finally { busy = false; setBtn(pubLabel, false); setProg(0, false); }
  }

  function mountComposer() {
    var comp = document.querySelector('.composer');
    input = document.getElementById('mediaFile'); textarea = document.getElementById('postText'); pubBtn = document.getElementById('publishBtn');
    if (!comp || !input || !textarea || !pubBtn) return false;
    if (document.getElementById('mcVis')) return true;
    pubLabel = pubBtn.textContent || 'Publish';
    vis = el('select'); vis.id = 'mcVis'; vis.setAttribute('aria-label', 'Who can see this post');
    Object.keys(MODES).forEach(function (k) { var o = el('option', null, MODES[k][0] + ' ' + MODES[k][1]); o.value = k; vis.appendChild(o); });
    try { vis.value = localStorage.getItem('milan_post_vis') || 'private'; } catch (e) { vis.value = 'private'; }
    if (!vis.value) vis.value = 'private';
    vis.addEventListener('change', function () { try { localStorage.setItem('milan_post_vis', vis.value); } catch (e) {} });
    pubBtn.parentNode.insertBefore(vis, pubBtn);
    prev = el('div'); prev.id = 'mcPreview';
    var row = comp.querySelector('.composer-row') || textarea.parentNode;
    row.parentNode.insertBefore(prev, row.nextSibling);
    var bottom = comp.querySelector('.composer-bottom') || pubBtn.parentNode;
    prog = el('div'); prog.id = 'mcProg'; prog.appendChild(el('i'));
    err = el('div'); err.id = 'mcErr';
    bottom.parentNode.insertBefore(prog, bottom.nextSibling);
    bottom.parentNode.insertBefore(err, prog.nextSibling);
    input.addEventListener('change', onPick);
    return true;
  }

  /* ---------- feed ---------- */
  function mediaEl(m) {
    var src = m.url + '?t=' + encodeURIComponent(token());
    var box = el('div', 'mc-media');
    function asFile() {
      var a = el('a', 'mc-fcard'); a.href = src; a.setAttribute('download', m.name || 'file');
      a.appendChild(el('span', null, '📄')); a.appendChild(el('span', null, (m.name || 'File') + ' · ' + fmtBytes(m.bytes) + ' · Download'));
      return a;
    }
    if (m.kind === 'image') {
      var im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = src;
      im.addEventListener('click', function () { window.open(src, '_blank'); });
      im.onerror = function () { box.replaceWith(asFile()); };
      box.appendChild(im);
    } else if (m.kind === 'video') {
      var v = el('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = src + '#t=0.1';
      v.onerror = function () { box.replaceWith(asFile()); };
      box.appendChild(v);
    } else if (m.kind === 'audio') {
      var a = el('audio'); a.controls = true; a.preload = 'none'; a.src = src; box.appendChild(a);
    } else { return asFile(); }
    return box;
  }
  function card(p) {
    var c = el('article', 'mc-post');
    var head = el('div', 'mc-ph'), av = el('div', 'mc-pav');
    var ini = String(p.name || 'M').trim().charAt(0).toUpperCase() || 'M';
    if (p.avatar) {
      var im = new Image(); im.alt = ''; im.src = p.avatar;
      im.onerror = function () { im.remove(); av.textContent = ini; };
      av.appendChild(im);
    } else { av.textContent = ini; }
    var who = el('div', 'mc-who');
    who.appendChild(el('div', 'mc-pn', p.name || 'MILAN user'));
    var md = MODES[p.accessMode] || MODES.private;
    who.appendChild(el('div', 'mc-pt', ago(p.createdAt) + ' · ' + md[0] + ' ' + md[1]));
    head.appendChild(av); head.appendChild(who);
    if (p.mine) {
      var del = el('button', 'mc-del', '🗑'); del.type = 'button'; del.title = 'Delete post'; var armed = false;
      del.addEventListener('click', function () {
        if (!armed) { armed = true; del.textContent = 'Tap again to delete'; setTimeout(function () { armed = false; del.textContent = '🗑'; }, 3000); return; }
        fetch('/api/posts/' + p.id, { method: 'DELETE', headers: H() }).then(function (r) {
          if (r.ok) { c.remove(); toast('Post deleted'); } else { toast('Could not delete', true); }
        }).catch(function () { toast('Could not delete', true); });
      });
      head.appendChild(del);
    }
    c.appendChild(head);
    if (p.text) c.appendChild(el('div', 'mc-text', p.text));
    if (p.media) c.appendChild(mediaEl(p.media));
    if (p.youtube) c.appendChild(ytEl(p.youtube));
    c.appendChild(actionsEl(p, c));
    return c;
  }
  function emptyText() { return F.scope === 'mine' ? 'You have not posted yet.' : (F.scope === 'public' ? 'No public posts yet.' : 'No posts yet. Share something above!'); }
  function loadFeed(reset) {
    if (!feedList) return;
    if (reset) { F.rid++; F.before = null; F.done = false; F.loading = false; F.count = 0; feedList.textContent = ''; }
    if (F.loading || F.done) return;
    F.loading = true;
    var rid = F.rid;
    feedState.textContent = F.count ? 'Loading more…' : 'Loading…';
    fetch('/api/posts?scope=' + F.scope + '&limit=10' + (F.before ? '&before=' + F.before : ''), { headers: H(), cache: 'no-store' })
      .then(function (r) { if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); })
      .then(function (j) {
        if (rid !== F.rid) return;
        (j.items || []).forEach(function (p) { feedList.appendChild(card(p)); F.count++; });
        if (j.nextBefore) F.before = j.nextBefore;
        F.done = !j.hasMore; F.loading = false;
        feedState.textContent = F.count ? (F.done ? 'You\u2019re all caught up' : '') : emptyText();
        feedState.onclick = null;
        setTimeout(checkMore, 50);
      })
      .catch(function (e) {
        if (rid !== F.rid) return;
        F.loading = false;
        feedState.textContent = (e && e.status === 401) ? 'Could not verify login. Please refresh the page.' : 'Could not load posts. Tap to retry.';
        if (!(e && e.status === 401)) feedState.onclick = function () { feedState.onclick = null; loadFeed(false); };
      });
  }
  function checkMore() {
    if (F.done || F.loading || !feedState || feedState.offsetParent === null) return;
    if (feedState.getBoundingClientRect().top < window.innerHeight + 600) loadFeed(false);
  }
  function mountFeed() {
    var sec = document.getElementById('milanHomeFeed'), old = document.getElementById('milanFeedList');
    if (!sec || !old) return false;
    if (document.getElementById('mcFeed')) return true;
    var root = el('div'); root.id = 'mcFeed';
    var tabs = el('div', 'mc-tabs');
    [['home', 'Home'], ['mine', 'My posts'], ['public', 'Public']].forEach(function (t) {
      var b = el('button', 'mc-tab' + (t[0] === F.scope ? ' on' : ''), t[1]); b.type = 'button';
      b.addEventListener('click', function () {
        F.scope = t[0];
        Array.prototype.forEach.call(tabs.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on'); loadFeed(true);
      });
      tabs.appendChild(b);
    });
    feedList = el('div'); feedState = el('div', 'mc-fstate');
    root.appendChild(tabs); root.appendChild(feedList); root.appendChild(feedState);
    old.parentNode.insertBefore(root, old);
    window.addEventListener('scroll', checkMore, { passive: true });
    loadFeed(true);
    return true;
  }

  /* ---------- YouTube: search via MILAN server, video loads only on tap ---------- */
  var YT_CSS = '.mc-yt{margin-top:10px;border-radius:14px;overflow:hidden;background:rgba(0,0,0,.35)}' +
    '.mc-yt-thumb{position:relative;display:block;width:100%;aspect-ratio:16/9;padding:0;border:0;margin:0;background:#000;cursor:pointer}' +
    '.mc-yt-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.mc-yt-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;background:rgba(124,58,237,.92);color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;padding-left:4px;box-shadow:0 6px 20px rgba(0,0,0,.45)}' +
    '.mc-yt iframe{display:block;width:100%;aspect-ratio:16/9;border:0}' +
    '.mc-yt-meta{padding:9px 12px 11px}' +
    '.mc-yt-title{font-weight:700;font-size:14px;line-height:1.35;color:#f0e6ff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.mc-yt-ch{font-size:12px;color:#a78bfa;margin-top:3px}' +
    '#mcYtSheet{position:fixed;inset:0;z-index:10000;background:rgba(5,3,15,.6);display:flex;align-items:flex-end;justify-content:center;animation:mcYtFade .2s ease}' +
    '.mc-yts{width:100%;max-width:560px;max-height:85vh;height:min(85vh,680px);display:flex;flex-direction:column;background:#160f2e;border:1px solid rgba(167,139,250,.25);border-radius:20px 20px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.5);animation:mcYtUp .25s ease}' +
    '@media(min-width:700px){#mcYtSheet{align-items:center}.mc-yts{border-radius:20px}}' +
    '.mc-yts-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}' +
    '.mc-yts-h{font-weight:800;font-size:16px;color:#f0e6ff}' +
    '.mc-yts-x{background:rgba(255,255,255,.08);border:0;color:#f0e6ff;width:34px;height:34px;border-radius:50%;font-size:15px;cursor:pointer}' +
    '.mc-yts-f{display:flex;gap:8px}' +
    '.mc-yts-f input{flex:1;min-width:0;padding:11px 14px;border-radius:12px;border:1px solid rgba(167,139,250,.35);background:rgba(255,255,255,.06);color:#f0e6ff;font-size:16px;outline:none}' +
    '.mc-yts-f button{padding:0 16px;border:0;border-radius:12px;background:linear-gradient(135deg,#7c3aed,#245dff);color:#fff;font-weight:700;cursor:pointer}' +
    '.mc-yts-st{font-size:12px;color:#a78bfa;margin:10px 2px}' +
    '.mc-yts-list{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px}.mc-yts-row img{flex:none;aspect-ratio:16/9}' +
    '.mc-yts-row{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:6px;border:1px solid transparent;border-radius:12px;background:rgba(255,255,255,.04);color:inherit;cursor:pointer}' +
    '.mc-yts-row:hover,.mc-yts-row:focus-visible{border-color:rgba(167,139,250,.5)}' +
    '.mc-yts-row:disabled{opacity:.5}' +
    '.mc-yts-row img{width:112px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none;background:#000}' +
    '.mc-yts-tx{display:flex;flex-direction:column;min-width:0}' +
    '.mc-yts-tx b{font-size:13.5px;color:#f0e6ff;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.mc-yts-tx small{font-size:12px;color:#a78bfa;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '@keyframes mcYtUp{from{transform:translateY(30px);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes mcYtFade{from{opacity:0}to{opacity:1}}' +
    'html body #mcYtSheet button.mc-yts-row{background:rgba(124,58,237,.14)!important;background-image:none!important;border:1px solid rgba(167,139,250,.28)!important;color:#f0e6ff!important;box-shadow:none!important;text-transform:none!important;font-weight:400!important}' +
    'html body #mcYtSheet button.mc-yts-row:hover,html body #mcYtSheet button.mc-yts-row:focus-visible,html body #mcYtSheet button.mc-yts-row:active{background:rgba(124,58,237,.28)!important;border-color:rgba(167,139,250,.6)!important}' +
    'html body #mcYtSheet .mc-yts-tx b{color:#f0e6ff!important}html body #mcYtSheet .mc-yts-tx small{color:#a78bfa!important}' +
    'html body #mcYtSheet .mc-yts-f button{background:linear-gradient(135deg,#7c3aed,#245dff)!important;color:#fff!important;border:0!important;box-shadow:none!important}' +
    'html body #mcYtSheet .mc-yts-x{background:rgba(255,255,255,.08)!important;color:#f0e6ff!important;border:0!important;box-shadow:none!important}' +
    'html body #mcFeed button.mc-yt-thumb{background:#000!important;background-image:none!important;border:0!important;padding:0!important;border-radius:0!important;box-shadow:none!important}' +
    'html body #mcFeed .mc-yt{position:relative!important}' +
    'html body #mcFeed button.mc-yt-thumb{position:relative!important;display:block!important;width:100%!important;height:auto!important;aspect-ratio:16/9!important;overflow:hidden!important;margin:0!important}' +
    'html body #mcFeed button.mc-yt-thumb img{position:absolute!important;top:0!important;left:0!important;width:100%!important;height:100%!important;object-fit:cover!important;margin:0!important;display:block!important}' +
    'html body #mcFeed button.mc-yt-thumb .mc-yt-play{position:absolute!important;top:50%!important;left:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;width:60px!important;height:60px!important;margin:0!important;padding:0!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;border-radius:50%!important;background:rgba(124,58,237,.92)!important;box-shadow:0 6px 20px rgba(0,0,0,.45)!important;z-index:2!important;line-height:0!important}' +
    'html body #mcFeed button.mc-yt-thumb .mc-yt-play svg{display:block!important;width:26px!important;height:26px!important;margin:0!important}';
  function ytCss() {
    if (document.getElementById('mc-yt-css')) return;
    var s = document.createElement('style'); s.id = 'mc-yt-css'; s.textContent = YT_CSS; document.head.appendChild(s);
  }
  function ytStopAll() {
    Array.prototype.forEach.call(document.querySelectorAll('#mcFeed .mc-yt'), function (b) { if (b._reset) b._reset(); });
  }
  function ytEl(y) {
    ytCss();
    var box = document.createElement('div'); box.className = 'mc-yt';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mc-yt-thumb'; b.setAttribute('aria-label', 'Play ' + (y.title || 'video'));
    var im = new Image(); im.alt = ''; im.loading = 'lazy'; im.src = '/api/yt/thumb/' + encodeURIComponent(y.id);
    var pl = document.createElement('span'); pl.className = 'mc-yt-play'; pl.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#fff"/></svg>';
    b.appendChild(im); b.appendChild(pl);
    var meta = document.createElement('div'); meta.className = 'mc-yt-meta';
    var t = document.createElement('div'); t.className = 'mc-yt-title'; t.textContent = '\uD83C\uDFB5 ' + (y.title || 'YouTube');
    var ch = document.createElement('div'); ch.className = 'mc-yt-ch'; ch.textContent = (y.channel ? y.channel + ' \u00B7 ' : '') + 'YouTube';
    meta.appendChild(t); meta.appendChild(ch);
    box._reset = function () { var f = box.querySelector('iframe'); if (f) box.replaceChild(b, f); };
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('#mcFeed video,#mcFeed audio'), function (m) { m.pause(); });
      ytStopAll();
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(y.id) + '?autoplay=1&playsinline=1&rel=0';
      f.title = y.title || 'YouTube';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      box.replaceChild(f, b);
    });
    box.appendChild(b); box.appendChild(meta);
    return box;
  }
  async function postYouTube(y) {
    if (busy) throw new Error('Please wait, another post is publishing.');
    if (!textarea || !vis) throw new Error('Composer is not ready. Refresh the page.');
    busy = true;
    try {
      var r = await fetch('/api/posts', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text: textarea.value.trim(), accessMode: vis.value, youtube: { id: y.id, title: y.title, channel: y.channel } }) });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(j.error || 'Could not publish (' + r.status + ').');
      textarea.value = ''; textarea.dispatchEvent(new Event('input', { bubbles: true }));
      toast('Added to your feed \u2713');
      loadFeed(true);
    } finally { busy = false; }
  }
  function ytPicker() {
    ytCss();
    var old = document.getElementById('mcYtSheet'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'mcYtSheet';
    var sh = document.createElement('div'); sh.className = 'mc-yts'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Add from YouTube');
    var top = document.createElement('div'); top.className = 'mc-yts-top';
    var h = document.createElement('div'); h.className = 'mc-yts-h'; h.textContent = '\uD83C\uDFB5 Add from YouTube';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'mc-yts-x'; x.textContent = '\u2715'; x.setAttribute('aria-label', 'Close');
    top.appendChild(h); top.appendChild(x);
    var form = document.createElement('form'); form.className = 'mc-yts-f';
    var q = document.createElement('input'); q.type = 'search'; q.placeholder = 'Song or artist name\u2026'; q.maxLength = 100; q.autocomplete = 'off'; q.setAttribute('enterkeyhint', 'search');
    var go = document.createElement('button'); go.type = 'submit'; go.textContent = 'Search';
    form.appendChild(q); form.appendChild(go);
    var who = vis && vis.selectedIndex > -1 ? vis.options[vis.selectedIndex].text : 'Private';
    var st = document.createElement('div'); st.className = 'mc-yts-st'; st.textContent = 'Type a name and tap Search. Visible to: ' + who;
    var list = document.createElement('div'); list.className = 'mc-yts-list';
    sh.appendChild(top); sh.appendChild(form); sh.appendChild(st); sh.appendChild(list);
    ov.appendChild(sh); document.body.appendChild(ov);
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { ov.remove(); document.removeEventListener('keydown', onKey); }
    document.addEventListener('keydown', onKey);
    x.addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    var rid = 0;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var s = q.value.trim();
      if (s.length < 2) { st.textContent = 'Type at least 2 characters.'; return; }
      var my = ++rid; list.textContent = ''; st.textContent = 'Searching\u2026'; requestAnimationFrame(function () { setTimeout(function () { q.blur(); }, 0); });
      fetch('/api/yt/search?q=' + encodeURIComponent(s), { headers: H(), cache: 'no-store' })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Search failed (' + r.status + ').'); return j; }); })
        .then(function (j) {
          if (my !== rid) return;
          var items = j.items || [];
          st.textContent = items.length ? 'Tap a song to add it to your feed. (' + who + ')' : 'No results. Try another name.';
          items.forEach(function (y) {
            var row = document.createElement('button'); row.type = 'button'; row.className = 'mc-yts-row';
            var im = new Image(); im.alt = ''; im.loading = 'lazy'; im.src = '/api/yt/thumb/' + encodeURIComponent(y.id);
            var tx = document.createElement('span'); tx.className = 'mc-yts-tx';
            var a = document.createElement('b'); a.textContent = y.title;
            var c = document.createElement('small'); c.textContent = y.channel || 'YouTube';
            tx.appendChild(a); tx.appendChild(c); row.appendChild(im); row.appendChild(tx);
            row.addEventListener('click', function () {
              Array.prototype.forEach.call(list.children, function (z) { z.disabled = true; });
              st.textContent = 'Adding\u2026';
              postYouTube(y).then(close).catch(function (err) {
                Array.prototype.forEach.call(list.children, function (z) { z.disabled = false; });
                st.textContent = err && err.message ? err.message : 'Could not add. Try again.';
              });
            });
            list.appendChild(row);
          });
        })
        .catch(function (err) { if (my === rid) st.textContent = err && err.message ? err.message : 'Search failed.'; });
    });
    setTimeout(function () { q.focus(); }, 60);
  }
  window.milanYouTubePicker = ytPicker;
  document.addEventListener('play', function (e) { if (e.target && e.target.closest && e.target.closest('#mcFeed')) ytStopAll(); }, true);

  /* ---------- post actions: like, comment, share, save ---------- */
  var SV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICON = {
    like: SV + '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    comment: SV + '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg>',
    share: SV + '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>',
    save: SV + '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    repost: SV + '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    copy: SV + '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    send: SV + '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>'
  };
  var ACT_CSS = '.mc-acts{display:flex;align-items:center;gap:2px;margin-top:10px;padding-top:6px;border-top:1px solid rgba(167,139,250,.15)}' +
    'html body #mcFeed button.mc-act{display:inline-flex!important;align-items:center!important;gap:5px!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;color:#cbbcf6!important;padding:7px 9px!important;margin:0!important;border-radius:10px!important;font-size:13px!important;font-weight:600!important;min-width:0!important;width:auto!important;height:auto!important;line-height:1!important;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    'html body #mcFeed button.mc-act:hover{background:rgba(124,58,237,.14)!important;color:#f0e6ff!important}' +
    '.mc-ai{display:inline-flex;width:19px;height:19px}.mc-ai svg{width:19px;height:19px;display:block}' +
    'html body #mcFeed button.mc-like.on{color:#ff4d8d!important}.mc-like.on svg{fill:#ff4d8d}.mc-like.on .mc-ai{animation:mcPop .3s ease}' +
    'html body #mcFeed button.mc-save.on{color:#a78bfa!important}.mc-save.on svg{fill:#a78bfa}' +
    '@keyframes mcPop{0%{transform:scale(1)}50%{transform:scale(1.3)}100%{transform:scale(1)}}' +
    '.mc-asp{flex:1}' +
    '.mc-cmts{margin-top:8px;padding:10px;border-radius:12px;background:rgba(124,58,237,.08);border:1px solid rgba(167,139,250,.15)}' +
    '.mc-clist{max-height:320px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px}' +
    '.mc-c{display:flex;gap:8px;align-items:flex-start}' +
    '.mc-cav{width:30px;height:30px;border-radius:50%;overflow:hidden;flex:none;background:#7c3aed;color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}' +
    '.mc-cav img{width:100%;height:100%;object-fit:cover}' +
    '.mc-cb{min-width:0;flex:1}' +
    '.mc-ch{display:flex;align-items:center;gap:8px;font-size:12px;color:#a78bfa}.mc-ch b{color:#f0e6ff;font-size:13px}' +
    '.mc-ct{font-size:14px;color:#e9ddff;line-height:1.4;white-space:pre-wrap;word-break:break-word;margin-top:2px}' +
    'html body #mcFeed button.mc-cdel{margin-left:auto!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;color:#f87171!important;font-size:11px!important;padding:2px 4px!important;width:auto!important;min-width:0!important;height:auto!important;cursor:pointer}' +
    '.mc-cst{font-size:12px;color:#a78bfa;margin:6px 2px}.mc-cst:empty{display:none}' +
    '.mc-cf{display:flex;gap:8px;margin-top:8px}' +
    '.mc-cf input{flex:1;min-width:0;padding:10px 14px;border-radius:20px;border:1px solid rgba(167,139,250,.35);background:rgba(255,255,255,.06);color:#f0e6ff;font-size:16px;outline:none}' +
    'html body #mcFeed button.mc-csend{width:40px!important;height:40px!important;min-width:0!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:linear-gradient(135deg,#7c3aed,#245dff)!important;color:#fff!important;display:flex!important;align-items:center!important;justify-content:center!important;box-shadow:none!important;flex:none}' +
    'html body #mcFeed button.mc-csend svg{width:18px;height:18px}html body #mcFeed button.mc-csend:disabled{opacity:.5}' +
    'html body #mcFeed button.mc-repost.on{color:#34d399!important}';
  function actCss() {
    if (document.getElementById('mc-act-css')) return;
    var s = document.createElement('style'); s.id = 'mc-act-css'; s.textContent = ACT_CSS; document.head.appendChild(s);
  }
  function fmtN(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); }
  function savedIds() { try { return JSON.parse(localStorage.getItem('milan_saved_posts') || '[]') || []; } catch (e) { return []; } }
  function setSaved(ids) { try { localStorage.setItem('milan_saved_posts', JSON.stringify(ids.slice(-500))); } catch (e) {} }
  function jsonOrThrow(r, msg) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || msg); return j; }); }
  function actBtn(cls, icon, label, count) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mc-act ' + cls; b.title = label; b.setAttribute('aria-label', label);
    var i = document.createElement('span'); i.className = 'mc-ai'; i.innerHTML = icon; b.appendChild(i);
    if (count !== undefined) { var n = document.createElement('span'); n.className = 'mc-an'; n.textContent = count > 0 ? fmtN(count) : ''; b.appendChild(n); b._n = n; }
    return b;
  }
  function actionsEl(p, c) {
    actCss();
    var bar = document.createElement('div'); bar.className = 'mc-acts';
    var likes = Number(p.likes || 0), liked = !!p.liked;
    var lb = actBtn('mc-like' + (liked ? ' on' : ''), ICON.like, liked ? 'Unlike' : 'Like', likes);
    var cb = actBtn('mc-cmt', ICON.comment, 'Comment', Number(p.comments || 0));
    var sb = actBtn('mc-share', ICON.share, 'Share');
    var saved = savedIds().indexOf(p.id) > -1;
    var vb = actBtn('mc-save' + (saved ? ' on' : ''), ICON.save, saved ? 'Saved' : 'Save');
    function paintLike() { lb.classList.toggle('on', liked); lb.title = liked ? 'Unlike' : 'Like'; lb.setAttribute('aria-label', lb.title); lb._n.textContent = likes > 0 ? fmtN(likes) : ''; }
    var likeBusy = false;
    lb.addEventListener('click', function () {
      if (likeBusy) return; likeBusy = true;
      liked = !liked; likes += liked ? 1 : -1; paintLike();
      fetch('/api/posts/' + encodeURIComponent(p.id) + '/like', { method: 'POST', headers: H() })
        .then(function (r) { return jsonOrThrow(r, 'Could not update like'); })
        .then(function (j) { liked = !!j.liked; likes = Number(j.likes) || 0; paintLike(); })
        .catch(function (e) { liked = !liked; likes += liked ? 1 : -1; paintLike(); toast(e.message || 'Could not update like', true); })
        .then(function () { likeBusy = false; });
    });
    var panel = null;
    cb.addEventListener('click', function () {
      if (panel) { panel.remove(); panel = null; return; }
      panel = commentsEl(p, function (n) { cb._n.textContent = n > 0 ? fmtN(n) : ''; });
      c.appendChild(panel);
    });
    sb.addEventListener('click', function () {
      var t = String(p.text || '').slice(0, 280);
      if (p.youtube) t = (t ? t + '\n' : '') + (p.youtube.title || 'YouTube') + ' https://youtu.be/' + p.youtube.id;
      var data = { title: 'MILAN', text: (t ? t + '\n\n' : '') + 'Shared from MILAN', url: 'https://milanlife.in/' };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      var all = data.text + ' ' + data.url;
      (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject(new Error('no clipboard')))
        .then(function () { toast('Copied to clipboard'); }).catch(function () { toast('Could not share', true); });
    });
    vb.addEventListener('click', function () {
      var ids = savedIds(), i = ids.indexOf(p.id), on = i < 0;
      if (on) ids.push(p.id); else ids.splice(i, 1);
      setSaved(ids);
      vb.classList.toggle('on', on); vb.title = on ? 'Saved' : 'Save'; vb.setAttribute('aria-label', vb.title);
      toast(on ? 'Saved on this device' : 'Removed from saved');
    });
    var sp = document.createElement('span'); sp.className = 'mc-asp';
    var rb = null;
    if (!p.mine && !p.media && (p.text || p.youtube)) {
      rb = actBtn('mc-repost', ICON.repost, 'Repost');
      var rArmed = false, rBusy = false;
      rb.addEventListener('click', function () {
        if (rBusy) return;
        var who = vis && vis.selectedIndex > -1 ? vis.options[vis.selectedIndex].text : 'Private';
        if (!rArmed) { rArmed = true; toast('Tap Repost again to post it on your feed (' + who + ')'); setTimeout(function () { rArmed = false; }, 3000); return; }
        rArmed = false; rBusy = true;
        var txt = 'Reposted from ' + (p.name || 'MILAN user') + (p.text ? ':\n' + p.text : '');
        fetch('/api/posts', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ text: txt.slice(0, 5000), accessMode: vis ? vis.value : 'private', youtube: p.youtube || null }) })
          .then(function (r) { return jsonOrThrow(r, 'Could not repost'); })
          .then(function () { rb.classList.add('on'); toast('Reposted to your feed \u2713'); loadFeed(true); })
          .catch(function (e) { toast(e.message || 'Could not repost', true); })
          .then(function () { rBusy = false; });
      });
    }
    var kb = actBtn('mc-copy', ICON.copy, 'Copy');
    kb.addEventListener('click', function () {
      var t = String(p.text || '');
      if (p.youtube) t = (t ? t + '\n' : '') + (p.youtube.title || 'YouTube') + ' https://youtu.be/' + p.youtube.id;
      if (!t) t = 'https://milanlife.in/';
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')))
        .then(function () { toast('Copied \u2713'); }).catch(function () { toast('Could not copy', true); });
    });
    bar.appendChild(lb); bar.appendChild(cb); if (rb) bar.appendChild(rb); bar.appendChild(sb); bar.appendChild(sp); bar.appendChild(kb); bar.appendChild(vb);
    return bar;
  }
  function commentsEl(p, onCount) {
    var base = '/api/posts/' + encodeURIComponent(p.id) + '/comments';
    var box = document.createElement('div'); box.className = 'mc-cmts';
    var list = document.createElement('div'); list.className = 'mc-clist';
    var st = document.createElement('div'); st.className = 'mc-cst'; st.textContent = 'Loading comments\u2026';
    var f = document.createElement('form'); f.className = 'mc-cf';
    var inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'Write a comment\u2026'; inp.maxLength = 1000; inp.setAttribute('enterkeyhint', 'send');
    var go = document.createElement('button'); go.type = 'submit'; go.className = 'mc-csend'; go.setAttribute('aria-label', 'Send comment'); go.innerHTML = ICON.send;
    f.appendChild(inp); f.appendChild(go);
    box.appendChild(list); box.appendChild(st); box.appendChild(f);
    function empty() { if (!list.children.length) st.textContent = 'No comments yet. Be the first!'; }
    function row(cm) {
      var r = document.createElement('div'); r.className = 'mc-c';
      var av = document.createElement('div'); av.className = 'mc-cav';
      var ini = String(cm.name || 'M').trim().charAt(0).toUpperCase() || 'M';
      var im = new Image(); im.alt = ''; im.src = cm.avatar; im.onerror = function () { im.remove(); av.textContent = ini; }; av.appendChild(im);
      var bd = document.createElement('div'); bd.className = 'mc-cb';
      var hd = document.createElement('div'); hd.className = 'mc-ch';
      var nm = document.createElement('b'); nm.textContent = cm.name || 'MILAN user';
      var tm = document.createElement('span'); tm.textContent = ago(cm.createdAt);
      hd.appendChild(nm); hd.appendChild(tm);
      if (cm.canDelete) {
        var del = document.createElement('button'); del.type = 'button'; del.className = 'mc-cdel'; del.textContent = 'Delete'; var armed = false;
        del.addEventListener('click', function () {
          if (!armed) { armed = true; del.textContent = 'Tap again'; setTimeout(function () { armed = false; del.textContent = 'Delete'; }, 3000); return; }
          fetch(base + '/' + encodeURIComponent(cm.id), { method: 'DELETE', headers: H() })
            .then(function (x) { return jsonOrThrow(x, 'Could not delete'); })
            .then(function (j) { r.remove(); onCount(Number(j.comments) || 0); empty(); })
            .catch(function (e) { toast(e.message || 'Could not delete', true); });
        });
        hd.appendChild(del);
      }
      var tx = document.createElement('div'); tx.className = 'mc-ct'; tx.textContent = cm.text;
      bd.appendChild(hd); bd.appendChild(tx); r.appendChild(av); r.appendChild(bd);
      return r;
    }
    fetch(base, { headers: H(), cache: 'no-store' })
      .then(function (x) { return jsonOrThrow(x, 'Could not load comments.'); })
      .then(function (j) { var items = j.items || []; list.textContent = ''; items.forEach(function (cm) { list.appendChild(row(cm)); }); st.textContent = ''; empty(); onCount(items.length); })
      .catch(function (e) { st.textContent = e.message || 'Could not load comments.'; });
    var sending = false;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = inp.value.trim();
      if (!t || sending) return;
      sending = true; go.disabled = true;
      fetch(base, { method: 'POST', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify({ text: t }) })
        .then(function (x) { return jsonOrThrow(x, 'Could not post comment.'); })
        .then(function (j) { inp.value = ''; st.textContent = ''; list.appendChild(row(j.comment)); onCount(Number(j.comments) || 0); list.scrollTop = list.scrollHeight; })
        .catch(function (e2) { toast(e2.message || 'Could not post comment.', true); })
        .then(function () { sending = false; go.disabled = false; });
    });
    return box;
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#publishBtn,#photoUploadBtn,#fileUploadBtn,#composerGlobeBtn,.composer-tools .tool,#milanFeedRefresh') : null;
    if (!t || !input) return;
    if (t.id === 'publishBtn') { block(e); publish(); }
    else if (t.id === 'photoUploadBtn') { block(e); pick('image/*,video/*'); }
    else if (t.id === 'fileUploadBtn') { block(e); pick('audio/*,video/*,image/*,.pdf,.txt,.zip,.doc,.docx,.xls,.xlsx,.csv'); }
    else if (t.id === 'composerGlobeBtn') { block(e); setVis('public'); }
    else if (t.id === 'milanFeedRefresh') { block(e); loadFeed(true); }
    else if ((t.textContent || '').trim() === '🔒') { block(e); setVis('private'); }
  }, true);
  document.addEventListener('play', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('#mcFeed')) return;
    Array.prototype.forEach.call(document.querySelectorAll('#mcFeed video,#mcFeed audio'), function (m) { if (m !== e.target) m.pause(); });
  }, true);

  function init() {
    var s = document.createElement('style'); s.id = 'mc-post-css'; s.textContent = CSS; document.head.appendChild(s);
    var a = mountComposer(), b = mountFeed();
    if (a && b) return;
    var n = 0, iv = setInterval(function () {
      a = a || mountComposer(); b = b || mountFeed();
      if ((a && b) || ++n > 40) clearInterval(iv);
    }, 500);
  }
  window.mcFeedReload = function () { loadFeed(true); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
