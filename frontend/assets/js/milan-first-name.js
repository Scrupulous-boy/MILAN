/* MILAN-FIRST-NAME v1 - user's first name under the story circle and under the Profile tab */
(function(){
if(window.__mfn)return;window.__mfn=1;
var fn='',key='',nav=null;
var st=document.createElement('style');
st.textContent='.mfn-nav{display:block;font:600 10px/1.15 system-ui,sans-serif;margin-top:2px;max-width:64px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;color:inherit;pointer-events:none}';
document.head.appendChild(st);
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function uid(t){try{var p=JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return String(p.id||p.did||p.email||'')}catch(e){return ''}}
function first(n){n=String(n||'').trim().split(/\s+/)[0]||'';return n?n.charAt(0).toUpperCase()+n.slice(1):''}
function pick(j){if(!j||typeof j!=='object')return '';return j.name||j.fullName||j.displayName||(j.user&&(j.user.name||j.user.fullName))||(j.profile&&j.profile.name)||(j.me&&j.me.name)||''}
function load(){var t=tok();if(!t)return;var k=uid(t);if(k===key)return;key=k;fn='';
 try{var c=JSON.parse(localStorage.getItem('milan_fn')||'{}');if(c.k===k&&c.n){fn=c.n;return}}catch(e){}
 var eps=['/api/me','/api/profile','/api/social/me','/api/settings'],i=0;
 (function next(){if(i>=eps.length){key='';return}var u=eps[i++];
  fetch(u,{headers:{Authorization:'Bearer '+t},credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){var n=first(pick(j));
   if(n&&key===k){fn=n;try{localStorage.setItem('milan_fn',JSON.stringify({k:k,n:n}))}catch(e){}apply()}else if(key===k)next()}).catch(function(){if(key===k)next()})})()}
function label(el){el.setAttribute('data-mfn-story','1');var s=el.style;
 [['text-align','center'],['display','block'],['width','100%'],['white-space','nowrap'],['overflow','hidden'],['text-overflow','ellipsis'],['margin-left','auto'],['margin-right','auto']].forEach(function(p){s.setProperty(p[0],p[1],'important')})}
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
 navLabel()}
setInterval(function(){load();apply()},800);load();apply();
})();
