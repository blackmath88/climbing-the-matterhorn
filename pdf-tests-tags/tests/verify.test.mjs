import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { build as buildTwins } from '../../twins/generate.mjs'
import { build } from '../generate.mjs'

const STANDARD_TYPES = new Set([
  'Document', 'Part', 'Art', 'Sect', 'Div', 'BlockQuote', 'Caption', 'TOC', 'TOCI', 'Index',
  'NonStruct', 'Private', 'P', 'H', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'L', 'LI', 'Lbl', 'LBody',
  'Table', 'TR', 'TH', 'TD', 'THead', 'TBody', 'TFoot', 'Span', 'Quote', 'Note', 'Reference',
  'BibEntry', 'Code', 'Link', 'Annot', 'Ruby', 'Warichu', 'RB', 'RT', 'RP', 'WT', 'WP',
  'Figure', 'Formula', 'Form',
])

const PAINT_OPS = new Set(['Tj', 'TJ', "'", '"', 'S', 's', 'f', 'F', 'f*', 'B', 'B*', 'b', 'b*', 'sh'])

const refPattern = /^([1-9]\d*) 0 R$/
const isRef = v => typeof v === 'string' && refPattern.test(v)
const refId = v => {
  assert.ok(isRef(v), 'Expected indirect ref: ' + JSON.stringify(v))
  return Number(v.match(refPattern)[1])
}

// Strict PDF 1.7 parser supporting nested/escaped literal strings (needed for JS actions) and binary streams
function tokenize(s) {
  const tokens = []
  let i = 0
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue }
    if (s[i] === '<' && s[i + 1] === '<') { tokens.push('<<'); i += 2; continue }
    if (s[i] === '>' && s[i + 1] === '>') { tokens.push('>>'); i += 2; continue }
    if (s[i] === '[' || s[i] === ']') { tokens.push(s[i++]); continue }
    if (s[i] === '<') {
      const end = s.indexOf('>', i + 1)
      assert.ok(end !== -1, 'Unterminated hex string')
      tokens.push(s.slice(i, end + 1))
      i = end + 1
      continue
    }
    if (s[i] === '(') {
      let depth = 1, j = i + 1
      while (j < s.length && depth > 0) {
        if (s[j] === '\\') { j += 2; continue }
        if (s[j] === '(') depth++
        else if (s[j] === ')') depth--
        j++
      }
      assert.equal(depth, 0, 'Unterminated literal string')
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    let j = i + 1
    while (j < s.length && !/[\s<>()\[\]\/]/.test(s[j])) j++
    tokens.push(s.slice(i, j))
    i = j
  }
  return tokens
}

function parseValue(bytes) {
  const tokens = tokenize(bytes.toString('latin1'))
  let j = 0
  const read = () => {
    assert.ok(j < tokens.length, 'Unexpected end of PDF object')
    const t = tokens[j++]
    if (t === '<<') {
      const dict = {}
      while (tokens[j] !== '>>') {
        const k = tokens[j++]
        assert.ok(k?.startsWith('/') && !(k in dict), 'Invalid or duplicate dict key: ' + k)
        dict[k] = read()
      }
      j++
      return dict
    }
    if (t === '[') {
      const a = []
      while (tokens[j] !== ']') a.push(read())
      j++
      return a
    }
    if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if (tokens[j] === '0' && tokens[j + 1] === 'R') {
        j += 2
        return `${t} 0 R`
      }
      return Number(t)
    }
    if (t === 'true') return true
    if (t === 'false') return false
    if (t === 'null') return null
    assert.match(t, /^(\/|<|\()/, 'Unexpected PDF token: ' + t)
    return t
  }
  const out = read()
  assert.equal(j, tokens.length, 'Extra tokens in PDF object')
  return out
}

