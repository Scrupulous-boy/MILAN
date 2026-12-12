/* MILAN profile compact (12 Dec 2026): smaller, Instagram-like sizes for the profile card
   (photo, What's happening, counts, tool icons, Only me, Publish, PRO tools). The mirrored profiles
   in People copy this look automatically. Off switch: localStorage.setItem('migCompactOff','1') */
(function () {
  'use strict';
  try { if (localStorage.getItem('migCompactOff') === '1') return; } catch (e) {}
  var P = 'body #mph .composer ';
  var R = '.mpl ';
  var css = [
    P + '.mini-avatar{width:84px!important;height:84px!important;min-width:84px!important;font-size:30px!important}',
    P + 'textarea{min-height:48px!important;height:48px!important;font-size:15px!important;line-height:1.35!important;padding:12px 14px!important;border-radius:14px!important}',
    P + '.mig-qs b,' + P + '.mig-qs strong{font-size:17px!important;line-height:1.1!important}',
    P + '.mig-qs span,' + P + '.mig-qs small{font-size:12.5px!important}',
    P + '.composer-tools{gap:10px!important;justify-content:flex-start!important;flex-wrap:wrap!important}',
    P + '.composer-tools .tool{width:40px!important;height:40px!important;min-width:40px!important;min-height:0!important;padding:0!important;border-radius:12px!important;font-size:18px!important;display:inline-grid!important;place-items:center!important}',
    P + '.composer-tools .tool svg{width:20px!important;height:20px!important}',
    P + '.mpc-aud{height:36px!important;min-height:0!important;padding:0 12px!important;font-size:14px!important;border-radius:10px!important}',
    P + '.mpc-pub{height:40px!important;min-height:0!important;padding:0 16px!important;font-size:15px!important;line-height:40px!important;border-radius:999px!important}',
    P + '.mpc-prow{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:8px!important}',
    P + '.mpc-pro{height:40px!important;min-height:0!important;padding:0 8px!important;border-radius:999px!important;display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:5px!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important;margin:0!important}',
    P + '.mpc-pro svg{width:14px!important;height:14px!important;margin:0!important}',
    P + '.mpc-pro .mpg-lock{font-size:8.5px!important;padding:2px 5px!important;margin:0!important;display:inline-block!important}',
    R + '.mpp-card{padding:14px!important}',
    R + '.mpp-ring{width:84px!important;height:84px!important}',
    R + '.mpp-cmp{height:48px!important;font-size:15px!important;padding:12px 14px!important}',
    R + '.mpp-s b{font-size:17px!important}',
    R + '.mpp-s span{font-size:12.5px!important}',
    R + '.mpp-tools{grid-template-columns:repeat(5,40px)!important;justify-content:start!important;gap:10px!important;margin-top:14px!important}',
    R + '.mpp-tool{width:40px!important;height:40px!important;border-radius:12px!important}',
    R + '.mpp-tool svg{width:20px!important;height:20px!important}',
    R + '.mpp-aud{height:36px!important;font-size:14px!important;margin-top:12px!important;padding:0 12px!important}',
    R + '.mpp-pub{height:40px!important;line-height:40px!important;font-size:15px!important;margin-top:12px!important}',
    R + '.mpp-pro{gap:8px!important;margin-top:10px!important}',
    R + '.mpp-pt{height:40px!important;flex-direction:row!important;gap:5px!important;font-size:12px!important}',
    R + '.mpp-pt svg{width:14px!important;height:14px!important}',
    R + '.mpp-pt i{font-size:8.5px!important;padding:2px 5px!important}',
    /* v2: Only me fits its text, tool icons fill the full width */
    P + '.mpc-aud{width:fit-content!important;max-width:100%!important;min-width:0!important;flex:none!important;align-self:flex-start!important;justify-self:start!important;grid-column:1/-1!important;display:inline-flex!important;align-items:center!important;gap:10px!important}',
    P + '.composer-tools{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:10px!important;width:100%!important}',
    P + '.composer-tools .tool{width:100%!important;min-width:0!important;height:44px!important}',
    P + '.composer-tools .tool svg{width:22px!important;height:22px!important}',
    R + '.mpp-aud{width:fit-content!important}',
    R + '.mpp-tools{grid-template-columns:repeat(5,minmax(0,1fr))!important;justify-content:stretch!important}',
    R + '.mpp-tool{width:100%!important;height:44px!important}',
    R + '.mpp-tool svg{width:22px!important;height:22px!important}',
    P + '.mpc-wrap{display:contents!important}',
    P + '.mpc-prow .mpc-pro{width:100%!important;max-width:none!important;grid-column:auto!important;justify-self:stretch!important}',
    /* v4: PRO badge on its own line under the name; icons always fully visible */
    P + '.mpc-pro{height:56px!important;flex-direction:row!important;flex-wrap:wrap!important;align-content:center!important;row-gap:4px!important;border-radius:18px!important;padding:0 6px!important;overflow:visible!important}',
    '.mpc-pro::after{content:"";flex-basis:100%;height:0;order:8}',
    '.mpc-pro .mpg-lock{order:9!important}',
    P + '.mpc-pro svg{flex:none!important;width:15px!important;height:15px!important;display:inline-block!important;visibility:visible!important;opacity:1!important}',
    R + '.mpp-pt{height:56px!important;flex-wrap:wrap!important;align-content:center!important;row-gap:4px!important;border-radius:18px!important}',
    R + '.mpp-pt::after{content:"";flex-basis:100%;height:0;order:8}',
    R + '.mpp-pt i{order:9!important}',
    R + '.mpp-pt svg{flex:none!important;visibility:visible!important;opacity:1!important}',
    P + '.mpc-pro{flex-direction:column!important;flex-wrap:nowrap!important;justify-content:center!important;align-items:center!important;gap:4px!important;row-gap:4px!important;height:56px!important}',
    '.mpc-pro::after{display:none!important;content:none!important}',
    '.mpc-top{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;white-space:nowrap!important;max-width:100%!important;overflow:hidden!important}',
    '.mpc-top svg{flex:none!important;width:15px!important;height:15px!important;visibility:visible!important;opacity:1!important}'
  ].join('');
  var st = document.createElement('style'); st.id = 'milanProfileCompact'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
  function mark() {
    var comp = document.querySelector('#mph .composer'); if (!comp) return;
    var pub = comp.querySelector('#publishBtn,.publish'); if (pub) pub.classList.add('mpc-pub');
    var pros = comp.querySelectorAll('button');
    for (var i = 0; i < pros.length; i++) {
      var b = pros[i];
      if (b.querySelector('.mpg-lock')) { b.classList.add('mpc-pro'); continue; }
      var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 24 && /only me|public|friends|followers/i.test(t) && !b.closest('.mig-qs')) b.classList.add('mpc-aud');
    }
    /* v3: put all PRO pills in one 3-column grid, even when each pill sits in its own wrapper */
    var pl = comp.querySelectorAll('.mpc-pro');
    if (pl.length >= 3) {
      var lca = pl[0].parentElement;
      while (lca && lca !== comp && !Array.prototype.every.call(pl, function (x) { return lca.contains(x); })) lca = lca.parentElement;
      if (lca && lca !== comp) {
        lca.classList.add('mpc-prow');
        Array.prototype.forEach.call(pl, function (x) { for (var w = x.parentElement; w && w !== lca; w = w.parentElement) w.classList.add('mpc-wrap'); });
      }
    }
    /* v5: PRO on its own line - move icon + name into one row, PRO badge below it */
    Array.prototype.forEach.call(comp.querySelectorAll('.mpc-pro'), function (b) {
      if (b.getAttribute('data-mpc') === '1' && b.querySelector(':scope > .mpc-top')) return;
      var lock = b.querySelector('.mpg-lock');
      if (!lock) { var all = b.querySelectorAll('*'); for (var q = 0; q < all.length; q++) { if (!all[q].children.length && /^\s*PRO\s*$/.test(all[q].textContent || '')) { lock = all[q]; break; } } }
      if (!lock) return;
      if (lock.parentNode) lock.parentNode.removeChild(lock);
      var top = document.createElement('span'); top.className = 'mpc-top';
      while (b.firstChild) top.appendChild(b.firstChild);
      b.appendChild(top); b.appendChild(lock);
      b.setAttribute('data-mpc', '1');
    });
    var leaves = comp.querySelectorAll('span,b,strong,div,button,label');
    for (var k2 = 0; k2 < leaves.length; k2++) {
      var lf = leaves[k2]; if (lf.children.length > 1) continue;
      if (!/^\s*(\ud83d\udd12\s*)?only me\s*$/i.test(lf.textContent || '')) continue;
      for (var e = lf, d = 0; e && e !== comp && d < 4; e = e.parentElement, d++) {
        var cs = getComputedStyle(e), bg = cs.backgroundColor || '';
        if (parseFloat(cs.borderTopWidth) > 0 || (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg))) { e.classList.add('mpc-aud'); break; }
      }
    }
    var sels = comp.querySelectorAll('select');
    for (var j = 0; j < sels.length; j++) sels[j].classList.add('mpc-aud');
  }
  function boot() { mark(); setInterval(mark, 1000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
