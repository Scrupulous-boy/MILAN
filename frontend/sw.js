/* MILAN service worker v20261201a */
var CACHE='milan-v20261201a',OFFLINE='/offline.html';
var PRECACHE=[OFFLINE,'/favicon.ico','/favicon.svg','/apple-touch-icon.png','/assets/favicon-192x192.png','/assets/favicon-512x512.png','/manifest.json'];
var FRESH=/\/(logout|reset|verify|admin|milan-pay|pay|index)(\.html)?$|^\/$/i;
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(PRECACHE.map(function(u){return c.add(u).catch(function(){})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return k!==CACHE?caches.delete(k):null}))}).then(function(){return self.clients.claim()}))});
function keep(req,res){if(res&&res.ok&&res.type==='basic'&&!res.redirected){var c=res.clone();caches.open(CACHE).then(function(x){x.put(req,c)})}return res}
self.addEventListener('fetch',function(e){
 var req=e.request;if(req.method!=='GET')return;
 var u=new URL(req.url);if(u.origin!==self.location.origin)return;
 if(u.pathname.indexOf('/api/')===0||u.pathname.indexOf('/avatar/')===0||u.pathname==='/sw.js'||req.headers.has('range')||/\.(mp4|webm|mov|m4v|3gp|m3u8|mp3|m4a|ogg|wav)$/i.test(u.pathname))return;
 if(req.mode==='navigate'){
  if(FRESH.test(u.pathname)){e.respondWith(fetch(req).catch(function(){return caches.match(OFFLINE)}));return}
  var net=fetch(req).then(function(r){return keep(req,r)}).catch(function(){return null});
  e.respondWith(caches.match(req).then(function(hit){return hit||net.then(function(r){return r||caches.match(OFFLINE)})}));
  e.waitUntil(net);return}
 if(/\.(js|css)$/i.test(u.pathname)&&/[?&]v=/.test(u.search)){
  e.respondWith(caches.match(req).then(function(hit){return hit||fetch(req).then(function(r){return keep(req,r)})}));return}
 if(/\.(js|css|png|jpe?g|webp|gif|svg|ico|woff2?|json)$/i.test(u.pathname)){
  var n2=fetch(req).then(function(r){return keep(req,r)}).catch(function(){return null});
  e.respondWith(caches.match(req).then(function(hit){return hit||n2.then(function(r){return r||Response.error()})}));
  e.waitUntil(n2)}
});
