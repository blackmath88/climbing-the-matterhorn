// The checks were written on one-page files from one generator. These files came later,
// from other generators, with several pages, nested marks, annotations and form XObjects.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { REPO_ROOT, ensureCorpus } from './shared/blind-harness.mjs'
import { inspectPdfBuffer } from './shared/pdf-inspect.mjs'
import { evaluateBuffer as accounting } from './accounting-invariants/detector.mjs'
import { evaluateBuffer as order } from './harris-reading-order/detector.mjs'
import { repairBuffer } from './syndrome-repair/repairer.mjs'

const dir = mkdtempSync(join(tmpdir(), 'unseen-'))
test.after(() => rmSync(dir, { recursive: true, force: true }))
const make = name => {
  const out = join(dir, name)
  execFileSync(process.execPath, [join(REPO_ROOT, name, 'generate.mjs'), out], { stdio: 'pipe' })
  return readdirSync(out).filter(f => f.endsWith('.pdf')).sort().map(f => [f, readFileSync(join(out, f))])
}

test('145 font files: all readable, no alarm and no repair, two-page files included', () => {
  const files = make('pdf-tests-fonts')
  assert.equal(files.length, 145)
  let twoPages = 0
  for (const [f, b] of files) {
    if (inspectPdfBuffer(b).pages.length === 2) twoPages++
    assert.deepEqual([...accounting(b).conditions, ...order(b).conditions], [], f)
    assert.equal(repairBuffer(b).repairedBuffer, null, f)
  }
  assert.equal(twoPages, 44)
})

test('65 annotation files: all readable, and only the seven known warnings', () => {
  const files = make('pdf-tests-objects')
  assert.equal(files.length, 65)
  const warned = files.filter(([, b]) => accounting(b).conditions.length + order(b).conditions.length).map(([f]) => f.slice(0, -4))
  // 28-010-b really has an unconnected checkbox. The others have a mark at the top that is read last:
  // arguably a wrong place, but not what those files were made to show.
  assert.deepEqual(warned, ['28-003-a', '28-003-b', '28-007-a', '28-007-b', '28-007-c', '28-007-d', '28-010-b'])
  for (const [f, b] of files) assert.equal(repairBuffer(b).repairedBuffer, null, f)
})

test('compressed files give the same answers as plain ones', () => {
  const { corpusDir, key } = ensureCorpus()
  const some = key.files.filter((_, i) => i % 12 === 0)
  for (const { file } of some) {
    const plain = readFileSync(join(corpusDir, file)), to = join(dir, 'packed.pdf')
    writeFileSync(join(dir, 'plain.pdf'), plain)
    execFileSync('qpdf', ['--object-streams=generate', '--compress-streams=y', join(dir, 'plain.pdf'), to], { stdio: 'pipe' })
    const packed = readFileSync(to)
    assert.deepEqual(accounting(packed).conditions, accounting(plain).conditions, file)
    assert.deepEqual(order(packed).conditions, order(plain).conditions, file)
  }
})
