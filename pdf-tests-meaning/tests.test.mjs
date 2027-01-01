import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { build as buildTwins } from '../twins/generate.mjs'
import { buildAll } from './generate.mjs'
import { decodePdfString, isRef, parsePDF, parseXmpInfo, refId } from './parser.mjs'

const sha256 = b => createHash('sha256').update(b).digest('hex')

const ALL_24_CONDITIONS = [
  '06-001', '06-002', '06-003',
  '07-001', '07-002',
  '11-001', '11-002', '11-003', '11-004', '11-005', '11-006',
  '13-004', '17-002',
  '14-002', '14-003', '14-004', '14-005', '14-006', '14-007',
  '15-003', '15-005',
  '16-001', '16-002',
  '18-002',
]

function getRoleMap(parsed) {
  const catalog = parsed.deref(parsed.trailer['/Root']).value
  const root = parsed.deref(catalog['/StructTreeRoot']).value
  const rm = root['/RoleMap'] ? parsed.resolve(root['/RoleMap']) : {}
  return Object.fromEntries(Object.entries(rm).map(([k, v]) => [k.slice(1), v.slice(1)]))
}

function getClassMap(parsed) {
  const catalog = parsed.deref(parsed.trailer['/Root']).value
  const root = parsed.deref(catalog['/StructTreeRoot']).value
  return root['/ClassMap'] ? parsed.resolve(root['/ClassMap']) : {}
}

function resolveRole(role, roleMap) {
  let cur = role
  const seen = new Set()
  while (roleMap[cur] && !seen.has(cur)) {
    seen.add(cur)
    cur = roleMap[cur]
  }
  return cur
}

function collectStructElems(parsed) {
  const catalog = parsed.deref(parsed.trailer['/Root']).value
  const root = parsed.deref(catalog['/StructTreeRoot']).value
  const elems = []
  function walk(nodeRef, parentObjId, inheritedLang) {
    const id = refId(nodeRef)
    const dict = parsed.objects[id].value
    if (dict['/Type'] !== '/StructElem') return
    let lang = inheritedLang
    if ('/Lang' in dict) {
      lang = decodePdfString(parsed.resolve(dict['/Lang']))
    }
    elems.push({ id, dict, parentObjId, effectiveLang: lang })
    const kids = Array.isArray(dict['/K']) ? dict['/K'] : (dict['/K'] !== undefined ? [dict['/K']] : [])
    for (const k of kids) {
      if (isRef(k)) walk(k, id, lang)
    }
  }
  const catLang = '/Lang' in catalog ? decodePdfString(parsed.resolve(catalog['/Lang'])) : null
  const rootKids = Array.isArray(root['/K']) ? root['/K'] : [root['/K']]
  for (const k of rootKids) {
    if (isRef(k)) walk(k, refId(catalog['/StructTreeRoot']), catLang)
  }
  return elems
}

function getAttrsForElem(parsed, dict, classMap) {
  const out = []
  if (dict['/C']) {
    const cs = Array.isArray(dict['/C']) ? dict['/C'] : [dict['/C']]
    for (const c of cs) {
      const entry = classMap[c]
      if (Array.isArray(entry)) out.push(...entry)
      else if (entry) out.push(entry)
    }
  }
  if (dict['/A']) {
    const a = parsed.resolve(dict['/A'])
    if (Array.isArray(a)) out.push(...a.map(x => parsed.resolve(x)))
    else out.push(a)
  }
  return out
}

function getIdSet(parsed) {
  const catalog = parsed.deref(parsed.trailer['/Root']).value
  const root = parsed.deref(catalog['/StructTreeRoot']).value
  if (!root['/IDTree']) return new Set()
  const tree = parsed.deref(root['/IDTree']).value
  const names = tree['/Names'] ?? []
  const ids = new Set()
  for (let i = 0; i < names.length; i += 2) {
    ids.add(decodePdfString(names[i]))
  }
  return ids
}

