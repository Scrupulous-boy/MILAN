/* MILAN legal pages: premium layout (rearranges existing content, adds no text to the HTML) */
(function () {
  "use strict";
  var b = document.body;
  if (!b || !b.classList.contains("lp") || b.getAttribute("data-lp")) return;
  b.setAttribute("data-lp", "1");
  var h1 = document.querySelector("h1");
  if (!h1) return;
  var wrap = h1.closest(".wrap") || h1.closest("main") || h1.parentElement;
  var hs = [].slice.call(wrap.querySelectorAll("h2"));
  if (!hs.length) return;
  function top(el) { while (el.parentElement && el.parentElement !== wrap) el = el.parentElement; return el; }
  for (var g = 0; g < 5; g++) { var t = top(hs[0]); if (t !== hs[0] && t.contains(h1)) wrap = t; else break; }
  wrap.classList.add("lp-wrap");
  var first = top(hs[0]);
  var hero = document.createElement("header");
  hero.className = "lp-hero";
  while (wrap.firstChild && wrap.firstChild !== first) hero.appendChild(wrap.firstChild);
  wrap.insertBefore(hero, first);
  [].slice.call(hero.querySelectorAll("nav,ol,ul,div,aside")).forEach(function (el) {
    if (el.closest(".lp-oldtoc") || el.contains(h1)) return;
    var ls = el.querySelectorAll('a[href^="#"]'), lt = 0;
    if (ls.length < 4) return;
    [].forEach.call(ls, function (x) { lt += x.textContent.trim().length; });
    if (lt / Math.max(1, el.textContent.replace(/\s+/g, " ").trim().length) > 0.6) el.classList.add("lp-oldtoc");
  });
  var cand = [].slice.call(hero.querySelectorAll("p,div,section,aside")), tl = null;
  cand.forEach(function (el) { if (/^\s*(In plain words|Short answer|In short|TL;?DR)/i.test(el.textContent)) tl = el; });
  if (!tl) tl = hero.querySelector('[class*="lead"],[class*="intro"],[class*="summary"],[class*="tldr"]');
  if (tl && tl !== h1 && !tl.contains(h1)) tl.classList.add("lp-tldr");
  var words = (wrap.textContent || "").trim().split(/\s+/).length, mins = Math.max(1, Math.round(words / 220));
  var ck = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var clk = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var pills = document.createElement("div");
  pills.className = "lp-pills";
  var lsi = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>';
  function mk(ic, x) { var sp = document.createElement("span"); sp.className = "lp-pill"; sp.innerHTML = ic; sp.appendChild(document.createTextNode(x)); pills.appendChild(sp); }
  var cfg = b.getAttribute("data-lp-pills");
  (cfg === null ? ["No sponsored rankings", "No affiliate links", "Plain language"] : cfg.split("|").filter(Boolean)).forEach(function (x) { mk(ck, x); });
  if (cfg !== null) mk(lsi, hs.length + " sections");
  mk(clk, mins + " min read");
  hero.appendChild(pills);
  var grid = document.createElement("div"); grid.className = "lp-grid";
  var aside = document.createElement("aside"); aside.className = "lp-toc";
  aside.innerHTML = '<p class="lp-toc-t">On this page</p><nav aria-label="On this page"><ol></ol></nav>';
  var ol = aside.querySelector("ol");
  var main = document.createElement("div"); main.className = "lp-main";
  grid.appendChild(aside); grid.appendChild(main);
  wrap.insertBefore(grid, hero.nextSibling);
  var secs = [];
  hs.forEach(function (h, i) {
    var s;
    if (h.parentElement === wrap) {
      s = document.createElement("section");
      wrap.insertBefore(s, h);
      var n = h;
      do { var nx = n.nextSibling; s.appendChild(n); n = nx; }
      while (n && !(n.nodeType === 1 && (n.tagName === "H2" || n.tagName === "FOOTER" || n.classList.contains("foot") || n.querySelector("h2"))));
    } else s = top(h);
    s.classList.add("lp-sec");
    var raw = h.textContent.replace(/\s+/g, " ").trim(), m = raw.match(/^(\d+)[.)]\s*(.+)$/);
    var num = m ? m[1] : String(i + 1), label = m ? m[2] : raw, nn = num.length < 2 ? "0" + num : num;
    var tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), tn = tw.nextNode();
    if (m && tn && /^\s*\d+[.)]\s*/.test(tn.nodeValue)) tn.nodeValue = tn.nodeValue.replace(/^\s*\d+[.)]\s*/, "");
    var badge = document.createElement("span"); badge.className = "lp-n"; badge.textContent = nn;
    h.insertBefore(badge, h.firstChild);
    (function (h, s) {
      var cp = document.createElement("button");
      cp.type = "button"; cp.className = "lp-copy"; cp.setAttribute("aria-label", "Copy link to this section"); cp.title = "Copy link";
      cp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
      cp.addEventListener("click", function (ev) {
        ev.preventDefault();
        var id = h.id || s.id, u = location.origin + location.pathname + "#" + id;
        try { history.replaceState(null, "", "#" + id); } catch (e) {}
        try { if (navigator.clipboard) navigator.clipboard.writeText(u); } catch (e) {}
        cp.classList.add("ok"); setTimeout(function () { cp.classList.remove("ok"); }, 1400);
      });
      h.appendChild(cp);
    })(h, s);
    if (!s.id) s.id = h.id ? "sec-" + h.id : "s" + num;
    main.appendChild(s);
    [].slice.call(s.querySelectorAll("table")).forEach(function (tb) {
      if (tb.parentElement.classList.contains("lp-tbl")) return;
      var w = document.createElement("div"); w.className = "lp-tbl"; w.setAttribute("tabindex", "0");
      tb.parentElement.insertBefore(w, tb); w.appendChild(tb);
    });
    if (/contact/i.test(label)) s.classList.add("lp-cta");
    var li = document.createElement("li"), a = document.createElement("a"), sp = document.createElement("span");
    a.href = "#" + s.id; sp.textContent = nn; a.appendChild(sp); a.appendChild(document.createTextNode(label));
    li.appendChild(a); ol.appendChild(li);
    secs.push([s, a]);
  });
  var here = location.pathname.replace(/\.html$/, "").replace(/\/+$/, "");
  var mode = b.getAttribute("data-lp-more") || "legal";
  var docs = mode === "none" ? [] : mode === "guides" ?
    [["/best-social-media-apps", "Best Social Media Apps 2026", "An honest privacy comparison"], ["/decentralized-social-media", "Decentralized Social Media", "Web5 and user-owned data"], ["/private-social-network", "Private Social Network", "A social app with no ads"], ["/social-media-privacy", "Social Media Privacy", "Who really owns your data"]] :
    [["/privacy", "Privacy Policy", "How we handle your data"], ["/terms", "Terms of Use", "The rules for using MILAN"], ["/disclaimer", "Disclaimer", "How to read our guides"], ["/cookie-policy", "Cookie Policy", "What we store on your device"]];
  var more = document.createElement("nav"); more.className = "lp-more"; more.setAttribute("aria-label", mode === "guides" ? "More guides" : "More legal pages");
  var mt = document.createElement("p"); mt.className = "lp-toc-t"; mt.textContent = mode === "guides" ? "More MILAN guides" : "More from MILAN Legal"; more.appendChild(mt);
  var mg = document.createElement("div"); mg.className = "lp-more-g"; more.appendChild(mg);
  docs.forEach(function (d) {
    if (d[0] === here) return;
    var a = document.createElement("a"); a.href = d[0];
    a.innerHTML = '<b></b><span></span><i aria-hidden="true">&rarr;</i>';
    a.children[0].textContent = d[1]; a.children[1].textContent = d[2];
    mg.appendChild(a);
  });
  if (mg.children.length) main.appendChild(more);
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) document.documentElement.style.scrollBehavior = "smooth";
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        secs.forEach(function (p) {
          var on = p[0] === e.target;
          p[1].classList.toggle("on", on);
          if (on) p[1].setAttribute("aria-current", "true"); else p[1].removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    secs.forEach(function (p) { spy.observe(p[0]); });
    if (!reduce) {
      b.classList.add("lp-anim");
      var rv = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("lp-in"); rv.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });
      secs.forEach(function (p) { rv.observe(p[0]); });
    }
  }
  var bar = document.createElement("div"); bar.className = "lp-prog"; bar.setAttribute("aria-hidden", "true"); b.appendChild(bar);
  var tick = false;
  function upd() { tick = false; var d = document.documentElement, mx = d.scrollHeight - d.clientHeight; bar.style.transform = "scaleX(" + (mx > 0 ? Math.min(1, (window.scrollY || d.scrollTop) / mx) : 0) + ")"; }
  addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener("resize", upd, { passive: true });
  upd();
})();
