// Mechanical proof that all three experiments are strictly blind:
// they cannot see key.json, boxes.json, original filenames, or sibling PDFs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureCorpus, buildSplit, createIsolatedBlindDir } from './shared/blind-harness.mjs'
import { evaluatePdfPath as evalExp1 } from './accounting-invariants/detector.mjs'
import { evaluatePdfPath as evalExp2 } from './harris-reading-order/detector.mjs'
import { repairPdfPath as evalExp3 } from './syndrome-repair/repairer.mjs'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

test('blind directory isolates every PDF under opaque input.pdf with no key or sibling', () => {
  const { corpusDir, key } = ensureCorpus()
  const { entries } = buildSplit(key)
  const blind = createIsolatedBlindDir(corpusDir, entries.slice(0, 10))
  try {
    for (const e of entries.slice(0, 10)) {
      const p = blind.opaquePaths.get(e.opaqueId)
      assert.ok(p.endsWith('/input.pdf'), `Expected opaque filename input.pdf, got ${p}`)
      assert.ok(!p.includes(e.record.condition), 'Path must not contain condition ID')
      assert.ok(!p.includes('good') && !p.includes('bad'), 'Path must not contain good/bad hint')
      const dirContents = readdirSync(resolve(p, '..'))
      assert.deepEqual(dirContents, ['input.pdf'], 'Isolated dir must contain ONLY input.pdf (no key, no sibling)')
    }
  } finally {
    blind.cleanup()
  }
})

test('tuning and untouched halves are strictly disjoint by pairId and control id', () => {
  const { key } = ensureCorpus()
  const { entries } = buildSplit(key)
  const tuningPairs = new Set()
  const untouchedPairs = new Set()
  const tuningIds = new Set()
  const untouchedIds = new Set()
  for (const e of entries) {
    if (e.split === 'tuning') {
      tuningIds.add(e.record.id)
      if (e.record.pairId) tuningPairs.add(e.record.pairId)
    } else {
      untouchedIds.add(e.record.id)
      if (e.record.pairId) untouchedPairs.add(e.record.pairId)
    }
  }
  for (const p of tuningPairs) assert.ok(!untouchedPairs.has(p), `Pair ${p} leaked across splits`)
  for (const id of tuningIds) assert.ok(!untouchedIds.has(id), `File ${id} leaked across splits`)
  assert.equal(tuningIds.size + untouchedIds.size, 141)
})

test('all three experiments produce identical results under two unrelated opaque filenames in empty dirs', () => {
  const { corpusDir, key } = ensureCorpus()
  const sample = key.files.find(f => f.condition === '16-003' && f.expected === 'fail')
  const d1 = mkdtempSync(join(tmpdir(), 'iso-a-'))
  const d2 = mkdtempSync(join(tmpdir(), 'iso-b-'))
  try {
    const p1 = join(d1, 'alpha-999.pdf')
    const p2 = join(d2, 'zeta-000.pdf')
    cpSync(join(corpusDir, sample.file), p1)
    cpSync(join(corpusDir, sample.file), p2)

    assert.deepEqual(evalExp1(p1), evalExp1(p2))
    assert.deepEqual(evalExp2(p1), evalExp2(p2))
    const r1 = evalExp3(p1)
    const r2 = evalExp3(p2)
    assert.equal(r1.verdict, r2.verdict)
    assert.deepEqual(r1.conditions, r2.conditions)
    assert.deepEqual(r1.patches, r2.patches)
    assert.equal(r1.beforeHash, r2.beforeHash)
    assert.equal(r1.afterHash, r2.afterHash)
  } finally {
    rmSync(d1, { recursive: true, force: true })
    rmSync(d2, { recursive: true, force: true })
  }
})

test('static audit: detector and repairer modules never reference keys, boxes, filenames, or directory scans', () => {
  const files = [
    resolve(__dirname, 'shared/pdf-inspect.mjs'),
    resolve(__dirname, 'shared/pdf-read.mjs'),
    resolve(__dirname, 'shared/pdf-content.mjs'),
    resolve(__dirname, 'accounting-invariants/detector.mjs'),
    resolve(__dirname, 'harris-reading-order/detector.mjs'),
    resolve(__dirname, 'syndrome-repair/repairer.mjs'),
  ]
  const forbidden = [/key\.json/, /boxes\.json/, /pairId/, /readdirSync/, /\breaddir\b/, /good\.pdf/, /bad\.pdf/]
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    for (const pat of forbidden) {
      assert.ok(!pat.test(src), `Forbidden pattern ${pat} found in ${f}`)
    }
  }
})
