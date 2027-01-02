#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const genScript = path.join(rootDir, 'generate.mjs');

const args = new Set(process.argv.slice(2));
const strictFull = args.has('--full'); // require >=14 docs, >=80 mistakes, >=45 conditions
const dumpTags = args.has('--dump-tags');

function findVerapdf() {
  if (fs.existsSync('/tmp/tools/verapdf/verapdf')) {
    return {
      bin: '/tmp/tools/verapdf/verapdf',
      env: { ...process.env, PATH: `/tmp/tools/jre21/bin:${process.env.PATH}` },
    };
  }
  try {
    const p = execFileSync('which', ['verapdf'], { encoding: 'utf8' }).trim();
    if (p) return { bin: p, env: process.env };
  } catch {}
  return null;
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-exam-long2-check-'));
const run1 = path.join(tmpBase, 'run1');
const run2 = path.join(tmpBase, 'run2');

try {
  // 1. Determinism
  execFileSync(process.execPath, [genScript, run1], { stdio: 'inherit' });
  execFileSync(process.execPath, [genScript, run2], { stdio: 'inherit' });

  const files1 = fs.readdirSync(run1).sort();
  const files2 = fs.readdirSync(run2).sort();
  if (JSON.stringify(files1) !== JSON.stringify(files2)) {
    throw new Error('Determinism failure: file lists differ across runs');
  }
  for (const f of files1) {
    const b1 = fs.readFileSync(path.join(run1, f));
    const b2 = fs.readFileSync(path.join(run2, f));
    if (!b1.equals(b2)) throw new Error(`Determinism failure: ${f} differs across runs`);
  }
  console.log(`[PASS] Determinism: ${files1.length} files identical across two runs`);

  const key = JSON.parse(fs.readFileSync(path.join(run1, 'key.json'), 'utf8'));
  const byDoc = new Map();
  for (const entry of key) {
    const buf = fs.readFileSync(path.join(run1, entry.file));
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (sha !== entry.sha256) throw new Error(`SHA-256 mismatch for ${entry.file}`);
    if (entry.pages < 5 || entry.pages > 12) {
      throw new Error(`${entry.documentId} has ${entry.pages} pages (expected 5..12)`);
    }
    if (!byDoc.has(entry.documentId)) byDoc.set(entry.documentId, {});
    byDoc.get(entry.documentId)[entry.mistakes.length === 0 ? 'correct' : 'flawed'] = entry;
  }

  // 2. qpdf --check
  for (const entry of key) {
    execFileSync('qpdf', ['--check', path.join(run1, entry.file)], { stdio: 'pipe' });
  }
  console.log(`[PASS] qpdf --check clean on all ${key.length} PDFs`);

  // 3. veraPDF PDF/UA-1 on all correct versions
  const vera = findVerapdf();
  if (vera) {
    for (const [docId, pair] of byDoc.entries()) {
      let out = '';
      try {
        out = execFileSync(vera.bin, ['--flavour', 'ua1', '--format', 'mrr', path.join(run1, pair.correct.file)], {
          env: vera.env,
          encoding: 'utf8',
        });
      } catch (e) {
        out = e.stdout || '';
      }
      if (!/isCompliant="true"/.test(out)) {
        const fails = [...out.matchAll(/<rule [^>]*status="failed"[^>]*>[\s\S]*?<description>([\s\S]*?)<\/description>/g)].map((m) => m[1].trim());
        throw new Error(`veraPDF rejected correct ${docId} (${pair.correct.file}):\n  ${fails.join('\n  ')}`);
      }
    }
    console.log(`[PASS] veraPDF --flavour ua1 accepted all ${byDoc.size} correct PDFs`);
  } else {
    console.log('[WARN] veraPDF not found in PATH; skipping veraPDF check');
  }

  // 4. Pixel-identical pairs via pdftoppm
  for (const [docId, pair] of byDoc.entries()) {
    const dirC = path.join(tmpBase, `${docId}_c`);
    const dirF = path.join(tmpBase, `${docId}_f`);
    fs.mkdirSync(dirC, { recursive: true });
    fs.mkdirSync(dirF, { recursive: true });
    execFileSync('pdftoppm', ['-png', '-r', '100', path.join(run1, pair.correct.file), path.join(dirC, 'p')]);
    execFileSync('pdftoppm', ['-png', '-r', '100', path.join(run1, pair.flawed.file), path.join(dirF, 'p')]);
    const pC = fs.readdirSync(dirC).sort();
    const pF = fs.readdirSync(dirF).sort();
    if (pC.length !== pF.length) throw new Error(`${docId}: page count mismatch (${pC.length} vs ${pF.length})`);
    for (let i = 0; i < pC.length; i++) {
      const bC = fs.readFileSync(path.join(dirC, pC[i]));
      const bF = fs.readFileSync(path.join(dirF, pF[i]));
      if (!bC.equals(bF)) throw new Error(`${docId}: pixel mismatch on page ${i + 1}`);
    }
  }
  console.log(`[PASS] Pixel-for-pixel identical pairs verified for all ${byDoc.size} documents`);

  // 5. Giveaway scan on unpacked QDF files
  const FORBIDDEN = /\b(bad|wrong|defect|missing|test|good|flawed|broken|error|mistake|exam|matterhorn)\b|\b(0[1-9]|[12][0-9]|3[01])-0(0[1-9]|[12][0-9]|30)\b/gi;
  for (const entry of key) {
    if (FORBIDDEN.test(entry.file)) throw new Error(`Giveaway filename: ${entry.file}`);
    FORBIDDEN.lastIndex = 0;
    const qdfPath = path.join(tmpBase, `${entry.file}.qdf`);
    execFileSync('qpdf', ['--qdf', '--object-streams=disable', path.join(run1, entry.file), qdfPath]);
    const raw = fs.readFileSync(qdfPath, 'latin1');
    // Strip binary embedded TTF font streams (/Length1 ...) to avoid false ASCII hits inside font tables
    const cleaned = raw.replace(/\/Length1 \d+[\s\S]*?endstream/g, '/Length1 0 stream endstream');
    const hits = [...cleaned.matchAll(FORBIDDEN)].map((m) => m[0]);
    if (hits.length > 0) {
      throw new Error(`Giveaway strings in ${entry.documentId} (${entry.file}): ${[...new Set(hits)].join(', ')}`);
    }
  }
  console.log(`[PASS] Zero giveaway strings or condition numbers across all ${key.length} unpacked PDFs`);

  // 6. No shared filler across documents (paragraphs, tables, charts)
  const paragraphOwners = new Map();
  for (const [docId, pair] of byDoc.entries()) {
    const txt = execFileSync('pdftotext', [path.join(run1, pair.correct.file), '-'], { encoding: 'utf8' });
    const chunks = txt
      .split(/\n\s*\n/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= 45);
    for (const c of chunks) {
      if (paragraphOwners.has(c) && paragraphOwners.get(c) !== docId) {
        throw new Error(`Shared filler between ${paragraphOwners.get(c)} and ${docId}: "${c.slice(0, 80)}..."`);
      }
      paragraphOwners.set(c, docId);
    }
  }
  console.log(`[PASS] Zero shared paragraphs/tables/charts across ${byDoc.size} documents (${paragraphOwners.size} unique text blocks checked)`);

  // 7. Key statistics & constraints
  let totalMistakes = 0;
  let fileEvidence = 0;
  let visualEvidence = 0;
  const allConditions = new Set();
  for (const [docId, pair] of byDoc.entries()) {
    const ms = pair.flawed.mistakes;
    if (ms.length < 5 || ms.length > 7) {
      throw new Error(`${docId} has ${ms.length} mistakes (expected 5..7)`);
    }
    const docConds = new Set();
    const docObjs = new Set();
    for (const m of ms) {
      if (docConds.has(m.condition)) {
        throw new Error(`${docId} duplicates condition ${m.condition}`);
      }
      docConds.add(m.condition);
      allConditions.add(m.condition);
      if (m.object && docObjs.has(`${m.page}:${m.object}`)) {
        // Allow catalog/page object only if distinct conditions don't overlap on same element
      }
      docObjs.add(`${m.page}:${m.object}`);
      if (!Array.isArray(m.box) || m.box.length !== 4) {
        throw new Error(`${docId} ${m.condition} has invalid box`);
      }
      if (m.evidenceNeeded === 'file') fileEvidence++;
      else if (m.evidenceNeeded === 'picture and tags') visualEvidence++;
      else throw new Error(`${docId} ${m.condition} has invalid evidenceNeeded: ${m.evidenceNeeded}`);
      totalMistakes++;
    }
  }
  console.log(`[INFO] Totals: ${byDoc.size} documents (${key.length} PDFs), ${totalMistakes} mistakes, ${allConditions.size} distinct conditions, evidenceNeeded={file:${fileEvidence}, picture_and_tags:${visualEvidence}}`);

  if (strictFull) {
    if (byDoc.size !== 14) throw new Error(`Expected 14 documents, got ${byDoc.size}`);
    if (totalMistakes < 80) throw new Error(`Expected >= 80 mistakes, got ${totalMistakes}`);
    if (allConditions.size < 45) throw new Error(`Expected >= 45 conditions, got ${allConditions.size}`);
    console.log('[PASS] Full exam thresholds met (14 docs, >=80 mistakes, >=45 conditions)');
  }

  // 8. Optional tag-tree dump of correct versions
  if (dumpTags) {
    for (const [docId, pair] of byDoc.entries()) {
      const qdfPath = path.join(tmpBase, `${pair.correct.file}.qdf`);
      const raw = fs.readFileSync(qdfPath, 'latin1');
      const tags = [...raw.matchAll(/\/Type \/StructElem[\s\S]*?\/S \/([A-Za-z0-9_]+)/g)].map((m) => m[1]);
      const counts = {};
      for (const t of tags) counts[t] = (counts[t] || 0) + 1;
      console.log(`[TAGS] ${docId} (${pair.correct.file}):`, counts);
    }
  }
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
