/* MILAN-HOME-REELS v11 - reels feed on the Home tab (between stories and bottom nav) */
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
st.textContent='#mhr{position:fixed;left:0;right:0;top:70px;bottom:80px;z-index:40;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:none;color:inherit;scrollbar-width:none}#mhr::-webkit-scrollbar{display:none}'+
'#mhr .mhr-in{max-width:470px;margin:0 auto;padding:0 0 12px}'+
'#mhr .mhr-c{margin:0 0 16px;padding:0 0 8px;border-bottom:1px solid rgba(128,128,128,.2)}'+
'#mhr .mhr-h{display:flex;align-items:center;gap:10px;padding:10px 12px}'+
'#mhr .mhr-av{width:42px;height:42px;box-sizing:border-box;border-radius:50%;object-fit:cover;flex:none;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:700 14px/1 system-ui,sans-serif;background:linear-gradient(45deg,#f58529,#dd2a7b,#8134af)}'+
'#mhr .mhr-fav{object-fit:contain;background:#0b0f1a;padding:5px;border:1px solid rgba(128,128,128,.35)}'+'#mhr .mhr-n{font:600 15px/1.2 system-ui,sans-serif}'+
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
'#mhr .mhr-empty{padding:40px 16px;text-align:center;opacity:.7;font:500 14px system-ui,sans-serif}'+
'@media(min-width:700px){#mhr .mhr-v{border-radius:8px}}';
document.head.appendChild(st);
var st2=document.createElement('style');st2.textContent='#mhr .mhr-pp{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:66px;height:66px;border-radius:50%;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;pointer-events:none;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}#mhr .mhr-v.paused .mhr-pp{display:flex}';document.head.appendChild(st2);
var cur=null,muted=true,loading=0,built=0,seen={},io=null,box=null,inner=null;
var homeOn=true,tmpOff=false,tmpAt=0,baseEl=null,nav=null,rowC=null,lastShow=false,geo=[70,80];
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function src(u){var t=tok();if(!u||!t||/[?&]t=/.test(u))return u;return u+(u.indexOf('?')>=0?'&':'?')+'t='+encodeURIComponent(t)}
function isVid(it){var m=it&&it.media;return !!(m&&m.url&&(/^video\//.test(m.mime||'')||m.kind==='video'))&&!it.story}
function get(sc){var t=tok();return fetch('/api/posts?scope='+sc+'&limit=50',{headers:t?{Authorization:'Bearer '+t}:{},credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})}
function load(){return Promise.all([get('public'),get('home')]).then(function(a){var s={},out=[];a.forEach(function(j){(j.items||[]).forEach(function(it){if(isVid(it)&&!s[it.id]){s[it.id]=1;out.push(it)}})});out.sort(function(x,y){return new Date(y.createdAt)-new Date(x.createdAt)});return out})}
function boxVisible(){return !!(box&&lastShow&&!document.hidden)}
function pauseAll(){document.querySelectorAll('#mhr video').forEach(function(v){if(!v.paused)v.pause()})}
function sync(){document.querySelectorAll('#mhr .mhr-snd').forEach(function(b){b.innerHTML=muted?IC.off:IC.on});document.querySelectorAll('#mhr video').forEach(function(v){v.muted=muted})}
function playOnly(v){cur=v;document.querySelectorAll('#mhr video').forEach(function(o){if(o!==v&&!o.paused)o.pause()});v.preload='auto';if(!v.src&&v.dataset.src)v.src=v.dataset.src;var c=v.closest('.mhr-c'),nx=c&&c.nextElementSibling&&c.nextElementSibling.querySelector('video');if(nx&&!nx.src&&nx.dataset.src){nx.preload='auto';nx.src=nx.dataset.src}v.muted=muted;var p=v.play();if(p&&p.catch)p.catch(function(){if(!v.muted){muted=true;sync();v.play().catch(function(){})}})}
function obs(){if(io||!('IntersectionObserver' in window))return;io=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;if(e.isIntersecting&&!v.src&&v.dataset.src)v.src=v.dataset.src;if(e.intersectionRatio>=.6&&boxVisible()){if(!v._up)playOnly(v)}else{if(!v.paused)v.pause();if(e.intersectionRatio<.2){v._up=false;var w=v.parentNode;if(w&&w.classList)w.classList.remove('paused')}}})},{root:box,threshold:[0,.6,1]})}
function lab(it,d){d.querySelector('.mhr-l').textContent=it._likes>0?(it._likes+(it._likes==1?' like':' likes')):''}
function like(it,d,force){if(force&&it._liked)return;it._liked=!it._liked;it._likes=Math.max(0,(it._likes||0)+(it._liked?1:-1));d.querySelector('.mhr-lk').classList.toggle('on',it._liked);lab(it,d);try{if(typeof window.react==='function')window.react(it.id,'like',document.createElement('button'))}catch(e){}}
function favIcon(){var l=document.querySelector('link[rel~="icon"]');return (l&&l.href)||'/favicon.ico'}
function card(it){
 it._likes=Number(it.likes)||0;it._liked=!!it.liked;
 var nm=esc(it.name||'MILAN'),ini=esc(String(it.name||'M').trim().charAt(0).toUpperCase()||'M');
 var d=document.createElement('article');d.className='mhr-c';d.setAttribute('data-id',it.id);
 d.innerHTML='<div class="mhr-h"><span class="mhr-avw"></span><span class="mhr-n">'+nm+'</span><span class="mhr-tag">Reel</span></div>'+
 '<div class="mhr-v"><video playsinline webkit-playsinline muted loop preload="metadata"></video><span class="mhr-pop">'+IC.heart+'</span><span class="mhr-pp"><svg class="pp-play" viewBox="0 0 24 24" width="30" height="30"><path d="M8.5 5.5v13l10.5-6.5z" fill="#111"/></svg><svg class="pp-pause" viewBox="0 0 24 24" width="26" height="26"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="#111"/></svg></span><button class="mhr-snd" type="button" aria-label="Sound"></button></div>'+
 '<div class="mhr-a"><button class="mhr-lk'+(it._liked?' on':'')+'" type="button" aria-label="Like">'+IC.heart+'</button><button class="mhr-cm" type="button" aria-label="Comment">'+IC.cm+'</button><button class="mhr-sh" type="button" aria-label="Share">'+IC.send+'</button><button class="mhr-sv" type="button" aria-label="Save">'+IC.save+'</button></div>'+
 '<div class="mhr-l"></div>'+(it.text?'<div class="mhr-t"><b>'+nm+'</b>'+esc(it.text)+'</div>':'');
 var w=d.querySelector('.mhr-avw');function initial(){w.innerHTML='<span class="mhr-av">'+ini+'</span>'}
 var fav=/^\s*milan\s*reels\s*$/i.test(it.name||'')?favIcon():'';if(fav||it.avatar){var im=new Image();im.className='mhr-av'+(fav?' mhr-fav':'');im.alt='';im.onerror=initial;im.src=fav||src(it.avatar);w.appendChild(im)}else initial();
 lab(it,d);
 var v=d.querySelector('video');v.muted=true;v.dataset.src=src(it.media.url);if(!('IntersectionObserver' in window))v.src=v.dataset.src;
 v.addEventListener('play',function(){if(v._up){v.pause();return}d.querySelector('.mhr-v').classList.remove('paused')});v.addEventListener('volumechange',function(){if(v.muted!==muted)v.muted=muted});v.addEventListener('pause',function(){if(v._up)d.querySelector('.mhr-v').classList.add('paused')});
 var sb=d.querySelector('.mhr-snd');sb.innerHTML=muted?IC.off:IC.on;
 sb.addEventListener('click',function(e){e.stopPropagation();muted=!muted;sync();if(!muted)playOnly(v)});
 var tm=null;d.querySelector('.mhr-v').addEventListener('click',function(e){if(e.target.closest('.mhr-snd'))return;if(tm){clearTimeout(tm);tm=null;like(it,d,true);var pp=d.querySelector('.mhr-pop');pp.classList.add('go');setTimeout(function(){pp.classList.remove('go')},700);return}tm=setTimeout(function(){tm=null;if(v.paused){v._up=false;playOnly(v)}else{v._up=true;v.pause()}},260)});
 d.querySelector('.mhr-lk').onclick=function(){like(it,d,false)};
 d._dbl=function(){like(it,d,true);var pp=d.querySelector('.mhr-pop');pp.classList.add('go');setTimeout(function(){pp.classList.remove('go')},700)};
 d.querySelector('.mhr-cm').onclick=function(){if(typeof window.openComments==='function')window.openComments(it.id)};
 d.querySelector('.mhr-sh').onclick=function(){var u=location.origin+'/app.html';if(navigator.share)navigator.share({title:'MILAN',text:it.text||'',url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u)};
 d.querySelector('.mhr-sv').onclick=function(){this.classList.toggle('on');try{if(typeof window.toggleSave==='function')window.toggleSave(it.id,document.createElement('button'))}catch(e){}};
 if(io)io.observe(v);
 return d;
}
function render(list){if(!inner)return;obs();var fresh=list.filter(function(it){return !seen[it.id]});fresh.forEach(function(it){seen[it.id]=1});
 var em=inner.querySelector('.mhr-empty');if(em&&fresh.length)em.remove();
 if(!built){fresh.forEach(function(it){inner.appendChild(card(it))});if(!list.length)inner.innerHTML='<div class="mhr-empty">No reels yet</div>'}
 else fresh.slice().reverse().forEach(function(it){inner.insertBefore(card(it),inner.firstChild)})}
function clickables(n){var c=n.querySelectorAll('a,button,[onclick],[role="button"],[data-tab],[data-nav]'),out=[];for(var k=0;k<c.length;k++){var r=c[k].getBoundingClientRect();if(r.width<24||r.width>220||r.height<24)continue;var dup=false;for(var m=0;m<out.length;m++){if(out[m].contains(c[k])||c[k].contains(out[m])){dup=true;break}}if(!dup)out.push(c[k])}out.sort(function(a,b){return a.getBoundingClientRect().left-b.getBoundingClientRect().left});return out}
function findNav(){if(nav&&nav.isConnected&&nav.getClientRects().length)return nav;nav=null;var vh=window.innerHeight,vw=window.innerWidth,best=null,bh=1e9,all=document.querySelectorAll('nav,footer,div,ul');
 for(var k=0;k<all.length;k++){var e=all[k];if(box&&box.contains(e))continue;var r=e.getBoundingClientRect();if(r.height<40||r.height>140||r.width<vw*0.7||r.bottom<vh-60||r.top<vh*0.6)continue;var n=clickables(e).length;if(n>=4&&n<=6&&r.height<bh){best=e;bh=r.height}}
 nav=best;return nav}
function storyRow(){
 if(rowC&&rowC.isConnected)return rowC;rowC=null;
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,vw=window.innerWidth||document.documentElement.clientWidth;
 while((n=tw.nextNode())){
  if(!n.parentElement||(box&&box.contains(n.parentElement))||!(/^\s*your story\s*$/i.test(n.nodeValue||'')||n.parentElement.hasAttribute('data-mfn-story')))continue;
  var e=n.parentElement;
  while(e&&e!==document.body){var p=e.parentElement;
   if(e.getBoundingClientRect().width>=vw*0.85){var ps=p?getComputedStyle(p):null;if(!ps||!(/flex/.test(ps.display)&&!/column/.test(ps.flexDirection))){rowC=e;break}}
   e=p}
  if(rowC)break}
 return rowC}
function probe(){var x=Math.round(window.innerWidth/2),y=Math.round(geo[0]+Math.min((window.innerHeight-geo[0]-geo[1])/2,200));var pe=box.style.pointerEvents;box.style.pointerEvents='none';var el=document.elementFromPoint(x,y);box.style.pointerEvents=pe;return el}
function tick(){
 if(!document.body)return;
 if(!box){box=document.createElement('section');box.id='mhr';box.setAttribute('aria-label','Reels');inner=document.createElement('div');inner.className='mhr-in';box.appendChild(inner);document.body.appendChild(box)}
 var n=findNav(),r=storyRow(),vh=window.innerHeight,rv=!!(r&&r.getClientRects().length);
 var top=70;if(rv){var b=r.getBoundingClientRect().bottom;if(b>40&&b<vh*0.6)top=b+4}
 var bot=n?Math.max(0,vh-n.getBoundingClientRect().top)+4:80;
 geo=[Math.round(top),Math.round(bot)];box.style.top=geo[0]+'px';box.style.bottom=geo[1]+'px';
 var base=homeOn&&!document.body.classList.contains('mph-vis')&&(!r||rv);
 if(base&&tmpOff&&Date.now()-tmpAt>700){var el=probe();if(!baseEl||!baseEl.isConnected||el===baseEl)tmpOff=false}
 var show=base&&!tmpOff;
 if(show!==lastShow){lastShow=show;box.style.display=show?'block':'none';if(show){baseEl=probe()}else pauseAll()}
 if(show){document.querySelectorAll('video').forEach(function(o){if(!box.contains(o)&&!o.paused&&!onTop(o))o.pause()});if(cur&&cur.paused&&!cur._up&&cur.isConnected){var br=box.getBoundingClientRect(),cr=cur.getBoundingClientRect(),vis=Math.max(0,Math.min(br.bottom,cr.bottom)-Math.max(br.top,cr.top));if(cr.height&&vis/cr.height>=.6){cur.muted=muted;cur.play().catch(function(){})}}}
 if(show&&!built&&!loading){loading=1;load().then(function(x){render(x);built=1;loading=0},function(){loading=0})}
}
document.addEventListener('click',function(e){var t=e.target;if(!box||box.contains(t))return;var n=findNav();
 if(n&&n.contains(t)){var it=clickables(n),idx=-1;for(var k=0;k<it.length;k++){if(it[k]===t||it[k].contains(t)){idx=k;break}}
  if(idx===0){homeOn=true;tmpOff=false}else if(idx>0)homeOn=false;setTimeout(tick,60);return}
 if(lastShow){tmpOff=true;tmpAt=Date.now();lastShow=false;box.style.display='none';pauseAll()}},true);
function onTop(v){try{var r=v.getBoundingClientRect();if(r.width<80||r.height<80||r.bottom<0||r.top>window.innerHeight)return false;var x=Math.min(window.innerWidth-2,Math.max(1,r.left+r.width/2)),y=Math.min(window.innerHeight-2,Math.max(1,r.top+r.height/2));var e=document.elementFromPoint(x,y);return !!e&&!(box&&box.contains(e))&&(e===v||v.contains(e)||e.contains(v)||(v.parentElement&&v.parentElement.contains(e)))}catch(x){return false}}
document.addEventListener('play',function(e){var t=e.target;if(!t||t.tagName!=='VIDEO'||(box&&box.contains(t)))return;if(lastShow){if(onTop(t)){homeOn=false;lastShow=false;box.style.display='none';pauseAll();return}try{t.pause()}catch(x){}}else pauseAll()},true);
function strip(v){if(v.controls||v.hasAttribute('controls')){v.controls=false;v.removeAttribute('controls')}if(v.getAttribute('controlslist')!=='nodownload nofullscreen noremoteplayback noplaybackrate')v.setAttribute('controlslist','nodownload nofullscreen noremoteplayback noplaybackrate');v.disablePictureInPicture=true}
setInterval(function(){if(box&&!document.hidden)box.querySelectorAll('video').forEach(strip)},1500);
try{new MutationObserver(function(ms){ms.forEach(function(m){var t=m.target;if(t&&t.tagName==='VIDEO'&&box&&box.contains(t))strip(t)})}).observe(document.documentElement,{attributes:true,attributeFilter:['controls'],subtree:true})}catch(e){}
var st3=document.createElement('style');st3.textContent='#mhr .mhr-pp{display:flex!important;opacity:0;background:rgba(255,255,255,.94)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;width:64px!important;height:64px!important;transition:opacity .25s ease!important}#mhr .mhr-pp svg{display:none}#mhr .mhr-v.paused .mhr-pp,#mhr .mhr-v.flash .mhr-pp{opacity:1}#mhr .mhr-v.paused .mhr-pp .pp-play{display:block}#mhr .mhr-v.flash:not(.paused) .mhr-pp .pp-pause{display:block}#mhr video::-webkit-media-controls{display:none!important}#mhr video::-webkit-media-controls-enclosure{display:none!important}';document.head.appendChild(st3);
var lastTap=0,tapT=null;
window.addEventListener('click',function(e){var t=e.target;if(!box||!t||!t.closest)return;var sb=t.closest('#mhr .mhr-snd'),vw=t.closest('#mhr .mhr-v');if(!sb&&!vw)return;
 e.stopImmediatePropagation();e.preventDefault();var cd=t.closest('.mhr-c'),v=cd&&cd.querySelector('video');if(!v)return;
 if(sb){muted=!muted;sync();if(!muted){v._up=false;playOnly(v)}return}
 var now=Date.now();if(tapT&&now-lastTap<300){clearTimeout(tapT);tapT=null;lastTap=0;if(cd._dbl)cd._dbl();return}
 lastTap=now;tapT=setTimeout(function(){tapT=null;var w=v.parentNode;if(v.paused){v._up=false;playOnly(v);if(w&&w.classList){w.classList.add('flash');clearTimeout(w._ft);w._ft=setTimeout(function(){w.classList.remove('flash')},700)}}else{v._up=true;v.pause()}},280)},true);
['dblclick','touchend','pointerup','mouseup'].forEach(function(ev){window.addEventListener(ev,function(e){var t=e.target;if(t&&t.closest&&t.closest('#mhr .mhr-v'))e.stopImmediatePropagation()},true)});
document.addEventListener('visibilitychange',function(){if(document.hidden)pauseAll()});
window.addEventListener('resize',function(){nav=null;rowC=null});
setInterval(function(){if(!document.hidden)tick()},800);tick();
setInterval(function(){if(built&&!loading&&boxVisible()){loading=1;load().then(function(x){render(x);loading=0},function(){loading=0})}},120000);
})();

