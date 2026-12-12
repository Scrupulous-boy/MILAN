/* MILAN-DRAWER-FIX v2 - drawer scrolls fully; Logout (#mdLogout) never hides under the bottom bar */
(function(){
if(window.__mdf)return;window.__mdf=1;
var st=document.createElement('style');st.id='mdf-css';
st.textContent='#mdLogout{margin-bottom:calc(120px + env(safe-area-inset-bottom))!important;position:relative!important}';
document.head.appendChild(st);
function imp(el,p,v){el.style.setProperty(p,v,'important')}
function targets(){var out=[],b=document.getElementById('mdLogout');if(b)out.push(b);
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n;
 while((n=tw.nextNode())){if(/^[^A-Za-z]*\s*(log\s?-?\s?out|sign\s?-?\s?out)\s*$/i.test(n.nodeValue||'')&&n.parentElement&&out.indexOf(n.parentElement)<0)out.push(n.parentElement)}
 return out}
function fix(){
 if(!document.body)return;
 targets().forEach(function(el){
  if(!el.getClientRects().length)return;
  var panel=null,scroller=null,a=el.parentElement;
  while(a&&a!==document.body){var cs=getComputedStyle(a);
   if(!scroller&&/(auto|scroll)/.test(cs.overflowY))scroller=a;
   if(cs.position==='fixed'||cs.position==='absolute'&&a.getBoundingClientRect().height>=window.innerHeight*0.8){panel=a;break}
   a=a.parentElement}
  var target=scroller||panel;if(!target)return;
  if(!scroller){imp(target,'overflow-y','auto');imp(target,'max-height','100dvh')}
  imp(target,'-webkit-overflow-scrolling','touch');imp(target,'overscroll-behavior','contain');
 })}
document.addEventListener('click',function(){setTimeout(fix,250);setTimeout(fix,700)},true);
window.addEventListener('resize',function(){setTimeout(fix,300)});
})();
