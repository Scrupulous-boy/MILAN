/* MILAN-FIRST-NAME v2 - first name under story circle + Profile tab, first letter centered in story circle */
(function(){
if(window.__mfn)return;window.__mfn=1;
var fn='',key='',did='',nav=null;
var st=document.createElement('style');
st.textContent='.mfn-nav{display:block;font:600 10px/1.15 system-ui,sans-serif;margin-top:2px;max-width:64px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;color:inherit;pointer-events:none}'+
'.mfn-ini{position:absolute;inset:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;font-family:system-ui,sans-serif;font-weight:700;line-height:1;text-align:center;pointer-events:none;z-index:0;user-select:none}';
document.head.appendChild(st);
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function claims(t){try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch(e){return {}}}
function first(n){n=String(n||'').trim().split(/\s+/)[0]||'';return n?n.charAt(0).toUpperCase()+n.slice(1):''}
function pick(u,j){if(!j||typeof j!=='object')return '';
 if(u.indexOf('/api/stories')===0){var us=j.users||j.items||[];for(var k=0;k<us.length;k++){var x=us[k];if(x&&(x.did===did||x.self||x.mine||x.isMe))return x.name||''}return ''}
 if(u.indexOf('/api/posts')===0){var it=j.items||[];for(var m=0;m<it.length;m++){if(it[m]&&(it[m].mine||it[m].did===did))return it[m].name||''}return ''}
 return j.name||j.fullName||j.displayName||(j.user&&(j.user.name||j.user.fullName))||(j.profile&&j.profile.name)||(j.me&&j.me.name)||''}
function load(){var t=tok();if(!t)return;var c=claims(t),k=String(c.id||c.did||c.email||'');if(k===key)return;key=k;fn='';did=c.did||'';
 try{var ca=JSON.parse(localStorage.getItem('milan_fn')||'{}');if(ca.k===k&&ca.n){fn=ca.n;return}}catch(e){}
 var eps=['/api/me','/api/profile','/api/social/me','/api/settings','/api/stories','/api/posts?scope=mine&limit=3'],i=0;
 (function next(){if(i>=eps.length){key='';return}var u=eps[i++];
  fetch(u,{headers:{Authorization:'Bearer '+t},credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){var n=first(pick(u,j));
   if(n&&key===k){fn=n;try{localStorage.setItem('milan_fn',JSON.stringify({k:k,n:n}))}catch(e){}apply()}else if(key===k)next()}).catch(function(){if(key===k)next()})})()}
function label(el){el.setAttribute('data-mfn-story','1');var s=el.style;
 [['text-align','center'],['display','block'],['width','100%'],['white-space','nowrap'],['overflow','hidden'],['text-overflow','ellipsis'],['margin-left','auto'],['margin-right','auto']].forEach(function(p){s.setProperty(p[0],p[1],'important')})}
function round(e){var r=e.getBoundingClientRect();if(r.width<44||r.width>140||Math.abs(r.width-r.height)>6)return false;var br=getComputedStyle(e).borderTopLeftRadius;return /%/.test(br)?parseFloat(br)>=40:parseFloat(br)>=r.width/2-2}
function hasPhoto(c){var ims=c.querySelectorAll('img');for(var k=0;k<ims.length;k++){var im=ims[k],r=im.getBoundingClientRect();if(im.complete&&im.naturalWidth>0&&r.width>=30&&getComputedStyle(im).visibility!=='hidden'&&getComputedStyle(im).display!=='none')return true}
 return /url\(/.test(getComputedStyle(c).backgroundImage||'')}
function initial(){var L=document.querySelector('[data-mfn-story]');if(!L||!fn)return;var item=L.parentElement,circle=null;
 for(var up=0;up<3&&item&&!circle;up++){var cand=[item].concat([].slice.call(item.querySelectorAll('*'))),best=null,bw=1e9;
  for(var k=0;k<cand.length;k++){var e=cand[k];if(e===L||e.contains(L)&&e!==item)continue;if(round(e)){var w=e.getBoundingClientRect().width;if(w<bw){best=e;bw=w}}}
  circle=best;if(!circle)item=item.parentElement}
 if(!circle)return;var sp=circle.querySelector(':scope > .mfn-ini');
 if(hasPhoto(circle)){if(sp)sp.remove();return}
 if(getComputedStyle(circle).position==='static')circle.style.position='relative';
 if(!sp){sp=document.createElement('span');sp.className='mfn-ini';circle.insertBefore(sp,circle.firstChild)}
 var ch=fn.charAt(0).toUpperCase();if(sp.textContent!==ch)sp.textContent=ch;
 sp.style.fontSize=Math.round(circle.getBoundingClientRect().width*0.42)+'px'}
function clickables(n){var c=n.querySelectorAll('a,button,[onclick],[role="button"],[data-tab],[data-nav]'),out=[];for(var k=0;k<c.length;k++){var r=c[k].getBoundingClientRect();if(r.width<24||r.width>220||r.height<24)continue;var dup=false;for(var m=0;m<out.length;m++){if(out[m].contains(c[k])||c[k].contains(out[m])){dup=true;break}}if(!dup)out.push(c[k])}out.sort(function(a,b){return a.getBoundingClientRect().left-b.getBoundingClientRect().left});return out}
function findNav(){if(nav&&nav.isConnected&&nav.getClientRects().length)return nav;nav=null;var vh=window.innerHeight,vw=window.innerWidth,best=null,bh=1e9,all=document.querySelectorAll('nav,footer,div,ul');
 for(var k=0;k<all.length;k++){var e=all[k];if(e.closest('#mhr'))continue;var r=e.getBoundingClientRect();if(r.height<40||r.height>140||r.width<vw*0.7||r.bottom<vh-60||r.top<vh*0.6)continue;var n=clickables(e).length;if(n>=4&&n<=6&&r.height<bh){best=e;bh=r.height}}
 nav=best;return nav}
function navLabel(){var n=findNav();if(!n)return;var it=clickables(n);if(it.length<4)return;var p=it[it.length-1];var sp=p.querySelector('.mfn-nav');
 if(!sp){sp=document.createElement('span');sp.className='mfn-nav';p.appendChild(sp);['display:inline-flex','flex-direction:column','align-items:center','justify-content:center'].forEach(function(x){var q=x.split(':');p.style.setProperty(q[0],q[1],'important')})}
 if(sp.textContent!==fn)sp.textContent=fn}
function apply(){if(!fn||!document.body)return;
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,hit=[];
 while((n=tw.nextNode())){if(/^\s*your story\s*$/i.test(n.nodeValue||'')&&n.parentElement&&!n.parentElement.closest('#mhr'))hit.push(n)}
 hit.forEach(function(x){x.nodeValue=fn;label(x.parentElement)});
 document.querySelectorAll('[data-mfn-story]').forEach(function(el){if(el.children.length===0&&el.textContent.trim()!==fn)el.textContent=fn});
 try{initial()}catch(e){}
 navLabel()}
setInterval(function(){load();apply()},800);load();apply();
})();
