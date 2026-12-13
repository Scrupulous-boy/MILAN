/* MILAN-COMPOSER-PREVIEW v1: selected photo/video shows above "Only me", upload progress on Publish, grid refresh after publish */
(function(){
if(window.__mcp)return;window.__mcp=1;
var FF='system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var css=document.createElement('style');css.textContent=
'.mcp-box{position:relative;margin:12px 0;border-radius:16px;overflow:hidden;background:#0d1020;border:1px solid rgba(167,139,250,.28)}'+
'.mcp-box img,.mcp-box video{display:block;width:100%;max-height:52vh;object-fit:contain;background:#000}'+
'.mcp-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;font:500 13px/1.3 '+FF+';color:#cbd5e1}'+
'.mcp-n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:55%}'+
'.mcp-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font:600 15px/32px '+FF+';text-align:center;cursor:pointer;padding:0;z-index:2}'+
'.mcp-bar{height:4px;background:rgba(255,255,255,.08)}.mcp-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .2s}'+
'.mcp-warn{color:#fbbf24}.mcp-ok{color:#34d399}.mcp-err{color:#f87171}';
document.head.appendChild(css);
var box=null,url=null;
function fmt(b){return b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB'}
function composerOf(el){var p=el;for(var k=0;p&&k<14;k++){p=p.parentElement;if(!p)break;if(/Publish/.test(p.textContent||'')&&p.querySelector('textarea,[contenteditable="true"]'))return p}return null}
function anchorIn(c){var ta=c.querySelector('textarea,[contenteditable="true"]');var all=c.querySelectorAll('select,button,label,div,span');
 for(var i=0;i<all.length;i++){var e=all[i];var t=(e.textContent||'').replace(/\s+/g,' ').trim();if(e.tagName==='SELECT'?/only me/i.test(t):/^(\W*)only me$/i.test(t)){var b=e;while(b.parentElement&&b.parentElement!==c&&!(ta&&b.parentElement.contains(ta)))b=b.parentElement;return b}}return null}
function clear(){if(box&&box.parentNode)box.parentNode.removeChild(box);box=null;if(url){try{URL.revokeObjectURL(url)}catch(e){}url=null}}
function status(txt,cls,pct){if(!box)return;var s=box.querySelector('.mcp-s');if(s){s.textContent=txt;s.className='mcp-s '+(cls||'')}if(pct!=null){var i=box.querySelector('.mcp-bar i');if(i)i.style.width=pct+'%'}}
function show(input,f){var c=composerOf(input);if(!c)return;clear();url=URL.createObjectURL(f);box=document.createElement('div');box.className='mcp-box';
 var isV=/^video\//.test(f.type);
 box.innerHTML=(isV?'<video src="'+url+'" muted playsinline controls preload="auto"></video>':'<img alt="" src="'+url+'">')+'<button type="button" class="mcp-x" aria-label="Remove">\u2715</button><div class="mcp-meta"><span class="mcp-n"></span><span class="mcp-s"></span></div><div class="mcp-bar"><i></i></div>';
 box.querySelector('.mcp-n').textContent=f.name||'file';
 if(f.size>95*1048576)status(fmt(f.size)+' - too large (max 95 MB)','mcp-warn');else status(fmt(f.size)+' - ready to publish','');
 box.querySelector('.mcp-x').onclick=function(){try{input.value=''}catch(e){}clear()};
 var a=anchorIn(c);if(a&&a.parentNode)a.parentNode.insertBefore(box,a);else{var ta=c.querySelector('textarea,[contenteditable="true"]');(ta&&ta.parentNode?ta.parentNode:c).appendChild(box)}}
document.addEventListener('change',function(e){var t=e.target;if(!t||t.tagName!=='INPUT'||t.type!=='file')return;var f=t.files&&t.files[0];if(!f){clear();return}if(!/^(image|video)\//.test(f.type))return;show(t,f)},true);
function refresh(){try{if(typeof window.__mphReload==='function'){window.__mphReload();return}var tabs=document.querySelectorAll('#mph [data-tab],#mph [class*="tab"]');for(var i=0;i<tabs.length;i++){if(/\b(on|active|sel|cur)\b/.test(tabs[i].className)){tabs[i].click();return}}if(tabs[0])tabs[0].click()}catch(e){}}
function done(){status('Published','mcp-ok',100);setTimeout(function(){clear();refresh()},900)}
function fail(code){status(code===413?'Too large to upload (max 100 MB)':'Upload failed ('+(code||'network')+'). Try again.','mcp-err')}
var MR=/\/api\/posts\/[^/?]+\/media/;
var xo=XMLHttpRequest.prototype.open,xs=XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open=function(m,u){this.__mcp=(String(m).toUpperCase()==='PUT'&&MR.test(String(u)));return xo.apply(this,arguments)};
XMLHttpRequest.prototype.send=function(){if(this.__mcp){var x=this;status('Uploading 0%','',0);try{x.upload.addEventListener('progress',function(e){if(e.lengthComputable){var p=Math.round(e.loaded/e.total*100);status('Uploading '+p+'%','',p)}})}catch(e){}x.addEventListener('load',function(){if(x.status>=200&&x.status<300)done();else fail(x.status)});x.addEventListener('error',function(){fail(0)})}return xs.apply(this,arguments)};
var fo=window.fetch;window.fetch=function(u,o){var m=String((o&&o.method)||'GET').toUpperCase(),s=String((u&&u.url)||u);var p=fo.apply(this,arguments);
 try{if(m==='PUT'&&MR.test(s)){status('Uploading\u2026','',35);p.then(function(r){if(r.ok)done();else fail(r.status)},function(){fail(0)})}
 else if(m==='POST'&&/\/api\/posts(\?|$)/.test(s)){if(box)status('Creating post\u2026','',8);p.then(function(r){if(r.ok&&!box)setTimeout(refresh,1200)},function(){})}}catch(e){}
 return p};
})();
