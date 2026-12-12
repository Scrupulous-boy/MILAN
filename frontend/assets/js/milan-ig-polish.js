/* MILAN IG polish v1 (12 Dec 2026): Instagram-style phone home, MILAN branding kept.
   Off switch: localStorage.setItem('migPolishOff','1') */
(function(){
  'use strict';
  try{ if(localStorage.getItem('migPolishOff')==='1') return; }catch(e){}
  var PHONE='(max-width: 820px)';
  function phone(){ try{ return window.matchMedia(PHONE).matches; }catch(e){ return true; } }
  var css='@media '+PHONE+'{'+
    '#milanControlFab{display:none!important}'+
    '.mig-hide-fab{display:none!important}'+
    '.mig-plain{background:transparent!important;background-image:none!important;box-shadow:none!important;border:0!important;border-radius:0!important;color:#262626!important;padding:4px 6px!important;min-width:0!important;width:auto!important;height:auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;position:relative}'+
    '.mig-ico{display:inline-flex;line-height:0}'+
    '.mig-ico svg{width:26px;height:26px;display:block}'+
    '#milanTabbar{background:#fff!important;background-image:none!important;border-top:1px solid #dbdbdb!important;box-shadow:none!important}'+
    '#milanTabbar>nav,#milanTabbar>div{background:transparent!important}'+
    '#milanTabbar a,#milanTabbar button{color:#262626!important}'+
  '}';
  var st=document.createElement('style'); st.id='migPolishCss'; st.textContent=css;
  (document.head||document.documentElement).appendChild(st);

  var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var ICONS={
    plus:A+'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/></svg>',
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
      btn.classList.add('mig-plain');
      if(!btn.getAttribute('aria-label')) btn.setAttribute('aria-label',key);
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
  window.migPolish={version:1,run:run};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
