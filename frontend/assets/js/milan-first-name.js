/* MILAN-FIRST-NAME v4 - first name + centered first letter (story circle and Profile tab) */
(function(){
if(window.__mfn)return;window.__mfn=1;
var fn='',key='',did='',hasAv=null,nav=null,lastFetch=0;
var st=document.createElement('style');
st.textContent='.mfn-nav{display:block;font:600 10px/1.15 system-ui,sans-serif;margin:2px 0 0;max-width:72px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;color:inherit;pointer-events:none;align-self:center}'+
'.mfn-ini{position:absolute;inset:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#7c3aed,#06b6d4);color:#fff;font-family:system-ui,sans-serif;font-weight:700;line-height:1;text-align:center;pointer-events:none;z-index:1;user-select:none}.mfn-ini.hi{z-index:3}';
document.head.appendChild(st);
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function claims(t){try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch(e){return {}}}
function first(n){n=String(n||'').trim().split(/\s+/)[0]||'';return n?n.charAt(0).toUpperCase()+n.slice(1):''}
function pickName(j){if(!j||typeof j!=='object')return '';return j.name||j.fullName||j.displayName||(j.user&&(j.user.name||j.user.fullName))||(j.profile&&j.profile.name)||''}
function avInfo(j){if(!j||typeof j!=='object')return null;var o=[j,j.user,j.profile],ks=['avatar','avatarUrl','avatar_url','photo','photoUrl','picture','dp','image'];
 for(var a=0;a<o.length;a++){if(!o[a]||typeof o[a]!=='object')continue;for(var b=0;b<ks.length;b++)if(Object.prototype.hasOwnProperty.call(o[a],ks[b]))return !!o[a][ks[b]]}return null}
function save(k){try{localStorage.setItem('milan_fn',JSON.stringify({k:k,n:fn,a:hasAv}))}catch(e){}}
function fetchProfile(t,k){lastFetch=Date.now();
 return fetch('/api/profile',{headers:{Authorization:'Bearer '+t},credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(key!==k||!j)return false;var n=first(pickName(j));hasAv=avInfo(j);if(n)fn=n;save(k);apply();return !!n}).catch(function(){return false})}
function pickList(u,j){if(!j)return '';var arr=u.indexOf('/api/stories')===0?(j.users||[]):(j.items||[]);for(var k=0;k<arr.length;k++){var x=arr[k];if(x&&(x.did===did||x.mine||x.self))return x.name||''}return ''}
function fallback(t,k){var eps=['/api/stories','/api/posts?scope=mine&limit=3'],i=0;
 (function next(){if(i>=eps.length)return;var u=eps[i++];fetch(u,{headers:{Authorization:'Bearer '+t},credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(j){var n=first(pickList(u,j));if(n&&key===k){fn=n;save(k);apply()}else if(key===k)next()}).catch(function(){if(key===k)next()})})()}
function load(){var t=tok();if(!t)return;var c=claims(t),k=String(c.id||c.did||c.email||'');
 if(k===key){if(Date.now()-lastFetch>600000)fetchProfile(t,k);return}
 key=k;fn='';hasAv=null;did=c.did||'';
 try{var ca=JSON.parse(localStorage.getItem('milan_fn')||'{}');if(ca.k===k&&ca.n){fn=ca.n;hasAv=(ca.a===true||ca.a===false)?ca.a:null}}catch(e){}
 fetchProfile(t,k).then(function(ok){if(!ok&&!fn&&key===k)fallback(t,k)})}
function label(el){el.setAttribute('data-mfn-story','1');var s=el.style;
 [['text-align','center'],['display','block'],['width','100%'],['white-space','nowrap'],['overflow','hidden'],['text-overflow','ellipsis'],['margin-left','auto'],['margin-right','auto']].forEach(function(p){s.setProperty(p[0],p[1],'important')})}
function round(e,mn,mx){var r=e.getBoundingClientRect();if(r.width<mn||r.width>mx||Math.abs(r.width-r.height)>6)return false;var br=getComputedStyle(e).borderTopLeftRadius;return /%/.test(br)?parseFloat(br)>=40:parseFloat(br)>=r.width/2-2}
function findCircle(root,mn,mx,ex){var cand=[root].concat([].slice.call(root.querySelectorAll('*'))),best=null,bw=1e9;
 for(var k=0;k<cand.length;k++){var e=cand[k];if(e.classList&&e.classList.contains('mfn-ini'))continue;if(ex&&(e===ex||ex.contains(e)||(e!==root&&e.contains(ex))))continue;if(round(e,mn,mx)){var w=e.getBoundingClientRect().width;if(w<bw){best=e;bw=w}}}return best}
function realImg(c){var ims=c.tagName==='IMG'?[c]:[].slice.call(c.querySelectorAll('img'));
 for(var k=0;k<ims.length;k++){var im=ims[k],s=im.currentSrc||im.src||'';if(!(im.complete&&im.naturalWidth>0))continue;var cs=getComputedStyle(im);if(cs.display==='none'||cs.visibility==='hidden'||im.getBoundingClientRect().width<16)continue;if(/^data:image\/svg|\.svg(\?|$)|milan-logo|favicon|default|placeholder/i.test(s))continue;return true}
 var bg=c.tagName==='IMG'?'':(getComputedStyle(c).backgroundImage||'');return /url\(/.test(bg)&&!/svg|milan-logo|favicon|default|placeholder/i.test(bg)}
function photo(c){if(hasAv===false)return false;if(hasAv===true)return true;return realImg(c)}
function imp(el,o){for(var q in o)el.style.setProperty(q,o[q],'important')}
function letterIn(c,hi){var host=c.tagName==='IMG'?c.parentElement:c;if(!host)return;var sp=host.querySelector(':scope > .mfn-ini');
 if(photo(c)){if(sp)sp.remove();return}
 if(getComputedStyle(host).position==='static')host.style.setProperty('position','relative','important');
 if(!sp){sp=document.createElement('span');sp.className='mfn-ini'+(hi?' hi':'');host.insertBefore(sp,host.firstChild)}
 var isImg=c.tagName==='IMG',w=c.offsetWidth||Math.round(c.getBoundingClientRect().width),h=c.offsetHeight||w;
 imp(sp,{position:'absolute',left:isImg?c.offsetLeft+'px':'0',top:isImg?c.offsetTop+'px':'0',right:'auto',bottom:'auto',width:isImg?w+'px':'100%',height:isImg?h+'px':'100%',
  display:'flex','flex-direction':'row','align-items':'center','justify-content':'center','text-align':'center',margin:'0',padding:'0','line-height':'1',
  'border-radius':'50%',transform:'none','box-sizing':'border-box','vertical-align':'middle','font-size':Math.round(Math.min(w,h)*0.44)+'px','z-index':hi?'3':'1'});
 var ch=fn.charAt(0).toUpperCase();if(sp.textContent!==ch)sp.textContent=ch}
function centerUnder(lbl,icon){if(!lbl||!icon)return;lbl.style.removeProperty('transform');var a=icon.getBoundingClientRect(),b=lbl.getBoundingClientRect();if(!a.width||!b.width)return;var d=Math.round((a.left+a.width/2)-(b.left+b.width/2));if(Math.abs(d)>1)lbl.style.setProperty('transform','translateX('+d+'px)','important')}
function clickables(n){var c=n.querySelectorAll('a,button,[onclick],[role="button"],[data-tab],[data-nav]'),out=[];for(var k=0;k<c.length;k++){var r=c[k].getBoundingClientRect();if(r.width<24||r.width>220||r.height<24)continue;var dup=false;for(var m=0;m<out.length;m++){if(out[m].contains(c[k])||c[k].contains(out[m])){dup=true;break}}if(!dup)out.push(c[k])}out.sort(function(a,b){return a.getBoundingClientRect().left-b.getBoundingClientRect().left});return out}
function findNav(){if(nav&&nav.isConnected&&nav.getClientRects().length)return nav;nav=null;var vh=window.innerHeight,vw=window.innerWidth,best=null,bh=1e9,all=document.querySelectorAll('nav,footer,div,ul');
 for(var k=0;k<all.length;k++){var e=all[k];if(e.closest('#mhr'))continue;var r=e.getBoundingClientRect();if(r.height<40||r.height>140||r.width<vw*0.7||r.bottom<vh-60||r.top<vh*0.6)continue;var n=clickables(e).length;if(n>=4&&n<=6&&r.height<bh){best=e;bh=r.height}}
 nav=best;return nav}
function storyPart(){var L=document.querySelector('[data-mfn-story]');if(!L)return;var item=L.parentElement,c=null;
 for(var up=0;up<3&&item&&!c;up++){c=findCircle(item,44,140,L);if(!c)item=item.parentElement}
 if(!c)return;letterIn(c,false);centerUnder(L,c)}
function navPart(){var n=findNav();if(!n)return;var it=clickables(n);if(it.length<4)return;var p=it[it.length-1];var sp=p.querySelector('.mfn-nav');
 if(!sp){sp=document.createElement('span');sp.className='mfn-nav';p.appendChild(sp);['display:inline-flex','flex-direction:column','align-items:center','justify-content:center'].forEach(function(x){var q=x.split(':');p.style.setProperty(q[0],q[1],'important')})}
 if(sp.textContent!==fn)sp.textContent=fn;
 var av=findCircle(p,18,64,sp),icon=av||p.querySelector('img,svg');if(av)letterIn(av,true);if(icon)centerUnder(sp,icon)}
function apply(){if(!fn||!document.body)return;
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,hit=[];
 while((n=tw.nextNode())){if(/^\s*your story\s*$/i.test(n.nodeValue||'')&&n.parentElement&&!n.parentElement.closest('#mhr'))hit.push(n)}
 hit.forEach(function(x){x.nodeValue=fn;label(x.parentElement)});
 document.querySelectorAll('[data-mfn-story]').forEach(function(el){if(el.children.length===0&&el.textContent.trim()!==fn)el.textContent=fn});
 try{storyPart()}catch(e){}try{navPart()}catch(e){}}
setInterval(function(){if(document.hidden)return;load();apply()},6000);load();apply();[700,1600,3200].forEach(function(t){setTimeout(apply,t)});document.addEventListener('click',function(){setTimeout(apply,250);setTimeout(apply,900)},true);
})();
