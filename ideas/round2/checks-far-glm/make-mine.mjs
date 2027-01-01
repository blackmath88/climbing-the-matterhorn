// Generates 20 self-made stress PDFs for validating the reader and attacking
// the checks: 2-5 pages each, two columns, FlateDecode, object streams, xref
// streams, nested form XObjects, inherited resources, MCIDs restarting per
// page, /MCR, /OBJR, number-tree ParentTree with /Kids, TJ arrays, escaped
// literal strings. Every file is tagged CORRECTLY; several deliberately look
// wrong (traps) to test for false alarms.
// Usage: node make-mine.mjs OUTDIR
import { deflateSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

// ---------- values ----------
const R = (n) => ({ __ref: n })
const NM = (v) => ({ __name: v })
const NUM = (v) => ({ __num: v })
const B = (v) => ({ __bool: v })
const AR = (v) => ({ __arr: v })
const U16 = (v) => ({ __u16: v })

const hex4 = (n) => n.toString(16).toUpperCase().padStart(4, '0')
const CP1252 = { 0x20ac: 128, 0x201a: 130, 0x0192: 131, 0x201e: 132, 0x2026: 133, 0x2020: 134, 0x2021: 135, 0x02c6: 136, 0x2030: 137, 0x0160: 138, 0x2039: 139, 0x0152: 140, 0x017d: 142, 0x2018: 145, 0x2019: 146, 0x201c: 147, 0x201d: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x02dc: 152, 0x2122: 153, 0x0161: 154, 0x203a: 155, 0x0153: 156, 0x017e: 158, 0x0178: 159 }
function cp1252Bytes(s) {
  const out = []
  for (const ch of s) {
    const c = ch.codePointAt(0)
    if (c in CP1252) out.push(CP1252[c])
    else if (c < 256) out.push(c)
    else out.push(0x3f)
  }
  return out
}
function literal(s) {
  let out = ''
  for (const b of cp1252Bytes(s)) {
    if (b === 0x28) out += '\\('
    else if (b === 0x29) out += '\\)'
    else if (b === 0x5c) out += '\\\\'
    else if (b === 10) out += '\\n'
    else if (b === 13) out += '\\r'
    else if (b === 9) out += '\\t'
    else if (b < 32 || b === 0) out += '\\' + b.toString(8).padStart(3, '0')
    else out += String.fromCharCode(b)
  }
  return '(' + out + ')'
}
function u16hex(s) {
  let hex = 'FEFF'
  for (const ch of s) {
    const c = ch.codePointAt(0)
    if (c > 0xffff) { const h = c - 0x10000; hex += hex4(0xd800 + (h >> 10)) + hex4(0xdc00 + (h & 0x3ff)) }
    else hex += hex4(c)
  }
  return '<' + hex + '>'
}
function ser(v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return literal(v)
  if (typeof v === 'number') return String(Number(v.toFixed(3)))
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (Array.isArray(v)) return '[' + v.map(ser) + ']'
  if (v.__ref !== undefined) return v.__ref + ' 0 R'
  if (v.__num !== undefined) return String(v.__num)
  if (v.__bool !== undefined) return v.__bool ? 'true' : 'false'
  if (v.__name !== undefined) return '/' + String(v.__name).replace(/[^\x21-\x26\x28-\x7e]/g, (c) => '#' + c.charCodeAt(0).toString(16).padStart(2, '0'))
  if (v.__arr !== undefined) return '[' + v.__arr.map(ser).join(' ') + ']'
  if (v.__dict !== undefined) return '<< ' + Object.entries(v.__dict).filter(([, val]) => val !== undefined).map(([k, val]) => '/' + k + ' ' + ser(val)).join(' ') + ' >>'
  if (v.__u16 !== undefined) return u16hex(v.__u16)
  if (v.__hex !== undefined) return '<' + v.__hex + '>'
  throw Error('unserializable')
}

// ---------- writer ----------
class Writer {
  constructor() { this.objs = []; this.next = 1 }
  alloc() { return this.next++ }
  put(n, dict, stream) { this.objs[n] = { n, dict, stream: stream ?? null } }
  add(dict, stream) { const n = this.alloc(); this.put(n, dict, stream); return n }
  addContent(dict, text, { compress = true, utf8 = false } = {}) {
    const raw = Buffer.from(text, utf8 ? 'utf8' : 'latin1')
    const buf = compress ? deflateSync(raw) : raw
    const d = { ...dict, Filter: compress ? NM('FlateDecode') : undefined, Length: buf.length }
    return this.add(d, buf)
  }
  finish(catalogN, infoN, optsIn) {
    const opts = { ...optsIn, xrefStream: optsIn.xrefStream || optsIn.objectStreams }
    const chunks = []
    let offset = 0
    const push = (s) => { const b = Buffer.from(s, 'latin1'); chunks.push(b); offset += b.length }
    push('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')
    const offsets = new Map()
    const objStmEntries = new Map()
    const objStmNs = []
    if (opts.objectStreams) {
      const candidates = []
      for (const o of this.objs) if (o && o.n && !o.stream && o.n !== catalogN && o.n !== infoN) candidates.push(o)
      const groups = []
      let g = []
      for (const o of candidates) { if (g.length >= 120) { groups.push(g); g = [] } g.push(o) }
      if (g.length) groups.push(g)
      for (const grp of groups) {
        const header = []
        let body = ''
        grp.forEach((o, i) => { header.push(o.n, body.length); body += ser({ __dict: o.dict }) + '\n' })
        const headerStr = header.join(' ') + ' '
        const content = Buffer.from(headerStr + body, 'latin1')
        const zbuf = deflateSync(content)
        const stmN = this.alloc()
        this.put(stmN, { Type: NM('ObjStm'), N: grp.length, First: headerStr.length, Length: zbuf.length, Filter: NM('FlateDecode') }, zbuf)
        grp.forEach((o, i) => objStmEntries.set(o.n, { stm: stmN, idx: i }))
      }
    }
    for (const o of this.objs) {
      if (!o || !o.n) continue
      if (objStmEntries.has(o.n)) continue
      offsets.set(o.n, offset)
      push(o.n + ' 0 obj\n')
      push(ser({ __dict: o.dict }))
      if (o.stream) { push('\nstream\n'); chunks.push(o.stream); offset += o.stream.length; push('\nendstream') }
      push('\nendobj\n')
    }
    if (opts.xrefStream) {
      const xrefN = this.alloc()
      const xrefOff = offset
      const size = this.next
      const buf = Buffer.alloc(size * 8)
      let at = 0
      const writeEntry = (type, f2, f3) => {
        buf.writeUInt8(type, at)
        buf.writeUIntBE(f2, at + 1, 4)
        buf.writeUIntBE(f3, at + 5, 3)
        at += 8
      }
      writeEntry(0, 0, 0) // object 0 is free
      for (let i = 1; i < size; i++) {
        if (i === xrefN) writeEntry(1, xrefOff, 0)
        else if (objStmEntries.has(i)) { const e = objStmEntries.get(i); writeEntry(2, e.stm, e.idx) }
        else if (offsets.has(i)) writeEntry(1, offsets.get(i), 0)
        else writeEntry(0, 0, 0)
      }
      offsets.set(xrefN, xrefOff)
      push(xrefN + ' 0 obj\n<< /Type /XRef /Size ' + size + ' /W [1 4 3] /Root ' + catalogN + ' 0 R /Info ' + infoN + ' 0 R /Length ' + buf.length + ' >>\nstream\n')
      chunks.push(buf)
      offset += buf.length
      push('\nendstream\nendobj\nstartxref\n' + offsets.get(xrefN) + '\n%%EOF\n')
    } else {
      const size = this.next
      let table = 'xref\n0 ' + size + '\n0000000000 65535 f \n'
      for (let i = 1; i < size; i++) {
        table += (objStmEntries.has(i) || offsets.has(i))
          ? String(offsets.get(i) ?? 0).padStart(10, '0') + ' 00000 n \n'
          : '0000000000 65535 f \n'
      }
      const xrefOff = offset
      push(table)
      push('trailer\n<< /Size ' + size + ' /Root ' + catalogN + ' 0 R /Info ' + infoN + ' 0 R >>\nstartxref\n' + xrefOff + '\n%%EOF\n')
    }
    return Buffer.concat(chunks)
  }
}

// ---------- colors and block helpers ----------
const COLORS = {
  ink: '0.10 0.14 0.18', accent: '0.06 0.34 0.36', muted: '0.32 0.32 0.34',
  green: '0.10 0.45 0.20', burgundy: '0.55 0.10 0.25', wash: '0.93 0.96 0.95',
}
const n2 = (n) => String(Number(n.toFixed(2)))
const T = (id, x, y, text, o = {}) => ({ id, x, y, text, ...o })
const BX = (id, x, y, w, h, color = 'wash') => ({ id, kind: 'rect', x, y, w, h, color })
const LN = (id, x, y, w) => ({ id, kind: 'rule', x, y, w })
const ARTBOX = (x, y, w, h, type = 'Layout', color = 'wash') => ({ kind: 'rect', artifact: true, artifactType: type, x, y, w, h, color })
const ARTTEXT = (text, x, y, type = 'Pagination', o = {}) => ({ kind: 'text', artifact: true, artifactType: type, text, x, y, size: 10, color: 'muted', ...o })
const FIG = (id, draw) => ({ id, kind: 'figure', draw })
const XOB = (id, form, dx = 0, dy = 0) => ({ id, kind: 'xobject', form, dx, dy })

// ---------- document builder ----------
function build(spec) {
  const w = new Writer()
  const opts = spec.builder ?? {}
  const catalogN = w.alloc(), pagesRootN = w.alloc(), infoN = w.alloc(), structRootN = w.alloc(), parentTreeN = w.alloc()

  // fonts
  const fontMap = new Map()
  const ttfs = []
  for (const f of spec.fonts ?? [{ res: 'F1', type: 'std', base: 'Helvetica' }, { res: 'F2', type: 'std', base: 'Helvetica-Bold' }]) {
    if (f.type === 'std') {
      const n = w.alloc()
      w.put(n, { Type: NM('Font'), Subtype: NM('Type1'), BaseFont: NM(f.base), Encoding: NM('WinAnsiEncoding') })
      fontMap.set(f.res, { n, kind: 'std' })
    } else {
      const ttf = startTtfFont(w, f)
      fontMap.set(f.res, ttf)
      ttfs.push(ttf)
    }
  }
  const encodeText = (fontName, text) => {
    const f = fontMap.get(fontName)
    if (f.kind === 'ttf') return { hex: true, out: f.textOf(text) }
    return { hex: false, out: literal(text) }
  }

  // form object numbers (content written later)
  const formMap = new Map()
  const formBodies = new Map() // name → {content string}
  for (const [name, def] of Object.entries(spec.forms ?? {})) {
    const n = w.alloc()
    formMap.set(name, { n, def })
  }

  // paint pages
  const mcidOwners = new Map()
  const pageRecords = []
  const annotRecords = []
  let spCounter = 0
  for (const [pi, page] of spec.pages.entries()) {
    const ops = []
    let mcid = 0
    const own = (id) => { mcidOwners.set(pi + ':' + mcid, id); const m = mcid; mcid++; return m }
    for (const block of page.blocks) {
      if (block.kind === 'xobject-own') {
        // form carries its own marked content; MCIDs belong to this page
        const ids = block.ids
        const nums = ids.map(own)
        const def = formMap.get(block.form).def
        formBodies.set(block.form, def.content(Object.fromEntries(ids.map((id, i) => [id, nums[i]]))))
        ops.push('q 1 0 0 1 ' + n2(block.dx ?? 0) + ' ' + n2(block.dy ?? 0) + ' cm /' + block.form + ' Do Q')
        continue
      }
      let mark
      if (block.artifact) {
        mark = '/Artifact << /Type /' + (block.artifactType ?? 'Pagination') + (block.artifactSubtype ? ' /Subtype /' + block.artifactSubtype : '') + ' >> BDC'
      } else {
        const m = own(block.id)
        mark = '/Span << /MCID ' + m + ' >> BDC'
      }
      ops.push(mark, 'q')
      if ((block.kind ?? 'text') === 'text') {
        const lines = Array.isArray(block.text) ? block.text : [block.text]
        const size = block.size ?? 12
        const lead = block.lead ?? size * 1.45
        lines.forEach((line, li) => {
          const y = block.y - li * lead
          ops.push('BT /' + (block.font ?? 'F1') + ' ' + size + ' Tf ' + (COLORS[block.color ?? 'ink']) + ' rg 1 0 0 1 ' + n2(block.x) + ' ' + n2(y) + ' Tm')
          const fnt = fontMap.get(block.font ?? 'F1')
          if (block.tj && typeof line === 'string' && line.length >= 14) {
            const mid = Math.floor(line.length * 0.55)
            if (fnt.kind === 'ttf') {
              ops.push('[<' + fnt.textOf(line.slice(0, mid)) + '> -60 <' + fnt.textOf(line.slice(mid)) + '>] TJ')
            } else {
              ops.push('[' + literal(line.slice(0, mid)) + ' -60 ' + literal(line.slice(mid)) + '] TJ')
            }
          } else if (fnt.kind === 'ttf') {
            ops.push('[<' + fnt.textOf(line) + '>] TJ')
          } else {
            ops.push(literal(line) + ' Tj')
          }
          ops.push('ET')
        })
      } else if (block.kind === 'spantext') {
        const size = block.size ?? 12
        const [before, spanText, after] = block.parts
        ops.push('BT /F1 ' + size + ' Tf ' + (COLORS[block.color ?? 'ink']) + ' rg 1 0 0 1 ' + n2(block.x) + ' ' + n2(block.y) + ' Tm')
        if (before) ops.push(literal(before) + ' Tj')
        const m = own(block.spanId)
        ops.push('/Span << /MCID ' + m + ' >> BDC')
        ops.push('/' + (block.spanFont ?? 'F2') + ' ' + size + ' Tf ' + (COLORS[block.spanColor ?? 'ink']) + ' rg 1 0 0 1 ' + n2(block.x + (block.spanDx ?? 0)) + ' ' + n2(block.y) + ' Tm')
        ops.push(literal(spanText) + ' Tj')
        ops.push('EMC')
        if (after) {
          ops.push('/F1 ' + size + ' Tf ' + (COLORS[block.color ?? 'ink']) + ' rg 1 0 0 1 ' + n2(block.x + (block.afterDx ?? 0)) + ' ' + n2(block.y) + ' Tm')
          ops.push(literal(after) + ' Tj')
        }
        ops.push('ET')
      } else if (block.kind === 'rect') {
        ops.push((COLORS[block.color ?? 'wash']) + ' rg ' + n2(block.x) + ' ' + n2(block.y) + ' ' + n2(block.w) + ' ' + n2(block.h) + ' re f')
      } else if (block.kind === 'rule') {
        ops.push('0.65 0.75 0.74 RG 0.9 w ' + n2(block.x) + ' ' + n2(block.y) + ' m ' + n2(block.x + block.w) + ' ' + n2(block.y) + ' l S')
      } else if (block.kind === 'figure') {
        ops.push(block.draw)
      } else if (block.kind === 'xobject') {
        ops.push('q 1 0 0 1 ' + n2(block.dx ?? 0) + ' ' + n2(block.dy ?? 0) + ' cm /' + block.form + ' Do Q')
      }
      ops.push('Q', 'EMC')
    }
    const annots = []
    for (const a of page.annotations ?? []) {
      const n = w.alloc()
      const rec = { ...a, n, key: spCounter++, page: pi }
      annots.push(rec)
      annotRecords.push(rec)
    }
    pageRecords.push({ pageN: 0, contentN: 0, structParents: spCounter - (annots.length ? annots.length : 0) - mcid, ops, mcidCount: mcid, annots, pi, mcids: mcid })
  }

  // fix structParents bookkeeping: page owns keys [base, base+mcidCount+annots)
  {
    let base = 0
    for (const pr of pageRecords) {
      pr.structParents = base
      const span = pr.mcids + pr.annots.length
      for (const a of pr.annots) a.key = base + pr.mcids + pr.annots.indexOf(a)
      base += span
    }
    spCounter = base
  }

  for (const ttf of ttfs) ttf.finalize()

  // structure tree
  const elemNums = new Map()
  const mcidOf = (blockId) => {
    for (const [key, id] of mcidOwners) if (id === blockId) { const [p, m] = key.split(':').map(Number); return { page: p, mcid: m } }
    return null
  }
  const elemN = (id) => { if (!elemNums.has(id)) elemNums.set(id, w.alloc()); return elemNums.get(id) }
  function buildNode(node, parentN) {
    const n = elemN(node.id)
    const kids = []
    let firstPage = node.page ?? null
    for (const k of node.kids) {
      if (k.block !== undefined) {
        const loc = mcidOf(k.block)
        if (!loc) throw Error(spec.title + ': block not painted: ' + k.block)
        if (firstPage == null) firstPage = loc.page
        kids.push(NUM(loc.mcid))
      } else if (k.mcr !== undefined) {
        const loc = mcidOf(k.mcr)
        kids.push({ __dict: { Type: NM('MCR'), Pg: R(0), MCID: NUM(loc.mcid) } })
        kids[kids.length - 1].__dict.Pg = { __ref: -1 } // fixed later
        mcrFix.push({ kid: kids[kids.length - 1], page: loc.page })
      } else if (k.objr !== undefined) {
        const a = annotRecords.find((x) => x.id === k.objr)
        if (!a) throw Error('annotation not painted: ' + k.objr)
        kids.push({ __dict: { Type: NM('OBJR'), Pg: { __ref: -1 }, Obj: R(a.n) } })
        mcrFix.push({ kid: kids[kids.length - 1], page: a.page })
      } else if (k.id !== undefined) {
        buildNode(k, n)
        kids.push(R(elemN(k.id)))
      } else throw Error('bad struct kid')
    }
    const attrs = {}
    if (node.scope) { attrs.O = NM('Table'); attrs.Scope = NM(node.scope) }
    if (node.numbering) { attrs.O = NM('List'); attrs.ListNumbering = NM(node.numbering) }
    if (node.printField) { attrs.O = NM('PrintField'); attrs.Role = NM(node.printField); attrs.Desc = U16(node.desc ?? '') }
    if (node.checked) attrs.checked = NM(node.checked)
    const dict = {
      Type: NM('StructElem'), S: NM(node.role), P: R(parentN), K: AR(kids),
      Alt: node.alt !== undefined ? U16(node.alt) : undefined,
      ActualText: node.actual !== undefined ? U16(node.actual) : undefined,
      Lang: node.lang !== undefined ? U16(node.lang) : undefined,
      ID: node.structId !== undefined ? U16(node.structId) : undefined,
      A: Object.keys(attrs).length ? { __dict: attrs } : undefined,
    }
    structDicts.push({ n, dict, firstPage })
    return n
  }
  const structDicts = []
  const mcrFix = []
  const topKids = []
  for (const node of spec.struct) topKids.push(R(buildNode(node, structRootN)))

  // page numbers
  const pageNums = []
  const contentNums = []
  for (const pr of pageRecords) {
    pr.pageN = w.alloc()
    pr.contentN = w.alloc()
    pageNums.push(pr.pageN)
    contentNums.push(pr.contentN)
  }
  for (const fix of mcrFix) fix.kid.__dict.Pg = R(pageNums[fix.page])
  for (const sd of structDicts) sd.dict.Pg = R(pageNums[sd.firstPage ?? 0])
  for (const [n, dict] of structDicts.map((s) => [s.n, s.dict])) w.put(n, dict)

  // parent tree
  const nums = []
  function elemForBlock(id, nodes) {
    for (const nd of nodes) {
      for (const k of nd.kids) {
        if (k.block === id || k.mcr === id) return elemNums.get(nd.id)
        if (k.id !== undefined) { const r = elemForBlock(id, [k]); if (r) return r }
      }
    }
    return null
  }
  function elemForAnnot(id, nodes) {
    for (const nd of nodes) {
      for (const k of nd.kids) {
        if (k.objr === id) return elemNums.get(nd.id)
        if (k.id !== undefined) { const r = elemForAnnot(id, [k]); if (r) return r }
      }
    }
    return null
  }
  for (const [key, id] of mcidOwners) {
    const [pg, m] = key.split(':').map(Number)
    const el = elemForBlock(id, spec.struct)
    if (el == null) throw Error(spec.title + ': no element owns block ' + id)
    nums.push(pageRecords[pg].structParents + m, R(el))
  }
  for (const a of annotRecords) {
    const el = elemForAnnot(a.id, spec.struct)
    if (el == null) throw Error(spec.title + ': no element owns annotation ' + a.id)
    nums.push(a.key, R(el))
  }
  if (!spec.parentTreeKids) {
    w.put(parentTreeN, { Nums: AR(nums) })
  } else {
    const chunks = []
    for (let i = 0; i < nums.length; i += 12) {
      const slice = nums.slice(i, i + 12)
      if (!slice.length) break
      const keys = slice.filter((_, j) => j % 2 === 0)
      const cn = w.alloc()
      chunks.push({ n: cn, slice, min: Math.min(...keys), max: Math.max(...keys) })
    }
    for (const c of chunks) w.put(c.n, { Nums: AR(c.slice), Limits: AR([c.min, c.max]) })
    w.put(parentTreeN, { Kids: AR(chunks.map((c) => R(c.n))) })
  }

  // form bodies: generated content for each form; default content when none yet
  for (const [name, { n, def }] of formMap) {
    if (!formBodies.has(name)) formBodies.set(name, def.content({}))
    const body = 'q\n' + formBodies.get(name) + '\nQ'
    const res = { __dict: {} }
    res.__dict.Font = { __dict: Object.fromEntries([...fontMap].map(([k, f]) => [k, R(f.n)])) }
    if (def.forms) res.__dict.XObject = { __dict: Object.fromEntries(Object.entries(def.forms).map(([k]) => [k, R(formMap.get(k).n)])) }
    const buf = deflateSync(Buffer.from(body, 'latin1'))
    w.put(n, { Type: NM('XObject'), Subtype: NM('Form'), BBox: AR(def.bbox ?? [0, 0, 595, 842]), Resources: res, Length: buf.length, Filter: NM('FlateDecode') }, buf)
  }

  // pages + content streams
  for (const pr of pageRecords) {
    const own = {}
    if (!spec.inheritResources || formMap.size || pr.annots.length) {
      own.Font = { __dict: Object.fromEntries([...fontMap].map(([k, f]) => [k, R(f.n)])) }
      if (formMap.size) own.XObject = { __dict: Object.fromEntries([...formMap].map(([k, f]) => [k, R(f.n)])) }
    }
    w.put(pr.pageN, {
      Type: NM('Page'), Parent: R(pagesRootN), MediaBox: AR(spec.media ?? [0, 0, 595, 842]),
      Contents: R(pr.contentN), StructParents: pr.structParents, Tabs: NM('S'),
      Rotate: spec.pageRotate?.[pr.pi] !== undefined ? NUM(spec.pageRotate[pr.pi]) : undefined,
      Annots: pr.annots.length ? AR(pr.annots.map((a) => R(a.n))) : undefined,
      Resources: Object.keys(own).length ? { __dict: own } : undefined,
    })
    const buf = deflateSync(Buffer.from(pr.ops.join('\n'), 'latin1'))
    w.put(pr.contentN, { Length: buf.length, Filter: NM('FlateDecode') }, buf)
  }

  // annotations
  for (const a of annotRecords) {
    const dict = { Type: NM('Annot'), Subtype: NM(a.subtype), Rect: AR(a.rect), P: R(pageNums[a.page]), F: 4, StructParent: a.key, Contents: U16(a.contents ?? '') }
    if (a.subtype === 'Link') { dict.Border = AR([0, 0, 0]); dict.Dest = AR([R(pageNums[a.page]), NM('XYZ'), 'null', NUM(a.target), 'null']) }
    if (a.subtype === 'Text') {
      const apN = w.addContent({ Type: NM('XObject'), Subtype: NM('Form'), BBox: AR([0, 0, 16, 16]) }, 'q 0.1 0.2 0.2 RG 1 w 3 8 10 6 re S Q')
      dict.Name = NM('Comment')
      dict.AP = { __dict: { N: R(apN) } }
    }
    w.put(a.n, dict)
  }

  const sharedRes = { __dict: { Font: { __dict: Object.fromEntries([...fontMap].map(([k, f]) => [k, R(f.n)])) } } }
  w.put(pagesRootN, spec.inheritResources
    ? { Type: NM('Pages'), Count: spec.pages.length, Kids: AR(pageNums.map((n) => R(n))), Resources: sharedRes }
    : { Type: NM('Pages'), Count: spec.pages.length, Kids: AR(pageNums.map((n) => R(n))) })

  const metaN = w.addContent({ Type: NM('Metadata'), Subtype: NM('XML') }, xmp(spec), { compress: false, utf8: true })
  w.put(structRootN, {
    Type: NM('StructTreeRoot'), K: AR(topKids), ParentTree: R(parentTreeN), ParentTreeNextKey: spCounter,
    RoleMap: spec.roleMap ? { __dict: Object.fromEntries(Object.entries(spec.roleMap).map(([k, v]) => [k, NM(v)])) } : undefined,
  })
  w.put(catalogN, {
    Type: NM('Catalog'), Pages: R(pagesRootN), StructTreeRoot: R(structRootN),
    MarkInfo: { __dict: { Marked: B(true) } }, Lang: U16(spec.lang ?? 'de-CH'),
    ViewerPreferences: { __dict: { DisplayDocTitle: B(true) } }, Metadata: R(metaN),
  })
  w.put(infoN, { Title: U16(spec.title), Author: U16('Prüfabteilung Testdaten') })
  return w.finish(catalogN, infoN, opts)
}

function xmp(spec) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<pdfuaid:part>1</pdfuaid:part>',
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + esc(spec.title) + '</rdf:li></rdf:Alt></dc:title>',
    '<dc:creator><rdf:Seq><rdf:li>Prüfabteilung Testdaten</rdf:li></rdf:Seq></dc:creator>',
    '</rdf:Description></rdf:RDF></x:xmpmeta>', '<?xpacket end="w"?>', '',
  ].join('\n')
}

