import { readFileSync } from 'node:fs'
import { pageSize, palette, textBox } from '../twins/pdf.mjs'

export { pageSize, palette, textBox }

const defaultAuthor = 'Kanzlei Musterdorf'
const hex4 = n => n.toString(16).padStart(4, '0').toUpperCase()
export const pdfHexString = s => '<FEFF' + Array.from({ length: s.length }, (_, i) => hex4(s.charCodeAt(i))).join('') + '>'
export const pdfAsciiString = s => '(' + s.replace(/([\\()])/g, '\\$1') + ')'
export const pdfString = s => (/^[\x20-\x7E]*$/.test(s) ? pdfAsciiString(s) : pdfHexString(s))
export const xmlEscape = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]))
const num = n => String(Number(n.toFixed(3)))
export const ref = n => n + ' 0 R'
export const arr = xs => '[' + xs.join(' ') + ']'

function loadFont(style, prefix) {
  const bytes = readFileSync(new URL('../twins/NoticeLab-' + style + '.ttf', import.meta.url))
  const u = i => bytes.readUInt16BE(i)
  const s = i => bytes.readInt16BE(i)
  const d = i => bytes.readUInt32BE(i)
  const tables = new Map(Array.from({ length: u(4) }, (_, i) => {
    const p = 12 + i * 16
    return [bytes.toString('ascii', p, p + 4), d(p + 8)]
  }))
  const head = tables.get('head'), cmap = tables.get('cmap'), hhea = tables.get('hhea')
  const hmtx = tables.get('hmtx'), os2 = tables.get('OS/2'), post = tables.get('post')
  const glyf = tables.get('glyf'), loca = tables.get('loca')
  const scale = n => Math.round(n * 1000 / u(head + 18))
  const offsets = i => s(head + 50) ? d(loca + i * 4) : u(loca + i * 2) * 2
  const p = Array.from({ length: u(cmap + 2) }, (_, i) => cmap + d(cmap + 8 + i * 8))
    .find(q => u(q) === 4)
  if (!p) throw Error('TrueType Unicode BMP cmap required')
  const segments = u(p + 6) / 2, end = p + 14, start = end + segments * 2 + 2
  const delta = start + segments * 2, range = delta + segments * 2
  const glyph = c => {
    for (let i = 0; i < segments; i++) {
      if (c < u(start + i * 2) || c > u(end + i * 2)) continue
      const a = range + i * 2, off = u(a)
      const index = off ? u(a + off + (c - u(start + i * 2)) * 2) : c
      return index ? (index + s(delta + i * 2)) & 65535 : 0
    }
    return 0
  }
  const width = gid => scale(u(hmtx + Math.min(gid, u(hhea + 34) - 1) * 4))
  const bounds = gid => {
    const a = offsets(gid), b = offsets(gid + 1)
    return a === b ? null : [2, 4, 6, 8].map(n => scale(s(glyf + a + n)))
  }
  const encode = (text, used) => Array.from(text, ch => {
    const code = ch.codePointAt(0), gid = glyph(code)
    if (!gid || code > 65535) throw Error('Missing fixture glyph: ' + ch)
    if (used.has(gid) && used.get(gid) !== code) throw Error('Non-injective fixture glyph mapping: ' + ch)
    used.set(gid, code)
    return hex4(gid)
  }).join('')
  return {
    bytes, glyph, width, bounds, encode, name: prefix + '+NoticeLab-' + style,
    ascent: scale(s(hhea + 4)), descent: scale(s(hhea + 6)),
    cap: u(os2) >= 2 ? scale(s(os2 + 88)) : bounds(glyph(72))[3],
    fontBox: [36, 38, 40, 42].map(i => scale(s(head + i))),
    italic: num(bytes.readInt32BE(post + 4) / 65536), stem: style === 'Bold' ? 120 : 80,
  }
}

export const fonts = { R: loadFont('Regular', 'NOLREG'), B: loadFont('Bold', 'NOLBLD') }

