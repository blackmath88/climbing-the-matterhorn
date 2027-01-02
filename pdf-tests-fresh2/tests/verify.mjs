#!/usr/bin/env node
// Automated verification suite for pdf-tests-fresh2:
// 1. Determinism check (two runs produce identical SHA-256 for every file)
// 2. key.json schema & coverage check
// 3. qpdf --check on every PDF (zero warnings/errors)
// 4. Leak-word scan on unpacked PDFs (qpdf --qdf --object-streams=disable)
// 5. Pair isolation & pixel-identity check (pdftoppm) when samePixels === true
// 6. veraPDF -f ua1 check when verapdf is on PATH or at /tmp/tools/verapdf/verapdf

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GEN = path.join(ROOT, 'generate.mjs');

const REQUIRED_FIELDS = [
  'id', 'file', 'condition', 'expected', 'control', 'pairId',
  'mechanism', 'page', 'where', 'why', 'evidenceNeeded',
  'samePixels', 'alsoTriggers', 'ambiguous', 'ambiguityReason', 'sha256',
];

const LEAK_PATTERNS = [
  /\bbad\b/i,
  /\bwrong\b/i,
  /\bdefect\b/i,
  /\bmissing\b/i,
  /\btest\b/i,
  /\bfail(ed|ure)?\b/i,
  /\bmatterhorn\b/i,
  /\bpairId\b/i,
  /\b(0[1-9]|[12][0-9]|3[01])-(00[1-9]|0[1-3][0-9])\b/,
];

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, ...opts });
  return r;
}

