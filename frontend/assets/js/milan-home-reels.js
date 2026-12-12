/* MILAN-HOME-REELS v2 - Instagram-style reels on Home */
(function(){
if(window.__mhr)return;window.__mhr=1;
var IC={
heart:'<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 20.5s-7.4-4.5-9.4-9C1.2 8.2 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 5.7 3.7 4.3 7-2 4.5-9.4 9-9.4 9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
cm:'<svg viewBox="0 0 24 24" width="25" height="25"><path d="M20.7 11.6a8.6 8.6 0 0 1-12.8 7.5L3 20.6l1.5-4.8a8.6 8.6 0 1 1 16.2-4.2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
send:'<svg viewBox="0 0 24 24" width="25" height="25"><path d="M21.5 3 10 14M21.5 3l-7 18-4.5-7L3 9.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
save:'<svg viewBox="0 0 24 24" width="25" height="25"><path d="M19 21l-7-5.2L5 21V3.5h14z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
off:'<svg viewBox="0 0 24 24" width="15" height="15"><path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="#fff"/><path d="m15.5 9.5 5 5m0-5-5 5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
on:'<svg viewBox="0 0 24 24" width="15" height="15"><path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="#fff"/><path d="M15 9a4.5 4.5 0 0 1 0 6M17.8 6.3a8.5 8.5 0 0 1 0 11.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
};
var B='background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;min-width:0!important;min-height:0!important;width:auto!important;height:auto!important;color:inherit!important;border-radius:0!important;';
var st=document.createElement('style');st.id='mhr-css';
st.textContent='#mhr{max-width:470px;margin:0 auto;padding:0;color:inherit}'+
'#mhr .mhr-c{margin:0 0 16px;padding:0 0 8px;border-bottom:1px solid rgba(128,128,128,.2)}'+
'#mhr .mhr-h{display:flex;align-items:center;gap:10px;padding:10px 12px}'+
'#mhr .mhr-av{width:34px;height:34px;border-radius:50%;object-fit:cover;flex:none;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:700 14px/1 system-ui,sans-serif;background:linear-gradient(45deg,#f58529,#dd2a7b,#8134af)}'+
'#mhr .mhr-n{font:600 14px/1.2 system-ui,sans-serif}'+
'#mhr .mhr-tag{margin-left:auto;font:500 12px system-ui,sans-serif;opacity:.65}'+
'#mhr .mhr-v{position:relative;width:100%;aspect-ratio:4/5;background:#000;overflow:hidden;cursor:pointer}'+
'#mhr .mhr-v video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}'+
'#mhr .mhr-snd{position:absolute!important;right:12px!important;bottom:12px!important;width:28px!important;height:28px!important;border-radius:50%!important;border:0!important;padding:0!important;margin:0!important;min-height:0!important;box-shadow:none!important;background:rgba(0,0,0,.65)!important;display:flex!important;align-items:center;justify-content:center;cursor:pointer}'+
'#mhr .mhr-pop{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(0);opacity:0;transition:transform .25s,opacity .4s;pointer-events:none}'+
'#mhr .mhr-pop.go{transform:translate(-50%,-50%) scale(1);opacity:.95}'+
'#mhr .mhr-pop svg{width:90px;height:90px}#mhr .mhr-pop path{fill:#fff;stroke:#fff}'+
'#mhr .mhr-a{display:flex;align-items:center;gap:16px;padding:8px 12px 4px}'+
'#mhr .mhr-a button{'+B+'cursor:pointer;line-height:0!important;display:inline-flex!important}'+
'#mhr .mhr-a .mhr-sv{margin-left:auto!important}'+
'#mhr .mhr-lk.on path{fill:#ed4956;stroke:#ed4956}#mhr .mhr-sv.on path{fill:currentColor}'+
'#mhr .mhr-l{padding:2px 12px;font:600 14px/1.3 system-ui,sans-serif}'+
'#mhr .mhr-t{padding:2px 12px;font:400 14px/1.4 system-ui,sans-serif}#mhr .mhr-t b{font-weight:600;margin-right:6px}'+
'#mhr{position:relative;z-index:2;padding-bottom:90px!important}@media(min-width:700px){#mhr .mhr-v{border-radius:8px}}';
document.head.appendChild(st);
var muted=true,loading=0,built=0,seen={},io=null;
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function src(u){var t=tok();if(!u||!t||/[?&]t=/.test(u))return u;return u+(u.indexOf('?')>=0?'&':'?')+'t='+encodeURIComponent(t)}
function isVid(it){var m=it&&it.media;return !!(m&&m.url&&(/^video\//.test(m.mime||'')||m.kind==='video'))&&!it.story}
function get(sc){var t=tok();return fetch('/api/posts?scope='+sc+'&limit=50',{headers:t?{Authorization:'Bearer '+t}:{},credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})}
function load(){return Promise.all([get('public'),get('home')]).then(function(a){var s={},out=[];a.forEach(function(j){(j.items||[]).forEach(function(it){if(isVid(it)&&!s[it.id]){s[it.id]=1;out.push(it)}})});out.sort(function(x,y){return new Date(y.createdAt)-new Date(x.createdAt)});return out})}
function boxVisible(){var b=document.getElementById('mhr');return !!(b&&b.getClientRects().length&&!document.hidden)}
function sync(){document.querySelectorAll('#mhr .mhr-snd').forEach(function(b){b.innerHTML=muted?IC.off:IC.on});document.querySelectorAll('#mhr video').forEach(function(v){v.muted=muted})}
function playOnly(v){document.querySelectorAll('#mhr video').forEach(function(o){if(o!==v&&!o.paused)o.pause()});if(!v.src&&v.dataset.src)v.src=v.dataset.src;v.muted=muted;var p=v.play();if(p&&p.catch)p.catch(function(){if(!v.muted){muted=true;sync();v.play().catch(function(){})}})}
function obs(){if(io||!('IntersectionObserver' in window))return;io=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;if(e.isIntersecting&&!v.src&&v.dataset.src)v.src=v.dataset.src;if(e.intersectionRatio>=.6&&boxVisible())playOnly(v);else if(!v.paused)v.pause()})},{threshold:[0,.6,1]})}
function lab(it,d){d.querySelector('.mhr-l').textContent=it._likes>0?(it._likes+(it._likes==1?' like':' likes')):''}
function like(it,d,force){if(force&&it._liked)return;it._liked=!it._liked;it._likes=Math.max(0,(it._likes||0)+(it._liked?1:-1));d.querySelector('.mhr-lk').classList.toggle('on',it._liked);lab(it,d);try{if(typeof window.react==='function')window.react(it.id,'like',document.createElement('button'))}catch(e){}}
function card(it){
 it._likes=Number(it.likes)||0;it._liked=!!it.liked;
 var nm=esc(it.name||'MILAN'),ini=esc(String(it.name||'M').trim().charAt(0).toUpperCase()||'M');
 var d=document.createElement('article');d.className='mhr-c';d.setAttribute('data-id',it.id);
 d.innerHTML='<div class="mhr-h"><span class="mhr-avw"></span><span class="mhr-n">'+nm+'</span><span class="mhr-tag">Reel</span></div>'+
 '<div class="mhr-v"><video playsinline webkit-playsinline muted loop preload="metadata"></video><span class="mhr-pop">'+IC.heart+'</span><button class="mhr-snd" type="button" aria-label="Sound"></button></div>'+
 '<div class="mhr-a"><button class="mhr-lk'+(it._liked?' on':'')+'" type="button" aria-label="Like">'+IC.heart+'</button><button class="mhr-cm" type="button" aria-label="Comment">'+IC.cm+'</button><button class="mhr-sh" type="button" aria-label="Share">'+IC.send+'</button><button class="mhr-sv" type="button" aria-label="Save">'+IC.save+'</button></div>'+
 '<div class="mhr-l"></div>'+(it.text?'<div class="mhr-t"><b>'+nm+'</b>'+esc(it.text)+'</div>':'');
 var w=d.querySelector('.mhr-avw');function initial(){w.innerHTML='<span class="mhr-av">'+ini+'</span>'}
 if(it.avatar){var im=new Image();im.className='mhr-av';im.alt='';im.onerror=initial;im.src=src(it.avatar);w.appendChild(im)}else initial();
 lab(it,d);
 var v=d.querySelector('video');v.muted=true;v.dataset.src=src(it.media.url);if(!('IntersectionObserver' in window))v.src=v.dataset.src;
 var sb=d.querySelector('.mhr-snd');sb.innerHTML=muted?IC.off:IC.on;
 sb.addEventListener('click',function(e){e.stopPropagation();muted=!muted;sync();if(!muted)playOnly(v)});
 var tm=null;d.querySelector('.mhr-v').addEventListener('click',function(e){if(e.target.closest('.mhr-snd'))return;if(tm){clearTimeout(tm);tm=null;like(it,d,true);var pp=d.querySelector('.mhr-pop');pp.classList.add('go');setTimeout(function(){pp.classList.remove('go')},700);return}tm=setTimeout(function(){tm=null;muted=!muted;sync();if(!muted)playOnly(v)},260)});
 d.querySelector('.mhr-lk').onclick=function(){like(it,d,false)};
 d.querySelector('.mhr-cm').onclick=function(){if(typeof window.openComments==='function')window.openComments(it.id)};
 d.querySelector('.mhr-sh').onclick=function(){var u=location.origin+'/app.html';if(navigator.share)navigator.share({title:'MILAN',text:it.text||'',url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u)};
 d.querySelector('.mhr-sv').onclick=function(){this.classList.toggle('on');try{if(typeof window.toggleSave==='function')window.toggleSave(it.id,document.createElement('button'))}catch(e){}};
 if(io)io.observe(v);
 return d;
}
function render(list){var box=document.getElementById('mhr');if(!box)return;obs();var fresh=list.filter(function(it){return !seen[it.id]});fresh.forEach(function(it){seen[it.id]=1});
 if(!built)fresh.forEach(function(it){box.appendChild(card(it))});else fresh.slice().reverse().forEach(function(it){box.insertBefore(card(it),box.firstChild)})}
var rowC=null;
function storyRow(){
 if(rowC&&rowC.isConnected)return rowC;rowC=null;
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,vw=window.innerWidth||document.documentElement.clientWidth;
 while((n=tw.nextNode())){
  if(!/^\s*your story\s*$/i.test(n.nodeValue||'')||!n.parentElement||n.parentElement.closest('#mhr'))continue;
  var e=n.parentElement;
  while(e&&e!==document.body){var p=e.parentElement;
   if(e.getBoundingClientRect().width>=vw*0.85){var ps=p?getComputedStyle(p):null;if(!ps||!(/flex/.test(ps.display)&&!/column/.test(ps.flexDirection))){rowC=e;break}}
   e=p}
  if(rowC)break}
 return rowC}
function mount(){var r=storyRow(),l=document.getElementById('milanFeedList'),box=document.getElementById('mhr');
 if(!r&&!(l&&l.parentNode))return;
 if(!box){box=document.createElement('section');box.id='mhr';box.setAttribute('aria-label','Reels')}
 var fx=null;
 if(r){var a=r;while(a&&a!==document.body){if(getComputedStyle(a).position==='fixed'){fx=a;break}a=a.parentElement}
  var ref=fx||r;
  if(box.previousElementSibling!==ref)ref.parentNode.insertBefore(box,ref.nextSibling);
  box.style.marginTop=fx?(Math.round(fx.getBoundingClientRect().bottom)+6)+'px':'';
 }else if(box.parentNode!==l.parentNode)l.parentNode.insertBefore(box,l);
 var show=!document.body.classList.contains('mph-vis')&&(!r||r.getClientRects().length>0);
 box.style.display=show?'':'none';
 if(!boxVisible())box.querySelectorAll('video').forEach(function(v){if(!v.paused)v.pause()});
 if(!built&&!loading){loading=1;load().then(function(x){render(x);built=1;loading=0},function(){loading=0})}}
document.addEventListener('play',function(e){var t=e.target;if(t&&t.tagName==='VIDEO'&&!t.closest('#mhr'))document.querySelectorAll('#mhr video').forEach(function(v){if(!v.paused)v.pause()})},true);
document.addEventListener('visibilitychange',function(){if(document.hidden)document.querySelectorAll('#mhr video').forEach(function(v){v.pause()})});
setInterval(mount,1200);mount();
setInterval(function(){if(built&&!loading&&boxVisible()){loading=1;load().then(function(x){render(x);loading=0},function(){loading=0})}},120000);
})();
