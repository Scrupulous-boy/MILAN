// MILAN speed: /api/profile sends a cacheable avatar URL instead of the base64 image (twice). ?full=1 keeps the old shape.
module.exports = function (app) {
  var crypto = require("crypto");
  app.use(function (req, res, next) {
    if (req.method !== "GET" || req.path !== "/api/profile" || req.query.full === "1") return next();
    var oj = res.json;
    res.json = function (b) {
      try {
        if (b && typeof b === "object" && b.did) {
          var url = null;
          var slim = function (o) {
            if (o && typeof o.avatar === "string" && o.avatar.indexOf("data:") === 0) {
              if (!url) url = "/api/social/avatar/" + encodeURIComponent(b.did) + "?v=" + crypto.createHash("sha1").update(o.avatar).digest("hex").slice(0, 12);
              o.avatar = url;
            }
          };
          slim(b); slim(b.profile);
        }
      } catch (e) {}
      return oj.apply(this, arguments);
    };
    next();
  });
};