// ---------- embedded TrueType ----------
function startTtfFont(w, f) {
  const bytes = readFileSync(join(here, 'assets', f.file))
  const u16 = (i) => bytes.readUInt16BE(i), u32 = (i) => bytes.readUInt32BE(i), s16 = (i) => bytes.readInt16BE(i)
  const tables = new Map(Array.from({ length: u16(4) }, (_, i) => {
    const p = 12 + i * 16
    return [bytes.toString('ascii', p, p + 4), u32(p + 8)]
  }))
  const head = tables.get('head'), cmap = tables.get('cmap'), hhea = tables.get('hhea'), hmtx = tables.get('hmtx')
  const units = u16(head + 18)
  const scale = (n) => Math.round(n * 1000 / units)
  const numH = u16(hhea + 34)
  const widthOf = (gid) => scale(u16(hmtx + Math.min(gid, numH - 1) * 4))
  let cmap4 = null
  for (let i = 0; i < u16(cmap + 2); i++) {
    const rec = cmap + 4 + i * 8
    const platform = u16(rec), encoding = u16(rec + 2)
    if (platform === 3 && encoding === 1 && u16(cmap + u32(rec + 4)) === 4) { cmap4 = cmap + u32(rec + 4); break }
  }
  if (cmap4 == null) {
    for (let i = 0; i < u16(cmap + 2); i++) {
      const rec = cmap + 4 + i * 8
      const p = cmap + u32(rec + 4)
      if (u16(p) === 4) { cmap4 = p; break }
    }
  }
  const segCount = u16(cmap4 + 6) / 2
  const endBase = cmap4 + 14, startBase = endBase + segCount * 2 + 2, deltaBase = startBase + segCount * 2, rangeBase = deltaBase + segCount * 2
  const gidOf = (c) => {
    for (let i = 0; i < segCount; i++) {
      if (c < u16(startBase + i * 2) || c > u16(endBase + i * 2)) continue
      const ro = u16(rangeBase + i * 2)
      const idx = ro ? u16(rangeBase + i * 2 + ro + (c - u16(startBase + i * 2)) * 2) : c
      return idx ? (idx + s16(deltaBase + i * 2)) & 0xffff : 0
    }
    return 0
  }
  const used = new Map()
  const textOf = (s) => {
    let hex = ''
    for (const ch of s) {
      const c = ch.codePointAt(0)
      const gid = gidOf(c)
      if (!gid) throw Error('glyph missing for ' + ch)
      if (used.has(gid) && used.get(gid) !== c) throw Error('glyph reuse')
      used.set(gid, c)
      hex += hex4(gid)
    }
    return hex
  }
  const fontName = 'TTTEST+' + f.name
  const ffN = w.alloc()
  w.objs[ffN] = { n: ffN, dict: { Length1: bytes.length, Length: bytes.length }, stream: bytes }
  const fdN = w.alloc()
  w.put(fdN, {
    Type: NM('FontDescriptor'), FontName: NM(fontName), Flags: 32,
    FontBBox: AR([scale(s16(head + 36)), scale(s16(head + 38)), scale(s16(head + 40)), scale(s16(head + 42))]),
    ItalicAngle: 0, Ascent: scale(s16(hhea + 4)), Descent: scale(s16(hhea + 6)), CapHeight: 700, StemV: 80, FontFile2: R(ffN),
  })
  const cidN = w.alloc(), cid = w.alloc(), t0 = w.alloc()
  const finalize = () => {
    const gids = [...used.keys()].sort((a, b) => a - b)
    const toUni = ['%CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap', '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def', '/CMapName /Test-UCS def', '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange',
      gids.length + ' beginbfchar', ...gids.map((g) => '<' + hex4(g) + '> <' + hex4(used.get(g)) + '>'), 'endbfchar',
      'endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', ''].join('\n')
    w.objs[cidN] = { n: cidN, dict: { Length: Buffer.from(toUni).length }, stream: Buffer.from(toUni) }
    w.put(cid, {
      Type: NM('Font'), Subtype: NM('CIDFontType2'), BaseFont: NM(fontName),
      CIDSystemInfo: { __dict: { Registry: 'Adobe', Ordering: 'Identity', Supplement: 0 } },
      FontDescriptor: R(fdN), CIDToGIDMap: NM('Identity'), DW: 1000,
      W: AR(gids.flatMap((g) => [g, AR([widthOf(g)])])),
    })
    w.put(t0, {
      Type: NM('Font'), Subtype: NM('Type0'), BaseFont: NM(fontName), Encoding: NM('Identity-H'),
      DescendantFonts: AR([R(cid)]), ToUnicode: R(cidN),
    })
  }
  return { n: t0, kind: 'ttf', textOf, finalize }
}

