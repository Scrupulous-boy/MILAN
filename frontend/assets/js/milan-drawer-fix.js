/* MILAN-DRAWER-FIX v1 - drawer scrolls fully; Log out never hides under the bottom bar */
(function(){
if(window.__mdf)return;window.__mdf=1;
function imp(el,p,v){el.style.setProperty(p,v,'important')}
function fix(){
 if(!document.body)return;
 var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,hits=[];
 while((n=tw.nextNode())){if(/^\s*(log\s?-?\s?out|sign\s?-?\s?out)\s*$/i.test(n.nodeValue||'')&&n.parentElement)hits.push(n.parentElement)}
 hits.forEach(function(el){
  if(!el.getClientRects().length)return;
  var panel=null,scroller=null,a=el;
  while(a&&a!==document.body){var cs=getComputedStyle(a);
   if(!scroller&&/(auto|scroll)/.test(cs.overflowY)&&a.scrollHeight>a.clientHeight-2)scroller=a;
   if(cs.position==='fixed'){panel=a;break}
   a=a.parentElement}
  if(!panel)return;
  var target=scroller||panel;
  if(!scroller){imp(panel,'overflow-y','auto');imp(panel,'max-height','100dvh')}
  imp(target,'-webkit-overflow-scrolling','touch');imp(target,'overscroll-behavior','contain');
  if(target.getAttribute('data-mdf')!=='1'){target.setAttribute('data-mdf','1');imp(target,'padding-bottom','calc(110px + env(safe-area-inset-bottom))')}
 })}
document.addEventListener('click',function(){setTimeout(fix,250);setTimeout(fix,700)},true);
window.addEventListener('resize',function(){setTimeout(fix,300)});
})();