function parsePDF(buf) {
  assert.equal(buf.subarray(0, 8).toString('ascii'), '%PDF-1.7')
  const tail = buf.toString('latin1', Math.max(0, buf.length - 100))
  const m = tail.match(/\nstartxref\n(\d+)\n%%EOF\n$/)
  assert.ok(m, 'Missing startxref/EOF')
  const xref = Number(m[1])
  const section = buf.toString('latin1', xref).match(/^xref\n0 (\d+)\n([\s\S]+?)trailer\n([\s\S]+?)\nstartxref\n/)
  assert.ok(section, 'Broken xref')
  const count = Number(section[1])
  const entries = section[2].split('\n').slice(0, -1)
  assert.equal(entries.length, count)
  const offsets = entries.slice(1).map(l => {
    assert.match(l, /^\d{10} 00000 n $/)
    return Number(l.slice(0, 10))
  })
  const objects = [null]
  for (const [i, offset] of offsets.entries()) {
    const id = i + 1
    const end = offsets[i + 1] ?? xref
    const header = `${id} 0 obj\n`, ending = '\nendobj\n'
    assert.equal(buf.toString('latin1', offset, offset + header.length), header)
    assert.equal(buf.toString('latin1', end - ending.length, end), ending)
    const content = buf.subarray(offset + header.length, end - ending.length)
    const stream = content.indexOf('\nstream\n')
    if (stream === -1) {
      objects.push({ value: parseValue(content) })
    } else {
      const dict = parseValue(content.subarray(0, stream))
      const limit = stream + 8 + dict['/Length']
      assert.equal(content.toString('latin1', limit), '\nendstream')
      objects.push({ value: dict, stream: content.subarray(stream + 8, limit) })
    }
  }
  const trailer = parseValue(Buffer.from(section[3], 'latin1'))
  const deref = r => (isRef(r) ? objects[refId(r)] : { value: r })
  return { objects, trailer, deref }
}

function analyzeContentStream(streamBuf, resources, pdf, stack = [], visited = new Set()) {
  const findings = {
    artifactInTagged: [],
    taggedInArtifact: [],
    unmarkedPaint: [],
    hasArtifact: false,
    hasTagged: false,
    hasPaint: false,
    invisibleTextLines: [],
  }
  const lines = streamBuf.toString('latin1').split('\n').map(l => l.trim()).filter(Boolean)
  const localStack = [...stack]
  for (const line of lines) {
    const bdcMatch = line.match(/^\/([^\s<]+)\s+(<<.*>>|\/[^\s]+)\s+BDC$/)
    const bmcMatch = line.match(/^\/([^\s<]+)\s+BMC$/)
    if (bdcMatch || bmcMatch) {
      const tag = (bdcMatch || bmcMatch)[1]
      const props = bdcMatch ? bdcMatch[2] : ''
      const hasMcid = /\/MCID\s+\d+/.test(props)
      const isArtifact = tag === 'Artifact'
      if (isArtifact) {
        findings.hasArtifact = true
        if (localStack.some(e => e.hasMcid)) findings.artifactInTagged.push({ line })
      }
      if (hasMcid) {
        findings.hasTagged = true
        if (localStack.some(e => e.isArtifact)) findings.taggedInArtifact.push({ line })
      }
      localStack.push({ tag, hasMcid, isArtifact })
      continue
    }
    if (line === 'EMC') {
      assert.ok(localStack.length > stack.length, 'Unbalanced EMC')
      localStack.pop()
      continue
    }
    const doMatch = line.match(/^\/([^\s]+)\s+Do$/)
    if (doMatch && resources?.['/XObject']) {
      const xobjs = pdf.deref(resources['/XObject']).value
      const xRef = xobjs['/' + doMatch[1]]
      if (xRef) {
        const xId = refId(xRef)
        const xObj = pdf.deref(xRef)
        if (xObj.value['/Subtype'] === '/Form' && !visited.has(xId)) {
          visited.add(xId)
          const sub = analyzeContentStream(xObj.stream, xObj.value['/Resources'] ?? resources, pdf, localStack, visited)
          findings.artifactInTagged.push(...sub.artifactInTagged)
          findings.taggedInArtifact.push(...sub.taggedInArtifact)
          findings.unmarkedPaint.push(...sub.unmarkedPaint)
          findings.hasArtifact ||= sub.hasArtifact
          findings.hasTagged ||= sub.hasTagged
          findings.hasPaint ||= sub.hasPaint
        } else if (xObj.value['/Subtype'] === '/Image') {
          findings.hasPaint = true
          if (!localStack.some(e => e.hasMcid || e.isArtifact)) findings.unmarkedPaint.push({ line })
        }
      }
      continue
    }
    if (line.includes(' 3 Tr')) {
      findings.invisibleTextLines.push({
        line,
        inArtifact: localStack.some(e => e.isArtifact),
        inTagged: localStack.some(e => e.hasMcid),
      })
    }
    const tokens = line.replace(/<[^>]*>/g, ' HEX ').replace(/\([^)]*\)/g, ' STR ').split(/\s+/)
    if (tokens.some(t => PAINT_OPS.has(t))) {
      findings.hasPaint = true
      if (!localStack.some(e => e.hasMcid || e.isArtifact)) findings.unmarkedPaint.push({ line })
    }
  }
  assert.equal(localStack.length, stack.length, 'Unclosed BMC/BDC')
  return findings
}

