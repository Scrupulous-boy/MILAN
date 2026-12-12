// MILAN speed:
// 1) /api/profile sends a cacheable avatar URL instead of the base64 image (twice). ?full=1 keeps the old shape.
// 2) /api/m/<postId>.mp4 = public post media with no token/cookie, so Cloudflare can cache it at the edge.
//    Credentials are stripped, so only public posts can ever be served (others get 401) and only those are marked public.
module.exports = function (app) {
  var crypto = require("crypto");
  app.use(function (req, res, next) {
    var m = /^\/api\/m\/([^\/]+)\.mp4$/.exec(req.path || "");
    if (m && (req.method === "GET" || req.method === "HEAD")) {
      delete req.headers.authorization; delete req.headers.cookie;
      req.url = "/api/posts/" + m[1] + "/media"; req.query = {};
      var sh = res.setHeader;
      res.setHeader = function (name, value) {
        if (String(name).toLowerCase() === "cache-control") value = "public, max-age=86400, s-maxage=604800";
        return sh.call(this, name, value);
      };
      return next();
    }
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
