"""Local preview server: python3 tools/serve.py [port]. Same as http.server, but tells the browser not to cache, so an edited page shows up on refresh."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print(f"http://127.0.0.1:{port}  (serving {SITE})")
    ThreadingHTTPServer(("127.0.0.1", port), partial(NoCache, directory=str(SITE))).serve_forever()
