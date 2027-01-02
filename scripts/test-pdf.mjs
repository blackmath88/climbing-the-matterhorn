// Offline PDF suite coordinator. Run from the repository root with Node 24.
// The original suites continue to own their assertions and exit statuses.
import { spawn, spawnSync } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
if (Number(process.versions.node.split('.')[0]) < 24)
  throw Error('Run npm run test:pdf with Node 24 or newer.');
const work = realpathSync(mkdtempSync(join(tmpdir(), 'matterhorn-pdf-')));
const sets = ['twins', 'pdf-tests-fonts', 'pdf-tests-objects', 'pdf-tests-tags', 'pdf-tests-meaning',
  'pdf-tests-rest', 'pdf-tests-fresh', 'pdf-tests-fresh2', 'pdf-tests-long', 'pdf-tests-long2',
  'pdf-tests-long4', 'pdf-tests-long5'];
const src = join(work, 'source');
const corpus = join(work, 'corpus');
const dir = name => join(corpus, name);
const q = ['qpdf'], p = ['pdftoppm'], qp = [...q, ...p], qpv = [...qp, 'verapdf'];
const tools = new Map([...qp, 'verapdf', 'pdffonts', 'pdftotext', 'git'].map(name => {
  const flag = name.startsWith('pdfto') || name === 'pdffonts' ? '-v' : '--version';
  const probe = spawnSync(name, [flag], { stdio: 'ignore', timeout: 5000 });
  // A present but broken executable should fail a real suite, not become a skip.
  return [name, probe.error?.code !== 'ENOENT'];
}));
const tests = [];
const add = (name, needs, args, opts = {}) => tests.push({ name, needs, args, ...opts });
const nodeTest = (name, needs, ...files) => add(name, needs, ['--test', '--test-reporter=tap', '--test-concurrency=1', ...files]);
const pdfTest = (name, needs, file, ...args) => add(name, needs, [file, ...args]);
const list = folder => readdirSync(join(root, folder)).filter(f => f.endsWith('.test.mjs')).sort().map(f => folder + '/' + f);

nodeTest('guide: pure', [], ...list('pdf-guide/test').filter(f => /\/(providers|quotes)\.test\.mjs$/.test(f)));
add('guide: files and pages', qp, ['--test', '--test-reporter=tap', '--test-concurrency=1',
  ...list('pdf-guide/test').filter(f => !/\/(providers|quotes|grid-rules)\.test\.mjs$/.test(f))],
  { env: { GUIDE_CORPUS: corpus } });
const long = dir('pdf-tests-long');
const long2 = dir('pdf-tests-long2');
nodeTest('guide: grid rules', [], 'pdf-guide/test/grid-rules.test.mjs');
pdfTest('guide: grid corpus', [...q, 'verapdf'], 'pdf-guide/test/grid-rules.test.mjs', long2, dir('pdf-tests-rest'));
for (const name of ['more-corpus', 'outline-audit'])
  add('guide: ' + name, q, ['pdf-guide/test/' + name + '.mjs'], { env: { GUIDE_CORPUS: corpus } });
pdfTest('guide: blind corpus', qp, 'pdf-guide/test/corpus.mjs', dir('twins'), dir('pdf-tests-fresh'));
nodeTest('machine rules', q, ...list('pdf-last-rules/own-tests'));

