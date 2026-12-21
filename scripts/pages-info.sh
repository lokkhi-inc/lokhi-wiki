#!/usr/bin/env bash
# Derives GitHub Pages facts from the `origin` remote.
# Usage: scripts/pages-info.sh host|owner|repo|base|url
set -euo pipefail
cd "$(dirname "$0")/.."

origin="$(git remote get-url origin 2>/dev/null || true)"
[[ -n "$origin" ]] || { echo "No 'origin' remote. Add one: git remote add origin git@github.com:<owner>/<repo>.git" >&2; exit 1; }

# Accepts git@host:owner/repo(.git), ssh://git@host/owner/repo(.git), https://host/owner/repo(.git)
if [[ "$origin" =~ ^(ssh://)?([^@/]+@)?([^:/]+)[:/]([^/]+)/([^/]+)$ ]]; then
  host="${BASH_REMATCH[3]}"; owner="${BASH_REMATCH[4]}"; repo="${BASH_REMATCH[5]%.git}"
elif [[ "$origin" =~ ^(file://)?/.*/([^/]+)/([^/]+)$ ]]; then
  host="localhost"; owner="${BASH_REMATCH[2]}"; repo="${BASH_REMATCH[3]%.git}"   # local path remote (testing)
else
  echo "Cannot parse origin URL: $origin" >&2; exit 1
fi

# <owner>.github.io repos are served from the domain root; everything else from /<repo>/.
user_site=0
[[ "$(tr '[:upper:]' '[:lower:]' <<<"$repo")" == "$(tr '[:upper:]' '[:lower:]' <<<"$owner").github.io" ]] && user_site=1

case "${1:-}" in
  host)  echo "$host" ;;
  owner) echo "$owner" ;;
  repo)  echo "$repo" ;;
  base)  if [[ $user_site == 1 ]]; then echo ""; else echo "/$repo"; fi ;;
  url)   if [[ "$host" == "github.com" ]]; then
           if [[ $user_site == 1 ]]; then echo "https://$owner.github.io/"; else echo "https://$owner.github.io/$repo/"; fi
         else
           echo "https://$host/pages/$owner/$repo/"   # GitHub Enterprise default; deploy.sh prefers the API's answer
         fi ;;
  *) echo "usage: $0 host|owner|repo|base|url" >&2; exit 2 ;;
esac
