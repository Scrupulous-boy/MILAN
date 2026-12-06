(function(){
function init(){
 if(document.getElementById("pg-scroll"))return;
 var path=location.pathname;
 if(/^\/chat/.test(path)||path==="/"||/\/index(\.html)?$/.test(path))return;
 var st=document.createElement("style");st.id="pg-scroll-css";
 st.textContent='html body #pg-scroll{position:fixed!important;right:max(12px,env(safe-area-inset-right));bottom:var(--pg-bottom,calc(22px + env(safe-area-inset-bottom)));left:auto!important;top:auto!important;z-index:9000!important;display:flex!important;flex-direction:column!important;gap:6px!important;padding:6px!important;margin:0!important;width:auto!important;height:auto!important;border-radius:999px!important;background:rgba(11,18,36,.88)!important;border:1px solid rgba(251,191,36,.28)!important;box-shadow:0 12px 30px rgba(0,0,0,.45)!important;backdrop-filter:none!important;transition:opacity .2s ease!important}'
 +'html body #pg-scroll[hidden]{display:none!important}'
 +'html body #pg-scroll button{width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;max-width:40px!important;display:grid!important;place-items:center!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:rgba(255,255,255,.06)!important;color:#fbbf24!important;box-shadow:none!important;font-size:0!important;line-height:0!important;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,opacity .2s ease,background .2s ease!important;transform:none}'
 +'html body #pg-scroll button:active{transform:scale(.9)!important;background:rgba(251,191,36,.18)!important}html body #pg-scroll button[disabled]{opacity:.3!important;cursor:default}'
 +'html body #pg-scroll button::before,html body #pg-scroll button::after{content:none!important;display:none!important}'
 +'html body #pg-scroll svg{display:block!important;width:18px!important;height:18px!important;stroke:currentColor!important;fill:none!important;color:#fbbf24!important}'
 +'html.mp-open #pg-scroll,html.mpe-lock #pg-scroll{opacity:0!important;pointer-events:none!important}';
 document.head.appendChild(st);
 var S='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="';
 var el=document.createElement("div");el.id="pg-scroll";el.setAttribute("aria-label","Page scroll");
 el.innerHTML='<button type="button" id="pg-up" aria-label="Scroll to top">'+S+'M18 15l-6-6-6 6"/></svg></button><button type="button" id="pg-down" aria-label="Scroll to bottom">'+S+'M6 9l6 6 6-6"/></svg></button>';
 var isApp=document.body.classList.contains("map")||/\/app(\.html)?$/.test(path);
 function anchor(){if(!isApp)return;var f=document.getElementById("milanControlFab");if(!f){el.style.removeProperty("transform");return}
  var r=f.getBoundingClientRect();if(!r.width)return;var w=el.offsetWidth||52;
  var R2=Math.max(6,Math.round(innerWidth-r.right+(r.width-w)/2)),B2=Math.round(innerHeight-r.top+10),cs=getComputedStyle(el),tx=(parseFloat(cs.right)||0)-R2,ty=(parseFloat(cs.bottom)||0)-B2;if(tx||ty)el.style.setProperty("transform","translate("+tx+"px,"+ty+"px)","important");else el.style.removeProperty("transform")}
 if(/^\/music/.test(path))el.style.setProperty("--pg-bottom","calc(140px + env(safe-area-inset-bottom))");
 document.body.appendChild(el);
 var u=el.querySelector("#pg-up"),d=el.querySelector("#pg-down"),R=matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
 function max(){return Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)-innerHeight}
 function upd(){var m=max(),y=scrollY;el.hidden=m<120;u.disabled=y<40;d.disabled=y>m-40}
 u.onclick=function(){scrollTo({top:0,behavior:R})};d.onclick=function(){scrollTo({top:max(),behavior:R})};
 addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);
 if(window.ResizeObserver)new ResizeObserver(upd).observe(document.body);
 anchor();addEventListener("resize",anchor);setTimeout(anchor,800);setTimeout(anchor,2500);
 upd();setTimeout(upd,1500);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
