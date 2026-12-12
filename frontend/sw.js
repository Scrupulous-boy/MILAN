/* MILAN service worker v20261202one */
var CACHE='milan-v20261212swr1',OFFLINE='/offline.html';
var PRECACHE=[OFFLINE,'/favicon.ico','/favicon.svg','/apple-touch-icon.png','/assets/favicon-192x192.png','/assets/favicon-512x512.png','/manifest.json'];
var FRESH=/\/(logout|reset|verify|admin|milan-pay|pay|index)(\.html)?$|^\/$/i;
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(PRECACHE.map(function(u){return c.add(u).catch(function(){})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return k!==CACHE?caches.delete(k):null}))}).then(function(){return self.clients.claim()}))});
/* FRESH-PAGES (12 Dec 2026): pages always revalidated with the server, never served stale from the browser cache */
function fresh(req,u){return fetch(u.href,{cache:'no-cache',credentials:'same-origin',redirect:'manual'}).catch(function(){return fetch(req)})}
function keep(req,res){if(res&&res.ok&&res.type==='basic'&&!res.redirected){var c=res.clone();caches.open(CACHE).then(function(x){x.put(req,c)})}return res}
self.addEventListener('fetch',function(e){
 var req=e.request;if(req.method!=='GET')return;
 var u=new URL(req.url);if(u.origin!==self.location.origin)return;
 if(u.pathname.indexOf('/api/')===0||u.pathname.indexOf('/avatar/')===0||u.pathname==='/sw.js'||req.headers.has('range')||/\.(mp4|webm|mov|m4v|3gp|m3u8|mp3|m4a|ogg|wav)$/i.test(u.pathname))return;
 if(req.mode==='navigate'){
  if(FRESH.test(u.pathname)){e.respondWith(fresh(req,u).catch(function(){return caches.match(OFFLINE)}));return}
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(hit){var hc=hit?hit.clone():null;var net=fresh(req,u).then(function(r){var done=Promise.resolve();if(hc&&r&&r.ok&&r.type==='basic')done=Promise.all([hc.text(),r.clone().text()]).then(function(t){if(t[0]!==t[1])return self.clients.matchAll({type:'window'}).then(function(cs){cs.forEach(function(c){c.postMessage({type:'milan-html-updated'})})})}).catch(function(){});keep(req,r);return done.then(function(){return r})});if(hit){e.waitUntil(net.catch(function(){}));return hit}return net.catch(function(){return caches.match(OFFLINE)})}));return}
 if(/\.(js|css)$/i.test(u.pathname)&&/[?&]v=/.test(u.search)){
  e.respondWith(caches.match(req).then(function(hit){return hit||fetch(req).then(function(r){return keep(req,r)})}));return}
 if(/\.(js|css|png|jpe?g|webp|gif|svg|ico|woff2?|json)$/i.test(u.pathname)){
  var n2=fetch(req).then(function(r){return keep(req,r)}).catch(function(){return null});
  e.respondWith(caches.match(req).then(function(hit){return hit||n2.then(function(r){return r||Response.error()})}));
  e.waitUntil(n2)}
});
/* MILAN-ONE: Web Push - follow requests, accepted requests, new messages. */
self.addEventListener('push',function(e){
  var d={};try{d=e.data?e.data.json():{};}catch(x){d={body:e.data?e.data.text():''};}
  e.waitUntil(self.registration.showNotification(d.title||'MILAN',{body:d.body||'',icon:'/assets/favicon-192x192.png?v=20261108-brand1',badge:'/assets/notification-badge.png?v=1',tag:d.tag||'milan',renotify:true,data:{url:d.url||'/app.html'},timestamp:d.ts||Date.now()}));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var url=new URL((e.notification.data&&e.notification.data.url)||'/app.html',self.location.origin).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){var c=list[i];if(c.url.indexOf(self.location.origin)===0&&'focus' in c){return c.focus().then(function(w){return w&&w.navigate?w.navigate(url):w;}).catch(function(){return clients.openWindow(url);});}}
    return clients.openWindow(url);
  }));
});
