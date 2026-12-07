/* MILAN-ONE: app.html body scripts, moved out of inline <script> blocks in original order.
   Loaded synchronously at the end of <body>, so it still runs before the deferred milan.js / follow.js. */
/* ---- from app.html <script id=milan-drawer-profile-js> (was L216) ---- */
(function(){
  function q(sel){return document.querySelector(sel)}
  function g(id){return document.getElementById(id)}
  function txt(id,t){var el=g(id); if(el && el.textContent!==t) el.textContent=t}
  function shortDid(d){return d.length>28 ? d.slice(0,16)+"\u2026"+d.slice(-8) : d}
  function meObj(){try{return (typeof me!=="undefined" && me) ? me : null}catch(_){return null}}
  var lastKey="";
  function sync(){
    var box=g("mdpAvatar"); if(!box) return;
    var nEl=q("#myName"), eEl=q("#myEmail"), dEl=q("#myDid"), pEl=q("#privacyScore");
    var shown=nEl?nEl.textContent.trim():"";
    var email=eEl?eEl.textContent.trim():"";
    var did=dEl?dEl.textContent.trim():"";
    var m=meObj(), reg="";
    if(m){
      if(!email && m.email) email=String(m.email);
      if(!did && m.did) did=String(m.did);
      reg=String(m.name||(m.profile&&(m.profile.name||m.profile.display_name))||"").trim();
    }
    if(!reg) reg=shown;
    if(!reg && email) reg=email.split("@")[0];
    var letter=(Array.from(reg)[0]||"M").toUpperCase();
    if(m && m.name) shown=String(m.name).trim(); else if(!shown) shown=reg;
    var a=q(".leftRail .milan-avatar-upload .avatar");
    var im=a?a.querySelector("img"):null;
    var src=im?(im.getAttribute("src")||""):"";
    var key=src?("I:"+src):("L:"+letter);
    if(key!==lastKey){
      lastKey=key; box.textContent="";
      if(src){
        var img=document.createElement("img"); img.alt="Profile";
        img.onerror=function(){lastKey="L:"+letter; box.textContent=""; var b=document.createElement("b"); b.textContent=letter; box.appendChild(b);};
        img.src=src; box.appendChild(img);
      } else {
        var b=document.createElement("b"); b.textContent=letter; box.appendChild(b);
      }
    }
    txt("mdpName",shown);
    var dd=g("mdpDid"); if(dd){dd.setAttribute("data-full",did); dd.title=did?"Tap to copy":""; txt("mdpDid", did?shortDid(did):"\u2014");}
    var ee=g("mdpEmail"); if(ee){ee.title=email; txt("mdpEmail", email||"\u2014");}
    var pv=(pEl&&pEl.textContent.trim())||"100%";
    txt("mdpPrivacy",pv);
    var pn=parseInt(pv,10); var bar=g("mdpPrivBar"); if(bar) bar.style.width=(isNaN(pn)?100:Math.max(0,Math.min(100,pn)))+"%";
  }
  function legacyCopy(t){
    return new Promise(function(res,rej){
      try{
        var ta=document.createElement("textarea"); ta.value=t; ta.setAttribute("readonly","");
        ta.style.cssText="position:fixed;top:0;left:0;opacity:0";
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0,t.length);
        var ok=document.execCommand("copy"); document.body.removeChild(ta);
        ok?res():rej(new Error("copy failed"));
      }catch(x){rej(x)}
    });
  }
  function copyText(t){
    if(navigator.clipboard && window.isSecureContext){return navigator.clipboard.writeText(t).catch(function(){return legacyCopy(t)})}
    return legacyCopy(t);
  }
  function doCopy(){
    var d=g("mdpDid"); var t=d?(d.getAttribute("data-full")||"").trim():""; if(!t) return;
    var btn=g("mdpCopy"), row=g("mdpDidRow");
    copyText(t).then(function(){
      if(btn){btn.textContent="Copied \u2713"; btn.classList.add("ok");}
      if(row) row.classList.add("flash");
      setTimeout(function(){if(btn){btn.textContent="Copy"; btn.classList.remove("ok");} if(row) row.classList.remove("flash");},1600);
      if(typeof toast==="function") toast("DID copied");
    }).catch(function(){
      if(typeof toast==="function") toast("Copy failed - press and hold the DID to copy");
    });
  }
  function start(){
    sync();
    var prof=q(".leftRail .profile");
    if(prof && window.MutationObserver){
      new MutationObserver(sync).observe(prof,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["src","style"]});
    }
    var ham=g("milanHamburger"); if(ham) ham.addEventListener("click",function(){requestAnimationFrame(function(){setTimeout(sync,0)})});
    var c=g("mdpCopy"); if(c) c.addEventListener("click",doCopy);
    var d=g("mdpDid"); if(d) d.addEventListener("click",doCopy);
    setInterval(function(){if(!document.hidden)sync()},2500);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
  window.addEventListener("load",sync);
})();
;
/* ---- from app.html <script id=milan-pwa-register> (was L411) ---- */
(() => {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, { once: true });
})();
;
/* ---- from app.html <script> (was L424) ---- */
(() => {
  function forceDwnConnected() {
    const d = document.getElementById("myDwn");
    if (d && d.textContent !== "Connected") d.textContent = "Connected";

    document.querySelectorAll(".milan-identity-status-chip.dwn .value").forEach(el => {
      if (el.textContent !== "Connected") el.textContent = "Connected";
    });

    document.querySelectorAll(".milan-identity-status-chip.dwn").forEach(el => {
      el.classList.remove("resolving","unavailable","reconnecting","disconnected");
      el.classList.add("connected");
    });

    document.querySelectorAll(
      ".milan-dwn-live .state, .milan-identity-cockpit .storage"
    ).forEach(el => {
      if (el.textContent !== "Connected") el.textContent = "Connected";
    });

    document.querySelectorAll(".milan-profile-proof .dwn").forEach(el => {
      el.title = "DWN Connected";
    });
  }

  forceDwnConnected();

  new MutationObserver(forceDwnConnected).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  setInterval(forceDwnConnected, 10000);
})();
;
/* ---- from app.html <script> (was L464) ---- */
(() => {
  let syncing = false;

  async function syncPersistentIdentity() {
    if (syncing) return;

    const token =
      localStorage.getItem("milan_token") ||
      localStorage.getItem("milan_token") ||
      "";

    if (!token) return;

    syncing = true;

    try {
      const headers = {
        Authorization: "Bearer " + token,
        Accept: "application/json",
        "Cache-Control": "no-cache"
      };

      const [profileResponse, meResponse] = await Promise.all([
        fetch("/api/profile", {
          method: "GET",
          cache: "no-store",
          headers
        }),
        fetch("/api/auth/me", {
          method: "GET",
          cache: "no-store",
          headers
        })
      ]);

      if (!profileResponse.ok) return;

      const profile = await profileResponse.json().catch(() => ({}));
      const me = meResponse.ok
        ? await meResponse.json().catch(() => ({}))
        : {};

      const user =
        me?.user ||
        me?.data?.user ||
        me?.data ||
        me ||
        {};

      const avatar =
        String(window.__milanPersistentAvatar || "").trim() ||
        String(profile?.avatar || "").trim() ||
        String(localStorage.getItem("milanAvatar") || "").trim();

      const did = String(
        user?.did ||
        profile?.did ||
        me?.did ||
        ""
      ).trim();

      if (avatar) {
        window.__milanPersistentAvatar = avatar;

        try {
          localStorage.setItem("milanAvatar", avatar);
        } catch {}

        document.querySelectorAll(
          "#myAvatar, #composerAvatar, .milan-identity-avatar"
        ).forEach(el => {
          const current =
            el.querySelector("img")?.getAttribute("src") || "";

          if (current !== avatar) {
            const img = document.createElement("img");
            img.src = avatar;
            img.alt = "Profile photo";
            img.loading = "eager";
            img.decoding = "async";
            el.replaceChildren(img);
            el.dataset.avatarSynced = "1";
          }
        });
      }

      if (did) {
        const didEl = document.getElementById("myDid");
        if (didEl && didEl.textContent.trim() !== did) {
          didEl.textContent = did;
        }

        document.querySelectorAll(
          ".milan-identity-cockpit .did-value, .milan-did-chip .value"
        ).forEach(el => {
          if (!el.textContent.trim() || /resolving/i.test(el.textContent)) {
            el.textContent = did;
          }
        });
      }

      document.querySelectorAll(
        ".milan-identity-status-chip.dwn .value, .milan-identity-cockpit .storage"
      ).forEach(el => {
        el.textContent = "Connected";
      });
    } catch (error) {
      console.warn(
        "[MILAN] persistent identity sync failed:",
        error?.message || error
      );
    } finally {
      syncing = false;
    }
  }

  window.__milanSyncPersistentIdentity = syncPersistentIdentity;

  setTimeout(syncPersistentIdentity, 1200);
  setInterval(syncPersistentIdentity, 15000);
})();
;
/* ---- from app.html <script id=milan-theme-switch-final> (was L589) ---- */
(() => {
  const root = document.documentElement;
  const key = "milanTheme";
  const saved = localStorage.getItem(key) || "dark";
  root.dataset.milanTheme = saved;

  function bindTheme(){
    const btn = document.querySelector('.icon-btn[title="Theme"]');
    if(!btn || btn.dataset.milanThemeBound === "1") return;
    btn.dataset.milanThemeBound = "1";
    btn.addEventListener("click", () => {
      const next = root.dataset.milanTheme === "dark" ? "light" : "dark";
      root.dataset.milanTheme = next;
      localStorage.setItem(key, next);
      btn.title = next === "dark" ? "Theme: Dark" : "Theme: Light";
    });
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", bindTheme, {once:true});
  }else{
    bindTheme();
  }
  setTimeout(bindTheme, 500);
})();
;
/* ---- from app.html <script> (was L617) ---- */
(() => {
  function bindSelectedFileName() {
    const input = document.getElementById("mediaFile");
    const name = document.getElementById("selectedFileName");
    if (!input || !name || input.dataset.filenameBound === "1") return;
    input.dataset.filenameBound = "1";

    function updateSelectedFile() {
      const file = input.files && input.files[0];
      name.replaceChildren();

      if (!file) {
        name.style.display = "none";
        name.removeAttribute("title");
        return;
      }

      const check = document.createElement("span");
      check.textContent = "✓";
      check.style.cssText = "color:#22c55e;font-size:18px;font-weight:900;flex-shrink:0;";

      const label = document.createElement("span");
      label.textContent = file.name;
      label.style.cssText = "margin-left:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;";

      const size = file.size < 1024
        ? file.size + " B"
        : file.size < 1024 * 1024
          ? Math.round(file.size / 1024) + " KB"
          : (file.size / (1024 * 1024)).toFixed(1) + " MB";

      name.append(check, label);
      name.title = [file.name, file.type || "Unknown file type", size].join(" • ");
      name.style.display = "inline-flex";
      name.style.alignItems = "center";
      name.style.maxWidth = "220px";
      name.style.minWidth = "0";
    }

    input.addEventListener("change", updateSelectedFile);
    updateSelectedFile();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSelectedFileName, { once: true });
  } else {
    bindSelectedFileName();
  }
})();
;
/* ---- from app.html <script id=milan-canonical-logout-fix> (was L675) ---- */
(function () {
  document.addEventListener("click", function (event) {
    const target = event.target && event.target.closest
      ? event.target.closest("#logoutBtn, .m8-logout")
      : null;

    if (!target || window.__milanCanonicalLogout) return;

    window.__milanCanonicalLogout = true;

    try {
      localStorage.removeItem("milan_token");
      localStorage.removeItem("milan_token");
      localStorage.removeItem("milanBootCache");
      localStorage.removeItem("milanAvatar");
      localStorage.removeItem("milanID3SetupPending");
      sessionStorage.clear();
    } catch (_) {}

    event.preventDefault();
    event.stopImmediatePropagation();
    event.stopPropagation();

    window.location.replace("/index.html?logout=" + Date.now());
  }, true);
})();
;
/* ---- from app.html <script id=milan-chat-navigation-fix> (was L707) ---- */
(() => {
  const openChat = () => { window.location.assign('/chat/'); };
  document.getElementById('chatTopBtn')?.addEventListener('click', openChat);
  document.getElementById('messagesNavBtn')?.addEventListener('click', openChat);
})();
;
/* ---- from app.html <script> (was L716) ---- */
/* MILAN: open the in-app post composer (Home > composer, focus, highlight) */
window.milanOpenComposer=function(){
  var c=document.querySelector(".composer"),t=document.getElementById("postText");
  if(!c||!t){location.href="/app";return;}
  if(!document.getElementById("mc-flash-css")){var s=document.createElement("style");s.id="mc-flash-css";s.textContent=".composer{transition:box-shadow .35s ease}.composer.mc-flash{box-shadow:0 0 0 2px #22c55e,0 0 0 9px rgba(34,197,94,.16)!important}";document.head.appendChild(s);}
  if(!c.offsetParent){var bs=document.querySelectorAll(".leftRail .nav button");for(var i=0;i<bs.length;i++){if(/home/i.test(bs[i].textContent)){bs[i].click();break;}}}
  setTimeout(function(){
    c.scrollIntoView({behavior:"smooth",block:"center"});
    try{t.focus({preventScroll:true})}catch(e){t.focus()}
    c.classList.add("mc-flash");setTimeout(function(){c.classList.remove("mc-flash")},1400);
  },80);
};
(function(){
  var ham=document.getElementById("milanHamburger");
  var closeBtn=document.getElementById("milanDrawerClose");
  var overlay=document.getElementById("milanDrawerOverlay");
  function openDrawer(){document.body.classList.add("milan-drawer-open")}
  function closeDrawer(){document.body.classList.remove("milan-drawer-open")}
  if(ham) ham.addEventListener("click",function(e){e.stopPropagation(); if(document.body.classList.contains("milan-drawer-open")) closeDrawer(); else openDrawer();});
  if(closeBtn) closeBtn.addEventListener("click",closeDrawer);
  if(overlay) overlay.addEventListener("click",closeDrawer);
  document.querySelectorAll(".milan-drawer-nav button").forEach(function(b){
    b.addEventListener("click",function mlNav(ev){
      if(!ev||!ev.__ml){closeDrawer();requestAnimationFrame(function(){setTimeout(function(){mlNav({__ml:1})},0)});return;}
      var txt=b.textContent.trim(); closeDrawer();
      if(txt.indexOf("Upgrade")>=0){window.location.href="/storage-upgrade.html";return;}
      if(txt==="📝 Post"){window.milanOpenComposer();return;}
      if(txt.indexOf("Background")>=0){var r=document.documentElement;var n=r.dataset.milanTheme==="dark"?"light":"dark";r.dataset.milanTheme=n;try{localStorage.setItem("milanTheme",n)}catch(e){} return;}
      if(txt.indexOf("Messages")>=0){var m=document.getElementById("messagesNavBtn"); if(m) m.click(); return;}
      if(txt.indexOf("Edit Profile")>=0){var e2=document.getElementById("editProfileBtn"); if(e2) e2.click(); return;}
      if(txt.indexOf("Travel")>=0){var tr=document.getElementById("milanTravelBtn"); if(tr) tr.click(); return;}
      if(txt.indexOf("Music")>=0){(window.MilanMusicDock?window.MilanMusicDock.open():window.location.href="/music.html");return;}
      var btns=document.querySelectorAll(".leftRail .nav button");
      for(var i=0;i<btns.length;i++){ if(btns[i].textContent.trim()===txt){btns[i].click(); break;}}
    });
  });
})();
;
/* ---- from app.html <script> (was L743) ---- */
(function(){
  var PAGES = {"upgrade": "storage-upgrade.html", "music": "music.html", "privacy": "privacy.html", "ai": "ai.html", "post": null, "notifications": null, "saved": null};
  try { if (!localStorage.getItem("milan_token")) { window.location.replace("/"); return; } } catch(e) {}
  function toast(m){
    var d = document.createElement("div"); d.textContent = m;
    d.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111827;color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;z-index:99999;max-width:90vw";
    document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 2600);
  }
  function go(key, label){ if (PAGES[key]) { window.location.href = "/" + PAGES[key]; } else { toast(label + " is not available yet"); } }
  function norm(s){ return (s || "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim(); }
  function feed(){ var f = document.getElementById("milanHomeFeed"); if (f) f.scrollIntoView({behavior:"smooth", block:"start"}); }
  function setActive(btn){
    document.querySelectorAll(".leftRail .nav button").forEach(function(x){ x.classList.remove("active"); });
    btn.classList.add("active");
  }
  var ACTIONS = {
    "home feed": function(){ feed(); },
    "my posts": function(){ feed(); },
    "public feed": function(){ feed(); },
    "saved": function(){ if (PAGES.saved) go("saved","Saved"); else feed(); },
    "upgrade storage": function(){ go("upgrade","Upgrade Storage"); },
    "music": function(){ go("music","Music"); },
    "notifications": function(){ go("notifications","Notifications"); },
    "privacy": function(){ go("privacy","Privacy"); },
    "milan ai": function(){ go("ai","MILAN AI"); },
    "post": function(){ go("post","Post"); },
    "background colour": function(){
      var r = document.documentElement, n = r.dataset.milanTheme === "dark" ? "light" : "dark";
      r.dataset.milanTheme = n; try { localStorage.setItem("milanTheme", n); } catch(e) {}
    }
  };
  function wire(){
    document.querySelectorAll(".leftRail .nav button").forEach(function(b){
      if (b.dataset.nw) return;
      if (b.getAttribute("onclick")) return;
      if (b.id && b.id !== "milanTravelBtn") return;
      if (b.id === "milanTravelBtn") {
        b.dataset.nw = "1";
        b.addEventListener("click", function(){
          setActive(b);
          var pn = document.getElementById("milanTravelPanel");
          if (pn) { pn.classList.add("open"); } else { toast("Travel Agent is not available yet"); }
        });
        return;
      }
      var fn = ACTIONS[norm(b.textContent)];
      if (!fn) return;
      b.dataset.nw = "1";
      b.addEventListener("click", function(){ setActive(b); fn(); });
    });
    var logout = document.getElementById("logoutBtn");
    if (logout && !logout.dataset.nw) {
      logout.dataset.nw = "1";
      logout.addEventListener("click", function(){
        try { ["milan_token","milan_did","milan_space_id","milan_user"].forEach(function(k){ localStorage.removeItem(k); }); } catch(e) {}
        window.location.replace("/");
      });
    }
    var logo = document.querySelector(".brand-logo");
    if (logo && !logo.dataset.nw) {
      logo.dataset.nw = "1";
      logo.style.cursor = "pointer";
      logo.addEventListener("click", function(){ window.scrollTo({top:0, behavior:"smooth"}); });
      logo.addEventListener("keydown", function(e){ if (e.key === "Enter") window.scrollTo({top:0, behavior:"smooth"}); });
    }
    var bell = document.querySelector(".icon-btn[title=Notifications]");
    if (bell && !bell.dataset.nw) { bell.dataset.nw = "1"; bell.addEventListener("click", function(){ go("notifications","Notifications"); }); }
    var mus = document.querySelector(".icon-btn[title=Music]");
    if (mus && !mus.dataset.nw) { mus.dataset.nw = "1"; mus.addEventListener("click", function(){ go("music","Music"); }); }
  }
  wire(); setTimeout(wire, 800); setTimeout(wire, 2500);
})();
;
/* ---- from app.html <script id=milan-people-center-js> (was L820) ---- */
(function(){
  var box=null, props=["display","flex-direction","align-items","justify-content","text-align"];
  function q(x){return document.querySelector(x)}
  function apply(b){
    b.style.setProperty("display","flex","important");
    b.style.setProperty("flex-direction","column","important");
    b.style.setProperty("align-items","center","important");
    b.style.setProperty("justify-content","center","important");
    b.style.setProperty("text-align","center","important");
  }
  function clear(b){props.forEach(function(k){b.style.removeProperty(k)})}
  function findLoading(){
    var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null), n;
    while((n=w.nextNode())){
      if(/^\s*Loading people/i.test(n.nodeValue||"")){
        var el=n.parentElement;
        if(!el || el.closest("script,style")) continue;
        return el;
      }
    }
    return null;
  }
  function pickBox(el){
    var cur=el;
    for(var i=0;i<4 && cur && cur!==document.body;i++){
      var cs=getComputedStyle(cur);
      if(cs.borderTopStyle==="dashed" || (cs.borderStyle||"").indexOf("dashed")>=0) return cur;
      cur=cur.parentElement;
    }
    return el;
  }
  function update(){
    if(!box || !document.contains(box)){
      var el=findLoading();
      if(el){ box=pickBox(el); watch(); }
    }
    if(box){
      if(box.querySelector(".person")) clear(box); else apply(box);
    }
    ["#peopleConnectList","#peopleList"].forEach(function(id){
      var l=q(id); if(!l) return;
      if(l.querySelector(".person")) clear(l);
      else if(l.children.length===0 || l.querySelector(".empty") || /loading/i.test(l.textContent||"")) apply(l);
    });
  }
  var watching=false;
  function watch(){
    if(watching || !box || !window.MutationObserver) return;
    watching=true;
    new MutationObserver(update).observe(box,{childList:true,subtree:true,characterData:true});
  }
  update();
  document.addEventListener("DOMContentLoaded",update);
  window.addEventListener("load",update);
  setInterval(update,1200);
})();
;
/* ---- from app.html <script id=milan-structure-js> (was L878) ---- */
(function(){
  // DOM check - is each component in the right place?
  function check(sel, place){ var el=document.querySelector(sel); if(!el){ console.warn("MILAN missing:", sel, "->", place); } }
  check(".topbar .brand", "topbar-left");
  check(".topbar .search", "topbar-center");
  check(".layout .leftRail", "layout-left");
  check(".layout .centerRail", "layout-center");
  check(".layout .rightRail", "layout-right");
  check(".leftRail .profile", "left-top");
  check(".leftRail .nav", "left-bottom");
  check(".centerRail .composer", "center-top");
  check(".centerRail #milanHomeFeed", "center-bottom");
  // topbar ka order fix - DOM me bhi sahi jagah
  var topbar=document.querySelector(".topbar");
  if(topbar){
    var ham=document.getElementById("milanHamburger");
    var brand=topbar.querySelector(".brand");
    var search=topbar.querySelector(".search");
    var actions=topbar.querySelector(".top-actions");
    if(ham) topbar.prepend(ham);
    if(brand && ham) ham.after(brand);
    if(search && brand) brand.after(search);
    if(actions && search) search.after(actions);
  }
  // layout ka order fix
  var layout=document.querySelector(".layout");
  if(layout){
    var left=layout.querySelector(".leftRail");
    var center=layout.querySelector(".centerRail");
    var right=layout.querySelector(".rightRail");
    if(left) layout.prepend(left);
    if(center && left) left.after(center);
    if(right && center) center.after(right);
  }
})();
;
/* ---- from app.html <script id=milan-semhint-js> (was L915) ---- */
(function(){function tag(){try{var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var n;while((n=w.nextNode())){if(/Semantic search/i.test(n.nodeValue||"")&&n.parentElement&&n.parentElement.tagName!=="SCRIPT"&&n.parentElement.tagName!=="STYLE"){var p=n.parentElement;if(!p.querySelector("input,textarea")){p.classList.add("milan-semhint");return}}}}catch(e){}}
document.addEventListener("DOMContentLoaded",tag);setTimeout(tag,1500);setTimeout(tag,4000);})();
;
/* ---- from app.html <script id=milan-desktop-js> (was L919) ---- */
(function(){
var mq=window.matchMedia('(min-width:1001px)'),wide=window.matchMedia('(min-width:781px)'),d=null,home=null;
function rail(){return document.querySelector('aside.leftRail');}
function place(){
  var r=rail();d=d||document.getElementById('milanMobileDrawer');
  if(!r||!d)return;
  if(!home){home=document.createComment('milan-drawer-home');if(d.parentNode)d.parentNode.insertBefore(home,d);}
  if(mq.matches){
    if(d.parentNode!==r)r.insertBefore(d,r.firstChild);
    document.body.classList.add('milan-desk-menu');
  }else{
    if(d.parentNode===r&&home.parentNode)home.parentNode.insertBefore(d,home.nextSibling);
    document.body.classList.remove('milan-desk-menu');
  }
}
function hideG(){
  var t=document.querySelectorAll('.gamify-title');
  for(var i=0;i<t.length;i++){
    if(/Your MILAN Space/i.test(t[i].textContent||'')){
      var w=t[i].parentElement;
      if(w&&w!==document.body)w.style.setProperty('display','none','important');
    }
  }
}
function unlock(){ if(!wide.matches||document.body.classList.contains('app-shell'))return;
  var l=document.querySelector('main.layout');if(!l)return;
  var list=[],e=l,c=document.querySelector('.centerRail');
  while(e&&e!==document.body&&e!==document.documentElement){list.push(e);e=e.parentElement;}
  if(c)list.push(c);
  list.forEach(function(x){
    var cs=getComputedStyle(x);
    if(cs.overflowY!=='visible'||cs.overflowX!=='visible'){
      x.style.setProperty('overflow','visible','important');
      if(x.scrollHeight>x.clientHeight+2){x.style.setProperty('height','auto','important');x.style.setProperty('max-height','none','important');}
    }
  });
  var H=document.documentElement,B=document.body;
  H.style.setProperty('overflow-y','auto','important');H.style.setProperty('height','auto','important');
  B.style.setProperty('overflow-y','auto','important');B.style.setProperty('height','auto','important');B.style.setProperty('max-height','none','important');
}
function run(){place();hideG();unlock();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
setTimeout(run,1500);setTimeout(run,4000);
window.addEventListener('resize',run);
var r0=rail();
if(r0&&window.MutationObserver)new MutationObserver(function(){place();hideG();}).observe(r0,{childList:true});
if(/[?&]dbg=1/.test(location.search)){
  setTimeout(function(){
    function o(s){var e=document.querySelector(s);if(!e)return s+': none';var c=getComputedStyle(e);return s+' oy:'+c.overflowY+' h:'+c.height+' pos:'+c.position;}
    var se=document.scrollingElement||document.documentElement,L=rail();
    var p=document.createElement('pre');
    p.style.cssText='position:fixed;left:0;right:0;bottom:0;margin:0;padding:6px;background:#000;color:#0f0;font:11px/1.3 monospace;z-index:99999;white-space:pre-wrap';
    p.textContent=['iw='+innerWidth+' ih='+innerHeight+' scrollH='+se.scrollHeight+' clientH='+se.clientHeight,o('html'),o('body'),o('.app'),o('main.layout'),o('.centerRail'),o('aside.leftRail'),'drawer parent: '+(d&&d.parentNode?d.parentNode.tagName+'.'+d.parentNode.className:'none')].join('\n');
    document.body.appendChild(p);
  },2500);
}
})();
;
/* ---- from app.html <script id=milan-dp-remove-js> (was L978) ---- */
(function(){
var BID='mdpAvatarRemove';
function addCss(){
  if(document.getElementById('milan-dp-remove-css'))return;
  var s=document.createElement('style');s.id='milan-dp-remove-css';
  s.textContent='#'+BID+'{position:absolute;top:-3px;right:-3px;width:26px;height:26px;border-radius:50%;border:2px solid #0f172a;background:#ef4444;color:#fff;-webkit-text-fill-color:#fff;font-size:14px;font-weight:800;line-height:1;display:none;align-items:center;justify-content:center;padding:0;margin:0;cursor:pointer;z-index:5;box-sizing:border-box}'
  +'#'+BID+'.show{display:flex}'
  +'#milanDpModal{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}'
  +'#milanDpModal .box{width:min(340px,100%);background:#111827;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.6);text-align:center;font-family:inherit}'
  +'#milanDpModal h4{margin:0 0 8px;font-size:17px;font-weight:800}'
  +'#milanDpModal p{margin:0 0 16px;font-size:13px;color:#a5b4cf;line-height:1.4}'
  +'#milanDpModal .row{display:flex;gap:10px}'
  +'#milanDpModal button{flex:1;padding:11px 8px;border-radius:12px;border:1px solid rgba(255,255,255,.18);font-size:14px;font-weight:700;cursor:pointer;color:#fff;background:rgba(255,255,255,.08)}'
  +'#milanDpModal button.yes{background:#ef4444;border-color:#ef4444}'
  +'#milanDpModal button:disabled{opacity:.6;cursor:default}'
  +'#milanDpModal .err{color:#fca5a5;font-size:12px;margin-top:10px}';
  document.head.appendChild(s);
}
function token(){try{return localStorage.getItem('milan_token')||'';}catch(e){return '';}}
function closeModal(){var m=document.getElementById('milanDpModal');if(m)m.remove();}
function openModal(){
  if(document.getElementById('milanDpModal'))return;
  var m=document.createElement('div');m.id='milanDpModal';
  m.innerHTML='<div class="box"><h4>Remove your DP?</h4><p>Your profile photo will be deleted from your DWN storage. You can upload a new one anytime.</p><div class="row"><button type="button" class="no">Cancel</button><button type="button" class="yes">Yes, remove</button></div><div class="err"></div></div>';
  document.body.appendChild(m);
  m.addEventListener('click',function(e){if(e.target===m)closeModal();});
  m.querySelector('.no').onclick=closeModal;
  var yes=m.querySelector('.yes'),err=m.querySelector('.err');
  yes.onclick=function(){
    var t=token();
    if(!t){err.textContent='Please sign in again.';return;}
    yes.disabled=true;yes.textContent='Removing...';err.textContent='';
    fetch('/api/profile/avatar',{method:'DELETE',headers:{Authorization:'Bearer '+t,Accept:'application/json'},cache:'no-store'})
    .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json().catch(function(){return {};});})
    .then(function(){
      try{localStorage.removeItem('milanAvatar');}catch(e){}
      window.__milanPersistentAvatar='';
      location.reload();
    })
    .catch(function(e){yes.disabled=false;yes.textContent='Yes, remove';err.textContent='Could not remove DP: '+(e&&e.message||e);});
  };
}
function toggle(){
  var b=document.getElementById(BID),av=document.getElementById('mdpAvatar');
  if(!b||!av)return;
  if(av.querySelector('img'))b.classList.add('show');else b.classList.remove('show');
}
function setup(){
  var av=document.getElementById('mdpAvatar');
  if(!av)return;
  var label=av.closest('.mdp-av')||av.parentElement;
  if(!label)return;
  addCss();
  if(!document.getElementById(BID)){
    var b=document.createElement('button');
    b.type='button';b.id=BID;b.title='Remove profile photo';b.setAttribute('aria-label','Remove profile photo');b.textContent='\u2715';
    b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();openModal();});
    label.appendChild(b);
  }
  if(!av.__dpObs&&window.MutationObserver){
    av.__dpObs=new MutationObserver(toggle);
    av.__dpObs.observe(av,{childList:true,subtree:true,attributes:true});
  }
  toggle();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