function parseArtifacts(streamBuf) {
  const s = streamBuf.toString('latin1')
  const arts = []
  for (const m of s.matchAll(/\/Artifact\s+(?:(<<[^>]+>>)\s+BDC|BMC)/g)) {
    const props = m[1] || ''
    const typeM = props.match(/\/Type\s+\/(\w+)/)
    const subM = props.match(/\/Subtype\s+\/(\w+)/)
    arts.push({ type: typeM ? typeM[1] : null, subtype: subM ? subM[1] : null })
  }
  return arts
}

function checkConditionDefect(parsed, entry) {
  const catalogId = refId(parsed.trailer['/Root'])
  const catalog = parsed.objects[catalogId].value
  const roleMap = getRoleMap(parsed)
  const classMap = getClassMap(parsed)
  const elems = collectStructElems(parsed)
  const cond = entry.condition

  if (cond === '06-001') {
    assert.equal(entry.where.object, catalogId)
    return !('/Metadata' in catalog)
  }
  if (cond === '06-002') {
    const metaId = refId(catalog['/Metadata'])
    assert.equal(entry.where.object, metaId)
    const info = parseXmpInfo(parsed.objects[metaId].stream.toString('utf8'))
    return info.pdfuaPart !== '1'
  }
  if (cond === '06-003') {
    const metaId = refId(catalog['/Metadata'])
    assert.equal(entry.where.object, metaId)
    const info = parseXmpInfo(parsed.objects[metaId].stream.toString('utf8'))
    return info.titles.filter(t => t.text.length > 0).length === 0
  }
  if (cond === '07-001') {
    if (!('/ViewerPreferences' in catalog)) return true
    const vp = parsed.resolve(catalog['/ViewerPreferences'])
    return !('/DisplayDocTitle' in vp)
  }
  if (cond === '07-002') {
    const vp = parsed.resolve(catalog['/ViewerPreferences'])
    const val = parsed.resolve(vp['/DisplayDocTitle'])
    return val === false
  }
  if (cond === '11-001') {
    const target = elems.find(e => e.id === entry.where.object)
    if (entry.control) {
      // Check all text-bearing leaf elements have non-empty effective language
      return elems.some(e => {
        const k = e.dict['/K']
        const hasText = typeof k === 'number' || (Array.isArray(k) && k.some(x => typeof x === 'number' || (typeof x === 'object' && x['/Type'] === '/MCR')))
        return hasText && (!e.effectiveLang || e.effectiveLang.length === 0)
      })
    }
    assert.ok(target, 'Missing target element for 11-001 in ' + entry.id)
    return !target.effectiveLang || target.effectiveLang.length === 0
  }
  if (cond === '11-002') {
    const target = elems.find(e => e.id === entry.where.object)
    assert.ok(target, 'Missing target element for 11-002')
    assert.ok('/Alt' in target.dict || '/ActualText' in target.dict || '/E' in target.dict)
    return !target.effectiveLang || target.effectiveLang.length === 0
  }
  if (cond === '11-003') {
    if (!('/Outlines' in catalog)) return false
    const catLang = '/Lang' in catalog ? decodePdfString(parsed.resolve(catalog['/Lang'])) : null
    return !catLang || catLang.length === 0
  }
  if (cond === '11-004') {
    const target = elems.find(e => e.id === entry.where.object)
    if (!target) return false
    return !target.effectiveLang || target.effectiveLang.length === 0
  }
  if (cond === '11-005') {
    const target = elems.find(e => e.id === entry.where.object)
    if (!target) return false
    return !target.effectiveLang || target.effectiveLang.length === 0
  }
  if (cond === '11-006') {
    const catLang = '/Lang' in catalog ? decodePdfString(parsed.resolve(catalog['/Lang'])) : null
    const metaId = refId(catalog['/Metadata'])
    const info = parseXmpInfo(parsed.objects[metaId].stream.toString('utf8'))
    const hasExplicitXmpLang = info.titles.some(t => t.lang && t.lang !== 'x-default')
    return (!catLang || catLang.length === 0) && !hasExplicitXmpLang
  }
  if (cond === '13-004') {
    const figs = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'Figure')
    return figs.some(f => {
      const alt = '/Alt' in f.dict ? decodePdfString(f.dict['/Alt']) : ''
      const act = '/ActualText' in f.dict ? decodePdfString(f.dict['/ActualText']) : ''
      return alt.length === 0 && act.length === 0
    })
  }
  if (cond === '17-002') {
    const forms = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'Formula')
    return forms.some(f => {
      const alt = '/Alt' in f.dict ? decodePdfString(f.dict['/Alt']) : ''
      return alt.length === 0
    })
  }
  if (cond === '14-002') {
    const numbered = elems
      .map(e => resolveRole(e.dict['/S'].slice(1), roleMap))
      .filter(r => /^H[1-9]\d*$/.test(r))
    if (numbered.length === 0) return false
    return numbered[0] !== 'H1'
  }
  if (cond === '14-003') {
    const levels = elems
      .map(e => resolveRole(e.dict['/S'].slice(1), roleMap))
      .filter(r => /^H[1-9]\d*$/.test(r))
      .map(r => Number(r.slice(1)))
    for (let i = 1; i < levels.length; i++) {
      if (levels[i] > levels[i - 1] + 1) return true
    }
    return false
  }
  if (cond === '14-004') {
    // Check custom heading tags with non-Arabic numerals map to Arabic-numeral heading types
    const customRoman = elems.filter(e => /^H(I|II|III|IV|V|VI)$|^Heading_(I|II|III|IV)$/.test(e.dict['/S'].slice(1)))
    return customRoman.some(e => !/^H[1-9]\d*$/.test(resolveRole(e.dict['/S'].slice(1), roleMap)))
  }
  if (cond === '14-005') {
    const target = elems.find(e => e.id === entry.where.object)
    assert.ok(target, 'Missing 7th-level heading target')
    return target.dict['/S'] !== '/H7'
  }
  if (cond === '14-006') {
    const byParent = new Map()
    for (const e of elems) {
      if (resolveRole(e.dict['/S'].slice(1), roleMap) === 'H') {
        byParent.set(e.parentObjId, (byParent.get(e.parentObjId) ?? 0) + 1)
      }
    }
    return [...byParent.values()].some(c => c > 1)
  }
  if (cond === '14-007') {
    const roles = elems.map(e => resolveRole(e.dict['/S'].slice(1), roleMap))
    const hasH = roles.includes('H')
    const hasHn = roles.some(r => /^H[1-9]\d*$/.test(r))
    return hasH && hasHn
  }
  if (cond === '15-003') {
    const ths = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'TH')
    const tds = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'TD')
    const usesHeadersId = tds.some(td => getAttrsForElem(parsed, td.dict, classMap).some(a => a['/O'] === '/Table' && Array.isArray(a['/Headers']) && a['/Headers'].length > 0))
    if (usesHeadersId) return false
    return ths.some(th => !getAttrsForElem(parsed, th.dict, classMap).some(a => a['/O'] === '/Table' && a['/Scope']))
  }
  if (cond === '15-005') {
    const ids = getIdSet(parsed)
    const target = elems.find(e => e.id === entry.where.object)
    assert.ok(target, 'Missing target TD for 15-005')
    const tableAttrs = getAttrsForElem(parsed, target.dict, classMap).filter(a => a['/O'] === '/Table')
    const headersAttr = tableAttrs.find(a => Array.isArray(a['/Headers']))
    if (!headersAttr) return true // multi-level ColSpan table missing /Headers
    const refs = headersAttr['/Headers'].map(decodePdfString)
    return refs.some(id => !ids.has(id))
  }
  if (cond === '16-001') {
    const target = elems.find(e => e.id === entry.where.object)
    if (entry.control) {
      const lists = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'L')
      return lists.some(l => !getAttrsForElem(parsed, l.dict, classMap).some(a => a['/O'] === '/List' && a['/ListNumbering']))
    }
    assert.ok(target, 'Missing target L for 16-001')
    return !getAttrsForElem(parsed, target.dict, classMap).some(a => a['/O'] === '/List' && a['/ListNumbering'])
  }
  if (cond === '16-002') {
    const validOrdered = new Set(['/Decimal', '/UpperRoman', '/LowerRoman', '/UpperAlpha', '/LowerAlpha'])
    const lists = elems.filter(e => resolveRole(e.dict['/S'].slice(1), roleMap) === 'L')
    return lists.some(l => {
      const attr = getAttrsForElem(parsed, l.dict, classMap).find(a => a['/O'] === '/List' && a['/ListNumbering'])
      return !attr || !validOrdered.has(attr['/ListNumbering'])
    })
  }
  if (cond === '18-002') {
    const obj = parsed.objects[entry.where.object]
    assert.ok(obj?.stream, 'Expected content stream at where.object for 18-002')
    const arts = parseArtifacts(obj.stream).filter(a => a.type === 'Pagination')
    return arts.some(a => !a.subtype)
  }

  throw Error('No verifier implemented for condition ' + cond)
}

