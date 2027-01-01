// Deterministic PDF 1.7 parser, editor, and multi-page composer built on top of ../twins/pdf.mjs.
// Reuses the existing PDF writer and bundled Lato fonts without modifying any existing file.
import assert from 'node:assert/strict'
import { pageSize, palette, textBox, render } from '../twins/pdf.mjs'

export { pageSize, palette, textBox, render }

const REF_RE = /^([1-9]\d*) 0 R$/

export const isRef = v => typeof v === 'string' && REF_RE.test(v)
export const refId = v => {
  assert.ok(isRef(v), 'Expected indirect reference: ' + JSON.stringify(v))
  return Number(v.match(REF_RE)[1])
}
export const makeRef = n => `${n} 0 R`

const hex4 = n => n.toString(16).padStart(4, '0').toUpperCase()
export const pdfUtf16Hex = s =>
  '<FEFF' + Array.from({ length: s.length }, (_, i) => hex4(s.charCodeAt(i))).join('') + '>'

export const pdfAsciiHex = s =>
  '<' + Buffer.from(s, 'latin1').toString('hex').toUpperCase() + '>'

export const pdfLiteral = s =>
  '(' + s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\r/g, '\\r').replace(/\n/g, '\\n') + ')'

export function decodePdfStringBytes(token) {
  assert.equal(typeof token, 'string', 'Expected string token')
  if (token.startsWith('<') && token.endsWith('>')) {
    const clean = token.slice(1, -1).replace(/\s+/g, '')
    const padded = clean.length % 2 === 1 ? clean + '0' : clean
    return Buffer.from(padded, 'hex')
  }
  if (token.startsWith('(') && token.endsWith(')')) {
    const inner = token.slice(1, -1)
    const out = []
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i]
      if (ch === '\\') {
        i++
        const next = inner[i]
        if (next === 'n') out.push(0x0a)
        else if (next === 'r') out.push(0x0d)
        else if (next === 't') out.push(0x09)
        else if (next === 'b') out.push(0x08)
        else if (next === 'f') out.push(0x0c)
        else if (next === '(' || next === ')' || next === '\\') out.push(next.charCodeAt(0))
        else if (next >= '0' && next <= '7') {
          let oct = next
          if (inner[i + 1] >= '0' && inner[i + 1] <= '7') oct += inner[++i]
          if (inner[i + 1] >= '0' && inner[i + 1] <= '7') oct += inner[++i]
          out.push(parseInt(oct, 8) & 0xff)
        } else if (next === '\n') {
          // line continuation
        } else if (next === '\r') {
          if (inner[i + 1] === '\n') i++
        } else if (next !== undefined) {
          out.push(next.charCodeAt(0))
        }
      } else {
        out.push(ch.charCodeAt(0))
      }
    }
    return Buffer.from(out)
  }
  throw new Error('Not a PDF string token: ' + token)
}

export function decodePdfText(token) {
  const bytes = decodePdfStringBytes(token)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = ''
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1])
    }
    return out
  }
  return bytes.toString('latin1')
}

// Tokenizer supporting nested parentheses and backslash escapes in literal strings.
function tokenize(s) {
  const tokens = []
  let i = 0
  const n = s.length
  while (i < n) {
    const c = s[i]
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\0') {
      i++
      continue
    }
    if (c === '%') {
      while (i < n && s[i] !== '\n' && s[i] !== '\r') i++
      continue
    }
    if (c === '<' && s[i + 1] === '<') {
      tokens.push('<<')
      i += 2
      continue
    }
    if (c === '>' && s[i + 1] === '>') {
      tokens.push('>>')
      i += 2
      continue
    }
    if (c === '[' || c === ']') {
      tokens.push(c)
      i++
      continue
    }
    if (c === '<') {
      const end = s.indexOf('>', i + 1)
      assert.ok(end !== -1, 'Unterminated hex string')
      tokens.push(s.slice(i, end + 1))
      i = end + 1
      continue
    }
    if (c === '(') {
      let depth = 1
      let j = i + 1
      while (j < n && depth > 0) {
        if (s[j] === '\\') {
          j += 2
          continue
        }
        if (s[j] === '(') depth++
        else if (s[j] === ')') depth--
        j++
      }
      assert.equal(depth, 0, 'Unterminated literal string')
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    if (c === '/') {
      let j = i + 1
      while (j < n && !/[\s<>()\[\]{}\/%]/.test(s[j])) j++
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    let j = i
    while (j < n && !/[\s<>()\[\]{}\/%]/.test(s[j])) j++
    tokens.push(s.slice(i, j))
    i = j
  }
  return tokens
}

export function parsePdfValue(bytesOrStr) {
  const s = Buffer.isBuffer(bytesOrStr) ? bytesOrStr.toString('latin1') : bytesOrStr
  const tokens = tokenize(s)
  let j = 0
  const read = () => {
    assert.ok(j < tokens.length, 'Unexpected end of PDF value')
    const t = tokens[j++]
    if (t === '<<') {
      const dict = {}
      while (tokens[j] !== '>>') {
        assert.ok(j < tokens.length, 'Unterminated dictionary')
        const k = tokens[j++]
        assert.ok(k.startsWith('/'), 'Expected dictionary key name, got: ' + k)
        assert.ok(!(k in dict), 'Duplicate dictionary key: ' + k)
        dict[k] = read()
      }
      j++
      return dict
    }
    if (t === '[') {
      const arr = []
      while (tokens[j] !== ']') {
        assert.ok(j < tokens.length, 'Unterminated array')
        arr.push(read())
      }
      j++
      return arr
    }
    if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if (tokens[j] === '0' && tokens[j + 1] === 'R') {
        j += 2
        return `${t} 0 R`
      }
      return Number(t)
    }
    if (t === 'true') return true
    if (t === 'false') return false
    if (t === 'null') return null
    if (t.startsWith('/') || t.startsWith('<') || t.startsWith('(')) return t
    throw new Error('Unexpected PDF token: ' + t)
  }
  const out = read()
  assert.equal(j, tokens.length, 'Trailing tokens in PDF object: ' + tokens.slice(j).join(' '))
  return out
}

