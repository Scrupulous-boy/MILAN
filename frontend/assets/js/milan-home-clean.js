/* MILAN home clean (12 Dec 2026): phone home shows only Instagram-style content.
   Hides the Home / My posts / Public feed tabs and the Recent activity card on the phone home.
   Off switch: localStorage.setItem('migCleanOff','1') */
(function () {
  'use strict';
  try { if (localStorage.getItem('migCleanOff') === '1') return; } catch (e) {}
  var st = document.createElement('style'); st.id = 'migHomeClean';
  st.textContent = 'body.mig-ig .milan-feed-tabs,body.mig-ig .milan-feed-mode,body.mig-ig .mig-hide-home{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
  var RX = /^\s*recent activity\s*$/i;
  function sweep() {
    var hs = document.querySelectorAll('h1,h2,h3,h4,h5,strong,b,.card-title,[class*="title"]');
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i];
      if (!RX.test(h.textContent || '')) continue;
      var box = h.closest('.card,.right-card,section,aside>div') || h.parentElement;
      if (!box || box.classList.contains('mig-hide-home')) continue;
      if (box.querySelector('#milanFeedList,#mig,.composer') || box.id === 'milanFeedList' || box.tagName === 'BODY') continue;
      box.classList.add('mig-hide-home');
    }
  }
  function boot() { sweep(); setInterval(sweep, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
