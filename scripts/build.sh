#!/usr/bin/env bash
# Assemble the whole wiki into _site/ (static pages + the built atlas).
# Usage: scripts/build.sh [BASE_PREFIX]
#   BASE_PREFIX is the path the site is hosted under, without a trailing slash:
#   ""            -> served at the root (local preview)
#   "/lokhi-wiki" -> https://<user>.github.io/lokhi-wiki/
set -euo pipefail
cd "$(dirname "$0")/.."

PREFIX="${1:-}"
OUT="_site"

rm -rf "$OUT"
mkdir -p "$OUT"

# Astro project (own build, own validation). It emits two sibling sections of the wiki, lokhi-atlas/ and
# user-journey/, plus _astro/ for their assets, so its output merges straight into the site root.
( cd lokhi-atlas && npm ci --no-audit --no-fund && WIKI_BASE="$PREFIX" npm run build )
cp -R lokhi-atlas/dist/. "$OUT/"

# Wiki pages (plain HTML/CSS, relative links only).
cp index.html "$OUT/"
cp -R assets logo user-classification "$OUT/"
# Case study sources keep their tooling next to the site; only the static site/ is published.
rsync -a --exclude 'moms-expenditures/tools' --exclude 'moms-expenditures/Makefile' --exclude 'moms-expenditures/README.md' --exclude 'moms-expenditures/.gitignore' \
  visualization-capabilities "$OUT/"
touch "$OUT/.nojekyll"

# Cache-bust: stamp every local .css/.js reference (not the atlas, whose files are already content-hashed) so a
# browser can never pair an old script with a new page, locally or on GitHub Pages.
STAMP="$(date +%s)"
find "$OUT" -name '*.html' -not -path "$OUT/lokhi-atlas/*" -not -path "$OUT/user-journey/*" -print0 \
  | xargs -0 perl -pi -e 's/((?:href|src)="(?!https?:|\/\/|#|data:)[^"?#]+\.(?:css|js))"/$1?v='"$STAMP"'"/g'
perl -pi -e 's/tab\.css"\)/tab.css?v='"$STAMP"'")/' "$OUT/assets/wiki.css"

node scripts/check-links.mjs "$OUT" "$PREFIX"
echo "Built $OUT (base: '${PREFIX:-/}')"