function analyzePdfContent(pdf) {
  const catalog = pdf.deref(pdf.trailer['/Root']).value
  const pages = pdf.deref(catalog['/Pages']).value['/Kids']
  const agg = {
    artifactInTagged: [],
    taggedInArtifact: [],
    unmarkedPaint: [],
    hasArtifact: false,
    hasTagged: false,
    hasPaint: false,
    invisibleTextLines: [],
  }
  for (const pRef of pages) {
    const page = pdf.deref(pRef).value
    const contents = pdf.deref(page['/Contents'])
    const res = pdf.deref(page['/Resources']).value
    const f = analyzeContentStream(contents.stream, res, pdf)
    agg.artifactInTagged.push(...f.artifactInTagged)
    agg.taggedInArtifact.push(...f.taggedInArtifact)
    agg.unmarkedPaint.push(...f.unmarkedPaint)
    agg.hasArtifact ||= f.hasArtifact
    agg.hasTagged ||= f.hasTagged
    agg.hasPaint ||= f.hasPaint
    agg.invisibleTextLines.push(...f.invisibleTextLines)
  }
  return agg
}

function inspectRoleMap(pdf) {
  const catalog = pdf.deref(pdf.trailer['/Root']).value
  if (!catalog['/StructTreeRoot']) return { roleMap: {}, usedRoles: new Set() }
  const root = pdf.deref(catalog['/StructTreeRoot']).value
  const rmRaw = root['/RoleMap'] ? pdf.deref(root['/RoleMap']).value : {}
  const roleMap = Object.fromEntries(
    Object.entries(rmRaw).map(([k, v]) => [k.slice(1), String(v).slice(1)]),
  )
  const usedRoles = new Set()
  const walk = nodeRef => {
    if (!isRef(nodeRef)) return
    const o = pdf.deref(nodeRef).value
    if (o && typeof o === 'object' && o['/Type'] === '/StructElem') {
      usedRoles.add(o['/S'].slice(1))
      const kids = Array.isArray(o['/K']) ? o['/K'] : [o['/K']]
      for (const k of kids) if (isRef(k)) walk(k)
    }
  }
  const rk = Array.isArray(root['/K']) ? root['/K'] : [root['/K']]
  for (const k of rk) walk(k)
  return { roleMap, usedRoles }
}

function resolveRole(role, roleMap) {
  const seen = new Set()
  let cur = role
  while (!STANDARD_TYPES.has(cur) && roleMap[cur]) {
    if (seen.has(cur)) return { role: cur, cycle: true, terminated: false }
    seen.add(cur)
    cur = roleMap[cur]
  }
  return { role: cur, cycle: false, terminated: STANDARD_TYPES.has(cur) }
}

