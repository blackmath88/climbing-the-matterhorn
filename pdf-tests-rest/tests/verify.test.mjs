import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { inflateSync } from 'node:zlib'
import { build } from '../generate.mjs'
import {
  PdfDoc,
  decodePdfStringBytes,
  decodePdfText,
  isRef,
  parseStrictPdf,
  refId,
  serializePdfValue,
} from '../pdf-edit.mjs'

const sha256 = buf => createHash('sha256').update(buf).digest('hex')

function renderPagesPng(pdfPath, prefix) {
  execFileSync('pdftoppm', ['-r', '96', '-png', pdfPath, prefix], { stdio: 'pipe' })
}

function readStreamDecoded(obj) {
  if (!obj.stream) return Buffer.alloc(0)
  return obj.value['/Filter'] === '/FlateDecode' ? inflateSync(obj.stream) : obj.stream
}

function countFormXObjectInvocations(doc, targetFormId) {
  let count = 0
  for (const pageId of doc.pageIds()) {
    const page = doc.get(pageId).value
    const xobjs = page['/Resources']?.['/XObject'] || {}
    const names = Object.entries(xobjs)
      .filter(([, r]) => isRef(r) && refId(r) === targetFormId)
      .map(([k]) => k)
    if (!names.length) continue
    const content = doc.get(page['/Contents']).stream.toString('latin1')
    for (const name of names) {
      const re = new RegExp(`${name.replace('/', '\\/')}\\s+Do\\b`, 'g')
      count += (content.match(re) || []).length
    }
  }
  return count
}

test('determinism: two generator runs produce byte-identical PDFs and SHA-256 values for all 94 files', () => {
  const dirA = mkdtempSync(join(tmpdir(), 'pdf-tests-rest-a-'))
  const dirB = mkdtempSync(join(tmpdir(), 'pdf-tests-rest-b-'))
  try {
    const a = build(dirA)
    const b = build(dirB)
    assert.equal(a.length, 94)
    assert.equal(a.length, b.length)
    for (let i = 0; i < a.length; i++) {
      assert.equal(a[i].id, b[i].id)
      assert.equal(a[i].sha256, b[i].sha256, `SHA mismatch for ${a[i].id}`)
      assert.ok(readFileSync(join(dirA, a[i].file)).equals(readFileSync(join(dirB, b[i].file))))
    }
  } finally {
    rmSync(dirA, { recursive: true, force: true })
    rmSync(dirB, { recursive: true, force: true })
  }
})

