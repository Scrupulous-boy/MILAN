/* MILAN-IG-PROFILE v1 - Instagram-style own profile: header, stats, Edit/Share, New, tabs, grid with views; composer stays below */
(function(){
if(window.__migp)return;window.__migp=1;
var css=document.createElement('style');css.id='migp-css';
css.textContent=[
'#migp{color:#f1f5f9;padding:14px 16px 4px;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}',
'#migp .gp-top{display:flex;align-items:center;gap:18px}',
'#migp .gp-av{width:86px;height:86px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#7c3aed,#06b6d4);flex:none;position:relative;box-sizing:border-box;cursor:pointer}',
'#migp .gp-av img,#migp .gp-av span{width:100%;height:100%;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#151826;color:#fff;font-weight:700;font-size:32px;border:3px solid #0b0d16;box-sizing:border-box}',
'#migp .gp-plus{position:absolute;right:-2px;bottom:-2px;width:28px;height:28px;border-radius:50%;background:#0b0d16;display:flex;align-items:center;justify-content:center}',
'#migp .gp-plus i{width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;font:700 17px/22px system-ui;font-style:normal;text-align:center}',
'#migp .gp-r{flex:1;min-width:0}',
'#migp .gp-nm{font:700 17px/1.25 system-ui,sans-serif;margin:0 0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'#migp .gp-st{display:flex;gap:6px}',
'#migp .gp-st div{flex:1}#migp .gp-st b{display:block;font:700 17px/1.2 system-ui}#migp .gp-st span{font:400 13.5px/1.25 system-ui;color:#cbd5e1}',
'#migp .gp-bio{margin:12px 0 0;font:400 14px/1.4 system-ui;color:#cbd5e1}',
'#migp .gp-btns{display:flex;gap:8px;margin:14px 0 0}',
'#migp .gp-btn{flex:1;height:36px!important;border:0!important;border-radius:10px!important;background:rgba(255,255,255,.09)!important;color:#f1f5f9!important;font:600 14px system-ui!important;cursor:pointer;box-shadow:none!important;padding:0!important;margin:0!important;min-height:0!important;width:auto!important}',
'#migp .gp-hl{display:flex;gap:16px;margin:18px 0 8px}',
'#migp .gp-new{display:flex!important;flex-direction:column;align-items:center;gap:6px;background:none!important;border:0!important;padding:0!important;color:#f1f5f9!important;cursor:pointer;box-shadow:none!important;width:auto!important;height:auto!important;min-height:0!important;margin:0!important}',
'#migp .gp-new i{width:64px;height:64px;border-radius:50%;border:1.5px solid rgba(241,245,249,.55);display:flex;align-items:center;justify-content:center;font:300 34px/1 system-ui;font-style:normal}',
'#migp .gp-new span{font:400 12.5px system-ui}',
'#migpg{margin-top:8px;font-family:system-ui,sans-serif}',
'#migpg .gp-tabs{display:flex;border-bottom:1px solid rgba(148,163,184,.18)}',
'#migpg .gp-tab{flex:1;height:46px!important;display:flex!important;align-items:center;justify-content:center;background:none!important;border:0!important;border-bottom:2px solid transparent!important;color:#94a3b8!important;cursor:pointer;padding:0!important;margin:0!important;box-shadow:none!important;border-radius:0!important;min-height:0!important;width:auto!important}',
'#migpg .gp-tab.on{color:#f1f5f9!important;border-bottom-color:#a855f7!important}',
'#migpg .gp-tab svg{width:24px;height:24px}',
'#migpg .gp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}',
'#migpg .gp-t{position:relative;aspect-ratio:3/4;background:#151826;overflow:hidden;cursor:pointer}',
'#migpg .gp-t img,#migpg .gp-t video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}',
'#migpg .gp-tx{position:absolute;inset:0;padding:10px;color:#e2e8f0;font:500 12.5px/1.35 system-ui;overflow:hidden;background:linear-gradient(135deg,#1e1b4b,#0e7490)}',
'#migpg .gp-v{position:absolute;left:6px;bottom:6px;display:flex;align-items:center;gap:4px;color:#fff;font:600 12.5px system-ui;text-shadow:0 1px 3px rgba(0,0,0,.8)}',
'#migpg .gp-v svg{width:16px;height:16px}',
'#migpg .gp-k{position:absolute;right:6px;top:6px;color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}#migpg .gp-k svg{width:18px;height:18px}',
'#migpg .gp-empty{padding:44px 20px;text-align:center;color:#94a3b8;font:400 14px/1.5 system-ui}',
'#mph .migp-hide{display:none!important}',
'.gp-view{position:fixed;inset:0;z-index:2147482500;background:#000;display:flex;align-items:center;justify-content:center}',
'.gp-view img,.gp-view video{max-width:100%;max-height:100%;object-fit:contain}',
'.gp-view .gp-x{position:absolute;top:14px;left:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}',
'.gp-view .gp-cap{position:absolute;left:0;right:0;bottom:0;padding:16px 16px 26px;color:#fff;font:400 14px/1.4 system-ui;background:linear-gradient(transparent,rgba(0,0,0,.75))}',
'body:not(.mig-dark) #migp{color:#0f172a}body:not(.mig-dark) #migpg .gp-tab.on{color:#0f172a!important}',
'body:not(.mig-dark) #migp .gp-st span,body:not(.mig-dark) #migp .gp-bio{color:#475569}',
'body:not(.mig-dark) #migp .gp-btn{background:#eef0f4!important;color:#0f172a!important}',
'body:not(.mig-dark) #migp .gp-new{color:#0f172a!important}body:not(.mig-dark) #migp .gp-new i{border-color:#0f172a}'
].join('');
document.head.appendChild(css);
var IC={grid:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h5v5H3zM9.5 3h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zM9.5 9.5h5v5h-5zM16 9.5h5v5h-5zM3 16h5v5H3zM9.5 16h5v5h-5zM16 16h5v5h-5z"/></svg>',
reels:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/></svg>',
tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="4"/><circle cx="12" cy="11" r="3"/><path d="M7 21c1-3 3-4.5 5-4.5s4 1.5 5 4.5"/></svg>',
eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7S18.5 19 12 19 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'};
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function H(){var t=tok();return t?{Authorization:'Bearer '+t}:{}}
function api(u){return fetch(u,{headers:H(),credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function myDid(){try{return JSON.parse(atob(tok().split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).did||''}catch(e){return ''}}
function isVid(it){return !!(it.media&&/^video\//.test(it.media.mime||''))}
function src(it){var m=it.media;if(!m||!m.url)return '';if(it.accessMode==='public'&&isVid(it))return '/api/m/'+encodeURIComponent(it.id)+'.mp4';var t=tok();return m.url+(m.url.indexOf('?')>-1?'&':'?')+'t='+encodeURIComponent(t)}
function fmt(n){n=Number(n)||0;if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,'')+'M';if(n>=1e4)return Math.round(n/1e3)+'K';if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,'')+'K';return String(n)}
var S={prof:null,stats:{},count:0,posts:[],views:{},tab:'grid',at:0,loading:false};
function load(){if(S.loading||(Date.now()-S.at<30000&&S.prof))return;S.loading=true;var did=myDid(),e=encodeURIComponent(did);
 Promise.all([api('/api/profile'),api('/api/follow/stats?did='+e),api('/api/posts/count?did='+e),api('/api/posts?scope=mine&limit=60')]).then(function(r){
  S.prof=r[0]||{};S.stats=r[1]||{};var c=r[2]||{};S.count=c.posts!=null?c.posts:((c.breakdown&&c.breakdown.total)||0);
  S.posts=((r[3]||{}).items||[]).filter(function(i){return !i.story});S.at=Date.now();
  var ids=S.posts.map(function(i){return i.id}).slice(0,100);
  return ids.length?api('/api/posts/views?ids='+encodeURIComponent(ids.join(','))).then(function(v){S.views=(v&&v.views)||{}}):null;
 }).then(function(){S.loading=false;render()},function(){S.loading=false})}
function storyPick(){var b=document.querySelector('.mig-st .mig-add')||document.querySelector('.mig-st');if(b)b.click()}
function header(){var p=S.prof||{},nm=p.name||(p.profile&&p.profile.name)||'MILAN user',av=p.avatar||(p.profile&&p.profile.avatar)||'',st=S.stats||{};
 var fol=st.followers!=null?st.followers:(st.followersCount||0),fng=st.following!=null?st.following:(st.followingCount||0);
 var ini=esc(String(nm).trim().charAt(0).toUpperCase()||'M');
 return '<div class="gp-top"><div class="gp-av" data-a="story">'+(av?'<img alt="" src="'+esc(av)+'">':'<span>'+ini+'</span>')+'<div class="gp-plus"><i>+</i></div></div>'+
  '<div class="gp-r"><div class="gp-nm">'+esc(nm)+'</div><div class="gp-st"><div><b>'+fmt(S.count)+'</b><span>posts</span></div><div><b>'+fmt(fol)+'</b><span>followers</span></div><div><b>'+fmt(fng)+'</b><span>following</span></div></div></div></div>'+
  '<div class="gp-bio">MILAN member</div>'+
  '<div class="gp-btns"><button type="button" class="gp-btn" data-a="edit">Edit profile</button><button type="button" class="gp-btn" data-a="share">Share profile</button></div>'+
  '<div class="gp-hl"><button type="button" class="gp-new" data-a="story"><i>+</i><span>New</span></button></div>'}
function tile(it){var v=isVid(it),u=src(it),vw=S.views[it.id]||0,inner;
 if(it.media&&u){inner=v?'<video muted playsinline preload="metadata" src="'+esc(u)+'#t=0.5"></video>':'<img alt="" loading="lazy" src="'+esc(u)+'">'}else inner='<div class="gp-tx">'+esc(String(it.text||'').slice(0,140))+'</div>';
 return '<div class="gp-t" data-id="'+esc(it.id)+'">'+inner+(v?'<span class="gp-k">'+IC.play+'</span>':'')+'<span class="gp-v">'+IC.eye+fmt(vw)+'</span></div>'}
function grid(){var list=S.tab==='reels'?S.posts.filter(isVid):S.tab==='tag'?[]:S.posts;
 var tabs='<div class="gp-tabs"><button type="button" class="gp-tab'+(S.tab==='grid'?' on':'')+'" data-t="grid" aria-label="Posts">'+IC.grid+'</button><button type="button" class="gp-tab'+(S.tab==='reels'?' on':'')+'" data-t="reels" aria-label="Reels">'+IC.reels+'</button><button type="button" class="gp-tab'+(S.tab==='tag'?' on':'')+'" data-t="tag" aria-label="Tagged">'+IC.tag+'</button></div>';
 var body=list.length?'<div class="gp-grid">'+list.map(tile).join('')+'</div>':'<div class="gp-empty">'+(S.tab==='tag'?'Photos and videos of you will appear here.':S.tab==='reels'?'Your reels will appear here.':'Share your first post. It will appear here.')+'</div>';
 return tabs+body}
function viewPost(id){var it=S.posts.filter(function(x){return x.id===id})[0];if(!it)return;var u=src(it);
 var d=document.createElement('div');d.className='gp-view';
 d.innerHTML='<button type="button" class="gp-x" aria-label="Close">\u2715</button>'+(it.media&&u?(isVid(it)?'<video src="'+esc(u)+'" autoplay playsinline controls loop></video>':'<img alt="" src="'+esc(u)+'">'):'')+(it.text?'<div class="gp-cap">'+esc(it.text)+'</div>':'');
 document.body.appendChild(d);d.querySelector('.gp-x').onclick=function(){d.remove()};}
function render(){var h=document.getElementById('migp'),g=document.getElementById('migpg');if(h)h.innerHTML=header();if(g)g.innerHTML=grid()}
function onClick(e){var t=e.target;var a=t.closest&&t.closest('#migp [data-a]');if(a){var k=a.getAttribute('data-a');
  if(k==='story')storyPick();else if(k==='edit')location.href='/settings.html';
  else if(k==='share'){var u=location.origin+'/app.html',nm=(S.prof&&S.prof.name)||'MILAN';if(navigator.share)navigator.share({title:nm+' on MILAN',url:u}).catch(function(){});else if(navigator.clipboard){navigator.clipboard.writeText(u);a.textContent='Link copied';setTimeout(function(){a.textContent='Share profile'},1500)}}
  return}
 var tb=t.closest&&t.closest('#migpg [data-t]');if(tb){S.tab=tb.getAttribute('data-t');var g=document.getElementById('migpg');if(g)g.innerHTML=grid();return}
 var tl=t.closest&&t.closest('#migpg .gp-t');if(tl)viewPost(tl.getAttribute('data-id'))}
document.addEventListener('click',onClick);
function hideDupes(card,mph){if(card.getAttribute('data-migp')==='1')return;
 var els=card.querySelectorAll('*'),best=null,bl=1e9;
 for(var i=0;i<els.length;i++){var x=els[i],tx=x.textContent||'';if(/Followers/.test(tx)&&/Following/.test(tx)&&tx.length<bl){best=x;bl=tx.length}}
 if(best)best.classList.add('migp-hide');
 for(var j=0;j<els.length;j++){var y=els[j],r=y.getBoundingClientRect();if(r.width>=60&&r.width<=140&&Math.abs(r.width-r.height)<6){var br=getComputedStyle(y).borderTopLeftRadius;if(/%/.test(br)?parseFloat(br)>=40:parseFloat(br)>=r.width/2-2){y.classList.add('migp-hide');break}}}
 var tw=document.createTreeWalker(mph,NodeFilter.SHOW_TEXT,null),n;while((n=tw.nextNode())){if(/No posts yet/i.test(n.nodeValue||'')&&n.parentElement&&!n.parentElement.closest('#migpg'))n.parentElement.classList.add('migp-hide')}
 card.setAttribute('data-migp','1')}
function mount(){if(document.hidden||!document.body||!document.body.classList.contains('mph-vis'))return;var mph=document.getElementById('mph');if(!mph)return;var card=mph.querySelector('.composer');if(!card||!card.parentNode)return;
 var h=document.getElementById('migp');if(!h){h=document.createElement('section');h.id='migp';card.parentNode.insertBefore(h,card);render()}
 var g=document.getElementById('migpg');if(!g){g=document.createElement('section');g.id='migpg';card.parentNode.insertBefore(g,card.nextSibling);render()}
 try{hideDupes(card,mph)}catch(e){}
 load()}
setInterval(mount,1200);mount();
})();
