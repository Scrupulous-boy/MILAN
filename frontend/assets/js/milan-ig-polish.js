/* MILAN IG polish v2 (12 Dec 2026): Instagram-style phone home, MILAN branding kept.
   Off switch: localStorage.setItem('migPolishOff','1') */
(function(){
  'use strict';
  try{ if(localStorage.getItem('migPolishOff')==='1') return; }catch(e){}
  var PHONE='(max-width: 900px)';
  function phone(){ try{ return window.matchMedia(PHONE).matches; }catch(e){ return true; } }
  var G='linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)';
  var R='html body #mig .mig-row .mig-st';
  var css=['@media '+PHONE+'{',
    '#milanControlFab{display:none!important}',
    '.mig-hide-fab{display:none!important}',
    'html body #mig .mig-bar{position:relative!important;display:flex!important;align-items:center!important;justify-content:space-between!important;padding:6px 2px 10px!important;min-height:46px}',
    'html body #mig .mig-bar .mig-logo{display:block!important;position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-55%)!important;font:700 27px/1 system-ui,-apple-system,sans-serif!important;letter-spacing:1px!important;pointer-events:none;white-space:nowrap}',
    '.mig-plain{background:transparent!important;background-image:none!important;box-shadow:none!important;border:0!important;border-radius:0!important;color:#000!important;padding:4px 6px!important;min-width:0!important;width:auto!important;height:auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;position:relative}',
    '.mig-ico{display:inline-flex;line-height:0}',
    '.mig-ico svg{width:27px;height:27px;display:block}',
    'html body #mig .mig-row{gap:14px!important;padding:2px 4px 12px!important}',
    R+'{width:84px!important;flex:none!important;background:none!important;box-shadow:none!important;border:0!important;padding:0!important;overflow:visible!important}',
    R+' .mig-ring{position:relative!important;display:block!important;width:80px!important;height:80px!important;margin:0 auto!important;padding:3px!important;border-radius:50%!important;box-sizing:border-box!important;background:'+G+'!important}',
    R+' .mig-av{width:100%!important;height:100%!important;border-radius:50%!important;border:3px solid #fff!important;box-sizing:border-box!important;object-fit:cover!important;display:block!important}',
    R+'.seen .mig-ring{background:#dbdbdb!important}',
    R+'.none .mig-ring{background:none!important;padding:0!important}',
    R+'.none .mig-av{border:0!important}',
    R+' .mig-add{position:absolute!important;top:auto!important;left:auto!important;right:0!important;bottom:0!important;width:24px!important;height:24px!important;border-radius:50%!important;background:#000!important;color:#fff!important;border:2.5px solid #fff!important;box-sizing:border-box!important;display:grid!important;place-items:center!important;font:600 17px/1 system-ui,sans-serif!important;padding:0!important;margin:0!important}',
    R+' .mig-nm{display:block!important;margin-top:6px!important;font:400 12px/1.3 system-ui,-apple-system,sans-serif!important;color:#262626!important;text-align:center!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:84px!important}',
    'html body #milanTabbar{left:10px!important;right:10px!important;bottom:calc(8px + env(safe-area-inset-bottom))!important;height:62px!important;padding:0 6px!important;background:#fff!important;background-image:none!important;border:1px solid #efefef!important;border-radius:999px!important;box-shadow:0 4px 18px rgba(0,0,0,.12)!important}',
    'html body #milanTabbar button{color:#000!important;opacity:1!important;height:48px!important;margin:0 4px!important;border-radius:999px!important}',
    'html body #milanTabbar button.on{background:#efefef!important}',
    'html body #milanTabbar svg{width:26px!important;height:26px!important;stroke-width:1.9!important}',
    'html body #milanTabbar button.on svg{stroke-width:2.6!important}',
    'html body #milanTabbar .mtb-av{box-shadow:0 0 0 1px #dbdbdb!important}',
    'html body #milanTabbar button.on .mtb-av{box-shadow:0 0 0 2px #000!important}',
    'html body.has-mtb{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}',
  '}'].join('');
  var st=document.createElement('style'); st.id='migPolishCss'; st.textContent=css;
  (document.head||document.documentElement).appendChild(st);

  var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var ICONS={
    plus:A+'<path d="M12 4v16M4 12h16"/></svg>',
    heart:A+'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>'
  };
  var MAP={'+':'plus','\uFF0B':'plus','\u2795':'plus','\u2665':'heart','\u2661':'heart','\u2764':'heart','\u2764\uFE0F':'heart','\u22EF':'more','\u2026':'more','\u22EE':'more','\u2630':'more'};

  function fixTop(){
    if(!phone()) return;
    var root=document.getElementById('mig'); if(!root) return;
    var top=root.getBoundingClientRect().top, list=[], n;
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null,false);
    while((n=w.nextNode())){ if(MAP[(n.nodeValue||'').trim()]) list.push(n); }
    list.forEach(function(n){
      var key=MAP[(n.nodeValue||'').trim()], p=n.parentElement;
      if(!p||p.closest('.mig-st,.mig-ring,.mig-ico')) return;
      var r=p.getBoundingClientRect();
      if(!r.width||r.top-top>70||r.width>90) return;
      var btn=p.closest('button,a,[role="button"]')||p;
      var sp=document.createElement('span'); sp.className='mig-ico'; sp.setAttribute('aria-hidden','true');
      sp.innerHTML=ICONS[key];
      n.parentNode.replaceChild(sp,n);
      btn.classList.add('mig-plain'); btn.classList.add('mig-k-'+key);
      if(!btn.getAttribute('aria-label')) btn.setAttribute('aria-label',key);
      if(key==='plus'){ var bar=root.querySelector('.mig-bar'); if(bar&&bar.contains(btn)&&bar.firstChild!==btn) bar.insertBefore(btn,bar.firstChild); }
    });
  }

  var ARROWS=/^[\s\u2191\u2193\u2195\u21C5\u21E7\u21E9\u2B06\u2B07\u25B2\u25BC\u25B4\u25BE\u2303\u2304\u02C4\u02C5\u23F6\u23F7\u2699\uFE0F]+$/;
  var SAFE=/music|dock|audio|player|tabbar|toast|modal|sheet|chat|mic|chameleon|composer/i;
  var NAMEY=/up|down|scroll|top|pager|jump|flow|control|gear|setting|fab/i;
  function nameOf(el){ return (el.id||'')+' '+(typeof el.className==='string'?el.className:''); }
  function safeUp(el){ for(var k=0;el&&k<5;k++,el=el.parentElement){ if(SAFE.test(nameOf(el))) return true; } return false; }
  function hideFabs(){
    if(!phone()||!document.body) return;
    var vw=window.innerWidth, els=document.body.getElementsByTagName('*');
    for(var i=0;i<els.length;i++){
      var el=els[i];
      if(el.classList.contains('mig-hide-fab')) continue;
      var ow=el.offsetWidth, oh=el.offsetHeight;
      if(!ow||ow>90||oh>220) continue;
      if(el.closest('#milanTabbar,#mig')||safeUp(el)) continue;
      if(getComputedStyle(el).position!=='fixed') continue;
      if(el.getBoundingClientRect().left<vw*0.6) continue;
      var t=(el.textContent||'').trim(), nm=nameOf(el);
      if(!((t&&ARROWS.test(t))||(!t&&el.querySelector('svg')&&NAMEY.test(nm)))) continue;
      el.classList.add('mig-hide-fab');
      try{ console.info('[mig-polish] hid floating', el.id||nm, t); }catch(e){}
    }
  }

  function run(){ try{ fixTop(); hideFabs(); }catch(e){} }
  var tmr=null; function sched(){ clearTimeout(tmr); tmr=setTimeout(function(){ try{ fixTop(); }catch(e){} },120); }
  var tries=0;
  function attach(){
    var root=document.getElementById('mig');
    if(root&&window.MutationObserver){ new MutationObserver(sched).observe(root,{childList:true,subtree:true,characterData:true}); sched(); return; }
    if(++tries<40) setTimeout(attach,500);
  }
  function boot(){
    run(); attach();
    [800,2500,6000].forEach(function(ms){ setTimeout(run,ms); });
    window.addEventListener('resize',function(){ setTimeout(run,200); });
    document.addEventListener('click',function(e){ if(e.target&&e.target.closest&&e.target.closest('#milanTabbar')) setTimeout(run,600); },true);
  }
  window.migPolish={version:2,run:run};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