setTimeout(setup,1500);setTimeout(setup,4000);
})();
;
/* ---- from app.html <script id=milan-people-connect-js> (was L1052) ---- */
(function () {
  "use strict";

  var list = document.getElementById("peopleConnectList");
  if (!list) return;

  function jwtFrom(value) {
    if (typeof value === "string") {
      var text = value.trim().replace(/^Bearer\s+/i, "");
      if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(text)) return text;
      try { return jwtFrom(JSON.parse(value)); } catch (_) { return ""; }
    }
    if (value && typeof value === "object") {
      var keys = ["token", "accessToken", "access_token", "jwt", "idToken", "id_token"];
      for (var i = 0; i < keys.length; i++) {
        var found = jwtFrom(value[keys[i]]);
        if (found) return found;
      }
    }
    return "";
  }

  function authToken() {
    var direct = [window.milanToken, window.authToken, window.accessToken, window.token];
    for (var i = 0; i < direct.length; i++) {
      var fromWindow = jwtFrom(direct[i]);
      if (fromWindow) return fromWindow;
    }
    var stores = [window.localStorage, window.sessionStorage];
    for (var s = 0; s < stores.length; s++) {
      try {
        for (var j = 0; j < stores[s].length; j++) {
          var fromStore = jwtFrom(stores[s].getItem(stores[s].key(j)));
          if (fromStore) return fromStore;
        }
      } catch (_) {}
    }
    return "";
  }

  function headers(json) {
    var h = {};
    var token = authToken();
    if (token) h.Authorization = "Bearer " + token;
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  function initials(name) {
    return String(name || "M").trim().split(/\s+/).slice(0, 2)
      .map(function (word) { return word.charAt(0); }).join("").toUpperCase() || "M";
  }

  function shortDid(did) {
    did = String(did || "");
    return did.length > 22 ? did.slice(0, 12) + "…" + did.slice(-6) : did;
  }

  function buttonLabel(status) {
    if (status === "friends") return "Following";
    if (status === "sent") return "Requested";
    if (status === "received") return "Follow back";
    return "Follow";
  }

  function canFollow(status) {
    return status === "none" || status === "received";
  }

  function message(text) {
    list.className = "empty";
    list.textContent = text;
  }

  async function follow(person, button) {
    var original = button.textContent;
    button.disabled = true;
    button.textContent = "Sending…";

    try {
      var response = await fetch("/api/connections", {
        method: "POST",
        credentials: "same-origin",
        headers: headers(true),
        body: JSON.stringify({ toDid: person.did })
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok) throw new Error(data.error || "Could not follow this user.");

      person.connectionStatus = data.status === "accepted" ? "friends" : "sent";
      button.textContent = buttonLabel(person.connectionStatus);
      button.disabled = true;
    } catch (error) {
      button.textContent = original;
      button.disabled = false;
      alert(error.message || "Could not follow this user.");
    }
  }

  function render(people) {
    list.className = "milan-people-list";
    var fragment = document.createDocumentFragment();

    people.forEach(function (person) {
      var row = document.createElement("article");
      row.className = "milan-person";

      var avatar = document.createElement("div");
      avatar.className = "milan-person-avatar";
      var fallback = document.createElement("span");
      fallback.textContent = initials(person.name);
      avatar.appendChild(fallback);

      if (person.avatar) {
        var image = document.createElement("img");
        image.src = person.avatar;
        image.alt = (person.name || "User") + " profile photo";
        image.addEventListener("load", function () { fallback.hidden = true; });
        image.addEventListener("error", function () { image.remove(); fallback.hidden = false; });
        avatar.prepend(image);
      }

      var info = document.createElement("div");
      info.className = "milan-person-info";

      var name = document.createElement("span");
      name.className = "milan-person-name";
      name.textContent = person.name || "MILAN user";

      var did = document.createElement("span");
      did.className = "milan-person-did";
      did.title = person.did || "";
      did.textContent = "◈ " + shortDid(person.did);

      var button = document.createElement("button");
      button.type = "button";
      button.className = "milan-follow-btn";
      button.textContent = buttonLabel(person.connectionStatus);
      button.disabled = !canFollow(person.connectionStatus);
      if (!button.disabled) {
        button.addEventListener("click", function () { follow(person, button); });
      }

      info.appendChild(name);
      info.appendChild(did);
      row.appendChild(avatar);
      row.appendChild(info);
      row.appendChild(button);
      fragment.appendChild(row);
    });

    list.replaceChildren(fragment);
  }

  async function loadPeople() {
    message("Loading people…");
    try {
      var response = await fetch("/api/social/people", {
        credentials: "same-origin",
        cache: "no-store",
        headers: headers(false)
      });
      var people = await response.json().catch(function () { return null; });
      if (!response.ok) throw new Error((people && people.error) || "Could not load people.");
      if (!Array.isArray(people) || !people.length) {
        message("No other people to connect with yet.");
        return;
      }
      render(people);
    } catch (error) {
      message(error.message || "Could not load people.");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadPeople, { once: true });
  } else {
    loadPeople();
  }
})();
;
/* ---- from app.html <script id=fab-icon> (was L1238) ---- */
(function(){var G='<svg class="fab-gear" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
function fix(){var b=document.getElementById("milanControlFab");if(!b)return false;if(!b.querySelector("svg.fab-gear")){b.innerHTML=G;b.setAttribute("aria-label","Settings and control center");}return true}
if(!fix()){var mo=new MutationObserver(function(){if(fix())mo.disconnect()});mo.observe(document.documentElement,{childList:true,subtree:true});setTimeout(function(){mo.disconnect()},15000)}})();
;
/* ---- from app.html <script id=mcc-profile-js> (was L1242) ---- */
(function(){
function tok(){try{return localStorage.getItem("milan_token")||""}catch(e){return""}}
function sdid(){try{return localStorage.getItem("milan_did")||""}catch(e){return""}}
var S=null,root=null;
function $(s){return root.querySelector(s)}
function toast(t){var o=document.getElementById("mpe-toast");if(o)o.remove();o=document.createElement("div");o.id="mpe-toast";o.textContent=t;document.body.appendChild(o);setTimeout(function(){o.remove()},2200)}
function copy(t){if(!t){toast("DID not available");return}
 function fb(){var x=document.createElement("textarea");x.value=t;x.style.cssText="position:fixed;opacity:0";document.body.appendChild(x);x.select();try{document.execCommand("copy");toast("DID copied")}catch(e){toast("Could not copy")}x.remove()}
 if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(function(){toast("DID copied")},fb);else fb()}
function msg(t,c){var m=$(".mpe-msg");m.textContent=t||"";m.className="mpe-msg "+(c||"")}
function build(){if(root)return;root=document.createElement("div");root.id="mpe-ov";
 root.innerHTML='<div id="mpe" role="dialog" aria-modal="true" aria-labelledby="mpe-t"><div class="mpe-head"><h2 id="mpe-t">Edit profile</h2><button type="button" class="mpe-x" aria-label="Close">\u00d7</button></div>'
 +'<div class="mpe-id"><div class="mpe-avw"><div class="mpe-av"><img alt="" hidden><span>M</span></div><button type="button" class="mpe-photo" aria-label="Change photo" title="Change photo"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></button></div><div class="mpe-who"><div class="mpe-name">Your profile</div><div class="mpe-didrow"><div class="mpe-did">\u2014</div><button type="button" class="mpe-copy" aria-label="Copy DID" title="Copy DID"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button></div></div></div>'
 +'<label>Display name<input id="mpe-name" maxlength="80" autocomplete="name"></label>'
 +'<label>Username<input id="mpe-user" maxlength="30" placeholder="letters, numbers, . or _" autocapitalize="off" autocomplete="username"></label>'
 +'<label>Bio<textarea id="mpe-bio" maxlength="300" placeholder="A few words about you"></textarea><span class="mpe-count">0 / 300</span></label>'
 +'<label>Website<input id="mpe-web" type="url" inputmode="url" placeholder="https://"></label>'
 +'<div class="mpe-msg" role="status"></div><div class="mpe-actions"><button type="button" class="mpe-cancel">Cancel</button><button type="button" class="mpe-save">Save profile</button></div>'
 +'<a class="mpe-more" href="/settings">More settings \u2192</a></div>';
 document.body.appendChild(root);
 root.addEventListener("click",function(e){if(e.target===root||e.target.closest(".mpe-x,.mpe-cancel"))close()});
 $(".mpe-copy").onclick=function(){copy((S&&S.account&&S.account.did)||sdid())};
 $("#mpe-bio").oninput=function(){$(".mpe-count").textContent=this.value.length+" / 300"};
 $("#mpe-name").oninput=function(){paint()};
 $(".mpe-save").onclick=save;$(".mpe-photo").onclick=function(){var inp=document.querySelector('input[type=file][accept*="image"]');if(inp)inp.click();else toast("Open the menu and tap your photo to change it")};window.addEventListener("milan:avatar",function(){if(root&&root.classList.contains("open"))paint()});
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&root.classList.contains("open"))close()});}
function paint(){var n=$("#mpe-name").value.trim()||"Your profile";$(".mpe-name").textContent=n;$(".mpe-av span").textContent=(n.charAt(0)||"M").toUpperCase();var dd=(S&&S.account&&S.account.did)||sdid(),im=$(".mpe-av img");if(dd&&window.milanAvatarUrl){im.onload=function(){im.hidden=false;$(".mpe-av span").style.display="none"};im.onerror=function(){im.hidden=true;$(".mpe-av span").style.display=""};im.src=window.milanAvatarUrl(dd)}$(".mpe-did").textContent=(S&&S.account&&S.account.did)||sdid()||"\u2014"}
function fill(){var p=(S&&S.profile)||{},a=(S&&S.account)||{};$("#mpe-name").value=p.display_name||"";$("#mpe-user").value=a.username||"";$("#mpe-bio").value=p.bio||"";$("#mpe-web").value=p.website||"";$(".mpe-count").textContent=($("#mpe-bio").value.length)+" / 300";paint()}
function api(method,body){return fetch("/api/settings"+(method==="PUT"?"/account":""),{method:method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+tok()},body:body?JSON.stringify(body):undefined}).then(function(r){var t=r.headers.get("content-type")||"";if(t.indexOf("json")<0)throw new Error("Profile service is not available right now.");return r.json().then(function(d){if(r.status===401)throw new Error("Please log in again.");if(!r.ok)throw new Error(d.error||"Something went wrong.");return d})})}
function open(){build();document.documentElement.classList.add("mpe-lock");root.classList.add("open");S=null;fill();msg("Loading your profile\u2026","info");
 if(!tok()){msg("Please log in to edit your profile.","bad");return}
 api("GET").then(function(d){S=d.settings||null;fill();msg("")}).catch(function(e){msg(e.message,"bad")});
 setTimeout(function(){var i=$("#mpe-name");if(i&&window.innerWidth>620)i.focus()},50)}
