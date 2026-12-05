/* MILAN rich composer: Smart Caption, Style Filter, chip icons, micro-interactions */
(function () {
  'use strict';
  if (window.__milanComposerRich) return;
  window.__milanComposerRich = true;
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p || 12); } catch (e) {} }
  function ic(p, s) { s = s || 16; return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var I = {
    caption: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
    style: '<path d="M12 2.5c-5.2 0-9.5 4.2-9.5 9.5s4.3 9.5 9.5 9.5c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1-.3-.3-.4-.7-.4-1 0-.9.7-1.5 1.5-1.5h1.8c3.2 0 5.8-2.6 5.8-5.8 0-4.6-4.3-8.2-9.8-8.2z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="8" r="1"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    play: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.5v5l4.5-2.5z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'
  };

  var CSS = [
    'html.mr-lock body{overflow:hidden!important}',
    'html body .milan-ai-chip{display:inline-flex!important;align-items:center;gap:7px;padding:8px 13px!important;border-radius:999px!important;border:1px solid rgba(139,92,246,.24)!important;background:rgba(139,92,246,.07)!important;color:inherit!important;font-weight:600!important;font-size:12.5px!important;letter-spacing:.01em;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,background .2s ease,border-color .2s ease,box-shadow .2s ease}',
    'html body .milan-ai-chip svg{color:#a78bfa;flex:none}',
    'html body .milan-ai-chip:hover{background:rgba(139,92,246,.14)!important;border-color:rgba(139,92,246,.5)!important;box-shadow:0 6px 18px -8px rgba(139,92,246,.6)}',
    'html body .milan-ai-chip:active{transform:scale(.96)}',
    '.mr-overlay{position:fixed;inset:0;z-index:2147483500;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(5,8,22,0);transition:background .22s ease}',
    '.mr-overlay.mr-in{background:rgba(5,8,22,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}',
    '.mr-sheet{width:min(520px,100%);max-height:min(88vh,780px);display:flex;flex-direction:column;background:linear-gradient(180deg,#151a34,#0d1226);color:#e9e7ff;border:1px solid rgba(139,92,246,.24);border-radius:24px;box-shadow:0 40px 90px -30px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.04);opacity:0;transform:translateY(14px) scale(.98);transition:opacity .22s ease,transform .28s cubic-bezier(.2,.8,.2,1);overflow:hidden;font-family:inherit;text-align:left}',
    '.mr-in .mr-sheet{opacity:1;transform:none}',
    '.mr-grab{display:none}',
    '.mr-head{display:flex;align-items:center;gap:12px;padding:18px 18px 10px}',
    '.mr-badge{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#8b5cf6,#d946ef);box-shadow:0 10px 24px -10px rgba(217,70,239,.8);flex:none}',
    '.mr-titles{flex:1;min-width:0}',
    '.mr-titles h3{margin:0;font-size:16px;font-weight:700;letter-spacing:-.01em;color:#fff}',
    '.mr-titles p{margin:2px 0 0;font-size:12.5px;color:#9aa3c7}',
    '.mr-x{width:34px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04);color:#c9cdea;display:grid;place-items:center;cursor:pointer;flex:none}',
    '.mr-x:hover{background:rgba(255,255,255,.09)}',
    '.mr-body{padding:6px 18px 20px;overflow-y:auto;overscroll-behavior:contain}',
    '.mr-label{display:block;font-size:12px;font-weight:600;color:#b9bfe0;letter-spacing:.02em;margin:12px 0 7px}',
    '.mr-row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.mr-meta{font-size:11.5px;color:#8189ad;font-variant-numeric:tabular-nums}',
    '.mr-input{display:block;width:100%;box-sizing:border-box;resize:vertical;min-height:84px;padding:12px 14px;border-radius:14px;border:1px solid rgba(148,163,196,.18);background:rgba(255,255,255,.035);color:#f1efff;font:inherit;font-size:14px;line-height:1.5;outline:none;transition:border-color .18s,box-shadow .18s}',
    '.mr-input:focus{border-color:rgba(139,92,246,.6);box-shadow:0 0 0 4px rgba(139,92,246,.15)}',
    '.mr-input::placeholder{color:#6f78a0}',
    '.mr-shake{animation:mrShake .4s}',
    '.mr-chips{display:flex;flex-wrap:wrap;gap:8px}',
    '.mr-chip{padding:7px 13px;border-radius:999px;border:1px solid rgba(148,163,196,.18);background:rgba(255,255,255,.03);color:#cfd3ee;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s,transform .12s}',
    '.mr-chip:hover{border-color:rgba(139,92,246,.5)}',
    '.mr-chip.is-on{background:linear-gradient(135deg,rgba(139,92,246,.38),rgba(217,70,239,.26));border-color:rgba(167,139,250,.75);color:#fff;box-shadow:0 6px 16px -8px rgba(139,92,246,.9)}',
    '.mr-chip:active{transform:scale(.95)}',
    '.mr-switch{position:relative;display:flex;align-items:center;gap:10px;margin:14px 0 2px;font-size:13px;color:#cfd3ee;cursor:pointer;-webkit-user-select:none;user-select:none}',
    '.mr-switch input{position:absolute;opacity:0;width:1px;height:1px}',
    '.mr-track{width:38px;height:22px;border-radius:999px;background:rgba(148,163,196,.25);position:relative;transition:background .2s;flex:none}',
    '.mr-thumb{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:transform .2s cubic-bezier(.2,.8,.2,1)}',
    '.mr-switch input:checked+.mr-track{background:linear-gradient(135deg,#8b5cf6,#d946ef)}',
    '.mr-switch input:checked+.mr-track .mr-thumb{transform:translateX(16px)}',
    '.mr-switch input:focus-visible+.mr-track{outline:2px solid #a78bfa;outline-offset:2px}',
    '.mr-cta{margin-top:16px;width:100%;display:flex;align-items:center;justify-content:center;gap:9px;padding:13px 16px;border:0;border-radius:14px;cursor:pointer;color:#fff;font:inherit;font-size:14.5px;font-weight:700;letter-spacing:.01em;background:linear-gradient(135deg,#7c3aed,#c026d3);box-shadow:0 14px 30px -14px rgba(192,38,211,.9);position:relative;overflow:hidden;transition:transform .15s ease,filter .2s}',
    '.mr-cta:hover{filter:brightness(1.08)}',
    '.mr-cta:active{transform:scale(.98)}',
    '.mr-cta[disabled]{cursor:default;filter:saturate(.75) brightness(.92)}',
    '.mr-cta.is-loading::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.24) 50%,transparent 80%);transform:translateX(-100%);animation:mrSweep 1.1s infinite}',
    '.mr-results{margin-top:14px;display:grid;gap:10px}',
    '.mr-cap{padding:14px;border-radius:16px;border:1px solid rgba(139,92,246,.22);background:linear-gradient(180deg,rgba(139,92,246,.1),rgba(139,92,246,.03));opacity:0;transform:translateY(8px);animation:mrUp .35s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--d,0) * 90ms);cursor:pointer;outline:none;transition:border-color .2s,box-shadow .2s}',
    '.mr-cap:hover,.mr-cap:focus-visible{border-color:rgba(167,139,250,.6);box-shadow:0 12px 30px -16px rgba(139,92,246,.85)}',
    '.mr-cap-text{margin:0 0 10px;font-size:14px;line-height:1.55;color:#f3f1ff;white-space:pre-wrap;min-height:1.55em}',
    '.mr-cap-foot{display:flex;align-items:center;gap:8px}',
    '.mr-cap-n{font-size:10.5px;font-weight:800;color:#a78bfa;letter-spacing:.08em}',
    '.mr-cap-len{font-size:11px;color:#7f87ab;margin-right:auto}',
    '.mr-mini,.mr-use{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;transition:filter .15s,background .15s}',
    '.mr-mini{border:1px solid rgba(148,163,196,.22);background:transparent;color:#cfd3ee}',
    '.mr-mini:hover{background:rgba(255,255,255,.06)}',
    '.mr-use{border:0;background:#fff;color:#1b1340}',
    '.mr-use:hover{filter:brightness(.94)}',
    '.mr-skel{height:86px;border-radius:16px;background:linear-gradient(100deg,rgba(255,255,255,.04) 30%,rgba(255,255,255,.1) 50%,rgba(255,255,255,.04) 70%);background-size:300% 100%;animation:mrShimmer 1.3s infinite linear}',
    '.mr-err{padding:14px;border-radius:14px;border:1px solid rgba(248,113,113,.3);background:rgba(248,113,113,.07);color:#fecaca;font-size:13px}',
    '.mr-caret::after{content:"";display:inline-block;width:2px;height:1em;background:#a78bfa;margin-left:2px;vertical-align:-2px;animation:mrBlink .8s steps(1) infinite}',
    '.mr-stage{position:relative;border-radius:18px;overflow:hidden;background:#05070f;aspect-ratio:4/3;display:grid;place-items:center;-webkit-user-select:none;user-select:none;touch-action:none;cursor:pointer;-webkit-touch-callout:none}',
    '.mr-stage img,.mr-stage video{width:100%;height:100%;object-fit:contain;transition:filter .25s ease;pointer-events:none;display:block}',
    '.mr-tag{position:absolute;left:12px;top:12px;padding:5px 10px;border-radius:999px;background:rgba(5,8,22,.62);color:#fff;font-size:11.5px;font-weight:700;letter-spacing:.02em}',
    '.mr-hold{position:absolute;right:12px;bottom:12px;padding:5px 10px;border-radius:999px;background:rgba(5,8,22,.55);color:#d8dbf3;font-size:11px}',
    '.mr-strip{display:flex;gap:10px;overflow-x:auto;padding:14px 2px 6px;scroll-snap-type:x mandatory;scrollbar-width:none}',
    '.mr-strip::-webkit-scrollbar{display:none}',
    '.mr-fx{flex:none;width:76px;scroll-snap-align:center;background:none;border:0;padding:0;color:#cfd3ee;font:inherit;cursor:pointer;text-align:center}',
    '.mr-fx-img{display:block;width:76px;height:76px;border-radius:16px;overflow:hidden;border:2px solid transparent;background:#0b0f22;transition:border-color .18s,transform .18s,box-shadow .18s}',
    '.mr-fx-img img{width:100%;height:100%;object-fit:cover;display:block}',
    '.mr-fx-sw{display:block;width:100%;height:100%;background:linear-gradient(135deg,#fb923c,#8b5cf6 50%,#22d3ee)}',
    '.mr-fx-name{display:block;margin-top:6px;font-size:11.5px;font-weight:600}',
    '.mr-fx.is-on .mr-fx-img{border-color:#a78bfa;transform:translateY(-2px);box-shadow:0 10px 22px -12px rgba(139,92,246,.9)}',
    '.mr-fx.is-on .mr-fx-name{color:#fff}',
    '.mr-fx:active .mr-fx-img{transform:scale(.95)}',
    '.mr-range{width:100%;accent-color:#8b5cf6;margin:2px 0}',
    '.mr-fine{margin:10px 0 0;font-size:11.5px;color:#8189ad;text-align:center}',
    '.mr-empty{text-align:center;padding:22px 8px 4px;color:#a78bfa}',
    '.mr-empty p{color:#aab1d4;font-size:13.5px;margin:10px 0 0}',
    '.mr-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px);opacity:0;z-index:2147483646;padding:11px 18px;border-radius:999px;background:rgba(17,20,40,.94);color:#fff;font-size:13.5px;font-weight:600;border:1px solid rgba(139,92,246,.38);box-shadow:0 16px 40px -16px rgba(0,0,0,.7);transition:opacity .22s,transform .26s cubic-bezier(.2,.8,.2,1);pointer-events:none;max-width:calc(100vw - 32px)}',
    '.mr-toast.mr-in{opacity:1;transform:translate(-50%,0)}',
    '.mr-pop{animation:mrPop .42s cubic-bezier(.2,.8,.2,1)}',
    '@keyframes mrPop{0%{transform:scale(1)}35%{transform:scale(1.22)}70%{transform:scale(.94)}100%{transform:scale(1)}}',
    '@keyframes mrUp{to{opacity:1;transform:none}}',
    '@keyframes mrShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}',
    '@keyframes mrSweep{to{transform:translateX(100%)}}',
    '@keyframes mrBlink{50%{opacity:0}}',
    '@keyframes mrShake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}',
    '@media (max-width:640px){.mr-overlay{align-items:flex-end;padding:0}.mr-sheet{width:100%;max-height:92vh;border-radius:24px 24px 0 0;transform:translateY(100%);padding-bottom:env(safe-area-inset-bottom,0px)}.mr-in .mr-sheet{transform:none}.mr-grab{display:block;width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,.2);margin:10px auto 0}.mr-head{padding-top:10px}}',
    '@media (prefers-reduced-motion:reduce){.mr-sheet,.mr-overlay,.mr-toast,.mr-cap,.mr-pop,.mr-skel,.mr-shake{transition:none!important;animation:none!important}.mr-cap{opacity:1;transform:none}}'
    ,'html body #mcFeed .mc-ph{display:flex!important;align-items:center!important;gap:10px!important;overflow:visible!important}',
    'html body #mcFeed .mc-ph .mc-del{display:inline-flex!important;visibility:visible!important;opacity:1!important;position:relative!important;inset:auto!important;transform:none!important;clip-path:none!important;flex:none!important;margin-left:auto!important;align-items:center!important;justify-content:center!important;gap:6px!important;width:auto!important;min-width:36px!important;height:36px!important;min-height:36px!important;max-width:none!important;padding:0 10px!important;border-radius:12px!important;border:1px solid rgba(148,163,196,.2)!important;background:rgba(255,255,255,.04)!important;color:#c9cdea!important;font-size:12.5px!important;font-weight:600!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important;z-index:2!important;transition:background .18s ease,border-color .18s ease,color .18s ease,transform .12s ease!important}',
    'html body #mcFeed .mc-ph .mc-del:hover{background:rgba(239,68,68,.12)!important;border-color:rgba(239,68,68,.45)!important;color:#fca5a5!important}',
    'html body #mcFeed .mc-ph .mc-del:active{transform:scale(.95)!important}',
    'html body #mcFeed .mc-ph .mc-del.is-armed{background:linear-gradient(135deg,#ef4444,#be123c)!important;border-color:transparent!important;color:#fff!important;box-shadow:0 8px 20px -10px rgba(239,68,68,.9)!important;animation:mrPop .35s cubic-bezier(.2,.8,.2,1)}',
    'html body #mcFeed .mc-ph .mc-del svg{flex:none}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'milan-composer-rich-css'; st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);

  function say(msg) {
    $$('.mr-toast').forEach(function (t) { t.remove(); });
    var t = document.createElement('div'); t.className = 'mr-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('mr-in'); });
    setTimeout(function () { t.classList.remove('mr-in'); setTimeout(function () { t.remove(); }, 320); }, 2300);
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove();
    return Promise.resolve();
  }

  function sheet(title, sub, icon) {
    $$('.mr-overlay').forEach(function (o) { o.remove(); });
    var ov = document.createElement('div'); ov.className = 'mr-overlay';
    ov.innerHTML = '<div class="mr-sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="mr-grab"></div><header class="mr-head"><span class="mr-badge">' + ic(icon, 18) + '</span><div class="mr-titles"><h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p></div><button class="mr-x" type="button" aria-label="Close">' + ic(I.x, 18) + '</button></header><div class="mr-body"></div></div>';
    document.body.appendChild(ov);
    document.documentElement.classList.add('mr-lock');
    var closed = false;
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() {
      if (closed) return; closed = true;
      ov.classList.remove('mr-in');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () {
        ov.remove();
        if (!$('.mr-overlay')) document.documentElement.classList.remove('mr-lock');
        if (ov._onClose) try { ov._onClose(); } catch (e) {}
      }, RM ? 0 : 230);
    }
    document.addEventListener('keydown', onKey);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    $('.mr-x', ov).onclick = close;
    requestAnimationFrame(function () { ov.classList.add('mr-in'); });
    return { ov: ov, body: $('.mr-body', ov), close: close };
  }

  function visible(el) { return !!(el && el.getClientRects().length); }
  function postBox() {
    var c = $$('#postText, .composer textarea, .composer [contenteditable="true"]');
    for (var i = 0; i < c.length; i++) if (visible(c[i]) && !c[i].closest('.mr-overlay')) return c[i];
    return c[0] || null;
  }
  function useCaption(text) {
    var pb = postBox();
    if (!pb) { copy(text); say('Caption copied'); return false; }
    if ('value' in pb) pb.value = text; else pb.textContent = text;
    pb.dispatchEvent(new Event('input', { bubbles: true }));
    try { pb.focus(); if (pb.setSelectionRange) pb.setSelectionRange(text.length, text.length); } catch (e) {}
    return true;
  }
  function normalize(c) {
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = c.split(/\n+/); } }
    if (!Array.isArray(c)) c = [];
    return c.map(function (x) {
      var s = (x && typeof x === 'object') ? (x.caption || x.text || '') : x;
      return String(s == null ? '' : s).replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').replace(/^["\u201c]+|["\u201d]+$/g, '').trim();
    }).filter(Boolean).slice(0, 3);
  }
  function typeInto(el, text, delay) {
    if (RM) { el.textContent = text; return; }
    el.classList.add('mr-caret');
    var i = 0, step = Math.max(1, Math.round(text.length / 80));
    setTimeout(function tick() {
      i = Math.min(text.length, i + step); el.textContent = text.slice(0, i);
      if (i < text.length) setTimeout(tick, 16); else el.classList.remove('mr-caret');
    }, delay);
  }

  var TONES = ['Casual', 'Professional', 'Friendly', 'Fun', 'Poetic', 'Inspiring', 'Witty'];
  var capPref = { tone: 'Casual', hashtags: true };
  function smartCaption() {
    var s = sheet('Smart Caption', 'Fortloom writes three captions for your post', I.caption);
    var pb = postBox(); var seed = pb ? String(('value' in pb ? pb.value : pb.textContent) || '').trim() : '';
    s.body.innerHTML =
      '<label class="mr-label" for="mrIdea">What is your post about?</label>' +
      '<textarea id="mrIdea" class="mr-input" rows="3" maxlength="600" placeholder="A weekend trip to the hills with old friends">' + esc(seed) + '</textarea>' +
      '<div class="mr-row"><span class="mr-label">Tone</span><span class="mr-meta" id="mrCount"></span></div>' +
      '<div class="mr-chips" id="mrTones">' + TONES.map(function (t) { return '<button type="button" class="mr-chip' + (t === capPref.tone ? ' is-on' : '') + '" data-t="' + t + '" aria-pressed="' + (t === capPref.tone) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<label class="mr-switch"><input type="checkbox" id="mrTags"' + (capPref.hashtags ? ' checked' : '') + '><span class="mr-track"><span class="mr-thumb"></span></span><span>Add hashtags</span></label>' +
      '<button type="button" class="mr-cta" id="mrGen">' + ic(I.caption, 17) + '<span>Generate captions</span></button>' +
      '<div class="mr-results" id="mrRes" aria-live="polite"></div>';
    var idea = $('#mrIdea', s.body), res = $('#mrRes', s.body), btn = $('#mrGen', s.body), busy = false, caps = [];
    function count() { $('#mrCount', s.body).textContent = idea.value.length + ' / 600'; }
    count(); idea.addEventListener('input', count);
    setTimeout(function () { try { idea.focus(); idea.setSelectionRange(idea.value.length, idea.value.length); } catch (e) {} }, RM ? 0 : 260);
    $('#mrTones', s.body).addEventListener('click', function (e) {
      var b = e.target.closest('.mr-chip'); if (!b) return;
      capPref.tone = b.getAttribute('data-t');
      $$('.mr-chip', s.body).forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
      buzz(8);
    });
    idea.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); generate(); } });
    btn.addEventListener('click', generate);
    function render() {
      res.innerHTML = caps.map(function (c, i) {
        return '<div class="mr-cap" style="--d:' + i + '" data-i="' + i + '" tabindex="0" role="button" aria-label="Use option ' + (i + 1) + '"><p class="mr-cap-text"></p><div class="mr-cap-foot"><span class="mr-cap-n">OPTION ' + (i + 1) + '</span><span class="mr-cap-len">' + c.length + ' characters</span><button type="button" class="mr-mini" data-act="copy">' + ic(I.copy, 13) + 'Copy</button><button type="button" class="mr-use" data-act="use">' + ic(I.check, 13) + 'Use</button></div></div>';
      }).join('');
      $$('.mr-cap-text', res).forEach(function (p, i) { typeInto(p, caps[i], i * 260 + 120); });
    }
    function pick(i, act) {
      var text = caps[i]; if (!text) return;
      if (act === 'copy') { copy(text).then(function () { say('Caption copied'); }); buzz(8); return; }
      var ok = useCaption(text); s.close(); if (ok) say('Caption added to your post'); buzz(15);
    }
    res.addEventListener('click', function (e) {
      var card = e.target.closest('.mr-cap'); if (!card) return;
      var a = e.target.closest('[data-act]');
      pick(+card.getAttribute('data-i'), a ? a.getAttribute('data-act') : 'use');
    });
    res.addEventListener('keydown', function (e) {
      var card = e.target.closest('.mr-cap');
      if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+card.getAttribute('data-i'), 'use'); }
    });
    function generate() {
      var text = idea.value.trim();
      if (!text) { idea.classList.remove('mr-shake'); void idea.offsetWidth; idea.classList.add('mr-shake'); idea.focus(); buzz(30); return; }
      if (busy) return; busy = true;
      capPref.hashtags = $('#mrTags', s.body).checked;
      btn.disabled = true; btn.classList.add('is-loading'); btn.lastElementChild.textContent = 'Fortloom is writing';
      res.innerHTML = '<div class="mr-skel"></div><div class="mr-skel"></div><div class="mr-skel"></div>';
      var ctl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
      fetch('/api/ai/caption', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: text, tone: capPref.tone.toLowerCase(), hashtags: capPref.hashtags }), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.success) throw new Error((d && d.error) || 'Could not write captions');
          caps = normalize(d.captions);
          if (!caps.length) throw new Error('No captions came back. Please try again.');
          window._aiCaps = caps; render(); buzz(10);
        })
        .catch(function (err) {
          res.innerHTML = '<div class="mr-err">' + esc(err && err.name === 'AbortError' ? 'Fortloom took too long. Please try again.' : ((err && err.message) || 'Something went wrong. Please try again.')) + '</div>';
        })
        .then(function () {
          clearTimeout(to); busy = false; btn.disabled = false; btn.classList.remove('is-loading');
          btn.lastElementChild.textContent = caps.length ? 'Generate again' : 'Generate captions';
        });
    }
  }

  var media = { input: null, original: null, applied: 'none', amt: 100, baking: false };
  function track(e) {
    var t = e.target;
    if (media.baking || !t || t.type !== 'file') return;
    if (t.files && t.files.length === 1) { media.input = t; media.original = t.files[0]; media.applied = 'none'; media.amt = 100; }
    else { media.input = null; media.original = null; }
  }
  document.addEventListener('change', track, true);
  var origClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === 'file' && !this.__mrTracked) { this.__mrTracked = 1; this.addEventListener('change', track, true); }
    return origClick.apply(this, arguments);
  };
  if (HTMLInputElement.prototype.showPicker) {
    var origPicker = HTMLInputElement.prototype.showPicker;
    HTMLInputElement.prototype.showPicker = function () {
      if (this.type === 'file' && !this.__mrTracked) { this.__mrTracked = 1; this.addEventListener('change', track, true); }
      return origPicker.apply(this, arguments);
    };
  }
  function setFile(input, file) {
    var dt = new DataTransfer(); dt.items.add(file);
    media.baking = true;
    try { input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); }
    finally { media.baking = false; }
  }
  var CANVAS_FILTER = (function () { try { var g = document.createElement('canvas').getContext('2d'); if (!g || !('filter' in g)) return false; g.filter = 'blur(1px)'; return g.filter === 'blur(1px)'; } catch (e) { return false; } })();
  function viaImg(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { res(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1500); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('decode')); };
      im.src = u;
    });
  }
  function loadImg(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return viaImg(file); });
    return viaImg(file);
  }
  function dims(img) { return [img.naturalWidth || img.width, img.naturalHeight || img.height]; }
  function bake(file, css) {
    return loadImg(file).then(function (img) {
      var d = dims(img), M = (navigator.deviceMemory && navigator.deviceMemory <= 4) ? 2560 : 4096;
      var r = Math.min(1, M / Math.max(d[0], d[1]));
      var c = document.createElement('canvas'); c.width = Math.round(d[0] * r); c.height = Math.round(d[1] * r);
      var g = c.getContext('2d'); g.filter = css; g.drawImage(img, 0, 0, c.width, c.height);
      if (img.close) try { img.close(); } catch (e) {}
      var type = /^image\/(png|webp)$/.test(file.type) ? file.type : 'image/jpeg';
      return new Promise(function (res, rej) {
        c.toBlob(function (b) {
          if (!b) return rej(new Error('encode'));
          var name = file.name || 'photo.jpg';
          if (type === 'image/jpeg' && !/\.jpe?g$/i.test(name)) name = name.replace(/\.[^.]+$/, '') + '.jpg';
          res(new File([b], name, { type: type, lastModified: Date.now() }));
        }, type, type === 'image/png' ? undefined : 0.92);
      });
    });
  }
  function makeThumb(obj, fallback) {
    return new Promise(function (res) {
      var isVid = !!(obj && obj.tagName === 'VIDEO');
      try {
        var S = 180, c = document.createElement('canvas'); c.width = S; c.height = S;
        var draw = function (img, w, h) { var k = Math.max(S / w, S / h); c.getContext('2d').drawImage(img, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k); res(c.toDataURL('image/jpeg', 0.82)); };
        if (isVid) { if (obj.videoWidth) draw(obj, obj.videoWidth, obj.videoHeight); else res(null); return; }
        if (obj) { loadImg(obj).then(function (b) { var d = dims(b); draw(b, d[0], d[1]); if (b.close) try { b.close(); } catch (e) {} }).catch(function () { res(fallback || null); }); return; }
        res(fallback || null);
      } catch (e) { res(isVid ? null : (fallback || null)); }
    });
  }
  var ID = { saturate: 1, contrast: 1, brightness: 1, sepia: 0, grayscale: 0, 'hue-rotate': 0, blur: 0, invert: 0, opacity: 1 };
  function scale(css, k) {
    if (!css || css === 'none') return 'none';
    if (k >= 0.999) return css;
    return css.replace(/([a-z-]+)\(\s*(-?[\d.]+)(deg|px|%)?\s*\)/g, function (m, fn, v, u) {
      if (!(fn in ID)) return m;
      var n = ID[fn] + (parseFloat(v) - ID[fn]) * k;
      return fn + '(' + (Math.round(n * 1000) / 1000) + (u || '') + ')';
    });
  }
  var BASE_FX = [
    { id: 'none', label: 'None', css: 'none' }, { id: 'vivid', label: 'Vivid', css: 'saturate(1.6) contrast(1.1)' },
    { id: 'warm', label: 'Warm', css: 'sepia(0.35) saturate(1.3)' }, { id: 'cool', label: 'Cool', css: 'hue-rotate(-12deg) saturate(1.1) brightness(1.04)' },
    { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.1)' }, { id: 'vintage', label: 'Vintage', css: 'sepia(0.6) contrast(0.9) brightness(1.05)' },
    { id: 'dreamy', label: 'Dreamy', css: 'blur(0.6px) brightness(1.1) saturate(1.2)' }, { id: 'drama', label: 'Drama', css: 'contrast(1.4) brightness(0.9)' }
  ];
  var EXTRA_FX = [
    { id: 'golden', label: 'Golden', css: 'sepia(0.25) saturate(1.4) brightness(1.05)' }, { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.35) brightness(0.9)' },
    { id: 'fade', label: 'Fade', css: 'contrast(0.85) brightness(1.1) saturate(0.8)' }, { id: 'lush', label: 'Lush', css: 'saturate(1.35) hue-rotate(-8deg) contrast(1.05)' }
  ];
  var FIX_CSS = { cool: 'hue-rotate(-12deg) saturate(1.1) brightness(1.04)' };
  var fxCache = null;
  function getFilters() {
    if (fxCache) return Promise.resolve(fxCache);
    return fetch('/api/ai/style-filters', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (d) { return (d && d.success && Array.isArray(d.filters) && d.filters.length) ? d.filters : BASE_FX; })
      .catch(function () { return BASE_FX; })
      .then(function (list) {
        var seen = {}, out = [];
        list.concat(EXTRA_FX).forEach(function (f) {
          if (!f || !f.id || seen[f.id]) return; seen[f.id] = 1;
          var label = String(f.label || f.id).replace(/^[^A-Za-z0-9]+/, '').trim() || String(f.id);
          out.push({ id: String(f.id), label: label, css: FIX_CSS[f.id] || String(f.css || 'none') });
        });
        fxCache = out; return out;
      });
  }
  var PREVIEW_SEL = '.preview-media img, .preview-media video, .composer img, .composer video';
  function previewEl() {
    var els = $$(PREVIEW_SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest('.mr-overlay, .mc-yt, .mc-yts, [class*="avatar"], [id*="vatar"]') || /avatar/i.test(String(el.className) + ' ' + el.id)) continue;
      var b = el.getBoundingClientRect(); if (b.width >= 60 && b.height >= 40) return el;
    }
    return null;
  }
  function cssOnPreview(id, css) {
    $$(PREVIEW_SEL).forEach(function (el) { if (!el.closest('.mr-overlay')) el.style.filter = css === 'none' ? '' : css; });
    window._mFilter = { id: id, css: css };
  }
  function styleFilter() {
    var pv = previewEl();
    var s = sheet('Style Filter', 'Pick a look. Hold the photo to compare.', I.style);
    if (!pv) {
      s.body.innerHTML = '<div class="mr-empty">' + ic(I.image, 34) + '<p>Add a photo or video to your post first.</p></div><button type="button" class="mr-cta" id="mrPick">' + ic(I.image, 17) + '<span>Add a photo</span></button>';
      $('#mrPick', s.body).onclick = function () { var b = $('[title="Upload photo"], [aria-label="Upload photo"]'); s.close(); if (b) b.click(); };
      return;
    }
    var isVideo = pv.tagName === 'VIDEO';
    var useOrig = !isVideo && !!(media.input && media.original && /^image\//.test(media.original.type) && media.original.type !== 'image/gif');
    var src = useOrig ? URL.createObjectURL(media.original) : (pv.currentSrc || pv.src);
    s.ov._onClose = function () { if (useOrig) URL.revokeObjectURL(src); };
    var list = [], amt = useOrig ? (media.amt || 100) : 100;
    var cur = useOrig ? (media.applied || 'none') : ((window._mFilter && window._mFilter.id) || 'none');
    s.body.innerHTML =
      '<div class="mr-stage" id="mrStage">' + (isVideo ? '<video id="mrView" muted loop autoplay playsinline></video>' : '<img id="mrView" alt="Preview">') +
      '<span class="mr-tag" id="mrTag">Original</span><span class="mr-hold">Hold to compare</span></div>' +
      '<div class="mr-strip" id="mrStrip" role="listbox" aria-label="Filters"><div class="mr-skel" style="width:100%;height:96px"></div></div>' +
      '<div class="mr-row"><span class="mr-label">Intensity</span><span class="mr-meta" id="mrPct"></span></div>' +
      '<input type="range" class="mr-range" id="mrAmt" min="0" max="100" value="' + amt + '" aria-label="Filter intensity">' +
      '<button type="button" class="mr-cta" id="mrApply">' + ic(I.check, 17) + '<span>Apply filter</span></button>' +
      '<p class="mr-fine">' + (isVideo ? 'On videos the filter shows in your preview.' : (useOrig && CANVAS_FILTER ? 'The filter is saved into your photo before it is posted.' : 'The filter shows in your preview.')) + '</p>';
    var view = $('#mrView', s.body), stage = $('#mrStage', s.body), range = $('#mrAmt', s.body);
    view.src = src;
    if (isVideo) { var pp = view.play && view.play(); if (pp && pp.catch) pp.catch(function () {}); }
    function find(id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    function cssNow() { var f = find(cur); return f ? scale(f.css, amt / 100) : 'none'; }
    function paint() {
      var css = cssNow(); view.style.filter = css === 'none' ? '' : css;
      var f = find(cur); $('#mrTag', s.body).textContent = (cur === 'none' || !f) ? 'Original' : f.label;
      $('#mrPct', s.body).textContent = amt + '%';
      range.disabled = cur === 'none';
      $$('.mr-fx', s.body).forEach(function (b) { var on = b.getAttribute('data-id') === cur; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
    }
    paint();
    Promise.all([getFilters(), makeThumb(isVideo ? pv : (useOrig ? media.original : null), isVideo ? null : src)]).then(function (r) {
      list = r[0]; var th = r[1], strip = $('#mrStrip', s.body);
      strip.innerHTML = list.map(function (f) {
        var css = f.css === 'none' ? 'none' : f.css;
        return '<button type="button" class="mr-fx" role="option" data-id="' + esc(f.id) + '"><span class="mr-fx-img">' +
          (th ? '<img alt="" src="' + esc(th) + '" style="filter:' + esc(css) + '">' : '<span class="mr-fx-sw" style="filter:' + esc(css) + '"></span>') +
          '</span><span class="mr-fx-name">' + esc(f.label) + '</span></button>';
      }).join('');
      if (!find(cur)) cur = 'none';
      paint();
      var on = $('.mr-fx.is-on', strip); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    });
    $('#mrStrip', s.body).addEventListener('click', function (e) {
      var b = e.target.closest('.mr-fx'); if (!b) return;
      cur = b.getAttribute('data-id');
      if (cur !== 'none' && amt === 0) { amt = 100; range.value = '100'; }
      paint(); buzz(8);
      if (b.scrollIntoView) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
    });
    range.addEventListener('input', function () { amt = +range.value; paint(); });
    function hold() { view.style.filter = ''; $('#mrTag', s.body).textContent = 'Original'; }
    stage.addEventListener('pointerdown', function (e) { e.preventDefault(); hold(); buzz(6); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { stage.addEventListener(ev, paint); });
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    s.ov.addEventListener('keydown', function (e) {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target === range || !list.length) return;
      var idx = 0; for (var i = 0; i < list.length; i++) if (list[i].id === cur) idx = i;
      idx = Math.max(0, Math.min(list.length - 1, idx + (e.key === 'ArrowRight' ? 1 : -1)));
      cur = list[idx].id; paint();
    });
    $('#mrApply', s.body).addEventListener('click', function () {
      var btn = this, f = find(cur) || { id: 'none', label: 'Original', css: 'none' }, css = cssNow();
      if (useOrig && CANVAS_FILTER && media.input) {
        btn.disabled = true; btn.classList.add('is-loading'); btn.lastElementChild.textContent = cur === 'none' ? 'Restoring' : 'Applying';
        var original = media.original, input = media.input;
        (cur === 'none' ? Promise.resolve(original) : bake(original, css)).then(function (file) {
          setFile(input, file);
          media.original = original; media.input = input; media.applied = cur; media.amt = amt;
          window._mFilter = { id: 'none', css: 'none' };
          $$(PREVIEW_SEL).forEach(function (el) { if (!el.closest('.mr-overlay')) el.style.filter = ''; });
          s.close(); say(cur === 'none' ? 'Original photo restored' : f.label + ' applied to your photo'); buzz(15);
        }).catch(function () {
          cssOnPreview(cur, css); s.close(); say(cur === 'none' ? 'Filter removed' : f.label + ' applied'); buzz(15);
        });
        return;
      }
      cssOnPreview(cur, css); s.close();
      say(cur === 'none' ? 'Filter removed' : f.label + (isVideo ? ' added to your preview' : ' applied')); buzz(15);
    });
  }

  var CHIP_MAP = [[/caption/i, 'Smart Caption', I.caption], [/style|filter/i, 'Style Filter', I.style], [/best\s*time/i, 'Best Time', I.time], [/translate/i, 'Translate', I.globe], [/audience/i, 'Audience', I.target], [/youtube/i, 'YouTube', I.play]];
  function enhanceChips() {
    $$('.milan-ai-chip:not([data-mr])').forEach(function (b) {
      var t = b.textContent || '';
      for (var i = 0; i < CHIP_MAP.length; i++) {
        if (CHIP_MAP[i][0].test(t)) { b.setAttribute('data-mr', CHIP_MAP[i][1]); b.setAttribute('aria-label', CHIP_MAP[i][1]); b.innerHTML = ic(CHIP_MAP[i][2], 15) + '<span>' + CHIP_MAP[i][1] + '</span>'; return; }
      }
      b.setAttribute('data-mr', '1');
    });
  }
  var TRASH = '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>';
  function enhanceDel() {
    $$('#mcFeed .mc-del').forEach(function (b) {
      var raw = (b.textContent || '').trim();
      var state = /tap again/i.test(raw) ? 'armed' : (raw === '' && b.querySelector('svg') ? null : 'idle');
      if (state === null || (b.getAttribute('data-mrd') === state && b.querySelector('svg'))) return;
      b.setAttribute('data-mrd', state);
      b.setAttribute('aria-label', state === 'armed' ? 'Tap again to delete this post' : 'Delete post');
      b.classList.toggle('is-armed', state === 'armed');
      b.innerHTML = ic(TRASH, 16) + (state === 'armed' ? '<span>Tap again to delete</span>' : '');
      if (state === 'armed') buzz(12);
    });
  }
  var queued = false;
  function soon() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; enhanceChips(); enhanceDel(); }); } }
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  soon();

  function install() { window.milanAICaption = smartCaption; window.milanAIStyleFilter = styleFilter; }
  install();
  window.addEventListener('load', install);
  setTimeout(install, 1500);
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('.milan-ai-chip')) install();
    var a = t.closest('.mc-act, .mcc-actions button, .mpe-actions button');
    if (a && !RM) { a.classList.remove('mr-pop'); void a.offsetWidth; a.classList.add('mr-pop'); setTimeout(function () { a.classList.remove('mr-pop'); }, 450); }
  }, true);

  var lastParty = 0;
  function celebrate() {
    var now = Date.now(); if (now - lastParty < 3000) return; lastParty = now;
    media.input = null; media.original = null; media.applied = 'none'; media.amt = 100;
    buzz([10, 40, 14]);
    if (RM) return;
    var c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.width = W * d; c.height = H * d; c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483600';
    document.body.appendChild(c);
    var g = c.getContext('2d'); g.scale(d, d);
    var cols = ['#8b5cf6', '#a78bfa', '#d946ef', '#22d3ee', '#ffffff', '#f0abfc'], P = [];
    for (var i = 0; i < 110; i++) P.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H * 0.38, vx: (Math.random() - 0.5) * 13, vy: -(Math.random() * 11 + 5), s: Math.random() * 6 + 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length], q: Math.random() < 0.55 });
    var f = 0;
    (function loop() {
      f++; g.clearRect(0, 0, W, H);
      for (var j = 0; j < P.length; j++) {
        var p = P[j]; p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.globalAlpha = Math.max(0, 1 - f / 95); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        if (p.q) g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); else { g.beginPath(); g.arc(0, 0, p.s / 3, 0, 6.283); g.fill(); }
        g.restore();
      }
      if (f < 95) requestAnimationFrame(loop); else c.remove();
    })();
  }
  function isPublish(method, url) {
    try { return String(method || 'GET').toUpperCase() === 'POST' && new URL(String(url), location.href).pathname.replace(/\/+$/, '') === '/api/posts'; } catch (e) { return false; }
  }
  if (typeof window.fetch === 'function') {
    var of = window.fetch;
    window.fetch = function (input, init) {
      var p = of.apply(this, arguments);
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || String(input));
        var m = (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET';
        if (isPublish(m, url)) p.then(function (r) { if (r && r.ok) setTimeout(celebrate, 120); }, function () {});
      } catch (e) {}
      return p;
    };
  }
  var xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__mrPub = isPublish(m, u); return xo.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    if (this.__mrPub) this.addEventListener('load', function () { if (this.status >= 200 && this.status < 300) setTimeout(celebrate, 120); });
    return xs.apply(this, arguments);
  };
})();
