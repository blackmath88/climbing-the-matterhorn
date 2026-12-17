"""Optional local AI adapter. No document upload, no request logging."""
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler

ADDRESS = "127.0.0.1:8717"
URL = os.getenv("REVIEW_ENDPOINT", "")
MODEL = os.getenv("REVIEW_MODEL", "")
KEY = os.getenv("REVIEW_KEY", "")
endpoint = urlsplit(URL)
if URL and (not endpoint.hostname or endpoint.username or endpoint.query or
            not (endpoint.scheme == "https" or
                 (endpoint.scheme == "http" and endpoint.hostname == "127.0.0.1"))):
    raise SystemExit("Use a trusted HTTPS endpoint or loopback HTTP without URL credentials.")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def suggest():
    payload = {"model": MODEL, "messages": [{"role": "user", "content":
        "Schreibe nur einen kurzen deutschen Alternativtext mit allen Werten. "
        "Balkendiagramm Velofahrten pro Tag: Jan 120, Feb 160, Mär 140, Apr 200, Mai 260, Jun 320."}]}
    headers = {"Content-Type": "application/json"}
    if KEY:
        headers["Authorization"] = "Bearer " + KEY
    req = Request(URL, json.dumps(payload).encode(), headers)
    with build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=20) as res:
        draft = json.loads(res.read(65536))["choices"][0]["message"]["content"].strip()
        if not 0 < len(draft) <= 450:
            raise ValueError()
        return draft


class Review(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, value, status=200):
        html = isinstance(value, bytes)
        body = value if html else json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8" if html else "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != ADDRESS:
            return self.reply({}, 403)
        if self.path == "/":
            return self.reply(Path(__file__).with_name("index.html").read_bytes())
        if self.path == "/mode":
            return self.reply({"ai": bool(URL and MODEL), "host": endpoint.hostname})
        self.reply({}, 404)

    def do_POST(self):
        if not (URL and MODEL and self.path == "/suggest" and
                self.headers.get("Host") == ADDRESS and
                self.headers.get("Origin") == "http://" + ADDRESS and
                self.headers.get("X-Review") == "1"):
            return self.reply({}, 403)
        try:
            draft = suggest()
        except Exception:
            return self.reply({}, 502)
        self.reply({"draft": draft})


if __name__ == "__main__":
    print("http://" + ADDRESS)
    HTTPServer(("127.0.0.1", 8717), Review).serve_forever()
