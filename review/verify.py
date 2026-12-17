"""Run with python verify.py and Node installed."""
import io
import os
import json
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler

import subprocess, urllib.request, urllib.error
from pypdf import PdfReader
import pypdfium2 as pdfium

os.environ.update(REVIEW_MODEL='test', REVIEW_KEY='fake-example',
                  REVIEW_ENDPOINT='http://127.0.0.1:8718/chat')
import serve


class Stub(BaseHTTPRequestHandler):
    def do_POST(self):
        assert self.headers['Authorization'] == 'Bearer fake-example'
        data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert 'Jun 320' in data['messages'][0]['content']
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"choices":[{"message":{"content":"Test draft"}}]}')


def pixels(data):
    with pdfium.PdfDocument(data) as doc:
        return doc[0].render().to_pil().copy()


if __name__ == '__main__':
    for port, handler in [(8717, serve.Review), (8718, Stub)]:
        server = HTTPServer(('127.0.0.1', port), handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()

    raw, contrast, heading, full = [x.encode("ascii") for x in json.loads(
        subprocess.check_output(["node", "verify.cjs"]))]
    for data in (raw, contrast, heading, full):
        doc = PdfReader(io.BytesIO(data), strict=True)
        assert "Zählstelle" in doc.pages[0].extract_text()
        tags = doc.root_object['/StructTreeRoot']['/K'][0].get_object()['/K']
        assert tags[2].get_object()['/S'] == ('/H2' if data in (heading, full) else '/H3')
        assert tags[3].get_object().get('/Alt') == ('Prüfung (2026) 🏔' if data == full else None)
    original, corrected = pixels(raw), pixels(contrast)
    assert original != corrected
    for box in [(0,0,450,128), (0,158,450,510)]:
        assert original.crop(box) == corrected.crop(box)
    assert corrected == pixels(heading) == pixels(full)
    base = 'http://127.0.0.1:8717'
    assert b'fake-example' not in urllib.request.urlopen(base).read()
    req = urllib.request.Request(base+'/suggest', data=b'')
    try:
        urllib.request.urlopen(req)
        raise AssertionError()
    except urllib.error.HTTPError as e:
        assert e.code == 403
    req.add_header('Origin', base)
    req.add_header('X-Review', '1')
    assert json.load(urllib.request.urlopen(req)) == {'draft':'Test draft'}
    print("PDF and adapter checks passed")
