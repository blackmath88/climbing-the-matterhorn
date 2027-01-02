// Browser-Test ohne npm-Pakete und ohne feste Browser-Pfade.
// Findet selbstständig einen installierten Chromium/Chrome-Browser oder überspringt sauber.
// Aufruf: node --test pdf-werkstatt/tests/browser.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import { createConnection } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { createWerkstattServer } from '../start.mjs';
import { buildPageScript } from '../lib/script.mjs';
import { read as readPdf } from '../../pdf-guide/reader.mjs';

function findBrowser() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const names = [
    'chromium',
    'chromium-browser',
    'google-chrome',
    'google-chrome-stable',
    'chrome',
  ];
  for (const bin of names) {
    try {
      const out = execFileSync('which', [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (out && existsSync(out)) return out;
    } catch {}
  }
  // Bekannte Cache- und Installationsverzeichnisse absuchen (keine festen Einzelpfade)
  const roots = [
    join(homedir(), '.cache', 'ms-playwright'),
    '/opt',
    '/Applications',
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    try {
      const entries = readdirSync(root, { withFileTypes: true });
      for (const e of entries) {
        if (!e.isDirectory()) continue;
        if (!/chrom|playwright/i.test(e.name)) continue;
        const candidates = [
          join(root, e.name, 'chrome'),
          join(root, e.name, 'chrome-linux', 'chrome'),
          join(root, e.name, 'chrome-linux64', 'chrome'),
          join(root, e.name, 'Contents', 'MacOS', 'Google Chrome'),
        ];
        for (const c of candidates) {
          if (existsSync(c)) return c;
        }
      }
    } catch {}
  }
  return null;
}

// Kleiner RFC-6455 WebSocket-Client für CDP ohne npm-Abhängigkeiten
function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const key = randomBytes(16).toString('base64');
    const sock = createConnection({ host: u.hostname, port: Number(u.port) }, () => {
      sock.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
          `Host: ${u.host}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`
      );
    });

    let upgraded = false;
    let buf = Buffer.alloc(0);
    let nextId = 1;
    const pending = new Map();

    const sendFrame = (text) => {
      const payload = Buffer.from(text, 'utf8');
      const mask = randomBytes(4);
      let header;
      if (payload.length < 126) {
        header = Buffer.from([0x81, 0x80 | payload.length]);
      } else if (payload.length < 65536) {
        header = Buffer.alloc(4);
        header[0] = 0x81;
        header[1] = 0x80 | 126;
        header.writeUInt16BE(payload.length, 2);
      } else {
        header = Buffer.alloc(10);
        header[0] = 0x81;
        header[1] = 0x80 | 127;
        header.writeBigUInt64BE(BigInt(payload.length), 2);
      }
      const masked = Buffer.alloc(payload.length);
      for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
      sock.write(Buffer.concat([header, mask, masked]));
    };

    const send = (method, params = {}) =>
      new Promise((ok, no) => {
        const id = nextId++;
        pending.set(id, { ok, no });
        sendFrame(JSON.stringify({ id, method, params }));
      });

    const close = () => {
      try {
        sock.end();
        sock.destroy();
      } catch {}
    };

    const parseFrames = () => {
      while (buf.length >= 2) {
        const b0 = buf[0];
        const b1 = buf[1];
        const opcode = b0 & 0x0f;
        let len = b1 & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          off = 10;
        }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (opcode === 8) {
          close();
          return;
        }
        if (opcode === 1) {
          try {
            const msg = JSON.parse(payload.toString('utf8'));
            if (msg.id && pending.has(msg.id)) {
              const p = pending.get(msg.id);
              pending.delete(msg.id);
              if (msg.error) p.no(new Error(msg.error.message || 'CDP error'));
              else p.ok(msg.result);
            }
          } catch {}
        }
      }
    };

    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const head = buf.subarray(0, idx).toString('latin1');
        const expected = createHash('sha1')
          .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
          .digest('base64');
        if (!head.includes(expected)) {
          reject(new Error('WebSocket handshake failed'));
          close();
          return;
        }
        upgraded = true;
        buf = buf.subarray(idx + 4);
        resolve({ send, close });
      }
      parseFrames();
    });
    sock.on('error', reject);
  });
}

