var API_BASE = "/api";
((window.__milanMobileNavV81 = !0),
  (() => {
    const e = (c) => document.getElementById(c);
    function t() {
      try {
        return (
          localStorage.getItem("milan_token") ||
          localStorage.getItem("milan_token") ||
          ""
        );
      } catch {
        return "";
      }
    }
    function a(c, s) {
      const p = e(c);
      if (!p || !s) return;
      ((p.style.backgroundImage = "none"),
        (p.style.backgroundColor = "transparent"),
        (p.style.backgroundSize = "cover"),
        (p.style.backgroundPosition = "center"),
        (p.style.backgroundRepeat = "no-repeat"),
        (p.textContent = ""));
      let k = p.querySelector("img");
      (k ||
        ((k = document.createElement("img")),
        (k.alt = "Profile photo"),
        p.appendChild(k)),
        (k.src = s),
        (k.alt = "Profile photo"),
        (k.style.display = "block"),
        (k.style.width = "100%"),
        (k.style.height = "100%"),
        (k.style.maxWidth = "none"),
        (k.style.maxHeight = "none"),
        (k.style.objectFit = "cover"),
        (k.style.objectPosition = "center"),
        (k.style.border = "0"),
        (k.style.opacity = "1"),
        (k.style.visibility = "visible"));
    }
    async function n(c) {
      const s = await new Promise((T, r) => {
          const u = new FileReader();
          ((u.onload = () => T(u.result)),
            (u.onerror = () => r(new Error("Could not read image"))),
            u.readAsDataURL(c));
        }),
        p = await new Promise((T, r) => {
          const u = new Image();
          ((u.onload = () => T(u)),
            (u.onerror = () => r(new Error("Could not decode image"))),
            (u.src = s));
        }),
        M = Math.min(1, 640 / Math.max(p.width, p.height)),
        D = Math.max(1, Math.round(p.width * M)),
        y = Math.max(1, Math.round(p.height * M)),
        l = document.createElement("canvas");
      ((l.width = D), (l.height = y));
      const g = l.getContext("2d");
      if (!g) throw new Error("Canvas is unavailable");
      g.drawImage(p, 0, 0, D, y);
      const v = (T) =>
        new Promise((r, u) => {
          l.toBlob(
            (m) => (m ? r(m) : u(new Error("Image compression failed"))),
            "image/jpeg",
            T,
          );
        });
      let x = await v(0.82);
      for (let T = 0.76; x.size > 82e4 && T >= 0.45; T -= 0.08) x = await v(T);
      if (x.size > 82e4)
        throw new Error("Image is still too large after compression.");
      return { blob: x, width: D, height: y, bytes: x.size };
    }
    async function i(c, s = {}) {
      const p = t();
      if (!p)
        throw new Error("Please sign in before changing your profile picture.");
      if (!c || !/^image\//i.test(c.type || ""))
        throw new Error("Please choose a valid image file.");
      const k = (Number(window.__milanAvatarUploadVersion) || 0) + 1;
      ((window.__milanAvatarUploadVersion = k),
        (window.__milanAvatarUploadActive = !0));
      try {
        const M = await n(c),
          D = new FormData();
        (D.append("avatar", M.blob, "profile-picture.jpg"),
          Object.entries(s || {}).forEach(([u, m]) => {
            m != null && D.append(u, String(m));
          }));
        const y = await fetch("/api/profile", {
            method: "PUT",
            headers: {
              Authorization: "Bearer " + p,
              Accept: "application/json",
            },
            body: D,
            cache: "no-store",
          }),
          l = await y.json().catch(() => ({}));
        if (!y.ok)
          throw new Error(
            l.detail || l.error || `Profile save failed: ${y.status}`,
          );
        const g = String(l.avatarRecordId || "").trim();
        if (!g)
          throw new Error(
            "The server response did not confirm a persistent profile-picture record.",
          );
        let v = null,
          x = "No readback response was received.";
        for (let u = 1; u <= 4; u += 1) {
          try {
            const m = await fetch("/api/profile", {
                method: "GET",
                headers: {
                  Authorization: "Bearer " + p,
                  Accept: "application/json",
                  "Cache-Control": "no-cache",
                },
                cache: "no-store",
              }),
              w = await m.json().catch(() => ({})),
              f = w?.profile || w || {},
              S = String(f.avatarRecordId || "").trim(),
              E = String(f.avatar || "").trim();
            if (
              m.ok &&
              f.avatarSync === "synced" &&
              S === g &&
              /^data:image\/[a-z0-9.+-]+;base64,/i.test(E)
            ) {
              v = f;
              break;
            }
            x = m.ok
              ? `Readback status=${f.avatarSync || "missing"}, recordId match=${S === g}, image present=${!!E}`
              : `Readback returned HTTP ${m.status}.`;
          } catch (m) {
            x = m?.message || String(m);
          }
          u < 4 && (await new Promise((m) => setTimeout(m, 500 * u)));
        }
        if (!v)
          throw new Error(
            "The upload endpoint accepted the image, but a fresh persistent DWN readback did not confirm the same record. " +
              x,
          );
        if (k !== (Number(window.__milanAvatarUploadVersion) || 0))
          throw new Error(
            "A newer profile-picture upload superseded this one. Please check the latest upload.",
          );
        const T = String(v.avatar).trim();
        try {
          localStorage.setItem("milanAvatar", T);
        } catch {}
        ((window.__milanPersistentAvatar = T),
          (window.__milanAvatarUploadCommittedAt = Date.now()),
          ["myAvatar", "composerAvatar"].forEach((u) => {
            a(u, T);
          }));
        const r = e("editProfilePhotoPreview");
        return (
          r && ((r.src = T), (r.style.display = "block")),
          window.me &&
            (window.me.profile = { ...(window.me.profile || {}), ...v }),
          console.log(
            "[MILAN] Profile picture verified by persistent DWN readback:",
            v.avatarRecordId,
          ),
          v
        );
      } finally {
        k === (Number(window.__milanAvatarUploadVersion) || 0) &&
          (window.__milanAvatarUploadActive = !1);
      }
    }
    window.milanUploadProfileAvatar = i;
    async function o(c) {
      (c.preventDefault(), c.stopImmediatePropagation());
      const s = c.currentTarget,
        p = s?.files?.[0];
      if (!p || !/^image\//i.test(p.type || "")) {
        s && (s.value = "");
        return;
      }
      const k = URL.createObjectURL(p);
      try {
        ["myAvatar", "composerAvatar"].forEach((D) => {
          a(D, k);
        });
        const M = e("editProfilePhotoPreview");
        (M && ((M.src = k), (M.style.display = "block")),
          await i(p),
          console.log(
            "[MILAN] Sidebar camera upload passed persistent readback.",
          ));
      } catch (M) {
        console.error("[MILAN] DP upload/readback failed:", M);
        try {
          await d();
        } catch {}
        try {
          alert("DP upload failed: " + (M?.message || M));
        } catch {}
      } finally {
        (URL.revokeObjectURL(k), s && (s.value = ""));
      }
    }
    async function d() {
      const c = Number(window.__milanAvatarUploadVersion) || 0,
        s = t();
      if (!s) return;
      const p = { Authorization: "Bearer " + s, Accept: "application/json" };
      let k = null,
        M = null;
      try {
        const m = await fetch("/api/auth/me", {
          headers: p,
          cache: "no-store",
        });
        m.ok && (k = await m.json());
      } catch (m) {
        console.warn("[MILAN] auth/me identity sync failed:", m);
      }
      try {
        const m = await fetch("/api/profile", {
          headers: p,
          cache: "no-store",
        });
        m.ok && (M = await m.json());
      } catch (m) {
        console.warn("[MILAN] profile identity sync failed:", m);
      }
      if (
        c !== (Number(window.__milanAvatarUploadVersion) || 0) ||
        window.__milanAvatarUploadActive
      )
        return;
      const D = k?.user || k?.data?.user || k || {},
        y = k?.profile || k?.data?.profile || {},
        l = M?.profile || M || {},
        g = !!M,
        v = g
          ? String(l.avatar || "").trim()
          : String(window.__milanPersistentAvatar || "").trim() ||
            String(localStorage.getItem("milanAvatar") || "").trim();
      if (g)
        if (l.avatarSync === "synced" && v) {
          window.__milanPersistentAvatar = v;
          try {
            localStorage.setItem("milanAvatar", v);
          } catch {}
        } else {
          window.__milanPersistentAvatar = "";
          try {
            localStorage.removeItem("milanAvatar");
          } catch {}
        }
      if (v) {
        ((l.avatar = v),
          ["myAvatar", "composerAvatar"].forEach((w) => {
            a(w, v);
          }));
        const m = e("editProfilePhotoPreview");
        (m && ((m.src = v), (m.style.display = "block")),
          window.me &&
            (window.me.profile = { ...(window.me.profile || {}), avatar: v }));
      }
      const x = String(
          D.name ||
            y.name ||
            l.display_name ||
            l.name ||
            y.display_name ||
            D.display_name ||
            "",
        ).trim(),
        T = String(l.email || y.email || D.email || "").trim();
      if (!v) {
        const m = e("editProfilePhotoPreview");
        m && (m.removeAttribute("src"), (m.style.display = "none"));
        const w =
          String(x || "M")
            .trim()
            .charAt(0)
            .toUpperCase() || "M";
        ["myAvatar", "composerAvatar"].forEach((f) => {
          const S = e(f);
          S &&
            (S.replaceChildren(),
            (S.textContent = w),
            (S.style.backgroundImage = "none"),
            (S.style.backgroundColor = ""),
            (S.style.backgroundSize = "cover"),
            (S.style.backgroundPosition = "center"),
            (S.style.backgroundRepeat = "no-repeat"),
            (S.style.display = "flex"),
            (S.style.alignItems = "center"),
            (S.style.justifyContent = "center"),
            (S.style.fontWeight = "800"));
        });
      }
      const r = e("myName"),
        u = e("myEmail");
      (r && x && (r.textContent = x),
        u && T && (u.textContent = T),
        window.me &&
          (window.me = {
            ...window.me,
            ...D,
            profile: {
              ...(window.me.profile || {}),
              ...y,
              ...l,
              ...(l.avatar ? { avatar: l.avatar } : {}),
            },
          }),
        typeof renderFeed == "function" && renderFeed());
    }
    function b() {
      const c = e("logoutBtn");
      !c ||
        c.dataset.appLogoutBound ||
        ((c.dataset.appLogoutBound = "1"),
        c.addEventListener("click", () => {
          try {
            (localStorage.removeItem("milan_token"),
              localStorage.removeItem("milan_token"),
              localStorage.removeItem("milanBootCache"),
              sessionStorage.clear());
          } finally {
            location.pathname !== "/" && window.location.replace("/");
          }
        }));
    }
    function L() {
      let c = e("editProfilePhoto");
      if (c) {
        if (!c.dataset.milanCanonicalInput) {
          const s = c.cloneNode(!0);
          ((s.dataset.milanCanonicalInput = "1"), c.replaceWith(s), (c = s));
        }
        c.dataset.appUploadBound ||
          ((c.dataset.appUploadBound = "1"),
          c.addEventListener("change", o, { capture: !0 }));
      }
      d().finally(() => {
        b();
      });
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", L, { once: !0 })
      : L();
  })(),
  (() => {
    const e = (n) => {
        window.location.assign(n);
      },
      t = (n, i) => {
        document.querySelectorAll(n).forEach((o) => {
          o.dataset.navBound ||
            ((o.dataset.navBound = "1"), o.addEventListener("click", i));
        });
      },
      a = () => {
        const n = document.querySelector(".brand-logo");
        (n &&
          !n.dataset.navBound &&
          ((n.dataset.navBound = "1"),
          n.addEventListener("click", () => e("/app")),
          n.addEventListener("keydown", (i) => {
            (i.key === "Enter" || i.key === " ") &&
              (i.preventDefault(), e("/app"));
          })),
          t('.icon-btn[title="Chat"]', () => e("/chat")),
          t('.icon-btn[title="Music"]', () => e("/music")),
          document
            .querySelectorAll(".nav button, .m8-nav button")
            .forEach((i) => {
              const o = i.textContent.trim();
              i.dataset.navBound ||
                (o.includes("Messages") &&
                  ((i.dataset.navBound = "1"),
                  i.addEventListener("click", () => e("/chat"))),
                o.includes("Music") &&
                  ((i.dataset.navBound = "1"),
                  i.addEventListener("click", () => e("/music"))));
            }));
      };
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", a, { once: !0 })
      : a();
  })(),
  (window.MilanApp = window.MilanApp || {}));
const MilanState = window.MilanApp.state,
  MilanConfig = window.MilanApp.config;
((window.MilanApp.api = {
  getToken,
  fetchWithTimeout,
  api,
  b64Header,
  apiUploadRaw,
  xhrUploadBlob,
  withRetry,
  apiUploadChunked,
  apiUpload,
}),
  (window.getToken = getToken),
  (window.fetchWithTimeout = fetchWithTimeout),
  (window.api = api),
  (window.b64Header = b64Header),
  (window.apiUploadRaw = apiUploadRaw),
  (window.xhrUploadBlob = xhrUploadBlob),
  (window.withRetry = withRetry),
  (window.apiUploadChunked = apiUploadChunked),
  (window.apiUpload = apiUpload),
  (window.MilanApp = window.MilanApp || {}));
const MediaState = window.MilanApp.state,
  MediaApi = window.MilanApp.api,
  MediaUtils = window.MilanApp.utils;
((window.MilanApp.media = {
  mediaSrc,
  mediaDownloadSrc,
  videoMediaSrc,
  mediaNode,
  setMediaError,
  clearMediaError,
  milanSetVideoSource,
  milanRetryMedia,
  milanRepairVideo,
  milanMediaError,
  formatBytes,
  fileIcon,
  fileCardHtml,
  mediaHtml,
  initMilanMediaObserver,
}),
  (window.mediaSrc = mediaSrc),
  (window.mediaDownloadSrc = mediaDownloadSrc),
  (window.videoMediaSrc = videoMediaSrc),
  (window.mediaNode = mediaNode),
  (window.setMediaError = setMediaError),
  (window.clearMediaError = clearMediaError),
  (window.milanSetVideoSource = milanSetVideoSource),
  (window.milanRetryMedia = milanRetryMedia),
  (window.milanRepairVideo = milanRepairVideo),
  (window.milanMediaError = milanMediaError),
  (window.formatBytes = formatBytes),
  (window.fileIcon = fileIcon),
  (window.fileCardHtml = fileCardHtml),
  (window.mediaHtml = mediaHtml),
  (window.initMilanMediaObserver = initMilanMediaObserver),
  (window.MilanApp = window.MilanApp || {}),
  (window.MilanApp.state = window.MilanApp.state || {
    token: "",
    me: null,
    currentFeed: [],
    people: [],
    lastNotifications: [],
    currentScope: "all",
    feedSeq: 0,
    feedTmp: null,
    feedLimit: 10,
    feedNoMe: !1,
    bootPromise: null,
    appReady: !1,
    lastSummary: null,
    mediaObserver: null,
    mediaObserverReady: !1,
    backgroundTick: null,
    native: !1,
  }),
  (window.MilanApp.config = window.MilanApp.config || {
    API: "/api",
    nativeUA: /MilanNativeAudio/i,
  }),
  (window.MilanApp.getState = function () {
    return window.MilanApp.state;
  }),
  (window.MilanApp = window.MilanApp || {}));
const MilanUtils = {
  esc(e = "") {
    return String(e).replace(
      /[&<>"']/g,
      (t) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[t],
    );
  },
  initials(e = "MILAN") {
    return (
      String(e || "M")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((t) => t[0] || "")
        .join("")
        .toUpperCase() || "M"
    );
  },
  toast(e) {
    let t = document.getElementById("milanToastContainer");
    t ||
      ((t = document.createElement("div")),
      (t.id = "milanToastContainer"),
      (t.style.cssText =
        "position:fixed;top:18px;right:18px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;"),
      document.body.appendChild(t));
    const a = document.createElement("div");
    ((a.textContent = String(e || "")),
      (a.style.cssText =
        "background:rgba(15,23,42,.92);color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.22);opacity:0;transform:translateY(-8px);transition:opacity .22s,transform .22s;pointer-events:none;max-width:320px;word-break:break-word;"),
      t.appendChild(a),
      requestAnimationFrame(() => {
        ((a.style.opacity = "1"), (a.style.transform = "translateY(0)"));
      }),
      setTimeout(() => {
        ((a.style.opacity = "0"),
          (a.style.transform = "translateY(-8px)"),
          setTimeout(() => {
            a.parentNode?.removeChild(a);
          }, 250));
      }, 2600));
  },
  avatarHtml(e = {}, t = "avatar") {
    const a = e.avatar || "";
    return /^data:image\//.test(a) || /^https?:\/\//.test(a)
      ? `<div class="${t}"><img src="${this.esc(a)}" alt="profile"></div>`
      : `<div class="${t}">${this.esc(a || this.initials(e.name || e.display_name || e.email || "M"))}</div>`;
  },
};
((window.MilanApp.utils = MilanUtils),
  (window.esc = MilanUtils.esc.bind(MilanUtils)),
  (window.initials = MilanUtils.initials.bind(MilanUtils)),
  (window.toast = MilanUtils.toast.bind(MilanUtils)),
  (window.avatarHtml = MilanUtils.avatarHtml.bind(MilanUtils)),
  (function () {
    const e = JSON.parse;
    ((JSON.parse = function (t) {
      if (!t || t === "" || t === "undefined")
        return (console.warn("Blocked empty JSON.parse"), null);
      try {
        return e(t);
      } catch {
        return (console.warn("JSON parse fail:", t.substring(0, 50)), null);
      }
    }),
      (window.getMilanUser = () => {
        try {
          const t = localStorage.getItem("milan_user");
          return t ? e(t) : null;
        } catch {
          return null;
        }
      }));
  })(),
  (window.__MILAN_FORCE_NATIVE_CONTROLS__ = !0),
  (window.__MILAN_FORCE_STABLE_VIDEO_SURFACE__ = !0),
  (function () {
    var e = String(navigator.userAgent || ""),
      t = /MilanNativeAudio/i.test(e);
    t && document.documentElement.classList.add("native-apk", "milan");
    try {
      var a = String(localStorage.getItem("milan_token") || "").trim();
      t &&
        a &&
        (document.documentElement.classList.add(
          "milan-token-present",
          "milan-fast-open",
        ),
        (window.__MILAN_NATIVE_TOKEN_PRESENT__ = !0));
    } catch {}
  })(),
  (function () {
    var e = /MilanNativeAudio/i.test(String(navigator.userAgent || ""));
    "serviceWorker" in navigator &&
      (e
        ? (navigator.serviceWorker
            .getRegistrations()
            .then(function (t) {
              t.forEach(function (a) {
                try {
                  a.unregister();
                } catch {}
              });
            })
            .catch(function () {}),
          window.caches &&
            caches
              .keys()
              .then(function (t) {
                t.forEach(function (a) {
                  /^milan-/i.test(a) && caches.delete(a).catch(function () {});
                });
              })
              .catch(function () {}))
        : window.addEventListener("load", function () {
            navigator.serviceWorker
              .register("/sw.js?v=20260704v95")
              .catch(function () {});
          }));
  })());
const $ = (e) => document.getElementById(e),
  API = "/api",
  MILAN_NATIVE = /MilanNativeAudio/i.test(navigator.userAgent);
MILAN_NATIVE &&
  (document.documentElement.classList.add("native-apk", "milan"),
  document.body &&
    document.body.classList.add("native-apk", "milan", "milan-native"),
  window.addEventListener("DOMContentLoaded", () =>
    document.body.classList.add("native-apk", "milan", "milan-native"),
  ));
let token = "";
try {
  token = localStorage.getItem("milan_token") || "";
} catch {
  token = "";
}
MILAN_NATIVE &&
  token &&
  (document.documentElement.classList.add(
    "milan-token-present",
    "milan-fast-open",
  ),
  document.body &&
    document.body.classList.add(
      "milan-token-present",
      "app-ready",
      "milan-app-visible",
      "milan-app-opening",
    ));
let me = null,
  currentFeed = [],
  people = [],
  lastNotifications = [],
  currentScope = "all";
function esc(e = "") {
  return String(e).replace(
    /[&<>"']/g,
    (t) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        t
      ],
  );
}
function isChatFeedRecord(e) {
  const t = e?.data && typeof e.data == "object" ? e.data : {};
  return (
    String(e?.protocol || "")
      .trim()
      .toLowerCase() === "milan.chat" ||
    String(e?.protocolPath || "")
      .trim()
      .toLowerCase() === "messages" ||
    String(e?.schema || "")
      .trim()
      .toLowerCase() === "milan.chat.message" ||
    String(e?.title || "")
      .trim()
      .toLowerCase() === "milan chat message" ||
    String(t.kind || "")
      .trim()
      .toLowerCase() === "chat_message" ||
    !!(t.messageId && t.conversationId && t.senderDid && t.recipientDid)
  );
}
function initials(e = "MILAN") {
  return (
    String(e || "M")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((t) => t[0] || "")
      .join("")
      .toUpperCase() || "M"
  );
}
function toast(e) {
  var t = document.getElementById("milanToastContainer");
  t ||
    (((t = document.createElement("div")).id = "milanToastContainer"),
    (t.style.cssText =
      "position:fixed;top:18px;right:18px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;"),
    document.body.appendChild(t));
  var a = document.createElement("div");
  ((a.textContent = e),
    (a.style.cssText =
      "background:rgba(15,23,42,.92);color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.22);opacity:0;transform:translateY(-8px);transition:opacity .22s,transform .22s;pointer-events:none;max-width:320px;word-break:break-word;"),
    t.appendChild(a),
    requestAnimationFrame(function () {
      ((a.style.opacity = "1"), (a.style.transform = "translateY(0)"));
    }),
    setTimeout(function () {
      ((a.style.opacity = "0"),
        (a.style.transform = "translateY(-8px)"),
        setTimeout(function () {
          a.parentNode && a.parentNode.removeChild(a);
        }, 250));
    }, 2600));
}
function avatarHtml(e = {}, t = "avatar") {
  const a = e.avatar || "";
  return /^data:image\//.test(a) || /^https?:\/\//.test(a)
    ? `<div class="${t}"><img src="${esc(a)}" alt="profile"></div>`
    : `<div class="${t}">${esc(a || initials(e.name || e.display_name || e.email || "M"))}</div>`;
}
function mediaSrc(e) {
  if (!e || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(e)) return "";
  if (/^data:|^blob:/.test(e)) return e;
  const t = e.includes("?") ? "&" : "?";
  return /^https?:\/\//.test(e)
    ? e
    : token
      ? e + t + "token=" + encodeURIComponent(token) + "&mv=59"
      : e + t + "mv=49";
}
function mediaDownloadSrc(e) {
  const t = mediaSrc(e);
  return t ? t + (t.includes("?") ? "&" : "?") + "download=1" : "";
}
function videoMediaSrc(e) {
  let t = String(e || "");
  return (
    /^\/api\/records\/[^/]+\/media$/.test(t) && (t += "/play.mp4"),
    mediaSrc(t)
  );
}
function mediaNode(e) {
  return e && e.tagName === "SOURCE" ? e.parentElement : e;
}
function setMediaError(e, t, a = !1) {
  try {
    const n = mediaNode(e),
      i = n?.closest(".media"),
      o = i?.querySelector(".mediaLoadError");
    (i && i.classList.toggle("repairing", !!a),
      o && ((o.textContent = t), o.classList.remove("hidden")));
  } catch {}
}
function clearMediaError(e) {
  try {
    const t = mediaNode(e),
      a = t?.closest(".media");
    (a?.querySelector(".mediaLoadError")?.classList.add("hidden"),
      a?.classList.remove("repairing"),
      a?.classList.remove("previewFailed"));
  } catch {}
}
function milanSetVideoSource(e, t) {
  try {
    if (!e) return;
    const a = e.querySelector?.("source");
    (a ? a.setAttribute("src", t) : e.setAttribute("src", t),
      e.load && e.load());
  } catch {}
}
function milanRetryMedia(e) {
  try {
    const t = mediaNode(e);
    if (!t || t.dataset.retrying === "1") return;
    t.dataset.retrying = "1";
    const a = t.querySelector?.("source"),
      n =
        (a && a.getAttribute("src")) ||
        t.getAttribute("src") ||
        e.getAttribute?.("src") ||
        "";
    if (!n) return;
    setTimeout(() => {
      const i = n + (n.includes("?") ? "&" : "?") + "retry=" + Date.now();
      (t.tagName === "VIDEO"
        ? milanSetVideoSource(t, i)
        : t.setAttribute("src", i),
        (t.dataset.retrying = "0"));
    }, 80);
  } catch {}
}
async function milanRepairVideo(e, t) {
  const a = mediaNode(t);
  if (a && a.dataset.repairing !== "1") {
    a.dataset.repairing = "1";
    try {
      setMediaError(a, "Loading video...", !0);
      const n = await api(
          "/records/" + encodeURIComponent(e) + "/media/repair?async=1",
          { method: "POST", body: JSON.stringify({ async: !0 }) },
        ),
        i = n && n.record ? n.record : null;
      let o = videoMediaSrc(
        (i && (i.mediaUrl || i.data?.media?.mediaUrl)) ||
          "/api/records/" + encodeURIComponent(e) + "/media",
      );
      ((o += (o.includes("?") ? "&" : "?") + "fixed=" + Date.now()),
        milanSetVideoSource(a, o));
      try {
        (a.load(), a.play?.().catch(() => {}));
      } catch {}
      (setTimeout(() => clearMediaError(a), 400),
        toast(n && n.repaired ? "Video ready" : "Video checked"));
    } catch {
      const i = a.closest(".media"),
        o = i?.querySelector(".fileCard");
      (o && o.classList.remove("hidden"),
        setMediaError(
          a,
          "Video is uploaded safely. Preview is still preparing; refresh once or tap Open/Download.",
          !0,
        ));
    } finally {
      setTimeout(() => {
        try {
          a.dataset.repairing = "0";
        } catch {}
      }, 1200);
    }
  }
}
async function milanMediaError(e, t) {
  try {
    if (!t) return;
    const a = mediaNode(t),
      n = a?.closest(".media");
    if (a?.tagName === "VIDEO") {
      if (a.dataset.repairStarted !== "1")
        return (
          (a.dataset.repairStarted = "1"),
          void (await milanRepairVideo(e, a))
        );
      if (a.dataset.retryDone !== "1")
        return (
          (a.dataset.retryDone = "1"),
          setMediaError(a, "Retrying video stream...", !0),
          void milanRetryMedia(a)
        );
      if (n) {
        const i = n.querySelector(".fileCard");
        i && i.classList.remove("hidden");
      }
      return void setMediaError(
        a,
        "Tap Open or Download to watch this video.",
        !1,
      );
    }
    if (a && a.dataset.retryDone !== "1")
      return ((a.dataset.retryDone = "1"), void milanRetryMedia(a));
    if (n) {
      n.classList.add("previewFailed");
      const i = n.querySelector(".fileCard");
      i && i.classList.remove("hidden");
    }
    setMediaError(
      a,
      "Preview could not start. File is uploaded safely and download is available.",
    );
  } catch {}
}
function setBootStatus(e) {
  try {
    let t = document.getElementById("nativeBootStatus");
    (!t &&
      document.body.classList.contains("native-apk") &&
      ((t = document.createElement("div")),
      (t.id = "nativeBootStatus"),
      (t.className = "boot-status"),
      document.body.appendChild(t)),
      t && ((t.textContent = e || ""), t.classList.toggle("hidden", !e)));
  } catch {}
}
async function fetchWithTimeout(e, t = {}, a) {
  const n = new AbortController(),
    i = setTimeout(() => n.abort(), a || 2e4);
  try {
    return await fetch(e, { ...t, signal: n.signal });
  } finally {
    clearTimeout(i);
  }
}
function b64Header(e) {
  try {
    return btoa(unescape(encodeURIComponent(String(e || ""))));
  } catch {
    return btoa(String(e || ""));
  }
}
async function apiUploadRaw(e, t, a, n) {
  return new Promise((i, o) => {
    const d = new XMLHttpRequest();
    let b = !1;
    const L = (c) => {
      b || ((b = !0), o(new Error(c || "Upload failed")));
    };
    (d.open("POST", API + e, !0),
      (d.timeout = Number(window.MILAN_UPLOAD_TIMEOUT_MS || 18e5)),
      token && d.setRequestHeader("Authorization", "Bearer " + token),
      d.setRequestHeader("Content-Type", t.type || "application/octet-stream"),
      d.setRequestHeader("X-File-Name", b64Header(t.name)),
      d.setRequestHeader("X-Record-Title", b64Header(a.title || t.name)),
      d.setRequestHeader("X-Record-Caption", b64Header(a.caption || "")),
      d.setRequestHeader("X-Access-Mode", a.accessMode || "private"),
      d.setRequestHeader(
        "X-Record-Tags",
        b64Header(JSON.stringify(a.tags || [])),
      ),
      d.setRequestHeader(
        "X-Shared-With-Dids",
        b64Header(JSON.stringify(a.sharedWithDids || [])),
      ),
      (d.upload.onprogress = (c) => {
        c.lengthComputable &&
          n &&
          n(Math.max(1, Math.min(98, (c.loaded / c.total) * 100)));
      }),
      (d.onload = () => {
        let c = {};
        try {
          c = JSON.parse(d.responseText || "{}");
        } catch {}
        d.status >= 200 && d.status < 300
          ? ((b = !0), n && n(100), i(c))
          : L(c.error || "Upload failed " + d.status);
      }),
      (d.onerror = () =>
        L("Network error during upload. Keep the browser open and try again.")),
      (d.ontimeout = () =>
        L("Upload is taking too long. Try a smaller video or better network.")),
      (d.onabort = () => L("Upload cancelled.")),
      d.send(t));
  });
}
function xhrUploadBlob(e, t, a, n) {
  return new Promise((i, o) => {
    const d = new XMLHttpRequest();
    let b = !1;
    const L = (c) => {
      b || ((b = !0), o(new Error(c || "Upload chunk failed")));
    };
    (d.open("POST", e, !0),
      (d.timeout = Number(window.MILAN_CHUNK_UPLOAD_TIMEOUT_MS || 24e4)),
      token && d.setRequestHeader("Authorization", "Bearer " + token),
      d.setRequestHeader("Content-Type", "application/octet-stream"),
      Object.entries(a || {}).forEach(([c, s]) =>
        d.setRequestHeader(c, String(s)),
      ),
      (d.upload.onprogress = (c) => {
        c.lengthComputable && n && n(c.loaded, c.total);
      }),
      (d.onload = () => {
        let c = {};
        try {
          c = JSON.parse(d.responseText || "{}");
        } catch {}
        d.status >= 200 && d.status < 300
          ? ((b = !0), i(c))
          : L(c.error || "Chunk upload failed " + d.status);
      }),
      (d.onerror = () => L("Network issue while uploading chunk. Retrying...")),
      (d.ontimeout = () => L("Chunk upload timed out. Retrying...")),
      (d.onabort = () => L("Chunk upload cancelled.")),
      d.send(t));
  });
}
async function withRetry(e, t = 3) {
  let a;
  for (let n = 0; n < t; n++)
    try {
      return await e(n);
    } catch (i) {
      ((a = i), await new Promise((o) => setTimeout(o, 700 + 900 * n)));
    }
  throw a;
}
async function apiUploadChunked(e, t, a, n) {
  const i = Number(window.MILAN_UPLOAD_CHUNK_BYTES || 8388608),
    o = await api("/records/media/chunk/init", {
      method: "POST",
      body: JSON.stringify({
        fileName: t.name,
        mimeType: t.type || "application/octet-stream",
        sizeBytes: t.size,
        chunkBytes: i,
        title: a.title || t.name,
        caption: a.caption || "",
        accessMode: a.accessMode || "private",
        sharedWithDids: a.sharedWithDids || [],
        tags: a.tags || [],
      }),
    }),
    d = o.uploadId,
    b = Number(o.chunkBytes || i),
    L = Number(o.totalChunks || Math.ceil(t.size / b));
  let c = 0;
  try {
    for (let p = 0; p < L; p++) {
      const k = p * b,
        M = Math.min(t.size, k + b),
        D = t.slice(k, M);
      (await withRetry(
        async () =>
          xhrUploadBlob(
            "/api/records/media/chunk/" + encodeURIComponent(d),
            D,
            {
              "X-Chunk-Index": p,
              "X-Total-Chunks": L,
              "X-Chunk-Bytes": D.size,
            },
            (y) => {
              if (n) {
                const l = ((c + y) / t.size) * 96;
                n(Math.max(1, Math.min(96, l)));
              }
            },
          ),
        4,
      ),
        (c = M),
        n && n(Math.max(1, Math.min(96, (c / t.size) * 96))));
    }
    n && n(98);
    const s = await api(
      "/records/media/chunk/" + encodeURIComponent(d) + "/complete",
      {
        method: "POST",
        body: JSON.stringify({}),
        timeoutMs: Number(window.MILAN_UPLOAD_COMPLETE_TIMEOUT_MS || 9e5),
      },
    );
    return (n && n(100), s);
  } catch (s) {
    try {
      await api("/records/media/chunk/" + encodeURIComponent(d), {
        method: "DELETE",
      });
    } catch {}
    throw s;
  }
}
async function apiUpload(e, t, a, n) {
  return t &&
    ((t.type || "").startsWith("video/") ||
      t.size > Number(window.MILAN_CHUNK_UPLOAD_THRESHOLD_BYTES || 8388608))
    ? apiUploadChunked(e, t, a, n)
    : apiUploadRaw(e, t, a, n);
}
function applyTheme(e) {
  const t = e === "light" ? "light" : "dark";
  document.body.classList.toggle("dark", t === "dark");
  const a = $("themeBtn");
  a && (a.textContent = t === "dark" ? "\u2600\uFE0F Light" : "\u{1F319} Dark");
}
function toggleTheme() {
  const e = document.body.classList.contains("dark") ? "light" : "dark";
  (localStorage.setItem("milanTheme", e),
    applyTheme(e),
    toast(e === "dark" ? "Dark mode enabled" : "Light mode enabled"));
}
async function health() {
  try {
    const e = await fetchWithTimeout("/api/cloud-dwn/status", {}, 8e3).then(
        (a) => a.json(),
      ),
      t = (e.cloudDwn?.mode || "cloud").replace(/-/g, " ");
    (($("health").textContent = e.ok ? "Cloud DWN online" : "API issue"),
      ($("health").title = t + " \u2022 " + (e.cloudDwn?.root || "")));
  } catch {
    $("health").textContent = "API offline";
  }
}
function isNativeMilan() {
  return MILAN_NATIVE || document.body.classList.contains("native-apk");
}
function safeLocalGet(e, t = "") {
  try {
    return localStorage.getItem(e) || t;
  } catch {
    return t;
  }
}
function safeLocalRemove(e) {
  try {
    localStorage.removeItem(e);
  } catch {}
}
function showAuth() {
  (document.documentElement.classList.remove(
    "milan-has-token",
    "milan-shell-ready",
  ),
    applyTheme(safeLocalGet("milanTheme", "dark")),
    document.documentElement.classList.remove(
      "milan-token-present",
      "milan-fast-open",
      "milan-instant-app",
    ),
    document.body && document.body.classList.remove("milan-token-present"));
  const e = $("authView"),
    t = $("appView");
  (e &&
    (e.classList.remove(
      "hidden",
      "milan-hidden",
      "milan-hidden",
      "milan-hidden",
    ),
    e.style.removeProperty("display"),
    e.style.removeProperty("visibility"),
    e.style.removeProperty("opacity"),
    e.style.removeProperty("pointer-events")),
    t &&
      (t.classList.add("hidden"),
      t.classList.remove("milan-visible", "milan-visible", "milan-visible"),
      t.style.removeProperty("display"),
      t.style.removeProperty("visibility"),
      t.style.removeProperty("opacity"),
      t.style.removeProperty("min-height")),
    document.body.classList.remove(
      "app-ready",
      "milan-app-visible",
      "milan-app-opening",
      "milan-app-opening",
      "milan-app-opening",
    ));
}
function showAppShellSafe(e = "Opening MILAN...") {
  document.documentElement.classList.add("milan-shell-ready");
  const t = $("authView"),
    a = $("appView"),
    n = $("feed");
  (t &&
    (t.classList.add("hidden", "milan-hidden"),
    t.style.setProperty("display", "none", "important"),
    t.style.setProperty("visibility", "hidden", "important"),
    t.style.setProperty("opacity", "0", "important"),
    t.style.setProperty("pointer-events", "none", "important")),
    a &&
      (a.classList.remove("hidden"),
      a.classList.add("milan-visible"),
      a.removeAttribute("aria-hidden"),
      a.style.setProperty("display", "block", "important"),
      a.style.setProperty("visibility", "visible", "important"),
      a.style.setProperty("opacity", "1", "important")),
    n &&
      !String(n.innerHTML || "").trim() &&
      (n.innerHTML = '<div class="empty">Opening your MILAN space...</div>'),
    document.body.classList.add(
      "app-ready",
      "milan-app-visible",
      "milan-token-present",
      "milan-app-opening",
    ),
    document.documentElement.classList.add(
      "milan-token-present",
      "milan-fast-open",
    ),
    setBootStatus(e));
}
function milanHW() {
  if (window.__milanHWDead) return null;
  try {
    if (!window.__milanHW) {
      const e = new Worker("/milan-heavy-worker.js?v=20260710");
      ((e.__cbs = {}),
        (e.onmessage = (t) => {
          const a = e.__cbs[t.data.id];
          a && (delete e.__cbs[t.data.id], a(t.data));
        }),
        (e.onerror = () => {
          window.__milanHWDead = 1;
          try {
            e.terminate();
          } catch {}
          window.__milanHW = null;
        }),
        (window.__milanHW = e));
    }
    return window.__milanHW;
  } catch {
    return ((window.__milanHWDead = 1), null);
  }
}
function milanOffload(e, t, a) {
  const n = milanHW();
  if (!n) return void a(t());
  let i = !1;
  const o = "t" + Date.now() + Math.random(),
    d = setTimeout(() => {
      i || ((i = !0), delete n.__cbs[o], a(t()));
    }, 600);
  n.__cbs[o] = (b) => {
    i || ((i = !0), clearTimeout(d), a(b.error ? t() : b));
  };
  try {
    n.postMessage({ id: o, ...e });
  } catch {
    i || ((i = !0), clearTimeout(d), delete n.__cbs[o], a(t()));
  }
}
function applyFeed(e) {
  const t = (Array.isArray(e) ? e : []).filter((n) => !isChatFeedRecord(n)),
    a = currentFeed;
  ((currentFeed = t),
    milanOffload(
      { type: "feedDiff", prev: a, fresh: t },
      () => ({ changed: JSON.stringify(t) !== JSON.stringify(a) }),
      (n) => {
        (n.changed || !$("feed").childElementCount) &&
          (me || (window.__milanFeedNoMe = !0),
          renderFeed(),
          requestAnimationFrame(() => {
            initMilanMediaObserver();
          }));
      },
    ));
}
function readBootCache() {
  try {
    const e = JSON.parse(localStorage.getItem("milanBootCache") || "null");
    return e && e.me && e.tokenTail === String(token || "").slice(-12)
      ? e
      : null;
  } catch {
    return null;
  }
}
function saveBootCache() {
  if (me)
    try {
      const e = {
        tokenTail: String(token || "").slice(-12),
        at: Date.now(),
        me,
        feed: (currentFeed || []).slice(0, 12),
        summary: window.__milanLastSummary || null,
      };
      milanOffload(
        { type: "pack", value: e },
        () => ({ json: JSON.stringify(e) }),
        (t) => {
          try {
            t.json && localStorage.setItem("milanBootCache", t.json);
          } catch {}
        },
      );
    } catch {}
}
function renderSummaryCounts(e) {
  if (e)
    try {
      (($("peopleCount").textContent = e.people),
        ($("postCount").textContent = e.visiblePosts),
        ($("requestCount").textContent = e.requests),
        ($("notifCount").textContent = e.unreadNotifications));
    } catch {}
}
function recoverMobileScroll() {
  try {
    (document.body.classList.remove("milan-mobile-menu-open"),
      document.body.style.removeProperty("overflow"),
      document.body.style.removeProperty("height"),
      document.documentElement.style.removeProperty("overflow"));
  } catch {}
}
async function boot() {
  if (!window.__milanBootLocked)
    return (
      (window.__milanBootLocked = !0),
      window.__milanBootPromise ||
        (window.__milanBootPromise = (async () => {
          if (
            (health().catch(() => {}),
            (token = token || safeLocalGet("milan_token", "")),
            !token)
          )
            return void showAuth();
          const e = isNativeMilan();
          if ((showAppShellSafe("Opening MILAN..."), !e)) {
            const t = readBootCache();
            t &&
              ((me = t.me),
              renderMe(),
              t.feed &&
                t.feed.length &&
                ((currentFeed = t.feed.filter((a) => !isChatFeedRecord(a))),
                renderFeed()),
              renderSummaryCounts(t.summary));
          }
          try {
            me = await api("/auth/me", { timeoutMs: e ? 9e3 : 15e3 });
            try {
              const t = await api("/profile", { timeoutMs: 15e3 });
              me.profile = { ...(me.profile || {}), ...(t || {}) };
            } catch (t) {
              console.warn("Profile restore failed:", t.message);
            }
            (showAppShellSafe("Loading your MILAN space..."),
              renderMe(),
              e && (window.__milanFeedLimit = 5),
              await loadFeed(),
              renderSaved(),
              document.body.classList.remove(
                "milan-app-opening",
                "milan-app-opening",
                "milan-app-opening",
              ),
              (window.__milanAppReady = !0),
              window.dispatchEvent(new CustomEvent("milan:app-ready")),
              setBootStatus(""),
              saveBootCache(),
              startBackgroundUpdates(),
              Promise.allSettled([
                loadSummary(),
                loadPeople(),
                loadNotifications(),
              ]).catch(() => {}));
          } catch (t) {
            console.warn("MILAN session restore failed:", t.message);
            const a = !!(
              t &&
              (t.status === 401 ||
                t.status === 403 ||
                /expired|invalid|unauthori[sz]ed|jwt/i.test(
                  String(t.message || ""),
                ))
            );
            let n = !1;
            if (
              a &&
              ((n = await (async () => {
                try {
                  const o = localStorage.getItem("milan_token");
                  if (!o) return !1;
                  const d = await fetch("/api/auth/me", {
                    headers: { Authorization: "Bearer " + o },
                    cache: "no-store",
                  });
                  return d.ok || d.status >= 500;
                } catch {
                  return !0;
                }
              })()),
              n)
            ) {
              const o = "milan_boot_retry",
                d = Date.now(),
                b = Number(sessionStorage.getItem(o) || 0);
              if (d - b > 3e4) {
                (sessionStorage.setItem(o, String(d)), location.reload());
                return;
              }
            }
            if (a && !n) {
              (safeLocalRemove("milan_token"),
                safeLocalRemove("milanBootCache"),
                (token = ""),
                location.pathname !== "/" && (window.location.href = "/"));
              const o = $("authMsg");
              return void (
                o && (o.textContent = "Session expired. Please login again.")
              );
            }
            if (e) {
              showAppShellSafe(
                "Network is slow. App is still open. Tap Refresh once.",
              );
              const o = $("feed");
              return (
                o &&
                  (o.innerHTML =
                    '<div class="empty">Network is slow while restoring login. Tap Refresh once, or close/open the app. Your saved login was not removed.</div>'),
                void setTimeout(() => setBootStatus(""), 7e3)
              );
            }
            showAppShellSafe("Reconnecting to MILAN...");
            const i = $("feed");
            (i &&
              (i.innerHTML =
                '<div class="empty">Could not refresh live data right now. Your login is still active. Tap Refresh to retry.</div>'),
              setTimeout(() => setBootStatus(""), 7e3));
          } finally {
            window.__milanBootPromise = null;
          }
        })()),
      window.__milanBootPromise
    );
}
function renderMe() {
  const e = me.profile || {},
    t = e.display_name || me.name || me.email.split("@")[0],
    a =
      e.avatar ||
      window.__milanPersistentAvatar ||
      $("myAvatar")?.querySelector("img")?.src ||
      localStorage.getItem("milanAvatar") ||
      "";
  (($("myName").textContent = t),
    ($("myEmail").textContent = me.email),
    ($("myAvatar").outerHTML = avatarHtml({ avatar: a, name: t }, "avatar lg")),
    ($("composerAvatar").outerHTML = avatarHtml(
      { avatar: a, name: t },
      "avatar",
    )),
    ($("myDid").textContent = me.did),
    ($("myDwn").textContent =
      "Cloud DWN: " + (me.dwn?.spaceId || "Not assigned")));
}
async function loadSummary() {
  try {
    const e = await api("/social/summary");
    ((window.__milanLastSummary = e.counts),
      ($("peopleCount").textContent = e.counts.people),
      ($("postCount").textContent = e.counts.visiblePosts),
      ($("requestCount").textContent = e.counts.requests),
      ($("notifCount").textContent = e.counts.unreadNotifications),
      updatePrivacyScore());
  } catch {}
}
function updatePrivacyScore() {
  let e = 100;
  (currentFeed.some((t) => t.accessMode === "public") && (e -= 10),
    currentFeed.some((t) => t.accessMode === "shared_did") && (e -= 5),
    (e = Math.max(70, e)),
    ($("privacyScore").textContent = e + "%"),
    ($("privacyBar").style.width = e + "%"));
}
function mediaPlaying() {
  return [...document.querySelectorAll("video,audio")].some(
    (e) => !e.paused && !e.ended,
  );
}
function feedPageDescriptor() {
  const e =
      document.body.classList.contains("native-apk") ||
      String(navigator.userAgent).includes("MilanNativeAudio"),
    t = $("globalSearch")?.value.trim() || "",
    a = $("filterAccess")?.value || "",
    n = $("filterType")?.value || "",
    i = String(currentScope || "all"),
    o = e ? 5 : 10;
  return {
    native: e,
    search: t,
    access: a,
    type: n,
    scope: i,
    pageSize: o,
    signature: JSON.stringify([e, t, a, n, i, o]),
  };
}
function feedPageUrl(e, t) {
  const a = new URLSearchParams({
    scope: e.scope,
    limit: String(e.pageSize),
    offset: String(t),
  });
  return (
    e.search && a.set("q", e.search),
    e.access && a.set("access", e.access),
    e.type && a.set("type", e.type),
    "/social/feed?" + a.toString()
  );
}
function ensureFeedPaginationUi() {
  const e = $("feed");
  if (!e) return null;
  let t = $("milan-feed-pagination");
  t ||
    ((t = document.createElement("div")),
    (t.id = "milan-feed-pagination"),
    (t.style.cssText =
      "display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 10px;text-align:center;"),
    (t.innerHTML =
      '<div id="milan-feed-page-status" role="status" aria-live="polite" style="font-size:13px;color:var(--muted);min-height:1em;"></div><div id="milan-feed-page-sentinel" aria-hidden="true" style="width:100%;height:1px;"></div><button id="milan-feed-load-more" class="ghost" type="button" style="min-width:180px;">Load more posts</button>'),
    e.insertAdjacentElement("afterend", t));
  const a = $("milan-feed-load-more");
  a &&
    a.dataset.bound !== "1" &&
    ((a.dataset.bound = "1"),
    a.addEventListener("click", () => loadNextFeedPage()));
  const n = feedPageDescriptor(),
    i = $("milan-feed-page-sentinel");
  return (
    !n.native && "IntersectionObserver" in window
      ? (window.__milanFeedPageObserver ||
          (window.__milanFeedPageObserver = new IntersectionObserver(
            (o) => {
              o.some((d) => d.isIntersecting) && loadNextFeedPage();
            },
            { root: null, rootMargin: "800px 0px", threshold: 0.01 },
          )),
        i &&
          i.dataset.observed !== "1" &&
          ((i.dataset.observed = "1"),
          window.__milanFeedPageObserver.observe(i)))
      : !n.native &&
        !window.__milanFeedScrollFallback &&
        ((window.__milanFeedScrollFallback = !0),
        window.addEventListener(
          "scroll",
          () => {
            const o = window.__milanFeedPaging;
            if (!o || o.native || !o.hasMore || o.loading) return;
            const d = $("milan-feed-pagination");
            d &&
              d.getBoundingClientRect().top < (window.innerHeight || 0) + 800 &&
              loadNextFeedPage();
          },
          { passive: !0 },
        )),
    t
  );
}
function syncFeedPaginationUi() {
  const e = ensureFeedPaginationUi();
  if (!e) return;
  const t = window.__milanFeedPaging,
    a = $("milan-feed-page-status"),
    n = $("milan-feed-page-sentinel"),
    i = $("milan-feed-load-more");
  if (!t) {
    e.style.display = "none";
    return;
  }
  ((e.style.display = t.native ? "none" : "flex"),
    a &&
      (a.textContent = t.loading
        ? t.offset === 0
          ? "Loading feed\u2026"
          : "Loading more posts\u2026"
        : t.error
          ? "Could not load posts. Tap Retry to try again."
          : !t.hasMore && currentFeed.length
            ? "You\u2019re all caught up."
            : ""),
    n && (n.hidden = t.native || !t.hasMore),
    i &&
      ((i.hidden = t.native || !t.hasMore),
      (i.disabled = !!t.loading),
      (i.textContent = t.loading
        ? "Loading\u2026"
        : t.error
          ? "Retry loading posts"
          : "Load more posts")));
}
async function loadFeed() {
  window.__milanPendingPosts = window.__milanPendingPosts || [];
  const e = feedPageDescriptor(),
    t = (window.__feedSeq = (window.__feedSeq || 0) + 1),
    a = {
      signature: e.signature,
      pageSize: e.pageSize,
      native: e.native,
      offset: 0,
      hasMore: !0,
      loading: !0,
      error: "",
    };
  ((window.__milanFeedPaging = a), syncFeedPaginationUi());
  try {
    const n = await api(feedPageUrl(e, 0));
    if (t !== window.__feedSeq || a !== window.__milanFeedPaging) return;
    const i = !!n && !Array.isArray(n) && Array.isArray(n.items),
      o = (i ? n.items : Array.isArray(n) ? n : []).filter(
        (c) => !isChatFeedRecord(c),
      ),
      d = new Set(o.map((c) => String(c?.id || ""))),
      b = (window.__milanPendingPosts || []).filter((c) => {
        const s = String(c?.id || "");
        return d.has(s)
          ? !1
          : Date.now() - Number(c.__milanPendingAt || Date.now()) < 12e4;
      });
    ((window.__milanPendingPosts = b),
      applyFeed([...b, ...o]),
      updatePrivacyScore(),
      renderSaved());
    const L = i ? Number(n.nextOffset) : NaN;
    ((a.offset = Number.isSafeInteger(L) && L >= 0 ? L : o.length),
      (a.hasMore =
        i && typeof n.hasMore == "boolean"
          ? n.hasMore
          : o.length >= e.pageSize),
      (a.loading = !1),
      (a.error = ""),
      syncFeedPaginationUi());
  } catch (n) {
    if (t !== window.__feedSeq || a !== window.__milanFeedPaging) return;
    ((a.loading = !1),
      (a.error = n?.message || "Could not load feed."),
      currentFeed.length ||
        ($("feed").innerHTML = '<div class="empty">' + esc(a.error) + "</div>"),
      syncFeedPaginationUi());
  }
}
async function loadNextFeedPage() {
  const e = window.__milanFeedPaging,
    t = feedPageDescriptor();
  if (!e || e.signature !== t.signature) return loadFeed();
  if (e.loading || !e.hasMore) return;
  ((e.loading = !0), (e.error = ""));
  const a = window.__feedSeq,
    n = e.offset;
  syncFeedPaginationUi();
  try {
    const i = await api(feedPageUrl(t, n));
    if (
      e !== window.__milanFeedPaging ||
      a !== window.__feedSeq ||
      t.signature !== feedPageDescriptor().signature
    )
      return;
    const o = !!i && !Array.isArray(i) && Array.isArray(i.items),
      d = (o ? i.items : Array.isArray(i) ? i : []).filter(
        (s) => !isChatFeedRecord(s),
      ),
      b = new Set(currentFeed.map((s) => String(s?.id || "")).filter(Boolean)),
      L = [];
    for (const s of d) {
      const p = String(s?.id || "");
      !p || b.has(p) || (b.add(p), L.push(s));
    }
    const c = o ? Number(i.nextOffset) : NaN;
    ((e.offset = Number.isSafeInteger(c) && c >= n ? c : n + d.length),
      (e.hasMore =
        o && typeof i.hasMore == "boolean"
          ? i.hasMore
          : d.length >= e.pageSize),
      (e.loading = !1),
      (e.error = ""),
      L.length &&
        (applyFeed([...currentFeed, ...L]),
        updatePrivacyScore(),
        renderSaved()),
      syncFeedPaginationUi());
  } catch (i) {
    if (e !== window.__milanFeedPaging || a !== window.__feedSeq) return;
    ((e.loading = !1),
      (e.error = i?.message || "Could not load more posts."),
      syncFeedPaginationUi());
  }
}
function formatBytes(e) {
  if (!(e = Number(e || 0))) return "";
  const t = ["B", "KB", "MB", "GB"];
  let a = 0;
  for (; e >= 1024 && a < t.length - 1; ) ((e /= 1024), a++);
  return e.toFixed(a ? 1 : 0) + " " + t[a];
}
function fileIcon(e, t) {
  return e === "image"
    ? "\u{1F5BC}\uFE0F"
    : e === "video"
      ? "\u{1F3AC}"
      : e === "audio"
        ? "\u{1F3A7}"
        : e === "pdf"
          ? "\u{1F4C4}"
          : (t || "").includes("zip")
            ? "\u{1F5DC}\uFE0F"
            : "\u{1F4CE}";
}
function fileCardHtml(e, t, a = "") {
  const n = esc(e.fileName || "MILAN file"),
    i = esc(e.mimeType || "file"),
    o = formatBytes(e.sizeBytes),
    d = esc(mediaSrc(t)),
    b = esc(mediaDownloadSrc(t));
  return `<div class="fileCard ${a}"><div class="fileIcon">${fileIcon(e.previewCategory || "", e.mimeType)}</div><div class="fileMeta"><b>${n}</b><div class="mini">${i}${o ? " \u2022 " + esc(o) : ""}</div>${e.compatibilityWarning ? `<div class="mini">${esc(e.compatibilityWarning)}</div>` : ""}</div><div class="fileActions"><a href="${d}" target="_blank" rel="noopener">Open</a><a href="${b}" download>Download</a></div></div>`;
}
function mediaHtml(e) {
  const t = e.data || {},
    a = t.media || {},
    n = e.mediaUrl || a.mediaUrl || t.mediaUrl || "",
    i = mediaSrc(n);
  if (!i) return "";
  const o = (
      a.mimeType ||
      e.dataFormat ||
      "application/octet-stream"
    ).toLowerCase(),
    d = (
      a.previewCategory ||
      e.mediaCompatibility?.previewCategory ||
      (o.startsWith("image/")
        ? "image"
        : o.startsWith("video/")
          ? "video"
          : o.startsWith("audio/")
            ? "audio"
            : o === "application/pdf"
              ? "pdf"
              : o.startsWith("text/")
                ? "text"
                : "file")
    ).toLowerCase(),
    b = esc(e.id || ""),
    L = '<div class="mini mediaLoadError hidden">Preview is loading...</div>',
    c = `milanMediaError('${b}',this)`,
    s = "clearMediaError(this)";
  if (d === "image")
    return `<div class="media" data-record-id="${b}"><img loading="lazy" decoding="async" data-milan-observe="1" src="${esc(i)}" alt="${esc(e.title || "media")}" onload="${s}" onerror="${c}">${L}${fileCardHtml(a, n, "hidden")}</div>`;
  if (d === "video") {
    const p = videoMediaSrc(n),
      k = a.browserPlayable === !1 ? "video/mp4" : o || "video/mp4";
    return `<div class="media" data-record-id="${b}"><video controls preload="none" data-milan-observe="1" playsinline webkit-playsinline x5-playsinline data-milan-inline-only="1" controlsList="nofullscreen nodownload noremoteplayback" onloadedmetadata="${s}" oncanplay="${s}" onplaying="${s}" onerror="${c}"><source src="${esc(p)}" type="${esc(k === "video/quicktime" ? "video/mp4" : k)}"></video>${L}${fileCardHtml(a, n, "hidden")}</div>`;
  }
  return d === "audio"
    ? `<div class="media audioBox" data-record-id="${b}"><audio controls preload="metadata" src="${esc(i)}" type="${esc(o || "audio/mpeg")}" onloadedmetadata="${s}" oncanplay="${s}" onplaying="${s}" onerror="${c}"></audio>${L}${fileCardHtml(a, n, "hidden")}</div>`
    : d === "pdf"
      ? `<div class="media" data-record-id="${b}"><iframe loading="lazy" data-milan-observe="1" data-milan-src="${esc(i)}" title="${esc(a.fileName || e.title || "PDF")}" onload="${s}"></iframe>${L}${fileCardHtml(a, n)}</div>`
      : `<div class="media" data-record-id="${b}">${fileCardHtml(a, n)}${d === "video" ? '<div class="mini" style="padding:0 16px 14px">Video uploaded safely. Preview is still preparing or conversion is unavailable; use Open/Download and refresh after a few seconds.</div>' : ""}</div>`;
}
function postText(e) {
  const t = e.data || {};
  return typeof t == "string"
    ? t
    : t.kind === "media"
      ? t.caption || ""
      : t.text || t.note || t.caption || "";
}
function milanPostRenderFingerprint(e, t) {
  const a = JSON.stringify(e) || "";
  let n = 2166136261,
    i = 2654435769;
  for (let o = 0; o < a.length; o++) {
    const d = a.charCodeAt(o);
    ((n = Math.imul(n ^ d, 16777619)),
      (i = Math.imul(i ^ d, 2246822519)),
      (i ^= i >>> 13));
  }
  return (
    a.length +
    ":" +
    (n >>> 0).toString(36) +
    ":" +
    (i >>> 0).toString(36) +
    ":" +
    (t || "")
  );
}
function renderFeed() {
  const e = $("feed");
  if (!e) return;
  if (!currentFeed.length) {
    ((e.innerHTML =
      '<div class="empty">No posts found. Try creating one or changing filters.</div>'),
      window.__milanPostRenderCache instanceof Map &&
        window.__milanPostRenderCache.clear());
    return;
  }
  const t =
      document.body.classList.contains("native-apk") ||
      /MilanNativeAudio/i.test(navigator.userAgent),
    a = t
      ? currentFeed.slice(0, Number(window.__milanFeedLimit || 10))
      : currentFeed,
    n = new Set(a.map((c) => String(c.id || ""))),
    i = new Map(
      Array.from(e.querySelectorAll("article.post")).map((c) => [
        String(c.id || "").replace(/^post-/, ""),
        c,
      ]),
    ),
    o = new Set(savedIds()),
    d = milanPostRenderFingerprint(
      [
        me?.did || me?.user?.did || me?.data?.user?.did || "",
        me?.email || me?.user?.email || me?.profile?.email || "",
        me?.profile?.display_name ||
          me?.profile?.name ||
          me?.name ||
          me?.display_name ||
          "",
        me?.profile?.avatar || "",
        window.__milanPersistentAvatar || "",
        (() => {
          try {
            return localStorage.getItem("milanAvatar") || "";
          } catch {
            return "";
          }
        })(),
      ],
      "",
    ),
    b =
      window.__milanPostRenderCache instanceof Map
        ? window.__milanPostRenderCache
        : (window.__milanPostRenderCache = new Map());
  (a.forEach((c, s) => {
    const p = String(c.id || ""),
      k = i.get(p),
      D = !!(c.dateModified || c.dateCreated)
        ? milanPostRenderFingerprint(
            c,
            d + "|saved:" + (o.has(c.id) ? "1" : "0"),
          )
        : null;
    if (k && D && b.get(p) === D) {
      i.delete(p);
      return;
    }
    const y = postHtml(c, o);
    if (k) {
      const l = document.createElement("div");
      l.innerHTML = y;
      const g = l.firstElementChild;
      (g
        ? (k.outerHTML !== g.outerHTML && k.replaceWith(g),
          D ? b.set(p, D) : b.delete(p))
        : b.delete(p),
        i.delete(p));
    } else {
      const l = document.createElement("div");
      l.innerHTML = y;
      const g = l.firstElementChild;
      g ? (e.appendChild(g), D ? b.set(p, D) : b.delete(p)) : b.delete(p);
    }
  }),
    i.forEach((c, s) => {
      (c.remove(), b.delete(s));
    }),
    b.forEach((c, s) => {
      n.has(s) || b.delete(s);
    }),
    a.forEach((c, s) => {
      const p = document.getElementById("post-" + String(c.id || ""));
      if (!p) return;
      const k = e.children[s];
      k !== p && e.insertBefore(p, k || null);
    }));
  let L = document.getElementById("nativeLoadMoreBtn");
  (L && L.remove(),
    t &&
      (currentFeed.length > a.length || window.__milanFeedPaging?.hasMore) &&
      ((L = document.createElement("button")),
      (L.className = "nativeLoadMore ghost"),
      (L.id = "nativeLoadMoreBtn"),
      (L.textContent =
        currentFeed.length > a.length
          ? "Show more loaded posts"
          : "Load more posts"),
      (L.onclick = () => {
        const c = Number(window.__milanFeedLimit || 5);
        ((window.__milanFeedLimit = c + 10),
          currentFeed.length > c ? renderFeed() : loadNextFeedPage());
      }),
      e.appendChild(L)));
}
function initMilanMediaObserver() {
  const e = document.getElementById("feed");
  !e ||
    !("IntersectionObserver" in window) ||
    (window.__milanMediaObserver ||
      (window.__milanMediaObserver = new IntersectionObserver(
        (t, a) => {
          for (const n of t) {
            if (!n.isIntersecting) continue;
            const i = n.target;
            if (i.tagName === "VIDEO")
              try {
                i.load();
              } catch {}
            if (i.tagName === "IFRAME") {
              const o = i.getAttribute("data-milan-src");
              (o && !i.getAttribute("src") && i.setAttribute("src", o),
                i.removeAttribute("data-milan-src"));
            }
            (i.removeAttribute("data-milan-observe"), a.unobserve(i));
          }
        },
        { root: null, rootMargin: "300px 0px", threshold: 0.01 },
      )),
    e
      .querySelectorAll(
        "img[data-milan-observe],video[data-milan-observe],iframe[data-milan-observe]",
      )
      .forEach((t) => window.__milanMediaObserver.observe(t)));
}
function postHtml(e, t) {
  const a = { ...(e.ownerProfile || {}) },
    n = String(me?.did || me?.user?.did || me?.data?.user?.did || "").trim(),
    i = String(
      e.owner ||
        e.ownerDid ||
        e.creatorDid ||
        e.authorDid ||
        e.ownerProfile?.did ||
        e.authorProfile?.did ||
        "",
    ).trim(),
    o = String(me?.email || me?.user?.email || me?.profile?.email || "")
      .trim()
      .toLowerCase(),
    d = String(a.email || e.ownerProfile?.email || "")
      .trim()
      .toLowerCase(),
    b = String(
      me?.profile?.display_name ||
        me?.profile?.name ||
        me?.name ||
        me?.display_name ||
        "",
    )
      .trim()
      .toLowerCase(),
    L = String(a.display_name || a.name || "")
      .trim()
      .toLowerCase(),
    c = !!((n && i && n === i) || (o && d && o === d) || (b && L && b === L));
  c &&
    ((a.name =
      a.display_name ||
      a.name ||
      me?.profile?.display_name ||
      me?.profile?.name ||
      me?.name ||
      me?.email?.split("@")[0] ||
      "MILAN User"),
    (a.avatar =
      me?.profile?.avatar ||
      a.avatar ||
      window.__milanPersistentAvatar ||
      localStorage.getItem("milanAvatar") ||
      ""),
    (a.did = n || a.did || i));
  const s = e.social?.reactions?.mine,
    p = (t || new Set(savedIds())).has(e.id),
    k = c
      ? `
      <button type="button"
        onclick="editPost('${e.id}')">
        \u270F\uFE0F Edit
      </button>

      <button type="button"
        onclick="accessPanel('${e.id}')">
        \u{1F510} Access
      </button>

      <button type="button"
        class="milan-delete-post"
        title="Delete this post"
        aria-label="Delete this post"
        onclick="deletePost('${e.id}')">
        \u{1F5D1} Delete
      </button>
    `
      : `
      <button type="button"
        onclick="requestAccess('${esc(e.owner || "")}','${e.id}')">
        \u{1F511} Request
      </button>
    `;
  return `<article class="card post" id="post-${esc(e.id)}">
    <div class="postHead">
      <div class="postUser">
        ${avatarHtml(a)}
        <div>
          <b>${esc(a.name || "MILAN User")}</b>
          <div class="mini">
            ${esc(e.accessMode || "private")}
            \u2022
            ${new Date(e.dateModified || e.dateCreated || Date.now()).toLocaleString()}
            <br>
            <span>
              ${esc((a.did || e.owner || "").slice(0, 44))}${a.did || e.owner ? "..." : ""}
            </span>
            ${
              a.did || e.owner
                ? `<button type="button"
                    class="ghost"
                    onclick="copyText('${esc(a.did || e.owner)}')">
                    Copy DID
                   </button>`
                : ""
            }
          </div>
        </div>
      </div>

      <div>
        ${c ? '<span class="badge">Owner</span>' : '<span class="badge">Visible by permission</span>'}
      </div>
    </div>

    ${mediaHtml(e)}

    <div class="postBody">
      <div class="postTitle">
        ${esc(e.title || "Untitled")}
      </div>

      <div class="postText">
        ${esc(postText(e))}
      </div>

      <div style="margin-top:8px">
        ${(e.tags || []).map((M) => `<span class="badge">#${esc(M)}</span>`).join(" ")}
      </div>
    </div>

    <div class="postMetrics">
      <span class="reactionTotal">
        ${e.social?.reactions?.total || 0} reactions
      </span>

      <span class="commentTotal">
        ${e.social?.commentsCount || 0} comments
      </span>
    </div>

    <div class="reactionBar">
      <button
        class="${s === "like" ? "active" : ""}"
        onclick="react('${e.id}','like',this)">
        \u{1F44D} Like
      </button>

      <button
        class="${s === "love" ? "active" : ""}"
        onclick="react('${e.id}','love',this)">
        \u{1F499} Love
      </button>

      <button
        onclick="openComments('${e.id}')">
        \u{1F4AC} Comment
      </button>

      <button
        onclick="toggleSave('${e.id}',this)">
        ${p ? "\u{1F516} Saved" : "\u{1F516} Save"}
      </button>

      ${k}
    </div>
  </article>`;
}
function updateRecordLocal(e, t, a) {
  const n = currentFeed.findIndex((i) => i.id === e);
  if (n >= 0) {
    currentFeed[n] = { ...currentFeed[n], ...t };
    const i = $("post-" + e);
    i &&
      !(
        a &&
        a.preserveVideo &&
        i.querySelector(".milanUniversalPlayer video")
      ) &&
      (i.outerHTML = postHtml(currentFeed[n]));
  }
}
async function react(e, t, a) {
  try {
    const n = await api("/social/records/" + e + "/reactions", {
        method: "POST",
        body: JSON.stringify({ type: t }),
      }),
      i = currentFeed.find((d) => d.id === e);
    i && ((i.social = i.social || {}), (i.social.reactions = n));
    const o = a.closest(".post");
    ((o.querySelector(".reactionTotal").textContent =
      (n.total || 0) + " reactions"),
      o
        .querySelectorAll(".reactionBar button")
        .forEach((d) => d.classList.remove("active")),
      n.mine === t && a.classList.add("active"),
      loadNotifications(),
      loadSummary());
  } catch (n) {
    toast(n.message);
  }
}
async function openComments(e) {
  try {
    const t = await api("/social/records/" + e + "/comments");
    (($("modalBody").innerHTML =
      `<h2>Comments</h2><div class="comments">${t.map((a) => `<div class="comment">${avatarHtml(a.authorProfile || {})}<div class="bubble"><b>${esc(a.authorProfile?.name || "User")}</b><div>${esc(a.text)}</div><div class="mini">${new Date(a.createdAt).toLocaleString()}</div></div></div>`).join("") || '<div class="empty">No comments yet.</div>'}</div><textarea id="newComment" placeholder="Write a comment"></textarea><br><button onclick="addComment('${e}')">Post comment</button>`),
      $("modalBack").classList.remove("hidden"));
  } catch (t) {
    toast(t.message);
  }
}
async function addComment(e) {
  try {
    const t = $("newComment").value.trim();
    if (!t) return toast("Write a comment first");
    (await api("/social/records/" + e + "/comments", {
      method: "POST",
      body: JSON.stringify({ text: t }),
    }),
      closeModal());
    const a = currentFeed.find((n) => n.id === e);
    if (a) {
      ((a.social = a.social || {}),
        (a.social.commentsCount = Number(a.social.commentsCount || 0) + 1));
      const n = $("post-" + e);
      n &&
        (n.querySelector(".commentTotal").textContent =
          a.social.commentsCount + " comments");
    }
    (toast("Comment posted"), loadNotifications());
  } catch (t) {
    toast(t.message);
  }
}
function accessPanel(e) {
  (($("modalBody").innerHTML =
    `<h2>Update access</h2><p class="mini">The DID box is blank every time. Paste only the DIDs you want to allow now.</p><label>Access mode</label><select id="accessMode"><option value="private">Private</option><option value="public">Public</option><option value="shared_did">Share with DID</option></select><label>Share DIDs</label><textarea id="accessDids" placeholder="Paste DIDs comma separated"></textarea><button onclick="updateAccess('${e}')">Update access</button>`),
    $("modalBack").classList.remove("hidden"));
}
async function updateAccess(e) {
  try {
    const t = $("accessMode").value,
      a = $("accessDids")
        .value.split(",")
        .map((n) => n.trim())
        .filter((n) => n.startsWith("did:"));
    (await api("/records/" + e + "/permissions", {
      method: "PATCH",
      body: JSON.stringify({ accessMode: t, sharedWithDids: a }),
    }),
      closeModal(),
      toast("Access updated"),
      mediaPlaying() ? loadSummary() : await loadFeed());
  } catch (t) {
    toast(t.message);
  }
}
function editPost(e) {
  const t = currentFeed.find((n) => n.id === e);
  if (!t) return;
  const a = (t.tags || []).join(", ");
  (($("modalBody").innerHTML =
    `<h2>Edit post</h2><label>Title</label><input id="editTitle" value="${esc(t.title || "")}"><label>Caption / Text</label><textarea id="editText">${esc(postText(t))}</textarea><label>Tags</label><input id="editTags" value="${esc(a)}"><p class="mini">Media file is preserved while editing title, text or tags.</p><button onclick="saveEdit('${e}')">Save changes</button>`),
    $("modalBack").classList.remove("hidden"));
}
async function saveEdit(e) {
  try {
    const t = currentFeed.find((d) => d.id === e),
      a = $("editText").value,
      n = $("editTags")
        .value.split(",")
        .map((d) => d.trim())
        .filter(Boolean);
    let i = t.data;
    i =
      i && i.kind === "media"
        ? { ...i, caption: a }
        : { ...(typeof i == "object" ? i : {}), text: a, tags: n };
    const o = await api("/records/" + e, {
      method: "PUT",
      body: JSON.stringify({ title: $("editTitle").value, data: i, tags: n }),
    });
    (closeModal(), updateRecordLocal(e, o), toast("Post updated"));
  } catch (t) {
    toast(t.message);
  }
}
async function deletePost(e) {
  if (confirm("Delete this post permanently from DWN?"))
    try {
      (await api("/records/" + encodeURIComponent(e), { method: "DELETE" }),
        (currentFeed = currentFeed.filter((a) => a.id !== e)));
      const t = $("post-" + e);
      (t && t.remove(),
        renderFeed(),
        toast("Post deleted from DWN"),
        await loadSummary());
    } catch (t) {
      toast(t.message || "Could not delete post");
    }
}
function sharePanel(e) {
  accessPanel(e);
}
async function requestAccess(e, t) {
  try {
    (await api("/requests", {
      method: "POST",
      body: JSON.stringify({
        toDid: e,
        recordId: t,
        message: "Please allow access to this MILAN record.",
      }),
    }),
      toast("Access request sent"));
  } catch (a) {
    toast(a.message);
  }
}
async function publish() {
  try {
    const e = $("mediaFile").files[0],
      t = $("privacy").value,
      a = $("shareDids")
        .value.split(",")
        .map((o) => o.trim())
        .filter((o) => o.startsWith("did:")),
      n = $("tagsInput")
        .value.split(",")
        .map((o) => o.trim())
        .filter(Boolean);
    if (t === "shared_did" && !a.length)
      throw new Error("Paste at least one DID for shared post");
    let i;
    (e
      ? (i = await apiUpload("/records/media", e, {
          title: $("postTitle").value || e.name,
          caption: $("postText").value,
          accessMode: t,
          sharedWithDids: a,
          tags: n,
        }))
      : (i = await api("/records", {
          method: "POST",
          body: JSON.stringify({
            title: $("postTitle").value || "MILAN Post",
            data: { text: $("postText").value, tags: n },
            dataFormat: "application/json",
            accessMode: t,
            sharedWithDids: a,
            tags: n,
          }),
        })),
      i &&
        i.id &&
        ((i.__milanPendingAt = Date.now()),
        (window.__milanPendingPosts = window.__milanPendingPosts || []),
        (window.__milanPendingPosts = [
          i,
          ...window.__milanPendingPosts.filter((o) => o.id !== i.id),
        ]),
        (currentFeed = [i, ...currentFeed.filter((o) => o.id !== i.id)]),
        renderFeed()),
      ($("postTitle").value = ""),
      ($("postText").value = ""),
      ($("mediaFile").value = ""),
      ($("tagsInput").value = ""),
      ($("shareDids").value = ""),
      ($("privacy").value = "private"),
      $("shareBox").classList.add("hidden"),
      toast("Post published"),
      recoverMobileScroll(),
      setTimeout(() => {
        Promise.resolve(loadFeed()).catch((o) => {
          console.warn(
            "[MILAN] Background feed refresh skipped:",
            o?.message || o,
          );
        });
      }, 150),
      Promise.resolve(loadSummary()).catch(() => {}));
  } catch (e) {
    (console.error("[MILAN] Publish failed:", e),
      toast(e?.message || "Post could not be published"));
  }
}
function peopleActions(e) {
  const t = esc(e.did || ""),
    a = esc(e.connectionId || ""),
    n = String(e.name || "this user")
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'");
  let i = "";
  return (
    e.connectionStatus === "none" || e.connectionStatus === "rejected"
      ? (i = `<button class="friend-add" type="button" title="Add Friend" aria-label="Add Friend" onclick="sendConnect('${t}')">\u2795 <span>Add Friend</span></button>`)
      : e.connectionStatus === "sent"
        ? (i =
            '<button class="friend-pending" type="button" disabled title="Friend request sent" aria-label="Friend request sent">\u23F3 <span>Request sent</span></button>')
        : e.connectionStatus === "received"
          ? (i = `<div class="friend-request-box" aria-label="Incoming friend request">
      <span class="friend-request-label">Friend request</span>
      <div class="friend-request-actions">
        <button class="friend-action friend-accept" type="button" title="Accept friend request" aria-label="Accept friend request" onclick="approveConnect('${a}','${n}')">\u2713</button>
        <button class="friend-action friend-decline" type="button" title="Decline friend request" aria-label="Decline friend request" onclick="rejectConnect('${a}')">\u2715</button>
      </div>
    </div>`)
          : e.connectionStatus === "friends" &&
            (i =
              '<span class="friend-connected" aria-label="Friends">\u2713 Friends</span>'),
    `<div class="personActions">${i}<div class="actionRow"><button class="ghost" onclick="copyText('${t}')">\u{1F4CB} DID</button><button class="soft" onclick="requestData('${t}')">\u{1F510} Request</button></div></div>`
  );
}
async function sendConnect(e) {
  try {
    (await api("/connections", {
      method: "POST",
      body: JSON.stringify({
        toDid: e,
        message: "I would like to connect with you on MILAN.",
      }),
    }),
      toast("Friend request sent"),
      await loadPeople(),
      await loadSummary(),
      await loadNotifications());
  } catch (t) {
    toast(t.message);
  }
}
async function approveConnect(e, t = "this user") {
  try {
    (await api("/connections/" + e + "/approve", { method: "PATCH" }),
      await loadPeople(),
      await loadFeed(),
      await loadSummary(),
      await loadNotifications(),
      toast("You are now friends with " + t));
  } catch (a) {
    toast(a.message);
  }
}
async function rejectConnect(e) {
  try {
    (await api("/connections/" + e + "/reject", { method: "PATCH" }),
      await loadPeople(),
      await loadSummary(),
      await loadNotifications(),
      toast("Friend request declined"));
  } catch (t) {
    toast(t.message);
  }
}
async function loadPeople() {
  try {
    const e = (
        $("peopleSearch")?.value ||
        $("globalSearch").value ||
        ""
      ).trim(),
      t = await api("/social/people");
    people = e ? await api("/social/people?q=" + encodeURIComponent(e)) : t;
    const a = (o) =>
        `<div class="person"><div class="personMain">${avatarHtml(o)}<div class="personInfo"><b>${esc(o.name || "MILAN User")}</b><div class="mini"><span class="personDid" title="${esc(o.did || "")}">${esc(o.did || "")}</span><div class="personMeta"><span class="badge">${esc(o.connectionStatus || "none")}</span></div></div></div></div>${peopleActions(o)}</div>`,
      n = $("peopleList");
    n &&
      (n.classList.toggle("empty", !people.length),
      (n.innerHTML = people.length
        ? people.map(a).join("")
        : '<div class="empty">No people found.</div>'));
    const i = $("peopleConnectList");
    i &&
      (i.classList.remove("empty"),
      (i.innerHTML = ""),
      t.forEach((o) => {
        const d = document.createElement("div");
        ((d.innerHTML = a(o)), i.appendChild(d.firstElementChild));
      }),
      t.length ||
        (i.classList.add("empty"),
        (i.innerHTML = '<div class="empty">No people found.</div>')));
  } catch (e) {
    ($("peopleList") &&
      ($("peopleList").innerHTML =
        '<div class="empty">' + esc(e.message) + "</div>"),
      $("peopleConnectList") &&
        ($("peopleConnectList").innerHTML =
          '<div class="empty">' + esc(e.message) + "</div>"));
  }
}
async function loadNotifications() {
  try {
    ((lastNotifications = await api("/social/notifications")),
      ($("notifList").innerHTML =
        lastNotifications
          .slice(0, 8)
          .map(
            (e) =>
              `<div class="bubble"><b>${esc(e.type)}</b><div class="mini">${new Date(e.createdAt).toLocaleString()} \u2022 ${esc((e.actorDid || "").slice(0, 35))}</div></div>`,
          )
          .join("") || '<div class="mini">No notifications.</div>'));
  } catch {}
}
function savedIds() {
  try {
    return JSON.parse(localStorage.getItem("milanSavedIds") || "[]");
  } catch {
    return [];
  }
}
function setSavedIds(e) {
  localStorage.setItem("milanSavedIds", JSON.stringify(e.slice(0, 200)));
}
function toggleSave(e, t) {
  let a = savedIds();
  ((a = a.includes(e) ? a.filter((n) => n !== e) : [e, ...a]),
    setSavedIds(a),
    (t.textContent = a.includes(e) ? "\u{1F516} Saved" : "\u{1F516} Save"),
    renderSaved(),
    toast(a.includes(e) ? "Saved" : "Removed from saved"));
}
function renderSaved() {
  const e = savedIds(),
    t = currentFeed.filter((a) => e.includes(a.id)).slice(0, 6);
  $("savedList").innerHTML = t.length
    ? t
        .map(
          (a) =>
            `<div class="bubble"><b>${esc(a.title || "Saved post")}</b><div class="mini">${esc(a.accessMode)}</div></div>`,
        )
        .join("")
    : '<div class="mini">Save posts to see them here.</div>';
}
function openProfile() {
  const e = me.profile || {};
  (($("modalBody").innerHTML =
    `<h2>Edit Profile</h2><label>Name</label><input id="editName" value="${esc(e.display_name || "")}"><label>Bio</label><textarea id="editBio">${esc(e.bio || "")}</textarea><label>Website</label><input id="editWebsite" value="${esc(e.website || "")}"><label>Profile picture</label><input id="profilePicFile" type="file" accept="image/*"><div class="mini">Upload a small profile picture. It is stored in your profile for this demo.</div><br><button onclick="saveProfile()">Save profile</button>`),
    $("modalBack").classList.remove("hidden"));
}
function fileToDataUrl(e) {
  return new Promise((t, a) => {
    const n = new FileReader();
    ((n.onload = () => t(n.result)), (n.onerror = a), n.readAsDataURL(e));
  });
}
async function saveProfile() {
  try {
    const e = {
        display_name: $("editName").value,
        bio: $("editBio").value,
        website: $("editWebsite").value,
      },
      t = $("profilePicFile").files[0];
    let a;
    if (t) {
      if (typeof window.milanUploadProfileAvatar != "function")
        throw new Error(
          "The verified profile-picture uploader is unavailable. Refresh the page and try again.",
        );
      a = await window.milanUploadProfileAvatar(t, e);
    } else
      a = await api("/profile", { method: "PUT", body: JSON.stringify(e) });
    ((me.profile = { ...(me.profile || {}), ...a }),
      closeModal(),
      renderMe(),
      loadFeed(),
      toast("Profile updated"));
  } catch (e) {
    toast(e.message);
  }
}
function openPrivacyCenter() {
  (($("modalBody").innerHTML =
    "<h2>Privacy Center</h2><p>MILAN keeps posts private by default. Use Public or Share with DID only when you choose.</p><ul><li>Private: only you</li><li>Public: visible in public feed</li><li>Share with DID: selected people only</li></ul>"),
    $("modalBack").classList.remove("hidden"));
}
function closeModal() {
  $("modalBack").classList.add("hidden");
}
function copyText(e) {
  (navigator.clipboard.writeText(e || ""), toast("Copied"));
}
function startBackgroundUpdates() {
  if (window.__milanTick) return;
  const t =
      document.body.classList.contains("native-apk") ||
      /MilanNativeAudio/i.test(navigator.userAgent)
        ? 12e4
        : 3e4,
    a = () => {
      !token ||
        document.hidden ||
        mediaPlaying() ||
        (!window.__milanLivePushActive &&
          !window.__milanLivePollingActive &&
          (loadNotifications(), loadSummary()));
    };
  if (((window.__milanTick = setInterval(a, t)), !window.__milanPeopleTick)) {
    const n = () => {
      !token ||
        document.hidden ||
        mediaPlaying() ||
        loadPeople().catch(() => {});
    };
    window.__milanPeopleTick = setInterval(n, 6e4);
  }
  if (
    (document.addEventListener(
      "visibilitychange",
      () => {
        document.hidden ||
          (requestAnimationFrame(a),
          loadPeople().catch(() => {}),
          !window.__milanLivePushActive &&
            !window.__milanLivePollingActive &&
            loadNotifications());
      },
      { passive: !0 },
    ),
    !window.__milanEvents && token && typeof EventSource < "u")
  )
    try {
      const n = new EventSource(
        "/api/events?token=" + encodeURIComponent(token),
      );
      ((window.__milanEvents = n),
        (n.onmessage = (i) => {
          try {
            const o = JSON.parse(i.data || "{}"),
              d = String(o.type || ""),
              b = String(o.notifType || "");
            if (d !== "notify") return;
            b === "connection_request"
              ? toast("New friend request")
              : b === "connection_approved"
                ? toast("Friend request accepted")
                : b === "connection_rejected" &&
                  toast("Friend request declined");
            const L =
                b === "chat_typing" ||
                b === "chat_read" ||
                b === "chat_message",
              c =
                b === "connection_request" ||
                b === "connection_approved" ||
                b === "connection_rejected",
              s = b === "comment" || b === "reaction";
            (!L &&
              !window.__milanLivePushActive &&
              !window.__milanLivePollingActive &&
              (Promise.resolve(loadNotifications()).catch(() => {}),
              Promise.resolve(loadSummary()).catch(() => {})),
              c && Promise.resolve(loadPeople()).catch(() => {}),
              s &&
                typeof loadFeed == "function" &&
                Promise.resolve(loadFeed()).catch(() => {}));
          } catch {}
        }),
        (n.onerror = () => {}));
    } catch {}
  requestAnimationFrame(a);
}
(applyTheme(localStorage.getItem("milanTheme") || "dark"),
  (window.showAppShellSafe = showAppShellSafe),
  (window.showAuth = showAuth),
  window.addEventListener("error", () => {
    const e = document.getElementById("authView"),
      t = document.getElementById("appView");
    e &&
      t &&
      e.classList.contains("hidden") &&
      t.classList.contains("hidden") &&
      e.classList.remove("hidden");
  }),
  (window.boot = boot),
  document.querySelectorAll("[data-auth]").forEach(
    (e) =>
      (e.onclick = () => {
        (document
          .querySelectorAll("[data-auth]")
          .forEach((n) => n.classList.remove("active")),
          e.classList.add("active"));
        const t = $("loginBox"),
          a = $("registerBox");
        (t && t.classList.toggle("hidden", e.dataset.auth !== "login"),
          a && a.classList.toggle("hidden", e.dataset.auth !== "register"));
      }),
  ));
const logoutBtn = $("logoutBtn");
logoutBtn &&
  (logoutBtn.onclick = () => {
    (localStorage.removeItem("milan_token"),
      localStorage.removeItem("milanBootCache"),
      document.documentElement.classList.remove(
        "milan-token-present",
        "milan-fast-open",
        "milan-instant-app",
      ),
      location.pathname !== "/" && (window.location.href = "/"));
  });
const publishBtn = $("publishBtn");
publishBtn && (publishBtn.onclick = publish);
const refreshBtn = $("refreshBtn");
refreshBtn &&
  (refreshBtn.onclick = () => {
    (loadFeed(), loadSummary(), loadPeople(), loadNotifications());
  });
const privacy = $("privacy");
privacy &&
  (privacy.onchange = () => {
    const e = $("shareBox"),
      t = $("shareDids");
    (e && e.classList.toggle("hidden", privacy.value !== "shared_did"),
      privacy.value !== "shared_did" && t && (t.value = ""));
  });
const milanDebounce = (e, t = 450) => {
    let a;
    return function () {
      (clearTimeout(a), (a = setTimeout(e, t)));
    };
  },
  peopleSearch = $("peopleSearch");
peopleSearch && (peopleSearch.oninput = milanDebounce(() => loadPeople(), 500));
const globalSearch = $("globalSearch");
globalSearch &&
  (globalSearch.oninput = milanDebounce(() => {
    ((window.__milanFeedLimit = 10),
      loadFeed(),
      setTimeout(() => loadPeople(), 300));
  }, 550));
const filterAccess = $("filterAccess");
filterAccess &&
  (filterAccess.onchange = () => {
    ((window.__milanFeedLimit = 10), loadFeed());
  });
const filterType = $("filterType");
(filterType &&
  (filterType.onchange = () => {
    ((window.__milanFeedLimit = 10), loadFeed());
  }),
  document.querySelectorAll("[data-scope]").forEach(
    (e) =>
      (e.onclick = () => {
        (document
          .querySelectorAll("[data-scope]")
          .forEach((t) => t.classList.remove("active")),
          e.classList.add("active"),
          (currentScope = e.dataset.scope),
          loadFeed());
      }),
  ));
const profileBtn = $("profileBtn");
profileBtn && (profileBtn.onclick = openProfile);
const copyDidBtn = $("copyDidBtn");
copyDidBtn && (copyDidBtn.onclick = () => copyText(me?.did));
const themeBtn = $("themeBtn");
themeBtn && (themeBtn.onclick = toggleTheme);
const markReadBtn = $("markReadBtn");
(markReadBtn &&
  (markReadBtn.onclick = async () => {
    for (const e of lastNotifications.slice(0, 8))
      e.read ||
        (await api("/social/notifications/" + e.id + "/read", {
          method: "PATCH",
        }));
    (toast("Notifications marked"), loadNotifications(), loadSummary());
  }),
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      requestAnimationFrame(() => boot());
    },
    { once: !0 },
  ),
  (function () {
    let e = !1,
      t = null,
      a = !1,
      n = null,
      i = null;
    function o(y) {
      return document.getElementById(y);
    }
    function d() {
      return Array.from(document.querySelectorAll("video,audio"));
    }
    function b(y) {
      if (!y || !y.getBoundingClientRect) return 0;
      const l = y.getBoundingClientRect(),
        g = window.innerHeight || document.documentElement.clientHeight || 1,
        v = window.innerWidth || document.documentElement.clientWidth || 1;
      return l.width <= 0 || l.height <= 0
        ? 0
        : (Math.max(0, Math.min(l.bottom, g) - Math.max(l.top, 0)) *
            Math.max(0, Math.min(l.right, v) - Math.max(l.top, 0))) /
            Math.max(1, l.width * l.height);
    }
    function L(y) {
      try {
        y && !y.paused && y.pause();
      } catch {}
    }
    function c(y) {
      d().forEach((l) => {
        l !== y && L(l);
      });
    }
    function s() {
      let y = null,
        l = 0;
      return (
        Array.from(document.querySelectorAll("video")).forEach((g) => {
          const v = b(g);
          v > l && ((l = v), (y = g));
        }),
        l >= 0.55 ? y : null
      );
    }
    function p(y) {
      try {
        if (!y || (y.tagName !== "VIDEO" && y.tagName !== "AUDIO")) return;
        if (
          (y.removeAttribute("muted"),
          (y.defaultMuted = !1),
          (y.muted = !1),
          Number(y.volume || 0) <= 0.05 && (y.volume = 1),
          y.tagName === "VIDEO")
        ) {
          try {
            ((y.controls = !0), y.setAttribute("controls", ""));
          } catch {}
          try {
            (y.setAttribute("playsinline", ""),
              y.setAttribute("webkit-playsinline", ""));
          } catch {}
          try {
            y.setAttribute("controlsList", "nodownload noremoteplayback");
          } catch {}
          try {
            ((y.disablePictureInPicture = !1), (y.disableRemotePlayback = !1));
          } catch {}
          try {
            y.setAttribute("x-webkit-airplay", "deny");
          } catch {}
        } else y.setAttribute("controls", "");
        (async function () {
          try {
            "wakeLock" in navigator &&
              !i &&
              ((i = await navigator.wakeLock.request("screen")),
              i.addEventListener("release", () => {
                i = null;
              }));
          } catch {}
        })();
        try {
          if ("mediaSession" in navigator) {
            const l = y.closest(".post"),
              g =
                l?.querySelector(".postTitle")?.textContent?.trim() ||
                document.title ||
                "MILAN Video";
            ((navigator.mediaSession.metadata = new MediaMetadata({
              title: g,
              artist: "MILAN",
              album: "MILAN App",
            })),
              (navigator.mediaSession.playbackState = y.paused
                ? "paused"
                : "playing"));
          }
        } catch {}
      } catch {}
    }
    function k() {
      clearTimeout(n);
    }
    function M() {
      (d().forEach((y) => {
        if (y.dataset.milanComfortAttached !== "1") {
          if (((y.dataset.milanComfortAttached = "1"), y.tagName === "VIDEO"))
            try {
              y.setAttribute("playsinline", "");
            } catch {}
          ((y.preload =
            y.tagName === "VIDEO" ? "metadata" : y.preload || "metadata"),
            p(y),
            y.addEventListener(
              "play",
              () => {
                ((a = !0), p(y), c(y));
              },
              !0,
            ),
            y.addEventListener(
              "playing",
              () => {
                p(y);
              },
              !0,
            ),
            y.addEventListener(
              "click",
              () => {
                ((a = !0), p(y), c(y));
              },
              !0,
            ),
            y.addEventListener(
              "pointerdown",
              () => {
                ((a = !0), p(y));
              },
              { passive: !0 },
            ),
            y.addEventListener(
              "touchend",
              () => {
                ((a = !0), p(y));
              },
              { passive: !0 },
            ),
            y.addEventListener(
              "volumechange",
              () => {
                y.dataset.allowUserMute !== "1" &&
                  (y.muted || Number(y.volume || 0) <= 0.05) &&
                  p(y);
              },
              !0,
            ));
        }
      }),
        t && t.disconnect(),
        (t = new IntersectionObserver(
          (y, l) => {
            y.forEach((g) => {
              if (g.isIntersecting) {
                try {
                  p(g.target);
                } catch {}
                try {
                  l.unobserve(g.target);
                } catch {}
              }
            });
          },
          { threshold: 0.01, rootMargin: "0px 0px" },
        )),
        d().forEach((y) => {
          try {
            t.observe(y);
          } catch {}
        }));
    }
    (recoverMobileScroll(),
      (window.milanVideoSoundReady = function (y) {
        p(y);
      }),
      (window.milanEnterNativeRecorderPlayer = function (y) {
        try {
          return (y && y.tagName, !1);
        } catch {
          return !1;
        }
      }),
      (window.milanPauseAllMedia = function () {
        d().forEach(L);
      }),
      (window.milanAttachMediaComfort = M));
    const D = window.renderFeed;
    ((window.renderFeed = function () {
      (D && D(), requestAnimationFrame(() => setTimeout(M, 40)));
    }),
      (window.publish = async function () {
        const y = o("publishBtn");
        if (e) toast("Publishing already in progress. Please wait...");
        else {
          ((e = !0),
            y &&
              ((y.disabled = !0),
              (y.dataset.oldText = y.textContent),
              (y.textContent = "Publishing..."),
              y.classList.add("loading")));
          try {
            const l = o("mediaFile") && o("mediaFile").files[0],
              g = o("privacy") ? o("privacy").value : "private",
              v = (o("shareDids") ? o("shareDids").value : "")
                .split(",")
                .map((T) => T.trim())
                .filter((T) => T.startsWith("did:")),
              x = (o("tagsInput") ? o("tagsInput").value : "")
                .split(",")
                .map((T) => T.trim())
                .filter(Boolean);
            if (g === "shared_did" && !v.length)
              throw new Error("Paste at least one DID for shared post");
            if (l)
              await apiUpload(
                "/records/media",
                l,
                {
                  title: (o("postTitle") && o("postTitle").value) || l.name,
                  caption: (o("postText") && o("postText").value) || "",
                  accessMode: g,
                  sharedWithDids: v,
                  tags: x,
                },
                (T) => {
                  y &&
                    (y.textContent =
                      T < 100
                        ? "Uploading " + Math.round(T) + "%"
                        : "Processing...");
                },
              );
            else {
              const T = (o("postText") && o("postText").value) || "";
              if (
                !(T.trim() || (o("postTitle") && o("postTitle").value.trim()))
              )
                throw new Error("Write something or choose media first.");
              await api("/records", {
                method: "POST",
                body: JSON.stringify({
                  title:
                    (o("postTitle") && o("postTitle").value) || "MILAN Post",
                  data: { text: T, tags: x },
                  dataFormat: "application/json",
                  accessMode: g,
                  sharedWithDids: v,
                  tags: x,
                }),
              });
            }
            ([
              "postTitle",
              "postText",
              "mediaFile",
              "tagsInput",
              "shareDids",
            ].forEach((T) => {
              const r = o(T);
              r && (r.value = "");
            }),
              o("privacy") && (o("privacy").value = "private"),
              o("shareBox") && o("shareBox").classList.add("hidden"),
              toast("Post published"),
              await loadFeed(),
              await loadSummary(),
              M(),
              recoverMobileScroll());
          } catch (l) {
            toast(l.message || "Publish failed");
          } finally {
            ((e = !1),
              y &&
                ((y.disabled = !1),
                (y.textContent = y.dataset.oldText || "Publish"),
                y.classList.remove("loading")));
          }
        }
      }),
      document.addEventListener(
        "keydown",
        function (y) {
          if (
            y.key !== "Enter" ||
            ((l = y.target) &&
              (l.tagName === "INPUT" ||
                l.tagName === "TEXTAREA" ||
                l.isContentEditable ||
                l.tagName === "SELECT"))
          )
            return;
          var l;
          const g =
            document.activeElement && document.activeElement.tagName === "VIDEO"
              ? document.activeElement
              : s();
          g &&
            (y.preventDefault(),
            y.stopPropagation(),
            (a = !0),
            c(g),
            g.paused ? g.play().catch(() => {}) : g.pause());
        },
        !0,
      ),
      document.addEventListener(
        "play",
        function (y) {
          !y.target ||
            (y.target.tagName !== "VIDEO" && y.target.tagName !== "AUDIO") ||
            ((a = !0), c(y.target));
        },
        !0,
      ),
      document.addEventListener("pause", function () {}, !0),
      window.addEventListener("scroll", k, { passive: !0 }),
      window.addEventListener("wheel", k, { passive: !0 }),
      window.addEventListener("touchmove", k, { passive: !0 }),
      window.addEventListener("resize", k, { passive: !0 }),
      document.addEventListener("visibilitychange", () => {
        document.hidden || d().forEach(p);
      }),
      o("publishBtn") && (o("publishBtn").onclick = window.publish),
      setTimeout(async () => {
        const y = o("publishBtn");
        (y &&
          ((y.onclick = window.publish),
          y.addEventListener(
            "click",
            function (l) {
              e && (l.preventDefault(), l.stopImmediatePropagation());
            },
            !0,
          )),
          M());
      }, 250));
  })(),
  (function () {
    if (window.__milanUniversalVideoV66) return;
    window.__milanUniversalVideoV66 = !0;
    const e = window.mediaHtml,
      t = {};
    try {
      const r = document.createElement("style");
      ((r.textContent =
        ".milanUniversalPlayer{position:relative;background:#050915;overflow:hidden}.milanUniversalPlayer video{display:block;width:100%;max-height:72vh;min-height:220px;background:#020617;object-fit:contain}.milanVideoOverlay{position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;padding:18px;color:#e5e7eb;background:linear-gradient(180deg,rgba(2,6,23,.28),rgba(2,6,23,.70));pointer-events:none}.milanUniversalPlayer.loading .milanVideoOverlay{display:flex}.milanVideoOverlay .loader{width:42px;height:42px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#fff;margin:0 auto 10px;animation:milanSpin .9s linear infinite}.milanVideoFallback{display:none;padding:10px 14px;border-top:1px solid var(--line);background:rgba(255,255,255,.035);color:var(--muted)}.milanUniversalPlayer.failed .milanVideoFallback{display:block}.milanVideoFallback a{display:inline-flex;margin:8px 8px 0 0;border:1px solid var(--line);border-radius:999px;padding:8px 12px;color:var(--text);text-decoration:none}.milanUniversalPlayer .fileCard{display:none!important}.milanUniversalPlayer.loading .milanVideoOverlay[data-milan-loading-message]::after{content:attr(data-milan-loading-message);position:absolute;left:5%;right:5%;bottom:13%;font-size:14px;font-weight:600;line-height:1.35;text-shadow:0 1px 5px #000}@keyframes milanSpin{to{transform:rotate(360deg)}}"),
        document.head.appendChild(r));
    } catch {}
    function a(r, u, m) {
      const w = String(r || "");
      return w
        ? w +
            (w.includes("?") ? "&" : "?") +
            encodeURIComponent(u) +
            "=" +
            encodeURIComponent(m ?? "")
        : "";
    }
    function n(r) {
      return r && r.closest ? r.closest(".milanUniversalPlayer") : null;
    }
    function i(r, u) {
      try {
        const m = n(r);
        m && m.classList.toggle("loading", !!u);
      } catch {}
    }
    function o(r, u) {
      try {
        const m = n(r);
        m &&
          (m.classList.toggle("failed", !!u),
          m.classList.toggle("loading", !1));
      } catch {}
    }
    function d(r) {
      try {
        const u = Number(r.duration);
        return r.readyState >= 1 && Number.isFinite(u) && u > 0;
      } catch {
        return !1;
      }
    }
    const b = new Map(),
      L = new Set();
    function c(r) {
      try {
        const u = r && r.dataset && r.dataset.milanTempBlobUrl;
        u &&
          (URL.revokeObjectURL(u),
          b.delete(u),
          delete r.dataset.milanTempBlobUrl);
      } catch {}
    }
    function s(r, u) {
      try {
        const m = n(r);
        if (!m) return;
        const w = m.querySelector(".milanVideoOverlay") || m;
        u
          ? w.setAttribute("data-milan-loading-message", u)
          : w.removeAttribute("data-milan-loading-message");
      } catch {}
    }
    function p() {
      try {
        for (const r of L)
          if (!(r && r.isConnected)) {
            try {
              g && g.unobserve(r);
            } catch {}
            try {
              v && v.unobserve(r);
            } catch {}
            L.delete(r);
          }
        for (const [r, u] of b)
          if (!u || !u.isConnected) {
            try {
              URL.revokeObjectURL(r);
            } catch {}
            (b.delete(r), u && u.dataset && delete u.dataset.milanTempBlobUrl);
          }
      } catch {}
    }
    async function k(r, u) {
      const m =
        r && r.body && typeof r.body.getReader == "function"
          ? r.body.getReader()
          : null;
      if (!m) throw new Error("Streaming video download unavailable");
      const w = [];
      let f = 0;
      try {
        for (;;) {
          const E = await m.read();
          if (E.done) break;
          const I = E.value,
            R = Number(I && (I.byteLength ?? I.length));
          if (!Number.isSafeInteger(R) || R < 0) {
            try {
              await m.cancel("Invalid video chunk");
            } catch {}
            throw new Error("Invalid video chunk");
          }
          if (((f += R), f > u)) {
            try {
              await m.cancel("Temporary video buffer limit exceeded");
            } catch {}
            throw new Error("Temporary video exceeds playback buffer limit");
          }
          w.push(I);
        }
      } finally {
        try {
          m.releaseLock();
        } catch {}
      }
      const S = String(
        (r.headers &&
          typeof r.headers.get == "function" &&
          r.headers.get("content-type")) ||
          "video/mp4",
      );
      return new Blob(w, { type: S });
    }
    try {
      (typeof MutationObserver == "function" &&
        document.documentElement &&
        new MutationObserver(p).observe(document.documentElement, {
          childList: !0,
          subtree: !0,
        }),
        window.addEventListener("pagehide", (r) => {
          if (!(r && r.persisted)) {
            for (const [u] of b)
              try {
                URL.revokeObjectURL(u);
              } catch {}
            b.clear();
          }
        }));
    } catch {}
    function M(r, u) {
      try {
        c(r);
        const m = r.querySelector("source"),
          w = a(u, "r", Date.now());
        (m ? m.setAttribute("src", w) : r.setAttribute("src", w), r.load());
      } catch {}
    }
    function D(r, u) {
      try {
        if (!u || !u.record || typeof updateRecordLocal != "function") return;
        const m = document.getElementById("post-" + r),
          w = m && m.querySelector(".milanUniversalPlayer video"),
          f = w && w.closest(".milanUniversalPlayer"),
          S = !!(
            w &&
            (!w.paused ||
              (f && f.classList.contains("loading")) ||
              w.dataset.watchdogStarted === "1" ||
              w.dataset.healReloaded === "1" ||
              w.dataset.errorCount)
          );
        updateRecordLocal(r, u.record, { preserveVideo: S });
      } catch {}
    }
    async function y(r, u, m) {
      if (
        ((m = Number(m || 0)),
        !(
          !r ||
          !u ||
          r.dataset.milanDirectLoading === "1" ||
          r.dataset.milanDirectReady === "1" ||
          r.dataset.milanDirectFallback === "1"
        ))
      ) {
        ((r.dataset.milanDirectLoading = "1"), i(r, !0));
        try {
          if (typeof api != "function")
            throw new Error("Playback API unavailable");
          const w = await api(
            "/records/" + encodeURIComponent(u) + "/media/playback-url",
          );
          if (w && w.ready === !1 && w.processing === !0) {
            if (m < 60) {
              setTimeout(() => y(r, u, m + 1), Number(w.retryAfterMs) || 2500);
              return;
            }
            throw new Error("Video conversion is taking too long");
          }
          const f = String((w && w.url) || "");
          if (w && w.ready === !1 && w.processing === !1) {
            const I = String(w.processingStatus || "").toLowerCase(),
              R = r.querySelector("source[data-milan-direct-source],source"),
              C = String(r.getAttribute("data-base-src") || "");
            if (I === "ready" && R && C) {
              ((r.dataset.milanDirectFallback = "1"),
                (r.dataset.milanDirectReady = ""),
                R.setAttribute("src", C),
                i(r, !1),
                r.load());
              return;
            }
            const N = new Error("Browser-safe video is unavailable");
            throw ((N.milanTerminal = !0), N);
          }
          if (!w || w.ready !== !0 || !/^https?:\/\/\S+$/i.test(f))
            throw new Error("Browser-safe video is not ready");
          if (r.dataset.milanDirectFallback === "1") return;
          const S = r.querySelector("source[data-milan-direct-source],source");
          if (!S) throw new Error("Video source unavailable");
          const E = String(r.getAttribute("data-base-src") || "");
          (S.setAttribute("src", f),
            (r.dataset.milanDirectReady = "1"),
            (r.dataset.milanDirectStorageReady = "1"),
            (r.dataset.milanProxyFallback = E),
            i(r, !1),
            r.load());
        } catch (w) {
          if (!(w && w.milanTerminal) && m < 10) {
            setTimeout(
              () => y(r, u, m + 1),
              Number(w && w.retryAfterMs) || 2500,
            );
            return;
          }
          const f = r.querySelector("source[data-milan-direct-source],source"),
            S = r.getAttribute("data-base-src") || "";
          f && S
            ? ((r.dataset.milanDirectFallback = "1"),
              (r.dataset.milanDirectReady = ""),
              f.setAttribute("src", S),
              i(r, !1),
              r.load())
            : (i(r, !1), o(r, !0));
        } finally {
          delete r.dataset.milanDirectLoading;
        }
      }
    }
    function l() {
      const r =
          navigator.connection ||
          navigator.mozConnection ||
          navigator.webkitConnection,
        u = String((r && r.effectiveType) || "").toLowerCase(),
        m = Number((r && r.downlink) || 0),
        w = Number((r && r.rtt) || 0);
      return r && (r.saveData || /^(slow-2g|2g)$/i.test(u))
        ? "150px 0px"
        : r && (u === "3g" || (m > 0 && m <= 1.5) || w >= 500)
          ? "350px 0px"
          : r && m >= 5 && (!w || w <= 150)
            ? "900px 0px"
            : "700px 0px";
    }
    const g =
        typeof IntersectionObserver == "function"
          ? new IntersectionObserver(
              (r) => {
                r.forEach((u) => {
                  if (!u.isIntersecting) return;
                  g.unobserve(u.target);
                  const m =
                    u.target
                      .closest(".milanUniversalPlayer")
                      ?.getAttribute("data-record-id") || "";
                  m && y(u.target, m);
                });
              },
              { rootMargin: l() },
            )
          : null,
      v =
        typeof IntersectionObserver == "function"
          ? new IntersectionObserver(
              (r) => {
                r.forEach((u) => {
                  const m = u.target;
                  if (u.isIntersecting && u.intersectionRatio >= 0.15) {
                    if (
                      (delete m.dataset.milanOffscreen,
                      m.dataset.milanPausedOffscreen !== "1")
                    )
                      return;
                    if (
                      (delete m.dataset.milanPausedOffscreen,
                      m.dataset.milanTempDownloadInProgress === "1")
                    ) {
                      m.dataset.milanResumeAfterTempDownload = "1";
                      return;
                    }
                    if (
                      m.isConnected &&
                      !m.ended &&
                      m.dataset.finalFailed !== "1"
                    )
                      try {
                        const w = m.play();
                        w && typeof w.catch == "function" && w.catch(() => {});
                      } catch {}
                    return;
                  }
                  if (
                    ((m.dataset.milanOffscreen = "1"), !m.paused && !m.ended)
                  ) {
                    m.dataset.milanPausedOffscreen = "1";
                    try {
                      m.pause();
                    } catch {}
                    (s(m, ""), i(m, !1));
                  } else
                    m.dataset.milanTempDownloadInProgress === "1" &&
                      m.dataset.milanResumeAfterTempDownload === "1" &&
                      (m.dataset.milanPausedOffscreen = "1");
                });
              },
              { rootMargin: "0px", threshold: [0, 0.15] },
            )
          : null;
    ((window.milanEnsureDirectVideo = y),
      (window.milanV98PlayVideo = function (r, u) {
        try {
          if (!u) return;
          const m = u.querySelector("source[data-milan-direct-source],source");
          if (!m || m.getAttribute("src")) return;
          const w = u.getAttribute("data-base-src") || "";
          if (!w) return;
          ((u.dataset.milanDirectFallback = "1"),
            m.setAttribute("src", w),
            u.load());
          const f = u.play();
          f && typeof f.catch == "function" && f.catch(() => {});
        } catch {}
      }));
    function x(r, u) {
      if (!r || r.dataset.milanStallRecoveryAttached === "1") return;
      r.dataset.milanStallRecoveryAttached = "1";
      const m = () => {
          r.__milanStallTimer &&
            (clearTimeout(r.__milanStallTimer), (r.__milanStallTimer = null));
        },
        w = (S = !1) => {
          (m(),
            r.paused ||
              (S &&
                (delete r.dataset.milanStallRecoveryAttempts,
                delete r.dataset.milanStallFallbackTried),
              i(r, !1),
              o(r, !1)));
        };
      (r.addEventListener("playing", () => {
        (s(r, ""), w(!0));
      }),
        r.addEventListener("canplay", () => {
          r.readyState >= 3 && w();
        }),
        r.addEventListener("play", () => {
          if (
            window.MILAN_ENABLE_TEMP_PLAYBACK_DOWNLOAD !== !0 ||
            r.dataset.milanTempDownloadAttempted === "1" ||
            r.dataset.milanDirectReady !== "1" ||
            r.dataset.milanDirectFallback === "1"
          )
            return;
          const S =
            navigator.connection ||
            navigator.mozConnection ||
            navigator.webkitConnection;
          if (
            S &&
            (S.saveData ||
              /^(slow-2g|2g|3g)$/i.test(String(S.effectiveType || "")))
          )
            return;
          const E = r.querySelector("source[data-milan-direct-source],source"),
            I = String((E && E.getAttribute("src")) || "");
          if (
            !/^https?:\/\//i.test(I) ||
            typeof fetch != "function" ||
            typeof URL.createObjectURL != "function"
          )
            return;
          ((r.dataset.milanTempDownloadAttempted = "1"),
            (r.dataset.milanTempDownloadInProgress = "1"),
            (r.dataset.milanResumeAfterTempDownload = "1"),
            r.pause(),
            i(r, !0),
            s(r, "Downloading video for smooth, uninterrupted playback\u2026"));
          const R =
              Number(window.MILAN_TEMP_PLAYBACK_MAX_BYTES) || 48 * 1024 * 1024,
            C =
              Number(navigator.deviceMemory || 0) > 0 &&
              Number(navigator.deviceMemory) <= 4,
            N = Math.min(R, C ? 24 * 1024 * 1024 : 48 * 1024 * 1024),
            P = () => {
              if ((s(r, ""), i(r, !1), !!r.isConnected)) {
                if (
                  (delete r.dataset.milanTempDownloadInProgress,
                  delete r.dataset.milanResumeAfterTempDownload,
                  r.dataset.milanOffscreen === "1")
                ) {
                  r.dataset.milanPausedOffscreen = "1";
                  return;
                }
                try {
                  const q = r.play();
                  q && typeof q.catch == "function" && q.catch(() => {});
                } catch {}
              }
            };
          (async () => {
            let q = null;
            try {
              if (
                ((q = await fetch(I, {
                  method: "GET",
                  cache: "no-store",
                  credentials: "omit",
                })),
                !q.ok || !q.body)
              )
                throw new Error("Temporary video download failed");
              const H = Number(q.headers.get("content-length") || 0);
              if (!Number.isFinite(H) || H <= 0 || H > N) {
                try {
                  await q.body.cancel();
                } catch {}
                return P();
              }
              const F = await k(q, N);
              if (!F.size || F.size > N) return P();
              c(r);
              const W = URL.createObjectURL(F);
              if (
                (b.set(W, r),
                (r.dataset.milanTempBlobUrl = W),
                (r.dataset.milanTempDownloadComplete = "1"),
                delete r.dataset.milanTempDownloadInProgress,
                E.setAttribute("src", W),
                s(r, ""),
                i(r, !1),
                r.load(),
                r.dataset.milanOffscreen === "1")
              ) {
                ((r.dataset.milanPausedOffscreen = "1"),
                  delete r.dataset.milanResumeAfterTempDownload);
                return;
              }
              delete r.dataset.milanResumeAfterTempDownload;
              try {
                const h = r.play();
                h &&
                  typeof h.catch == "function" &&
                  h.catch(() => {
                    (i(r, !1), s(r, "Video is downloaded. Tap play to watch."));
                  });
              } catch {
                (i(r, !1), s(r, "Video is downloaded. Tap play to watch."));
              }
            } catch {
              P();
            }
          })();
        }));
      const f = () => {
        r.paused ||
          (i(r, !0),
          !r.__milanStallTimer &&
            (r.__milanStallTimer = setTimeout(() => {
              if (((r.__milanStallTimer = null), r.paused || !r.isConnected))
                return;
              const S = r.getAttribute("data-base-src") || "",
                E = Number(r.dataset.milanStallRecoveryAttempts || 0);
              if (!S || E >= 2) {
                (i(r, !1),
                  o(r, !0),
                  typeof setMediaError == "function" &&
                    setMediaError(
                      r,
                      "Video is taking too long to buffer. Tap play to retry.",
                    ));
                return;
              }
              ((r.dataset.milanStallRecoveryAttempts = String(E + 1)),
                (r.dataset.milanStallFallbackTried = "1"),
                (r.dataset.milanDirectFallback = "1"));
              const I = Number.isFinite(r.currentTime) ? r.currentTime : 0,
                R = !r.paused;
              let C = !1;
              const N = setTimeout(() => {
                C ||
                  ((C = !0),
                  r.removeEventListener("loadedmetadata", P),
                  i(r, !1),
                  o(r, !0),
                  typeof setMediaError == "function" &&
                    setMediaError(
                      r,
                      "Video could not resume after retry. Tap play to try again.",
                    ));
              }, 8e3);
              function P() {
                if (!C) {
                  ((C = !0), clearTimeout(N));
                  try {
                    Number.isFinite(I) &&
                      I > 0 &&
                      Number.isFinite(r.duration) &&
                      I < r.duration &&
                      (r.currentTime = I);
                  } catch {}
                  if (R) {
                    const q = r.play();
                    q && typeof q.catch == "function" && q.catch(() => {});
                  }
                }
              }
              (r.addEventListener("loadedmetadata", P, { once: !0 }), M(r, S));
            }, 12e3)));
      };
      (r.addEventListener("waiting", f), r.addEventListener("stalled", f));
    }
    ((window.milanVideoLoadedOk = function (r, u) {
      try {
        d(u) &&
          ((u.dataset.milanPlayable = "1"),
          i(u, !1),
          o(u, !1),
          clearMediaError(u));
      } catch {}
    }),
      (window.milanRefreshVideoStatus = async function (r, u) {
        try {
          const m = await api(
            "/records/" + encodeURIComponent(r) + "/media/status?auto=1",
          );
          return (D(r, m), !u && m && m.ready && toast("Video ready"), m);
        } catch (m) {
          throw (u || toast("Video is loading"), m);
        }
      }),
      (window.milanPrepareVideoPreview = async function (r, u) {
        try {
          u &&
            ((u.disabled = !0),
            (u.dataset.oldText = u.textContent),
            (u.textContent = "Loading..."));
          const m = await api(
            "/records/" + encodeURIComponent(r) + "/media/repair?async=1",
            { method: "POST", body: JSON.stringify({ async: !0 }) },
          );
          return (D(r, m), u && toast("Video is loading"), m);
        } catch {
          u && toast("Video is loading");
        } finally {
          u &&
            ((u.disabled = !1),
            (u.textContent = u.dataset.oldText || "Load video"));
        }
      }),
      (window.milanUniversalAutoHeal = async function (r, u) {
        if (r && u)
          return (
            t[r] ||
              (i(u, !0),
              o(u, !1),
              (t[r] = (async () => {
                try {
                  const m = u.getAttribute("data-base-src") || "";
                  if (
                    m &&
                    u.dataset.healReloaded !== "1" &&
                    ((u.dataset.healReloaded = "1"),
                    M(u, m),
                    await new Promise((f) => setTimeout(f, 4200)),
                    d(u))
                  )
                    return !0;
                  const w = await api(
                    "/records/" +
                      encodeURIComponent(r) +
                      "/media/repair?async=1",
                    { method: "POST", body: JSON.stringify({ async: !0 }) },
                  );
                  if (
                    (D(r, w),
                    await new Promise((f) => setTimeout(f, 6500)),
                    m && M(u, m),
                    await new Promise((f) => setTimeout(f, 4e3)),
                    d(u))
                  )
                    return !0;
                  throw new Error("not-started");
                } catch {
                  return (o(u, !0), !1);
                } finally {
                  (i(u, !1),
                    setTimeout(() => {
                      delete t[r];
                    }, 1500));
                }
              })())),
            t[r]
          );
      }),
      (window.milanUniversalVideoError = function (r, u) {
        try {
          if (!u) return;
          if (u.dataset.finalFailed === "1") return void o(u, !0);
          u.dataset.errorCount === void 0 && (u.dataset.errorCount = "0");
          const m = Number(u.dataset.errorCount || 0) + 1;
          if (((u.dataset.errorCount = String(m)), m <= 2))
            return void window.milanUniversalAutoHeal(r, u);
          ((u.dataset.finalFailed = "1"), o(u, !0));
        } catch {}
      }),
      (window.milanVideoWatchdog = function (r, u) {
        try {
          if (!r || !u || u.dataset.watchdogStarted === "1") return;
          ((u.dataset.watchdogStarted = "1"),
            i(u, !0),
            setTimeout(() => {
              try {
                if (d(u)) return void i(u, !1);
                (u.error || u.networkState === 3) &&
                  window.milanUniversalAutoHeal(r, u);
              } catch {}
            }, 3e4));
        } catch {}
      }),
      (window.milanMediaError = function (r, u) {
        try {
          const m = mediaNode(u);
          if (m && m.tagName === "VIDEO")
            return window.milanUniversalVideoError(r, m);
          if (m && m.dataset.retryDone !== "1")
            return ((m.dataset.retryDone = "1"), void milanRetryMedia(m));
          const w = m?.closest(".media");
          (w && w.classList.add("previewFailed"),
            setMediaError(
              m,
              "Preview could not start. File is uploaded and download is available.",
            ));
        } catch {}
      }),
      (window.mediaHtml = function (r) {
        try {
          const u = r.data || {},
            m = u.media || {},
            w = r.mediaUrl || m.mediaUrl || u.mediaUrl || "",
            f = (
              m.mimeType ||
              r.dataFormat ||
              "application/octet-stream"
            ).toLowerCase();
          if (
            (
              m.previewCategory ||
              (r.mediaCompatibility && r.mediaCompatibility.previewCategory) ||
              (f.startsWith("image/")
                ? "image"
                : f.startsWith("video/")
                  ? "video"
                  : f.startsWith("audio/")
                    ? "audio"
                    : f === "application/pdf"
                      ? "pdf"
                      : f.startsWith("text/")
                        ? "text"
                        : "file")
            ).toLowerCase() !== "video"
          )
            return e ? e(r) : "";
          const S = esc(r.id || ""),
            E =
              w || "/api/records/" + encodeURIComponent(r.id || "") + "/media";
          let I = videoMediaSrc(E);
          ((I = a(I, "universal", "1")), (I = a(I, "player", "v98")));
          const R = a(videoMediaSrc(E), "native_direct", "1"),
            C = esc(R),
            N = esc(mediaDownloadSrc(E)),
            P = esc(m.fileName || r.title || "video"),
            q = m.sizeBytes ? " \u2022 " + esc(formatBytes(m.sizeBytes)) : "",
            H = `<div class="milanVideoFallback"><div>Video is loading. Open/Download is also available.</div><a href="${C}" target="_blank" rel="noopener">Open</a><a href="${N}" download>Download</a></div>`,
            F =
              '<div class="milanVideoOverlay"><div><div class="loader"></div><b>Loading video...</b></div></div>',
            W = `<video controls playsinline webkit-playsinline x5-playsinline preload="metadata" data-milan-inline-only="1" data-v98-player="1" controlsList="nofullscreen" x-webkit-airplay="deny" data-native-audio="1" data-base-src="${esc(I)}"  onplay="milanVideoSoundReady&&milanVideoSoundReady(this)" onloadstart="milanVideoWatchdog('${S}',this)" onloadedmetadata="milanVideoLoadedOk('${S}',this)" oncanplay="milanVideoLoadedOk('${S}',this)" onplaying="milanVideoLoadedOk('${S}',this);milanVideoSoundReady&&milanVideoSoundReady(this)" onerror="milanUniversalVideoError('${S}',this)"><source data-milan-direct-source="1" type="video/mp4"></video>`;
          return `<div class="media milanUniversalPlayer" data-record-id="${S}">${W}${F}${H}${`<div class="mini" style="padding:8px 12px;color:var(--muted)">${P}${q}</div>`}${fileCardHtml(m, E, "hidden")}</div>`;
        } catch {
          return e
            ? e(r)
            : '<div class="media"><div class="mini">Video could not load.</div></div>';
        }
      }));
    const T = window.renderFeed;
    window.renderFeed = function () {
      (T && T(),
        setTimeout(() => {
          try {
            (window.milanAttachMediaComfort && window.milanAttachMediaComfort(),
              document
                .querySelectorAll(
                  ".milanUniversalPlayer video:not([data-milan-initial-scan])",
                )
                .forEach((r) => {
                  ((r.dataset.milanInitialScan = "1"),
                    x(
                      r,
                      r
                        .closest(".milanUniversalPlayer")
                        ?.getAttribute("data-record-id") || "",
                    ));
                  const u =
                    r
                      .closest(".milanUniversalPlayer")
                      ?.getAttribute("data-record-id") || "";
                  u &&
                    (L.add(r), g ? g.observe(r) : y(r, u), v && v.observe(r));
                }));
          } catch {}
        }, 120));
    };
  })(),
  (function () {
    if (/MilanNativeAudio/i.test(String(navigator.userAgent || "")))
      try {
        (document.documentElement.classList.add(
          "milan-android-lite",
          "milan-android-safe",
        ),
          document.body &&
            document.body.classList.add(
              "milan-android-lite",
              "milan-android-safe",
            ));
      } catch {}
    else
      (e("/milan-new-era-ui-settings.js?v=20260530v92"),
        e("/milan-desktop-video-upload-ui.js?v=20260530v93"),
        e("/milan-product-grade-ui.js?v=20260530v94"));
    function e(t) {
      var a = document.createElement("script");
      ((a.async = !1), (a.src = t), document.body.appendChild(a));
    }
  })(),
  (function () {
    "use strict";
    if (!window.__MILAN_V2_FEATURES__) {
      window.__MILAN_V2_FEATURES__ = !0;
      var e = function (d, b) {
          return fetch(
            "/api" + d,
            Object.assign(
              {
                headers: {
                  "Content-Type": "application/json",
                  Authorization:
                    "Bearer " + (localStorage.getItem("milan_token") || ""),
                },
              },
              b || {},
            ),
          ).then(function (L) {
            return L.json();
          });
        },
        t = {
          record: function (d) {
            var b =
              (window.me && window.me.id) ||
              localStorage.getItem("milanUserId");
            b &&
              d &&
              e("/stream/view", {
                method: "POST",
                body: JSON.stringify({ userId: b, contentCid: d }),
              });
          },
          prefetch: function () {
            var d =
              (window.me && window.me.id) ||
              localStorage.getItem("milanUserId");
            d &&
              e("/stream/prefetch?userId=" + d)
                .then(function (b) {
                  b.prefetch &&
                    b.prefetch.forEach(function (L) {
                      var c = document.createElement("link");
                      ((c.rel = "prefetch"),
                        (c.href = L.url),
                        (c.as = "fetch"),
                        document.head.appendChild(c));
                    });
                })
                .catch(function () {});
          },
        };
      if ("IntersectionObserver" in window) {
        let d = function () {
          document
            .querySelectorAll("[data-cid],[data-media-cid]")
            .forEach(function (b) {
              a.observe(b);
            });
        };
        var a = new IntersectionObserver(
          function (b) {
            b.forEach(function (L) {
              if (L.isIntersecting) {
                var c = L.target.dataset.cid || L.target.dataset.mediaCid;
                c && t.record(c);
              }
            });
          },
          { threshold: 0.5 },
        );
        document.addEventListener("DOMContentLoaded", function () {
          (d(), setInterval(d, 5e3));
        });
      }
      window.MilanPrefetch = t;
      var n = {
        interact: function (d, b) {
          var L =
            (window.me && window.me.id) || localStorage.getItem("milanUserId");
          L &&
            b &&
            e("/agent/interact", {
              method: "POST",
              body: JSON.stringify({ userId: L, type: d, post: b }),
            });
        },
        curate: function (d, b) {
          var L =
            (window.me && window.me.id) || localStorage.getItem("milanUserId");
          L
            ? e("/agent/curate", {
                method: "POST",
                body: JSON.stringify({ userId: L, posts: d }),
              })
                .then(function (c) {
                  b && b(c.posts || d);
                })
                .catch(function () {
                  b && b(d);
                })
            : b && b(d);
        },
      };
      (document.addEventListener("click", function (d) {
        var b = d.target.closest("[data-action]");
        if (b) {
          var L = b.dataset.action,
            c =
              b.dataset.postId ||
              (b.closest("[data-post-id]") &&
                b.closest("[data-post-id]").dataset.postId);
          c &&
            ["like", "comment", "repost"].includes(L) &&
            n.interact(L, { id: c });
        }
      }),
        (window.MilanAgent = n));
      var i = {
        showVerifiedBadge: function (d, b) {
          document
            .querySelectorAll(
              '[data-user-id="' +
                d +
                '"] .avatar,[data-user-id="' +
                d +
                '"] .name',
            )
            .forEach(function (L) {
              if (!L.querySelector(".zkp-badge")) {
                var c = document.createElement("span");
                ((c.className = "zkp-badge"),
                  (c.title = "ZK-verified identity"),
                  (c.textContent = "\u2713"),
                  (c.style.cssText =
                    "display:inline-block;background:#10b981;color:#fff;font-size:9px;font-weight:900;border-radius:20px;padding:1px 5px;margin-left:4px;vertical-align:middle;"),
                  L.appendChild(c));
              }
            });
        },
      };
      window.MilanZKP = i;
      var o = {
        flagPost: function (d, b) {
          e("/dao/propose", {
            method: "POST",
            body: JSON.stringify({
              postId: d,
              reporterId: (window.me && window.me.id) || "",
              reason: b || "Community flag",
            }),
          })
            .then(function (L) {
              L.proposalId &&
                window.toast &&
                window.toast(
                  "Post flagged for community review (Proposal: " +
                    L.proposalId +
                    ")",
                );
            })
            .catch(function () {});
        },
        vote: function (d, b) {
          e("/dao/vote", {
            method: "POST",
            body: JSON.stringify({
              proposalId: d,
              voterId: (window.me && window.me.id) || "",
              vote: b,
            }),
          })
            .then(function (L) {
              window.toast && window.toast(L.message || "Vote recorded");
            })
            .catch(function () {});
        },
      };
      ((window.MilanDAO = o),
        document.addEventListener("contextmenu", function (d) {
          d.target.closest("[data-post-id]");
        }),
        setTimeout(function () {
          t.prefetch();
        }, 3e3));
    }
  })(),
  (function () {
    "use strict";
    function e(C) {
      return document.querySelector(C);
    }
    function t(C) {
      return Array.from(document.querySelectorAll(C));
    }
    function a() {
      var C = document.createElement("div");
      return (
        (C.className = "milan-skeleton-post"),
        (C.innerHTML = `
        <div class="sk-header">
          <div class="milan-skeleton sk-avatar"></div>
          <div style="flex:1">
            <div class="milan-skeleton sk-name"></div>
            <div class="milan-skeleton sk-sub"></div>
          </div>
        </div>
        <div class="milan-skeleton sk-line"></div>
        <div class="milan-skeleton sk-line short"></div>
        <div class="milan-skeleton sk-media"></div>
      `),
        C
      );
    }
    ((window.milanShowSkeletons = function (C, N) {
      N = N || 3;
      var P = document.getElementById(C) || e(".feed");
      if (P) {
        for (var q = document.createDocumentFragment(), H = 0; H < N; H++)
          q.appendChild(a());
        P.prepend(q);
      }
    }),
      (window.milanClearSkeletons = function (C) {
        var N = document.getElementById(C) || e(".feed");
        N &&
          t(".milan-skeleton-post").forEach(function (P) {
            N.contains(P) && N.removeChild(P);
          });
      }));
    var n = e(".topbar");
    n && n.classList.add("milan-aurora-bar");
    var i = e(".feed") || e("#feedView");
    if (i) {
      var o = document.createElement("div");
      ((o.id = "milan-feed-tabs"),
        [
          "\u2726 For You",
          "\u{1F310} Global",
          "\u{1F465} Friends",
          "\u{1F4A1} Tech",
          "\u{1F3A8} Art",
          "\u{1F3B5} Music",
          "\u{1F3C6} Sports",
        ].forEach(function (C) {
          var N = document.createElement("button");
          ((N.className =
            "milan-feed-tab" + (C.includes("For You") ? " active" : "")),
            (N.textContent = C),
            (N.onclick = function () {
              (t(".milan-feed-tab").forEach(function (P) {
                P.classList.remove("active");
              }),
                N.classList.add("active"),
                typeof toast == "function" &&
                  toast("Feed: " + C.replace(/^[^\s]+ /, "")));
            }),
            o.appendChild(N));
        }),
        i.parentNode.insertBefore(o, i));
    }
    var d = e(".composer");
    if (d) {
      var b = document.createElement("div");
      ((b.className = "milan-filter-chips"),
        [
          "All",
          "Photos \u{1F5BC}\uFE0F",
          "Videos \u{1F3AC}",
          "Audio \u{1F3A7}",
          "Text \u{1F4DD}",
          "Files \u{1F4CE}",
        ].forEach(function (C) {
          var N = document.createElement("button");
          ((N.className = "milan-chip" + (C === "All" ? " active" : "")),
            (N.textContent = C),
            (N.onclick = function () {
              (t(".milan-chip").forEach(function (P) {
                P.classList.remove("active");
              }),
                N.classList.add("active"));
            }),
            b.appendChild(N));
        }),
        d.parentNode.insertBefore(b, d.nextSibling));
    }
    ((window.milanToggleFlowState = function () {
      document.body.classList.toggle("milan-flow-state");
      var C = document.body.classList.contains("milan-flow-state");
      typeof toast == "function" &&
        toast(
          C
            ? "\u26A1 Flow State \u2014 Pure content mode ON"
            : "\u26A1 Flow State OFF",
        );
    }),
      (window.milanFabClick = function () {
        var C = e("#milan-fab"),
          N = e(".composer");
        N && N.scrollIntoView({ behavior: "smooth", block: "center" });
        var P = N && N.querySelector("textarea");
        (P &&
          setTimeout(function () {
            P.focus();
          }, 400),
          C.classList.add("morphed"),
          setTimeout(function () {
            C.classList.remove("morphed");
          }, 2200));
      }),
      "IntersectionObserver" in window &&
        e(".composer") &&
        new IntersectionObserver(
          function (C) {
            var N = e("#milan-fab");
            N && (N.style.opacity = C[0].isIntersecting ? "0" : "1");
          },
          { threshold: 0.5 },
        ).observe(e(".composer")),
      (window.milanConfetti = function (C) {
        C = C || 2800;
        var N = e("#milan-confetti-canvas");
        if (N) {
          ((N.width = window.innerWidth), (N.height = window.innerHeight));
          for (
            var P = N.getContext("2d"),
              q = [],
              H = [
                "#245dff",
                "#7c3aed",
                "#10b981",
                "#f59e0b",
                "#ef4444",
                "#ec4899",
                "#06b6d4",
              ],
              F = 0;
            F < 120;
            F++
          )
            q.push({
              x: Math.random() * N.width,
              y: -10 - 100 * Math.random(),
              w: 6 + 8 * Math.random(),
              h: 3 + 5 * Math.random(),
              rot: Math.random() * Math.PI * 2,
              color: H[Math.floor(Math.random() * H.length)],
              vx: 4 * (Math.random() - 0.5),
              vy: 2 + 4 * Math.random(),
              va: 0.2 * (Math.random() - 0.5),
            });
          var W = Date.now();
          (function h() {
            (P.clearRect(0, 0, N.width, N.height),
              q.forEach(function (A) {
                (P.save(),
                  P.translate(A.x, A.y),
                  P.rotate(A.rot),
                  (P.fillStyle = A.color),
                  (P.globalAlpha = Math.max(0, 1 - (Date.now() - W) / C)),
                  P.fillRect(-A.w / 2, -A.h / 2, A.w, A.h),
                  P.restore(),
                  (A.x += A.vx),
                  (A.y += A.vy),
                  (A.rot += A.va),
                  (A.vy += 0.06));
              }),
              Date.now() - W < C
                ? requestAnimationFrame(h)
                : P.clearRect(0, 0, N.width, N.height));
          })();
        }
      }),
      (window.milanCheckMilestone = function (C) {
        [10, 50, 100, 500, 1e3, 5e3, 1e4].indexOf(Number(C)) !== -1 &&
          (milanConfetti(3500),
          typeof toast == "function" &&
            toast("\u{1F389} Milestone reached: " + C + " connections!"));
      }),
      document.addEventListener("click", function (C) {
        var N = C.target.closest(".reactionBar button");
        if (N) {
          var P = N.querySelector("span") || N;
          (P.classList.remove("milan-heart-pumping"),
            P.offsetWidth,
            P.classList.add("milan-heart-pumping"),
            setTimeout(function () {
              P.classList.remove("milan-heart-pumping");
            }, 700));
        }
      }),
      (window.milanFormatTs = function (C) {
        if (!C) return "";
        var N = new Date(C),
          P = (new Date() - N) / 1e3;
        return P < 60
          ? '<span class="milan-ts-fresh">Just now</span>'
          : P < 3600
            ? '<span class="milan-ts-today">' +
              Math.floor(P / 60) +
              "m ago</span>"
            : P < 86400
              ? Math.floor(P / 3600) + "h ago"
              : P < 604800
                ? Math.floor(P / 86400) + "d ago"
                : N.toLocaleDateString(void 0, {
                    month: "short",
                    day: "numeric",
                  });
      }),
      setTimeout(function () {
        t(".mini").forEach(function (C) {
          var N = C.textContent;
          if (
            /^\d{1,2}\/\d{1,2}\/\d{4}/.test(N) ||
            /\d{4}-\d{2}-\d{2}T/.test(N)
          ) {
            var P = new Date(N);
            isNaN(P) || (C.innerHTML = milanFormatTs(P.toISOString()));
          }
        });
      }, 1200),
      t(".did").forEach(function (C) {
        if (!C.dataset.v2did) {
          C.dataset.v2did = "1";
          var N = document.createElement("span");
          ((N.textContent = " \u{1F441}"),
            (N.style.cssText =
              "cursor:pointer;font-size:13px;user-select:none;"),
            (N.title = "Click to show/hide DID"),
            (N.onclick = function (P) {
              (P.stopPropagation(), C.classList.toggle("milan-did-masked"));
            }),
            C.classList.add("milan-did-masked"),
            C.appendChild(N));
        }
      }),
      setTimeout(function () {
        t(
          '.menu button, button[onclick*="notif"], button[onclick*="Notif"]',
        ).forEach(function (C) {
          if (!C.dataset.v2dot) {
            C.dataset.v2dot = "1";
            var N = document.createElement("span");
            ((N.className = "milan-notif-dot"), C.appendChild(N));
          }
        });
      }, 800),
      (window.milanAddStreak = function (C, N) {
        if (C && !C.dataset.v2streak) {
          C.dataset.v2streak = "1";
          var P = document.createElement("span");
          ((P.className = "milan-streak"),
            (P.innerHTML = "\u{1F525} " + N + " day streak"));
          var q = C.querySelector(".personInfo");
          q && q.appendChild(P);
        }
      }));
    var L = document.createElement("div");
    ((L.id = "milan-caught-up"),
      (L.innerHTML = `<span class="icon">\u2713</span><br><b>You're all caught up!</b><br><span style="font-size:13px;font-weight:400">Check back later for new posts.</span>`));
    var c = e(".feed");
    (c && c.parentNode.insertBefore(L, c.nextSibling),
      (window.milanShowCaughtUp = function () {
        var C = e("#milan-caught-up");
        C && C.classList.add("show");
      }),
      (window.milanHideCaughtUp = function () {
        var C = e("#milan-caught-up");
        C && C.classList.remove("show");
      }));
    var s = e("#milan-ptr"),
      p = 0,
      k = !1;
    (document.addEventListener(
      "touchstart",
      function (C) {
        window.scrollY === 0 && (p = C.touches[0].clientY);
      },
      { passive: !0 },
    ),
      document.addEventListener(
        "touchmove",
        function (C) {
          if (s) {
            var N = C.touches[0].clientY - p;
            N > 60 &&
              window.scrollY === 0 &&
              (s.classList.add("show"),
              (s.textContent =
                N > 120
                  ? "\u2191 Release to refresh"
                  : "\u2193 Pull down to refresh"),
              (k = !0));
          }
        },
        { passive: !0 },
      ),
      document.addEventListener("touchend", function () {
        s &&
          k &&
          ((s.textContent = "Refreshing..."),
          setTimeout(function () {
            (s.classList.remove("show"), (k = !1));
          }, 1400),
          typeof loadFeed == "function" && loadFeed());
      }),
      (window.milanActionToast = function (C, N, P) {
        var q = document.getElementById("milanToastContainer");
        q ||
          (((q = document.createElement("div")).id = "milanToastContainer"),
          (q.style.cssText =
            "position:fixed;top:18px;right:18px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;"),
          document.body.appendChild(q));
        var H = document.createElement("div");
        if (
          ((H.className = "milan-action-toast"),
          (H.style.cssText =
            "opacity:0;transform:translateY(-8px);transition:opacity .22s,transform .22s;pointer-events:all;"),
          (H.innerHTML = "<span>" + C + "</span>"),
          N && P)
        ) {
          var F = document.createElement("button");
          ((F.textContent = N),
            (F.onclick = function () {
              (P(), q.removeChild(H));
            }),
            H.appendChild(F));
        }
        (q.appendChild(H),
          requestAnimationFrame(function () {
            ((H.style.opacity = "1"), (H.style.transform = "translateY(0)"));
          }),
          setTimeout(function () {
            ((H.style.opacity = "0"),
              (H.style.transform = "translateY(-8px)"),
              setTimeout(function () {
                H.parentNode && H.parentNode.removeChild(H);
              }, 250));
          }, 4e3));
      }),
      (window.milanShowZKP = function (C, N) {
        ((C = C || "Generating Zero-Knowledge Proof..."), (N = N || 3e3));
        var P = e("#milan-zkp-overlay"),
          q = e("#milan-zkp-canvas"),
          H = e("#milan-zkp-label");
        if (P && q) {
          (H && (H.textContent = C), P.classList.add("active"));
          var F = q.getContext("2d"),
            W =
              "0123456789ABCDEF\u2211\u2206\u03A9\u221A\u222B\u2248\u2260\u221E\u03B1\u03B2\u03B3\u03B4\u03B5\u03B6\u03C0",
            h = Math.floor(q.width / 14),
            A = Array(h).fill(1),
            _ = setInterval(function () {
              ((F.fillStyle = "rgba(2,6,23,0.12)"),
                F.fillRect(0, 0, q.width, q.height),
                (F.fillStyle = "#4ade80"),
                (F.font = "13px Courier New"),
                A.forEach(function (O, U) {
                  var j = W[Math.floor(31 * Math.random())];
                  (F.fillText(j, 14 * U, 14 * O),
                    14 * O > q.height && Math.random() > 0.975 && (A[U] = 0),
                    A[U]++);
                }));
            }, 50);
          setTimeout(function () {
            (clearInterval(_), P.classList.remove("active"));
          }, N);
        }
      }));
    var M =
      document.querySelector('button[onclick="toggleTheme()"]') ||
      document.querySelector('button[onclick*="toggleTheme"]');
    if (M) {
      var D = window.toggleTheme;
      window.toggleTheme = function () {
        var C = document.body.classList.contains("dark");
        ((M.textContent = C ? "\u{1F319}" : "\u2600\uFE0F"),
          M.classList.add(C ? "milan-theme-icon-moon" : "milan-theme-icon-sun"),
          setTimeout(function () {
            M.classList.remove("milan-theme-icon-sun", "milan-theme-icon-moon");
          }, 400),
          D && D());
      };
    }
    var y, l;
    (window.renderPost,
      (window.milanDecoratePost = function (C, N) {
        if (C && N) {
          N.data && N.data.zkpVerified && C.classList.add("milan-edge-lit");
          var P = C.querySelector(".media");
          P &&
            C.querySelector("video") &&
            P.classList.add("milan-ambient-glow");
        }
      }),
      document.addEventListener(
        "play",
        function (C) {
          if (C.target.tagName === "VIDEO") {
            var N = C.target.closest(".media");
            if (N) {
              N.classList.add("milan-ambient-glow");
              try {
                var P = document.createElement("canvas");
                ((P.width = 4), (P.height = 4));
                var q = P.getContext("2d");
                q.drawImage(C.target, 0, 0, 4, 4);
                var H = q.getImageData(0, 0, 4, 4).data,
                  F = H[0],
                  W = H[4],
                  h = H[8];
                N.style.setProperty(
                  "--milan-ambient-color",
                  "rgba(" + F + "," + W + "," + h + ",0.6)",
                );
              } catch {}
            }
          }
        },
        !0,
      ),
      (y = new Date().getHours()),
      (l =
        y < 6
          ? "night"
          : y < 9
            ? "dawn"
            : y < 12
              ? "morning"
              : y < 18
                ? "day"
                : y < 21
                  ? "evening"
                  : "night"),
      (document.body.style.backgroundImage =
        {
          dawn: "radial-gradient(circle at 20% 20%,rgba(251,146,60,.12),transparent 40%),radial-gradient(circle at 80% 80%,rgba(99,102,241,.10),transparent 40%)",
          morning:
            "radial-gradient(circle at 10% 10%,rgba(251,191,36,.10),transparent 40%),radial-gradient(circle at 90% 90%,rgba(59,130,246,.08),transparent 40%)",
          day: "radial-gradient(circle at 0 0,rgba(36,93,255,.14),transparent 36%),radial-gradient(circle at 100% 0,rgba(124,58,237,.13),transparent 30%)",
          evening:
            "radial-gradient(circle at 30% 10%,rgba(245,101,67,.12),transparent 40%),radial-gradient(circle at 70% 90%,rgba(124,58,237,.14),transparent 40%)",
          night:
            "radial-gradient(circle at 15% 20%,rgba(99,102,241,.18),transparent 40%),radial-gradient(circle at 85% 80%,rgba(16,185,129,.08),transparent 40%)",
        }[l] + ",var(--bg)"));
    var g = 0,
      v = null;
    window.addEventListener(
      "scroll",
      function () {
        var C = window.scrollY;
        (C === 0 &&
          g > 0 &&
          (document.body.classList.add("milan-elastic-active"),
          clearTimeout(v),
          (v = setTimeout(function () {
            document.body.classList.remove("milan-elastic-active");
          }, 450))),
          (g = C));
      },
      { passive: !0 },
    );
    var x = e(".search"),
      T = x && x.querySelector('input[type="text"],input:not([type])');
    if (T && x) {
      x.style.position = "relative";
      var r,
        u = document.createElement("div");
      ((u.id = "milan-search-results"),
        (u.style.display = "none"),
        x.appendChild(u),
        T.addEventListener("input", function () {
          (clearTimeout(r),
            T.value.trim()
              ? (r = setTimeout(function () {
                  typeof searchUsers == "function" &&
                    ((u.style.display = "block"),
                    (u.innerHTML =
                      '<div class="milan-search-item" style="color:var(--muted)">\u{1F50D} Searching...</div>'));
                }, 280))
              : (u.style.display = "none"));
        }),
        document.addEventListener("click", function (C) {
          x.contains(C.target) || (u.style.display = "none");
        }));
    }
    ((window.milanWrapSensitive = function (C, N) {
      if (C && !C.dataset.v2warned) {
        C.dataset.v2warned = "1";
        var P = C.querySelector(".postBody,.media");
        if (P) {
          var q = document.createElement("div");
          ((q.className = "milan-content-warn"),
            P.parentNode.insertBefore(q, P),
            q.appendChild(P));
          var H = document.createElement("div");
          ((H.className = "milan-warn-overlay"),
            (H.innerHTML =
              '<span style="font-size:28px">\u26A0\uFE0F</span><span>' +
              (N || "Sensitive content") +
              '</span><span style="font-size:12px;opacity:0.7">Tap to reveal</span>'),
            (H.onclick = function () {
              q.classList.add("revealed");
            }),
            q.appendChild(H));
        }
      }
    }),
      (window.milanUndoDelete = function (C, N) {
        milanActionToast(
          '\u{1F5D1}\uFE0F "' + (C || "Post") + '" deleted',
          "Undo",
          N,
        );
      }),
      (window.milanProgressRing = function (C, N) {
        if (C) {
          var P = 2 * Math.PI * 25,
            q = document.createElement("div");
          ((q.className = "milan-progress-ring-wrap"),
            (q.innerHTML =
              '<svg viewBox="0 0 60 60"><circle class="milan-progress-ring-bg" r="25" cx="30" cy="30" stroke-dasharray="' +
              P +
              '" stroke-dashoffset="0"/><circle class="milan-progress-ring-fg" r="25" cx="30" cy="30" stroke-dasharray="' +
              P +
              '" stroke-dashoffset="' +
              P +
              '"/></svg>'),
            C.appendChild(q));
          var H = q.querySelector(".milan-progress-ring-fg");
          setTimeout(function () {
            H.style.strokeDashoffset = (P * (1 - N / 100)).toFixed(2);
          }, 100);
        }
      }));
    var m = e(".sectionTitle");
    if (m && !e("#milan-greeting")) {
      var w = document.createElement("div");
      ((w.id = "milan-greeting"),
        (w.style.cssText =
          "font-size:13px;color:var(--muted);font-weight:600;padding:8px 0 4px;"),
        (w.textContent = (function () {
          var C = new Date().getHours();
          return C < 5
            ? "\u{1F319} Burning the midnight oil?"
            : C < 12
              ? "\u2600\uFE0F Good morning!"
              : C < 17
                ? "\u{1F44B} Good afternoon!"
                : C < 21
                  ? "\u{1F306} Good evening!"
                  : "\u{1F319} Good night owl!";
        })()),
        m.parentNode.insertBefore(w, m));
    }
    function f() {
      t(".postText").forEach(function (C) {
        if (
          !(C.dataset.v2rm || ((C.dataset.v2rm = "1"), C.scrollHeight <= 120))
        ) {
          ((C.style.maxHeight = "120px"),
            (C.style.overflow = "hidden"),
            (C.style.transition =
              "max-height 0.45s cubic-bezier(0.4,0,0.2,1)"));
          var N = document.createElement("button");
          ((N.className = "ghost"),
            (N.style.cssText =
              "margin:4px 0 0;padding:4px 10px;font-size:12px;"),
            (N.textContent = "Read more"),
            (N.onclick = function () {
              ((C.style.maxHeight = C.scrollHeight + "px"), N.remove());
            }),
            C.parentNode.insertBefore(N, C.nextSibling));
        }
      });
    }
    setTimeout(f, 1500);
    var S = new MutationObserver(function () {
        setTimeout(f, 300);
      }),
      E = e(".feed");
    E && S.observe(E, { childList: !0, subtree: !1 });
    var I,
      R = document.createElement("button");
    ((R.id = "milan-btt"),
      (R.innerHTML = "\u2191"),
      (R.title = "Back to top"),
      (R.style.cssText =
        "position:fixed;bottom:max(90px,calc(env(safe-area-inset-bottom,0px)+90px));left:22px;z-index:490;width:44px;height:44px;border-radius:50%;background:rgba(36,93,255,0.18);color:var(--brand);font-size:18px;border:1px solid rgba(36,93,255,0.3);display:none;align-items:center;justify-content:center;padding:0;backdrop-filter:blur(8px);transition:opacity .2s;"),
      (R.onclick = function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }),
      document.body.appendChild(R),
      window.addEventListener(
        "scroll",
        function () {
          R.style.display = window.scrollY > 600 ? "flex" : "none";
        },
        { passive: !0 },
      ),
      window.addEventListener("beforeinstallprompt", function (C) {
        (C.preventDefault(),
          (I = C),
          milanActionToast(
            "\u{1F4F2} Install MILAN App on your device",
            "Install",
            function () {
              I && I.prompt();
            },
          ));
      }),
      console.log(
        "%c[MILAN V2 Advanced] 30 features loaded \u2726",
        "color:#245dff;font-weight:900;font-size:13px;",
      ));
  })(),
  (function () {
    "use strict";
    function e(r) {
      return document.querySelector(r);
    }
    function t(r) {
      return Array.from(document.querySelectorAll(r));
    }
    function a() {
      t(".avatar,.avatar.lg").forEach(function (r) {
        var u;
        r.dataset.v3av ||
          ((r.dataset.v3av = "1"),
          r.classList.add("milan-avatar-breathing"),
          r.classList.add("milan-3d-hover"),
          r.classList.contains("lg") &&
            r.closest(".profileRow") &&
            r.parentNode.classList.add("milan-story-ring"),
          r.addEventListener(
            "touchstart",
            function () {
              u = setTimeout(function () {
                milanMiniConfetti(r);
              }, 600);
            },
            { passive: !0 },
          ),
          r.addEventListener(
            "touchend",
            function () {
              clearTimeout(u);
            },
            { passive: !0 },
          ),
          r.addEventListener("click", function () {
            (r.classList.remove("milan-avatar-pop"),
              r.offsetWidth,
              r.classList.add("milan-avatar-pop"),
              setTimeout(function () {
                r.classList.remove("milan-avatar-pop");
              }, 700));
          }));
      });
    }
    setTimeout(a, 600);
    var n = new MutationObserver(function () {
        setTimeout(a, 200);
      }),
      i = e(".feed") || e("#feedView");
    i && n.observe(i, { childList: !0, subtree: !0 });
    var o = e(".peopleList");
    function d() {
      (t(".person").forEach(function (r) {
        if (!r.dataset.v3card) {
          ((r.dataset.v3card = "1"), r.classList.add("milan-glass-card"));
          var u = r.querySelector(".avatar");
          u && u.classList.add("milan-neon-glow");
        }
      }),
        t(".post").forEach(function (r) {
          if (!r.dataset.v3post) {
            r.dataset.v3post = "1";
            var u = r.querySelector(".avatar");
            u && u.classList.add("milan-avatar-breathing");
          }
        }));
    }
    (o && n.observe(o, { childList: !0, subtree: !0 }),
      (window.milanMiniConfetti = function (r) {
        var u = e("#milan-confetti-canvas");
        if (u) {
          ((u.width = window.innerWidth), (u.height = window.innerHeight));
          for (
            var m = u.getContext("2d"),
              w = r
                ? r.getBoundingClientRect()
                : {
                    left: window.innerWidth / 2,
                    top: window.innerHeight / 2,
                    width: 0,
                    height: 0,
                  },
              f = w.left + w.width / 2,
              S = w.top + w.height / 2,
              E = [],
              I = [
                "#245dff",
                "#7c3aed",
                "#ec4899",
                "#f59e0b",
                "#10b981",
                "#06b6d4",
              ],
              R = 0;
            R < 60;
            R++
          ) {
            var C = (2 * Math.PI * R) / 60 + 0.8 * (Math.random() - 0.5),
              N = 2 + 5 * Math.random();
            E.push({
              x: f,
              y: S,
              vx: Math.cos(C) * N,
              vy: Math.sin(C) * N - 3,
              rot: Math.random() * Math.PI * 2,
              va: 0.3 * (Math.random() - 0.5),
              w: 4 + 6 * Math.random(),
              h: 2 + 4 * Math.random(),
              color: I[Math.floor(Math.random() * I.length)],
              life: 1,
            });
          }
          var P = Date.now();
          (function q() {
            var H = Date.now() - P;
            m.clearRect(0, 0, u.width, u.height);
            var F = !1;
            (E.forEach(function (W) {
              ((W.life = Math.max(0, 1 - H / 1600)),
                W.life <= 0 ||
                  ((F = !0),
                  m.save(),
                  (m.globalAlpha = W.life),
                  m.translate(W.x, W.y),
                  m.rotate(W.rot),
                  (m.fillStyle = W.color),
                  m.fillRect(-W.w / 2, -W.h / 2, W.w, W.h),
                  m.restore(),
                  (W.x += W.vx),
                  (W.y += W.vy),
                  (W.vy += 0.15),
                  (W.rot += W.va),
                  (W.vx *= 0.98)));
            }),
              F
                ? requestAnimationFrame(q)
                : m.clearRect(0, 0, u.width, u.height));
          })();
          try {
            navigator.vibrate && navigator.vibrate([20, 10, 20]);
          } catch {}
        }
      }),
      setTimeout(function () {
        var r = e(".leftRail") || e(".side");
        if (r && !e("#milan-sidebar-gamify")) {
          var u = (function () {
              try {
                return JSON.parse(
                  localStorage.getItem("milan_streak_v3") || "{}",
                );
              } catch {
                return {};
              }
            })(),
            m = new Date().toDateString(),
            w = u.lastDay || "",
            f = u.count || 0,
            S = u.max || 0;
          if (w !== m) {
            var E = new Date();
            (E.setDate(E.getDate() - 1),
              w === E.toDateString() ? f++ : w !== m && (f = 1),
              (S = Math.max(S, f)),
              (u = { lastDay: m, count: f, max: S }));
            try {
              localStorage.setItem("milan_streak_v3", JSON.stringify(u));
            } catch {}
            [3, 7, 14, 30, 60, 100].indexOf(f) !== -1 &&
              setTimeout(function () {
                (milanShowReward(
                  "\u{1F525}",
                  "Streak Unlocked!",
                  f + "-day streak! Keep it up.",
                ),
                  window.milanConfetti && milanConfetti(3e3));
              }, 800);
          }
          var I = Math.min(
              20 * f +
                5 *
                  Number(
                    (e("#peopleCount") && e("#peopleCount").textContent) || 0,
                  ) +
                10 *
                  Number((e("#postCount") && e("#postCount").textContent) || 0),
              1e4,
            ),
            R = Math.floor(I / 200) + 1,
            C = 200 * (R - 1),
            N = 200 * R,
            P = Math.round(((I - C) / (N - C)) * 100),
            q = [
              { icon: "\u{1F525}", label: "Hot Streak", earned: f >= 3 },
              { icon: "\u{1F48E}", label: "Diamond", earned: f >= 30 },
              {
                icon: "\u{1F310}",
                label: "Explorer",
                earned: Number((e("#postCount") || {}).textContent || 0) >= 5,
              },
              {
                icon: "\u{1F465}",
                label: "Connected",
                earned: Number((e("#peopleCount") || {}).textContent || 0) >= 3,
              },
              {
                icon: "\u2B50",
                label: "Creator",
                earned: Number((e("#postCount") || {}).textContent || 0) >= 10,
              },
              { icon: "\u{1F3C6}", label: "Champion", earned: f >= 7 },
              { icon: "\u{1F3AF}", label: "Focused", earned: !1 },
              { icon: "\u{1F680}", label: "Rocket", earned: !1 },
            ],
            H = document.createElement("div");
          ((H.id = "milan-sidebar-gamify"),
            (H.innerHTML = `
        <div class="gamify-title">\u2726 Your MILAN Space</div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
          <div>
            <span class="milan-level-badge ${R >= 10 ? "gold" : R >= 5 ? "emerald" : ""}">Lv.${R}</span>
            <div style="font-size:11px;color:var(--muted);margin-top:4px;font-weight:700">${I} XP total</div>
          </div>
          <div style="flex:1">
            <div class="milan-xp-label"><span>Level ${R}</span><span>Lv.${R + 1}</span></div>
            <div class="milan-xp-bar-wrap"><div class="milan-xp-bar-fill" style="width:${P}%"></div></div>
            <div style="font-size:10px;color:var(--muted);margin-top:3px">${I - C} / ${N - C} XP to next</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;padding:8px 10px;border:1px solid rgba(249,115,22,0.25);border-radius:14px;background:rgba(249,115,22,0.06)">
          <span style="font-size:22px">\u{1F525}</span>
          <div>
            <div style="font-weight:900;font-size:14px">${f}-Day Streak</div>
            <div style="font-size:11px;color:var(--muted)">Best: ${S} days</div>
          </div>
          <div style="margin-left:auto;font-size:10px;color:#f97316;font-weight:800">${m}</div>
        </div>
        <div class="gamify-title" style="margin-bottom:8px">Badges</div>
        <div class="milan-badge-wall" id="milan-badge-wall"></div>
      `),
            r.appendChild(H));
          var F = e("#milan-badge-wall");
          F &&
            q.forEach(function (W) {
              var h = document.createElement("div");
              ((h.className =
                "milan-badge-item" + (W.earned ? " earned" : " locked")),
                (h.innerHTML =
                  '<span class="badge-icon">' + W.icon + "</span>" + W.label),
                (h.title = W.earned
                  ? W.label + " \u2014 Earned!"
                  : W.label + " \u2014 Keep going!"),
                W.earned &&
                  (h.onclick = function () {
                    milanMiniConfetti(h);
                  }),
                F.appendChild(h));
            });
        }
      }, 1e3),
      (window.milanShowReward = function (r, u, m) {
        var w = e("#milan-reward-popup");
        w &&
          ((e("#milan-reward-icon").textContent = r || "\u{1F381}"),
          (e("#milan-reward-title").textContent = u || "Mystery Reward!"),
          (e("#milan-reward-sub").textContent =
            m || "You've unlocked something special"),
          w.classList.add("show"),
          (w.style.animation = "none"),
          w.offsetWidth,
          (w.style.animation = ""));
      }),
      (window.milanCloseReward = function () {
        var r = e("#milan-reward-popup");
        r && (r.classList.remove("show"), milanMiniConfetti(r));
      }),
      setTimeout(d, 700));
    var b = new MutationObserver(function () {
        setTimeout(d, 200);
      }),
      L = e(".feed");
    L && b.observe(L, { childList: !0 });
    var c = e(".peopleList");
    c && b.observe(c, { childList: !0 });
    var s = e(".sectionTitle");
    if (s && !e("#milan-live-badge")) {
      var p = document.createElement("div");
      ((p.id = "milan-live-badge"),
        (p.className = "milan-live-indicator"),
        (p.innerHTML = '<span class="milan-live-dot"></span>LIVE'),
        (p.title = "Real-time feed active"),
        s.appendChild(p));
    }
    var k = e(".composer");
    if (k && !e("#milan-ai-chips")) {
      var M = document.createElement("div");
      ((M.id = "milan-ai-chips"),
        (M.style.cssText =
          "display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 0;"),
        (function () {
          if (!e("#milan-ai-overlay")) {
            var r = document.createElement("div");
            ((r.id = "milan-ai-overlay"),
              (r.style.cssText =
                "display:none;position:fixed;inset:0;z-index:99999;background:rgba(5,6,22,0.82);backdrop-filter:blur(8px);align-items:center;justify-content:center;"),
              (r.innerHTML =
                '<div id="milan-ai-modal" style="background:linear-gradient(145deg,#0d1235,#1a0a40);border:1px solid rgba(124,58,237,0.45);border-radius:20px;padding:24px;max-width:440px;width:92%;max-height:88vh;overflow-y:auto;position:relative;box-shadow:0 0 60px rgba(124,58,237,0.3);"><button id="milan-ai-close" style="position:absolute;top:14px;right:16px;background:rgba(255,255,255,0.07);border:none;color:#c4b5fd;border-radius:50%;width:30px;height:30px;cursor:pointer;font-size:16px;">&times;</button><div id="milan-ai-content"></div></div>'),
              document.body.appendChild(r),
              (r.onclick = function (P) {
                P.target === r && I();
              }),
              (e("#milan-ai-close").onclick = I),
              (window.closeAIModal = I),
              (window.openAIModal = R));
            var u =
                "padding:9px 18px;border-radius:12px;border:none;cursor:pointer;font-weight:700;font-size:13px;",
              m =
                "width:100%;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.07);border:1px solid rgba(124,58,237,0.35);color:#e8e0ff;font-size:13px;box-sizing:border-box;outline:none;",
              w =
                "display:block;font-size:12px;font-weight:700;color:#a78bfa;margin-bottom:5px;text-transform:uppercase;letter-spacing:.5px;",
              f =
                "font-size:17px;font-weight:900;color:#f0e6ff;margin:0 0 18px;",
              S =
                '<div style="text-align:center;padding:20px;"><div style="font-size:28px;animation:aiSpin 1s linear infinite;display:inline-block;">&#10022;</div><div style="color:#a78bfa;margin-top:8px;font-size:13px;">AI is thinking&#8230;</div></div>';
            if (!e("#aim-spin-st")) {
              var E = document.createElement("style");
              ((E.id = "aim-spin-st"),
                (E.textContent =
                  "@keyframes aiSpin{to{transform:rotate(360deg)}}"),
                document.head.appendChild(E));
            }
            ((window.setC = N),
              (window.milanAICaption = function () {
                R(
                  '<p style="' +
                    f +
                    '">&#10024; Smart Caption</p><label style="' +
                    w +
                    '">Post Ka Idea</label><textarea id="aicap" rows="3" style="' +
                    m +
                    'resize:vertical;">' +
                    C() +
                    '</textarea><label style="' +
                    w +
                    ';margin-top:10px;">Tone</label><select id="aitone" style="' +
                    m +
                    'margin-top:4px;"><option value="casual">&#128516; Casual</option><option value="professional">&#128188; Professional</option><option value="funny">&#128514; Funny</option></select><label style="' +
                    w +
                    ';margin-top:10px;"><input type="checkbox" id="aihash" checked style="margin-right:6px;"> Hashtags add karo</label><button onclick="runAICaption()" style="' +
                    u +
                    'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;margin-top:14px;width:100%;padding:11px;">&#10024; Generate Captions</button><div id="aicap-res" style="margin-top:12px;"></div>',
                );
              }),
              (window.runAICaption = function () {
                var P = (e("#aicap") || {}).value || "",
                  q = (e("#aitone") || {}).value || "casual",
                  H = (e("#aihash") || {}).checked;
                ((e("#aicap-res").innerHTML = S),
                  fetch("/api/ai/caption", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ prompt: P, tone: q, hashtags: H }),
                  })
                    .then(function (F) {
                      return F.json();
                    })
                    .then(function (F) {
                      if (!F.success) throw new Error(F.error || "Error");
                      ((window._aiCaps = F.captions),
                        (e("#aicap-res").innerHTML = F.captions
                          .map(function (W, h) {
                            return (
                              '<div style="background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);border-radius:10px;padding:10px;margin-bottom:8px;"><p style="color:#e8e0ff;font-size:13px;margin:0 0 7px;line-height:1.5;">' +
                              W +
                              '</p><button onclick="window.aiCapUse(' +
                              h +
                              ')" style="' +
                              u +
                              'background:rgba(124,58,237,0.3);color:#c4b5fd;padding:5px 12px;font-size:11px;">&#10022; Use This</button></div>'
                            );
                          })
                          .join("")));
                    })
                    .catch(function (F) {
                      e("#aicap-res").innerHTML =
                        '<p style="color:#f87171;">' + F.message + "</p>";
                    }));
              }),
              (window.aiCapUse = function (P) {
                (N((window._aiCaps || [])[P] || ""),
                  I(),
                  typeof toast == "function" && toast("Caption set kar diya!"));
              }),
              (window.milanAIStyleFilter = function () {
                (R('<p style="' + f + '">&#127912; Style Filter</p>' + S),
                  fetch("/api/ai/style-filters")
                    .then(function (P) {
                      return P.json();
                    })
                    .then(function (P) {
                      if (!P.success) throw new Error(P.error);
                      var q =
                        '<p style="' +
                        f +
                        '">&#127912; Style Filter</p><p style="color:#a78bfa;font-size:12px;margin:-12px 0 14px;">Real-time preview &#8212; click karo!</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;" id="afg">';
                      (P.filters.forEach(function (H) {
                        q +=
                          `<button onclick="applyMF('` +
                          H.id +
                          "','" +
                          H.css +
                          `')" data-fid="` +
                          H.id +
                          '" style="' +
                          u +
                          'background:rgba(255,255,255,0.06);border:1px solid rgba(124,58,237,0.3);color:#e8e0ff;padding:10px 8px;font-size:12px;transition:.2s;text-align:left;">' +
                          H.label +
                          "</button>";
                      }),
                        (q +=
                          '</div><p id="afg-act" style="color:#a78bfa;font-size:12px;margin-top:10px;text-align:center;"></p><button onclick="closeAIModal()" style="' +
                          u +
                          'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;width:100%;margin-top:10px;padding:10px;">&#10003; Done</button>'),
                        (e("#milan-ai-content").innerHTML = q));
                    })
                    .catch(function (P) {
                      e("#milan-ai-content").innerHTML =
                        '<p style="color:#f87171;">' + P.message + "</p>";
                    }));
              }),
              (window.applyMF = function (P, q) {
                (document
                  .querySelectorAll(
                    ".composer img,.composer video,.preview-media img,.preview-media video",
                  )
                  .forEach(function (F) {
                    F.style.filter = q === "none" ? "" : q;
                  }),
                  (window._mFilter = { id: P, css: q }),
                  document
                    .querySelectorAll("#afg button")
                    .forEach(function (F) {
                      ((F.style.background =
                        F.dataset.fid === P
                          ? "linear-gradient(135deg,rgba(124,58,237,0.5),rgba(36,93,255,0.4))"
                          : "rgba(255,255,255,0.06)"),
                        (F.style.borderColor =
                          F.dataset.fid === P
                            ? "#7c3aed"
                            : "rgba(124,58,237,0.3)"));
                    }));
                var H = e("#afg-act");
                (H && (H.textContent = "Applied: " + P),
                  typeof toast == "function" && toast("Filter: " + P));
              }),
              (window.milanAIBestTime = function () {
                (R('<p style="' + f + '">&#128302; Best Time to Post</p>' + S),
                  fetch(
                    "/api/ai/best-time/" +
                      (function () {
                        try {
                          return (
                            JSON.parse(
                              localStorage.getItem("milan_user") || "{}",
                            ).id || "guest"
                          );
                        } catch {
                          return "guest";
                        }
                      })(),
                  )
                    .then(function (P) {
                      return P.json();
                    })
                    .then(function (P) {
                      if (!P.success) throw new Error(P.error);
                      var q = P.recommendation,
                        H = Math.max.apply(
                          null,
                          q.hourCounts.map(function (W) {
                            return W || 1;
                          }),
                        ),
                        F = "";
                      (q.hourCounts.forEach(function (W, h) {
                        var A = Math.round((W / H) * 100),
                          _ =
                            h === q.primary.hour ||
                            (q.secondary && h === q.secondary.hour)
                              ? "#7c3aed"
                              : "rgba(124,58,237,0.35)";
                        F +=
                          '<div style="flex:1;min-width:5px;height:44px;display:flex;align-items:flex-end;"><div style="width:100%;background:' +
                          _ +
                          ";border-radius:2px 2px 0 0;height:" +
                          Math.max(4, A) +
                          '%;"></div></div>';
                      }),
                        (e("#milan-ai-content").innerHTML =
                          '<p style="' +
                          f +
                          '">&#128302; Best Time to Post</p><div style="background:rgba(124,58,237,0.15);border-radius:14px;padding:16px;text-align:center;margin-bottom:14px;"><div style="font-size:26px;font-weight:900;color:#f0e6ff;">' +
                          q.primary.label +
                          '</div><div style="color:#a78bfa;font-size:12px;margin-top:4px;">Primary peak time</div>' +
                          (q.secondary
                            ? '<div style="color:#c4b5fd;font-size:13px;margin-top:8px;">Also good: ' +
                              q.secondary.label +
                              "</div>"
                            : "") +
                          '</div><p style="color:#c4b5fd;font-size:12px;">' +
                          q.message +
                          '</p><div style="display:flex;gap:1px;align-items:flex-end;margin:10px 0 4px;">' +
                          F +
                          '</div><div style="display:flex;justify-content:space-between;color:#6b7280;font-size:9px;"><span>12AM</span><span>6AM</span><span>12PM</span><span>6PM</span><span>11PM</span></div>' +
                          (q.source === "global_default"
                            ? '<p style="color:#6b7280;font-size:11px;margin-top:8px;">&#128161; Post more for personalized insights!</p>'
                            : "") +
                          '<button onclick="closeAIModal()" style="' +
                          u +
                          'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;width:100%;margin-top:12px;padding:10px;">&#10003; Got it!</button>'));
                    })
                    .catch(function (P) {
                      e("#milan-ai-content").innerHTML =
                        '<p style="color:#f87171;">' + P.message + "</p>";
                    }));
              }),
              (window.milanAITranslate = function () {
                R(
                  '<p style="' +
                    f +
                    '">&#127760; Auto-Translate</p><label style="' +
                    w +
                    '">Text to Translate</label><textarea id="aitr" rows="3" style="' +
                    m +
                    'resize:vertical;">' +
                    C() +
                    '</textarea><label style="' +
                    w +
                    ';margin-top:10px;">Target Language</label><select id="aitrl" style="' +
                    m +
                    'margin-top:4px;"><option value="en-US">&#127468;&#127463; English</option><option value="hi">&#127470;&#127475; Hindi</option><option value="es">&#127466;&#127480; Spanish</option><option value="fr">&#127467;&#127479; French</option><option value="de">&#127465;&#127466; German</option><option value="ja">&#127471;&#127477; Japanese</option><option value="ko">&#127472;&#127479; Korean</option><option value="ar">&#127480;&#127462; Arabic</option><option value="pt">&#127463;&#127479; Portuguese</option><option value="ru">&#127479;&#127482; Russian</option><option value="zh">&#127464;&#127475; Chinese</option></select><button onclick="runAITr()" style="' +
                    u +
                    'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;margin-top:14px;width:100%;padding:11px;">&#127760; Translate</button><div id="aitr-res" style="margin-top:12px;"></div>',
                );
              }),
              (window.runAITr = function () {
                var P = (e("#aitr") || {}).value || "",
                  q = (e("#aitrl") || {}).value || "en-US";
                P.trim()
                  ? ((e("#aitr-res").innerHTML = S),
                    fetch("/api/ai/translate", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ text: P, targetLang: q }),
                    })
                      .then(function (H) {
                        return H.json();
                      })
                      .then(function (H) {
                        if (!H.success) throw new Error(H.error);
                        e("#aitr-res").innerHTML =
                          '<div style="background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);border-radius:10px;padding:12px;"><p style="color:#a78bfa;font-size:11px;font-weight:700;margin:0 0 6px;">' +
                          H.langName +
                          ' mein:</p><p style="color:#e8e0ff;font-size:13px;margin:0 0 10px;line-height:1.5;" id="aitr-out">' +
                          H.translated +
                          `</p><button onclick="window.setC(document.getElementById('aitr-out').textContent);closeAIModal();" style="` +
                          u +
                          'background:rgba(124,58,237,0.3);color:#c4b5fd;padding:5px 12px;font-size:11px;">&#10022; Apply to Caption</button></div>';
                      })
                      .catch(function (H) {
                        e("#aitr-res").innerHTML =
                          '<p style="color:#f87171;">' + H.message + "</p>";
                      }))
                  : typeof toast == "function" && toast("Pehle kuch likho!");
              }),
              (window.milanAITargetAudience = function () {
                R(
                  '<p style="' +
                    f +
                    '">&#127919; Target Audience</p><label style="' +
                    w +
                    '">Post Caption (optional)</label><textarea id="aita" rows="3" style="' +
                    m +
                    'resize:vertical;">' +
                    C() +
                    '</textarea><label style="' +
                    w +
                    ';margin-top:10px;">Media Type</label><select id="aitam" style="' +
                    m +
                    'margin-top:4px;"><option value="post">&#128221; Text Post</option><option value="image">&#128444; Image</option><option value="video">&#127908; Video</option><option value="reel">&#127925; Reel</option></select><button onclick="runAITA()" style="' +
                    u +
                    'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;margin-top:14px;width:100%;padding:11px;">&#127919; Analyze Audience</button><div id="aita-res" style="margin-top:12px;"></div>',
                );
              }),
              (window.runAITA = function () {
                var P = (e("#aita") || {}).value || "",
                  q = (e("#aitam") || {}).value || "post";
                ((e("#aita-res").innerHTML = S),
                  fetch("/api/ai/target-audience", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ caption: P, mediaType: q }),
                  })
                    .then(function (H) {
                      return H.json();
                    })
                    .then(function (H) {
                      if (!H.success) throw new Error(H.error);
                      var F = H.audience,
                        W = function (h, A) {
                          return (h || [])
                            .map(function (_) {
                              return (
                                '<span style="background:' +
                                A +
                                ';border-radius:6px;padding:3px 8px;font-size:11px;font-weight:700;color:#e8e0ff;display:inline-block;margin:2px;">' +
                                _ +
                                "</span>"
                              );
                            })
                            .join("");
                        };
                      e("#aita-res").innerHTML =
                        '<div style="display:grid;gap:10px;"><div style="background:rgba(124,58,237,0.12);border:1px solid rgba(124,58,237,0.3);border-radius:12px;padding:12px;"><span style="' +
                        w +
                        '">Category</span><div style="font-size:20px;font-weight:900;color:#f0e6ff;">' +
                        F.category +
                        '</div><div style="margin-top:6px;color:#c4b5fd;font-size:13px;">' +
                        F.contentTone +
                        '</div><div style="margin-top:8px;"><span style="background:' +
                        ({
                          Niche: "#6b7280",
                          Moderate: "#2563eb",
                          Broad: "#16a34a",
                          "Viral Potential": "#dc2626",
                        }[F.estimatedReach] || "#7c3aed") +
                        ';border-radius:6px;padding:3px 10px;font-size:11px;font-weight:900;color:#fff;">' +
                        F.estimatedReach +
                        '</span></div></div><div style="background:rgba(124,58,237,0.08);border-radius:12px;padding:12px;"><span style="' +
                        w +
                        '">Age Groups</span><div>' +
                        W(F.ageGroups, "rgba(124,58,237,0.3)") +
                        '</div><span style="' +
                        w +
                        ';margin-top:10px;display:block;">Interests</span><div>' +
                        W(F.interests, "rgba(36,93,255,0.3)") +
                        '</div><span style="' +
                        w +
                        ';margin-top:10px;display:block;">Regions</span><div>' +
                        W(F.regions, "rgba(16,163,100,0.3)") +
                        '</div></div></div><button onclick="closeAIModal()" style="' +
                        u +
                        'background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;width:100%;margin-top:12px;padding:10px;">&#10003; Done!</button>';
                    })
                    .catch(function (H) {
                      e("#aita-res").innerHTML =
                        '<p style="color:#f87171;">' + H.message + "</p>";
                    }));
              }));
          }
          function I() {
            r.style.display = "none";
          }
          function R(P) {
            ((e("#milan-ai-content").innerHTML = P),
              (r.style.display = "flex"));
          }
          function C() {
            var P = e(".composer textarea") || e("textarea");
            return P ? P.value.trim() : "";
          }
          function N(P) {
            var q = e(".composer textarea") || e("textarea");
            q &&
              ((q.value = P),
              q.dispatchEvent(new Event("input", { bubbles: !0 })));
          }
        })());
      var D = {
        "\u2756 Smart Caption": function () {
          window.milanAICaption();
        },
        "\u{1F3A8} Style Filter": function () {
          window.milanAIStyleFilter();
        },
        "\u{1F52E} Best Time to Post": function () {
          window.milanAIBestTime();
        },
        "\u{1F310} Auto-Translate": function () {
          window.milanAITranslate();
        },
        "\u{1F3AF} Target Audience": function () {
          window.milanAITargetAudience();
        },
      };
      ([
        "\u2726 Smart Caption",
        "\u{1F3A8} Style Filter",
        "\u{1F52E} Best Time to Post",
        "\u{1F310} Auto-Translate",
        "\u{1F3AF} Target Audience",
      ].forEach(function (r) {
        var u = document.createElement("button");
        ((u.className = "milan-ai-chip"),
          (u.textContent = r),
          (u.onclick = function () {
            ((u.style.background =
              "linear-gradient(135deg,rgba(124,58,237,0.3),rgba(36,93,255,0.25))"),
              setTimeout(function () {
                u.style.background = "";
              }, 1800));
            try {
              navigator.vibrate && navigator.vibrate(20);
            } catch {}
            var m = D[r];
            m ? m() : typeof toast == "function" && toast("\u2756 " + r);
          }),
          M.appendChild(u));
      }),
        k.appendChild(M));
    }
    ((window.milanShowTyping = function (r, u) {
      if (r && !r.querySelector(".milan-typing-indicator")) {
        var m = document.createElement("div");
        return (
          (m.className = "milan-typing-indicator"),
          (m.innerHTML =
            (u || "Someone") +
            ' is typing <span class="milan-typing-dot"></span><span class="milan-typing-dot"></span><span class="milan-typing-dot"></span>'),
          r.appendChild(m),
          function () {
            m.parentNode && m.parentNode.removeChild(m);
          }
        );
      }
    }),
      document.addEventListener(
        "click",
        function (r) {
          var u = r.target.closest("button:not(.ghost):not([disabled])");
          if (u) {
            try {
              navigator.vibrate && navigator.vibrate(12);
            } catch {}
            (u.classList.remove("milan-haptic-flash"),
              u.offsetWidth,
              u.classList.add("milan-haptic-flash"),
              setTimeout(function () {
                u.classList.remove("milan-haptic-flash");
              }, 200));
          }
        },
        { passive: !0 },
      ));
    var y = e(".brand img");
    (y && y.classList.add("milan-logo-lottie"),
      (function () {
        try {
          localStorage.getItem("milan_v3_welcome") ||
            (localStorage.setItem("milan_v3_welcome", "1"),
            setTimeout(function () {
              (milanShowReward(
                "\u2726",
                "Welcome to MILAN V3!",
                "New engagement features activated. Your Space. Your People.",
              ),
                window.milanConfetti && milanConfetti(4e3));
            }, 2500));
        } catch {}
      })());
    var l = window.milanCheckMilestone;
    function g() {
      document.body.classList.contains("dark")
        ? t(".brand h1,.stat b").forEach(function (r) {
            r.classList.add("milan-neon-accent");
          })
        : t(".milan-neon-accent").forEach(function (r) {
            r.classList.remove("milan-neon-accent");
          });
    }
    ((window.milanCheckMilestone = function (r) {
      if ([10, 50, 100, 500, 1e3, 5e3, 1e4].indexOf(Number(r)) !== -1) {
        (milanShowReward(
          "\u{1F3C6}",
          "Milestone: " + r + "!",
          "You've reached " + r + " connections on MILAN!",
        ),
          window.milanConfetti && milanConfetti(4e3));
        try {
          navigator.vibrate && navigator.vibrate([50, 30, 50, 30, 100]);
        } catch {}
      }
      l && l(r);
    }),
      setTimeout(function () {
        t(".milan-feed-tab.active").forEach(function (r) {
          r.style.background =
            "linear-gradient(135deg, rgba(36,93,255,0.22), rgba(124,58,237,0.18))";
        });
      }, 1100),
      g());
    var v = window.toggleTheme;
    ((window.toggleTheme = function () {
      (v && v(), setTimeout(g, 100));
    }),
      document.addEventListener("click", function (r) {
        var u = r.target.closest(".reactionBar button");
        if (u) {
          var m = u.textContent || "";
          (m.includes("\u2764") ||
            m.includes("\u{1F496}") ||
            m.includes("\u{1F60D}")) &&
            milanMiniConfetti(u);
        }
      }));
    var x = 0,
      T = Date.now();
    (document.addEventListener(
      "click",
      function (r) {
        if (r.target.closest("button, .reactionBar")) {
          var u = Date.now();
          if (
            (u - T > 3e5 && ((x = 0), (T = u)),
            ++x % 5 == 0 && window.milanActionToast)
          ) {
            var m = [
              "\u{1F525} You're on a roll!",
              "\u26A1 MILAN energy is high!",
              "\u2726 Keep going \u2014 you're crushing it!",
              "\u{1F680} MILAN loves your energy!",
            ];
            milanActionToast(m[Math.floor(Math.random() * m.length)]);
          }
        }
      },
      { passive: !0 },
    ),
      console.log(
        "%c[MILAN V3] Engagement Engine loaded \u2014 500 Techniques Active \u2726",
        "color:#7c3aed;font-weight:900;font-size:13px;background:rgba(124,58,237,0.1);padding:4px 8px;border-radius:6px;",
      ));
  })(),
  (function () {
    "use strict";
    function e(h) {
      return document.querySelector(h);
    }
    function t(h) {
      return Array.from(document.querySelectorAll(h));
    }
    function a(h, A) {
      var _ = document.createElement("div");
      ((_.style.cssText =
        "position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 18px;z-index:10001;font-size:13px;font-weight:700;box-shadow:0 8px 30px rgba(0,0,0,.4);white-space:nowrap;pointer-events:none;"),
        (_.textContent = h),
        document.body.appendChild(_),
        setTimeout(function () {
          ((_.style.opacity = "0"),
            (_.style.transition = "opacity .4s"),
            setTimeout(function () {
              _.remove();
            }, 400));
        }, A || 2200));
    }
    var n = document.createElement("div");
    ((n.id = "milan-theme-panel"),
      (n.innerHTML = [
        "<h4>\u{1F3A8} Theme</h4>",
        '<div class="milan-theme-row">',
        '<button class="milan-theme-chip" data-theme="light">\u2600\uFE0F Light</button>',
        '<button class="milan-theme-chip active" data-theme="dark">\u{1F319} Dark</button>',
        '<button class="milan-theme-chip amoled" data-theme="amoled">\u2B1B AMOLED</button>',
        '<button class="milan-theme-chip" data-theme="system">\u{1F4BB} System</button>',
        "</div>",
        "<h4>\u{1F3A8} Accent Color</h4>",
        '<div class="milan-theme-row" id="milan-accent-row">',
        '<button class="milan-theme-chip active" data-accent="default" style="border-color:#f59e0b">\u{1F536} Default</button>',
        '<button class="milan-theme-chip" data-accent="ocean" style="border-color:#2563eb">\u{1F537} Ocean</button>',
        '<button class="milan-theme-chip" data-accent="emerald" style="border-color:#10b981">\u{1F49A} Emerald</button>',
        '<button class="milan-theme-chip" data-accent="crimson" style="border-color:#ef4444">\u2764\uFE0F Crimson</button>',
        '<button class="milan-theme-chip" data-accent="violet" style="border-color:#7c3aed">\u{1F49C} Violet</button>',
        "</div>",
        "<h4>\u2712\uFE0F Font</h4>",
        '<select class="milan-font-sel" id="milan-font-sel">',
        '<option value="sans">Sans-Serif (Default)</option>',
        '<option value="serif">Serif</option>',
        '<option value="mono">Monospace</option>',
        "</select>",
        "<h4>\u{1F4D0} Density</h4>",
        '<select class="milan-density-sel" id="milan-density-sel">',
        '<option value="">Standard</option>',
        '<option value="compact">Compact</option>',
        '<option value="comfortable">Comfortable</option>',
        "</select>",
        '<div id="milan-anim-toggle"><input type="checkbox" id="milan-anim-cb" checked><label for="milan-anim-cb" style="cursor:pointer;">\u2728 Animations enabled</label></div>',
      ].join("")),
      document.body.appendChild(n));
    var i = e("#themeBtn");
    (i &&
      ((i.textContent = "\u{1F3A8} Theme"),
      (i.onclick = function (h) {
        (h.stopPropagation(),
          n.classList.toggle("open"),
          p.classList.remove("open"),
          S.classList.remove("open"));
      })),
      t("#milan-theme-panel [data-theme]").forEach(function (h) {
        h.onclick = function () {
          (t("[data-theme]").forEach(function (_) {
            _.classList.remove("active");
          }),
            h.classList.add("active"));
          var A = h.dataset.theme;
          (document.body.classList.remove("amoled", "dark"),
            A === "dark"
              ? document.body.classList.add("dark")
              : A === "amoled"
                ? document.body.classList.add("dark", "amoled")
                : A === "system" &&
                  window.matchMedia("(prefers-color-scheme:dark)").matches &&
                  document.body.classList.add("dark"));
          try {
            localStorage.setItem("milan_theme", A);
          } catch {}
          a("Theme: " + h.textContent);
        };
      }));
    var o = {
      default: "#f59e0b",
      ocean: "#2563eb",
      emerald: "#10b981",
      crimson: "#ef4444",
      violet: "#7c3aed",
    };
    (t("[data-accent]").forEach(function (h) {
      h.onclick = function () {
        (t("[data-accent]").forEach(function (_) {
          _.classList.remove("active");
        }),
          h.classList.add("active"));
        var A = o[h.dataset.accent] || "#f59e0b";
        document.documentElement.style.setProperty("--brand", A);
        try {
          localStorage.setItem("milan_accent", h.dataset.accent);
        } catch {}
        a("Accent: " + h.textContent);
      };
    }),
      (e("#milan-font-sel").onchange = function () {
        (document.body.classList.remove("font-serif", "font-mono"),
          this.value === "serif" && document.body.classList.add("font-serif"),
          this.value === "mono" && document.body.classList.add("font-mono"));
        try {
          localStorage.setItem("milan_font", this.value);
        } catch {}
      }),
      (e("#milan-density-sel").onchange = function () {
        (document.body.classList.remove("compact", "comfortable"),
          this.value && document.body.classList.add(this.value));
        try {
          localStorage.setItem("milan_density", this.value);
        } catch {}
      }),
      (e("#milan-anim-cb").onchange = function () {
        document.body.classList.toggle("no-anim", !this.checked);
        try {
          localStorage.setItem("milan_anim", this.checked ? "1" : "0");
        } catch {}
      }));
    try {
      var d = localStorage.getItem("milan_theme") || "dark",
        b = localStorage.getItem("milan_accent") || "default",
        L = localStorage.getItem("milan_font") || "sans",
        c = localStorage.getItem("milan_density") || "",
        s = localStorage.getItem("milan_anim");
      (document.body.classList.remove("amoled", "dark"),
        d === "dark" && document.body.classList.add("dark"),
        d === "amoled" && document.body.classList.add("dark", "amoled"),
        o[b] && document.documentElement.style.setProperty("--brand", o[b]),
        (e("#milan-font-sel").value = L),
        L === "serif" && document.body.classList.add("font-serif"),
        L === "mono" && document.body.classList.add("font-mono"),
        (e("#milan-density-sel").value = c),
        c && document.body.classList.add(c),
        s === "0" &&
          (document.body.classList.add("no-anim"),
          (e("#milan-anim-cb").checked = !1)));
    } catch {}
    var p = document.createElement("div");
    ((p.id = "milan-model-panel"),
      (p.innerHTML = [
        "<h4>\u{1F916} AI Model</h4>",
        '<div class="milan-model-card active" data-model="gpt4o"><div class="micon">\u{1F9E0}</div><div class="minfo"><b>Premium \u2014 GPT-4o</b><span>Complex reasoning & coding</span></div></div>',
        '<div class="milan-model-card" data-model="claude"><div class="micon">\u26A1</div><div class="minfo"><b>Premium \u2014 Claude 3</b><span>Creative & nuanced tasks</span></div></div>',
        '<div class="milan-model-card" data-model="fast"><div class="micon">\u{1F680}</div><div class="minfo"><b>Fast \u2014 GPT-4o Mini</b><span>Quick queries & summaries</span></div></div>',
        '<div class="milan-model-card" data-model="local"><div class="micon">\u{1F3E0}</div><div class="minfo"><b>Local \u2014 Ollama</b><span>Private, runs on device</span></div></div>',
        "<h4>\u{1F321}\uFE0F Temperature</h4>",
        '<div class="milan-temp-wrap">',
        '<label>Creative: <span id="milan-temp-val">0.7</span></label>',
        '<input type="range" id="milan-temp-slider" min="0" max="1" step="0.05" value="0.7">',
        "</div>",
        "<h4>\u{1F3AD} AI Persona</h4>",
        '<div class="milan-persona-chips">',
        '<button class="milan-persona-chip active" data-persona="general">\u{1F310} General</button>',
        '<button class="milan-persona-chip" data-persona="dev">\u{1F4BB} Python Dev</button>',
        '<button class="milan-persona-chip" data-persona="analyst">\u{1F4CA} Data Analyst</button>',
        '<button class="milan-persona-chip" data-persona="writer">\u270D\uFE0F Creative Writer</button>',
        '<button class="milan-persona-chip" data-persona="coach">\u{1F3CB}\uFE0F Life Coach</button>',
        "</div>",
        "<h4>\u{1F5BC}\uFE0F Multimodal</h4>",
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">',
        '<button id="milan-image-tab">\u{1F3A8} Generate Image</button>',
        '<button id="milan-upscale-btn">\u{1F50D} Upscale HD</button>',
        "</div>",
      ].join("")),
      document.body.appendChild(p));
    var k = document.createElement("button");
    ((k.className = "ghost"),
      (k.id = "milan-model-btn"),
      (k.textContent = "\u{1F916} AI"),
      (k.style.cssText = "font-size:12px;padding:8px 12px;"),
      (k.onclick = function (h) {
        (h.stopPropagation(),
          p.classList.toggle("open"),
          n.classList.remove("open"),
          S.classList.remove("open"));
      }));
    var M = e(".topActions");
    M && e("#refreshBtn") && M.insertBefore(k, e("#refreshBtn"));
    var D = "gpt4o";
    t(".milan-model-card").forEach(function (h) {
      h.onclick = function () {
        (t(".milan-model-card").forEach(function (A) {
          A.classList.remove("active");
        }),
          h.classList.add("active"),
          (D = h.dataset.model),
          (window.__milan_model = D),
          a("Model: " + h.querySelector("b").textContent));
      };
    });
    var y = e("#milan-temp-slider"),
      l = e("#milan-temp-val");
    if (
      (y &&
        l &&
        (y.oninput = function () {
          ((l.textContent = parseFloat(this.value).toFixed(2)),
            (window.__milan_temp = parseFloat(this.value)));
        }),
      t(".milan-persona-chip").forEach(function (h) {
        h.onclick = function () {
          (t(".milan-persona-chip").forEach(function (A) {
            A.classList.remove("active");
          }),
            h.classList.add("active"),
            (window.__milan_persona = h.dataset.persona),
            a("Persona: " + h.textContent));
        };
      }),
      (e("#milan-image-tab").onclick = function () {
        a("\u{1F3A8} Image Generation: Connect your image API key in Settings");
      }),
      (e("#milan-upscale-btn").onclick = function () {
        a(
          "\u{1F50D} Upscale: Select an image post and use this to upscale to HD",
        );
      }),
      setTimeout(function () {
        if (e(".composer") && !e("#milan-attach-btn")) {
          var h = document.createElement("button");
          ((h.id = "milan-attach-btn"),
            (h.className = "ghost"),
            (h.style.cssText =
              "padding:6px 12px;font-size:12px;margin-right:6px;"),
            (h.innerHTML = "\u{1F4CE} Attach"),
            (h.title = "Attach image or document for AI to analyze"));
          var A = document.createElement("input");
          ((A.type = "file"),
            (A.accept = "image/*,.pdf,.txt,.md,.csv"),
            (A.style.display = "none"),
            (A.id = "milan-attach-input"),
            (h.onclick = function () {
              A.click();
            }),
            (A.onchange = function () {
              this.files[0] &&
                (a(
                  "\u{1F4CE} Attached: " +
                    this.files[0].name +
                    " (" +
                    Math.round(this.files[0].size / 1024) +
                    "KB)",
                ),
                (window.__milan_attachment = this.files[0]));
            }));
          var _ = e("#publishBtn");
          _ &&
            (_.parentNode.insertBefore(h, _), _.parentNode.insertBefore(A, _));
        }
      }, 1500),
      (window.milanRenderMarkdown = function (h) {
        return (
          h &&
          (h = (h = (h = (h = (h = (h = (h = (h = (h = h.replace(
            /```(\w*)\n?([\s\S]*?)```/g,
            function (A, _, O) {
              var U = "mc-" + Math.random().toString(36).slice(2, 8);
              return (
                `<div class="milan-code-block"><button class="milan-code-copy" onclick="milanCopyCode('` +
                U +
                `')">Copy</button><code id="` +
                U +
                '">' +
                O.trim().replace(/</g, "&lt;").replace(/>/g, "&gt;") +
                "</code></div>"
              );
            },
          )).replace(
            /`([^`]+)`/g,
            '<code style="background:rgba(36,93,255,.1);padding:1px 5px;border-radius:5px;font-family:monospace;">$1</code>',
          )).replace(
            /^### (.+)$/gm,
            '<div class="milan-md-heading" style="font-size:1.1em;">$1</div>',
          )).replace(
            /^## (.+)$/gm,
            '<div class="milan-md-heading" style="font-size:1.25em;">$1</div>',
          )).replace(
            /^# (.+)$/gm,
            '<div class="milan-md-heading" style="font-size:1.4em;">$1</div>',
          )).replace(
            /\*\*(.+?)\*\*/g,
            '<span class="milan-md-bold">$1</span>',
          )).replace(
            /\*(.+?)\*/g,
            '<span class="milan-md-italic">$1</span>',
          )).replace(
            /\$\$(.+?)\$\$/g,
            '<span class="milan-latex">$1$</span>',
          )).replace(/\$(.+?)\$/g, '<span class="milan-latex">$1</span>'))
        );
      }),
      (window.milanCopyCode = function (h) {
        var A = document.getElementById(h);
        A &&
          navigator.clipboard.writeText(A.textContent).then(function () {
            a("Code copied!");
          });
      }),
      window.SpeechRecognition || window.webkitSpeechRecognition)
    ) {
      var g = document.createElement("button");
      ((g.id = "milan-mic-btn"),
        (g.innerHTML = "\u{1F399}\uFE0F"),
        (g.title = "Voice to Text (hold to dictate)"),
        document.body.appendChild(g));
      var v = new (
        window.SpeechRecognition || window.webkitSpeechRecognition
      )();
      ((v.continuous = !1), (v.interimResults = !1));
      var x = !1;
      ((v.onresult = function (h) {
        var A = h.results[0][0].transcript,
          _ = e(".composer textarea") || e("#postText");
        (_ &&
          ((_.value += (_.value ? " " : "") + A),
          _.dispatchEvent(new Event("input"))),
          a(
            '\u{1F399}\uFE0F "' +
              A.slice(0, 40) +
              (A.length > 40 ? "..." : "") +
              '"',
          ),
          g.classList.remove("recording"),
          (x = !1),
          (g.innerHTML = "\u{1F399}\uFE0F"));
      }),
        (v.onerror = function () {
          (g.classList.remove("recording"),
            (x = !1),
            (g.innerHTML = "\u{1F399}\uFE0F"),
            a("Mic error \u2014 check permissions"));
        }),
        (g.onclick = function () {
          x
            ? (v.stop(),
              g.classList.remove("recording"),
              (g.innerHTML = "\u{1F399}\uFE0F"),
              (x = !1))
            : (v.start(),
              g.classList.add("recording"),
              (g.innerHTML = "\u23F9\uFE0F"),
              (x = !0),
              a("\u{1F399}\uFE0F Listening..."));
        }));
    }
    ((window.milanSpeak = function (h, A) {
      if (!window.speechSynthesis)
        return a("TTS not supported in this browser");
      if (window.speechSynthesis.speaking)
        return (
          window.speechSynthesis.cancel(),
          void (A && A.classList.remove("speaking"))
        );
      var _ = new SpeechSynthesisUtterance(
        h.replace(/<[^>]*>/g, "").slice(0, 500),
      );
      ((_.rate = 0.95),
        (_.pitch = 1),
        (_.onend = function () {
          A && A.classList.remove("speaking");
        }),
        A && A.classList.add("speaking"),
        window.speechSynthesis.speak(_));
    }),
      setTimeout(function () {
        t(".postBody").forEach(function (h) {
          if (!h.querySelector(".milan-tts-btn")) {
            var A = document.createElement("button");
            ((A.className = "milan-tts-btn ghost"),
              (A.style.cssText =
                "font-size:11px;padding:4px 10px;margin-top:6px;"),
              (A.innerHTML = "\u{1F50A} Read"),
              (A.onclick = function () {
                var _ = (h.querySelector(".postTitle") || {}).textContent || "";
                ((_ +=
                  " " + (h.querySelector(".postText") || {}).textContent || ""),
                  milanSpeak(_, A));
              }),
              h.appendChild(A));
          }
        });
      }, 2e3));
    var T = document.createElement("button");
    ((T.id = "milan-export-btn"),
      (T.textContent = "\u{1F4BE} Export"),
      (T.title = "Export posts as PDF, TXT, or JSON"),
      M && e("#logoutBtn") && M.insertBefore(T, e("#logoutBtn")),
      (T.onclick = function () {
        var h = t(".post");
        if (h.length) {
          var A = prompt(
            `Export format?
1 = TXT
2 = JSON
3 = PDF (browser print)`,
            "1",
          );
          if (A) {
            var _ = [];
            if (
              (h.forEach(function (V) {
                var J = (V.querySelector(".postTitle") || {}).textContent || "",
                  G = (V.querySelector(".postText") || {}).textContent || "",
                  Z =
                    (V.querySelector(".personInfo b") || {}).textContent || "";
                _.push({ user: Z, title: J, body: G });
              }),
              A === "1")
            ) {
              var O = _.map(function (V) {
                return (
                  "[" +
                  V.user +
                  `]
` +
                  V.title +
                  `
` +
                  V.body
                );
              }).join(`

---

`);
              (((U = document.createElement("a")).href =
                "data:text/plain;charset=utf-8," + encodeURIComponent(O)),
                (U.download = "milan-export.txt"),
                U.click(),
                a("\u{1F4C4} Exported as TXT"));
            } else if (A === "2") {
              var U,
                j = JSON.stringify(_, null, 2);
              (((U = document.createElement("a")).href =
                "data:application/json;charset=utf-8," + encodeURIComponent(j)),
                (U.download = "milan-export.json"),
                U.click(),
                a("\u{1F4CB} Exported as JSON"));
            } else
              A === "3" &&
                (window.print(),
                a("\u{1F5A8}\uFE0F Opening print dialog for PDF"));
          }
        } else a("No posts to export");
      }));
    var r = e(".search");
    if (r) {
      var u = document.createElement("div");
      ((u.id = "milan-search-hint"),
        (u.textContent =
          '\u2726 Semantic search: try "posts about music" or "@user"'),
        r.appendChild(u));
      var m = e("#globalSearch");
      m &&
        (m.addEventListener("focus", function () {
          u.style.opacity = "1";
        }),
        m.addEventListener("blur", function () {
          u.style.opacity = "0";
        }),
        m.addEventListener("input", function () {
          var h = this.value.toLowerCase();
          t(".postTitle,.postText").forEach(function (A) {
            h && A.textContent.toLowerCase().includes(h)
              ? A.closest(".post") &&
                (A.closest(".post").style.boxShadow = "0 0 0 2px var(--brand)")
              : A.closest(".post") && (A.closest(".post").style.boxShadow = "");
          });
        }));
    }
    var w = document.createElement("button");
    ((w.id = "milan-dwn-toggle"),
      (w.innerHTML = "\u{1F310} DWN: On"),
      (w.title = "Toggle decentralized DWN storage"),
      w.classList.add("active"),
      M &&
        e("#milan-model-btn") &&
        M.insertBefore(w, e("#milan-model-btn").nextSibling));
    var f = !0;
    w.onclick = function () {
      ((f = !f),
        (w.innerHTML = f ? "\u{1F310} DWN: On" : "\u{1F4F1} Local"),
        w.classList.toggle("active", f),
        (window.__milan_dwn_mode = f ? "cloud" : "local"),
        a(
          f
            ? "\u{1F310} DWN cloud storage active"
            : "\u{1F4F1} Local storage mode active",
        ));
    };
    var S = document.createElement("div");
    function E() {
      var h = window.__milan_token_count || 0,
        A = window.__milan_req_count || 0,
        _ = Math.min(100, (h / 1e5) * 100);
      S.innerHTML = [
        '<div style="display:flex;justify-content:space-between;align-items:center;">',
        '<h4 style="margin:0;font-size:14px;font-weight:900;">\u{1F4CA} API Usage Dashboard</h4>',
        `<button class="ghost" onclick="document.getElementById('milan-usage-panel').classList.remove('open')" style="padding:4px 10px;font-size:12px;">\u2715</button>`,
        "</div>",
        '<div class="milan-usage-stat"><span>Tokens Used</span><b>' +
          h.toLocaleString() +
          " / 100K</b></div>",
        '<div class="milan-usage-bar"><div class="milan-usage-bar-fill" style="width:' +
          _ +
          '%"></div></div>',
        '<div class="milan-usage-stat"><span>Total Requests</span><b>' +
          A +
          "</b></div>",
        '<div class="milan-usage-stat"><span>Current Model</span><b>' +
          (window.__milan_model || "gpt4o") +
          "</b></div>",
        '<div class="milan-usage-stat"><span>Temperature</span><b>' +
          (window.__milan_temp || 0.7) +
          "</b></div>",
        '<div class="milan-usage-stat"><span>DWN Mode</span><b>' +
          (f ? "Cloud DWN" : "Local") +
          "</b></div>",
        `<button style="width:100%;margin-top:4px;" onclick="if(confirm('Reset usage counters?')){window.__milan_token_count=0;window.__milan_req_count=0;localStorage.setItem('milan_tokens','0');localStorage.setItem('milan_reqs','0');updateUsagePanel();milanV4Toast('Stats reset');}">Reset Counters</button>`,
      ].join("");
    }
    ((S.id = "milan-usage-panel"),
      (window.__milan_token_count = parseInt(
        localStorage.getItem("milan_tokens") || "0",
        10,
      )),
      (window.__milan_req_count = parseInt(
        localStorage.getItem("milan_reqs") || "0",
        10,
      )),
      (window.updateUsagePanel = E),
      E(),
      document.body.appendChild(S));
    var I = document.createElement("button");
    ((I.id = "milan-usage-btn"),
      (I.textContent = "\u{1F4CA} Usage"),
      (I.style.cssText = "font-size:12px;padding:8px 12px;"),
      (I.onclick = function (h) {
        (h.stopPropagation(),
          E(),
          S.classList.toggle("open"),
          n.classList.remove("open"),
          p.classList.remove("open"));
      }),
      M && e("#logoutBtn") && M.insertBefore(I, e("#logoutBtn")));
    var R = document.createElement("div");
    R.id = "milan-palette-overlay";
    var C = [
        {
          icon: "\u{1F3A8}",
          label: "Switch Theme",
          desc: "Light / Dark / AMOLED",
          action: function () {
            n.classList.add("open");
          },
        },
        {
          icon: "\u{1F916}",
          label: "Switch AI Model",
          desc: "GPT-4o, Claude, Fast, Local",
          action: function () {
            p.classList.add("open");
          },
        },
        {
          icon: "\u{1F4CA}",
          label: "Usage Dashboard",
          desc: "Token & request stats",
          action: function () {
            (E(), S.classList.add("open"));
          },
        },
        {
          icon: "\u{1F4BE}",
          label: "Export Posts",
          desc: "TXT, JSON, or PDF",
          action: function () {
            T.click();
          },
        },
        {
          icon: "\u{1F50A}",
          label: "Read Latest Post Aloud",
          desc: "Text-to-speech playback",
          action: function () {
            var h = e(".postBody");
            if (h) {
              var A =
                (h.querySelector(".postTitle") || {}).textContent ||
                "   " + (h.querySelector(".postText") || {}).textContent ||
                "";
              milanSpeak(A, null);
            }
          },
        },
        {
          icon: "\u{1F310}",
          label: "Toggle DWN Storage",
          desc: "Cloud DWN \u2194 Local",
          action: function () {
            w.click();
          },
        },
        {
          icon: "\u{1F50D}",
          label: "Focus Search",
          desc: "Search posts, people, tags",
          action: function () {
            var h = e("#globalSearch");
            h && (h.focus(), h.select());
          },
        },
        {
          icon: "\u{1F3E0}",
          label: "Go to Feed",
          desc: "Home feed view",
          action: function () {
            var h = e('[onclick*="home"]||[data-view*="feed"]');
            h && h.click();
          },
        },
        {
          icon: "\u{1F464}",
          label: "Open Profile",
          desc: "View your profile",
          action: function () {
            var h = e("#profileBtn");
            h && h.click();
          },
        },
        {
          icon: "\u{1F319}",
          label: "Toggle Dark Mode",
          desc: "Quick dark/light switch",
          action: function () {
            (document.body.classList.toggle("dark"),
              a(
                document.body.classList.contains("dark")
                  ? "Dark mode"
                  : "Light mode",
              ));
          },
        },
        {
          icon: "\u2B1B",
          label: "AMOLED Mode",
          desc: "True black for OLED screens",
          action: function () {
            (document.body.classList.toggle("amoled"),
              a(
                "AMOLED: " +
                  (document.body.classList.contains("amoled") ? "On" : "Off"),
              ));
          },
        },
      ],
      N = C.map(function (h, A) {
        return (
          '<div class="milan-cmd-item" data-cmd="' +
          A +
          '"><span class="cmd-icon">' +
          h.icon +
          '</span><div><div class="cmd-label">' +
          h.label +
          '</div><div class="cmd-desc">' +
          h.desc +
          "</div></div></div>"
        );
      }).join("");
    ((R.innerHTML =
      '<div id="milan-palette"><input id="milan-palette-input" placeholder="\u{1F50D} Type a command..." autocomplete="off"><div id="milan-palette-results">' +
      N +
      "</div></div>"),
      document.body.appendChild(R));
    var P = document.createElement("div");
    function q() {
      R.classList.remove("open");
    }
    ((P.className = "milan-cmd-shortcut"),
      (P.textContent = "\u2318K Command Palette"),
      document.body.appendChild(P),
      (R.onclick = function (h) {
        h.target === R && q();
      }),
      document.addEventListener("keydown", function (h) {
        ((h.ctrlKey || h.metaKey) &&
          h.key === "k" &&
          (h.preventDefault(),
          R.classList.add("open"),
          setTimeout(function () {
            e("#milan-palette-input").focus();
          }, 50)),
          h.key === "Escape" && q());
      }),
      e("#milan-palette-input").addEventListener("input", function () {
        var h = this.value.toLowerCase();
        t(".milan-cmd-item").forEach(function (A) {
          var _ = A.querySelector(".cmd-label").textContent.toLowerCase(),
            O = A.querySelector(".cmd-desc").textContent.toLowerCase();
          A.style.display = !h || _.includes(h) || O.includes(h) ? "" : "none";
        });
      }),
      e("#milan-palette-results").addEventListener("click", function (h) {
        var A = h.target.closest(".milan-cmd-item");
        A && (q(), C[parseInt(A.dataset.cmd)].action());
      }),
      e("#milan-palette-input").addEventListener("keydown", function (h) {
        var A = t('.milan-cmd-item:not([style*="display: none"])'),
          _ = e(".milan-cmd-item.focused"),
          O = _ ? A.indexOf(_) : -1;
        if (h.key === "ArrowDown") {
          (h.preventDefault(), _ && _.classList.remove("focused"));
          var U = A[Math.min(O + 1, A.length - 1)];
          U && U.classList.add("focused");
        } else if (h.key === "ArrowUp") {
          (h.preventDefault(), _ && _.classList.remove("focused"));
          var j = A[Math.max(O - 1, 0)];
          j && j.classList.add("focused");
        } else
          h.key === "Enter" && _ && (q(), C[parseInt(_.dataset.cmd)].action());
      }),
      document.addEventListener("click", function () {
        (n.classList.remove("open"),
          p.classList.remove("open"),
          S.classList.remove("open"));
      }),
      [n, p, S].forEach(function (h) {
        h.addEventListener("click", function (A) {
          A.stopPropagation();
        });
      }),
      (window.__milan_streaming = !1));
    var H = document.createElement("span");
    ((H.id = "milan-stream-badge"),
      (H.style.cssText =
        "font-size:11px;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,.12);color:#059669;font-weight:900;display:none;"),
      (H.textContent = "\u26A1 Live"));
    var F = e("#health");
    F && F.parentNode && F.parentNode.insertBefore(H, F.nextSibling);
    var W = window.fetch;
    ((window.fetch = function () {
      window.__milan_req_count = (window.__milan_req_count || 0) + 1;
      try {
        localStorage.setItem("milan_reqs", String(window.__milan_req_count));
      } catch {}
      return W.apply(this, arguments).then(function (h) {
        window.__milan_token_count = (window.__milan_token_count || 0) + 50;
        try {
          localStorage.setItem(
            "milan_tokens",
            String(window.__milan_token_count),
          );
        } catch {}
        return h;
      });
    }),
      console.log(
        "%c[MILAN V4] 24 Feature Updates Loaded \u2726 Ctrl+K for Command Palette",
        "color:#f59e0b;font-weight:900;font-size:13px;background:rgba(245,158,11,0.1);padding:4px 8px;border-radius:6px;",
      ));
  })(),
  (function () {
    "use strict";
    var e = {
        model: "claude-sonnet-4-20250514",
        persona: "milan",
        temp: 0.7,
        messages: [],
        tokens: parseInt(localStorage.getItem("mai_tokens") || "0", 10),
        requests: parseInt(localStorage.getItem("mai_requests") || "0", 10),
        isLoading: !1,
        ttsActive: !1,
        micActive: !1,
        tone: "casual",
        imgStyle: "realistic",
        activeTab: "chat",
      },
      t = {
        milan:
          "You are MILAN AI, the intelligent assistant of the MILAN social platform \u2014 a privacy-first decentralized social network built on Web5/DWN technology. You are warm, helpful, and knowledgeable about the platform. You speak in a mix of Hindi and English (Hinglish) when appropriate, matching the user's language preference. You help users compose posts, understand privacy settings, debug code, and answer any questions. Be concise, direct, and use relevant emojis occasionally. The platform uses DID/DWN architecture, Node.js backend, and has features like posts, connections, reactions, and more.",
        dev: "You are an expert Python and JavaScript developer. You write clean, efficient, well-commented code. You debug issues systematically, explain concepts clearly, and suggest best practices. When writing code, always include brief comments explaining the logic.",
        analyst:
          "You are a senior data analyst and scientist. You are skilled in Python (pandas, numpy, matplotlib), SQL, statistics, and data visualization. You explain data concepts clearly, help interpret results, and suggest analytical approaches.",
        writer:
          "You are a creative writer and content strategist specializing in social media content. You write engaging, viral-worthy posts, captions, and stories. You understand tone, audience, and platform-specific writing styles.",
        coach:
          "You are a supportive life coach and motivator. You listen actively, ask thoughtful questions, help people set and achieve goals, and provide evidence-based advice. You are empathetic, encouraging, and practical.",
        debug:
          "You are a debugging expert. You systematically analyze code and error messages, identify root causes, suggest fixes, and explain why issues occur. You are thorough and methodical.",
      };
    function a(f) {
      return f
        ? ((f = f.replace(/```(\w*)\n?([\s\S]*?)```/g, function (S, E, I) {
            return (
              "<pre><code>" +
              I.trim().replace(/</g, "&lt;").replace(/>/g, "&gt;") +
              "</code></pre>"
            );
          })),
          (f = f.replace(/`([^`]+)`/g, "<code>$1</code>")),
          (f = f.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")),
          (f = f.replace(/\*([^*]+)\*/g, "<em>$1</em>")),
          (f = f.replace(
            /^### (.+)$/gm,
            '<h4 style="margin:8px 0 4px;color:#93c5fd;">$1</h4>',
          )),
          (f = f.replace(
            /^## (.+)$/gm,
            '<h3 style="margin:10px 0 6px;color:#c4b5fd;">$1</h3>',
          )),
          (f = f.replace(
            /^# (.+)$/gm,
            '<h2 style="margin:10px 0 6px;color:#fbbf24;">$1</h2>',
          )),
          (f = f.replace(/^- (.+)$/gm, "\u2022 $1<br>")),
          (f = f.replace(/\n\n/g, "<br><br>")),
          (f = f.replace(/\n/g, "<br>")),
          f)
        : "";
    }
    async function n(f, S) {
      var E = t[e.persona] || t.milan,
        I = { "Content-Type": "application/json" };
      try {
        var R = localStorage.getItem("milan_token");
        R && (I.Authorization = "Bearer " + R);
      } catch {}
      var C = await fetch("/api/ai/chat", {
          method: "POST",
          headers: I,
          body: JSON.stringify({
            model: e.model,
            max_tokens: 1024,
            temperature: e.temp,
            system: E,
            persona: e.persona,
            messages: f,
          }),
        }),
        N = await C.json().catch(function () {
          return {};
        });
      if (!C.ok || N.success === !1)
        throw new Error(
          N.error ||
            "AI request failed. Make sure an AI API key is set in the server .env.",
        );
      var P = N.reply || "";
      return (
        (e.tokens +=
          (N.usage && N.usage.input_tokens + N.usage.output_tokens) || 80),
        e.requests++,
        localStorage.setItem("mai_tokens", String(e.tokens)),
        localStorage.setItem("mai_requests", String(e.requests)),
        P
      );
    }
    function i(f, S, E) {
      var I = document.getElementById("mai-chat-area");
      if (I) {
        var R = document.createElement("div");
        R.className = "mai-msg " + f;
        var C =
            f === "ai"
              ? "\u{1F916}"
              : window.me && window.me.profile && window.me.profile.display_name
                ? window.me.profile.display_name[0].toUpperCase()
                : "U",
          N = E ? S : a(S);
        return (
          (R.innerHTML =
            '<div class="mai-avatar ' +
            f +
            '">' +
            C +
            '</div><div><div class="mai-bubble">' +
            N +
            "</div>" +
            (f === "ai"
              ? `<div class="mai-msg-actions"><button class="mai-msg-action" onclick="maiSpeak(this.closest('.mai-msg').querySelector('.mai-bubble').innerText)">\u{1F50A} Read</button><button class="mai-msg-action" onclick="navigator.clipboard&&navigator.clipboard.writeText(this.closest('.mai-msg').querySelector('.mai-bubble').innerText)">\u{1F4CB} Copy</button></div>`
              : "") +
            "</div>"),
          I.appendChild(R),
          (I.scrollTop = I.scrollHeight),
          R
        );
      }
    }
    function o() {
      var f = document.getElementById("mai-chat-area"),
        S = document.createElement("div");
      ((S.id = "mai-thinking-bubble"),
        (S.innerHTML =
          '<div class="mai-thinking"><div class="mai-dot-anim"></div><div class="mai-dot-anim"></div><div class="mai-dot-anim"></div><span style="font-size:12px;color:#6b84b0;margin-left:6px;">MILAN AI thinking...</span></div>'),
        f.appendChild(S),
        (f.scrollTop = f.scrollHeight));
    }
    function d() {
      var f = document.getElementById("mai-thinking-bubble");
      f && f.remove();
    }
    async function b() {
      var f = document.getElementById("mai-input"),
        S = (f.value || "").trim();
      if (!(!S || e.isLoading)) {
        ((f.value = ""),
          (f.style.height = ""),
          (document.getElementById("mai-char-count").textContent = "0/4000"),
          i("user", S, !1),
          e.messages.push({ role: "user", content: S }),
          (e.isLoading = !0),
          (document.getElementById("mai-send").disabled = !0),
          o());
        try {
          var E = await n(e.messages);
          (d(),
            e.messages.push({ role: "assistant", content: E }),
            i("ai", E, !1),
            e.messages.length > 30 && (e.messages = e.messages.slice(-28)));
        } catch (I) {
          (d(),
            i(
              "ai",
              "\u274C Error: " +
                I.message +
                '<br><span style="font-size:12px;color:#6b84b0;">API key check karo ya internet connection dekho.</span>',
              !0,
            ));
        }
        ((e.isLoading = !1),
          (document.getElementById("mai-send").disabled = !1),
          f.focus());
      }
    }
    function L(f) {
      var S = document.getElementById("mai-input");
      (S && ((S.value = f), S.focus()), x("chat"));
    }
    function c() {
      var f = document.getElementById("mai-chat-area");
      ((e.messages = []),
        f && (f.innerHTML = ""),
        i("ai", "\u{1F9F9} Chat cleared! Nayi conversation shuru karo.", !0));
    }
    function s() {
      var f = e.messages.map(function (E) {
          return (
            "[" +
            E.role.toUpperCase() +
            `]
` +
            E.content
          );
        }).join(`

---

`),
        S = document.createElement("a");
      ((S.href = "data:text/plain;charset=utf-8," + encodeURIComponent(f)),
        (S.download = "milan-ai-chat-" + Date.now() + ".txt"),
        S.click());
    }
    ((window.maiClearChat = c), (window.maiExportChat = s));
    async function p() {
      var f = document.getElementById("mai-composer-input"),
        S = document.getElementById("mai-composer-output"),
        E = document.getElementById("mai-copy-to-composer"),
        I = ((f && f.value) || "").trim();
      if (!I) {
        S.textContent = "\u26A0\uFE0F Topic likho pehle!";
        return;
      }
      S.innerHTML =
        '<div style="color:#8ba4d4">\xE2\u0161\xA1 Generating...</div>';
      try {
        var R =
            "Write a social media post in " +
            e.tone +
            " tone about: " +
            I +
            ". Keep it engaging, authentic, and around 150-200 words. Add relevant emojis. Make it feel genuine, not corporate.",
          C = await n([{ role: "user", content: R }]);
        ((S.innerHTML = a(C)),
          E && (E.style.display = "block"),
          (window.__mai_generated_post = C));
      } catch (N) {
        S.innerHTML = "\u274C " + N.message;
      }
    }
    async function k() {
      var f = document.getElementById("mai-composer-input"),
        S = document.getElementById("mai-composer-output"),
        E = document.getElementById("mai-copy-to-composer"),
        I = ((f && f.value) || "").trim();
      if (!I) {
        S.textContent = "\u26A0\uFE0F Topic likho pehle!";
        return;
      }
      S.innerHTML =
        '<div style="color:#8ba4d4">\xE2\u0161\xA1 Generating 5 captions...</div>';
      try {
        var R =
            "Generate 5 different social media captions for: " +
            I +
            ". Each should be different in tone and style (casual, professional, funny, inspirational, question-based). Number them 1-5. Keep each under 150 chars.",
          C = await n([{ role: "user", content: R }]);
        ((S.innerHTML = a(C)),
          E && (E.style.display = "block"),
          (window.__mai_generated_post = C));
      } catch (N) {
        S.innerHTML = "\u274C " + N.message;
      }
    }
    ((window.maiGeneratePost = p), (window.maiGenerateCaptions = k));
    function M() {
      var f = window.__mai_generated_post || "",
        S =
          document.querySelector(".composer textarea") ||
          document.querySelector("#postText");
      (S &&
        f &&
        ((S.value = f.replace(/<[^>]*>/g, "")),
        S.dispatchEvent(new Event("input"))),
        document.getElementById("milan-ai-overlay").classList.remove("open"),
        typeof window.toast == "function" &&
          window.toast("\u2705 Content composer mein copy ho gaya!"));
    }
    window.maiCopyToMilanComposer = M;
    async function D() {
      var f = document.getElementById("mai-img-prompt"),
        S = document.getElementById("mai-img-result"),
        E = ((f && f.value) || "").trim();
      if (!E) {
        S.innerHTML = "\u26A0\uFE0F Pehle describe karo kya chahiye!";
        return;
      }
      S.innerHTML =
        '<div style="color:#8ba4d4">\xE2\u0161\xA1 Enhancing your prompt with AI...</div>';
      try {
        var I = {
            realistic: "photorealistic, ultra detailed, 8K",
            anime: "anime style, vibrant colors, Studio Ghibli",
            oil: "oil painting, impressionist, rich textures",
            pixel: "pixel art, 16-bit, retro game style",
            "3d": "3D rendered, Unreal Engine 5, ray tracing",
          },
          R = I[e.imgStyle] || "photorealistic",
          C =
            `Enhance this image generation prompt to make it more vivid and detailed for an AI image generator. Keep the core concept but add artistic details, lighting, composition, and style. Return ONLY the enhanced prompt, nothing else.

Original: ` +
            E +
            `
Style: ` +
            R,
          N = await n([{ role: "user", content: C }]);
        S.innerHTML =
          '<div style="display:flex;flex-direction:column;gap:12px;width:100%;"><div style="font-size:12px;font-weight:700;color:#8ba4d4;">\u2728 AI-Enhanced Prompt:</div><div style="background:rgba(5,10,27,.8);border:1px solid rgba(100,160,255,.2);border-radius:12px;padding:12px;color:#f0e6ff;font-size:13px;line-height:1.6;">' +
          a(N) +
          `</div><button onclick="navigator.clipboard&&navigator.clipboard.writeText(this.previousElementSibling.innerText).then(function(){if(window.toast)window.toast('\u{1F4CB} Copied!');})" style="padding:8px;border-radius:10px;border:1px solid rgba(36,93,255,.3);background:rgba(36,93,255,.1);color:#93c5fd;cursor:pointer;font-weight:700;">\u{1F4CB} Copy Enhanced Prompt</button><div style="font-size:11px;color:#4b6a9a;text-align:center;">Midjourney, DALL-E, or Stable Diffusion mein paste karo</div></div>`;
      } catch (P) {
        S.innerHTML = "\u274C " + P.message;
      }
    }
    window.maiGenerateImageDesc = D;
    async function y(f) {
      var S = document.getElementById("mai-analyze-input"),
        E = document.getElementById("mai-analyze-output"),
        I = ((S && S.value) || "").trim();
      if (!I) {
        E.textContent = "\u26A0\uFE0F Post paste karo pehle!";
        return;
      }
      E.innerHTML =
        '<div style="color:#8ba4d4">\xE2\u0161\xA1 Analyzing...</div>';
      var R = {
        engagement:
          `Analyze this social media post and give an engagement score out of 10. Explain what works and what doesn't. Provide specific improvement tips.

Post: ` + I,
        sentiment:
          `Analyze the sentiment of this post. Is it positive, negative, neutral? What emotions does it evoke? How might different audiences perceive it?

Post: ` + I,
        improve:
          `Improve this social media post. Make it more engaging, add better hooks, improve the CTA, and make it more shareable. Show the improved version clearly.

Post: ` + I,
        hashtags:
          `Suggest 10-15 relevant, trending hashtags for this post. Group them by category (broad, niche, trending). Explain why each is relevant.

Post: ` + I,
      };
      try {
        var C = await n([{ role: "user", content: R[f] }]);
        E.innerHTML = a(C);
      } catch (N) {
        E.innerHTML = "\u274C " + N.message;
      }
    }
    window.maiAnalyze = y;
    function l(f) {
      if (window.speechSynthesis) {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          return;
        }
        var S = new SpeechSynthesisUtterance(
          f.replace(/<[^>]*>/g, "").slice(0, 800),
        );
        ((S.rate = 0.95), window.speechSynthesis.speak(S));
      }
    }
    if (
      ((window.maiSpeak = l),
      window.SpeechRecognition || window.webkitSpeechRecognition)
    ) {
      var g = window.SpeechRecognition || window.webkitSpeechRecognition,
        v = new g();
      ((v.continuous = !1),
        (v.interimResults = !1),
        (v.onresult = function (f) {
          var S = f.results[0][0].transcript,
            E = document.getElementById("mai-input");
          (E && ((E.value = S), E.dispatchEvent(new Event("input"))),
            document.getElementById("mai-mic").classList.remove("recording"),
            (e.micActive = !1),
            (document.getElementById("mai-mic").textContent =
              "\u{1F399}\uFE0F"));
        }),
        (v.onerror = function () {
          (document.getElementById("mai-mic").classList.remove("recording"),
            (e.micActive = !1),
            (document.getElementById("mai-mic").textContent =
              "\u{1F399}\uFE0F"));
        }),
        (document.getElementById("mai-mic").onclick = function () {
          e.micActive
            ? (v.stop(),
              this.classList.remove("recording"),
              (this.textContent = "\u{1F399}\uFE0F"),
              (e.micActive = !1))
            : (v.start(),
              this.classList.add("recording"),
              (this.textContent = "\u23F9\uFE0F"),
              (e.micActive = !0));
        }));
    }
    function x(f) {
      ((e.activeTab = f),
        ["chat", "composer", "image", "analyze", "usage"].forEach(function (E) {
          var I = document.getElementById("mai-" + E + "-view");
          I && (I.style.display = E === f ? "flex" : "none");
        }));
      var S = document.getElementById("mai-image-view");
      (S && (S.style.display = f === "image" ? "flex" : "none"),
        document.querySelectorAll(".mai-tab").forEach(function (E) {
          E.classList.toggle("active", E.dataset.tab === f);
        }),
        f === "usage" && T());
    }
    ((window.maiSwitchTab = x),
      document.querySelectorAll(".mai-tab").forEach(function (f) {
        f.onclick = function () {
          x(this.dataset.tab);
        };
      }));
    function T() {
      var f = document.getElementById("mai-usage-content");
      if (f) {
        var S = [
          {
            label: "Total Tokens Used",
            val: e.tokens.toLocaleString() + " / 100K",
          },
          { label: "Total Requests", val: e.requests },
          {
            label: "Active Model",
            val: e.model
              .replace("claude-", "")
              .replace("-20250514", "")
              .replace("-20251001", ""),
          },
          { label: "Current Persona", val: e.persona },
          { label: "Temperature", val: e.temp },
          { label: "Chat Messages", val: e.messages.length },
        ];
        f.innerHTML =
          S.map(function (E) {
            return (
              '<div class="mai-stat-row"><span>' +
              E.label +
              "</span><b>" +
              E.val +
              "</b></div>"
            );
          }).join("") +
          '<div style="height:8px;"></div><div style="background:rgba(10,20,50,.6);border-radius:12px;overflow:hidden;height:8px;margin:4px 0;"><div style="height:100%;width:' +
          Math.min(100, (e.tokens / 1e5) * 100) +
          '%;background:linear-gradient(90deg,#f59e0b,#d946ef);border-radius:12px;transition:width .5s;"></div></div><div style="font-size:11px;color:#4b6a9a;text-align:right;">' +
          Math.round((e.tokens / 1e5) * 100) +
          `% of free tier</div><button onclick="if(confirm('Reset?')){maiState.tokens=0;maiState.requests=0;localStorage.setItem('mai_tokens','0');localStorage.setItem('mai_requests','0');maiUpdateUsage();}" style="margin-top:10px;width:100%;padding:8px;border-radius:10px;border:1px solid rgba(239,68,68,.3);background:rgba(239,68,68,.1);color:#fca5a5;cursor:pointer;font-weight:700;font-size:12px;">\u{1F5D1}\uFE0F Reset Counters</button>`;
      }
    }
    (document.querySelectorAll(".mai-model-btn").forEach(function (f) {
      f.onclick = function () {
        (document.querySelectorAll(".mai-model-btn").forEach(function (E) {
          E.classList.remove("active");
        }),
          this.classList.add("active"),
          (e.model = this.dataset.model));
        var S = document.getElementById("mai-model-badge");
        S &&
          (S.textContent = e.model
            .replace("claude-", "")
            .replace("-20250514", "")
            .replace("-20251001", ""));
      };
    }),
      document.querySelectorAll(".mai-persona-btn").forEach(function (f) {
        f.onclick = function () {
          (document.querySelectorAll(".mai-persona-btn").forEach(function (S) {
            S.classList.remove("active");
          }),
            this.classList.add("active"),
            (e.persona = this.dataset.persona),
            (e.messages = []),
            i(
              "ai",
              "\u2705 Persona changed to <b>" +
                this.textContent +
                "</b>. New conversation started!",
              !0,
            ));
        };
      }),
      document.querySelectorAll("[data-tone]").forEach(function (f) {
        f.onclick = function () {
          (document.querySelectorAll("[data-tone]").forEach(function (S) {
            S.classList.remove("active");
          }),
            this.classList.add("active"),
            (e.tone = this.dataset.tone));
        };
      }),
      document.querySelectorAll("[data-style]").forEach(function (f) {
        f.onclick = function () {
          (document.querySelectorAll("[data-style]").forEach(function (S) {
            S.classList.remove("active");
          }),
            this.classList.add("active"),
            (e.imgStyle = this.dataset.style));
        };
      }));
    var r = document.getElementById("mai-temp-range"),
      u = document.getElementById("mai-temp-display");
    (r &&
      u &&
      (r.oninput = function () {
        ((e.temp = parseFloat(this.value)),
          (u.textContent = e.temp.toFixed(2)));
      }),
      (document.getElementById("mai-send").onclick = b));
    var m = document.getElementById("mai-input");
    m &&
      (m.addEventListener("keydown", function (f) {
        f.key === "Enter" && !f.shiftKey && (f.preventDefault(), b());
      }),
      m.addEventListener("input", function () {
        ((this.style.height = "auto"),
          (this.style.height = Math.min(120, this.scrollHeight) + "px"));
        var f = document.getElementById("mai-char-count");
        f && (f.textContent = this.value.length + "/4000");
      }));
    var w = document.getElementById("milanAiBtn");
    (w &&
      (w.onclick = function () {
        document.getElementById("milan-ai-overlay").classList.add("open");
      }),
      setTimeout(function () {
        var f = document.getElementById("milan-model-btn");
        f &&
          ((f.textContent = "\u{1F916} AI Chat"),
          (f.onclick = function (S) {
            (S.stopPropagation(),
              document
                .getElementById("milan-ai-overlay")
                .classList.add("open"));
          }));
      }, 500),
      console.log(
        "%c[MILAN AI V5] \u{1F680} Full AI System Active \u2014 Real Claude API Integration",
        "color:#d946ef;font-weight:900;font-size:13px;background:rgba(217,70,239,0.1);padding:6px 12px;border-radius:8px;",
      ));
  })(),
  (function () {
    const e = (a, n = !1) => {
      const i = document.getElementById("authMsg");
      i &&
        ((i.textContent = String(a || "")),
        (i.style.color = n ? "#e5484d" : "#10b981"));
    };
    function t() {
      const a = document.getElementById("togglePasswordBtn"),
        n = document.getElementById("loginPass");
      a &&
        n &&
        !a.dataset.bound &&
        ((a.dataset.bound = "1"),
        a.addEventListener("click", function () {
          n.type = n.type === "password" ? "text" : "password";
        }));
      const i = document.getElementById("forgotPasswordLink"),
        o = document.getElementById("loginEmail");
      (i &&
        o &&
        !i.dataset.bound &&
        ((i.dataset.bound = "1"),
        i.addEventListener("click", function () {
          const d = String(o.value || "").trim();
          this.href = d
            ? "/reset-password?email=" + encodeURIComponent(d)
            : "/reset-password";
        })),
        e(""));
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", t, { once: !0 })
      : t();
  })(),
  (() => {
    function e() {
      const n = document.querySelector(".mcm-fab"),
        i = document.querySelector(".mcm-overlay");
      return i
        ? (i.classList.add("open"),
          i.style.setProperty("display", "flex", "important"),
          i.style.setProperty("visibility", "visible", "important"),
          i.style.setProperty("opacity", "1", "important"),
          i.style.setProperty("pointer-events", "auto", "important"),
          i.style.setProperty("z-index", "2147483646", "important"),
          n?.style.setProperty("z-index", "2147483647", "important"),
          !0)
        : (console.warn("[MILAN] Creative Mode overlay not ready"), !1);
    }
    function t() {
      const n = document.querySelector(".mcm-fab");
      return n
        ? ((n.type = "button"),
          n.setAttribute("aria-label", "Creative Mode"),
          (n.title = "Creative Mode \u2014 change the whole look"),
          n.style.setProperty("position", "fixed", "important"),
          n.style.setProperty("right", "22px", "important"),
          n.style.setProperty("bottom", "22px", "important"),
          n.style.setProperty("width", "48px", "important"),
          n.style.setProperty("height", "48px", "important"),
          n.style.setProperty("display", "grid", "important"),
          n.style.setProperty("place-items", "center", "important"),
          n.style.setProperty("visibility", "visible", "important"),
          n.style.setProperty("opacity", "1", "important"),
          n.style.setProperty("pointer-events", "auto", "important"),
          n.style.setProperty("cursor", "pointer", "important"),
          n.style.setProperty("z-index", "2147483647", "important"),
          n.dataset.milanBridgeBound ||
            ((n.dataset.milanBridgeBound = "1"),
            n.addEventListener(
              "click",
              (i) => {
                (i.preventDefault(), i.stopPropagation(), e());
              },
              !0,
            ),
            n.addEventListener(
              "pointerup",
              (i) => {
                (i.preventDefault(), i.stopPropagation(), e());
              },
              !0,
            ),
            n.addEventListener(
              "touchend",
              (i) => {
                (i.preventDefault(), i.stopPropagation(), e());
              },
              { capture: !0, passive: !1 },
            )),
          !0)
        : !1;
    }
    function a() {
      if (t()) return;
      const n = new MutationObserver(() => {
        t() && n.disconnect();
      });
      (n.observe(document.documentElement, { childList: !0, subtree: !0 }),
        setTimeout(() => {
          (t(), n.disconnect());
        }, 5e3));
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", a, { once: !0 })
      : a();
  })(),
  (() => {
    function e() {
      const t = document.querySelector(".mcm-overlay");
      t &&
        (t.classList.remove("open"),
        t.style.removeProperty("display"),
        t.style.removeProperty("visibility"),
        t.style.removeProperty("opacity"),
        t.style.removeProperty("pointer-events"),
        t.style.removeProperty("z-index"));
    }
    (document.addEventListener(
      "click",
      (t) => {
        if (t.target.closest(".mcm-x")) {
          (t.preventDefault(), t.stopPropagation(), e());
          return;
        }
        const n = t.target.closest(".mcm-overlay");
        n && t.target === n && (t.preventDefault(), t.stopPropagation(), e());
      },
      !0,
    ),
      document.addEventListener(
        "keydown",
        (t) => {
          t.key === "Escape" && e();
        },
        !0,
      ));
  })(),
  (function () {
    "use strict";
    if (window.__milanDashboardV1) return;
    window.__milanDashboardV1 = !0;
    var e = function (y) {
        return String(y ?? "").replace(/[&<>"']/g, function (l) {
          return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }[l];
        });
      },
      t = document.createElement("style");
    ((t.id = "milan-dashboard-v1-style"),
      (t.textContent = `
    #milanDashboardNavBtn{cursor:pointer}
    #milanDashboardOverlay{display:none;position:fixed;inset:0;z-index:99980;background:rgba(3,7,18,.88);backdrop-filter:blur(12px);overflow:auto;padding:clamp(10px,3vw,30px);box-sizing:border-box;color:#e7edf8}
    #milanDashboardOverlay.is-open{display:block}
    #milanDashboardOverlay *{box-sizing:border-box}
    #milanDashboardOverlay .md-shell{max-width:1180px;margin:0 auto;padding-bottom:28px}
    #milanDashboardOverlay .md-top{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:8px 0 24px}
    #milanDashboardOverlay .md-eyebrow{font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#8da5ff;font-weight:800}
    #milanDashboardOverlay .md-title{font-size:clamp(27px,4vw,40px);font-weight:850;letter-spacing:-.04em;margin:6px 0}
    #milanDashboardOverlay .md-sub{color:#9cabc4;font-size:13px;line-height:1.6}
    #milanDashboardOverlay .md-btn{border:1px solid #33445f;background:#142039;color:#eaf0fc;border-radius:11px;padding:10px 14px;font-weight:750;cursor:pointer}
    #milanDashboardOverlay .md-btn:hover{background:#1d2d4a}
    #milanDashboardOverlay .md-btn-primary{background:#344ce0;border-color:#5268f0;color:#fff}
    #milanDashboardOverlay .md-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:20px 0}
    #milanDashboardOverlay .md-card{min-width:0;border:1px solid #253653;border-radius:17px;background:linear-gradient(145deg,rgba(19,33,57,.96),rgba(10,19,36,.96));padding:17px;box-shadow:0 12px 32px rgba(0,0,0,.12)}
    #milanDashboardOverlay .md-metric-label{color:#97a8c4;font-size:12px;font-weight:700}
    #milanDashboardOverlay .md-metric-value{font-size:clamp(25px,3vw,34px);font-weight:850;letter-spacing:-.04em;margin:9px 0 3px;color:#f7f9ff}
    #milanDashboardOverlay .md-metric-note{font-size:11px;color:#8192ae;line-height:1.5}
    #milanDashboardOverlay .md-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:14px}
    #milanDashboardOverlay .md-section-title{font-size:16px;font-weight:800;margin:0 0 5px}
    #milanDashboardOverlay .md-section-sub{color:#8fa0bd;font-size:12px;margin-bottom:15px;line-height:1.5}
    #milanDashboardOverlay .md-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 0;border-top:1px solid rgba(132,153,187,.14)}
    #milanDashboardOverlay .md-row:first-child{border-top:0}
    #milanDashboardOverlay .md-row-main{min-width:0;overflow-wrap:anywhere}
    #milanDashboardOverlay .md-row-title{font-size:13px;font-weight:750;color:#eaf0fc;overflow-wrap:anywhere}
    #milanDashboardOverlay .md-meta{font-size:11px;color:#899bb8;line-height:1.6;margin-top:4px;overflow-wrap:anywhere}
    #milanDashboardOverlay .md-tag{display:inline-block;font-size:10px;font-weight:750;border:1px solid #344764;border-radius:99px;padding:3px 8px;color:#bdcbea;white-space:nowrap}
    #milanDashboardOverlay .md-copy{flex-shrink:0;border:1px solid #344764;border-radius:8px;background:#15243c;color:#dbe7ff;padding:7px 9px;font-size:11px;font-weight:700;cursor:pointer}
    #milanDashboardOverlay .md-empty{padding:20px 0;color:#93a4c1;font-size:13px;line-height:1.7}
    #milanDashboardOverlay .md-note{margin-top:14px;padding:13px 15px;border:1px solid #34415a;border-radius:13px;color:#aebbd1;background:rgba(17,28,48,.75);font-size:12px;line-height:1.7}
    #milanDashboardOverlay .md-footer-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:15px}
    #milanDashboardOverlay .md-status{font-size:12px;color:#8fa8ff;min-height:18px;margin-top:10px}
    @media(max-width:760px){#milanDashboardOverlay .md-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}#milanDashboardOverlay .md-grid{grid-template-columns:1fr}#milanDashboardOverlay .md-card{padding:14px}#milanDashboardOverlay .md-top{align-items:flex-start}}
    @media(max-width:390px){#milanDashboardOverlay .md-metrics{gap:8px}#milanDashboardOverlay .md-metric-value{font-size:25px}#milanDashboardOverlay .md-btn{padding:9px 10px}}
  `),
      document.head.appendChild(t));
    var a = document.createElement("div");
    ((a.id = "milanDashboardOverlay"),
      a.setAttribute("aria-hidden", "true"),
      (a.innerHTML = `
    <div class="md-shell" role="dialog" aria-modal="true" aria-labelledby="milanDashTitle">
      <div class="md-top">
        <div>
          <div class="md-eyebrow">MILAN \xB7 Web5 space</div>
          <h1 class="md-title" id="milanDashTitle">Your Dashboard</h1>
          <div class="md-sub" id="milanDashWelcome">Your records, uploads and account activity in one place.</div>
        </div>
        <button type="button" class="md-btn" id="milanDashClose" aria-label="Close dashboard">\u2715 Close</button>
      </div>
      <div id="milanDashStatus" class="md-status" role="status" aria-live="polite">Loading your dashboard\u2026</div>
      <div class="md-metrics" id="milanDashMetrics"></div>
      <div class="md-grid">
        <section class="md-card">
          <h2 class="md-section-title">\u{1F5C2}\uFE0F Your records</h2>
          <div class="md-section-sub">Records returned by your authenticated account. Private records belonging to other users are not requested.</div>
          <div id="milanDashRecords"><div class="md-empty">Loading records\u2026</div></div>
        </section>
        <section class="md-card">
          <h2 class="md-section-title">\u{1F558} Recent activity</h2>
          <div class="md-section-sub">Recent events from your account activity history.</div>
          <div id="milanDashActivity"><div class="md-empty">Loading activity\u2026</div></div>
        </section>
      </div>
      <div class="md-note"><strong>Archive and restore:</strong> the current backend does not expose a confirmed archive/restore workflow, so this dashboard does not show simulated archive actions.</div>
      <div class="md-card" style="margin-top:14px">
        <h2 class="md-section-title">\u2699\uFE0F Account tools</h2>
        <div class="md-section-sub">Open the existing admin console for registered-user overview and administration. It requires a valid admin token; ordinary login is not admin authorization.</div>
        <div class="md-footer-actions">
          <button type="button" class="md-btn" id="milanDashRefresh">\u21BB Refresh dashboard</button>
          <button type="button" class="md-btn md-btn-primary" id="milanDashAdmin">Open Admin Console \u2197</button>
        </div>
      </div>
    </div>
  `),
      document.body.appendChild(a));
    var n = document.createElement("button");
    ((n.id = "milanDashboardNavBtn"),
      (n.type = "button"),
      (n.textContent = "\u{1F4CA} Dashboard"),
      n.setAttribute("aria-controls", "milanDashboardOverlay"),
      n.setAttribute("aria-haspopup", "dialog"));
    function i() {
      if (!document.getElementById("milanDashboardNavBtn")) {
        var y =
          document.querySelector("#appView .nav") ||
          document.querySelector(".sidebar .nav") ||
          document.querySelector(".nav");
        y && y.appendChild(n);
      }
    }
    function o() {
      try {
        return String(localStorage.getItem("milan_token") || "").trim();
      } catch {
        return "";
      }
    }
    async function d(y) {
      var l = o();
      if (!l)
        throw new Error("Please sign in to load your personal dashboard.");
      var g = await fetch("/api" + y, {
          method: "GET",
          credentials: "same-origin",
          headers: { Accept: "application/json", Authorization: "Bearer " + l },
        }),
        v = await g.json().catch(function () {
          return {};
        });
      if (!g.ok) {
        var x = new Error(v.error || "Request failed (" + g.status + ")");
        throw ((x.status = g.status), x);
      }
      return v;
    }
    function b(y) {
      if (!y) return "Date unavailable";
      var l = new Date(y);
      return Number.isNaN(l.getTime())
        ? "Date unavailable"
        : l.toLocaleString();
    }
    function L(y) {
      var l = {
          "record.created.in.dwn": "Record created",
          "record.updated.in.dwn": "Record updated",
          "record.deleted.from.dwn": "Record deleted",
          "record.permissions.updated.in.dwn": "Record permissions changed",
          "record.shared.from.dwn": "Record shared",
          "media.record.chunked.to.dwn": "Media upload completed",
          "media.record.streamed.to.dwn": "Media upload completed",
          "records.imported.to.dwn": "Records imported",
          "profile.updated": "Profile updated",
          "settings.account_updated": "Account settings updated",
          "settings.privacy_updated": "Privacy settings updated",
          "settings.password_changed": "Password changed",
          "connection.request.sent": "Connection request sent",
          "connection.approved": "Connection approved",
          "protocol.installed": "Protocol installed",
          "auth.email_verified": "Email verified",
          "auth.password_reset_completed": "Password reset completed",
        },
        g = String(y || "");
      return (
        l[g] ||
        g.replace(/[._]+/g, " ").replace(/\b\w/g, function (v) {
          return v.toUpperCase();
        }) ||
        "Account activity"
      );
    }
    function c(y, l, g) {
      return (
        '<div class="md-card"><div class="md-metric-label">' +
        e(y) +
        '</div><div class="md-metric-value">' +
        e(l) +
        '</div><div class="md-metric-note">' +
        e(g) +
        "</div></div>"
      );
    }
    function s(y) {
      var l = document.getElementById("milanDashRecords");
      if (!y.length) {
        l.innerHTML =
          '<div class="md-empty">No records were returned for your account yet. Upload a file or create a record to see it here.</div>';
        return;
      }
      l.innerHTML = y
        .slice(0, 12)
        .map(function (g) {
          var v = String(g.accessMode || (g.published ? "public" : "private")),
            x = g.title || g.schema || "Untitled record",
            T = String(g.id || g.dwnRecordId || ""),
            r = String(g.dataFormat || "Record");
          return (
            '<div class="md-row"><div class="md-row-main"><div class="md-row-title">' +
            e(x) +
            '</div><div class="md-meta">' +
            e(r) +
            " \xB7 " +
            e(b(g.dateModified || g.dateCreated)) +
            '</div><div style="margin-top:6px"><span class="md-tag">' +
            e(v.replace(/_/g, " ")) +
            '</span></div></div><button type="button" class="md-copy" data-copy-id="' +
            e(T) +
            '">Copy ID</button></div>'
          );
        })
        .join("");
    }
    function p(y) {
      var l = document.getElementById("milanDashActivity");
      if (!y.length) {
        l.innerHTML =
          '<div class="md-empty">No activity has been recorded yet. Your future uploads and account actions will appear here.</div>';
        return;
      }
      l.innerHTML = y
        .slice(0, 12)
        .map(function (g) {
          return (
            '<div class="md-row"><div class="md-row-main"><div class="md-row-title">' +
            e(L(g.action)) +
            '</div><div class="md-meta">' +
            e(b(g.at)) +
            "</div></div></div>"
          );
        })
        .join("");
    }
    async function k() {
      var y = document.getElementById("milanDashStatus");
      y.textContent = "Loading your records and activity\u2026";
      var l = await Promise.allSettled([
          d("/records?dbPage=1&limit=100"),
          d("/records/stats"),
          d("/activity"),
        ]),
        g =
          l[0].status === "fulfilled" && Array.isArray(l[0].value)
            ? l[0].value
            : [],
        v = l[1].status === "fulfilled" ? l[1].value : {},
        x =
          l[2].status === "fulfilled" && Array.isArray(l[2].value)
            ? l[2].value
            : [],
        T = l.filter(function (R) {
          return R.status === "rejected";
        }),
        r = x.filter(function (R) {
          return /media\.record\.(chunked|streamed)\.to\.dwn/.test(
            String(R.action || ""),
          );
        }).length,
        u = Number.isFinite(Number(v.total)) ? Number(v.total) : g.length,
        m = Number.isFinite(Number(v.private)) ? Number(v.private) : 0,
        w = Number.isFinite(Number(v.public)) ? Number(v.public) : 0,
        f = Number.isFinite(Number(v.sharedByMe)) ? Number(v.sharedByMe) : 0;
      ((document.getElementById("milanDashMetrics").innerHTML = [
        c("Your records", u, "Total reported by your records API"),
        c("Private records", m, "Visible only to your account"),
        c("Public records", w, "Records marked public"),
        c(
          "Recent media uploads",
          r,
          "Media uploads in the latest activity entries",
        ),
      ].join("")),
        s(g),
        p(x),
        T.length === 3 &&
        T.every(function (R) {
          return R.reason && R.reason.status === 401;
        })
          ? (y.textContent =
              "Your session may have expired. Sign in again to view your dashboard.")
          : T.length
            ? (y.textContent =
                "Some dashboard data could not be loaded. Use Refresh dashboard to retry.")
            : (y.textContent =
                "Dashboard updated \xB7 " + b(new Date().toISOString())));
      var S = document.getElementById("milanDashWelcome");
      try {
        var E = JSON.parse(localStorage.getItem("milan_user") || "{}"),
          I =
            (E.profile && E.profile.display_name) ||
            E.displayName ||
            E.name ||
            E.email ||
            "";
        S.textContent = I
          ? "Welcome back, " + I + ". Here is your personal MILAN activity."
          : "Your records, uploads and account activity in one place.";
      } catch {
        S.textContent =
          "Your records, uploads and account activity in one place.";
      }
    }
    function M() {
      (a.classList.add("is-open"),
        a.setAttribute("aria-hidden", "false"),
        k().catch(function () {
          document.getElementById("milanDashStatus").textContent =
            "Could not load your dashboard. Please try refreshing.";
        }));
    }
    function D() {
      (a.classList.remove("is-open"), a.setAttribute("aria-hidden", "true"));
    }
    (n.addEventListener("click", M),
      document.getElementById("milanDashClose").addEventListener("click", D),
      document
        .getElementById("milanDashRefresh")
        .addEventListener("click", function () {
          k().catch(function () {
            document.getElementById("milanDashStatus").textContent =
              "Refresh failed. Please try again.";
          });
        }),
      document
        .getElementById("milanDashAdmin")
        .addEventListener("click", function () {
          window.location.href = "/admin-users.html";
        }),
      a.addEventListener("click", function (y) {
        y.target === a && D();
        var l = y.target.closest("[data-copy-id]");
        if (l) {
          var g = l.getAttribute("data-copy-id") || "";
          if (!g) return;
          navigator.clipboard && navigator.clipboard.writeText
            ? navigator.clipboard
                .writeText(g)
                .then(function () {
                  document.getElementById("milanDashStatus").textContent =
                    "Record ID copied.";
                })
                .catch(function () {
                  window.prompt("Copy record ID", g);
                })
            : window.prompt("Copy record ID", g);
        }
      }),
      document.addEventListener("keydown", function (y) {
        y.key === "Escape" && a.classList.contains("is-open") && D();
      }),
      i(),
      document.getElementById("milanDashboardNavBtn") ||
        window.addEventListener("milan:app-ready", i, { once: !0 }));
  })(),
  (function () {
    "use strict";
    var e = null,
      t =
        "BroadcastChannel" in window
          ? new BroadcastChannel("milan-feed-updates")
          : null;
    function a() {
      e ||
        document.hidden ||
        !navigator.onLine ||
        (e = setTimeout(function () {
          ((e = null),
            typeof window.milanRefreshHomeFeed == "function" &&
              window.milanRefreshHomeFeed());
        }, 250));
    }
    (t && (t.onmessage = a),
      window.addEventListener("focus", a),
      window.addEventListener("online", a),
      document.addEventListener("visibilitychange", function () {
        document.hidden || a();
      }),
      setInterval(a, 3e4));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".profile .milan-avatar-upload");
      if (!t || t.dataset.didRingReady) return;
      ((t.dataset.didRingReady = "1"), t.classList.add("milan-did-identity"));
      const a = document.getElementById("myDid");
      a?.textContent.trim()
        ? (t.setAttribute("data-did-state", "active"),
          (t.title = "Milan Web5 identity \u2022 DID active"))
        : (t.setAttribute("data-did-state", "resolving"),
          (t.title = "Milan Web5 identity \u2022 resolving DID"));
      const n = () => {
        if (!a) return;
        a.textContent.trim() &&
          (t.setAttribute("data-did-state", "active"),
          (t.title = "Milan Web5 identity \u2022 DID active"));
      };
      (a &&
        new MutationObserver(n).observe(a, {
          childList: !0,
          subtree: !0,
          characterData: !0,
        }),
        n());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 700));
  })(),
  (() => {
    const e = "myDwn",
      t = "/api/cloud-dwn/status",
      a = "/api/profile";
    let n = null,
      i = !1,
      o = !1;
    const d = () => {
        try {
          return (
            localStorage.getItem("milan_token") ||
            localStorage.getItem("milan_token") ||
            ""
          );
        } catch {
          return "";
        }
      },
      b = (p) => {
        const k = document.getElementById(e);
        if (!k) return;
        const M = {
          connected: "Cloud storage connected",
          connecting: "Checking cloud storage...",
          reconnecting: "Checking cloud storage...",
          disconnected: "Cloud storage unavailable",
        };
        ((k.textContent = M[p] || "Cloud storage status unknown"),
          (k.dataset.dwnConnection = p),
          (k.title =
            p === "connected"
              ? "Voroa PostgreSQL core storage is reachable. Signed DWN protocol execution is not integrated."
              : "Cloud storage configuration or authenticated profile check needs attention."));
      };
    async function L() {
      if (o || i) return;
      const p = d();
      if (p) {
        ((i = !0), b("connecting"));
        try {
          const k = await fetch(t, {
              method: "GET",
              cache: "no-store",
              headers: {
                Authorization: "Bearer " + p,
                Accept: "application/json",
                "Cache-Control": "no-cache",
              },
            }),
            M = await k.json().catch(() => ({}));
          if (
            !k.ok ||
            M?.ok !== !0 ||
            M?.mode !== "voroa-postgresql" ||
            M?.storage?.mode !== "voroa-postgresql" ||
            M?.storage?.voroaDatabaseReachable !== !0
          )
            throw new Error(
              "Voroa PostgreSQL core storage is not reachable (HTTP " +
                k.status +
                ").",
            );
          const D = await fetch(a, {
              method: "GET",
              cache: "no-store",
              headers: {
                Authorization: "Bearer " + p,
                Accept: "application/json",
                "Cache-Control": "no-cache",
              },
            }),
            y = await D.json().catch(() => ({}));
          if (!D.ok)
            throw new Error(
              y?.detail || y?.error || "Profile sync failed: " + D.status,
            );
          b("connected");
        } catch (k) {
          (console.warn(
            "[MILAN DWN] background health check failed:",
            k.message,
          ),
            b("disconnected"));
        } finally {
          i = !1;
        }
      }
    }
    function c() {
      o ||
        (clearTimeout(n),
        (n = setTimeout(async () => {
          (await L(), c());
        }, 6e4)));
    }
    function s() {
      ((o = !1),
        setTimeout(() => {
          o || L().finally(c);
        }, 1200),
        document.addEventListener("visibilitychange", () => {
          document.hidden || L().finally(c);
        }));
    }
    ((window.__milanDwnConnection = {
      check: L,
      stop() {
        ((o = !0), clearTimeout(n));
      },
    }),
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", s, { once: !0 })
        : s());
  })(),
  (() => {
    const e = (g) => document.getElementById(g);
    let n = null;
    function i() {
      try {
        return (
          localStorage.getItem("milan_token") ||
          localStorage.getItem("milan_token") ||
          ""
        );
      } catch {
        return "";
      }
    }
    function o(g) {
      return (
        (g = String(g || "").trim()),
        g ? (g.length <= 30 ? g : `${g.slice(0, 17)}\u2026${g.slice(-10)}`) : ""
      );
    }
    function d(g) {
      let v = document.querySelector(".milan-identity-toast");
      (v ||
        ((v = document.createElement("div")),
        (v.className = "milan-identity-toast"),
        document.body.appendChild(v)),
        (v.textContent = g),
        v.classList.add("show"),
        clearTimeout(v.__timer),
        (v.__timer = setTimeout(() => v.classList.remove("show"), 1800)));
    }
    async function b(g) {
      if (!g) return !1;
      try {
        return (await navigator.clipboard.writeText(g), !0);
      } catch {}
      try {
        const v = document.createElement("textarea");
        ((v.value = g),
          v.setAttribute("readonly", ""),
          (v.style.position = "fixed"),
          (v.style.left = "-9999px"),
          (v.style.top = "0"),
          (v.style.opacity = "0"),
          document.body.appendChild(v),
          v.focus(),
          v.select(),
          v.setSelectionRange(0, v.value.length));
        const x = document.execCommand("copy");
        return (v.remove(), x);
      } catch {
        return !1;
      }
    }
    async function L(g, v = {}) {
      const x = new AbortController(),
        T = setTimeout(() => x.abort(), 8e3);
      try {
        const r = await fetch(g, { cache: "no-store", ...v, signal: x.signal });
        let u = null;
        try {
          u = await r.json();
        } catch {}
        return { ok: r.ok, status: r.status, data: u };
      } finally {
        clearTimeout(T);
      }
    }
    async function c() {
      const g = i();
      if (!g) return null;
      try {
        const v = await L("/api/auth/me", {
          method: "GET",
          headers: { Accept: "application/json", Authorization: "Bearer " + g },
        });
        if (!v.ok)
          return (
            console.warn("[MILAN] identity fetch failed:", v.status),
            null
          );
        const x = v.data || {},
          T = x?.user || x?.data?.user || x?.data || x,
          r = x?.profile || x?.data?.profile || T?.profile || {},
          u = String(T?.did || r?.did || x?.did || "").trim(),
          m = T?.dwn || r?.dwn || x?.dwn || null;
        return { did: u, dwn: m };
      } catch (v) {
        return (console.warn("[MILAN] identity fetch error:", v), null);
      }
    }
    async function s(g, v) {
      const x = v && typeof v == "object" ? v : n;
      return String(x?.endpoint || x?.spaceId || x?.id || "").trim() ||
        x?.spaceId
        ? ((n = x),
          { state: "Connected", detail: x.endpoint || `space:${x.spaceId}` })
        : g
          ? ((n = n || { mode: "assigned", id: g }),
            { state: "Connected", detail: "assigned" })
          : { state: "Connected", detail: "Waiting for the assigned DWN" };
    }
    function p(g, v, x) {
      const T = e("myDid"),
        r = e("myDwn"),
        u = e("privacyScore");
      (T && g && (T.textContent = g),
        r &&
          (typeof v == "string" && v.trim()
            ? (r.textContent = v.trim())
            : v && typeof v == "object"
              ? (r.textContent =
                  v.endpoint || v.spaceId || v.mode || v.id || "Connected")
              : n &&
                (r.textContent =
                  n.endpoint || n.spaceId || n.mode || n.id || "Connected")),
        u && x && (u.textContent = x));
    }
    function k(g) {
      const v = document.querySelector(".milan-identity-status-chip.did");
      if (!v) return;
      let x = v.querySelector(".milan-did-inline");
      if (!x) {
        const u = v.querySelector(".value");
        ((x = document.createElement("div")),
          (x.className = "milan-did-inline"));
        const m = document.createElement("span");
        m.className = "value";
        const w = document.createElement("button");
        ((w.type = "button"),
          (w.className = "milan-did-copy"),
          (w.textContent = "\u29C9"),
          (w.title = "Copy full DID"),
          w.setAttribute("aria-label", "Copy full DID"),
          w.addEventListener("click", async (f) => {
            (f.preventDefault(), f.stopPropagation());
            const S = w.dataset.fullDid || "";
            if (!S) {
              d("DID is not available yet");
              return;
            }
            (await b(S))
              ? ((w.textContent = "\u2713"),
                w.classList.add("copied"),
                d("DID copied to clipboard"),
                setTimeout(() => {
                  ((w.textContent = "\u29C9"), w.classList.remove("copied"));
                }, 1300))
              : d("Copy failed \u2014 select the DID manually");
          }),
          x.appendChild(m),
          x.appendChild(w),
          u?.replaceWith(x));
      }
      const T = x.querySelector(".value"),
        r = x.querySelector(".milan-did-copy");
      if (!g) {
        ((T.textContent = "Active"),
          (r.disabled = !0),
          (r.dataset.fullDid = ""),
          (v.title = "Authenticated identity"),
          v.classList.remove("active", "resolving", "unavailable"),
          v.classList.add("active"));
        return;
      }
      ((T.textContent = o(g)),
        (r.disabled = !1),
        (r.dataset.fullDid = g),
        (v.title = g),
        v.classList.remove("active", "resolving", "unavailable"),
        v.classList.add("active"));
    }
    function M(g) {
      const v = document.querySelector(".milan-identity-status-chip.dwn");
      if (!v) return;
      const x = v.querySelector(".value");
      if (!x) return;
      const T = "Connected";
      ((x.textContent = "Connected"),
        v.classList.remove("connected", "resolving", "unavailable"),
        v.classList.add(T.toLowerCase()),
        (v.title = g?.detail
          ? `DWN: ${g.detail}`
          : "DWN status is being resolved"));
    }
    function D() {
      const g = document.querySelector(".milan-identity-status-chip.privacy");
      if (!g) return;
      const v = g.querySelector(".value"),
        x = e("privacyScore")?.textContent.trim();
      v && (v.textContent = x || "\u2014");
    }
    async function y() {
      const g = await c(),
        v = String(g?.did || "").trim();
      if (v) {
        k(v);
        const x = g?.dwn || n || { mode: "assigned", id: v };
        ((n = x), p(v, x, e("privacyScore")?.textContent.trim()));
        const T = !!(
          x &&
          typeof x == "object" &&
          (String(x.endpoint || "").trim() ||
            String(x.spaceId || "").trim() ||
            String(x.id || "").trim())
        );
        (M({
          state: "Connected",
          detail:
            x?.endpoint ||
            (x?.spaceId ? `space:${x.spaceId}` : x?.id) ||
            "assigned",
        }),
          D());
        return;
      }
      (k(""), M({ state: "Connected", detail: "assigned" }), D());
    }
    function l() {
      setTimeout(() => {
        i() && y();
      }, 2e3);
      let g = !1;
      const v = async () => {
        if (!g) {
          g = !0;
          try {
            await y();
          } finally {
            g = !1;
          }
        }
      };
      (setInterval(v, 5e3),
        document.addEventListener("visibilitychange", () => {
          document.hidden || v();
        }),
        window.addEventListener("online", v));
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", l, { once: !0 })
      : l();
  })(),
  (() => {
    const e = (n) => document.getElementById(n);
    function t() {
      const n = e("privacyScore")?.textContent.trim(),
        i = document.querySelector(
          ".milan-identity-status-chip.privacy .value",
        );
      i && (i.textContent = /^\d+%$/.test(n || "") ? n : "\u2014");
      const o = e("myDid")?.textContent.trim(),
        d = document.querySelector(".milan-identity-status-chip.did .value");
      d &&
        !d.closest(".milan-did-inline") &&
        (d.textContent = o
          ? o.length > 27
            ? o.slice(0, 16) + "\u2026" + o.slice(-9)
            : o
          : "Active");
    }
    function a() {
      (t(),
        [e("myDid"), e("myDwn"), e("privacyScore")]
          .filter(Boolean)
          .forEach((n) => {
            new MutationObserver(t).observe(n, {
              childList: !0,
              subtree: !0,
              characterData: !0,
            });
          }),
        setInterval(t, 700));
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", a, { once: !0 })
      : a();
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".profile");
      if (!t || t.dataset.identityStatusReady) return;
      const a = document.getElementById("myName"),
        n = document.getElementById("myDid"),
        i = document.getElementById("myDwn"),
        o = document.getElementById("privacyScore");
      if (!a) return;
      t.dataset.identityStatusReady = "1";
      const d = document.createElement("div");
      ((d.className = "milan-identity-status-row"),
        (d.innerHTML = `
      <div class="milan-identity-status-chip did">
        <span class="label">DID</span>
        <span class="value">Active</span>
      </div>

      <div class="milan-identity-status-chip dwn">
        <span class="label">DWN</span>
        <span class="value" data-dwn-live-state="1">Connected</span>
      </div>

      <div class="milan-identity-status-chip privacy">
        <span class="label">Privacy</span>
        <span class="value">\u2014</span>
      </div>
    `));
      const b = document.getElementById("myEmail");
      b ? b.insertAdjacentElement("afterend", d) : t.appendChild(d);
      const L = d.querySelector(".did .value"),
        c = d.querySelector(".dwn .value"),
        s = d.querySelector(".privacy .value"),
        p = () => {
          const M = n?.textContent.trim() || "",
            D = i?.textContent.replace(/^Cloud DWN:\s*/i, "").trim() || "",
            y = o?.textContent.trim() || "";
          ((L.textContent = "Active"),
            (c.textContent = "Connected"),
            (s.textContent = y || "\u2014"));
        },
        k = new MutationObserver(p);
      ([n, i, o].filter(Boolean).forEach((M) => {
        k.observe(M, { childList: !0, subtree: !0, characterData: !0 });
      }),
        p());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 900));
  })(),
  (function () {
    if (!window.__milanPerfGuard) {
      window.__milanPerfGuard = !0;
      var e = window.setInterval.bind(window),
        t = window.clearInterval.bind(window),
        a = new Map(),
        n = 0;
      ((window.setInterval = function (i, o) {
        if (typeof i != "function") return e.apply(window, arguments);
        var d = Array.prototype.slice.call(arguments, 2),
          b = ++n,
          L = {
            fn: i,
            ms: Math.max(Number(o) || 0, 0),
            extra: d,
            handle: null,
          };
        function c() {
          if (!document.hidden)
            try {
              L.fn.apply(window, L.extra);
            } catch (s) {
              console.warn("[perf-guard]", s);
            }
        }
        return ((L.handle = e(c, L.ms)), (L.run = c), a.set(b, L), b);
      }),
        (window.clearInterval = function (i) {
          var o = a.get(i);
          if (o) {
            (t(o.handle), a.delete(i));
            return;
          }
          t(i);
        }),
        document.addEventListener("visibilitychange", function () {
          document.hidden ||
            a.forEach(function (i) {
              try {
                i.run();
              } catch {}
            });
        }));
    }
  })(),
  (function () {
    "use strict";
    if (window.__milanPredictiveLayerV2) return;
    window.__milanPredictiveLayerV2 = !0;
    const e = new Set(),
      t = [],
      a = new Map(),
      n = 1200;
    let i = "",
      o,
      d,
      b = null,
      L = 0,
      c = 0;
    function s() {
      try {
        return localStorage.getItem("milan_token") || "";
      } catch {
        return "";
      }
    }
    function p() {
      const r =
        navigator.connection ||
        navigator.mozConnection ||
        navigator.webkitConnection;
      return !(
        r &&
        (r.saveData || /^(slow-2g|2g)$/i.test(String(r.effectiveType || "")))
      );
    }
    async function k(r, u) {
      const m = s();
      if (!m) return null;
      const w = Object.assign(
        { cache: "no-store", credentials: "same-origin" },
        u || {},
      );
      ((w.headers = Object.assign(
        { Accept: "application/json", Authorization: "Bearer " + m },
        w.headers || {},
      )),
        w.body && (w.headers["Content-Type"] = "application/json"));
      const f = await fetch("/api" + r, w),
        S = await f.json().catch(() => ({}));
      if (!f.ok) throw new Error("Predictive API HTTP " + f.status);
      return S;
    }
    function M(r) {
      const u = String(r.id || "").startsWith("post-")
          ? r.id.slice(5)
          : r.getAttribute("data-record-id") || "",
        m = String(u).trim();
      return m && m.length <= 256 && !/[\u0000-\u001f]/.test(m) ? m : "";
    }
    function D() {
      if (b !== null) return;
      const r = Math.max(300, 4500 - (Date.now() - L));
      b = setTimeout(function () {
        ((b = null), g());
      }, r);
    }
    async function y(r) {
      if (!(!s() || e.has(r))) {
        for (e.add(r), t.push(r); t.length > n; ) e.delete(t.shift());
        try {
          const u = await k("/stream/view", {
            method: "POST",
            body: JSON.stringify({ contentCid: r }),
          });
          u && u.ok && D();
        } catch {}
      }
    }
    function l(r) {
      if (c >= 1) return !1;
      const u = document.getElementById("post-" + r);
      if (!u) return !1;
      const m = u.getBoundingClientRect(),
        w = window.innerHeight || document.documentElement.clientHeight || 0;
      if (m.top <= w + 900) return !1;
      const f = u.querySelector(
        ".milanUniversalPlayer video, video[data-milan-inline-only='1']",
      );
      if (
        !f ||
        f.dataset.milanPredictivePrepared === "1" ||
        f.dataset.milanDirectReady === "1" ||
        f.dataset.milanDirectLoading === "1" ||
        f.dataset.milanDirectFallback === "1" ||
        typeof window.milanEnsureDirectVideo != "function"
      )
        return !1;
      ((f.dataset.milanPredictivePrepared = "1"), c++);
      try {
        const S = window.milanEnsureDirectVideo(f, r);
        S && typeof S.catch == "function" && S.catch(function () {});
      } catch {}
      return !0;
    }
    async function g() {
      if (!(!s() || !p())) {
        L = Date.now();
        try {
          const r = document.getElementById("feed"),
            u = r
              ? Array.from(r.querySelectorAll("article.post"))
                  .map(M)
                  .filter(Boolean)
                  .slice(0, 12)
              : [];
          if (!u.length) return;
          const m = new URLSearchParams();
          u.forEach((S) => m.append("candidateId", S));
          const w = await k("/stream/prefetch?" + m.toString()),
            f = w && Array.isArray(w.prefetch) ? w.prefetch : [];
          for (const S of f) {
            const E = String((S && S.recordId) || "").trim();
            if (!(!E || E.length > 256) && l(E)) break;
          }
        } catch {}
      }
    }
    function v(r) {
      for (const w of r)
        a.set(w.target, w.isIntersecting ? w.intersectionRatio : 0);
      let u = null,
        m = 0;
      for (const [w, f] of a) {
        if (!w.isConnected) {
          a.delete(w);
          continue;
        }
        f > m && ((u = w), (m = f));
      }
      if (u && m >= 0.6) {
        const w = M(u);
        w && w !== i && ((i = w), y(w));
      }
    }
    function x() {
      const r = document.getElementById("feed");
      r &&
        ("IntersectionObserver" in window &&
          (o ||
            (o = new IntersectionObserver(v, {
              threshold: [0, 0.4, 0.6, 0.8, 1],
            })),
          r.querySelectorAll("article.post").forEach((u) => {
            u.dataset.milanPredictiveObserved ||
              ((u.dataset.milanPredictiveObserved = "1"), o.observe(u));
          })),
        !d &&
          "MutationObserver" in window &&
          ((d = new MutationObserver(x)),
          d.observe(r, { childList: !0, subtree: !0 })));
    }
    function T() {
      if (
        (x(),
        !document.getElementById("feed") &&
          document.body &&
          "MutationObserver" in window)
      ) {
        const r = new MutationObserver(function () {
          document.getElementById("feed") && (r.disconnect(), x());
        });
        r.observe(document.body, { childList: !0, subtree: !0 });
      }
    }
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", T, { once: !0 })
      : T(),
      (window.MilanPredictiveLayer = {
        version: 2,
        get status() {
          return {
            trackedRecords: e.size,
            observedCards: a.size,
            earlyVideoPrepares: c,
          };
        },
      }));
  })(),
  (function () {
    "use strict";
    if (window.__milanTravelLocation) return;
    window.__milanTravelLocation = !0;
    var e = null,
      t = null,
      a = null,
      n = "milan_travel_location_access",
      i = `
    .mtravel-btn{
      display:flex!important;align-items:center!important;gap:8px!important;
      width:100%!important;text-align:left!important;margin-top:4px!important;
    }
    .mtravel-panel{
      position:fixed;inset:0;z-index:100000;display:none;
      align-items:center;justify-content:center;padding:18px;
      background:rgba(1,6,18,.72);backdrop-filter:blur(12px);
    }
    .mtravel-panel.open{display:flex;animation:mtravelFade .18s ease}
    @keyframes mtravelFade{from{opacity:0}to{opacity:1}}
    .mtravel-card{
      width:min(560px,100%);max-height:min(760px,calc(100vh - 36px));
      overflow:auto;border-radius:26px;padding:22px;
      color:#eef2ff;background:linear-gradient(160deg,#0a1a3e,#07132f);
      border:1px solid rgba(245,158,11,.25);
      box-shadow:0 30px 90px rgba(0,0,0,.55);
    }
    .mtravel-head{display:flex;align-items:center;gap:12px}
    .mtravel-icon{
      width:46px;height:46px;border-radius:15px;display:grid;place-items:center;
      font-size:23px;background:linear-gradient(135deg,#f59e0b,#d946ef);
    }
    .mtravel-title{font-size:18px;font-weight:900}
    .mtravel-sub{font-size:11px;color:#8ba4d4;margin-top:3px}
    .mtravel-close{
      margin-left:auto;width:36px!important;height:36px!important;
      border:0!important;border-radius:50%!important;cursor:pointer!important;
    }
    .mtravel-privacy{
      margin-top:16px;padding:13px 14px;border-radius:15px;
      background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.2);
    }
    .mtravel-privacy strong{display:block;font-size:12px;color:#86efac}
    .mtravel-privacy span{display:block;font-size:10.5px;line-height:1.55;color:#a9bad8;margin-top:4px}
    .mtravel-status{
      margin-top:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:9px;
    }
    .mtravel-stat{
      padding:12px;border-radius:14px;background:rgba(255,255,255,.035);
      border:1px solid rgba(148,163,184,.1)
    }
    .mtravel-stat b{display:block;font-size:16px}
    .mtravel-stat span{display:block;font-size:9px;color:#7183a6;margin-top:4px;text-transform:uppercase;letter-spacing:.06em}
    .mtravel-route{
      margin-top:14px;padding:15px;border-radius:16px;
      background:rgba(91,124,250,.06);border:1px solid rgba(91,124,250,.14);
    }
    .mtravel-route-row{display:flex;align-items:center;gap:10px}
    .mtravel-dot{width:11px;height:11px;border-radius:50%;background:#22c55e;box-shadow:0 0 12px rgba(34,197,94,.45)}
    .mtravel-dot.b{background:#f59e0b;box-shadow:0 0 12px rgba(245,158,11,.45)}
    .mtravel-route-label{font-size:11px;color:#8fa2c5}
    .mtravel-route-value{font-size:13px;font-weight:800;color:#eef2ff}
    .mtravel-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:15px}
    .mtravel-actions button{
      min-height:40px!important;padding:0 14px!important;border-radius:12px!important;
      border:0!important;cursor:pointer!important;font-weight:900!important;
    }
    .mtravel-primary{background:linear-gradient(135deg,#f59e0b,#fbbf24)!important;color:#071126!important}
    .mtravel-secondary{background:rgba(255,255,255,.06)!important;color:#d9e2f3!important;border:1px solid rgba(148,163,184,.14)!important}
    .mtravel-danger{background:rgba(239,68,68,.12)!important;color:#fca5a5!important;border:1px solid rgba(239,68,68,.18)!important}
    .mtravel-note{margin-top:13px;font-size:10px;line-height:1.55;color:#7286aa}
    .mtravel-access{
      margin-top:14px;padding:15px;border-radius:16px;
      background:rgba(217,70,239,.045);border:1px solid rgba(217,70,239,.14);
    }
    .mtravel-access-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .mtravel-access-title{font-size:12px;font-weight:900;color:#eef2ff}
    .mtravel-access-state{
      font-size:9px;font-weight:900;padding:5px 8px;border-radius:999px;
      background:rgba(239,68,68,.12);color:#fca5a5;
      border:1px solid rgba(239,68,68,.18);
    }
    .mtravel-access-state.allowed{
      background:rgba(34,197,94,.10);color:#86efac;
      border-color:rgba(34,197,94,.18);
    }
    .mtravel-access-copy{margin-top:6px;font-size:10px;line-height:1.5;color:#8295b7}
    .mtravel-access-grid{
      display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:11px;
    }
    .mtravel-access-grid label{display:block;font-size:9px;color:#7387ab;font-weight:800;margin-bottom:5px}
    .mtravel-access-grid select{
      width:100%;min-height:38px;border-radius:11px;padding:0 10px;
      background:rgba(2,6,23,.55)!important;color:#eaf0ff!important;
      border:1px solid rgba(148,163,184,.14)!important;
    }
    .mtravel-access-save{margin-top:10px;width:100%}
    @media(max-width:560px){
      .mtravel-access-grid{grid-template-columns:1fr}
    }
    @media(max-width:560px){
      .mtravel-panel{padding:8px}.mtravel-card{padding:17px;border-radius:21px}
      .mtravel-status{grid-template-columns:1fr 1fr}
    }
  `;
    function o() {
      var E = document.createElement("style");
      ((E.id = "milan-travel-location-style"),
        (E.textContent = i),
        document.head.appendChild(E));
    }
    function d(E) {
      return String(E ?? "").replace(/[&<>"']/g, function (I) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[I];
      });
    }
    function b(E, I) {
      var R = 6371e3,
        C = (E.lat * Math.PI) / 180,
        N = (I.lat * Math.PI) / 180,
        P = ((I.lat - E.lat) * Math.PI) / 180,
        q = ((I.lng - E.lng) * Math.PI) / 180,
        H =
          Math.sin(P / 2) * Math.sin(P / 2) +
          Math.cos(C) * Math.cos(N) * Math.sin(q / 2) * Math.sin(q / 2);
      return 2 * R * Math.atan2(Math.sqrt(H), Math.sqrt(1 - H));
    }
    function L(E, I) {
      var R = (E.lat * Math.PI) / 180,
        C = (I.lat * Math.PI) / 180,
        N = ((I.lng - E.lng) * Math.PI) / 180,
        P = Math.sin(N) * Math.cos(C),
        q = Math.cos(R) * Math.sin(C) - Math.sin(R) * Math.cos(C) * Math.cos(N);
      return ((Math.atan2(P, q) * 180) / Math.PI + 360) % 360;
    }
    function c(E) {
      return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
        Math.round(E / 45) % 8
      ];
    }
    function s(E) {
      return isFinite(E)
        ? E < 1e3
          ? Math.round(E) + " m"
          : (E / 1e3).toFixed(E < 1e4 ? 2 : 1) + " km"
        : "\u2014";
    }
    function p(E, I) {
      var R = document.getElementById(E);
      R && (R.textContent = I);
    }
    function k() {
      return { scope: "blocked", duration: "15m", updatedAt: null };
    }
    function M() {
      try {
        return String(localStorage.getItem("milan_token") || "").trim();
      } catch {
        return "";
      }
    }
    function D() {
      try {
        var E = JSON.parse(localStorage.getItem(n) || "null");
        if (E && typeof E == "object") return { ...k(), ...E };
      } catch {}
      return k();
    }
    var y = D();
    function l() {
      return y || k();
    }
    async function g() {
      var E = M();
      if (!E) {
        x();
        return;
      }
      try {
        var I = await fetch("/api/settings", {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + E,
          },
          credentials: "same-origin",
        });
        if (!I.ok) throw new Error("Settings request failed: " + I.status);
        var R = await I.json();
        if (R?.settings?.travelLocation) {
          y = { ...k(), ...R.settings.travelLocation };
          try {
            localStorage.setItem(n, JSON.stringify(y));
          } catch {}
        }
        x();
      } catch {
        ((y = D()), x());
      }
    }
    async function v() {
      var E = document.getElementById("mtravelAccessScope")?.value || "blocked",
        I = document.getElementById("mtravelAccessDuration")?.value || "15m";
      y = {
        ...k(),
        ...l(),
        scope: E,
        duration: I,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(n, JSON.stringify(y));
      } catch {}
      (x(),
        p(
          "mtravelMessage",
          E === "blocked"
            ? "Third-party location access is blocked."
            : "Saving your location policy\u2026",
        ));
      var R = M();
      if (!R) {
        p(
          "mtravelMessage",
          E === "blocked"
            ? "Third-party location access is blocked on this device."
            : "Access policy saved locally. Login to sync it to your MILAN account.",
        );
        return;
      }
      try {
        var C = await fetch("/api/settings/travel-location", {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + R,
            },
            credentials: "same-origin",
            body: JSON.stringify({ scope: y.scope, duration: y.duration }),
          }),
          N = await C.json().catch(function () {
            return {};
          });
        if (!C.ok)
          throw new Error(N.error || "Policy save failed: " + C.status);
        y = { ...k(), ...(N.travelLocation || y) };
        try {
          localStorage.setItem(n, JSON.stringify(y));
        } catch {}
        (x(),
          p(
            "mtravelMessage",
            E === "blocked"
              ? "Third-party location access is blocked. Policy synced to your MILAN account."
              : "Location policy saved to your MILAN account. No GPS coordinates were shared.",
          ));
      } catch {
        (x(),
          p(
            "mtravelMessage",
            E === "blocked"
              ? "Policy saved on this device; account sync is temporarily unavailable."
              : "Policy saved locally; account sync is temporarily unavailable.",
          ));
      }
    }
    function x() {
      var E = l(),
        I = document.getElementById("mtravelAccessScope"),
        R = document.getElementById("mtravelAccessDuration"),
        C = document.getElementById("mtravelAccessState");
      if (
        (I && (I.value = E.scope || "blocked"),
        R && (R.value = E.duration || "15m"),
        C)
      ) {
        var N = E.scope !== "blocked";
        ((C.textContent = N ? "USER CONTROLLED" : "BLOCKED"),
          C.classList.toggle("allowed", N));
      }
    }
    function T() {
      (p("mtravelState", e != null ? "LIVE" : t ? "PAUSED" : "READY"),
        p("mtravelDistance", s(t ? t.distance : 0)),
        p(
          "mtravelAccuracy",
          a && isFinite(a.accuracy) ? Math.round(a.accuracy) + " m" : "\u2014",
        ),
        p(
          "mtravelDirection",
          t && t.current && t.current.bearing != null
            ? c(t.current.bearing)
            : "\u2014",
        ),
        p(
          "mtravelA",
          t && t.start ? "Trip origin captured on this device" : "Not captured",
        ),
        p(
          "mtravelB",
          t && t.current
            ? "Current position captured locally"
            : "Waiting for movement",
        ));
    }
    function r() {
      (e != null && (navigator.geolocation.clearWatch(e), (e = null)), T());
    }
    function u(E) {
      r();
      var I =
        E && E.code === 1
          ? "Location permission was denied. You can enable it in browser/site settings."
          : "Location could not be read right now.";
      p("mtravelMessage", I);
    }
    function m(E) {
      var I = {
        lat: Number(E.coords.latitude),
        lng: Number(E.coords.longitude),
        accuracy: Number(E.coords.accuracy),
      };
      if (!(!isFinite(I.lat) || !isFinite(I.lng))) {
        if (((a = I), !t))
          ((t = {
            start: I,
            current: { lat: I.lat, lng: I.lng, bearing: null },
            distance: 0,
          }),
            p(
              "mtravelMessage",
              "Origin A captured. Move to start measuring A \u2192 B.",
            ));
        else {
          var R = t.current || t.start,
            C = b(R, I);
          (isFinite(C) && C >= 0 && C < 5e3 && (t.distance += C),
            (t.current = { lat: I.lat, lng: I.lng, bearing: L(t.start, I) }),
            p(
              "mtravelMessage",
              "Movement is being calculated on this device.",
            ));
        }
        T();
      }
    }
    function w() {
      if (!navigator.geolocation) {
        p("mtravelMessage", "This browser/device does not expose geolocation.");
        return;
      }
      (r(),
        (t = null),
        (a = null),
        p("mtravelMessage", "Requesting location permission\u2026"),
        (e = navigator.geolocation.watchPosition(m, u, {
          enableHighAccuracy: !0,
          maximumAge: 5e3,
          timeout: 15e3,
        })),
        T());
    }
    function f() {
      (r(),
        (t = null),
        (a = null),
        p(
          "mtravelMessage",
          "Trip cleared. No route history is retained by this feature.",
        ),
        T());
    }
    function S() {
      o();
      var E =
        document.querySelector(".leftRail .nav") ||
        document.querySelector("#milan-drawer-v81 .m8-nav");
      if (E && !document.getElementById("milanTravelBtn")) {
        var I = document.createElement("button");
        ((I.id = "milanTravelBtn"),
          (I.type = "button"),
          (I.className = "mtravel-btn"),
          (I.innerHTML = "\u2708\uFE0F Travel Agent"),
          E.appendChild(I));
      }
      var R = document.createElement("div");
      ((R.id = "milanTravelPanel"),
        (R.className = "mtravel-panel"),
        (R.innerHTML = `
      <div class="mtravel-card" role="dialog" aria-modal="true" aria-labelledby="mtravelTitle">
        <div class="mtravel-head">
          <div class="mtravel-icon">\u2708\uFE0F</div>
          <div>
            <div id="mtravelTitle" class="mtravel-title">MILAN Travel Agent</div>
            <div class="mtravel-sub">Privacy-first movement intelligence</div>
          </div>
          <button type="button" class="mtravel-close" id="mtravelClose" aria-label="Close">\u2715</button>
        </div>

        <div class="mtravel-privacy">
          <strong>\u{1F512} Location stays local in this feature</strong>
          <span>Precise GPS coordinates are processed in your browser for this trip calculation. This tracker does not send your GPS coordinates to the MILAN server or a third-party location API.</span>
        </div>

        <div class="mtravel-status">
          <div class="mtravel-stat"><b id="mtravelState">READY</b><span>Tracking state</span></div>
          <div class="mtravel-stat"><b id="mtravelDistance">\u2014</b><span>A \u2192 B distance</span></div>
          <div class="mtravel-stat"><b id="mtravelAccuracy">\u2014</b><span>GPS accuracy</span></div>
          <div class="mtravel-stat"><b id="mtravelDirection">\u2014</b><span>Direction</span></div>
        </div>

        <div class="mtravel-access">
          <div class="mtravel-access-head">
            <div class="mtravel-access-title">\u{1F6E1} Location Access Rules</div>
            <div id="mtravelAccessState" class="mtravel-access-state">BLOCKED</div>
          </div>
          <div class="mtravel-access-copy">
            Choose what a future third-party integration may request. The default is blocked.
            Changing this setting does not share location data by itself.
          </div>
          <div class="mtravel-access-grid">
            <div>
              <label for="mtravelAccessScope">Allowed precision</label>
              <select id="mtravelAccessScope">
                <option value="blocked">Blocked</option>
                <option value="city">City / coarse</option>
                <option value="approximate">Approximate</option>
                <option value="precise">Precise</option>
              </select>
            </div>
            <div>
              <label for="mtravelAccessDuration">Access window</label>
              <select id="mtravelAccessDuration">
                <option value="15m">15 minutes</option>
                <option value="1h">1 hour</option>
                <option value="trip">Current trip</option>
              </select>
            </div>
          </div>
          <button type="button" id="mtravelAccessSave" class="mtravel-primary mtravel-access-save">Save location policy</button>
        </div>

        <div class="mtravel-route">
          <div class="mtravel-route-row">
            <span class="mtravel-dot"></span>
            <div><div class="mtravel-route-label">Point A</div><div id="mtravelA" class="mtravel-route-value">Not captured</div></div>
          </div>
          <div style="height:24px;border-left:1px dashed rgba(148,163,184,.28);margin-left:5px"></div>
          <div class="mtravel-route-row">
            <span class="mtravel-dot b"></span>
            <div><div class="mtravel-route-label">Point B / current</div><div id="mtravelB" class="mtravel-route-value">Waiting for movement</div></div>
          </div>
        </div>

        <div class="mtravel-actions">
          <button type="button" id="mtravelStart" class="mtravel-primary">\u{1F4CD} Start trip</button>
          <button type="button" id="mtravelStop" class="mtravel-secondary">\u23F8 Stop tracking</button>
          <button type="button" id="mtravelClear" class="mtravel-danger">Reset trip</button>
        </div>

        <div id="mtravelMessage" class="mtravel-note">Nothing is tracked until you explicitly start a trip.</div>
        <div class="mtravel-note">Third-party location sharing is a separate future consent layer. This first implementation only measures movement locally.</div>
      </div>
    `),
        document.body.appendChild(R));
      function C() {
        (R.classList.add("open"), T());
      }
      function N() {
        R.classList.remove("open");
      }
      (document.getElementById("milanTravelBtn")?.addEventListener("click", C),
        document.getElementById("mtravelClose")?.addEventListener("click", N),
        document.getElementById("mtravelStart")?.addEventListener("click", w),
        document
          .getElementById("mtravelAccessSave")
          ?.addEventListener("click", v),
        x(),
        g(),
        document
          .getElementById("mtravelStop")
          ?.addEventListener("click", function () {
            (r(),
              p(
                "mtravelMessage",
                "Tracking stopped. Your current trip remains only in this page session.",
              ));
          }),
        document.getElementById("mtravelClear")?.addEventListener("click", f),
        R.addEventListener("click", function (P) {
          P.target === R && N();
        }));
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", S, { once: !0 })
      : S();
  })(),
  (function () {
    "use strict";
    if (window.__MILAN_UI_ACTIONS_INITIALIZED__) {
      console.warn("[MILAN] Duplicate UI actions initialization skipped.");
      return;
    }
    window.__MILAN_UI_ACTIONS_INITIALIZED__ = !0;
    const e = {
        pendingPosts: new Map(),
        feedRecords: new Map(),
        feedLoading: !1,
        profileAvatar: "",
        profileName: "",
      },
      t = (h) => document.getElementById(h);
    function a() {
      return (
        localStorage.getItem("milan_token") ||
        localStorage.getItem("milan_token") ||
        ""
      );
    }
    function n(h) {
      window.location.href = h;
    }
    function i(h) {
      return String(h ?? "").replace(
        /[&<>"']/g,
        (A) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;",
          })[A],
      );
    }
    function o(h) {
      return String(h?.id || h?.recordId || h?.dwnRecordId || "");
    }
    function d(h) {
      const A = h?.data && typeof h.data == "object" ? h.data : {};
      return (
        String(h?.protocol || "")
          .trim()
          .toLowerCase() === "milan.chat" ||
        String(h?.protocolPath || "")
          .trim()
          .toLowerCase() === "messages" ||
        String(h?.schema || "")
          .trim()
          .toLowerCase() === "milan.chat.message" ||
        String(h?.title || "")
          .trim()
          .toLowerCase() === "milan chat message" ||
        String(A.kind || "")
          .trim()
          .toLowerCase() === "chat_message" ||
        !!(A.messageId && A.conversationId && A.senderDid && A.recipientDid)
      );
    }
    function b(h) {
      const A = h?.data || {};
      return String(A.text || A.caption || h?.text || h?.caption || "").trim();
    }
    function L(h) {
      return (
        h?.dateModified ||
        h?.dateCreated ||
        h?.createdAt ||
        new Date().toISOString()
      );
    }
    function c(h) {
      return String(h?.title || h?.data?.title || "MILAN Quote").trim();
    }
    function s(h) {
      return Array.isArray(h)
        ? h
        : Array.isArray(h?.records)
          ? h.records
          : Array.isArray(h?.items)
            ? h.items
            : Array.isArray(h?.entries)
              ? h.entries
              : Array.isArray(h?.feed)
                ? h.feed
                : Array.isArray(h?.data)
                  ? h.data
                  : [];
    }
    async function p() {
      const h = a();
      if (h)
        try {
          const A = {
              Authorization: "Bearer " + h,
              Accept: "application/json",
            },
            _ = Number(window.__milanAvatarUploadVersion) || 0,
            [O, U] = await Promise.all([
              fetch("/api/profile", {
                method: "GET",
                headers: A,
                cache: "no-store",
              }),
              fetch("/api/auth/me", {
                method: "GET",
                headers: A,
                cache: "no-store",
              }),
            ]),
            j = O.ok ? await O.json().catch(() => ({})) : {},
            V = U.ok ? await U.json().catch(() => ({})) : {};
          if (
            _ !== (Number(window.__milanAvatarUploadVersion) || 0) ||
            window.__milanAvatarUploadActive
          )
            return;
          const J = String(window.__milanPersistentAvatar || "").trim(),
            G = Number(window.__milanAvatarUploadCommittedAt || 0),
            Z = J && G > 0 && Date.now() - G < 6e4;
          ((e.profileAvatar = Z ? J : String(j?.avatar || "").trim()),
            (e.profileName = String(
              j?.display_name ||
                j?.name ||
                V?.name ||
                j?.username ||
                V?.profile?.display_name ||
                V?.email?.split("@")[0] ||
                "",
            ).trim()),
            e.profileAvatar &&
              !Z &&
              ((window.__milanPersistentAvatar = e.profileAvatar),
              localStorage.setItem("milanAvatar", e.profileAvatar)),
            e.feedRecords.size && N(Array.from(e.feedRecords.values())));
        } catch {}
    }
    function k(h, A = !1) {
      let _ = t("milanPublishStatus");
      (_ ||
        ((_ = document.createElement("div")),
        (_.id = "milanPublishStatus"),
        (_.style.cssText =
          "margin-top:8px;min-height:18px;font-size:12px;text-align:right;color:#94a3b8;"),
        document.querySelector(".composer-bottom")?.appendChild(_)),
        (_.textContent = h || ""),
        (_.style.color = A ? "#fca5a5" : "#94a3b8"));
    }
    const M = new WeakMap();
    async function D(h, A, _) {
      const O = a(),
        U = Number(window.MILAN_UPLOAD_CHUNK_BYTES || 8388608),
        j = JSON.stringify({
          name: h.name,
          size: h.size,
          lastModified: Number(h.lastModified || 0),
          type: h.type || "application/octet-stream",
          title: A.title || h.name,
          caption: A.caption || "",
          accessMode: A.accessMode || "private",
        });
      let V = "",
        J = U,
        G = Math.ceil(h.size / U),
        Z = [];
      const Q = M.get(h);
      if (Q && Q.signature === j) {
        const ie = await fetch(
            "/api/records/media/chunk/" + encodeURIComponent(Q.uploadId),
            {
              method: "GET",
              headers: {
                Authorization: "Bearer " + O,
                Accept: "application/json",
              },
            },
          ),
          X = await ie.json().catch(() => ({}));
        if (ie.ok)
          X.status === "receiving" &&
          Number(X.chunkBytes) > 0 &&
          Number(X.totalChunks) === Math.ceil(h.size / Number(X.chunkBytes)) &&
          Array.isArray(X.received)
            ? ((V = Q.uploadId),
              (J = Number(X.chunkBytes)),
              (G = Number(X.totalChunks)),
              (Z = X.received))
            : M.delete(h);
        else {
          if (ie.status === 404 && Q.stage === "completing")
            throw (
              M.delete(h),
              new Error(
                "The server could not confirm whether this video was already published. Refresh the feed before retrying to avoid a duplicate post.",
              )
            );
          if (![403, 404].includes(ie.status))
            throw new Error(
              X.error ||
                X.detail ||
                "Could not check the previous upload. Please retry.",
            );
          M.delete(h);
        }
      } else Q && M.delete(h);
      if (!V) {
        const ie = await fetch("/api/records/media/chunk/init", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + O,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              fileName: h.name,
              mimeType: h.type || "application/octet-stream",
              sizeBytes: h.size,
              chunkBytes: U,
              title: A.title || h.name,
              caption: A.caption || "",
              accessMode: A.accessMode || "private",
              sharedWithDids: [],
              tags: [],
            }),
          }),
          X = await ie.json().catch(() => ({}));
        if (!ie.ok || !X.uploadId)
          throw new Error(
            X.error || X.detail || "Video upload could not be started.",
          );
        ((V = X.uploadId),
          (J = Number(X.chunkBytes || U)),
          (G = Number(X.totalChunks || Math.ceil(h.size / J))),
          (Z = []));
      }
      M.set(h, { uploadId: V, signature: j, stage: "uploading" });
      try {
        const ie =
            navigator.connection ||
            navigator.mozConnection ||
            navigator.webkitConnection,
          X = Number(window.MILAN_UPLOAD_CONCURRENCY || 3),
          ae = Math.max(
            1,
            Math.min(3, Number.isFinite(X) ? Math.floor(X) : 3, G),
          ),
          re = window.MilanUploadPolicy,
          oe =
            re && typeof re.getVideoUploadConcurrency == "function"
              ? re.getVideoUploadConcurrency(G, {
                  connection: ie,
                  deviceMemory: navigator.deviceMemory,
                  hardwareConcurrency: navigator.hardwareConcurrency,
                  override: window.MILAN_UPLOAD_CONCURRENCY,
                })
              : ae,
          B = new Set(
            Z.map(Number).filter(
              (ee) => Number.isInteger(ee) && ee >= 0 && ee < G,
            ),
          ),
          z = new Array(G).fill(0);
        let K = 0;
        for (const ee of B) {
          const ce = Math.min(J, h.size - ee * J);
          ce > 0 ? ((z[ee] = ce), (K += ce)) : B.delete(ee);
        }
        const Y = () => {
          !_ || h.size <= 0 || _(Math.max(1, Math.min(96, (K / h.size) * 96)));
        };
        Y();
        const te = async (ee) => {
          const ce = ee * J,
            xe = Math.min(h.size, ce + J),
            ge = h.slice(ce, xe);
          let we = null;
          for (let be = 0; be < 4; be++)
            try {
              (await new Promise((ve, he) => {
                const se = new XMLHttpRequest();
                (se.open(
                  "POST",
                  "/api/records/media/chunk/" + encodeURIComponent(V),
                  !0,
                ),
                  (se.timeout = Number(
                    window.MILAN_CHUNK_UPLOAD_TIMEOUT_MS || 24e4,
                  )),
                  se.setRequestHeader("Authorization", "Bearer " + O),
                  se.setRequestHeader(
                    "Content-Type",
                    "application/octet-stream",
                  ),
                  se.setRequestHeader("X-Chunk-Index", String(ee)),
                  se.setRequestHeader("X-Total-Chunks", String(G)),
                  se.setRequestHeader("X-Chunk-Bytes", String(ge.size)),
                  (se.upload.onprogress = (fe) => {
                    if (!fe.lengthComputable) return;
                    const ye = Math.max(0, Math.min(ge.size, fe.loaded));
                    ((K += ye - z[ee]), (z[ee] = ye), Y());
                  }),
                  (se.onload = () => {
                    if (se.status >= 200 && se.status < 300) {
                      ve();
                      return;
                    }
                    let fe = {};
                    try {
                      fe = JSON.parse(se.responseText || "{}");
                    } catch {}
                    const ye = new Error(
                      fe.error ||
                        "Video chunk upload failed: HTTP " + se.status,
                    );
                    ((ye.status = se.status), he(ye));
                  }),
                  (se.onerror = () =>
                    he(new Error("Network error while uploading video."))),
                  (se.ontimeout = () =>
                    he(new Error("Video chunk upload timed out."))),
                  (se.onabort = () => {
                    const fe = new Error("Video upload cancelled.");
                    ((fe.retryable = !1), he(fe));
                  }),
                  se.send(ge));
              }),
                (K += ge.size - z[ee]),
                (z[ee] = ge.size),
                Y());
              return;
            } catch (ve) {
              if (
                ((we = ve),
                (K -= z[ee]),
                (z[ee] = 0),
                Y(),
                ve?.retryable === !1)
              )
                break;
              const he = Number(ve?.status || 0);
              if (
                !(he === 0 || he >= 500 || [408, 425, 429].includes(he)) ||
                be >= 3
              )
                break;
              await new Promise((fe) => setTimeout(fe, 700 + be * 900));
            }
          throw we || new Error("Video chunk upload failed.");
        };
        let le = 0,
          ue = null;
        const de = async () => {
          for (; !ue; ) {
            const ee = le++;
            if (ee >= G) return;
            if (!B.has(ee))
              try {
                await te(ee);
              } catch (ce) {
                ue || (ue = ce);
                return;
              }
          }
        };
        if ((await Promise.all(Array.from({ length: oe }, () => de())), ue))
          throw ue;
        (_ && _(98),
          M.set(h, { uploadId: V, signature: j, stage: "completing" }));
        const pe = await fetch(
            "/api/records/media/chunk/" + encodeURIComponent(V) + "/complete",
            {
              method: "POST",
              headers: {
                Authorization: "Bearer " + O,
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({}),
            },
          ),
          ne = await pe.json().catch(() => ({}));
        if (!pe.ok)
          throw new Error(
            ne.error || ne.detail || "Video upload could not be completed.",
          );
        return (M.delete(h), ne);
      } catch (ie) {
        throw ie;
      }
    }
    let y = null,
      l = 0;
    function g(h) {
      if (h == null) {
        ((y = null), l && cancelAnimationFrame(l), (l = 0), v(null));
        return;
      }
      ((y = h),
        !l &&
          (l = requestAnimationFrame(() => {
            l = 0;
            const A = y;
            ((y = null), v(A));
          })));
    }
    function v(h) {
      let A = t("milanVideoUploadProgress");
      if (h == null) {
        A?.remove();
        return;
      }
      if (!A) {
        ((A = document.createElement("div")),
          (A.id = "milanVideoUploadProgress"),
          A.setAttribute("role", "status"),
          A.setAttribute("aria-live", "polite"),
          (A.style.cssText =
            "position:relative;width:100%;box-sizing:border-box;padding:9px 18px 10px;margin:0;background:rgba(10,10,14,.96);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid rgba(255,255,255,.10);box-shadow:0 4px 18px rgba(0,0,0,.16);"),
          (A.innerHTML =
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:7px;"><span id="milanVideoUploadProgressLabel" style="font-size:12px;font-weight:700;letter-spacing:.2px;color:#fff;">Uploading\u2026</span><span id="milanVideoUploadProgressPct" style="min-width:42px;text-align:right;font-size:12px;font-weight:800;color:#fff;">0%</span></div><div style="width:100%;height:4px;border-radius:999px;background:rgba(255,255,255,.16);overflow:hidden;"><div id="milanVideoUploadProgressBar" style="height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#8b5cf6,#ec4899,#f43f5e);transition:width .16s ease-out;box-shadow:0 0 10px rgba(236,72,153,.45);"></div></div>'));
        const V = document.querySelector("header.topbar");
        V && V.parentNode
          ? V.parentNode.insertBefore(A, V.nextSibling)
          : document.body.prepend(A);
      }
      const _ = Math.max(0, Math.min(100, Number(h) || 0)),
        O = t("milanVideoUploadProgressBar"),
        U = t("milanVideoUploadProgressPct"),
        j = t("milanVideoUploadProgressLabel");
      (O && (O.style.width = _ + "%"),
        U && (U.textContent = Math.round(_) + "%"),
        j &&
          (j.textContent =
            _ >= 100
              ? "Upload complete"
              : _ >= 98
                ? "Finalizing upload and confirming post\u2026"
                : "Uploading media\u2026"));
    }
    function x() {
      try {
        const h = window.AudioContext || window.webkitAudioContext;
        if (!h) return;
        const A = new h(),
          _ = A.createOscillator(),
          O = A.createGain();
        ((_.type = "sine"),
          (_.frequency.value = 880),
          O.gain.setValueAtTime(1e-4, A.currentTime),
          O.gain.exponentialRampToValueAtTime(0.12, A.currentTime + 0.01),
          O.gain.exponentialRampToValueAtTime(1e-4, A.currentTime + 0.16),
          _.connect(O),
          O.connect(A.destination),
          _.start(),
          _.stop(A.currentTime + 0.16),
          setTimeout(() => {
            try {
              A.close();
            } catch {}
          }, 300));
      } catch {}
    }
    function T() {
      const h = t("myName"),
        A = t("myEmail");
      if (!h || !A) return;
      const _ = "milan-identity-guard";
      if (!t(_)) {
        const j = document.createElement("style");
        ((j.id = _),
          (j.textContent = `
                #myName,
                #myEmail {
                    visibility:hidden;
                    opacity:0;
                    transition:opacity .15s ease;
                }

                #myName.milan-ready,
                #myEmail.milan-ready {
                    visibility:visible;
                    opacity:1;
                }
            `),
          document.head.appendChild(j));
      }
      const O = () => {
        const j = String(h.textContent || "").trim(),
          V = String(A.textContent || "").trim();
        return j &&
          j !== "MILAN User" &&
          j !== "Milan User" &&
          V &&
          V !== "Welcome to Milan"
          ? (h.classList.add("milan-ready"), A.classList.add("milan-ready"), !0)
          : !1;
      };
      if (O()) return;
      const U = new MutationObserver(() => {
        O() && U.disconnect();
      });
      (U.observe(h, { childList: !0, characterData: !0, subtree: !0 }),
        U.observe(A, { childList: !0, characterData: !0, subtree: !0 }));
    }
    function r() {
      const h = document.getElementById("logoutBtn");
      if (!h) return;
      const A = h.cloneNode(!0);
      (h.replaceWith(A),
        A.addEventListener("click", () => {
          (localStorage.removeItem("milan_token"),
            localStorage.removeItem("milan_token"),
            localStorage.removeItem("milanBootCache"),
            sessionStorage.clear(),
            location.pathname !== "/" && window.location.replace("/"));
        }));
    }
    function u() {
      const h = Array.from(document.querySelectorAll(".nav button"));
      (h[0] && (h[0].onclick = () => n("/app?view=home")),
        h[1] && (h[1].onclick = () => n("/app?view=mine")),
        h[2] && (h[2].onclick = () => n("/app?view=public")),
        h[3] && (h[3].onclick = () => n("/app?view=saved")));
      const A = t("editProfileBtn");
      (A && (A.onclick = () => S()),
        h[8] && (h[8].onclick = () => n("/privacy")),
        h[9] && (h[9].onclick = () => n("/app?view=ai")));
      const _ = document.querySelectorAll(".top-actions .icon-btn");
      (_[1] && (_[1].onclick = () => n("/chat")),
        _[2] && (_[2].onclick = () => n("/music")),
        _[3] &&
          ((_[3].onclick = () => {
            document.documentElement.dataset.milanTheme === "light"
              ? (delete document.documentElement.dataset.milanTheme,
                (document.documentElement.style.colorScheme = "dark"),
                localStorage.setItem("milanTheme", "dark"))
              : ((document.documentElement.dataset.milanTheme = "light"),
                (document.documentElement.style.colorScheme = "light"),
                localStorage.setItem("milanTheme", "light"));
          }),
          localStorage.getItem("milanTheme") === "light" &&
            ((document.documentElement.dataset.milanTheme = "light"),
            (document.documentElement.style.colorScheme = "light"))),
        _[4] && (_[4].onclick = () => n("/app?view=notifications")));
    }
    let m = null;
    function w() {
      if (t("milan-edit-profile-css")) return;
      const h = document.createElement("style");
      ((h.id = "milan-edit-profile-css"),
        (h.textContent = `
            #milanEditProfileBackdrop{
                position:fixed;
                inset:0;
                z-index:9999;
                display:grid;
                place-items:center;
                padding:20px;
                background:rgba(2,6,23,.72);
                backdrop-filter:blur(12px);
            }

            #milanEditProfileModal{
                width:min(560px,100%);
                max-height:min(88vh,760px);
                overflow:auto;
                background:#0f172a;
                color:#e8edf5;
                border:1px solid #263551;
                border-radius:22px;
                box-shadow:0 28px 80px rgba(0,0,0,.48);
            }

            .milan-edit-head{
                display:flex;
                align-items:center;
                justify-content:space-between;
                padding:20px 22px;
                border-bottom:1px solid #1e293b;
            }

            .milan-edit-head h2{
                margin:0;
                font-size:20px;
            }

            .milan-edit-head span{
                display:block;
                margin-top:3px;
                color:#94a3b8;
                font-size:12px;
            }

            .milan-edit-close{
                width:36px;
                height:36px;
                border:0;
                border-radius:50%;
                background:#1e293b;
                color:#e8edf5;
                cursor:pointer;
                font-size:20px;
            }

            .milan-edit-body{
                padding:22px;
            }

            .milan-edit-photo-row{
                display:flex;
                align-items:center;
                gap:16px;
                margin-bottom:22px;
            }

            .milan-edit-photo{
                width:76px;
                height:76px;
                border-radius:50%;
                overflow:hidden;
                background:#263551;
                background-size:cover;
                background-position:center;
                display:grid;
                place-items:center;
                font-size:24px;
                flex:none;
            }

            .milan-edit-photo-actions button{
                border:1px solid #334155;
                background:#1e293b;
                color:#e8edf5;
                border-radius:10px;
                padding:8px 12px;
                cursor:pointer;
            }

            .milan-edit-field{
                margin-bottom:16px;
            }

            .milan-edit-field label{
                display:block;
                margin-bottom:7px;
                font-size:12px;
                font-weight:700;
                color:#cbd5e1;
            }

            .milan-edit-field input,
            .milan-edit-field textarea{
                width:100%;
                border:1px solid #293851;
                background:#0a0e1a;
                color:#e8edf5;
                border-radius:12px;
                padding:11px 13px;
                outline:none;
                font:inherit;
            }

            .milan-edit-field textarea{
                min-height:110px;
                resize:vertical;
            }

            .milan-edit-field input:focus,
            .milan-edit-field textarea:focus{
                border-color:#6366f1;
                box-shadow:0 0 0 3px rgba(99,102,241,.14);
            }

            .milan-edit-username-wrap{
                position:relative;
            }

            .milan-edit-username-wrap span{
                position:absolute;
                left:13px;
                top:11px;
                color:#64748b;
                pointer-events:none;
            }

            .milan-edit-username-wrap input{
                padding-left:28px;
            }

            .milan-edit-footer{
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:12px;
                padding:16px 22px;
                border-top:1px solid #1e293b;
            }

            .milan-edit-status{
                min-height:18px;
                font-size:12px;
                color:#94a3b8;
            }

            .milan-edit-actions{
                display:flex;
                gap:8px;
            }

            .milan-edit-actions button{
                border:0;
                border-radius:999px;
                padding:9px 17px;
                cursor:pointer;
                font-weight:700;
            }

            .milan-edit-cancel{
                background:#1e293b;
                color:#cbd5e1;
            }

            .milan-edit-save{
                background:#6366f1;
                color:#fff;
            }

            .milan-edit-save:disabled{
                opacity:.6;
                cursor:wait;
            }
        `),
        document.head.appendChild(h));
    }
    function f() {
      (m?.remove(), (m = null), (document.body.style.overflow = ""));
    }
    async function S() {
      if (m) return;
      const h = a();
      if (!h) return;
      (w(),
        (m = document.createElement("div")),
        (m.id = "milanEditProfileBackdrop"),
        (m.innerHTML = `
            <div id="milanEditProfileModal" role="dialog"
                 aria-modal="true"
                 aria-labelledby="milanEditProfileTitle">

                <div class="milan-edit-head">
                    <div>
                        <h2 id="milanEditProfileTitle">
                            Edit Profile
                        </h2>
                        <span>
                            Keep your MILAN identity up to date.
                        </span>
                    </div>

                    <button type="button"
                            class="milan-edit-close"
                            aria-label="Close">
                        \xD7
                    </button>
                </div>

                <div class="milan-edit-body">

                    <div class="milan-edit-photo-row">
                        <div id="milanEditPhoto"
                             class="milan-edit-photo">
                            M
                        </div>

                        <div class="milan-edit-photo-actions">
                            <button type="button"
                                    id="milanEditPhotoBtn">
                                Change photo
                            </button>
                            <input id="milanEditPhotoInput"
                                   type="file"
                                   accept="image/*"
                                   hidden>
                        </div>
                    </div>

                    <div class="milan-edit-field">
                        <label for="milanEditName">
                            Full Name
                        </label>
                        <input id="milanEditName"
                               maxlength="80"
                               autocomplete="name">
                    </div>

                    <div class="milan-edit-field">
                        <label for="milanEditUsername">
                            Username
                        </label>

                        <div class="milan-edit-username-wrap">
                            <span>@</span>
                            <input id="milanEditUsername"
                                   maxlength="30"
                                   autocomplete="username"
                                   placeholder="yourname">
                        </div>
                    </div>

                    <div class="milan-edit-field">
                        <label for="milanEditBio">
                            Bio
                        </label>
                        <textarea id="milanEditBio"
                                  maxlength="500"
                                  placeholder="Tell people a little about yourself..."></textarea>
                    </div>

                    <div class="milan-edit-field">
                        <label for="milanEditWebsite">
                            Website
                        </label>
                        <input id="milanEditWebsite"
                               maxlength="200"
                               type="url"
                               placeholder="https://...">
                    </div>

                </div>

                <div class="milan-edit-footer">
                    <div id="milanEditStatus"
                         class="milan-edit-status"></div>

                    <div class="milan-edit-actions">
                        <button type="button"
                                class="milan-edit-cancel">
                            Cancel
                        </button>

                        <button type="button"
                                class="milan-edit-save"
                                id="milanEditSave">
                            Save Changes
                        </button>
                    </div>
                </div>
            </div>
        `),
        document.body.appendChild(m),
        (document.body.style.overflow = "hidden"));
      const A = t("milanEditProfileModal"),
        _ = t("milanEditStatus"),
        O = () => f();
      (A?.querySelector(".milan-edit-close")?.addEventListener("click", O),
        A?.querySelector(".milan-edit-cancel")?.addEventListener("click", O),
        m.addEventListener("click", (U) => {
          U.target === m && O();
        }));
      try {
        _.textContent = "Loading your saved profile\u2026";
        const U = await fetch("/api/profile", {
          headers: { Authorization: "Bearer " + h, Accept: "application/json" },
          cache: "no-store",
        }).then(async (Z) => {
          const Q = await Z.json().catch(() => ({}));
          if (!Z.ok) throw new Error(Q.error || "Could not load profile.");
          return Q;
        });
        ((t("milanEditName").value = U.display_name || ""),
          (t("milanEditUsername").value = U.username || ""),
          (t("milanEditBio").value = U.bio || ""),
          (t("milanEditWebsite").value = U.website || ""));
        const j = U.avatar || "",
          V = t("milanEditPhoto");
        (j && ((V.style.backgroundImage = `url("${j}")`), (V.textContent = "")),
          (_.textContent = ""));
        const J = t("milanEditPhotoBtn"),
          G = t("milanEditPhotoInput");
        ((J.onclick = () => G.click()),
          (G.onchange = () => {
            const Z = G.files?.[0];
            if (!Z) return;
            const Q = new FileReader();
            ((Q.onload = () => {
              ((V.style.backgroundImage = `url("${Q.result}")`),
                (V.textContent = ""));
            }),
              Q.readAsDataURL(Z));
          }));
      } catch (U) {
        ((_.textContent = U.message || "Could not load profile."),
          (_.style.color = "#fca5a5"));
        return;
      }
      t("milanEditSave").onclick = async () => {
        const U = t("milanEditSave"),
          j = t("milanEditName").value.trim(),
          V = t("milanEditUsername")
            .value.trim()
            .replace(/^@+/, "")
            .toLowerCase(),
          J = t("milanEditBio").value.trim(),
          G = t("milanEditWebsite").value.trim();
        if (!j) {
          ((_.textContent = "Full Name cannot be empty."),
            (_.style.color = "#fca5a5"));
          return;
        }
        if (V && !/^[a-z0-9._]{3,30}$/.test(V)) {
          ((_.textContent =
            "Username must be 3\u201330 characters using letters, numbers, dot or underscore."),
            (_.style.color = "#fca5a5"));
          return;
        }
        try {
          ((U.disabled = !0),
            (U.textContent = "Saving\u2026"),
            (_.textContent = "Updating your profile\u2026"),
            (_.style.color = "#94a3b8"));
          const Z = { display_name: j, username: V, bio: J, website: G },
            ie = t("milanEditPhotoInput").files?.[0];
          if (ie) {
            const z = await new Promise((K, Y) => {
              const te = new FileReader();
              ((te.onload = () => K(te.result)),
                (te.onerror = () =>
                  Y(new Error("Could not read profile photo."))),
                te.readAsDataURL(ie));
            });
            Z.avatar = z;
          }
          Z.avatar &&
            (window.__milanAvatarUploadVersion =
              (Number(window.__milanAvatarUploadVersion) || 0) + 1);
          const X = await fetch("/api/profile", {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + h,
                Accept: "application/json",
              },
              body: JSON.stringify(Z),
            }),
            ae = await X.json().catch(() => ({}));
          if (!X.ok)
            throw new Error(ae.error || ae.detail || "Profile update failed.");
          const re = t("myName"),
            oe = t("myEmail");
          re && (re.textContent = ae.display_name || j);
          const B = ae.display_name || j;
          if (
            (document.querySelectorAll(".milan-feed-name").forEach((z) => {
              z.textContent = B;
            }),
            window.me &&
              ((window.me.profile = { ...(window.me.profile || {}), ...ae }),
              (window.me.name = B)),
            ae.avatar)
          ) {
            ((window.__milanPersistentAvatar = String(ae.avatar)),
              (window.__milanAvatarUploadCommittedAt = Date.now()));
            try {
              localStorage.setItem("milanAvatar", String(ae.avatar));
            } catch {}
            ["myAvatar", "composerAvatar"].forEach((z) => {
              const K = t(z);
              if (!K) return;
              ((K.style.backgroundImage = "none"),
                (K.style.backgroundColor = "transparent"),
                (K.style.backgroundSize = "cover"),
                (K.style.backgroundPosition = "center"),
                (K.style.backgroundRepeat = "no-repeat"),
                (K.textContent = ""));
              let Y = K.querySelector("img");
              (Y ||
                ((Y = document.createElement("img")),
                (Y.alt = "Profile photo"),
                K.appendChild(Y)),
                (Y.src = ae.avatar),
                (Y.alt = "Profile photo"),
                (Y.style.display = "block"),
                (Y.style.width = "100%"),
                (Y.style.height = "100%"),
                (Y.style.objectFit = "cover"),
                (Y.style.objectPosition = "center"),
                (Y.style.border = "0"));
            });
          }
          ((_.textContent = "Profile updated \u2713"),
            (_.style.color = "#86efac"),
            setTimeout(O, 550));
        } catch (Z) {
          (console.error("[MILAN] Edit Profile save failed:", Z),
            (_.textContent = Z.message || "Profile update failed."),
            (_.style.color = "#fca5a5"),
            (U.disabled = !1),
            (U.textContent = "Save Changes"));
        }
      };
    }
    function E() {
      const h = Array.from(document.querySelectorAll(".composer-tools .tool")),
        A = t("mediaFile");
      (h[0] &&
        A &&
        (h[0].onclick = () => {
          ((A.accept = "image/*"), A.click());
        }),
        h[1] &&
          A &&
          (h[1].onclick = () => {
            ((A.accept =
              "video/*,audio/*,text/*,.txt,.md,.csv,.json,.xml,.html,.pdf,.doc,.docx,.xls,.xlsx,.zip"),
              A.click());
          }),
        h[2] &&
          (h[2].onclick = () => {
            const _ = t("postText");
            if (!_) return;
            const O = " \u{1F60A}",
              U = _.selectionStart ?? _.value.length,
              j = _.selectionEnd ?? _.value.length;
            ((_.value = _.value.slice(0, U) + O + _.value.slice(j)),
              _.focus(),
              (_.selectionStart = _.selectionEnd = U + O.length));
          }),
        h[3] &&
          (h[3].onclick = () => {
            const _ = h[3].dataset.privacy !== "public";
            ((h[3].dataset.privacy = _ ? "public" : "private"),
              (h[3].textContent = _ ? "\u{1F30D}" : "\u{1F512}"),
              (h[3].title = _ ? "Public post" : "Private post"));
          }));
    }
    if (!document.getElementById("milan-feed-media-css")) {
      const h = document.createElement("style");
      ((h.id = "milan-feed-media-css"),
        (h.textContent = `
            .milan-feed-media{
                margin:12px 0 2px;
                border-radius:16px;
                overflow:hidden;
                background:#0b0f17;
                border:1px solid rgba(255,255,255,.08);
            }
            .milan-feed-media img{
                display:block;
                width:100%;
                max-height:620px;
                object-fit:cover;
            }
        `),
        document.head.appendChild(h));
    }
    if (!t("milan-delete-record-css")) {
      const h = document.createElement("style");
      ((h.id = "milan-delete-record-css"),
        (h.textContent = `            .milan-delete-record{
                color:#fca5a5 !important;
                border-color:rgba(248,113,113,.20) !important;
                background:rgba(248,113,113,.07) !important;
            }
`),
        document.head.appendChild(h));
    }
    function I(h) {
      const A = i(o(h)),
        _ = i(b(h)).replace(/\n/g, "<br>"),
        O = i(c(h)),
        U = new Date(L(h)),
        j = Number.isNaN(U.getTime())
          ? "Just now"
          : U.toLocaleString([], {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
        V = h?.__milanOptimistic === !0 ? "Publishing\u2026" : j,
        J =
          e.profileName ||
          document.getElementById("myName")?.textContent?.trim() ||
          "Milan User",
        G = String(
          window.__milanPersistentAvatar ||
            localStorage.getItem("milanAvatar") ||
            "",
        ).trim(),
        Z = G ? `<img src="${i(G)}" alt="Profile photo">` : "M",
        Q = h?.data?.media || h?.media || {},
        ie = String(h?.mediaUrl || Q?.mediaUrl || "").trim(),
        X = String(Q?.dataUrl || h?.dataUrl || "").trim();
      let ae = "";
      if (X && /^data:image\//i.test(X))
        ae = `
                <div class="milan-feed-media">
                    <img
                        src="${i(X)}"
                        alt="${i(Q.fileName || "Uploaded image")}"
                        loading="lazy"
                        decoding="async"
                    >
                </div>
            `;
      else if (
        ie &&
        String(Q?.mimeType || h?.dataFormat || "")
          .toLowerCase()
          .startsWith("image/")
      ) {
        const re = ie.includes("?") ? "&" : "?",
          oe = ie + re + "token=" + encodeURIComponent(a());
        ae = `
                <div class="milan-feed-media">
                    <img
                        src="${i(oe)}"
                        alt="${i(Q.fileName || "Uploaded image")}"
                        loading="lazy"
                        decoding="async"
                    >
                </div>
            `;
      } else if (
        ie &&
        String(Q?.mimeType || h?.dataFormat || "")
          .toLowerCase()
          .startsWith("video/")
      ) {
        const re =
          "/api/records/" +
          encodeURIComponent(o(h)) +
          "/media/play.mp4?token=" +
          encodeURIComponent(a());
        ae = `
                <div class="milan-feed-media milan-feed-video">
                    <video
                        controls
                        preload="metadata"
                        playsinline
                        webkit-playsinline
                        x5-playsinline
                        style="display:block;width:100%;max-height:620px;background:#000;"
                    >
                        <source
                            src="${i(re)}"
                            type="video/mp4"
                        >
                    </video>
                </div>
            `;
      }
      return `
            <article
                class="milan-feed-card"
                data-record-id="${A}"
            >
                <div class="milan-feed-card-head">
                    <div class="milan-feed-avatar">${Z}</div>

                    <div class="milan-feed-meta">
                        <strong class="milan-feed-name">
                            ${i(J)}
                        </strong>
                        <span>${i(V)}</span>
                    </div>
                </div>

                <div class="milan-feed-body">
                    <h3>${O}</h3>
                    ${ae}
                    ${_ ? `<p>${_}</p>` : ""}
                </div>

                <div class="milan-feed-actions">
                    <button type="button"
                            data-feed-action="like">
                        \u2661 Like
                    </button>

                    <button type="button"
                            data-feed-action="comment">
                        \u{1F4AC} Comment
                    </button>

                    <button type="button"
                            data-feed-action="share">
                        \u2197 Share
                    </button>

                    <button type="button"
                            data-feed-action="save">
                        \u{1F516} Save
                    </button>

                    <button type="button"
                            data-feed-action="delete"
                            class="milan-delete-record">
                        \u{1F5D1} Delete
                    </button>
                </div>
            </article>
        `;
    }
    function R() {
      document.querySelectorAll(".milan-feed-card").forEach((h) => {
        h.querySelectorAll("[data-feed-action]").forEach((A) => {
          A.onclick = async () => {
            const _ = A.dataset.feedAction;
            if (_ === "delete") {
              const O = h.dataset.recordId || "";
              if (!O || !confirm("Delete this record permanently from DWN?"))
                return;
              const U = a();
              if (!U) return;
              ((A.disabled = !0), (A.textContent = "Deleting\u2026"));
              try {
                const j = await fetch("/api/records/" + encodeURIComponent(O), {
                    method: "DELETE",
                    headers: {
                      Authorization: "Bearer " + U,
                      Accept: "application/json",
                    },
                    cache: "no-store",
                  }),
                  V = await j.json().catch(() => ({}));
                if (!j.ok)
                  throw new Error(V.error || "Permanent DWN deletion failed.");
                (e.pendingPosts.delete(O),
                  e.feedRecords && e.feedRecords.delete(O),
                  h.remove());
                const J = t("milanFeedList");
                (J &&
                  !J.querySelector(".milan-feed-card") &&
                  (J.innerHTML = `
                                            <div class="milan-feed-empty">
                                                No posts yet. Write your first quote above.
                                            </div>
                                        `),
                  k("Record permanently deleted from DWN."));
              } catch (j) {
                ((A.disabled = !1),
                  (A.textContent = "\u{1F5D1} Delete"),
                  k(j.message || "Delete failed.", !0));
              }
              return;
            }
            if (
              (_ === "like" &&
                (A.classList.toggle("active"),
                (A.textContent = A.classList.contains("active")
                  ? "\u2665 Liked"
                  : "\u2661 Like")),
              _ === "comment" &&
                prompt("Write a comment")?.trim() &&
                (A.textContent = "\u{1F4AC} Commented"),
              _ === "share")
            ) {
              const O = window.location.origin + "/app";
              navigator.clipboard
                ?.writeText(O)
                .then(() => {
                  ((A.textContent = "\u2713 Copied"),
                    setTimeout(() => {
                      A.textContent = "\u2197 Share";
                    }, 1200));
                })
                .catch(() => {});
            }
            _ === "save" &&
              (A.classList.toggle("active"),
              (A.textContent = A.classList.contains("active")
                ? "\u2713 Saved"
                : "\u{1F516} Save"));
          };
        });
      });
    }
    function C(h = []) {
      const A = new Map();
      for (const O of e.feedRecords.values()) {
        if (d(O)) continue;
        const U = o(O);
        U && A.set(U, O);
      }
      for (const O of h || []) {
        if (d(O)) continue;
        const U = o(O);
        U && A.set(U, O);
      }
      for (const [O, U] of e.pendingPosts) {
        if (d(U)) {
          e.pendingPosts.delete(O);
          continue;
        }
        A.has(O) ? e.pendingPosts.delete(O) : A.set(O, U);
      }
      const _ = Array.from(A.values())
        .filter((O) => b(O) || c(O))
        .sort((O, U) => new Date(L(U)) - new Date(L(O)));
      return (
        (e.feedRecords = new Map(_.map((O) => [o(O), O]).filter(([O]) => O))),
        _
      );
    }
    function N(h) {
      const A = t("milanFeedList");
      if (!A) return;
      ((h = (Array.isArray(h) ? h : []).filter((O) => !d(O))),
        (e.feedRecords = new Map(
          (h || []).map((O) => [o(O), O]).filter(([O]) => O),
        )));
      const _ = Array.from(A.querySelectorAll("video")).find(
        (O) => !O.ended && (O.currentTime > 0 || !O.paused),
      );
      if (_) {
        ((e.pendingFeedRenderRecords = h),
          _.dataset.milanFeedRenderDeferred !== "1" &&
            ((_.dataset.milanFeedRenderDeferred = "1"),
            _.addEventListener(
              "ended",
              () => {
                _.dataset.milanFeedRenderDeferred = "0";
                const O = e.pendingFeedRenderRecords;
                ((e.pendingFeedRenderRecords = null), Array.isArray(O) && N(O));
              },
              { once: !0 },
            )));
        return;
      }
      if (((e.pendingFeedRenderRecords = null), !h.length)) {
        A.innerHTML = `
                <div class="milan-feed-empty">
                    No posts yet. Write your first quote above.
                </div>
            `;
        return;
      }
      ((A.innerHTML = h.map(I).join("")), R());
    }
    async function P(h = {}) {
      const A = t("milanFeedList");
      if (!A || e.feedLoading) return;
      const _ = a();
      if (!_) {
        A.innerHTML = `
                <div class="milan-feed-empty">
                    Login required to load your feed.
                </div>
            `;
        return;
      }
      ((e.feedLoading = !0),
        !(h.keepExisting === !0) &&
          !A.children.length &&
          (A.innerHTML = `
                <div class="milan-feed-loading">
                    Loading your MILAN feed\u2026
                </div>
            `));
      try {
        const U = await fetch("/api/social/feed?scope=all", {
            method: "GET",
            headers: {
              Authorization: "Bearer " + _,
              Accept: "application/json",
            },
            cache: "no-store",
          }),
          j = await U.json().catch(() => ({}));
        if (!U.ok)
          throw new Error(
            j.error || j.detail || `Feed failed: HTTP ${U.status}`,
          );
        const V = s(j),
          J = C(V);
        N(J);
      } catch (U) {
        (console.error("[MILAN] Feed load failed:", U),
          A.children.length ||
            ((A.innerHTML = `
                    <div class="milan-feed-empty">
                        Feed is reconnecting\u2026
                        <button
                            type="button"
                            id="milanFeedRetry">
                            Retry
                        </button>
                    </div>
                `),
            t("milanFeedRetry")?.addEventListener(
              "click",
              () => P({ keepExisting: !0 }),
              { once: !0 },
            )));
      } finally {
        e.feedLoading = !1;
      }
    }
    async function q() {
      const h = t("publishBtn"),
        A = t("postText"),
        _ = t("mediaFile");
      if (!h || !A || h.dataset.publishing === "1") return;
      const O = String(A.value || ""),
        U = O.trim(),
        j = _?.files?.[0] || null;
      if (!U && !j) {
        (k("Select an image or write something first.", !0), A.focus());
        return;
      }
      const V = a();
      if (!V) {
        k("Login session missing.", !0);
        return;
      }
      const G =
          document.querySelectorAll(".composer-tools .tool")[3]?.dataset
            ?.privacy === "public"
            ? "public"
            : "private",
        Z = h.textContent,
        Q = j
          ? ""
          : "local-" +
            (window.crypto?.randomUUID
              ? window.crypto.randomUUID()
              : Date.now() + "-" + Math.random().toString(36).slice(2)),
        ie = new Date().toISOString(),
        X = Q
          ? {
              id: Q,
              title: "MILAN Quote",
              data: { kind: "quote", text: U, createdAt: ie },
              dataFormat: "application/json",
              accessMode: G,
              sharedWithDids: [],
              tags: ["quote"],
              dateCreated: ie,
              dateModified: ie,
              __milanOptimistic: !0,
            }
          : null;
      if (X) {
        e.pendingPosts.set(Q, X);
        const re = Array.from(e.feedRecords.values());
        (N(C([X, ...re])), k("Publishing your post\u2026"));
      }
      const ae = (re) => btoa(unescape(encodeURIComponent(String(re || ""))));
      try {
        ((h.disabled = !0),
          (h.dataset.publishing = "1"),
          (h.textContent = j ? "Uploading\u2026" : "Publishing\u2026"),
          k(j ? "Uploading your media\u2026" : "Publishing your post\u2026"));
        let re = null,
          oe = null;
        const B = new Set([
            ".mp4",
            ".m4v",
            ".mov",
            ".qt",
            ".webm",
            ".ogv",
            ".mkv",
            ".avi",
            ".wmv",
            ".flv",
            ".3gp",
            ".3g2",
            ".mpeg",
            ".mpg",
            ".mts",
            ".m2ts",
            ".ts",
          ]),
          z =
            "." +
            String(j?.name || "")
              .split(".")
              .pop()
              .toLowerCase();
        if (!!j && (/^video\//i.test(j.type || "") || B.has(z)))
          (g(0),
            (oe = await D(
              j,
              { title: j.name, caption: U, accessMode: G },
              (de) => {
                g(de);
              },
            )));
        else if (j)
          (g(0),
            (re = await new Promise((de, pe) => {
              const ne = new XMLHttpRequest();
              (ne.open("POST", "/api/records/media", !0),
                (ne.timeout = Number(window.MILAN_UPLOAD_TIMEOUT_MS || 18e5)),
                ne.setRequestHeader("Authorization", "Bearer " + V),
                ne.setRequestHeader(
                  "Content-Type",
                  j.type || "application/octet-stream",
                ),
                ne.setRequestHeader("Accept", "application/json"),
                ne.setRequestHeader("X-File-Name", ae(j.name)),
                ne.setRequestHeader("X-Record-Title", ae(j.name)),
                ne.setRequestHeader("X-Record-Caption", ae(U)),
                ne.setRequestHeader("X-Access-Mode", G),
                ne.setRequestHeader("X-Record-Tags", ae(JSON.stringify([]))),
                ne.setRequestHeader(
                  "X-Shared-With-Dids",
                  ae(JSON.stringify([])),
                ),
                (ne.upload.onprogress = (ee) => {
                  if (ee.lengthComputable) {
                    const ce = Math.max(
                      1,
                      Math.min(99, (ee.loaded / ee.total) * 100),
                    );
                    g(ce);
                  }
                }),
                (ne.onload = () => {
                  let ee = {};
                  try {
                    ee = JSON.parse(ne.responseText || "{}");
                  } catch {}
                  ne.status >= 200 && ne.status < 300
                    ? de({ ok: !0, json: async () => ee })
                    : pe(
                        new Error(
                          ee.error ||
                            ee.detail ||
                            `DWN write failed: HTTP ${ne.status}`,
                        ),
                      );
                }),
                (ne.onerror = () =>
                  pe(new Error("Network error during upload."))),
                (ne.ontimeout = () =>
                  pe(new Error("Upload is taking too long."))),
                (ne.onabort = () => pe(new Error("Upload cancelled."))),
                ne.send(j));
            })));
        else {
          const de = new Date().toISOString();
          re = await fetch("/api/records", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + V,
              Accept: "application/json",
            },
            body: JSON.stringify({
              recordId: Q || void 0,
              title: "MILAN Quote",
              data: { kind: "quote", text: U, createdAt: de },
              dataFormat: "application/json",
              accessMode: G,
              sharedWithDids: [],
              tags: ["quote"],
            }),
          });
        }
        if (oe === null && ((oe = await re.json().catch(() => ({}))), !re.ok))
          throw new Error(
            oe.error || oe.detail || `DWN write failed: HTTP ${re.status}`,
          );
        const Y = o(oe);
        if (!Y)
          throw new Error(
            "The server did not confirm the saved post. Your draft is still available; please retry.",
          );
        (j && (g(100), x()),
          X && Y
            ? (e.pendingPosts.delete(Q),
              e.feedRecords.delete(Q),
              e.feedRecords.set(Y, { ...oe, __milanOptimistic: !1 }))
            : Y && e.pendingPosts.set(Y, oe),
          A.value === O && (A.value = ""),
          j &&
            _?.files?.[0] === j &&
            ((_.value = ""),
            _.dispatchEvent(new Event("change", { bubbles: !0 }))));
        const te = Array.from(e.feedRecords.values()),
          le = C([...te, oe]);
        (N(le), (h.textContent = "Published \u2713"));
        const ue = "Post published successfully.";
        (k(ue),
          setTimeout(() => {
            P({ keepExisting: !0 });
          }, 700),
          setTimeout(() => {
            ((h.textContent = Z),
              (h.disabled = !1),
              delete h.dataset.publishing);
            const de = t("milanPublishStatus");
            (de?.textContent === ue && de.remove(), g(null));
          }, 2200));
      } catch (re) {
        (console.error("[MILAN] Publish failed:", re),
          (h.textContent = Z),
          (h.disabled = !1),
          g(null),
          X &&
            (e.pendingPosts.delete(Q),
            e.feedRecords.delete(Q),
            N(Array.from(e.feedRecords.values()))),
          k(
            (re?.message || "Post could not be published.") +
              " Your draft and any newly selected file remain available.",
            !0,
          ),
          delete h.dataset.publishing);
      }
    }
    function H() {
      const h = t("publishBtn");
      if (!h) return;
      const A = h.cloneNode(!0);
      (h.replaceWith(A), A.addEventListener("click", q));
    }
    function F() {
      document.querySelectorAll(".follow").forEach((h) => {
        h.dataset.milanFollowBound !== "1" &&
          ((h.dataset.milanFollowBound = "1"),
          h.addEventListener("click", () => {
            const A =
                h
                  .closest(".person")
                  ?.querySelector(".person-info b")
                  ?.textContent?.trim() || "user",
              _ = h.dataset.following === "true";
            ((h.dataset.following = _ ? "false" : "true"),
              (h.textContent = _ ? "Follow" : "Following"),
              localStorage.setItem(
                "milan_follow_" + A.toLowerCase().replace(/\s+/g, "_"),
                _ ? "false" : "true",
              ));
          }));
      });
    }
    function W() {
      (T(), r(), u(), E(), H(), F(), p(), P());
    }
    ((window.milanRefreshHomeFeed = () => P({ keepExisting: !0 })),
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", W, { once: !0 })
        : W(),
      console.log("[MILAN] Single authoritative UI controller active."));
  })(),
  (function (e) {
    "use strict";
    function t(n, i = {}) {
      const o = Math.floor(Number(n));
      if (!Number.isFinite(o) || o <= 1) return 1;
      const d = i.connection || {},
        b = String(d.effectiveType || "").toLowerCase(),
        L = Number(d.downlink),
        c = Number(d.rtt);
      let s = 3;
      d.saveData || /^(slow-2g|2g)$/.test(b)
        ? (s = 1)
        : (b === "3g" ||
            (Number.isFinite(L) && L > 0 && L <= 1.5) ||
            (Number.isFinite(c) && c >= 500)) &&
          (s = 2);
      const p = Number(i.deviceMemory),
        k = Number(i.hardwareConcurrency),
        M = Number.isFinite(p) && p > 0 && p <= 2,
        D = Number.isFinite(k) && k > 0 && k <= 2;
      (M || D) && (s = Math.min(s, 2));
      const y = i.override,
        l = Number(y);
      return (
        y != null &&
          y !== "" &&
          Number.isFinite(l) &&
          l >= 1 &&
          (s = Math.max(1, Math.min(3, Math.floor(l)))),
        Math.max(1, Math.min(o, s))
      );
    }
    const a = Object.freeze({ getVideoUploadConcurrency: t });
    (typeof module == "object" && module.exports && (module.exports = a),
      e && (e.MilanUploadPolicy = a));
  })(typeof window < "u" ? window : globalThis),
  (() => {
    const e = () => {
      if (!window.matchMedia("(pointer:fine)").matches) return t();
      const n = document.createElement("div");
      ((n.className = "milan-pointer-glow"), document.body.appendChild(n));
      let i = 0,
        o = 0,
        d = 0;
      const b = (L) => {
        ((o = L.clientX),
          (d = L.clientY),
          !i &&
            (i = requestAnimationFrame(() => {
              ((n.style.left = `${o}px`),
                (n.style.top = `${d}px`),
                (n.style.opacity = "1"),
                (i = 0));
            })));
      };
      (document.addEventListener("pointermove", b, { passive: !0 }),
        document.addEventListener("pointerleave", () => {
          n.style.opacity = "0";
        }),
        t());
    };
    function t() {
      const n = document.querySelectorAll(
        ".post, .milan-feed-card, .right-card, .composer, .sidebar",
      );
      if (!n.length) return;
      if (
        (n.forEach((o, d) => {
          o.dataset.visualReady ||
            ((o.dataset.visualReady = "1"),
            o.classList.add("milan-visual-reveal"),
            (o.style.transitionDelay = `${Math.min(d * 35, 220)}ms`));
        }),
        !("IntersectionObserver" in window))
      ) {
        n.forEach((o) => o.classList.add("is-visible"));
        return;
      }
      const i = new IntersectionObserver(
        (o) => {
          o.forEach((d) => {
            d.isIntersecting &&
              (d.target.classList.add("is-visible"), i.unobserve(d.target));
          });
        },
        { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.04 },
      );
      n.forEach((o) => i.observe(o));
    }
    (document.addEventListener(
      "pointerdown",
      (n) => {
        const i = n.target.closest("button");
        i &&
          (i.classList.remove("milan-press"),
          i.offsetWidth,
          i.classList.add("milan-press"),
          setTimeout(() => {
            i.classList.remove("milan-press");
          }, 180));
      },
      { passive: !0 },
    ),
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
        : e());
    const a = document.getElementById("feed");
    if (a && "MutationObserver" in window) {
      let n = 0;
      new MutationObserver(() => {
        (clearTimeout(n),
          (n = setTimeout(() => {
            t();
          }, 90)));
      }).observe(a, { childList: !0 });
    }
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".profile");
      if (!t || t.dataset.web5VisualReady) return;
      ((t.dataset.web5VisualReady = "1"),
        t.classList.add("milan-identity-panel"));
      const a = document.getElementById("myDid"),
        n = document.getElementById("myDwn"),
        i = document.getElementById("health"),
        o = document.createElement("div");
      if (
        ((o.className = "milan-web5-status"),
        (o.innerHTML = `
      <span class="milan-web5-dot"></span>
      <span>Web5 identity layer active</span>
    `),
        t.appendChild(o),
        a && !a.parentElement?.querySelector(".milan-did-chip"))
      ) {
        const d = document.createElement("div");
        ((d.className = "milan-did-chip"),
          (d.innerHTML = `
        <span class="label">DID</span>
        <span class="value"></span>
      `),
          (d.querySelector(".value").textContent =
            a.textContent.trim() || "Resolving identity\u2026"),
          a.parentElement?.appendChild(d));
      }
      if (n && !n.parentElement?.querySelector(".milan-dwn-chip")) {
        const d = document.createElement("span");
        ((d.className = "milan-dwn-chip"),
          (d.textContent = "DWN Connected"),
          n.parentElement?.appendChild(d));
      }
      if (i) {
        (i.classList.add("milan-network-value"),
          i.parentElement?.classList.add("milan-network-left"));
        const d = document.createElement("div");
        ((d.className = "milan-network-strip"),
          (d.innerHTML = `
        <div class="milan-network-left">
          <span class="milan-web5-dot"></span>
          <span class="milan-network-label">Network</span>
          <span class="milan-network-value"></span>
        </div>
        <span class="milan-network-meta">DWN \u2022 DID \u2022 Private by default</span>
      `));
        const b = d.querySelector(".milan-network-value");
        ((b.textContent = i.textContent.trim() || "Connecting\u2026"),
          i.closest(".card")?.prepend(d));
      }
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 900));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".composer");
      if (!t || t.dataset.workspaceReady) return;
      t.dataset.workspaceReady = "1";
      const a = document.createElement("div");
      ((a.className = "milan-workspace-label"),
        (a.innerHTML = `
      <div class="milan-workspace-title">
        <span class="mark">\u25C8</span>
        <div>
          <strong>Your Web5 Space</strong>
          <span>Create a record you control.</span>
        </div>
      </div>

      <span class="milan-workspace-status">
        <i></i>
        User-owned data
      </span>
    `),
        t.prepend(a));
      const n = document.getElementById("privacy");
      if (n && !t.querySelector(".milan-privacy-pills")) {
        let c = function (s) {
          const p = b.querySelector(".icon"),
            k = b.querySelector(".text"),
            M = {
              private: [
                "\u{1F512}",
                "Private \u2014 only you can access this record.",
              ],
              public: [
                "\u{1F310}",
                "Public \u2014 visible in the public feed.",
              ],
              shared_did: [
                "\u25C8",
                "Shared DID \u2014 only selected identities.",
              ],
            },
            D = M[s] || M.private;
          ((p.textContent = D[0]), (k.textContent = D[1]));
        };
        var i = c;
        const o = document.createElement("div");
        ((o.className = "milan-privacy-pills"),
          [
            ["private", "\u{1F512} Private"],
            ["public", "\u{1F310} Public"],
            ["shared_did", "\u25C8 Shared DID"],
          ].forEach(([s, p]) => {
            const k = document.createElement("button");
            ((k.type = "button"),
              (k.className = "milan-privacy-pill"),
              (k.dataset.mode = s),
              (k.textContent = p),
              k.addEventListener("click", () => {
                ((n.value = s),
                  n.dispatchEvent(new Event("change", { bubbles: !0 })),
                  o.querySelectorAll(".milan-privacy-pill").forEach((M) => {
                    M.classList.toggle("active", M.dataset.mode === s);
                  }),
                  c(s));
              }),
              o.appendChild(k));
          }),
          t.appendChild(o));
        const b = document.createElement("div");
        ((b.className = "milan-visibility-note"),
          (b.innerHTML = `
        <span class="icon">\u{1F512}</span>
        <span class="text"></span>
      `),
          t.appendChild(b));
        const L = () => {
          const s = n.value || "private";
          (o.querySelectorAll(".milan-privacy-pill").forEach((p) => {
            p.classList.toggle("active", p.dataset.mode === s);
          }),
            c(s));
        };
        (n.addEventListener("change", L), L());
      }
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 700));
  })(),
  (() => {
    const e = () => {
      const t =
        document.getElementById("feed") || document.querySelector(".feed");
      if (!t || t.dataset.spaceHeaderReady) return;
      if ((t.parentElement || t).querySelector(".milan-feed-space-header")) {
        t.dataset.spaceHeaderReady = "1";
        return;
      }
      t.dataset.spaceHeaderReady = "1";
      const n = document.createElement("div");
      ((n.className = "milan-feed-space-header"),
        (n.innerHTML = `
      <div>
        <h2>Your Network</h2>
        <p>Private-first conversations across your Web5 space.</p>
      </div>

      <span class="milan-feed-mode">
        <span class="signal"></span>
        LIVE SPACE
      </span>
    `),
        t.parentElement?.insertBefore(n, t));
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 900));
  })(),
  (() => {
    const e = (d) =>
        d === "public" ? "public" : d === "shared_did" ? "shared" : "private",
      t = (d) =>
        ({
          private: "Private record",
          public: "Public record",
          shared: "Shared with selected DID",
        })[d] || "Private record",
      a = (d) =>
        ({ private: "\u{1F512}", public: "\u{1F310}", shared: "\u25C8" })[d] ||
        "\u{1F512}",
      n = (d) => {
        if (!d || d.dataset.spatialReady) return;
        d.dataset.spatialReady = "1";
        const b =
            d.dataset.accessMode ||
            d
              .querySelector(".mini")
              ?.textContent?.match(/private|public|shared_did/i)?.[0] ||
            "private",
          L = e(String(b).toLowerCase());
        d.insertAdjacentHTML(
          "afterbegin",
          '<span class="milan-live-rail"></span>',
        );
        const c = d.querySelector(".postHead");
        if (c) {
          const p = document.createElement("div");
          ((p.className = "milan-post-context"),
            (p.innerHTML = `
        <div class="left">
          <span class="milan-access-icon ${L}">
            ${a(L)}
          </span>

          <span class="label">
            Web5 record
          </span>

          <span class="value">
            ${t(L)}
          </span>
        </div>

        <span class="right">
          User-controlled
        </span>
      `),
            c.after(p));
        }
        const s = d.querySelector(".media");
        if (s && !s.parentElement?.classList.contains("milan-media-frame")) {
          const p = document.createElement("div");
          ((p.className = "milan-media-frame"),
            s.parentNode.insertBefore(p, s),
            p.appendChild(s));
        }
      },
      i = () => {
        document.querySelectorAll("#feed .post, .feed .post").forEach(n);
      };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", i, { once: !0 })
      : i(),
      setTimeout(i, 800),
      setTimeout(i, 1800));
    const o = document.getElementById("feed");
    o &&
      "MutationObserver" in window &&
      new MutationObserver(() => {
        requestAnimationFrame(i);
      }).observe(o, { childList: !0 });
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".profile");
      if (!t || t.dataset.identityCockpitReady) return;
      t.dataset.identityCockpitReady = "1";
      const a = document.getElementById("myName"),
        n = document.getElementById("myAvatar"),
        i = document.getElementById("myEmail"),
        o = document.getElementById("myDid"),
        d = document.getElementById("myDwn");
      if (!a) return;
      const b = document.createElement("div");
      ((b.className = "milan-identity-cockpit"),
        (b.innerHTML = `
      <div class="milan-identity-header">
        <div class="milan-identity-avatar"></div>

        <div class="milan-identity-core">
          <strong class="name"></strong>
          <div class="role">
            Self-owned Web5 identity
          </div>
        </div>

        <span class="milan-identity-live">
          <i></i>
          Live
        </span>
      </div>

      <div class="milan-identity-grid">
        <div class="milan-identity-stat">
          <div class="k">Identity</div>
          <div class="v good">Verified locally</div>
        </div>

        <div class="milan-identity-stat">
          <div class="k">Storage</div>
          <div class="v storage">DWN Connected</div>
        </div>
      </div>

      <div class="milan-identity-did">
        <div class="label">Decentralized Identifier</div>
        <div class="value did-value">
          DID Active
        </div>
      </div>

      <div class="milan-identity-footer">
        <span class="network">
          Network <b>Private-first</b>
        </span>

        <span class="milan-identity-badge">
          \u25C8 Web5
        </span>
      </div>
    `));
      const L = b.querySelector(".milan-identity-avatar");
      (n && n.innerHTML.trim()
        ? (L.innerHTML = n.innerHTML)
        : (L.textContent = "M"),
        (b.querySelector(".name").textContent =
          a.textContent.trim() || "MILAN User"),
        (b.querySelector(".did-value").textContent =
          o?.textContent.trim() || "DID Active"),
        (b.querySelector(".storage").textContent =
          d?.textContent.replace(/^Cloud DWN:\s*/i, "").trim() ||
          "DWN Connected"),
        t.prepend(b));
      const c = () => {
          const p = a?.textContent.trim(),
            k = o?.textContent.trim(),
            M = d?.textContent.replace(/^Cloud DWN:\s*/i, "").trim();
          (p && (b.querySelector(".name").textContent = p),
            k && (b.querySelector(".did-value").textContent = k),
            M && (b.querySelector(".storage").textContent = M));
          const D = i?.textContent.trim();
          D && (b.title = D);
        },
        s = new MutationObserver(c);
      ([a, i, o, d].filter(Boolean).forEach((p) => {
        s.observe(p, { childList: !0, subtree: !0, characterData: !0 });
      }),
        c());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1e3));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".milan-identity-cockpit");
      if (!t || t.querySelector(".milan-identity-score")) return;
      const a = document.getElementById("privacyScore");
      if (!a) return;
      const n = document.createElement("div");
      ((n.className = "milan-identity-score"),
        (n.innerHTML = `
      <div class="milan-identity-score-head">
        <span>Privacy posture</span>
        <b>100%</b>
      </div>

      <div class="milan-identity-score-bar">
        <span></span>
      </div>
    `),
        t.appendChild(n));
      const i = () => {
        const d = a.textContent.trim(),
          b = parseInt(d.replace(/\D/g, ""), 10);
        if (!Number.isFinite(b)) return;
        const L = Math.max(0, Math.min(100, b));
        ((n.querySelector("b").textContent = L + "%"),
          (n.querySelector(".milan-identity-score-bar span").style.width =
            L + "%"));
      };
      (new MutationObserver(i).observe(a, {
        childList: !0,
        characterData: !0,
        subtree: !0,
      }),
        i());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1300));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".profile"),
        a = document.getElementById("myAvatar"),
        n = document.getElementById("myName"),
        i = document.getElementById("myDid"),
        o = document.getElementById("myDwn");
      if (!t || !a || t.dataset.profileHeroReady) return;
      t.dataset.profileHeroReady = "1";
      const d = document.createElement("div");
      d.className = "milan-profile-hero";
      const b = document.createElement("div");
      b.className = "milan-profile-avatar-orbit";
      const L = document.createElement("div");
      L.className = "milan-profile-avatar";
      const c = document.createElement("div");
      c.className = "milan-profile-avatar-inner";
      const s = () => {
        c.innerHTML = "";
        const g = a.querySelector("img");
        if (g?.src) {
          const x = document.createElement("img");
          ((x.src = g.src),
            (x.alt = g.alt || "Milan profile"),
            c.appendChild(x));
          return;
        }
        const v = getComputedStyle(a).backgroundImage;
        if (v && v !== "none") {
          ((c.style.backgroundImage = v),
            (c.style.backgroundSize = "cover"),
            (c.style.backgroundPosition = "center"));
          return;
        }
        c.textContent = a.textContent.trim() || "M";
      };
      s();
      const p = document.createElement("span");
      ((p.className = "milan-profile-avatar-state"),
        (p.textContent = "\u2713"),
        (p.title = "Identity active"),
        L.appendChild(c),
        b.appendChild(L),
        b.appendChild(p),
        d.appendChild(b));
      const k = document.createElement("div");
      ((k.className = "milan-profile-name"),
        (k.textContent = n?.textContent.trim() || "MILAN User"),
        d.appendChild(k));
      const M = document.createElement("div");
      ((M.className = "milan-profile-subtitle"),
        (M.textContent = "Self-owned Web5 identity"),
        d.appendChild(M));
      const D = document.createElement("div");
      ((D.className = "milan-profile-proof"),
        (D.innerHTML = `
      <span class="milan-proof-chip web5">\u25C8 Web5</span>
      <span class="milan-proof-chip did">DID</span>
      <span class="milan-proof-chip dwn">DWN</span>
    `),
        d.appendChild(D),
        t.prepend(d));
      const y = () => {
          (n?.textContent.trim() && (k.textContent = n.textContent.trim()),
            s());
          const g = i?.textContent.trim() || "",
            v = o?.textContent.trim() || "";
          ((D.querySelector(".did").title = g || "DID Active"),
            (D.querySelector(".dwn").title = v || "DWN Connected"));
        },
        l = new MutationObserver(y);
      ([a, n, i, o].filter(Boolean).forEach((g) => {
        l.observe(g, {
          childList: !0,
          subtree: !0,
          attributes: !0,
          characterData: !0,
        });
      }),
        y());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 900),
      setTimeout(e, 1800));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".milan-profile-hero");
      t &&
        (t.classList.add("is-scanning"),
        setTimeout(() => {
          t.classList.remove("is-scanning");
        }, 2200));
    };
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e();
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".composer");
      if (!t || t.dataset.creationStudioReady) return;
      t.dataset.creationStudioReady = "1";
      const a = document.createElement("div");
      ((a.className = "milan-creation-studio"),
        (a.innerHTML = `
      <div class="milan-creation-top">
        <div class="milan-creation-brand">
          <span class="milan-creation-mark">\u25C8</span>
          <div class="milan-creation-title">
            <strong>Creation Studio</strong>
            <span>Compose a user-owned record</span>
          </div>
        </div>

        <span class="milan-creation-live">
          <i></i>
          READY
        </span>
      </div>

      <div class="milan-creation-tools">
        <button type="button" class="milan-create-tool" data-create="text">
          <span class="icon">\u2726</span>
          <span class="label">Text</span>
        </button>

        <button type="button" class="milan-create-tool" data-create="media">
          <span class="icon">\u25EB</span>
          <span class="label">Media</span>
        </button>

        <button type="button" class="milan-create-tool" data-create="attach">
          <span class="icon">\u2301</span>
          <span class="label">Attach</span>
        </button>

        <button type="button" class="milan-create-tool" data-create="focus">
          <span class="icon">\u25CE</span>
          <span class="label">Focus</span>
        </button>
      </div>

      <div class="milan-create-meta">
        <span class="item">
          Identity
          <strong>Self-owned</strong>
        </span>

        <span class="item">
          Storage
          <strong>DWN</strong>
        </span>

        <span class="item">
          Access
          <strong class="access-value">Private</strong>
        </span>

        <span class="milan-publish-state" hidden>
          <span class="spinner"></span>
          Publishing\u2026
        </span>
      </div>
    `),
        t.prepend(a));
      const n = t.querySelector("textarea"),
        i = document.getElementById("mediaFile"),
        o = document.getElementById("publishBtn"),
        d = document.getElementById("privacy"),
        b = a.querySelectorAll(".milan-create-tool"),
        L = a.querySelector(".access-value"),
        c = () => {
          const s = {
            private: "Private",
            public: "Public",
            shared_did: "Shared DID",
          };
          L && (L.textContent = s[d?.value] || "Private");
        };
      (b.forEach((s) => {
        s.addEventListener("click", () => {
          (b.forEach((k) => k.classList.remove("active")),
            s.classList.add("active"));
          const p = s.dataset.create;
          if (
            (p === "text" && n?.focus(),
            p === "media" && i?.click(),
            p === "attach")
          ) {
            const k = document.getElementById("milan-attach-input");
            k ? k.click() : i?.click();
          }
          p === "focus" &&
            (t.scrollIntoView({ behavior: "smooth", block: "center" }),
            setTimeout(() => n?.focus(), 280));
        });
      }),
        d && d.addEventListener("change", c),
        n?.addEventListener(
          "focus",
          () => {
            a.classList.add("milan-creation-typing");
          },
          { passive: !0 },
        ),
        n?.addEventListener(
          "input",
          () => {
            a.classList.add("milan-creation-typing");
          },
          { passive: !0 },
        ),
        n?.addEventListener(
          "blur",
          () => {
            n.value.trim() || a.classList.remove("milan-creation-typing");
          },
          { passive: !0 },
        ),
        i?.addEventListener("change", () => {
          if (i.files?.length) {
            a.classList.add("milan-creation-typing");
            const s = a.querySelector(".milan-create-meta");
            if (s) {
              s.querySelector(".milan-file-state")?.remove();
              const k = document.createElement("span");
              ((k.className = "item milan-file-state"),
                (k.innerHTML = `Media <strong>${i.files.length} ready</strong>`),
                s.appendChild(k));
            }
          }
        }),
        o &&
          o.addEventListener(
            "click",
            () => {
              const s = a.querySelector(".milan-publish-state");
              s &&
                ((s.hidden = !1),
                setTimeout(() => {
                  s.hidden = !0;
                }, 4e3));
            },
            { capture: !0 },
          ),
        c());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1200));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".composer"),
        a = t?.querySelector("textarea");
      if (!t || !a || t.dataset.writingMeterReady) return;
      t.dataset.writingMeterReady = "1";
      const n = document.createElement("div");
      ((n.className = "milan-writing-meter"),
        (n.innerHTML = `
      <span class="count">0</span>
      <span class="bar"><span></span></span>
      <span class="hint">Ready</span>
    `),
        a.parentElement?.appendChild(n));
      const i = n.querySelector(".count"),
        o = n.querySelector(".bar span"),
        d = n.querySelector(".hint"),
        b = () => {
          const L = a.value.length,
            c = Math.min(100, (L / 500) * 100);
          ((i.textContent = `${L}`),
            (o.style.width = `${c}%`),
            (d.textContent =
              L === 0
                ? "Ready"
                : L < 80
                  ? "Draft"
                  : L < 300
                    ? "Good"
                    : "Long-form"));
        };
      (a.addEventListener("input", b, { passive: !0 }), b());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1400));
  })(),
  (() => {
    const e = () => {
        const n = document.getElementById("health");
        if (n && !n.parentElement?.querySelector(".milan-network-heartbeat")) {
          const d = document.createElement("span");
          ((d.className = "milan-network-heartbeat"),
            (d.innerHTML = `
        <span class="dot"></span>
        <span>LIVE</span>
      `),
            n.parentElement?.appendChild(d));
        }
        const i = document.querySelector('.icon-btn[title="Notifications"]'),
          o = document.getElementById("notifCount");
        if (i && o && !i.dataset.liveBadge) {
          ((i.dataset.liveBadge = "1"), (i.style.position = "relative"));
          const d = document.createElement("span");
          d.className = "milan-notification-badge";
          const b = () => {
            const c = parseInt(o.textContent.replace(/\D/g, ""), 10) || 0;
            if (!c) {
              (d.remove(), (i.dataset.notifValue = "0"));
              return;
            }
            (i.contains(d) || i.appendChild(d),
              (d.textContent = c > 99 ? "99+" : String(c)),
              d.classList.toggle("pulse", c > 0),
              (i.dataset.notifValue = String(c)));
          };
          (new MutationObserver(b).observe(o, {
            childList: !0,
            subtree: !0,
            characterData: !0,
          }),
            b());
        }
      },
      t = () => {
        const n = document.querySelector(".topbar"),
          i = document.createElement("div");
        ((i.className = "milan-scroll-progress"), document.body.appendChild(i));
        let o = !1;
        const d = () => {
          const b = document.documentElement.scrollHeight - window.innerHeight,
            L = b > 0 ? window.scrollY / b : 0;
          ((i.style.width = `${Math.max(0, Math.min(1, L)) * 100}%`),
            n && n.classList.toggle("scrolled", window.scrollY > 18),
            (o = !1));
        };
        (window.addEventListener(
          "scroll",
          () => {
            o || ((o = !0), requestAnimationFrame(d));
          },
          { passive: !0 },
        ),
          d());
      },
      a = () => {
        (e(), t());
      };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", a, { once: !0 })
      : a(),
      setTimeout(e, 1200));
  })(),
  (() => {
    const e = () => {
      document.querySelectorAll(".nav button").forEach((a) => {
        if (a.dataset.visualNavReady) return;
        a.dataset.visualNavReady = "1";
        const n = a.textContent.trim();
        if (/notification/i.test(n) && !a.querySelector(".milan-nav-pulse")) {
          const i = document.createElement("span");
          ((i.className = "milan-nav-pulse"),
            (a.style.position = "relative"),
            a.appendChild(i));
        }
      });
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1e3));
  })(),
  (() => {
    const e = (a) =>
        String(a || "M")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0] || "")
          .join("")
          .toUpperCase() || "M",
      t = () => {
        if (document.querySelector(".milan-network-map")) return;
        const a =
            document.getElementById("peopleList") ||
            document.querySelector(".peopleList"),
          n = Array.from(a?.querySelectorAll(".person") || []).slice(0, 6);
        if (!n.length) return;
        const i =
          document.querySelector(".rightbar") ||
          document.querySelector(".layout > section");
        if (!i) return;
        const o = document.createElement("div");
        ((o.className = "right-card card"),
          (o.dataset.networkMapCard = "1"),
          (o.innerHTML = `
      <div class="milan-feed-header">
        <div>
          <strong>Web5 Network</strong>
          <span>Your identity + connections</span>
        </div>
      </div>

      <div class="milan-network-map">
        <div class="milan-network-grid"></div>
        <svg class="milan-network-lines"
             viewBox="0 0 100 100"
             preserveAspectRatio="none">
        </svg>

        <div class="milan-network-status">
          <i></i>
          Decentralized space active
        </div>

        <div class="milan-network-count">
          ${n.length} visible connections
        </div>
      </div>
    `),
          i.appendChild(o));
        const d = o.querySelector(".milan-network-map"),
          b = o.querySelector(".milan-network-lines"),
          L = [
            [50, 50],
            [22, 28],
            [77, 26],
            [18, 68],
            [82, 70],
            [50, 18],
            [50, 82],
          ],
          c = document.createElement("div");
        ((c.className = "milan-network-node central"),
          (c.style.left = "50%"),
          (c.style.top = "50%"),
          (c.innerHTML = `
      <div class="core">M</div>
      <span class="milan-network-label">
        Your Identity
      </span>
    `),
          d.appendChild(c),
          n.forEach((p, k) => {
            const [M, D] = L[k + 1] || [
                15 + Math.random() * 70,
                15 + Math.random() * 70,
              ],
              y = p.querySelector("b")?.textContent?.trim() || "Connection",
              l = p.querySelector("img")?.src || "",
              g = document.createElement("div");
            ((g.className = "milan-network-node"),
              (g.style.left = `${M}%`),
              (g.style.top = `${D}%`),
              (g.innerHTML = `
        <div class="core">
          ${l ? `<img src="${l}" alt="">` : e(y)}
        </div>
        <span class="milan-network-label">
          ${y}
        </span>
      `),
              (g.title = `${y} \u2022 Web5 connection`),
              d.appendChild(g));
            const v = document.createElementNS(
              "http://www.w3.org/2000/svg",
              "line",
            );
            (v.setAttribute("x1", "50"),
              v.setAttribute("y1", "50"),
              v.setAttribute("x2", String(M)),
              v.setAttribute("y2", String(D)),
              v.classList.add(k % 2 ? "pulse" : "strong"),
              b.appendChild(v));
          }),
          o
            .querySelector(".milan-feed-header")
            ?.addEventListener("click", () => {
              o.scrollIntoView({ behavior: "smooth", block: "center" });
            }));
      };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", t, { once: !0 })
      : t(),
      setTimeout(t, 1800));
  })(),
  setTimeout(() => {
    const t = document.querySelector(".milan-network-map");
    if (!t || t.dataset.interactionReady) return;
    t.dataset.interactionReady = "1";
    const a = t.querySelectorAll(".milan-network-node");
    a.forEach((n) => {
      (n.addEventListener(
        "mouseenter",
        () => {
          (a.forEach((i) => {
            i !== n && (i.style.opacity = ".45");
          }),
            (n.style.zIndex = "5"));
        },
        { passive: !0 },
      ),
        n.addEventListener(
          "mouseleave",
          () => {
            (a.forEach((i) => {
              i.style.opacity = "1";
            }),
              (n.style.zIndex = ""));
          },
          { passive: !0 },
        ));
    });
  }, 2200),
  (() => {
    const e = () => {
      if (document.querySelector(".milan-ai-command")) return;
      const t =
        document.querySelector(".composer") ||
        document.querySelector(".rightbar");
      if (!t) return;
      const a = document.createElement("section");
      ((a.className = "milan-ai-command"),
        (a.innerHTML = `
      <div class="milan-ai-command-head">
        <div class="milan-ai-command-brand">
          <span class="milan-ai-command-icon">\u2726</span>

          <div class="milan-ai-command-title">
            <strong>MILAN Intelligence</strong>
            <span>Assist your Web5 space</span>
          </div>
        </div>

        <span class="milan-ai-status">
          <i></i>
          READY
        </span>
      </div>

      <label class="milan-ai-command-input">
        <span class="prompt">\u2318</span>

        <input
          type="text"
          autocomplete="off"
          spellcheck="false"
          placeholder="Ask MILAN anything about your space\u2026"
          aria-label="Ask MILAN"
        />

        <span class="shortcut">Enter</span>
      </label>

      <div class="milan-ai-suggestions">
        <button type="button" class="milan-ai-chip">
          \u2726 Improve my post
        </button>

        <button type="button" class="milan-ai-chip">
          \u25C8 Explain my privacy
        </button>

        <button type="button" class="milan-ai-chip">
          \u25CE Summarize my space
        </button>

        <button type="button" class="milan-ai-chip">
          \u25CC What changed?
        </button>
      </div>

      <div class="milan-ai-result"></div>
    `),
        t.parentNode?.insertBefore(a, t.nextSibling));
      const n = a.querySelector("input"),
        i = a.querySelector(".milan-ai-result"),
        o = a.querySelectorAll(".milan-ai-chip"),
        d = (b) => {
          const L = String(b || "").trim();
          L &&
            ((i.textContent = `MILAN is preparing a response for: \u201C${L}\u201D`),
            i.classList.add("show"));
        };
      (n.addEventListener("keydown", (b) => {
        b.key === "Enter" && (b.preventDefault(), d(n.value));
      }),
        o.forEach((b) => {
          b.addEventListener("click", () => {
            const L = b.textContent.replace(/^[^\w]+/, "").trim();
            ((n.value = L), n.focus(), d(L));
          });
        }));
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1500));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".milan-ai-command input");
      t && (t.focus(), t.select());
    };
    document.addEventListener("keydown", (t) => {
      const a = t.target,
        n =
          a instanceof HTMLInputElement ||
          a instanceof HTMLTextAreaElement ||
          a?.isContentEditable;
      (t.key === "/" && !n && (t.preventDefault(), e()),
        (t.ctrlKey || t.metaKey) &&
          t.key.toLowerCase() === "k" &&
          (t.preventDefault(), e()));
    });
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".milan-profile-hero");
      if (!t || t.dataset.unifiedReady) return;
      t.dataset.unifiedReady = "1";
      const a = document.getElementById("myDid"),
        n = document.getElementById("myDwn"),
        i = document.getElementById("privacyScore");
      if (!t.querySelector(".milan-identity-metrics")) {
        const c = document.createElement("div");
        ((c.className = "milan-identity-metrics"),
          (c.innerHTML = `
        <div class="milan-identity-metric">
          <span class="label">Identity</span>
          <span class="value good">Active</span>
        </div>

        <div class="milan-identity-metric">
          <span class="label">Storage</span>
          <span class="value dwn">DWN</span>
        </div>

        <div class="milan-identity-metric">
          <span class="label">Privacy</span>
          <span class="value privacy">100%</span>
        </div>
      `),
          t.appendChild(c));
      }
      if (!t.querySelector(".milan-identity-did")) {
        const c = document.createElement("div");
        ((c.className = "milan-identity-did"),
          (c.innerHTML = `
        <div class="label">
          Decentralized Identifier
        </div>
        <div class="value did-value">
          Resolving identity\u2026
        </div>
      `),
          t.appendChild(c));
      }
      const d = t.querySelector(".milan-identity-footer"),
        b = () => {
          const c = a?.textContent.trim(),
            s = n?.textContent.replace(/^Cloud DWN:\s*/i, "").trim(),
            p = i?.textContent.trim(),
            k = t.querySelector(".did-value"),
            M = t.querySelector(".value.dwn"),
            D = t.querySelector(".value.privacy");
          if (
            (k && c && (k.textContent = c),
            M && (M.textContent = s || "DWN"),
            D && (D.textContent = p || "\u2014"),
            d)
          ) {
            const y = d.querySelector(".network");
            y && (y.innerHTML = "Network <b>Private-first</b>");
          }
        },
        L = new MutationObserver(b);
      ([a, n, i].filter(Boolean).forEach((c) => {
        L.observe(c, { childList: !0, subtree: !0, characterData: !0 });
      }),
        b());
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1e3),
      setTimeout(e, 1800));
  })(),
  (() => {
    const e = () => {
      const t = document.getElementById("myName"),
        a = document.querySelector(".milan-profile-name");
      if (!t || !a) return;
      const n = t.textContent.trim();
      n && n !== "MILAN User" && (a.textContent = n);
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setInterval(e, 1500));
  })(),
  (() => {
    const e = () => {
      const t = document.querySelector(".milan-profile-hero"),
        a = document.getElementById("editProfilePhoto"),
        n = t?.querySelector(".milan-profile-avatar-orbit");
      if (!t || !a || !n || t.dataset.heroUploadReady) return;
      t.dataset.heroUploadReady = "1";
      const i = document.createElement("button");
      ((i.type = "button"),
        (i.className = "milan-profile-upload"),
        (i.title = "Change profile picture"),
        i.setAttribute("aria-label", "Change profile picture"),
        (i.textContent = "\u{1F4F7}"),
        i.addEventListener("click", () => {
          (document.getElementById("editProfilePhoto") || a).click();
        }),
        n.appendChild(i));
    };
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", e, { once: !0 })
      : e(),
      setTimeout(e, 1e3),
      setTimeout(e, 1800));
  })(),
  (() => {
    const e = window.matchMedia("(pointer:fine)").matches;
    function t() {
      if (!e) return;
      const c = document.createElement("div");
      ((c.className = "milan-pointer-light"), document.body.appendChild(c));
      let s = 0,
        p = 0,
        k = 0;
      (document.addEventListener(
        "pointermove",
        (M) => {
          ((p = M.clientX),
            (k = M.clientY),
            !s &&
              (s = requestAnimationFrame(() => {
                ((c.style.left = `${p}px`),
                  (c.style.top = `${k}px`),
                  (c.style.opacity = "1"),
                  (s = 0));
              })));
        },
        { passive: !0 },
      ),
        document.addEventListener(
          "pointerleave",
          () => {
            c.style.opacity = "0";
          },
          { passive: !0 },
        ));
    }
    function a() {
      const c = [
          ".post",
          ".milan-feed-card",
          ".right-card",
          ".composer",
          ".sidebar",
        ].join(","),
        s = document.querySelectorAll(c);
      if (
        (s.forEach((k, M) => {
          k.dataset.motionReady ||
            ((k.dataset.motionReady = "1"),
            k.classList.add("milan-reveal"),
            (k.style.transitionDelay = `${Math.min(M * 35, 180)}ms`));
        }),
        !("IntersectionObserver" in window))
      ) {
        s.forEach((k) => k.classList.add("milan-visible"));
        return;
      }
      const p = new IntersectionObserver(
        (k) => {
          k.forEach((M) => {
            M.isIntersecting &&
              (M.target.classList.add("milan-visible"), p.unobserve(M.target));
          });
        },
        { root: null, rootMargin: "0px 0px -6% 0px", threshold: 0.04 },
      );
      s.forEach((k) => p.observe(k));
    }
    function n() {
      const c = [".post", ".milan-feed-card", ".right-card", ".composer"].join(
        ",",
      );
      (document.addEventListener(
        "pointerover",
        (s) => {
          if (!e) return;
          const p = s.target.closest(c);
          p && p.classList.add("milan-card-focus");
        },
        { passive: !0 },
      ),
        document.addEventListener(
          "pointerout",
          (s) => {
            const p = s.target.closest(c);
            p &&
              ((s.relatedTarget && p.contains(s.relatedTarget)) ||
                p.classList.remove("milan-card-focus"));
          },
          { passive: !0 },
        ));
    }
    function i() {
      document.addEventListener(
        "pointerdown",
        (c) => {
          const s = c.target.closest("button");
          s &&
            (s.classList.remove("milan-press"),
            s.offsetWidth,
            s.classList.add("milan-press"),
            setTimeout(() => {
              s.classList.remove("milan-press");
            }, 180));
        },
        { passive: !0 },
      );
    }
    function o() {
      const c = document.querySelector(".topbar");
      if (!c) return;
      let s = !1;
      const p = () => {
        (c.classList.toggle("milan-scrolled", window.scrollY > 16), (s = !1));
      };
      (window.addEventListener(
        "scroll",
        () => {
          s || ((s = !0), requestAnimationFrame(p));
        },
        { passive: !0 },
      ),
        p());
    }
    function d() {
      document
        .querySelectorAll('[title="Notifications"],.publish,.right-card')
        .forEach((s) => {
          s.dataset.liveMotion || (s.dataset.liveMotion = "1");
        });
    }
    function b() {
      (t(), a(), n(), i(), o(), d());
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", b, { once: !0 })
      : b();
    const L = document.getElementById("feed");
    if (L && "MutationObserver" in window) {
      let c = 0;
      new MutationObserver(() => {
        (clearTimeout(c),
          (c = setTimeout(() => {
            a();
          }, 100)));
      }).observe(L, { childList: !0 });
    }
  })(),
  (function () {
    "use strict";
    var e = function (B) {
        return document.getElementById(B);
      },
      t = "MILAN",
      a = [
        "https://discoveryprovider.audius.co",
        "https://audius-discovery-1.altego.net",
        "https://discoveryprovider2.audius.co",
      ],
      n = "audius",
      i = null,
      o = [],
      d = -1,
      b = !1,
      L = !1,
      c = !1,
      s = e("audio");
    s.volume = 0.9;
    var p = null,
      k = !1,
      M = null,
      D = null;
    function y(B) {
      return (
        (B = Math.max(0, Math.floor(B || 0))),
        Math.floor(B / 60) + ":" + String(B % 60).padStart(2, "0")
      );
    }
    function l(B) {
      return String(B ?? "").replace(/[&<>"']/g, function (z) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[z];
      });
    }
    function g(B) {
      var z = document.createElement("textarea");
      return ((z.innerHTML = String(B || "")), z.value);
    }
    window.onYouTubeIframeAPIReady = function () {
      p = new YT.Player("ytplayer", {
        height: "54",
        width: "96",
        playerVars: {
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
        },
        events: {
          onReady: function () {
            if (((k = !0), M)) {
              var B = M;
              ((M = null), x(B));
            }
          },
          onStateChange: function (B) {
            B.data === YT.PlayerState.PLAYING
              ? ((e("playBtn").textContent = "\u23F8"), T())
              : B.data === YT.PlayerState.PAUSED
                ? (e("playBtn").textContent = "\u25B6")
                : B.data === YT.PlayerState.ENDED &&
                  (L ? (p.seekTo(0), p.playVideo()) : q());
          },
        },
      });
    };
    function v() {
      if (window.YT && window.YT.Player) {
        window.onYouTubeIframeAPIReady();
        return;
      }
      if (!document.getElementById("milan-youtube-api")) {
        var B = document.createElement("script");
        ((B.id = "milan-youtube-api"),
          (B.src = "https://www.youtube.com/iframe_api"),
          (B.async = !0),
          document.head.appendChild(B));
      }
    }
    function x(B) {
      if (!k) {
        M = B;
        return;
      }
      (p.loadVideoById(B), p.setVolume(parseInt(e("vol").value, 10)));
    }
    function T() {
      (clearInterval(D),
        (D = setInterval(function () {
          if (!(n !== "youtube" || !p || !p.getDuration)) {
            var B = p.getDuration(),
              z = p.getCurrentTime();
            B &&
              ((e("fill").style.width = (z / B) * 100 + "%"),
              (e("dot").style.left = (z / B) * 100 + "%"),
              (e("cur").textContent = y(z)),
              (e("dur").textContent = y(B)));
          }
        }, 500)));
    }
    function r() {
      if (i) return Promise.resolve(i);
      var B = a.slice();
      function z(K) {
        return K >= B.length
          ? ((i = a[0]), Promise.resolve(i))
          : fetch(B[K] + "/v1/tracks/trending?app_name=" + t, {
              cache: "no-store",
            })
              .then(function (Y) {
                if (!Y.ok) throw 0;
                return ((i = B[K]), i);
              })
              .catch(function () {
                return z(K + 1);
              });
      }
      return z(0);
    }
    function u(B) {
      return r().then(function (z) {
        var K = B.indexOf("?") >= 0 ? "&" : "?";
        return fetch(z + B + K + "app_name=" + t).then(function (Y) {
          if (!Y.ok) throw 0;
          return Y.json();
        });
      });
    }
    function m(B) {
      var z = B && B.artwork;
      return (z && (z["480x480"] || z["150x150"])) || "";
    }
    function w(B) {
      for (var z = "", K = 0; K < B; K++)
        z +=
          '<div class="mz-skel"><div class="b" style="aspect-ratio:1/1;border-radius:12px;margin-bottom:10px"></div><div class="b" style="height:12px;width:80%;margin-bottom:7px"></div><div class="b" style="height:11px;width:55%"></div></div>';
      e("results").innerHTML = z;
    }
    function f(B) {
      if (((o = B || []), !o.length)) {
        e("results").innerHTML =
          '<div class="mz-empty">No songs found. Try another search.</div>';
        return;
      }
      ((e("results").innerHTML = o
        .map(function (z, K) {
          return (
            '<div class="mz-card" data-i="' +
            K +
            '"><div class="mz-art">' +
            (z.thumb
              ? '<img loading="lazy" src="' + l(z.thumb) + '" alt="">'
              : "") +
            '<button class="mz-play" aria-label="Play">\u25B6</button></div><div class="mz-title">' +
            l(z.title) +
            '</div><div class="mz-artist">' +
            l(z.artist) +
            "</div></div>"
          );
        })
        .join("")),
        Array.prototype.forEach.call(
          document.querySelectorAll(".mz-card"),
          function (z) {
            z.addEventListener("click", function () {
              R(parseInt(z.getAttribute("data-i"), 10));
            });
          },
        ),
        S());
    }
    function S() {
      Array.prototype.forEach.call(
        document.querySelectorAll(".mz-card"),
        function (B) {
          B.classList.toggle(
            "playing",
            parseInt(B.getAttribute("data-i"), 10) === d,
          );
        },
      );
    }
    function E() {
      ((e("ytwrap").style.display = n === "youtube" ? "block" : "none"),
        (e("thumb").style.display = n === "youtube" ? "none" : "block"));
    }
    function I() {
      try {
        p && p.pauseVideo && p.pauseVideo();
      } catch {}
    }
    function R(B) {
      if (B < 0 || B >= o.length) return;
      d = B;
      var z = o[B];
      if (
        ((e("npTitle").textContent = z.title || ""),
        (e("npArtist").textContent = z.artist || ""),
        (document.title = (z.title || "MILAN Music") + " \xB7 MILAN Music"),
        S(),
        C(z),
        z.youtube)
      ) {
        ((n = "youtube"),
          E(),
          s.pause(),
          s.removeAttribute("src"),
          s.load(),
          e("npArt") &&
            (e("npArt").src = z.thumb || "/assets/milan-logo-circle.png"),
          v(),
          (M = z.id),
          k && x(z.id));
        return;
      }
      ((n = "audius"),
        E(),
        I(),
        e("npArt") &&
          (e("npArt").src = z.thumb || "/assets/milan-logo-circle.png"),
        z.duration && (e("dur").textContent = y(z.duration)));
      var K = z.stream || "";
      (s.pause(), s.removeAttribute("src"), s.load());
      function Y(te) {
        return new Promise(function (le, ue) {
          if (!te) {
            ue(new Error("missing source"));
            return;
          }
          var de = !1;
          function pe() {
            (s.removeEventListener("playing", ne),
              s.removeEventListener("error", ee));
          }
          function ne() {
            de || ((de = !0), pe(), le());
          }
          function ee() {
            de || ((de = !0), pe(), ue(new Error("audio error")));
          }
          (s.addEventListener("playing", ne, { once: !0 }),
            s.addEventListener("error", ee, { once: !0 }),
            (s.src = te),
            s.load());
          var ce = s.play();
          ce &&
            typeof ce.catch == "function" &&
            ce.catch(function () {
              de || ((de = !0), pe(), ue(new Error("play rejected")));
            });
        });
      }
      Y(K).catch(function () {
        var te = e("note");
        te &&
          ((te.style.display = "block"),
          (te.textContent = "This track could not be played right now."));
      });
    }
    s.addEventListener("error", function () {
      var B = o[d];
      if (B && n === "audius" && B.stream) {
        var z = "/api/music/stream/" + encodeURIComponent(B.id);
        s.src !== new URL(z, window.location.origin).href &&
          ((s.src = z),
          s.load(),
          s.play().catch(function () {
            var K = e("note");
            K &&
              ((K.style.display = "block"),
              (K.textContent = "Playback unavailable for this track."));
          }));
      }
    });
    function C(B) {
      if ("mediaSession" in navigator)
        try {
          ((navigator.mediaSession.metadata = new MediaMetadata({
            title: B.title || "MILAN Music",
            artist: B.artist || "",
            album: "MILAN Music",
            artwork: B.thumb
              ? [
                  { src: B.thumb, sizes: "480x480", type: "image/jpeg" },
                  { src: B.thumb, sizes: "96x96", type: "image/jpeg" },
                ]
              : [
                  {
                    src: "/assets/milan-logo-circle.png",
                    sizes: "192x192",
                    type: "image/png",
                  },
                ],
          })),
            (navigator.mediaSession.playbackState = "playing"));
        } catch {}
    }
    function N() {
      return n === "youtube"
        ? p && p.getPlayerState && p.getPlayerState() === 1
        : !s.paused;
    }
    function P() {
      if (d < 0) {
        o.length && R(0);
        return;
      }
      if (n === "youtube") {
        if (!p) return;
        N() ? p.pauseVideo() : p.playVideo();
      } else s.paused ? s.play() : s.pause();
    }
    function q() {
      o.length &&
        R(b ? Math.floor(Math.random() * o.length) : (d + 1) % o.length);
    }
    function H() {
      if (o.length) {
        var B =
          n === "youtube"
            ? p && p.getCurrentTime
              ? p.getCurrentTime()
              : 0
            : s.currentTime;
        if (B > 3) {
          n === "youtube" ? p.seekTo(0) : (s.currentTime = 0);
          return;
        }
        R((d - 1 + o.length) % o.length);
      }
    }
    (s.addEventListener("play", function () {
      ((e("playBtn").textContent = "\u23F8"),
        "mediaSession" in navigator &&
          (navigator.mediaSession.playbackState = "playing"));
    }),
      s.addEventListener("pause", function () {
        ((e("playBtn").textContent = "\u25B6"),
          "mediaSession" in navigator &&
            (navigator.mediaSession.playbackState = "paused"));
      }),
      s.addEventListener("ended", function () {
        L ? ((s.currentTime = 0), s.play()) : q();
      }),
      s.addEventListener("loadedmetadata", function () {
        isFinite(s.duration) && (e("dur").textContent = y(s.duration));
      }),
      s.addEventListener("timeupdate", function () {
        if (!(c || !s.duration || n !== "audius")) {
          var B = s.currentTime / s.duration;
          if (
            ((e("fill").style.width = B * 100 + "%"),
            (e("dot").style.left = B * 100 + "%"),
            (e("cur").textContent = y(s.currentTime)),
            "mediaSession" in navigator &&
              navigator.mediaSession.setPositionState)
          )
            try {
              navigator.mediaSession.setPositionState({
                duration: s.duration,
                position: s.currentTime,
                playbackRate: 1,
              });
            } catch {}
        }
      }),
      (e("playBtn").onclick = P),
      (e("nextBtn").onclick = q),
      (e("prevBtn").onclick = H),
      (e("shuffleBtn").onclick = function () {
        ((b = !b), this.classList.toggle("on", b));
      }),
      (e("repeatBtn").onclick = function () {
        ((L = !L), this.classList.toggle("on", L));
      }),
      (e("vol").oninput = function () {
        var B = parseInt(this.value, 10);
        ((s.volume = B / 100), p && p.setVolume && p.setVolume(B));
      }));
    function F(B) {
      var z = e("bar"),
        K = z.getBoundingClientRect(),
        Y = ((B.touches ? B.touches[0].clientX : B.clientX) - K.left) / K.width;
      if (((Y = Math.min(1, Math.max(0, Y))), n === "youtube")) {
        if (p && p.getDuration) {
          var te = p.getDuration();
          p.seekTo(Y * te, !0);
        }
      } else s.duration && (s.currentTime = Y * s.duration);
      ((e("fill").style.width = Y * 100 + "%"),
        (e("dot").style.left = Y * 100 + "%"));
    }
    (e("bar").addEventListener("mousedown", function (B) {
      ((c = !0), F(B));
    }),
      document.addEventListener(
        "mousemove",
        function (B) {
          c && F(B);
        },
        { passive: !0 },
      ),
      document.addEventListener("mouseup", function () {
        c = !1;
      }),
      e("bar").addEventListener("click", F),
      document.addEventListener("keydown", function (B) {
        B.defaultPrevented ||
          B.metaKey ||
          B.ctrlKey ||
          B.altKey ||
          B.shiftKey ||
          /input|textarea|select|button/i.test(B.target.tagName || "") ||
          (B.code === "Space"
            ? (B.preventDefault(), P())
            : B.key === "n"
              ? q()
              : B.key === "p" && H());
      }));
    function W(B, z) {
      e("sectionTitle").innerHTML = l(B) + " <small>" + (z || "") + "</small>";
    }
    function h(B) {
      var z = "mz_yt_" + B.toLowerCase().replace(/\s+/g, " ").trim();
      try {
        var K = JSON.parse(localStorage.getItem(z) || "null");
        if (K && K.items && Date.now() - K.at < 216e5)
          return (f(K.items), Promise.resolve());
      } catch {}
      return withTimeout(
        fetch("/api/music/search?q=" + encodeURIComponent(B), {
          credentials: "same-origin",
          cache: "no-store",
        }),
        2500,
      )
        .then(function (Y) {
          return Y.json().then(function (te) {
            if (!Y.ok) throw te;
            return te;
          });
        })
        .then(function (Y) {
          var te = (Y.items || []).map(function (le) {
            return {
              id: le.id,
              title: g(le.title),
              artist: g(le.channel),
              thumb: le.thumb,
              youtube: !1,
            };
          });
          if (!te.length) throw new Error("No YouTube results");
          f(te);
          try {
            localStorage.setItem(
              z,
              JSON.stringify({ at: Date.now(), items: te }),
            );
          } catch {}
        });
    }
    function A(B) {
      return (
        w(12),
        u("/v1/tracks/search?query=" + encodeURIComponent(B)).then(
          function (z) {
            n = "audius";
            var K = (z.data || []).slice(0, 30).map(function (Y) {
              return {
                id: Y.id,
                title: Y.title,
                artist: (Y.user && Y.user.name) || "Unknown",
                thumb: m(Y),
                duration: Y.duration,
                stream: i + "/v1/tracks/" + Y.id + "/stream?app_name=" + t,
              };
            });
            return (
              f(K),
              K.length ||
                (e("results").innerHTML =
                  '<div class="mz-empty">No songs found. Try another search.</div>'),
              K
            );
          },
        )
      );
    }
    function _() {
      (w(12),
        W("\u{1F525} Trending", "via Audius \xB7 decentralized"),
        withTimeout(u("/v1/tracks/trending"), 4e3)
          .then(function (B) {
            f(
              (B.data || []).slice(0, 24).map(function (z) {
                return {
                  id: z.id,
                  title: z.title,
                  artist: (z.user && z.user.name) || "Unknown",
                  thumb: m(z),
                  duration: z.duration,
                  stream: i + "/v1/tracks/" + z.id + "/stream?app_name=" + t,
                };
              }),
            );
          })
          .catch(function () {
            e("results").innerHTML =
              '<div class="mz-empty">Could not reach music network.</div>';
          }));
    }
    var O,
      U = !1;
    function j(B) {
      if ((clearTimeout(O), (B = (B || "").trim()), !B)) {
        _();
        return;
      }
      O = setTimeout(function () {
        oe(B);
      }, 180);
    }
    var V,
      J = [],
      G = -1;
    function Z() {
      var B = e("mzsug");
      B && (B.classList.remove("show"), (B.innerHTML = ""), (J = []), (G = -1));
    }
    function Q(B) {
      return String(B || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
    function ie(B) {
      var z = e("mzsug");
      if (z) {
        if (
          ((J = Array.isArray(B)
            ? B.filter(function (te) {
                return typeof te == "string" && te.trim();
              }).slice(0, 10)
            : []),
          (G = -1),
          !J.length)
        ) {
          Z();
          return;
        }
        ((z.innerHTML = J.map(function (te, le) {
          return (
            '<button type="button" class="mz-sug-item" data-sug-index="' +
            le +
            '"><span class="si">\u2315</span><span>' +
            Q(te) +
            "</span></button>"
          );
        }).join("")),
          z.classList.add("show"));
        for (
          var K = z.querySelectorAll(".mz-sug-item"), Y = 0;
          Y < K.length;
          Y++
        )
          K[Y].addEventListener("click", function (te) {
            var le = Number(te.currentTarget.getAttribute("data-sug-index"));
            ae(le);
          });
      }
    }
    function X() {
      var B = e("mzsug");
      if (B) {
        for (
          var z = B.querySelectorAll(".mz-sug-item"), K = 0;
          K < z.length;
          K++
        )
          z[K].classList.toggle("active", K === G);
        G >= 0 && J[G] && (e("q").value = J[G]);
      }
    }
    function ae(B) {
      if (!(B < 0 || B >= J.length)) {
        var z = J[B];
        ((e("q").value = z), Z(), oe(z));
      }
    }
    function re(B) {
      if ((clearTimeout(V), (B = (B || "").trim()), B.length < 2)) {
        Z();
        return;
      }
      V = setTimeout(function () {
        fetch("/api/music/suggest?q=" + encodeURIComponent(B), {
          credentials: "same-origin",
          cache: "no-store",
        })
          .then(function (z) {
            if (!z.ok) throw new Error("autocomplete http " + z.status);
            return z.json();
          })
          .then(function (z) {
            document.activeElement === e("q") && ie(z.suggestions || []);
          })
          .catch(function () {
            Z();
          });
      }, 180);
    }
    (e("q").addEventListener("input", function () {
      re(this.value);
    }),
      e("q").addEventListener("keydown", function (B) {
        J.length &&
          (B.key === "ArrowDown"
            ? (B.preventDefault(), (G = Math.min(J.length - 1, G + 1)), X())
            : B.key === "ArrowUp"
              ? (B.preventDefault(), (G = Math.max(0, G - 1)), X())
              : B.key === "Escape"
                ? Z()
                : B.key === "Enter" &&
                  (B.preventDefault(),
                  G >= 0 && J[G] ? ae(G) : (Z(), oe(this.value))));
      }),
      document.addEventListener("click", function (B) {
        var z = e("mzsug"),
          K = B.target.closest(".mz-search");
        z && !K && Z();
      }));
    function oe(B) {
      if (((B = (B || "").trim()), !B)) {
        _();
        return;
      }
      (W('\u{1F50E} "' + B + '"', "via Audius"),
        A(B).catch(function () {
          e("results").innerHTML =
            '<div class="mz-empty">No songs found. Try another search.</div>';
        }));
    }
  })(),
  (function () {
    var e = document.querySelector(".hero-bars");
    if (!e) return;
    var t = Array.prototype.slice.call(e.querySelectorAll("i")),
      a = document.getElementById("audio");
    if (!t.length) return;
    function n() {
      (e.classList.remove("visualizer-active"),
        e.classList.add("visualizer-idle"),
        t.forEach(function (o, d) {
          var b = 6 + ((d * 3) % 5);
          ((o.style.height = b + "px"), (o.style.transform = "scaleY(.7)"));
        }));
    }
    function i(o) {
      var d = a && !a.paused && !a.ended;
      if (!d) {
        (n(), requestAnimationFrame(i));
        return;
      }
      (e.classList.remove("visualizer-idle"),
        e.classList.add("visualizer-active"),
        t.forEach(function (b, L) {
          var c = Math.abs(Math.sin(o * 0.006 + L * 0.72)),
            s = Math.abs(Math.sin(o * 0.011 - L * 0.38)),
            p = Math.abs(Math.cos(o * 0.0035 + L * 1.17)),
            k = c * 0.45 + s * 0.35 + p * 0.2,
            M = 8 + Math.round(k * 34);
          ((b.style.height = M + "px"),
            (b.style.transform =
              "scaleY(" + (0.72 + k * 0.55).toFixed(2) + ")"));
        }),
        requestAnimationFrame(i));
    }
    (a &&
      (a.addEventListener("play", function () {
        (e.classList.remove("visualizer-idle"),
          e.classList.add("visualizer-active"));
      }),
      a.addEventListener("pause", n),
      a.addEventListener("ended", n)),
      n(),
      requestAnimationFrame(i));
  })(),
  (function () {
    var e =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function t(x, T) {
      return (T || document).querySelector(x);
    }
    function a(x, T) {
      return Array.prototype.slice.call((T || document).querySelectorAll(x));
    }
    function n(x, T, r, u) {
      x && x.addEventListener(T, r, u || !1);
    }
    function i() {
      if (!t("#map-bg")) {
        var x = document.createElement("div");
        ((x.id = "map-bg"),
          x.setAttribute("aria-hidden", "true"),
          ["a", "b", "c"].forEach(function (r) {
            var u = document.createElement("div");
            ((u.className = "map-blob map-blob--" + r), x.appendChild(u));
          }));
        var T = document.createElement("div");
        ((T.className = "map-grid"),
          x.appendChild(T),
          document.body.insertBefore(x, document.body.firstChild));
      }
    }
    var o = ["uiPeopleCount", "uiPostCount", "uiPrivacyScore"];
    function d() {
      var x = {},
        T = {};
      function r(f) {
        var S = parseInt(String(f).replace(/[^\d-]/g, ""), 10);
        return isFinite(S) ? S : null;
      }
      function u(f, S, E) {
        var I = null,
          R = 620;
        function C(N) {
          I === null && (I = N);
          var P = Math.min(1, (N - I) / R),
            q = 1 - Math.pow(1 - P, 3);
          ((f.textContent = String(Math.round(S + (E - S) * q))),
            P < 1
              ? window.requestAnimationFrame(C)
              : (f.textContent = String(E)));
        }
        window.requestAnimationFrame(C);
      }
      function m(f) {
        !f ||
          e ||
          (f.classList.remove("is-bump"),
          f.offsetWidth,
          f.classList.add("is-bump"),
          window.setTimeout(function () {
            f.classList.remove("is-bump");
          }, 420));
      }
      function w() {
        o.forEach(function (f) {
          var S = document.getElementById(f);
          if (S) {
            var E = (S.textContent || "").trim();
            if (E !== T[f]) {
              var I = r(E),
                R = S.closest ? S.closest(".quickStat") : null;
              (x[f]
                ? m(R)
                : ((x[f] = !0),
                  I !== null && !e && I > 0 && I < 1e4 && u(S, 0, I)),
                (T[f] = E));
            }
          }
        });
      }
      (w(),
        window.setTimeout(w, 300),
        window.setTimeout(w, 1200),
        window.setInterval(w, 1500));
    }
    function b() {
      var x = document.getElementById("publishBtn");
      x &&
        (n(x, "pointerdown", function (T) {
          if (!(x.disabled || e)) {
            var r = x.getBoundingClientRect(),
              u = Math.max(r.width, r.height),
              m = document.createElement("span");
            ((m.className = "map-ripple"),
              (m.style.width = u + "px"),
              (m.style.height = u + "px"),
              (m.style.left = T.clientX - r.left - u / 2 + "px"),
              (m.style.top = T.clientY - r.top - u / 2 + "px"),
              x.appendChild(m),
              window.setTimeout(function () {
                m.parentNode && m.parentNode.removeChild(m);
              }, 700));
          }
        }),
        !e &&
          (n(
            x,
            "pointermove",
            function (T) {
              if (!x.disabled) {
                var r = x.getBoundingClientRect();
                if (r.width) {
                  var u = ((T.clientX - r.left) / r.width - 0.5) * 7,
                    m = ((T.clientY - r.top) / r.height - 0.5) * 5;
                  x.style.transform =
                    "translate3d(" +
                    u.toFixed(2) +
                    "px," +
                    (m - 2).toFixed(2) +
                    "px,0)";
                }
              }
            },
            { passive: !0 },
          ),
          n(x, "pointerleave", function () {
            x.style.transform = "";
          })));
    }
    function L() {
      var x = document.getElementById("milanFeedRefresh"),
        T = document.getElementById("milanFeedList");
      if (!x) return;
      var r = null;
      function u(m) {
        e ||
          (x.classList.add("is-spinning"),
          r && window.clearTimeout(r),
          (r = window.setTimeout(function () {
            x.classList.remove("is-spinning");
          }, m || 700)));
      }
      (n(x, "click", function () {
        u(900);
      }),
        T &&
          window.MutationObserver &&
          new window.MutationObserver(function () {
            x.classList.contains("is-spinning") && u(320);
          }).observe(T, { childList: !0 }));
    }
    function c() {
      var x = document.getElementById("milanFeedList");
      if (!x) return;
      var T = !1;
      function r() {
        if (!(T || e)) {
          var u = Array.prototype.filter.call(x.children, function (m) {
            return m.nodeType === 1;
          });
          u.length &&
            ((T = !0),
            u.forEach(function (m, w) {
              ((m.style.animationDelay = Math.min(w * 45, 400) + "ms"),
                m.setAttribute("data-map-reveal", "1"));
            }));
        }
      }
      (r(), window.setTimeout(r, 900), window.setTimeout(r, 2200));
    }
    function s() {
      try {
        return (
          localStorage.getItem("milan_token") ||
          localStorage.getItem("milan_token") ||
          ""
        );
      } catch {
        return "";
      }
    }
    function p() {
      var x = document.querySelector(".milan-avatar-upload");
      function T() {
        for (
          var S = [
              ".milan-avatar-upload .avatar img",
              ".milan-avatar-upload #myAvatar img",
              "#editProfilePhotoPreview",
            ],
            E = 0;
          E < S.length;
          E++
        ) {
          var I = document.querySelector(S[E]),
            R = I ? String(I.getAttribute("src") || "").trim() : "";
          if (R && R !== "null" && R !== "about:blank") return R;
        }
        return "";
      }
      function r() {
        var S = document.querySelector(".milan-avatar-upload .avatar");
        S && !S.id && (S.id = "myAvatar");
        var E =
          document.querySelector(".composer .mini-avatar") ||
          document.querySelector(".composer-row > .avatar") ||
          document.querySelector(".composer .avatar");
        E &&
          (E.id || (E.id = "composerAvatar"),
          E.classList.contains("mini-avatar") ||
            E.classList.add("mini-avatar"));
      }
      function u(S) {
        if (!(!S || S.querySelector("img"))) {
          var E = String(S.textContent || "").trim();
          E.length > 1 && (S.textContent = E.charAt(0).toUpperCase());
        }
      }
      function m() {
        (u(document.querySelector(".milan-avatar-upload .avatar")),
          u(
            document.querySelector(".composer .avatar, .composer .mini-avatar"),
          ));
      }
      function w(S) {
        window.confirm("Remove your profile photo permanently?") &&
          ((S.disabled = !0),
          S.classList.add("is-busy"),
          y("/api/profile/avatar", {
            method: "DELETE",
            headers: {
              Authorization: "Bearer " + s(),
              Accept: "application/json",
            },
          })
            .then(function (E) {
              if (!E.ok) throw new Error("HTTP " + E.status);
              return E.json().catch(function () {
                return {};
              });
            })
            .then(function () {
              try {
                localStorage.removeItem("milanAvatar");
              } catch {}
              window.__milanPersistentAvatar = "";
              var E = document.getElementById("editProfilePhotoPreview");
              if (
                (E && E.removeAttribute("src"),
                Array.prototype.slice
                  .call(
                    document.querySelectorAll(
                      ".milan-avatar-upload .avatar img",
                    ),
                  )
                  .forEach(function (I) {
                    I.remove();
                  }),
                S.parentNode && S.parentNode.removeChild(S),
                typeof window.toast == "function" &&
                  window.toast("Profile photo removed"),
                typeof window.__milanSyncPersistentIdentity == "function")
              )
                try {
                  window.__milanSyncPersistentIdentity();
                } catch {}
            })
            .catch(function (E) {
              ((S.disabled = !1),
                S.classList.remove("is-busy"),
                typeof window.toast == "function" &&
                  window.toast("Could not remove photo: " + E.message));
            }));
      }
      function f() {
        if (x) {
          var S = !!T(),
            E = x.querySelector(".map-remove-dp");
          S && !E
            ? ((E = document.createElement("button")),
              (E.type = "button"),
              (E.className = "map-remove-dp"),
              (E.title = "Remove profile photo"),
              E.setAttribute("aria-label", "Remove profile photo"),
              (E.textContent = "\u2715"),
              E.addEventListener("click", function (I) {
                (I.preventDefault(), I.stopPropagation(), w(I.currentTarget));
              }),
              x.appendChild(E))
            : !S && E && E.parentNode && E.parentNode.removeChild(E);
        }
      }
      (r(),
        m(),
        f(),
        window.setInterval(function () {
          (r(), m(), f());
        }, 1500),
        x &&
          window.MutationObserver &&
          new window.MutationObserver(function () {
            (r(), m(), f());
          }).observe(x, {
            childList: !0,
            subtree: !0,
            attributes: !0,
            attributeFilter: ["src"],
          }));
    }
    function k() {
      var x = document.getElementById("myName"),
        T = document.getElementById("myEmail");
      if (!x || !T) return;
      function r() {
        var u = String(T.textContent || "").trim(),
          m = u.indexOf("@"),
          w = m > 0 ? u.slice(0, m) : "",
          f = String(x.textContent || "").trim(),
          S = document.getElementById("mapSetNameHint"),
          E = !!w && !!f && f.toLowerCase() === w.toLowerCase();
        if (E && !S) {
          var I = document.createElement("button");
          ((I.type = "button"),
            (I.id = "mapSetNameHint"),
            (I.className = "map-set-name"),
            (I.textContent = "Set your name"),
            I.addEventListener("click", function () {
              var R = document.getElementById("editProfileBtn");
              R && R.click();
            }),
            x.insertAdjacentElement("afterend", I));
        } else !E && S && S.parentNode && S.parentNode.removeChild(S);
      }
      (r(), window.setInterval(r, 1500));
    }
    function M(x) {
      return String(x ?? "").replace(/[&<>"']/g, function (T) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[T];
      });
    }
    function D(x) {
      var T = String(x || "");
      return T.length <= 30 ? T : T.slice(0, 20) + "\u2026" + T.slice(-6);
    }
    function y(x, T, r) {
      var u = T || {};
      if (!("AbortController" in window)) return fetch(x, u);
      var m = new AbortController(),
        w = window.setTimeout(function () {
          m.abort();
        }, r || 12e3);
      return (
        (u = Object.assign({}, u, { signal: m.signal })),
        fetch(x, u).then(
          function (f) {
            return (window.clearTimeout(w), f);
          },
          function (f) {
            throw (window.clearTimeout(w), f);
          },
        )
      );
    }
    function l() {
      function x() {
        try {
          if (typeof window.loadPeople == "function")
            return Promise.resolve(window.loadPeople()).catch(() => {});
        } catch {}
        return Promise.resolve();
      }
      ((window.__milanRefreshPeople = x),
        window.addEventListener("focus", x),
        window.setTimeout(x, 1200));
    }
    function g() {
      function x() {
        return [
          document.getElementById("milanControlFab"),
          document.querySelector(".mcm-fab"),
        ].filter(Boolean);
      }
      function T() {
        var r = document.body.classList.contains("milan-mobile-menu-open");
        x().forEach(function (u) {
          try {
            r
              ? (u.style.setProperty("visibility", "hidden", "important"),
                u.style.setProperty("pointer-events", "none", "important"))
              : (u.style.removeProperty("visibility"),
                u.style.removeProperty("pointer-events"));
          } catch {}
        });
      }
      (T(),
        window.MutationObserver &&
          new window.MutationObserver(T).observe(document.body, {
            attributes: !0,
            attributeFilter: ["class"],
          }),
        window.setInterval(T, 1200));
    }
    function v() {
      try {
        i();
      } catch {}
      try {
        d();
      } catch {}
      try {
        b();
      } catch {}
      try {
        L();
      } catch {}
      try {
        c();
      } catch {}
      try {
        p();
      } catch {}
      try {
        k();
      } catch {}
      try {
        l();
      } catch {}
      try {
        g();
      } catch {}
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", v, { once: !0 })
      : v();
  })());
/*!
 * MILAN Assistant 🤖 — talk to the app in a meaningful way.
 * A self-contained chat widget with a built-in rule-based brain (no AI API / no key).
 * Drag/drop/paste media, suggested prompts, persistent history. No deps.
 */ (function () {
  "use strict";
  if (window.__milanAssistant) return;
  window.__milanAssistant = !0;
  var e = "milan_assistant_history",
    t =
      "You are MILAN Assistant, a warm, concise helper inside MILAN \u2014 a privacy-first decentralized social app where every user owns their data (DWN + DID). Help users post, find people, change settings, play music, and understand decentralization. If the user writes in Hindi or Hinglish, reply in the same language. Keep replies short and friendly.",
    a = [
      "MILAN kaise kaam karta hai?",
      "Mera pehla post likho",
      "Music kaise sunu?",
      "Privacy settings samjhao",
    ],
    n = [
      ".ma-fab{position:fixed;right:18px;bottom:18px;z-index:99996;display:flex;align-items:center;gap:9px;padding:11px 17px 11px 13px;border:0;border-radius:999px;cursor:pointer;font:800 13px Inter,system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#3a6df0,#7c5cff);box-shadow:0 12px 30px rgba(58,109,240,.5);transition:transform .18s,box-shadow .2s}",
      ".ma-fab:hover{transform:translateY(-2px) scale(1.04)}",
      ".ma-fab:active{transform:scale(.96)}",
      ".ma-fab .av{width:24px;height:24px;border-radius:50%;background:rgba(255,255,255,.22);display:grid;place-items:center;font-size:15px}",
      ".ma-fab .dot{position:absolute;top:9px;left:30px;width:9px;height:9px;border-radius:50%;background:#34d399;box-shadow:0 0 0 2px #0b1024}",
      ".ma-panel{position:fixed;right:18px;bottom:18px;z-index:99999;width:min(390px,calc(100vw - 28px));height:min(600px,calc(100vh - 36px));display:none;flex-direction:column;background:#0c1226;border:1px solid rgba(255,255,255,.1);border-radius:22px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.55)}",
      ".ma-panel.open{display:flex;animation:maUp .26s cubic-bezier(.16,.84,.44,1)}",
      "@keyframes maUp{from{transform:translateY(30px);opacity:.3}to{transform:none;opacity:1}}",
      ".ma-head{display:flex;align-items:center;gap:11px;padding:14px 16px;background:linear-gradient(135deg,rgba(58,109,240,.22),rgba(124,92,255,.16));border-bottom:1px solid rgba(255,255,255,.08)}",
      ".ma-head .av{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#3a6df0,#7c5cff);display:grid;place-items:center;font-weight:900;color:#fff;font-size:17px}",
      ".ma-head .t{font:800 15px Inter,system-ui,sans-serif;color:#fff}",
      ".ma-head .s{font:600 11.5px Inter,system-ui,sans-serif;color:#34d399;display:flex;align-items:center;gap:5px}",
      '.ma-head .s::before{content:"";width:7px;height:7px;border-radius:50%;background:#34d399}',
      ".ma-head .sp{flex:1}",
      ".ma-ic{background:rgba(255,255,255,.08);border:0;color:#cdd6ee;width:32px;height:32px;border-radius:50%;font-size:15px;cursor:pointer}",
      ".ma-ic:hover{background:rgba(255,255,255,.16)}",
      ".ma-body{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin}",
      ".ma-msg{max-width:84%;padding:10px 13px;border-radius:16px;font:400 13.5px/1.55 Inter,system-ui,sans-serif;word-wrap:break-word;white-space:pre-wrap}",
      ".ma-msg.u{align-self:flex-end;background:linear-gradient(135deg,#3a6df0,#7c5cff);color:#fff;border-bottom-right-radius:5px}",
      ".ma-msg.a{align-self:flex-start;background:#161d38;color:#e7ecff;border-bottom-left-radius:5px}",
      ".ma-msg.a a{color:#7fa9ff}",
      ".ma-msg.a code{background:rgba(255,255,255,.1);padding:1px 5px;border-radius:5px;font-family:ui-monospace,Consolas,monospace;font-size:12px}",
      ".ma-msg img{max-width:180px;border-radius:10px;display:block;margin-top:6px}",
      ".ma-sugg{display:flex;flex-wrap:wrap;gap:7px;align-self:flex-start;max-width:100%}",
      ".ma-sugg button{background:rgba(124,92,255,.12);border:1px solid rgba(124,92,255,.3);color:#bcc6ff;font:600 12px Inter,system-ui,sans-serif;padding:7px 12px;border-radius:14px;cursor:pointer;text-align:left}",
      ".ma-sugg button:hover{background:rgba(124,92,255,.22);color:#fff}",
      ".ma-typing{align-self:flex-start;background:#161d38;border-radius:16px;padding:13px 15px;display:flex;gap:4px}",
      ".ma-typing span{width:7px;height:7px;border-radius:50%;background:#7c84a8;animation:maBlink 1.2s infinite}",
      ".ma-typing span:nth-child(2){animation-delay:.2s}.ma-typing span:nth-child(3){animation-delay:.4s}",
      "@keyframes maBlink{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}",
      ".ma-foot{border-top:1px solid rgba(255,255,255,.08);padding:10px 12px;background:#0c1226}",
      ".ma-prev{display:none;align-items:center;gap:8px;margin-bottom:8px;background:#161d38;border-radius:10px;padding:6px 8px}",
      ".ma-prev img{width:34px;height:34px;border-radius:7px;object-fit:cover}",
      ".ma-prev .x{margin-left:auto;background:none;border:0;color:#9aa6cf;cursor:pointer;font-size:15px}",
      ".ma-inwrap{display:flex;align-items:flex-end;gap:8px}",
      ".ma-attach{background:rgba(255,255,255,.07);border:0;color:#9aa6cf;width:38px;height:38px;border-radius:11px;cursor:pointer;font-size:17px;flex:0 0 auto}",
      ".ma-attach:hover{color:#fff}",
      ".ma-input{flex:1;min-height:38px;max-height:120px;background:#11162c;border:1px solid rgba(255,255,255,.1);color:#eef1ff;border-radius:12px;padding:9px 12px;font:400 13.5px Inter,system-ui,sans-serif;resize:none;outline:none;line-height:1.4}",
      ".ma-input:focus{border-color:rgba(58,109,240,.6)}",
      ".ma-send{flex:0 0 auto;width:38px;height:38px;border:0;border-radius:11px;cursor:pointer;color:#fff;font-size:17px;background:linear-gradient(135deg,#3a6df0,#7c5cff)}",
      ".ma-send:disabled{opacity:.5;cursor:default}",
      ".ma-drag{position:absolute;inset:0;background:rgba(58,109,240,.22);border:2px dashed #7c5cff;border-radius:22px;display:none;align-items:center;justify-content:center;color:#fff;font:700 14px Inter,sans-serif;z-index:5}",
      "@media(max-width:480px){.ma-panel{right:8px;bottom:8px;width:calc(100vw - 16px);height:calc(100vh - 16px)}.ma-fab{bottom:74px}}",
    ].join(`
`),
    i = [];
  try {
    ((i = JSON.parse(localStorage.getItem(e) || "[]")),
      Array.isArray(i) || (i = []));
  } catch {
    i = [];
  }
  var o = null;
  function d() {
    try {
      localStorage.setItem(e, JSON.stringify(i.slice(-40)));
    } catch {}
  }
  function b(w) {
    return String(w ?? "").replace(/[&<>"']/g, function (f) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[f];
    });
  }
  function L(w) {
    return b(w)
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(
        /(https?:\/\/[^\s<]+)/g,
        '<a href="$1" target="_blank" rel="noopener">$1</a>',
      )
      .replace(/\n/g, "<br>");
  }
  function c(w) {
    return w[Math.floor(Math.random() * w.length)];
  }
  var s = [
    {
      k: [
        " hi ",
        "hello",
        "hey ",
        "namaste",
        "helo",
        " hii",
        "yo ",
        "hola",
        "salaam",
      ],
      a: [
        "Namaste! \u{1F64F} Main MILAN Assistant. Kaise help karoon?",
        "Hello! \u{1F60A} Posting, music, settings \u2014 kuch bhi poochho.",
      ],
    },
    {
      k: [
        "music",
        "song",
        "gaana",
        "gana",
        "bollywood",
        "hollywood",
        "play song",
        "audio",
        "sun",
      ],
      a: [
        "\u{1F3B5} Niche-left **Music** button dabao (ya /music kholo) \u2014 Bollywood, Hollywood, sab search karke app ke andar hi sun sakte ho!",
      ],
    },
    {
      k: [
        "post",
        "likho",
        "caption",
        "share",
        "status",
        "create",
        "daal",
        "photo upload",
        "video upload",
      ],
      a: [
        "Post banane ke liye compose (+) box me likho, photo/video add karo, audience choose karo (private by default), aur **Share** dabao. \u{1F680} Caption me help chahiye to topic batao!",
      ],
    },
    {
      k: [
        "theme",
        "creative",
        "dark mode",
        "look",
        "colour",
        "color",
        "design",
        "ui change",
      ],
      a: [
        "\u{1F3A8} Niche-right **Creative Mode** button dabao \u2014 10 themes (Aurora, Sunset, Cyberpunk, Sakura...) me se koi bhi **ek click** me lagao. Poora UI badal jayega!",
      ],
    },
    {
      k: ["2fa", "two factor", "two-factor", "authenticator", "otp", "totp"],
      a: [
        "\u{1F6E1}\uFE0F Two-factor on karne ke liye **Settings \u2192 Security \u2192 'Set up two-factor'**. Google Authenticator/Authy se code scan karo \u2014 account aur secure!",
      ],
    },
    {
      k: ["password", "reset", "forgot", "bhul", "change pass"],
      a: [
        "Password change: **Settings \u2192 Security \u2192 Change password**. Bhool gaye? Login page pe **'Forgot password?'** \u2192 email pe reset link aayega.",
      ],
    },
    {
      k: ["verify", "verification", "confirm email", "email confirm"],
      a: [
        "Email verify karne ke liye signup ke baad aayi mail ka link/6-digit code use karo, ya **/verify-email** pe jaake resend karo.",
      ],
    },
    {
      k: ["block", "unblock"],
      a: [
        "Kisi ko block/unblock karne ke liye **Settings \u2192 Blocking** me uska DID ya email daalo.",
      ],
    },
    {
      k: [
        "privacy",
        "who can see",
        "kaun dekh",
        "visible",
        "audience",
        "search by email",
        "kaun message",
      ],
      a: [
        "\u{1F512} Privacy aapke haath me \u2014 **Settings \u2192 Privacy**: kaun aapko dekh sake, friend-request bheje ya message kare, sab set karo. Sab aapke DWN me save.",
      ],
    },
    {
      k: [
        "delete account",
        "deactivate",
        "remove account",
        "data download",
        "export",
        "download my",
      ],
      a: [
        "**Settings \u2192 Your data**: data download, account **deactivate** (login se wapas active), ya **delete** (password confirm ke saath).",
      ],
    },
    {
      k: [
        "friend",
        "people",
        "connect",
        "request",
        "follow",
        "dost",
        "add karo",
      ],
      a: [
        "Logo se judne ke liye **People** me search karke friend request bhejo. Request aane pe notification + email milega.",
      ],
    },
    {
      k: ["notification", "email alert", "alerts", "mail setting"],
      a: [
        "**Settings \u2192 Notifications** me har cheez (comment, reaction, friend request, login alert) ka email toggle on/off kar sakte ho.",
      ],
    },
    {
      k: [
        "decentral",
        "dwn",
        " did",
        "web5",
        "own your",
        "kaise kaam",
        "how does",
        "blockchain",
        "self sovereign",
      ],
      a: [
        "MILAN ek **privacy-first decentralized** network hai \u{1F310} \u2014 har user ka apna **DWN** (data node) aur **DID** hota hai, to data sirf aapka. Koi ads, tracking ya data-selling nahi.",
      ],
    },
    {
      k: ["who are you", "your name", "tum kaun", "kaun ho", "aap kaun"],
      a: [
        "Main **MILAN Assistant** hoon \u{1F916} \u2014 app ke andar aapki madad ke liye. MILAN ke har feature ke baare me jaanta hoon!",
      ],
    },
    {
      k: [
        "thank",
        "shukriya",
        "dhanyavad",
        "thanks",
        "thx",
        "great",
        "badhiya",
        "nice",
      ],
      a: [
        "Koi baat nahi! \u{1F60A} Aur kuch chahiye to bata dena.",
        "Khushi hui help karke! \u{1F64F}",
      ],
    },
    {
      k: [
        "help",
        "what can you",
        "kya kar",
        "capab",
        "options",
        "madad",
        "menu",
      ],
      a: [
        `Main in sab me help karta hoon \u{1F447}
\u2022 **Posting** & captions
\u2022 **Music** (Bollywood/Hollywood)
\u2022 **Privacy** & settings
\u2022 **2FA** & security
\u2022 **Themes**
\u2022 **Friends**
Kuch bhi type karo!`,
      ],
    },
  ];
  function p(w, f) {
    var S =
      " " +
      String(w || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ") +
      " ";
    if (f && S.trim().length < 4)
      return "Sundar image! \u{1F4F8} Ise post karne ke liye app me **compose (+)** button use karo \u2014 drag/drop ya select karke add ho jayegi.";
    for (var E = 0; E < s.length; E++)
      for (var I = 0; I < s[E].k.length; I++)
        if (S.indexOf(s[E].k[I]) >= 0) return c(s[E].a);
    return "Hmm, isme main sure nahi \u{1F914} \u2014 par MILAN ke baare me madad kar sakta hoon: **posting, music, privacy/settings, 2FA, themes, friends**. Inme se kuch poochho, ya **help** likho.";
  }
  var k, M, D;
  function y(w, f, S) {
    var E = document.createElement("div");
    return (
      (E.className = "ma-msg " + (w === "user" ? "u" : "a")),
      (E.innerHTML =
        (f ? L(f) : "") +
        (S ? '<img src="' + b(S) + '" alt="attachment">' : "")),
      M.appendChild(E),
      l(),
      E
    );
  }
  function l() {
    M.scrollTop = M.scrollHeight;
  }
  function g() {
    var w = document.createElement("div");
    ((w.className = "ma-sugg"),
      (w.innerHTML = a
        .map(function (f) {
          return "<button>" + b(f) + "</button>";
        })
        .join("")),
      M.appendChild(w),
      Array.prototype.forEach.call(w.querySelectorAll("button"), function (f) {
        f.addEventListener("click", function () {
          (w.remove(), x(f.textContent));
        });
      }),
      l());
  }
  function v() {
    ((M.innerHTML = ""),
      y(
        "assistant",
        "Namaste! \u{1F64F} Main MILAN Assistant hoon. Posting, settings, music, privacy \u2014 kuch bhi poochho. Aap Hindi ya English me baat kar sakte ho.",
      ),
      i.forEach(function (w) {
        y(w.role, w.content, w.img);
      }),
      i.length || g());
  }
  function x(w) {
    if (((w = (w ?? D.value).trim()), !(!w && !o))) {
      var f = o;
      (y("user", w, f),
        i.push({
          role: "user",
          content: w + (f ? " (image attached)" : ""),
          img: f,
        }),
        d(),
        (D.value = ""),
        (D.style.height = "auto"),
        r());
      var S = document.createElement("div");
      ((S.className = "ma-typing"),
        (S.innerHTML = "<span></span><span></span><span></span>"),
        M.appendChild(S),
        l());
      var E = p(w, f);
      setTimeout(
        function () {
          (S.remove(),
            y("assistant", E),
            i.push({ role: "assistant", content: E }),
            d());
        },
        480 + Math.random() * 520,
      );
    }
  }
  function T(w) {
    o = w;
    var f = k.querySelector(".ma-prev");
    ((f.querySelector("img").src = w), (f.style.display = "flex"));
  }
  function r() {
    o = null;
    var w = k.querySelector(".ma-prev");
    w && (w.style.display = "none");
  }
  function u(w) {
    if (!(!w || !/^image\//.test(w.type))) {
      var f = new FileReader();
      ((f.onload = function () {
        T(f.result);
      }),
        f.readAsDataURL(w));
    }
  }
  function m() {
    var w = document.createElement("style");
    ((w.textContent = n), document.head.appendChild(w));
    var f = document.createElement("button");
    ((f.className = "ma-fab"),
      (f.title = "MILAN Assistant"),
      (f.innerHTML =
        '<span class="av" style="overflow:hidden;padding:0"><img src="/assets/icon-192.png" alt="" style="width:100%;height:100%;object-fit:cover"></span><span>Ask MILAN</span><span class="dot"></span>'),
      document.body.appendChild(f),
      (k = document.createElement("div")),
      (k.className = "ma-panel"),
      (k.innerHTML =
        '<div class="ma-drag">Drop image to attach \u{1F4CE}</div><div class="ma-head"><div class="av" style="overflow:hidden"><img src="/assets/icon-192.png" alt="MILAN" style="width:100%;height:100%;object-fit:cover"></div><div><div class="t">MILAN Assistant</div><div class="s">Online</div></div><div class="sp"></div><button class="ma-ic ma-clear" title="Clear chat">\u{1F5D1}</button><button class="ma-ic ma-close" title="Close">\u2715</button></div><div class="ma-body"></div><div class="ma-foot"><div class="ma-prev"><img alt="preview"><span style="font-size:12px;color:#9aa6cf">Image attached</span><button class="x" title="Remove">\u2715</button></div><div class="ma-inwrap"><button class="ma-attach" title="Attach image">\u{1F4CE}</button><textarea class="ma-input" rows="1" placeholder="Type a message\u2026"></textarea><button class="ma-send" title="Send">\u27A4</button></div></div>'),
      document.body.appendChild(k),
      (M = k.querySelector(".ma-body")),
      (D = k.querySelector(".ma-input")));
    var S = document.createElement("input");
    ((S.type = "file"),
      (S.accept = "image/*"),
      (S.style.display = "none"),
      k.appendChild(S));
    function E() {
      (k.classList.add("open"),
        (f.style.display = "none"),
        M.childNodes.length || v(),
        D.focus());
    }
    function I() {
      (k.classList.remove("open"), (f.style.display = "flex"));
    }
    (f.addEventListener("click", E),
      k.querySelector(".ma-close").addEventListener("click", I),
      k.querySelector(".ma-clear").addEventListener("click", function () {
        ((i = []), d(), v());
      }),
      k.querySelector(".ma-send").addEventListener("click", function () {
        x();
      }),
      k.querySelector(".ma-attach").addEventListener("click", function () {
        S.click();
      }),
      k.querySelector(".ma-prev .x").addEventListener("click", r),
      S.addEventListener("change", function () {
        (u(S.files[0]), (S.value = ""));
      }),
      D.addEventListener("input", function () {
        ((this.style.height = "auto"),
          (this.style.height = Math.min(120, this.scrollHeight) + "px"));
      }),
      D.addEventListener("keydown", function (C) {
        C.key === "Enter" && !C.shiftKey && (C.preventDefault(), x());
      }),
      D.addEventListener("paste", function (C) {
        for (
          var N = (C.clipboardData || {}).items || [], P = 0;
          P < N.length;
          P++
        )
          N[P].type && N[P].type.indexOf("image") === 0 && u(N[P].getAsFile());
      }));
    var R = k.querySelector(".ma-drag");
    (k.addEventListener("dragover", function (C) {
      (C.preventDefault(), (R.style.display = "flex"));
    }),
      k.addEventListener("dragleave", function (C) {
        (C.target === k || C.target === R) && (R.style.display = "none");
      }),
      k.addEventListener("drop", function (C) {
        (C.preventDefault(),
          (R.style.display = "none"),
          C.dataTransfer &&
            C.dataTransfer.files[0] &&
            u(C.dataTransfer.files[0]));
      }));
  }
  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", m)
    : m();
})();
/*!
 * MILAN — Effortless Auto-Upload
 * User ko manually browse/select kuch nahi karna. Bas file ko kahin bhi
 * DRAG-DROP ya PASTE karo — file khud composer me lag jaati hai, preview
 * aa jaata hai, aur ek-tap (ya auto) Publish.
 * Reuses the app's existing #mediaFile + #publishBtn pipeline.
 */ ((function () {
  "use strict";
  if (window.__milanAutoUpload) return;
  window.__milanAutoUpload = !0;
  var e = ["image/", "video/", "audio/"];
  function t(r) {
    return document.getElementById(r);
  }
  function a(r) {
    for (var u = 0; u < e.length; u++)
      if (r.type && r.type.indexOf(e[u]) === 0) return !0;
    return /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mpeg|mpg|jpg|jpeg|png|gif|webp|heic|mp3|wav|m4a)$/i.test(
      r.name || "",
    );
  }
  function n(r) {
    var u = t("mediaFile"),
      m = t("milan-attach-input");
    return a(r) ? u || m : m || u;
  }
  function i(r, u) {
    if (!r) return !1;
    try {
      var m = new DataTransfer();
      return (
        m.items.add(u),
        (r.files = m.files),
        r.dispatchEvent(new Event("change", { bubbles: !0 })),
        r.dispatchEvent(new Event("input", { bubbles: !0 })),
        !0
      );
    } catch {
      return !1;
    }
  }
  function o() {
    var r = t("postText") || t("mediaFile");
    r &&
      r.scrollIntoView &&
      r.scrollIntoView({ behavior: "smooth", block: "center" });
    var u = t("postText");
    if (u)
      try {
        u.focus();
      } catch {}
  }
  var d = [
      ".mau-ov{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;background:rgba(8,9,14,.72);backdrop-filter:blur(8px)}",
      ".mau-ov.show{display:flex;animation:mauF .15s ease}",
      "@keyframes mauF{from{opacity:0}to{opacity:1}}",
      ".mau-box{width:min(560px,86vw);min-height:300px;border:2px dashed rgba(216,179,90,.7);border-radius:26px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(216,179,90,.06);color:#f4ecd6;text-align:center;padding:30px}",
      ".mau-box .ic{font-size:60px;animation:mauBob 1.4s ease-in-out infinite}",
      "@keyframes mauBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}",
      ".mau-box h3{font:800 22px Inter,system-ui,sans-serif;margin:0;color:#fff}",
      ".mau-box p{font:500 14px Inter,system-ui,sans-serif;color:#cdbf99;margin:0;max-width:380px;line-height:1.5}",
      ".mau-pick{margin-top:6px;background:linear-gradient(135deg,#d8b35a,#ecca7e);color:#1b1306;border:0;border-radius:14px;padding:11px 22px;font:800 14px Inter,sans-serif;cursor:pointer}",
      ".mau-banner{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);z-index:100001;display:none;align-items:center;gap:12px;background:#13151d;border:1px solid rgba(216,179,90,.4);border-radius:16px;padding:11px 14px;box-shadow:0 16px 44px rgba(0,0,0,.5);opacity:0;transition:opacity .25s,transform .25s;max-width:calc(100vw - 28px)}",
      ".mau-banner.show{display:flex;opacity:1;transform:translateX(-50%) translateY(0)}",
      ".mau-banner img{width:42px;height:42px;border-radius:9px;object-fit:cover;background:#222;flex:0 0 auto}",
      ".mau-banner .fi{width:42px;height:42px;border-radius:9px;display:grid;place-items:center;font-size:20px;background:rgba(216,179,90,.16);flex:0 0 auto}",
      ".mau-banner .m{min-width:0}",
      ".mau-banner .m b{display:block;font:700 13px Inter,sans-serif;color:#f4ecd6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:200px}",
      ".mau-banner .m span{font:500 11.5px Inter,sans-serif;color:#9aa1b4}",
      ".mau-banner button{border:0;border-radius:11px;padding:9px 14px;font:800 12.5px Inter,sans-serif;cursor:pointer;flex:0 0 auto}",
      ".mau-post{background:linear-gradient(135deg,#d8b35a,#ecca7e);color:#1b1306}",
      ".mau-x{background:rgba(255,255,255,.08);color:#cdd6ee}",
      ".mau-prog{position:absolute;left:0;bottom:0;height:3px;border-radius:0 0 16px 16px;background:linear-gradient(90deg,#d8b35a,#ecca7e);width:0}",
    ].join(`
`),
    b,
    L,
    c,
    s = 0,
    p = null,
    k = null;
  function M(r) {
    b.classList.toggle("show", r);
  }
  function D(r) {
    (clearTimeout(p), (L.querySelector(".mau-prog").style.width = "0"));
    var u = L.querySelector(".thumb");
    if (a(r) && /^image\//.test(r.type)) {
      var m = URL.createObjectURL(r);
      u.outerHTML = '<img class="thumb" alt="" src="' + m + '">';
    } else
      u.outerHTML =
        '<div class="thumb fi">' +
        (/^video\//.test(r.type)
          ? "\u{1F3AC}"
          : /^audio\//.test(r.type)
            ? "\u{1F3B5}"
            : "\u{1F4C4}") +
        "</div>";
    ((L.querySelector("b").textContent = r.name || "File"),
      (L.querySelector(".sz").textContent =
        Math.max(1, Math.round(r.size / 1024)) + " KB \xB7 ready to post"),
      L.classList.add("show"));
    var w = L.querySelector(".mau-prog"),
      f = Date.now(),
      S = 6e3;
    (function E() {
      var I = (Date.now() - f) / S;
      if (((w.style.width = Math.min(100, I * 100) + "%"), I >= 1)) {
        l();
        return;
      }
      p = setTimeout(E, 60);
    })();
  }
  function y() {
    (clearTimeout(p), L.classList.remove("show"));
  }
  function l() {
    (clearTimeout(p),
      document.body.classList.contains("milan-mobile-menu-open") &&
        document.body.classList.remove("milan-mobile-menu-open"));
    var r = document.getElementById("milan-drawer-v81");
    if (
      (r && r.setAttribute("aria-hidden", "true"),
      setTimeout(function () {
        (typeof recoverMobileScroll == "function" && recoverMobileScroll(),
          o());
      }, 120),
      k)
    ) {
      var u = t("postTitle");
      u &&
        !u.value.trim() &&
        ((u.value = String(k.name || "My upload")
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .slice(0, 80)),
        u.dispatchEvent(new Event("input", { bubbles: !0 })));
    }
    var m = t("publishBtn");
    (m && m.click(), y());
  }
  function g(r) {
    if (!(!r || !r.length)) {
      var u = r[0],
        m = n(u);
      if (!m) {
        v("Composer ready nahi \u2014 pehle app me aao.");
        return;
      }
      if (!i(m, u)) {
        v("File set nahi ho payi, dobara try karo.");
        return;
      }
      ((k = u), o(), D(u));
    }
  }
  function v(r) {
    if (window.toast)
      try {
        window.toast(r);
        return;
      } catch {}
    console.log("[MILAN auto-upload]", r);
  }
  function x() {
    var r = document.createElement("style");
    ((r.textContent = d),
      document.head.appendChild(r),
      (b = document.createElement("div")),
      (b.className = "mau-ov"),
      (b.innerHTML =
        '<div class="mau-box"><div class="ic">\u{1F4E4}</div><h3>Drop to share on MILAN</h3><p>File yahin chhod do \u2014 automatically aapke post me lag jaayegi. Manually kuch select karne ki zaroorat nahi.</p><button class="mau-pick">Or choose a file</button></div>'),
      document.body.appendChild(b),
      (L = document.createElement("div")),
      (L.className = "mau-banner"),
      (L.innerHTML =
        '<div class="thumb fi">\u{1F4C4}</div><div class="m"><b>File</b><span class="sz">ready</span></div><button class="mau-post">Post now</button><button class="mau-x">Cancel</button><div class="mau-prog"></div>'),
      document.body.appendChild(L),
      (c = document.createElement("input")),
      (c.type = "file"),
      (c.accept = "image/*,video/*,audio/*,.pdf,.txt,.md,.csv"),
      (c.style.display = "none"),
      document.body.appendChild(c),
      c.addEventListener("change", function () {
        (c.files[0] && g(c.files), (c.value = ""));
      }),
      b.querySelector(".mau-pick").addEventListener("click", function (u) {
        (u.stopPropagation(), M(!1), (s = 0), c.click());
      }),
      b.addEventListener("click", function () {
        (M(!1), (s = 0));
      }),
      L.querySelector(".mau-post").addEventListener("click", l),
      L.querySelector(".mau-x").addEventListener("click", y),
      window.addEventListener("dragenter", function (u) {
        T(u) && (u.preventDefault(), s++, M(!0));
      }),
      window.addEventListener("dragover", function (u) {
        T(u) && u.preventDefault();
      }),
      window.addEventListener("dragleave", function (u) {
        T(u) && (s--, s <= 0 && ((s = 0), M(!1)));
      }),
      window.addEventListener("drop", function (u) {
        !u.dataTransfer ||
          !u.dataTransfer.files ||
          !u.dataTransfer.files.length ||
          (u.preventDefault(), (s = 0), M(!1), g(u.dataTransfer.files));
      }),
      window.addEventListener("paste", function (u) {
        for (
          var m = (u.clipboardData || {}).items || [], w = 0;
          w < m.length;
          w++
        )
          if (m[w].kind === "file") {
            var f = m[w].getAsFile();
            if (f) {
              g([f]);
              break;
            }
          }
      }));
  }
  function T(r) {
    var u = r.dataTransfer && r.dataTransfer.types;
    if (!u) return !1;
    for (var m = 0; m < u.length; m++) if (u[m] === "Files") return !0;
    return !1;
  }
  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", x)
    : x();
})(),
  (function () {
    "use strict";
    function e(l, g) {
      g = g || 2200;
      var v = document.getElementById("milan-toast");
      (v ||
        ((v = document.createElement("div")),
        (v.id = "milan-toast"),
        v.setAttribute("role", "status"),
        (v.style.cssText =
          "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0b1437;color:#fff;padding:12px 18px;border-radius:12px;font:14px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.4);z-index:99999;opacity:0;transition:.25s;max-width:90vw;text-align:center"),
        document.body.appendChild(v)),
        (v.textContent = l),
        requestAnimationFrame(function () {
          v.style.opacity = "1";
        }),
        clearTimeout(v._h),
        (v._h = setTimeout(function () {
          v.style.opacity = "0";
        }, g)));
    }
    ((window.milanToast = window.milanToast || e),
      (window.milanShare = async function (l, g) {
        if (
          ((l = l || location.href),
          (g = g || document.title || "MILAN"),
          navigator.share)
        )
          try {
            await navigator.share({ title: g, url: l });
            return;
          } catch (v) {
            if (v && v.name === "AbortError") return;
          }
        try {
          (await navigator.clipboard.writeText(l), e("Link copied"));
        } catch {
          e("Couldn't copy link");
        }
      }),
      (window.milanCopy = async function (l) {
        try {
          return (await navigator.clipboard.writeText(l), e("Copied"), !0);
        } catch {
          return (e("Couldn't copy"), !1);
        }
      }));
    var t = location.pathname.replace(/\/index\.html$/, "/"),
      a = t === "/" || /index\.html$/.test(location.pathname),
      n = /\/app(\.html)?$/.test(location.pathname),
      i = /\/music(\.html)?$/.test(location.pathname),
      o =
        n ||
        i ||
        /\/(settings|admin-users|reset-password|verify-email|launch)/.test(
          location.pathname,
        );
    function d(l) {
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", l)
        : l();
    }
    d(function () {
      var l = !!document.querySelector(".login-card");
      (L(),
        l || c(),
        !o && !l && s(),
        (a || n) && !l && p(),
        i && k(),
        M(),
        D(),
        y(),
        b());
    });
    function b() {
      document.addEventListener("click", function (l) {
        const g = l.target.closest && l.target.closest("a");
        if (!g) return;
        const v = g.getAttribute("href") || "";
        let x;
        try {
          x = new URL(v, location.href);
        } catch {
          return;
        }
        if (x.origin !== location.origin || !/^\/app\/?$/.test(x.pathname))
          return;
        let T = "";
        try {
          T =
            localStorage.getItem("milan_token") ||
            localStorage.getItem("milan_token") ||
            "";
        } catch {}
        (l.preventDefault(),
          window.location.assign(
            T ? "/app.html?entry=" + Date.now() : "/index.html",
          ));
      });
    }
    function L() {
      document.addEventListener("click", function (l) {
        var g = l.target.closest && l.target.closest('a[href="#"], a[href=""]');
        if (g) {
          l.preventDefault();
          var v =
            g.getAttribute("onclick") ||
            g.dataset.action ||
            g.id ||
            g.getAttribute("href").length > 1;
          if (!v) {
            var x = (g.textContent || g.getAttribute("aria-label") || "This")
              .trim()
              .slice(0, 40);
            e(x + " \u2014 coming soon");
          }
        }
      });
    }
    function c() {
      var l = document.createElement("button");
      ((l.id = "milan-fab-top"),
        (l.type = "button"),
        l.setAttribute("aria-label", "Scroll to top"),
        (l.innerHTML = "\u2191"),
        document.body.appendChild(l),
        l.addEventListener("click", function () {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }));
      var g = !1;
      window.addEventListener(
        "scroll",
        function () {
          g ||
            ((g = !0),
            requestAnimationFrame(function () {
              (l.classList.toggle("show", window.scrollY > 600), (g = !1));
            }));
        },
        { passive: !0 },
      );
    }
    function s() {
      if (!document.getElementById("milan-footer-nav")) {
        var l = [
            ["/", "Home"],
            ["/app", "App"],
            ["/music", "Music"],
            ["/about", "About"],
            ["/privacy", "Privacy"],
            ["/terms", "Terms"],
            ["/keywords", "Topics"],
          ],
          g = document.createElement("nav");
        ((g.id = "milan-footer-nav"),
          g.setAttribute("aria-label", "Footer"),
          (g.innerHTML =
            l
              .map(function (v) {
                return '<a href="' + v[0] + '">' + v[1] + "</a>";
              })
              .join("\xB7") +
            '<span class="mfn-copy">\xA9 ' +
            new Date().getFullYear() +
            " MILAN \xB7 Your data, your network \u2014 built on Web5.</span>"),
          document.body.appendChild(g));
      }
    }
    function p() {
      if (
        localStorage.getItem("milan_music_banner_dismissed") !== "1" &&
        !document.getElementById("milan-music-banner")
      ) {
        var l = document.createElement("div");
        ((l.id = "milan-music-banner"),
          (l.innerHTML =
            '<button class="mmb-close" type="button" aria-label="Dismiss">\xD7</button>'),
          document.body.insertBefore(l, document.body.firstChild),
          l.querySelector(".mmb-close").addEventListener("click", function () {
            l.remove();
            try {
              localStorage.setItem("milan_music_banner_dismissed", "1");
            } catch {}
          }));
      }
    }
    function k() {
      if (!document.querySelector(".milan-backfeed")) {
        var l = document.createElement("a");
        ((l.className = "milan-backfeed"),
          (l.href = "/app"),
          (l.innerHTML = "\u2190 Back to Feed"),
          (l.style.cssText = "position:fixed;left:14px;top:14px;z-index:60"),
          document.body.appendChild(l));
      }
    }
    function M() {
      "serviceWorker" in navigator &&
        window.addEventListener("load", function () {
          navigator.serviceWorker.register("/sw.js").catch(function () {});
        });
    }
    function D() {
      if (
        /^\/(?:verify-email|reset-password)(?:\.html)?\/?$/.test(
          window.location.pathname,
        )
      )
        return;
      var l = null;
      function g() {
        return (
          window.matchMedia("(display-mode: standalone)").matches ||
          window.matchMedia("(display-mode: fullscreen)").matches ||
          window.matchMedia("(display-mode: minimal-ui)").matches ||
          window.navigator.standalone === !0
        );
      }
      function v() {
        return (
          /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
          window.matchMedia("(pointer:coarse)").matches
        );
      }
      function x() {
        return (
          /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        );
      }
      function T() {
        var f = document.getElementById("milan-install-btn");
        if (f) return f;
        ((f = document.createElement("div")),
          (f.id = "milan-install-btn"),
          f.setAttribute("role", "dialog"),
          f.setAttribute("aria-label", "Install MILAN"),
          (f.style.cssText =
            "position:fixed !important;left:50% !important;right:auto !important;top:max(12px,env(safe-area-inset-top)) !important;bottom:auto !important;z-index:99998 !important;display:none;width:calc(100% - 24px) !important;max-width:430px !important;box-sizing:border-box !important;padding:14px !important;margin:0 !important;border:1px solid rgba(91,120,255,.30) !important;border-radius:20px !important;background:linear-gradient(145deg,rgba(5,14,43,.98),rgba(15,27,63,.98)) !important;color:#fff !important;box-shadow:0 18px 45px rgba(0,0,0,.38),0 0 0 1px rgba(124,58,237,.08) !important;backdrop-filter:blur(20px) !important;-webkit-backdrop-filter:blur(20px) !important;transform:translate(-50%,-140%) !important;opacity:0 !important;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .32s ease !important;"),
          (f.innerHTML =
            '<div style="display:flex;align-items:center;gap:12px;"><div style="width:42px;height:42px;flex:0 0 42px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#245dff,#7c3aed);box-shadow:0 7px 20px rgba(36,93,255,.28);font-size:21px;">\u2726</div><div style="min-width:0;flex:1;"><div style="font-size:15px;font-weight:900;line-height:1.2;">Install MILAN</div><div style="margin-top:4px;font-size:12px;font-weight:500;line-height:1.35;color:rgba(255,255,255,.68);">A faster, smoother app-like experience.</div></div><button id="milan-install-action" type="button" style="border:0;border-radius:12px;padding:10px 13px;white-space:nowrap;background:linear-gradient(135deg,#245dff,#7c3aed);color:#fff;font-size:13px;font-weight:900;cursor:pointer;box-shadow:0 7px 18px rgba(36,93,255,.24);">Install</button></div><button id="milan-install-dismiss" type="button" style="display:block;width:100%;margin-top:9px;padding:4px;border:0;background:transparent;color:rgba(255,255,255,.48);font-size:11px;font-weight:700;cursor:pointer;">Not now</button>'));
        var S = f.querySelector("#milan-install-action"),
          E = f.querySelector("#milan-install-dismiss");
        return (
          (S.onclick = async function () {
            if (l) {
              var I = l;
              l = null;
              try {
                (I.prompt(), await I.userChoice);
              } catch {}
              r();
              return;
            }
            if (x()) {
              e("Tap Share \u2197 \u2192 Add to Home Screen");
              return;
            }
            e("Install is preparing\u2026 tap Install again in a moment.");
          }),
          (E.onclick = function () {
            r();
          }),
          document.body.appendChild(f),
          f
        );
      }
      function r() {
        var f = document.getElementById("milan-install-btn");
        f &&
          ((f.style.transform = "translate(-50%,-140%)"),
          (f.style.opacity = "0"),
          setTimeout(function () {
            f.style.opacity === "0" && (f.style.display = "none");
          }, 320));
      }
      function u() {
        if (!document.getElementById("milan-pwa-install-v2")) {
          if (!v() || g()) {
            r();
            return;
          }
          var f = T();
          ((f.style.display = "block"),
            (f.style.transform = "translate(-50%,-140%)"),
            (f.style.opacity = "0"),
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                f.style.display !== "none" &&
                  ((f.style.transform = "translate(-50%,0)"),
                  (f.style.opacity = "1"));
              });
            }));
        }
      }
      function m() {
        var f = T(),
          S = f.querySelector("#milan-install-action");
        (S &&
          ((S.textContent = "How"),
          (S.onclick = function () {
            e("Tap Share \u2197 \u2192 Add to Home Screen");
          })),
          u());
      }
      (window.addEventListener("beforeinstallprompt", function (f) {
        if (!(document.getElementById("milan-pwa-install-v2") || !v() || g())) {
          (f.preventDefault(), (l = f));
          var S = T(),
            E = S.querySelector("#milan-install-action");
          (E &&
            ((E.textContent = "Install"),
            (E.onclick = async function () {
              if (l) {
                var I = l;
                l = null;
                try {
                  (I.prompt(), await I.userChoice);
                } catch {}
                r();
              }
            })),
            u());
        }
      }),
        window.addEventListener("appinstalled", function () {
          ((l = null),
            r(),
            typeof e == "function" && e("MILAN installed \u{1F389}"));
        }));
      function w() {
        if (!document.getElementById("milan-pwa-install-v2")) {
          if (!v() || g()) {
            r();
            return;
          }
          x() ? m() : u();
        }
      }
      (document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", w, { once: !0 })
        : w(),
        window.addEventListener("pageshow", w));
    }
    function y() {
      document.addEventListener("keydown", function (l) {
        if (l.key === "Escape") {
          [
            "closeModal",
            "closeAIModal",
            "closeAiModal",
            "closeComposer",
          ].forEach(function (v) {
            if (typeof window[v] == "function")
              try {
                window[v]();
              } catch {}
          });
          var g = document.getElementById("milan-music-banner");
        }
      });
    }
  })());
/*!
 * MILAN — Creative Mode 🎨
 * One-click full-UI theme switcher. 12 hand-tuned themes.
 * Pure frontend, zero dependencies. Persists in localStorage.
 * Works on the login page (index.html) and the app (app.html).
 */ ((function () {
  "use strict";
  if (window.__milanCreativeMode) return;
  window.__milanCreativeMode = !0;
  var e = "milan_creative_theme",
    t = [
      {
        id: "krishna",
        name: "Krishna Night",
        emoji: "\u{1FA88}",
        light: !1,
        bg: "radial-gradient(ellipse at 20% 0,rgba(20,100,184,.30),transparent 50%),radial-gradient(ellipse at 80% 10%,rgba(217,70,239,.22),transparent 42%),radial-gradient(ellipse at 50% 100%,rgba(245,158,11,.12),transparent 55%),#050e2b",
        surface: "#0a1a3e",
        surface2: "#0d2150",
        text: "#f0e6ff",
        muted: "#8ba4d4",
        line: "rgba(245,158,11,.18)",
        brand: "#f59e0b",
        brand2: "#d946ef",
        btn: "#030920",
        input: "rgba(5,14,43,.85)",
      },
      {
        id: "aurora",
        name: "Aurora",
        emoji: "\u{1F30C}",
        light: !1,
        bg: "radial-gradient(ellipse at 15% 0,rgba(34,211,238,.25),transparent 45%),radial-gradient(ellipse at 85% 15%,rgba(168,85,247,.25),transparent 45%),radial-gradient(ellipse at 50% 100%,rgba(16,185,129,.18),transparent 55%),#040a16",
        surface: "#0a1626",
        surface2: "#0e1f33",
        text: "#e6f7ff",
        muted: "#7fa6c4",
        line: "rgba(34,211,238,.18)",
        brand: "#22d3ee",
        brand2: "#a855f7",
        btn: "#02121a",
        input: "rgba(4,12,22,.85)",
      },
      {
        id: "sunset",
        name: "Sunset",
        emoji: "\u{1F307}",
        light: !1,
        bg: "radial-gradient(ellipse at 20% 0,rgba(251,146,60,.30),transparent 45%),radial-gradient(ellipse at 80% 20%,rgba(244,63,94,.26),transparent 45%),radial-gradient(ellipse at 50% 100%,rgba(168,85,247,.16),transparent 55%),#1a0e1a",
        surface: "#241320",
        surface2: "#2e1828",
        text: "#ffeede",
        muted: "#c79bae",
        line: "rgba(251,146,60,.20)",
        brand: "#fb923c",
        brand2: "#f43f5e",
        btn: "#1a0a12",
        input: "rgba(26,14,26,.85)",
      },
      {
        id: "cyber",
        name: "Cyberpunk",
        emoji: "\u{1F916}",
        light: !1,
        bg: "radial-gradient(ellipse at 10% 0,rgba(255,43,214,.22),transparent 42%),radial-gradient(ellipse at 90% 10%,rgba(0,229,255,.22),transparent 42%),radial-gradient(ellipse at 50% 100%,rgba(124,58,237,.16),transparent 55%),#07070d",
        surface: "#0f0f1a",
        surface2: "#15152a",
        text: "#eafcff",
        muted: "#7d7da8",
        line: "rgba(255,43,214,.22)",
        brand: "#ff2bd6",
        brand2: "#00e5ff",
        btn: "#07070d",
        input: "rgba(7,7,13,.9)",
      },
      {
        id: "forest",
        name: "Forest",
        emoji: "\u{1F332}",
        light: !1,
        bg: "radial-gradient(ellipse at 18% 0,rgba(52,211,153,.24),transparent 45%),radial-gradient(ellipse at 82% 12%,rgba(163,230,53,.18),transparent 45%),#06140e",
        surface: "#0a1d14",
        surface2: "#0e261a",
        text: "#e7fff2",
        muted: "#80b59c",
        line: "rgba(52,211,153,.18)",
        brand: "#34d399",
        brand2: "#a3e635",
        btn: "#04130c",
        input: "rgba(6,20,14,.85)",
      },
      {
        id: "royal",
        name: "Royal Purple",
        emoji: "\u{1F451}",
        light: !1,
        bg: "radial-gradient(ellipse at 20% 0,rgba(167,139,250,.28),transparent 45%),radial-gradient(ellipse at 80% 15%,rgba(240,171,252,.22),transparent 45%),#120a26",
        surface: "#1b1136",
        surface2: "#231546",
        text: "#f3ebff",
        muted: "#a896cf",
        line: "rgba(167,139,250,.22)",
        brand: "#a78bfa",
        brand2: "#f0abfc",
        btn: "#0e0820",
        input: "rgba(18,10,38,.85)",
      },
      {
        id: "ocean",
        name: "Ocean",
        emoji: "\u{1F30A}",
        light: !1,
        bg: "radial-gradient(ellipse at 15% 0,rgba(56,189,248,.26),transparent 46%),radial-gradient(ellipse at 85% 12%,rgba(45,212,191,.20),transparent 46%),#05182e",
        surface: "#0a2138",
        surface2: "#0e2a47",
        text: "#e3f6ff",
        muted: "#7eaecb",
        line: "rgba(56,189,248,.20)",
        brand: "#38bdf8",
        brand2: "#2dd4bf",
        btn: "#03101f",
        input: "rgba(5,24,46,.85)",
      },
      {
        id: "mono",
        name: "Midnight AMOLED",
        emoji: "\u{1F5A4}",
        light: !1,
        bg: "#000000",
        surface: "#0b0b0b",
        surface2: "#141414",
        text: "#f5f5f5",
        muted: "#8a8a8a",
        line: "rgba(255,255,255,.12)",
        brand: "#ffffff",
        brand2: "#9ca3af",
        btn: "#000000",
        input: "#0d0d0d",
      },
      {
        id: "rosegold",
        name: "Rose Gold",
        emoji: "\u{1F339}",
        light: !0,
        bg: "radial-gradient(ellipse at 20% 0,rgba(232,180,184,.40),transparent 50%),radial-gradient(ellipse at 80% 10%,rgba(201,162,39,.18),transparent 45%),#fff7f4",
        surface: "#ffffff",
        surface2: "#fdeee9",
        text: "#4a3438",
        muted: "#9c8388",
        line: "rgba(201,162,39,.28)",
        brand: "#e08a90",
        brand2: "#c9a227",
        btn: "#ffffff",
        input: "#fff7f4",
      },
      {
        id: "sakura",
        name: "Sakura",
        emoji: "\u{1F338}",
        light: !0,
        bg: "radial-gradient(ellipse at 18% 0,rgba(249,168,212,.40),transparent 50%),radial-gradient(ellipse at 82% 12%,rgba(251,113,133,.20),transparent 45%),#fff2f7",
        surface: "#ffffff",
        surface2: "#ffe9f1",
        text: "#4a2c3a",
        muted: "#a6788a",
        line: "rgba(251,113,133,.28)",
        brand: "#f472b6",
        brand2: "#fb7185",
        btn: "#ffffff",
        input: "#fff2f7",
      },
      {
        id: "emerald",
        name: "Emerald",
        emoji: "\u{1F49A}",
        light: !1,
        bg: "radial-gradient(ellipse at 20% 0,rgba(16,185,129,.25),transparent 48%),radial-gradient(ellipse at 80% 15%,rgba(34,197,94,.20),transparent 45%),#06120d",
        surface: "#0a1c13",
        surface2: "#0f291c",
        text: "#ecfff4",
        muted: "#86b89d",
        line: "rgba(16,185,129,.20)",
        brand: "#10b981",
        brand2: "#22c55e",
        btn: "#03100a",
        input: "rgba(6,18,13,.88)",
      },
      {
        id: "ice",
        name: "Ice",
        emoji: "\u{1F9CA}",
        light: !0,
        bg: "radial-gradient(ellipse at 20% 0,rgba(125,211,252,.38),transparent 48%),radial-gradient(ellipse at 80% 12%,rgba(167,243,208,.28),transparent 45%),#f2fbff",
        surface: "#ffffff",
        surface2: "#eaf8ff",
        text: "#17324d",
        muted: "#6b879f",
        line: "rgba(14,165,233,.22)",
        brand: "#0ea5e9",
        brand2: "#14b8a6",
        btn: "#ffffff",
        input: "#f2fbff",
      },
      {
        id: "obsidian",
        name: "Obsidian Gold",
        emoji: "\u{1F701}",
        light: !1,
        bg: "radial-gradient(ellipse at 18% 0,rgba(245,158,11,.20),transparent 46%),radial-gradient(ellipse at 82% 10%,rgba(251,191,36,.12),transparent 45%),#080808",
        surface: "#101010",
        surface2: "#191919",
        text: "#fff8e7",
        muted: "#a89b7e",
        line: "rgba(245,158,11,.20)",
        brand: "#f59e0b",
        brand2: "#facc15",
        btn: "#090909",
        input: "rgba(8,8,8,.90)",
      },
    ];
  function a(l) {
    for (var g = 0; g < t.length; g++) if (t[g].id === l) return t[g];
    return null;
  }
  function n(l) {
    var g = "linear-gradient(135deg," + l.brand + "," + l.brand2 + ")",
      v = 'html[data-mcm="' + l.id + '"]';
    return [
      v +
        "," +
        v +
        " body{background:" +
        l.bg +
        " !important;color:" +
        l.text +
        " !important;background-attachment:fixed !important;}",
      v +
        "{--bg:" +
        l.bg +
        ";--card:" +
        l.surface +
        ";--card2:" +
        l.surface2 +
        ";--text:" +
        l.text +
        ";--muted:" +
        l.muted +
        ";--line:" +
        l.line +
        ";--brand:" +
        l.brand +
        ";--brand2:" +
        l.brand2 +
        ";}",
      v +
        " .topbar{background:" +
        l.surface +
        "ee !important;border-bottom:1px solid " +
        l.line +
        " !important;}",
      v +
        " .card," +
        v +
        " .post," +
        v +
        " .person," +
        v +
        " .composer," +
        v +
        " .modal," +
        v +
        " .bubble," +
        v +
        " .stat," +
        v +
        " .authBox," +
        v +
        " .login-card," +
        v +
        " .hero-panel," +
        v +
        " .heroCard," +
        v +
        " .milan-container{background:" +
        l.surface +
        " !important;border-color:" +
        l.line +
        " !important;color:" +
        l.text +
        " !important;}",
      v +
        " .brand h1," +
        v +
        " .heroTitle," +
        v +
        " .logo-center h2," +
        v +
        " .hero-title{background:" +
        g +
        " !important;-webkit-background-clip:text !important;background-clip:text !important;color:transparent !important;}",
      v +
        " .tag," +
        v +
        " .muted," +
        v +
        " .mini," +
        v +
        " .card-header p{color:" +
        l.muted +
        " !important;}",
      v +
        " button:not(.ghost):not(.soft):not(.mcm-btn):not(.tab):not(.mcm-card):not(.mcm-x):not(.mcm-surprise):not(.mcm-reset)," +
        v +
        " .login-button," +
        v +
        " #loginBtn," +
        v +
        " #registerBtn{background:" +
        g +
        " !important;color:" +
        l.btn +
        " !important;border:0 !important;box-shadow:0 6px 20px " +
        l.brand +
        "44 !important;}",
      v +
        " button.ghost{background:transparent !important;color:" +
        l.brand +
        " !important;border:1px solid " +
        l.line +
        " !important;}",
      v +
        " input," +
        v +
        " textarea," +
        v +
        " select," +
        v +
        " .input-field{background:" +
        l.input +
        " !important;border:1px solid " +
        l.line +
        " !important;color:" +
        l.text +
        " !important;}",
      v +
        " input::placeholder," +
        v +
        " textarea::placeholder{color:" +
        l.muted +
        "aa !important;}",
      v +
        " .tab.active," +
        v +
        " .pill.on," +
        v +
        " .health," +
        v +
        " .heroBadge{background:" +
        l.brand +
        "22 !important;color:" +
        l.brand +
        " !important;}",
      v +
        " .avatar," +
        v +
        " .privacyMeter span," +
        v +
        " .privacyMeter i{background:" +
        g +
        " !important;}",
      v + " a{color:" + l.brand + ";}",
    ].join(`
`);
  }
  var i = [
    ".mcm-fab{position:fixed;right:18px;bottom:84px;z-index:99998;width:48px;height:48px;border-radius:50%;border:0;cursor:pointer;font-size:21px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f59e0b,#d946ef);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.15) inset;transition:transform .2s, box-shadow .2s;}",
    ".mcm-fab:hover{transform:scale(1.08) rotate(8deg);box-shadow:0 14px 40px rgba(217,70,239,.5);}",
    ".mcm-fab:active{transform:scale(.95);}",
    "@media(max-width:780px){.mcm-fab{bottom:134px;right:14px;width:44px;height:44px;font-size:19px;}.mcm-toast{bottom:188px;}}",
    ".mcm-overlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);backdrop-filter:blur(6px);display:none;align-items:flex-end;justify-content:center;}",
    ".mcm-overlay.open{display:flex;animation:mcmFade .2s ease;}",
    "@keyframes mcmFade{from{opacity:0}to{opacity:1}}",
    ".mcm-sheet{width:100%;max-width:680px;max-height:86vh;overflow:auto;background:#0c1326;border:1px solid rgba(255,255,255,.12);border-radius:24px 24px 0 0;padding:20px 20px 28px;box-shadow:0 -20px 60px rgba(0,0,0,.5);animation:mcmUp .28s cubic-bezier(.16,.84,.44,1);}",
    "@media(min-width:700px){.mcm-overlay{align-items:center;}.mcm-sheet{border-radius:24px;}}",
    "@keyframes mcmUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}",
    ".mcm-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;}",
    ".mcm-title{font:800 19px/1.2 Inter,system-ui,sans-serif;color:#fff;letter-spacing:.01em;}",
    ".mcm-sub{font:500 12.5px/1.5 Inter,system-ui,sans-serif;color:#93a0c0;margin:2px 0 16px;}",
    ".mcm-x{background:rgba(255,255,255,.08);border:0;color:#cdd6ee;width:34px;height:34px;border-radius:50%;font-size:18px;cursor:pointer;}",
    ".mcm-x:hover{background:rgba(255,255,255,.16);}",
    ".mcm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;}",
    ".mcm-card{position:relative;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:0;overflow:hidden;cursor:pointer;background:#0c1326;transition:transform .15s, border-color .15s, box-shadow .15s;text-align:left;}",
    ".mcm-card:hover{transform:translateY(-3px);border-color:rgba(255,255,255,.3);box-shadow:0 10px 26px rgba(0,0,0,.4);}",
    ".mcm-card.active{border-color:#fff;box-shadow:0 0 0 2px #fff inset;}",
    ".mcm-swatch{height:74px;display:flex;align-items:center;justify-content:center;font-size:26px;position:relative;}",
    ".mcm-dots{position:absolute;bottom:8px;left:10px;display:flex;gap:5px;}",
    ".mcm-dot{width:12px;height:12px;border-radius:50%;box-shadow:0 0 0 1px rgba(255,255,255,.25);}",
    ".mcm-meta{padding:9px 11px 11px;}",
    ".mcm-name{font:700 13px/1.2 Inter,system-ui,sans-serif;color:#fff;}",
    ".mcm-tagline{font:500 11px/1.3 Inter,system-ui,sans-serif;color:#8c99ba;margin-top:2px;}",
    ".mcm-check{position:absolute;top:8px;right:8px;width:22px;height:22px;border-radius:50%;background:#fff;color:#111;font-size:14px;display:none;align-items:center;justify-content:center;font-weight:900;}",
    ".mcm-card.active .mcm-check{display:flex;}",
    ".mcm-actions{display:flex;gap:10px;margin-top:16px;}",
    ".mcm-btn{flex:1;border:0;border-radius:13px;padding:12px;font:700 13.5px Inter,system-ui,sans-serif;cursor:pointer;}",
    ".mcm-surprise{background:linear-gradient(135deg,#f59e0b,#d946ef);color:#fff;}",
    ".mcm-reset{background:rgba(255,255,255,.08);color:#cdd6ee;}",
    ".mcm-toast{position:fixed;left:50%;bottom:88px;transform:translateX(-50%) translateY(20px);z-index:100000;background:#0c1326;color:#fff;border:1px solid rgba(255,255,255,.16);padding:11px 20px;border-radius:999px;font:600 13px Inter,system-ui,sans-serif;opacity:0;transition:opacity .25s, transform .25s;pointer-events:none;box-shadow:0 10px 30px rgba(0,0,0,.4);}",
    ".mcm-toast.show{opacity:1;transform:translateX(-50%) translateY(0);}",
    "html.mcm-anim,html.mcm-anim body,html.mcm-anim .card,html.mcm-anim .topbar,html.mcm-anim .post,html.mcm-anim button,html.mcm-anim input{transition:background .45s ease,color .45s ease,border-color .45s ease !important;}",
  ].join(`
`);
  function o(l, g) {
    var v = a(l);
    if (v) {
      (document.documentElement.classList.add("mcm-anim"),
        document.documentElement.setAttribute("data-mcm", l));
      try {
        localStorage.setItem(e, l);
      } catch {}
      try {
        var x = document.querySelector('meta[name="theme-color"]');
        x &&
          x.setAttribute(
            "content",
            v.light ? "#fff2f7" : v.surface || "#050e2b",
          );
      } catch {}
      (d(),
        g && c(v.emoji + "  " + v.name),
        setTimeout(function () {
          document.documentElement.classList.remove("mcm-anim");
        }, 500));
    }
  }
  function d() {
    for (
      var l = document.documentElement.getAttribute("data-mcm"),
        g = document.querySelectorAll(".mcm-card"),
        v = 0;
      v < g.length;
      v++
    )
      g[v].classList.toggle("active", g[v].getAttribute("data-id") === l);
  }
  var b, L;
  function c(l) {
    (b ||
      ((b = document.createElement("div")),
      (b.className = "mcm-toast"),
      document.body.appendChild(b)),
      (b.textContent = l),
      b.classList.add("show"),
      clearTimeout(L),
      (L = setTimeout(function () {
        b.classList.remove("show");
      }, 1600)));
  }
  function s() {
    var l = document.createElement("div");
    l.className = "mcm-overlay";
    var g = t
      .map(function (x) {
        return (
          '<button class="mcm-card" data-id="' +
          x.id +
          '"><div class="mcm-check">\u2713</div><div class="mcm-swatch" style="background:' +
          x.bg +
          '">' +
          x.emoji +
          '<div class="mcm-dots"><span class="mcm-dot" style="background:' +
          x.brand +
          '"></span><span class="mcm-dot" style="background:' +
          x.brand2 +
          '"></span><span class="mcm-dot" style="background:' +
          x.surface +
          '"></span></div></div><div class="mcm-meta"><div class="mcm-name">' +
          x.name +
          '</div><div class="mcm-tagline">' +
          (x.light ? "Light" : "Dark") +
          " theme</div></div></button>"
        );
      })
      .join("");
    ((l.innerHTML =
      '<div class="mcm-sheet" role="dialog" aria-label="Creative Mode themes"><div class="mcm-head"><div style="display:flex;align-items:center;gap:9px"><img src="/assets/icon-192.png" alt="MILAN" style="height:26px;width:26px;border-radius:8px"><div class="mcm-title">Creative Mode</div></div><button class="mcm-x" aria-label="Close">\u2715</button></div><div class="mcm-sub">Customize the entire look your way \u2014 change it with one click. ' +
      t.length +
      ' themes.</div><div class="mcm-grid">' +
      g +
      '</div><div class="mcm-actions"><button class="mcm-btn mcm-surprise">\u{1F3B2} Surprise me</button><button class="mcm-btn mcm-reset">\u21BA Default</button></div></div>'),
      document.body.appendChild(l));
    function v() {
      l.classList.remove("open");
    }
    return (
      l.addEventListener("click", function (x) {
        x.target === l && v();
      }),
      l.querySelector(".mcm-x").addEventListener("click", v),
      l.querySelectorAll(".mcm-card").forEach(function (x) {
        x.addEventListener("click", function () {
          o(x.getAttribute("data-id"), !0);
        });
      }),
      l.querySelector(".mcm-surprise").addEventListener("click", function () {
        var x = document.documentElement.getAttribute("data-mcm"),
          T;
        do T = t[Math.floor(Math.random() * t.length)];
        while (t.length > 1 && T.id === x);
        o(T.id, !0);
      }),
      l.querySelector(".mcm-reset").addEventListener("click", function () {
        o("mono", !0);
      }),
      l
    );
  }
  function p() {
    var l =
        i +
        `
` +
        t.map(n).join(`
`),
      g = document.createElement("style");
    ((g.id = "mcm-styles"), (g.textContent = l), document.head.appendChild(g));
  }
  function k() {
    p();
    var l = document.createElement("button");
    ((l.className = "mcm-fab"),
      (l.title = "Creative Mode \u2014 change the whole look"),
      (l.innerHTML = "\u{1F3A8}"),
      (l.style.position = "fixed"),
      (l.style.right = "22px"),
      (l.style.bottom = "22px"),
      (l.style.zIndex = "2147483000"),
      (l.style.display = "grid"),
      (l.style.placeItems = "center"),
      (l.style.visibility = "visible"),
      (l.style.opacity = "1"),
      (l.style.pointerEvents = "auto"),
      document.body.appendChild(l));
    var g = s(),
      v = document.querySelector('.icon-btn[title="Theme"]');
    (v
      ? ((v.title = "Creative Mode"),
        v.setAttribute("aria-label", "Creative Mode"),
        v.setAttribute("type", "button"),
        v.addEventListener("click", function () {
          (g.classList.add("open"), d());
        }))
      : l.addEventListener("click", function () {
          (g.classList.add("open"), d());
        }),
      document.addEventListener("keydown", function (x) {
        x.shiftKey &&
          (x.key === "T" || x.key === "t") &&
          !/input|textarea|select/i.test(x.target.tagName || "") &&
          (x.preventDefault(), g.classList.toggle("open"), d());
      }),
      d());
  }
  try {
    var M = localStorage.getItem(e);
    M && a(M) && document.documentElement.setAttribute("data-mcm", M);
  } catch {}
  var D = !1;
  function y() {
    D || ((D = !0), k());
  }
  (document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", y, { once: !0 })
    : y(),
    window.addEventListener("milan:app-ready", y, { once: !0 }));
})(),
  (function () {
    "use strict";
    if (!/\/app(\.html)?$/.test(location.pathname)) return;
    function e(t) {
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", t)
        : t();
    }
    e(function () {
      var t = document.querySelector(".composer");
      if (!t) return;
      var a = document.getElementById("postText");
      function n() {
        t.classList.add("composer-expanded");
      }
      (a && a.addEventListener("focus", n),
        t.addEventListener("click", function (i) {
          t.classList.contains("composer-expanded") || (n(), a && a.focus());
        }));
    });
  })(),
  (function () {
    "use strict";
    var e = "milan_geo_city",
      t = null;
    function a() {
      return (window.MILAN_INDIA_CITIES || []).map(function (s) {
        var p = s.lastIndexOf("|");
        return { city: s.slice(0, p), state: s.slice(p + 1) };
      });
    }
    function n() {
      try {
        return JSON.parse(localStorage.getItem(e) || "null");
      } catch {
        return null;
      }
    }
    function i(s) {
      try {
        localStorage.setItem(e, JSON.stringify(s));
      } catch {}
    }
    function o(s) {
      return String(s).replace(/[&<>"']/g, function (p) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[p];
      });
    }
    function d(s) {
      var p = document.getElementById("milan-geo-badge");
      if (p)
        if (s && s.city) {
          p.innerHTML =
            "\u{1F4CD} MILAN is live in <strong>" +
            o(s.city) +
            (s.state ? ", " + o(s.state) : "") +
            '</strong> \u2014 and every other city in India. <button type="button" id="milan-geo-change" class="milan-geo-link">Change</button>';
          var k = document.getElementById("milan-geo-change");
          k &&
            k.addEventListener("click", function () {
              var M = document.getElementById("milan-geo-search");
              M &&
                (M.focus(),
                M.scrollIntoView({ behavior: "smooth", block: "center" }));
            });
        } else
          p.innerHTML =
            "\u{1F4CD} MILAN works in <strong>every city & town in India</strong> \u2014 from metros to villages. Find yours below.";
    }
    function b() {
      navigator.geolocation &&
        navigator.geolocation.getCurrentPosition(
          function (s) {
            var p =
              "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
              s.coords.latitude +
              "&longitude=" +
              s.coords.longitude +
              "&localityLanguage=en";
            fetch(p)
              .then(function (k) {
                return k.json();
              })
              .then(function (k) {
                var M = {
                  city: k.city || k.locality || "",
                  state: k.principalSubdivision || "",
                };
                M.city && (i(M), d(M));
              })
              .catch(function () {});
          },
          function () {},
          { timeout: 8e3, maximumAge: 36e5 },
        );
    }
    function L(s) {
      var p = document.getElementById("milan-geo-results");
      if (p) {
        if (((s = (s || "").trim().toLowerCase()), !s)) {
          p.innerHTML = "";
          return;
        }
        var k = a()
            .filter(function (y) {
              return (
                y.city.toLowerCase().indexOf(s) === 0 ||
                y.city.toLowerCase().indexOf(s) > -1
              );
            })
            .slice(0, 12),
          M = k
            .map(function (y) {
              return (
                '<button type="button" class="milan-geo-item" data-city="' +
                o(y.city) +
                '" data-state="' +
                o(y.state) +
                '">' +
                o(y.city) +
                " <span>" +
                o(y.state) +
                "</span></button>"
              );
            })
            .join(""),
          D = k.some(function (y) {
            return y.city.toLowerCase() === s;
          });
        (!D &&
          s.length > 2 &&
          (M +=
            '<button type="button" class="milan-geo-item" data-city="' +
            o(
              s.replace(/\b\w/g, function (y) {
                return y.toUpperCase();
              }),
            ) +
            '" data-state="">Use "' +
            o(s) +
            '" <span>your city</span></button>'),
          (p.innerHTML = M),
          Array.prototype.forEach.call(
            p.querySelectorAll(".milan-geo-item"),
            function (y) {
              y.addEventListener("click", function () {
                var l = {
                  city: y.getAttribute("data-city"),
                  state: y.getAttribute("data-state"),
                };
                (i(l), d(l), (p.innerHTML = ""));
                var g = document.getElementById("milan-geo-search");
                g && (g.value = "");
              });
            },
          ));
      }
    }
    function c() {
      if (((t = document.getElementById("milan-india")), !!t)) {
        var s = document.createElement("div");
        ((s.className = "milan-geo-ui"),
          (s.innerHTML =
            '<p id="milan-geo-badge" class="milan-geo-badge" aria-live="polite"></p><div class="milan-geo-controls"><input type="search" id="milan-geo-search" placeholder="Search your city\u2026 (e.g. Jaipur, Kochi, Guwahati)" aria-label="Search your city in India" autocomplete="off"><button type="button" id="milan-geo-detect" class="milan-geo-btn">\u{1F4CD} Auto-detect my city</button></div><div id="milan-geo-results" class="milan-geo-results" role="listbox" aria-label="City suggestions"></div>'));
        var p = document.getElementById("milan-india-enhance");
        ((p || t).appendChild(s), d(n()));
        var k = document.getElementById("milan-geo-search");
        if (k) {
          var M = null;
          k.addEventListener("input", function () {
            (clearTimeout(M),
              (M = setTimeout(function () {
                L(k.value);
              }, 120)));
          });
        }
        var D = document.getElementById("milan-geo-detect");
        D && D.addEventListener("click", b);
      }
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", c)
      : c();
  })(),
  (self.onmessage = function (e) {
    var t = e.data || {};
    try {
      t.type === "feedDiff"
        ? self.postMessage({
            id: t.id,
            changed: JSON.stringify(t.fresh) !== JSON.stringify(t.prev),
          })
        : t.type === "pack"
          ? self.postMessage({ id: t.id, json: JSON.stringify(t.value) })
          : self.postMessage({ id: t.id, error: "unknown op" });
    } catch (a) {
      self.postMessage({ id: t.id, error: String((a && a.message) || a) });
    }
  }),
  (self.onmessage = async function (e) {
    const {
      id: t,
      blob: a,
      maxDim: n = 512,
      quality: i = 0.82,
      mime: o = "image/jpeg",
    } = e.data || {};
    try {
      if (!a) throw new Error("No image provided");
      if (
        typeof createImageBitmap != "function" ||
        typeof OffscreenCanvas > "u"
      )
        throw new Error("OffscreenCanvas unsupported");
      const d = await createImageBitmap(a);
      let { width: b, height: L } = d;
      const c = Math.min(1, n / Math.max(b, L)),
        s = Math.max(1, Math.round(b * c)),
        p = Math.max(1, Math.round(L * c)),
        k = new OffscreenCanvas(s, p);
      (k.getContext("2d").drawImage(d, 0, 0, s, p), d.close && d.close());
      const D = await k.convertToBlob({ type: o, quality: i }),
        y = await D.arrayBuffer(),
        l = o + ";base64," + base64FromBuffer(y);
      self.postMessage({
        id: t,
        ok: !0,
        dataUrl: "data:" + l,
        width: s,
        height: p,
        bytes: D.size,
      });
    } catch (d) {
      self.postMessage({
        id: t,
        ok: !1,
        error: (d && d.message) || "compress failed",
      });
    }
  }));
function base64FromBuffer(e) {
  const t = new Uint8Array(e);
  let a = "";
  const n = 32768;
  for (let i = 0; i < t.length; i += n)
    a += String.fromCharCode.apply(null, t.subarray(i, i + n));
  return self.btoa(a);
}
window.MILAN_INDIA_CITIES = [
  "Mumbai|Maharashtra",
  "Delhi|Delhi",
  "Bengaluru|Karnataka",
  "Ahmedabad|Gujarat",
  "Hyderabad|Telangana",
  "Chennai|Tamil Nadu",
  "Kolkata|West Bengal",
  "Pune|Maharashtra",
  "Jaipur|Rajasthan",
  "Surat|Gujarat",
  "Lucknow|Uttar Pradesh",
  "Kanpur|Uttar Pradesh",
  "Nagpur|Maharashtra",
  "Patna|Bihar",
  "Indore|Madhya Pradesh",
  "Thane|Maharashtra",
  "Bhopal|Madhya Pradesh",
  "Visakhapatnam|Andhra Pradesh",
  "Vadodara|Gujarat",
  "Firozabad|Uttar Pradesh",
  "Ludhiana|Punjab",
  "Rajkot|Gujarat",
  "Agra|Uttar Pradesh",
  "Siliguri|West Bengal",
  "Nashik|Maharashtra",
  "Faridabad|Haryana",
  "Patiala|Punjab",
  "Meerut|Uttar Pradesh",
  "Kalyan-Dombivali|Maharashtra",
  "Vasai-Virar|Maharashtra",
  "Varanasi|Uttar Pradesh",
  "Srinagar|Jammu and Kashmir",
  "Dhanbad|Jharkhand",
  "Jodhpur|Rajasthan",
  "Amritsar|Punjab",
  "Raipur|Chhattisgarh",
  "Allahabad|Uttar Pradesh",
  "Coimbatore|Tamil Nadu",
  "Jabalpur|Madhya Pradesh",
  "Gwalior|Madhya Pradesh",
  "Vijayawada|Andhra Pradesh",
  "Madurai|Tamil Nadu",
  "Guwahati|Assam",
  "Chandigarh|Chandigarh",
  "Hubli-Dharwad|Karnataka",
  "Amroha|Uttar Pradesh",
  "Moradabad|Uttar Pradesh",
  "Gurgaon|Haryana",
  "Aligarh|Uttar Pradesh",
  "Solapur|Maharashtra",
  "Ranchi|Jharkhand",
  "Jalandhar|Punjab",
  "Tiruchirappalli|Tamil Nadu",
  "Bhubaneswar|Odisha",
  "Salem|Tamil Nadu",
  "Warangal|Telangana",
  "Mira-Bhayandar|Maharashtra",
  "Thiruvananthapuram|Kerala",
  "Bhiwandi|Maharashtra",
  "Saharanpur|Uttar Pradesh",
  "Guntur|Andhra Pradesh",
  "Amravati|Maharashtra",
  "Bikaner|Rajasthan",
  "Noida|Uttar Pradesh",
  "Jamshedpur|Jharkhand",
  "Bhilai Nagar|Chhattisgarh",
  "Cuttack|Odisha",
  "Kochi|Kerala",
  "Udaipur|Rajasthan",
  "Bhavnagar|Gujarat",
  "Dehradun|Uttarakhand",
  "Asansol|West Bengal",
  "Nanded-Waghala|Maharashtra",
  "Ajmer|Rajasthan",
  "Jamnagar|Gujarat",
  "Ujjain|Madhya Pradesh",
  "Sangli|Maharashtra",
  "Loni|Uttar Pradesh",
  "Jhansi|Uttar Pradesh",
  "Pondicherry|Puducherry",
  "Nellore|Andhra Pradesh",
  "Jammu|Jammu and Kashmir",
  "Belagavi|Karnataka",
  "Raurkela|Odisha",
  "Mangaluru|Karnataka",
  "Tirunelveli|Tamil Nadu",
  "Malegaon|Maharashtra",
  "Gaya|Bihar",
  "Tiruppur|Tamil Nadu",
  "Davanagere|Karnataka",
  "Kozhikode|Kerala",
  "Akola|Maharashtra",
  "Kurnool|Andhra Pradesh",
  "Bokaro Steel City|Jharkhand",
  "Rajahmundry|Andhra Pradesh",
  "Ballari|Karnataka",
  "Agartala|Tripura",
  "Bhagalpur|Bihar",
  "Latur|Maharashtra",
  "Dhule|Maharashtra",
  "Korba|Chhattisgarh",
  "Bhilwara|Rajasthan",
  "Brahmapur|Odisha",
  "Mysore|Karnataka",
  "Muzaffarpur|Bihar",
  "Ahmednagar|Maharashtra",
  "Kollam|Kerala",
  "Raghunathganj|West Bengal",
  "Bilaspur|Chhattisgarh",
  "Shahjahanpur|Uttar Pradesh",
  "Thrissur|Kerala",
  "Alwar|Rajasthan",
  "Kakinada|Andhra Pradesh",
  "Nizamabad|Telangana",
  "Sagar|Madhya Pradesh",
  "Tumkur|Karnataka",
  "Hisar|Haryana",
  "Rohtak|Haryana",
  "Panipat|Haryana",
  "Darbhanga|Bihar",
  "Kharagpur|West Bengal",
  "Aizawl|Mizoram",
  "Ichalkaranji|Maharashtra",
  "Tirupati|Andhra Pradesh",
  "Karnal|Haryana",
  "Bathinda|Punjab",
  "Rampur|Uttar Pradesh",
  "Shivamogga|Karnataka",
  "Ratlam|Madhya Pradesh",
  "Modinagar|Uttar Pradesh",
  "Durg|Chhattisgarh",
  "Shillong|Meghalaya",
  "Imphal|Manipur",
  "Hapur|Uttar Pradesh",
  "Ranipet|Tamil Nadu",
  "Anantapur|Andhra Pradesh",
  "Arrah|Bihar",
  "Karimnagar|Telangana",
  "Parbhani|Maharashtra",
  "Etawah|Uttar Pradesh",
  "Bharatpur|Rajasthan",
  "Begusarai|Bihar",
  "New Delhi|Delhi",
  "Chhapra|Bihar",
  "Kadapa|Andhra Pradesh",
  "Ramagundam|Telangana",
  "Pali|Rajasthan",
  "Satna|Madhya Pradesh",
  "Vizianagaram|Andhra Pradesh",
  "Katihar|Bihar",
  "Hardwar|Uttarakhand",
  "Sonipat|Haryana",
  "Nagercoil|Tamil Nadu",
  "Thanjavur|Tamil Nadu",
  "Murwara (Katni)|Madhya Pradesh",
  "Naihati|West Bengal",
  "Sambhal|Uttar Pradesh",
  "Nadiad|Gujarat",
  "Yamunanagar|Haryana",
  "English Bazar|West Bengal",
  "Eluru|Andhra Pradesh",
  "Munger|Bihar",
  "Panchkula|Haryana",
  "Raayachuru|Karnataka",
  "Panvel|Maharashtra",
  "Deoghar|Jharkhand",
  "Ongole|Andhra Pradesh",
  "Nandyal|Andhra Pradesh",
  "Morena|Madhya Pradesh",
  "Bhiwani|Haryana",
  "Porbandar|Gujarat",
  "Palakkad|Kerala",
  "Anand|Gujarat",
  "Purnia|Bihar",
  "Baharampur|West Bengal",
  "Barmer|Rajasthan",
  "Morvi|Gujarat",
  "Orai|Uttar Pradesh",
  "Bahraich|Uttar Pradesh",
  "Sikar|Rajasthan",
  "Vellore|Tamil Nadu",
  "Singrauli|Madhya Pradesh",
  "Khammam|Telangana",
  "Mahesana|Gujarat",
  "Silchar|Assam",
  "Sambalpur|Odisha",
  "Rewa|Madhya Pradesh",
  "Unnao|Uttar Pradesh",
  "Hugli-Chinsurah|West Bengal",
  "Raiganj|West Bengal",
  "Phusro|Jharkhand",
  "Adityapur|Jharkhand",
  "Alappuzha|Kerala",
  "Bahadurgarh|Haryana",
  "Machilipatnam|Andhra Pradesh",
  "Rae Bareli|Uttar Pradesh",
  "Jalpaiguri|West Bengal",
  "Bharuch|Gujarat",
  "Pathankot|Punjab",
  "Hoshiarpur|Punjab",
  "Baramula|Jammu and Kashmir",
  "Adoni|Andhra Pradesh",
  "Jind|Haryana",
  "Tonk|Rajasthan",
  "Tenali|Andhra Pradesh",
  "Kancheepuram|Tamil Nadu",
  "Vapi|Gujarat",
  "Sirsa|Haryana",
  "Navsari|Gujarat",
  "Mahbubnagar|Telangana",
  "Puri|Odisha",
  "Robertson Pet|Karnataka",
  "Erode|Tamil Nadu",
  "Batala|Punjab",
  "Haldwani-cum-Kathgodam|Uttarakhand",
  "Vidisha|Madhya Pradesh",
  "Saharsa|Bihar",
  "Thanesar|Haryana",
  "Chittoor|Andhra Pradesh",
  "Veraval|Gujarat",
  "Lakhimpur|Uttar Pradesh",
  "Sitapur|Uttar Pradesh",
  "Hindupur|Andhra Pradesh",
  "Santipur|West Bengal",
  "Balurghat|West Bengal",
  "Ganjbasoda|Madhya Pradesh",
  "Moga|Punjab",
  "Proddatur|Andhra Pradesh",
  "Srinagar|Uttarakhand",
  "Medinipur|West Bengal",
  "Habra|West Bengal",
  "Sasaram|Bihar",
  "Hajipur|Bihar",
  "Bhuj|Gujarat",
  "Shivpuri|Madhya Pradesh",
  "Ranaghat|West Bengal",
  "Shimla|Himachal Pradesh",
  "Tiruvannamalai|Tamil Nadu",
  "Kaithal|Haryana",
  "Rajnandgaon|Chhattisgarh",
  "Godhra|Gujarat",
  "Hazaribag|Jharkhand",
  "Bhimavaram|Andhra Pradesh",
  "Mandsaur|Madhya Pradesh",
  "Dibrugarh|Assam",
  "Kolar|Karnataka",
  "Bankura|West Bengal",
  "Mandya|Karnataka",
  "Dehri-on-Sone|Bihar",
  "Madanapalle|Andhra Pradesh",
  "Malerkotla|Punjab",
  "Lalitpur|Uttar Pradesh",
  "Bettiah|Bihar",
  "Pollachi|Tamil Nadu",
  "Khanna|Punjab",
  "Neemuch|Madhya Pradesh",
  "Palwal|Haryana",
  "Palanpur|Gujarat",
  "Guntakal|Andhra Pradesh",
  "Nabadwip|West Bengal",
  "Udupi|Karnataka",
  "Jagdalpur|Chhattisgarh",
  "Motihari|Bihar",
  "Pilibhit|Uttar Pradesh",
  "Dimapur|Nagaland",
  "Mohali|Punjab",
  "Sadulpur|Rajasthan",
  "Rajapalayam|Tamil Nadu",
  "Dharmavaram|Andhra Pradesh",
  "Kashipur|Uttarakhand",
  "Sivakasi|Tamil Nadu",
  "Darjiling|West Bengal",
  "Chikkamagaluru|Karnataka",
  "Gudivada|Andhra Pradesh",
  "Baleshwar Town|Odisha",
  "Mancherial|Telangana",
  "Srikakulam|Andhra Pradesh",
  "Adilabad|Telangana",
  "Yavatmal|Maharashtra",
  "Barnala|Punjab",
  "Nagaon|Assam",
  "Narasaraopet|Andhra Pradesh",
  "Raigarh|Chhattisgarh",
  "Roorkee|Uttarakhand",
  "Valsad|Gujarat",
  "Ambikapur|Chhattisgarh",
  "Giridih|Jharkhand",
  "Chandausi|Uttar Pradesh",
  "Purulia|West Bengal",
  "Patan|Gujarat",
  "Bagaha|Bihar",
  "Hardoi|Uttar Pradesh",
  "Achalpur|Maharashtra",
  "Osmanabad|Maharashtra",
  "Deesa|Gujarat",
  "Nandurbar|Maharashtra",
  "Azamgarh|Uttar Pradesh",
  "Ramgarh|Jharkhand",
  "Firozpur|Punjab",
  "Baripada Town|Odisha",
  "Karwar|Karnataka",
  "Siwan|Bihar",
  "Rajampet|Andhra Pradesh",
  "Pudukkottai|Tamil Nadu",
  "Anantnag|Jammu and Kashmir",
  "Tadpatri|Andhra Pradesh",
  "Satara|Maharashtra",
  "Bhadrak|Odisha",
  "Kishanganj|Bihar",
  "Suryapet|Telangana",
  "Wardha|Maharashtra",
  "Ranebennuru|Karnataka",
  "Amreli|Gujarat",
  "Neyveli (TS)|Tamil Nadu",
  "Jamalpur|Bihar",
  "Marmagao|Goa",
  "Udgir|Maharashtra",
  "Tadepalligudem|Andhra Pradesh",
  "Nagapattinam|Tamil Nadu",
  "Buxar|Bihar",
  "Aurangabad|Maharashtra",
  "Jehanabad|Bihar",
  "Phagwara|Punjab",
  "Khair|Uttar Pradesh",
  "Sawai Madhopur|Rajasthan",
  "Kapurthala|Punjab",
  "Chilakaluripet|Andhra Pradesh",
  "Aurangabad|Bihar",
  "Malappuram|Kerala",
  "Rewari|Haryana",
  "Nagaur|Rajasthan",
  "Sultanpur|Uttar Pradesh",
  "Nagda|Madhya Pradesh",
  "Port Blair|Andaman and Nicobar Islands",
  "Lakhisarai|Bihar",
  "Panaji|Goa",
  "Tinsukia|Assam",
  "Itarsi|Madhya Pradesh",
  "Kohima|Nagaland",
  "Balangir|Odisha",
  "Nawada|Bihar",
  "Jharsuguda|Odisha",
  "Jagtial|Telangana",
  "Viluppuram|Tamil Nadu",
  "Amalner|Maharashtra",
  "Zirakpur|Punjab",
  "Tanda|Uttar Pradesh",
  "Tiruchengode|Tamil Nadu",
  "Nagina|Uttar Pradesh",
  "Yemmiganur|Andhra Pradesh",
  "Vaniyambadi|Tamil Nadu",
  "Sarni|Madhya Pradesh",
  "Theni Allinagaram|Tamil Nadu",
  "Margao|Goa",
  "Akot|Maharashtra",
  "Sehore|Madhya Pradesh",
  "Mhow Cantonment|Madhya Pradesh",
  "Kot Kapura|Punjab",
  "Makrana|Rajasthan",
  "Pandharpur|Maharashtra",
  "Miryalaguda|Telangana",
  "Shamli|Uttar Pradesh",
  "Seoni|Madhya Pradesh",
  "Ranibennur|Karnataka",
  "Kadiri|Andhra Pradesh",
  "Shrirampur|Maharashtra",
  "Rudrapur|Uttarakhand",
  "Parli|Maharashtra",
  "Najibabad|Uttar Pradesh",
  "Nirmal|Telangana",
  "Udhagamandalam|Tamil Nadu",
  "Shikohabad|Uttar Pradesh",
  "Jhumri Tilaiya|Jharkhand",
  "Aruppukkottai|Tamil Nadu",
  "Ponnani|Kerala",
  "Jamui|Bihar",
  "Sitamarhi|Bihar",
  "Chirala|Andhra Pradesh",
  "Anjar|Gujarat",
  "Karaikal|Puducherry",
  "Hansi|Haryana",
  "Anakapalle|Andhra Pradesh",
  "Mahasamund|Chhattisgarh",
  "Faridkot|Punjab",
  "Saunda|Jharkhand",
  "Dhoraji|Gujarat",
  "Paramakudi|Tamil Nadu",
  "Balaghat|Madhya Pradesh",
  "Sujangarh|Rajasthan",
  "Khambhat|Gujarat",
  "Muktsar|Punjab",
  "Rajpura|Punjab",
  "Kavali|Andhra Pradesh",
  "Dhamtari|Chhattisgarh",
  "Ashok Nagar|Madhya Pradesh",
  "Sardarshahar|Rajasthan",
  "Mahuva|Gujarat",
  "Bargarh|Odisha",
  "Kamareddy|Telangana",
  "Sahibganj|Jharkhand",
  "Kothagudem|Telangana",
  "Ramanagaram|Karnataka",
  "Gokak|Karnataka",
  "Tikamgarh|Madhya Pradesh",
  "Araria|Bihar",
  "Rishikesh|Uttarakhand",
  "Shahdol|Madhya Pradesh",
  "Medininagar (Daltonganj)|Jharkhand",
  "Arakkonam|Tamil Nadu",
  "Washim|Maharashtra",
  "Sangrur|Punjab",
  "Bodhan|Telangana",
  "Fazilka|Punjab",
  "Palacole|Andhra Pradesh",
  "Keshod|Gujarat",
  "Sullurpeta|Andhra Pradesh",
  "Wadhwan|Gujarat",
  "Gurdaspur|Punjab",
  "Vatakara|Kerala",
  "Tura|Meghalaya",
  "Narnaul|Haryana",
  "Kharar|Punjab",
  "Yadgir|Karnataka",
  "Ambejogai|Maharashtra",
  "Ankleshwar|Gujarat",
  "Savarkundla|Gujarat",
  "Paradip|Odisha",
  "Virudhachalam|Tamil Nadu",
  "Kanhangad|Kerala",
  "Kadi|Gujarat",
  "Srivilliputhur|Tamil Nadu",
  "Gobindgarh|Punjab",
  "Tindivanam|Tamil Nadu",
  "Mansa|Punjab",
  "Taliparamba|Kerala",
  "Manmad|Maharashtra",
  "Tanuku|Andhra Pradesh",
  "Rayachoti|Andhra Pradesh",
  "Virudhunagar|Tamil Nadu",
  "Koyilandy|Kerala",
  "Jorhat|Assam",
  "Karur|Tamil Nadu",
  "Valparai|Tamil Nadu",
  "Srikalahasti|Andhra Pradesh",
  "Neyyattinkara|Kerala",
  "Bapatla|Andhra Pradesh",
  "Fatehabad|Haryana",
  "Malout|Punjab",
  "Sankarankovil|Tamil Nadu",
  "Tenkasi|Tamil Nadu",
  "Ratnagiri|Maharashtra",
  "Rabkavi Banhatti|Karnataka",
  "Sikandrabad|Uttar Pradesh",
  "Chaibasa|Jharkhand",
  "Chirmiri|Chhattisgarh",
  "Palwancha|Telangana",
  "Bhawanipatna|Odisha",
  "Kayamkulam|Kerala",
  "Pithampur|Madhya Pradesh",
  "Nabha|Punjab",
  "Shahabad, Hardoi|Uttar Pradesh",
  "Dhenkanal|Odisha",
  "Uran Islampur|Maharashtra",
  "Gopalganj|Bihar",
  "Bongaigaon City|Assam",
  "Palani|Tamil Nadu",
  "Pusad|Maharashtra",
  "Sopore|Jammu and Kashmir",
  "Pilkhuwa|Uttar Pradesh",
  "Tarn Taran|Punjab",
  "Renukoot|Uttar Pradesh",
  "Mandamarri|Telangana",
  "Shahabad|Karnataka",
  "Barbil|Odisha",
  "Koratla|Telangana",
  "Madhubani|Bihar",
  "Arambagh|West Bengal",
  "Gohana|Haryana",
  "Ladnu|Rajasthan",
  "Pattukkottai|Tamil Nadu",
  "Sirsi|Karnataka",
  "Sircilla|Telangana",
  "Tamluk|West Bengal",
  "Jagraon|Punjab",
  "Alipurduar|West Bengal",
  "Alirajpur|Madhya Pradesh",
  "Tandur|Telangana",
  "Naidupet|Andhra Pradesh",
  "Tirupathur|Tamil Nadu",
  "Tohana|Haryana",
  "Ratangarh|Rajasthan",
  "Dhubri|Assam",
  "Masaurhi|Bihar",
  "Visnagar|Gujarat",
  "Vrindavan|Uttar Pradesh",
  "Nokha|Rajasthan",
  "Nagari|Andhra Pradesh",
  "Narwana|Haryana",
  "Ramanathapuram|Tamil Nadu",
  "Ujhani|Uttar Pradesh",
  "Samastipur|Bihar",
  "Laharpur|Uttar Pradesh",
  "Sangamner|Maharashtra",
  "Nimbahera|Rajasthan",
  "Siddipet|Telangana",
  "Suri|West Bengal",
  "Diphu|Assam",
  "Jhargram|West Bengal",
  "Shirpur-Warwade|Maharashtra",
  "Tilhar|Uttar Pradesh",
  "Sindhnur|Karnataka",
  "Udumalaipettai|Tamil Nadu",
  "Malkapur|Maharashtra",
  "Wanaparthy|Telangana",
  "Gudur|Andhra Pradesh",
  "Kendujhar|Odisha",
  "Mandla|Madhya Pradesh",
  "Mandi|Himachal Pradesh",
  "Nedumangad|Kerala",
  "North Lakhimpur|Assam",
  "Vinukonda|Andhra Pradesh",
  "Tiptur|Karnataka",
  "Gobichettipalayam|Tamil Nadu",
  "Sunabeda|Odisha",
  "Wani|Maharashtra",
  "Upleta|Gujarat",
  "Narasapuram|Andhra Pradesh",
  "Nuzvid|Andhra Pradesh",
  "Tezpur|Assam",
  "Una|Gujarat",
  "Markapur|Andhra Pradesh",
  "Sheopur|Madhya Pradesh",
  "Thiruvarur|Tamil Nadu",
  "Sidhpur|Gujarat",
  "Sahaswan|Uttar Pradesh",
  "Suratgarh|Rajasthan",
  "Shajapur|Madhya Pradesh",
  "Rayagada|Odisha",
  "Lonavla|Maharashtra",
  "Ponnur|Andhra Pradesh",
  "Kagaznagar|Telangana",
  "Gadwal|Telangana",
  "Bhatapara|Chhattisgarh",
  "Kandukur|Andhra Pradesh",
  "Sangareddy|Telangana",
  "Unjha|Gujarat",
  "Lunglei|Mizoram",
  "Karimganj|Assam",
  "Kannur|Kerala",
  "Bobbili|Andhra Pradesh",
  "Mokameh|Bihar",
  "Talegaon Dabhade|Maharashtra",
  "Anjangaon|Maharashtra",
  "Mangrol|Gujarat",
  "Sunam|Punjab",
  "Gangarampur|West Bengal",
  "Thiruvallur|Tamil Nadu",
  "Tirur|Kerala",
  "Rath|Uttar Pradesh",
  "Jatani|Odisha",
  "Viramgam|Gujarat",
  "Rajsamand|Rajasthan",
  "Yanam|Puducherry",
  "Kottayam|Kerala",
  "Panruti|Tamil Nadu",
  "Dhuri|Punjab",
  "Namakkal|Tamil Nadu",
  "Kasaragod|Kerala",
  "Modasa|Gujarat",
  "Rayadurg|Andhra Pradesh",
  "Supaul|Bihar",
  "Kunnamkulam|Kerala",
  "Umred|Maharashtra",
  "Bellampalle|Telangana",
  "Sibsagar|Assam",
  "Mandi Dabwali|Haryana",
  "Ottappalam|Kerala",
  "Dumraon|Bihar",
  "Samalkot|Andhra Pradesh",
  "Jaggaiahpet|Andhra Pradesh",
  "Goalpara|Assam",
  "Tuni|Andhra Pradesh",
  "Lachhmangarh|Rajasthan",
  "Bhongir|Telangana",
  "Amalapuram|Andhra Pradesh",
  "Firozpur Cantt.|Punjab",
  "Vikarabad|Telangana",
  "Thiruvalla|Kerala",
  "Sherkot|Uttar Pradesh",
  "Palghar|Maharashtra",
  "Shegaon|Maharashtra",
  "Jangaon|Telangana",
  "Bheemunipatnam|Andhra Pradesh",
  "Panna|Madhya Pradesh",
  "Thodupuzha|Kerala",
  "Kathua|Jammu and Kashmir",
  "Palitana|Gujarat",
  "Arwal|Bihar",
  "Venkatagiri|Andhra Pradesh",
  "Kalpi|Uttar Pradesh",
  "Rajgarh (Churu)|Rajasthan",
  "Sattenapalle|Andhra Pradesh",
  "Arsikere|Karnataka",
  "Ozar|Maharashtra",
  "Thirumangalam|Tamil Nadu",
  "Petlad|Gujarat",
  "Nasirabad|Rajasthan",
  "Phaltan|Maharashtra",
  "Rampurhat|West Bengal",
  "Nanjangud|Karnataka",
  "Forbesganj|Bihar",
  "Tundla|Uttar Pradesh",
  "Bhabua|Bihar",
  "Sagara|Karnataka",
  "Pithapuram|Andhra Pradesh",
  "Sira|Karnataka",
  "Bhadrachalam|Telangana",
  "Charkhi Dadri|Haryana",
  "Chatra|Jharkhand",
  "Palasa Kasibugga|Andhra Pradesh",
  "Nohar|Rajasthan",
  "Yevla|Maharashtra",
  "Sirhind Fatehgarh Sahib|Punjab",
  "Bhainsa|Telangana",
  "Parvathipuram|Andhra Pradesh",
  "Shahade|Maharashtra",
  "Chalakudy|Kerala",
  "Narkatiaganj|Bihar",
  "Kapadvanj|Gujarat",
  "Macherla|Andhra Pradesh",
  "Raghogarh-Vijaypur|Madhya Pradesh",
  "Rupnagar|Punjab",
  "Naugachhia|Bihar",
  "Sendhwa|Madhya Pradesh",
  "Byasanagar|Odisha",
  "Sandila|Uttar Pradesh",
  "Gooty|Andhra Pradesh",
  "Salur|Andhra Pradesh",
  "Nanpara|Uttar Pradesh",
  "Sardhana|Uttar Pradesh",
  "Vita|Maharashtra",
  "Gumia|Jharkhand",
  "Puttur|Karnataka",
  "Jalandhar Cantt.|Punjab",
  "Nehtaur|Uttar Pradesh",
  "Changanassery|Kerala",
  "Mandapeta|Andhra Pradesh",
  "Dumka|Jharkhand",
  "Seohara|Uttar Pradesh",
  "Umarkhed|Maharashtra",
  "Madhupur|Jharkhand",
  "Vikramasingapuram|Tamil Nadu",
  "Punalur|Kerala",
  "Kendrapara|Odisha",
  "Sihor|Gujarat",
  "Nellikuppam|Tamil Nadu",
  "Samana|Punjab",
  "Warora|Maharashtra",
  "Nilambur|Kerala",
  "Rasipuram|Tamil Nadu",
  "Ramnagar|Uttarakhand",
  "Jammalamadugu|Andhra Pradesh",
  "Nawanshahr|Punjab",
  "Thoubal|Manipur",
  "Athni|Karnataka",
  "Cherthala|Kerala",
  "Sidhi|Madhya Pradesh",
  "Farooqnagar|Telangana",
  "Peddapuram|Andhra Pradesh",
  "Chirkunda|Jharkhand",
  "Pachora|Maharashtra",
  "Madhepura|Bihar",
  "Pithoragarh|Uttarakhand",
  "Tumsar|Maharashtra",
  "Phalodi|Rajasthan",
  "Tiruttani|Tamil Nadu",
  "Rampura Phul|Punjab",
  "Perinthalmanna|Kerala",
  "Padrauna|Uttar Pradesh",
  "Pipariya|Madhya Pradesh",
  "Dalli-Rajhara|Chhattisgarh",
  "Punganur|Andhra Pradesh",
  "Mattannur|Kerala",
  "Mathura|Uttar Pradesh",
  "Thakurdwara|Uttar Pradesh",
  "Nandivaram-Guduvancheri|Tamil Nadu",
  "Mulbagal|Karnataka",
  "Manjlegaon|Maharashtra",
  "Wankaner|Gujarat",
  "Sillod|Maharashtra",
  "Nidadavole|Andhra Pradesh",
  "Surapura|Karnataka",
  "Rajagangapur|Odisha",
  "Sheikhpura|Bihar",
  "Parlakhemundi|Odisha",
  "Kalimpong|West Bengal",
  "Siruguppa|Karnataka",
  "Arvi|Maharashtra",
  "Limbdi|Gujarat",
  "Barpeta|Assam",
  "Manglaur|Uttarakhand",
  "Repalle|Andhra Pradesh",
  "Mudhol|Karnataka",
  "Shujalpur|Madhya Pradesh",
  "Mandvi|Gujarat",
  "Thangadh|Gujarat",
  "Sironj|Madhya Pradesh",
  "Nandura|Maharashtra",
  "Shoranur|Kerala",
  "Nathdwara|Rajasthan",
  "Periyakulam|Tamil Nadu",
  "Sultanganj|Bihar",
  "Medak|Telangana",
  "Narayanpet|Telangana",
  "Raxaul Bazar|Bihar",
  "Rajauri|Jammu and Kashmir",
  "Pernampattu|Tamil Nadu",
  "Nainital|Uttarakhand",
  "Ramachandrapuram|Andhra Pradesh",
  "Vaijapur|Maharashtra",
  "Nangal|Punjab",
  "Sidlaghatta|Karnataka",
  "Punch|Jammu and Kashmir",
  "Pandhurna|Madhya Pradesh",
  "Wadgaon Road|Maharashtra",
  "Talcher|Odisha",
  "Varkala|Kerala",
  "Pilani|Rajasthan",
  "Nowgong|Madhya Pradesh",
  "Naila Janjgir|Chhattisgarh",
  "Mapusa|Goa",
  "Vellakoil|Tamil Nadu",
  "Merta City|Rajasthan",
  "Sivaganga|Tamil Nadu",
  "Mandideep|Madhya Pradesh",
  "Sailu|Maharashtra",
  "Vyara|Gujarat",
  "Kovvur|Andhra Pradesh",
  "Vadalur|Tamil Nadu",
  "Nawabganj|Uttar Pradesh",
  "Padra|Gujarat",
  "Sainthia|West Bengal",
  "Siana|Uttar Pradesh",
  "Shahpur|Karnataka",
  "Sojat|Rajasthan",
  "Noorpur|Uttar Pradesh",
  "Paravoor|Kerala",
  "Murtijapur|Maharashtra",
  "Ramnagar|Bihar",
  "Sundargarh|Odisha",
  "Taki|West Bengal",
  "Saundatti-Yellamma|Karnataka",
  "Pathanamthitta|Kerala",
  "Wadi|Karnataka",
  "Rameshwaram|Tamil Nadu",
  "Tasgaon|Maharashtra",
  "Sikandra Rao|Uttar Pradesh",
  "Sihora|Madhya Pradesh",
  "Tiruvethipuram|Tamil Nadu",
  "Tiruvuru|Andhra Pradesh",
  "Mehkar|Maharashtra",
  "Peringathur|Kerala",
  "Perambalur|Tamil Nadu",
  "Manvi|Karnataka",
  "Zunheboto|Nagaland",
  "Mahnar Bazar|Bihar",
  "Attingal|Kerala",
  "Shahbad|Haryana",
  "Puranpur|Uttar Pradesh",
  "Nelamangala|Karnataka",
  "Nakodar|Punjab",
  "Lunawada|Gujarat",
  "Murshidabad|West Bengal",
  "Mahe|Puducherry",
  "Lanka|Assam",
  "Rudauli|Uttar Pradesh",
  "Tuensang|Nagaland",
  "Lakshmeshwar|Karnataka",
  "Zira|Punjab",
  "Yawal|Maharashtra",
  "Thana Bhawan|Uttar Pradesh",
  "Ramdurg|Karnataka",
  "Pulgaon|Maharashtra",
  "Sadasivpet|Telangana",
  "Nargund|Karnataka",
  "Neem-Ka-Thana|Rajasthan",
  "Memari|West Bengal",
  "Nilanga|Maharashtra",
  "Naharlagun|Arunachal Pradesh",
  "Pakaur|Jharkhand",
  "Wai|Maharashtra",
  "Tarikere|Karnataka",
  "Malavalli|Karnataka",
  "Raisen|Madhya Pradesh",
  "Lahar|Madhya Pradesh",
  "Uravakonda|Andhra Pradesh",
  "Savanur|Karnataka",
  "Sirohi|Rajasthan",
  "Udhampur|Jammu and Kashmir",
  "Umarga|Maharashtra",
  "Pratapgarh|Rajasthan",
  "Lingsugur|Karnataka",
  "Usilampatti|Tamil Nadu",
  "Palia Kalan|Uttar Pradesh",
  "Wokha|Nagaland",
  "Rajpipla|Gujarat",
  "Vijayapura|Karnataka",
  "Rawatbhata|Rajasthan",
  "Sangaria|Rajasthan",
  "Paithan|Maharashtra",
  "Rahuri|Maharashtra",
  "Patti|Punjab",
  "Zaidpur|Uttar Pradesh",
  "Lalsot|Rajasthan",
  "Maihar|Madhya Pradesh",
  "Vedaranyam|Tamil Nadu",
  "Nawapur|Maharashtra",
  "Solan|Himachal Pradesh",
  "Sanawad|Madhya Pradesh",
  "Warisaliganj|Bihar",
  "Revelganj|Bihar",
  "Sabalgarh|Madhya Pradesh",
  "Tuljapur|Maharashtra",
  "Simdega|Jharkhand",
  "Musabani|Jharkhand",
  "Kodungallur|Kerala",
  "Phulabani|Odisha",
  "Umreth|Gujarat",
  "Narsipatnam|Andhra Pradesh",
  "Nautanwa|Uttar Pradesh",
  "Rajgir|Bihar",
  "Yellandu|Telangana",
  "Sathyamangalam|Tamil Nadu",
  "Pilibanga|Rajasthan",
  "Morshi|Maharashtra",
  "Pehowa|Haryana",
  "Sonepur|Bihar",
  "Pappinisseri|Kerala",
  "Zamania|Uttar Pradesh",
  "Mihijam|Jharkhand",
  "Purna|Maharashtra",
  "Puliyankudi|Tamil Nadu",
  "Shikarpur, Bulandshahr|Uttar Pradesh",
  "Umaria|Madhya Pradesh",
  "Porsa|Madhya Pradesh",
  "Naugawan Sadat|Uttar Pradesh",
  "Fatehpur Sikri|Uttar Pradesh",
  "Manuguru|Telangana",
  "Udaipur|Tripura",
  "Pipar City|Rajasthan",
  "Pattamundai|Odisha",
  "Nanjikottai|Tamil Nadu",
  "Taranagar|Rajasthan",
  "Yerraguntla|Andhra Pradesh",
  "Satana|Maharashtra",
  "Sherghati|Bihar",
];
/*! MILAN — quick launcher: always-visible Music button (works on mobile too). */ ((function () {
  "use strict";
  if (window.__milanLauncher) return;
  window.__milanLauncher = !0;
  var e = [
    ".mlz-fab{position:fixed;left:16px;bottom:18px;z-index:99997;display:flex;align-items:center;gap:8px;",
    "padding:11px 16px 11px 13px;border-radius:999px;border:0;cursor:pointer;font:800 13px Inter,system-ui,sans-serif;",
    "color:#fff;background:linear-gradient(135deg,#7c5cff,#f472b6);box-shadow:0 10px 28px rgba(124,92,255,.45);",
    "text-decoration:none;transition:transform .18s,box-shadow .18s;}",
    ".mlz-fab:hover{transform:translateY(-2px) scale(1.04);box-shadow:0 14px 36px rgba(244,114,182,.5);}",
    ".mlz-fab:active{transform:scale(.96);}",
    ".mlz-fab .ic{font-size:18px;line-height:1;}",
    "@media(max-width:780px){.mlz-fab{bottom:74px;left:12px;padding:10px 14px;font-size:12px;}.mlz-fab .lbl{display:none;}}",
  ].join("");
  function t() {
    var a = document.createElement("style");
    ((a.textContent = e), document.head.appendChild(a));
    var n = document.createElement("a");
    ((n.className = "mlz-fab"),
      (n.href = "/music"),
      (n.title = "MILAN Music"),
      (n.innerHTML =
        '<span class="ic">\u{1F3B5}</span><span class="lbl">Music</span>'),
      document.body.appendChild(n));
  }
  window.__milanAppReady
    ? t()
    : window.addEventListener("milan:app-ready", t, { once: !0 });
})(),
  (function () {
    "use strict";
    if (
      !/\/app(\.html)?$/.test(location.pathname) ||
      window.__milanLiveState === "started"
    )
      return;
    var e = "";
    try {
      e = localStorage.getItem("milan_token") || "";
    } catch {}
    if (!e) {
      let c = function () {
        var s = "";
        try {
          s = localStorage.getItem("milan_token") || "";
        } catch {}
        if (s) {
          window.__milanLiveState = "";
          var p = document.createElement("script");
          ((p.src = t), (p.async = !1), document.head.appendChild(p));
          return;
        }
        /\/app(\.html)?$/.test(location.pathname)
          ? window.setTimeout(c, 1500)
          : (window.__milanLiveState = "");
      };
      if (window.__milanLiveState === "waiting") return;
      window.__milanLiveState = "waiting";
      var t = "/milan-live.js?v=20261015-networking-initfix";
      try {
        document.currentScript &&
          document.currentScript.src &&
          (t = document.currentScript.src);
      } catch {}
      window.setTimeout(c, 1500);
      return;
    }
    ((window.__milanLiveState = "started"), (window.__milanLive = 1));
    var a = location.origin + "/api/events?token=" + encodeURIComponent(e);
    function n(c) {
      var s = c;
      try {
        typeof c == "string" && (s = JSON.parse(c));
      } catch {
        return;
      }
      if (!(!s || s.type !== "notify")) {
        var p = String(s.notifType || "");
        if (!(p === "chat_typing" || p === "chat_read" || p === "chat_message"))
          try {
            (typeof loadNotifications == "function" && loadNotifications(),
              typeof loadSummary == "function" && loadSummary());
          } catch {}
      }
    }
    function i() {
      if (!("SharedWorker" in window)) return !1;
      try {
        var c =
            'var es=null,ports=[];function start(u){if(es)return;es=new EventSource(u);es.onmessage=function(e){for(var i=0;i<ports.length;i++){try{ports[i].postMessage(e.data)}catch(_){}}}}onconnect=function(e){var p=e.ports[0];ports.push(p);p.onmessage=function(ev){start(String(ev.data||""))};if(p.start)p.start()};',
          s = new SharedWorker(
            URL.createObjectURL(new Blob([c], { type: "text/javascript" })),
          );
        return (
          (s.port.onmessage = function (p) {
            n(p.data);
          }),
          s.port.postMessage(a),
          (s.onerror = function () {
            d();
          }),
          !0
        );
      } catch {
        return !1;
      }
    }
    var o = 0;
    function d() {
      if (!("EventSource" in window)) return b();
      var c;
      try {
        c = new EventSource(a);
      } catch {
        return b();
      }
      return (
        (c.onmessage = function (s) {
          ((o = 0), n(s.data));
        }),
        (c.onerror = function () {
          if (++o > 12)
            try {
              c.close();
            } catch {}
        }),
        !0
      );
    }
    function b() {
      var c = String(location.hostname || "").toLowerCase();
      if (
        c === "milanlife.in" ||
        c === "www.milanlife.in" ||
        !("WebSocket" in window)
      )
        return !1;
      var s = 2e3;
      function p() {
        var k;
        try {
          k = new WebSocket(
            (location.protocol === "https:" ? "wss://" : "ws://") +
              location.host +
              "/ws?token=" +
              encodeURIComponent(e),
          );
        } catch {
          return;
        }
        ((k.onmessage = function (M) {
          ((s = 2e3), n(M.data));
        }),
          (k.onclose = function () {
            ((s = Math.min(s * 2, 6e4)), setTimeout(p, s));
          }));
      }
      return (p(), !0);
    }
    function L() {
      var c = String(location.hostname || "").toLowerCase();
      if (c === "milanlife.in" || c === "www.milanlife.in") {
        let p = function () {
          if (
            !(
              s ||
              document.hidden ||
              (typeof mediaPlaying == "function" && mediaPlaying())
            )
          ) {
            s = !0;
            var k = [];
            try {
              typeof loadNotifications == "function" &&
                k.push(Promise.resolve(loadNotifications()));
            } catch {}
            try {
              typeof loadSummary == "function" &&
                k.push(Promise.resolve(loadSummary()));
            } catch {}
            Promise.all(
              k.map(function (M) {
                return Promise.resolve(M).catch(function () {});
              }),
            ).then(
              function () {
                s = !1;
              },
              function () {
                s = !1;
              },
            );
          }
        };
        window.__milanLivePollingActive = !0;
        var s = !1;
        (p(),
          window.setInterval(p, 3e4),
          document.addEventListener("visibilitychange", function () {
            document.hidden || p();
          }));
        return;
      }
      window.__milanLivePushActive = i() || d();
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", L)
      : L();
  })(),
  (function () {
    var e =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function t(l, g) {
      return (g || document).querySelector(l);
    }
    function a(l, g) {
      return Array.prototype.slice.call((g || document).querySelectorAll(l));
    }
    function n(l, g, v, x) {
      l && l.addEventListener(g, v, x || !1);
    }
    var i, o;
    function d() {
      ((i = document.createElement("div")),
        (i.id = "mlp-bg"),
        i.setAttribute("aria-hidden", "true"),
        ["a", "b", "c"].forEach(function (v) {
          var x = document.createElement("div");
          ((x.className = "mlp-blob mlp-blob--" + v), i.appendChild(x));
        }));
      var l = document.createElement("div");
      ((l.className = "mlp-grid"), i.appendChild(l));
      var g = document.createElement("canvas");
      ((g.id = "mlp-stars"),
        i.appendChild(g),
        (o = document.createElement("div")),
        (o.className = "mlp-spot"),
        i.appendChild(o),
        document.body.insertBefore(i, document.body.firstChild),
        e || b(g));
    }
    function b(l) {
      var g = l.getContext("2d", { alpha: !0 });
      if (!g) return;
      var v = Math.min(window.devicePixelRatio || 1, 2),
        x = 0,
        T = 0,
        r = [],
        u = 0,
        m = 0,
        w = 0,
        f = 0,
        S = null,
        E = !0;
      function I() {
        ((x = window.innerWidth),
          (T = window.innerHeight),
          (l.width = Math.floor(x * v)),
          (l.height = Math.floor(T * v)),
          (l.style.width = x + "px"),
          (l.style.height = T + "px"),
          g.setTransform(v, 0, 0, v, 0, 0),
          R());
      }
      function R() {
        var N = Math.round(Math.min(150, Math.max(60, (x * T) / 16e3)));
        r = [];
        for (var P = 0; P < N; P++)
          r.push({
            x: Math.random() * x,
            y: Math.random() * T,
            z: 0.25 + Math.random() * 0.75,
            r: 0.35 + Math.random() * 1.25,
            vx: (Math.random() - 0.5) * 0.09,
            vy: -0.05 - Math.random() * 0.14,
            tw: Math.random() * Math.PI * 2,
            tws: 0.008 + Math.random() * 0.02,
          });
      }
      function C() {
        if (E) {
          ((w += (u - w) * 0.045),
            (f += (m - f) * 0.045),
            g.clearRect(0, 0, x, T));
          for (var N = 0; N < r.length; N++) {
            var P = r[N];
            ((P.x += P.vx),
              (P.y += P.vy),
              (P.tw += P.tws),
              P.y < -4 && ((P.y = T + 4), (P.x = Math.random() * x)),
              P.x < -4 && (P.x = x + 4),
              P.x > x + 4 && (P.x = -4));
            var q = w * 16 * P.z,
              H = f * 16 * P.z,
              F = 0.28 + Math.abs(Math.sin(P.tw)) * 0.55,
              W = P.r * (0.8 + P.z * 0.5);
            (g.beginPath(),
              g.arc(P.x + q, P.y + H, W, 0, Math.PI * 2),
              (g.fillStyle = "rgba(214, 228, 255, " + F.toFixed(3) + ")"),
              g.fill());
          }
          S = window.requestAnimationFrame(C);
        }
      }
      (n(window, "resize", I),
        n(
          window,
          "pointermove",
          function (N) {
            ((u = (N.clientX / window.innerWidth) * 2 - 1),
              (m = (N.clientY / window.innerHeight) * 2 - 1));
          },
          { passive: !0 },
        ),
        document.addEventListener("visibilitychange", function () {
          document.hidden
            ? ((E = !1), S && window.cancelAnimationFrame(S), (S = null))
            : E || ((E = !0), (S = window.requestAnimationFrame(C)));
        }),
        I(),
        (S = window.requestAnimationFrame(C)));
    }
    function L() {
      var l = t(".login-card");
      if (!l || !o || e) return;
      function g() {
        var x = l.getBoundingClientRect();
        x.width < 2 ||
          x.height < 2 ||
          ((o.style.width = x.width + "px"),
          (o.style.height = x.height + "px"),
          (o.style.transform =
            "translate3d(" + x.left + "px," + x.top + "px,0)"));
      }
      function v(x) {
        var T = l.getBoundingClientRect();
        if (!(T.width < 2)) {
          var r = ((x.clientX - T.left) / T.width) * 100,
            u = ((x.clientY - T.top) / T.height) * 100;
          (o.style.setProperty("--mlp-sx", Math.max(0, Math.min(100, r)) + "%"),
            o.style.setProperty(
              "--mlp-sy",
              Math.max(0, Math.min(100, u)) + "%",
            ));
        }
      }
      (n(l, "pointerenter", function () {
        (g(), o.classList.add("is-on"));
      }),
        n(l, "pointerleave", function () {
          o.classList.remove("is-on");
        }),
        n(
          l,
          "pointermove",
          function (x) {
            v(x);
          },
          { passive: !0 },
        ),
        n(window, "resize", g),
        n(window, "scroll", g, { passive: !0 }),
        window.ResizeObserver && new window.ResizeObserver(g).observe(l),
        g());
    }
    function c() {
      e ||
        a(".feature-item").forEach(function (l) {
          (n(
            l,
            "pointermove",
            function (g) {
              var v = l.getBoundingClientRect();
              if (v.width) {
                var x = (g.clientX - v.left) / v.width,
                  T = (g.clientY - v.top) / v.height;
                (l.style.setProperty("--mlp-fx", (x * 100).toFixed(1) + "%"),
                  l.style.setProperty("--mlp-fy", (T * 100).toFixed(1) + "%"));
                var r = (x - 0.5) * 5,
                  u = (0.5 - T) * 4;
                l.style.transform =
                  "translate3d(0,-5px,0) perspective(900px) rotateX(" +
                  u.toFixed(2) +
                  "deg) rotateY(" +
                  r.toFixed(2) +
                  "deg)";
              }
            },
            { passive: !0 },
          ),
            n(l, "pointerleave", function () {
              l.style.transform = "";
            }));
        });
    }
    function s() {
      var l = t(".tabs");
      if (!l) return;
      var g = document.createElement("span");
      ((g.className = "mlp-pill"),
        g.setAttribute("aria-hidden", "true"),
        l.appendChild(g));
      function v() {
        var T = a(".tab", l);
        if (T.length) {
          for (var r = null, u = 0; u < T.length; u++)
            if (T[u].classList.contains("active")) {
              r = T[u];
              break;
            }
          (r || (r = T[0]),
            (g.style.width = r.offsetWidth + "px"),
            (g.style.transform = "translateX(" + (r.offsetLeft - 4) + "px)"));
        }
      }
      if (window.MutationObserver) {
        var x = new window.MutationObserver(v);
        a(".tab", l).forEach(function (T) {
          x.observe(T, { attributes: !0, attributeFilter: ["class"] });
        });
      }
      (a(".tab", l).forEach(function (T) {
        n(T, "click", function () {
          window.setTimeout(v, 0);
        });
      }),
        n(window, "resize", v),
        window.ResizeObserver && new window.ResizeObserver(v).observe(l),
        document.fonts &&
          document.fonts.ready &&
          document.fonts.ready.then(v).catch(function () {}),
        v(),
        window.setTimeout(v, 60),
        window.setTimeout(v, 400));
    }
    function p() {
      var l = t("#authMsg");
      if (!l) return;
      (l.setAttribute("role", "status"), l.setAttribute("aria-live", "polite"));
      function g() {
        var v = (l.textContent || "").trim(),
          x = (l.style.color || "").toLowerCase();
        if (!v) {
          (l.classList.remove("mlp-on", "mlp-flash"),
            l.removeAttribute("data-mlp-kind"));
          return;
        }
        var T = "success";
        (x.indexOf("e5484d") !== -1 || x.indexOf("239, 68, 68") !== -1
          ? (T = "error")
          : (x.indexOf("10b981") !== -1 || x.indexOf("16, 185, 129") !== -1) &&
            (T = "success"),
          l.setAttribute("data-mlp-kind", T),
          l.classList.add("mlp-on"),
          l.classList.remove("mlp-flash"),
          l.offsetWidth,
          l.classList.add("mlp-flash"));
      }
      (window.MutationObserver &&
        new window.MutationObserver(g).observe(l, {
          childList: !0,
          characterData: !0,
          subtree: !0,
          attributes: !0,
          attributeFilter: ["style"],
        }),
        g());
    }
    function k(l) {
      var g = document.getElementById(l);
      if (!g) return;
      (n(g, "pointerdown", function (x) {
        if (!(g.disabled || e)) {
          var T = g.getBoundingClientRect(),
            r = Math.max(T.width, T.height),
            u = document.createElement("span");
          ((u.className = "mlp-ripple"),
            (u.style.width = r + "px"),
            (u.style.height = r + "px"),
            (u.style.left = x.clientX - T.left - r / 2 + "px"),
            (u.style.top = x.clientY - T.top - r / 2 + "px"),
            g.appendChild(u),
            window.setTimeout(function () {
              u.parentNode && u.parentNode.removeChild(u);
            }, 700));
        }
      }),
        e ||
          (n(
            g,
            "pointermove",
            function (x) {
              if (!g.disabled) {
                var T = g.getBoundingClientRect();
                if (T.width) {
                  var r = ((x.clientX - T.left) / T.width - 0.5) * 6,
                    u = ((x.clientY - T.top) / T.height - 0.5) * 4;
                  (g.style.setProperty("--mlp-mag", ""),
                    (g.style.transform =
                      "translate3d(" +
                      r.toFixed(2) +
                      "px," +
                      (u - 2).toFixed(2) +
                      "px,0)"));
                }
              }
            },
            { passive: !0 },
          ),
          n(g, "pointerleave", function () {
            g.style.transform = "";
          })));
      function v(x) {
        var T = g.querySelector(".mlp-spinner");
        if (x) {
          if (T) return;
          g.classList.add("is-loading");
          var r = document.createElement("span");
          ((r.className = "mlp-spinner"),
            r.setAttribute("aria-hidden", "true"),
            g.insertBefore(r, g.firstChild));
        } else
          (g.classList.remove("is-loading"),
            T && T.parentNode && T.parentNode.removeChild(T));
      }
      (window.MutationObserver &&
        new window.MutationObserver(function () {
          v(!!g.disabled);
        }).observe(g, { attributes: !0, attributeFilter: ["disabled"] }),
        v(!!g.disabled));
    }
    function M() {
      var l = document.getElementById("regPass");
      if (!l) return;
      var g = l.closest(".input-group");
      if (!g) return;
      var v = document.createElement("div");
      ((v.className = "mlp-strength"),
        v.setAttribute("aria-hidden", "true"),
        (v.innerHTML =
          '<span class="mlp-strength__track"><span class="mlp-strength__bar"></span></span><span class="mlp-strength__label">\u2014</span>'),
        g.appendChild(v));
      var x = v.querySelector(".mlp-strength__bar"),
        T = v.querySelector(".mlp-strength__label"),
        r = ["#ef4444", "#ef4444", "#f59e0b", "#84cc16", "#10b981"],
        u = ["\u2014", "Weak", "Weak", "Fair", "Good", "Strong"];
      function m(w) {
        if (!w) return 0;
        var f = 0;
        return (
          w.length >= 8 && f++,
          w.length >= 12 && f++,
          /[a-z]/.test(w) && /[A-Z]/.test(w) && f++,
          /\d/.test(w) && f++,
          /[^A-Za-z0-9]/.test(w) && f++,
          Math.min(f, 4)
        );
      }
      n(
        l,
        "input",
        function () {
          var w = l.value || "",
            f = m(w);
          if (!w) {
            (v.classList.remove("is-on"),
              (x.style.width = "0%"),
              (T.textContent = "\u2014"));
            return;
          }
          v.classList.add("is-on");
          var S = [12, 34, 58, 80, 100][f];
          ((x.style.width = S + "%"),
            x.style.setProperty("--mlp-level-color", r[f]),
            (T.style.color = r[f]),
            (T.textContent = u[f + 1] || "Strong"));
        },
        { passive: !0 },
      );
    }
    function D() {
      if (!e) {
        var l = t(".hero-panel"),
          g = t(".feature-grid", l || document);
        !l ||
          !g ||
          (n(
            l,
            "pointermove",
            function (v) {
              var x = l.getBoundingClientRect();
              if (x.width) {
                var T = (v.clientX - x.left) / x.width - 0.5,
                  r = (v.clientY - x.top) / x.height - 0.5;
                g.style.transform =
                  "translate3d(" +
                  (-T * 7).toFixed(2) +
                  "px," +
                  (-r * 5).toFixed(2) +
                  "px,0)";
              }
            },
            { passive: !0 },
          ),
          n(l, "pointerleave", function () {
            g.style.transform = "";
          }));
      }
    }
    function y() {
      try {
        d();
      } catch {}
      try {
        L();
      } catch {}
      try {
        c();
      } catch {}
      try {
        s();
      } catch {}
      try {
        p();
      } catch {}
      try {
        k("loginBtn");
      } catch {}
      try {
        k("registerBtn");
      } catch {}
      try {
        M();
      } catch {}
      try {
        D();
      } catch {}
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", y, { once: !0 })
      : y();
  })(),
  (function () {
    "use strict";
    if (
      window.__milanMobileNavV81 ||
      ((window.__milanMobileNavV81 = !0),
      !/\/app(\.html)?$/.test(location.pathname))
    )
      return;
    function e(t) {
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", t)
        : t();
    }
    e(function () {
      var t = document.querySelector(".topbar"),
        a = document.querySelector(".sidebar"),
        n = a && a.querySelector(".nav"),
        i = a && a.querySelector(".profile");
      if (!t || !a || !n || !i) return;
      var o = window.matchMedia("(max-width:768px)"),
        d = n.parentNode,
        b = n.nextSibling,
        L = !1,
        c = !1,
        s = document.createElement("style");
      ((s.id = "milan-mobile-nav-v81-style"),
        (s.textContent = `
      #milan-burger-v81,#milan-drawer-v81,#milan-drawer-ov-v81{display:none!important}
      @media (max-width:768px){
        .topbar{position:sticky!important;top:0!important;min-height:calc(60px + env(safe-area-inset-top))!important;padding:calc(8px + env(safe-area-inset-top)) 58px 8px 12px!important;z-index:3000!important}
        .topbar .search,.topbar .top-actions{display:none!important}
        .topbar .brand{min-width:0!important;flex:1 1 auto!important}
        .topbar .brand-text span{display:none!important}
        .sidebar{display:none!important}
        #milan-burger-v81{display:grid!important;position:absolute!important;right:10px!important;top:50%!important;transform:translateY(-50%)!important;width:42px!important;height:42px!important;place-items:center!important;padding:0!important;margin:0!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:12px!important;background:#121b2f!important;color:#fff!important;font:700 21px/1 system-ui,sans-serif!important;z-index:3010!important;cursor:pointer!important}
        #milan-drawer-ov-v81{position:fixed!important;inset:0!important;background:rgba(0,0,0,.68)!important;opacity:0!important;visibility:hidden!important;transition:opacity .18s ease,visibility .18s ease!important;z-index:4000!important}
        #milan-drawer-v81{position:fixed!important;top:0!important;right:0!important;bottom:0!important;width:min(88vw,360px)!important;display:flex!important;flex-direction:column!important;overflow:auto!important;box-sizing:border-box!important;padding:calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom))!important;background:#091226!important;border-left:1px solid #263652!important;transform:translateX(105%)!important;transition:transform .22s ease!important;z-index:4010!important;box-shadow:-20px 0 50px rgba(0,0,0,.5)!important}
        body.milan-mobile-menu-open #milan-drawer-v81{transform:translateX(0)!important}
        body.milan-mobile-menu-open #milan-drawer-ov-v81{opacity:1!important;visibility:visible!important}
        body.milan-mobile-menu-open{overflow:hidden!important}
        #milan-drawer-v81 .m8-head{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:2px 0 14px!important}
        #milan-drawer-v81 .m8-title{font-size:20px!important;font-weight:800!important;color:#fff!important}
        #milan-drawer-v81 .m8-sub{display:block!important;margin-top:2px!important;font-size:11px!important;color:#7f8fad!important}
        #milan-drawer-v81 .m8-close{width:40px!important;height:40px!important;padding:0!important;border:1px solid #263652!important;border-radius:12px!important;background:#121d33!important;color:#fff!important;font-size:24px!important;cursor:pointer!important}
        #milan-drawer-v81 .m8-mobile-profile{display:block!important;width:auto!important;margin:0 0 14px!important;padding:12px 13px!important;box-sizing:border-box!important;border-radius:14px!important;background:#101b31!important;color:#cdd7ea!important;text-align:center!important}
        #milan-drawer-v81 .m8-mobile-profile .milan-avatar-upload{display:inline-block!important}
        #milan-drawer-v81 .m8-mobile-profile #myAvatar{margin:0 auto!important}
        #milan-drawer-v81 .m8-mobile-profile .profile-stats{display:flex!important;justify-content:space-around!important;margin-top:12px!important;padding-top:12px!important}
        #milan-drawer-v81 .m8-section{margin:0 0 8px!important;color:#7383a3!important;font:800 11px/1 system-ui,sans-serif!important;letter-spacing:.08em!important;text-transform:uppercase!important}
        #milan-drawer-v81 .m8-nav{display:flex!important;flex-direction:column!important;gap:5px!important}
        #milan-drawer-v81 .m8-nav button{width:100%!important;min-height:46px!important;margin:0!important;padding:11px 14px!important;border:1px solid transparent!important;border-radius:12px!important;background:#111c31!important;color:#dce5f5!important;text-align:left!important;font:600 14px/1.25 system-ui,sans-serif!important;cursor:pointer!important}
        #milan-drawer-v81 .m8-nav button.active{background:linear-gradient(90deg,rgba(91,124,250,.2),rgba(91,124,250,.08))!important;border-color:rgba(91,124,250,.3)!important;color:#fff!important}
        #milan-drawer-v81 .m8-nav button.accent{background:linear-gradient(135deg,#6366f1,#8b5cf6)!important;color:#fff!important}
        #milan-drawer-v81 .m8-logout{width:100%!important;min-height:46px!important;margin-top:18px!important;padding:11px 14px!important;border:1px solid #4a2029!important;border-radius:12px!important;background:#25151a!important;color:#fda4af!important;text-align:left!important;font:600 14px/1.25 system-ui,sans-serif!important;cursor:pointer!important}
      }
    `),
        document.head.appendChild(s));
      var p = document.createElement("button");
      ((p.id = "milan-burger-v81"),
        (p.type = "button"),
        p.setAttribute("aria-label", "Open navigation"),
        p.setAttribute("aria-expanded", "false"),
        (p.textContent = "\u2630"),
        t.appendChild(p));
      var k = document.createElement("div");
      ((k.id = "milan-drawer-ov-v81"), document.body.appendChild(k));
      var M = document.createElement("aside");
      ((M.id = "milan-drawer-v81"),
        M.setAttribute("aria-label", "MILAN navigation"),
        M.setAttribute("aria-hidden", "true"),
        document.body.appendChild(M));
      var D = document.createElement("div");
      ((D.className = "m8-head"),
        (D.innerHTML =
          '<div><div class="m8-title">MILAN</div><span class="m8-sub">Your space</span></div>'));
      var y = document.createElement("button");
      ((y.className = "m8-close"),
        (y.type = "button"),
        y.setAttribute("aria-label", "Close navigation"),
        (y.textContent = "\xD7"),
        D.appendChild(y),
        M.appendChild(D));
      var l = document.createElement("div");
      ((l.className = "m8-profile-mount"), M.appendChild(l));
      var g = document.createElement("div");
      ((g.className = "m8-section"),
        (g.textContent = "Navigate"),
        M.appendChild(g));
      var v = document.createElement("nav");
      ((v.className = "m8-nav"),
        v.setAttribute("aria-label", "Primary navigation"),
        M.appendChild(v));
      function x() {
        if (!L) {
          for (
            c ||
            (i.classList.add("m8-mobile-profile"), l.appendChild(i), (c = !0));
            n.firstChild;
          )
            v.appendChild(n.firstChild);
          (n.remove(), (L = !0), (a.style.display = "none"));
        }
      }
      function T() {
        if (L) {
          for (d.insertBefore(n, b); v.firstChild; )
            n.appendChild(v.firstChild);
          (c &&
            (i.classList.remove("m8-mobile-profile"),
            a.insertBefore(i, a.firstChild),
            (c = !1)),
            (L = !1),
            (a.style.display = ""),
            m());
        }
      }
      function r() {
        o.matches ? x() : T();
      }
      function u() {
        o.matches &&
          (document.body.classList.add("milan-mobile-menu-open"),
          M.setAttribute("aria-hidden", "false"),
          p.setAttribute("aria-expanded", "true"));
      }
      function m() {
        (document.body.classList.remove("milan-mobile-menu-open"),
          M.setAttribute("aria-hidden", "true"),
          p.setAttribute("aria-expanded", "false"));
      }
      var w = document.createElement("div");
      ((w.className = "m8-section"),
        (w.style.marginTop = "18px"),
        (w.textContent = "More"),
        M.appendChild(w));
      var f = document.createElement("div");
      ((f.innerHTML =
        '<a href="#" id="milan-voroa-dashboard-link">\u{1F4CA} Dashboard</a><a href="/music">\u{1F3B5} Music</a><a href="/settings">\u2699\uFE0F Settings</a><a href="/about">\u2139\uFE0F About</a>'),
        (f.style.cssText = "display:flex;flex-direction:column;gap:5px"),
        f.querySelectorAll("a").forEach(function (O) {
          ((O.style.cssText =
            "display:flex;align-items:center;min-height:46px;padding:11px 14px;box-sizing:border-box;border:1px solid transparent;border-radius:12px;background:#111c31;color:#dce5f5;text-decoration:none;font:600 14px/1.25 system-ui,sans-serif"),
            O.addEventListener("click", m));
        }),
        M.appendChild(f));
      var S = document.createElement("style");
      ((S.id = "milan-voroa-dashboard-style"),
        (S.textContent =
          "#milan-voroa-dashboard{display:none;position:fixed;inset:0;z-index:5000;overflow:auto;padding:clamp(12px,3vw,28px);background:rgba(3,7,18,.92);backdrop-filter:blur(12px);color:#e8eef9;box-sizing:border-box}#milan-voroa-dashboard *{box-sizing:border-box}#milan-voroa-dashboard .mvd-shell{max-width:1120px;margin:0 auto;padding-bottom:30px}#milan-voroa-dashboard .mvd-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 20px}#milan-voroa-dashboard .mvd-title{font-size:clamp(26px,4vw,38px);font-weight:850;letter-spacing:-.035em;margin:5px 0}#milan-voroa-dashboard .mvd-sub{font-size:12px;color:#96a7c3;line-height:1.6}#milan-voroa-dashboard .mvd-btn{border:1px solid #344864;border-radius:11px;background:#14233b;color:#edf3ff;padding:10px 13px;font-weight:750;cursor:pointer}#milan-voroa-dashboard .mvd-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}#milan-voroa-dashboard .mvd-card{min-width:0;border:1px solid #273a58;border-radius:16px;padding:16px;background:linear-gradient(145deg,#14233c,#0b172c)}#milan-voroa-dashboard .mvd-label{font-size:12px;color:#9cacc6;font-weight:700}#milan-voroa-dashboard .mvd-value{font-size:clamp(25px,3vw,33px);font-weight:850;margin:8px 0 4px;color:#fff}#milan-voroa-dashboard .mvd-note{font-size:11px;line-height:1.5;color:#8294b1}#milan-voroa-dashboard .mvd-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:14px}#milan-voroa-dashboard .mvd-section{font-size:16px;font-weight:800;margin:0 0 6px}#milan-voroa-dashboard .mvd-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-top:1px solid rgba(145,164,197,.14)}#milan-voroa-dashboard .mvd-row:first-child{border-top:0}#milan-voroa-dashboard .mvd-main{min-width:0;overflow-wrap:anywhere}#milan-voroa-dashboard .mvd-row-title{font-size:13px;font-weight:750;color:#edf3ff;overflow-wrap:anywhere}#milan-voroa-dashboard .mvd-meta{font-size:11px;color:#8da0bd;line-height:1.6;margin-top:4px;overflow-wrap:anywhere}#milan-voroa-dashboard .mvd-tag{display:inline-block;font-size:10px;border:1px solid #344966;border-radius:99px;padding:3px 8px;margin-top:5px;color:#bfcde4}#milan-voroa-dashboard .mvd-copy{flex-shrink:0;border:1px solid #344966;border-radius:8px;background:#13243d;color:#dce8fc;padding:7px 9px;font-size:11px;cursor:pointer}#milan-voroa-dashboard .mvd-empty{font-size:13px;line-height:1.7;color:#96a7c3;padding:18px 0}#milan-voroa-dashboard .mvd-status{font-size:12px;color:#98b0ff;min-height:19px}@media(max-width:720px){#milan-voroa-dashboard .mvd-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#milan-voroa-dashboard .mvd-grid{grid-template-columns:1fr}#milan-voroa-dashboard .mvd-card{padding:13px}#milan-voroa-dashboard .mvd-top{align-items:flex-start}}@media(max-width:390px){#milan-voroa-dashboard .mvd-btn{padding:9px 10px}}"),
        document.head.appendChild(S));
      var E = document.createElement("div");
      ((E.id = "milan-voroa-dashboard"),
        E.setAttribute("aria-hidden", "true"),
        (E.innerHTML =
          '<div class="mvd-shell" role="dialog" aria-modal="true" aria-labelledby="mvdTitle"><div class="mvd-top"><div><div class="mvd-sub">MILAN \xB7 WEB5 SPACE</div><h1 class="mvd-title" id="mvdTitle">Your Dashboard</h1><div class="mvd-sub">Your records, uploads and account activity in one place.</div></div><button type="button" class="mvd-btn" id="mvdClose">\u2715 Close</button></div><div class="mvd-status" id="mvdStatus" role="status" aria-live="polite">Ready</div><div class="mvd-metrics" id="mvdMetrics"></div><div class="mvd-grid"><section class="mvd-card"><h2 class="mvd-section">\u{1F5C2}\uFE0F Your records</h2><div class="mvd-sub">Your authenticated account records only.</div><div id="mvdRecords"><div class="mvd-empty">Loading records\u2026</div></div></section><section class="mvd-card"><h2 class="mvd-section">\u{1F558} Recent activity</h2><div class="mvd-sub">Recent events for your account.</div><div id="mvdActivity"><div class="mvd-empty">Loading activity\u2026</div></div></section></div><div class="mvd-card" style="margin-top:14px"><h2 class="mvd-section">Privacy by default</h2><div class="mvd-sub">This dashboard requests records and activity using your existing authenticated session. It does not request other users\u2019 private records. Archive/restore controls are not shown until a real backend workflow exists.</div><div style="margin-top:14px"><button type="button" class="mvd-btn" id="mvdRefresh">\u21BB Refresh dashboard</button></div></div></div>'),
        document.body.appendChild(E));
      function I(O) {
        return String(O ?? "").replace(/[&<>"']/g, function (U) {
          return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }[U];
        });
      }
      function R(O) {
        if (!O) return "Date unavailable";
        var U = new Date(O);
        return Number.isNaN(U.getTime())
          ? "Date unavailable"
          : U.toLocaleString();
      }
      function C(O) {
        var U = {
            "record.created.in.dwn": "Record created",
            "record.updated.in.dwn": "Record updated",
            "record.deleted.from.dwn": "Record deleted",
            "record.permissions.updated.in.dwn": "Record permissions changed",
            "record.shared.from.dwn": "Record shared",
            "media.record.chunked.to.dwn": "Media upload completed",
            "media.record.streamed.to.dwn": "Media upload completed",
            "records.imported.to.dwn": "Records imported",
            "profile.updated": "Profile updated",
            "settings.account_updated": "Account settings updated",
            "settings.privacy_updated": "Privacy settings updated",
            "settings.password_changed": "Password changed",
          },
          j = String(O || "");
        return (
          U[j] ||
          j.replace(/[._]+/g, " ").replace(/\b\w/g, function (V) {
            return V.toUpperCase();
          }) ||
          "Account activity"
        );
      }
      async function N(O) {
        var U = "";
        try {
          U = String(localStorage.getItem("milan_token") || "").trim();
        } catch {}
        if (!U) throw new Error("Please sign in to view your dashboard.");
        var j = await fetch("/api" + O, {
            method: "GET",
            credentials: "same-origin",
            headers: {
              Accept: "application/json",
              Authorization: "Bearer " + U,
            },
          }),
          V = await j.json().catch(function () {
            return {};
          });
        if (!j.ok) {
          var J = new Error(V.error || "Request failed (" + j.status + ")");
          throw ((J.status = j.status), J);
        }
        return V;
      }
      function P(O, U, j) {
        return (
          '<div class="mvd-card"><div class="mvd-label">' +
          I(O) +
          '</div><div class="mvd-value">' +
          I(U) +
          '</div><div class="mvd-note">' +
          I(j) +
          "</div></div>"
        );
      }
      function q(O) {
        var U = document.getElementById("mvdRecords");
        if (!O.length) {
          U.innerHTML =
            '<div class="mvd-empty">No records returned for your account yet.</div>';
          return;
        }
        U.innerHTML = O.slice(0, 12)
          .map(function (j) {
            var V = String(j.id || j.dwnRecordId || ""),
              J = String(j.accessMode || (j.published ? "public" : "private"));
            return (
              '<div class="mvd-row"><div class="mvd-main"><div class="mvd-row-title">' +
              I(j.title || j.schema || "Untitled record") +
              '</div><div class="mvd-meta">' +
              I(j.dataFormat || "Record") +
              " \xB7 " +
              I(R(j.dateModified || j.dateCreated)) +
              '</div><span class="mvd-tag">' +
              I(J.replace(/_/g, " ")) +
              '</span></div><button type="button" class="mvd-copy" data-mvd-copy="' +
              I(V) +
              '">Copy ID</button></div>'
            );
          })
          .join("");
      }
      function H(O) {
        var U = document.getElementById("mvdActivity");
        if (!O.length) {
          U.innerHTML =
            '<div class="mvd-empty">No account activity has been recorded yet.</div>';
          return;
        }
        U.innerHTML = O.slice(0, 12)
          .map(function (j) {
            return (
              '<div class="mvd-row"><div class="mvd-main"><div class="mvd-row-title">' +
              I(C(j.action)) +
              '</div><div class="mvd-meta">' +
              I(R(j.at)) +
              "</div></div></div>"
            );
          })
          .join("");
      }
      async function F() {
        var O = document.getElementById("mvdStatus");
        O.textContent = "Loading your records and activity\u2026";
        var U = await Promise.allSettled([
            N("/records?dbPage=1&limit=100"),
            N("/records/stats"),
            N("/activity"),
          ]),
          j =
            U[0].status === "fulfilled" && Array.isArray(U[0].value)
              ? U[0].value
              : [],
          V = U[1].status === "fulfilled" ? U[1].value : {},
          J =
            U[2].status === "fulfilled" && Array.isArray(U[2].value)
              ? U[2].value
              : [],
          G = U.filter(function (ae) {
            return ae.status === "rejected";
          }),
          Z = J.filter(function (ae) {
            return /media\.record\.(chunked|streamed)\.to\.dwn/.test(
              String(ae.action || ""),
            );
          }).length,
          Q = Number.isFinite(Number(V.total)) ? Number(V.total) : j.length,
          ie = Number.isFinite(Number(V.private)) ? Number(V.private) : 0,
          X = Number.isFinite(Number(V.public)) ? Number(V.public) : 0;
        ((document.getElementById("mvdMetrics").innerHTML = [
          P("Your records", Q, "Reported by your records API"),
          P("Private records", ie, "Visible only to you"),
          P("Public records", X, "Records marked public"),
          P("Recent media uploads", Z, "Within returned activity history"),
        ].join("")),
          q(j),
          H(J),
          (O.textContent = G.length
            ? "Some dashboard data could not be loaded. Refresh to retry."
            : "Updated " + R(new Date().toISOString())));
      }
      function W() {
        ((E.style.display = "block"),
          E.setAttribute("aria-hidden", "false"),
          F().catch(function () {
            document.getElementById("mvdStatus").textContent =
              "Could not load dashboard. Please try refresh.";
          }));
      }
      function h() {
        ((E.style.display = "none"), E.setAttribute("aria-hidden", "true"));
      }
      var A = document.getElementById("milan-voroa-dashboard-link");
      (A &&
        A.addEventListener("click", function (O) {
          (O.preventDefault(), m(), W());
        }),
        document.getElementById("mvdClose").addEventListener("click", h),
        document
          .getElementById("mvdRefresh")
          .addEventListener("click", function () {
            F().catch(function () {
              document.getElementById("mvdStatus").textContent =
                "Refresh failed. Please try again.";
            });
          }),
        E.addEventListener("click", function (O) {
          O.target === E && h();
          var U = O.target.closest("[data-mvd-copy]");
          if (U) {
            var j = U.getAttribute("data-mvd-copy") || "";
            j &&
              (navigator.clipboard && navigator.clipboard.writeText
                ? navigator.clipboard
                    .writeText(j)
                    .then(function () {
                      document.getElementById("mvdStatus").textContent =
                        "Record ID copied.";
                    })
                    .catch(function () {
                      window.prompt("Copy record ID", j);
                    })
                : window.prompt("Copy record ID", j));
          }
        }),
        document.addEventListener("keydown", function (O) {
          O.key === "Escape" && E.style.display === "block" && h();
        }));
      var _ = document.createElement("button");
      ((_.className = "m8-logout"),
        (_.type = "button"),
        (_.textContent = "\u238B Log out"),
        M.appendChild(_),
        p.addEventListener("click", function () {
          document.body.classList.contains("milan-mobile-menu-open")
            ? m()
            : u();
        }),
        y.addEventListener("click", m),
        k.addEventListener("click", m),
        v.addEventListener("click", function () {
          setTimeout(m, 60);
        }),
        _.addEventListener("click", function () {
          var O = document.getElementById("logoutBtn");
          O ? O.click() : location.pathname !== "/" && (location.href = "/");
        }),
        document.addEventListener("keydown", function (O) {
          O.key === "Escape" && m();
        }),
        o.addEventListener
          ? o.addEventListener("change", r)
          : o.addListener && o.addListener(r),
        r());
    });
  })(),
  (function () {
    "use strict";
    if (window.__milanModernUploadV1) return;
    window.__milanModernUploadV1 = !0;
    var e = "#4f7cf6",
      t = document.createElement("style");
    ((t.textContent = [
      ".milan-dropzone{position:relative;border:1.5px dashed rgba(148,163,196,.32);border-radius:16px;background:rgba(148,163,196,.04);padding:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;cursor:pointer;transition:border-color .18s,background .18s;text-align:center;min-height:96px}",
      ".milan-dropzone:hover{border-color:rgba(79,124,246,.5);background:rgba(79,124,246,.06)}",
      ".milan-dropzone.dragover{border-color:" +
        e +
        ";background:rgba(79,124,246,.12)}",
      ".milan-dz-icon{font-size:26px;opacity:.8}",
      ".milan-dz-title{font-weight:650;font-size:14px;color:var(--text,#eef1f8)}",
      ".milan-dz-sub{font-size:12px;color:var(--muted,#97a2bd)}",
      ".milan-dz-browse{color:" +
        e +
        ";text-decoration:underline;cursor:pointer}",
      ".milan-dz-preview{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px solid rgba(148,163,196,.18);border-radius:14px;background:rgba(148,163,196,.05)}",
      ".milan-dz-thumb{width:54px;height:54px;border-radius:11px;object-fit:cover;background:#0d1322;flex-shrink:0;display:grid;place-items:center;font-size:22px;color:var(--muted,#97a2bd)}",
      ".milan-dz-meta{flex:1;min-width:0}",
      ".milan-dz-meta b{display:block;font-size:13px;color:var(--text,#eef1f8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".milan-dz-meta span{font-size:12px;color:var(--muted,#97a2bd)}",
      ".milan-dz-remove{background:transparent;border:1px solid rgba(148,163,196,.25);color:var(--muted,#97a2bd);border-radius:10px;padding:6px 10px;font-size:12px;cursor:pointer;flex-shrink:0}",
      ".milan-dz-remove:hover{color:#e5645f;border-color:rgba(229,100,95,.4)}",
      ".milan-ai-assist{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px;align-items:center}",
      ".milan-ai-assist .lbl{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#97a2bd);margin-right:2px}",
      ".milan-ai-btn{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:600;padding:7px 12px;border-radius:10px;border:1px solid rgba(148,163,196,.22);background:rgba(148,163,196,.05);color:var(--text,#eef1f8);cursor:pointer;transition:.15s}",
      ".milan-ai-btn:hover{border-color:rgba(79,124,246,.5);background:rgba(79,124,246,.08);color:#9fc0ff}",
      ".milan-ai-btn:disabled{opacity:.55;cursor:wait}",
      ".milan-ai-hint{font-size:11px;color:var(--muted,#97a2bd);width:100%;margin-top:2px}",
    ].join("")),
      document.head.appendChild(t));
    function a(c) {
      if (((c = Number(c || 0)), !c)) return "";
      for (
        var s = ["B", "KB", "MB", "GB"], p = 0;
        c >= 1024 && p < s.length - 1;
      )
        ((c /= 1024), p++);
      return c.toFixed(p ? 1 : 0) + " " + s[p];
    }
    function n(c) {
      return (
        (c = c || ""),
        c.indexOf("image/") === 0
          ? "\u{1F5BC}\uFE0F"
          : c.indexOf("video/") === 0
            ? "\u{1F3AC}"
            : c.indexOf("audio/") === 0
              ? "\u{1F3A7}"
              : c.indexOf("pdf") >= 0
                ? "\u{1F4C4}"
                : "\u{1F4CE}"
      );
    }
    function i() {
      return document.querySelector(".composer");
    }
    function o() {
      return (
        document.querySelector(".composer textarea") ||
        document.getElementById("postText")
      );
    }
    function d() {
      var c = document.getElementById("mediaFile");
      if (!c || c.dataset.milanDz === "1") return;
      ((c.dataset.milanDz = "1"), (c.style.display = "none"));
      var s = document.createElement("div");
      ((s.className = "milan-dropzone"),
        s.setAttribute("role", "button"),
        s.setAttribute("tabindex", "0"),
        (s.innerHTML =
          '<div class="milan-dz-icon">\u2B06\uFE0F</div><div class="milan-dz-title">Add a photo, video or file</div><div class="milan-dz-sub">Drag &amp; drop here, or <span class="milan-dz-browse">browse</span></div>'));
      var p = document.createElement("div");
      ((p.className = "milan-dz-preview"),
        (p.style.display = "none"),
        c.parentNode.insertBefore(s, c),
        c.parentNode.insertBefore(p, c.nextSibling));
      function k(y) {
        if (!y) {
          ((p.style.display = "none"), (s.style.display = "flex"));
          return;
        }
        ((s.style.display = "none"), (p.style.display = "flex"));
        var l;
        if (y.type && y.type.indexOf("image/") === 0) {
          var g = URL.createObjectURL(y);
          l = '<img class="milan-dz-thumb" src="' + g + '" alt="preview">';
        } else l = '<div class="milan-dz-thumb">' + n(y.type) + "</div>";
        ((p.innerHTML =
          l +
          '<div class="milan-dz-meta"><b></b><span>' +
          (y.type || "file") +
          (y.size ? " \u2022 " + a(y.size) : "") +
          '</span></div><button type="button" class="milan-dz-remove">Remove</button>'),
          (p.querySelector("b").textContent = y.name || "Selected file"),
          (p.querySelector(".milan-dz-remove").onclick = function () {
            try {
              c.value = "";
            } catch {}
            k(null);
          }));
      }
      function M(y) {
        if (!(!y || !y.length)) {
          try {
            var l = new DataTransfer();
            (l.items.add(y[0]), (c.files = l.files));
          } catch {}
          k(y[0]);
        }
      }
      (s.addEventListener("click", function () {
        c.click();
      }),
        s.addEventListener("keydown", function (y) {
          (y.key === "Enter" || y.key === " ") &&
            (y.preventDefault(), c.click());
        }),
        c.addEventListener("change", function () {
          c.files && c.files[0] && k(c.files[0]);
        }),
        ["dragenter", "dragover"].forEach(function (y) {
          s.addEventListener(y, function (l) {
            (l.preventDefault(),
              l.stopPropagation(),
              s.classList.add("dragover"));
          });
        }),
        ["dragleave", "drop"].forEach(function (y) {
          s.addEventListener(y, function (l) {
            (l.preventDefault(),
              l.stopPropagation(),
              s.classList.remove("dragover"));
          });
        }),
        s.addEventListener("drop", function (y) {
          var l = y.dataTransfer && y.dataTransfer.files;
          l && l.length && M(l);
        }));
      var D = document.getElementById("publishBtn");
      D &&
        D.addEventListener("click", function () {
          setTimeout(function () {
            c.value || k(null);
          }, 1500);
        });
    }
    function b() {
      var c = i();
      if (!(!c || c.dataset.milanAssist === "1")) {
        c.dataset.milanAssist = "1";
        var s = o();
        if (s) {
          var p = document.createElement("div");
          ((p.className = "milan-ai-assist"),
            (p.innerHTML =
              '<span class="lbl">AI help</span><button type="button" class="milan-ai-btn" data-act="improve">\u2728 Improve</button><button type="button" class="milan-ai-btn" data-act="shorten">\u2702\uFE0F Shorten</button><button type="button" class="milan-ai-btn" data-act="fix">\u2713 Fix grammar</button><button type="button" class="milan-ai-btn" data-act="hashtags"># Hashtags</button><button type="button" class="milan-ai-btn" data-act="ideas">\u{1F4A1} Ideas</button><div class="milan-ai-hint"></div>'),
            s.parentNode.insertBefore(p, s.nextSibling));
          var k = p.querySelector(".milan-ai-hint");
          p.querySelectorAll(".milan-ai-btn").forEach(function (M) {
            M.addEventListener("click", function () {
              var D = M.dataset.act,
                y = (s.value || "").trim();
              if (!y && D !== "ideas") {
                k.textContent = "Write something first, then let AI help.";
                return;
              }
              var l = M.textContent;
              (p.querySelectorAll(".milan-ai-btn").forEach(function (g) {
                g.disabled = !0;
              }),
                (M.textContent = "\u2026"),
                (k.textContent = "Thinking\u2026"),
                fetch("/api/ai/assist", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ text: y, action: D }),
                })
                  .then(function (g) {
                    return g.json();
                  })
                  .then(function (g) {
                    if (!g.success)
                      throw new Error(g.error || "AI unavailable");
                    var v = (g.result || "").trim();
                    if (!v) {
                      k.textContent = g.note || "Nothing to suggest.";
                      return;
                    }
                    (D === "hashtags"
                      ? (s.value =
                          (y
                            ? y.replace(/\s+$/, "") +
                              `

`
                            : "") + v)
                      : (s.value = v),
                      s.dispatchEvent(new Event("input", { bubbles: !0 })),
                      (k.textContent =
                        g.ai === !1
                          ? "Done (built-in suggestion \u2014 add an AI key for smarter results)."
                          : "Done \u2713"));
                    try {
                      s.focus();
                    } catch {}
                  })
                  .catch(function (g) {
                    k.textContent = g.message || "AI is unavailable right now.";
                  })
                  .finally(function () {
                    (p.querySelectorAll(".milan-ai-btn").forEach(function (g) {
                      g.disabled = !1;
                    }),
                      (M.textContent = l));
                  }));
            });
          });
        }
      }
    }
    function L() {
      (d(), b());
    }
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", function () {
          setTimeout(L, 300);
        })
      : setTimeout(L, 300),
      setTimeout(L, 1200),
      setTimeout(L, 3e3));
  })(),
  (function () {
    "use strict";
    if (window.__milanMoreMenu) return;
    window.__milanMoreMenu = !0;
    var e =
      ".mm-more-btn{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin-top:6px;padding:11px 14px;border:1px solid rgba(255,255,255,.10);border-radius:12px;background:rgba(255,255,255,.04);color:#c2c8de;font-weight:700;font-size:14px;cursor:pointer;transition:background .16s,color .16s}.mm-more-btn:hover{background:rgba(255,255,255,.08);color:#f3f4fb}.mm-caret{transition:transform .2s ease;font-size:12px;opacity:.8}.mm-more-btn.mm-open .mm-caret{transform:rotate(180deg)}.mm-extra{display:grid;gap:4px;overflow:hidden;max-height:0;opacity:0;transition:max-height .28s cubic-bezier(.22,1,.36,1),opacity .2s ease,margin .2s ease;margin-top:0}.mm-extra.mm-show{max-height:460px;opacity:1;margin-top:4px}";
    function t() {
      if (!document.getElementById("mm-style")) {
        var o = document.createElement("style");
        ((o.id = "mm-style"),
          (o.textContent = e),
          document.head.appendChild(o));
      }
    }
    function a() {
      try {
        var o =
          document.querySelector("#appView .card.menu") ||
          document.querySelector(".card.menu");
        if (!o) return !1;
        if (o.querySelector(".mm-more-btn")) return !0;
        var d = Array.prototype.slice.call(o.children).filter(function (p) {
          return (
            p.tagName === "BUTTON" ||
            (p.classList && p.classList.contains("mp-side-btn"))
          );
        });
        if (d.length < 6) return !0;
        var b = d.filter(function (p) {
          return !p.hasAttribute("data-scope");
        });
        if (b.length < 2) return !0;
        var L = document.createElement("div");
        ((L.className = "mm-extra"),
          b.forEach(function (p) {
            L.appendChild(p);
          }));
        var c = document.createElement("button");
        ((c.type = "button"),
          (c.className = "mm-more-btn"),
          (c.innerHTML =
            '<span>More</span><span class="mm-caret">\u25BE</span>'));
        var s = !1;
        return (
          c.addEventListener("click", function () {
            ((s = !s),
              L.classList.toggle("mm-show", s),
              c.classList.toggle("mm-open", s),
              (c.querySelector("span").textContent = s ? "Less" : "More"));
          }),
          o.appendChild(c),
          o.appendChild(L),
          !0
        );
      } catch {
        return !0;
      }
    }
    function n() {
      try {
        var o = document.getElementById("milan-install-btn");
        o && o.remove();
        for (
          var d = document.querySelectorAll(
              "body > button, body > a, body > div",
            ),
            b = 0;
          b < d.length;
          b++
        ) {
          var L = (d[b].textContent || "").replace(/\s+/g, " ").trim();
          /^[⬇️📲\s]*install milan/i.test(L) &&
            L.length < 30 &&
            d[b].children.length <= 2 &&
            d[b].remove();
        }
      } catch {}
    }
    function i() {
      (t(), a(), n());
      try {
        var o = new MutationObserver(function () {
          (a(), n());
        });
        o.observe(document.body, { childList: !0, subtree: !0 });
      } catch {}
      var d = 0,
        b = setInterval(function () {
          (n(), (a() || ++d > 40) && clearInterval(b));
        }, 600);
    }
    window.__milanAppReady
      ? i()
      : window.addEventListener("milan:app-ready", i, { once: !0 });
  })(),
  (function () {
    "use strict";
    if (window.__milanPolish) return;
    window.__milanPolish = !0;
    function e(i) {
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", i)
        : i();
    }
    var t = function (i) {
      window.milanToast && window.milanToast(i);
    };
    e(function () {
      (a(), n());
    });
    function a() {
      var i = window.innerHeight || 800;
      document.querySelectorAll("img").forEach(function (o) {
        o.hasAttribute("decoding") || (o.decoding = "async");
        try {
          !o.hasAttribute("loading") &&
            o.getBoundingClientRect().top > i * 1.25 &&
            (o.loading = "lazy");
        } catch {}
      });
    }
    function n() {
      function i(o) {
        var d = document.getElementById("milan-offline");
        o && !d
          ? ((d = document.createElement("div")),
            (d.id = "milan-offline"),
            d.setAttribute("role", "status"),
            (d.textContent =
              "\u26A0 You're offline \u2014 we'll reconnect and sync automatically."),
            document.body.appendChild(d))
          : !o && d && d.remove();
      }
      (window.addEventListener("offline", function () {
        (i(!0), t("You're offline"));
      }),
        window.addEventListener("online", function () {
          (i(!1), t("Back online"));
        }),
        navigator.onLine === !1 && i(!0));
    }
  })(),
  (function () {
    "use strict";
    var e = "/milan-image-worker.js",
      t = null,
      a = 0,
      n = {};
    function i() {
      return (
        typeof Worker < "u" &&
        typeof OffscreenCanvas < "u" &&
        typeof createImageBitmap == "function"
      );
    }
    function o() {
      if (t) return t;
      try {
        ((t = new Worker(e)),
          (t.onmessage = function (s) {
            var p = s.data || {},
              k = n[p.id];
            k && (delete n[p.id], k(p));
          }),
          (t.onerror = function () {
            Object.keys(n).forEach(function (s) {
              var p = n[s];
              (delete n[s], p({ ok: !1, error: "worker error" }));
            });
            try {
              t.terminate();
            } catch {}
            t = null;
          }));
      } catch {
        t = null;
      }
      return t;
    }
    function d(s, p) {
      return (
        (p = p || {}),
        new Promise(function (k, M) {
          var D = o();
          if (!D) return M(new Error("worker unavailable"));
          var y = ++a;
          n[y] = function (l) {
            l && l.ok
              ? k(l.dataUrl)
              : M(new Error((l && l.error) || "compress failed"));
          };
          try {
            D.postMessage({
              id: y,
              blob: s,
              maxDim: p.maxDim || 512,
              quality: p.quality || 0.82,
              mime: p.mime || "image/jpeg",
            });
          } catch (l) {
            (delete n[y], M(l));
          }
        })
      );
    }
    function b(s) {
      return new Promise(function (p, k) {
        var M = new FileReader();
        ((M.onload = function () {
          p(M.result);
        }),
          (M.onerror = k),
          M.readAsDataURL(s));
      });
    }
    var L = window.fileToDataUrl;
    ((window.fileToDataUrl = function (s) {
      return s && /^image\//.test(s.type || "") && i()
        ? d(s).catch(function () {
            return (L || b)(s);
          })
        : (L || b)(s);
    }),
      (window.milanCompressImage = function (s, p) {
        return s && /^image\//.test(s.type || "") && i()
          ? d(s, p).catch(function () {
              return b(s);
            })
          : b(s);
      }),
      typeof window.milanDebounce != "function" &&
        (window.milanDebounce = function (s, p) {
          var k;
          return (
            (p = p || 300),
            function () {
              var M = this,
                D = arguments;
              (clearTimeout(k),
                (k = setTimeout(function () {
                  s.apply(M, D);
                }, p)));
            }
          );
        }));
    function c() {
      var s = document.getElementById("mediaFile");
      if (!(!s || s.dataset.milanDebounced === "1")) {
        s.dataset.milanDebounced = "1";
        var p = window.milanDebounce(function () {
          try {
            s.files &&
              s.files[0] &&
              s.dispatchEvent(
                new CustomEvent("milan:file-settled", { bubbles: !0 }),
              );
          } catch {}
        }, 250);
        s.addEventListener("change", p);
      }
    }
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", function () {
          setTimeout(c, 400);
        })
      : setTimeout(c, 400);
    try {
      console.log(
        "%c[MILAN Speed] image worker + debounce ready",
        "color:#10b981;font-weight:800;",
      );
    } catch {}
  })(),
  (function () {
    "use strict";
    document.documentElement.classList.add("milan");
    function e(c, s) {
      return (s || document).querySelector(c);
    }
    function t(c, s, p) {
      var k = document.createElement(c);
      return (s && (k.className = s), p != null && (k.innerHTML = p), k);
    }
    function a() {
      var c = e(".navlinks");
      if (!(!c || e("#milan-status"))) {
        var s = t("div");
        ((s.id = "milan-status"),
          (s.innerHTML =
            '<div class="st"><span class="dot"></span>Cloud DWN: <span class="ok">Online</span></div><div class="st"><span class="dot"></span>AI: <span class="ok">Ready</span></div><div class="st"><span class="dot"></span>DWN: <span class="ok">On</span></div>'),
          (c.innerHTML = ""),
          c.appendChild(s));
      }
    }
    function n() {
      var c = e(".topActions");
      if (!(!c || e("#milan-userbtn"))) {
        var s = (e("#myName") && e("#myName").textContent) || "NP",
          p =
            s
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map(function (D) {
                return D[0] || "";
              })
              .join("")
              .toUpperCase() || "NP",
          k = t("button");
        ((k.id = "milan-userbtn"),
          (k.innerHTML =
            '<span class="av">' + p + "</span><span>\u25BE</span>"),
          c.appendChild(k));
        var M = t("div");
        ((M.id = "milan-menu"),
          (M.innerHTML =
            '<button data-act="usage">\u{1F4CA} Usage Stats</button><button data-act="admin">\u2699\uFE0F Admin Panel</button><div class="sep"></div><button data-act="logout">\u2934 Logout</button>'),
          document.body.appendChild(M),
          k.addEventListener("click", function (D) {
            (D.stopPropagation(), M.classList.toggle("open"));
          }),
          document.addEventListener("click", function () {
            M.classList.remove("open");
          }),
          M.addEventListener("click", function (D) {
            var y = D.target.closest("button");
            if (y) {
              M.classList.remove("open");
              var l = y.dataset.act;
              if (l === "logout") {
                var g = e("#logoutBtn");
                g && g.click();
              } else if (l === "usage") {
                var v = e("#milan-usage-btn");
                v ? v.click() : (window.location.href = "/admin-users");
              } else l === "admin" && (window.location.href = "/admin-users");
            }
          }));
      }
    }
    function i() {
      var c = e(".leftRail .profileCard");
      if (!(!c || e("#milan-viewprofile"))) {
        var s = e("#myEmail", c),
          p = t("a");
        ((p.id = "milan-viewprofile"),
          (p.href = "javascript:void 0"),
          (p.textContent = "View Profile"),
          (p.style.cssText = "display:block;margin-top:6px;"),
          (p.onclick = function () {
            var k = e("#profileBtn");
            k && k.click();
          }),
          s && s.parentNode
            ? s.parentNode.insertBefore(p, s.nextSibling)
            : c.appendChild(p));
      }
    }
    var o = {
      feed: "\u{1F3E0}",
      home: "\u{1F3E0}",
      all: "\u{1F3E0}",
      myfeed: "\u{1F4E1}",
      "my feed": "\u{1F4E1}",
      explore: "\u{1F9ED}",
      people: "\u{1F465}",
      groups: "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}",
      files: "\u{1F4C4}",
      settings: "\u2699\uFE0F",
      profile: "\u{1F464}",
    };
    function d() {
      var c = document.querySelectorAll(".menu button");
      c.forEach(function (s) {
        if (s.dataset.v72ico !== "1") {
          s.dataset.v72ico = "1";
          var p = (s.textContent || "").trim().toLowerCase(),
            k = o[p] || o[p.replace(/\s+/g, "")] || "\u2022";
          /^\p{Emoji}/u.test(s.textContent.trim()) ||
            (s.innerHTML =
              '<span style="width:22px;display:inline-block;text-align:center">' +
              k +
              "</span>" +
              s.innerHTML);
        }
      });
    }
    function b() {
      var c = e(".leftRail");
      if (!c || e("#milan-sysstatus")) return;
      function s(M) {
        var D = document.getElementById(M);
        return (D && D.textContent) || "0";
      }
      var p = t("div");
      ((p.id = "milan-sysstatus"),
        (p.innerHTML =
          '<h4>System Status</h4><div class="row"><span>People:</span><b id="v72-ppl">' +
          s("peopleCount") +
          '</b></div><div class="row"><span>Posts:</span><b id="v72-posts">' +
          s("postCount") +
          '</b></div><div class="row"><span>Visible Posts:</span><b id="v72-vis">' +
          s("postCount") +
          '</b></div><div class="row"><span>Alerts:</span><b id="v72-alerts">' +
          s("notifCount") +
          "</b></div>"),
        c.appendChild(p));
      var k = function () {
        var M = {
          "v72-ppl": "peopleCount",
          "v72-posts": "postCount",
          "v72-vis": "postCount",
          "v72-alerts": "notifCount",
        };
        Object.keys(M).forEach(function (D) {
          var y = document.getElementById(D),
            l = document.getElementById(M[D]);
          y && l && (y.textContent = l.textContent || "0");
        });
      };
      setInterval(k, 4e3);
    }
    function L() {
      try {
        a();
      } catch {}
      try {
        n();
      } catch {}
      try {
        i();
      } catch {}
      try {
        d();
      } catch {}
      try {
        b();
      } catch {}
    }
    (document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", function () {
          setTimeout(L, 300);
        })
      : setTimeout(L, 300),
      setTimeout(L, 1200),
      setTimeout(L, 2500));
    try {
      console.log("%c[MILAN V7.2] UI active", "color:#3b82f6;font-weight:800;");
    } catch {}
  })());
/*!
 * MILAN — YouTube to Feed
 *  1) Composer "🎬 YouTube" button: search any video by name and add it to your post.
 *  2) Feed enhancer: any YouTube link in a post renders as a responsive embedded player.
 *  Same on desktop and mobile/PWA. Uses the app's /api/music/search proxy.
 */ (function () {
  "use strict";
  if (window.__milanYtFeed) return;
  window.__milanYtFeed = !0;
  function e(m) {
    var w = String(m || "").match(
      /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
    );
    return w ? w[1] : null;
  }
  function t(m) {
    return String(m ?? "").replace(/[&<>"']/g, function (w) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[w];
    });
  }
  var a =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            function (m) {
              m.forEach(function (w) {
                if (w.isIntersecting) {
                  var f = w.target,
                    S = f.getAttribute("data-bg");
                  (S &&
                    ((f.style.backgroundImage = "url(" + S + ")"),
                    f.removeAttribute("data-bg")),
                    a.unobserve(f));
                }
              });
            },
            { rootMargin: "300px" },
          )
        : null,
    n = null,
    i = null;
  function o() {
    if (n) return n;
    ((n = document.createElement("audio")),
      (n.preload = "none"),
      document.body.appendChild(n));
    var m = function () {
      if (i) {
        var w = i.querySelector(".myt-pp");
        if (
          (w && (w.textContent = n.paused ? "\u25B6" : "\u23F8"),
          "mediaSession" in navigator)
        )
          try {
            navigator.mediaSession.playbackState = n.paused
              ? "paused"
              : "playing";
          } catch {}
      }
    };
    if (
      (n.addEventListener("play", m),
      n.addEventListener("pause", m),
      "mediaSession" in navigator)
    )
      try {
        (navigator.mediaSession.setActionHandler("play", function () {
          n.play().catch(function () {});
        }),
          navigator.mediaSession.setActionHandler("pause", function () {
            n.pause();
          }));
      } catch {}
    return n;
  }
  function d() {
    if (n) {
      try {
        (n.pause(), n.removeAttribute("src"), n.load());
      } catch {}
      i = null;
    }
  }
  function b(m) {
    var w = m.closest(".post,[data-post],.feedItem"),
      f = w && w.querySelector(".postTitle,.post-title,.title");
    return (f && f.textContent.trim()) || "YouTube audio";
  }
  function L(m, w) {
    (m.classList.add("facade"),
      (m.style.cursor = "pointer"),
      (m.style.backgroundImage =
        "url(https://i.ytimg.com/vi/" + w + "/hqdefault.jpg)"),
      (m.innerHTML =
        '<div class="myt-grad"></div><div class="myt-play">\u25B6</div><div class="myt-badge">\u25B6 YouTube</div><div class="myt-abadge" title="Listen with the screen off">\u{1F3A7} Audio</div>'));
  }
  function c(m, w) {
    (m.classList.remove("facade"),
      (m.style.cursor = "default"),
      (m.style.backgroundImage = "none"),
      (m.innerHTML =
        '<iframe src="https://www.youtube-nocookie.com/embed/' +
        w +
        '?autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1&mbg=1" title="YouTube video" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><button class="myt-bg" type="button" title="Listen in background">\u{1F3A7}</button>'));
  }
  function s(m, w) {
    if (i && i !== m) {
      var f = i.getAttribute("data-myt-id");
      L(i, f);
    }
    var S = o();
    ((i = m),
      m.classList.remove("facade"),
      (m.style.cursor = "default"),
      (m.style.backgroundImage =
        "url(https://i.ytimg.com/vi/" + w + "/hqdefault.jpg)"));
    var E = b(m);
    if (
      ((m.innerHTML =
        '<div class="myt-grad"></div><div class="myt-audio">\u{1F3A7}<span class="tt">' +
        t(E) +
        '</span><button class="myt-pp" type="button" title="Play / pause">\u23F8</button><button class="myt-vv" type="button" title="Watch video">\u25B6 Video</button></div><div class="myt-badge">\u{1F3A7} Background audio \u2014 keeps playing when you leave</div>'),
      (S.onerror = function () {
        if (i === m) {
          var I = m.querySelector(".tt");
          (I &&
            (I.textContent = "Audio unavailable \u2014 opening video\u2026"),
            setTimeout(function () {
              i === m && (d(), c(m, w));
            }, 1e3));
        }
      }),
      (S.src = "/api/music/stream/" + w),
      S.play().catch(function () {}),
      "mediaSession" in navigator)
    )
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: E,
          artist: "MILAN",
          album: "MILAN Feed",
          artwork: [
            {
              src: "https://i.ytimg.com/vi/" + w + "/hqdefault.jpg",
              sizes: "480x360",
              type: "image/jpeg",
            },
          ],
        });
      } catch {}
  }
  function p(m) {
    var w = document.createElement("div");
    ((w.className = "myt-embed"),
      w.setAttribute("data-myt-id", m),
      (w.style.cssText =
        "position:relative;width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;margin-top:10px;cursor:pointer;border:1px solid rgba(255,255,255,.08);background:#000 center/cover no-repeat"));
    var f = "https://i.ytimg.com/vi/" + m + "/hqdefault.jpg";
    return (
      L(w, m),
      a &&
        ((w.style.backgroundImage = "none"),
        w.setAttribute("data-bg", f),
        a.observe(w)),
      w.addEventListener("click", function (S) {
        if (S.target.closest(".myt-abadge") || S.target.closest(".myt-bg")) {
          (S.stopPropagation(), s(w, m));
          return;
        }
        if (S.target.closest(".myt-pp")) {
          var E = o();
          E.paused ? E.play().catch(function () {}) : E.pause();
          return;
        }
        if (S.target.closest(".myt-vv")) {
          (d(), c(w, m));
          return;
        }
        w.classList.contains("facade") && c(w, m);
      }),
      w
    );
  }
  function k(m) {
    var w = (m || document).querySelectorAll(
      ".post:not([data-myt]),[data-post]:not([data-myt]),.feedItem:not([data-myt])",
    );
    Array.prototype.forEach.call(w, function (f) {
      f.setAttribute("data-myt", "1");
      var S = null,
        E = f.querySelector('a[href*="youtu"]');
      if (
        (E && (S = e(E.getAttribute("href"))),
        S || (S = e(f.textContent || "")),
        !!S && !f.querySelector(".myt-embed"))
      ) {
        try {
          for (
            var I = document.createTreeWalker(f, NodeFilter.SHOW_TEXT, {
                acceptNode: function (P) {
                  return !P.nodeValue ||
                    !/youtube\.com\/|youtu\.be\//i.test(P.nodeValue)
                    ? NodeFilter.FILTER_REJECT
                    : NodeFilter.FILTER_ACCEPT;
                },
              }),
              R = [],
              C;
            (C = I.nextNode());
          )
            R.push(C);
          R.forEach(function (P) {
            P.nodeValue = P.nodeValue.replace(
              /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)[A-Za-z0-9_-]{11}(?:[^\s]*)?|youtu\.be\/[A-Za-z0-9_-]{11}(?:[^\s]*)?)/gi,
              "",
            );
          });
        } catch {}
        E &&
          ((E.style.display = "none"), E.setAttribute("aria-hidden", "true"));
        var N =
          f.querySelector(
            ".postText, .postBody, .post-body, .text, .caption, .body",
          ) || f;
        N.appendChild(p(S));
      }
    });
  }
  function M() {
    var m =
      document.getElementById("feed") ||
      document.querySelector(".feed") ||
      document.body;
    k(document);
    try {
      var w = new MutationObserver(function () {
        k(m);
      });
      w.observe(m, { childList: !0, subtree: !0 });
    } catch {}
    setInterval(function () {
      k(document);
    }, 4e3);
  }
  var D = [
      ".myt-add{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#e7ecff;border-radius:11px;padding:8px 13px;font:700 12.5px Inter,system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;margin:4px 6px 4px 0}",
      ".myt-add:hover{border-color:rgba(216,179,90,.5);color:#fff}",
      ".myt-ov{position:fixed;inset:0;z-index:100000;display:none;align-items:flex-start;justify-content:center;background:rgba(8,9,14,.7);backdrop-filter:blur(8px);padding:40px 14px}",
      ".myt-ov.show{display:flex}",
      ".myt-modal{width:min(520px,96vw);max-height:80vh;display:flex;flex-direction:column;background:#0c1226;border:1px solid rgba(255,255,255,.1);border-radius:20px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.55)}",
      ".myt-h{display:flex;align-items:center;gap:9px;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.08);font:800 15px Inter,sans-serif;color:#fff}",
      ".myt-h .x{margin-left:auto;background:rgba(255,255,255,.08);border:0;color:#cdd6ee;width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:15px}",
      ".myt-srch{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.06)}",
      ".myt-srch input{width:100%;height:40px;background:#11162c;border:1px solid rgba(255,255,255,.12);color:#eef1ff;border-radius:11px;padding:0 13px;font-size:14px;outline:none}",
      ".myt-list{overflow-y:auto;padding:8px}",
      ".myt-row{display:flex;gap:10px;padding:8px;border-radius:11px;cursor:pointer;align-items:center}",
      ".myt-row:hover{background:rgba(255,255,255,.06)}",
      ".myt-row img{width:72px;height:46px;border-radius:8px;object-fit:cover;flex:0 0 auto;background:#000}",
      ".myt-row .t{font:600 13px Inter,sans-serif;color:#eef1ff;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".myt-row .c{font:500 11.5px Inter,sans-serif;color:#9aa6cf;margin-top:2px}",
      ".myt-msg{padding:18px;text-align:center;color:#9aa6cf;font-size:13px}",
      ".myt-embed{transition:transform .18s,border-color .18s,box-shadow .18s}",
      ".myt-embed.facade:hover{transform:translateY(-2px);border-color:rgba(216,179,90,.45);box-shadow:0 14px 36px rgba(0,0,0,.45)}",
      ".myt-grad{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.5));pointer-events:none}",
      ".myt-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,#d8b35a,#ecca7e);color:#1b1306;display:grid;place-items:center;font-size:25px;box-shadow:0 10px 30px rgba(0,0,0,.55);transition:transform .18s}",
      ".myt-embed.facade:hover .myt-play{transform:translate(-50%,-50%) scale(1.1)}",
      ".myt-badge{position:absolute;left:10px;bottom:10px;background:rgba(0,0,0,.62);color:#fff;font:700 11px Inter,system-ui,sans-serif;padding:4px 9px;border-radius:8px}",
      ".myt-abadge{position:absolute;right:10px;bottom:10px;background:rgba(0,0,0,.62);color:#fff;font:700 11px Inter,system-ui,sans-serif;padding:5px 10px;border-radius:8px;border:1px solid rgba(216,179,90,.45);cursor:pointer}",
      ".myt-abadge:hover{background:rgba(216,179,90,.28)}",
      ".myt-bg{position:absolute;right:10px;top:10px;z-index:5;width:38px;height:38px;border-radius:50%;border:1px solid rgba(216,179,90,.5);background:rgba(0,0,0,.6);color:#fff;font-size:17px;cursor:pointer;display:grid;place-items:center}",
      ".myt-bg:hover{background:rgba(216,179,90,.35)}",
      ".myt-audio{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:10px;max-width:92%;background:rgba(5,8,20,.82);border:1px solid rgba(216,179,90,.4);border-radius:14px;padding:10px 14px;color:#fff;font:600 13px Inter,system-ui,sans-serif}",
      ".myt-audio .tt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52vw}",
      ".myt-audio button{border:0;cursor:pointer;font:700 12px Inter,system-ui,sans-serif;border-radius:10px}",
      ".myt-audio .myt-pp{width:36px;height:36px;border-radius:50%;font-size:15px;color:#1b1306;background:linear-gradient(135deg,#d8b35a,#ecca7e)}",
      ".myt-audio .myt-vv{background:rgba(255,255,255,.1);color:#e7ecff;padding:9px 11px;border:1px solid rgba(255,255,255,.16)}",
    ].join(`
`),
    y;
  function l() {
    ((y = document.createElement("div")),
      (y.className = "myt-ov"),
      (y.innerHTML =
        '<div class="myt-modal"><div class="myt-h">\u{1F3AC} Add a YouTube video<button class="x" title="Close">\u2715</button></div><div class="myt-srch"><input type="search" placeholder="Search any song or video\u2026" autocomplete="off"></div><div class="myt-list"><div class="myt-msg">Type a video name to search.</div></div></div>'),
      document.body.appendChild(y),
      y.addEventListener("click", function (S) {
        S.target === y && T();
      }),
      y.querySelector(".x").addEventListener("click", T));
    var m = y.querySelector("input"),
      w = y.querySelector(".myt-list"),
      f = null;
    m.addEventListener("input", function () {
      clearTimeout(f);
      var S = this.value.trim();
      if (!S) {
        w.innerHTML = '<div class="myt-msg">Type a video name to search.</div>';
        return;
      }
      f = setTimeout(function () {
        ((w.innerHTML = '<div class="myt-msg">Searching\u2026</div>'),
          fetch("/api/music/search?q=" + encodeURIComponent(S))
            .then(function (E) {
              return E.json().then(function (I) {
                if (!E.ok) throw I;
                return I;
              });
            })
            .then(function (E) {
              g(w, E.items || []);
            })
            .catch(function (E) {
              w.innerHTML =
                '<div class="myt-msg">' +
                (E && E.code === "no_key"
                  ? "YouTube search ke liye <b>YOUTUBE_API_KEY</b> chahiye (backend/.env). Tab tak link paste karke bhi add kar sakte ho."
                  : "Search failed. Try again.") +
                "</div>";
            }));
      }, 340);
    });
  }
  function g(m, w) {
    if (!w.length) {
      m.innerHTML = '<div class="myt-msg">No videos found.</div>';
      return;
    }
    m.innerHTML = w
      .map(function (S) {
        return (
          '<div class="myt-row"><img loading="lazy" src="' +
          t(S.thumb) +
          '" alt=""><div><div class="t">' +
          t(S.title) +
          '</div><div class="c">' +
          t(S.channel) +
          "</div></div></div>"
        );
      })
      .join("");
    var f = m.querySelectorAll(".myt-row");
    w.forEach(function (S, E) {
      f[E] &&
        f[E].addEventListener("click", function () {
          v(S);
        });
    });
  }
  function v(m) {
    var w = "https://www.youtube.com/watch?v=" + m.id,
      f = document.getElementById("postText");
    f &&
      ((f.value =
        (f.value
          ? f.value.trim() +
            `

`
          : "") + w),
      f.dispatchEvent(new Event("input", { bubbles: !0 })));
    var S = document.getElementById("postTitle");
    (S &&
      !S.value.trim() &&
      ((S.value = String(m.title || "YouTube video").slice(0, 80)),
      S.dispatchEvent(new Event("input", { bubbles: !0 }))),
      T());
    var E = document.getElementById("publishBtn");
    if (E)
      setTimeout(function () {
        if ((E.click(), window.toast))
          try {
            window.toast("\u{1F3AC} Video posted to your feed!");
          } catch {}
      }, 220);
    else if (window.toast)
      try {
        window.toast("\u{1F3AC} Video added \u2014 tap Publish.");
      } catch {}
  }
  function x() {
    (y || l(), y.classList.add("show"), y.querySelector("input").focus());
  }
  function T() {
    y && y.classList.remove("show");
  }
  function r() {
    if (document.getElementById("myt-add-btn")) return !0;
    var m = document.getElementById("publishBtn"),
      w = document.getElementById("postText");
    if (!w) return !1;
    var f = document.createElement("button");
    return (
      (f.id = "myt-add-btn"),
      (f.type = "button"),
      (f.className = "myt-add"),
      (f.innerHTML = "\u{1F3AC} <span>Add YouTube</span>"),
      f.addEventListener("click", function (S) {
        (S.preventDefault(), x());
      }),
      w.parentNode
        ? w.parentNode.insertBefore(f, w.nextSibling)
        : m && m.parentNode && m.parentNode.insertBefore(f, m),
      !0
    );
  }
  function u() {
    var m = document.createElement("style");
    if (((m.textContent = D), document.head.appendChild(m), M(), !r()))
      var w = 0,
        f = setInterval(function () {
          (r() || ++w > 20) && clearInterval(f);
        }, 600);
  }
  window.__milanAppReady
    ? u()
    : window.addEventListener("milan:app-ready", u, { once: !0 });
})();
var CACHE_NAME = "milan-brand-icons",
  OFFLINE_URL = "/offline.html",
  PRECACHE = [
    OFFLINE_URL,
    "/favicon.ico",
    "/favicon.svg",
    "/apple-touch-icon.png",
    "/safari-pinned-tab.svg",
    "/assets/favicon-192x192.png",
    "/assets/favicon-512x512.png",
    "/manifest.json",
  ];
(self.addEventListener("install", function (e) {
  e.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (t) {
        return t.addAll(PRECACHE);
      })
      .then(function () {
        return self.skipWaiting();
      })
      .catch(function () {
        return self.skipWaiting();
      }),
  );
}),
  self.addEventListener("activate", function (e) {
    e.waitUntil(
      caches
        .keys()
        .then(function (t) {
          return Promise.all(
            t.map(function (a) {
              return a === CACHE_NAME ? null : caches.delete(a);
            }),
          );
        })
        .then(function () {
          return self.clients.claim();
        }),
    );
  }),
  self.addEventListener("fetch", function (e) {
    var t = e.request,
      a = new URL(t.url);
    if (
      t.method === "GET" &&
      !(
        a.pathname.indexOf("/api/") === 0 ||
        t.headers.has("range") ||
        /\.(mp4|webm|mov|m4v|3gp|m3u8)$/i.test(a.pathname)
      )
    ) {
      if (/\.(js|css)$/i.test(a.pathname) && /[?&]v=/.test(a.search)) {
        e.respondWith(
          caches.open(CACHE_NAME).then(function (n) {
            return n.match(t).then(function (i) {
              return (
                i ||
                fetch(t).then(function (o) {
                  return (o && o.ok && n.put(t, o.clone()), o);
                })
              );
            });
          }),
        );
        return;
      }
      if (t.mode === "navigate") {
        e.respondWith(
          fetch(t, { cache: "no-store" })
            .catch(function () {
              return fetch(t);
            })
            .catch(function () {
              return caches.match(OFFLINE_URL);
            }),
        );
        return;
      }
      e.respondWith(
        fetch(t, { cache: "no-store" })
          .catch(function () {
            return caches.match(t);
          })
          .then(function (n) {
            return (
              n ||
              caches.match(t).then(function (i) {
                return i || caches.match(OFFLINE_URL);
              })
            );
          }),
      );
    }
  }));
function getToken() {
  try {
    return String(localStorage.getItem("milan_token") || "").trim();
  } catch {
    return "";
  }
}
function setToken(e) {
  (localStorage.setItem("milan_token", String(e)),
    localStorage.removeItem("milanBootCache"));
}
function clearToken() {
  localStorage.removeItem("milan_token");
}
function getPostLoginDestination() {
  try {
    if (sessionStorage.getItem("milanPostLoginReturn") === "/milan-pay")
      return (sessionStorage.removeItem("milanPostLoginReturn"), "/milan-pay");
  } catch {}
  return "/app.html?login=" + Date.now();
}
function showMessage(e, t = !0) {
  const a = document.getElementById("authMsg");
  a && ((a.innerText = e), (a.style.color = t ? "#e5484d" : "#10b981"));
}
function setActiveTab(e) {
  (document.querySelectorAll(".tab").forEach((a) => {
    a.dataset.auth === e
      ? a.classList.add("active")
      : a.classList.remove("active");
  }),
    document
      .getElementById("loginBox")
      ?.classList.toggle("hidden", e !== "login"),
    document
      .getElementById("registerBox")
      ?.classList.toggle("hidden", e !== "register"));
  const t = document.getElementById("authMsg");
  t && (t.innerText = "");
}
async function api(e, t = {}) {
  const a = await fetch(`${API_BASE}${e}`, {
      ...t,
      cache: "no-store",
      headers: { Accept: "application/json", ...(t.headers || {}) },
    }),
    n = await a.json().catch(() => ({}));
  if (!a.ok) {
    const i = new Error(n.error || `Request failed (${a.status})`);
    throw (
      (i.status = a.status),
      (i.emailVerificationRequired = n.emailVerificationRequired === !0),
      (i.email = typeof n.email == "string" ? n.email : ""),
      i
    );
  }
  return n;
}
async function authenticatedJson(e, t = {}) {
  const a = getToken();
  if (!a) throw new Error("Password login required.");
  return api(e, {
    ...t,
    headers: { ...(t.headers || {}), Authorization: `Bearer ${a}` },
  });
}
async function registerUser(e, t, a) {
  return api("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: e, email: t, password: a }),
  });
}
async function loginUser(e, t) {
  return api("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: e, password: t }),
  });
}
window.togglePasswordVisibility = function () {
  const e = document.getElementById("loginPass");
  e && (e.type = e.type === "password" ? "text" : "password");
};
async function loginWithID3() {
  showMessage("ID3 login is loading...", !1);
  try {
    const e = await api("/did/passkey/login/options"),
      t = await loadSimpleWebAuthnBrowser();
    if (t.browserSupportsWebAuthn && !t.browserSupportsWebAuthn())
      throw new Error("This browser does not support ID3/passkeys.");
    const a = await t.startAuthentication({ optionsJSON: e }),
      n = await api("/did/passkey/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a),
      });
    if (!n.token) throw new Error("No MILAN token received.");
    (setToken(n.token), window.location.replace(getPostLoginDestination()));
  } catch (e) {
    if (e?.emailVerificationRequired) {
      const t = String(
        e.email ||
          localStorage.getItem("milanLastAuthEmail") ||
          localStorage.getItem("rememberedEmail") ||
          "",
      )
        .trim()
        .toLowerCase();
      if (t) {
        window.location.replace("/verify-email?email=" + encodeURIComponent(t));
        return;
      }
      showMessage(
        e?.message || "Please verify your email before logging in.",
        !0,
      );
      return;
    }
    if (
      e?.status === 401 &&
      /this id3 credential is not registered with milan/i.test(e?.message || "")
    ) {
      (localStorage.setItem("milanID3RepairPending", "1"),
        localStorage.removeItem("milanID3SetupPending"),
        setActiveTab("login"));
      const t =
          localStorage.getItem("milanLastAuthEmail") ||
          localStorage.getItem("rememberedEmail") ||
          "",
        a = document.getElementById("loginEmail");
      a && t && (a.value = t);
      const n = document.getElementById("loginPass");
      (n && ((n.value = ""), n.focus()),
        showMessage(
          "This passkey is not registered with MILAN. Sign in with your password to register a matching passkey.",
          !1,
        ));
      return;
    }
    if (e?.status === 409) {
      (localStorage.setItem("milanID3SetupPending", "1"),
        setActiveTab("login"));
      const t =
          localStorage.getItem("milanLastAuthEmail") ||
          localStorage.getItem("rememberedEmail") ||
          "",
        a = document.getElementById("loginEmail");
      a && t && (a.value = t);
      const n = document.getElementById("loginPass");
      (n && ((n.value = ""), n.focus()),
        showMessage(
          "Sign in with your password once to enable ID3 on this device.",
          !1,
        ));
      return;
    }
    showMessage(e?.message || String(e) || "ID3 login failed.", !0);
  }
}
let simpleWebAuthnPromise = null;
function loadSimpleWebAuthnBrowser() {
  return window.SimpleWebAuthnBrowser
    ? Promise.resolve(window.SimpleWebAuthnBrowser)
    : simpleWebAuthnPromise ||
        ((simpleWebAuthnPromise = new Promise((e, t) => {
          const a = document.createElement("script");
          ((a.src = "/assets/simplewebauthn-browser.min.js"),
            (a.async = !0),
            (a.onload = () =>
              window.SimpleWebAuthnBrowser
                ? e(window.SimpleWebAuthnBrowser)
                : t(new Error("ID3 security module unavailable"))),
            (a.onerror = () =>
              t(new Error("Could not load ID3 security module"))),
            document.head.appendChild(a));
        })),
        simpleWebAuthnPromise);
}
function bind() {
  document.querySelectorAll(".tab").forEach((o) => {
    o.dataset.milanAuthBound ||
      ((o.dataset.milanAuthBound = "1"),
      o.addEventListener("click", () => setActiveTab(o.dataset.auth)));
  });
  const e = document.getElementById("switchToRegister");
  e &&
    !e.dataset.milanAuthBound &&
    ((e.dataset.milanAuthBound = "1"),
    e.addEventListener("click", (o) => {
      (o.preventDefault(), setActiveTab("register"));
    }));
  const t = document.getElementById("registerBtn");
  t &&
    !t.dataset.milanAuthBound &&
    ((t.dataset.milanAuthBound = "1"),
    t.addEventListener("click", async (o) => {
      o.preventDefault();
      const d = document.getElementById("regName")?.value?.trim() || "",
        b =
          document.getElementById("regEmail")?.value?.trim().toLowerCase() ||
          "",
        L = document.getElementById("regPass")?.value || "";
      if (!d || !b || !L) return showMessage("Please fill all fields.", !0);
      if (L.length < 8)
        return showMessage("Password must be at least 8 characters.", !0);
      ((t.disabled = !0), (t.textContent = "Creating account..."));
      try {
        (await registerUser(d, b, L),
          localStorage.setItem("milanLastAuthEmail", b),
          window.location.replace(
            "/verify-email?email=" + encodeURIComponent(b),
          ));
        return;
      } catch (c) {
        showMessage(c?.message || String(c) || "Registration failed.", !0);
      } finally {
        ((t.disabled = !1), (t.textContent = "Create my MILAN space"));
      }
    }));
  const a = document.getElementById("loginBtn");
  a &&
    !a.dataset.milanAuthBound &&
    ((a.dataset.milanAuthBound = "1"),
    a.addEventListener("click", async (o) => {
      o.preventDefault();
      const d =
          document.getElementById("loginEmail")?.value?.trim().toLowerCase() ||
          "",
        b = document.getElementById("loginPass")?.value || "";
      if (!d || !b) return showMessage("Please enter email and password.", !0);
      ((a.disabled = !0), (a.textContent = "Logging in..."));
      try {
        const L = await loginUser(d, b);
        if ((localStorage.setItem("milanLastAuthEmail", d), !L.token))
          throw new Error("No token received.");
        setToken(L.token);
        const c = localStorage.getItem("milanID3SetupPending") === "1",
          s = localStorage.getItem("milanID3RepairPending") === "1";
        if (c || s) {
          (localStorage.removeItem("milanID3SetupPending"),
            localStorage.removeItem("milanID3RepairPending"));
          try {
            const p = await authenticatedJson("/did/passkey/status");
            if (s || !p?.registered) {
              await n({ continueToAppOnFailure: !0 });
              return;
            }
          } catch (p) {
            (console.warn(
              "[MILAN ID3] Optional setup check failed:",
              p?.message || p,
            ),
              showMessage(
                "Password login succeeded. ID3 setup is unavailable right now; continuing to MILAN.",
                !1,
              ));
          }
        }
        window.location.replace(getPostLoginDestination());
      } catch (L) {
        if (getToken()) {
          window.location.replace(getPostLoginDestination());
          return;
        }
        if ((clearToken(), L?.emailVerificationRequired)) {
          window.location.replace(
            "/verify-email?email=" + encodeURIComponent(d),
          );
          return;
        }
        (showMessage(L?.message || String(L) || "Login failed.", !0),
          (a.disabled = !1),
          (a.textContent = "Login \u2192"));
      }
    }));
  async function n({ continueToAppOnFailure: o = !1 } = {}) {
    const d = document.getElementById("didLoginBtn");
    if (!getToken()) {
      const b = document.querySelector('[data-auth="login"]');
      b && b.click();
      const L =
          document.getElementById("regEmail")?.value?.trim().toLowerCase() ||
          "",
        c = document.getElementById("loginEmail");
      c && L && (c.value = L);
      const s = document.getElementById("loginPass");
      (s && ((s.value = ""), s.focus()),
        showMessage(
          "Sign in with your password first, then enable ID3 on this device.",
          !1,
        ));
      return;
    }
    try {
      ((d.disabled = !0),
        (d.innerHTML = '<span class="did-badge">did</span> Enabling ID3...'),
        showMessage("Create your secure ID3 passkey on this device...", !1));
      const { startRegistration: b, browserSupportsWebAuthn: L } =
        await loadSimpleWebAuthnBrowser();
      if (L && !L())
        throw new Error(
          "This browser does not support secure ID3/passkey login.",
        );
      const c = await authenticatedJson("/did/passkey/register/options"),
        s = await b({ optionsJSON: c });
      if (
        !(
          await authenticatedJson("/did/passkey/register/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(s),
          })
        ).verified
      )
        throw new Error("ID3 registration was not verified.");
      ((d.innerHTML = '<span class="did-badge">did</span> Sign with ID3'),
        showMessage(
          "\u2705 ID3 enabled. You can now sign in with one click.",
          !1,
        ),
        setTimeout(() => {
          window.location.replace("/app.html?login=" + Date.now());
        }, 900));
    } catch (b) {
      (console.error("[MILAN ID3] registration failed:", b),
        (d.disabled = !1),
        (d.innerHTML = '<span class="did-badge">did</span> Sign with ID3'));
      const L = String(b?.name || "").trim(),
        c = typeof b?.message == "string" ? b.message.trim() : "";
      (L === "NotAllowedError"
        ? showMessage(
            "Passkey setup was cancelled or timed out. Please try again.",
            !0,
          )
        : L === "InvalidStateError" || /previously registered/i.test(c)
          ? showMessage(
              "This device already has a MILAN passkey. Try Sign with ID3.",
              !0,
            )
          : showMessage(
              L === "SecurityError"
                ? "MILAN could not verify this passkey request. Please try again from milanlife.in."
                : L === "AbortError"
                  ? "Passkey setup was interrupted. Please try again."
                  : c || "Could not enable ID3. Please try again.",
              !0,
            ),
        o &&
          getToken() &&
          setTimeout(() => {
            window.location.replace(getPostLoginDestination());
          }, 1200));
    }
  }
  const i = document.getElementById("didLoginBtn");
  i &&
    !i.dataset.milanAuthBound &&
    ((i.dataset.milanAuthBound = "1"),
    i.addEventListener("click", async (o) => {
      o.preventDefault();
      try {
        if (!getToken()) {
          await loginWithID3();
          return;
        }
        (await authenticatedJson("/did/passkey/status"))?.registered
          ? await loginWithID3()
          : await n();
      } catch (d) {
        showMessage(
          d?.message || String(d) || "Could not start ID3. Please try again.",
          !0,
        );
      }
    }));
  try {
    getToken() && window.location.replace("/app.html");
  } catch {}
}
document.readyState === "loading"
  ? document.addEventListener("DOMContentLoaded", bind, { once: !0 })
  : bind();

/* ============================================================
   MILAN-ONE — reveal app.html once the profile is painted
   ============================================================ */
(function () {
  if (!document.body || !document.body.classList.contains("map")) return;
  var start = Date.now();
  function painted() {
    var e = document.getElementById("myEmail");
    return !!(e && /@/.test(e.textContent || ""));
  }
  function show() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        document.body.classList.add("milan-shell-in");
      });
    });
  }
  (function wait() {
    if (painted() || Date.now() - start > 1500) return show();
    setTimeout(wait, 40);
  })();
})();