export function serializePdfValue(v) {
  if (v === null) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('Non-finite number in PDF')
    return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6)))
  }
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return '[' + v.map(serializePdfValue).join(' ') + ']'
  if (typeof v === 'object') {
    const parts = Object.entries(v).map(([k, val]) => `${k} ${serializePdfValue(val)}`)
    return '<< ' + parts.join(' ') + ' >>'
  }
  throw new Error('Unsupported PDF value type: ' + typeof v)
}

export function parseStrictPdf(buf) {
  assert.ok(buf.subarray(0, 8).toString('ascii') === '%PDF-1.7', 'Expected %PDF-1.7 header')
  const tail = buf.toString('latin1', Math.max(0, buf.length - 128))
  const m = tail.match(/\nstartxref\n(\d+)\n%%EOF\n$/)
  assert.ok(m, 'Missing startxref/EOF')
  const xrefOffset = Number(m[1])
  const rest = buf.toString('latin1', xrefOffset)
  const section = rest.match(/^xref\n0 (\d+)\n([\s\S]+?)trailer\n([\s\S]+?)\nstartxref\n/)
  assert.ok(section, 'Invalid xref/trailer')
  const count = Number(section[1])
  const entries = section[2].split('\n').slice(0, -1)
  assert.equal(entries.length, count, 'xref entry count mismatch')
  assert.equal(entries[0], '0000000000 65535 f ', 'Invalid free head entry')
  const objects = [null]
  const rawOffsets = []
  for (let i = 1; i < entries.length; i++) {
    const line = entries[i]
    if (/^\d{10} \d{5} f $/.test(line)) {
      rawOffsets.push(null)
    } else {
      assert.match(line, /^\d{10} 00000 n $/, 'Invalid xref entry: ' + line)
      rawOffsets.push(Number(line.slice(0, 10)))
    }
  }
  // Sort active offsets to find object boundaries
  const active = rawOffsets
    .map((off, idx) => (off !== null ? { id: idx + 1, off } : null))
    .filter(Boolean)
    .sort((a, b) => a.off - b.off)
  const endById = new Map()
  for (let i = 0; i < active.length; i++) {
    endById.set(active[i].id, i + 1 < active.length ? active[i + 1].off : xrefOffset)
  }
  for (let id = 1; id < count; id++) {
    const off = rawOffsets[id - 1]
    if (off === null) {
      objects.push(null)
      continue
    }
    const end = endById.get(id)
    const header = `${id} 0 obj\n`
    const ending = '\nendobj\n'
    assert.equal(buf.toString('latin1', off, off + header.length), header, `Bad header for obj ${id}`)
    assert.equal(buf.toString('latin1', end - ending.length, end), ending, `Bad ending for obj ${id}`)
    const content = buf.subarray(off + header.length, end - ending.length)
    const streamIdx = content.indexOf('\nstream\n')
    if (streamIdx === -1) {
      objects.push({ value: parsePdfValue(content) })
    } else {
      const dict = parsePdfValue(content.subarray(0, streamIdx))
      assert.equal(typeof dict['/Length'], 'number', `Non-direct /Length on obj ${id}`)
      const limit = streamIdx + 8 + dict['/Length']
      assert.equal(content.toString('latin1', limit), '\nendstream', `Stream length mismatch on obj ${id}`)
      objects.push({ value: dict, stream: Buffer.from(content.subarray(streamIdx + 8, limit)) })
    }
  }
  const trailer = parsePdfValue(section[3])
  assert.equal(trailer['/Size'], count, 'Trailer /Size mismatch')
  return { objects, trailer }
}