async function launchBrowser(chromePath) {
  const userDir = mkdtempSync(join(tmpdir(), 'werkstatt-chrome-'));
  const proc = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    let errLog = '';
    const timer = setTimeout(() => reject(new Error('Chrome start timeout: ' + errLog)), 15000);
    proc.stderr.on('data', (d) => {
      const s = d.toString('utf8');
      errLog += s;
      const m = s.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited (${code}): ${errLog}`));
    });
  });

  const debugPort = new URL(wsBrowserUrl).port;
  const targets = await new Promise((resolve, reject) => {
    httpGet(`http://127.0.0.1:${debugPort}/json/list`, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve(JSON.parse(body)));
    }).on('error', reject);
  });
  const pageTarget = targets.find((t) => t.type === 'page');
  const cdp = await connectCdp(pageTarget.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');

  const evalJs = async (expression) => {
    const res = await cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  };

  const waitFor = async (predicateExpr, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await evalJs(`Boolean(${predicateExpr})`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error('Timeout waiting for: ' + predicateExpr);
  };

  const setViewport = async (width, height) => {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 480,
    });
  };

  const pressKey = async (key, code = key) => {
    const keyCodes = { Enter: 13, Space: 32, ' ': 32, Tab: 9, Escape: 27 };
    const vk = keyCodes[key] || 0;
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: key === 'Space' ? ' ' : key,
      code,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
      text: key === 'Enter' ? '\r' : key === 'Space' ? ' ' : undefined,
    });
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: key === 'Space' ? ' ' : key,
      code,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
    });
  };

  const close = () => {
    cdp.close();
    try {
      proc.kill('SIGKILL');
    } catch {}
    try {
      rmSync(userDir, { recursive: true, force: true });
    } catch {}
  };

  return { cdp, evalJs, waitFor, setViewport, pressKey, close };
}

const chromePath = findBrowser();

