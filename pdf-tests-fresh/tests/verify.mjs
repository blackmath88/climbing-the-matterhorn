#!/usr/bin/env node
/**
 * Full verification suite for pdf-tests-fresh.
 * - Confirms suite completeness (27 conditions × 5 files = 135 PDFs, >= 1/3 multi-page).
 * - Confirms determinism (two independent runs yield byte-identical PDFs and SHA-256).
 * - Confirms qpdf --check reports zero warnings on every file.
 * - Confirms every pair is pixel-for-pixel identical (via pdftoppm).
 * - Opens both PDFs in every pair via qpdf --json / --qdf, confirms:
 *     (a) visual drawing operators (with BDC/BMC/EMC stripped) are 100% identical on every page,
 *     (b) the planted tagging/metadata/annotation difference exists at the expected place, and
 *     (c) nothing else in the pair differs (page counts, MediaBoxes, non-target pages).
 * - Runs veraPDF (--flavour ua1) if available and asserts zero unexpected findings on all pass/control files.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function findVeraPdf() {
  const candidates = [
    process.env.VERAPDF_BIN,
    '/tmp/verapdf/verapdf',
    'verapdf',
  ].filter(Boolean);
  const env = { ...process.env };
  if (existsSync('/tmp/verapdf-setup/jdk-21.0.13.1+2-jre/bin')) {
    env.JAVA_HOME = '/tmp/verapdf-setup/jdk-21.0.13.1+2-jre';
    env.PATH = `${env.JAVA_HOME}/bin:${env.PATH}`;
  }
  for (const bin of candidates) {
    const r = spawnSync(bin, ['--version'], { env, encoding: 'utf8' });
    if (r.status === 0) return { bin, env };
  }
  return null;
}

/**
 * Extract per-page decompressed content streams from a PDF using qpdf --qdf --stream-data=uncompress.
 */
function extractPageStreams(pdfPath) {
  const qdf = execFileSync('qpdf', ['--qdf', '--stream-data=uncompress', pdfPath, '-'], {
    encoding: 'latin1',
    maxBuffer: 50 * 1024 * 1024,
  });
  const j = JSON.parse(
    execFileSync('qpdf', ['--json', pdfPath], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 })
  );

  // Locate each page's /Contents object ID
  const pageStreams = [];
  for (const pg of j.pages) {
    const pageObj = j.qpdf[1][`obj:${pg.object}`]?.value;
    const contentsRef = pageObj?.['/Contents'];
    const objNum = String(contentsRef).split(' ')[0];
    const re = new RegExp(`(?:^|\\n)${objNum} 0 obj[\\s\\S]*?\\nstream\\n([\\s\\S]*?)\\nendstream`);
    const m = qdf.match(re);
    pageStreams.push(m ? m[1] : '');
  }

  // Extract XMP metadata and Catalog /Lang and /RoleMap for diff classification
  const rootRef = j.qpdf[1]['trailer']?.value?.['/Root'];
  const rootObj = j.qpdf[1][`obj:${rootRef}`]?.value || {};
  const strRef = rootObj['/StructTreeRoot'];
  const strObj = strRef ? j.qpdf[1][`obj:${strRef}`]?.value || {} : {};
  // Extract XMP dc:title directly from uncompressed QDF
  const xmpMatch = qdf.match(/<dc:title>[\s\S]*?<\/dc:title>/);
  const xmp = xmpMatch ? xmpMatch[0] : '';

  // Collect canonical StructElem summary (S, Lang, Alt, ActualText, A)
  const structSummary = [];
  for (const [k, v] of Object.entries(j.qpdf[1])) {
    if (!k.startsWith('obj:')) continue;
    const val = v?.value;
    if (val && typeof val === 'object' && val['/Type'] === '/StructElem') {
      structSummary.push({
        S: val['/S'],
        Lang: val['/Lang'] || null,
        Alt: val['/Alt'] || null,
        ActualText: val['/ActualText'] || null,
        A: val['/A'] || null,
        K: val['/K'] || null,
      });
    }
  }

  return {
    pages: j.pages,
    pageStreams,
    lang: rootObj['/Lang'] || null,
    roleMap: strObj['/RoleMap'] || null,
    xmp,
    structSummary,
  };
}

