#!/usr/bin/env bash
# Compare a deployment against the reference (current production) site.
#
#   bash ops/check-site.sh https://geradordecpf.pages.dev           # stage 2: test copy
#   bash ops/check-site.sh https://www.geradordecpf.app --prod      # stage 3: after DNS switch
#
# REF overrides the reference site (default: the live Vercel production).
set -uo pipefail

BASE="${1:?usage: check-site.sh <base-url> [--prod]}"
BASE="${BASE%/}"
MODE="${2:-}"
REF="${REF:-https://www.geradordecpf.app}"
DOMAIN="geradordecpf.app"
fail=0

ok()   { printf '  \033[32mOK\033[0m   %s\n' "$1"; }
bad()  { printf '  \033[31mFAIL\033[0m %s\n' "$1"; fail=1; }
note() { printf '  \033[33mNOTE\033[0m %s\n' "$1"; }

status()   { curl -s -m 30 --retry 2 -o /dev/null -w '%{http_code}' "$1"; }
header()   { curl -sI -m 30 --retry 2 "$1" | tr -d '\r' | grep -i "^$2:" | head -1 | cut -d' ' -f2-; }
body()     { curl -s -m 30 --retry 2 "$1" | tr -d '\r'; }

expect_status() { # url expected label
  local got; got=$(status "$1")
  [ "$got" = "$2" ] && ok "$3 -> $got" || bad "$3 -> $got (expected $2)"
}

echo "== Status codes: $BASE"
expect_status "$BASE/"             200 "/"
expect_status "$BASE/?lang=pt"     200 "/?lang=pt"
expect_status "$BASE/?lang=en"     200 "/?lang=en"
expect_status "$BASE/robots.txt"   200 "/robots.txt"
expect_status "$BASE/sitemap.xml"  200 "/sitemap.xml"
expect_status "$BASE/favicon.ico"  200 "/favicon.ico"
for p in /abc123 /test-page /anything /a/b/c; do
  expect_status "$BASE$p" 404 "$p (soft-404 check)"
done
for p in /ops/check-site.sh /ops/build-pages.sh /_headers /.git/config; do
  got=$(status "$BASE$p")
  [ "$got" != "200" ] && ok "$p not public ($got)" || bad "$p is publicly served"
done

echo "== Content types"
ct=$(header "$BASE/" content-type);            [[ "$ct" == text/html* ]]  && ok "/ $ct" || bad "/ content-type: $ct"
ct=$(header "$BASE/robots.txt" content-type);  [[ "$ct" == text/plain* ]] && ok "robots.txt $ct" || bad "robots.txt content-type: $ct"
ct=$(header "$BASE/sitemap.xml" content-type); [[ "$ct" == *xml* ]]       && ok "sitemap.xml $ct" || bad "sitemap.xml content-type: $ct"

echo "== HTML identical to reference ($REF)"
for path in "/" "/robots.txt" "/sitemap.xml"; do
  a=$(body "$REF$path" | md5sum | cut -d' ' -f1)
  b=$(body "$BASE$path" | md5sum | cut -d' ' -f1)
  [ "$a" = "$b" ] && ok "$path identical" || bad "$path differs from reference"
done
a=$(body "$REF/abc123" | md5sum | cut -d' ' -f1); b=$(body "$BASE/abc123" | md5sum | cut -d' ' -f1)
[ "$a" = "$b" ] && ok "404 page identical" || bad "404 page differs from reference"

echo "== SEO tags in /"
html=$(body "$BASE/?lang=en")
for needle in \
  '<title>Gerador de CPF Válido para Testes — Com/Sem Pontos, Lote e Grátis</title>' \
  'rel="canonical" href="https://www.geradordecpf.app/"' \
  'hreflang="pt-BR" href="https://www.geradordecpf.app/?lang=pt"' \
  'hreflang="en" href="https://www.geradordecpf.app/?lang=en"' \
  'hreflang="x-default" href="https://www.geradordecpf.app/"' \
  'name="description"' '<h1' 'G-XZXGMQDTT9' 'AW-18395820864' \
  'www.clarity.ms/tag/' '"zz4sxe2sqm"' 'id="tool" aria-label="Ferramenta CPF" data-clarity-mask="true"' \
  'application/ld+json' "URLSearchParams(location.search).get('lang')"; do
  grep -qF -- "$needle" <<<"$html" && ok "has: ${needle:0:70}" || bad "missing: $needle"
done

echo "== Indexing headers"
xr=$(header "$BASE/" x-robots-tag)
if [[ "$BASE" == *.pages.dev* ]]; then
  [[ "$xr" == *noindex* ]] && ok "pages.dev sends X-Robots-Tag: $xr" || bad "pages.dev has no X-Robots-Tag noindex"
else
  [ -z "$xr" ] && ok "no X-Robots-Tag on custom domain" || bad "custom domain sends X-Robots-Tag: $xr"
fi

if [ "$MODE" = "--prod" ]; then
  echo "== Redirects (production)"
  check_redirect() { # from expected-location
    local code loc
    code=$(status "$1"); loc=$(header "$1" location)
    if [[ "$code" =~ ^30[18]$ ]] && [ "$loc" = "$2" ]; then ok "$1 -> $code $loc"
    else bad "$1 -> $code ${loc:-<no location>} (expected 301/308 to $2)"; fi
  }
  check_redirect "https://$DOMAIN/"               "https://www.$DOMAIN/"
  check_redirect "https://$DOMAIN/?lang=en"       "https://www.$DOMAIN/?lang=en"
  check_redirect "https://$DOMAIN/?lang=pt"       "https://www.$DOMAIN/?lang=pt"
  check_final() { # from expected-final-url : follows the chain, every hop must be permanent
    local out final hops codes
    out=$(curl -sIL -m 30 --retry 2 "$1" | tr -d '\r')
    codes=$(grep -E '^HTTP/' <<<"$out" | awk '{print $2}' | tr '\n' ' ')
    final=$(curl -sL -m 30 --retry 2 -o /dev/null -w '%{url_effective}' "$1")
    hops=$(curl -sL -m 30 --retry 2 -o /dev/null -w '%{num_redirects}' "$1")
    if [ "$final" = "$2" ] && ! grep -qE '\b30[27]\b' <<<"$codes"; then ok "$1 -> $final ($hops hop(s): $codes)"
    else bad "$1 -> $final (codes: $codes, expected permanent redirects to $2)"; fi
  }
  check_final "http://$DOMAIN/?lang=en"           "https://www.$DOMAIN/?lang=en"
  check_final "http://www.$DOMAIN/?lang=en"       "https://www.$DOMAIN/?lang=en"
  srv=$(header "https://www.$DOMAIN/" server)
  [[ "$srv" == cloudflare* ]] && ok "served by $srv" || note "server header: $srv (not Cloudflare yet?)"
  echo "== TLS"
  for h in "$DOMAIN" "www.$DOMAIN"; do
    exp=$(echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null)
    [ -n "$exp" ] && ok "$h cert ${exp#notAfter=}" || bad "$h TLS handshake failed"
  done
  if [ -n "${PAGES_DEV:-}" ]; then
    check_redirect "https://$PAGES_DEV/?lang=en" "https://www.$DOMAIN/?lang=en"
  else
    note "set PAGES_DEV=<project>.pages.dev to check the pages.dev -> www redirect"
  fi
fi

echo
[ $fail -eq 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"
exit $fail
