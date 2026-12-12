/* MILAN People v4 (12 Dec 2026): menu -> People. Members list with Follow / Add friend, and a full profile on tap:
   photo, posts, followers, following, follow and friend buttons, and a grid of public posts. */
(function () {
  'use strict';
  function tok() { try { return localStorage.getItem('milan_token') || ''; } catch (e) { return ''; } }
  function myDid() { try { var p = tok().split('.')[1]; p = p.replace(/-/g, '+').replace(/_/g, '/'); while (p.length % 4) p += '='; return JSON.parse(atob(p)).did || ''; } catch (e) { return ''; } }
  function api(u, o) {
    o = o || {}; var h = { Authorization: 'Bearer ' + tok(), Accept: 'application/json' };
    for (var k in (o.headers || {})) h[k] = o.headers[k]; o.headers = h;
    return fetch(u, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status)); return j; }); });
  }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function withTok(u) { return u + (u.indexOf('?') > -1 ? '&' : '?') + 't=' + encodeURIComponent(tok()); }
  var UI = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var css = [
    '.mpl{position:fixed;inset:0;z-index:2147483000;background:#fff;color:#000;display:flex;flex-direction:column;font:400 14px/1.35 ' + UI + '}',
    '.mpl.mpl-pf{z-index:2147483001}',
    '.mpl-h{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #efefef}',
    '.mpl .mpl-back{all:unset;cursor:pointer;line-height:0;color:inherit;padding:2px}',
    '.mpl .mpl-back svg{width:26px;height:26px}',
    '.mpl-t{font:700 20px/1.2 ' + UI + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mpl-s{margin:10px 14px;padding:0 12px;height:38px;border-radius:10px;background:#efefef;display:flex;align-items:center;gap:8px;color:#737373}',
    '.mpl-s input{all:unset;flex:1;font:400 15px ' + UI + ';color:#000}',
    '.mpl-l{flex:1;overflow-y:auto;padding:4px 0 calc(20px + env(safe-area-inset-bottom))}',
    '.mpl-r{display:flex;align-items:center;gap:12px;padding:8px 14px;cursor:pointer}',
    '.mpl-av{width:48px;height:48px;border-radius:50%;flex:none;overflow:hidden;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff}',
    '.mpl .mpl-av{display:flex!important;align-items:center!important;justify-content:center!important;padding:0!important;margin:0!important;line-height:1!important;text-align:center!important;position:relative!important}',
    '.mpl .mpl-av img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center!important;display:block!important;margin:0!important;border-radius:50%!important}',
    '.mpl .mpl-lt{display:block!important;margin:0!important;padding:0!important;font:600 19px/1 ' + UI + '!important;color:#fff!important;text-align:center!important;transform:none!important;position:static!important}',
    '.mpl-i{flex:1;min-width:0}',
    '.mpl-n{font:600 14px/1.25 ' + UI + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mpl-sub{font:400 13px/1.3 ' + UI + ';color:#737373;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mpl-a{display:flex;gap:6px;flex:none}',
    '.mpl .mpl-b{all:unset;box-sizing:border-box;height:32px;padding:0 14px;border-radius:8px;font:600 13px/32px ' + UI + ';cursor:pointer;text-align:center;white-space:nowrap;background:#0095f6;color:#fff}',
    '.mpl .mpl-b.g{background:#efefef;color:#000}',
    '.mpl .mpl-b[disabled]{opacity:.65;cursor:default}',
    '.mpl-msg{padding:28px 20px;text-align:center;color:#737373}',
    '.mpf-top{display:flex;align-items:center;gap:20px;padding:16px 16px 6px}',
    '.mpl .mpf-av{width:86px!important;height:86px!important}',
    '.mpl .mpf-av .mpl-lt{font-size:34px!important}',
    '.mpf-stats{flex:1;display:flex;justify-content:space-around;text-align:center}',
    '.mpl .mpf-s{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:60px}',
    '.mpf-s b{font:700 17px/1.2 ' + UI + '}',
    '.mpf-s span{font:400 13px/1.2 ' + UI + '}',
    '.mpf-nm{padding:8px 16px 0;font:600 14px/1.3 ' + UI + '}',
    '.mpf-rel{padding:2px 16px 0;font:400 13px/1.3 ' + UI + ';color:#737373}',
    '.mpf-acts{display:flex;gap:8px;padding:12px 16px}',
    '.mpl .mpf-acts .mpl-b{flex:1}',
    '.mpf-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin-top:6px;border-top:1px solid #efefef;padding-top:2px}',
    '.mpf-t{position:relative;aspect-ratio:1/1;background:#efefef;overflow:hidden}',
    '.mpf-t img,.mpf-t video{width:100%;height:100%;object-fit:cover;display:block}',
    '.mpf-t.tx{display:flex;align-items:center;justify-content:center;padding:8px;font:500 12px/1.3 ' + UI + ';text-align:center;color:#262626;background:linear-gradient(135deg,#f3e8ff,#dbeafe);word-break:break-word}',
    '.mpf-ic{position:absolute;top:6px;right:6px;width:18px;height:18px;color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}',
    '.mpf-empty{grid-column:1/-1;padding:40px 20px;text-align:center;color:#737373}',
    'body.mig-dark .mpl{background:#000;color:#f5f5f5}',
    'body.mig-dark .mpl-h,body.mig-dark .mpf-grid{border-color:#262626}',
    'body.mig-dark .mpl-s{background:#262626;color:#a8a8a8}',
    'body.mig-dark .mpl-s input{color:#f5f5f5}',
    'body.mig-dark .mpl-sub,body.mig-dark .mpl-msg,body.mig-dark .mpf-rel,body.mig-dark .mpf-empty{color:#a8a8a8}',
    'body.mig-dark .mpl .mpl-b.g{background:#363636;color:#f5f5f5}',
    'body.mig-dark .mpf-t{background:#262626}',
    'body.mig-dark .mpf-t.tx{background:#1c1c1c;color:#f5f5f5}'
  ].join('');
  var st0 = mk('style'); st0.id = 'milanPeopleCss'; st0.textContent = css; (document.head || document.documentElement).appendChild(st0);
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var PLAY = '<svg class="mpf-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';

  var ME = '', PEOPLE = {}, STATE = {};
  function stateOf(did, base) {
    if (!STATE[did]) STATE[did] = { follow: !!base.follow, fol: !!base.fol, conn: base.conn || 'none', views: [], followers: null };
    return STATE[did];
  }
  function paintAll(st) { st.views.forEach(function (f) { try { f(); } catch (e) {} }); }
  function relText(st) {
    return st.conn === 'friends' ? 'Friends' : st.conn === 'received' ? 'Wants to be friends'
      : (st.follow && st.fol ? 'You follow each other' : (st.fol ? 'Follows you' : 'MILAN member'));
  }
  function avatar(p) {
    var a = mk('span', 'mpl-av'), letter = String(p.name || '?').trim().charAt(0).toUpperCase() || '?';
    var src = p.avatar || '';
    function letterOnly() { a.innerHTML = ''; a.appendChild(mk('span', 'mpl-lt', letter)); }
    if (!src) { letterOnly(); return a; }
    var im = mk('img'); im.alt = ''; im.onerror = letterOnly; im.src = src; a.appendChild(im);
    return a;
  }
  function header(ov, title, onBack) {
    var h = mk('div', 'mpl-h'), back = mk('button', 'mpl-back'); back.type = 'button'; back.setAttribute('aria-label', 'Back'); back.innerHTML = BACK;
    back.onclick = onBack; h.appendChild(back); h.appendChild(mk('div', 'mpl-t', title)); ov.appendChild(h);
  }
  function makeButtons(p, st, onPaint) {
    var fb = mk('button', 'mpl-b'); fb.type = 'button';
    var cb = mk('button', 'mpl-b g'); cb.type = 'button';
    function paint() {
      fb.textContent = st.follow ? 'Following' : (st.fol ? 'Follow back' : 'Follow');
      fb.className = 'mpl-b' + (st.follow ? ' g' : '');
      cb.disabled = st.conn === 'sent' || st.conn === 'friends';
      cb.textContent = st.conn === 'friends' ? 'Friends' : st.conn === 'sent' ? 'Requested' : st.conn === 'received' ? 'Accept' : 'Add friend';
      cb.className = 'mpl-b' + (st.conn === 'received' ? '' : ' g');
      if (onPaint) onPaint();
    }
    fb.onclick = function (e) {
      e.stopPropagation(); fb.disabled = true;
      var req = st.follow ? api('/api/follow/' + encodeURIComponent(p.did), { method: 'DELETE' })
                          : api('/api/follow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ did: p.did }) });
      req.then(function () { st.follow = !st.follow; if (st.followers != null) st.followers += st.follow ? 1 : -1; })
         .catch(function (err) { alert(err.message); })
         .then(function () { fb.disabled = false; paintAll(st); });
    };
    cb.onclick = function (e) {
      e.stopPropagation(); if (cb.disabled) return; cb.disabled = true;
      var go;
      if (st.conn === 'received' && p.connectionId && typeof window.approveConnect === 'function') go = Promise.resolve(window.approveConnect(p.connectionId, p.name || 'this user')).then(function () { st.conn = 'friends'; });
      else if (st.conn === 'none') go = (typeof window.sendConnect === 'function' ? Promise.resolve(window.sendConnect(p.did))
          : api('/api/connections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toDid: p.did, message: 'I would like to connect with you on MILAN.' }) })).then(function () { st.conn = 'sent'; });
      else go = Promise.resolve();
      go.catch(function () {}).then(function () { paintAll(st); });
    };
    st.views.push(paint); paint();
    return [fb, cb];
  }
  function row(p, st) {
    var r = mk('div', 'mpl-r'); r.setAttribute('data-name', String(p.name || '').toLowerCase());
    r.appendChild(avatar(p));
    var info = mk('div', 'mpl-i'); info.appendChild(mk('div', 'mpl-n', p.name || 'MILAN user'));
    var sub = mk('div', 'mpl-sub'); info.appendChild(sub); r.appendChild(info);
    if (p.did !== ME) {
      var acts = mk('div', 'mpl-a'), b = makeButtons(p, st, function () { sub.textContent = relText(st); });
      acts.appendChild(b[0]); acts.appendChild(b[1]); r.appendChild(acts);
    } else sub.textContent = 'You';
    r.onclick = function (e) { if (e.target.closest('.mpl-a')) return; openProfile(p, st); };
    return r;
  }
  function tile(it) {
    var t = mk('div', 'mpf-t'), m = it.media;
    if (m && m.url && /^image\//.test(m.mime || '')) { var im = mk('img'); im.alt = ''; im.loading = 'lazy'; im.src = withTok(m.url); t.appendChild(im); }
    else if (m && m.url && /^video\//.test(m.mime || '')) { var v = mk('video'); v.muted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'metadata'; v.src = withTok(m.url) + '#t=0.1'; t.appendChild(v); t.insertAdjacentHTML('beforeend', PLAY); }
    else if (it.youtube) {
      var y = typeof it.youtube === 'string' ? it.youtube : (it.youtube.id || it.youtube.url || '');
      var id = (String(y).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)?([A-Za-z0-9_-]{11})/) || [])[1];
      if (id) { var yi = mk('img'); yi.alt = ''; yi.loading = 'lazy'; yi.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; t.appendChild(yi); t.insertAdjacentHTML('beforeend', PLAY); }
      else { t.classList.add('tx'); t.textContent = String(it.text || 'YouTube').slice(0, 90); }
    } else { t.classList.add('tx'); t.textContent = String(it.text || '').slice(0, 90) || 'Post'; }
    return t;
  }
  /* PROFILE-PREMIUM v4 (12 Dec 2026): cover, ring avatar, stats card, gradient buttons, skeleton grid */
  var UI2 = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var PF_CSS = [
    '.mpp{animation:mppIn .28s cubic-bezier(.2,.8,.2,1)}',
    '@keyframes mppIn{from{transform:translateX(28px);opacity:0}to{transform:none;opacity:1}}',
    '.mpp .mpl-h{position:sticky;top:0;z-index:3;background:rgba(255,255,255,.82);backdrop-filter:saturate(180%) blur(16px);-webkit-backdrop-filter:saturate(180%) blur(16px);border-bottom:0}',
    'body.mig-dark .mpp .mpl-h{background:rgba(0,0,0,.72)}',
    '.mpp .mpl-l{padding-top:0}',
    '.mpp-hero{position:relative;height:176px}',
    '.mpp-cover{position:absolute;left:0;right:0;top:0;bottom:58px;background:radial-gradient(120% 140% at 8% 0%,#7c3aed 0%,rgba(124,58,237,0) 58%),radial-gradient(120% 140% at 100% 0%,#06b6d4 0%,rgba(6,182,212,0) 58%),linear-gradient(135deg,#4f46e5,#2563eb)}',
    '.mpp-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.18))}',
    '.mpp-ring{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:112px;height:112px;border-radius:50%;padding:3px;box-sizing:border-box;background:conic-gradient(from 210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75);box-shadow:0 12px 32px rgba(79,70,229,.38)}',
    '.mpl .mpp-av{width:100%!important;height:100%!important;border:4px solid #fff;box-sizing:border-box}',
    'body.mig-dark .mpl .mpp-av{border-color:#000}',
    '.mpl .mpp-av .mpl-lt{font-size:42px!important}',
    '.mpp-name{text-align:center;font:700 21px/1.25 ' + UI2 + ';letter-spacing:-.2px;margin-top:12px;padding:0 16px}',
    '.mpp-rel{display:flex;justify-content:center;min-height:8px;margin-top:6px}',
    '.mpp-chip{display:inline-block;padding:4px 11px;border-radius:999px;font:600 12px/1.2 ' + UI2 + ';background:rgba(124,58,237,.10);color:#6d28d9}',
    'body.mig-dark .mpp-chip{background:rgba(167,139,250,.16);color:#c4b5fd}',
    '.mpp-stats{display:grid;grid-template-columns:repeat(3,1fr);margin:16px 16px 0;padding:12px 0;border-radius:16px;background:#fafafa;border:1px solid #efefef}',
    'body.mig-dark .mpp-stats{background:#121212;border-color:#262626}',
    '.mpl .mpp-s{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px}',
    '.mpp-s + .mpp-s{border-left:1px solid #e6e6e6}',
    'body.mig-dark .mpp-s + .mpp-s{border-color:#262626}',
    '.mpp-s b{font:700 20px/1.1 ' + UI2 + ';letter-spacing:-.3px}',
    '.mpp-s span{font:600 10.5px/1.2 ' + UI2 + ';letter-spacing:.09em;text-transform:uppercase;color:#737373}',
    'body.mig-dark .mpp-s span{color:#a8a8a8}',
    '.mpp-acts{display:flex;gap:10px;padding:14px 16px 4px}',
    '.mpl .mpp-acts .mpl-b{flex:1;height:40px;line-height:40px;border-radius:12px;font-size:14px;transition:transform .12s ease,box-shadow .2s ease}',
    '.mpl .mpp-acts .mpl-b:not(.g){background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;box-shadow:0 6px 18px rgba(79,70,229,.35)}',
    '.mpl .mpp-acts .mpl-b.g{background:transparent;border:1px solid #dbdbdb;color:inherit}',
    'body.mig-dark .mpl .mpp-acts .mpl-b.g{border-color:#363636;background:transparent;color:#f5f5f5}',
    '.mpl .mpp-acts .mpl-b:active{transform:scale(.97)}',
    '.mpp-tabs{display:flex;justify-content:center;margin-top:18px;border-top:1px solid #efefef}',
    'body.mig-dark .mpp-tabs{border-color:#262626}',
    '.mpp-tab{display:flex;align-items:center;gap:6px;padding:12px 0;margin-top:-1px;border-top:1.5px solid currentColor;font:600 12px/1 ' + UI2 + ';letter-spacing:.1em;text-transform:uppercase}',
    '.mpp-tab svg{width:14px;height:14px}',
    '.mpl .mpp .mpf-grid{border-top:0;margin-top:0}',
    '.mpp-sk{background:linear-gradient(90deg,#efefef 25%,#f7f7f7 50%,#efefef 75%)!important;background-size:200% 100%!important;animation:mppSk 1.2s linear infinite}',
    'body.mig-dark .mpp-sk{background:linear-gradient(90deg,#1c1c1c 25%,#262626 50%,#1c1c1c 75%)!important;background-size:200% 100%!important}',
    '@keyframes mppSk{from{background-position:200% 0}to{background-position:-200% 0}}',
    '.mpp-empty{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:12px;padding:46px 20px;color:#737373;font:600 15px/1.2 ' + UI2 + '}',
    'body.mig-dark .mpp-empty{color:#a8a8a8}',
    '.mpp-empty i{width:64px;height:64px;border-radius:50%;border:2px solid currentColor;display:grid;place-items:center}',
    '.mpp-empty svg{width:28px;height:28px}'
  ].join('');
  var GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>';
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  function pfCss() { if (document.getElementById('milanProfileCss')) return; var s = mk('style'); s.id = 'milanProfileCss'; s.textContent = PF_CSS; (document.head || document.documentElement).appendChild(s); }
  function countUp(el, n) {
    n = Number(n) || 0; var t0 = performance.now(), d = 650;
    function f(t) { var k = Math.min(1, (t - t0) / d); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  function loadGrid(p, grid) {
    grid.innerHTML = '';
    for (var s = 0; s < 6; s++) grid.appendChild(mk('div', 'mpf-t mpp-sk'));
    var found = [], pages = 0;
    function next(before) {
      return api('/api/posts?scope=public&limit=30' + (before ? '&before=' + encodeURIComponent(before) : '')).then(function (j) {
        var items = (j && j.items) || [];
        items.forEach(function (it) { if (it && it.did === p.did && !it.story) found.push(it); });
        pages++;
        var last = items[items.length - 1];
        var b = j.next || j.before || (last ? (Number(last.createdMs) || Date.parse(last.createdAt) || 0) : 0);
        if (items.length >= 30 && pages < 4 && b) return next(b);
      });
    }
    next(0).catch(function () {}).then(function () {
      grid.innerHTML = '';
      if (!found.length) { var e = mk('div', 'mpp-empty'), i = mk('i'); i.innerHTML = CAM; e.appendChild(i); e.appendChild(mk('div', null, 'No posts yet')); grid.appendChild(e); return; }
      found.forEach(function (it) { grid.appendChild(tile(it)); });
    });
  }
  function openProfile(p, st) {
    pfCss();
    var ov = mk('div', 'mpl mpl-pf mpp'); ov.setAttribute('role', 'dialog');
    header(ov, p.name || 'Profile', function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
    var body = mk('div', 'mpl-l');
    var hero = mk('div', 'mpp-hero'); hero.appendChild(mk('div', 'mpp-cover'));
    var ring = mk('div', 'mpp-ring'), av = avatar(p); av.classList.add('mpp-av'); ring.appendChild(av); hero.appendChild(ring); body.appendChild(hero);
    body.appendChild(mk('div', 'mpp-name', p.name || 'MILAN user'));
    var rel = mk('div', 'mpp-rel'); body.appendChild(rel);
    function chip(t) { rel.innerHTML = ''; if (t && t !== 'MILAN member') rel.appendChild(mk('span', 'mpp-chip', t)); }
    var stats = mk('div', 'mpp-stats');
    function cell(label) { var c = mk('button', 'mpp-s'); c.type = 'button'; var b = mk('b', null, '0'); c.appendChild(b); c.appendChild(mk('span', null, label)); stats.appendChild(c); return { el: c, b: b }; }
    var cP = cell('Posts'), cF = cell('Followers'), cG = cell('Following');
    body.appendChild(stats);
    var shown = false;
    if (p.did !== ME) {
      var acts = mk('div', 'mpp-acts'), b = makeButtons(p, st, function () { chip(relText(st)); if (shown && st.followers != null) cF.b.textContent = Number(st.followers).toLocaleString(); });
      acts.appendChild(b[0]); acts.appendChild(b[1]); body.appendChild(acts);
    } else chip('This is you');
    var tabs = mk('div', 'mpp-tabs'), tab = mk('div', 'mpp-tab'); tab.innerHTML = GRID; tab.appendChild(document.createTextNode('Posts')); tabs.appendChild(tab); body.appendChild(tabs);
    var grid = mk('div', 'mpf-grid'); body.appendChild(grid);
    ov.appendChild(body); document.body.appendChild(ov);
    var enc = encodeURIComponent(p.did);
    api('/api/follow/stats?did=' + enc).then(function (s) {
      st.followers = Number(s.followers) || 0; st.follow = !!s.iFollow; st.fol = !!s.followsYou;
      countUp(cF.b, st.followers); countUp(cG.b, Number(s.following) || 0); shown = true; paintAll(st);
    }).catch(function () {});
    api('/api/posts/count?did=' + enc).then(function (c) { countUp(cP.b, c.posts != null ? c.posts : ((c.breakdown && c.breakdown.total) || 0)); }).catch(function () {});
    cF.el.onclick = function () { openList(p, 'followers'); };
    cG.el.onclick = function () { openList(p, 'following'); };
    loadGrid(p, grid);
  }
  function openList(p, which) {
    var ov = mk('div', 'mpl mpl-pf'); ov.setAttribute('role', 'dialog');
    header(ov, which === 'followers' ? 'Followers' : 'Following', function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
    var list = mk('div', 'mpl-l'); list.appendChild(mk('div', 'mpl-msg', 'Loading\u2026')); ov.appendChild(list); document.body.appendChild(ov);
    api('/api/follow/' + which + '?did=' + encodeURIComponent(p.did)).then(function (arr) {
      list.innerHTML = ''; arr = Array.isArray(arr) ? arr : [];
      if (!arr.length) { list.appendChild(mk('div', 'mpl-msg', 'No one yet.')); return; }
      arr.forEach(function (u) {
        if (!u || !u.did) return;
        var base = PEOPLE[u.did] || { did: u.did, name: u.name, avatar: u.did === ME ? u.avatar : '', connectionStatus: 'none' };
        var st = stateOf(u.did, { follow: u.iFollow, fol: u.followsYou, conn: base.connectionStatus });
        list.appendChild(row(base, st));
      });
    }).catch(function (e) { list.innerHTML = ''; list.appendChild(mk('div', 'mpl-msg', 'Could not load. ' + (e && e.message ? e.message : ''))); });
  }
  function open() {
    if (document.querySelector('.mpl')) return;
    ME = myDid(); PEOPLE = {}; STATE = {};
    var ov = mk('div', 'mpl'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'People');
    var prev = document.body.style.overflow;
    function close() { Array.prototype.forEach.call(document.querySelectorAll('.mpl'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); document.body.style.overflow = prev; }
    header(ov, 'People', close);
    var s = mk('label', 'mpl-s'); s.innerHTML = SEARCH; var inp = mk('input'); inp.type = 'search'; inp.placeholder = 'Search people'; s.appendChild(inp); ov.appendChild(s);
    var list = mk('div', 'mpl-l'); list.appendChild(mk('div', 'mpl-msg', 'Loading people\u2026')); ov.appendChild(list);
    document.body.style.overflow = 'hidden'; document.body.appendChild(ov);
    inp.oninput = function () { var q = inp.value.trim().toLowerCase(); Array.prototype.forEach.call(list.querySelectorAll('.mpl-r'), function (r) { r.style.display = !q || r.getAttribute('data-name').indexOf(q) > -1 ? '' : 'none'; }); };
    Promise.all([api('/api/social/people'), api('/api/follow/following').catch(function () { return []; }), api('/api/follow/followers').catch(function () { return []; })])
      .then(function (r) {
        var people = Array.isArray(r[0]) ? r[0] : [], fing = {}, fers = {};
        (Array.isArray(r[1]) ? r[1] : []).forEach(function (x) { if (x && x.did) fing[x.did] = 1; });
        (Array.isArray(r[2]) ? r[2] : []).forEach(function (x) { if (x && x.did) fers[x.did] = 1; });
        list.innerHTML = '';
        if (!people.length) { list.appendChild(mk('div', 'mpl-msg', 'No other members yet.')); return; }
        people.forEach(function (p) {
          if (!p || !p.did) return; PEOPLE[p.did] = p;
          list.appendChild(row(p, stateOf(p.did, { follow: fing[p.did], fol: fers[p.did], conn: p.connectionStatus })));
        });
      })
      .catch(function (e) { list.innerHTML = ''; list.appendChild(mk('div', 'mpl-msg', 'Could not load people. ' + (e && e.message ? e.message : ''))); });
  }
  function addButton() {
    var d = document.getElementById('milanMobileDrawer'); if (!d || d.querySelector('.mpl-open')) return;
    var bs = d.querySelectorAll('button'), after = null;
    for (var i = 0; i < bs.length; i++) { if (/my posts/i.test(bs[i].textContent || '')) { after = bs[i]; break; } }
    var b = mk('button', 'mpl-open', '\ud83d\udc65 People'); b.type = 'button';
    b.onclick = function (e) { e.preventDefault(); var c = document.getElementById('milanDrawerClose'); if (c) c.click(); setTimeout(open, 60); };
    if (after && after.parentNode) after.parentNode.insertBefore(b, after.nextSibling); else d.appendChild(b);
  }
  window.milanPeople = { open: open, version: 4 };
  function boot() { addButton(); setInterval(addButton, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
