// Prüft die App ohne Browser: Zugriffsschutz, 36 lange Dokumente, Link-Ausgabe, drei Geschichten gegen Zwilling.
// Aufruf: node --test pdf-werkstatt/tests/app.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWerkstattServer } from '../start.mjs';
import { buildPageScript, readerTextOrder } from '../lib/script.mjs';
import { read } from '../../pdf-guide/reader.mjs';

const call = (port, path, { method = 'GET', headers = {}, body } = {}) =>
  new Promise((ok, no) => {
    const r = request({ port, host: '127.0.0.1', path, method, headers }, (res) => {
      const c = [];
      res.on('data', (x) => c.push(x));
      res.on('end', () => {
        const b = Buffer.concat(c);
        let j = null;
        try {
          j = JSON.parse(b);
        } catch {}
        ok({ status: res.statusCode, json: j, body: b });
      });
    });
    r.on('error', no);
    r.end(body);
  });

test('Link-Ausgabe verdoppelt sichtbaren Text und Beschreibung nicht', () => {
  const page = {
    number: 1,
    language: 'de-CH',
    tree: [
      {
        kind: 'tag',
        id: '10 0 R',
        role: '/Link',
        attributes: {},
        items: [
          { kind: 'content', text: 'Anmeldung öffnen', box: [0.1, 0.2, 0.3, 0.24] },
          {
            kind: 'object',
            id: '11 0 R',
            attributes: { '/Subtype': '/Link', '/Contents': 'Anmeldung öffnen' },
          },
        ],
      },
      {
        kind: 'tag',
        id: '12 0 R',
        role: '/Link',
        attributes: {},
        items: [
          { kind: 'content', text: 'Mehr erfahren', box: [0.1, 0.3, 0.3, 0.34] },
          {
            kind: 'object',
            id: '13 0 R',
            attributes: { '/Subtype': '/Link', '/Contents': 'Zur Wegleitung Baugesuch' },
          },
        ],
      },
    ],
  };
  const script = buildPageScript(page, 'de-CH');
  assert.equal(script.steps.length, 2);
  assert.equal(script.steps[0].spoken, 'Link: Anmeldung öffnen');
  assert.equal(script.steps[0].linkDesc, null);
  assert.equal(script.steps[1].spoken, 'Link: Mehr erfahren');
  assert.equal(script.steps[1].linkDesc, 'Zur Wegleitung Baugesuch');
});

test('Werkstatt: Schutz, 36 lange Dokumente und drei Geschichten gegen Zwillinge', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'werkstatt-')));
  const app = createWerkstattServer({ port: 0 });
  const { port, url, token } = await app.start();
  const H = { Origin: url, 'X-Werkstatt-Token': token };
  try {
    // Zugriffsschutz
    assert.equal((await call(port, '/', { headers: { Host: 'boese.example' } })).status, 403);
    assert.equal(
      (await call(port, '/api/examples', { headers: { ...H, 'X-Werkstatt-Token': 'x' } })).status,
      403
    );
    assert.equal(
      (
        await call(port, '/api/open-example', {
          method: 'POST',
          headers: { ...H, Origin: 'https://boese.example' },
          body: '{}',
        })
      ).status,
      403
    );
    assert.equal(
      (
        await call(port, '/api/open-example', {
          method: 'POST',
          headers: { 'X-Werkstatt-Token': token },
          body: '{}',
        })
      ).status,
      403
    );
    assert.equal(
      (await call(port, '/api/open-upload', { method: 'POST', headers: H, body: 'kein PDF' })).status,
      400
    );

    // Alle drei Geschichten öffnen, reparieren und mit dem korrekten Zwilling vergleichen
    const stories = [
      {
        id: 'notfall',
        twin: 'notfall-klingenthal.twin.pdf',
        decide: (items) => [{ id: items[0].id, choice: 'übernehmen', order: [0, 2, 4, 1, 3, 5] }],
      },
      {
        id: 'hallenbad',
        twin: 'hallenbad-tarife.twin.pdf',
        decide: (items) => items.map((i) => ({ id: i.id, choice: 'übernehmen' })),
      },
      {
        id: 'schluessel',
        twin: 'schluessel-brief.twin.pdf',
        decide: (items) => [
          {
            id: items[0].id,
            choice: 'übernehmen',
            text: 'Seiteneingang Ost, Schlüsseltresor mit Code 4829.',
          },
        ],
      },
    ];

    for (const st of stories) {
      const open = await call(port, '/api/open-example', {
        method: 'POST',
        headers: { ...H, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: st.id }),
      });
      assert.equal(open.status, 200, st.id);
      assert.ok(open.json.story?.listenQuestion, `${st.id} braucht eine Zuhör-Frage`);
      const sid = open.json.sessionId;
      const repairable = open.json.planItems.filter((i) => Boolean(i.edit));
      assert.ok(repairable.length >= 1, `${st.id} muss reparierbar sein`);

      const apply = await call(port, `/api/session/${sid}/apply`, {
        method: 'POST',
        headers: { ...H, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decisions: st.decide(repairable) }),
      });
      assert.equal(apply.status, 200, st.id);
      assert.equal(apply.json.created, true, st.id);

      const dl = await call(port, `/api/session/${sid}/download/pdf?token=${token}`, { headers: H });
      assert.equal(dl.status, 200, st.id);
      const repFile = join(dir, `${st.id}-repaired.pdf`);
      writeFileSync(repFile, dl.body);

      const twinPath = new URL(`../examples/${st.twin}`, import.meta.url).pathname;
      const repSpoken = buildPageScript(read(repFile).document.pages[0]).steps.map((s) => s.spoken);
      const twinSpoken = buildPageScript(read(twinPath).document.pages[0]).steps.map((s) => s.spoken);
      assert.deepEqual(repSpoken, twinSpoken, `${st.id} muss nach der Reparatur dem Zwilling entsprechen`);
    }

    // 36 lange Dokumente prüfen
    execFileSync(
      process.execPath,
      [new URL('../../pdf-tests-long/generate.mjs', import.meta.url).pathname, dir],
      { stdio: 'ignore' }
    );
    const key = JSON.parse(readFileSync(new URL('../../pdf-tests-long/key.json', import.meta.url)));
    const files = readdirSync(dir, { recursive: true });
    for (const k of key) {
      const file = join(dir, files.find((f) => f.endsWith(k.file)));
      const { document } = read(file);
      const s = await call(port, '/api/open-upload', {
        method: 'POST',
        headers: { ...H, 'X-File-Name': k.file },
        body: readFileSync(file),
      });
      assert.equal(s.status, 200, k.file);
      const id = s.json.sessionId;
      for (const [i, page] of document.pages.entries()) {
        const p = await call(port, `/api/session/${id}/page/${i + 1}`, { headers: H });
        assert.equal(p.status, 200, k.file + ' Seite ' + (i + 1));
        const text = JSON.stringify(p.json);
        for (const t of readerTextOrder(page))
          assert.ok(text.includes(JSON.stringify(t).slice(1, -1)), k.file + ' ' + (i + 1) + ': ' + t.slice(0, 80));
      }
      if (!k.mistakes.length) assert.equal(s.json.counts.repairable, 0, 'Keine Reparatur auf ' + k.file);
    }
  } finally {
    await app.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
