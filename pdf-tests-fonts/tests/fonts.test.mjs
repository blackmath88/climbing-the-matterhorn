import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { generate } from '../generate.mjs'
import { allCaseSpecs } from '../cases/index.mjs'
import { parsePDF, parseToUnicodeCMap } from '../lib/parser.mjs'
import { listCmapSubtables } from '../lib/ttf-tools.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const suiteRoot = join(__dirname, '..')
const sha256 = buf => createHash('sha256').update(buf).digest('hex')

const ALL_32_CONDITIONS = [
  '10-001',
  '17-003',
  ...Array.from({ length: 30 }, (_, i) => `31-${String(i + 1).padStart(3, '0')}`),
]

const outA = mkdtempSync(join(tmpdir(), 'pdf-tests-fonts-a-'))
const outB = mkdtempSync(join(tmpdir(), 'pdf-tests-fonts-b-'))
test.after(() => {
  rmSync(outA, { recursive: true, force: true })
  rmSync(outB, { recursive: true, force: true })
})

const keyA = generate(outA)
const keyB = generate(outB)
const specs = allCaseSpecs()

test('coverage: all 32 conditions have >=2 pass & >=2 fail or not-testable.md entry, plus hard controls and boundaries', () => {
  const notTestable = readFileSync(join(suiteRoot, 'not-testable.md'), 'utf8')
  const byCond = new Map()
  for (const e of keyA.files) {
    if (!byCond.has(e.condition)) byCond.set(e.condition, { pass: 0, fail: 0, inapplicable: 0, controls: 0 })
    const c = byCond.get(e.condition)
    if (e.control) c.controls++
    else if (e.expected === 'pass') c.pass++
    else if (e.expected === 'fail') c.fail++
    else if (e.expected === 'inapplicable') c.inapplicable++
  }
  let totalControls = 0
  let totalInapplicable = 0
  for (const id of ALL_32_CONDITIONS) {
    const stats = byCond.get(id)
    if (!stats) {
      assert.ok(notTestable.includes(id), `Condition ${id} missing from both tests and not-testable.md`)
    } else {
      assert.ok(stats.pass >= 2, `${id}: expected >=2 pass files, got ${stats.pass}`)
      assert.ok(stats.fail >= 2, `${id}: expected >=2 fail files, got ${stats.fail}`)
      totalControls += stats.controls
      totalInapplicable += stats.inapplicable
    }
  }
  assert.ok(totalControls >= 11, `Expected >=11 hard controls (1 per 3 conditions), got ${totalControls}`)
  assert.ok(totalInapplicable >= 4, `Expected >=4 inapplicable boundary cases, got ${totalInapplicable}`)
})

test('deterministic generation: two runs yield identical SHA-256 values and match committed key.json', () => {
  assert.equal(keyA.files.length, keyB.files.length)
  const committed = JSON.parse(readFileSync(join(suiteRoot, 'key.json'), 'utf8'))
  assert.equal(committed.files.length, keyA.files.length)
  for (let i = 0; i < keyA.files.length; i++) {
    assert.equal(keyA.files[i].id, keyB.files[i].id)
    assert.equal(keyA.files[i].sha256, keyB.files[i].sha256)
    assert.equal(keyA.files[i].sha256, committed.files[i].sha256, `Committed key.json out of date for ${keyA.files[i].id}`)
    const bytesA = readFileSync(join(outA, keyA.files[i].file))
    const bytesB = readFileSync(join(outB, keyB.files[i].file))
    assert.equal(Buffer.compare(bytesA, bytesB), 0, `Bytes differed for ${keyA.files[i].file}`)
    assert.equal(sha256(bytesA), keyA.files[i].sha256)
  }
})

test('existing 141 twins PDFs remain byte-identical (when run inside repo)', { skip: !existsSync(join(suiteRoot, '..', 'twins', 'generate.mjs')) }, () => {
  const twinsOut = mkdtempSync(join(tmpdir(), 'twins-check-'))
  try {
    execFileSync(process.execPath, [join(suiteRoot, '..', 'twins', 'generate.mjs'), twinsOut], { stdio: 'pipe' })
    const origKey = JSON.parse(readFileSync(join(suiteRoot, '..', 'twins', 'key.json'), 'utf8'))
    const newKey = JSON.parse(readFileSync(join(twinsOut, 'key.json'), 'utf8'))
    assert.equal(newKey.files.length, 141)
    for (let i = 0; i < 141; i++) {
      assert.equal(newKey.files[i].sha256, origKey.files[i].sha256, `Twins PDF changed: ${origKey.files[i].file}`)
    }
  } finally {
    rmSync(twinsOut, { recursive: true, force: true })
  }
})