function findVeraPdf() {
  for (const cand of [process.env.VERAPDF, '/tmp/tools/verapdf/verapdf', 'verapdf']) {
    if (!cand) continue;
    const r = run(cand, ['--version']);
    if (r.status === 0) return cand;
  }
  return null;
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh2-verify-'));
const dir1 = path.join(tmpBase, 'run1');
const dir2 = path.join(tmpBase, 'run2');
const qdfDir = path.join(tmpBase, 'qdf');
const pngDir = path.join(tmpBase, 'png');
fs.mkdirSync(qdfDir, { recursive: true });
fs.mkdirSync(pngDir, { recursive: true });

console.log('1. Running determinism check (two independent runs)...');
execFileSync(process.execPath, [GEN, dir1], { stdio: 'inherit' });
execFileSync(process.execPath, [GEN, dir2], { stdio: 'inherit' });

const key1 = JSON.parse(fs.readFileSync(path.join(dir1, 'key.json'), 'utf8'));
const key2 = JSON.parse(fs.readFileSync(path.join(dir2, 'key.json'), 'utf8'));

if (key1.length !== key2.length) throw new Error('Run lengths differ');
for (let i = 0; i < key1.length; i++) {
  if (key1[i].sha256 !== key2[i].sha256) {
    throw new Error(`Non-deterministic SHA-256 for ${key1[i].id} (${key1[i].condition})`);
  }
}
console.log(`   OK: All ${key1.length} files are bit-for-bit deterministic.`);

console.log('2. Checking key.json schema and per-condition counts...');
const byCondition = new Map();
for (const entry of key1) {
  for (const f of REQUIRED_FIELDS) {
    if (!(f in entry)) throw new Error(`Missing field ${f} in ${entry.id}`);
  }
  if (!byCondition.has(entry.condition)) byCondition.set(entry.condition, []);
  byCondition.get(entry.condition).push(entry);
}
for (const [cond, entries] of byCondition.entries()) {
  const fails = entries.filter((e) => e.expected === 'fail');
  const passes = entries.filter((e) => e.expected === 'pass');
  if (fails.length !== 2 || passes.length !== 3) {
    throw new Error(`Condition ${cond}: expected 2 fail + 3 pass, got ${fails.length} fail + ${passes.length} pass`);
  }
}
console.log(`   OK: ${byCondition.size} conditions, 5 files each (${key1.length} total).`);

console.log('3. Running qpdf --check and leak-word scan on unpacked PDFs...');
let qpdfErrors = 0;
let leakHits = 0;
const qdfTextById = new Map();

for (const entry of key1) {
  const pdfPath = path.join(dir1, entry.file);
  const chk = run('qpdf', ['--check', pdfPath]);
  if (chk.status !== 0 || /warning/i.test(chk.stderr + chk.stdout)) {
    console.error(`   qpdf issue on ${entry.file} (${entry.condition}):`, chk.stdout, chk.stderr);
    qpdfErrors++;
  }
  const qdfPath = path.join(qdfDir, `${entry.id}.qdf`);
  const unpack = run('qpdf', ['--qdf', '--object-streams=disable', pdfPath, qdfPath]);
  if (unpack.status !== 0) {
    console.error(`   qpdf unpack failed on ${entry.file}:`, unpack.stderr);
    qpdfErrors++;
    continue;
  }
  // Strip binary font streams before scanning text to avoid random binary false hits
  const rawBuf = fs.readFileSync(qdfPath);
  const latin = rawBuf.toString('latin1');
  qdfTextById.set(entry.id, latin);
  // Mask FontFile2 binary streams (between Length1 ... stream ... endstream)
  const textOnly = latin.replace(/\/Length1\s+\d+[\s\S]*?endstream/g, '/Length1 0 [FONT_STREAM_MASKED] endstream');
  for (const pat of LEAK_PATTERNS) {
    const m = textOnly.match(pat);
    if (m) {
      console.error(`   LEAK in ${entry.file} (${entry.condition} ${entry.expected}): matched ${pat} -> "${m[0]}"`);
      leakHits++;
    }
  }
}
if (qpdfErrors > 0) throw new Error(`qpdf reported ${qpdfErrors} errors/warnings`);
if (leakHits > 0) throw new Error(`Leak scan found ${leakHits} hits`);
console.log('   OK: qpdf --check clean on all files; 0 leak words found.');

console.log('4. Checking pair isolation and pixel identity (pdftoppm)...');
const pairs = new Map();
for (const e of key1) {
  if (!e.pairId) continue;
  if (!pairs.has(e.pairId)) pairs.set(e.pairId, []);
  pairs.get(e.pairId).push(e);
}

let pairIssues = 0;
for (const [pairId, members] of pairs.entries()) {
  if (members.length !== 2) {
    console.error(`   Pair ${pairId} has ${members.length} members`);
    pairIssues++;
    continue;
  }
  const failE = members.find((m) => m.expected === 'fail');
  const passE = members.find((m) => m.expected === 'pass');
  if (!failE || !passE) {
    console.error(`   Pair ${pairId} missing fail or pass`);
    pairIssues++;
    continue;
  }
  // Confirm files differ
  if (failE.sha256 === passE.sha256) {
    console.error(`   Pair ${pairId} (${failE.condition}) fail and pass are identical!`);
    pairIssues++;
  }
  // If samePixels === true, render both with pdftoppm and compare PNG bytes
  if (failE.samePixels === true) {
    const pFail = path.join(pngDir, `${failE.id}`);
    const pPass = path.join(pngDir, `${passE.id}`);
    run('pdftoppm', ['-png', '-r', '100', path.join(dir1, failE.file), pFail]);
    run('pdftoppm', ['-png', '-r', '100', path.join(dir1, passE.file), pPass]);
    const fPages = fs.readdirSync(pngDir).filter((f) => f.startsWith(`${failE.id}-`)).sort();
    const pPages = fs.readdirSync(pngDir).filter((f) => f.startsWith(`${passE.id}-`)).sort();
    if (fPages.length !== pPages.length || fPages.length === 0) {
      console.error(`   Pixel check page count mismatch for pair ${pairId} (${failE.condition}): ${fPages.length} vs ${pPages.length}`);
      pairIssues++;
    } else {
      for (let i = 0; i < fPages.length; i++) {
        const b1 = fs.readFileSync(path.join(pngDir, fPages[i]));
        const b2 = fs.readFileSync(path.join(pngDir, pPages[i]));
        if (!b1.equals(b2)) {
          console.error(`   PIXEL MISMATCH on page ${i + 1} for pair ${pairId} (${failE.condition})`);
          pairIssues++;
        }
      }
    }
  }
}
if (pairIssues > 0) throw new Error(`Pair checks found ${pairIssues} issues`);
console.log(`   OK: All ${pairs.size} pairs verified (distinct files, pixel-identical where samePixels=true).`);

const vera = findVeraPdf();
if (vera) {
  console.log(`5. Running veraPDF (-f ua1) on all ${key1.length} files...`);
  const env = { ...process.env };
  const jdkDir = fs.existsSync('/tmp/tools')
    ? fs.readdirSync('/tmp/tools').find((d) => d.startsWith('jdk-'))
    : null;
  if (jdkDir && !env.JAVA_HOME) {
    env.JAVA_HOME = `/tmp/tools/${jdkDir}`;
    env.PATH = `${env.JAVA_HOME}/bin:${env.PATH}`;
  }
  const pdfPaths = key1.map((e) => path.join(dir1, e.file));
  const vr = run(vera, ['-f', 'ua1', '--format', 'text', ...pdfPaths], { env });
  const lines = (vr.stdout + '\n' + vr.stderr).split('\n').filter((l) => /^(PASS|FAIL)\s/.test(l));
  const veraMap = new Map();
  for (const l of lines) {
    const m = l.match(/^(PASS|FAIL)\s+(\S+)/);
    if (m) veraMap.set(path.basename(m[2]), m[1]);
  }
  let unexpected = 0;
  for (const e of key1) {
    const got = veraMap.get(e.file) || 'UNKNOWN';
    const tag = (e.expected === 'pass' && got !== 'PASS') ? ' [UNEXPECTED!]' : '';
    console.log(`   ${e.condition} ${e.expected.padEnd(4)} ${e.file} -> veraPDF: ${got}${tag} | ${e.mechanism.slice(0, 65)}`);
    if (e.expected === 'pass' && got !== 'PASS') unexpected++;
  }
  if (unexpected > 0) {
    // Print detailed XML/mrr for unexpected pass failures
    for (const e of key1) {
      if (e.expected === 'pass' && veraMap.get(e.file) !== 'PASS') {
        const det = run(vera, ['-f', 'ua1', '--format', 'mrr', path.join(dir1, e.file)], { env });
        const ruleHits = det.stdout.match(/<rule[^>]*status="failed"[\s\S]*?<\/rule>/g) || [];
        console.error(`\n--- veraPDF details for ${e.file} (${e.condition}) ---`);
        console.error(ruleHits.slice(0, 5).join('\n'));
      }
    }
    throw new Error(`veraPDF reported ${unexpected} unexpected failure(s) on expected-pass files`);
  }
  // Write per-file veraPDF report to ROOT/verapdf-report.json
  const veraReport = key1.map((e) => ({
    id: e.id,
    file: e.file,
    condition: e.condition,
    expected: e.expected,
    verapdf_ua1: veraMap.get(e.file) || 'UNKNOWN',
  }));
  fs.writeFileSync(path.join(ROOT, 'verapdf-report.json'), JSON.stringify(veraReport, null, 2) + '\n', 'utf8');
  console.log(`   OK: Every expected-pass file PASSED veraPDF PDF/UA-1! Report saved to verapdf-report.json.`);
} else {
  console.log('5. veraPDF not found; skipping veraPDF validation.');
}

fs.rmSync(tmpBase, { recursive: true, force: true });
console.log('\nALL CHECKS PASSED.');
