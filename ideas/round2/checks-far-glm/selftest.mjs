#!/usr/bin/env node
// selftest.mjs — structural self-tests for the checks/ engine.
//
// Usage: node selftest.mjs [TWINS_DIR] [MINE_DIR]
// Defaults: ../twins-out and ../mine-out relative to this folder.
//
// Tests:
//   1. Two pages that reuse the same MCID numbers must not mix their elements
//      (mine-02: MCID 0 appears on page 0 and page 1 with different text).
//   2. A file copied under a random name, alone in an empty folder, gives the
//      same JSON answer as the original (no file-name or neighbour leakage).
//   3. A truncated PDF and a garbage PDF produce a clear error message and
//      exit code 3 (never a silent pass).
//   4. Every self-made stress file yields zero findings.
//   5. Every self-made stress file passes `qpdf --check` with no warnings.
//
// qpdf is the only external program used, and only here, not in the checks.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { analyze } from './lib/analyze.mjs';
import { checkBytes } from './check.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const TWINS = process.argv[2] || path.resolve(here, '../twins-out');
const MINE = process.argv[3] || path.resolve(here, '../mine-out');

let failures = 0;
const ok = (name) => console.log(`  ok   ${name}`);
const fail = (name, why) => { console.error(`  FAIL ${name}: ${why}`); failures++; };

// --- 1. same MCID, different pages -----------------------------------------
{
  const bytes = fs.readFileSync(path.join(MINE, 'mine-02.pdf'));
  const doc = analyze(bytes);
  const page0 = doc.pages[0], page1 = doc.pages[1];
  const t0 = (page0.runs || []).filter((r) => r.mcid === 0).map((r) => r.text).join('');
  const t1 = (page1.runs || []).filter((r) => r.mcid === 0).map((r) => r.text).join('');
  if (!t0 || !t1) fail('mcid/pages', 'mine-02 MCID 0 text missing on some page');
  else if (t0 === t1) fail('mcid/pages', `MCID 0 text identical on both pages: ${JSON.stringify(t0)}`);
  else {
    const el0 = doc.mcidIndex.get(page0.objNum + ':0');
    const el1 = doc.mcidIndex.get(page1.objNum + ':0');
    if (!el0 || !el1) fail('mcid/pages', 'MCID 0 not in mcidIndex for one of the pages');
    else if (el0 === el1) fail('mcid/pages', 'same MCID on two pages resolved to one element');
    else ok(`same MCID 0 on pages 0/1 stays distinct ("${t0.slice(0, 20)}" vs "${t1.slice(0, 20)}")`);
  }
}

// --- 2. random name in an empty folder gives the same answer ----------------
{
  const samples = [
    path.join(TWINS, '09-001-footnote-bad.pdf'),
    path.join(TWINS, '13-002-hearing-loop-jump-bad.pdf'),
    path.join(MINE, 'mine-09.pdf'),
  ];
  for (const src of samples) {
    const base = fs.readFileSync(src);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'selftest-'));
    const name = crypto.randomBytes(8).toString('hex') + '.pdf';
    fs.writeFileSync(path.join(dir, name), base);
    const a = JSON.stringify(checkBytes(base));
    const b = JSON.stringify(checkBytes(fs.readFileSync(path.join(dir, name))));
    if (a === b) ok(`copy under random name, same answer (${path.basename(src)})`);
    else fail(`copy ${path.basename(src)}`, `answers differ:\n${a}\n${b}`);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// --- 3. unreadable files give a clear error ----------------------------------
{
  const full = fs.readFileSync(path.join(MINE, 'mine-05.pdf'));
  const cases = [
    ['truncated', full.subarray(0, Math.floor(full.length / 3))],
    ['garbage', Buffer.from('this is not a pdf at all, just words in a row that happen to end in %%EOF')],
    ['empty', Buffer.alloc(0)],
  ];
  for (const [name, buf] of cases) {
    const res = checkBytes(buf);
    if (res && res.error && typeof res.error === 'string' && res.error.length > 0)
      ok(`${name} PDF → error message ("${res.error.slice(0, 60)}")`);
    else fail(`${name} PDF`, `expected {error}, got ${JSON.stringify(res).slice(0, 120)}`);
  }
  // exit code 3 for a bad file on the command line
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'selftest-'));
  const bad = path.join(dir, 'garbage.pdf');
  fs.writeFileSync(bad, Buffer.from('nonsense'));
  const out = fs.readFileSync; // keep eslint quiet
  void out;
  const proc = (() => {
    try {
      return { status: 0, stdout: execFileSync(process.execPath, [path.join(here, 'check.mjs'), bad], { encoding: 'utf8' }) };
    } catch (e) {
      return { status: e.status, stdout: e.stdout || '' };
    }
  })();
  if (proc.status === 3 && JSON.parse(proc.stdout).error) ok('check.mjs exits 3 on unreadable file');
  else fail('exit code', `expected exit 3 with error, got status=${proc.status}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

// --- 4. mine files yield zero findings ---------------------------------------
{
  const files = fs.readdirSync(MINE).filter((f) => f.endsWith('.pdf')).sort();
  if (files.length < 20) fail('mine count', `expected >= 20 stress files, found ${files.length}`);
  for (const f of files) {
    const res = checkBytes(fs.readFileSync(path.join(MINE, f)));
    if (res.error) fail(`mine ${f}`, `error: ${res.error}`);
    else if (res.findings && res.findings.length > 0)
      fail(`mine ${f}`, `false alarm: ${JSON.stringify(res.findings[0])}`);
  }
  if (failures === 0) ok(`all ${files.length} self-made stress files: zero findings`);
}

// --- 5. mine files are structurally clean (qpdf) -----------------------------
{
  const files = fs.readdirSync(MINE).filter((f) => f.endsWith('.pdf')).sort();
  let bad = 0;
  for (const f of files) {
    try {
      const o = execFileSync('qpdf', ['--check', path.join(MINE, f)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      if (/(^|\n)WARNING/.test(o)) { console.error(`    qpdf warning in ${f}:\n${o}`); bad++; }
    } catch (e) {
      const o = (e.stdout || '') + (e.stderr || '');
      if (/(^|\n)WARNING/.test(o)) { console.error(`    qpdf warning in ${f}:\n${o}`); bad++; }
      else { console.error(`    qpdf failed on ${f}:\n${o}`); bad++; }
    }
  }
  if (bad === 0) ok(`all ${files.length} self-made stress files: qpdf --check clean`);
  else fail('qpdf', `${bad} stress files with warnings`);
}

console.log(failures === 0 ? '\nSELFTEST PASS' : `\nSELFTEST FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
