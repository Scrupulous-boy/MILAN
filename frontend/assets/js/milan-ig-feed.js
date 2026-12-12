/* MILAN IG feed v1 (12 Dec 2026): Instagram-style post actions, double-tap like, autoplay video. Phone only.
   Off switch: localStorage.setItem('migFeedOff','1') */
(function(){
  'use strict';
  try{ if(localStorage.getItem('migFeedOff')==='1'||localStorage.getItem('migPolishOff')==='1') return; }catch(e){}
  var PHONE='(max-width: 900px)';
  function phone(){ try{ return window.matchMedia(PHONE).matches; }catch(e){ return true; } }
  function mk(t,c){ var e=document.createElement(t); if(c) e.className=c; return e; }
  var UI='system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var F='body.mig-ig #milanFeedList ';
  var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var IC={
    like:A+'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    cmt:A+'<path d="M3 12a8.5 8.5 0 0 0 12.6 7.4L21 21l-1.6-5.1A8.5 8.5 0 1 0 3 12z"/></svg>',
    share:A+'<path d="M21.5 2.5L3 9.3l7.6 3.3 3.3 7.6z"/><path d="M21.5 2.5l-10.9 10.1"/></svg>',
    save:A+'<path d="M19 21l-7-5-7 5V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1z"/></svg>',
    more:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
    mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    sound:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    pop:'<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>'
  };
  var css=['@media '+PHONE+'{',
    F+'.card.post{display:flex!important;flex-direction:column!important;position:relative!important}',
    F+'.card.post>*{order:2}',
    F+'.card.post>.postHead{order:1}',
    F+'.card.post>.reactionBar{order:3}',
    F+'.card.post>.postMetrics{order:4}',
    F+'.card.post>.postBody{order:5}',
    F+'.card.post>.mig-cmt{order:6}',
    F+'.card.post>.mig-pm{order:0}',
    F+'.reactionBar{display:flex!important;align-items:center!important;gap:16px!important;padding:10px 12px 2px!important;margin:0!important;border:0!important;background:none!important;box-shadow:none!important}',
    F+'.reactionBar>.mig-gone{display:none!important}',
    F+'.reactionBar>.mig-a{display:inline-flex!important;align-items:center!important;border:0!important;background:none!important;padding:0!important;margin:0!important;min-width:0!important;width:auto!important;height:auto!important;color:#000!important;font-size:0!important;line-height:0!important;box-shadow:none!important;border-radius:0!important;cursor:pointer;transition:transform .12s ease}',
    F+'.reactionBar>.mig-a svg{width:26px;height:26px;display:block}',
    F+'.reactionBar>.mig-a:active{transform:scale(.82)}',
    F+'.reactionBar>.mig-a-save{margin-left:auto!important}',
    F+'.reactionBar>.mig-a-like.active svg,'+F+'.reactionBar>.mig-a-like.mig-on svg{fill:#ff3040;stroke:#ff3040}',
    F+'.reactionBar>.mig-a-save.mig-on svg{fill:#000}',
    F+'.postMetrics{display:block!important;padding:6px 12px 2px!important}',
    F+'.postMetrics .commentTotal{display:none!important}',
    F+'.postMetrics .reactionTotal.mig-zero{display:none!important}',
    F+'.mig-cmt{display:block;border:0;background:none;padding:4px 12px 0;color:#737373;font:400 14px '+UI+';text-align:left;cursor:pointer}',
    F+'.mig-dots{border:0;background:none;padding:4px;color:#000;line-height:0;cursor:pointer;display:inline-flex!important}',
    F+'.mig-dots svg{width:22px;height:22px}',
    F+'.mig-pm{display:none;position:absolute;right:10px;top:46px;z-index:6;background:#fff;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:6px;flex-direction:column;gap:4px;min-width:160px}',
    F+'.mig-pm.open{display:flex!important}',
    F+'.mig-pm>*{width:100%;text-align:left}',
    F+'.mig-media{position:relative!important;-webkit-user-select:none;user-select:none;touch-action:manipulation}',
    F+'.card.post video{width:100%!important;max-height:82vh!important;object-fit:cover!important;background:#000;display:block}',
    '.mig-mute{position:absolute;right:12px;bottom:12px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(38,38,38,.85);color:#fff;display:grid;place-items:center;padding:0;cursor:pointer;z-index:3}',
    '.mig-mute svg{width:16px;height:16px}',
    '.mig-pop{position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;pointer-events:none;z-index:4;filter:drop-shadow(0 4px 14px rgba(0,0,0,.35));animation:migPop .8s ease forwards}',
    '@keyframes migPop{0%{transform:scale(0);opacity:0}15%{transform:scale(1.2);opacity:1}30%{transform:scale(.95)}45%{transform:scale(1)}80%{opacity:1}100%{transform:scale(1);opacity:0}}',
    '.mig-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#262626;color:#fff;padding:10px 16px;border-radius:10px;font:400 14px '+UI+';z-index:10070}',
  '}'].join('');
  var st=mk('style'); st.id='migFeedCss'; st.textContent=css;
  (document.head||document.documentElement).appendChild(st);

  function toast(m){ var t=mk('div','mig-toast'); t.textContent=m; document.body.appendChild(t); setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); },1800); }
  function setIcon(b,k){
    var txt=(b.textContent||'').trim();
    if(txt){
      if(k==='save') b.classList.toggle('mig-on',/saved/i.test(txt));
      if(k==='like') b.classList.toggle('mig-on',/liked/i.test(txt));
    }
    if(!b.querySelector('svg')) b.innerHTML=IC[k];
    b.classList.add('mig-a'); b.classList.add('mig-a-'+k);
    if(!b.getAttribute('aria-label')) b.setAttribute('aria-label',k==='cmt'?'Comment':k==='like'?'Like':'Save');
  }
  function postId(a){ return (a.id||'').replace(/^post-/,''); }

  function actions(a){
    var bar=a.querySelector('.reactionBar'); if(!bar) return;
    var kids=Array.prototype.slice.call(bar.children), likeB=null, cmtB=null, left=[];
    kids.forEach(function(b){
      if(b.classList.contains('mig-a-share')||b.classList.contains('mig-gone')) return;
      var oc=b.getAttribute('onclick')||'';
      if(/react\([^)]*'like'/.test(oc)){ setIcon(b,'like'); likeB=b; }
      else if(/react\([^)]*'love'/.test(oc)){ b.classList.add('mig-gone'); }
      else if(/openComments/.test(oc)){ setIcon(b,'cmt'); cmtB=b; }
      else if(/toggleSave/.test(oc)){ setIcon(b,'save'); }
      else if(!b.classList.contains('mig-a')) left.push(b);
    });
    if(cmtB&&!bar.querySelector('.mig-a-share')){
      var s=mk('button','mig-a mig-a-share'); s.type='button'; s.setAttribute('aria-label','Share'); s.innerHTML=IC.share;
      s.onclick=function(){
        var url=location.origin+'/app.html#post-'+postId(a);
        if(navigator.share){ navigator.share({title:'MILAN',url:url}).catch(function(){}); }
        else if(navigator.clipboard){ navigator.clipboard.writeText(url).then(function(){ toast('Link copied'); }); }
      };
      bar.insertBefore(s,cmtB.nextSibling);
    }
    if(left.length){
      var pm=a.querySelector('.mig-pm');
      if(!pm){
        pm=mk('div','mig-pm'); a.appendChild(pm);
        var head=a.querySelector('.postHead');
        if(head){
          var d=mk('button','mig-dots'); d.type='button'; d.setAttribute('aria-label','More options'); d.innerHTML=IC.more;
          d.onclick=function(e){ e.stopPropagation(); pm.classList.toggle('open'); };
          head.appendChild(d);
        }
      }
      left.forEach(function(b){ pm.appendChild(b); });
    }
    return likeB;
  }

  function metrics(a){
    var rt=a.querySelector('.postMetrics .reactionTotal');
    if(rt&&!rt.getAttribute('data-igf')){
      var n=parseInt((rt.textContent||'').replace(/[^0-9]/g,''),10)||0;
      rt.setAttribute('data-igf','1'); rt.textContent=n+(n===1?' like':' likes'); rt.classList.toggle('mig-zero',n===0);
    }
    var ct=a.querySelector('.postMetrics .commentTotal');
    if(ct&&!a.querySelector('.mig-cmt')){
      var c=parseInt((ct.textContent||'').replace(/[^0-9]/g,''),10)||0;
      if(c>0){
        var v=mk('button','mig-cmt'); v.type='button'; v.textContent=c===1?'View 1 comment':'View all '+c+' comments';
        v.onclick=function(){ if(typeof window.openComments==='function') window.openComments(postId(a)); };
        a.appendChild(v);
      }
    }
  }

  var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){
    es.forEach(function(e){ var v=e.target; if(e.isIntersecting&&e.intersectionRatio>=0.6){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } else { try{ v.pause(); }catch(x){} } });
  },{threshold:[0,0.6]}):null;

  function media(a,likeB){
    var m=null, ch=a.children;
    for(var i=0;i<ch.length;i++){ var c=ch[i]; if(c.matches('.postHead,.postBody,.postMetrics,.reactionBar,.mig-pm,.mig-cmt')) continue; if(c.querySelector('img,video')||/^(IMG|VIDEO)$/.test(c.tagName)){ m=c; break; } }
    if(!m||m.getAttribute('data-igf')) return;
    m.setAttribute('data-igf','1');
    var box=(m.tagName==='IMG'||m.tagName==='VIDEO')?m.parentNode:m;
    box.classList.add('mig-media');
    var v=box.querySelector('video');
    if(v){
      v.muted=true; v.defaultMuted=true; v.loop=true; v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline',''); v.removeAttribute('controls'); v.preload='metadata';
      var mb=mk('button','mig-mute'); mb.type='button'; mb.setAttribute('aria-label','Sound'); mb.innerHTML=IC.mute;
      function flip(){ v.muted=!v.muted; mb.innerHTML=v.muted?IC.mute:IC.sound; if(!v.muted){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } }
      mb.onclick=function(e){ e.stopPropagation(); flip(); };
      v.addEventListener('click',function(e){ e.preventDefault(); flip(); });
      box.appendChild(mb);
      if(io) io.observe(v);
    }
    box.addEventListener('dblclick',function(e){
      e.preventDefault();
      var pop=mk('div','mig-pop'); pop.innerHTML=IC.pop; box.appendChild(pop);
      setTimeout(function(){ if(pop.parentNode) pop.parentNode.removeChild(pop); },850);
      var lb=a.querySelector('.reactionBar .mig-a-like');
      if(lb&&!lb.classList.contains('active')&&!lb.classList.contains('mig-on')) lb.click();
    });
  }

  function decorate(){
    if(!phone()) return;
    var ps=document.querySelectorAll('#milanFeedList .card.post');
    for(var i=0;i<ps.length;i++){
      var a=ps[i];
      try{ var lb=actions(a); metrics(a); media(a,lb); }catch(e){}
    }
  }
  document.addEventListener('click',function(e){
    if(e.target&&e.target.closest&&e.target.closest('.mig-pm,.mig-dots')) return;
    var o=document.querySelectorAll('.mig-pm.open'); for(var i=0;i<o.length;i++) o[i].classList.remove('open');
  });
  function boot(){ decorate(); setInterval(decorate,700); }
  window.migFeed={version:1,run:decorate};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