test('every file parses with strict PDF 1.7 reader and has clean non-leaking metadata', () => {
  const leakRe = /\b(pass|fail|bad|good|defect|control|inapplicable)\b|\b(10-001|17-003|31-\d{3})\b/i
  for (const entry of keyA.files) {
    const buf = readFileSync(join(outA, entry.file))
    const doc = parsePDF(buf)
    assert.ok(entry.where && typeof entry.where.object === 'number' && typeof entry.where.path === 'string')
    assert.ok(doc.objects[entry.where.object], `${entry.id}: where.object ${entry.where.object} missing`)

    const infoObj = doc.deref(doc.trailer['/Info']).value
    const rootObj = doc.deref(doc.trailer['/Root']).value
    const metaStream = doc.deref(rootObj['/Metadata']).stream.toString('utf8')
    assert.ok(!leakRe.test(metaStream), `${entry.id}: XMP metadata leaks answer`)
    const titleHex = String(infoObj['/Title']).replace(/^<FEFF|>$/gi, '')
    const titleStr = Buffer.from(titleHex, 'hex').swap16().toString('utf16le')
    assert.ok(!leakRe.test(titleStr), `${entry.id}: Info /Title leaks answer: ${titleStr}`)
  }
})

test('every pair differs only where declared and planted defect exists at where.object', () => {
  const byPair = new Map()
  for (const entry of keyA.files) {
    if (!entry.pairId) continue
    if (!byPair.has(entry.pairId)) byPair.set(entry.pairId, {})
    byPair.get(entry.pairId)[entry.expected] = entry
  }

  for (const spec of specs) {
    if (!spec.pairId) continue
    const pair = byPair.get(spec.pairId)
    assert.ok(pair && pair.pass && pair.fail, `Missing pass/fail pair for ${spec.pairId}`)
    const passDoc = parsePDF(readFileSync(join(outA, pair.pass.file)))
    const failDoc = parsePDF(readFileSync(join(outA, pair.fail.file)))
    const builtFail = spec.build(true)

    if (!builtFail.allowObjectCountDiff) {
      assert.equal(passDoc.objects.length, failDoc.objects.length, `${spec.pairId}: unexpected object count diff`)
      const allowed = new Set(builtFail.pairDeltaObjects ?? [pair.fail.where.object])
      let diffCount = 0
      for (let i = 1; i < passDoc.objects.length; i++) {
        const sameVal = JSON.stringify(passDoc.objects[i].value) === JSON.stringify(failDoc.objects[i].value)
        const sameStream =
          (passDoc.objects[i].stream === undefined && failDoc.objects[i].stream === undefined) ||
          (passDoc.objects[i].stream && failDoc.objects[i].stream && Buffer.compare(passDoc.objects[i].stream, failDoc.objects[i].stream) === 0)
        if (!sameVal || !sameStream) {
          diffCount++
          if (!builtFail.allowContentDelta) {
            assert.ok(allowed.has(i), `${spec.pairId}: unexpected delta at obj ${i} (allowed: ${[...allowed]})`)
          }
        }
      }
      assert.ok(diffCount >= 1, `${spec.pairId}: pass and fail twins are identical`)
    }

    // Condition-specific defect verification at where.object
    const wFail = failDoc.objects[pair.fail.where.object]
    const wPass = passDoc.objects[pair.pass.where.object]
    const cond = spec.condition

    if (cond === '10-001' || cond === '17-003') {
      assert.ok(parseToUnicodeCMap(wPass.stream).size > parseToUnicodeCMap(wFail.stream).size, `${spec.pairId}: ToUnicode gap`)
      if (cond === '17-003') {
        assert.ok(failDoc.objects.slice(1).some(o => o.value && o.value['/S'] === '/Formula'), `${spec.pairId}: Formula tag required`)
      }
    } else if (cond === '31-009') {
      assert.ok('/FontFile2' in wPass.value && !('/FontFile2' in wFail.value), `${spec.pairId}: FontFile2 must be omitted in fail`)
    } else if (cond === '31-027') {
      assert.ok('/ToUnicode' in wPass.value && !('/ToUnicode' in wFail.value), `${spec.pairId}: ToUnicode must be omitted in fail`)
    } else if (cond === '31-028') {
      assert.ok([...parseToUnicodeCMap(wFail.stream).values()].includes('0000'), `${spec.pairId}: fail must map to 0000`)
      assert.ok(![...parseToUnicodeCMap(wPass.stream).values()].includes('0000'), `${spec.pairId}: pass must not map to 0000`)
    } else if (cond === '31-029') {
      const fVals = [...parseToUnicodeCMap(wFail.stream).values()]
      const pVals = [...parseToUnicodeCMap(wPass.stream).values()]
      assert.ok(fVals.includes('FEFF') || fVals.includes('FFFE'), `${spec.pairId}: fail must map to FEFF/FFFE`)
      assert.ok(!pVals.includes('FEFF') && !pVals.includes('FFFE'), `${spec.pairId}: pass must not map to FEFF/FFFE`)
    } else if (cond === '31-017' || cond === '31-023' || cond === '31-025' || cond === '31-026') {
      const fCmaps = listCmapSubtables(wFail.stream)
      const pCmaps = listCmapSubtables(wPass.stream)
      assert.notDeepEqual(fCmaps, pCmaps, `${spec.pairId}: cmap subtables must differ`)
    } else if (cond === '31-024') {
      assert.ok(!('/Encoding' in wPass.value) && '/Encoding' in wFail.value, `${spec.pairId}: symbolic TT Encoding`)
    } else if (cond === '31-019') {
      assert.ok('/Encoding' in wPass.value && !('/Encoding' in wFail.value), `${spec.pairId}: non-symbolic TT missing Encoding`)
    } else if (cond === '31-005') {
      assert.ok('/CIDToGIDMap' in wPass.value && !('/CIDToGIDMap' in wFail.value), `${spec.pairId}: missing CIDToGIDMap`)
    } else {
      // General check: target object value or stream differs between pass and fail
      const valSame = JSON.stringify(wPass.value) === JSON.stringify(wFail.value)
      const stSame =
        (wPass.stream === undefined && wFail.stream === undefined) ||
        (wPass.stream && wFail.stream && Buffer.compare(wPass.stream, wFail.stream) === 0)
      assert.ok(!valSame || !stSame || builtFail.allowContentDelta, `${spec.pairId}: target object unchanged`)
    }
  }
})

