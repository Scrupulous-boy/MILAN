/* MILAN-IG-PROFILE v2 - own profile as a full Instagram-style page over the old profile (old page untouched; composer opens from +) */
(function(){
if(window.__migp2)return;window.__migp2=1;
var Z=2147480000,FF='system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
function f(w,s,l){return 'font:'+w+' '+s+'px/'+(l||1.3)+' '+FF}
var css=document.createElement('style');css.id='migp2-css';
css.textContent=[
'#migp2{position:fixed;left:0;right:0;top:0;bottom:0;z-index:'+Z+';background:#090b14;color:#f1f5f9;display:none;flex-direction:column;'+f(400,15)+'}',
'#migp2.on{display:flex}',
'#migp2 .g-bar{flex:none;height:56px;display:flex;align-items:center;padding:0 8px;border-bottom:1px solid rgba(148,163,184,.10)}',
'#migp2 .g-ib{width:44px!important;height:44px!important;display:flex!important;align-items:center;justify-content:center;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;color:#f1f5f9!important;cursor:pointer;min-height:0!important;border-radius:12px!important;flex:none}',
'#migp2 .g-ib svg{width:28px;height:28px}',
'#migp2 .g-un{flex:1;text-align:center;'+f(700,20,1.2)+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px}',
'#migp2 .g-sc{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}',
'#migp2 .g-head{display:flex;align-items:center;gap:22px;padding:16px 16px 0}',
'#migp2 .g-av{position:relative;width:90px;height:90px;flex:none;border-radius:50%;padding:3px;background:linear-gradient(135deg,#7c3aed,#06b6d4);box-sizing:border-box;cursor:pointer}',
'#migp2 .g-av img,#migp2 .g-av .g-ini{width:100%;height:100%;border-radius:50%;object-fit:cover;border:3px solid #090b14;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#1a1d2e;color:#fff;'+f(700,34,1)+'}',
'#migp2 .g-pl{position:absolute;right:-1px;bottom:-1px;width:29px;height:29px;border-radius:50%;background:#090b14;display:flex;align-items:center;justify-content:center}',
'#migp2 .g-pl i{width:24px;height:24px;border-radius:50%;background:#f1f5f9;color:#090b14;'+f(700,20,1.2)+';font-style:normal;text-align:center}',
'#migp2 .g-meta{flex:1;min-width:0}',
'#migp2 .g-nm{'+f(600,16,1.25)+';margin:0 0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'#migp2 .g-st{display:flex}#migp2 .g-st div{flex:1}',
'#migp2 .g-st b{display:block;'+f(700,18,1.2)+'}#migp2 .g-st span{'+f(400,15,1.25)+';color:#e2e8f0}',
'#migp2 .g-bio{padding:12px 16px 0;'+f(400,15,1.4)+';color:#94a3b8}',
'#migp2 .g-dash{margin:14px 16px 0;padding:12px 16px;border-radius:12px;background:rgba(255,255,255,.07)}',
'#migp2 .g-dash b{display:block;'+f(600,16,1.3)+'}#migp2 .g-dash span{'+f(400,14,1.4)+';color:#94a3b8}',
'#migp2 .g-btns{display:flex;gap:8px;padding:10px 16px 0}',
'#migp2 .g-bt{flex:1;height:38px!important;border:0!important;border-radius:10px!important;background:rgba(255,255,255,.10)!important;color:#f1f5f9!important;'+f(600,15,1)+'!important;cursor:pointer;box-shadow:none!important;padding:0!important;margin:0!important;min-height:0!important;width:auto!important}',
'#migp2 .g-hl{display:flex;gap:18px;padding:18px 16px 14px}',
'#migp2 .g-new{display:flex!important;flex-direction:column;align-items:center;gap:7px;background:none!important;border:0!important;padding:0!important;margin:0!important;color:#f1f5f9!important;cursor:pointer;box-shadow:none!important;width:auto!important;height:auto!important;min-height:0!important}',
'#migp2 .g-new i{width:66px;height:66px;border-radius:50%;border:1.5px solid #f1f5f9;display:flex;align-items:center;justify-content:center;font-style:normal}',
'#migp2 .g-new i svg{width:30px;height:30px}#migp2 .g-new span{'+f(400,13,1.2)+'}',
'#migp2 .g-tabs{display:flex;border-bottom:1px solid rgba(148,163,184,.14);position:sticky;top:0;background:#090b14;z-index:2}',
'#migp2 .g-tab{flex:1;height:48px!important;display:flex!important;align-items:center;justify-content:center;background:none!important;border:0!important;border-bottom:2px solid transparent!important;border-radius:0!important;color:#64748b!important;cursor:pointer;padding:0!important;margin:0!important;box-shadow:none!important;min-height:0!important;width:auto!important}',
'#migp2 .g-tab.on{color:#f1f5f9!important;border-bottom-color:#f1f5f9!important}',
'#migp2 .g-tab svg{width:26px;height:26px}',
'#migp2 .g-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;padding-bottom:12px}',
'#migp2 .g-t{position:relative;aspect-ratio:3/4;background:#151826;overflow:hidden;cursor:pointer}',
'#migp2 .g-t img,#migp2 .g-t video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}',
'#migp2 .g-tx{position:absolute;inset:0;padding:10px;color:#e2e8f0;'+f(500,12.5,1.35)+';overflow:hidden;background:linear-gradient(135deg,#1e1b4b,#0e7490)}',
'#migp2 .g-v{position:absolute;left:6px;bottom:6px;display:flex;align-items:center;gap:3px;color:#fff;'+f(600,13,1)+';text-shadow:0 1px 3px rgba(0,0,0,.85)}',
'#migp2 .g-v svg{width:17px;height:17px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}',
'#migp2 .g-k{position:absolute;right:6px;top:6px;color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}#migp2 .g-k svg{width:18px;height:18px}',
'#migp2 .g-empty{padding:48px 24px;text-align:center;color:#94a3b8;'+f(400,14,1.5)+'}',
'#migp2-back{position:fixed;top:12px;left:12px;z-index:'+(Z+1)+';display:none;align-items:center;gap:6px;height:38px;padding:0 16px 0 12px;border-radius:999px;border:0;background:rgba(124,58,237,.94);color:#fff;'+f(600,14,1)+';cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35)}',
'#migp2-back.on{display:flex}',
'.g-view{position:fixed;inset:0;z-index:2147482500;background:#000;display:flex;align-items:center;justify-content:center}',
'.g-view img,.g-view video{max-width:100%;max-height:100%;object-fit:contain}',
'.g-view .g-x{position:absolute;top:14px;left:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}',
'.g-view .g-cap{position:absolute;left:0;right:0;bottom:0;padding:16px 16px 26px;color:#fff;'+f(400,14,1.4)+';background:linear-gradient(transparent,rgba(0,0,0,.75))}'
].join('');
document.head.appendChild(css);
var IC={plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg>',
menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
chev:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-left:4px"><path d="M6 9l6 6 6-6"/></svg>',
big:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
grid:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h5v5H3zM9.5 3h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zM9.5 9.5h5v5h-5zM16 9.5h5v5h-5zM3 16h5v5H3zM9.5 16h5v5h-5zM16 16h5v5h-5z"/></svg>',
reels:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/></svg>',
repost:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="4"/><circle cx="12" cy="11" r="3"/><path d="M7 21c1-3 3-4.5 5-4.5s4 1.5 5 4.5"/></svg>',
eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7S18.5 19 12 19 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
back:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'};
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function H(){var t=tok();return t?{Authorization:'Bearer '+t}:{}}
function api(u){return fetch(u,{headers:H(),credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function myDid(){try{return JSON.parse(atob(tok().split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).did||''}catch(e){return ''}}
function isVid(it){return !!(it.media&&/^video\//.test(it.media.mime||''))}
function src(it){var m=it.media;if(!m||!m.url)return '';if(it.accessMode==='public'&&isVid(it))return '/api/m/'+encodeURIComponent(it.id)+'.mp4';return m.url+(m.url.indexOf('?')>-1?'&':'?')+'t='+encodeURIComponent(tok())}
function fmt(n){n=Number(n)||0;if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,'')+'M';if(n>=1e4)return Math.round(n/1e3)+'K';if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,'')+'K';return String(n)}
function num(o,re){if(!o||typeof o!=='object')return null;for(var k in o){if(re.test(k)&&typeof o[k]==='number')return o[k]}for(var k2 in o){var v=o[k2];if(v&&typeof v==='object'){var r=num(v,re);if(r!=null)return r}}return null}
var S={prof:null,stats:{},count:null,posts:[],views:{},sum:{},tab:'grid',at:0,loading:false};
function nameOf(){var p=S.prof||{};var n=p.name||(p.profile&&p.profile.name);if(n)return n;try{var c=JSON.parse(localStorage.getItem('milan_fn')||'{}');if(c.n)return c.n}catch(e){}return 'Profile'}
function avatarOf(){var p=S.prof||{};var a=p.avatar||(p.profile&&p.profile.avatar);if(a)return a;var im=document.querySelector('#mph .composer img');if(im&&im.naturalWidth>0)return im.currentSrc||im.src;var m=document.querySelector('.mig-st img');if(m&&m.naturalWidth>0)return m.currentSrc||m.src;return ''}
function tile(it){var v=isVid(it),u=src(it),inner;
 if(it.media&&u)inner=v?'<video muted playsinline preload="metadata" src="'+esc(u)+'#t=0.5"></video>':'<img alt="" loading="lazy" src="'+esc(u)+'">';else inner='<div class="g-tx">'+esc(String(it.text||'').slice(0,140))+'</div>';
 return '<div class="g-t" data-id="'+esc(it.id)+'">'+inner+(v?'<span class="g-k">'+IC.play+'</span>':'')+'<span class="g-v">'+IC.eye+fmt(S.views[it.id]||0)+'</span></div>'}
function gridHtml(){var list=S.tab==='reels'?S.posts.filter(isVid):(S.tab==='grid'?S.posts:[]);
 var msg={grid:'Share your first post. It will appear here.',reels:'Your reels will appear here.',repost:'Posts you repost will appear here.',tag:'Photos and videos of you will appear here.'}[S.tab];
 return list.length?'<div class="g-grid">'+list.map(tile).join('')+'</div>':'<div class="g-empty">'+msg+'</div>'}
function render(){if(!ov)return;var nm=nameOf(),av=avatarOf(),st=S.stats||{};
 var fol=num(st,/follower/i),fng=num(st,/following/i),cnt=S.count!=null?S.count:S.posts.length;
 ov.querySelector('.g-un').innerHTML=esc(nm)+IC.chev;
 var ini=esc(String(nm).trim().charAt(0).toUpperCase()||'M');
 ov.querySelector('.g-sc').innerHTML=
 '<div class="g-head"><div class="g-av" data-a="story">'+(av?'<img alt="" src="'+esc(av)+'">':'<span class="g-ini">'+ini+'</span>')+'<div class="g-pl"><i>+</i></div></div>'+
 '<div class="g-meta"><div class="g-nm">'+esc(nm)+'</div><div class="g-st"><div><b>'+fmt(cnt)+'</b><span>posts</span></div><div><b>'+fmt(fol||0)+'</b><span>followers</span></div><div><b>'+fmt(fng||0)+'</b><span>following</span></div></div></div></div>'+
 '<div class="g-bio">MILAN member</div>'+
 
 '<div class="g-btns"><button type="button" class="g-bt" data-a="edit">Edit profile</button><button type="button" class="g-bt" data-a="share">Share profile</button></div>'+
 proHtml()+'<div class="g-hl"><button type="button" class="g-new" data-a="story"><i>'+IC.big+'</i><span>New</span></button></div>'+
 '<div class="g-tabs">'+['grid','reels','repost','tag'].map(function(t){return '<button type="button" class="g-tab'+(S.tab===t?' on':'')+'" data-t="'+t+'" aria-label="'+t+'">'+IC[t==='repost'?'repost':t]+'</button>'}).join('')+'</div>'+
 '<div class="g-body">'+gridHtml()+'</div>'}
function load(force){if(S.loading)return;if(!force&&S.prof&&Date.now()-S.at<20000)return;S.loading=true;var e=encodeURIComponent(myDid());
 Promise.all([api('/api/profile'),api('/api/follow/stats?did='+e),api('/api/posts/count?did='+e),api('/api/posts?scope=mine&limit=60'),api('/api/posts/views/summary')]).then(function(r){
  if(r[0]&&(r[0].name||r[0].avatar||r[0].did))S.prof=r[0];S.stats=r[1]||{};var c=r[2]||{};S.count=c.posts!=null?c.posts:((c.breakdown&&c.breakdown.total)!=null?c.breakdown.total:null);
  S.posts=((r[3]||{}).items||[]).filter(function(i){return !i.story});S.sum=r[4]||{};S.at=Date.now();render();
  var ids=S.posts.map(function(i){return i.id}).slice(0,100);
  return ids.length?api('/api/posts/views?ids='+encodeURIComponent(ids.join(','))).then(function(v){S.views=(v&&v.views)||{};render()}):null;
 }).then(function(){S.loading=false},function(){S.loading=false})}
function storyPick(){var b=document.querySelector('.mig-st .mig-add')||document.querySelector('.mig-st');if(b)b.click()}
function openMenu(){var hb=document.getElementById('milanHamburger');if(hb){hb.click();return}var b=document.querySelector('header.topbar button[aria-label*="enu" i]');if(b)b.click()}
function view(id){var it=S.posts.filter(function(x){return x.id===id})[0];if(!it)return;var u=src(it),d=document.createElement('div');d.className='g-view';
 d.innerHTML='<button type="button" class="g-x" aria-label="Close">\u2715</button>'+(it.media&&u?(isVid(it)?'<video src="'+esc(u)+'" autoplay playsinline controls loop></video>':'<img alt="" src="'+esc(u)+'">'):'')+(it.text?'<div class="g-cap">'+esc(it.text)+'</div>':'');
 document.body.appendChild(d);d.querySelector('.g-x').onclick=function(){d.remove()};addDel(d,it)}
function addDel(d,it){
 if(!document.getElementById('migp2-del-css')){var c=document.createElement('style');c.id='migp2-del-css';
  c.textContent='.g-view .g-del{position:absolute;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:2}.g-view .g-del svg{width:22px;height:22px}'+
  '.g-view .g-cf{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;z-index:3}'+
  '.g-view .g-cfb{width:100%;max-width:480px;background:#12152a;border-radius:18px 18px 0 0;padding:20px 16px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;text-align:center;color:#f1f5f9;font:400 14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'+
  '.g-view .g-cfb b{font-size:17px}.g-view .g-cfb span{color:#94a3b8;margin-bottom:8px}'+
  '.g-view .g-cfd,.g-view .g-cfc{height:46px;border:0;border-radius:12px;font:600 15px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer}.g-view .g-cfd{background:#ef4444;color:#fff}.g-view .g-cfc{background:rgba(255,255,255,.1);color:#f1f5f9}';
  document.head.appendChild(c)}
 var b=document.createElement('button');b.type='button';b.className='g-del';b.setAttribute('aria-label','Delete post');
 b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
 d.appendChild(b);
 b.onclick=function(e){e.stopPropagation();if(d.querySelector('.g-cf'))return;var s=document.createElement('div');s.className='g-cf';
  s.innerHTML='<div class="g-cfb"><b>Delete this post?</b><span>It will be removed from MILAN. This cannot be undone.</span><button type="button" class="g-cfd">Delete</button><button type="button" class="g-cfc">Cancel</button></div>';
  d.appendChild(s);s.querySelector('.g-cfc').onclick=function(){s.remove()};s.onclick=function(ev){if(ev.target===s)s.remove()};
  var del=s.querySelector('.g-cfd');
  del.onclick=function(){if(del.disabled)return;del.disabled=true;del.textContent='Deleting...';
   fetch('/api/posts/'+encodeURIComponent(it.id),{method:'DELETE',headers:H(),credentials:'same-origin'}).then(function(r){if(!r.ok)throw 0;
    S.posts=S.posts.filter(function(x){return x.id!==it.id});if(S.count!=null)S.count=Math.max(0,S.count-1);
    try{localStorage.removeItem('milan_reels_cache')}catch(x){}
    var v=d.querySelector('video');if(v)try{v.pause();v.removeAttribute('src');v.load()}catch(x){}
    d.remove();render()}).catch(function(){del.disabled=false;del.textContent='Could not delete. Try again'})}}}
var PROS=[['Smart Caption','Caption','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>'],
['Style Filter','Filter','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10.5" cy="7" r="1.2" fill="currentColor"/><circle cx="15.5" cy="7.5" r="1.2" fill="currentColor"/></svg>'],
['Best Time','Best time','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'],
['Translate','Translate','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>'],
['Audience','Audience','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>'],
['YouTube','YouTube','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="3.5"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/></svg>']];
(function(){var c=document.createElement('style');c.id='migp2-pro-css';c.textContent=
'#migp2 .g-pro{display:flex;justify-content:space-between;gap:2px;padding:16px 10px 0}'+
'#migp2 .g-pb{flex:1;min-width:0;display:flex!important;flex-direction:column;align-items:center;gap:6px;background:none!important;border:0!important;padding:0!important;margin:0!important;color:#e2e8f0!important;cursor:pointer;box-shadow:none!important;width:auto!important;height:auto!important;min-height:0!important}'+
'#migp2 .g-pb i{position:relative;width:46px;height:46px;border-radius:50%;background:rgba(124,58,237,.16);border:1px solid rgba(167,139,250,.38);display:flex;align-items:center;justify-content:center;font-style:normal;color:#c4b5fd}'+
'#migp2 .g-pb i svg{width:21px;height:21px}'+
'#migp2 .g-pb em{position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);font:700 8.5px/1 '+FF+';font-style:normal;padding:2px 4px;border-radius:5px;background:#7c3aed;color:#fff;letter-spacing:.3px}'+
'#migp2 .g-pb span{font:500 11px/1.2 '+FF+';white-space:nowrap;margin-top:3px}';document.head.appendChild(c)})();
function proHtml(){return '<div class="g-pro">'+PROS.map(function(x){return '<button type="button" class="g-pb" data-a="pro" data-p="'+x[0]+'"><i>'+x[2]+'<em>PRO</em></i><span>'+x[1]+'</span></button>'}).join('')+'</div>'}
function oldBox(){var t=document.querySelectorAll('textarea,input,[contenteditable="true"]');for(var i=0;i<t.length;i++){var e=t[i];if(ov&&ov.contains(e))continue;
 var ph=(e.getAttribute('placeholder')||'')+' '+(e.getAttribute('data-placeholder')||'')+' '+(e.getAttribute('aria-label')||'');if(!/what.?s happening/i.test(ph))continue;
 var r=e.getBoundingClientRect();if(r.width<80||r.height<10)continue;
 var p=e,k=0;while(p&&k<9){p=p.parentElement;k++;if(p){var tx=p.textContent||'';if(/Followers/.test(tx)&&/Publish/.test(tx))return e}}}return null}
function openComposer(lbl){composer=true;tick();setTimeout(function(){var e=oldBox()||document.querySelector('#mph .composer textarea');
 if(lbl){var bs=document.querySelectorAll('button,[role="button"],a');for(var i=0;i<bs.length;i++){var b=bs[i];if(ov&&ov.contains(b))continue;
  var tx=(b.textContent||'').replace(/PRO/g,'').replace(/\s+/g,' ').trim().toLowerCase();if(tx.indexOf(lbl.toLowerCase())===0&&b.getBoundingClientRect().width>0){try{b.scrollIntoView({block:'center'})}catch(x){}b.click();return}}}
 if(e){try{e.scrollIntoView({block:'center'})}catch(x){}try{e.focus()}catch(x){}}},150)}
var ov=null,back=null,composer=false,lastOn=false,nav=null;
function build(){ov=document.createElement('div');ov.id='migp2';
 ov.innerHTML='<div class="g-bar"><button type="button" class="g-ib" data-a="compose" aria-label="New post">'+IC.plus+'</button><div class="g-un"></div><button type="button" class="g-ib" data-a="menu" aria-label="Menu">'+IC.menu+'</button></div><div class="g-sc"></div>';
 document.body.appendChild(ov);
 back=document.createElement('button');back.type='button';back.id='migp2-back';back.innerHTML=IC.back+'Profile';document.body.appendChild(back);
 back.onclick=function(){composer=false;S.at=0;tick()};
 ov.addEventListener('click',function(e){var t=e.target,a=t.closest('[data-a]');
  if(a){var k=a.getAttribute('data-a');
   if(k==='story')storyPick();else if(k==='menu')openMenu();else if(k==='edit')location.href='/settings.html';
   else if(k==='compose'){openComposer('')}else if(k==='pro'){openComposer(a.getAttribute('data-p'))}
   else if(k==='share'){var u=location.origin+'/app.html';if(navigator.share)navigator.share({title:nameOf()+' on MILAN',url:u}).catch(function(){});else if(navigator.clipboard){navigator.clipboard.writeText(u);a.textContent='Link copied';setTimeout(function(){a.textContent='Share profile'},1500)}}
   return}
  var tb=t.closest('[data-t]');if(tb){S.tab=tb.getAttribute('data-t');ov.querySelectorAll('.g-tab').forEach(function(x){x.classList.toggle('on',x===tb)});var gb=ov.querySelector('.g-body');if(gb)gb.innerHTML=gridHtml();return}
  var tl=t.closest('.g-t');if(tl)view(tl.getAttribute('data-id'))});
 render()}
function clickables(n){var c=n.querySelectorAll('a,button,[onclick],[role="button"],[data-tab],[data-nav]'),out=[];for(var k=0;k<c.length;k++){var r=c[k].getBoundingClientRect();if(r.width<24||r.width>220||r.height<24)continue;var dup=false;for(var m=0;m<out.length;m++){if(out[m].contains(c[k])||c[k].contains(out[m])){dup=true;break}}if(!dup)out.push(c[k])}return out}
function findNav(){if(nav&&nav.isConnected&&nav.getClientRects().length)return nav;nav=null;var vh=innerHeight,vw=innerWidth,best=null,bh=1e9,all=document.querySelectorAll('nav,footer,div,ul');
 for(var k=0;k<all.length;k++){var e=all[k];if(ov&&ov.contains(e))continue;var r=e.getBoundingClientRect();if(r.height<40||r.height>140||r.width<vw*0.7||r.bottom<vh-60||r.top<vh*0.6)continue;var n=clickables(e).length;if(n>=4&&n<=6&&r.height<bh){best=e;bh=r.height}}nav=best;return nav}
function drawerOpen(){try{var b=document.getElementById('mdLogout');if(!b)return false;var a=b,p=null;while(a&&a!==document.body){if(getComputedStyle(a).position==='fixed'){p=a;break}a=a.parentElement}var el=p||b,cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)===0)return false;var r=el.getBoundingClientRect();return r.width>20&&r.height>20&&r.right>20&&r.left<innerWidth-20}catch(e){return false}}
function dz(){try{var a=document.getElementById('mdLogout'),z=null;while(a&&a!==document.body){var v=getComputedStyle(a).zIndex;if(v!=='auto'&&!isNaN(+v))z=+v;a=a.parentElement}return z==null?Z:Math.max(1,Math.min(Z,z-1))}catch(e){return Z}}
function tick(){if(!document.body)return;if(!ov)build();var prof=document.body.classList.contains('mph-vis')||!!oldBox();if(!prof)composer=false;
 var on=prof&&!composer;
 if(on){ov.style.zIndex=drawerOpen()?String(dz()):'';var n=findNav();ov.style.bottom=(n?Math.max(0,Math.round(innerHeight-n.getBoundingClientRect().top)):0)+'px'}
 if(on!==lastOn){lastOn=on;ov.classList.toggle('on',on);if(on){render();load()}}
 back.classList.toggle('on',prof&&composer)}
document.addEventListener('click',function(){setTimeout(tick,90);setTimeout(tick,400)},true);
setInterval(function(){if(!document.hidden)tick()},300);tick();try{new MutationObserver(function(){tick()}).observe(document.body,{attributes:true,attributeFilter:['class']})}catch(e){}
})();
