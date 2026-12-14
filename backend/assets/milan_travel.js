/* MILAN Travel Agent (MILAN-TRAVEL).
   The user's live location is stored ONLY in their own DWN engine (LevelDB), as one record
   "travel-current" (protocol milan-travel) that is overwritten on every update, plus a short trail.
   Place names come from a local GeoNames copy on this server (GEO_DIR). Coordinates are never
   sent to Google or any other third-party service, and nothing is written to MySQL. */
var fs = require("fs");
var path = require("path");

module.exports = function (app, dwn) {
  var PROTO = "milan-travel";
  var RECORD_ID = "travel-current";
  var TRAIL_MAX = 50;
  var MIN_INTERVAL_MS = 4000;
  var MIN_MOVE_M = 15;
  var GEO_DIR = process.env.MILAN_GEO_DIR || "/var/lib/milan-geo";
  var lastWrite = new Map();

  var geo = null, geoTried = false;
  var COUNTRY = { IN: "India", NP: "Nepal", BD: "Bangladesh", PK: "Pakistan", LK: "Sri Lanka", AE: "UAE", US: "USA", GB: "UK" };

  function loadGeo() {
    if (geoTried) return geo;
    geoTried = true;
    try {
      var adminNames = {};
      try {
        fs.readFileSync(path.join(GEO_DIR, "admin1CodesASCII.txt"), "utf8").split("\n").forEach(function (l) {
          var p = l.split("\t"); if (p.length > 1) adminNames[p[0]] = p[1];
        });
      } catch (e) {}
      var lines = fs.readFileSync(path.join(GEO_DIR, "cities1000.txt"), "utf8").split("\n");
      /* MILAN-TRAVEL-AREAS: add every populated place (areas, mohallas, villages) from country files such as IN.txt */
      var seen = new Set(); lines.forEach(function (l) { var t = l.indexOf("\t"); if (t > 0) seen.add(l.slice(0, t)); });
      try {
        fs.readdirSync(GEO_DIR).filter(function (f) { return /^[A-Z]{2}\.txt$/.test(f); }).forEach(function (f) {
          fs.readFileSync(path.join(GEO_DIR, f), "utf8").split("\n").forEach(function (l) {
            var q = l.split("\t"); if (q.length >= 15 && q[6] === "P" && !seen.has(q[0])) { seen.add(q[0]); lines.push(l); }
          });
        });
      } catch (e) { console.warn("MILAN travel: area places not loaded:", e.message); }
      var n = lines.length, lat = new Float32Array(n), lng = new Float32Array(n), pop = new Uint32Array(n);
      var name = [], admin = [], cc = [], cells = new Map(), k = 0;
      for (var i = 0; i < n; i++) {
        var p = lines[i].split("\t");
        if (p.length < 15) continue;
        var la = parseFloat(p[4]), lo = parseFloat(p[5]);
        if (!isFinite(la) || !isFinite(lo)) continue;
        lat[k] = la; lng[k] = lo; pop[k] = parseInt(p[14], 10) || 0;
        name[k] = p[1]; cc[k] = p[8]; admin[k] = adminNames[p[8] + "." + p[10]] || "";
        var key = Math.floor(la) + ":" + Math.floor(lo);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(k);
        k++;
      }
      geo = { lat: lat, lng: lng, pop: pop, name: name, admin: admin, cc: cc, cells: cells, size: k };
      console.log("MILAN travel: GeoNames places loaded:", k);
    } catch (e) {
      console.warn("MILAN travel: place names not installed (" + GEO_DIR + "), coordinates only.");
      geo = null;
    }
    return geo;
  }

  function metres(aLat, aLng, bLat, bLng) {
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (bLat - aLat) * toR, dLng = (bLng - aLng) * toR;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(aLat * toR) * Math.cos(bLat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  function placeFor(la, lo) {
    var g = loadGeo();
    if (!g) return null;
    var near = -1, nearD = Infinity, city = -1, cityD = Infinity;
    var cy = Math.floor(la), cx = Math.floor(lo);
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var list = g.cells.get((cy + dy) + ":" + (cx + dx));
      if (!list) continue;
      for (var j = 0; j < list.length; j++) {
        var i = list[j], d = metres(la, lo, g.lat[i], g.lng[i]);
        if (d < nearD) { nearD = d; near = i; }
        if (g.pop[i] >= 100000 && d < cityD) { cityD = d; city = i; }
      }
    }
    if (near < 0 || nearD > 50000) return null;
    var useCity = city >= 0 && cityD <= 60000 ? city : near;
    return {
      locality: g.name[near], city: g.name[useCity],
      state: g.admin[useCity] || g.admin[near] || "",
      country: COUNTRY[g.cc[useCity]] || g.cc[useCity] || "",
      localityKm: Math.round(nearD / 100) / 10
    };
  }

  function engineFor(req, res) {
    var d = dwn.userFrom(req);
    if (!d) { res.status(401).json({ error: "Please sign in again." }); return null; }
    var eng = dwn.engineByDid(d.did);
    if (!eng) { res.status(503).json({ error: "Your DWN is not ready yet." }); return null; }
    return { user: d, eng: eng };
  }
  async function readCurrent(eng) {
    var r = await dwn.call(eng, "read", { recordId: RECORD_ID });
    return r.status === 200 && r.body && r.body.data ? r.body.data : null;
  }
  function publicView(cur) {
    if (!cur) return null;
    return {
      lat: cur.lat, lng: cur.lng, accuracy: cur.accuracy, updatedMs: cur.updatedMs,
      place: cur.place || null, startedMs: cur.startedMs, travelledM: Math.round(cur.travelledM || 0),
      trail: (cur.trail || []).slice(-TRAIL_MAX)
    };
  }
  function num(v, lo, hi) { v = Number(v); return isFinite(v) && v >= lo && v <= hi ? v : null; }

  setTimeout(loadGeo, 3000);

  app.get("/api/travel/location", async function (req, res) {
    var c = engineFor(req, res); if (!c) return;
    try {
      res.set("Cache-Control", "no-store");
      res.json({ current: publicView(await readCurrent(c.eng)), placesInstalled: !!loadGeo() });
    } catch (e) { console.error("travel read:", e.message); res.status(500).json({ error: "Could not read your location." }); }
  });

  app.post("/api/travel/location", async function (req, res) {
    var c = engineFor(req, res); if (!c) return;
    var b = req.body || {};
    var lat = num(b.lat, -90, 90), lng = num(b.lng, -180, 180), acc = num(b.accuracy, 0, 100000);
    if (lat === null || lng === null) return res.status(400).json({ error: "Invalid location." });
    var now = Date.now(), did = c.user.did;
    if (now - (lastWrite.get(did) || 0) < MIN_INTERVAL_MS) return res.status(429).json({ error: "Too many updates." });
    lastWrite.set(did, now);
    try {
      var prev = b.newTrip ? null : await readCurrent(c.eng);
      var last = prev && prev.trail && prev.trail.length ? prev.trail[prev.trail.length - 1] : null;
      var moved = last ? metres(last.lat, last.lng, lat, lng) : 0;
      var place = placeFor(lat, lng);
      var trail = prev && prev.trail ? prev.trail.slice() : [];
      var travelledM = prev ? Number(prev.travelledM || 0) : 0;
      var step = null;
      if (!last || moved >= Math.max(MIN_MOVE_M, Math.min(acc || 0, 40))) {
        if (last) travelledM += moved;
        step = { lat: lat, lng: lng, ms: now, place: place ? (place.locality === place.city ? place.city : place.locality + ", " + place.city) : null };
        trail.push(step);
        if (trail.length > TRAIL_MAX) trail = trail.slice(-TRAIL_MAX);
      }
      /* the phone counts distance from every GPS reading; accept it if it is physically plausible */
      var clientM = num(b.travelledM, 0, 1e8);
      if (clientM !== null) {
        var base = prev ? Number(prev.travelledM || 0) : 0;
        var secs = prev && prev.updatedMs ? Math.max(1, (now - prev.updatedMs) / 1000) : 60;
        if (clientM >= base && clientM - base <= 70 * secs + 50) travelledM = Math.max(travelledM, clientM);
      }
      var cur = { lat: lat, lng: lng, accuracy: acc, updatedMs: now, place: place,
        startedMs: prev && prev.startedMs ? prev.startedMs : now, travelledM: travelledM, trail: trail };
      var w = await dwn.call(c.eng, "write", { recordId: RECORD_ID, protocol: PROTO, protocolPath: "current", createdMs: cur.startedMs, data: cur });
      if (w.status >= 300) throw new Error("engine write " + w.status);
      res.set("Cache-Control", "no-store");
      res.json({ current: publicView(cur), step: step, movedM: Math.round(moved), placesInstalled: !!loadGeo() });
    } catch (e) { console.error("travel write:", e.message); res.status(500).json({ error: "Could not save your location." }); }
  });

  app.delete("/api/travel/location", async function (req, res) {
    var c = engineFor(req, res); if (!c) return;
    try {
      await dwn.call(c.eng, "delete", { recordId: RECORD_ID });
      lastWrite.delete(c.user.did);
      res.json({ deleted: true });
    } catch (e) { console.error("travel delete:", e.message); res.status(500).json({ error: "Could not delete your location." }); }
  });
};