export class PDFBuilder {
  objects = [null]
  reserve() { return this.objects.push(null) - 1 }
  put(n, body) {
    if (this.objects[n] !== null) throw Error('Double PDF object assignment: ' + n)
    this.objects[n] = Buffer.isBuffer(body) ? body : Buffer.from(body)
    return n
  }
  add(body) { return this.put(this.reserve(), body) }
  stream(n, attrs, body, { indirectLength = false } = {}) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body)
    const lenExpr = indirectLength ? ref(this.add(String(buf.length))) : String(buf.length)
    const prefix = attrs ? attrs + ' ' : ''
    return this.put(n, Buffer.concat([
      Buffer.from('<< ' + prefix + '/Length ' + lenExpr + ' >>\nstream\n'),
      buf,
      Buffer.from('\nendstream'),
    ]))
  }
  finish(root, info) {
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < this.objects.length; i++) {
      const parts = [Buffer.from(i + ' 0 obj\n'), this.objects[i] ?? Buffer.from('null'), Buffer.from('\nendobj\n')]
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      chunks.push(...parts)
      offset += parts.reduce((a, b) => a + b.length, 0)
    }
    chunks.push(Buffer.from('xref\n0 ' + entries.length + '\n' + entries.join('') +
      'trailer\n<< /Size ' + entries.length + ' /Root ' + ref(root) +
      (info ? ' /Info ' + ref(info) : '') +
      ' >>\nstartxref\n' + offset + '\n%%EOF\n'))
    return Buffer.concat(chunks)
  }
}

function embedFont(pdf, font, used) {
  const ff = pdf.stream(pdf.reserve(), '/Length1 ' + font.bytes.length, font.bytes)
  const name = '/' + font.name
  const fd = pdf.add('<< /Type /FontDescriptor /FontName ' + name + ' /Flags 32 /FontBBox ' +
    arr(font.fontBox) + ' /ItalicAngle ' + font.italic + ' /Ascent ' + font.ascent + ' /Descent ' +
    font.descent + ' /CapHeight ' + font.cap + ' /StemV ' + font.stem + ' /FontFile2 ' + ref(ff) + ' >>')
  const entries = [...used].sort((a, b) => a[0] - b[0])
  const cid = pdf.add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont ' + name +
    ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + ref(fd) +
    ' /CIDToGIDMap /Identity /DW 1000 /W ' + arr(entries.flatMap(([g]) => [g, arr([font.width(g)])])) + ' >>')
  const cmap = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /NoticeLab-UCS def', '/CMapType 2 def',
    '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange']
  for (let i = 0; i < entries.length; i += 100) {
    const group = entries.slice(i, i + 100)
    cmap.push(group.length + ' beginbfchar', ...group.map(([g, u]) => '<' + hex4(g) + '> <' + hex4(u) + '>'), 'endbfchar')
  }
  cmap.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', '')
  const toUnicode = pdf.stream(pdf.reserve(), '', cmap.join('\n'))
  return pdf.add('<< /Type /Font /Subtype /Type0 /BaseFont ' + name +
    ' /Encoding /Identity-H /DescendantFonts [' + ref(cid) + '] /ToUnicode ' + ref(toUnicode) + ' >>')
}

export function buildXmpPacket({
  title = null,
  titleLangs = null,
  creator = defaultAuthor,
  pdfuaPart = 1,
  pdfuaNs = 'http://www.aiim.org/pdfua/ns/id/',
  pdfuaPrefix = 'pdfuaid',
  attributeSyntax = false,
  omitPdfua = false,
  omitTitle = false,
  emptyTitleAlt = false,
  dcLanguage = null,
} = {}) {
  const nsAttrs = [
    !omitPdfua ? `xmlns:${pdfuaPrefix}="${pdfuaNs}"` : null,
    'xmlns:dc="http://purl.org/dc/elements/1.1/"',
  ].filter(Boolean)
  if (attributeSyntax && !omitPdfua) {
    nsAttrs.push(`${pdfuaPrefix}:part="${pdfuaPart}"`)
  }
  const body = []
  if (!omitPdfua && !attributeSyntax) {
    body.push(`<${pdfuaPrefix}:part>${pdfuaPart}</${pdfuaPrefix}:part>`)
  }
  if (!omitTitle) {
    if (emptyTitleAlt) {
      body.push('<dc:title><rdf:Alt></rdf:Alt></dc:title>')
    } else if (titleLangs) {
      const items = titleLangs.map(([lang, text]) => `<rdf:li xml:lang="${lang}">${xmlEscape(text)}</rdf:li>`).join('')
      body.push(`<dc:title><rdf:Alt>${items}</rdf:Alt></dc:title>`)
    } else if (title !== null) {
      body.push(`<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li></rdf:Alt></dc:title>`)
    }
  }
  if (creator) {
    body.push(`<dc:creator><rdf:Seq><rdf:li>${xmlEscape(creator)}</rdf:li></rdf:Seq></dc:creator>`)
  }
  if (dcLanguage) {
    body.push(`<dc:language><rdf:Bag><rdf:li>${xmlEscape(dcLanguage)}</rdf:li></rdf:Bag></dc:language>`)
  }
  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    `<rdf:Description rdf:about="" ${nsAttrs.join(' ')}>`,
    ...body,
    '</rdf:Description>',
    '</rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
    '',
  ].join('\n')
}