test('Browser: alle drei Geschichten per Maus und per Tastatur gegen Zwilling', async (t) => {
  if (!chromePath) {
    t.skip('Kein Chromium/Chrome im System gefunden.');
    return;
  }
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'werkstatt-browser-')));
  const app = createWerkstattServer({ port: 0 });
  const { url } = await app.start();
  const browser = await launchBrowser(chromePath);

  const stories = [
    { id: 'notfall', twin: 'notfall-klingenthal.twin.pdf' },
    { id: 'hallenbad', twin: 'hallenbad-tarife.twin.pdf' },
    { id: 'schluessel', twin: 'schluessel-brief.twin.pdf' },
  ];

  try {
    await browser.setViewport(1440, 900);

    for (const mode of ['mouse', 'keyboard']) {
      for (const st of stories) {
        await browser.cdp.send('Page.navigate', { url });
        await browser.waitFor(`document.querySelector('button[data-example-id="${st.id}"]')`);

        const activate = async (selector) => {
          if (mode === 'mouse') {
            await browser.evalJs(`document.querySelector(${JSON.stringify(selector)}).click()`);
          } else {
            await browser.evalJs(`document.querySelector(${JSON.stringify(selector)}).focus()`);
            await browser.pressKey('Enter', 'Enter');
          }
        };

        // 1. Geschichte öffnen -> startet in «Zuerst zuhören»
        await activate(`button[data-example-id="${st.id}"]`);
        await browser.waitFor(`!document.getElementById('listen-stage').hidden`);

        // Erster Schritt im Zuhör-Modus
        await activate('#btn-listen-next');
        const firstLine = await browser.evalJs(`document.getElementById('listen-text').textContent`);
        assert.ok(firstLine && firstLine.length > 3, `${st.id} (${mode}): erste Zeile fehlt`);

        // 2. Seite aufdecken
        await activate('#btn-reveal-page');
        await browser.waitFor(`!document.getElementById('workshop-main').hidden`);
        await browser.waitFor(`document.querySelectorAll('#script-list li').length > 0`);

        // 3. Reparatur ausführen
        if (st.id === 'notfall') {
          await activate('.order-editor button[data-move-pos="2"][data-move-dir="up"]');
          await activate('.order-editor button[data-move-pos="4"][data-move-dir="up"]');
          await activate('.order-editor button[data-move-pos="3"][data-move-dir="up"]');
          if (mode === 'mouse') {
            await browser.evalJs(`document.querySelector('input[type="radio"][value="übernehmen"]').click()`);
          } else {
            await browser.evalJs(`document.querySelector('input[type="radio"][value="übernehmen"]').focus()`);
            await browser.pressKey('Space', 'Space');
          }
        } else if (st.id === 'hallenbad') {
          const count = await browser.evalJs(
            `document.querySelectorAll('#script-list input[type="radio"][value="übernehmen"]').length`
          );
          assert.equal(count, 3, 'Hallenbad braucht 3 Spaltenkopf-Vorschläge');
          for (let i = 0; i < count; i++) {
            if (mode === 'mouse') {
              await browser.evalJs(
                `document.querySelectorAll('#script-list input[type="radio"][value="übernehmen"]')[${i}].click()`
              );
            } else {
              await browser.evalJs(
                `document.querySelectorAll('#script-list input[type="radio"][value="übernehmen"]')[${i}].focus()`
              );
              await browser.pressKey('Space', 'Space');
            }
          }
        } else if (st.id === 'schluessel') {
          const descText = 'Seiteneingang Ost, Schlüsseltresor mit Code 4829.';
          await browser.evalJs(`(() => {
            const ta = document.querySelector('#script-list textarea');
            ta.focus();
            ta.value = ${JSON.stringify(descText)};
            ta.dispatchEvent(new Event('input', { bubbles: true }));
          })()`);
          if (mode === 'mouse') {
            await browser.evalJs(`document.querySelector('#script-list input[type="radio"][value="übernehmen"]').click()`);
          } else {
            await browser.evalJs(`document.querySelector('#script-list input[type="radio"][value="übernehmen"]').focus()`);
            await browser.pressKey('Space', 'Space');
          }
        }

        // Übernehmen -> Vorher und Nachher öffnet sich
        await activate('#btn-apply');
        await browser.waitFor(`!document.getElementById('view-compare').hidden`, 20000);
        await browser.waitFor(`document.querySelectorAll('#diff-lines-after li').length > 0`);

        // Reparierte PDF über den echten Download-Link holen und mit Zwilling vergleichen
        const dlHref = await browser.evalJs(`document.getElementById('dl-pdf').getAttribute('href')`);
        assert.ok(dlHref && dlHref.includes('/download/pdf'), `${st.id} (${mode}): Download-Link fehlt`);
        const fullUrl = new URL(dlHref, url).href;
        const pdfBytes = await new Promise((ok, no) => {
          httpGet(fullUrl, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => ok(Buffer.concat(chunks)));
          }).on('error', no);
        });
        const repFile = join(dir, `${st.id}-${mode}.pdf`);
        writeFileSync(repFile, pdfBytes);

        const twinPath = new URL(`../examples/${st.twin}`, import.meta.url).pathname;
        const repSpoken = buildPageScript(readPdf(repFile).document.pages[0]).steps.map((s) => s.spoken);
        const twinSpoken = buildPageScript(readPdf(twinPath).document.pages[0]).steps.map((s) => s.spoken);
        assert.deepEqual(repSpoken, twinSpoken, `${st.id} (${mode}): Ergebnis weicht vom Zwilling ab`);
      }
    }
  } finally {
    browser.close();
    await app.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Browser: 36 lange Dokumente, alle Seiten und kein Überlauf bei 390, 820, 1440 px', async (t) => {
  if (!chromePath) {
    t.skip('Kein Chromium/Chrome im System gefunden.');
    return;
  }
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'werkstatt-long-')));
  const app = createWerkstattServer({ port: 0 });
  const { url } = await app.start();
  const browser = await launchBrowser(chromePath);

  try {
    execFileSync(
      process.execPath,
      [new URL('../../pdf-tests-long/generate.mjs', import.meta.url).pathname, dir],
      { stdio: 'ignore' }
    );
    const key = JSON.parse(readFileSync(new URL('../../pdf-tests-long/key.json', import.meta.url)));
    const files = readdirSync(dir, { recursive: true });

    await browser.cdp.send('Page.navigate', { url });
    await browser.waitFor(`document.getElementById('single-file-input')`);

    for (let idx = 0; idx < key.length; idx++) {
      const k = key[idx];
      const filePath = join(dir, files.find((f) => f.endsWith(k.file)));
      const b64 = readFileSync(filePath).toString('base64');

      // PDF in den Browser laden (identisch zum Dateidialog)
      await browser.evalJs(`(async () => {
        const bin = atob(${JSON.stringify(b64)});
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const file = new File([arr], ${JSON.stringify(k.file)}, { type: 'application/pdf' });
        const dt = new DataTransfer();
        dt.items.add(file);
        const input = document.getElementById('single-file-input');
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);

      await browser.waitFor(
        `!document.getElementById('view-workshop').hidden && document.getElementById('doc-title').textContent.length > 0`,
        20000
      );

      // Prüfe bei 390, 820 und 1440 px auf horizontalen Überlauf und Überlappung der Steuerleiste
      for (const [w, h] of [
        [390, 844],
        [820, 1080],
        [1440, 900],
      ]) {
        await browser.setViewport(w, h);
        const layout = await browser.evalJs(`(() => {
          const sw = document.documentElement.scrollWidth;
          const iw = window.innerWidth;
          const bar = document.getElementById('slim-bar').getBoundingClientRect();
          const stage = document.querySelector('.stage-pane').getBoundingClientRect();
          return { sw, iw, barBottom: bar.bottom, stageTop: stage.top };
        })()`);
        assert.ok(
          layout.sw <= layout.iw + 1,
          `${k.file} läuft bei ${w}px horizontal über (${layout.sw} > ${layout.iw})`
        );
        assert.ok(
          layout.stageTop >= layout.barBottom - 2,
          `${k.file}: Seitenbild überlappt Steuerleiste bei ${w}px`
        );
      }

      // Bei mehrseitigen Dokumenten durchgängiges Abspielen über Seitenwechsel prüfen
      const pageCount = await browser.evalJs(
        `document.getElementById('page-select').options.length || 1`
      );
      if (pageCount > 1 && idx === 0) {
        // Auf den letzten Schritt von Seite 1 springen, Abspielen drücken -> muss selbstständig auf Seite 2 wechseln
        await browser.evalJs(`(() => {
          const items = document.querySelectorAll('#script-list > li .script-row-btn');
          if (items.length) items[items.length - 1].click();
          document.getElementById('btn-play').click();
        })()`);
        await browser.waitFor(
          `document.getElementById('page-select').value === '2'`,
          10000
        );
        await browser.evalJs(`document.getElementById('btn-stop').click()`);
      }
      if (pageCount > 1 && idx < 3) {
        for (let p = 1; p <= pageCount; p++) {
          await browser.evalJs(`(() => {
            const sel = document.getElementById('page-select');
            sel.value = String(${p});
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          })()`);
          await browser.waitFor(
            `document.getElementById('page-caption').textContent.includes('Seite ${p}')`,
            10000
          );
        }
      }
      // Zurück zur Startseite für die nächste Datei
      await browser.evalJs(`document.getElementById('btn-home').click()`);
      await browser.waitFor(`!document.getElementById('view-arrive').hidden`);
    }
  } finally {
    browser.close();
    await app.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
