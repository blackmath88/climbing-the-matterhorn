// Self-tests for the objects corpus:
// 1. two generator runs are byte-identical and match key.json hashes
// 2. every key entry is complete and every condition has >=2 fail and >=2 pass files
// 3. each file parses strictly; the family check proves the planted property at the named place
// 4. files of a pair differ only in the declared objects
// 5. optional external pass (PDFTESTS_EXTERNAL_QA=1): qpdf --check on every file
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, readdirSync, rmSync, existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build, collectCases, predictionIdOf} from '../generate.mjs'
import {makeT} from './harness.mjs'
import {diffCanonical} from './parser.mjs'

const first = mkdtempSync(join(tmpdir(), 'pfo-a-'))
const second = mkdtempSync(join(tmpdir(), 'pfo-b-'))
const {cases, built, entries} = build(first)
build(second)
const key = JSON.parse(readFileSync(join(first, 'key.json'), 'utf8'))
test.after(() => { rmSync(first, {recursive: true, force: true}); rmSync(second, {recursive: true, force: true}) })

const byId = new Map(cases.map(c => [c.fileId, c]))
const entryById = new Map(entries.map(e => [e.id, e]))

test('two runs produce byte-identical output; key hashes match file bytes', () => {
  assert.deepEqual(readdirSync(first), readdirSync(second))
  for (const name of readdirSync(first)) {
    assert.deepEqual(readFileSync(join(first, name)), readFileSync(join(second, name)), name)
  }
  for (const e of entries) {
    assert.equal(e.sha256, built.get(e.id).sha, e.id)
    assert.equal(e.predictionId, predictionIdOf(e.id), e.id)
    assert.equal(e.file, e.id + '.pdf')
  }
  assert.deepEqual(key.files, entries)
})

test('every key entry is complete; every condition has two pass and two fail files', () => {
  for (const e of entries) {
    for (const k of ['id', 'file', 'predictionId', 'condition', 'expected', 'mechanism', 'where',
      'why', 'readerImpact', 'samePixels', 'alsoTriggers', 'ambiguous', 'repair', 'sha256']) {
      assert.ok(k in e, e.id + ' misses key field ' + k)
    }
    assert.ok(e.where && 'object' in e.where && e.where.path, e.id + ' has a where without object/path')
    assert.ok(['pass', 'fail', 'inapplicable'].includes(e.expected), e.id)
    if (e.ambiguous) assert.ok(e.ambiguityReason, e.id + ' marked ambiguous without a reason')
    assert.ok(e.readerImpact.length > 3, e.id)
  }
  const conditions = [...new Set(entries.map(e => e.condition))]
  for (const cond of conditions) {
    const cohort = entries.filter(e => e.condition === cond)
    const fails = cohort.filter(e => e.expected === 'fail')
    const passes = cohort.filter(e => e.expected === 'pass')
    const noted = cohort.filter(e => e.expected === 'inapplicable')
    assert.ok(fails.length >= 2 && passes.length >= 2,
      cond + ' has ' + fails.length + ' fail / ' + passes.length + ' pass (' + noted.length + ' inapplicable)')
  }
})

test('planted property exists exactly where the key says; matching files satisfy their own side', () => {
  for (const e of entries) {
    const c = byId.get(e.id)
    assert.ok(c, e.id + ' has no case definition')
    assert.deepEqual(e.where, c.where(built.get(e.id).loc), e.id + ' where mismatch')
    if (!c.check) continue
    const T = makeT(join(first, e.file), e)
    try {
      c.check(T, e)
    } catch (err) {
      assert.fail(e.id + ': ' + err.message)
    }
  }
})

test('files of a pair differ only in the declared objects', () => {
  const pairs = new Map()
  for (const e of entries) if (e.pairId) {
    ;(pairs.get(e.pairId) ?? pairs.set(e.pairId, []).get(e.pairId)).push(e)
  }
  for (const [pairId, members] of pairs) {
    assert.equal(members.length, 2, pairId + ' must have exactly two members')
    const failE = members.find(m => m.expected === 'fail')
    const passE = members.find(m => m.expected === 'pass')
    assert.ok(failE && passE, pairId + ' needs a fail and a pass side')
    const failC = byId.get(failE.id), passC = byId.get(passE.id)
    const failL = built.get(failE.id).loc, passL = built.get(passE.id).loc
    const Tf = makeT(join(first, failE.file), failE)
    const Tp = makeT(join(first, passE.file), passE)
    const changed = diffCanonical(Tf.canon, Tp.canon)
    const declared = (failC.pairDelta ?? passC.pairDelta ?? (() => []))(failL, passL).map(d => d.object)
    const declaredSet = new Set(declared.filter(d => d !== null && d !== undefined))
    const unexpected = changed.filter(n => !declaredSet.has(n))
    const missing = [...declaredSet].filter(n => !changed.includes(n))
    assert.deepEqual({unexpected, missing}, {unexpected: [], missing: []},
      pairId + ' object diff mismatch: changed=' + changed.join(',') + ' declared=' + [...declaredSet].join(','))
  }
})

test('key metadata does not leak expected outcomes; effective structural hygiene', () => {
  for (const e of entries) {
    const T = makeT(join(first, e.file), e)
    // neutral title/author in both XMP and Info; no 'pass'/'fail' wording anywhere in metadata
    const meta = T.getStream(T.root.Metadata).toString('utf8')
    assert.ok(!/(^|[^a-z])(pass|fail|bad|good|defect)([^a-z]|$)/i.test(meta), e.id + ' suspicious metadata')
    // common UA hygiene that must hold modulo the examined condition
    assert.equal(T.root.MarkInfo?.Marked, true, e.id + ' missing MarkInfo')
    assert.equal(T.root.ViewerPreferences?.DisplayDocTitle, true, e.id + ' DisplayDocTitle')
    assert.ok(meta.includes('<pdfuaid:part>1</pdfuaid:part>'), e.id + ' pdfuaid')
  }
})

const external = process.env.PDFTESTS_EXTERNAL_QA === '1'
test('external: qpdf --check accepts every file', {skip: !external && 'set PDFTESTS_EXTERNAL_QA=1 to enable'}, () => {
  const report = []
  for (const e of entries) {
    const f = join(first, e.file)
    let out = '', code = 0
    try {
      out = execFileSync('qpdf', ['--check', '--password=', f], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']})
    } catch (err) {
      code = err.status ?? 1
      out = String(err.stdout ?? '') + String(err.stderr ?? '')
    }
    report.push({file: e.file, code, out: out.trim().split('\n').filter(l => !/^(checking|PDF Version)/.test(l))})
  }
  const bad = report.filter(r => r.code !== 0)
  assert.deepEqual(bad, [], bad.map(b => b.file + ' -> ' + b.out.join(' | ')).join('\n'))
})
