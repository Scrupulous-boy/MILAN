(function(){if(!("PerformanceObserver"in window)||!navigator.sendBeacon)return;
var v={},sent=false,cls=0,inp=0;
try{var n=performance.getEntriesByType("navigation")[0];if(n)v.ttfb=Math.round(n.responseStart)}catch(e){}
function po(t,cb,o){try{new PerformanceObserver(function(l){l.getEntries().forEach(cb)}).observe(Object.assign({type:t,buffered:true},o||{}))}catch(e){}}
po("paint",function(e){if(e.name==="first-contentful-paint")v.fcp=Math.round(e.startTime)});
po("largest-contentful-paint",function(e){v.lcp=Math.round(e.startTime)});
po("layout-shift",function(e){if(!e.hadRecentInput)cls+=e.value});
po("event",function(e){if(e.interactionId&&e.duration>inp)inp=e.duration},{durationThreshold:40});
function dev(){var u=navigator.userAgent;if(/iPad|Tablet/i.test(u)||(/Android/i.test(u)&&!/Mobi/i.test(u)))return"tablet";return/Mobi|iPhone|Android/i.test(u)?"mobile":"desktop"}
function send(){if(sent)return;sent=true;v.cls=Math.round(cls*10000)/10000;if(inp)v.inp=Math.round(inp);v.p=location.pathname;v.d=dev();
 v.m=(matchMedia("(display-mode: standalone)").matches||navigator.standalone)?"pwa":"browser";v.sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);
 try{navigator.sendBeacon("/api/vitals",new Blob([JSON.stringify(v)],{type:"application/json"}))}catch(e){}}
addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")send()});addEventListener("pagehide",send);
})();
