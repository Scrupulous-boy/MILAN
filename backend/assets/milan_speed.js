// MILAN speed:
// /api/m/<postId>.mp4 = public post media with no token/cookie, so Cloudflare can cache it at the edge.
// Credentials are stripped, so only public posts can ever be served (others get 401) and only those are marked public.
// (The /api/profile avatar slimming was removed: the app needs the full avatar to show the user's DP.)
module.exports = function (app) {
  app.use(function (req, res, next) {
    var m = /^\/api\/m\/([^\/]+)\.mp4$/.exec(req.path || "");
    if (!m || (req.method !== "GET" && req.method !== "HEAD")) return next();
    delete req.headers.authorization; delete req.headers.cookie;
    req.url = "/api/posts/" + m[1] + "/media"; req.query = {};
    var sh = res.setHeader;
    res.setHeader = function (name, value) {
      if (String(name).toLowerCase() === "cache-control") value = "public, max-age=86400, s-maxage=604800";
      return sh.call(this, name, value);
    };
    next();
  });
};
