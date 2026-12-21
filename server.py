"""
Server pengembangan MATA (Manajemen Aktivitas Terintegrasi & Aktual).
- Menyajikan file statis folder ini (tanpa cache).
- Meneruskan /pp-api/* ke API Pantau Padam UP3 Masohi (same-origin, bebas CORS).
- Bila PP_USER & PP_PASS diset di lingkungan, server memegang kredensial (mode proxy
  seperti Netlify Function netlify/functions/pp.js): /pp-api/status -> {configured:true},
  dan setiap permintaan GET diberi Bearer token server (login otomatis, ulang bila 401).

Jalankan:  python server.py [port]
"""
import http.server, json, os, sys, urllib.request, urllib.error

REMOTE = os.environ.get("PP_REMOTE", "https://116-212-73-111.sslip.io")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", 5173))
FORWARD_HEADERS = ("Authorization", "Content-Type", "Accept")
PP_USER, PP_PASS = os.environ.get("PP_USER", ""), os.environ.get("PP_PASS", "")
_tok = {"token": None, "user": None}


def _login():
    req = urllib.request.Request(REMOTE + "/api/auth/login", data=json.dumps({"username": PP_USER, "password": PP_PASS}).encode(),
                                 method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=25) as r:
        body = json.loads(r.read() or b"{}")
    _tok["token"], _tok["user"] = body.get("token"), body.get("user") or {"username": PP_USER}
    return _tok["token"]


class Handler(http.server.SimpleHTTPRequestHandler):
    def _proxy(self):
        if not self.path.startswith("/pp-api/"):
            return False
        sub = self.path[len("/pp-api/"):]
        configured = bool(PP_USER and PP_PASS)
        if sub.split("?")[0] in ("status", ""):
            u = _tok["user"]
            data = json.dumps({"ok": True, "configured": configured,
                               "user": (u.get("nama") or u.get("username") if u else PP_USER) if configured else None}).encode()
            status, ctype = 200, "application/json"
        else:
            url = REMOTE + "/api/" + sub
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(length) if length else None
            data = status = ctype = None
            for attempt in (1, 2):
                req = urllib.request.Request(url, data=body, method=self.command)
                for h in FORWARD_HEADERS:
                    if self.headers.get(h):
                        req.add_header(h, self.headers[h])
                try:
                    if configured and self.command == "GET":
                        req.add_header("Authorization", "Bearer " + (_tok["token"] or _login()))
                    with urllib.request.urlopen(req, timeout=25) as r:
                        data, status, ctype = r.read(), r.status, r.headers.get("Content-Type", "application/json")
                except urllib.error.HTTPError as e:
                    data, status, ctype = e.read(), e.code, e.headers.get("Content-Type", "application/json")
                    if status == 401 and configured and attempt == 1:
                        _tok["token"] = None
                        continue
                except Exception as e:  # jaringan / timeout
                    data, status, ctype = json.dumps({"error": f"Proxy gagal: {e}"}).encode(), 502, "application/json"
                break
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
    print(f"MATA -> http://localhost:{PORT}  (proxy /pp-api -> {REMOTE}/api)")
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