function serializeAttrDict(a) {
  const parts = ['/O /' + a.O]
  for (const [k, v] of Object.entries(a)) {
    if (k === 'O') continue
    if (Array.isArray(v)) {
      parts.push('/' + k + ' ' + arr(v.map(x => typeof x === 'string' && !x.startsWith('/') ? pdfString(x) : x)))
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      parts.push('/' + k + ' ' + v)
    } else if (typeof v === 'string' && v.startsWith('/')) {
      parts.push('/' + k + ' ' + v)
    } else {
      parts.push('/' + k + ' ' + pdfString(String(v)))
    }
  }
  return '<< ' + parts.join(' ') + ' >>'
}

/**
 * Flexible PDF/UA-1-oriented document renderer.
 * Supports multi-page documents, Form XObjects, Outlines, Annotations, AcroForm Widgets,
 * ClassMap, RoleMap, IDTree, indirect references, unused decoy objects, and XMP variants.
 */
export function renderDocument(spec) {
  const pdf = new PDFBuilder()
  const catalog = pdf.reserve()
  const pagesObj = pdf.reserve()
  const rootObj = pdf.reserve()
  const parentTreeObj = pdf.reserve()
  const infoObj = spec.omitInfo ? null : pdf.reserve()

  const pageSpecs = spec.pages ?? [{ blocks: spec.blocks ?? [], annotations: spec.annotations ?? {}, xobjects: spec.xobjects ?? {} }]
  const pageObjs = pageSpecs.map(() => ({
    page: pdf.reserve(),
    contents: pdf.reserve(),
    xobjects: Object.create(null),
  }))

  // Reserve metadata objects
  let metadataObj = null
  if (!spec.omitCatalogMetadata) {
    metadataObj = pdf.reserve()
  }

  // Reserve structure element objects in deterministic order
  const slotIds = spec.slots ?? Object.keys(spec.nodes)
  const tagObjs = Object.fromEntries(slotIds.map(id => [id, pdf.reserve()]))

  // Reserve annotations across pages
  const annotsById = Object.create(null)
  let nextParentKey = pageSpecs.length // 0..pageCount-1 reserved for page StructParents
  // Also reserve StructParents keys for Form XObjects that have tagged content
  const xobjMeta = Object.create(null)
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    const xobjs = pageSpecs[pIdx].xobjects ?? {}
    for (const [xName, xSpec] of Object.entries(xobjs)) {
      const obj = pdf.reserve()
      pageObjs[pIdx].xobjects[xName] = obj
      const spKey = xSpec.tagged ? nextParentKey++ : null
      xobjMeta[xName] = { name: xName, object: obj, pageIndex: pIdx, structParentsKey: spKey, spec: xSpec }
    }
  }
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    const annots = pageSpecs[pIdx].annotations ?? {}
    for (const [aId, aSpec] of Object.entries(annots)) {
      const obj = pdf.reserve()
      annotsById[aId] = {
        id: aId,
        object: obj,
        pageIndex: pIdx,
        pageObj: pageObjs[pIdx].page,
        key: nextParentKey++,
        spec: aSpec,
        element: null,
        path: null,
      }
    }
  }

  // Map block IDs to pageIndex + mcid (or xobject name + mcid)
  const blockLoc = Object.create(null)
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    const blocks = pageSpecs[pIdx].blocks ?? []
    blocks.forEach((b, i) => {
      if (blockLoc[b.id]) throw Error('Duplicate block id: ' + b.id)
      blockLoc[b.id] = { kind: 'page', pageIndex: pIdx, pageObj: pageObjs[pIdx].page, mcid: i, block: b }
    })
  }
  for (const [xName, xm] of Object.entries(xobjMeta)) {
    const blocks = xm.spec.blocks ?? []
    blocks.forEach((b, i) => {
      if (blockLoc[b.id]) throw Error('Duplicate block id: ' + b.id)
      blockLoc[b.id] = { kind: 'xobject', xName, xobjObj: xm.object, pageIndex: xm.pageIndex, pageObj: pageObjs[xm.pageIndex].page, mcid: i, block: b }
    })
  }

  const pageParentEntries = pageSpecs.map(() => [])
  const xobjParentEntries = Object.fromEntries(Object.keys(xobjMeta).map(k => [k, []]))
  const links = Object.create(null)
  const containers = Object.create(null)
  const namedElements = []

  // Optional ClassMap
  let classMapExpr = ''
  if (spec.classMap) {
    const entries = Object.entries(spec.classMap).map(([name, val]) => {
      const body = Array.isArray(val) ? arr(val.map(serializeAttrDict)) : serializeAttrDict(val)
      return '/' + name + ' ' + body
    })
    classMapExpr = ' /ClassMap << ' + entries.join(' ') + ' >>'
  }

  // Walk structure tree
  function walk(id, parentObj, path) {
    const n = spec.nodes[id]
    if (!n || containers[id]) throw Error('Invalid or repeated structure node: ' + id)
    containers[id] = { node: id, object: tagObjs[id], path, role: n.role }

    const kidExprs = []
    let elemPageObj = null

    for (let i = 0; i < (n.kids ?? []).length; i++) {
      const k = n.kids[i]
      const kp = path + '/K[' + i + ']'
      if (typeof k === 'string' && k.startsWith('!')) {
        const a = annotsById[k.slice(1)]
        if (!a || a.element) throw Error('Invalid or repeated annotation: ' + k)
        a.element = tagObjs[id]
        a.path = kp
        if (elemPageObj === null) elemPageObj = a.pageObj
        kidExprs.push('<< /Type /OBJR /Pg ' + ref(a.pageObj) + ' /Obj ' + ref(a.object) + ' >>')
      } else if (typeof k === 'string' && k.startsWith('@')) {
        const bId = k.slice(1)
        const loc = blockLoc[bId]
        if (!loc || links[bId]) throw Error('Invalid or repeated tagged block: ' + bId)
        links[bId] = { ...containers[id], mcid: loc.mcid, pageIndex: loc.pageIndex, xName: loc.xName ?? null }
        if (loc.kind === 'page') {
          pageParentEntries[loc.pageIndex][loc.mcid] = ref(tagObjs[id])
          if (elemPageObj === null) elemPageObj = loc.pageObj
          if (elemPageObj === loc.pageObj) {
            kidExprs.push(String(loc.mcid))
          } else {
            kidExprs.push('<< /Type /MCR /Pg ' + ref(loc.pageObj) + ' /MCID ' + loc.mcid + ' >>')
          }
        } else {
          // Content inside a Form XObject uses MCR with /Stm
          xobjParentEntries[loc.xName][loc.mcid] = ref(tagObjs[id])
          if (elemPageObj === null) elemPageObj = loc.pageObj
          kidExprs.push('<< /Type /MCR /Pg ' + ref(loc.pageObj) + ' /Stm ' + ref(loc.xobjObj) + ' /MCID ' + loc.mcid + ' >>')
        }
      } else {
        walk(k, tagObjs[id], kp)
        kidExprs.push(ref(tagObjs[k]))
      }
    }

    if (elemPageObj === null && n.pageIndex !== undefined) {
      elemPageObj = pageObjs[n.pageIndex].page
    }

    let attrExpr = ''
    if (n.attrs) {
      const serialized = Array.isArray(n.attrs)
        ? arr(n.attrs.map(serializeAttrDict))
        : serializeAttrDict(n.attrs)
      attrExpr = n.indirectAttrs ? ' /A ' + ref(pdf.add(serialized)) : ' /A ' + serialized
    } else if (n.scope || n.colSpan || n.rowSpan || n.headers) {
      const td = { O: 'Table' }
      if (n.scope) td.Scope = '/' + n.scope
      if (n.colSpan) td.ColSpan = n.colSpan
      if (n.rowSpan) td.RowSpan = n.rowSpan
      if (n.headers) td.Headers = n.headers
      const serialized = serializeAttrDict(td)
      attrExpr = n.indirectAttrs ? ' /A ' + ref(pdf.add(serialized)) : ' /A ' + serialized
    } else if (n.numbering) {
      const serialized = serializeAttrDict({ O: 'List', ListNumbering: '/' + n.numbering })
      attrExpr = n.indirectAttrs ? ' /A ' + ref(pdf.add(serialized)) : ' /A ' + serialized
    }

    let classExpr = ''
    if (n.className) {
      classExpr = Array.isArray(n.className)
        ? ' /C ' + arr(n.className.map(c => '/' + c))
        : ' /C /' + n.className
    }

    if (n.id) namedElements.push([pdfString(n.id), ref(tagObjs[id])])

    let kExpr = ''
    if (kidExprs.length === 1 && n.scalarK) {
      kExpr = ' /K ' + kidExprs[0]
    } else {
      kExpr = ' /K ' + arr(kidExprs)
    }

    let langExpr = ''
    if (n.lang !== undefined) {
      const lStr = n.langHex ? pdfHexString(n.lang) : pdfString(n.lang)
      langExpr = n.indirectLang ? ' /Lang ' + ref(pdf.add(lStr)) : ' /Lang ' + lStr
    }

    pdf.put(tagObjs[id],
      '<< /Type /StructElem /S /' + n.role +
      ' /P ' + ref(parentObj) +
      (elemPageObj ? ' /Pg ' + ref(elemPageObj) : '') +
      kExpr +
      attrExpr +
      classExpr +
      (n.alt !== undefined ? ' /Alt ' + pdfString(n.alt) : '') +
      (n.actual !== undefined ? ' /ActualText ' + pdfString(n.actual) : '') +
      (n.e !== undefined ? ' /E ' + pdfString(n.e) : '') +
      langExpr +
      (n.id !== undefined ? ' /ID ' + pdfString(n.id) : '') +
      ' >>')
  }

  walk('document', rootObj, 'StructTreeRoot/K[0]')
  if (Object.keys(spec.nodes).length !== Object.keys(containers).length) {
    throw Error('Orphan structure node in spec')
  }

  // Paint blocks and embed fonts
  const used = { R: new Map(), B: new Map() }

  function renderBlock(b, mcid) {
    const linked = links[b.id]
    let mark
    if (linked) {
      const mcProps = ['/MCID ' + mcid]
      if (b.mcLang !== undefined) mcProps.push('/Lang ' + pdfString(b.mcLang))
      if (b.mcAlt !== undefined) mcProps.push('/Alt ' + pdfString(b.mcAlt))
      if (b.mcActual !== undefined) mcProps.push('/ActualText ' + pdfString(b.mcActual))
      if (b.mcE !== undefined) mcProps.push('/E ' + pdfString(b.mcE))
      mark = '/Span << ' + mcProps.join(' ') + ' >> BDC'
    } else {
      const type = b.artifact ?? 'Layout'
      const subtype = b.artifactSubtype ?? null
      const props = []
      if (type !== null) props.push('/Type /' + type)
      if (subtype) props.push('/Subtype /' + subtype)
      mark = props.length ? '/Artifact << ' + props.join(' ') + ' >> BDC' : '/Artifact BMC'
    }
    const paint = b.lines
      ? b.lines.map((l, idx) =>
        'BT /F' + b.font + ' ' + b.size + ' Tf ' + palette[b.color ?? 'ink'] + ' rg 1 0 0 1 ' +
        b.x + ' ' + (b.y - idx * (b.lead ?? 17)) + ' Tm <' + fonts[b.font].encode(l, used[b.font]) + '> Tj ET').join('\n')
      : b.draw
    return mark + '\nq\n' + paint + '\nQ\nEMC'
  }

  // Render Form XObjects first so font glyphs are recorded
  const xobjStreams = Object.create(null)
  for (const [xName, xm] of Object.entries(xobjMeta)) {
    const drawing = (xm.spec.blocks ?? []).map((b, i) => renderBlock(b, i)).join('\n') + '\n'
    xobjStreams[xName] = drawing
  }

  // Render page content streams
  const pageStreams = pageSpecs.map((ps, pIdx) => {
    const parts = (ps.blocks ?? []).map((b, i) => renderBlock(b, i))
    for (const xName of Object.keys(ps.xobjects ?? {})) {
      const xm = xobjMeta[xName]
      if (xm.spec.place) {
        parts.push(xm.spec.place)
      } else {
        parts.push('q\n/' + xName + ' Do\nQ')
      }
    }
    return parts.join('\n') + '\n'
  })

  // Embed fonts
  const fontDictEntries = Object.entries(fonts)
    .filter(([id]) => used[id].size)
    .map(([id, f]) => '/F' + id + ' ' + ref(embedFont(pdf, f, used[id])))
    .join(' ')

  // Put Form XObjects
  for (const [xName, xm] of Object.entries(xobjMeta)) {
    const bbox = xm.spec.bbox ?? [0, 0, pageSize[0], pageSize[1]]
    const spAttr = xm.structParentsKey !== null ? ' /StructParents ' + xm.structParentsKey : ''
    pdf.stream(
      xm.object,
      '/Type /XObject /Subtype /Form /BBox ' + arr(bbox) +
      ' /Resources << /Font << ' + fontDictEntries + ' >> >>' + spAttr,
      xobjStreams[xName],
    )
  }

  // Put page content streams
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    pdf.stream(pageObjs[pIdx].contents, '', pageStreams[pIdx])
  }

  // Put Annotations & collect AcroForm fields
  const acroFields = []
  for (const a of Object.values(annotsById)) {
    if (!a.element) throw Error('Untagged annotation: ' + a.id)
    const s = a.spec
    const parts = [
      '/Type /Annot',
      '/Subtype /' + s.subtype,
      '/Rect ' + arr(s.rect),
      '/P ' + ref(a.pageObj),
      '/F 4',
      '/StructParent ' + a.key,
    ]
    if (s.contents !== undefined) parts.push('/Contents ' + pdfString(s.contents))
    if (s.subtype === 'Link') {
      parts.push('/Border [0 0 0]')
      const targetPageObj = pageObjs[s.targetPage ?? a.pageIndex].page
      parts.push('/Dest [' + ref(targetPageObj) + ' /XYZ null ' + (s.targetY ?? 750) + ' null]')
    } else if (s.subtype === 'Text') {
      const ap = pdf.stream(pdf.reserve(), '/Type /XObject /Subtype /Form /BBox [0 0 16 16] /Resources << >>',
        'q\n0.027 0.314 0.349 RG 1 w 1 4 14 11 re S 4 11 m 12 11 l 4 8 m 10 8 l 5 4 m 5 1 l 9 4 l S\nQ\n')
      parts.push('/Name /Comment', '/AP << /N ' + ref(ap) + ' >>')
    } else if (s.subtype === 'Widget') {
      const w = s.rect[2] - s.rect[0]
      const h = s.rect[3] - s.rect[1]
      const ap = pdf.stream(pdf.reserve(), '/Type /XObject /Subtype /Form /BBox [0 0 ' + num(w) + ' ' + num(h) + '] /Resources << >>',
        'q\n0.72 0.81 0.81 RG 1 w 0.5 0.5 ' + num(w - 1) + ' ' + num(h - 1) + ' re S\nQ\n')
      parts.push('/FT /' + (s.ft ?? 'Tx'))
      parts.push('/T ' + pdfString(s.fieldName ?? a.id))
      if (s.tu !== undefined) parts.push('/TU ' + pdfString(s.tu))
      parts.push('/DA (/FR 11 Tf 0 g)')
      parts.push('/AP << /N ' + ref(ap) + ' >>')
      acroFields.push(a.object)
    } else {
      throw Error('Unsupported annotation subtype: ' + s.subtype)
    }
    pdf.put(a.object, '<< ' + parts.join(' ') + ' >>')
  }

  // Optional Page-level metadata (e.g. decoy XMP on page 1)
  const pageMetadataObjs = {}
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    if (pageSpecs[pIdx].metadataXml) {
      pageMetadataObjs[pIdx] = pdf.stream(pdf.reserve(), '/Type /Metadata /Subtype /XML', pageSpecs[pIdx].metadataXml)
    }
  }

  // Put Pages
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    const pageAnnots = Object.values(annotsById).filter(a => a.pageIndex === pIdx)
    const xobjDictEntries = Object.entries(pageObjs[pIdx].xobjects)
      .map(([name, obj]) => '/' + name + ' ' + ref(obj)).join(' ')
    const resParts = ['/Font << ' + fontDictEntries + ' >>']
    if (xobjDictEntries) resParts.push('/XObject << ' + xobjDictEntries + ' >>')
    const pParts = [
      '/Type /Page',
      '/Parent ' + ref(pagesObj),
      '/MediaBox [0 0 ' + pageSize.join(' ') + ']',
      '/Resources << ' + resParts.join(' ') + ' >>',
      '/Contents ' + ref(pageObjs[pIdx].contents),
      '/StructParents ' + pIdx,
      '/Tabs /S',
    ]
    if (pageAnnots.length) pParts.push('/Annots ' + arr(pageAnnots.map(a => ref(a.object))))
    if (pageMetadataObjs[pIdx]) pParts.push('/Metadata ' + ref(pageMetadataObjs[pIdx]))
    pdf.put(pageObjs[pIdx].page, '<< ' + pParts.join(' ') + ' >>')
  }
  pdf.put(pagesObj, '<< /Type /Pages /Count ' + pageSpecs.length + ' /Kids ' + arr(pageObjs.map(p => ref(p.page))) + ' >>')

  // ParentTree
  const nums = []
  for (let pIdx = 0; pIdx < pageSpecs.length; pIdx++) {
    nums.push(String(pIdx), arr(Array.from(pageParentEntries[pIdx], el => el ?? 'null')))
  }
  for (const xm of Object.values(xobjMeta)) {
    if (xm.structParentsKey !== null) {
      nums.push(String(xm.structParentsKey), arr(Array.from(xobjParentEntries[xm.name], el => el ?? 'null')))
    }
  }
  for (const a of Object.values(annotsById)) {
    nums.push(String(a.key), ref(a.element))
  }
  pdf.put(parentTreeObj, '<< /Nums ' + arr(nums) + ' >>')

  // IDTree
  namedElements.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
  const idTreeExpr = namedElements.length
    ? ' /IDTree ' + ref(pdf.add('<< /Names ' + arr(namedElements.flat()) + ' >>'))
    : ''

  // RoleMap
  let roleMapExpr = ''
  if (spec.roleMap) {
    const rmDict = '<< ' + Object.entries(spec.roleMap).map(([k, v]) => '/' + k + ' /' + v).join(' ') + ' >>'
    roleMapExpr = spec.indirectRoleMap ? ' /RoleMap ' + ref(pdf.add(rmDict)) : ' /RoleMap ' + rmDict
  }

  pdf.put(rootObj,
    '<< /Type /StructTreeRoot /K [' + ref(tagObjs.document) + '] /ParentTree ' + ref(parentTreeObj) +
    ' /ParentTreeNextKey ' + nextParentKey + idTreeExpr + roleMapExpr + classMapExpr + ' >>')

  // Outlines (bookmarks)
  let outlinesObj = null
  const outlineItemObjs = []
  if (spec.outlines && spec.outlines.length) {
    outlinesObj = pdf.reserve()
    const itemObjs = spec.outlines.map(() => pdf.reserve())
    spec.outlines.forEach((o, i) => {
      const targetPageObj = pageObjs[o.pageIndex ?? 0].page
      const parts = [
        '/Title ' + pdfString(o.title),
        '/Parent ' + ref(outlinesObj),
        '/Dest [' + ref(targetPageObj) + ' /XYZ null ' + (o.y ?? 750) + ' null]',
      ]
      if (i > 0) parts.push('/Prev ' + ref(itemObjs[i - 1]))
      if (i + 1 < itemObjs.length) parts.push('/Next ' + ref(itemObjs[i + 1]))
      pdf.put(itemObjs[i], '<< ' + parts.join(' ') + ' >>')
      outlineItemObjs.push(itemObjs[i])
    })
    pdf.put(outlinesObj, '<< /Type /Outlines /First ' + ref(itemObjs[0]) + ' /Last ' + ref(itemObjs[itemObjs.length - 1]) + ' /Count ' + itemObjs.length + ' >>')
  }

  // AcroForm
  let acroFormObj = null
  if (acroFields.length) {
    acroFormObj = pdf.add('<< /Fields ' + arr(acroFields.map(ref)) + ' /DR << /Font << ' + fontDictEntries + ' >> >> /DA (/FR 11 Tf 0 g) >>')
  }

  // ViewerPreferences
  let vpObj = null
  let vpExpr = ''
  if (!spec.omitViewerPreferences) {
    const vp = spec.viewerPreferences ?? { DisplayDocTitle: true }
    const vpParts = []
    for (const [k, v] of Object.entries(vp)) {
      if (v === undefined) continue
      if (k === 'DisplayDocTitle' && spec.indirectDisplayDocTitle) {
        vpParts.push('/DisplayDocTitle ' + ref(pdf.add(String(v))))
      } else {
        vpParts.push('/' + k + ' ' + v)
      }
    }
    const vpDict = '<< ' + vpParts.join(' ') + ' >>'
    if (spec.indirectViewerPreferences) {
      vpObj = pdf.add(vpDict)
      vpExpr = ' /ViewerPreferences ' + ref(vpObj)
    } else {
      vpExpr = ' /ViewerPreferences ' + vpDict
    }
  }

  // Catalog /Lang
  let catalogLangExpr = ''
  let catalogLangObj = null
  if (spec.catalogLang !== undefined && spec.catalogLang !== null) {
    const lStr = spec.catalogLangHex ? pdfHexString(spec.catalogLang) : pdfString(spec.catalogLang)
    if (spec.indirectCatalogLang) {
      catalogLangObj = pdf.add(lStr)
      catalogLangExpr = ' /Lang ' + ref(catalogLangObj)
    } else {
      catalogLangExpr = ' /Lang ' + lStr
    }
  }

  // Catalog /Metadata
  if (metadataObj !== null) {
    const xmpXml = spec.xmpXml ?? buildXmpPacket({ title: spec.title, creator: spec.author ?? defaultAuthor })
    pdf.stream(metadataObj, '/Type /Metadata /Subtype /XML', xmpXml, {
      indirectLength: Boolean(spec.indirectMetadataLength),
    })
  }

  // Optional unused/decoy objects (unreferenced in Catalog/Page/StructTree)
  const decoyObjs = []
  for (const decoy of (spec.decoyObjects ?? [])) {
    if (decoy.stream !== undefined) {
      decoyObjs.push(pdf.stream(pdf.reserve(), decoy.attrs ?? '', decoy.stream))
    } else {
      decoyObjs.push(pdf.add(decoy.body))
    }
  }

  // Put Catalog
  const catParts = [
    '/Type /Catalog',
    '/Pages ' + ref(pagesObj),
    '/StructTreeRoot ' + ref(rootObj),
    '/MarkInfo << /Marked true >>',
  ]
  if (catalogLangExpr) catParts.push(catalogLangExpr.trim())
  if (vpExpr) catParts.push(vpExpr.trim())
  if (metadataObj !== null) catParts.push('/Metadata ' + ref(metadataObj))
  if (outlinesObj !== null) catParts.push('/Outlines ' + ref(outlinesObj))
  if (acroFormObj !== null) catParts.push('/AcroForm ' + ref(acroFormObj))
  pdf.put(catalog, '<< ' + catParts.join(' ') + ' >>')

  // Put Info
  if (infoObj !== null) {
    const infoParts = []
    if (spec.infoTitle !== null) infoParts.push('/Title ' + pdfString(spec.infoTitle ?? spec.title))
    infoParts.push('/Author ' + pdfString(spec.author ?? defaultAuthor))
    pdf.put(infoObj, '<< ' + infoParts.join(' ') + ' >>')
  }

  return {
    bytes: pdf.finish(catalog, infoObj),
    objects: {
      catalog,
      pages: pagesObj,
      pageObjs: pageObjs.map(p => p.page),
      contentObjs: pageObjs.map(p => p.contents),
      metadata: metadataObj,
      pageMetadata: pageMetadataObjs,
      root: rootObj,
      parentTree: parentTreeObj,
      info: infoObj,
      viewerPreferences: vpObj,
      catalogLang: catalogLangObj,
      outlines: outlinesObj,
      outlineItems: outlineItemObjs,
      acroForm: acroFormObj,
      decoys: decoyObjs,
    },
    containers,
    links,
    annotations: annotsById,
    xobjects: xobjMeta,
  }
}