for (const name of ['twins', 'fonts', 'objects', 'meaning', 'tags', 'rest']) {
  const paths = { twins: 'twins/twins.test.mjs', fonts: 'pdf-tests-fonts/tests/fonts.test.mjs',
    objects: 'pdf-tests-objects/tests/objects.test.mjs', meaning: 'pdf-tests-meaning/tests.test.mjs',
    tags: 'pdf-tests-tags/tests/verify.test.mjs', rest: 'pdf-tests-rest/tests/verify.test.mjs' };
  // The tags verifier calls its generator, which also rewrites its source key.
  add('fixtures: ' + name, ['meaning', 'tags', 'rest'].includes(name) ? qp : [],
    ['--test', '--test-reporter=tap', '--test-concurrency=1', paths[name]], { scratch: name === 'tags' });
  const external = { twins: 'TWINS_EXTERNAL_QA', fonts: 'FONTS_EXTERNAL_QA', objects: 'PDFTESTS_EXTERNAL_QA' }[name];
  if (external) add('fixtures: ' + name + ' external', name === 'twins' ? [...qp, 'pdffonts'] : name === 'fonts' ? qp : q,
    ['--test', paths[name]], { env: { [external]: '1' } });
}
pdfTest('fixtures: objects raster audit', qp, 'pdf-tests-objects/tests/external-qa.mjs', dir('pdf-tests-objects'));
add('fixtures: twins veraPDF', ['verapdf'], ['--test', 'twins/twins.test.mjs'], { env: { TWINS_UA_QA: '1' } });
for (const name of ['fresh', 'fresh2', 'long', 'long2', 'long4', 'long5']) {
  const file = name === 'long5' ? 'test/verify.mjs' : name === 'long2' ? 'tests/run-tests.mjs' : 'tests/verify.mjs';
  const need = ['long4', 'long5'].includes(name) ? [...qpv, 'pdftotext'] : name === 'long2' ? [...qp, 'pdftotext'] : qp;
  add('fixtures: ' + name, need, ['pdf-tests-' + name + '/' + file, ...(name === 'long2' ? ['--full'] : [])],
    { scratch: true, optional: need.includes('verapdf') ? [] : ['verapdf'] });
}

for (const name of ['decoration', 'description', 'grid-compare', 'grid-fixtures', 'note-entries',
  'note-form-position', 'note-links', 'note-nesting', 'note-references'])
  pdfTest('repair: ' + name, ['decoration', 'description'].includes(name) ? qp : qpv, 'pdf-repair/' + name + '-test.mjs');
pdfTest('repair: replacement text', qpv, 'pdf-repair/replacement-text-test.mjs', dir('pdf-tests-fresh2'));
pdfTest('repair: eight approved pages', qp, 'pdf-repair/eight-pages.mjs');
pdfTest('repair: guide interop', qp, 'pdf-repair/guide-interop.mjs', corpus);
pdfTest('repair: twin controls', qp, 'pdf-repair/test.mjs', '--corpus=' + corpus);
pdfTest('repair: step 2', [...qp, 'git'], 'pdf-repair/step2-test.mjs', '--corpus=' + corpus, '--repo=' + root);
pdfTest('repair: stress', qp, 'pdf-repair/stress.mjs');
pdfTest('repair: page streams', [...q, 'git'], 'pdf-repair/page-test.mjs');
pdfTest('repair: page documents', qp, 'pdf-repair/page-document-test.mjs', corpus);
pdfTest('repair: page integration', qpv, 'pdf-repair/page-integration-test.mjs', corpus);
pdfTest('repair: page corpus', qpv, 'pdf-repair/page-corpus.mjs', corpus);
for (const name of ['entries', 'font', 'tags', 'vera'])
  pdfTest('repair: easy ' + name, qpv, 'pdf-repair/easy-' + name + '-test.mjs', corpus, long);
pdfTest('repair: long and short twins', qpv, 'pdf-repair/long-test.mjs', '--long', long, '--corpus', corpus,
  '--set', 'all', '--jobs', '2', '--out', join(work, 'repair-results'));
for (let i = 1; i <= 5; i++)
  pdfTest('repair: grid trial ' + i, qpv, 'pdf-repair/grid-trial.mjs', long2, String(i));
pdfTest('repair: grid controls', [...q, 'verapdf'], 'pdf-repair/grid-controls.mjs', ...sets.filter(s => !['pdf-tests-long4','pdf-tests-long5'].includes(s)).map(dir));
pdfTest('repair: width study', qpv, 'pdf-repair/wide-test.mjs',
  ...['long', 'long2', 'long4'].flatMap(name => ['--long', dir('pdf-tests-' + name), '--key', join(root, 'pdf-tests-' + name, 'key.json')]),
  '--out', join(work, 'width-results'), '--jobs', '2');