export class PdfDoc {
  constructor(parsed) {
    this.objects = parsed.objects
    this.trailer = parsed.trailer
  }

  static fromBuffer(buf) {
    return new PdfDoc(parseStrictPdf(buf))
  }

  get(idOrRef) {
    const id = typeof idOrRef === 'number' ? idOrRef : refId(idOrRef)
    const obj = this.objects[id]
    assert.ok(obj, `Missing object ${id}`)
    return obj
  }

  deref(val) {
    return isRef(val) ? this.get(val).value : val
  }

  add(value, stream = null) {
    const id = this.objects.length
    this.objects.push(stream !== null ? { value, stream: Buffer.isBuffer(stream) ? stream : Buffer.from(stream) } : { value })
    return id
  }

  set(id, value, stream = null) {
    this.objects[id] = stream !== null ? { value, stream: Buffer.isBuffer(stream) ? stream : Buffer.from(stream) } : { value }
    return id
  }

  catalogId() {
    return refId(this.trailer['/Root'])
  }

  catalog() {
    return this.get(this.catalogId()).value
  }

  structTreeRootId() {
    return refId(this.catalog()['/StructTreeRoot'])
  }

  structTreeRoot() {
    return this.get(this.structTreeRootId()).value
  }

  pagesId() {
    return refId(this.catalog()['/Pages'])
  }

  pages() {
    return this.get(this.pagesId()).value
  }

  pageIds() {
    const result = []
    const visit = id => {
      const node = this.get(id).value
      if (node['/Type'] === '/Page') result.push(id)
      else if (node['/Type'] === '/Pages') {
        for (const kid of node['/Kids']) visit(refId(kid))
      }
    }
    visit(this.pagesId())
    return result
  }

  findStructElems(predicate) {
    const found = []
    const visit = (id, path) => {
      const obj = this.get(id).value
      if (!obj || typeof obj !== 'object') return
      if (obj['/Type'] === '/StructElem') {
        if (predicate(obj, id, path)) found.push({ id, path, elem: obj })
      }
      const k = obj['/K']
      if (Array.isArray(k)) {
        k.forEach((child, idx) => {
          if (isRef(child)) visit(refId(child), `${path}/K[${idx}]`)
        })
      } else if (isRef(k)) {
        visit(refId(k), `${path}/K[0]`)
      }
    }
    const root = this.structTreeRoot()
    const rk = root['/K']
    if (Array.isArray(rk)) {
      rk.forEach((child, idx) => {
        if (isRef(child)) visit(refId(child), `StructTreeRoot/K[${idx}]`)
      })
    } else if (isRef(rk)) {
      visit(refId(rk), 'StructTreeRoot/K[0]')
    }
    return found
  }

  serialize() {
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < this.objects.length; i++) {
      const obj = this.objects[i]
      if (!obj) {
        entries.push('0000000000 65535 f \n')
        continue
      }
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      let body
      if (obj.stream !== undefined) {
        const dict = { ...obj.value, '/Length': obj.stream.length }
        body = Buffer.concat([
          Buffer.from(`${i} 0 obj\n${serializePdfValue(dict)}\nstream\n`, 'latin1'),
          obj.stream,
          Buffer.from('\nendstream\nendobj\n', 'latin1'),
        ])
      } else {
        body = Buffer.from(`${i} 0 obj\n${serializePdfValue(obj.value)}\nendobj\n`, 'latin1')
      }
      chunks.push(body)
      offset += body.length
    }
    const trailer = { ...this.trailer, '/Size': entries.length }
    chunks.push(
      Buffer.from(
        `xref\n0 ${entries.length}\n${entries.join('')}trailer\n${serializePdfValue(trailer)}\nstartxref\n${offset}\n%%EOF\n`,
        'latin1'
      )
    )
    return Buffer.concat(chunks)
  }
}

function remapRefs(v, map) {
  if (isRef(v)) {
    const id = refId(v)
    return map.has(id) ? makeRef(map.get(id)) : v
  }
  if (Array.isArray(v)) return v.map(x => remapRefs(x, map))
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, val] of Object.entries(v)) out[k] = remapRefs(val, map)
    return out
  }
  return v
}

