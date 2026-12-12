/* MILAN profile clean (12 Dec 2026): own profile shows only the photo, Posts / Followers / Following / Friends and the posts.
   Composer box, tools, privacy picker, Publish, PRO tools and Recent activity are hidden inside the profile only.
   Floating up/down and settings buttons are hidden on phones. Off switch: localStorage.setItem('migProfileCleanOff','1') */
(function () {
  'use strict';
  try { if (localStorage.getItem('migProfileCleanOff') === '1') return; } catch (e) {}
  var css = '@media (max-width:900px){#milan-scroller,#milan-scroll-calm,#milanControlFab{display:none!important}}'
    + '#mph .mph-x,body.mph-vis .mig-hide-home{display:none!important}'
    + '#mph .composer .composer-row{justify-content:flex-start!important}';
  var st = document.createElement('style'); st.id = 'milanProfileClean'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
  var KEEP = '.mig-qs,.mini-avatar,#composerAvatar';
  function keepOnly(box) {
    for (var i = 0; i < box.children.length; i++) {
      var c = box.children[i];
      if (c.matches(KEEP)) continue;
      if (c.querySelector(KEEP)) keepOnly(c); else c.classList.add('mph-x');
    }
  }
  function sweep() {
    var mph = document.getElementById('mph');
    if (document.body) document.body.classList.toggle('mph-vis', !!(mph && mph.offsetHeight > 0));
    if (!mph) return;
    var comp = mph.querySelector('.composer');
    if (comp) keepOnly(comp);
  }
  function boot() { sweep(); setInterval(sweep, 800); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
