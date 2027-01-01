#!/usr/bin/env bash
# Which apps' tests a change runs (.github/workflows/tests.yml, Carey 21 Dec 2026: only the related apps). Prints
# agency=, store=, gin=, site= and full= as true or false, for $GITHUB_OUTPUT. Reads TITLE (a pull request's title, empty on
# main), BASE and HEAD (the commits to compare). Run by hand with FILES set to a newline list to see what it picks.
set -euo pipefail
pick() { echo "agency=$1"; echo "store=$2"; echo "gin=$3"; echo "full=$4"; echo "site=${5:-false}"; }

case "${TITLE:-}" in
  Agency*) pick true false false false; exit 0 ;;
  Store*) pick false true false false; exit 0 ;;
  Ginterest*) pick false false true false; exit 0 ;;
esac

if [ -z "${FILES:-}" ]; then
  # No usable base (a new branch, or history rewritten): run everything.
  if [ -z "${BASE:-}" ] || [ "${BASE}" = "0000000000000000000000000000000000000000" ] || ! git cat-file -e "${BASE}^{commit}" 2>/dev/null; then pick true true true true false; exit 0; fi
  FILES=$(git diff --name-only "$BASE" "${HEAD:-HEAD}")
fi

agency=false; store=false; gin=false; full=false; site=false
while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in
    seller-*|seller/*|site/agency/*|data/seller-*|prompts/seller-*|tests/seller*|tests/agency-site*|docs/seller*|docs/agency*|scripts/seller-*|scripts/agency-*|scripts/site-agency*) agency=true ;;
    retail-*|retail/*|data/retail-*|prompts/retail-*|tests/retail*|docs/store*|scripts/retail-*|scripts/store-*|intake/lcbo/*|intake/store-*) store=true ;;
    gin-*|gin/*|data/gin-*|prompts/gin-*|tests/gin*|docs/ginterest*|scripts/gin-*|supabase/migrations/*gin*) gin=true ;;
    # The consumer website (vinterest.app) alone: its own pages, build and test. Its phones are pictures or the app's own
    # screens, so a change to the app still runs the whole suite, which has tests/site.spec.js in it. site/teams/ is
    # Teams' website and falls through to the suite below (Carey, 2 Jan 2027: a website change ran every Teams test).
    site/teams/*) full=true ;;
    site/*|scripts/site.mjs|scripts/site-shots.mjs|scripts/site-capture.mjs|scripts/site-og.mjs|scripts/site-video.mjs|tests/site.spec.js|docs/site-setup.md) site=true ;;
    # Shared by every app: they go with whichever app changed beside them.
    _worker.js|scripts/build.mjs|scripts/app-sources.mjs|scripts/test-scope.sh|scripts/serve.mjs|.github/*|CLAUDE.md|README.md|playwright.config.js|package.json|package-lock.json|supabase/tests/*|tests/build.spec.js|tests/worker-model.spec.js|tests/helpers.js|.gitignore) ;;
    # Anything else is the consumer app or Teams.
    *) full=true ;;
  esac
done <<< "$FILES"

# Shared files alone (no app's own files): the consumer suite, which covers the build and the Worker.
if [ "$agency$store$gin$full$site" = "falsefalsefalsefalsefalse" ]; then full=true; fi
# The whole suite already runs the website's test.
if [ "$full" = true ]; then site=false; fi
pick "$agency" "$store" "$gin" "$full" "$site"
