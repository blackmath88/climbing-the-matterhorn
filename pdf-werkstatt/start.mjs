#!/usr/bin/env node
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  EXAMPLES,
  MAX_JSON_BYTES,
  MAX_PDF_BYTES,
  WerkstattEngine,
} from './lib/engine.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, 'public');

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function setSecurityHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(res, status, data) {
  setSecurityHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: String(message || 'Unbekannter Fehler.') });
}

function readBody(req, maxBytes) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let total = 0;
    let done = false;
    req.on('data', (chunk) => {
      if (done) return;
      total += chunk.length;
      if (total > maxBytes) {
        done = true;
        rejectBody(Object.assign(new Error('Die Datei überschreitet die erlaubte Grösse.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!done) {
        done = true;
        resolveBody(Buffer.concat(chunks));
      }
    });
    req.on('error', (err) => {
      if (!done) {
        done = true;
        rejectBody(err);
      }
    });
  });
}

export function createWerkstattServer({ port = Number(process.env.PORT || 4173) } = {}) {
  const token = randomBytes(24).toString('hex');
  const engine = new WerkstattEngine();
  let boundPort = port;

  const indexTemplate = readFileSync(join(PUBLIC_DIR, 'index.html'), 'utf8');
  const styleCss = readFileSync(join(PUBLIC_DIR, 'style.css'), 'utf8');
  const appJs = readFileSync(join(PUBLIC_DIR, 'app.js'), 'utf8');

  const expectedHost = () => `127.0.0.1:${boundPort}`;
  const expectedOrigin = () => `http://127.0.0.1:${boundPort}`;
  // Nur auf ausdrücklichen Wunsch: eine zusätzliche Adresse, zum Beispiel hinter einem privaten HTTPS-Tunnel.
  const extraHost = process.env.WERKSTATT_HOST || null;
  const allowed = (host, origin) =>
    (host === expectedHost() && (origin === undefined || origin === expectedOrigin())) ||
    (extraHost !== null && host === extraHost && (origin === undefined || origin === `https://${extraHost}`));

  function checkOriginAndHost(req, res) {
    const host = req.headers.host;
    if (!allowed(host, undefined)) {
      sendError(res, 403, 'Ungültiger Host-Header.');
      return false;
    }
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      sendError(res, 403, 'Anfragen von fremden Quellen sind nicht erlaubt.');
      return false;
    }
    const origin = req.headers.origin;
    if (!allowed(host, origin)) {
      sendError(res, 403, 'Fremder Ursprung abgelehnt.');
      return false;
    }
    if (req.method === 'POST' && origin === undefined) {
      sendError(res, 403, 'Fehlender oder fremder Ursprung.');
      return false;
    }
    return true;
  }

  function checkToken(req, urlObj, res) {
    const supplied = req.headers['x-werkstatt-token'] || urlObj.searchParams.get('token') || '';
    if (!safeEqual(String(supplied), token)) {
      sendError(res, 403, 'Ungültiges Sitzungstoken.');
      return false;
    }
    return true;
  }

  const server = createServer(async (req, res) => {
    try {
      if (!checkOriginAndHost(req, res)) return;

      const urlObj = new URL(req.url || '/', expectedOrigin());
      const pathname = urlObj.pathname;

      // Statische Oberfläche
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        setSecurityHeaders(res);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(indexTemplate.replace('__WERKSTATT_TOKEN__', token));
        return;
      }

      if (req.method === 'GET' && pathname === '/style.css') {
        setSecurityHeaders(res);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/css; charset=utf-8');
        res.end(styleCss);
        return;
      }

      if (req.method === 'GET' && pathname === '/app.js') {
        setSecurityHeaders(res);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.end(appJs);
        return;
      }

      // Ab hier nur geschützte API-Endpunkte
      if (!pathname.startsWith('/api/')) {
        sendError(res, 404, 'Nicht gefunden.');
        return;
      }

      if (!checkToken(req, urlObj, res)) return;

      // GET /api/examples
      if (req.method === 'GET' && pathname === '/api/examples') {
        sendJson(res, 200, { examples: EXAMPLES });
        return;
      }

      // POST /api/open-example
      if (req.method === 'POST' && pathname === '/api/open-example') {
        const body = await readBody(req, 8192);
        let payload;
        try {
          payload = JSON.parse(body.toString('utf8'));
        } catch {
          sendError(res, 400, 'Ungültige Anfrage.');
          return;
        }
        const summary = await engine.openExample(payload?.id);
        sendJson(res, 200, summary);
        return;
      }

      // POST /api/open-upload
      if (req.method === 'POST' && pathname === '/api/open-upload') {
        const rawName = req.headers['x-file-name'] || 'dokument.pdf';
        let displayName = 'dokument.pdf';
        try {
          displayName = decodeURIComponent(String(rawName));
        } catch {
          displayName = String(rawName);
        }
        const buffer = await readBody(req, MAX_PDF_BYTES);
        const summary = await engine.openFromBuffer(buffer, displayName);
        sendJson(res, 200, summary);
        return;
      }

      // Sitzungs-Endpunkte: /api/session/:id/...
      const mSession = pathname.match(/^\/api\/session\/([a-f0-9]{16,32})(?:\/(.*))?$/);
      if (mSession) {
        const [, sessionId, rest = ''] = mSession;
        const session = engine.getSession(sessionId);
        if (!session) {
          sendError(res, 404, 'Sitzung nicht gefunden.');
          return;
        }

        // GET /api/session/:id
        if (req.method === 'GET' && rest === '') {
          sendJson(res, 200, engine.getSummary(session));
          return;
        }

        // GET /api/session/:id/page/:num
        const mPage = rest.match(/^page\/(\d+)$/);
        if (req.method === 'GET' && mPage) {
          const data = engine.getPageData(sessionId, Number(mPage[1]));
          sendJson(res, 200, data);
          return;
        }

        // GET /api/session/:id/page/:num/image
        const mImg = rest.match(/^page\/(\d+)\/image$/);
        if (req.method === 'GET' && mImg) {
          const variant = urlObj.searchParams.get('variant') === 'repaired' ? 'repaired' : 'original';
          const jpg = engine.renderPageImage(sessionId, Number(mImg[1]), variant);
          setSecurityHeaders(res);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'image/jpeg');
          res.end(jpg);
          return;
        }

        // POST /api/session/:id/report
        if (req.method === 'POST' && rest === 'report') {
          const buffer = await readBody(req, MAX_JSON_BYTES);
          const summary = engine.loadExternalReport(sessionId, buffer);
          sendJson(res, 200, summary);
          return;
        }

        // POST /api/session/:id/apply
        if (req.method === 'POST' && rest === 'apply') {
          const buffer = await readBody(req, MAX_JSON_BYTES);
          let payload;
          try {
            payload = JSON.parse(buffer.toString('utf8'));
          } catch {
            sendError(res, 400, 'Ungültige Entscheidungsdaten.');
            return;
          }
          const result = engine.applyDecisions(sessionId, payload?.decisions);
          sendJson(res, 200, result);
          return;
        }

        // GET /api/session/:id/download/:kind
        const mDl = rest.match(/^download\/(pdf|decisions|receipt)$/);
        if (req.method === 'GET' && mDl) {
          const rep = session.repaired;
          if (!rep) {
            sendError(res, 404, 'Noch keine reparierte Datei vorhanden.');
            return;
          }
          const kind = mDl[1];
          const map = {
            pdf: { path: rep.pdfPath, name: rep.pdfFilename, type: 'application/pdf' },
            decisions: {
              path: rep.decisionsPath,
              name: rep.decisionsFilename,
              type: 'application/json; charset=utf-8',
            },
            receipt: {
              path: rep.receiptPath,
              name: rep.receiptFilename,
              type: 'text/markdown; charset=utf-8',
            },
          };
          const target = map[kind];
          const content = readFileSync(target.path);
          setSecurityHeaders(res);
          res.statusCode = 200;
          res.setHeader('Content-Type', target.type);
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="${target.name.replace(/["\\\r\n]/g, '_')}"`
          );
          res.end(content);
          return;
        }
      }

      sendError(res, 404, 'Unbekannter Endpunkt.');
    } catch (err) {
      const status = err?.status && Number.isInteger(err.status) ? err.status : 400;
      sendError(res, status, err?.message || 'Verarbeitung fehlgeschlagen.');
    }
  });

  const start = () =>
    new Promise((resolveStart, rejectStart) => {
      server.once('error', rejectStart);
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        boundPort = typeof addr === 'object' && addr ? addr.port : port;
        resolveStart({ port: boundPort, url: `http://127.0.0.1:${boundPort}`, token });
      });
    });

  const stop = () =>
    new Promise((resolveStop) => {
      server.close(() => {
        engine.cleanup();
        resolveStop();
      });
    });

  return { server, engine, start, stop, token };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const requestedPort = Number(process.env.PORT || 4173);
  const app = createWerkstattServer({ port: requestedPort });

  const shutdown = async () => {
    await app.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', () => app.engine.cleanup());

  try {
    const info = await app.start();
    console.log(`PDF-Werkstatt läuft lokal auf ${info.url}`);
    console.log('Nichts verlässt diesen Rechner. Beenden mit Ctrl+C.');
  } catch (err) {
    if (err?.code === 'EADDRINUSE' && requestedPort !== 0) {
      const fallback = createWerkstattServer({ port: 0 });
      process.removeAllListeners('SIGINT');
      process.removeAllListeners('SIGTERM');
      const stopFallback = async () => {
        await fallback.stop();
        process.exit(0);
      };
      process.on('SIGINT', stopFallback);
      process.on('SIGTERM', stopFallback);
      const info = await fallback.start();
      console.log(`PDF-Werkstatt läuft lokal auf ${info.url}`);
      console.log('Nichts verlässt diesen Rechner. Beenden mit Ctrl+C.');
    } else {
      console.error('PDF-Werkstatt konnte nicht gestartet werden:', err.message);
      process.exitCode = 1;
    }
  }
}