function checkNestingViolations(pdf) {
  const catalog = pdf.deref(pdf.trailer['/Root']).value
  if (!catalog['/StructTreeRoot']) return { table: 0, list: 0, toc: 0, ruby: 0, warichu: 0 }
  const root = pdf.deref(catalog['/StructTreeRoot']).value
  const { roleMap } = inspectRoleMap(pdf)
  const v = { table: 0, list: 0, toc: 0, ruby: 0, warichu: 0 }

  const walk = (nodeRef, parentRole) => {
    if (!isRef(nodeRef)) return
    const o = pdf.deref(nodeRef).value
    if (!o || typeof o !== 'object' || o['/Type'] !== '/StructElem') return
    const role = resolveRole(o['/S'].slice(1), roleMap).role
    const kids = (Array.isArray(o['/K']) ? o['/K'] : [o['/K']]).filter(isRef)
    const kidRoles = kids
      .map(k => pdf.deref(k).value)
      .filter(k => k && k['/Type'] === '/StructElem')
      .map(k => resolveRole(k['/S'].slice(1), roleMap).role)

    // Table rules (Table 337)
    if ((role === 'TH' || role === 'TD') && parentRole !== 'TR') v.table++
    if (role === 'TR' && !['Table', 'THead', 'TBody', 'TFoot'].includes(parentRole)) v.table++
    if (role === 'Table' && kidRoles.some(kr => !['Caption', 'TR', 'THead', 'TBody', 'TFoot'].includes(kr))) v.table++
    if (['THead', 'TBody', 'TFoot'].includes(role) && (parentRole !== 'Table' || kidRoles.some(kr => kr !== 'TR'))) v.table++

    // List rules (Table 336)
    if (role === 'L' && kidRoles.some(kr => !['Caption', 'LI'].includes(kr))) v.list++
    if (role === 'LI' && parentRole !== 'L') v.list++
    if (role === 'LBody' && parentRole !== 'LI') v.list++

    // TOC rules (Table 333)
    if (role === 'TOC' && kidRoles.some(kr => !['TOC', 'TOCI'].includes(kr))) v.toc++
    if (role === 'TOCI' && parentRole !== 'TOC') v.toc++

    // Ruby rules (Table 338/339)
    if (['RB', 'RT', 'RP'].includes(role) && parentRole !== 'Ruby') v.ruby++
    if (role === 'Ruby') {
      const seq = kidRoles.join(',')
      if (seq !== 'RB,RT' && seq !== 'RB,RP,RT,RP') v.ruby++
    }

    // Warichu rules (Table 338/339)
    if (['WT', 'WP'].includes(role) && parentRole !== 'Warichu') v.warichu++
    if (role === 'Warichu') {
      if (kidRoles.join(',') !== 'WP,WT,WP') v.warichu++
    }

    for (const k of kids) walk(k, role)
  }

  const rk = Array.isArray(root['/K']) ? root['/K'] : [root['/K']]
  for (const k of rk) walk(k, null)
  return v
}

function unescapePdfString(s) {
  return s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/\\\\/g, '\\')
}

function getAllJsStrings(pdf) {
  const out = []
  for (const o of pdf.objects.slice(1)) {
    if (o?.value && typeof o.value === 'object' && o.value['/S'] === '/JavaScript' && typeof o.value['/JS'] === 'string') {
      out.push(unescapePdfString(o.value['/JS']))
    }
  }
  return out
}

const ALL_21_CONDITIONS = [
  '01-003', '01-004', '01-005', '01-007',
  '02-001', '02-003', '02-004',
  '09-004', '09-005', '09-006', '09-007', '09-008',
  '08-001', '08-002',
  '03-001', '03-002', '03-003',
  '05-001', '05-002', '05-003',
  '29-001',
]
const VALID_REPAIR = new Set(['metadata', 'structure', 'content', 'font', 'source-only'])
const VALID_EXPECTED = new Set(['pass', 'fail', 'inapplicable'])

