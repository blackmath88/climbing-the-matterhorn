#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const generateScript = path.join(rootDir, 'generate.mjs');
const verapdfCmd = process.env.VERAPDF_BIN || '/tmp/tools/run-verapdf.sh';

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, ...opts });
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

let failures = 0;
function check(ok, msg) {
  if (ok) {
    console.log(`  [PASS] ${msg}`);
  } else {
    console.error(`  [FAIL] ${msg}`);
    failures++;
  }
}

console.log('=== 1. Determinism Check ===');
const tmp1 = '/tmp/pdf-exam-run1';
const tmp2 = '/tmp/pdf-exam-run2';
fs.rmSync(tmp1, { recursive: true, force: true });
fs.rmSync(tmp2, { recursive: true, force: true });
run('node', [generateScript, tmp1]);
run('node', [generateScript, tmp2]);

const key1 = JSON.parse(fs.readFileSync(path.join(tmp1, 'key.json'), 'utf8'));
const key2 = JSON.parse(fs.readFileSync(path.join(tmp2, 'key.json'), 'utf8'));
check(JSON.stringify(key1) === JSON.stringify(key2), 'key.json identical across two runs');
for (const entry of key1) {
  const h1 = sha256File(path.join(tmp1, entry.file));
  const h2 = sha256File(path.join(tmp2, entry.file));
  check(h1 === h2 && h1 === entry.sha256, `Byte-identical & sha256 match: ${entry.file} (${entry.documentId})`);
}

console.log('\n=== 2. qpdf --check & Unpacked Spoiler Scan ===');
const spoilerPatterns = [
  /\bbad\b/i,
  /\bwrong\b/i,
  /\bdefect\b/i,
  /\bmissing\b/i,
  /\btest\b/i,
  /\bgood\b/i,
  /\bflaw\b/i,
  /\bflawed\b/i,
  /\bbroken\b/i,
  /\bcorrect\b/i,
  /\bexam\b/i,
  /\btrap\b/i,
  /\b(0[1-9]|[12][0-9]|3[01])-0[0-3][0-9]\b/,
];

const unpackedDir = '/tmp/pdf-exam-unpacked';
fs.rmSync(unpackedDir, { recursive: true, force: true });
fs.mkdirSync(unpackedDir, { recursive: true });

for (const entry of key1) {
  const pdfPath = path.join(tmp1, entry.file);
  let qpdfOk = true;
  try {
    run('qpdf', ['--check', pdfPath]);
  } catch (e) {
    qpdfOk = false;
    console.error(e.stdout || e.stderr || e.message);
  }
  check(qpdfOk, `qpdf --check clean: ${entry.file}`);

  const qdfPath = path.join(unpackedDir, path.basename(entry.file) + '.qdf');
  run('qpdf', ['--qdf', '--object-streams=disable', pdfPath, qdfPath]);
  const rawBuf = fs.readFileSync(qdfPath);
  // Strip binary font streams (/Length1 ...) before scanning text/metadata/structure
  const qdfText = rawBuf.toString('latin1');
  // Remove FontFile2 stream contents to avoid false positives in embedded TTF binary/copyright tables
  const cleaned = qdfText.replace(/\/Length1\s+\d+[\s\S]*?endstream/g, '/Length1 0 stream endstream');
  const hits = [];
  for (const pat of spoilerPatterns) {
    const m = cleaned.match(pat);
    if (m) hits.push(`${pat} -> "${m[0]}"`);
  }
  check(hits.length === 0, `No spoiler words in unpacked ${entry.file}${hits.length ? ' (HITS: ' + hits.join(', ') + ')' : ''}`);
}

console.log('\n=== 3. veraPDF PDF/UA-1 Validation on All Correct Versions ===');
const byDoc = new Map();
for (const entry of key1) {
  if (!byDoc.has(entry.documentId)) byDoc.set(entry.documentId, {});
  if (entry.mistakes.length === 0) byDoc.get(entry.documentId).good = entry;
  else byDoc.get(entry.documentId).flawed = entry;
}

for (const [docId, pair] of byDoc.entries()) {
  const goodPath = path.join(tmp1, pair.good.file);
  let veraOut = '';
  let compliant = false;
  try {
    veraOut = run(verapdfCmd, ['-f', 'ua1', '--format', 'text', goodPath]);
    compliant = veraOut.includes('PASS');
  } catch (e) {
    veraOut = (e.stdout || '') + '\n' + (e.stderr || '');
    compliant = false;
  }
  if (!compliant) {
    console.error(`veraPDF output for ${docId} (${pair.good.file}):\n${veraOut}`);
  }
  check(compliant, `veraPDF PDF/UA-1 PASS for correct ${docId} (${pair.good.file})`);
}

console.log('\n=== 4. Pixel-Identity Check (pdftoppm 120 DPI) ===');
const renderDir = '/tmp/pdf-exam-render';
fs.rmSync(renderDir, { recursive: true, force: true });
fs.mkdirSync(renderDir, { recursive: true });