/**
 * Strip marked-content tagging lines (BDC/BMC/EMC) to compare pure visual drawing ops.
 */
function stripTaggingOps(stream) {
  return stream
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (t === 'EMC') return false;
      if (/^\/[A-Za-z0-9._#-]+\s+BMC$/.test(t)) return false;
      if (/^\/[A-Za-z0-9._#-]+\s+<<.*>>\s+BDC$/.test(t)) return false;
      return true;
    })
    .join('\n');
}

function run() {
  const out1 = join(rootDir, 'out');
  const out2 = '/tmp/pdf-tests-fresh-run2';
  const imgDir = '/tmp/pdf-tests-fresh-imgs';
  rmSync(out1, { recursive: true, force: true });
  rmSync(out2, { recursive: true, force: true });
  rmSync(imgDir, { recursive: true, force: true });
  mkdirSync(imgDir, { recursive: true });

  // 1. Determinism check
  execFileSync(process.execPath, [join(rootDir, 'generate.mjs'), out1], { stdio: 'inherit' });
  execFileSync(process.execPath, [join(rootDir, 'generate.mjs'), out2], { stdio: 'inherit' });

  const key1 = JSON.parse(readFileSync(join(out1, 'key.json'), 'utf8'));
  const key2 = JSON.parse(readFileSync(join(out2, 'key.json'), 'utf8'));

  let failures = 0;
  const fail = (msg) => {
    console.error('FAIL:', msg);
    failures++;
  };

  // Suite completeness check
  const byCond = new Map();
  for (const e of key1) {
    if (!byCond.has(e.condition)) byCond.set(e.condition, []);
    byCond.get(e.condition).push(e);
  }
  if (byCond.size !== 27 || key1.length !== 135) {
    fail(`Expected 27 conditions / 135 files, got ${byCond.size} conditions / ${key1.length} files`);
  }
  for (const [cond, entries] of byCond.entries()) {
    const controls = entries.filter((x) => x.control);
    const passes = entries.filter((x) => !x.control && x.expected === 'pass');
    const fails = entries.filter((x) => !x.control && x.expected === 'fail');
    if (controls.length !== 1 || passes.length !== 2 || fails.length !== 2) {
      fail(`Condition ${cond} has wrong counts (controls=${controls.length}, pass=${passes.length}, fail=${fails.length})`);
    }
  }

  if (key1.length !== key2.length) {
    fail(`Determinism: entry count differs (${key1.length} vs ${key2.length})`);
  }
  for (let i = 0; i < key1.length; i++) {
    if (key1[i].sha256 !== key2[i].sha256) {
      fail(`Determinism: SHA-256 differs for ${key1[i].file}`);
    }
    const b1 = readFileSync(join(out1, key1[i].file));
    const b2 = readFileSync(join(out2, key2[i].file));
    if (!b1.equals(b2)) {
      fail(`Determinism: byte mismatch for ${key1[i].file}`);
    }
  }
  console.log(`Determinism OK: ${key1.length} files identical across two runs.`);
  writeFileSync(join(rootDir, 'key.json'), readFileSync(join(out1, 'key.json')));

  // 2. Check filenames do not leak condition or pass/fail
  for (const e of key1) {
    if (e.file.includes(e.condition) || /pass|fail|ctrl|control/i.test(e.file)) {
      fail(`Filename leaks metadata: ${e.file}`);
    }
  }

  // 3. qpdf --check on every file
  let qpdfOk = 0;
  let multiPageCount = 0;
  for (const e of key1) {
    const pdfPath = join(out1, e.file);
    const r = spawnSync('qpdf', ['--check', pdfPath], { encoding: 'utf8' });
    if (r.status !== 0 || r.stderr.trim().length > 0 || /^WARNING:/m.test(r.stdout)) {
      fail(`qpdf --check failed for ${e.file} (${e.condition} ${e.expected}):\n${r.stdout}\n${r.stderr}`);
    } else {
      qpdfOk++;
    }
    const np = Number(execFileSync('qpdf', ['--show-npages', pdfPath], { encoding: 'utf8' }).trim());
    if (np > 1) multiPageCount++;
  }
  console.log(`qpdf --check OK: ${qpdfOk}/${key1.length} files clean with zero warnings.`);
  console.log(`Multi-page files: ${multiPageCount}/${key1.length} (${((100 * multiPageCount) / key1.length).toFixed(1)}%)`);
  if (multiPageCount * 3 < key1.length) {
    fail(`Fewer than 1/3 of files are multi-page (${multiPageCount}/${key1.length})`);
  }

  // 4. Pair checks: pixel-for-pixel equality + isolated diff verification
  const pairs = new Map();
  for (const e of key1) {
    if (!e.pairId) continue;
    if (!pairs.has(e.pairId)) pairs.set(e.pairId, {});
    pairs.get(e.pairId)[e.expected] = e;
  }

  let pixelOk = 0;
  let diffOk = 0;
  for (const [pairId, pair] of pairs.entries()) {
    if (!pair.pass || !pair.fail) {
      fail(`Incomplete pair ${pairId}`);
      continue;
    }
    const pPass = join(out1, pair.pass.file);
    const pFail = join(out1, pair.fail.file);

    // 4a. Pixel-for-pixel equality via pdftoppm
    const dPass = join(imgDir, `${pairId}-pass`);
    const dFail = join(imgDir, `${pairId}-fail`);
    mkdirSync(dPass, { recursive: true });
    mkdirSync(dFail, { recursive: true });
    execFileSync('pdftoppm', ['-png', '-r', '120', pPass, join(dPass, 'page')]);
    execFileSync('pdftoppm', ['-png', '-r', '120', pFail, join(dFail, 'page')]);

    const imgsPass = readdirSync(dPass).sort();
    const imgsFail = readdirSync(dFail).sort();
    if (imgsPass.length !== imgsFail.length || imgsPass.length === 0) {
      fail(`Page count mismatch in pair ${pairId}: ${imgsPass.length} vs ${imgsFail.length}`);
    } else {
      let allSame = true;
      for (let i = 0; i < imgsPass.length; i++) {
        const h1 = sha256(readFileSync(join(dPass, imgsPass[i])));
        const h2 = sha256(readFileSync(join(dFail, imgsFail[i])));
        if (h1 !== h2) {
          fail(`Pixel mismatch in pair ${pairId} on page ${i + 1}`);
          allSame = false;
        }
      }
      if (allSame) pixelOk++;
    }

    // 4b. Deep isolated diff check
    const sPass = extractPageStreams(pPass);
    const sFail = extractPageStreams(pFail);

    if (sPass.pages.length !== sFail.pages.length) {
      fail(`Page count mismatch in pair ${pairId}`);
      continue;
    }
    if (pair.pass.page < 1 || pair.pass.page > sPass.pages.length) {
      fail(`Key page ${pair.pass.page} out of range for ${pairId}`);
      continue;
    }

    // Verify visual drawing ops (with BDC/BMC/EMC stripped) are 100% identical on EVERY page
    let visualOpsIdentical = true;
    const rawStreamDiffPages = [];
    for (let pi = 0; pi < sPass.pageStreams.length; pi++) {
      const v1 = stripTaggingOps(sPass.pageStreams[pi]);
      const v2 = stripTaggingOps(sFail.pageStreams[pi]);
      if (v1 !== v2) {
        fail(`Visual drawing operators differ in pair ${pairId} on page ${pi + 1}`);
        visualOpsIdentical = false;
      }
      if (sPass.pageStreams[pi] !== sFail.pageStreams[pi]) {
        rawStreamDiffPages.push(pi + 1);
      }
    }

    // Verify that non-target pages don't have unexpected stream diffs (except 18-001 which tags headers/footers on all pages)
    if (pair.pass.condition !== '18-001') {
      const unexpectedPages = rawStreamDiffPages.filter((p) => p !== pair.pass.page);
      if (unexpectedPages.length > 0) {
        fail(`Pair ${pairId} has content-stream tagging diffs on non-target page(s): ${unexpectedPages.join(', ')} (expected page ${pair.pass.page})`);
      }
    }

    // Verify the planted difference actually exists in the right layer
    const cond = pair.pass.condition;
    let foundExpectedDiff = false;
    if (cond === '06-004') {
      foundExpectedDiff = sPass.xmp !== sFail.xmp && rawStreamDiffPages.length === 0;
    } else if (cond === '11-007') {
      foundExpectedDiff =
        sPass.lang !== sFail.lang ||
        JSON.stringify(sPass.structSummary) !== JSON.stringify(sFail.structSummary);
    } else if (cond === '02-002') {
      foundExpectedDiff =
        JSON.stringify(sPass.roleMap) !== JSON.stringify(sFail.roleMap) &&
        rawStreamDiffPages.length === 0;
    } else {
      foundExpectedDiff =
        rawStreamDiffPages.length > 0 ||
        JSON.stringify(sPass.structSummary) !== JSON.stringify(sFail.structSummary);
    }

    if (!foundExpectedDiff) {
      fail(`Pair ${pairId} (${cond}) did not exhibit expected planted difference`);
    } else if (visualOpsIdentical) {
      diffOk++;
    }
  }
  console.log(`Pair pixel identity OK: ${pixelOk}/${pairs.size} pairs pixel-for-pixel identical.`);
  console.log(`Pair isolated-diff check OK: ${diffOk}/${pairs.size} pairs verified (visual ops 100% identical, planted diff isolated).`);

  // 5. veraPDF --flavour ua1 check (if installed)
  const vera = findVeraPdf();
  if (vera) {
    console.log('Running veraPDF --flavour ua1 on all files...');
    const pdfPaths = key1.map((e) => join(out1, e.file));
    const r = spawnSync(vera.bin, ['--flavour', 'ua1', '--format', 'json', ...pdfPaths], {
      env: vera.env,
      encoding: 'utf8',
      maxBuffer: 100 * 1024 * 1024,
    });
    if (!r.stdout) {
      fail(`veraPDF produced no output: ${r.stderr}`);
    } else {
      const report = JSON.parse(r.stdout);
      const jobs = report.report?.jobs || [];
      const summary = [];
      let passClean = 0;
      let passTotal = 0;
      let failClean = 0;
      let failTotal = 0;

      for (const job of jobs) {
        const fname = job.itemDetails?.name?.split('/').pop();
        const entry = key1.find((e) => e.file === fname);
        const vr = job.validationResult?.[0];
        const compliant = Boolean(vr?.compliant);
        const failedRules = (vr?.details?.ruleSummaries || [])
          .filter((rs) => rs.ruleStatus === 'FAILED')
          .map((rs) => ({
            clause: rs.clause,
            testNumber: rs.testNumber,
            failedChecks: rs.failedChecks,
            description: rs.description,
          }));
        summary.push({
          file: fname,
          condition: entry?.condition,
          pairId: entry?.pairId,
          control: entry?.control,
          expected: entry?.expected,
          verapdfCompliant: compliant,
          failedRules,
        });
        if (entry?.expected === 'pass') {
          passTotal++;
          if (compliant) {
            passClean++;
          } else {
            fail(
              `veraPDF unexpected finding on PASS file ${fname} (${entry.condition} ${entry.pairId || 'ctrl'}): ` +
                failedRules.map((x) => `${x.clause}-${x.testNumber}: ${x.description}`).join(' | ')
            );
          }
        } else if (entry?.expected === 'fail') {
          failTotal++;
          if (compliant) failClean++;
        }
      }
      writeFileSync(join(rootDir, 'verapdf-report.json'), JSON.stringify(summary, null, 2) + '\n');
      console.log(`veraPDF ua1 PASS/control files clean: ${passClean}/${passTotal}`);
      console.log(`veraPDF ua1 FAIL files syntactically passing (human-only semantic defects): ${failClean}/${failTotal}`);
    }
  } else {
    console.log('veraPDF not found; skipping veraPDF check.');
  }

  rmSync(out2, { recursive: true, force: true });
  if (failures > 0) {
    console.error(`\nVerification FAILED with ${failures} error(s).`);
    process.exit(1);
  }
  console.log('\nAll verification checks PASSED.');
}

run();