test('external QA: qpdf --check on all files and pdftoppm pixel check on samePixels pairs (FONTS_EXTERNAL_QA=1)', { skip: process.env.FONTS_EXTERNAL_QA !== '1' }, () => {
  for (const entry of keyA.files) {
    execFileSync('qpdf', ['--check', join(outA, entry.file)], { stdio: 'pipe' })
  }
  const byPair = new Map()
  for (const entry of keyA.files) {
    if (!entry.pairId) continue
    if (!byPair.has(entry.pairId)) byPair.set(entry.pairId, {})
    byPair.get(entry.pairId)[entry.expected] = entry
  }
  for (const [pairId, pair] of byPair.entries()) {
    if (!pair.pass.samePixels) continue
    const rPass = join(outA, pairId + '-pass-r')
    const rFail = join(outA, pairId + '-fail-r')
    execFileSync('pdftoppm', ['-png', '-r', '72', join(outA, pair.pass.file), rPass])
    execFileSync('pdftoppm', ['-png', '-r', '72', join(outA, pair.fail.file), rFail])
    let p = 1
    while (existsSync(`${rPass}-${p}.png`) || existsSync(`${rFail}-${p}.png`)) {
      assert.ok(existsSync(`${rPass}-${p}.png`) && existsSync(`${rFail}-${p}.png`), `${pairId}: page count mismatch`)
      assert.equal(
        Buffer.compare(readFileSync(`${rPass}-${p}.png`), readFileSync(`${rFail}-${p}.png`)),
        0,
        `${pairId}: declared samePixels=true but page ${p} pixels differed`,
      )
      p++
    }
  }
})
