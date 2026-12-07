#!/bin/sh
# Rebuild minified assets after editing the source files. Run from the repo root: sh tools/build-min.sh
set -e
for f in frontend/assets/js/milan.js frontend/assets/js/app.js frontend/post-composer.js frontend/assets/js/composer-rich.js frontend/assets/css/milan.css frontend/assets/css/app-crit.css frontend/assets/css/app.css frontend/assets/css/app-pre.css frontend/assets/css/login.css; do
  out=$(echo "$f" | sed -E 's/\.(js|css)$/.min.\1/')
  npx --yes esbuild@0.24.0 "$f" --minify --outfile="$out" --log-level=error --legal-comments=none --charset=utf8
  echo "built $out"
done
echo "Now bump the ?v= numbers in the HTML files that load these assets."