test('two runs produce byte-identical PDFs and identical SHA-256 values, and 141 existing twins are unchanged', () => {
  const d1 = mkdtempSync(join(tmpdir(), 'ptm-a-'))
  const d2 = mkdtempSync(join(tmpdir(), 'ptm-b-'))
  const dTwins = mkdtempSync(join(tmpdir(), 'ptm-twins-'))
  try {
    const e1 = buildAll(d1)
    const e2 = buildAll(d2)
    assert.equal(e1.length, e2.length)
    assert.equal(readFileSync(join(d1, 'key.json'), 'utf8'), readFileSync(join(d2, 'key.json'), 'utf8'))
    for (const item of e1) {
      const b1 = readFileSync(join(d1, item.file))
      const b2 = readFileSync(join(d2, item.file))
      assert.deepEqual(b1, b2, 'Non-deterministic bytes for ' + item.file)
      assert.equal(sha256(b1), item.sha256)
    }

    // Confirm all 141 existing PDFs from ../twins/ remain byte-identical to ../twins/key.json
    const twinsKey = JSON.parse(readFileSync(resolve(import.meta.dirname, '../twins/key.json'), 'utf8'))
    const generatedTwins = buildTwins(dTwins)
    assert.equal(generatedTwins.length, 141)
    assert.equal(twinsKey.files.length, 141)
    for (let i = 0; i < 141; i++) {
      assert.equal(generatedTwins[i].sha256, twinsKey.files[i].sha256, 'Existing twin changed: ' + twinsKey.files[i].file)
    }
  } finally {
    rmSync(d1, { recursive: true, force: true })
    rmSync(d2, { recursive: true, force: true })
    rmSync(dTwins, { recursive: true, force: true })
  }
})