// Merges a second single-page PDF produced by twins/pdf.mjs into the first PdfDoc as Page 2.
export function appendSecondPage(doc1, buf2) {
  const doc2 = PdfDoc.fromBuffer(buf2)
  const page2OldId = doc2.pageIds()[0]
  const page2Obj = doc2.get(page2OldId).value
  const root2 = doc2.structTreeRoot()
  const docElem2OldId = refId(root2['/K'][0])
  const docElem2 = doc2.get(docElem2OldId).value

  // Determine all objects reachable from page2 (excluding /Parent) and docElem2's children
  const reachable = new Set()
  const collect = (id, skipKeys = new Set()) => {
    if (reachable.has(id)) return
    reachable.add(id)
    const o = doc2.get(id)
    const walk = v => {
      if (isRef(v)) collect(refId(v))
      else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') {
        for (const [k, val] of Object.entries(v)) {
          if (!skipKeys.has(k)) walk(val)
        }
      }
    }
    walk(o.value)
  }
  // Collect page2 without traversing its /Parent
  collect(page2OldId, new Set(['/Parent']))
  // Collect all structure children of docElem2 (skipping /P pointing to docElem2)
  for (const kidRef of docElem2['/K']) {
    if (isRef(kidRef)) collect(refId(kidRef), new Set(['/P']))
  }

  // Assign new IDs in doc1 for all reachable objects in sorted order for determinism
  const idMap = new Map()
  const sortedOld = [...reachable].sort((a, b) => a - b)
  for (const oldId of sortedOld) {
    idMap.set(oldId, doc1.objects.length)
    doc1.objects.push(null)
  }

  const docElem1Id = refId(doc1.structTreeRoot()['/K'][0])
  idMap.set(docElem2OldId, docElem1Id)
  idMap.set(doc2.pagesId(), doc1.pagesId())

  // Compute ParentTree key shift
  const pt1 = doc1.get(doc1.structTreeRoot()['/ParentTree']).value
  const pt2 = doc2.get(root2['/ParentTree']).value
  const root1 = doc1.structTreeRoot()
  const baseKey = root1['/ParentTreeNextKey']

  // Copy objects with remapped refs
  for (const oldId of sortedOld) {
    const newId = idMap.get(oldId)
    const orig = doc2.get(oldId)
    const cloned = remapRefs(orig.value, idMap)
    if (oldId === page2OldId) {
      cloned['/Parent'] = makeRef(doc1.pagesId())
      cloned['/StructParents'] = baseKey
    }
    if (cloned && typeof cloned === 'object' && cloned['/Type'] === '/Annot' && typeof cloned['/StructParent'] === 'number') {
      cloned['/StructParent'] = cloned['/StructParent'] + baseKey
    }
    doc1.set(newId, cloned, orig.stream !== undefined ? Buffer.from(orig.stream) : null)
  }

  // Append page 2 to doc1's /Pages
  const pages1 = doc1.pages()
  const page2NewId = idMap.get(page2OldId)
  pages1['/Kids'].push(makeRef(page2NewId))
  pages1['/Count'] = pages1['/Kids'].length

  // Append docElem2's kids to docElem1
  const docElem1 = doc1.get(docElem1Id).value
  for (const kidRef of docElem2['/K']) {
    if (isRef(kidRef)) {
      const newKidId = idMap.get(refId(kidRef))
      doc1.get(newKidId).value['/P'] = makeRef(docElem1Id)
      docElem1['/K'].push(makeRef(newKidId))
    }
  }

  // Merge ParentTree entries from doc2 shifted by baseKey
  const nums2 = pt2['/Nums']
  let maxKey = baseKey
  for (let i = 0; i < nums2.length; i += 2) {
    const k = nums2[i] + baseKey
    const v = remapRefs(nums2[i + 1], idMap)
    pt1['/Nums'].push(k, v)
    if (k >= maxKey) maxKey = k + 1
  }
  root1['/ParentTreeNextKey'] = maxKey

  // Merge RoleMap if present in doc2
  if (root2['/RoleMap']) {
    root1['/RoleMap'] = { ...(root1['/RoleMap'] || {}), ...root2['/RoleMap'] }
  }

  // Merge IDTree if present in doc2
  if (root2['/IDTree']) {
    const idTree2 = doc2.get(root2['/IDTree']).value
    const names2 = remapRefs(idTree2['/Names'], idMap)
    if (root1['/IDTree']) {
      const idTree1 = doc1.get(root1['/IDTree']).value
      const pairs = []
      for (let i = 0; i < idTree1['/Names'].length; i += 2) {
        pairs.push([idTree1['/Names'][i], idTree1['/Names'][i + 1]])
      }
      for (let i = 0; i < names2.length; i += 2) {
        pairs.push([names2[i], names2[i + 1]])
      }
      pairs.sort((a, b) => Buffer.compare(decodePdfStringBytes(a[0]), decodePdfStringBytes(b[0])))
      idTree1['/Names'] = pairs.flat()
    } else {
      const newIdTree = doc1.add({ '/Names': names2 })
      root1['/IDTree'] = makeRef(newIdTree)
    }
  }

  return { page2Id: page2NewId, idMap }
}