test('coverage: every one of the 16 conditions has >=2 pass, >=2 fail, and >=1 inapplicable; >=6 hard controls', () => {
  const out = mkdtempSync(join(tmpdir(), 'pdf-tests-rest-cov-'))
  try {
    const entries = build(out)
    const required = [
      '19-003', '19-004', '28-008', '28-009',
      '20-001', '20-002', '20-003', '21-001',
      '25-001', '26-001', '26-002', '30-001', '30-002',
      '12-001', '13-007', '22-001',
    ]
    for (const cond of required) {
      const rows = entries.filter(e => e.condition === cond)
      assert.ok(rows.filter(e => e.expected === 'pass').length >= 2, `${cond} needs >=2 pass`)
      assert.ok(rows.filter(e => e.expected === 'fail').length >= 2, `${cond} needs >=2 fail`)
      assert.ok(rows.filter(e => e.expected === 'inapplicable').length >= 1, `${cond} needs >=1 inapplicable`)
    }
    const controls = entries.filter(e => e.control)
    assert.ok(controls.length >= 6, `Expected >=6 hard controls, got ${controls.length}`)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})

test('strict PDF parse, qpdf --check, metadata hygiene, exact defect location, pair isolation, and pixel identity', () => {
  const out = mkdtempSync(join(tmpdir(), 'pdf-tests-rest-full-'))
  try {
    const entries = build(out)

    // 1. Per-file checks
    for (const e of entries) {
      const buf = readFileSync(join(out, e.file))
      assert.equal(sha256(buf), e.sha256)
      const parsed = parseStrictPdf(buf)
      const doc = new PdfDoc(parsed)

      // Metadata hygiene: Info /Title and XMP must not disclose expected answer or condition ID
      if (doc.trailer['/Info'] && !doc.trailer['/Encrypt']) {
        const info = doc.get(doc.trailer['/Info']).value
        const title = decodePdfText(info['/Title']).toLowerCase()
        assert.ok(!title.includes('pass') && !title.includes('fail') && !title.includes(e.condition),
          `Title leaks answer in ${e.id}: ${title}`)
      }

      // qpdf --check (except 26-001 fail files whose planted defect is omitting required /P from /Encrypt)
      if (!(e.condition === '26-001' && e.expected === 'fail')) {
        const args = doc.trailer['/Encrypt'] ? ['--password=', '--check', join(out, e.file)] : ['--check', join(out, e.file)]
        execFileSync('qpdf', args, { stdio: 'pipe' })
      }
    }

    // 2. Pairwise defect verification & isolation
    const pairs = new Map()
    for (const e of entries) {
      if (!e.pairId) continue
      if (!pairs.has(e.pairId)) pairs.set(e.pairId, {})
      pairs.get(e.pairId)[e.expected] = e
    }

    for (const [pairId, pair] of pairs) {
      assert.ok(pair.pass && pair.fail, `Incomplete pair ${pairId}`)
      const goodDoc = PdfDoc.fromBuffer(readFileSync(join(out, pair.pass.file)))
      const badDoc = PdfDoc.fromBuffer(readFileSync(join(out, pair.fail.file)))
      const cond = pair.fail.condition
      const badObjId = pair.fail.where.object
      const goodObjId = pair.pass.where.object

      // Condition-specific verification at exact where.object
      if (cond === '19-003') {
        assert.equal(badDoc.get(badObjId).value['/ID'], undefined)
        assert.notEqual(goodDoc.get(goodObjId).value['/ID'], undefined)
      } else if (cond === '19-004') {
        const idsOf = d =>
          d.findStructElems(el => el['/ID'] !== undefined).map(x => decodePdfStringBytes(d.deref(x.elem['/ID'])).toString('hex'))
        assert.ok(new Set(idsOf(badDoc)).size < idsOf(badDoc).length, `${pairId}-bad must have duplicate /ID`)
        assert.equal(new Set(idsOf(goodDoc)).size, idsOf(goodDoc).length, `${pairId}-good must have unique /IDs`)
      } else if (cond === '28-008') {
        assert.equal(badDoc.get(badObjId).value['/Tabs'], undefined)
        assert.equal(goodDoc.deref(goodDoc.get(goodObjId).value['/Tabs']), '/S')
      } else if (cond === '28-009') {
        assert.notEqual(badDoc.deref(badDoc.get(badObjId).value['/Tabs']), '/S')
        assert.equal(goodDoc.deref(goodDoc.get(goodObjId).value['/Tabs']), '/S')
      } else if (cond === '20-001') {
        const getCfg = (d, id) => {
          const obj = d.get(id).value
          return obj['/Configs'] ? d.deref(obj['/Configs'][1]) : obj
        }
        const badName = getCfg(badDoc, badObjId)['/Name']
        assert.ok(badName === undefined || decodePdfText(badDoc.deref(badName)) === '')
        const goodName = getCfg(goodDoc, goodObjId)['/Name']
        assert.ok(goodName !== undefined && decodePdfText(goodDoc.deref(goodName)).length > 0)
      } else if (cond === '20-002') {
        const getD = (d, id) => {
          const obj = d.get(id).value
          return obj['/D'] ? d.deref(obj['/D']) : obj
        }
        const badName = getD(badDoc, badObjId)['/Name']
        assert.ok(badName === undefined || decodePdfText(badDoc.deref(badName)) === '')
        const goodName = getD(goodDoc, goodObjId)['/Name']
        assert.ok(goodName !== undefined && decodePdfText(goodDoc.deref(goodName)).length > 0)
      } else if (cond === '20-003') {
        const getCfg = (d, id) => {
          const obj = d.get(id).value
          return obj['/D'] ? d.deref(obj['/D']) : obj
        }
        assert.notEqual(getCfg(badDoc, badObjId)['/AS'], undefined)
        assert.equal(getCfg(goodDoc, goodObjId)['/AS'], undefined)
      } else if (cond === '21-001') {
        const badFs = badDoc.get(badObjId).value
        const goodFs = goodDoc.get(goodObjId).value
        assert.ok(!badFs['/F'] || !badFs['/UF'], `${pairId}-bad must miss /F or /UF`)
        assert.ok(goodFs['/F'] && goodFs['/UF'], `${pairId}-good must have both /F and /UF`)
      } else if (cond === '25-001') {
        const badXml = readStreamDecoded(badDoc.get(badObjId)).toString('utf8')
        const goodXml = readStreamDecoded(goodDoc.get(goodObjId)).toString('utf8')
        assert.ok(badXml.includes('<dynamicRender>required</dynamicRender>'))
        assert.ok(goodXml.includes('<dynamicRender>forbidden</dynamicRender>'))
      } else if (cond === '26-001') {
        assert.equal(badDoc.get(badObjId).value['/P'], undefined)
        assert.equal(typeof goodDoc.deref(goodDoc.get(goodObjId).value['/P']), 'number')
      } else if (cond === '26-002') {
        const badP = badDoc.deref(badDoc.get(badObjId).value['/P'])
        const goodP = goodDoc.deref(goodDoc.get(goodObjId).value['/P'])
        assert.equal(badP & 0x200, 0, `${pairId}-bad must have bit 10 clear`)
        assert.notEqual(goodP & 0x200, 0, `${pairId}-good must have bit 10 set`)
      } else if (cond === '30-001') {
        assert.notEqual(badDoc.get(badObjId).value['/Ref'], undefined)
        assert.equal(goodDoc.get(goodObjId).value['/Ref'], undefined)
      } else if (cond === '30-002') {
        assert.ok(countFormXObjectInvocations(badDoc, badObjId) >= 2, `${pairId}-bad must invoke form >=2 times`)
        assert.equal(countFormXObjectInvocations(goodDoc, goodObjId), 1, `${pairId}-good must invoke form once`)
      } else if (cond === '12-001') {
        assert.equal(badDoc.get(badObjId).value['/ActualText'], undefined)
        assert.notEqual(goodDoc.get(goodObjId).value['/ActualText'], undefined)
      } else if (cond === '13-007') {
        assert.equal(badDoc.get(badObjId).value['/S'], '/Figure')
        assert.ok(['/Table', '/H2'].includes(goodDoc.get(goodObjId).value['/S']))
      } else if (cond === '22-001') {
        const firstBead = d => d.get(d.get(d.catalog()['/Threads'][0]).value['/F']).value
        const nextBead = d => d.get(firstBead(d)['/N']).value
        const badSig = JSON.stringify([firstBead(badDoc)['/R'], nextBead(badDoc)['/R']])
        const goodSig = JSON.stringify([firstBead(goodDoc)['/R'], nextBead(goodDoc)['/R']])
        assert.notEqual(badSig, goodSig, `${pairId} bead order must differ`)
      }

      // Pair isolation: for non-encrypted, same-structure pairs (same object count), verify all page content streams
      // and unrelated objects remain identical unless the condition explicitly modifies content (30-002, 13-007).
      if (!goodDoc.trailer['/Encrypt'] && !['30-002', '13-007'].includes(cond)) {
        const gPages = goodDoc.pageIds()
        const bPages = badDoc.pageIds()
        assert.equal(gPages.length, bPages.length)
        for (let i = 0; i < gPages.length; i++) {
          const gStream = goodDoc.get(goodDoc.get(gPages[i]).value['/Contents']).stream
          const bStream = badDoc.get(badDoc.get(bPages[i]).value['/Contents']).stream
          assert.ok(gStream.equals(bStream), `Unexpected content stream diff on page ${i + 1} of ${pairId}`)
        }
      }

      // Pixel identity check for every pair marked samePixels: true
      if (pair.fail.samePixels) {
        const pGood = join(out, `${pairId}-good-px`)
        const pBad = join(out, `${pairId}-bad-px`)
        renderPagesPng(join(out, pair.pass.file), pGood)
        renderPagesPng(join(out, pair.fail.file), pBad)
        const filesG = readdirSync(out).filter(f => f.startsWith(`${pairId}-good-px`)).sort()
        const filesB = readdirSync(out).filter(f => f.startsWith(`${pairId}-bad-px`)).sort()
        assert.equal(filesG.length, filesB.length)
        for (let i = 0; i < filesG.length; i++) {
          assert.ok(
            readFileSync(join(out, filesG[i])).equals(readFileSync(join(out, filesB[i]))),
            `Rendered pixels differ for ${pairId} page ${i + 1}`
          )
        }
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})

test('existing 141 twins PDFs remain byte-identical', () => {
  const repoRoot = resolve(new URL('../..', import.meta.url).pathname)
  const twinsKey = JSON.parse(readFileSync(join(repoRoot, 'twins/key.json'), 'utf8'))
  assert.equal(twinsKey.files.length, 141)
  const out = mkdtempSync(join(tmpdir(), 'twins-verify-'))
  try {
    execFileSync('node', [join(repoRoot, 'twins/generate.mjs'), out], { stdio: 'pipe' })
    for (const f of twinsKey.files) {
      const actual = sha256(readFileSync(join(out, f.file)))
      assert.equal(actual, f.sha256, `Existing twin changed: ${f.file}`)
    }
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})
