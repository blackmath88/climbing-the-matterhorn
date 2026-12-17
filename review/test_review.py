"""Run with python test_review.py and Playwright Chromium installed."""
import io
import os
import json
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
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
    with sync_playwright() as p:
        browser = p.chromium.launch()
        t = browser.new_page()
        errors = []
        t.on('pageerror', lambda e: errors.append(str(e)))
        t.goto(Path(__file__).with_name('index.html').as_uri())
        assert t.locator('#tabs button').count() == 3, errors
        for width in [320, 390, 1280]:
            t.set_viewport_size({'width': width, 'height': 900})
            assert t.evaluate('document.documentElement.scrollWidth') <= width
        t.click('summary')
        assert "81 %" in t.inner_text('output')
        def export(selector):
            with t.expect_download() as event:
                t.click(selector)
            return event.value.path().read_bytes()
        raw = export('#original')
        t.click('#no')
        assert export('#save') == raw
        t.click('#yes')
        corrected = pixels(export('#save'))
        original = pixels(raw)
        assert original.crop((0,0,450,100)) == corrected.crop((0,0,450,100))
        assert original != corrected
        t.locator('nav button').nth(1).click()
        t.click('#yes')
        assert pixels(export('#save')) == corrected
        t.locator('nav button').nth(2).click()
        t.fill('#alt', 'Prüfung (2026) 🏔')
        t.click('#yes')
        doc = PdfReader(io.BytesIO(export('#save')), strict=True)
        tags = doc.root_object['/StructTreeRoot']['/K'][0].get_object()['/K']
        assert tags[2].get_object()['/S'] == '/H2'
        assert tags[3].get_object()['/Alt'] == 'Prüfung (2026) 🏔'
        t.fill('#alt', 'changed')
        assert json.loads(export('#log'))['decisions'][2]['state'] == 'offen'
        t.goto('http://127.0.0.1:8717/')
        t.locator('nav button').nth(2).click()
        t.click('#ai')
        t.wait_for_function("document.querySelector('#alt').value === 'Test draft'")
        assert 'fake-example' not in t.content()
        assert t.request.post(t.url+'suggest').status == 403
        assert not errors, errors
        browser.close()
        print('OK')
