#!/usr/bin/env bash
# Publish the built site (_site/) to the gh-pages branch using a throwaway git worktree.
# Usage: scripts/deploy.sh          (build first; `make deploy` does)
#        scripts/deploy.sh --check  (preflight only)
#        DRY_RUN=1 scripts/deploy.sh   (commit in the worktree, skip the push)
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="_site"
BRANCH="gh-pages"
DRY_RUN="${DRY_RUN:-0}"
die() { echo "error: $*" >&2; exit 1; }

# ---- Preflight -------------------------------------------------------------
command -v git >/dev/null   || die "git is not installed."
command -v rsync >/dev/null || die "rsync is not installed."
# gh is only used to read the Pages settings and the final URL; the push itself goes through git (ssh/https).
# ALLOW_NO_GH=1 turns a missing/unauthenticated gh into a warning instead of an error.
HAVE_GH=1
git rev-parse --git-dir >/dev/null 2>&1 || die "not inside a git repository."
git remote get-url origin >/dev/null 2>&1 || die "no 'origin' remote. Add one: git remote add origin git@github.com:<owner>/<repo>.git"

HOST="$(scripts/pages-info.sh host)"
OWNER="$(scripts/pages-info.sh owner)"
REPO="$(scripts/pages-info.sh repo)"
if ! command -v gh >/dev/null 2>&1; then
  [[ "${ALLOW_NO_GH:-0}" == 1 ]] || die "GitHub CLI (gh) is not installed. https://cli.github.com (or set ALLOW_NO_GH=1)"
  HAVE_GH=0; echo "warning: gh is not installed; skipping the Pages settings check." >&2
elif ! gh auth status --hostname "$HOST" >/dev/null 2>&1; then
  [[ "${ALLOW_NO_GH:-0}" == 1 ]] || die "gh is not authenticated for $HOST. Run: gh auth login --hostname $HOST (or set ALLOW_NO_GH=1 to deploy without the Pages check)"
  HAVE_GH=0; echo "warning: gh is not authenticated for $HOST; skipping the Pages settings check." >&2
fi

[[ "${1:-}" == "--check" ]] && { echo "Preflight ok: origin $OWNER/$REPO on $HOST$([[ $HAVE_GH == 1 ]] && echo ', gh authenticated' || echo ', gh unavailable (allowed)')."; exit 0; }
[[ -f "$SITE/index.html" ]] || die "$SITE/ is empty. Run 'make build' first (or use 'make deploy')."

# ---- Throwaway worktree, always cleaned up ---------------------------------
TMP=""
cleanup() {
  local code=$?
  if [[ -n "$TMP" ]]; then
    git worktree remove --force "$TMP" >/dev/null 2>&1 || rm -rf "$TMP"
    git worktree prune >/dev/null 2>&1 || true
  fi
  [[ $code -eq 0 ]] || echo "Deploy failed; temporary worktree removed. Nothing was left behind." >&2
  exit $code
}
trap cleanup EXIT INT TERM

echo "Fetching $BRANCH from origin..."
if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
  git fetch --quiet origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
  PARENT="$(git rev-parse "refs/remotes/origin/$BRANCH")"
else
  # First deploy: start the branch from an empty root commit (works even before main has commits).
  echo "No $BRANCH branch yet; it will be created."
  EMPTY_TREE="$(git hash-object -t tree -w /dev/null)"
  PARENT="$(git commit-tree "$EMPTY_TREE" -m "Initialise $BRANCH")"
fi

TMP="$(mktemp -d "${TMPDIR:-/tmp}/lokhi-pages.XXXXXX")"
git worktree add --quiet --detach "$TMP" "$PARENT"
rsync -a --delete --exclude='/.git' "$SITE"/ "$TMP"/
git -C "$TMP" add -A

SRC="$(git rev-parse --short HEAD 2>/dev/null || echo 'no-commit')"
git diff --quiet HEAD 2>/dev/null || SRC="$SRC+local-changes"

if git -C "$TMP" diff --cached --quiet; then
  echo "Nothing changed since the last deploy; $BRANCH is already up to date."
else
  git -C "$TMP" commit --quiet -m "Deploy site from $SRC"
  if [[ "$DRY_RUN" == 1 ]]; then
    echo "DRY RUN: committed $(git -C "$TMP" rev-parse --short HEAD) in a temporary worktree; not pushing."
    git -C "$TMP" show --stat --oneline --format='%h %s' HEAD | tail -n +1 | head -15
  else
    echo "Pushing to origin/$BRANCH..."
    git -C "$TMP" push origin "HEAD:refs/heads/$BRANCH"
  fi
fi

# ---- Pages status and URL ---------------------------------------------------
URL="$(scripts/pages-info.sh url)"
PAGES=""
[[ $HAVE_GH == 1 ]] && PAGES="$(GH_HOST="$HOST" gh api "repos/$OWNER/$REPO/pages" 2>/dev/null || true)"
if [[ $HAVE_GH == 0 ]]; then
  echo
  echo "Could not check GitHub Pages settings (no gh login). Make sure Pages is enabled:"
  echo "  Settings > Pages > Source: Deploy from a branch > $BRANCH / (root)"
elif [[ -z "$PAGES" ]]; then
  echo
  echo "GitHub Pages is not enabled for $OWNER/$REPO (or the API could not be reached)."
  echo "Enable it once, then re-run:"
  echo "  gh api -X POST repos/$OWNER/$REPO/pages --hostname $HOST -f 'source[branch]=$BRANCH' -f 'source[path]=/'"
  echo "  (or Settings > Pages > Source: Deploy from a branch > $BRANCH / root)"
else
  BUILD_TYPE="$(GH_HOST="$HOST" gh api "repos/$OWNER/$REPO/pages" --jq '.build_type' 2>/dev/null || true)"
  API_URL="$(GH_HOST="$HOST" gh api "repos/$OWNER/$REPO/pages" --jq '.html_url' 2>/dev/null || true)"
  [[ -n "$API_URL" ]] && URL="$API_URL"
  if [[ "$BUILD_TYPE" == "workflow" ]]; then
    echo
    echo "warning: Pages is set to deploy from GitHub Actions, so the $BRANCH branch is NOT being served."
    echo "  Switch Settings > Pages > Source to 'Deploy from a branch' ($BRANCH / root), or use the Actions workflow instead."
  fi
fi

echo
echo "Site URL: $URL"
[[ "$DRY_RUN" == 1 ]] || echo "(GitHub can take a minute or two to publish the new version.)"
