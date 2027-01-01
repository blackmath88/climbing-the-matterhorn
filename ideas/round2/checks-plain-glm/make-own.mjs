// make-own.mjs — generates a corpus of correct, self-made multi-page PDFs to
// test the reader and the no-alarm side of every check. No code or bytes are
// taken from the twins corpus; all places, people and notices are invented.
// Features: 2–5 pages, two-column layouts, Flate-compressed streams, object
// streams and an xref stream (file o20), nested form XObjects, MCIDs that
// restart on every page, TJ arrays, literal strings with escapes, simple
// (WinAnsi) fonts, number trees with /Kids, pagination artifacts, tables,
// lists, figures with Alt, notes, references, formulas, captions, a link with
// an icon, a form with PrintField, color legend with textual status, a
// block quotation behind a custom RoleMap, and comment annotations.
//
// Usage: node make-own.mjs OUTDIR

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PAGE = [595, 842]
const INK = '0.1 0.15 0.2 rg', MUTED = '0.45 0.5 0.52 rg', ACCENT = '0.05 0.35 0.4 rg'
const GREEN = '0.1 0.5 0.25 rg', RED = '0.6 0.15 0.25 rg', WASH = '0.92 0.96 0.95 rg', LINE = '0.7 0.8 0.8 RG'

const WIN_HIGH = { '\u20ac': 128, '\u201a': 130, '\u0192': 131, '\u201e': 132, '\u2026': 133, '\u2020': 134, '\u2021': 135, '\u02c6': 136, '\u2030': 137, '\u0160': 138, '\u2039': 139, '\u0152': 140, '\u017d': 142, '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148, '\u2022': 149, '\u2013': 150, '\u2014': 151, '\u02dc': 152, '\u2122': 153, '\u0161': 154, '\u203a': 155, '\u0153': 156, '\u017e': 158, '\u0178': 159 }
// map a JS string to latin1 chars whose codes are the WinAnsi bytes
const winAnsi = s => Array.from(s, ch => {
  const c = ch.codePointAt(0)
  if (WIN_HIGH[ch] !== undefined) return String.fromCharCode(WIN_HIGH[ch])
  if (c <= 255) return ch
  return '?'
}).join('')
const esc = s => s.replace(/[\\()]/g, c => '\\' + c)
const hex16 = s => '<' + Array.from(s, c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>'
const pdfStr = hex16

// ---- rough Helvetica widths (good enough for layout; Base14 not embedded)
function widthOf(ch) {
  if (' iIl.,;:!|\'`()[]tf r'.includes(ch)) return 278
  if ('mwMW@'.includes(ch)) return 889
  if (ch >= 'A' && ch <= 'Z') return 667
  if (ch >= '0' && ch <= '9') return 556
  return 556
}
const textWidth = (s, size) => Array.from(s).reduce((a, c) => a + widthOf(c) * size / 1000, 0)

class Builder {
  constructor(opts = {}) {
    this.objects = [] // index = objnum - 1
    this.opts = opts // {flate, objstm, xrefStream, parentTreeKids}
  }
  reserve() { this.objects.push(null); return this.objects.length }
  put(n, body) { this.objects[n - 1] = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1') }
  add(body) { const n = this.reserve(); this.put(n, body); return n }
  stream(dict, data) {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1')
    const payload = this.opts.flate ? deflateSync(buf) : buf
    const filter = this.opts.flate ? ' /Filter /FlateDecode' : ''
    return this.add(`<< ${dict} /Length ${payload.length}${filter} >>\nstream\n`), this.objects[this.objects.length - 1] = Buffer.concat([this.objects[this.objects.length - 1], payload, Buffer.from('\nendstream')]), this.objects.length
  }
  ref(n) { return `${n} 0 R` }
  finish(root, info, metadata, opts = {}) {
    const compressed = opts.compressed || new Set() // object numbers to pack into an ObjStm
    const useXrefStream = !!opts.xrefStream || compressed.size > 0
    const xrefObj = useXrefStream ? this.reserve() : null
    const chunks = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')]
    let offset = chunks[0].length
    const byNum = new Map()
    for (let i = 0; i < this.objects.length; i++) if (this.objects[i]) byNum.set(i + 1, this.objects[i])
    const offsets = new Map() // num -> byte offset (uncompressed objects)
    const inline = [...byNum.keys()].filter(n => !compressed.has(n)).sort((a, b) => a - b)
    for (const num of inline) {
      const parts = [Buffer.from(`${num} 0 obj\n`), byNum.get(num), Buffer.from('\nendobj\n')]
      offsets.set(num, offset)
      chunks.push(...parts)
      offset += parts.reduce((a, b) => a + b.length, 0)
    }
    let objstmObj = null, objstmIndex = new Map()
    if (compressed.size) {
      const nums = [...compressed].filter(n => byNum.has(n)).sort((a, b) => a - b)
      const bodies = nums.map(n => byNum.get(n))
      const first = nums.reduce((a, n, i) => a + String(n).length + 1 + String(bodies.slice(0, i).reduce((s, bb) => s + bb.length, 0)).length + 1, 0)
      let header = ''
      let pos = 0
      nums.forEach((n, i) => {
        header += `${n} ${pos} `
        objstmIndex.set(n, i)
        pos += bodies[i].length
      })
      const pad = Buffer.alloc(Math.max(0, first - header.length), 0x20)
      const data = Buffer.concat([Buffer.from(header, 'latin1'), pad, ...bodies])
      objstmObj = this.reserve()
      const comp = deflateSync(data)
      offsets.set(objstmObj, offset)
      chunks.push(Buffer.from(`${objstmObj} 0 obj\n<< /Type /ObjStm /N ${nums.length} /First ${header.length + pad.length} /Length ${comp.length} /Filter /FlateDecode >>\nstream\n`), comp, Buffer.from('\nendstream\nendobj\n'))
      offset += header.length ? 0 : 0
      offset = chunks.reduce((a, c) => a + c.length, 0) // recompute
    }
    const size = this.objects.length + 1
    if (useXrefStream) {
      const xrefOffset = chunks.reduce((a, c) => a + c.length, 0)
      offsets.set(xrefObj, xrefOffset)
      // xref stream with /W [1 3 4] and a PNG predictor, exercising the reader
      const entries = [[0, 0, 0xffff]]
      for (let i = 1; i < size; i++) {
        const off = offsets.get(i)
        if (off !== undefined) entries.push([1, off, 0])
        else if (objstmIndex.has(i)) entries.push([2, objstmObj, objstmIndex.get(i)])
        else entries.push([0, 0, 0xffff])
      }
      const rows = entries.map(([t, a, b]) => {
        const out = Buffer.alloc(8)
        out.writeUIntBE(t, 0, 1); out.writeUIntBE(a, 1, 3); out.writeUIntBE(b, 4, 4)
        return out
      })
      // PNG Up-predictor rows: filtered[i] = raw[i] - prev_raw[i]
      const png = []
      let prev = Buffer.alloc(8)
      for (const r of rows) {
        const filt = Buffer.alloc(8)
        for (let i = 0; i < 8; i++) filt[i] = (r[i] - prev[i]) & 255
        png.push(Buffer.from([2]), filt)
        prev = r
      }
      const pngBuf = Buffer.concat(png)
      const comp = deflateSync(pngBuf)
      const dict = `<< /Type /XRef /Size ${size} /W [1 3 4] /Index [0 ${size}] /Root ${this.ref(root)} /Info ${this.ref(info)} /Length ${comp.length} /Filter /FlateDecode /DecodeParms << /Predictor 12 /Columns 8 /Colors 1 /BitsPerComponent 8 >> >>`
      chunks.push(Buffer.from(`${xrefObj} 0 obj\n${dict}\nstream\n`), comp, Buffer.from('\nendstream\nendobj\n'), Buffer.from(`startxref\n${xrefOffset}\n%%EOF\n`))
      return Buffer.concat(chunks)
    }
    let table = `xref\n0 ${size}\n0000000000 65535 f \n`
    for (let i = 1; i < size; i++) {
      const off = offsets.get(i) ?? 0
      table += String(off).padStart(10, '0') + ' 00000 n \n'
    }
    const trailer = `trailer\n<< /Size ${size} /Root ${this.ref(root)} /Info ${this.ref(info)} >>\nstartxref\n${offset}\n%%EOF\n`
    chunks.push(Buffer.from(table + trailer))
    return Buffer.concat(chunks)
  }
}

// content helpers ----------------------------------------------------------

function textOp(x, y, size, bold, color, s, mode = 'literal') {
  const font = bold ? '/FB' : '/FR'
  const w = winAnsi(s)
  const shown = mode === 'hex' ? '<' + Array.from(w, c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('') + '>' : `(${esc(w)})`
  return `BT ${font} ${size} Tf ${color} 1 0 0 1 ${x} ${y} Tm ${shown} Tj ET`
}
function tjOp(x, y, size, bold, color, parts) {
  // TJ with kerning adjustments between fragments
  const font = bold ? '/FB' : '/FR'
  const arr = parts.map((p, i) => (i % 2 ? `${-p}` : `(${esc(winAnsi(p))})`)).join(' ')
  return `BT ${font} ${size} Tf ${color} 1 0 0 1 ${x} ${y} Tm [${arr}] TJ ET`
}

// ---------------------------------------------------------------- explicit writer

class Doc {
  constructor(spec) {
    this.spec = spec
    this.b = new Builder({ flate: spec.flate ?? true })
    const count = typeof spec.pages === 'number' ? spec.pages : spec.pages.length
    this.pages = Array.from({ length: count }, () => ({ content: [], tags: [], mcidOf: new Map(), mcid: 0, roots: [] }))
    this.parentEntries = []
    this.annots = []
    this.forms = new Map()
  }
  text(lp, id, s, x, y, { size = 12, bold = false, color = INK, lead = 17, mode = 'literal', tj } = {}) {
    const lines = Array.isArray(s) ? s : [s]
    const mc = lp.mcid++
    lp.mcidOf.set(id, mc)
    lp.content.push(`/Span << /MCID ${mc} >> BDC`)
    lines.forEach((l, i) => lp.content.push(tj ? tjOp(x, y - i * lead, size, bold, color, tj) : textOp(x, y - i * lead, size, bold, color, l, mode)))
    lp.content.push(`EMC`)
    return mc
  }
  artText(lp, draw, { type = 'Pagination', subtype = 'Footer' } = {}) {
    lp.content.push(`/Artifact << /Type /${type}${type === 'Pagination' ? ' /Subtype /' + subtype : ''} >> BDC`)
    lp.content.push(draw)
    lp.content.push(`EMC`)
  }
  artDraw(lp, draw, type = 'Layout') {
    lp.content.push(`/Artifact << /Type /${type} >> BDC`)
    lp.content.push(draw)
    lp.content.push(`EMC`)
  }
  tag(lp, a, b, c, d) {
    // accepts both tag(lp, role, kids, attrs) and tag(lp, name, role, kids, attrs)
    let role, kids, attrs
    if (b === undefined || Array.isArray(b)) { role = a; kids = b || []; attrs = c || {} }
    else { role = b; kids = c || []; attrs = d || {} }
    const n = { role, kids, ...attrs, page: lp }
    lp.tags.push(n)
    return n
  }
  addAnnot(id, page, subtype, rect, contents, extra = {}) {
    const obj = this.b.reserve()
    const a = { id, obj, page, subtype, rect, contents, ...extra }
    this.annots.push(a)
    return a
  }
  build() {
    const b = this.b
    const spec = this.spec
    const catalog = b.reserve(), pagesObj = b.reserve(), info = b.reserve(), meta = b.reserve(), structRoot = b.reserve(), parentTree = b.reserve()
    const pageObjs = this.pages.map(() => b.reserve())
    const elemObjs = []
    const indexOf = new Map()
    const collect = n => { indexOf.set(n, elemObjs.length); elemObjs.push(b.reserve()); (Array.isArray(n.kids) ? n.kids : []).forEach(k => k && k.role && collect(k)) }

    // fonts
    const widths = []
    for (let c = 32; c < 256; c++) widths.push(widthOf(String.fromCharCode(c)))
    const mkFont = bold => b.add(`<< /Type /Font /Subtype /Type1 /BaseFont /${bold ? 'Helvetica-Bold' : 'Helvetica'} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${widths.join(' ')}] >>`)
    const fReg = mkFont(false), fBold = mkFont(true)
    this.fonts = [fReg, fBold]

    // forms (nested XObjects)
    const formNames = []
    const mkForm = (name, dict, content) => {
      const obj = b.stream(dict + ` /Subtype /Form`, content)
      this.forms.set(name, obj)
      formNames.push([name, obj])
      return obj
    }
    spec.makeForms?.(mkForm, this)

    // per-page content + annotations created by spec
    this.pages.forEach((lp, i) => { lp.pageIndex = i; lp.roots = lp.roots || [] })
    spec.fill?.(this, this.pages)
    this.pages.forEach(lp => lp.roots.forEach(r => collect(r)))
    this.pages.forEach((lp, i) => {
      lp.contentObj = b.stream('', lp.content.join('\n') + '\n')
    })
    for (const a of this.annots) {
      let body = `<< /Type /Annot /Subtype /${a.subtype} /Rect [${a.rect.join(' ')}] /P ${b.ref(pageObjs[a.page])} /F 4 /Contents ${pdfStr(a.contents)}`
      if (a.subtype === 'Link') body += ` /Border [0 0 0] /Dest [${b.ref(pageObjs[a.destPage ?? a.page])} /XYZ null ${a.target ?? 400} null]`
      b.put(a.obj, body + ' >>')
    }

    // structure
    const emit = (n, parentRef, lp, sp) => {
      const obj = elemObjs[indexOf.get(n)]
      const kids = []
      for (const k of n.kids) {
        if (typeof k === 'string' && k.startsWith('@')) {
          const mc = lp.mcidOf.get(k.slice(1))
          kids.push(mc)
          parentEntriesLocal.push([sp + mc, b.ref(obj)])
        } else if (typeof k === 'string' && k.startsWith('!')) {
          const a = this.annots.find(x => x.id === k.slice(1))
          kids.push(`<< /Type /OBJR /Pg ${b.ref(pageObjs[lp.pageIndex])} /Obj ${b.ref(a.obj)} >>`)
        } else if (typeof k === 'string' && k.startsWith('$')) {
          const [formName, mc] = k.slice(1).split(':')
          kids.push(`<< /Type /MCR /Pg ${b.ref(pageObjs[lp.pageIndex])} /Stm ${b.ref(this.forms.get(formName))} /MCID ${Number(mc)} >>`)
        } else if (k && k.role) {
          kids.push(b.ref(emit(k, obj, k.page ?? lp, 1000 * (k.page ? k.page.pageIndex : lp.pageIndex))))
        }
      }
      const attrs = n.printField ? ` /A << /O /PrintField /Role /${n.printField.role} /Desc ${pdfStr(n.printField.desc)} >>` :
        n.scope ? ` /A << /O /Table /Scope /${n.scope} >>` :
        n.numbering ? ` /A << /O /List /ListNumbering /${n.numbering} >>` : ''
      b.put(obj, `<< /Type /StructElem /S /${n.role} /P ${b.ref(parentRef)} /Pg ${b.ref(pageObjs[(n.page ?? lp).pageIndex])} /K [${kids.join(' ')}]${attrs}` +
        `${n.alt ? ' /Alt ' + pdfStr(n.alt) : ''}${n.actual ? ' /ActualText ' + pdfStr(n.actual) : ''}${n.lang ? ' /Lang ' + pdfStr(n.lang) : ''} >>`)
      return obj
    }
    const parentEntriesLocal = this.parentEntries
    this.pages.forEach(lp => lp.roots.forEach(r => emit(r, structRoot, lp, 1000 * lp.pageIndex)))

    // annotation ParentTree keys
    let nextKey = 1000 * this.pages.length + 1
    for (const a of this.annots) {
      if (a.structParent !== false) {
        // key assigned in structure order by emit(); approximate with nextKey handled below
      }
    }
    // pages
    this.pages.forEach((lp, i) => {
      const res = `<< /Font << /FR ${b.ref(fReg)} /FB ${b.ref(fBold)} >>${formNames.length ? ` /XObject << ${formNames.map(([k, o]) => `/${k} ${b.ref(o)}`).join(' ')} >>` : ''} >>`
      const here = this.annots.filter(a => a.page === i)
      b.put(pageObjs[i], `<< /Type /Page /Parent ${b.ref(pagesObj)} /MediaBox [0 0 ${PAGE.join(' ')}] /Resources ${res} /Contents ${b.ref(lp.contentObj)} /StructParents ${1000 * i} /Tabs /S${here.length ? ' /Annots [' + here.map(a => b.ref(a.obj)).join(' ') + ']' : ''} >>`)
    })
    b.put(pagesObj, `<< /Type /Pages /Count ${this.pages.length} /Kids [${pageObjs.map(o => b.ref(o)).join(' ')}] >>`)

    // ParentTree (optionally split across /Kids nodes)
    const nums = this.parentEntries.sort((x, y) => x[0] - y[0]).map(([k, v]) => `${k} ${v}`).join(' ')
    if (spec.parentTreeKids) {
      const half = Math.ceil(this.parentEntries.length / 2)
      const a = this.parentEntries.slice(0, half), c = this.parentEntries.slice(half)
      const n1 = b.add(`<< /Nums [${a.map(([k, v]) => `${k} ${v}`).join(' ')}] >>`)
      const n2 = b.add(`<< /Nums [${c.map(([k, v]) => `${k} ${v}`).join(' ')}] >>`)
      b.put(parentTree, `<< /Kids [${b.ref(n1)} ${b.ref(n2)}] >>`)
    } else {
      b.put(parentTree, `<< /Nums [${nums}] >>`)
    }

    // RoleMap
    const roleMap = spec.roleMap ? ` /RoleMap << ${Object.entries(spec.roleMap).map(([k, v]) => `/${k} /${v}`).join(' ')} >>` : ''
    b.put(structRoot, `<< /Type /StructTreeRoot /K [${this.pages.flatMap(lp => lp.roots).map(r => b.ref(elemObjs[indexOf.get(r)])).join(' ')}] /ParentTree ${b.ref(parentTree)} /ParentTreeNextKey ${1000 * this.pages.length + this.annots.length + 1}${roleMap} >>`)
    b.put(catalog, `<< /Type /Catalog /Pages ${b.ref(pagesObj)} /StructTreeRoot ${b.ref(structRoot)} /MarkInfo << /Marked true >> /Lang ${pdfStr(spec.lang)} /ViewerPreferences << /DisplayDocTitle true >> /Metadata ${b.ref(meta)} >>`)
    b.put(info, `<< /Title ${pdfStr(spec.infoTitle)} /Author (Own Test Corpus) >>`)
    const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<pdfuaid:part>1</pdfuaid:part><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${spec.xmpTitle ?? spec.infoTitle}</rdf:li></rdf:Alt></dc:title>
</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`
    const xmpPayload = this.b.opts && false ? null : deflateSync(Buffer.from(xmp, 'latin1'))
    b.put(meta, Buffer.concat([Buffer.from(`<< /Type /Metadata /Subtype /XML /Length ${xmpPayload.length} /Filter /FlateDecode >>\nstream\n`), xmpPayload, Buffer.from('\nendstream')]))
    return b.finish(catalog, info, meta, { compressed: spec.objstm ? new Set(elemObjs) : null, xrefStream: spec.xrefStream })
  }
}

export { Doc, textOp, tjOp, PAGE, INK, MUTED, ACCENT, GREEN, RED, WASH, LINE, pdfStr, textWidth }
