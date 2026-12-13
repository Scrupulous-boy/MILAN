/* MILAN-SHELL v1: Reels / Messages / Search open inside the app - no page reload, no new URL */
(function(){
if(window.top!==window&&/[?&]inapp=1/.test(location.search))return;
if(window.__msh)return;window.__msh=1;
var MAP={"1": "/reels", "2": "/chat/"};var NAMES={1:'reels',2:'messages',3:'search'};
var panes={},cur=null,activeCls=null;
var st=document.createElement('style');st.textContent='.msh-pane{position:fixed;left:0;right:0;top:0;border:0;width:100%;background:#090b14;z-index:2000;visibility:hidden;pointer-events:none}.msh-pane.on{visibility:visible;pointer-events:auto}';(document.head||document.documentElement).appendChild(st);
function tb(){return document.getElementById('milanTabbar')}
function items(){var t=tb();if(!t)return [];var a=[].filter.call(t.querySelectorAll('a,button,[role=button],[data-tab]'),function(e){return e.getBoundingClientRect().width>20});return a.filter(function(e){for(var j=0;j<a.length;j++){if(a[j]!==e&&a[j].contains(e))return false}return true})}
function navTop(){var t=tb();if(!t)return innerHeight;var r=t.getBoundingClientRect();return r.top>innerHeight*0.5?Math.round(r.top):innerHeight}
function findActive(){if(activeCls)return activeCls;var cnt={};items().forEach(function(e){[].forEach.call(e.classList,function(c){cnt[c]=(cnt[c]||0)+1})});for(var c in cnt){if(cnt[c]===1&&/act|on\b|sel|cur/i.test(c)){activeCls=c;break}}return activeCls}
function mark(i){var c=findActive();items().forEach(function(e,k){if(c)e.classList.toggle(c,k===i);if(k===i)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')})}
function pauseIn(f){try{[].forEach.call(f.contentDocument.querySelectorAll('video,audio'),function(v){try{v.pause()}catch(e){}})}catch(e){}}
function prep(i,f){try{var w=f.contentWindow,d=f.contentDocument,p=w.location.pathname;
 if(/^\/app(\.html)?$/.test(p)){hideAll();f.remove();delete panes[i];return}
 if(p==='/'||/index|login/i.test(p)){location.href=p+w.location.search.replace(/[?&]inapp=1/,'');return}
 var s=d.createElement('style');s.textContent='#milanTabbar{display:none!important}';(d.head||d.documentElement).appendChild(s);
 d.addEventListener('play',function(e){if(cur!==i){try{e.target.pause()}catch(x){}}},true);
 if(cur!==i)pauseIn(f)}catch(e){}}
function make(i){if(panes[i])return panes[i];var f=document.createElement('iframe');f.className='msh-pane';f.title=NAMES[i]||'page';
 f.setAttribute('allow','autoplay; clipboard-read; clipboard-write; camera; microphone; fullscreen; web-share');
 var u=MAP[i];f.src=u+(u.indexOf('?')>-1?'&':'?')+'inapp=1';f.style.height=navTop()+'px';
 f.addEventListener('load',function(){prep(i,f)});document.body.appendChild(f);panes[i]=f;return f}
function show(i,push){var f=make(i);f.style.height=navTop()+'px';for(var k in panes){if(+k!==i){panes[k].classList.remove('on');pauseIn(panes[k])}}
 f.classList.add('on');cur=i;document.body.classList.add('msh-open');mark(i);
 if(push!==false){try{history.pushState({msh:i},'',location.pathname+location.search+'#'+NAMES[i])}catch(e){}}
 try{f.contentWindow.dispatchEvent(new Event('resize'))}catch(e){}}
function hideAll(){for(var k in panes){panes[k].classList.remove('on');pauseIn(panes[k])}cur=null;document.body.classList.remove('msh-open')}
function idx(target){var t=tb();if(!t||!t.contains(target))return -1;var it=items();for(var k=0;k<it.length;k++){if(it[k].contains(target))return k}return -1}
['pointerup','touchend','mouseup'].forEach(function(ev){window.addEventListener(ev,function(e){var i=idx(e.target);if(i>=0&&MAP[i])e.stopImmediatePropagation()},true)});
window.addEventListener('click',function(e){var i=idx(e.target);if(i<0)return;
 if(MAP[i]){e.preventDefault();e.stopImmediatePropagation();show(i);return}
 if(cur!==null){hideAll();mark(i);if(/^#(reels|messages|search)$/.test(location.hash)){try{history.pushState({msh:null},'',location.pathname+location.search)}catch(x){}}}},true);
window.addEventListener('popstate',function(e){var s=e.state&&e.state.msh;if(s!=null&&MAP[s])show(+s,false);else hideAll()});
window.addEventListener('resize',function(){var h=navTop()+'px';for(var k in panes)panes[k].style.height=h});
setInterval(function(){for(var k in panes){if(+k!==cur)pauseIn(panes[k])}},1000);
var keys=Object.keys(MAP);keys.forEach(function(k,n){setTimeout(function(){if(!document.hidden)make(+k)},3000+n*3000)});
var hm={'#reels':1,'#messages':2,'#search':3}[location.hash];if(hm&&MAP[hm])setTimeout(function(){show(hm,false)},300);
})();