nodeTest('workshop: app', qpv, 'pdf-werkstatt/tests/app.test.mjs');
nodeTest('workshop: browser', qpv, 'pdf-werkstatt/tests/browser.test.mjs');
nodeTest('experiments: blind cases', qp, ...list('ideas/experiments'));
for (const name of ['checks-plain-sol', 'checks-far-sol']) {
  const folder = 'ideas/round2/' + name;
  add('experiments: ' + name, qp, ['--test', '--test-reporter=tap', ...list(folder)],
    { env: { MATTERHORN_TWINS: dir('twins'), MATTERHORN_POSITIVE_PDF: join(dir('twins'), '04-001-jardin-couleurs-bad.pdf') } });
}
add('experiments: visual headings', [], ['--test', '--test-reporter=tap', 'heading-check.test.mjs'],
  { subdir: 'ideas/round2/eyes-sol', fixture: 'ideas/round2/eyes-sol/blind/manifest.json' });
add('experiments: checks-far-glm', q, ['ideas/round2/checks-far-glm/selftest.mjs', dir('twins'), dir('far-glm')],
  { prepare: ['ideas/round2/checks-far-glm/make-mine.mjs', dir('far-glm')] });

const concurrency = Math.min(4, availableParallelism());
function run(args, cwd, env) {
  return new Promise(resolve => {
    let tail = '', skipped = new Set(), error;
    const child = spawn(process.execPath, args, { cwd, env: {
      ...process.env, TWINS_UA_QA: '', TWINS_EXTERNAL_QA: '', FONTS_EXTERNAL_QA: '', PDFTESTS_EXTERNAL_QA: '', ...env,
    }, stdio: ['ignore', 'pipe', 'pipe'] });
    const collect = chunk => {
      tail = (tail + chunk).slice(-6000);
      for (const match of String(chunk).matchAll(/^ok \d+ - .*? # SKIP ([^\r\n]+)/gm))
        if (!/^(?:set |optional )/.test(match[1])) skipped.add(match[1].trim());
    };
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8');
      stream.on('data', collect);
    }
    child.on('error', e => { error = e; });
    child.on('close', (status, signal) => resolve({ status, signal, tail, skipped: [...skipped], error }));
  });
}
const clean = value => String(value).trim().replace(/\s+/g, ' ');
async function suite({ name, needs, args, env, scratch, subdir, optional = [], fixture, prepare }) {
  const absent = needs.filter(tool => !tools.get(tool));
  if (absent.length) return console.log('SKIP ' + name + ': missing ' + absent.join(', '));
  if (fixture && !existsSync(join(root, fixture))) return console.log('SKIP ' + name + ': missing archived input ' + fixture);
  const missing = optional.filter(tool => !tools.get(tool));
  const cwd = scratch ? src : subdir ? join(root, subdir) : root;
  const setup = prepare && await run(prepare, cwd, env);
  const result = setup && setup.status !== 0 ? setup : await run(args, cwd, env);
  if (result.status !== 0) {
    process.exitCode = 1;
    const excerpt = result.tail.split('\n').filter(l => /Error|not ok|expected|actual|\.mjs:\d+/i.test(l)).slice(0, 5).join(' ');
    console.log('FAIL ' + name + ': ' + clean(result.error ?? result.signal ?? 'exit ' + result.status) + ' ' + clean(excerpt || result.tail).slice(0, 650));
  } else {
    const skips = [...missing.map(t => t + ' checks: missing ' + t), ...result.skipped];
    console.log('PASS ' + name + (skips.length ? ' (skipped: ' + skips.join('; ') + ')' : ''));
  }
}

try {
  mkdirSync(src);
  for (const set of sets) cpSync(join(root, set), join(src, set), { recursive: true });
  const pending = sets.slice();
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (pending.length) {
      const name = pending.shift();
      const result = await run([join(name, 'generate.mjs'), dir(name)], src);
      if (result.status !== 0) {
        process.exitCode = 1;
        console.log('FAIL generator ' + name + ': ' + clean(result.tail));
      }
    }
  }));
  if (process.exitCode) throw Error('A corpus could not be generated; tests on partial inputs would be misleading.');
  let next = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < tests.length) await suite(tests[next++]);
  }));
} catch (error) {
  process.exitCode = 1;
  console.log('FAIL setup: ' + clean(error.message));
} finally {
  rmSync(work, { recursive: true, force: true });
}