test('all 24 conditions covered with >=2 pass, >=2 fail, >=8 hard controls, inapplicable boundaries, strict parse, qpdf, and pixel identity', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptm-full-'))
  try {
    const entries = buildAll(dir)

    // Coverage checks
    for (const cond of ALL_24_CONDITIONS) {
      const condEntries = entries.filter(e => e.condition === cond)
      const passes = condEntries.filter(e => e.expected === 'pass')
      const fails = condEntries.filter(e => e.expected === 'fail')
      assert.ok(passes.length >= 2, `Condition ${cond} has fewer than 2 pass files (${passes.length})`)
      assert.ok(fails.length >= 2, `Condition ${cond} has fewer than 2 fail files (${fails.length})`)
      // Ensure distinct mechanisms for the two fail files
      const mechs = new Set(fails.map(f => f.mechanism))
      assert.ok(mechs.size >= 2, `Condition ${cond} fails must have distinct mechanisms`)
    }
    const controls = entries.filter(e => e.control)
    assert.ok(controls.length >= 8, `Expected at least 8 hard controls, got ${controls.length}`)
    const inapplicables = entries.filter(e => e.expected === 'inapplicable')
    assert.ok(inapplicables.length >= 8, `Expected boundary inapplicable cases, got ${inapplicables.length}`)

    const requiredKeys = [
      'id', 'file', 'predictionId', 'condition', 'expected', 'control', 'pairId',
      'mechanism', 'where', 'why', 'readerImpact', 'samePixels', 'alsoTriggers',
      'ambiguous', 'ambiguityReason', 'repair', 'sha256',
    ]

    for (const entry of entries) {
      for (const k of requiredKeys) assert.ok(k in entry, `Missing key ${k} in ${entry.id}`)
      assert.ok(['pass', 'fail', 'inapplicable'].includes(entry.expected))
      assert.ok(['metadata', 'structure', 'content', 'font', 'source-only'].includes(entry.repair))
      assert.ok(typeof entry.where?.object === 'number' && typeof entry.where?.path === 'string')

      const buf = readFileSync(join(dir, entry.file))
      const parsed = parsePDF(buf)

      // Guard against earlier builder mistakes
      for (let i = 1; i < parsed.objects.length; i++) {
        const v = parsed.objects[i].value
        if (v && typeof v === 'object' && v['/CIDSystemInfo']) {
          const csi = parsed.resolve(v['/CIDSystemInfo'])
          assert.ok(typeof csi['/Registry'] === 'string' && !csi['/Registry'].startsWith('/'))
          assert.ok(typeof csi['/Ordering'] === 'string' && !csi['/Ordering'].startsWith('/'))
        }
        if (v && typeof v === 'object' && v['/Type'] === '/Page' && v['/Annots']) {
          assert.equal(v['/Tabs'], '/S', 'Page with annotations must have /Tabs /S in ' + entry.id)
        }
        if (v && typeof v === 'object' && v['/Subtype'] === '/Widget') {
          // Verify widget sits directly in its own Form element
          const elems = collectStructElems(parsed)
          const owner = elems.find(e => {
            const kids = Array.isArray(e.dict['/K']) ? e.dict['/K'] : [e.dict['/K']]
            return kids.some(k => k && typeof k === 'object' && k['/Type'] === '/OBJR' && refId(k['/Obj']) === i)
          })
          assert.ok(owner && owner.dict['/S'] === '/Form', 'Widget must sit directly in Form element in ' + entry.id)
        }
      }

      // Check metadata does not leak expected answer
      const catalog = parsed.deref(parsed.trailer['/Root']).value
      if (catalog['/Metadata']) {
        const xmp = parsed.deref(catalog['/Metadata']).stream.toString('utf8')
        assert.doesNotMatch(xmp, /\b(pass|fail|good|bad|defective|inapplicable)\b/i, 'XMP leaks answer in ' + entry.id)
      }
      if (parsed.trailer['/Info']) {
        const info = parsed.deref(parsed.trailer['/Info']).value
        if (info['/Title']) {
          const title = decodePdfString(info['/Title'])
          assert.doesNotMatch(title, /\b(pass|fail|good|bad|defective|inapplicable)\b/i, 'Info /Title leaks answer in ' + entry.id)
        }
      }

      // Check planted defect
      if (entry.expected !== 'inapplicable') {
        const hasDefect = checkConditionDefect(parsed, entry)
        assert.equal(hasDefect, entry.expected === 'fail', `Defect check mismatch for ${entry.id} (${entry.condition})`)
      }

      // Strict PDF reader check via qpdf without repair
      execFileSync('qpdf', ['--check', join(dir, entry.file)], { stdio: 'pipe' })
    }

    // Pair checks: content, canonical object diff & pixel identity
    const pairs = new Map()
    for (const e of entries) {
      if (!e.pairId) continue
      if (!pairs.has(e.pairId)) pairs.set(e.pairId, {})
      pairs.get(e.pairId)[e.expected] = e
    }
    for (const [pairId, pair] of pairs) {
      assert.ok(pair.pass && pair.fail, 'Incomplete pair: ' + pairId)
      const pPass = parsePDF(readFileSync(join(dir, pair.pass.file)))
      const pFail = parsePDF(readFileSync(join(dir, pair.fail.file)))
      const catPass = pPass.deref(pPass.trailer['/Root']).value
      const catFail = pFail.deref(pFail.trailer['/Root']).value
      const pagesPass = pPass.deref(catPass['/Pages']).value['/Kids']
      const pagesFail = pFail.deref(catFail['/Pages']).value['/Kids']
      assert.equal(pagesPass.length, pagesFail.length, 'Page count differs for ' + pairId)

      // 1. Page content streams must be identical except for 18-002 (artifact subtype)
      for (let i = 0; i < pagesPass.length; i++) {
        const sPass = pPass.deref(pPass.deref(pagesPass[i]).value['/Contents']).stream.toString('latin1')
        const sFail = pFail.deref(pFail.deref(pagesFail[i]).value['/Contents']).stream.toString('latin1')
        if (pair.fail.condition === '18-002') {
          const stripArt = s => s.replace(/\/Artifact << [^>]+ >> BDC/g, '/Artifact BDC')
          assert.equal(stripArt(sPass), stripArt(sFail), 'Non-artifact drawing changed in ' + pairId)
        } else {
          assert.equal(sPass, sFail, 'Page content stream unexpectedly changed in ' + pairId)
        }
      }

      // 2. Catalog-level fields must match unless where.path targets them
      const wp = pair.fail.where.path
      if (!wp.startsWith('Catalog/Metadata')) {
        assert.equal(
          pPass.deref(catPass['/Metadata']).stream.toString('utf8'),
          pFail.deref(catFail['/Metadata']).stream.toString('utf8'),
          'Unexpected XMP diff in ' + pairId,
        )
      }
      if (!wp.startsWith('Catalog/ViewerPreferences')) {
        assert.deepEqual(
          pPass.resolve(catPass['/ViewerPreferences']),
          pFail.resolve(catFail['/ViewerPreferences']),
          'Unexpected ViewerPreferences diff in ' + pairId,
        )
      }
      if (wp !== 'Catalog/Lang') {
        assert.equal(
          '/Lang' in catPass ? decodePdfString(pPass.resolve(catPass['/Lang'])) : null,
          '/Lang' in catFail ? decodePdfString(pFail.resolve(catFail['/Lang'])) : null,
          'Unexpected Catalog /Lang diff in ' + pairId,
        )
      }

      // 3. Structure element diff check (skipping only 14-006 Sect-wrapper & 15-005 table-wide Headers/ID)
      if (!['14-006', '15-005'].includes(pair.fail.condition)) {
        const ePass = collectStructElems(pPass)
        const eFail = collectStructElems(pFail)
        assert.equal(ePass.length, eFail.length, 'StructElem count differs in ' + pairId)
        const diffElems = []
        for (let i = 0; i < ePass.length; i++) {
          const norm = (parsed, d) => ({
            S: d['/S'],
            Alt: d['/Alt'] ?? null,
            ActualText: d['/ActualText'] ?? null,
            E: d['/E'] ?? null,
            Lang: '/Lang' in d ? decodePdfString(parsed.resolve(d['/Lang'])) : null,
            A: '/A' in d ? parsed.resolve(d['/A']) : null,
            C: d['/C'] ?? null,
          })
          const nPass = JSON.stringify(norm(pPass, ePass[i].dict))
          const nFail = JSON.stringify(norm(pFail, eFail[i].dict))
          if (nPass !== nFail) diffElems.push(eFail[i].id)
        }
        if (wp.startsWith('StructTreeRoot/K')) {
          assert.deepEqual(diffElems, [pair.fail.where.object], `Expected single struct-elem delta at ${pair.fail.where.object} in ${pairId}, got ${JSON.stringify(diffElems)}`)
        } else {
          assert.deepEqual(diffElems, [], `Unexpected struct-elem delta in ${pairId}: ${JSON.stringify(diffElems)}`)
        }
      }

      // 4. Pixel-identical renders when samePixels is true
      if (pair.pass.samePixels) {
        const rPass = join(dir, pairId + '-pass-img')
        const rFail = join(dir, pairId + '-fail-img')
        execFileSync('pdftoppm', ['-png', '-r', '100', join(dir, pair.pass.file), rPass])
        execFileSync('pdftoppm', ['-png', '-r', '100', join(dir, pair.fail.file), rFail])
        for (let p = 1; p <= pagesPass.length; p++) {
          assert.deepEqual(
            readFileSync(`${rPass}-${p}.png`),
            readFileSync(`${rFail}-${p}.png`),
            `Rendered pixels differ on page ${p} for ${pairId}`,
          )
        }
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
