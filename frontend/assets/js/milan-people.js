/* MILAN People (12 Dec 2026): menu -> People. Every MILAN member with Follow / Follow back and Add friend / Accept. */
(function () {
  'use strict';
  function tok() { try { return localStorage.getItem('milan_token') || ''; } catch (e) { return ''; } }
  function api(u, o) {
    o = o || {}; var h = { Authorization: 'Bearer ' + tok(), Accept: 'application/json' };
    for (var k in (o.headers || {})) h[k] = o.headers[k]; o.headers = h;
    return fetch(u, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status)); return j; }); });
  }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  var UI = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var css = [
    '.mpl{position:fixed;inset:0;z-index:2147483000;background:#fff;color:#000;display:flex;flex-direction:column;font:400 14px/1.35 ' + UI + '}',
    '.mpl-h{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #efefef}',
    '.mpl .mpl-back{all:unset;cursor:pointer;line-height:0;color:inherit;padding:2px}',
    '.mpl .mpl-back svg{width:26px;height:26px}',
    '.mpl-t{font:700 20px/1.2 ' + UI + '}',
    '.mpl-s{margin:10px 14px;padding:0 12px;height:38px;border-radius:10px;background:#efefef;display:flex;align-items:center;gap:8px;color:#737373}',
    '.mpl-s input{all:unset;flex:1;font:400 15px ' + UI + ';color:#000}',
    '.mpl-l{flex:1;overflow-y:auto;padding:4px 0 calc(20px + env(safe-area-inset-bottom))}',
    '.mpl-r{display:flex;align-items:center;gap:12px;padding:8px 14px}',
    '.mpl-av{width:48px;height:48px;border-radius:50%;flex:none;overflow:hidden;display:grid;place-items:center;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font:600 18px ' + UI + '}',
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
    'body.mig-dark .mpl{background:#000;color:#f5f5f5}',
    'body.mig-dark .mpl-h{border-color:#262626}',
    'body.mig-dark .mpl-s{background:#262626;color:#a8a8a8}',
    'body.mig-dark .mpl-s input{color:#f5f5f5}',
    'body.mig-dark .mpl-sub,body.mig-dark .mpl-msg{color:#a8a8a8}',
    'body.mig-dark .mpl .mpl-b.g{background:#363636;color:#f5f5f5}'
  ].join('');
  var st = mk('style'); st.id = 'milanPeopleCss'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

  function avatar(p) {
    var a = mk('span', 'mpl-av'), letter = String(p.name || '?').trim().charAt(0).toUpperCase() || '?';
    var src = p.avatar || '';
    function letterOnly() { a.innerHTML = ''; a.appendChild(mk('span', 'mpl-lt', letter)); }
    if (!src) { letterOnly(); return a; }
    var im = mk('img'); im.alt = ''; im.onerror = letterOnly; im.src = src; a.appendChild(im);
    return a;
  }

  function row(p, fing, fers) {
    var r = mk('div', 'mpl-r'); r.setAttribute('data-name', String(p.name || '').toLowerCase());
    r.appendChild(avatar(p));
    var info = mk('div', 'mpl-i'); info.appendChild(mk('div', 'mpl-n', p.name || 'MILAN user'));
    var sub = mk('div', 'mpl-sub'); info.appendChild(sub); r.appendChild(info);
    var acts = mk('div', 'mpl-a'); r.appendChild(acts);
    var st = { follow: !!fing[p.did], fol: !!fers[p.did], conn: p.connectionStatus || 'none' };
    var fb = mk('button', 'mpl-b'); fb.type = 'button';
    var cb = mk('button', 'mpl-b g'); cb.type = 'button';
    function paint() {
      sub.textContent = st.conn === 'friends' ? 'Friends' : st.conn === 'received' ? 'Wants to be friends' : (st.fol && !st.follow ? 'Follows you' : (st.follow && st.fol ? 'You follow each other' : 'MILAN member'));
      fb.textContent = st.follow ? 'Following' : (st.fol ? 'Follow back' : 'Follow');
      fb.className = 'mpl-b' + (st.follow ? ' g' : '');
      cb.disabled = st.conn === 'sent' || st.conn === 'friends';
      cb.textContent = st.conn === 'friends' ? 'Friends' : st.conn === 'sent' ? 'Requested' : st.conn === 'received' ? 'Accept' : 'Add friend';
      cb.className = 'mpl-b' + (st.conn === 'received' ? '' : ' g');
    }
    fb.onclick = function () {
      fb.disabled = true;
      var req = st.follow ? api('/api/follow/' + encodeURIComponent(p.did), { method: 'DELETE' })
                          : api('/api/follow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ did: p.did }) });
      req.then(function () { st.follow = !st.follow; }).catch(function (e) { alert(e.message); }).then(function () { fb.disabled = false; paint(); });
    };
    cb.onclick = function () {
      if (cb.disabled) return;
      if (st.conn === 'received' && p.connectionId && typeof window.approveConnect === 'function') {
        cb.disabled = true; Promise.resolve(window.approveConnect(p.connectionId, p.name || 'this user')).then(function () { st.conn = 'friends'; paint(); });
      } else if (st.conn === 'none') {
        cb.disabled = true;
        var go = typeof window.sendConnect === 'function' ? Promise.resolve(window.sendConnect(p.did))
               : api('/api/connections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toDid: p.did, message: 'I would like to connect with you on MILAN.' }) });
        go.then(function () { st.conn = 'sent'; }).catch(function () {}).then(paint);
      }
    };
    acts.appendChild(fb); acts.appendChild(cb); paint();
    return r;
  }

  function open() {
    if (document.querySelector('.mpl')) return;
    var ov = mk('div', 'mpl'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'People');
    var h = mk('div', 'mpl-h'), back = mk('button', 'mpl-back'); back.type = 'button'; back.setAttribute('aria-label', 'Back'); back.innerHTML = BACK;
    h.appendChild(back); h.appendChild(mk('div', 'mpl-t', 'People')); ov.appendChild(h);
    var s = mk('label', 'mpl-s'); s.innerHTML = SEARCH; var inp = mk('input'); inp.type = 'search'; inp.placeholder = 'Search people'; s.appendChild(inp); ov.appendChild(s);
    var list = mk('div', 'mpl-l'); list.appendChild(mk('div', 'mpl-msg', 'Loading people\u2026')); ov.appendChild(list);
    var prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.body.appendChild(ov);
    function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); document.body.style.overflow = prev; }
    back.onclick = close;
    inp.oninput = function () { var q = inp.value.trim().toLowerCase(); Array.prototype.forEach.call(list.querySelectorAll('.mpl-r'), function (r) { r.style.display = !q || r.getAttribute('data-name').indexOf(q) > -1 ? '' : 'none'; }); };
    Promise.all([api('/api/social/people'), api('/api/follow/following').catch(function () { return []; }), api('/api/follow/followers').catch(function () { return []; })])
      .then(function (r) {
        var people = Array.isArray(r[0]) ? r[0] : [], fing = {}, fers = {};
        (Array.isArray(r[1]) ? r[1] : []).forEach(function (x) { if (x && x.did) fing[x.did] = 1; });
        (Array.isArray(r[2]) ? r[2] : []).forEach(function (x) { if (x && x.did) fers[x.did] = 1; });
        list.innerHTML = '';
        if (!people.length) { list.appendChild(mk('div', 'mpl-msg', 'No other members yet.')); return; }
        people.forEach(function (p) { if (p && p.did) list.appendChild(row(p, fing, fers)); });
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
  window.milanPeople = { open: open };
  function boot() { addButton(); setInterval(addButton, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
