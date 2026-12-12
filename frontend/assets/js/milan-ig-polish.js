/* MILAN IG polish v3 (12 Dec 2026): Instagram-style phone home, MILAN branding kept.
   Off switch: localStorage.setItem('migPolishOff','1') */
(function(){
  'use strict';
  try{ if(localStorage.getItem('migPolishOff')==='1') return; }catch(e){}
  var PHONE='(max-width: 900px)';
  function phone(){ try{ return window.matchMedia(PHONE).matches; }catch(e){ return true; } }
  function mk(t,c){ var e=document.createElement(t); if(c) e.className=c; return e; }
  var G='linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)';
  var R='html body #mig .mig-row .mig-st';
  var F='body.mig-ig #milanFeedList ';
  var UI='system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var css=[
    '.mig-more,.mig-cap-u{display:none}',
    '#mig .mig-bar .mig-k-plus,#mig .mig-bar .mig-k-menu{display:none}',
    '@media '+PHONE+'{',
    '#milanControlFab{display:none!important}',
    '.mig-hide-fab{display:none!important}',
    /* top bar */
    'html body #mig .mig-bar{position:relative!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:2px!important;padding:6px 2px 10px!important;min-height:46px}',
    'html body #mig .mig-bar .mig-k-plus{margin-right:auto!important}',
    'html body #mig .mig-bar .mig-logo{display:block!important;position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-55%)!important;font:700 27px/1 '+UI+'!important;letter-spacing:1px!important;pointer-events:none;white-space:nowrap}',
    '.mig-plain{background:transparent!important;background-image:none!important;box-shadow:none!important;border:0!important;border-radius:0!important;color:#000!important;padding:4px 6px!important;min-width:0!important;width:auto!important;height:auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;position:relative}',
    '.mig-plain svg{width:27px!important;height:27px!important;display:block}',
    /* stories */
    'html body #mig .mig-row{gap:14px!important;padding:2px 4px 12px!important}',
    R+'{width:84px!important;flex:none!important;background:none!important;box-shadow:none!important;border:0!important;padding:0!important;overflow:visible!important}',
    R+' .mig-ring{position:relative!important;display:block!important;width:80px!important;height:80px!important;margin:0 auto!important;padding:3px!important;border-radius:50%!important;box-sizing:border-box!important;background:'+G+'!important}',
    R+' .mig-av{width:100%!important;height:100%!important;border-radius:50%!important;border:3px solid #fff!important;box-sizing:border-box!important;object-fit:cover!important;display:block!important}',
    R+'.seen .mig-ring{background:#dbdbdb!important}',
    R+'.none .mig-ring{background:none!important;padding:0!important}',
    R+'.none .mig-av{border:0!important}',
    R+' .mig-add{position:absolute!important;top:auto!important;left:auto!important;right:0!important;bottom:0!important;width:24px!important;height:24px!important;border-radius:50%!important;background:#000!important;color:#fff!important;border:2.5px solid #fff!important;box-sizing:border-box!important;display:grid!important;place-items:center!important;font:600 17px/1 '+UI+'!important;padding:0!important;margin:0!important}',
    R+' .mig-nm{display:block!important;margin-top:6px!important;font:400 12px/1.3 '+UI+'!important;color:#262626!important;text-align:center!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:84px!important}',
    /* tabbar */
    'html body #milanTabbar{left:10px!important;right:10px!important;bottom:calc(8px + env(safe-area-inset-bottom))!important;height:62px!important;padding:0 6px!important;background:#fff!important;background-image:none!important;border:1px solid #efefef!important;border-radius:999px!important;box-shadow:0 4px 18px rgba(0,0,0,.12)!important}',
    'html body #milanTabbar button{color:#000!important;opacity:1!important;height:48px!important;margin:0 4px!important;border-radius:999px!important}',
    'html body #milanTabbar button.on{background:#efefef!important}',
    'html body #milanTabbar svg{width:26px!important;height:26px!important;stroke-width:1.9!important}',
    'html body #milanTabbar button.on svg{stroke-width:2.6!important}',
    'html body #milanTabbar .mtb-av{box-shadow:0 0 0 1px #dbdbdb!important}',
    'html body #milanTabbar button.on .mtb-av{box-shadow:0 0 0 2px #000!important}',
    'html body.has-mtb{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}',
    /* home = Instagram: one bar, no composer / feed header / strip */
    'body.mig-ig{overflow-x:hidden!important;padding-top:0!important}',
    'body.mig-ig header.topbar{height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important;filter:none!important;position:static!important}',
    'body.mig-ig .composer.card,body.mig-ig .milan-feed-header,body.mig-ig #mfStrip,body.mig-ig #milanOmniHome{display:none!important}',
    /* post card */
    F+'.card.post{width:100vw!important;max-width:100vw!important;margin:0 0 16px calc(50% - 50vw)!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important}',
    F+'.postHead{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:8px 12px!important;margin:0!important;border:0!important}',
    F+'.postUser{display:flex!important;align-items:center!important;gap:10px!important}',
    F+'.postUser>:first-child{width:32px!important;height:32px!important;min-width:32px!important;border-radius:50%!important;overflow:hidden!important;margin:0!important;font-size:13px!important}',
    F+'.postUser>:first-child img{width:100%!important;height:100%!important;object-fit:cover!important}',
    F+'.postUser b{font:600 14px/1.2 '+UI+'!important;color:#000!important}',
    F+'.postUser .mini,'+F+'.postHead>div:last-child .badge{display:none!important}',
    F+'.card.post>:not(.postHead):not(.postBody):not(.postMetrics){border-radius:0!important;margin-left:0!important;margin-right:0!important}',
    F+'.card.post>:not(.postHead):not(.postBody):not(.postMetrics) img,'+F+'.card.post video{width:100%!important;max-width:100%!important;border-radius:0!important;display:block}',
    F+'.postMetrics{padding:6px 12px 0!important;font:600 14px/1.3 '+UI+'!important;color:#000!important}',
    F+'.postBody{padding:4px 12px 0!important;margin:0!important}',
    F+'.postTitle{font:600 14px/1.35 '+UI+'!important;margin:0 0 2px!important;color:#000!important}',
    F+'.postText{font:400 14px/1.4 '+UI+'!important;color:#000!important;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden!important;white-space:pre-line}',
    F+'.postText.mig-open{display:block!important;-webkit-line-clamp:unset}',
    'body.mig-ig .mig-cap-u{display:inline!important;font-weight:600}',
    'body.mig-ig .mig-more{display:inline!important;border:0;background:none;color:#737373;padding:0;font:400 14px '+UI+';cursor:pointer}',
    F+'.postBody .badge{background:none!important;border:0!important;padding:0!important;margin:0 4px 0 0!important;color:#00376b!important;font:400 14px '+UI+'!important}',
    /* create sheet */
    '.mig-cs-ov{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.45);display:flex;align-items:flex-end}',
    '.mig-cs{width:100%;background:#fff;color:#000;border-radius:16px 16px 0 0;padding:6px 0 calc(16px + env(safe-area-inset-bottom));animation:migUp .22s ease}',
    '@keyframes migUp{from{transform:translateY(100%)}to{transform:none}}',
    '.mig-cs-grab{width:40px;height:4px;border-radius:2px;background:#dbdbdb;margin:4px auto 10px}',
    '.mig-cs-t{text-align:center;font:700 16px '+UI+';padding:2px 0 12px;border-bottom:1px solid #efefef}',
    '.mig-cs button{display:flex;align-items:center;gap:14px;width:100%;border:0;background:none;padding:14px 20px;font:400 16px '+UI+';color:#000;text-align:left;border-bottom:1px solid #f2f2f2;cursor:pointer}',
    '.mig-cs button svg{width:26px;height:26px;flex:none}',
    /* notifications full page */
    '.mig-full{position:fixed!important;inset:0!important;width:100%!important;max-width:none!important;height:100%!important;max-height:none!important;margin:0!important;border-radius:0!important;transform:none!important;overflow-y:auto!important;background:#fff!important;color:#000!important;z-index:10060!important;padding:0 0 env(safe-area-inset-bottom)!important}',
    '.mig-full>h3{position:sticky;top:0;background:#fff;display:flex;align-items:center;gap:12px;margin:0!important;padding:14px 12px!important;font:700 22px/1.2 '+UI+'!important;border-bottom:1px solid #efefef;z-index:1}',
    '.mig-back{border:0;background:none;padding:2px;line-height:0;color:#000;cursor:pointer}',
    '.mig-back svg{width:26px;height:26px}',
    '}'
  ].join('');
  var st=mk('style'); st.id='migPolishCss'; st.textContent=css;
  (document.head||document.documentElement).appendChild(st);

  var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var ICONS={
    plus:A+'<path d="M12 4v16M4 12h16"/></svg>',
    menu:A+'<path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    back:A+'<path d="M15 5l-7 7 7 7"/></svg>',
    reel:A+'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 8h18M8 3l3 5M14 3l3 5"/><path d="M10 11.5v5l4.5-2.5z"/></svg>',
    post:A+'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 15l5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/></svg>',
    story:A+'<circle cx="12" cy="12" r="9" stroke-dasharray="3 2.5"/><path d="M12 8v8M8 12h8"/></svg>',
    live:A+'<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/></svg>'
  };

  var igOff=false, menuOff=false;
  function state(){
    if(!document.body) return;
    var root=document.getElementById('mig');
    var on=phone()&&!igOff&&!!root&&root.offsetHeight>0;
    document.body.classList.toggle('mig-ig',on);
  }

  function fixBar(){
    var bar=document.querySelector('#mig .mig-bar'); if(!bar) return;
    if(!bar.querySelector('.mig-k-plus')){
      var p=mk('button','mig-ic mig-plain mig-k-plus'); p.type='button'; p.setAttribute('aria-label','Create');
      p.innerHTML=ICONS.plus; p.onclick=openCreate; bar.insertBefore(p,bar.firstChild);
    }
    var h=bar.querySelector('[aria-label="Activity"]');
    if(h&&!h.getAttribute('data-igp')){
      h.setAttribute('data-igp','1'); h.classList.add('mig-plain'); h.classList.add('mig-k-heart');
      h.addEventListener('click',function(){ setTimeout(fullSheet,80); setTimeout(fullSheet,400); });
    }
    if(document.getElementById('milanHamburger')&&!bar.querySelector('.mig-k-menu')){
      var m=mk('button','mig-ic mig-plain mig-k-menu'); m.type='button'; m.setAttribute('aria-label','Menu');
      m.innerHTML=ICONS.menu; m.onclick=openMenu; bar.appendChild(m);
    }
  }

  function openMenu(){
    var hb=document.getElementById('milanHamburger'); if(!hb) return;
    var c=document.getElementById('milanDrawerClose'), tb=document.querySelector('header.topbar'), esc=true;
    if(c&&tb&&tb.contains(c)){ esc=false; for(var e=c;e&&e!==tb;e=e.parentElement){ if(getComputedStyle(e).position==='fixed'){ esc=true; break; } } }
    if(!esc){ igOff=true; menuOff=true; state(); }
    hb.click();
  }

  function openCreate(){
    if(document.querySelector('.mig-cs-ov')) return;
    var ov=mk('div','mig-cs-ov'), sh=mk('div','mig-cs');
    sh.appendChild(mk('div','mig-cs-grab'));
    var t=mk('div','mig-cs-t'); t.textContent='Create'; sh.appendChild(t);
    function close(){ if(ov.parentNode) ov.parentNode.removeChild(ov); }
    [['reel','Reel'],['post','Post'],['story','Story'],['live','Live']].forEach(function(it){
      var b=mk('button'); b.type='button'; b.innerHTML=ICONS[it[0]]+'<span>'+it[1]+'</span>';
      b.onclick=function(){ close(); act(it[0]); }; sh.appendChild(b);
    });
    ov.onclick=function(e){ if(e.target===ov) close(); };
    ov.appendChild(sh); document.body.appendChild(ov);
  }
  function act(k){
    if(k==='reel'){ location.href='/reels'; return; }
    if(k==='live'){ location.href='/live'; return; }
    if(k==='story'){ var a=document.querySelector('#mig .mig-add'); if(a) a.click(); return; }
    igOff=true; state();
    var c=document.querySelector('.composer'); if(!c) return;
    c.scrollIntoView({block:'start',behavior:'smooth'});
    var f=c.querySelector('textarea,[contenteditable="true"],input[type="text"]');
    if(f) setTimeout(function(){ try{ f.focus(); }catch(e){} },350);
  }

  function fullSheet(){
    if(!phone()) return;
    var hs=document.querySelectorAll('h3'), h=null;
    for(var i=hs.length-1;i>=0;i--){ if((hs[i].textContent||'').trim()==='Activity'){ h=hs[i]; break; } }
    if(!h||h.getAttribute('data-igp')) return;
    h.setAttribute('data-igp','1');
    var sh=h.parentElement; if(!sh) return;
    sh.classList.add('mig-full');
    h.textContent='Notifications';
    var back=mk('button','mig-back'); back.type='button'; back.setAttribute('aria-label','Back'); back.innerHTML=ICONS.back;
    back.onclick=function(){
      var ov=sh.parentElement;
      if(ov&&ov!==document.body&&getComputedStyle(ov).position==='fixed'){ ov.click(); setTimeout(function(){ if(ov.parentNode) ov.parentNode.removeChild(ov); },150); }
      else if(sh.parentNode){ sh.parentNode.removeChild(sh); }
    };
    h.insertBefore(back,h.firstChild);
  }

  function decorate(){
    var ps=document.querySelectorAll('#milanFeedList .card.post');
    for(var i=0;i<ps.length;i++){
      var a=ps[i]; if(a.getAttribute('data-igp')) continue; a.setAttribute('data-igp','1');
      var nb=a.querySelector('.postUser b'), name=nb?(nb.textContent||'').trim():'';
      var t=a.querySelector('.postTitle'), tx=a.querySelector('.postText');
      if(t&&/^\s*Untitled\s*$/i.test(t.textContent||'')) t.style.display='none';
      if(tx&&(tx.textContent||'').trim()){
        if(name){ var u=mk('b','mig-cap-u'); u.textContent=name+' '; tx.insertBefore(u,tx.firstChild); }
        if((tx.textContent||'').length>110){
          var m=mk('button','mig-more'); m.type='button'; m.textContent='more';
          (function(tx,m){ m.onclick=function(){ tx.classList.add('mig-open'); if(m.parentNode) m.parentNode.removeChild(m); }; })(tx,m);
          tx.parentNode.insertBefore(m,tx.nextSibling);
        }
      }
    }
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
      if(el.closest('#milanTabbar,#mig,.mig-cs-ov')||safeUp(el)) continue;
      if(getComputedStyle(el).position!=='fixed') continue;
      if(el.getBoundingClientRect().left<vw*0.6) continue;
      var t=(el.textContent||'').trim(), nm=nameOf(el);
      if(!((t&&ARROWS.test(t))||(!t&&el.querySelector('svg')&&NAMEY.test(nm)))) continue;
      el.classList.add('mig-hide-fab');
    }
  }

  document.addEventListener('click',function(e){
    var t=e.target; if(!t||!t.closest) return;
    if(menuOff&&t.closest('#milanDrawerClose')){ menuOff=false; igOff=false; setTimeout(state,250); }
    var b=t.closest('#milanTabbar button'); if(!b) return;
    var i=Array.prototype.indexOf.call(b.parentNode.children,b);
    if(i===0){
      var wasTop=(window.scrollY||window.pageYOffset||0)<40;
      igOff=false; menuOff=false; state();
      if(wasTop){ var r=document.getElementById('milanFeedRefresh'); if(r) setTimeout(function(){ r.click(); },50); }
    } else if(i===3){ igOff=true; state(); }
    setTimeout(run,600);
  },true);

  function tick(){ try{ fixBar(); state(); decorate(); }catch(e){} }
  function run(){ tick(); try{ hideFabs(); }catch(e){} }
  function boot(){
    run(); setInterval(tick,700);
    [800,2500,6000].forEach(function(ms){ setTimeout(run,ms); });
    window.addEventListener('resize',function(){ setTimeout(run,200); });
  }
  window.migPolish={version:3,run:run,off:function(){ igOff=true; state(); }};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
