/* MILAN-TOP-CLEAN v1 - phone Home: remove thin line above the bar, bar flush to top */
(function(){
if(window.__mtc)return;window.__mtc=1;
var touched=[];
function setS(el,p,v){if(!el.__mtc)el.__mtc={};if(!(p in el.__mtc))el.__mtc[p]=[el.style.getPropertyValue(p),el.style.getPropertyPriority(p)];el.style.setProperty(p,v,'important');if(touched.indexOf(el)<0)touched.push(el)}
function revert(){touched.forEach(function(el){var o=el.__mtc||{};for(var p in o){if(o[p][0])el.style.setProperty(p,o[p][0],o[p][1]);else el.style.removeProperty(p)}el.__mtc=null});touched=[]}
function hasContent(el){if((el.innerText||'').trim())return true;return !!el.querySelector('img,video,canvas,input,textarea,button,a,svg')}
function findBar(){var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,vw=window.innerWidth;
 while((n=tw.nextNode())){if(!/^\s*MILAN\s*$/.test(n.nodeValue||''))continue;var e=n.parentElement;if(!e||e.closest('#mhr'))continue;var r0=e.getBoundingClientRect();if(!r0.height||r0.top>240||r0.top<0)continue;
  while(e&&e!==document.body){var r=e.getBoundingClientRect();if(r.width>=vw*0.85&&r.height>=36&&r.height<=130&&e.querySelectorAll('a,button,svg,[onclick],[role="button"]').length>=3)return e;e=e.parentElement}}
 return null}
function run(){
 var b=document.body;if(!b)return;
 var on=b.classList.contains('mig-ig')&&!b.classList.contains('mph-vis');
 if(!on){if(touched.length)revert();return}
 var bar=findBar();if(!bar)return;
 var vw=window.innerWidth,bt=bar.getBoundingClientRect().top;
 var all=b.querySelectorAll('*');
 for(var k=0;k<all.length;k++){var e=all[k];if(e===bar||e.contains(bar)||bar.contains(e)||e.id==='mhr'||e.closest('#mhr'))continue;
  var r=e.getBoundingClientRect();if(!r.width&&!r.height)continue;
  if(r.top>=-1&&r.bottom<=bt+1&&r.width>=vw*0.6&&r.height<=14&&!hasContent(e))setS(e,'display','none')}
 setS(bar,'border-top-width','0px');
 bt=bar.getBoundingClientRect().top;if(bt<=1)return;
 var pos=getComputedStyle(bar).position;
 if(pos==='fixed'||pos==='sticky'){setS(bar,'top','0px');return}
 var a=bar;
 while(a&&a!==document.documentElement){var cs=getComputedStyle(a);
  if(parseFloat(cs.marginTop)>0)setS(a,'margin-top','0px');
  if(a!==bar&&parseFloat(cs.paddingTop)>0)setS(a,'padding-top','0px');
  var s=a.previousElementSibling;
  while(s){var rs=s.getBoundingClientRect(),ps=getComputedStyle(s).position;
   if(rs.height>0&&rs.bottom<=bar.getBoundingClientRect().top+1&&ps!=='fixed'&&ps!=='absolute'&&!hasContent(s))setS(s,'display','none');
   s=s.previousElementSibling}
  a=a.parentElement}
}
var runs=0,lastBt=null;function sched(){if(document.hidden)return;runs++;if(runs>10){var b=findBar(),bt=b?Math.round(b.getBoundingClientRect().top):null;var on=document.body.classList.contains('mig-ig')&&!document.body.classList.contains('mph-vis');var key=bt+'|'+on;if(key===lastBt&&(bt===null||bt<=1))return;lastBt=key}run()}
setInterval(sched,5000);run();document.addEventListener('click',function(){setTimeout(sched,200)},true);window.addEventListener('resize',function(){runs=0});
})();