test('existing 141 twins PDFs remain byte-identical', () => {
  const dir = mkdtempSync(join(tmpdir(), 'twins-check-'))
  try {
    const built = buildTwins(dir)
    const orig = JSON.parse(readFileSync(new URL('../../twins/key.json', import.meta.url), 'utf8')).files
    assert.equal(built.length, 141)
    assert.equal(orig.length, 141)
    for (let i = 0; i < 141; i++) {
      assert.equal(built[i].id, orig[i].id)
      assert.equal(built[i].sha256, orig[i].sha256, `Twins PDF changed: ${built[i].id}`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('full 21-condition coverage, determinism, strict parse, qpdf, defect assertions, and pixel parity', () => {
  const dir1 = mkdtempSync(join(tmpdir(), 'ptt-full-1-'))
  const dir2 = mkdtempSync(join(tmpdir(), 'ptt-full-2-'))
  try {
    const run1 = build(dir1)
    const run2 = build(dir2)
    assert.equal(run1.length, run2.length)
    for (let i = 0; i < run1.length; i++) {
      assert.equal(run1[i].sha256, run2[i].sha256, `Non-deterministic hash for ${run1[i].id}`)
    }

    // Coverage check: every one of the 21 conditions either has >=2 pass & >=2 fail OR is in not-testable.md
    const notTestablePath = new URL('../not-testable.md', import.meta.url)
    assert.ok(existsSync(notTestablePath), 'not-testable.md must exist')
    const notTestableText = readFileSync(notTestablePath, 'utf8')
    for (const cond of ALL_21_CONDITIONS) {
      const items = run1.filter(e => e.condition === cond)
      const passes = items.filter(e => e.expected === 'pass' && !e.control)
      const fails = items.filter(e => e.expected === 'fail')
      if (fails.length === 0) {
        assert.ok(notTestableText.includes(cond), `Condition ${cond} missing from both suite and not-testable.md`)
      } else {
        assert.ok(passes.length >= 2, `${cond} needs >=2 pass files`)
        assert.ok(fails.length >= 2, `${cond} needs >=2 fail files`)
        const mechs = new Set(fails.map(f => f.mechanism))
        assert.ok(mechs.size >= 2, `${cond} needs >=2 distinct mechanisms`)
      }
    }

    // At least 1 hard control per 3 conditions (>=7)
    const controls = run1.filter(e => e.control)
    assert.ok(controls.length >= 7, `Expected >=7 hard controls, got ${controls.length}`)

    const byPair = new Map()

    for (const entry of run1) {
      assert.ok(VALID_EXPECTED.has(entry.expected))
      assert.ok(VALID_REPAIR.has(entry.repair))
      assert.ok(typeof entry.where?.object === 'number' && typeof entry.where?.path === 'string')
      assert.ok(Array.isArray(entry.alsoTriggers))

      const pdfPath = join(dir1, entry.file)
      const buf = readFileSync(pdfPath)
      const pdf = parsePDF(buf)
      assert.ok(pdf.objects[entry.where.object], `where.object missing in ${entry.id}`)

      // qpdf strict structural check
      execFileSync('qpdf', ['--check', pdfPath], { stdio: 'pipe' })

      // No answer leakage in XMP metadata
      const catalog = pdf.deref(pdf.trailer['/Root']).value
      const xmp = pdf.deref(catalog['/Metadata']).stream.toString('utf8').toLowerCase()
      for (const word of ['pass', 'fail', 'defect', entry.condition]) {
        assert.ok(!xmp.includes(word), `XMP leaks "${word}" in ${entry.id}`)
      }

      // Per-condition defect verification
      const c = entry.condition
      if (c === '01-003' || c === '01-004' || c === '01-005') {
        const a = analyzePdfContent(pdf)
        if (c === '01-003') {
          if (entry.expected === 'fail') assert.ok(a.artifactInTagged.length > 0)
          if (entry.expected === 'pass') assert.equal(a.artifactInTagged.length, 0)
          if (entry.expected === 'inapplicable') assert.equal(a.hasArtifact, false)
        } else if (c === '01-004') {
          if (entry.expected === 'fail') assert.ok(a.taggedInArtifact.length > 0)
          if (entry.expected === 'pass') assert.equal(a.taggedInArtifact.length, 0)
          if (entry.expected === 'inapplicable') assert.equal(a.hasTagged, false)
        } else {
          if (entry.expected === 'fail') assert.ok(a.unmarkedPaint.length > 0)
          if (entry.expected === 'pass') assert.equal(a.unmarkedPaint.length, 0)
          if (entry.expected === 'inapplicable') assert.equal(a.hasPaint, false)
        }
      } else if (c === '01-007') {
        const mi = catalog['/MarkInfo'] ? pdf.deref(catalog['/MarkInfo']).value : null
        if (entry.expected === 'fail') assert.equal(mi?.['/Suspects'], true)
        if (entry.expected === 'pass') assert.notEqual(mi?.['/Suspects'], true)
        if (entry.expected === 'inapplicable') assert.equal(mi, null)
      } else if (c === '02-001' || c === '02-003' || c === '02-004') {
        const { roleMap, usedRoles } = inspectRoleMap(pdf)
        const allNonStd = new Set([...Object.keys(roleMap), ...usedRoles].filter(r => !STANDARD_TYPES.has(r)))
        if (c === '02-001') {
          const deadEnds = [...allNonStd].filter(r => !resolveRole(r, roleMap).terminated)
          if (entry.expected === 'fail') assert.ok(deadEnds.length > 0)
          if (entry.expected === 'pass') assert.equal(deadEnds.length, 0)
          if (entry.expected === 'inapplicable') assert.equal(Object.keys(roleMap).length, 0)
        } else if (c === '02-003') {
          const cycles = Object.keys(roleMap).filter(r => resolveRole(r, roleMap).cycle)
          if (entry.expected === 'fail') assert.ok(cycles.length > 0)
          if (entry.expected === 'pass') assert.equal(cycles.length, 0)
        } else {
          const remappedStd = Object.keys(roleMap).filter(r => STANDARD_TYPES.has(r))
          if (entry.expected === 'fail') assert.ok(remappedStd.length > 0)
          if (entry.expected === 'pass') assert.equal(remappedStd.length, 0)
          if (entry.expected === 'inapplicable') assert.equal(Object.keys(roleMap).length, 0)
        }
      } else if (c.startsWith('09-00')) {
        const nv = checkNestingViolations(pdf)
        const map = { '09-004': 'table', '09-005': 'list', '09-006': 'toc', '09-007': 'ruby', '09-008': 'warichu' }
        const count = nv[map[c]]
        if (entry.expected === 'fail') assert.ok(count > 0, `Expected ${c} nesting violation in ${entry.id}`)
        if (entry.expected === 'pass') assert.equal(count, 0, `Unexpected ${c} nesting violation in ${entry.id}`)
      } else if (c === '08-001') {
        const a = analyzePdfContent(pdf)
        assert.ok(a.invisibleTextLines.length > 0, `Expected 3 Tr OCR text in ${entry.id}`)
      } else if (c === '08-002') {
        const a = analyzePdfContent(pdf)
        if (entry.expected === 'fail') {
          assert.ok(a.invisibleTextLines.some(l => !l.inTagged || l.inArtifact), `Expected untagged OCR text in ${entry.id}`)
        } else if (entry.expected === 'pass') {
          assert.ok(a.invisibleTextLines.every(l => l.inTagged && !l.inArtifact))
        } else {
          assert.equal(a.invisibleTextLines.length, 0)
        }
      } else if (c === '03-002') {
        const ef = pdf.objects[entry.where.object]
        assert.ok(ef?.stream?.subarray(0, 6).toString('ascii') === 'GIF89a')
        // Check GIF frame delay (byte offset 35-36 after header+LSD+GCT+NETSCAPE+GCE intro)
        const gceIdx = ef.stream.indexOf(Buffer.from([0x21, 0xf9, 0x04]))
        assert.ok(gceIdx > 0)
        const delayCs = ef.stream.readUInt16LE(gceIdx + 4)
        if (entry.expected === 'fail') assert.ok(delayCs <= 15, `Expected rapid strobe delay, got ${delayCs}cs`)
        if (entry.expected === 'pass') assert.ok(delayCs >= 100, `Expected calm delay, got ${delayCs}cs`)
      } else if (c === '03-003') {
        const js = getAllJsStrings(pdf).join('\n')
        if (entry.expected === 'fail') assert.match(js, /app\.setInterval\([^,]+,\s*(?:100|120)\)/)
        if (entry.expected === 'pass') assert.doesNotMatch(js, /app\.setInterval\([^,]+,\s*(?:100|120)\)/)
      } else if (c === '05-003') {
        const js = getAllJsStrings(pdf).join('\n')
        const stripped = js.replace(/\/\/[^\n]*/g, '')
        if (entry.expected === 'fail') {
          assert.match(stripped, /app\.beep\(/)
          assert.doesNotMatch(stripped, /app\.alert\(|\.value\s*=/)
        } else if (entry.expected === 'pass' && !entry.control) {
          assert.match(stripped, /app\.beep\(/)
          assert.match(stripped, /app\.alert\(|\.value\s*=/)
        } else if (entry.control) {
          assert.doesNotMatch(stripped, /app\.beep\(/)
        }
      } else if (c === '29-001') {
        const js = getAllJsStrings(pdf).join('\n')
        if (entry.expected === 'fail') assert.match(js, /Date\.now\(\)|app\.setTimeOut\(/)
        if (entry.expected === 'pass') assert.doesNotMatch(js, /Date\.now\(\)|app\.setTimeOut\(/)
        if (entry.expected === 'inapplicable') assert.equal(js.length, 0)
      }

      if (entry.pairId) {
        if (!byPair.has(entry.pairId)) byPair.set(entry.pairId, {})
        byPair.get(entry.pairId)[entry.expected] = entry
      }
    }

    // Verify all pairs have both pass & fail, and check pixel parity for samePixels pairs across ALL pages
    for (const [pairId, pair] of byPair.entries()) {
      assert.ok(pair.pass && pair.fail, `Incomplete pair: ${pairId}`)
      if (pair.pass.samePixels || pair.fail.samePixels) {
        const pPrefix = join(dir1, `pix-${pairId}-pass`)
        const fPrefix = join(dir1, `pix-${pairId}-fail`)
        execFileSync('pdftoppm', ['-png', '-r', '100', join(dir1, pair.pass.file), pPrefix])
        execFileSync('pdftoppm', ['-png', '-r', '100', join(dir1, pair.fail.file), fPrefix])
        const pPages = readdirSync(dir1).filter(f => f.startsWith(`pix-${pairId}-pass-`)).sort()
        const fPages = readdirSync(dir1).filter(f => f.startsWith(`pix-${pairId}-fail-`)).sort()
        assert.equal(pPages.length, fPages.length, `Page count mismatch for ${pairId}`)
        for (let i = 0; i < pPages.length; i++) {
          assert.ok(
            readFileSync(join(dir1, pPages[i])).equals(readFileSync(join(dir1, fPages[i]))),
            `Pixel mismatch on page ${i + 1} for ${pairId}`,
          )
        }
      }
    }
  } finally {
    rmSync(dir1, { recursive: true, force: true })
    rmSync(dir2, { recursive: true, force: true })
  }
})
