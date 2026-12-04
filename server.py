"""
Server pengembangan Wilayah Insight.
- Menyajikan file statis folder ini (tanpa cache).
- Meneruskan /pp-api/* ke API Pantau Padam UP3 Masohi (same-origin, bebas CORS).

Jalankan:  python server.py [port]
"""
import http.server, json, os, sys, urllib.request, urllib.error

REMOTE = os.environ.get("PP_REMOTE", "https://116-212-73-111.sslip.io")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", 5173))
FORWARD_HEADERS = ("Authorization", "Content-Type", "Accept")


class Handler(http.server.SimpleHTTPRequestHandler):
    def _proxy(self):
        if not self.path.startswith("/pp-api/"):
            return False
        url = REMOTE + "/api/" + self.path[len("/pp-api/"):]
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request(url, data=body, method=self.command)
        for h in FORWARD_HEADERS:
            if self.headers.get(h):
                req.add_header(h, self.headers[h])
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                data, status, ctype = r.read(), r.status, r.headers.get("Content-Type", "application/json")
        except urllib.error.HTTPError as e:
            data, status, ctype = e.read(), e.code, e.headers.get("Content-Type", "application/json")
        except Exception as e:  # jaringan / timeout
            data, status, ctype = json.dumps({"error": f"Proxy gagal: {e}"}).encode(), 502, "application/json"
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
        return True

    def do_GET(self):
        self._proxy() or super().do_GET()

    def do_POST(self):
        self._proxy() or self.send_error(405)

    def do_PUT(self):
        self._proxy() or self.send_error(405)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if "/pp-api/" in (args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f"Wilayah Insight -> http://localhost:{PORT}  (proxy /pp-api -> {REMOTE}/api)")
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
