/* MILAN-NOTIFY-UI v1 - premium heart badge + notifications page */
(function(){
if(window.__mnf)return;window.__mnf=1;
var unread=0,heart=null,panel=null,mhrPrev=null;
var st=document.createElement('style');
st.textContent='.mnf-badge{position:absolute;top:-5px;right:-7px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:linear-gradient(135deg,#ff3b5c,#ff2d95);color:#fff;font:700 11px/14px system-ui,sans-serif;text-align:center;border:2px solid #0b0d16;box-shadow:0 2px 10px rgba(255,45,120,.55);pointer-events:none;z-index:5}'+
'.mnf-badge.pop{animation:mnfPop .45s ease}@keyframes mnfPop{0%{transform:scale(.4)}60%{transform:scale(1.25)}100%{transform:scale(1)}}'+
'.mnf-has svg{filter:drop-shadow(0 0 6px rgba(255,45,120,.55))}'+
'#mnf{position:fixed;inset:0;z-index:2147483000;background:#07080d;color:#e5e7eb;overflow-y:auto;-webkit-overflow-scrolling:touch;animation:mnfIn .22s ease;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}'+
'@keyframes mnfIn{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}'+
'#mnf .mnf-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;height:58px;padding:0 10px 0 4px;background:rgba(7,8,13,.86);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid rgba(255,255,255,.06)}'+
'#mnf button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0;margin:0;box-shadow:none;min-height:0;width:auto;height:auto}'+
'#mnf .mnf-back{width:44px!important;height:44px!important;display:flex!important;align-items:center;justify-content:center;border-radius:50%!important}'+
'#mnf .mnf-title{font-weight:700;font-size:20px;letter-spacing:.2px;flex:1}'+
'#mnf .mnf-all{font-weight:600!important;font-size:13px!important;padding:8px 14px!important;border-radius:999px!important;background:rgba(124,58,237,.16)!important;color:#c4b5fd!important}'+
'#mnf .mnf-sec{padding:18px 16px 6px;font-weight:700;font-size:15px}'+
'#mnf .mnf-it{display:flex;align-items:center;gap:12px;padding:11px 16px}'+
'#mnf .mnf-it.unread{background:linear-gradient(90deg,rgba(124,58,237,.13),rgba(6,182,212,.04))}'+
'#mnf .mnf-av{position:relative;width:48px;height:48px;flex:none}'+
'#mnf .mnf-av img,#mnf .mnf-av .mnf-ini{width:48px;height:48px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;font-weight:700;font-size:19px}'+
'#mnf .mnf-ty{position:absolute;right:-3px;bottom:-3px;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #07080d;box-sizing:border-box}'+
'#mnf .mnf-ty svg{width:11px;height:11px}'+
'#mnf .ty-like{background:linear-gradient(135deg,#ff3b5c,#ff2d95)}#mnf .ty-comment{background:linear-gradient(135deg,#3b82f6,#06b6d4)}#mnf .ty-follow,#mnf .ty-friend_request,#mnf .ty-friend_accept{background:linear-gradient(135deg,#7c3aed,#a855f7)}'+
'#mnf .mnf-tx{flex:1;min-width:0;font-size:14px;line-height:1.38;word-wrap:break-word}#mnf .mnf-tx b{font-weight:650}#mnf .mnf-q{color:#cbd5e1}#mnf .mnf-tm{color:#94a3b8;font-size:12.5px;margin-left:4px;white-space:nowrap}'+
'#mnf .mnf-btn{flex:none;padding:8px 16px!important;border-radius:999px!important;font-weight:650!important;font-size:13px!important;background:linear-gradient(135deg,#7c3aed,#06b6d4)!important;color:#fff!important}'+
'#mnf .mnf-btn.done{background:rgba(255,255,255,.08)!important;color:#cbd5e1!important}'+
'#mnf .mnf-dot{flex:none;width:9px;height:9px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#06b6d4)}'+
'#mnf .mnf-empty{padding:90px 30px;text-align:center}#mnf .mnf-empty .ic{width:84px;height:84px;margin:0 auto 18px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid rgba(196,181,253,.35)}'+
'#mnf .mnf-empty h3{margin:0 0 8px;font-size:20px;font-weight:700}#mnf .mnf-empty p{margin:0;color:#94a3b8;font-size:14px;line-height:1.5}'+
'#mnf .mnf-sk{height:64px;margin:10px 16px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.09),rgba(255,255,255,.04));background-size:200% 100%;animation:mnfSk 1.2s infinite}@keyframes mnfSk{to{background-position:-200% 0}}'+
'body:not(.mig-dark) #mnf{background:#fff;color:#111827}body:not(.mig-dark) #mnf .mnf-top{background:rgba(255,255,255,.9);border-bottom-color:#eef0f3}body:not(.mig-dark) #mnf .mnf-ty{border-color:#fff}body:not(.mig-dark) #mnf .mnf-q{color:#374151}body:not(.mig-dark) #mnf .mnf-all{color:#6d28d9!important}body:not(.mig-dark) .mnf-badge{border-color:#fff}';
document.head.appendChild(st);
var IC={like:'<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.9 0 6 3.9 4.5 7.3C19.5 16.4 12 21 12 21z" fill="#fff"/></svg>',
comment:'<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" fill="#fff"/></svg>',
person:'<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="4" fill="#fff"/><path d="M2.5 20c.8-4 4-6 7.5-6s6.7 2 7.5 6z" fill="#fff"/><path d="M19 7v6M16 10h6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
back:'<svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
empty:'<svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 20.5s-7.4-4.5-9.4-9C1.2 8.2 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 5.7 3.7 4.3 7-2 4.5-9.4 9-9.4 9z" fill="none" stroke="#c4b5fd" stroke-width="1.6"/></svg>'};
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function H(x){var t=tok(),h=x||{};if(t)h.Authorization='Bearer '+t;return h}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ago(iso){var s=Math.max(1,Math.round((Date.now()-new Date(iso))/1000));if(s<60)return s+'s';var m=Math.round(s/60);if(m<60)return m+'m';var h=Math.round(m/60);if(h<24)return h+'h';var d=Math.round(h/24);if(d<7)return d+'d';return Math.round(d/7)+'w'}
function findBar(){var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,vw=window.innerWidth;
 while((n=tw.nextNode())){if(!/^\s*MILAN\s*$/.test(n.nodeValue||''))continue;var e=n.parentElement;if(!e||e.closest('#mhr,#mnf'))continue;var r0=e.getBoundingClientRect();if(!r0.height||r0.top>240||r0.top<0)continue;
  while(e&&e!==document.body){var r=e.getBoundingClientRect();if(r.width>=vw*0.85&&r.height>=36&&r.height<=130&&e.querySelectorAll('a,button,svg,[onclick],[role="button"]').length>=3)return e;e=e.parentElement}}
 return null}
function findHeart(){if(heart&&heart.isConnected&&heart.getClientRects().length)return heart;heart=null;var bar=findBar();if(!bar)return null;
 var c=bar.querySelectorAll('a,button,[onclick],[role="button"]'),out=[];
 for(var k=0;k<c.length;k++){var r=c[k].getBoundingClientRect();if(r.width<18||r.height<18||r.width>120)continue;var dup=false;for(var m=0;m<out.length;m++){if(out[m].contains(c[k])||c[k].contains(out[m])){dup=true;break}}if(!dup)out.push(c[k])}
 out.sort(function(a,b){return a.getBoundingClientRect().left-b.getBoundingClientRect().left});
 if(out.length<3)return null;heart=out[out.length-2];return heart}
function hideDots(h){h.querySelectorAll('*').forEach(function(e){if(e.classList.contains('mnf-badge')||e.closest('.mnf-badge'))return;var r=e.getBoundingClientRect();if(r.width>0&&r.width<=12&&r.height<=12){var bg=getComputedStyle(e).backgroundColor.match(/\d+/g);if(bg&&+bg[0]>170&&+bg[1]<120)e.style.setProperty('display','none','important')}})}
function setBadge(n,quiet){var h=findHeart();if(!h)return;hideDots(h);if(getComputedStyle(h).position==='static')h.style.position='relative';var b=h.querySelector('.mnf-badge');
 if(n>0){if(!b){b=document.createElement('span');b.className='mnf-badge';h.appendChild(b)}var t=n>99?'99+':String(n);if(b.textContent!==t)b.textContent=t;
  if(!quiet&&n>unread){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}h.classList.add('mnf-has')}
 else{if(b)b.remove();h.classList.remove('mnf-has')}unread=n}
function poll(){if(!tok()||document.hidden)return;fetch('/api/notifications/unread-count',{headers:H(),credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j)setBadge(Number(j.unread)||0)}).catch(function(){})}
function line(it){var nm='<b>'+esc(it.from.name)+'</b> ';
 if(it.type==='like')return nm+'liked your post.';
 if(it.type==='comment')return nm+'commented: <span class="mnf-q">\u201c'+esc(it.text)+'\u201d</span>';
 if(it.type==='follow')return nm+'started following you.';
 if(it.type==='friend_request')return nm+'sent you a friend request.';
 if(it.type==='friend_accept')return nm+'accepted your friend request.';
 return nm+'interacted with you.'}
function row(it){var d=document.createElement('div');d.className='mnf-it'+(it.read?'':' unread');
 var ty=it.type==='like'?'like':it.type==='comment'?'comment':'person';
 var ini=esc(String(it.from.name||'M').trim().charAt(0).toUpperCase()||'M');
 d.innerHTML='<div class="mnf-av"><span class="mnf-ini">'+ini+'</span><span class="mnf-ty ty-'+esc(it.type)+'">'+IC[ty]+'</span></div><div class="mnf-tx">'+line(it)+'<span class="mnf-tm">'+ago(it.createdAt)+'</span></div>';
 var im=new Image();im.alt='';im.onload=function(){var s=d.querySelector('.mnf-ini');if(s)s.replaceWith(im)};im.src=it.from.avatar+(tok()?(it.from.avatar.indexOf('?')>-1?'&':'?')+'t='+encodeURIComponent(tok()):'');
 if(it.type==='friend_request'&&it.connectionId){var b=document.createElement('button');b.className='mnf-btn'+(it.connectionStatus==='accepted'?' done':'');b.textContent=it.connectionStatus==='accepted'?'Friends':'Accept';
  b.onclick=function(e){e.stopPropagation();if(b.classList.contains('done'))return;try{if(typeof window.approveConnect==='function')window.approveConnect(it.connectionId,it.from.name)}catch(x){}b.classList.add('done');b.textContent='Friends'};d.appendChild(b)}
 else if(it.type==='follow'){var f=document.createElement('button');f.className='mnf-btn';f.textContent='Follow back';
  f.onclick=function(e){e.stopPropagation();if(f.classList.contains('done'))return;fetch('/api/follow',{method:'POST',headers:H({'Content-Type':'application/json'}),credentials:'same-origin',body:JSON.stringify({did:it.from.did})}).catch(function(){});f.classList.add('done');f.textContent='Following'};d.appendChild(f)}
 else if(!it.read){var dt=document.createElement('span');dt.className='mnf-dot';d.appendChild(dt)}
 if(it.type==='comment'&&it.postId)d.onclick=function(){close();setTimeout(function(){try{if(typeof window.openComments==='function')window.openComments(it.postId)}catch(x){}},120)};
 return d}
function render(list){var body=panel&&panel.querySelector('.mnf-body');if(!body)return;body.innerHTML='';
 if(!list.length){body.innerHTML='<div class="mnf-empty"><div class="ic">'+IC.empty+'</div><h3>No notifications yet</h3><p>When someone likes or comments on your posts, follows you or sends a friend request, you will see it here.</p></div>';return}
 var nw=list.filter(function(i){return !i.read}),old=list.filter(function(i){return i.read});
 if(nw.length){var s=document.createElement('div');s.className='mnf-sec';s.textContent='New';body.appendChild(s);nw.forEach(function(i){body.appendChild(row(i))})}
 if(old.length){var s2=document.createElement('div');s2.className='mnf-sec';s2.textContent='Earlier';body.appendChild(s2);old.forEach(function(i){body.appendChild(row(i))})}}
function readAll(){fetch('/api/notifications/read-all',{method:'POST',headers:H(),credentials:'same-origin'}).then(function(){setBadge(0)}).catch(function(){})}
function open(){if(panel)return;document.querySelectorAll('video').forEach(function(v){try{v.pause()}catch(e){}});
 var m=document.getElementById('mhr');if(m){mhrPrev=m.style.display;m.style.display='none'}
 panel=document.createElement('div');panel.id='mnf';
 panel.innerHTML='<div class="mnf-top"><button class="mnf-back" aria-label="Back">'+IC.back+'</button><div class="mnf-title">Notifications</div><button class="mnf-all">Mark all read</button></div><div class="mnf-body"><div class="mnf-sk"></div><div class="mnf-sk"></div><div class="mnf-sk"></div></div>';
 document.body.appendChild(panel);
 panel.querySelector('.mnf-back').onclick=function(){if(history.state&&history.state.mnf)history.back();else close()};
 panel.querySelector('.mnf-all').onclick=function(){readAll();panel.querySelectorAll('.mnf-it.unread').forEach(function(e){e.classList.remove('unread')});panel.querySelectorAll('.mnf-dot').forEach(function(e){e.remove()})};
 try{history.pushState({mnf:1},'')}catch(e){}
 fetch('/api/notifications?limit=60',{headers:H(),credentials:'same-origin'}).then(function(r){return r.ok?r.json():{items:[]}}).then(function(j){render(j.items||[]);if((j.unread||0)>0)setTimeout(readAll,1500);else setBadge(0)}).catch(function(){render([])})}
function close(){if(!panel)return;panel.remove();panel=null;var m=document.getElementById('mhr');if(m&&mhrPrev!==null){m.style.display=mhrPrev||'';mhrPrev=null}poll()}
window.addEventListener('popstate',function(){if(panel)close()});
window.addEventListener('click',function(e){var h=findHeart();if(!h||!e.target||!h.contains(e.target))return;e.stopImmediatePropagation();e.preventDefault();open()},true);
document.addEventListener('visibilitychange',function(){if(!document.hidden)poll()});
setInterval(function(){if(!document.hidden)setBadge(unread,true)},4000);setInterval(poll,30000);setTimeout(poll,1200);
})();
