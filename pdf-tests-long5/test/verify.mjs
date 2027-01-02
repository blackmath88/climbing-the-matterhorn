#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const genScript = path.join(rootDir, 'generate.mjs');

const FORBIDDEN_WORDS = [
  /\bbad\b/i,
  /\bwrong\b/i,
  /\bdefect\b/i,
  /\bmissing\b/i,
  /\btest\b/i,
  /\bgood\b/i,
  /\bflawed\b/i,
  /\bcorrupt\b/i,
  /\bbroken\b/i,
  /\bmatterhorn\b/i,
  /\b(?:0[1-9]|[12][0-9]|3[01])-(?:00[1-9]|0[1-3][0-9])\b/,
];

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, ...opts });
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-exam-verify-'));
const out1 = path.join(tmpBase, 'run1');
const out2 = path.join(tmpBase, 'run2');

let failures = 0;
function fail(msg) {
  console.error('FAIL:', msg);
  failures++;
}
function ok(msg) {
  console.log('OK:  ', msg);
}

try {
  // 1. Determinism check: two runs produce identical files
  run(process.execPath, [genScript, out1]);
  run(process.execPath, [genScript, out2]);

  const files1 = fs.readdirSync(out1).sort();
  const files2 = fs.readdirSync(out2).sort();
  if (JSON.stringify(files1) !== JSON.stringify(files2)) {
    fail('Run 1 and Run 2 produced different file lists');
  } else {
    let allSame = true;
    for (const f of files1) {
      if (sha256File(path.join(out1, f)) !== sha256File(path.join(out2, f))) {
        fail(`Non-deterministic output for ${f}`);
        allSame = false;
      }
    }
    if (allSame) ok(`Determinism verified (${files1.length} files identical across 2 runs)`);
  }

  const key = JSON.parse(fs.readFileSync(path.join(out1, 'key.json'), 'utf8'));

  // Group by documentId
  const byDoc = new Map();
  for (const entry of key) {
    if (!byDoc.has(entry.documentId)) byDoc.set(entry.documentId, []);
    byDoc.get(entry.documentId).push(entry);
  }

  // 2. Per-file checks: sha256, qpdf --check, forbidden words in unpacked PDF, veraPDF on correct
  const textByDoc = new Map();
  for (const entry of key) {
    const pdfPath = path.join(out1, entry.file);
    const actualHash = sha256File(pdfPath);
    if (actualHash !== entry.sha256) {
      fail(`SHA-256 mismatch for ${entry.file}`);
    }

    // qpdf --check
    try {
      run('qpdf', ['--check', pdfPath]);
    } catch (err) {
      fail(`qpdf --check failed for ${entry.file}: ${err.stderr || err.message}`);
    }

    // Unpack with qpdf --qdf and scan for forbidden words (excluding binary stream data? No, scan full decoded ASCII/UTF-8 text)
    const qdfPath = path.join(tmpBase, `${entry.file}.qdf`);
    run('qpdf', ['--qdf', '--object-streams=disable', pdfPath, qdfPath]);
    const qdfRaw = fs.readFileSync(qdfPath, 'latin1');
    // Strip embedded TTF binary stream (FontFile2) so random binary bytes don't false-positive, keep everything else!
    const qdfNoFonts = qdfRaw.replace(/\/Length1\s+\d+[\s\S]*?endstream/g, '/Length1 0 >> stream\nendstream');
    for (const re of FORBIDDEN_WORDS) {
      const m = qdfNoFonts.match(re);
      if (m) {
        const idx = m.index;
        const snippet = qdfNoFonts.slice(Math.max(0, idx - 30), idx + 40).replace(/\s+/g, ' ');
        fail(`Forbidden token ${re} found in unpacked ${entry.file}: "...${snippet}..."`);
      }
    }

    // Extract text for uniqueness check (correct version only)
    if (entry.mistakes.length === 0) {
      const txt = run('pdftotext', [pdfPath, '-']);
      textByDoc.set(entry.documentId, txt);

      // Run veraPDF -f ua1 on correct version!
      try {
        const xml = run('verapdf', ['-f', 'ua1', '--format', 'mrr', pdfPath]);
        const compliant = /isCompliant="true"/.test(xml);
        if (!compliant) {
          const failedRules = [...xml.matchAll(/<rule[^>]*status="failed"[^>]*>[\s\S]*?<description>([\s\S]*?)<\/description>/g)]
            .map((m) => m[1].trim().slice(0, 140));
          fail(`veraPDF UA-1 failed for correct file ${entry.file} (${entry.documentId}): ${failedRules.join(' | ')}`);
        } else {
          ok(`veraPDF PDF/UA-1 PASS: ${entry.file} (${entry.documentId}, ${entry.pages} pages)`);
        }
      } catch (err) {
        // verapdf exits 1 when non-compliant
        const out = (err.stdout || '') + (err.stderr || '');
        const failedRules = [...out.matchAll(/specification="([^"]+)"\s+clause="([^"]+)"\s+testNumber="([^"]+)"[^>]*status="failed"[\s\S]*?<description>([\s\S]*?)<\/description>/g)]
          .map((m) => `${m[1]} ${m[2]}#${m[3]}: ${m[4].trim().slice(0, 120)}`);
        fail(`veraPDF UA-1 non-compliant for correct file ${entry.file} (${entry.documentId}): ${failedRules.join(' || ') || out.slice(0, 400)}`);
      }
    }
  }

  // 3. Pixel-for-pixel equality check between each correct and flawed pair
  for (const [docId, pair] of byDoc.entries()) {
    if (pair.length !== 2) {
      fail(`${docId} does not have exactly 2 versions`);
      continue;
    }
    const [a, b] = pair;
    if (a.pages !== b.pages) {
      fail(`${docId} page count mismatch: ${a.pages} vs ${b.pages}`);
      continue;
    }
    const dirA = path.join(tmpBase, `${docId}-a`);
    const dirB = path.join(tmpBase, `${docId}-b`);
    fs.mkdirSync(dirA, { recursive: true });
    fs.mkdirSync(dirB, { recursive: true });
    run('pdftoppm', ['-png', '-r', '100', path.join(out1, a.file), path.join(dirA, 'p')]);
    run('pdftoppm', ['-png', '-r', '100', path.join(out1, b.file), path.join(dirB, 'p')]);
    const imgsA = fs.readdirSync(dirA).sort();
    const imgsB = fs.readdirSync(dirB).sort();
    let pixelOk = imgsA.length === imgsB.length;
    for (let i = 0; i < imgsA.length; i++) {
      const ba = fs.readFileSync(path.join(dirA, imgsA[i]));
      const bb = fs.readFileSync(path.join(dirB, imgsB[i]));
      if (!ba.equals(bb)) {
        fail(`Pixel mismatch on ${docId} page ${i + 1} (${a.file} vs ${b.file})`);
        pixelOk = false;
      }
    }
    if (pixelOk) ok(`Pixel-identical pair: ${docId} (${imgsA.length} pages, ${a.file} == ${b.file})`);
  }

  // 4. Mistake stats & schema check
  let totalMistakes = 0;
  const distinctConditions = new Set();
  let fileEvidence = 0;
  let picEvidence = 0;
  const requiredFields = ['condition', 'page', 'box', 'object', 'where', 'why', 'repair', 'personSupplies', 'evidenceNeeded', 'acceptAlso'];
  for (const entry of key) {
    if (entry.pages < 5 || entry.pages > 10) {
      fail(`${entry.file} (${entry.documentId}) has ${entry.pages} pages (expected 5–10)`);
    }
    if (entry.mistakes.length === 0) continue;
    if (entry.mistakes.length < 5 || entry.mistakes.length > 7) {
      fail(`${entry.file} (${entry.documentId}) has ${entry.mistakes.length} mistakes (expected 5–7)`);
    }
    const seenInDoc = new Set();
    for (const m of entry.mistakes) {
      for (const rf of requiredFields) {
        if (!(rf in m)) fail(`Missing key.json field "${rf}" in ${entry.documentId} (${m.condition})`);
      }
      totalMistakes++;
      distinctConditions.add(m.condition);
      if (seenInDoc.has(m.condition)) {
        fail(`Duplicate condition ${m.condition} in ${entry.documentId}`);
      }
      seenInDoc.add(m.condition);
      if (!Number.isInteger(m.object) || m.object <= 0) {
        fail(`Invalid object number ${m.object} for ${m.condition} in ${entry.documentId}`);
      }
      if (!Array.isArray(m.box) || m.box.length !== 4) {
        fail(`Invalid box for ${m.condition} in ${entry.documentId}`);
      }
      if (m.evidenceNeeded === 'file') fileEvidence++;
      else if (m.evidenceNeeded === 'picture and tags') picEvidence++;
      else fail(`Invalid evidenceNeeded "${m.evidenceNeeded}" in ${entry.documentId}`);
    }
  }
  if (totalMistakes < 60) fail(`Total mistakes ${totalMistakes} is below minimum 60`);
  if (distinctConditions.size < 42) fail(`Distinct conditions ${distinctConditions.size} is below minimum 42`);
  ok(`Mistake summary: ${totalMistakes} total (>=60), ${distinctConditions.size} distinct conditions (>=42), ${fileEvidence} file / ${picEvidence} picture and tags`);

  // 5. No shared paragraphs, tables, charts, or captions across documents
  const paraOwners = new Map();
  const lineOwners = new Map();
  for (const [docId, txt] of textByDoc.entries()) {
    const paras = txt.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter((p) => p.length >= 60);
    for (const p of paras) {
      if (paraOwners.has(p) && paraOwners.get(p) !== docId) {
        fail(`Shared paragraph between ${paraOwners.get(p)} and ${docId}: "${p.slice(0, 70)}..."`);
      }
      paraOwners.set(p, docId);
    }
    const captions = txt.split('\n').map((l) => l.trim()).filter((l) => /^(?:Tabelle|Tableau|Tabella|Table|Abbildung|Figure|Figura)\s+\d+/i.test(l));
    for (const c of captions) {
      if (lineOwners.has(c) && lineOwners.get(c) !== docId) {
        fail(`Shared table/figure caption between ${lineOwners.get(c)} and ${docId}: "${c}"`);
      }
      lineOwners.set(c, docId);
    }
  }
  ok(`Uniqueness check passed across ${textByDoc.size} documents (${paraOwners.size} unique paragraphs, ${lineOwners.size} unique table/figure captions)`);

  if (failures > 0) {
    console.error(`\nVerification FAILED with ${failures} error(s).`);
    process.exit(1);
  } else {
    console.log('\nALL CHECKS PASSED!');
  }
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
