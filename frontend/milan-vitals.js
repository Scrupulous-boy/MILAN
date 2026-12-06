(function(){if(!("PerformanceObserver"in window)||!navigator.sendBeacon)return;
/* v2: prerendered pages are timed from activation and never reported unless opened; paints that happen after the page was hidden (background tabs) are not counted */
var v={},sent=false,cls=0,inp=0,cmax=0,act=0,hid=Infinity,on=!document.prerendering;
try{var n=performance.getEntriesByType("navigation")[0];if(n){act=n.activationStart||0;v.ttfb=Math.max(0,Math.round(n.responseStart-act))}}catch(e){}
if(!document.prerendering&&document.visibilityState==="hidden")hid=0;
document.addEventListener("prerenderingchange",function(){on=true},{once:true});
addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden"&&!document.prerendering&&hid===Infinity)hid=performance.now()},true);
function at(e){return e.startTime<hid?Math.max(0,Math.round(e.startTime-act)):null}
function sel(n){try{var out=[],i=0;while(n&&n.nodeType===1&&i<3){var s=n.tagName.toLowerCase();if(n.id){out.unshift(s+"#"+n.id);break}var c=(typeof n.className==="string"?n.className:"").trim().split(/\s+/).filter(Boolean).slice(0,2).join(".");out.unshift(c?s+"."+c:s);n=n.parentElement;i++}return out.join(">").slice(0,80)}catch(e){return""}}
function po(t,cb,o){try{new PerformanceObserver(function(l){l.getEntries().forEach(cb)}).observe(Object.assign({type:t,buffered:true},o||{}))}catch(e){}}
po("paint",function(e){if(e.name==="first-contentful-paint"){var x=at(e);if(x!==null)v.fcp=x}});
po("largest-contentful-paint",function(e){var x=at(e);if(x!==null){v.lcp=x;v.lt=sel(e.element)||(e.url?"img":"")}});
po("layout-shift",function(e){if(e.hadRecentInput)return;cls+=e.value;if(e.value>cmax){var s=(e.sources||[]).filter(function(x){return x.node})[0];if(s){cmax=e.value;v.ct=sel(s.node)}}});
po("event",function(e){if(e.interactionId&&e.duration>inp){inp=e.duration;v.it=(e.name||"")+" "+sel(e.target)}},{durationThreshold:40});
function dev(){var u=navigator.userAgent;if(/iPad|Tablet/i.test(u)||(/Android/i.test(u)&&!/Mobi/i.test(u)))return"tablet";return/Mobi|iPhone|Android/i.test(u)?"mobile":"desktop"}
function send(){if(sent||!on)return;sent=true;v.cls=Math.round(cls*10000)/10000;if(inp)v.inp=Math.round(inp);v.p=location.pathname;v.d=dev();
 v.m=(matchMedia("(display-mode: standalone)").matches||navigator.standalone)?"pwa":"browser";v.sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);
 try{navigator.sendBeacon("/api/vitals",new Blob([JSON.stringify(v)],{type:"application/json"}))}catch(e){}}
addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")send()});addEventListener("pagehide",send);
})();
