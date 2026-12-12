/* MILAN IG reels-in-feed v3 (12 Dec 2026): public reels (video posts) shown inside the phone home feed, Instagram style.
   Off switch: localStorage.setItem('migReelsOff','1') */
(function(){
  'use strict';
  try{ if(localStorage.getItem('migReelsOff')==='1'||localStorage.getItem('migPolishOff')==='1') return; }catch(e){}
  var PHONE='(max-width: 900px)';
  function phone(){ try{ return window.matchMedia(PHONE).matches; }catch(e){ return true; } }
  function mk(t,c,txt){ var e=document.createElement(t); if(c) e.className=c; if(txt!=null) e.textContent=txt; return e; }
  var UI='system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var IC={
    like:A+'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    cmt:A+'<path d="M3 12a8.5 8.5 0 0 0 12.6 7.4L21 21l-1.6-5.1A8.5 8.5 0 1 0 3 12z"/></svg>',
    share:A+'<path d="M21.5 2.5L3 9.3l7.6 3.3 3.3 7.6z"/><path d="M21.5 2.5l-10.9 10.1"/></svg>',
    save:A+'<path d="M19 21l-7-5-7 5V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1z"/></svg>',
    reel:A+'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 8h18M8 3l3 5M14 3l3 5"/><path d="M10 11.5v5l4.5-2.5z"/></svg>',
    note:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="12" height="12"><path d="M9 3v10.6A3.5 3.5 0 1 0 11 17V7h6V3z"/></svg>',
    mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    sound:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    pop:'<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>'
  };
  var css=['body:not(.mig-ig) .mig-reel{display:none!important}',
    '@media '+PHONE+'{',
    'body.mig-ig .mig-reel{display:block;width:100vw;max-width:100vw;margin:0 0 16px calc(50% - 50vw);background:#fff;color:#000;font:400 14px/1.4 '+UI+'}',
    '.mig-rh{display:flex;align-items:center;gap:10px;padding:8px 12px}',
    '.mig-rav{width:32px;height:32px;border-radius:50%;overflow:hidden;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font:600 13px '+UI+'}',
    '.mig-rav img{width:100%;height:100%;object-fit:cover;display:block}',
    '.mig-rh b{display:block;font:600 14px/1.2 '+UI+'}',
    '.mig-rsub{font:400 12px/1.3 '+UI+';color:#262626;display:flex;align-items:center;gap:4px;margin-top:2px}',
    '.mig-rv{position:relative;width:100%;aspect-ratio:4/5;background:#000;overflow:hidden;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
    '.mig-rv video{width:100%;height:100%;object-fit:cover;display:block}',
    '.mig-rtag{position:absolute;top:12px;right:12px;color:#fff;line-height:0;filter:drop-shadow(0 1px 3px rgba(0,0,0,.55));cursor:pointer;border:0;background:none;padding:0;z-index:3}',
    '.mig-rtag svg{width:24px;height:24px}',
    '.mig-ra{display:flex;align-items:center;gap:16px;padding:10px 12px 2px}',
    '.mig-ra button{border:0;background:none;padding:0;color:#000;line-height:0;cursor:pointer;transition:transform .12s ease}',
    '.mig-ra button:active{transform:scale(.82)}',
    '.mig-ra button svg{width:26px;height:26px;display:block}',
    '.mig-ra .mig-rsave{margin-left:auto}',
    '.mig-ra .mig-rlike.mig-on svg{fill:#ff3040;stroke:#ff3040}',
    '.mig-ra .mig-rsave.mig-on svg{fill:#000}',
    '.mig-rc{padding:6px 12px 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.mig-rc b{font-weight:600}',
    '.mig-rl{padding:6px 12px 0;font:600 14px/1.3 '+UI+'}',
    '.mig-rvc{display:block;border:0;background:none;padding:4px 12px 0;color:#737373;font:400 14px '+UI+';text-align:left;cursor:pointer}',
    '.mig-mute{position:absolute;right:12px;bottom:12px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(38,38,38,.85);color:#fff;display:grid;place-items:center;padding:0;cursor:pointer;z-index:3}',
    '.mig-mute svg{width:16px;height:16px}',
    '.mig-pop{position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;pointer-events:none;z-index:4;filter:drop-shadow(0 4px 14px rgba(0,0,0,.35));animation:migPop .8s ease forwards}',
    '@keyframes migPop{0%{transform:scale(0);opacity:0}15%{transform:scale(1.2);opacity:1}30%{transform:scale(.95)}45%{transform:scale(1)}80%{opacity:1}100%{transform:scale(1);opacity:0}}',
    '}'].join('');
  var st=mk('style'); st.id='migReelsCss'; st.textContent=css;
  (document.head||document.documentElement).appendChild(st);

  function token(){
    try{ if(typeof window.TOKEN==='string'&&window.TOKEN) return window.TOKEN; }catch(e){}
    var best='';
    try{
      for(var i=0;i<localStorage.length;i++){
        var k=localStorage.key(i); if(!/token|auth|jwt|session/i.test(k)) continue;
        var v=localStorage.getItem(k)||'';
        if(v.charAt(0)==='{'){ try{ var o=JSON.parse(v); v=o.token||o.accessToken||o.jwt||''; }catch(e){ v=''; } }
        v=String(v).replace(/^"|"$/g,'');
        if(v.length>20&&/^[A-Za-z0-9._~+\/=-]+$/.test(v)&&(!best||/^eyJ/.test(v))) best=v;
      }
    }catch(e){}
    return best;
  }
  function isV(it){ return it&&it.media&&/^video\//i.test(it.media.mime||'')&&it.media.kind!=='file'&&it.media.url; }
  function who(it){ var a=it.author||it.owner||it.user||{}; if(typeof a!=='object') a={}; return it.name||a.name||a.displayName||it.authorName||it.ownerName||'MILAN User'; }
  function avOf(it){ var a=it.author||it.owner||it.user||{}; if(typeof a!=='object') a={}; return it.avatar||a.avatar||a.avatarUrl||a.photo||it.authorAvatar||''; }
  function cap(it){ var t=it.text||it.content||it.description||it.caption||''; if(!t&&it.title&&!/^untitled$/i.test(it.title)) t=it.title; return String(t); }
  function call(fn,args){ try{ if(typeof window[fn]==='function') window[fn].apply(window,args); }catch(e){} }

  var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){
    es.forEach(function(e){ var v=e.target; if(e.isIntersecting&&e.intersectionRatio>=0.6){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } else { try{ v.pause(); }catch(x){} } });
  },{threshold:[0,0.6]}):null;

  function card(it,tk){
    var a=mk('article','mig-reel'); a.setAttribute('data-id',it.id);
    var h=mk('div','mig-rh'), av=mk('span','mig-rav'), nm=who(it), src=avOf(it);
    if(src){ var im=mk('img'); im.alt=''; im.onerror=function(){ av.textContent=nm.charAt(0).toUpperCase(); }; im.src=src; av.appendChild(im); } else av.textContent=nm.charAt(0).toUpperCase();
    var info=mk('div'); info.appendChild(mk('b',null,nm));
    var sub=mk('div','mig-rsub'); sub.innerHTML=IC.note; sub.appendChild(document.createTextNode(' Original audio')); info.appendChild(sub);
    h.appendChild(av); h.appendChild(info); a.appendChild(h);
    var box=mk('div','mig-rv'), v=mk('video');
    v.muted=true; v.defaultMuted=true; v.loop=true; v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline',''); v.preload='metadata';
    v.src=it.media.url+(it.media.url.indexOf('?')>-1?'&':'?')+'t='+encodeURIComponent(tk);
    box.appendChild(v);
    var tag=mk('button','mig-rtag'); tag.type='button'; tag.setAttribute('aria-label','Open Reels'); tag.innerHTML=IC.reel;
    tag.onclick=function(e){ e.stopPropagation(); location.href='/reels'; }; box.appendChild(tag);
    var mb=mk('button','mig-mute'); mb.type='button'; mb.setAttribute('aria-label','Sound'); mb.innerHTML=IC.mute;
    function flip(){ v.muted=!v.muted; mb.innerHTML=v.muted?IC.mute:IC.sound; if(!v.muted){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } }
    mb.onclick=function(e){ e.stopPropagation(); flip(); }; box.appendChild(mb);
    a.appendChild(box);
    var ra=mk('div','mig-ra');
    var lk=mk('button','mig-rlike'); lk.type='button'; lk.setAttribute('aria-label','Like'); lk.innerHTML=IC.like; if(it.liked) lk.classList.add('mig-on');
    function like(){ if(lk.classList.contains('mig-on')) return; lk.classList.add('mig-on'); call('react',[it.id,'like',mk('button')]); }
    lk.onclick=function(){ if(lk.classList.contains('mig-on')){ lk.classList.remove('mig-on'); call('react',[it.id,'like',mk('button')]); } else like(); };
    var cm=mk('button'); cm.type='button'; cm.setAttribute('aria-label','Comment'); cm.innerHTML=IC.cmt; cm.onclick=function(){ call('openComments',[it.id]); };
    var sh=mk('button'); sh.type='button'; sh.setAttribute('aria-label','Share'); sh.innerHTML=IC.share;
    sh.onclick=function(){ var url=location.origin+'/reels#'+encodeURIComponent(it.id); if(navigator.share) navigator.share({title:'MILAN Reel',url:url}).catch(function(){}); else if(navigator.clipboard) navigator.clipboard.writeText(url); };
    var sv=mk('button','mig-rsave'); sv.type='button'; sv.setAttribute('aria-label','Save'); sv.innerHTML=IC.save;
    sv.onclick=function(){ sv.classList.toggle('mig-on'); call('toggleSave',[it.id,mk('button')]); };
    ra.appendChild(lk); ra.appendChild(cm); ra.appendChild(sh); ra.appendChild(sv); a.appendChild(ra);
    var nl=Number(it.likes)||0; if(it.liked&&!nl) nl=1;
    if(nl>0) a.appendChild(mk('div','mig-rl',nl+(nl===1?' like':' likes')));
    var c=cap(it);
    if(c.trim()){ var cp=mk('div','mig-rc'); cp.appendChild(mk('b',null,nm+' ')); cp.appendChild(document.createTextNode(c)); a.appendChild(cp); }
    var ncm=Array.isArray(it.comments)?it.comments.length:(Number(it.comments)||0);
    if(ncm>0){ var vc=mk('button','mig-rvc',ncm===1?'View 1 comment':'View all '+ncm+' comments'); vc.type='button'; vc.onclick=function(){ call('openComments',[it.id]); }; a.appendChild(vc); }
    var last=0;
    box.addEventListener('click',function(e){
      var now=Date.now();
      if(now-last<300){ last=0; var pop=mk('div','mig-pop'); pop.innerHTML=IC.pop; box.appendChild(pop); setTimeout(function(){ if(pop.parentNode) pop.parentNode.removeChild(pop); },850); like(); }
      else { last=now; setTimeout(function(){ if(last===now) flip(); },310); }
    });
    if(io) io.observe(v);
    return a;
  }

  var cache=null, cacheAt=0, loading=false, failed=0;
  function load(cb){
    if(cache&&Date.now()-cacheAt<120000) return cb(cache);
    if(loading||failed>3) return;
    var tk=token(); if(!tk) return;
    loading=true;
    fetch('/api/posts?scope=public&limit=30',{headers:{Authorization:'Bearer '+tk,Accept:'application/json'}})
      .then(function(r){ if(!r.ok) throw new Error('http '+r.status); return r.json(); })
      .then(function(j){ cache=(j.items||[]).filter(isV); cacheAt=Date.now(); loading=false; cb(cache); })
      .catch(function(){ loading=false; failed++; });
  }
  function place(){
    if(!phone()||!document.body||!document.body.classList.contains('mig-ig')) return;
    var list=document.getElementById('milanFeedList'); if(!list||list.querySelector('.mig-reel')) return;
    /* v3: show reels on home even when the feed has no posts yet */
    load(function(vs){
      if(list.querySelector('.mig-reel')) return;
      var tk=token(), posts=list.querySelectorAll('.card.post');
      var pool=vs.filter(function(it){ return !document.getElementById('post-'+it.id); }).slice(0,6);
      if(!pool.length) return;
      var k=0;
      for(var i=1;i<posts.length&&k<pool.length;i+=2){ var p=posts[i]; p.parentNode.insertBefore(card(pool[k++],tk),p.nextSibling); }
      while(k<pool.length) list.appendChild(card(pool[k++],tk));
    });
  }
  function boot(){ place(); setInterval(place,1200); }
  window.migReels={version:3,run:place,token:function(){ return !!token(); }};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