function close(){if(!root)return;root.classList.remove("open");document.documentElement.classList.remove("mpe-lock")}
function save(){var b=$(".mpe-save");b.disabled=true;msg("Saving\u2026","info");
 api("PUT",{display_name:$("#mpe-name").value.trim(),username:$("#mpe-user").value.trim(),bio:$("#mpe-bio").value.trim(),website:$("#mpe-web").value.trim(),language:(S&&S.account&&S.account.language)||"en-US"})
 .then(function(){msg("Profile saved.","ok");toast("Profile saved")}).catch(function(e){msg(e.message,"bad")}).finally(function(){b.disabled=false})}
document.addEventListener("click",function(e){var t=e.target.closest&&e.target.closest("#mccProfileBtn,#mccDidBtn");if(!t)return;e.preventDefault();e.stopImmediatePropagation();
 if(t.id==="mccDidBtn"){copy(sdid()||(S&&S.account&&S.account.did)||"");return}
 var ov=document.getElementById("milanControlOverlay");if(ov)ov.classList.remove("open");open()},true);
})();
;
/* ---- from app.html <script id=composer-aud-js> (was L1288) ---- */
(function(){
function find(){var c=document.querySelector(".composer");if(!c)return null;
 var s=c.querySelector("select");if(s)return s;
 var els=c.querySelectorAll("button,div,span,label");for(var i=0;i<els.length;i++){var t=(els[i].textContent||"").trim();if(/^(\S+\s*)?(Public|Friends|Only me)\s*$/.test(t)&&els[i].offsetWidth>120&&!els[i].classList.contains("tool"))return els[i]}return null}
function fix(){var el=find();if(!el)return false;el.classList.add("mc-aud-fix");var p=el.parentElement;if(p&&p.children.length===1&&!p.classList.contains("composer"))p.classList.add("mc-aud-wrap");return true}
if(!fix()){var mo=new MutationObserver(function(){if(fix())mo.disconnect()});mo.observe(document.documentElement,{childList:true,subtree:true});setTimeout(function(){mo.disconnect()},15000)}
})();
;
/* ---- from app.html <script id=app-topbar-fixed-js> (was L1297) ---- */
(function(){
var MQ=matchMedia("(min-width:1001px)"),R=document.documentElement;
function tb(){return document.querySelector(".topbar")}
function upd(){var t=tb();if(!t)return;
 if(!MQ.matches){document.body.classList.remove("mtb-on");R.style.removeProperty("--mtb-h");return}
 document.body.classList.add("mtb-on");R.style.setProperty("--mtb-h",Math.ceil(t.getBoundingClientRect().bottom)+"px")}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",upd);else upd();
addEventListener("load",function(){upd();setTimeout(upd,500)});
addEventListener("resize",upd);
(MQ.addEventListener?MQ.addEventListener("change",upd):MQ.addListener(upd));
var t=tb();if(t&&window.ResizeObserver)new ResizeObserver(upd).observe(t);
})();
;
/* ---- from app.html <script id=app-hide-semhint> (was L1311) ---- */
(function(){
var RX=/Semantic search:\s*try/i;
function kill(){var t=document.querySelector(".topbar");if(!t)return;
 t.querySelectorAll("*").forEach(function(e){if(!RX.test(e.textContent||""))return;
  for(var i=0;i<e.children.length;i++){if(RX.test(e.children[i].textContent||""))return}
  e.style.setProperty("display","none","important")})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",kill);else kill();
addEventListener("load",kill);
var t=document.querySelector(".topbar");
if(t&&window.MutationObserver)new MutationObserver(kill).observe(t,{childList:true,subtree:true});
})();
;
/* ---- from app.html <script id=app-left-pin-js> (was L1325) ---- */
(function(){
var MQ=matchMedia("(min-width:1001px)"),t0=0,first=true,T0=Date.now();
function q(x){return document.querySelector(x)}
function set(e,k,v){e.style.setProperty(k,v,"important")}
function pin(){var r=q("aside.leftRail"),t=q(".topbar");if(!r||!t)return;
 if(!MQ.matches){["position","top","left","bottom","width","height","max-height","overflow-y","overflow-x"].forEach(function(k){r.style.removeProperty(k)});return}
 for(var e=r.parentElement;e&&e!==document.documentElement;e=e.parentElement){var cs=getComputedStyle(e);
  if(cs.transform!=="none"||cs.filter!=="none"||(cs.backdropFilter&&cs.backdropFilter!=="none")||(cs.webkitBackdropFilter&&cs.webkitBackdropFilter!=="none")||cs.perspective!=="none"||/paint|layout|strict|content/.test(cs.contain||"")||/transform|filter|perspective/.test(cs.willChange||"")||cs.contentVisibility==="auto"){
   set(e,"transform","none");set(e,"filter","none");set(e,"backdrop-filter","none");set(e,"-webkit-backdrop-filter","none");set(e,"perspective","none");set(e,"contain","none");set(e,"will-change","auto");set(e,"content-visibility","visible")}}
 var hb=Math.max(0,Math.ceil(t.getBoundingClientRect().bottom));
 set(r,"position","fixed");set(r,"top",hb+"px");set(r,"left","0px");set(r,"bottom","0px");set(r,"width","280px");var rh=Math.max(200,innerHeight-hb)+"px";set(r,"height",rh);set(r,"max-height",rh);set(r,"overflow-y","auto");set(r,"overflow-x","hidden");
 if(Date.now()-T0<6000)r.scrollTop=0}
function later(){clearTimeout(t0);t0=setTimeout(pin,60)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pin);else pin();
addEventListener("load",function(){pin();setTimeout(pin,600);setTimeout(pin,1800);setTimeout(pin,4500)});
addEventListener("resize",later);
(MQ.addEventListener?MQ.addEventListener("change",pin):MQ.addListener(pin));
var t=q(".topbar");if(t&&window.ResizeObserver)new ResizeObserver(later).observe(t);
})();
;
/* ---- from app.html <script id=app-left-nudge-js> (was L1347) ---- */
(function(){
var MQ=matchMedia("(min-width:1001px)"),t0=0;
function nudge(){var r=document.querySelector("aside.leftRail"),t=document.querySelector(".topbar");if(!r||!t)return;
 r.style.removeProperty("padding-top");if(!MQ.matches)return;
 r.scrollTop=0;
 var hb=t.getBoundingClientRect().bottom,top=Infinity;
 r.querySelectorAll("#milanMobileDrawer .mdp,#milanMobileDrawer .mdp-av,#milanMobileDrawer #mdpAvatar").forEach(function(e){var b=e.getBoundingClientRect();if(b.height>0)top=Math.min(top,b.top)});
 if(top===Infinity)return;
 var want=hb+24;if(top<want){var pt=parseFloat(getComputedStyle(r).paddingTop)||0;r.style.setProperty("padding-top",Math.ceil(pt+(want-top))+"px","important")}}
function later(){clearTimeout(t0);t0=setTimeout(nudge,120)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",nudge);else nudge();
addEventListener("load",function(){nudge();setTimeout(nudge,700);setTimeout(nudge,2000);setTimeout(nudge,5000)});
addEventListener("resize",later);
})();
;
/* ---- from app.html <script id=app-shell-js> (was L1365) ---- */
(function(){
var MQ=matchMedia("(min-width:1001px)"),t0=0,K=["overflow","overflow-x","overflow-y","height","max-height","margin-top","margin-bottom","align-items","overscroll-behavior","position","top","align-self","padding-bottom"];
function q(x){return document.querySelector(x)}
function set(e,k,v){if(e)e.style.setProperty(k,v,"important")}
function clr(e){if(e)K.forEach(function(k){e.style.removeProperty(k)})}
if(MQ.matches)document.body.classList.add("app-shell");
function apply(){var H=document.documentElement,B=document.body,L=q("main.layout"),C=q(".centerRail"),R=q("aside.rightRail"),T=q(".topbar");
 if(!MQ.matches){B.classList.remove("app-shell");[H,B,L,C,R].forEach(clr);return}
 B.classList.add("app-shell");
 set(H,"overflow","hidden");set(H,"height","100%");set(B,"overflow","hidden");set(B,"height","100%");
 var top=T?Math.ceil(T.getBoundingClientRect().bottom):64,h=Math.max(300,innerHeight-top-14)+"px";
 set(L,"height",h);set(L,"max-height",h);set(L,"overflow","hidden");set(L,"margin-top","14px");set(L,"margin-bottom","0px");set(L,"align-items","stretch");
 [C,R].forEach(function(e){set(e,"height","100%");set(e,"max-height","100%");set(e,"overflow-y","auto");set(e,"overflow-x","hidden");set(e,"overscroll-behavior","contain");set(e,"position","relative");set(e,"top","auto");set(e,"align-self","stretch");set(e,"padding-bottom","32px")});
 window.scrollTo(0,0)}
function later(){clearTimeout(t0);t0=setTimeout(apply,80)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",apply);else apply();
addEventListener("load",function(){apply();setTimeout(apply,1700);setTimeout(apply,4200);setTimeout(apply,6000)});
addEventListener("resize",later);
(MQ.addEventListener?MQ.addEventListener("change",apply):MQ.addListener(apply));
})();
;
/* ---- from app.html <script> (was L1394) ---- */
document.addEventListener("DOMContentLoaded",()=>{
  const center=document.querySelector(".centerRail") || document.querySelector("main.layout > section") || document.querySelector(".main");
  if(!center || document.getElementById("milanHomeIntro")) return;

  const wrap=document.createElement("div");
  wrap.id="milanHomeIntro";
  wrap.innerHTML=`
    <div class="heroIntro">
      <div>
        <h1>Welcome back to MILAN</h1>
        <p>Your people, your data, your space.</p>
      </div>
    </div>
    <div class="quickStats">
      <div class="quickStat"><div class="k">People</div><div class="v" id="uiPeopleCount">0</div></div>
      <div class="quickStat"><div class="k">Visible posts</div><div class="v" id="uiPostCount">0</div></div>
      <div class="quickStat"><div class="k">Privacy</div><div class="v" id="uiPrivacyScore">—</div></div>
    </div>
  `;

  center.prepend(wrap);

  /* Chameleon omnibox under the welcome card */
  (function () {
    if (document.getElementById("milanOmniHome")) return;
    if (!document.getElementById("milan-omni-css")) {
      var st = document.createElement("style"); st.id = "milan-omni-css";
      st.textContent = "#milanOmniHome{display:flex;align-items:center;gap:8px;margin:10px 0 0;height:46px;padding:0 6px 0 14px;border-radius:24px;background:rgba(255,255,255,.07);border:1px solid rgba(167,139,250,.25);box-sizing:border-box}" +
        "#milanOmniHome:focus-within{border-color:#a78bfa}" +
        "#milanOmniHome svg{flex:none;width:17px;height:17px;color:#9aa6c2}" +
        "#milanOmniHome input{flex:1;min-width:0;height:100%;border:0!important;outline:0!important;background:transparent!important;color:inherit!important;font-size:16px!important;padding:0!important;margin:0!important;box-shadow:none!important}" +
        "#milanOmniHome input::placeholder{color:#9aa6c2}" +
        "html body #milanOmniHome button.mohLink{flex:none!important;height:34px!important;width:auto!important;min-width:0!important;margin:0!important;padding:0 15px!important;border:0!important;border-radius:17px!important;display:flex!important;align-items:center!important;font-size:12.5px!important;font-weight:700!important;color:#fff!important;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#245dff)!important;box-shadow:none!important}" +
        "@media(max-width:780px){html body #milanHomeIntro #milanOmniHome{margin-left:12px!important;margin-right:12px!important}}";
      document.head.appendChild(st);
    }
    var f = document.createElement("form");
    f.id = "milanOmniHome"; f.setAttribute("role", "search"); f.setAttribute("autocomplete", "off");
    f.innerHTML = '<img class="cham-logo" src="/assets/chameleon/chameleon-logo.svg?v=1" alt="" width="26" height="26">' +
      '<input type="text" inputmode="url" enterkeyhint="go" placeholder="Search or type a web address" aria-label="Chameleon address" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      '<button class="mohLink" type="submit" aria-label="Search">Search</button>';
    var hero = wrap.querySelector(".heroIntro");
    if (hero) hero.insertAdjacentElement("afterend", f); else wrap.appendChild(f);
    var inp = f.querySelector("input");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = inp.value.trim(), u = null;
      if (!v) { inp.focus(); return; }
      if (v.charAt(0) === "/") u = location.origin + v;
      else if (/^https?:\/\//i.test(v)) u = v;
      else if (!/\s/.test(v) && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(v)) u = "https://" + v;
      if (!u) u = "https://www.google.com/search?q=" + encodeURIComponent(v);
      var same = false; try { same = new URL(u).origin === location.origin; } catch (x) {}
      if (same) { location.href = "/chameleon?u=" + encodeURIComponent(u); return; }
      inp.value = ""; inp.blur();
      var w = null; try { w = window.open(u, "_blank"); } catch (x) {}
      if (w) { try { w.opener = null; } catch (x) {} } else { location.href = u; }
    });
  })();

  const sync=()=>{
    const p=document.getElementById("peopleCount");
    const posts=document.getElementById("postCount");
    const privacy=document.getElementById("privacyScore");
    const a=document.getElementById("uiPeopleCount");
    const b=document.getElementById("uiPostCount");
    const c=document.getElementById("uiPrivacyScore");
    if(a && p) a.textContent=p.textContent;
    if(b && posts) b.textContent=posts.textContent;
    if(c && privacy) c.textContent=privacy.textContent || "—";
  };

  sync();
  setInterval(function(){ if(!document.hidden) sync(); },5000);
});
;
/* ---- from app.html <script> (was L1436) ---- */
(function(){
  if(window.__milanControlCenterV1) return;
  window.__milanControlCenterV1=true;

  function escLocal(v){
    return String(v??"").replace(/[&<>"']/g,m=>({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[m]));
  }

  function makeUI(){
    if(document.getElementById("milanControlFab")) return;

    const fab=document.createElement("button");
    fab.id="milanControlFab";
    fab.type="button";
    fab.textContent="⚙️ Control Center";

    const overlay=document.createElement("div");
    overlay.id="milanControlOverlay";
    overlay.innerHTML=`
      <section id="milanControlPanel" role="dialog" aria-modal="true" aria-labelledby="mccTitle">
        <div id="milanControlHead">
          <h2 id="mccTitle">MILAN Control Center</h2>
          <button id="milanControlClose" type="button" aria-label="Close">✕</button>
        </div>
        <div id="milanControlBody">
          <div class="mcc-grid">

            <article class="mcc-card">
              <h3>🟢 System Health</h3>
              <div class="mcc-muted">Live application and DWN service health.</div>
              <div class="mcc-status"><span class="mcc-dot" id="mccHealthDot"></span><span id="mccHealthText">Checking…</span></div>
              <div class="mcc-actions">
                <button class="primary" id="mccHealthBtn">Refresh Health</button>
              </div>
            </article>

            <article class="mcc-card">
              <h3>🔄 Data Refresh</h3>
              <div class="mcc-muted">Refresh the current live views using the existing backend APIs.</div>
              <div class="mcc-status"><span class="mcc-dot" id="mccSyncDot"></span><span id="mccSyncText">Ready</span></div>
              <div class="mcc-actions">
                <button class="primary" id="mccSyncBtn">Sync View Now</button>
                <button id="mccRefreshBtn">Refresh Everything</button>
              </div>
            </article>

            <article class="mcc-card">
              <h3>🔐 Privacy & Access</h3>
              <div class="mcc-muted">Manage post visibility and selected-DID access.</div>
              <div class="mcc-actions">
                <button class="primary" id="mccPrivacyBtn">Open Privacy Center</button>
                <button id="mccSavedBtn">Saved Posts</button>
              </div>
            </article>

            <article class="mcc-card">
              <h3>👥 Connections</h3>
              <div class="mcc-muted">People, connection requests and relationship state.</div>
              <div class="mcc-actions">
                <button class="primary" id="mccPeopleBtn">Open People</button>
                <button id="mccRequestsBtn">View Requests</button>
              </div>
            </article>

            <article class="mcc-card wide">
              <h3>🗂️ My Data & Records</h3>
              <div class="mcc-muted">Quick access to your posts and record actions.</div>
              <div class="mcc-actions">
                <button class="primary" id="mccMineBtn">My Posts</button>
                <button id="mccAllBtn">Home Feed</button>
                <button id="mccPublicBtn">Public Feed</button>
              </div>
              <div class="mcc-list" id="mccRecords"></div>
            </article>

            <article class="mcc-card">
              <h3>📊 Account Activity</h3>
              <div class="mcc-list">
                <div class="mcc-row"><span>People</span><span id="mccPeopleCount">0</span></div>
                <div class="mcc-row"><span>Visible posts</span><span id="mccPostCount">0</span></div>
                <div class="mcc-row"><span>Requests</span><span id="mccRequestCount">0</span></div>
                <div class="mcc-row"><span>Unread alerts</span><span id="mccNotifCount">0</span></div>
              </div>
            </article>

            <article class="mcc-card">
              <h3>👤 Profile & Identity</h3>
              <div class="mcc-muted">Profile, DID and identity controls.</div>
              <div class="mcc-actions">
                <button class="primary" id="mccProfileBtn">Edit Profile</button>
                <button id="mccDidBtn">Copy DID</button>
              </div>
            </article>

          </div>
          <div id="mccResult"></div>
        </div>
      </section>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(overlay);

    const close=()=>overlay.classList.remove("open");
    fab.onclick=()=>{overlay.classList.add("open");mccRefresh();};
    document.getElementById("milanControlClose").onclick=close;
    overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});

    document.getElementById("mccHealthBtn").onclick=checkHealth;
    document.getElementById("mccSyncBtn").onclick=syncView;
    document.getElementById("mccRefreshBtn").onclick=refreshEverything;

    document.getElementById("mccPrivacyBtn").onclick=()=>{
      close();
      if(typeof openPrivacyCenter==="function") openPrivacyCenter();
    };
    document.getElementById("mccSavedBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="saved"]');
      if(b)b.click();
    };
    document.getElementById("mccPeopleBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="friends"]');
      if(b)b.click();
      else if(typeof loadPeople==="function")loadPeople();
    };
    document.getElementById("mccRequestsBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="friends"]');
      if(b)b.click();
    };
    document.getElementById("mccMineBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="mine"]');
      if(b)b.click();
    };
    document.getElementById("mccAllBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="all"]');
      if(b)b.click();
    };
    document.getElementById("mccPublicBtn").onclick=()=>{
      close();
      const b=document.querySelector('[data-scope="public"]');
      if(b)b.click();
    };
    document.getElementById("mccProfileBtn").onclick=()=>{
      close();
      if(typeof openProfile==="function")openProfile();
      else document.getElementById("profileBtn")?.click();
    };
    document.getElementById("mccDidBtn").onclick=()=>{
      if(typeof copyText==="function"){
        const did=document.getElementById("myDid")?.textContent||"";
        copyText(did);
        showResult("DID copied.");
      }
    };
  }

  async function checkHealth(){
    const dot=document.getElementById("mccHealthDot");
    const text=document.getElementById("mccHealthText");
    if(!dot||!text)return;
    text.textContent="Checking…";
    dot.className="mcc-dot warn";
    try{
      const r=await fetch("/api/health",{credentials:"same-origin",cache:"no-store"});
      if(!r.ok)throw new Error("HTTP "+r.status);
      const d=await r.json();
      const dwn=d.dwn||{};
      const good=d.ok!==false && dwn.ok!==false && dwn.storageOperational!==false;
      dot.className="mcc-dot "+(good?"":"bad");
      text.textContent=good
        ?"API + DWN healthy"
        :"Health response needs attention";
      showResult(
        "Health: "+(good?"OK":"Attention")+
        " · DWN: "+(dwn.ok===false?"problem":"ok")+
        " · Storage: "+(dwn.storageOperational===false?"problem":"ok")
      );
    }catch(e){
      dot.className="mcc-dot bad";
      text.textContent="Health check failed";
      showResult("Health check error: "+e.message);
    }
  }

  async function syncView(){
    const dot=document.getElementById("mccSyncDot");
    const text=document.getElementById("mccSyncText");
    if(!dot||!text)return;
    dot.className="mcc-dot warn";
    text.textContent="Refreshing…";
    try{
      const tasks=[];
      if(typeof loadFeed==="function")tasks.push(loadFeed());
      if(typeof loadSummary==="function")tasks.push(loadSummary());
      if(typeof loadPeople==="function")tasks.push(loadPeople());
      if(typeof loadNotifications==="function")tasks.push(loadNotifications());
      await Promise.allSettled(tasks);
      dot.className="mcc-dot";
      text.textContent="View refreshed";
      mccUpdate();
      showResult("Live feed, summary, people and notifications refreshed.");
    }catch(e){
      dot.className="mcc-dot bad";
      text.textContent="Refresh failed";
      showResult("Refresh error: "+e.message);
    }
  }

  async function refreshEverything(){
    await checkHealth();
    await syncView();
  }

  function mccUpdate(){
    const map=[
      ["peopleCount","mccPeopleCount"],
      ["postCount","mccPostCount"],
      ["requestCount","mccRequestCount"],
      ["notifCount","mccNotifCount"]
    ];
    map.forEach(([a,b])=>{
      const x=document.getElementById(a),y=document.getElementById(b);
      if(x&&y)y.textContent=x.textContent||"0";
    });

    const records=document.getElementById("mccRecords");
    if(records && Array.isArray(window.currentFeed)){
      const rows=window.currentFeed.slice(0,6);
      records.innerHTML=rows.length
        ?rows.map(r=>`
          <div class="mcc-row">
            <span>${escLocal(r.title||"Untitled record")}</span>
            <span>${escLocal(r.accessMode||"private")}</span>
          </div>
        `).join("")
        :'<div class="mcc-muted">No records loaded in the current feed.</div>';
    }
  }

  function showResult(msg){
    const box=document.getElementById("mccResult");
    if(!box)return;
    box.style.display="block";
    box.textContent=msg;
    clearTimeout(window.__mccResultTimer);
    window.__mccResultTimer=setTimeout(()=>box.style.display="none",5000);
  }

  function mccRefresh(){
    mccUpdate();
    checkHealth();
  }

  document.addEventListener("DOMContentLoaded",makeUI,{once:true});
  setTimeout(makeUI,1500);
  setInterval(()=>{if(document.getElementById("milanControlOverlay")?.classList.contains("open"))mccUpdate()},2000);
})();
;
;
/* ---- milan-feed-speed (perf2): posts far off screen skip rendering ---- */
(function(){
if(!("IntersectionObserver" in window)||!window.CSS||!CSS.supports||!CSS.supports("content-visibility","auto"))return;
var seen=new WeakSet();
var io=new IntersectionObserver(function(es){es.forEach(function(e){var el=e.target;
 if(!el.isConnected){io.unobserve(el);return}
 if(e.isIntersecting){if(el.style.contentVisibility){el.style.removeProperty("content-visibility");el.style.removeProperty("contain-intrinsic-size")}return}
 if(el.style.contentVisibility||el.querySelector("iframe,video,audio")||el.contains(document.activeElement))return;
 var c=getComputedStyle(el),pb=(parseFloat(c.paddingTop)||0)+(parseFloat(c.paddingBottom)||0)+(parseFloat(c.borderTopWidth)||0)+(parseFloat(c.borderBottomWidth)||0),h=Math.round(e.boundingClientRect.height-pb);
 if(h<80)return;
 el.style.setProperty("contain-intrinsic-size","auto "+h+"px");el.style.setProperty("content-visibility","auto")})},{rootMargin:"1500px 0px"});
function scan(){var box=document.getElementById("milanFeedList")||document.getElementById("milanHomeFeed");if(!box)return;
 for(var c=box.firstElementChild;c;c=c.nextElementSibling){if(!seen.has(c)){seen.add(c);io.observe(c)}}}
var t=0;function later(){if(!t)t=setTimeout(function(){t=0;scan()},300)}
function start(){scan();new MutationObserver(later).observe(document.getElementById("milanHomeFeed")||document.body,{childList:true,subtree:true})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
