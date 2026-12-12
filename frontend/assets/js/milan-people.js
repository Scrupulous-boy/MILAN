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
  /* PROFILE-MIRROR v6 (12 Dec 2026): every member's profile looks exactly like your own profile card:
     photo, "What's happening" box, Posts / Followers / Following / Friends, tool icons, Only me, Publish and the PRO tools.
     The composer controls open YOUR own composer (nobody can post from another account). */
  var UI2 = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var PF_CSS = [
    '.mpp{animation:mppIn .25s cubic-bezier(.2,.8,.2,1);background:var(--mig-bg,#0b1020)!important;color:#e2e8f0!important}',
    '@keyframes mppIn{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}',
    '.mpp .mpl-h{margin:10px 12px 0;border:1px solid rgba(148,163,184,.14);border-radius:20px;background:rgba(255,255,255,.035);color:#f1f5f9}',
    '.mpp .mpl-l{padding:0 0 calc(24px + env(safe-area-inset-bottom))}',
    '.mpp-bar{display:flex;align-items:center;gap:10px;margin:12px 12px 0;padding:10px 12px;border-radius:18px;border:1px solid rgba(148,163,184,.14);background:rgba(255,255,255,.035)}',
    '.mpp-bar .mpp-nm{flex:1;min-width:0}',
    '.mpp-name{font:700 16px/1.2 ' + UI2 + ';color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mpp-chip{display:inline-block;margin-top:4px;padding:3px 9px;border-radius:999px;font:600 11.5px/1.2 ' + UI2 + ';background:rgba(167,139,250,.16);color:#c4b5fd}',
    '.mpp-acts{display:flex;gap:6px;flex:none}',
    '.mpl .mpp-acts .mpl-b{height:34px;line-height:34px;border-radius:999px;font:700 13px/34px ' + UI2 + ';padding:0 13px}',
    '.mpl .mpp-acts .mpl-b:not(.g){background:linear-gradient(90deg,#a78bfa,#e879f9);color:#1e1b4b;box-shadow:0 6px 18px rgba(167,139,250,.35)}',
    '.mpl .mpp-acts .mpl-b.g{background:rgba(255,255,255,.04);border:1px solid rgba(148,163,184,.25);color:#e2e8f0}',
    '.mpp-card{margin:12px;padding:18px 16px 18px;border-radius:22px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.14);box-shadow:0 10px 30px rgba(0,0,0,.25)}',
    '.mpp-top{display:flex;align-items:flex-start;gap:14px}',
    '.mpp-ring{flex:none;width:112px;height:112px;border-radius:50%;padding:3px;box-sizing:border-box;background:linear-gradient(135deg,rgba(167,139,250,.9),rgba(99,102,241,.6));box-shadow:0 0 0 4px rgba(124,58,237,.14),0 8px 24px rgba(0,0,0,.35)}',
    '.mpl .mpp-av{width:100%!important;height:100%!important;border:3px solid var(--mig-bg,#0b1020);box-sizing:border-box}',
    '.mpl .mpp-av .mpl-lt{font-size:42px!important}',
    '.mpp-cmp{flex:1;min-width:0;height:72px;border-radius:18px;border:1px solid rgba(148,163,184,.18);background:rgba(255,255,255,.03);padding:14px 16px;box-sizing:border-box;font:400 17px/1.35 ' + UI2 + ';color:#64748b;cursor:text;overflow:hidden}',
    '.mpp-div{height:1px;background:rgba(148,163,184,.14);margin:22px 0 16px}',
    '.mpp-stats{display:grid;grid-template-columns:repeat(4,1fr);text-align:center}',
    '.mpl .mpp-s{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:10px}',
    '.mpp-s b{font:700 22px/1 ' + UI2 + ';color:#f8fafc}',
    '.mpp-s span{font:600 15px/1.2 ' + UI2 + ';color:#cbd5e1}',
    '.mpp-tools{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:22px;justify-items:center}',
    '.mpl .mpp-tool{all:unset;cursor:pointer;width:62px;height:62px;border-radius:16px;display:grid;place-items:center;border:1px solid rgba(148,163,184,.18);background:rgba(255,255,255,.03);color:#e2e8f0}',
    '.mpp-tool svg{width:26px;height:26px}',
    '.mpl .mpp-aud{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:10px;margin-top:20px;padding:0 16px;height:56px;border-radius:14px;border:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.6);font:700 18px/1 ' + UI2 + ';color:#f1f5f9}',
    '.mpp-aud svg{width:16px;height:16px;margin-left:26px;opacity:.8}',
    '.mpl .mpp-pub{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;margin-top:22px;height:60px;border-radius:999px;text-align:center;font:700 19px/60px ' + UI2 + ';color:#1e1b4b;background:linear-gradient(90deg,#8b5cf6,#b9a5fb 45%,#e879f9);box-shadow:0 8px 26px rgba(167,139,250,.35)}',
    '.mpp-pro{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}',
    '.mpl .mpp-pt{all:unset;cursor:pointer;box-sizing:border-box;height:88px;border-radius:999px;border:1px solid rgba(148,163,184,.18);background:rgba(255,255,255,.02);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#f1f5f9;font:700 15.5px/1.1 ' + UI2 + ';text-align:center}',
    '.mpp-pt svg{width:17px;height:17px;color:#a78bfa}',
    '.mpp-pt i{font-style:normal;font:800 10.5px/1 ' + UI2 + ';letter-spacing:.04em;padding:3px 8px;border-radius:999px;background:#4f46e5;color:#fff}',
    '.mpp .mpf-grid{margin:4px 12px 0;border:0;padding:0;gap:3px;border-radius:14px;overflow:hidden}',
    '.mpp .mpf-t{background:rgba(255,255,255,.05)}',
    '.mpp .mpf-t.tx{background:rgba(124,58,237,.12);color:#e2e8f0}',
    '.mpp-empty{grid-column:1/-1;padding:46px 20px;text-align:center;font:400 17px/1.4 ' + UI2 + ';color:#cbd5e1}',
    '.mpp-sk{background:linear-gradient(90deg,rgba(255,255,255,.04) 25%,rgba(255,255,255,.09) 50%,rgba(255,255,255,.04) 75%)!important;background-size:200% 100%!important;animation:mppSk 1.2s linear infinite}',
    '@keyframes mppSk{from{background-position:200% 0}to{background-position:-200% 0}}'
  ].join('');
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var TOOLS = [
    S + '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    S + '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>',
    S + '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/></svg>',
    S + '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    S + '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>'
  ];
  var PRO = [
    ['Smart Caption', S + '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/></svg>'],
    ['Style Filter', S + '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/><path d="M12 21a3 3 0 0 1 0-6h2a2 2 0 0 0 2-2"/></svg>'],
    ['Best Time', S + '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'],
    ['Translate', S + '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>'],
    ['Audience', S + '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>'],
    ['YouTube', S + '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/></svg>']
  ];
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  function pfCss() { var o = document.getElementById('milanProfileCss'); if (o) o.parentNode.removeChild(o); var s = mk('style'); s.id = 'milanProfileCss'; s.textContent = PF_CSS; (document.head || document.documentElement).appendChild(s); }
  function countUp(el, n) {
    n = Number(n) || 0; var t0 = performance.now(), d = 600;
    function f(t) { var k = Math.min(1, (t - t0) / d); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  function ownComposer() {
    Array.prototype.forEach.call(document.querySelectorAll('.mpl'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    document.body.style.overflow = '';
    var tb = document.querySelectorAll('#milanTabbar button'), pb = tb[tb.length - 1];
    if (pb) pb.click();
    setTimeout(function () { var t = document.getElementById('postText'); if (t) { t.scrollIntoView({ block: 'center' }); try { t.focus(); } catch (e) {} } }, 700);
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
      if (!found.length) { grid.appendChild(mk('div', 'mpp-empty', 'No posts yet.')); return; }
      found.forEach(function (it) { grid.appendChild(tile(it)); });
    });
  }
  function openProfileReplica(p, st) {
    pfCss();
    var ov = mk('div', 'mpl mpl-pf mpp'); ov.setAttribute('role', 'dialog');
    header(ov, p.name || 'Profile', function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
    var body = mk('div', 'mpl-l');
    var shown = false, cF;
    if (p.did !== ME) {
      var bar = mk('div', 'mpp-bar'), nm = mk('div', 'mpp-nm'), rel = mk('div');
      nm.appendChild(mk('div', 'mpp-name', p.name || 'MILAN user')); nm.appendChild(rel); bar.appendChild(nm);
      var acts = mk('div', 'mpp-acts'), b = makeButtons(p, st, function () {
        rel.innerHTML = ''; var t = relText(st); if (t && t !== 'MILAN member') rel.appendChild(mk('span', 'mpp-chip', t));
        if (shown && cF && st.followers != null) cF.b.textContent = Number(st.followers).toLocaleString();
      });
      acts.appendChild(b[0]); acts.appendChild(b[1]); bar.appendChild(acts); body.appendChild(bar);
    }
    var card = mk('div', 'mpp-card'), top = mk('div', 'mpp-top');
    var ring = mk('div', 'mpp-ring'), av = avatar(p); av.classList.add('mpp-av'); ring.appendChild(av); top.appendChild(ring);
    var cmp = mk('div', 'mpp-cmp', "What's happening in your space?"); cmp.onclick = ownComposer; top.appendChild(cmp);
    card.appendChild(top); card.appendChild(mk('div', 'mpp-div'));
    var stats = mk('div', 'mpp-stats');
    function cell(label) { var c = mk('button', 'mpp-s'); c.type = 'button'; var bb = mk('b', null, '0'); c.appendChild(bb); c.appendChild(mk('span', null, label)); stats.appendChild(c); return { el: c, b: bb }; }
    var cP = cell('Posts'); cF = cell('Followers'); var cG = cell('Following'), cR = cell('Friends');
    card.appendChild(stats);
    var tools = mk('div', 'mpp-tools');
    TOOLS.forEach(function (svg) { var t = mk('button', 'mpp-tool'); t.type = 'button'; t.innerHTML = svg; t.onclick = ownComposer; tools.appendChild(t); });
    card.appendChild(tools);
    var aud = mk('button', 'mpp-aud'); aud.type = 'button'; aud.innerHTML = '<span>\ud83d\udd12</span><span>Only me</span>' + CHEV; aud.onclick = ownComposer; card.appendChild(aud);
    var pub = mk('button', 'mpp-pub', 'Publish'); pub.type = 'button'; pub.onclick = ownComposer; card.appendChild(pub);
    var pro = mk('div', 'mpp-pro');
    PRO.forEach(function (x) { var t = mk('button', 'mpp-pt'); t.type = 'button'; t.innerHTML = x[1] + '<span>' + x[0] + '</span><i>PRO</i>'; t.onclick = ownComposer; pro.appendChild(t); });
    card.appendChild(pro);
    body.appendChild(card);
    var grid = mk('div', 'mpf-grid'); body.appendChild(grid);
    ov.appendChild(body); document.body.appendChild(ov);
    var enc = encodeURIComponent(p.did);
    api('/api/follow/stats?did=' + enc).then(function (s) {
      st.followers = Number(s.followers) || 0; st.follow = !!s.iFollow; st.fol = !!s.followsYou;
      countUp(cF.b, st.followers); countUp(cG.b, Number(s.following) || 0); shown = true; paintAll(st);
    }).catch(function () {});
    api('/api/posts/count?did=' + enc).then(function (c) { countUp(cP.b, c.posts != null ? c.posts : ((c.breakdown && c.breakdown.total) || 0)); }).catch(function () {});
    api('/api/social/friends-count?did=' + enc).then(function (c) { countUp(cR.b, c.friends); }).catch(function () {});
    cF.el.onclick = function () { openList(p, 'followers'); };
    cG.el.onclick = function () { openList(p, 'following'); };
    loadGrid(p, grid);
  }
  /* PROFILE-CLONE v8 (12 Dec 2026): mirror image of your own profile card.
     While your Profile tab is open, the exact on-screen look of every part of your card is recorded.
     Other members' profiles reuse your card's code with that recorded look, so they match it exactly. */
  var FIX_CSS = [
    '.mpl .mpl-back{background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;color:inherit!important;width:auto!important;height:auto!important;min-width:0!important;padding:2px!important;border-radius:0!important}',
    '.mpl .mpl-b{background:#0095f6!important;background-image:none!important;color:#fff!important;border:0!important;box-shadow:none!important;border-radius:8px!important;height:32px!important;min-height:0!important;padding:0 14px!important;font:600 13px/32px system-ui,sans-serif!important;width:auto!important}',
    '.mpl .mpl-b.g{background:#efefef!important;color:#000!important}',
    'body.mig-dark .mpl .mpl-b.g{background:#363636!important;color:#f5f5f5!important}',
    '.mpl .mpp-acts .mpl-b{height:34px!important;line-height:34px!important;border-radius:999px!important;font:700 13px/34px system-ui,sans-serif!important;padding:0 14px!important}',
    '.mpl .mpp-acts .mpl-b:not(.g){background:linear-gradient(90deg,#8b5cf6,#b9a5fb 45%,#e879f9)!important;color:#1e1b4b!important;box-shadow:0 6px 18px rgba(167,139,250,.35)!important}',
    '.mpl .mpp-acts .mpl-b.g{background:rgba(255,255,255,.04)!important;border:1px solid rgba(148,163,184,.25)!important;color:#e2e8f0!important}',
    '.mpl .mpp-s{background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;color:inherit!important}',
    '.mpl .mpp-tool{background:rgba(255,255,255,.03)!important;background-image:none!important;border:1px solid rgba(148,163,184,.18)!important;box-shadow:none!important;color:#f1f5f9!important;border-radius:16px!important}',
    '.mpl .mpp-pt{background:rgba(255,255,255,.02)!important;background-image:none!important;border:1px solid rgba(148,163,184,.18)!important;box-shadow:none!important;color:#f1f5f9!important;border-radius:999px!important}',
    '.mpl .mpp-aud{background:rgba(15,23,42,.6)!important;background-image:none!important;border:1px solid rgba(148,163,184,.18)!important;box-shadow:none!important;color:#f1f5f9!important;border-radius:14px!important}',
    '.mpl .mpp-pub{background:linear-gradient(90deg,#8b5cf6,#b9a5fb 45%,#e879f9)!important;color:#1e1b4b!important;border:0!important;border-radius:999px!important}'
  ].join('');
  (function () { var s = mk('style'); s.id = 'milanProfileFix'; s.textContent = FIX_CSS; (document.head || document.documentElement).appendChild(s); })();
  var PROPS = ['display','flex-direction','flex-wrap','align-items','justify-content','align-self','flex-grow','flex-shrink','flex-basis','gap','row-gap','column-gap',
    'grid-template-columns','grid-template-rows','grid-column','justify-items','width','min-width','max-width','height','min-height','max-height',
    'margin-top','margin-right','margin-bottom','margin-left','padding-top','padding-right','padding-bottom','padding-left',
    'border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style',
    'border-top-color','border-right-color','border-bottom-color','border-left-color',
    'border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius',
    'background-color','background-image','background-size','background-position','background-repeat','box-shadow',
    'color','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align','text-transform','white-space','text-overflow',
    'opacity','overflow','box-sizing','object-fit','vertical-align','fill','stroke','stroke-width','backdrop-filter','-webkit-backdrop-filter','visibility','position','top','left','right','bottom','transform'];
  var SNAP_K = 'mpp_snap_v1', SNAP = null, lastCap = 0;
  try { SNAP = JSON.parse(localStorage.getItem(SNAP_K) || 'null'); } catch (e) {}
  function pathMap(root) {
    var map = {};
    (function walk(el, path) { map[path] = el; for (var i = 0; i < el.children.length; i++) walk(el.children[i], path + '/' + i + el.children[i].tagName); })(root, 'r');
    return map;
  }
  function capture() {
    if (Date.now() - lastCap < 15000 || document.querySelector('.mpl')) return;
    var mph = document.getElementById('mph'); if (!mph || mph.classList.contains('mpp-clone') || mph.offsetHeight <= 0) return;
    var c = mph.querySelector('.composer'); if (!c || !c.querySelector('.mig-qs') || c.offsetHeight <= 0) return;
    var m = pathMap(c), out = {};
    for (var k in m) { var cs = getComputedStyle(m[k]), o = {}; for (var i = 0; i < PROPS.length; i++) { var v = cs.getPropertyValue(PROPS[i]); if (v) o[PROPS[i]] = v; } out[k] = o; }
    SNAP = out; lastCap = Date.now();
    try { localStorage.setItem(SNAP_K, JSON.stringify(out)); } catch (e) {}
  }
  setInterval(capture, 2000);
  function applySnap(card) {
    var m = pathMap(card), hit = 0;
    for (var k in m) { var o = SNAP && SNAP[k]; if (!o) continue; hit++; for (var p in o) m[k].style.setProperty(p, o[p], 'important'); }
    return hit;
  }
  var LABELS = { posts: 'P', followers: 'F', following: 'G', friends: 'R' };
  function fillAvatar(box, p) {
    box.style.setProperty('background-image', 'none', 'important'); box.innerHTML = '';
    var letter = String(p.name || '?').trim().charAt(0).toUpperCase() || '?';
    function lt() { box.innerHTML = ''; var s = mk('span', null, letter); s.style.cssText = 'display:grid;place-items:center;width:100%;height:100%;font:600 40px/1 system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);border-radius:50%'; box.appendChild(s); }
    if (!p.avatar) { lt(); return; }
    var im = mk('img'); im.alt = ''; im.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;display:block'; im.onerror = lt; im.src = p.avatar; box.appendChild(im);
  }
  function openProfile(p, st) {
    var real = document.querySelector('#mph:not(.mpp-clone) .composer') || document.querySelector('.composer.card');
    if (!real || !SNAP) return openProfileReplica(p, st);
    var card = real.cloneNode(true);
    card.removeAttribute('id');
    Array.prototype.forEach.call(card.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    Array.prototype.forEach.call(card.querySelectorAll('[onclick]'), function (x) { x.removeAttribute('onclick'); });
    if (applySnap(card) < 8) return openProfileReplica(p, st);
    Array.prototype.forEach.call(card.querySelectorAll('textarea,input'), function (x) { if (x.type === 'file') { x.style.setProperty('display', 'none', 'important'); return; } x.value = ''; x.readOnly = true; x.setAttribute('tabindex', '-1'); });
    pfCss();
    var ov = mk('div', 'mpl mpl-pf mpp'); ov.setAttribute('role', 'dialog');
    header(ov, p.name || 'Profile', function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
    var body = mk('div', 'mpl-l');
    var nums = {}, shown = false;
    if (p.did !== ME) {
      var bar = mk('div', 'mpp-bar'), nm = mk('div', 'mpp-nm'), rel = mk('div');
      nm.appendChild(mk('div', 'mpp-name', p.name || 'MILAN user')); nm.appendChild(rel); bar.appendChild(nm);
      var acts = mk('div', 'mpp-acts'), b = makeButtons(p, st, function () {
        rel.innerHTML = ''; var t = relText(st); if (t && t !== 'MILAN member') rel.appendChild(mk('span', 'mpp-chip', t));
        if (shown && nums.F && st.followers != null) nums.F.textContent = Number(st.followers).toLocaleString();
      });
      acts.appendChild(b[0]); acts.appendChild(b[1]); bar.appendChild(acts); body.appendChild(bar);
    }
    var mini = card.querySelector('.mini-avatar'); if (mini) fillAvatar(mini, p);
    Array.prototype.forEach.call(card.querySelectorAll('*'), function (el) {
      if (el.children.length) return;
      var k = LABELS[(el.textContent || '').trim().toLowerCase()]; if (!k || nums[k]) return;
      var n = el.previousElementSibling;
      if (!n && el.parentElement) n = el.parentElement.querySelector('b,strong,[class*="num"],[class*="count"]');
      if (n && n !== el) { n.textContent = '0'; nums[k] = n; }
    });
    card.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (nums.F && nums.F.parentElement && nums.F.parentElement.contains(e.target)) return openList(p, 'followers');
      if (nums.G && nums.G.parentElement && nums.G.parentElement.contains(e.target)) return openList(p, 'following');
      if ((nums.P && nums.P.parentElement && nums.P.parentElement.contains(e.target)) || (nums.R && nums.R.parentElement && nums.R.parentElement.contains(e.target))) return;
      ownComposer();
    }, true);
    var wrap = mk('div', 'mpp-clone'); wrap.style.cssText = 'display:block;width:100%;margin:12px 0 0;padding:0;box-sizing:border-box';
    card.style.setProperty('width', 'auto', 'important'); card.style.setProperty('max-width', 'none', 'important');
    wrap.appendChild(card); body.appendChild(wrap);
    var grid = mk('div', 'mpf-grid'); body.appendChild(grid);
    ov.appendChild(body); document.body.appendChild(ov);
    var enc = encodeURIComponent(p.did);
    api('/api/follow/stats?did=' + enc).then(function (s) {
      st.followers = Number(s.followers) || 0; st.follow = !!s.iFollow; st.fol = !!s.followsYou;
      if (nums.F) countUp(nums.F, st.followers); if (nums.G) countUp(nums.G, Number(s.following) || 0); shown = true; paintAll(st);
    }).catch(function () {});
    api('/api/posts/count?did=' + enc).then(function (c) { if (nums.P) countUp(nums.P, c.posts != null ? c.posts : ((c.breakdown && c.breakdown.total) || 0)); }).catch(function () {});
    api('/api/social/friends-count?did=' + enc).then(function (c) { if (nums.R) countUp(nums.R, c.friends); }).catch(function () {});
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
  /* PEOPLE-FAST v1: show the saved list instantly, refresh in background; saved list cleared on any follow/connection change */
  function __mplLoad() {
    var K = 'mpl_cache_v1', me = myDid();
    var fresh = Promise.all([api('/api/social/people'), api('/api/follow/following').catch(function () { return []; }), api('/api/follow/followers').catch(function () { return []; })])
      .then(function (r) { try { localStorage.setItem(K, JSON.stringify({ me: me, at: Date.now(), r: r })); } catch (e) {} return r; });
    try { var c = JSON.parse(localStorage.getItem(K) || 'null'); if (c && c.me === me && Date.now() - c.at < 600000 && Array.isArray(c.r)) { fresh.catch(function () {}); return Promise.resolve(c.r); } } catch (e) {}
    return fresh;
  }
  if (!window.__mplFetchHook) { window.__mplFetchHook = 1; var __of = window.fetch; window.fetch = function (u, o) { try { var m = String((o && o.method) || 'GET').toUpperCase(); if (m !== 'GET' && /\/api\/(follow|connections)/.test(String((u && u.url) || u))) void 0; } catch (e) {} return __of.apply(this, arguments); }; }
  setTimeout(function () { try { if (tok()) window.__mplFreshLoad().catch(function () {}); } catch (e) {} }, 4000);
  window.__mplPeek = function () { try { var c = JSON.parse(localStorage.getItem('mpl_cache_v1') || 'null'); if (c && c.me === myDid() && Array.isArray(c.r)) return c.r; } catch (e) {} return null; };
  window.__mplFreshLoad = function () { var me = myDid(); return Promise.all([api('/api/social/people'), api('/api/follow/following').catch(function () { return []; }), api('/api/follow/followers').catch(function () { return []; })]).then(function (r) { try { localStorage.setItem('mpl_cache_v1', JSON.stringify({ me: me, at: Date.now(), r: r })); } catch (e) {} return r; }); };
  document.addEventListener('click', function (e) { var t = e.target; if (t && t.closest && t.closest('#milanHamburger,.mig-k-menu') && tok()) window.__mplFreshLoad().catch(function () {}); }, true);
  function open() {
    var __old = document.querySelector('.mpl'); if (__old) { if (Date.now() - (__old.__t || 0) < 800) return; Array.prototype.forEach.call(document.querySelectorAll('.mpl'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); }
    ME = myDid(); PEOPLE = {}; STATE = {};
    var ov = mk('div', 'mpl'); ov.__t = Date.now(); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'People');
    var prev = document.body.style.overflow;
    function close() { Array.prototype.forEach.call(document.querySelectorAll('.mpl'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); document.body.style.overflow = prev; }
    header(ov, 'People', close);
    var s = mk('label', 'mpl-s'); s.innerHTML = SEARCH; var inp = mk('input'); inp.type = 'search'; inp.placeholder = 'Search people'; s.appendChild(inp); ov.appendChild(s);
    var list = mk('div', 'mpl-l'); list.appendChild(mk('div', 'mpl-msg', 'Loading people\u2026')); ov.appendChild(list);
    document.body.style.overflow = 'hidden'; document.body.appendChild(ov); try { if (getComputedStyle(ov).position === 'fixed') ov.style.zIndex = '2147481500'; } catch (x) {}
    inp.oninput = function () { var q = inp.value.trim().toLowerCase(); Array.prototype.forEach.call(list.querySelectorAll('.mpl-r'), function (r) { r.style.display = !q || r.getAttribute('data-name').indexOf(q) > -1 ? '' : 'none'; }); };
    var __mplDraw = function (r) {
        var people = Array.isArray(r[0]) ? r[0] : [], fing = {}, fers = {};
        (Array.isArray(r[1]) ? r[1] : []).forEach(function (x) { if (x && x.did) fing[x.did] = 1; });
        (Array.isArray(r[2]) ? r[2] : []).forEach(function (x) { if (x && x.did) fers[x.did] = 1; });
        list.innerHTML = '';
        if (!people.length) { list.appendChild(mk('div', 'mpl-msg', 'No other members yet.')); return; }
        people.forEach(function (p) {
          if (!p || !p.did) return; PEOPLE[p.did] = p;
          list.appendChild(row(p, stateOf(p.did, { follow: fing[p.did], fol: fers[p.did], conn: p.connectionStatus })));
        });
      if (inp.value) inp.oninput(); };
    var __mplCached = window.__mplPeek();
    if (__mplCached) { try { __mplDraw(__mplCached); } catch (x) {} }
    var __mplSig = __mplCached ? JSON.stringify(__mplCached) : '';
    window.__mplFreshLoad().then(function (r) { if (!ov.isConnected) return; if (JSON.stringify(r) === __mplSig) return; __mplDraw(r); }).catch(function (e) { if (__mplCached) return;  list.innerHTML = ''; list.appendChild(mk('div', 'mpl-msg', 'Could not load people. ' + (e && e.message ? e.message : ''))); });
  }
  function addButton() {
    var d = document.getElementById('milanMobileDrawer'); if (!d || d.querySelector('.mpl-open')) return;
    var bs = d.querySelectorAll('button'), after = null;
    for (var i = 0; i < bs.length; i++) { if (/my posts/i.test(bs[i].textContent || '')) { after = bs[i]; break; } }
    var b = mk('button', 'mpl-open', '\ud83d\udc65 People'); b.type = 'button';
    b.onclick = function (e) { e.preventDefault(); var c = document.getElementById('milanDrawerClose'); if (c) c.click(); open(); };
    if (after && after.parentNode) after.parentNode.insertBefore(b, after.nextSibling); else d.appendChild(b);
  }
  window.milanPeople = { open: open, version: 8 };
  function boot() { addButton(); setInterval(addButton, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
