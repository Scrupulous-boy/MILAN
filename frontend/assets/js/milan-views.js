/* MILAN-VIEWS v1 - a view is counted when a video plays for 2 seconds (home reels, Reels tab, feed) */
(function(){
if(window.__mvw)return;window.__mvw=1;
var sent={};
function tok(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}}
function idOf(v){var s=v.currentSrc||v.getAttribute('src')||'';var m=/\/api\/(?:m\/([^\/?]+)\.mp4|posts\/([^\/?]+)\/media)/.exec(s);var id=m?decodeURIComponent(m[1]||m[2]):'';
 if(!id&&v.closest){var c=v.closest('[data-id],[data-mr-id]');if(c)id=c.getAttribute('data-id')||c.getAttribute('data-mr-id')||''}return id}
document.addEventListener('playing',function(e){var v=e.target;if(!v||v.tagName!=='VIDEO')return;var id=idOf(v);if(!id||sent[id])return;
 setTimeout(function(){if(sent[id]||v.paused||idOf(v)!==id)return;var t=tok();if(!t)return;sent[id]=1;
  fetch('/api/posts/'+encodeURIComponent(id)+'/view',{method:'POST',headers:{Authorization:'Bearer '+t},credentials:'same-origin',keepalive:true}).catch(function(){sent[id]=0})},2000)},true);
})();