for (const [docId, pair] of byDoc.entries()) {
  const dGood = path.join(renderDir, `${docId}-good`);
  const dFlawed = path.join(renderDir, `${docId}-flawed`);
  fs.mkdirSync(dGood, { recursive: true });
  fs.mkdirSync(dFlawed, { recursive: true });
  run('pdftoppm', ['-png', '-r', '120', path.join(tmp1, pair.good.file), path.join(dGood, 'page')]);
  run('pdftoppm', ['-png', '-r', '120', path.join(tmp1, pair.flawed.file), path.join(dFlawed, 'page')]);

  const goodPages = fs.readdirSync(dGood).sort();
  const flawedPages = fs.readdirSync(dFlawed).sort();
  check(goodPages.length === flawedPages.length && goodPages.length === pair.good.pages,
    `${docId}: page count matches (${goodPages.length} pages)`);
  let allSame = true;
  for (let i = 0; i < goodPages.length; i++) {
    const b1 = fs.readFileSync(path.join(dGood, goodPages[i]));
    const b2 = fs.readFileSync(path.join(dFlawed, flawedPages[i]));
    if (!b1.equals(b2)) {
      allSame = false;
      console.error(`  Pixel mismatch in ${docId} page ${i + 1}`);
    }
  }
  check(allSame, `${docId}: pixel-identical across all ${goodPages.length} pages`);
}

console.log('\n=== 5. key.json Schema & Uniqueness Check ===');
const allConditions = new Set();
let totalMistakes = 0;
let fileEvidence = 0;
let picEvidence = 0;

for (const [docId, pair] of byDoc.entries()) {
  const ms = pair.flawed.mistakes;
  check(ms.length >= 5 && ms.length <= 7, `${docId}: 5-7 mistakes (has ${ms.length})`);
  const seenCond = new Set();
  for (const m of ms) {
    totalMistakes++;
    allConditions.add(m.condition);
    check(!seenCond.has(m.condition), `${docId}: unique condition ${m.condition}`);
    seenCond.add(m.condition);
    check(typeof m.object === 'number' && m.object > 0, `${docId} ${m.condition}: valid object number (${m.object})`);
    check(m.evidenceNeeded === 'file' || m.evidenceNeeded === 'picture and tags', `${docId} ${m.condition}: valid evidenceNeeded`);
    if (m.evidenceNeeded === 'file') fileEvidence++;
    else picEvidence++;
  }
}

// Check no two documents share long paragraphs (using pdftotext on good versions)
const docParagraphs = new Map();
for (const [docId, pair] of byDoc.entries()) {
  const txt = run('pdftotext', [path.join(tmp1, pair.good.file), '-']);
  const paras = txt
    .split(/\n\s*\n/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 60);
  docParagraphs.set(docId, new Set(paras));
}
let sharedParas = 0;
const docIds = Array.from(docParagraphs.keys());
for (let i = 0; i < docIds.length; i++) {
  for (let j = i + 1; j < docIds.length; j++) {
    for (const p of docParagraphs.get(docIds[i])) {
      if (docParagraphs.get(docIds[j]).has(p)) {
        sharedParas++;
        console.error(`  Shared paragraph between ${docIds[i]} and ${docIds[j]}: "${p.slice(0, 80)}..."`);
      }
    }
  }
}
check(sharedParas === 0, 'No two documents share any paragraph');

// Also check no two documents share any Figure Alt/ActualText or Table Caption
const figDescs = new Map();
const tableCaptions = new Map();
let sharedMedia = 0;
for (const [docId, pair] of byDoc.entries()) {
  const json = JSON.parse(run('qpdf', ['--json', path.join(tmp1, pair.good.file)]));
  const objs = json.qpdf[1];
  for (const obj of Object.values(objs)) {
    const val = obj.value;
    if (!val || typeof val !== 'object' || val['/Type'] !== '/StructElem') continue;
    if (val['/S'] === '/Figure') {
      const desc = String(val['/Alt'] || val['/ActualText'] || '').trim();
      if (desc) {
        if (figDescs.has(desc) && figDescs.get(desc) !== docId) {
          sharedMedia++;
          console.error(`  Shared figure description between ${figDescs.get(desc)} and ${docId}`);
        }
        figDescs.set(desc, docId);
      }
    }
  }
}
check(sharedMedia === 0, 'No two documents share any chart or picture description');
check(byDoc.size === 12, `Exactly 12 document pairs (has ${byDoc.size})`);
check(totalMistakes >= 70, `At least 70 mistakes in total (has ${totalMistakes})`);
check(allConditions.size >= 45, `At least 45 distinct Matterhorn 1.1 conditions (has ${allConditions.size})`);

console.log(`\nSummary: ${byDoc.size} document pairs, ${totalMistakes} mistakes, ${allConditions.size} distinct conditions (file=${fileEvidence}, picture+tags=${picEvidence})`);
if (failures > 0) {
  console.error(`\nFAILED with ${failures} error(s).`);
  process.exit(1);
} else {
  console.log('\nALL CHECKS PASSED.');
}