// ---------- the 20 files ----------
function* specs() {
  const stdFonts = [
    { res: 'F1', type: 'std', base: 'Helvetica' },
    { res: 'F2', type: 'std', base: 'Helvetica-Bold' },
  ]

  // 1: classic xref; 3 pages; quotes, callout trap, formula, note, reference, two columns.
  yield {
    title: 'Gemeinde Waldplan | Gartengruppe im Frühling', lang: 'de-CH', builder: {},
    pages: [
      {
        blocks: [
          T('mast', 48, 800, 'Gemeinde Waldplan', { font: 'F2', size: 11, color: 'accent' }),
          T('title', 48, 760, 'Gartengruppe im Frühling', { font: 'F2', size: 26 }),
          T('intro', 48, 710, ['Die Gartengruppe trifft sich ab März am ersten', 'Samstag des Monats im Pflanzhof.'], { tj: true }),
          ARTBOX(48, 470, 237, 150), ARTBOX(310, 470, 237, 150),
          T('h-l', 62, 585, '1. Anmeldung', { font: 'F2', size: 15, color: 'accent' }),
          T('b-l', 62, 550, ['Melden Sie sich am Schalter.', 'Bringen Sie die Bestätigung mit.'], { size: 11, lead: 15 }),
          T('h-r', 324, 585, '2. Erste Pflanzung', { font: 'F2', size: 15, color: 'accent' }),
          T('b-r', 324, 550, ['Setzen Sie die Jungpflanzen', 'nach dem Frosttermin.'], { size: 11, lead: 15 }),
          T('callout', 48, 420, 'Bringen Sie feste Gartenschuhe mit.', { font: 'F2', size: 13 }),
          T('callout-body', 48, 390, 'Der Boden im Pflanzhof ist im Frühling noch weich.', { size: 12 }),
          T('quote', 48, 300, ['„Ein eigenes Beet verbindet die Nachbarn', 'wie kein anderes Projekt.“'], { tj: true }),
          T('attrib', 48, 262, '— Aus der Beitrittserklärung der Gruppe'),
          ARTTEXT('Seite 1', 516, 40, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
      {
        blocks: [
          T('h2', 48, 750, 'Beiträge der Gruppe', { font: 'F2', size: 17, color: 'accent' }),
          T('caption', 48, 705, 'Tabelle 1: Beiträge pro Beet und Jahr', { font: 'F2', size: 12 }),
          ARTBOX(48, 610, 480, 30),
          T('c-0-0', 60, 628, 'Beetgrösse', { font: 'F2', size: 12 }),
          T('c-0-1', 320, 628, 'Beitrag', { font: 'F2', size: 12 }),
          T('c-1-0', 60, 590, 'Klein (4 m²)'), T('c-1-1', 320, 590, 'CHF 25'),
          T('c-2-0', 60, 556, 'Gross (8 m²)'), T('c-2-1', 320, 556, 'CHF 40'),
          T('formula', 48, 470, 'F = 12 * P + R', { font: 'F2', size: 19 }),
          T('formula-note', 48, 430, 'Dabei ist F der Jahresbeitrag, P die Zahl der Parzellen und R die Reservekasse.'),
          T('marker', 470, 432, '(1)', { size: 10, font: 'F2' }),
          T('note-text', 48, 120, ['(1) Die Reservekasse wird am Jahresende unter', 'allen aktiven Mitgliedern verteilt.'], { size: 11 }),
          ARTTEXT('Seite 2', 516, 40, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
      {
        blocks: [
          T('h3', 48, 750, 'Quellen und Ansprechperson', { font: 'F2', size: 17, color: 'accent' }),
          T('body', 48, 700, 'Die Gebührenordnung beruht auf dem Reglement der Gartengruppe.', { tj: true }),
          T('ref-marker', 210, 702, '[K]', { size: 10, font: 'F2' }),
          T('source', 48, 640, '[K] Reglement der Gartengruppe, Abschnitt 3: Beiträge.'),
          ARTTEXT('Seite 3', 516, 40, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'mast-p', role: 'P', kids: [{ block: 'mast' }] },
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'h-l' }] },
          { id: 'bl', role: 'P', kids: [{ block: 'b-l' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'h-r' }] },
          { id: 'br', role: 'P', kids: [{ block: 'b-r' }] },
        ] },
        { id: 'callout-p', role: 'P', kids: [{ block: 'callout' }] },
        { id: 'callout-body-p', role: 'P', kids: [{ block: 'callout-body' }] },
        { id: 'quote-bq', role: 'BlockQuote', kids: [
          { id: 'quote-p', role: 'P', kids: [{ block: 'quote' }] },
          { id: 'attrib-p', role: 'P', kids: [{ block: 'attrib' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', kids: [{ block: 'h2' }] },
          { id: 'caption-c', role: 'Caption', kids: [{ block: 'caption' }] },
          { id: 'table', role: 'Table', page: 1, kids: [
            { id: 'thead', role: 'THead', page: 1, kids: [{ id: 'tr0', role: 'TR', page: 1, kids: [
              { id: 'th-0', role: 'TH', page: 1, scope: 'Column', kids: [{ block: 'c-0-0', page: 1 }] },
              { id: 'th-1', role: 'TH', page: 1, scope: 'Column', kids: [{ block: 'c-0-1', page: 1 }] },
            ] }] },
            { id: 'tbody', role: 'TBody', page: 1, kids: [
              { id: 'tr1', role: 'TR', page: 1, kids: [
                { id: 'td-1-0', role: 'TD', page: 1, kids: [{ block: 'c-1-0', page: 1 }] },
                { id: 'td-1-1', role: 'TD', page: 1, kids: [{ block: 'c-1-1', page: 1 }] },
              ] },
              { id: 'tr2', role: 'TR', page: 1, kids: [
                { id: 'td-2-0', role: 'TD', page: 1, kids: [{ block: 'c-2-0', page: 1 }] },
                { id: 'td-2-1', role: 'TD', page: 1, kids: [{ block: 'c-2-1', page: 1 }] },
              ] },
            ] },
          ] },
          { id: 'formula-f', role: 'Formula', page: 1, alt: 'F gleich zwölf mal P plus R.', kids: [{ block: 'formula', page: 1 }] },
          { id: 'fnote-p', role: 'P', page: 1, kids: [{ block: 'formula-note', page: 1 }, { id: 'marker-r', role: 'Reference', page: 1, kids: [{ block: 'marker', page: 1 }] }] },
          { id: 'note-n', role: 'Note', page: 1, structId: 'n-1', kids: [{ block: 'note-text', page: 1 }] },
        ] },
        { id: 'page3', role: 'Sect', page: 2, kids: [
          { id: 'h3-h', role: 'H2', page: 2, kids: [{ block: 'h3', page: 2 }] },
          { id: 'body-p', role: 'P', page: 2, kids: [{ block: 'body', page: 2 }, { block: 'ref-marker', page: 2 }] },
          { id: 'source-p', role: 'P', page: 2, kids: [{ block: 'source', page: 2 }] },
        ] },
      ] },
    ],
  }

  // 2: xref stream + object streams; 4 pages; MCID restart; MCR across pages; list.
  yield {
    title: 'Amt Reustalbach | Kurse im Bürgerhaus', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Kurse im Bürgerhaus', { font: 'F2', size: 26 }),
          T('intro', 48, 715, 'Das Bürgerhaus bietet drei Kurse für Einwohnerinnen an.', { tj: true }),
          T('p2a', 48, 640, 'Die Anmeldung erfolgt an der Museumskasse im Erdgeschoss.'),
        ],
      },
      {
        blocks: [
          T('p2b', 48, 760, 'Bei grosser Nachfrage entscheidet die Eingangsreihenfolge.'),
          T('steps-head', 48, 680, 'So melden Sie sich an', { font: 'F2', size: 15, color: 'accent' }),
          T('l0', 68, 640, '1.', { font: 'F2', color: 'accent' }), T('t0', 92, 640, 'Zahlungsbeleg an der Kasse abholen.'),
          T('l1', 68, 600, '2.', { font: 'F2', color: 'accent' }), T('t1', 92, 600, 'Kursbestätigung abwarten.'),
          T('l2', 68, 560, '3.', { font: 'F2', color: 'accent' }), T('t2', 92, 560, 'Beleg und Bestätigung zum ersten Termin mitbringen.'),
          T('p2c', 48, 460, 'Getränke sind im Kursgeld nicht enthalten.'),
        ],
      },
      {
        blocks: [
          T('coltitle', 48, 750, 'Abendkurse im Überblick', { font: 'F2', size: 17, color: 'accent' }),
          T('cl', 48, 700, ['Der Töpferkurs findet im Atelier statt.', 'Material wird gestellt.'], { size: 11, lead: 15 }),
          T('cr', 310, 700, ['Der Zeichnungskurs umfasst zehn Abende.', 'Eigene Stifte willkommen.'], { size: 11, lead: 15 }),
          T('cl2', 48, 560, 'Anmeldeschluss ist in beiden Fällen der letzte Freitag im Februar.', { tj: true }),
        ],
      },
      {
        blocks: [
          T('end', 48, 740, 'Wir freuen uns auf Ihre Teilnahme.', { font: 'F2', size: 14 }),
          T('endb', 48, 690, 'Bei Fragen wenden Sie sich an die Kursverwaltung.'),
          ARTTEXT('Reustalbach | 4', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'cross-p', role: 'P', kids: [{ block: 'p2a' }, { mcr: 'p2b' }] },
        { id: 'steps', role: 'Sect', page: 1, kids: [
          { id: 'steps-h', role: 'H2', page: 1, kids: [{ block: 'steps-head', page: 1 }] },
          { id: 'list', role: 'L', page: 1, numbering: 'Decimal', kids: [
            { id: 'li0', role: 'LI', page: 1, kids: [
              { id: 'lbl0', role: 'Lbl', page: 1, kids: [{ block: 'l0', page: 1 }] },
              { id: 'lb0', role: 'LBody', page: 1, kids: [{ block: 't0', page: 1 }] },
            ] },
            { id: 'li1', role: 'LI', page: 1, kids: [
              { id: 'lbl1', role: 'Lbl', page: 1, kids: [{ block: 'l1', page: 1 }] },
              { id: 'lb1', role: 'LBody', page: 1, kids: [{ block: 't1', page: 1 }] },
            ] },
            { id: 'li2', role: 'LI', page: 1, kids: [
              { id: 'lbl2', role: 'Lbl', page: 1, kids: [{ block: 'l2', page: 1 }] },
              { id: 'lb2', role: 'LBody', page: 1, kids: [{ block: 't2', page: 1 }] },
            ] },
          ] },
          { id: 'p2c-p', role: 'P', page: 1, kids: [{ block: 'p2c', page: 1 }] },
        ] },
        { id: 'page3', role: 'Sect', page: 2, kids: [
          { id: 'coltitle-h', role: 'H2', page: 2, kids: [{ block: 'coltitle', page: 2 }] },
          { id: 'cl-p', role: 'P', page: 2, kids: [{ block: 'cl', page: 2 }] },
          { id: 'cr-p', role: 'P', page: 2, kids: [{ block: 'cr', page: 2 }] },
          { id: 'cl2-p', role: 'P', page: 2, kids: [{ block: 'cl2', page: 2 }] },
        ] },
        { id: 'page4', role: 'Sect', page: 3, kids: [
          { id: 'end-p', role: 'P', page: 3, kids: [{ block: 'end', page: 3 }] },
          { id: 'endb-p', role: 'P', page: 3, kids: [{ block: 'endb', page: 3 }] },
        ] },
      ] },
    ],
  }

  // 3: xref stream + objstm + parentTreeKids; nested form XObjects; link + OBJR; note.
  yield {
    title: 'Ville de Clairose | Accès au dépôt vert', lang: 'fr-CH',
    builder: { objectStreams: true, xrefStream: true },
    parentTreeKids: true,
    forms: {
      band: {
        bbox: [0, 0, 595, 60],
        content: () => 'q 0.06 0.34 0.36 rg 48 0 499 12 re f Q',
        forms: { logo: {} },
      },
      logo: {
        bbox: [0, 0, 60, 60], matrix: '1 0 0 1 48 780',
        content: () => 'q 0.06 0.34 0.36 RG 4 w 10 30 m 30 10 l 50 30 l 30 50 l h S Q',
      },
    },
    pages: [
      {
        blocks: [
          XOB('band-fig', 'band', 0, 780),
          T('title', 48, 745, 'Accès au dépôt vert', { font: 'F2', size: 24 }),
          T('intro', 48, 695, 'Le dépôt vert ouvre ses portes chaque samedi matin.', { tj: true }),
          { kind: 'spantext', id: 'link-para', y: 640, x: 48, parts: ['Le règlement complet est disponible ', 'en ligne', '.'], spanId: 'link-span', spanDx: 300, afterDx: 356 },
          T('icon-caption', 48, 610, 'Le schéma ci-dessous indique le chemin piéton.'),
          FIG('plan', 'q 0.06 0.34 0.36 RG 2.5 w 80 470 m 80 560 l 200 560 l 200 500 l 320 500 l S Q'),
          T('fee', 48, 400, 'Dépôt: CHF 10 (1)'),
          T('marker', 150, 402, '(1)', { size: 10, font: 'F2' }),
        ],
        annotations: [
          { id: 'link', subtype: 'Link', rect: [48, 630, 380, 650], contents: 'Règlement complet en ligne.', target: 400 },
        ],
      },
      {
        blocks: [
          T('note-text', 48, 700, '(1) Le dépôt est gratuit pour les détenteurs de la carte locale.'),
          T('hours', 48, 600, 'Samedi de 8 h à 11 h 30.'),
          ARTTEXT('Clairose | 2', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'band-f', role: 'Figure', kids: [{ block: 'band-fig' }], alt: 'Bandeau vert décoratif avec le logo de la ville.' },
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'link-el', role: 'Link', alt: 'Règlement complet en ligne. Le document décrit aussi le chemin piéton.', kids: [{ block: 'link-span' }, { objr: 'link' }] },
        { id: 'link-para-p', role: 'P', kids: [{ block: 'link-para' }] },
        { id: 'icon-cap-p', role: 'P', kids: [{ block: 'icon-caption' }] },
        { id: 'plan-f', role: 'Figure', alt: 'Un chemin piéton part à gauche, monte, puis rejoint le dépôt à droite.', kids: [{ block: 'plan' }] },
        { id: 'fee-p', role: 'P', kids: [{ block: 'fee' }, { id: 'marker-r', role: 'Reference', kids: [{ block: 'marker' }] }] },
        { id: 'note-n', role: 'Note', page: 1, structId: 'note-1', kids: [{ block: 'note-text', page: 1 }] },
        { id: 'hours-p', role: 'P', page: 1, kids: [{ block: 'hours', page: 1 }] },
      ] },
    ],
  }

  // 4: embedded TrueType Identity-H; 3 pages; hex strings; TJ.
  yield {
    title: 'Stadt Grüntal | Hallenbad öffnet früher', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    fonts: [
      { res: 'F1', type: 'ttf', file: 'LiberationSans-Regular.ttf', name: 'MineSans' },
      { res: 'F2', type: 'ttf', file: 'LiberationSans-Bold.ttf', name: 'MineSans' },
    ],
    pages: [
      {
        blocks: [
          T('mast', 48, 800, 'Stadt Grüntal', { font: 'F2', size: 11, color: 'accent' }),
          T('title', 48, 755, 'Hallenbad öffnet früher', { font: 'F2', size: 26 }),
          T('intro', 48, 705, ['Das Hallenbad öffnet ab März um 6:30 Uhr.', 'Frühschwimmer zahlen den halben Eintritt.'], { tj: true }),
          ARTBOX(48, 480, 237, 140), ARTBOX(310, 480, 237, 140),
          T('hl', 62, 590, 'Vormittag', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 555, ['Montag bis Freitag,', '6:30 bis 11:00 Uhr.'], { size: 11, lead: 15 }),
          T('hr', 324, 590, 'Nachmittag', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 555, ['Montag bis Freitag,', '13:00 bis 21:00 Uhr.'], { size: 11, lead: 15 }),
          T('warn', 48, 420, 'Schwimmer ohne Badekappen zahlen keine Kaution.', { font: 'F2', size: 12 }),
          T('warnb', 48, 390, 'Kappen sind am Empfang erhältlich.'),
          ARTTEXT('Grüntal | 1', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
      {
        blocks: [
          T('h2', 48, 750, 'Sauna und Ruhebereich', { font: 'F2', size: 17, color: 'accent' }),
          T('body', 48, 700, ['Die Sauna ist ab 16:00 Uhr geöffnet.', 'Handtücher bringt jede Person selbst mit.'], { tj: true }),
          T('formula', 48, 560, 'E = 3 * K + 5', { font: 'F2', size: 18 }),
          T('fnote', 48, 520, 'E ist der Eintrittspreis, K die Zahl der Kurse und 5 die Saunapauschale.'),
        ],
      },
      {
        blocks: [
          T('h3', 48, 750, 'Hinweis für Vereine', { font: 'F2', size: 17, color: 'accent' }),
          T('b3', 48, 700, 'Vereine melden sich zwei Wochen im Voraus bei der Badeverwaltung.', { tj: true }),
          ARTTEXT('Grüntal | 3', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'mast-p', role: 'P', kids: [{ block: 'mast' }] },
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'warn-p', role: 'P', kids: [{ block: 'warn' }] },
        { id: 'warnb-p', role: 'P', kids: [{ block: 'warnb' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'body-p', role: 'P', page: 1, kids: [{ block: 'body', page: 1 }] },
          { id: 'formula-f', role: 'Formula', page: 1, alt: 'E gleich drei mal K plus fünf.', kids: [{ block: 'formula', page: 1 }] },
          { id: 'fnote-p', role: 'P', page: 1, kids: [{ block: 'fnote', page: 1 }] },
        ] },
        { id: 'page3', role: 'Sect', page: 2, kids: [
          { id: 'h3-h', role: 'H2', page: 2, kids: [{ block: 'h3', page: 2 }] },
          { id: 'b3-p', role: 'P', page: 2, kids: [{ block: 'b3', page: 2 }] },
        ] },
      ] },
    ],
  }

  // 5: classic xref, inherited resources; escaped literal strings.
  yield {
    title: 'Gemeinde Feldbach | Fundbüro öffnet samstags', lang: 'de-CH', builder: {},
    inheritResources: true,
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Fundbüro öffnet samstags', { font: 'F2', size: 26 }),
          T('intro', 48, 710, 'Ab Januar ist das Fundbüro auch am Samstag (10 bis 12 Uhr) geöffnet.', { tj: true }),
          T('q1', 48, 620, '„Fundgegenstände werden nach drei Monaten versteigert.“'),
          T('q2', 48, 580, 'Die Versteigerung ist öffentlich; Zutritt ist kostenlos.'),
          ARTBOX(48, 380, 237, 120), ARTBOX(310, 380, 237, 120),
          T('hl', 62, 470, 'Abgabe', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 440, 'Funde geben Sie beim Empfang ab.'),
          T('hr', 324, 470, 'Abholung', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 440, 'Legen Sie eine Beschreibung bei.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Öffnungszeiten', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Dienstag bis Freitag: 8 bis 11:30 Uhr. Samstag: 10 bis 12 Uhr.', { tj: true }),
          ARTTEXT('Feldbach | 2', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'quote', role: 'BlockQuote', kids: [
          { id: 'q1-p', role: 'P', kids: [{ block: 'q1' }] },
          { id: 'q2-p', role: 'P', kids: [{ block: 'q2' }] },
        ] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 6: color legend with ActualText on colored items (04-001 trap, correct).
  yield {
    title: 'Commune de Rochebleue | État des sentiers', lang: 'fr-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'État des sentiers de randonnée', { font: 'F2', size: 24 }),
          T('legend', 48, 705, 'Vert : sentier ouvert. Bordeaux : sentier fermé.', { tj: true }),
          ARTBOX(48, 560, 237, 90), ARTBOX(310, 560, 237, 90),
          T('s1', 62, 600, 'Sentier de la combe', { font: 'F2', color: 'green' }),
          T('s2', 324, 600, 'Sentier des crêtes', { font: 'F2', color: 'burgundy' }),
          T('body', 48, 470, 'Les cartes des sentiers sont affichées à l’entrée du bureau.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Mise à jour hebdomadaire', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'L’état est vérifié chaque lundi matin.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'legend-p', role: 'P', kids: [{ block: 'legend' }] },
        { id: 's1-p', role: 'P', kids: [{ block: 's1' }], actual: 'Sentier de la combe : ouvert.' },
        { id: 's2-p', role: 'P', kids: [{ block: 's2' }], actual: 'Sentier des crêtes : fermé.' },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 7: caption + figure; body reference to a figure; ornament artifact (01-001 trap).
  yield {
    title: 'Bezirk Nebeltal | Türöffnung der Turnhalle', lang: 'de-CH',
    builder: {},
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Türöffnung der Turnhalle', { font: 'F2', size: 25 }),
          T('intro', 48, 710, ['Ab Montag gilt ein neuer Schlüsselplan für die Turnhalle.', 'Abbildung 4 zeigt die neuen Öffnungszeiten im Überblick.'], { tj: true }),
          FIG('plan', 'q 0.06 0.34 0.36 RG 2.5 w 120 480 m 120 560 l 260 560 l 260 480 l h S Q'),
          T('caption', 120, 430, 'Abbildung 3: Lageplan der Türen'),
          { kind: 'text', artifact: true, artifactType: 'Layout', text: '•  •  •', x: 280, y: 380, font: 'F2', size: 12, color: 'muted' },
          T('after', 48, 320, 'Der Nebenraum bleibt während der Ferienschaft geschlossen.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Schlüsselabholung', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Schlüssel werden nur gegen Ausweis abgegeben.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'plan-f', role: 'Figure', alt: 'Ein Rechteck markiert die Haupteingangstür an der Nordseite.', kids: [{ block: 'plan' }] },
        { id: 'caption-c', role: 'Caption', kids: [{ block: 'caption' }] },
        { id: 'after-p', role: 'P', kids: [{ block: 'after' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 8: page furniture everywhere; bold accent lead-in trap ("Wichtig:").
  yield {
    title: 'Dienststellenwegweiser Blattwald', lang: 'de-CH', builder: {},
    pages: [
      {
        blocks: [
          ARTTEXT('3', 530, 800, 'Pagination', { artifactSubtype: 'Header' }),
          T('title', 48, 760, 'Winterdienst Blattwald', { font: 'F2', size: 26 }),
          T('wichtig', 48, 700, 'Wichtig:', { font: 'F2', size: 14, color: 'accent' }),
          T('w-body', 48, 670, 'Räumen Sie die Trottoirspaliere bis 7 Uhr, wenn der Streudiienst ausrückt.', { tj: true }),
          ARTBOX(48, 480, 237, 130), ARTBOX(310, 480, 237, 130),
          T('hl', 62, 580, 'Streudiienst', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 548, ['Einsatz ab 5 cm Neuschnee.', 'Route Nord zuerst.'], { size: 11, lead: 15 }),
          T('hr', 324, 580, 'Sanddepot', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 548, ['Abholung nur mit Ausweis.', 'Schaufeln nicht inklusive.'], { size: 11, lead: 15 }),
          ARTTEXT('Dienststellenwegweiser | 1', 60, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Meldung von Behinderungen', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Blockierte Zufahrten melden Sie beim Wachdienst.', { tj: true }),
          ARTTEXT('Dienststellenwegweiser | 2', 60, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'wichtig-p', role: 'P', kids: [{ block: 'wichtig' }] },
        { id: 'w-body-p', role: 'P', kids: [{ block: 'w-body' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 9: rules under headings; PrintField forms (correct 24-001); parentTreeKids.
  yield {
    title: 'Gemeinde Steinbruck | Anmeldung am Zeugnisbüro', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true }, parentTreeKids: true,
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Anmeldung am Zeugnisbüro', { font: 'F2', size: 24 }),
          T('h2', 48, 700, 'Persönliche Angaben', { font: 'F2', size: 16, color: 'accent' }),
          T('field-label', 48, 640, 'Vorname (in Druckbuchstaben)'),
          T('checkbox-label', 48, 540, 'Zustellung per Post erwünscht'),
          FIG('box', 'q 0.1 0.14 0.18 RG 1 w 260 536 14 14 re S Q'),
          T('field-label2', 48, 480, 'Telefonnummer (für Rückfragen)'),
          T('b1', 48, 380, 'Die Angaben werden nur für die Zustellung verwendet.', { tj: true }),
        ],
      },
      {
        blocks: [
          T('h3', 48, 740, 'Weiterleitung', { font: 'F2', size: 16, color: 'accent' }),
          T('b2', 48, 690, 'Abgeschlossene Anmeldungen gehen wöchentlich an das Amt.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'h2-h', role: 'H2', kids: [{ block: 'h2' }] },
        { id: 'field1', role: 'Form', printField: 'tv', desc: 'Vorname', kids: [{ block: 'field-label' }] },
        { id: 'field2', role: 'Form', printField: 'cb', desc: 'Zustellung per Post', checked: 'off', kids: [{ block: 'checkbox-label' }, { block: 'box' }] },
        { id: 'field3', role: 'Form', printField: 'tv', desc: 'Telefonnummer', kids: [{ block: 'field-label2' }] },
        { id: 'b1-p', role: 'P', kids: [{ block: 'b1' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h3-h', role: 'H2', page: 1, kids: [{ block: 'h3', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 10: decorative wave artifact; ornament dots; running head digits; real figure.
  yield {
    title: 'District of Harrowmere | Ferry winter timetable', lang: 'en-CH', builder: {},
    pages: [
      {
        blocks: [
          ARTTEXT('5', 530, 800, 'Pagination', { artifactSubtype: 'Header' }),
          T('title', 48, 760, 'Ferry winter timetable', { font: 'F2', size: 25 }),
          T('intro', 48, 710, 'Crossings run every forty minutes between the two banks.', { tj: true }),
          { kind: 'figure', artifact: true, artifactType: 'Layout', draw: 'q 0.72 0.81 0.81 RG 3 w 60 500 m 100 540 l 140 500 l 180 540 l 220 500 l 260 540 l 300 500 l 340 540 l 380 500 l S Q' },
          T('legend', 48, 430, 'The sketch shows the crossing pattern during flood tide.'),
          FIG('plan', 'q 0.06 0.34 0.36 RG 2 w 100 300 m 100 380 l 300 380 l S Q'),
          T('plan-cap', 48, 260, 'Figure 2: route of the flood-tide crossing'),
          { kind: 'text', artifact: true, artifactType: 'Layout', text: '•  •  •', x: 280, y: 210, font: 'F2', size: 12, color: 'muted' },
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Tickets and passes', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Season passes are stamped at the harbour office.', { tj: true }),
          ARTTEXT('Harrowmere | 2', 460, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'legend-p', role: 'P', kids: [{ block: 'legend' }] },
        { id: 'plan-f', role: 'Figure', alt: 'The route leaves the west bank northwards, then turns east.', kids: [{ block: 'plan' }] },
        { id: 'plan-cap-c', role: 'Caption', kids: [{ block: 'plan-cap' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 11: English doc, French quoted section with proper /Lang; attribution inside quote envelope.
  yield {
    title: 'Borough of Elmshaw | Allotment water rules', lang: 'en-CH',
    builder: { xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Allotment water rules', { font: 'F2', size: 25 }),
          T('intro', 48, 710, 'Sprinklers may only run before nine in the morning.', { tj: true }),
          T('label', 48, 640, 'Extract from the French notice', { font: 'F2', size: 14, color: 'accent' }),
          T('fr-quote', 65, 590, ['«L’arrosage par aspersion est limité', 'aux heures matinales.»'], { tj: true }),
          T('attrib', 65, 540, '— Service des parcs'),
          T('body', 48, 470, 'Both notices are posted at the gate of the allotment field.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Rain barrels', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Barrels are loaned against a receipt from the office.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'label-h', role: 'H2', kids: [{ block: 'label' }] },
        { id: 'quote-bq', role: 'BlockQuote', lang: 'fr-CH', kids: [
          { id: 'frq-p', role: 'P', lang: 'fr-CH', kids: [{ block: 'fr-quote' }] },
          { id: 'attrib-p', role: 'P', lang: 'fr-CH', kids: [{ block: 'attrib' }] },
        ] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 12: bracketed citation pair (correct); locker code with single occurrence (19-002 trap).
  yield {
    title: 'Commune de Vergermont | Casiers du marché', lang: 'fr-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Casiers du marché', { font: 'F2', size: 25 }),
          T('body', 48, 705, 'Chaque stand reçoit un casier numéroté pour la saison.', { tj: true }),
          T('marker', 250, 709, '[C]', { size: 10, font: 'F2' }),
          T('code', 48, 600, 'Le code [D] figure sur votre carte de stand; ne le communiquez pas.'),
          T('source', 48, 540, '[C] Règlement du marché, article 9 : attribution des casiers.'),
          T('foot', 48, 440, '(2) Les clés restent au bureau hors saison.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Période d’ouverture', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Le marché ouvre le premier samedi d’avril.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }, { id: 'marker-r', role: 'Reference', kids: [{ block: 'marker' }] }] },
        { id: 'code-p', role: 'P', kids: [{ block: 'code' }] },
        { id: 'source-p', role: 'P', kids: [{ block: 'source' }] },
        { id: 'foot-n', role: 'Note', structId: 'n-2', kids: [{ block: 'foot' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 13: equals-sign label trap; real formula.
  yield {
    title: 'Borough of Thistlemoor | Glass bank rules', lang: 'en-CH',
    builder: { objectStreams: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Glass bank rules', { font: 'F2', size: 25 }),
          T('legend', 48, 700, 'GL = glass drop-off point', { font: 'F2', size: 20 }),
          T('body', 48, 630, 'Rinse all jars before leaving them at the GL point.', { tj: true }),
          T('formula', 48, 520, 'A = 3 * B + 12', { font: 'F2', size: 18 }),
          T('fnote', 48, 470, 'A is the annual tonnage, B the number of banks.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Opening hours', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'The enclosure is unlocked between eight and six.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'legend-p', role: 'P', kids: [{ block: 'legend' }] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }] },
        { id: 'formula-f', role: 'Formula', alt: 'A equals three times B plus twelve.', kids: [{ block: 'formula' }] },
        { id: 'fnote-p', role: 'P', kids: [{ block: 'fnote' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 14: German doc with French section (proper /Lang); English proper name.
  yield {
    title: 'Gemeinde Birgelen | Öffnungszeiten der Schmiede', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true }, parentTreeKids: true,
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Öffnungszeiten der Schmiede', { font: 'F2', size: 24 }),
          T('intro', 48, 710, ['Die Schmiede im Fir Green Lodge ist dienstags geöffnet.', 'Besichtigungen laufen um 15 Uhr.'], { tj: true }),
          T('fr-label', 48, 620, 'Consignes en français', { font: 'F2', size: 14, color: 'accent' }),
          T('fr-body', 48, 570, ['Apportez vos lames émoussées avant midi.', 'Le forgeron les règle sur place.'], { tj: true }),
          T('b2', 48, 460, 'Anmeldungen nimmt das Büro der Schmiede entgegen.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Sicherheitsregeln', { font: 'F2', size: 17, color: 'accent' }),
          T('b3', 48, 690, 'Kinder bleiben bei den Vorführungen in Begleitung.', { tj: true }),
        ],
      },
      {
        blocks: [
          T('b4', 48, 740, 'Der Schmiedemarkt findet am ersten Sonntag statt.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'fr-label-h', role: 'H2', kids: [{ block: 'fr-label' }] },
        { id: 'fr-body-p', role: 'P', lang: 'fr-CH', kids: [{ block: 'fr-body' }] },
        { id: 'b2-p', role: 'P', kids: [{ block: 'b2' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b3-p', role: 'P', page: 1, kids: [{ block: 'b3', page: 1 }] },
        ] },
        { id: 'page3', role: 'Sect', page: 2, kids: [
          { id: 'b4-p', role: 'P', page: 2, kids: [{ block: 'b4', page: 2 }] },
        ] },
      ] },
    ],
  }

  // 15: adjacent meaningful figures (13-006 trap); two-stroke arrow as one figure.
  yield {
    title: 'Gemeinde Hainfeld | Fahrradabstellplätze', lang: 'de-CH', builder: {},
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Fahrradabstellplätze', { font: 'F2', size: 25 }),
          T('intro', 48, 710, 'Zwei neue Abstellanlagen ersetzen die alten Bügel.', { tj: true }),
          FIG('icon1', 'q 0.06 0.34 0.36 RG 3 w 100 560 m 160 560 l 160 520 l S Q'),
          FIG('icon2', 'q 0.10 0.45 0.20 RG 3 w 320 560 m 380 560 l 320 520 l 380 520 l S Q'),
          FIG('arrow', 'q 0.10 0.14 0.18 RG 3 w 120 380 m 300 380 l 290 370 m 300 380 l 290 390 l S Q'),
          T('arrow-cap', 48, 330, 'Der Pfeil zeigt den Weg zum neuen Platz an der Rampe.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Winterdienst für Bügel', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Bügel werden im Dezember nicht umgebaut.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'icon1-f', role: 'Figure', alt: 'Fahrradständer in V-Form.', kids: [{ block: 'icon1' }] },
        { id: 'icon2-f', role: 'Figure', alt: 'Rechteckiger Rahmen als Reparaturständer.', kids: [{ block: 'icon2' }] },
        { id: 'arrow-f', role: 'Figure', alt: 'Pfeil nach rechts: der Weg führt zur Rampe.', kids: [{ block: 'arrow' }] },
        { id: 'arrow-cap-p', role: 'P', kids: [{ block: 'arrow-cap' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 16: link with decorative icon (artifact); link with meaningful pictogram (correct).
  yield {
    title: 'Gemeinde Moorlicht | Meldeformular für Drainage', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Meldeformular für Drainage', { font: 'F2', size: 24 }),
          T('intro', 48, 710, 'Verstopfte Drainagen melden Sie mit dem Formular.', { tj: true }),
          T('link1', 48, 630, 'Zum Meldeformular', { font: 'F2', size: 14, color: 'accent' }),
          FIG('deco', 'q 0.72 0.81 0.81 RG 2 w 210 628 m 226 628 l 210 640 m 226 640 l S Q'),
          T('link2', 48, 520, 'Zur Induktionsanlage des Saals', { font: 'F2', size: 14, color: 'accent' }),
          FIG('loop', 'q 0.06 0.34 0.36 RG 2 w 240 516 m 246 528 l 252 516 l 258 528 l S Q'),
          T('body', 48, 400, 'Die Anlage ist während der Öffnungszeiten geschaltet.'),
        ],
        annotations: [
          { id: 'a1', subtype: 'Link', rect: [48, 618, 200, 645], contents: 'Meldeformular Drainage.', target: 400 },
          { id: 'a2', subtype: 'Link', rect: [48, 508, 260, 535], contents: 'Zur Induktionsanlage des Saals. Der Saal ist mit einer Induktionsschleife ausgestattet.', target: 300 },
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Notdienst', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Ausserhalb der Zeiten erreicht Sie der Wachdienst.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'link1-el', role: 'Link', alt: 'Zum Meldeformular Drainage.', kids: [{ block: 'link1' }, { id: 'deco-f', role: 'Figure', alt: 'Dekorative Doppellinie.', kids: [{ block: 'deco' }] }, { objr: 'a1' }] },
        { id: 'link2-el', role: 'Link', alt: 'Zur Induktionsanlage des Saals. Der Saal ist mit einer Induktionsschleife ausgestattet.', kids: [{ block: 'link2' }, { id: 'loop-f', role: 'Figure', alt: 'Eine Wellenlinie kennzeichnet die Induktionsschleife.', kids: [{ block: 'loop' }] }, { objr: 'a2' }] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 17: rotated page 2 with furniture.
  yield {
    title: 'Gemeinde Rotstein | Aushang zum Wochenmarkt', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true }, pageRotate: [0, 180],
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Aushang zum Wochenmarkt', { font: 'F2', size: 25 }),
          T('intro', 48, 710, 'Der Markt bleibt bei Regen auf der Nordseite der Halle.', { tj: true }),
          ARTBOX(48, 500, 237, 120), ARTBOX(310, 500, 237, 120),
          T('hl', 62, 590, 'Mittwoch', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 560, ['Käse, Brot und Honig.', 'Marktschluss um 12 Uhr.'], { size: 11, lead: 15 }),
          T('hr', 324, 590, 'Samstag', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 560, ['Gemüse und Obst.', 'Auch Backwaren.'], { size: 11, lead: 15 }),
          ARTTEXT('Rotstein | 1', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
      {
        blocks: [
          T('b2', 48, 740, 'Die Marktordnung hängt am Eingang aus.', { tj: true }),
          ARTTEXT('Rotstein | 2', 440, 45, 'Pagination', { artifactSubtype: 'Footer' }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 18: mid-word TJ split; nested inline span with own MCID.
  yield {
    title: 'Commune de Lisière | Nettoyage des ruelles', lang: 'fr-CH', builder: {},
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Nettoyage des ruelles', { font: 'F2', size: 25 }),
          { kind: 'spantext', id: 'para1', x: 48, y: 700, parts: ['Le nettoyage à haute pression commence le lundi. Les ', 'ruelles latérales', ' suivent ensuite.'], spanId: 'span1', spanDx: 322, afterDx: 402, tj: false, size: 12, spanColor: 'burgundy' },
          T('b2', 48, 620, 'Le passage reste possible pendant le nettoyage.', { tj: true }),
          ARTBOX(48, 430, 237, 120), ARTBOX(310, 430, 237, 120),
          T('hl', 62, 520, 'Horaires', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 490, 'Chaque matin de 7 h à 9 h.'),
          T('hr', 324, 520, 'Quartiers', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 490, 'Commence par la place du four.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Signalisation', { font: 'F2', size: 17, color: 'accent' }),
          T('b3', 48, 690, 'Des barrières indiquent les ruelles en travaux.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'para1-p', role: 'P', kids: [{ block: 'para1' }] },
        { id: 'span1-el', role: 'Span', kids: [{ block: 'span1' }] },
        { id: 'b2-p', role: 'P', kids: [{ block: 'b2' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b3-p', role: 'P', page: 1, kids: [{ block: 'b3', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 19: proper table with row+column scopes; caption above table.
  yield {
    title: 'Amt Seeblick | Gebühren des Bootshauses', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Gebühren des Bootshauses', { font: 'F2', size: 24 }),
          T('intro', 48, 710, 'Die neuen Gebühren gelten ab der Sommersaison.', { tj: true }),
          T('caption', 48, 640, 'Tabelle 2: Saisonkarten des Bootshauses', { font: 'F2', size: 12 }),
          ARTBOX(48, 540, 460, 28),
          T('c-0-0', 60, 557, 'Kategorie', { font: 'F2', size: 12 }),
          T('c-0-1', 300, 557, 'Preis', { font: 'F2', size: 12 }),
          T('c-1-0', 60, 518, 'Einzelboot'), T('c-1-1', 300, 518, 'CHF 60'),
          T('c-2-0', 60, 484, 'Doppelboot'), T('c-2-1', 300, 484, 'CHF 95'),
          T('b2', 48, 400, 'Anmeldungen nimmt die Bootshausverwaltung entgegen.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Winterlager', { font: 'F2', size: 17, color: 'accent' }),
          T('b3', 48, 690, 'Boote werden ab November in der Halle eingestellt.', { tj: true }),
          ARTBOX(48, 480, 237, 110), ARTBOX(310, 480, 237, 110),
          T('hl', 62, 560, 'Kranzeiten', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 530, 'Samstags von 9 bis 12 Uhr.'),
          T('hr', 324, 560, 'Platzvergabe', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 530, 'Nach Eingangsdatum.'),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'caption-c', role: 'Caption', kids: [{ block: 'caption' }] },
        { id: 'table', role: 'Table', kids: [
          { id: 'thead', role: 'THead', kids: [{ id: 'tr0', role: 'TR', kids: [
            { id: 'th0', role: 'TH', scope: 'Column', kids: [{ block: 'c-0-0' }] },
            { id: 'th1', role: 'TH', scope: 'Column', kids: [{ block: 'c-0-1' }] },
          ] }] },
          { id: 'tbody', role: 'TBody', kids: [
            { id: 'tr1', role: 'TR', kids: [
              { id: 'td10', role: 'TD', kids: [{ block: 'c-1-0' }] },
              { id: 'td11', role: 'TD', kids: [{ block: 'c-1-1' }] },
            ] },
            { id: 'tr2', role: 'TR', kids: [
              { id: 'td20', role: 'TD', kids: [{ block: 'c-2-0' }] },
              { id: 'td21', role: 'TD', kids: [{ block: 'c-2-1' }] },
            ] },
          ] },
        ] },
        { id: 'b2-p', role: 'P', kids: [{ block: 'b2' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b3-p', role: 'P', page: 1, kids: [{ block: 'b3', page: 1 }] },
          { id: 'sec-l', role: 'Sect', page: 1, kids: [
            { id: 'hl', role: 'H2', page: 1, kids: [{ block: 'hl', page: 1 }] },
            { id: 'bl', role: 'P', page: 1, kids: [{ block: 'bl', page: 1 }] },
          ] },
          { id: 'sec-r', role: 'Sect', page: 1, kids: [
            { id: 'hr', role: 'H2', page: 1, kids: [{ block: 'hr', page: 1 }] },
            { id: 'br', role: 'P', page: 1, kids: [{ block: 'br', page: 1 }] },
          ] },
        ] },
      ] },
    ],
  }

  // 20: whole page 2 inside a form XObject with its own marked content.
  yield {
    title: 'Gemeinde Tallicht | Energieberatung', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    forms: {
      pageBody: {
        bbox: [0, 0, 595, 842],
        content: (m) => {
          const b = (id) => '/Span << /MCID ' + m[id] + ' >> BDC\nBT /F2 20 Tf 0.10 0.14 0.18 rg 1 0 0 1 48 750 Tm (Zweite Seite in einem Formular-XObject) Tj ET\nEMC'
          return [b('p2-title'),
            '/Span << /MCID ' + m['p2-intro'] + ' >> BDC\nBT /F1 12 Tf 0.10 0.14 0.18 rg 1 0 0 1 48 700 Tm (Die Energieberatung erreicht Sie telefonisch.) Tj ET\nEMC',
            '/Span << /MCID ' + m['p2-tail'] + ' >> BDC\nBT /F1 12 Tf 0.10 0.14 0.18 rg 1 0 0 1 48 650 Tm (Rufen Sie zu den Sprechzeiten an.) Tj ET\nEMC'].join('\n')
        },
      },
    },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Energieberatung Tallicht', { font: 'F2', size: 25 }),
          T('intro', 48, 710, 'Die Beratung hilft bei Heizung und Dachdämmung.', { tj: true }),
          ARTBOX(48, 500, 237, 120), ARTBOX(310, 500, 237, 120),
          T('hl', 62, 590, 'Vor Ort', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 560, ['Hausbesuche am Dienstag.', 'Anmeldung per Mail.'], { size: 11, lead: 15 }),
          T('hr', 324, 590, 'Fernmündlich', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 560, ['Beratung ohne Termin.', 'Werktags 14 bis 16 Uhr.'], { size: 11, lead: 15 }),
        ],
      },
      {
        blocks: [
          { kind: 'xobject-own', form: 'pageBody', ids: ['p2-title', 'p2-intro', 'p2-tail'] },
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'p2t-h', role: 'H2', page: 1, kids: [{ block: 'p2-title', page: 1 }] },
          { id: 'p2i-p', role: 'P', page: 1, kids: [{ block: 'p2-intro', page: 1 }] },
          { id: 'p2x-p', role: 'P', page: 1, kids: [{ block: 'p2-tail', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 21: footnote read at the very end (accepted convention); multi-paragraph note;
  // caption below a figure; all correct.
  yield {
    title: 'Gemeinde Klangwald | Vereinsbeiträge', lang: 'de-CH', builder: {},
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Vereinsbeiträge', { font: 'F2', size: 25 }),
          T('intro', 48, 710, ['Der Jahresbeitrag wird mit der Karte eingezogen.', 'Der Einzug erfolgt Mitte Januar.'], { tj: true }),
          T('body', 48, 620, 'Der Vorstand beschliesst Anpassungen im Herbst (3).'),
          T('marker', 340, 622, '(3)', { size: 10, font: 'F2' }),
          ARTBOX(48, 470, 237, 110), ARTBOX(310, 470, 237, 110),
          T('hl', 62, 545, 'Mitglieder', { font: 'F2', size: 14, color: 'accent' }),
          T('bl', 62, 515, 'CHF 40 pro Haushalt.'),
          T('hr', 324, 545, 'Gäste', { font: 'F2', size: 14, color: 'accent' }),
          T('br', 324, 515, 'CHF 10 pro Besuch.'),
        ],
      },
      {
        blocks: [
          T('fig-h', 48, 740, 'Einzugsschema', { font: 'F2', size: 17, color: 'accent' }),
          FIG('fig', 'q 0.06 0.34 0.36 RG 2.5 w 120 600 m 120 680 l 280 680 l 280 600 l h S Q'),
          T('fig-cap', 120, 560, 'Abbildung 5: Ablauf des Einzugs'),
          T('note1', 48, 400, '(3) Die Anpassung gilt ab dem folgenden Kalenderjahr.'),
          T('note2', 48, 360, 'Bestehende Daueraufträge werden angepasst.'),
          T('close', 48, 260, 'Fragen beantwortet die Kasse.'),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }, { id: 'm3', role: 'Reference', kids: [{ block: 'marker' }] }] },
        { id: 'sec-l', role: 'Sect', kids: [
          { id: 'hl', role: 'H2', kids: [{ block: 'hl' }] }, { id: 'bl', role: 'P', kids: [{ block: 'bl' }] },
        ] },
        { id: 'sec-r', role: 'Sect', kids: [
          { id: 'hr', role: 'H2', kids: [{ block: 'hr' }] }, { id: 'br', role: 'P', kids: [{ block: 'br' }] },
        ] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'fig-h-h', role: 'H2', page: 1, kids: [{ block: 'fig-h', page: 1 }] },
          { id: 'fig-f', role: 'Figure', page: 1, alt: 'Ein Pfeil führt vom Kartenfeld zum Bankfeld.', kids: [{ block: 'fig', page: 1 }] },
          { id: 'fig-cap-c', role: 'Caption', page: 1, kids: [{ block: 'fig-cap', page: 1 }] },
          { id: 'note-n', role: 'Note', page: 1, structId: 'note-3', kids: [
            { block: 'note1', page: 1 }, { block: 'note2', page: 1 },
          ] },
          { id: 'close-p', role: 'P', page: 1, kids: [{ block: 'close', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 22: headerless table with a bold data column; inline quotation in prose.
  yield {
    title: 'Commune de Bruyère-Clair | Inscriptions aux ateliers', lang: 'fr-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Inscriptions aux ateliers', { font: 'F2', size: 25 }),
          T('intro', 48, 710, ['Le secrétariat a retenu la devise «un atelier, une liste»', 'pour toutes les inscriptions de l’année.'], { tj: true }),
          T('thead-cap', 48, 620, 'Ateliers complets pour la saison'),
          T('c-1-0', 48, 560, 'Céramique', { font: 'F2' }), T('c-1-1', 300, 560, '12 places, complet'),
          T('c-2-0', 48, 524, 'Vitrail', { font: 'F2' }), T('c-2-1', 300, 524, '8 places, complet'),
          T('c-3-0', 48, 488, 'Reliure', { font: 'F2' }), T('c-3-1', 300, 488, '10 places, deux places restantes'),
          T('tail', 48, 400, 'La liste d’attente ouvre en septembre.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Remboursement', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Les cours interrompus sont remboursés au prorata.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'thead-p', role: 'P', kids: [{ block: 'thead-cap' }] },
        { id: 'table', role: 'Table', kids: [
          { id: 'tbody', role: 'TBody', kids: [
            { id: 'tr1', role: 'TR', kids: [
              { id: 'td10', role: 'TD', kids: [{ block: 'c-1-0' }] },
              { id: 'td11', role: 'TD', kids: [{ block: 'c-1-1' }] },
            ] },
            { id: 'tr2', role: 'TR', kids: [
              { id: 'td20', role: 'TD', kids: [{ block: 'c-2-0' }] },
              { id: 'td21', role: 'TD', kids: [{ block: 'c-2-1' }] },
            ] },
            { id: 'tr3', role: 'TR', kids: [
              { id: 'td30', role: 'TD', kids: [{ block: 'c-3-0' }] },
              { id: 'td31', role: 'TD', kids: [{ block: 'c-3-1' }] },
            ] },
          ] },
        ] },
        { id: 'tail-p', role: 'P', kids: [{ block: 'tail' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 23: adjacent figures with meaningful alts; link alt equal to annotation contents.
  yield {
    title: 'Borough of Millbay | Harbour office moves', lang: 'en-CH', builder: {},
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Harbour office moves', { font: 'F2', size: 25 }),
          T('intro', 48, 710, ['The harbour office reopens on the east quay.', 'The ferry shed hosts the desk until March.'], { tj: true }),
          T('link1', 48, 600, 'Opening hours of the new office', { font: 'F2', size: 14, color: 'accent' }),
          FIG('deco', 'q 0.72 0.81 0.81 RG 2 w 260 596 m 276 596 l 260 608 m 276 608 l S Q'),
          FIG('crest', 'q 0.10 0.14 0.18 RG 2.5 w 100 480 m 100 540 l 160 540 l 160 480 l h S Q'),
          FIG('beacon', 'q 0.59 0.10 0.25 RG 2.5 w 340 480 m 340 540 l 400 540 l 400 480 l h S Q'),
          T('body', 48, 380, 'Both emblems hang above the new entrance.'),
        ],
        annotations: [
          { id: 'a1', subtype: 'Link', rect: [48, 588, 280, 615], contents: 'Opening hours of the new office.', target: 300 },
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Parking', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Short-term bays sit behind the ferry shed.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'intro-p', role: 'P', kids: [{ block: 'intro' }] },
        { id: 'link1-el', role: 'Link', alt: 'Opening hours of the new office.', kids: [{ block: 'link1' }, { id: 'deco-f', role: 'Figure', alt: 'Decorative double line.', kids: [{ block: 'deco' }] }, { objr: 'a1' }] },
        { id: 'crest-f', role: 'Figure', alt: 'The borough crest: a green shield with a white wave.', kids: [{ block: 'crest' }] },
        { id: 'beacon-f', role: 'Figure', alt: 'The harbour beacon emblem, a red frame.', kids: [{ block: 'beacon' }] },
        { id: 'body-p', role: 'P', kids: [{ block: 'body' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }

  // 24: colour legend where the coloured items print their status as text.
  yield {
    title: 'Stadt Hafenmoor | Status der Bäder', lang: 'de-CH',
    builder: { objectStreams: true, xrefStream: true },
    pages: [
      {
        blocks: [
          T('title', 48, 760, 'Status der Bäder', { font: 'F2', size: 25 }),
          T('legend', 48, 705, 'Grün: geöffnet. Bordeaux: geschlossen.'),
          ARTBOX(48, 560, 237, 80), ARTBOX(310, 560, 237, 80),
          T('s1', 62, 595, 'Hallenbad: geöffnet', { font: 'F2', color: 'green' }),
          T('s2', 324, 595, 'Freibad: geschlossen', { font: 'F2', color: 'burgundy' }),
          T('tail', 48, 450, 'Die Liste wird jeden Morgen aktualisiert.'),
        ],
      },
      {
        blocks: [
          T('h2', 48, 740, 'Wasserwerte', { font: 'F2', size: 17, color: 'accent' }),
          T('b2', 48, 690, 'Die Messwerte hängen am Eingang aus.', { tj: true }),
        ],
      },
    ],
    struct: [
      { id: 'doc', role: 'Document', kids: [
        { id: 'title-h', role: 'H1', kids: [{ block: 'title' }] },
        { id: 'legend-p', role: 'P', kids: [{ block: 'legend' }] },
        { id: 's1-p', role: 'P', kids: [{ block: 's1' }] },
        { id: 's2-p', role: 'P', kids: [{ block: 's2' }] },
        { id: 'tail-p', role: 'P', kids: [{ block: 'tail' }] },
        { id: 'page2', role: 'Sect', page: 1, kids: [
          { id: 'h2-h', role: 'H2', page: 1, kids: [{ block: 'h2', page: 1 }] },
          { id: 'b2-p', role: 'P', page: 1, kids: [{ block: 'b2', page: 1 }] },
        ] },
      ] },
    ],
  }


}

const outDir = process.argv[2]
if (!outDir) {
  console.error('Usage: node make-mine.mjs OUTDIR')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })
let count = 0
for (const spec of specs()) {
  const name = spec.title.split('|')[0].trim().replace(/\s+/g, '-')
  const bytes = build(spec)
  const file = 'mine-' + String(++count).padStart(2, '0') + '.pdf'
  writeFileSync(join(outDir, file), bytes)
  console.log(file, bytes.length, 'bytes')
}
console.log('wrote', count, 'files to', outDir)
