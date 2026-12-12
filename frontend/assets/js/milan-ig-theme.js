/* MILAN IG theme (12 Dec 2026): Instagram-style dark mode for the phone home when MILAN is dark,
   and hides the Home / My posts / Public box on the phone home. Off switch: localStorage.setItem('migThemeOff','1') */
(function () {
  'use strict';
  try { if (localStorage.getItem('migThemeOff') === '1' || localStorage.getItem('migPolishOff') === '1') return; } catch (e) {}
  var PHONE = '(max-width: 900px)';
  var T = '#f5f5f5', T2 = '#a8a8a8', LINE = '#262626';
  var D = 'html body.mig-dark';
  var css = ['@media ' + PHONE + '{',
    D + ' .mig-plain,' + D + ' #mig .mig-bar .mig-plain{color:' + T + '!important}',
    D + ' #mig .mig-row .mig-st .mig-nm{color:' + T + '!important}',
    D + ' #mig .mig-row .mig-st .mig-av{border-color:var(--mig-bg,#000)!important}',
    D + ' #mig .mig-row .mig-st .mig-add{background:#fafafa!important;color:#000!important;border-color:var(--mig-bg,#000)!important}',
    D + ' #milanTabbar{background:#000!important;border-color:' + LINE + '!important;box-shadow:0 4px 18px rgba(0,0,0,.6)!important}',
    D + ' #milanTabbar button{color:' + T + '!important}',
    D + ' #milanTabbar button.on{background:' + LINE + '!important}',
    D + ' #milanTabbar .mtb-av{box-shadow:0 0 0 1px #363636!important}',
    D + ' #milanTabbar button.on .mtb-av{box-shadow:0 0 0 2px ' + T + '!important}',
    D + '.mig-ig #milanFeedList .postUser b,' + D + '.mig-ig #milanFeedList .postMetrics,' + D + '.mig-ig #milanFeedList .postTitle,' + D + '.mig-ig #milanFeedList .postText{color:' + T + '!important}',
    D + '.mig-ig #milanFeedList .reactionBar>.mig-a,' + D + '.mig-ig #milanFeedList .mig-dots{color:' + T + '!important}',
    D + '.mig-ig #milanFeedList .reactionBar>.mig-a-save.mig-on svg{fill:' + T + '}',
    D + '.mig-ig #milanFeedList .mig-cmt,' + D + '.mig-ig .mig-more{color:' + T2 + '!important}',
    D + '.mig-ig #milanFeedList .postBody .badge{color:#e0f1ff!important}',
    D + '.mig-ig #milanFeedList .mig-pm{background:' + LINE + '!important}',
    D + ' .mig-reel{background:transparent!important;color:' + T + '!important}',
    D + ' .mig-reel .mig-rsub{color:' + T2 + '!important}',
    D + ' .mig-reel .mig-ra button{color:' + T + '!important}',
    D + ' .mig-reel .mig-ra .mig-rsave.mig-on svg{fill:' + T + '}',
    D + ' .mig-reel .mig-rvc{color:' + T2 + '!important}',
    D + ' .mig-cs{background:' + LINE + '!important;color:' + T + '!important}',
    D + ' .mig-cs button{color:' + T + '!important;border-color:#363636!important}',
    D + ' .mig-cs-t{border-color:#363636!important}',
    D + ' .mig-full{background:#000!important;color:' + T + '!important}',
    D + ' .mig-full>h3{background:#000!important;border-color:' + LINE + '!important}',
    D + ' .mig-back{color:' + T + '!important}',
    '}'].join('');
  var st = document.createElement('style'); st.id = 'migThemeCss'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function rgb(s) { var m = String(s || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; var p = m[1].split(',').map(parseFloat); if (p.length > 3 && p[3] === 0) return null; return p; }
  function bgOf(el) { for (var e = el; e && e.nodeType === 1; e = e.parentElement) { var c = rgb(getComputedStyle(e).backgroundColor); if (c) return c; } return rgb(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255]; }
  function theme() {
    if (!document.body) return;
    var ref = document.getElementById('mig') || document.getElementById('milanFeedList') || document.body;
    var c = bgOf(ref), lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
    var dark = lum < 0.45;
    document.body.classList.toggle('mig-dark', dark);
    document.documentElement.style.setProperty('--mig-bg', 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')');
  }

  var SKIP = '#milanMobileDrawer,.milan-drawer-nav,header.topbar,#milanTabbar,#mig'; /* v2: .nav allowed - the feed tabs live in .nav */
  function tabsBox() {
    var bs = document.querySelectorAll('button,a,[role="tab"]');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (!/^\W*my\s*posts?\W*$/i.test((b.textContent || '').trim())) continue;
      if (b.closest(SKIP)) continue;
      for (var e = b.parentElement, k = 0; e && k < 4; e = e.parentElement, k++) {
        var t = (e.textContent || '').replace(/\s+/g, ' ');
        if (t.length > 140 || e.querySelectorAll('button,a,[role="tab"]').length > 8) break;
        if (e.querySelector('#milanFeedList,#mig,.composer')) break;
        if (/\bhome\b/i.test(t) && /\bpublic\b/i.test(t)) { e.classList.add('mig-hide-home'); break; }
      }
    }
  }
  var hs = document.createElement('style'); hs.textContent = 'body.mig-ig .mig-hide-home{display:none!important}'+'body.mig-ig .mig-feedcard{background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;border-radius:0!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;min-height:0!important}'+'body.mig-ig .mig-feedcard::before,body.mig-ig .mig-feedcard::after{display:none!important}'+'body.mig-ig .mig-empty-text{font-size:0!important;padding:0!important;min-height:0!important}';
  (document.head || document.documentElement).appendChild(hs);

  /* v3: the feed box looks like Instagram - no card, only posts */
  function feedCard() {
    var list = document.getElementById('milanFeedList'); if (!list) return;
    var card = list.parentElement; if (!card || card === document.body || card.querySelector('#mig')) return;
    card.classList.add('mig-feedcard');
    for (var i = 0; i < card.children.length; i++) { var c = card.children[i]; if (c !== list && !c.contains(list)) c.classList.add('mig-hide-home'); }
    var kids = list.children;
    for (var j = 0; j < kids.length; j++) { var k = kids[j], t = k.textContent || '';
      if (!k.classList.contains('post') && !k.classList.contains('mig-reel') && t.length < 160 && /no posts yet|share something above/i.test(t)) k.classList.add('mig-hide-home'); }
    list.classList.toggle('mig-empty-text', !list.children.length && /no posts yet/i.test(list.textContent || ''));
  }
  function tick() { try { theme(); tabsBox(); feedCard(); } catch (e) {} }
  function boot() { tick(); setInterval(tick, 1500); }
  window.migTheme = { version: 3, run: tick };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
