#!/usr/bin/env bash
# Serve _site/ under the same subpath GitHub Pages will use, so broken subpaths show up locally.
# Usage: scripts/preview.sh [BASE_PREFIX] [PORT]
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${1:-}"; PORT="${2:-8000}"
[[ -f _site/index.html ]] || { echo "error: _site/ is empty; run 'make build' first." >&2; exit 1; }

# If the port is taken (often an earlier preview still running), use the next free one and say so.
free_port() {
  python3 - "$1" <<'PY'
import socket, sys
start = int(sys.argv[1])
for port in range(start, start + 20):
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(("", port))
        except OSError:
            continue
        print(port)
        break
else:
    sys.exit(1)
PY
}
WANT="$PORT"
PORT="$(free_port "$WANT")" || { echo "error: no free port between $WANT and $((WANT + 19)). Stop other servers or pass PORT=<n>." >&2; exit 1; }
[[ "$PORT" == "$WANT" ]] || echo "Port $WANT is busy (an earlier preview may still be running); using $PORT instead."

ROOT="$PWD/_site"
if [[ -n "$BASE" ]]; then
  TMP="$(mktemp -d "${TMPDIR:-/tmp}/lokhi-preview.XXXXXX")"
  trap 'rm -rf "$TMP"' EXIT INT TERM
  mkdir -p "$TMP$(dirname "$BASE")"
  ln -s "$PWD/_site" "$TMP$BASE"
  ROOT="$TMP"
fi
echo "Preview: http://localhost:$PORT${BASE}/   (Ctrl+C to stop)"
# Same as `python3 -m http.server`, but tells the browser not to cache, so every rebuild shows on refresh.
python3 - "$ROOT" "$PORT" <<'PY'
import sys, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
root, port = sys.argv[1], int(sys.argv[2])
ThreadingHTTPServer(("", port), functools.partial(NoCache, directory=root)).serve_forever()
PY
