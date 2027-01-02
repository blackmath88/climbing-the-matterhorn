#!/usr/bin/env node
// Comprehensive test suite for pdf-exam-long
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const genScript = path.join(rootDir, 'generate.mjs');

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function findVeraPdf() {
  const candidates = [
    process.env.VERAPDF_BIN,
    '/tmp/tools/verapdf/verapdf',
    'verapdf',
  ].filter(Boolean);
  for (const bin of candidates) {
    try {
      const env = { ...process.env };
      if (fs.existsSync('/tmp/tools/jre/bin/java')) {
        env.JAVA_HOME = '/tmp/tools/jre';
        env.PATH = `/tmp/tools/jre/bin:${env.PATH}`;
      }
      execFileSync(bin, ['--version'], { env, stdio: 'pipe' });
      return { bin, env };
    } catch {
      // try next
    }
  }
  return null;
}

function stripTagMarkers(qdfText) {
  // Extract only drawing streams stripped of BDC/BMC/EMC lines to verify visual drawing ops match
  const streams = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;
  while ((m = re.exec(qdfText)) !== null) {
    const body = m[1];
    if (body.includes('BT ') || body.includes(' re ') || body.includes(' m ')) {
      if (body.includes('begincmap') || body.includes('x:xmpmeta')) continue;
      const cleaned = body
        .split(/\r?\n/)
        .filter((line) => !/^\s*(\/[A-Za-z0-9_#]+\s+(<<.*>>\s+BDC|BMC)|EMC)\s*$/.test(line))
        .join('\n');
      streams.push(cleaned);
    }
  }
  return streams;
}

function verifyPlantedMistake(condition, correctQdf, flawedQdf, entry) {
  switch (condition) {
    case '01-001':
      assert.notEqual(correctQdf, flawedQdf);
      assert.ok(flawedQdf.includes('/MCID') && correctQdf.includes('/Artifact'));
      break;
    case '01-002':
      assert.ok(
        (flawedQdf.match(/\/Artifact\s+BMC/g) || []).length >
          (correctQdf.match(/\/Artifact\s+BMC/g) || []).length,
        `Expected extra /Artifact BMC for 01-002 in ${entry.file}`
      );
      break;
    case '01-003':
      assert.ok(
        /BDC\r?\n\/Artifact BMC/.test(flawedQdf) && !/BDC\r?\n\/Artifact BMC/.test(correctQdf),
        `Expected Artifact nested inside tagged content for 01-003 in ${entry.file}`
      );
      break;
    case '01-005':
      assert.ok(
        (flawedQdf.match(/\/MCID /g) || []).length < (correctQdf.match(/\/MCID /g) || []).length,
        `Expected fewer MCIDs (untagged content) for 01-005 in ${entry.file}`
      );
      break;
    case '01-006':
      assert.ok(
        (flawedQdf.match(/\/Scope\s+\/Column/g) || []).length <
          (correctQdf.match(/\/Scope\s+\/Column/g) || []).length,
        `Expected fewer /Scope /Column (swapped to /Row) for 01-006 in ${entry.file}`
      );
      break;
    case '01-007':
      assert.ok(flawedQdf.includes('/Suspects true') && !correctQdf.includes('/Suspects true'));
      break;
    case '02-001':
      assert.ok(flawedQdf.includes('/AmtTitelUnmapped') && !correctQdf.includes('/AmtTitelUnmapped'));
      break;
    case '02-002':
      assert.ok(flawedQdf.includes('/SectionHeadingBad /P') && !correctQdf.includes('/SectionHeadingBad /P'));
      break;
    case '02-004':
      assert.ok(flawedQdf.includes('/P /Span') && !correctQdf.includes('/P /Span'));
      break;
    case '04-001':
      assert.ok(
        (flawedQdf.match(/\/ActualText /g) || []).length < (correctQdf.match(/\/ActualText /g) || []).length,
        `Expected missing /ActualText for 04-001 in ${entry.file}`
      );
      break;
    case '06-002':
      assert.ok(correctQdf.includes('pdfuaid:part') && !flawedQdf.includes('pdfuaid:part'));
      break;
    case '06-003':
      assert.ok(correctQdf.includes('dc:title') && !flawedQdf.includes('dc:title'));
      break;
    case '06-004':
      assert.ok(
        flawedQdf.includes('Untitled_final') || flawedQdf.includes('Dokument1') || flawedQdf.includes('Export_2026'),
        `Expected meaningless dc:title for 06-004 in ${entry.file}`
      );
      break;
    case '07-001':
      assert.ok(correctQdf.includes('/DisplayDocTitle true') && !flawedQdf.includes('/DisplayDocTitle'));
      break;
    case '07-002':
      assert.ok(correctQdf.includes('/DisplayDocTitle true') && flawedQdf.includes('/DisplayDocTitle false'));
      break;
    case '09-001':
      assert.notEqual(correctQdf, flawedQdf, `Expected swapped structure order for 09-001 in ${entry.file}`);
      break;
    case '09-002':
      assert.notEqual(correctQdf, flawedQdf, `Expected Table nested inside Heading for 09-002 in ${entry.file}`);
      break;
    case '09-004':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/TR\b/g) || []).length < (correctQdf.match(/\/S\s+\/TR\b/g) || []).length,
        `Expected missing /TR for 09-004 in ${entry.file}`
      );
      break;
    case '09-005':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/LI\b/g) || []).length < (correctQdf.match(/\/S\s+\/LI\b/g) || []).length,
        `Expected missing /LI for 09-005 in ${entry.file}`
      );
      break;
    case '09-006':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/TOCI\b/g) || []).length < (correctQdf.match(/\/S\s+\/TOCI\b/g) || []).length,
        `Expected missing /TOCI for 09-006 in ${entry.file}`
      );
      break;
    case '11-001':
      assert.ok(!flawedQdf.includes(`/Lang (${entry.language})`) && correctQdf.includes(`/Lang (${entry.language})`));
      break;
    case '11-007':
      assert.ok(
        (flawedQdf.match(/\/Lang\s+\(/g) || []).length < (correctQdf.match(/\/Lang\s+\(/g) || []).length,
        `Expected missing/wrong /Lang for 11-007 in ${entry.file}`
      );
      break;
    case '13-001':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/Figure\b/g) || []).length < (correctQdf.match(/\/S\s+\/Figure\b/g) || []).length,
        `Expected missing /Figure for 13-001 in ${entry.file}`
      );
      break;
    case '13-003':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/(Caption|CaptionStyle|TableTitle|Legende|IllustrationCaption)\b/g) || []).length <
          (correctQdf.match(/\/S\s+\/(Caption|CaptionStyle|TableTitle|Legende|IllustrationCaption)\b/g) || []).length,
        `Expected missing /Caption for 13-003 in ${entry.file}`
      );
      break;
    case '13-004':
      assert.ok(
        (flawedQdf.match(/\/Alt\s+[<(]/g) || []).length < (correctQdf.match(/\/Alt\s+[<(]/g) || []).length,
        `Expected missing /Alt on Figure for 13-004 in ${entry.file}`
      );
      break;
    case '13-005':
      assert.ok(
        (flawedQdf.match(/\/ActualText\s+[<(]/g) || []).length >
          (correctQdf.match(/\/ActualText\s+[<(]/g) || []).length &&
          (flawedQdf.match(/\/Alt\s+[<(]/g) || []).length < (correctQdf.match(/\/Alt\s+[<(]/g) || []).length,
        `Expected /ActualText instead of /Alt for 13-005 in ${entry.file}`
      );
      break;
    case '14-001':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/(H[1-6]|Heading[1-4]|Heading_20_[1-3]|TitleHead|Subhead|MinorHead|Titel[1-3])\b/g) || []).length <
          (correctQdf.match(/\/S\s+\/(H[1-6]|Heading[1-4]|Heading_20_[1-3]|TitleHead|Subhead|MinorHead|Titel[1-3])\b/g) || []).length,
        `Expected untagged heading for 14-001 in ${entry.file}`
      );
      break;
    case '14-002':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/(H1|Heading1|Heading_20_1|TitleHead|Titel1)\b/g) || []).length === 0,
        `Expected no H1 for 14-002 in ${entry.file}`
      );
      break;
    case '14-003':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/(H4|Heading4)\b/g) || []).length >
          (correctQdf.match(/\/S\s+\/(H4|Heading4)\b/g) || []).length ||
          (flawedQdf.match(/\/S\s+\/(H3|Heading3|Heading_20_3|MinorHead|Titel3)\b/g) || []).length >
            (correctQdf.match(/\/S\s+\/(H3|Heading3|Heading_20_3|MinorHead|Titel3)\b/g) || []).length,
        `Expected skipped heading level for 14-003 in ${entry.file}`
      );
      break;
    case '14-007':
      assert.ok(flawedQdf.includes('/S /H\n') || /\/S\s+\/H\b/.test(flawedQdf), `Expected /H tag for 14-007 in ${entry.file}`);
      break;
    case '15-001':
    case '15-002':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/TH\b/g) || []).length < (correctQdf.match(/\/S\s+\/TH\b/g) || []).length,
        `Expected fewer /TH cells for ${condition} in ${entry.file}`
      );
      break;
    case '15-003':
      assert.ok(
        (flawedQdf.match(/\/Scope\s+\/(Column|Row)/g) || []).length <
          (correctQdf.match(/\/Scope\s+\/(Column|Row)/g) || []).length,
        `Expected fewer /Scope attrs for 15-003 in ${entry.file}`
      );
      break;
    case '16-001':
      assert.ok(
        (flawedQdf.match(/\/ListNumbering\s+\//g) || []).length <
          (correctQdf.match(/\/ListNumbering\s+\//g) || []).length,
        `Expected missing /ListNumbering for 16-001 in ${entry.file}`
      );
      break;
    case '16-003':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/L\b/g) || []).length < (correctQdf.match(/\/S\s+\/L\b/g) || []).length,
        `Expected fewer /L tags for 16-003 in ${entry.file}`
      );
      break;
    case '18-001':
      assert.ok(
        (flawedQdf.match(/\/Subtype\s+\/(Header|Footer)/g) || []).length <
          (correctQdf.match(/\/Subtype\s+\/(Header|Footer)/g) || []).length,
        `Expected header/footer tagged as real content for 18-001 in ${entry.file}`
      );
      break;
    case '18-002':
      assert.ok(
        (flawedQdf.match(/\/Subtype\s+\/(Header|Footer)/g) || []).length <
          (correctQdf.match(/\/Subtype\s+\/(Header|Footer)/g) || []).length,
        `Expected missing /Subtype Header/Footer for 18-002 in ${entry.file}`
      );
      break;
    case '19-001':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/(Note|FootnoteText|Fussnote)\b/g) || []).length <
          (correctQdf.match(/\/S\s+\/(Note|FootnoteText|Fussnote)\b/g) || []).length,
        `Expected missing /Note for 19-001 in ${entry.file}`
      );
      break;
    case '19-002':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/Reference\b/g) || []).length <
          (correctQdf.match(/\/S\s+\/Reference\b/g) || []).length,
        `Expected missing /Reference for 19-002 in ${entry.file}`
      );
      break;
    case '19-003':
      assert.ok(
        (flawedQdf.match(/\/ID\s+\(fn-/g) || []).length < (correctQdf.match(/\/ID\s+\(fn-/g) || []).length,
        `Expected missing /ID on Note for 19-003 in ${entry.file}`
      );
      break;
    case '19-004':
      assert.ok(
        (flawedQdf.match(/\/ID\s+\(fn-1\)/g) || []).length >= 2,
        `Expected duplicate /ID (fn-1) for 19-004 in ${entry.file}`
      );
      break;
    case '28-002':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/Annot\b/g) || []).length < (correctQdf.match(/\/S\s+\/Annot\b/g) || []).length,
        `Expected missing /Annot for 28-002 in ${entry.file}`
      );
      break;
    case '28-004':
    case '28-012':
      assert.ok(
        (flawedQdf.match(/\/Contents\s+[<(]/g) || []).length <
          (correctQdf.match(/\/Contents\s+[<(]/g) || []).length,
        `Expected missing /Contents for ${condition} in ${entry.file}`
      );
      break;
    case '28-005':
      assert.ok(
        (flawedQdf.match(/\/TU\s+[<(]/g) || []).length < (correctQdf.match(/\/TU\s+[<(]/g) || []).length,
        `Expected missing /TU for 28-005 in ${entry.file}`
      );
      break;
    case '28-008':
      assert.ok(
        (flawedQdf.match(/\/Tabs\s+\/S\b/g) || []).length < (correctQdf.match(/\/Tabs\s+\/S\b/g) || []).length,
        `Expected missing /Tabs for 28-008 in ${entry.file}`
      );
      break;
    case '28-009':
      assert.ok(flawedQdf.includes('/Tabs /R') && !correctQdf.includes('/Tabs /R'));
      break;
    case '28-010':
      assert.ok(
        (flawedQdf.match(/\/S\s+\/Form\b/g) || []).length < (correctQdf.match(/\/S\s+\/Form\b/g) || []).length,
        `Expected missing /Form for 28-010 in ${entry.file}`
      );
      break;
    case '28-011':
      assert.ok(
        (flawedQdf.match(/\/OBJR\b/g) || []).length < (correctQdf.match(/\/OBJR\b/g) || []).length,
        `Expected orphaned Link annot (fewer /OBJR) for 28-011 in ${entry.file}`
      );
      break;
    case '31-028':
      assert.ok(flawedQdf.includes('> <0000>') && !correctQdf.includes('> <0000>'));
      break;
    case '31-029':
      assert.ok(flawedQdf.includes('> <FEFF>') && !correctQdf.includes('> <FEFF>'));
      break;
    default:
      throw new Error(`No verifier implemented for condition ${condition}`);
  }
}

function main() {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-exam-verify-'));
  const dir1 = path.join(tmpBase, 'run1');
  const dir2 = path.join(tmpBase, 'run2');

  console.log('1) Running generator twice for determinism check...');
  execFileSync('node', [genScript, dir1], { stdio: 'inherit' });
  execFileSync('node', [genScript, dir2], { stdio: 'inherit' });

  const files1 = fs.readdirSync(dir1).sort();
  const files2 = fs.readdirSync(dir2).sort();
  assert.deepEqual(files1, files2, 'Two runs produced different file lists');
  for (const f of files1) {
    assert.equal(sha256File(path.join(dir1, f)), sha256File(path.join(dir2, f)), `Hash mismatch on ${f}`);
  }
  console.log(`   OK: All ${files1.length} files are byte-for-byte deterministic.`);

  const key = JSON.parse(fs.readFileSync(path.join(dir1, 'key.json'), 'utf8'));
  const pdfFiles = files1.filter((f) => f.endsWith('.pdf'));
  assert.equal(key.length, pdfFiles.length, 'key.json entry count != PDF count');

  // Group into twin pairs
  const byDoc = new Map();
  for (const entry of key) {
    assert.ok(entry.pages >= 5 && entry.pages <= 20, `${entry.documentId} pages ${entry.pages} outside 5..20`);
    assert.ok(/^[0-9a-f]{12}\.pdf$/.test(entry.file), `Filename ${entry.file} is not random hex`);
    if (!byDoc.has(entry.documentId)) byDoc.set(entry.documentId, []);
    byDoc.get(entry.documentId).push(entry);
  }

  console.log(`2) Checking qpdf, pixel identity, and planted mistakes across ${byDoc.size} document pairs...`);
  const conditionCounts = new Map();
  const vera = findVeraPdf();
  let veraChecked = 0;

  for (const [docId, pair] of byDoc.entries()) {
    assert.equal(pair.length, 2, `${docId} must have 2 twins`);
    const correct = pair.find((e) => e.mistakes.length === 0);
    const flawed = pair.find((e) => e.mistakes.length > 0);
    assert.ok(correct && flawed, `${docId} must have one correct and one flawed twin`);
    assert.equal(correct.pages, flawed.pages, `${docId} twin page counts differ`);
    assert.ok(flawed.mistakes.length >= 1 && flawed.mistakes.length <= 6, `${docId} mistake count out of 1..6`);

    // Check unique conditions within flawed twin
    const docConds = new Set();
    for (const m of flawed.mistakes) {
      assert.ok(!docConds.has(m.condition), `${docId} duplicates condition ${m.condition}`);
      docConds.add(m.condition);
      conditionCounts.set(m.condition, (conditionCounts.get(m.condition) || 0) + 1);
      assert.ok(m.page >= 1 && m.page <= flawed.pages, `${docId} mistake page ${m.page} invalid`);
      assert.equal(m.box.length, 4, `${docId} mistake box must have 4 numbers`);
      assert.ok(m.where && m.why && m.readerImpact, `${docId} missing explanation fields`);
      assert.ok(Array.isArray(m.acceptAlso), `${docId} acceptAlso must be array`);
    }

    const correctPath = path.join(dir1, correct.file);
    const flawedPath = path.join(dir1, flawed.file);

    // qpdf --check (zero warnings!)
    for (const p of [correctPath, flawedPath]) {
      const out = execFileSync('qpdf', ['--check', p], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      assert.ok(!/WARNING/i.test(out), `qpdf warning on ${path.basename(p)}:\n${out}`);
    }

    // Pixel identity check via pdftoppm
    const imgDirA = path.join(tmpBase, `${docId}-a`);
    const imgDirB = path.join(tmpBase, `${docId}-b`);
    fs.mkdirSync(imgDirA);
    fs.mkdirSync(imgDirB);
    execFileSync('pdftoppm', ['-png', '-r', '100', correctPath, path.join(imgDirA, 'p')]);
    execFileSync('pdftoppm', ['-png', '-r', '100', flawedPath, path.join(imgDirB, 'p')]);
    const imgsA = fs.readdirSync(imgDirA).sort();
    const imgsB = fs.readdirSync(imgDirB).sort();
    assert.equal(imgsA.length, correct.pages, `${docId} rendered page count mismatch`);
    assert.deepEqual(imgsA, imgsB, `${docId} rendered image list mismatch`);
    for (const img of imgsA) {
      assert.equal(
        sha256File(path.join(imgDirA, img)),
        sha256File(path.join(imgDirB, img)),
        `Pixel difference on ${docId} ${img}!`
      );
    }

    // Structural diff & mistake confirmation via qpdf --qdf
    const qdfA = path.join(tmpBase, `${docId}-a.qdf`);
    const qdfB = path.join(tmpBase, `${docId}-b.qdf`);
    execFileSync('qpdf', ['--qdf', '--object-streams=disable', correctPath, qdfA]);
    execFileSync('qpdf', ['--qdf', '--object-streams=disable', flawedPath, qdfB]);
    const textA = fs.readFileSync(qdfA, 'latin1');
    const textB = fs.readFileSync(qdfB, 'latin1');

    // Verify visual drawing operations (stripped of BDC/BMC/EMC) are identical!
    assert.deepEqual(
      stripTagMarkers(textA),
      stripTagMarkers(textB),
      `${docId}: drawing operations differ between correct and flawed twins!`
    );

    for (const m of flawed.mistakes) {
      verifyPlantedMistake(m.condition, textA, textB, flawed);
    }

    // veraPDF check on correct twin
    if (vera) {
      const xmlOut = execFileSync(vera.bin, ['-f', 'ua1', '--format', 'mrr', correctPath], {
        env: vera.env,
        encoding: 'utf8',
      });
      const isCompliant = /isCompliant="true"/.test(xmlOut);
      if (!isCompliant) {
        console.error(`veraPDF FAILED on correct twin ${docId} (${correct.file}):\n${xmlOut}`);
        process.exit(1);
      }
      veraChecked++;
    }

    console.log(
      `   OK ${docId}: ${correct.pages} pages, pixels identical, qpdf clean, ${flawed.mistakes.length} mistakes verified [${flawed.mistakes.map((m) => m.condition).join(', ')}]${vera ? ', veraPDF PASS' : ''}`
    );
  }

  console.log(`\nSummary: ${byDoc.size} pairs (${key.length} PDFs), ${conditionCounts.size} distinct conditions, ${veraChecked} correct files passed veraPDF PDF/UA-1.`);
  fs.rmSync(tmpBase, { recursive: true, force: true });
}

main();
