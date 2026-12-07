(function(){
var MQ=window.matchMedia('(max-width:900px)');
var LINKS=[['/','Home'],['/about','About MILAN'],['/decentralized-social-media','Decentralized Social Media'],['/decentralized-web-node','Decentralized Web Node'],['/what-is-web5','What is Web5?'],['/web5-ecosystem','Web5 Ecosystem'],['/private-social-network','Private Social Network'],['/social-media-privacy','Social Media Privacy'],['/best-social-media-apps','Best Social Media Apps'],['/chat/','Messages'],['/settings','Settings'],['/storage-upgrade','Storage Plans'],['/live','Trending now'],['/verified','MILAN Verification'],['/wallet','MILAN Wallet'],['/launch','Launch Center'],['/developers','Fortloom API'],['/fortloom-ai','Fortloom AI'],['/hindi-ai-chatbot','Hindi AI Chatbot'],['/ai-api-india','AI API for India'],['/fortloom-cli','Fortloom CLI'],['/privacy','Privacy Policy'],['/terms','Terms of Use'],['/cookie-policy','Cookie Policy'],['/disclaimer','Disclaimer']];
var LOGO='<img src="/assets/milan-logo-circle-216.webp" alt="MILAN logo" width="32" height="32"><span>MILAN</span>';
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function norm(p){return (p||'').split('#')[0].split('?')[0].replace(/\.html$/,'').replace(/\/index$/,'').replace(/\/$/,'')||'/'}
function build(){
 if(document.getElementById('mp-drawer'))return;
 var path=norm(location.pathname);
 document.querySelectorAll('.dwn-bar,.private-topbar,.privacy-topbar,.web5-topbar,header.header,body>header,body>nav,body>div>header:first-child').forEach(function(el){
  var r=el.getBoundingClientRect();if(r.top<100&&el.offsetHeight>0&&el.offsetHeight<140&&!el.querySelector('input,select,textarea'))el.classList.add('mp-hide-m')});
 var bar=document.createElement('header');bar.id='mp-bar';
 bar.innerHTML='<a class="mp-brand" href="/">'+LOGO+'</a><button type="button" class="mp-burger" aria-label="Open menu"><span></span><span></span><span></span></button>';
 document.body.insertBefore(bar,document.body.firstChild);document.body.classList.add('mp-has-bar');
 var h='<div class="md-head"><a class="mp-brand" href="/">'+LOGO+'</a><button class="md-close" type="button" aria-label="Close menu">\u00d7</button></div>';
 h+='<div class="md-sec">Explore</div><nav class="md-nav">';
 LINKS.forEach(function(l){h+='<a class="md-item'+(norm(l[0])===path?' is-active':'')+'" href="'+esc(l[0])+'">'+esc(l[1])+'</a>'});
 h+='</nav><a class="md-cta" href="/app">Enter MILAN \u2192</a>';
 var ov=document.createElement('div');ov.id='mp-ov';
 var d=document.createElement('aside');d.id='mp-drawer';d.setAttribute('aria-label','Menu');d.setAttribute('aria-hidden','true');d.innerHTML=h;
 document.body.appendChild(ov);document.body.appendChild(d);
 function open(){document.documentElement.classList.add('mp-open');d.setAttribute('aria-hidden','false')}
 function close(){document.documentElement.classList.remove('mp-open');d.setAttribute('aria-hidden','true')}
 bar.querySelector('.mp-burger').addEventListener('click',function(e){e.preventDefault();e.stopPropagation();open()});
 ov.addEventListener('click',close);d.querySelector('.md-close').addEventListener('click',close);
 d.addEventListener('click',function(e){if(e.target.closest('a'))close()});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
 if(MQ.addEventListener)MQ.addEventListener('change',function(){if(!MQ.matches)close()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();

/* MILAN speed: get the next page ready before the click.
   1) Speculation Rules: prefetch a page link as soon as the visitor hovers or touches it.
   2) Learned next pages (ai/nextpage/train.py, retrained nightly): prefetch the two pages people most often open after this one. */
(function () {
  try {
    if (!window.HTMLScriptElement || !HTMLScriptElement.supports || !HTMLScriptElement.supports("speculationrules")) return;
    var c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
    var skip = /^\/(api|admin|logout|verify-email)/;
    function add(r) { var s = document.createElement("script"); s.type = "speculationrules"; s.textContent = JSON.stringify(r); document.head.appendChild(s); }
    add({ prefetch: [{ source: "document", where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/api/*" } }, { not: { href_matches: "/admin*" } }, { not: { href_matches: "/logout*" } }, { not: { href_matches: "/verify-email*" } }] }, eagerness: "moderate" }] });
    fetch("/assets/next-pages.json", { cache: "default" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      if (!m) return;
      var p = location.pathname.replace(/\.html$/, "").replace(/\/+$/, "") || "/";
      var next = (m[p] || []).filter(function (u) { return typeof u === "string" && u.charAt(0) === "/" && !skip.test(u); }).slice(0, 2);
      if (next.length) add({ prefetch: [{ source: "list", urls: next, eagerness: "immediate" }] });
    }).catch(function () {});
  } catch (e) {}
})();
;(function(){try{if(window.__milanVerified||!localStorage.getItem("milan_token"))return;var s=document.createElement("script");s.src="/assets/js/milan-verified.js?v=mv4";s.defer=true;document.head.appendChild(s);}catch(e){}})();
