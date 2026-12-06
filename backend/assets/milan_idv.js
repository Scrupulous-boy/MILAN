/* MILAN identity check with DigiLocker (Aadhaar), OAuth 2.0 with PKCE.
   Stores only: verified name, last four digits of Aadhaar, document type, time,
   and a one-way hash of the DigiLocker ID so one Aadhaar cannot verify two accounts.
   Switched off until DL_CLIENT_ID and DL_CLIENT_SECRET are set in .env. */
module.exports = function (app, pool, jwt, JWT_SECRET) {
  var crypto = require("crypto");
  var BASE = process.env.DL_BASE || "https://digilocker.meripehchaan.gov.in";
  function cfg() {
    return { id: process.env.DL_CLIENT_ID || "", secret: process.env.DL_CLIENT_SECRET || "",
      redirect: process.env.DL_REDIRECT_URI || "https://milanlife.in/api/idv/digilocker/callback",
      auth: process.env.DL_AUTH_URL || BASE + "/public/oauth2/1/authorize",
      token: process.env.DL_TOKEN_URL || BASE + "/public/oauth2/1/token",
      xml: process.env.DL_AADHAAR_URL || BASE + "/public/oauth2/3/xml/eaadhaar" };
  }
  function enabled() { var c = cfg(); return !!(c.id && c.secret); }
  pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS id_verified_at DATETIME NULL, ADD COLUMN IF NOT EXISTS id_name VARCHAR(120) NULL, ADD COLUMN IF NOT EXISTS id_doc VARCHAR(24) NULL, ADD COLUMN IF NOT EXISTS id_last4 CHAR(4) NULL, ADD COLUMN IF NOT EXISTS id_ref CHAR(64) NULL").catch(function (e) { console.error("idv columns:", e.message); });
  var pend = new Map();
  setInterval(function () { var now = Date.now(); pend.forEach(function (v, k) { if (now - v.t > 600000) pend.delete(k); }); }, 60000).unref();
  function b64u(b) { return b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function uid(req) {
    var t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""); if (!t) return null;
    try { var d = jwt.verify(t, JWT_SECRET); return d.id || d.userId || null; } catch (e) { return null; }
  }
  app.get("/api/idv/status", async function (req, res) {
    res.set("Cache-Control", "no-store");
    var out = { enabled: enabled(), verified: false };
    try {
      var id = uid(req);
      if (id) { var [r] = await pool.execute("SELECT id_verified_at, id_name, id_doc, id_last4 FROM users WHERE id = ?", [id]);
        if (r.length && r[0].id_verified_at) { out.verified = true; out.name = r[0].id_name; out.doc = r[0].id_doc; out.last4 = r[0].id_last4; out.at = r[0].id_verified_at; } }
    } catch (e) {}
    res.json(out);
  });
  app.post("/api/idv/digilocker/start", async function (req, res) {
    var id = uid(req); if (!id) return res.status(401).json({ error: "Please log in again." });
    if (!enabled()) return res.status(503).json({ error: "Identity verification opens soon." });
    var c = cfg(), state = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48));
    var challenge = b64u(crypto.createHash("sha256").update(verifier).digest());
    pend.set(state, { id: id, v: verifier, t: Date.now() });
    var q = new URLSearchParams({ response_type: "code", client_id: c.id, redirect_uri: c.redirect, state: state, code_challenge: challenge, code_challenge_method: "S256" });
    res.json({ url: c.auth + "?" + q.toString() });
  });
  app.get("/api/idv/digilocker/callback", async function (req, res) {
    function go(r) { res.redirect(303, "/verified?idv=" + r); }
    try {
      var key = String(req.query.state || ""), st = pend.get(key);
      if (!st) return go("expired");
      pend.delete(key);
      if (req.query.error || !req.query.code) return go("cancelled");
      var c = cfg();
      var tr = await fetch(c.token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code: String(req.query.code), grant_type: "authorization_code", client_id: c.id, client_secret: c.secret, redirect_uri: c.redirect, code_verifier: st.v }).toString() });
      var tk = await tr.json().catch(function () { return {}; });
      if (!tr.ok || !tk.access_token) { console.error("idv token:", tr.status, tk && (tk.error_description || tk.error)); return go("error"); }
      if (String(tk.eaadhaar || "").toUpperCase() !== "Y") return go("noaadhaar");
      if (!tk.digilockerid && !tk.reference_key) return go("error");
      var name = String(tk.name || "").trim().slice(0, 120), last4 = null;
      try {
        var xr = await fetch(c.xml, { headers: { Authorization: "Bearer " + tk.access_token } });
        if (xr.ok) { var x = await xr.text(); var m = x.match(/\buid="[^"]*?(\d{4})"/i) || x.match(/<uid>[^<]*?(\d{4})<\/uid>/i); if (m) last4 = m[1];
          var nm = x.match(/\bname="([^"]+)"/i); if (!name && nm) name = nm[1].slice(0, 120); }
      } catch (e) {}
      var ref = crypto.createHash("sha256").update("milan-idv:" + String(tk.digilockerid || tk.reference_key)).digest("hex");
      var [dup] = await pool.execute("SELECT id FROM users WHERE id_ref = ? AND id <> ? LIMIT 1", [ref, st.id]);
      if (dup.length) return go("used");
      await pool.execute("UPDATE users SET id_verified_at = NOW(), id_name = ?, id_doc = 'aadhaar', id_last4 = ?, id_ref = ? WHERE id = ?", [name || null, last4, ref, st.id]);
      go("success");
    } catch (e) { console.error("idv callback:", e.message); go("error"); }
  });
};
