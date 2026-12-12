/* MILAN self profile (12 Dec 2026): your own profile (Profile tab) looks the same as other members' profiles in People:
   rounded top bar with back, your name and menu; the same compact card; no Recent activity and no floating buttons.
   Your card stays the real one, so posting works as before. Off switch: localStorage.setItem('migSelfOff','1') */
(function () {
  'use strict';
  try { if (localStorage.getItem('migSelfOff') === '1') return; } catch (e) {}
  var UI = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var css = [
    'body.mph-vis{padding-top:0!important}',
    'body.mph-vis:not(.msp-menu) header.topbar{height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important;filter:none!important;position:static!important}',
    'body.mph-vis .mig-hide-home{display:none!important}',
    '@media (max-width:900px){body.mph-vis #milan-scroller,body.mph-vis #milan-scroll-calm,body.mph-vis #milanControlFab{display:none!important}}',
    'body:not(.mph-vis) .msp-bar{display:none!important}',
    '.msp-bar{display:flex;align-items:center;gap:12px;margin:10px 12px 12px;padding:12px 14px;border-radius:20px;border:1px solid rgba(148,163,184,.14);background:rgba(255,255,255,.035);color:#f1f5f9}',
    'body:not(.mig-dark) .msp-bar{background:#fff;border-color:#e5e7eb;color:#0f172a}',
    '.msp-bar .msp-b{all:unset;cursor:pointer;line-height:0;color:inherit;padding:2px;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;width:auto!important;height:auto!important;min-width:0!important}',
    '.msp-bar .msp-b svg{width:26px;height:26px}',
    '.msp-t{flex:1;min-width:0;font:700 20px/1.2 ' + UI + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    'body.mph-vis .msp-hide{display:none!important}'
  ].join('');
  var st = document.createElement('style'); st.id = 'milanSelfProfile'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var NAME = '';
  (function () {
    var tok = ''; try { tok = localStorage.getItem('milan_token') || ''; } catch (e) {}
    if (!tok) return;
    var urls = ['/api/me', '/api/profile', '/api/settings', '/api/social/me'];
    (function next(i) {
      if (i >= urls.length) return;
      fetch(urls[i], { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { var n = j && (j.name || (j.user && j.user.name) || (j.profile && j.profile.name) || (j.settings && j.settings.name)); if (n && typeof n === 'string' && n.trim()) NAME = n.trim(); else next(i + 1); })
        .catch(function () { next(i + 1); });
    })(0);
  })();
  function myName() {
    if (NAME) return NAME;
    var n = document.querySelector('#mph .mph-name');
    var t = n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return t || 'Your profile';
  }
  var hf = 0;
  function hideFloat() {
    if (++hf % 3) return;
    var vw = window.innerWidth, els = document.body.getElementsByTagName('*');
    for (var i = 0; i < els.length; i++) {
      var el = els[i]; if (el.classList.contains('msp-hide')) continue;
      var w = el.offsetWidth, h = el.offsetHeight; if (!w || w > 90 || h > 200) continue;
      if (el.closest('#milanTabbar,.mpl,.msp-bar,#mph')) continue;
      if (getComputedStyle(el).position !== 'fixed') continue;
      var r = el.getBoundingClientRect(); if (r.right < vw - 120 || r.top < 80) continue;
      el.classList.add('msp-hide');
    }
  }
  function bar(mph) {
    var b = document.querySelector('.msp-bar');
    if (!b) {
      b = document.createElement('div'); b.className = 'msp-bar';
      var back = document.createElement('button'); back.type = 'button'; back.className = 'msp-b'; back.setAttribute('aria-label', 'Back'); back.innerHTML = BACK;
      back.onclick = function () { var t = document.querySelector('#milanTabbar button'); if (t) t.click(); };
      var title = document.createElement('div'); title.className = 'msp-t';
      var menu = document.createElement('button'); menu.type = 'button'; menu.className = 'msp-b'; menu.setAttribute('aria-label', 'Menu'); menu.innerHTML = MENU;
      menu.onclick = function () { document.body.classList.add('msp-menu'); var hb = document.getElementById('milanHamburger'); if (hb) setTimeout(function () { hb.click(); }, 30); };
      b.appendChild(back); b.appendChild(title); b.appendChild(menu);
    }
    if (b.nextSibling !== mph && mph.parentNode) mph.parentNode.insertBefore(b, mph);
    var t = b.querySelector('.msp-t'), nm = myName(); if (t.textContent !== nm) t.textContent = nm;
  }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#milanDrawerClose,#milanTabbar')) document.body.classList.remove('msp-menu');
  }, true);
  function tick() {
    if (!document.body) return;
    var mph = document.getElementById('mph');
    if (mph && mph.classList.contains('mpp-clone')) mph = null;
    var vis = !!(mph && mph.offsetHeight > 0);
    document.body.classList.toggle('mph-vis', vis);
    if (vis) { bar(mph); hideFloat(); }
  }
  function boot() { tick(); setInterval(tick, 700); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
