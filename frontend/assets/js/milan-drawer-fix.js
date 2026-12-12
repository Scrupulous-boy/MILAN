/* MILAN-DRAWER-FIX v3 - drawer always on top of reels, scrolls fully, Logout (#mdLogout) never hides under the bottom bar */
(function(){
if(window.__mdf)return;window.__mdf=1;
var st=document.createElement('style');st.id='mdf-css';
st.textContent='#mdLogout{margin-bottom:calc(120px + env(safe-area-inset-bottom))!important;position:relative!important}';
document.head.appendChild(st);
function imp(el,p,v){el.style.setProperty(p,v,'important')}
function panelOf(el){var a=el&&el.parentElement;while(a&&a!==document.body){var cs=getComputedStyle(a);if(cs.position==='fixed')return a;a=a.parentElement}return null}
function raise(){
 var b=document.getElementById('mdLogout');if(!b)return;var p=panelOf(b);if(!p)return;
 if(p.getAttribute('data-mdf-z')!=='1'){p.setAttribute('data-mdf-z','1');imp(p,'z-index','2147482000')}
 var par=p.parentElement;if(!par)return;var vw=window.innerWidth,vh=window.innerHeight;
 for(var i=0;i<par.children.length;i++){var c=par.children[i];if(c===p||c.id==='mhr'||c.id==='mnf'||c.getAttribute('data-mdf-z'))continue;var cs=getComputedStyle(c);if(cs.position!=='fixed')continue;var r=c.getBoundingClientRect();
  if(r.width>=vw*0.9&&r.height>=vh*0.9){c.setAttribute('data-mdf-z','1');imp(c,'z-index','2147481999')}}
}
function scrollFix(){
 var b=document.getElementById('mdLogout');if(!b||!b.getClientRects().length)return;
 var scroller=null,a=b.parentElement;
 while(a&&a!==document.body){var cs=getComputedStyle(a);if(/(auto|scroll)/.test(cs.overflowY)){scroller=a;break}if(cs.position==='fixed')break;a=a.parentElement}
 var t=scroller||panelOf(b);if(!t)return;
 if(!scroller){imp(t,'overflow-y','auto');imp(t,'max-height','100dvh')}
 imp(t,'-webkit-overflow-scrolling','touch');imp(t,'overscroll-behavior','contain');
}
function fix(){try{raise()}catch(e){}try{scrollFix()}catch(e){}}
document.addEventListener('click',function(){fix();setTimeout(fix,60);setTimeout(fix,300);setTimeout(fix,800)},true);
window.addEventListener('resize',function(){setTimeout(fix,300)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){fix();setTimeout(fix,1200)});else{fix();setTimeout(fix,1200)}
})();
