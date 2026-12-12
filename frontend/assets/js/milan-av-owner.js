/* MILAN avatar owner (12 Dec 2026): saved profile photo belongs to one account only.
   When a different account logs in on the same phone, the old saved photo is cleared,
   so stories, tab bar and profile never show another account's DP. Runs before all other scripts. */
(function () {
  'use strict';
  var KEYS = ['milan_av_url', 'milanAvatar'];
  function who() {
    try {
      var t = localStorage.getItem('milan_token') || '';
      var p = t.split('.')[1]; if (!p) return '';
      p = p.replace(/-/g, '+').replace(/_/g, '/'); while (p.length % 4) p += '=';
      var j = JSON.parse(atob(p));
      return String(j.id || j.did || j.email || '');
    } catch (e) { return ''; }
  }
  try {
    var me = who();
    var owner = localStorage.getItem('milan_av_owner') || '';
    if (!me) { KEYS.forEach(function (k) { localStorage.removeItem(k); }); localStorage.removeItem('milan_av_owner'); return; }
    if (owner !== me) {
      KEYS.forEach(function (k) { localStorage.removeItem(k); });
      localStorage.setItem('milan_av_owner', me);
    }
  } catch (e) {}
})();