/* MILAN-REELS-FAVICON v1 - favicon as avatar wherever "MILAN Reels" appears (Reels tab, People, comments) */
(function(){
if(window.__mrf)return;window.__mrf=1;
function fav(){var l=document.querySelector('link[rel~="icon"]');return (l&&l.href)||(location.origin+'/favicon.ico')}
function isRound(e,mn,mx){var r=e.getBoundingClientRect();if(r.width<mn||r.width>mx||Math.abs(r.width-r.height)>6)return false;var br=getComputedStyle(e).borderTopLeftRadius;return /%/.test(br)?parseFloat(br)>=40:parseFloat(br)>=r.width/2-2}
function imp(el,list){list.forEach(function(x){var i=x.indexOf(':');el.style.setProperty(x.slice(0,i),x.slice(i+1),'important')})}
function fix(){if(document.hidden||!document.body)return;var F=fav(),tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n;
 while((n=tw.nextNode())){if(!/^\s*MILAN Reels\s*$/i.test(n.nodeValue||''))continue;var el=n.parentElement;if(!el||el.closest('#mhr,#mnf'))continue;
  var up=el,av=null;
  for(var k=0;k<4&&up&&!av;k++){up=up.parentElement;if(!up||up===document.body)break;var cand=up.querySelectorAll('img,div,span,a,i'),best=null,bw=1e9;
   for(var i=0;i<cand.length;i++){var c=cand[i];if(c.contains(el)||c.classList.contains('mfav'))continue;var r=c.getBoundingClientRect();
    if(c.tagName==='IMG'){if(r.width>=18&&r.width<=80&&Math.abs(r.width-r.height)<=6&&r.width<bw){best=c;bw=r.width}}else if(isRound(c,18,80)&&r.width<bw){best=c;bw=r.width}}
   av=best}
  if(!av)continue;
  if(av.tagName==='IMG'){if(av.src!==F){av.src=F;imp(av,['object-fit:contain','background:#0b0f1a','padding:3px','box-sizing:border-box'])}}
  else if(!av.querySelector(':scope > img.mfav')){var im=document.createElement('img');im.className='mfav';im.alt='';im.src=F;
   imp(im,['position:absolute','inset:0','width:100%','height:100%','object-fit:contain','background:#0b0f1a','padding:3px','box-sizing:border-box','border-radius:50%','z-index:4','pointer-events:none']);
   if(getComputedStyle(av).position==='static')av.style.position='relative';av.appendChild(im)}}}
var t=null;function later(){if(t)return;t=setTimeout(function(){t=null;fix()},500)}
try{new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
setInterval(fix,5000);setTimeout(fix,800);
})();