// Rebuilds StructTreeRoot/IDTree from all StructElems that carry an /ID entry.
export function rebuildIdTree(doc) {
  const root = doc.structTreeRoot()
  const elems = doc.findStructElems(e => e['/ID'] !== undefined)
  if (elems.length === 0) {
    delete root['/IDTree']
    return
  }
  const seen = new Set()
  const pairs = []
  for (const { id, elem } of elems) {
    const rawId = doc.deref(elem['/ID'])
    const keyHex = decodePdfStringBytes(rawId).toString('hex')
    if (seen.has(keyHex)) continue // Name trees cannot have duplicate keys; keep first
    seen.add(keyHex)
    pairs.push([rawId, makeRef(id)])
  }
  pairs.sort((a, b) => Buffer.compare(decodePdfStringBytes(a[0]), decodePdfStringBytes(b[0])))
  if (root['/IDTree']) {
    doc.get(root['/IDTree']).value['/Names'] = pairs.flat()
  } else {
    root['/IDTree'] = makeRef(doc.add({ '/Names': pairs.flat() }))
  }
}

// Helper to build a clean invented municipal notice compatible with ../twins/pdf.mjs render().
export function makeNotice({ lang = 'en-GB', place, title, roleMap = null }) {
  const blocks = []
  const nodes = Object.create(null)
  const annotations = Object.create(null)
  const B = id => '@' + id
  const A = id => '!' + id

  const rectangle = (x, y, w, h, color = 'wash') =>
    palette[color] + ' rg ' + [x, y, w, h].join(' ') + ' re f'
  const line = (x, y, x2, y2) =>
    palette.line + ' RG 0.75 w ' + x + ' ' + y + ' m ' + x2 + ' ' + y2 + ' l S'

  const t = (id, text, x, y, { size = 12, lead = 17, font = 'R', color = 'ink', artifact, artifactSubtype } = {}) => {
    const lines = Array.isArray(text) ? text : [text]
    blocks.push({
      id,
      text: lines.join(' '),
      lines,
      x,
      y,
      size,
      lead,
      font,
      color,
      artifact,
      artifactSubtype,
      box: textBox(lines, x, y, { size, lead, font }),
      candidate: true,
    })
    return B(id)
  }

  const p = (id, draw, box, { text = null, candidate = false, artifact } = {}) => {
    blocks.push({ id, draw, box, text, candidate, artifact })
    return B(id)
  }

  const tag = (id, role, kids, attrs = {}) => {
    if (nodes[id]) throw new Error('Duplicate tag ' + id)
    nodes[id] = { role, kids: [kids].flat(), ...attrs }
    return id
  }

  const annot = (id, spec) => {
    annotations[id] = spec
    return A(id)
  }

  p('mast-rule', rectangle(48, 786, 27, 4, 'accent'), [48, 786, 75, 790])
  t('mast', place, 84, 783, { font: 'B', size: 11, color: 'accent' })
  t('title', title, 48, 732, { font: 'B', size: 24 })
  p('top-rule', line(48, 709, 547, 709), [48, 708.625, 547, 709.375])
  tag('mast', 'P', B('mast'))
  tag('title', 'H1', B('title'))
  tag('document', 'Document', ['mast', 'title'])

  const add = (...ids) => nodes.document.kids.push(...ids)
  const head = (id, text, x, y) => tag(id, 'H2', t(id, text, x, y, { font: 'B', size: 15, color: 'accent' }))
  const para = (id, text, x, y, opts) => tag(id, 'P', t(id, text, x, y, opts))

  const renderBase = () => {
    const doc = {
      lang,
      title: `${place} | ${title}`,
      blocks,
      annotations: Object.keys(annotations).length ? annotations : undefined,
    }
    const tree = { nodes, ...(roleMap ? { roleMap } : {}) }
    const slots = Object.keys(nodes)
    return render(doc, tree, slots)
  }

  return { t, p, tag, annot, add, head, para, nodes, blocks, renderBase }
}