export function makeBaseNotice({ place, title, lang = 'de-CH', intro, extraBlocks = [], extraNodes = {}, extraDocKids = [] }) {
  const blocks = [
    { id: 'mast-rule', draw: palette.accent + ' rg 48 786 27 4 re f', box: [48, 786, 75, 790], artifact: 'Layout' },
    { id: 'mast', lines: [place], x: 84, y: 783, size: 11, lead: 15, font: 'B', color: 'accent' },
    { id: 'title', lines: [title], x: 48, y: 732, size: 24, lead: 30, font: 'B', color: 'ink' },
    { id: 'top-rule', draw: palette.line + ' RG 0.75 w 48 709 m 547 709 l S', box: [48, 708.6, 547, 709.4], artifact: 'Layout' },
    { id: 'intro', lines: Array.isArray(intro) ? intro : [intro], x: 48, y: 672, size: 12, lead: 17, font: 'R', color: 'ink' },
    ...extraBlocks,
  ]
  const nodes = {
    document: { role: 'Document', kids: ['mast', 'title', 'intro', ...extraDocKids] },
    mast: { role: 'P', kids: ['@mast'] },
    title: { role: 'H1', kids: ['@title'] },
    intro: { role: 'P', kids: ['@intro'] },
    ...extraNodes,
  }
  return {
    title: place + ' | ' + title,
    catalogLang: lang,
    blocks,
    nodes,
  }
}
