#!/usr/bin/env bash
# Cloudflare Pages build step: copy only the public site files into dist/.
# Pages settings: Build command = bash ops/build-pages.sh, Build output directory = dist
set -euo pipefail
rm -rf dist
mkdir -p dist
for f in index.html 404.html robots.txt sitemap.xml favicon.ico _headers; do
  test -f "$f" || { echo "missing $f" >&2; exit 1; }
  cp "$f" dist/
done
ls -la dist
