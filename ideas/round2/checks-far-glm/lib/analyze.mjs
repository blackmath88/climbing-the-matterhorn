// Document analysis: pages, content interpretation, structure tree, metadata.
import {
  PDFFile, PDFError, lex, parseValue, dictValue, dictGet, num, name, ref, arr, str,
  decodePdfText,
} from './reader.mjs'
import { GLYPH_NAMES, winAnsiChar, macRomanChar, standardChar, parseToUnicode } from './encodings.mjs'

const M_ID = [1, 0, 0, 1, 0, 0]
function mul(a, b) {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ]
}
function applyM(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}
function det(m) { return m[0] * m[3] - m[1] * m[2] }
function bboxOfPoints(points) {
  let l = Infinity, b = Infinity, r = -Infinity, t = -Infinity
  for (const [x, y] of points) { l = Math.min(l, x); b = Math.min(b, y); r = Math.max(r, x); t = Math.max(t, y) }
  return [l, b, r, t]
}

// ---------- helpers over token values ----------
export function derefDict(pdf, v) {
  if (!v) return null
  if (v.t === 'ref') { const o = pdf.getObject(v.obj); return o?.t === 'dict' ? o : null }
  return v.t === 'dict' ? v : null
}
export function derefStream(pdf, v) {
  if (!v) return null
  if (v.t === 'ref') { const o = pdf.getObject(v.obj); return o?.t === 'stream' ? o : null }
  return v.t === 'stream' ? v : null
}

// ---------- fonts ----------
class Font {
  constructor(pdf, fontDict) {
    this.kind = 'simple'
    this.bold = false
    this.widths = null
    this.toUnicode = null
    this.encoding = null
    this.diffMap = null
    this.ascent = 0.75
    this.descent = -0.22
    this.baseName = name(dictValue(fontDict, 'BaseFont')) ?? ''
    this.bold = /bold|black|heavy|semib|[_.-](bd|bdit)\b|bolditalic/i.test(this.baseName)
    const descriptor = (() => {
      const v = dictValue(fontDict, 'FontDescriptor')
      return derefDict(pdf, v)
    })()
    if (descriptor) {
      const flags = num(dictValue(descriptor, 'Flags'))
      if (flags != null) this.bold ||= !!(flags & 512) || !!(flags & 2 ** 18) // ForceBold / bold-ish
      const asc = num(dictValue(descriptor, 'Ascent')), desc = num(dictValue(descriptor, 'Descent'))
      if (asc != null && Math.abs(asc) > 10) this.ascent = Math.abs(asc) / 1000
      if (desc != null && Math.abs(desc) > 10) this.descent = -Math.abs(desc) / 1000
    }
    const tu = dictValue(fontDict, 'ToUnicode')
    const tuStream = derefStream(pdf, tu)
    if (tuStream?.data) {
      this.toUnicode = parseToUnicode(tuStream.data.toString('latin1'))
      if (!this.toUnicode.size) this.toUnicode = null
    }
    const subtype = name(dictValue(fontDict, 'Subtype'))
    if (subtype === 'Type0') {
      this.kind = 'type0'
      const kids = arr(dictValue(fontDict, 'DescendantFonts'))
      if (kids?.[0]) {
        const cidDict = derefDict(pdf, kids[0])
        if (cidDict) this.widths = parseCidWidths(dictValue(cidDict, 'W'), num(dictValue(cidDict, 'DW')) ?? 1000)
      }
    } else {
      const firstChar = num(dictValue(fontDict, 'FirstChar')) ?? 0
      this.firstChar = firstChar
      const widthsArr = arr(dictValue(fontDict, 'Widths'))
      if (widthsArr) {
        this.widths = new Map()
        for (let i = 0; i < widthsArr.length; i++) {
          const w = num(widthsArr[i])
          if (w != null) this.widths.set(firstChar + i, w / 1000)
        }
      }
      const encValue = dictValue(fontDict, 'Encoding')
      const encDict = derefDict(pdf, encValue)
      if (encDict?.t === 'dict' && dictValue(encDict, 'Differences')) {
        this.diffMap = new Map()
        let code = 0
        for (const item of arr(dictValue(encDict, 'Differences')) ?? []) {
          if (item.t === 'num') code = item.v
          else if (item.t === 'name') this.diffMap.set(code++, item.v)
        }
        this.encoding = name(dictValue(encDict, 'BaseEncoding'))
      } else if (encDict?.t === 'dict') {
        this.encoding = name(dictGet(encDict, 'Encoding')) ?? name(dictValue(encDict, 'BaseEncoding'))
      } else if (encValue?.t === 'name') {
        this.encoding = encValue.v
      }
    }
  }

  decodeBytes(bytes) {
    const codes = []
    if (this.kind === 'type0') {
      for (let i = 0; i + 1 < bytes.length; i += 2) codes.push((bytes[i] << 8) | bytes[i + 1])
      if (bytes.length % 2) codes.push(bytes[bytes.length - 1] << 8)
    } else {
      for (const b of bytes) codes.push(b)
    }
    let text = ''
    let known = 0
    for (const c of codes) {
      let u = null
      if (this.toUnicode?.has(c)) { u = this.toUnicode.get(c); known++ }
      else if (this.kind === 'simple') {
        const gname = this.diffMap?.get(c)
        if (gname) {
          if (gname in GLYPH_NAMES) { u = String.fromCodePoint(GLYPH_NAMES[gname]); known++ }
          else if (gname.length === 1) { u = gname; known++ }
        } else if (this.encoding === 'WinAnsiEncoding') { u = String.fromCodePoint(winAnsiChar(c)); known++ }
        else if (this.encoding === 'MacRomanEncoding') { u = String.fromCodePoint(macRomanChar(c)); known++ }
        else if (this.encoding === 'StandardEncoding') { u = String.fromCodePoint(standardChar(c)); if (u) known++ }
        else if (c >= 32 && c !== 127) { u = String.fromCodePoint(c); known++ }
      }
      text += u ?? '\uFFFD'
    }
    return { text: known ? text : null, codes }
  }

  widthOf(code) {
    if (this.widths) {
      const w = this.widths.get(code)
      if (w != null) return w
      if (this.kind === 'type0') return this.widths.get(-1) ?? 0.5
      return 0.5
    }
    return 0.5
  }
}

function parseCidWidths(wValue, dw) {
  const map = new Map()
  map.set(-1, dw / 1000)
  const wArr = wValue ? arr(wValue) : null
  if (!wArr) return map
  for (let i = 0; i < wArr.length;) {
    const first = wArr[i]
    if (first.t === 'num') {
      const second = wArr[i + 1]
      if (second?.t === 'arr') {
        for (let k = 0; k < second.v.length; k++) map.set(first.v + k, num(second.v[k]) / 1000)
        i += 2
      } else if (second?.t === 'num') {
        const w = num(wArr[i + 2])
        if (w != null && second.v - first.v >= 0 && second.v - first.v <= 65535)
          for (let c = first.v; c <= second.v; c++) map.set(c, w / 1000)
        i += 3
      } else i += 2
    } else i++
  }
  return map
}

// ---------- content interpretation ----------
class ContentState {
  constructor() {
    this.gstate = { ctm: M_ID.slice(), fill: [0, 0, 0], stroke: [0, 0, 0], lineWidth: 1 }
    this.text = { Tm: M_ID.slice(), Tlm: M_ID.slice(), Tfs: 0, TL: 0, Tc: 0, Tw: 0, Tz: 100, Ts: 0 }
    this.font = null
  }
  copy() {
    const c = new ContentState()
    c.gstate = { ctm: this.gstate.ctm.slice(), fill: this.gstate.fill.slice(), stroke: this.gstate.stroke.slice(), lineWidth: this.gstate.lineWidth }
    c.text = { Tm: this.text.Tm.slice(), Tlm: this.text.Tlm.slice(), Tfs: this.text.Tfs, TL: this.text.TL, Tc: this.text.Tc, Tw: this.text.Tw, Tz: this.text.Tz, Ts: this.text.Ts }
    c.font = this.font
    return c
  }
}

function colorToRgb(vals) {
  if (!vals || vals.length < 1 || vals.some((v) => v?.t !== 'num')) return null
  const a = vals.map((v) => v.v)
  if (a.length === 1) return [a[0], a[0], a[0]]
  if (a.length === 3) return [a[0], a[1], a[2]]
  if (a.length === 4) {
    const [c, m, y, k] = a
    return [Math.max(0, 1 - Math.min(1, c + k)), Math.max(0, 1 - Math.min(1, m + k)), Math.max(0, 1 - Math.min(1, y + k))]
  }
  return null
}

function stripInlineImages(buf) {
  const s = buf.toString('latin1')
  const re = /(^|[\s])BI([\s])/g
  const m = re.exec(s)
  if (!m) return null
  let out = ''
  let last = 0
  re.lastIndex = 0
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length
    const idAt = findSeq(s, start, /[\s]ID[\s]/)
    if (idAt < 0) break
    const eiAt = findSeq(s, idAt + 4, /[\s]EI([\s]|$)/)
    if (eiAt < 0) break
    out += s.slice(last, m.index + 1) + ' '.repeat(eiAt + 3 - start - 1)
    last = eiAt + 3
    re.lastIndex = last
  }
  out += s.slice(last)
  return Buffer.from(out, 'latin1')
}
function findSeq(s, from, re) {
  const r = new RegExp(re.source, 'g')
  r.lastIndex = from
  const m = r.exec(s)
  return m ? m.index : -1
}

function interpretContent(pdf, data, resources, pageIndex, sink, markStack, depth, doc) {
  if (depth > 12) { doc.errors.push('form XObject recursion too deep'); return }
  let toks
  try {
    toks = lex(data, 0, data.length)
  } catch (e) {
    if (!(e instanceof PDFError)) throw e
    const stripped = stripInlineImages(data)
    if (stripped) {
      try { toks = lex(stripped, 0, stripped.length) }
      catch (e2) { doc.errors.push('page ' + (pageIndex + 1) + ' content could not be parsed: ' + e2.message); return }
    } else {
      doc.errors.push('page ' + (pageIndex + 1) + ' content could not be parsed: ' + e.message)
      return
    }
  }
  const res = resources
  const stack = []
  const gstack = []
  const st = new ContentState()
  let curPath = []
  const opCounter = { n: 0 }

  const fonts = new Map()
  const getFont = (fontName) => {
    if (fonts.has(fontName)) return fonts.get(fontName)
    const sub = dictValue(res, 'Font')
    const entry = sub ? dictGet(sub, fontName) : null
    const fd = entry ? (entry.t === 'ref' ? pdf.getObject(entry.obj) : entry) : null
    let font = null
    if (fd?.t === 'dict') {
      try { font = new Font(pdf, fd) } catch { font = null }
    }
    fonts.set(fontName, font)
    return font
  }

  const resolveRes = (v, key) => {
    if (!v || v.t !== 'name') return null
    const sub = dictValue(res, key)
    const entry = sub ? dictGet(sub, v.v) : null
    if (!entry) return null
    return entry.t === 'ref' ? pdf.getObject(entry.obj) : entry
  }

  const show = (bytes) => {
    if (!st.font || !bytes?.length) return
    const f = st.font.font
    if (!f) return
    const { text, codes } = f.decodeBytes(bytes)
    let advance = 0
    let spaces = 0
    for (const c of codes) {
      advance += f.widthOf(c) * st.text.Tfs + st.text.Tc
      if (f.toUnicode ? f.toUnicode.get(c) === ' ' : c === 32) { advance += st.text.Tw; spaces++ }
    }
    advance *= st.text.Tz / 100
    const combined = mul(st.gstate.ctm, st.text.Tm)
    const origin = applyM(combined, 0, st.text.Ts)
    const end = applyM(combined, advance, st.text.Ts)
    const scale = Math.sqrt(Math.abs(det(st.gstate.ctm))) * Math.sqrt(Math.abs(det(st.text.Tm)))
    const size = Math.abs(st.text.Tfs) * (scale || 1)
    const eff = effectiveMark()
    const run = {
      page: pageIndex,
      text,
      markId: markStack[markStack.length - 1] ?? null,
      codes,
      x: Math.min(origin[0], end[0]), y: origin[1], x2: Math.max(origin[0], end[0]),
      size,
      bold: f.bold,
      fontBase: f.baseName,
      color: st.gstate.fill,
      mcid: eff.mcid,
      artifact: eff.artifact,
      artifactType: eff.artifactType,
      opIndex: opCounter.n++,
    }
    run.box = [run.x, run.y + f.descent * size, run.x2, run.y + f.ascent * size]
    sink.runs.push(run)
    st.text.Tm[4] += advance
  }

  function effectiveMark() {
    let artifact = null
    let mcid = null
    for (const m of markStack) {
      if (m.artifact && !artifact) artifact = m
      if (m.mcid != null) mcid = m.mcid
    }
    if (artifact) return { mcid: null, artifact: true, artifactType: artifact.artifactType }
    return { mcid, artifact: false, artifactType: null }
  }

  function pushGraphic(kind, useStroke) {
    if (!curPath.length) return
    const grow = useStroke ? st.gstate.lineWidth / 2 : 0
    const [l, b, r, t] = bboxOfPoints(curPath)
    const eff = effectiveMark()
    sink.graphics.push({
      page: pageIndex, kind,
      box: [l - grow, b - grow, r + grow, t + grow],
      mcid: eff.mcid, artifact: eff.artifact, artifactType: eff.artifactType,
      color: useStroke ? st.gstate.stroke : st.gstate.fill,
      opIndex: opCounter.n++,
    })
  }

  let i = 0
  while (i < toks.length) {
    const tk = toks[i]
    if (tk.t === 'num' || tk.t === 'str' || tk.t === 'name') { stack.push(tk); i++; continue }
    if (tk.t === 'kw') {
      if (tk.v === '<<' || tk.v === '[') {
        const [v, ni] = parseValue(toks, i)
        stack.push({ t: v.t === 'arr' ? 'arrv' : 'dictv', v })
        i = ni
        continue
      }
      execOp(tk.v)
      stack.length = 0
      i++
      continue
    }
    i++
  }
  if (gstack.length) doc.errors.push('page ' + (pageIndex + 1) + ' has unbalanced q/Q operators')

  function execOp(op) {
    const pop = () => stack.pop()
    const popNum = (n) => {
      const vals = []
      for (let k = 0; k < n; k++) vals.push(pop())
      return vals.reverse()
    }
    switch (op) {
      case 'q': gstack.push(st.copy()); break
      case 'Q': { const prev = gstack.pop(); if (prev) { st.gstate = prev.gstate; st.text = prev.text; st.font = prev.font } break }
      case 'cm': { const [a, b, c, d, e, f] = popNum(6); if (a?.t === 'num') st.gstate.ctm = mul([a.v, b.v, c.v, d.v, e.v, f.v], st.gstate.ctm); break }
      case 'w': { const v = pop(); if (v?.t === 'num') st.gstate.lineWidth = v.v; break }
      case 'rg': { const c = colorToRgb(popNum(3)); if (c) st.gstate.fill = c; break }
      case 'RG': { const c = colorToRgb(popNum(3)); if (c) st.gstate.stroke = c; break }
      case 'g': { const c = colorToRgb(popNum(1)); if (c) st.gstate.fill = c; break }
      case 'G': { const c = colorToRgb(popNum(1)); if (c) st.gstate.stroke = c; break }
      case 'k': { const c = colorToRgb(popNum(4)); if (c) st.gstate.fill = c; break }
      case 'K': { const c = colorToRgb(popNum(4)); if (c) st.gstate.stroke = c; break }
      case 'sc': case 'scn': { const c = colorToRgb(stack); if (c) st.gstate.fill = c; break }
      case 'SC': case 'SCN': { const c = colorToRgb(stack); if (c) st.gstate.stroke = c; break }
      case 'gs': { pop(); break }
      case 'BT': st.text.Tm = M_ID.slice(); st.text.Tlm = M_ID.slice(); break
      case 'ET': break
      case 'Tf': { const sizeV = pop(), fontV = pop(); if (fontV?.t === 'name' && sizeV?.t === 'num') { st.text.Tfs = sizeV.v; st.font = { font: getFont(fontV.v), size: sizeV.v } } break }
      case 'Tm': { const [a, b, c, d, e, f] = popNum(6); if (a?.t === 'num') { st.text.Tm = [a.v, b.v, c.v, d.v, e.v, f.v]; st.text.Tlm = st.text.Tm.slice() } break }
      case 'Td': { const [x, y] = popNum(2); if (x?.t === 'num') { const t = mul([1, 0, 0, 1, x.v, y.v], st.text.Tlm); st.text.Tlm = t; st.text.Tm = t.slice() } break }
      case 'TD': { const [x, y] = popNum(2); if (x?.t === 'num') { st.text.TL = -y.v; const t = mul([1, 0, 0, 1, x.v, y.v], st.text.Tlm); st.text.Tlm = t; st.text.Tm = t.slice() } break }
      case 'T*': { const t = mul([1, 0, 0, 1, 0, -st.text.TL], st.text.Tlm); st.text.Tlm = t; st.text.Tm = t.slice(); break }
      case 'TL': { const v = pop(); if (v?.t === 'num') st.text.TL = v.v; break }
      case 'Tc': { const v = pop(); if (v?.t === 'num') st.text.Tc = v.v; break }
      case 'Tw': { const v = pop(); if (v?.t === 'num') st.text.Tw = v.v; break }
      case 'Tz': { const v = pop(); if (v?.t === 'num' && v.v !== 0) st.text.Tz = v.v; break }
      case 'Ts': { const v = pop(); if (v?.t === 'num') st.text.Ts = v.v; break }
      case 'Tj': { const v = pop(); if (v?.t === 'str') show(v.v); break }
      case "'": {
        const t = mul([1, 0, 0, 1, 0, -st.text.TL], st.text.Tlm)
        st.text.Tlm = t; st.text.Tm = t.slice()
        const v = pop(); if (v?.t === 'str') show(v.v)
        break
      }
      case '"': {
        const v = pop(), w2 = pop(), c2 = pop()
        if (c2?.t === 'num') st.text.Tc = c2.v
        if (w2?.t === 'num') st.text.Tw = w2.v
        const t = mul([1, 0, 0, 1, 0, -st.text.TL], st.text.Tlm)
        st.text.Tlm = t; st.text.Tm = t.slice()
        const s = pop(); if (s?.t === 'str') show(s.v)
        break
      }
      case 'TJ': {
        const v = pop()
        if (v?.t === 'arrv') {
          for (const item of v.v.v) {
            if (item.t === 'str') show(item.v)
            else if (item.t === 'num') st.text.Tm[4] += (-item.v / 1000) * st.text.Tfs * (st.text.Tz / 100)
          }
        }
        break
      }
      case 're': {
        const [x, y, w2, h] = popNum(4)
        if (x?.t === 'num') {
          const pts = [[x.v, y.v], [x.v + w2.v, y.v], [x.v + w2.v, y.v + h.v], [x.v, y.v + h.v]]
            .map(([px, py]) => applyM(st.gstate.ctm, px, py))
          curPath.push(...pts)
        }
        break
      }
      case 'm': { const [x, y] = popNum(2); if (x?.t === 'num') curPath = [applyM(st.gstate.ctm, x.v, y.v)]; break }
      case 'l': { const [x, y] = popNum(2); if (x?.t === 'num') curPath.push(applyM(st.gstate.ctm, x.v, y.v)); break }
      case 'c': { const vals = popNum(6); for (let k = 0; k < 6; k += 2) curPath.push(applyM(st.gstate.ctm, vals[k].v, vals[k + 1].v)); break }
      case 'v': { const vals = popNum(4); for (let k = 0; k < 4; k += 2) curPath.push(applyM(st.gstate.ctm, vals[k].v, vals[k + 1].v)); break }
      case 'y': { const vals = popNum(4); for (let k = 0; k < 4; k += 2) curPath.push(applyM(st.gstate.ctm, vals[k].v, vals[k + 1].v)); break }
      case 'h': break
      case 'S': case 's': pushGraphic(op, true); curPath = []; break
      case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': pushGraphic(op, op !== 'f' && op !== 'F' && op !== 'f*'); curPath = []; break
      case 'n': curPath = []; break
      case 'W': case 'W*': break
      case 'sh': break
      case 'Do': {
        const v = pop()
        if (v?.t === 'name') {
          const xobj = resolveRes(v, 'XObject')
          const d = xobj?.t === 'stream' ? xobj.dict : xobj?.t === 'dict' ? xobj : null
          if (d) {
            const subtype = name(dictValue(d, 'Subtype'))
            if (subtype === 'Form' && xobj.t === 'stream' && xobj.data) {
              const matV = arr(dictValue(d, 'Matrix'))
              const matrix = matV ? matV.map((n) => num(n) ?? 0) : M_ID.slice()
              const saved = { gstate: st.gstate, text: st.text, font: st.font }
              st.gstate = { ...st.gstate, ctm: mul(matrix, st.gstate.ctm) }
              const innerRes = dictValue(d, 'Resources') ?? res
              interpretContent(pdf, xobj.data, innerRes, pageIndex, sink, markStack, depth + 1, doc)
              st.gstate = saved.gstate; st.text = saved.text; st.font = saved.font
            } else if (subtype === 'Image') {
              const corners = [applyM(st.gstate.ctm, 0, 0), applyM(st.gstate.ctm, 1, 0), applyM(st.gstate.ctm, 1, 1), applyM(st.gstate.ctm, 0, 1)]
              const eff = effectiveMark()
              sink.graphics.push({ page: pageIndex, kind: 'image', box: bboxOfPoints(corners), mcid: eff.mcid, artifact: eff.artifact, artifactType: eff.artifactType, color: null, opIndex: opCounter.n++ })
            }
          }
        }
        break
      }
      case 'BDC': case 'BMC': {
        const top1 = stack[stack.length - 1]
        let propsDict = null
        if (top1?.t === 'dictv') propsDict = pop().v
        const top2 = stack[stack.length - 1]
        let propName = null
        if (top2?.t === 'name' && propsDict === null) propName = pop()
        const tagTok = stack[stack.length - 1]?.t === 'name' ? pop() : null
        if (!propsDict && propName) {
          const entry = resolveRes(propName, 'Properties')
          if (entry?.t === 'dict') propsDict = entry
        }
        const tag = tagTok?.v ?? ''
        const mcid = propsDict ? num(dictGet(propsDict, 'MCID')) : null
        let artifact = false
        let artifactType = null
        if (tag === 'Artifact') {
          artifact = true
          artifactType = (propsDict ? name(dictGet(propsDict, 'Type')) : null)
            ?? (propsDict ? name(dictGet(propsDict, 'Subtype')) : null)
        }
        markStack.push({ tag, mcid: mcid ?? null, artifact, artifactType })
        break
      }
      case 'EMC': markStack.pop(); break
      default: break
    }
  }
}

// ---------- structure tree ----------
let orderCounter = 0

function walkStruct(pdf, value, objNum, parent, out, depth) {
  if (depth > 64) return null
  if (value?.t === 'ref') {
    const o = pdf.getObject(value.obj)
    return walkStruct(pdf, o, value.obj, parent, out, depth)
  }
  if (value?.t !== 'dict') return null
  const type = name(dictValue(value, 'Type'))
  if (type === 'MCR') return { kind: 'mcr', pageRef: ref(dictValue(value, 'Pg')), mcid: num(dictValue(value, 'MCID')), parent }
  if (type === 'OBJR') return { kind: 'objr', annotRef: dictValue(value, 'Obj'), parent }
  if (type === 'StructElem' || dictGet(value, 'S')) {
    const el = {
      obj: objNum,
      role: name(dictGet(value, 'S')) ?? null,
      parent,
      kids: [],
      alt: dictValue(value, 'Alt') ? decodePdfText(str(dictValue(value, 'Alt'))) : null,
      actualText: dictValue(value, 'ActualText') ? decodePdfText(str(dictValue(value, 'ActualText'))) : null,
      lang: dictValue(value, 'Lang') ? decodePdfText(str(dictValue(value, 'Lang'))) : null,
      id: dictValue(value, 'ID') ? decodePdfText(str(dictValue(value, 'ID'))) : null,
      title: dictValue(value, 'T') ? decodePdfText(str(dictValue(value, 'T'))) : null,
      pgRef: ref(dictValue(value, 'Pg')),
      attrOwner: name(dictValue(dictValue(value, 'A'), 'O')),
      listNumbering: null,
      scope: null,
      printFieldRole: null,
      printFieldDesc: null,
      order: orderCounter++,
    }
    const a = dictValue(value, 'A')
    if (a?.t === 'dict' || a?.t === 'ref') {
      const ad = derefDict(pdf, a)
      if (ad) {
        el.listNumbering = name(dictGet(ad, 'ListNumbering'))
        el.scope = name(dictGet(ad, 'Scope'))
        el.printFieldRole = name(dictGet(ad, 'Role'))
        el.printFieldDesc = dictGet(ad, 'Desc') ? decodePdfText(str(dictGet(ad, 'Desc'))) : null
        el.printFieldChecked = name(dictGet(ad, 'checked'))
      }
    }
    out.push(el)
    const kValue = dictGet(value, 'K')
    const kItems = kValue ? (kValue.t === 'arr' ? kValue.v : [kValue]) : []
    for (const k of kItems) {
      if (k.t === 'num') el.kids.push({ kind: 'mcid', mcid: k.v, elem: el })
      else {
        const child = walkStruct(pdf, k, null, el, out, depth + 1)
        if (child && (child.kind === 'mcr' || child.kind === 'objr' || child.role)) el.kids.push(child)
      }
    }
    return el
  }
  return null
}

// ---------- parent tree (number tree with /Nums or /Kids) ----------
function parentTreeLookup(pdf, rootValue, key, depth = 0) {
  if (!rootValue || depth > 8) return null
  const dict = derefDict(pdf, rootValue)
  if (!dict) return null
  const nums = arr(dictGet(dict, 'Nums'))
  if (nums) {
    for (let i = 0; i + 1 < nums.length; i += 2) {
      if (nums[i].t !== 'num') continue
      const base = nums[i].v
      const value = nums[i + 1]
      if (value.t === 'arr') {
        // ranged entry: key `base + j` is element `value.v[j]` (with null holes)
        if (key >= base && key - base < value.v.length) return value.v[key - base]
      } else if (base === key) return value
    }
  }
  const kids = arr(dictGet(dict, 'Kids'))
  if (kids) {
    for (const kid of kids) {
      const kd = derefDict(pdf, kid)
      if (!kd) continue
      const lim = arr(dictGet(kd, 'Limits'))
      if (lim && lim.length === 2 && lim[0].t === 'num' && lim[1].t === 'num') {
        if (key < lim[0].v || key > lim[1].v) continue
      }
      const found = parentTreeLookup(pdf, kid, key, depth + 1)
      if (found) return found
    }
  }
  return null
}

// ---------- main ----------
export function analyze(bytes) {
  const pdf = new PDFFile(bytes)
  if (pdf.encrypted) throw new PDFError('The file is encrypted; its tags cannot be read')
  const doc = { errors: [], pdf }
  const catalog = derefDict(pdf, pdf.trailer.get('Root'))
  if (!catalog) throw new PDFError('The document catalog is missing or unreadable')
  doc.catalog = {
    lang: dictValue(catalog, 'Lang') ? decodePdfText(str(dictValue(catalog, 'Lang'))) : null,
    displayDocTitle: (() => {
      const vp = derefDict(pdf, dictValue(catalog, 'ViewerPreferences'))
      return vp ? dictGet(vp, 'DisplayDocTitle')?.v === true : false
    })(),
  }
  const infoDict = derefDict(pdf, pdf.trailer.get('Info'))
  doc.info = { title: infoDict && dictValue(infoDict, 'Title') ? decodePdfText(str(dictValue(infoDict, 'Title'))) : null }
  doc.xmp = readXmp(pdf, catalog)

  const pagesRootDict = derefDict(pdf, dictValue(catalog, 'Pages'))
  if (!pagesRootDict) throw new PDFError('The page tree is missing or unreadable')
  doc.pages = []
  collectPages(pdf, pagesRootDict, null, doc, { media: null, rotate: 0, resources: null })
  if (!doc.pages.length) throw new PDFError('The document has no readable pages')

  orderCounter = 0
  const structRoot = derefDict(pdf, dictValue(catalog, 'StructTreeRoot'))
  doc.roleMap = new Map()
  doc.elements = []
  doc.topElements = []
  if (structRoot) {
    const rm = dictValue(structRoot, 'RoleMap')
    if (rm?.t === 'dict') for (const [k, v] of rm.v) doc.roleMap.set(k, name(v))
    const kValue = dictGet(structRoot, 'K')
    const kItems = kValue ? (kValue.t === 'arr' ? kValue.v : [kValue]) : []
    for (const k of kItems) {
      const el = walkStruct(pdf, k, k.t === 'ref' ? k.obj : null, null, doc.elements, 0)
      if (el?.role) doc.topElements.push(el)
    }
    doc.parentTree = dictGet(structRoot, 'ParentTree')
  }

  // map MCIDs → elements: ParentTree first, tree walk fallback
  const keyOf = (pageObj, mcid) => pageObj + ':' + mcid
  doc.mcidIndex = new Map()
  const elementByObj = new Map(doc.elements.map((e) => [e.obj, e]))

  if (doc.parentTree) {
    for (const page of doc.pages) {
      const sp = page.structParents ?? 0
      const mcids = new Set([...page.runs, ...page.graphics].map((r) => r.mcid).filter((m) => m != null))
      for (const m of mcids) {
        const key = keyOf(page.objNum, m)
        if (doc.mcidIndex.has(key)) continue
        const value = parentTreeLookup(pdf, doc.parentTree, sp + m)
        const el = valueToElement(pdf, value, elementByObj)
        if (el) doc.mcidIndex.set(key, el)
      }
    }
  }
  for (const el of doc.elements) {
    let pg = el.pgRef
    let anc = el.parent
    while (pg == null && anc) { pg = anc.pgRef; anc = anc.parent }
    if (pg == null) continue
    for (const k of el.kids) {
      if (k.kind === 'mcid') {
        const key = keyOf(pg, k.mcid)
        if (!doc.mcidIndex.has(key)) doc.mcidIndex.set(key, el)
      } else if (k.kind === 'mcr' && k.pageRef != null) {
        const key = keyOf(k.pageRef, k.mcid)
        if (!doc.mcidIndex.has(key)) doc.mcidIndex.set(key, el)
      }
    }
  }

  // annotations → elements
  doc.annotIndex = new Map()
  for (const el of doc.elements) {
    for (const k of el.kids) {
      if (k.kind === 'objr' && k.annotRef?.t === 'ref') doc.annotIndex.set(k.annotRef.obj, el)
    }
  }
  if (doc.parentTree) {
    for (const page of doc.pages) {
      for (const a of page.annots) {
        if (doc.annotIndex.has(a.objNum)) continue
        const sp = a.dict ? num(dictGet(a.dict, 'StructParent')) : null
        if (sp == null) continue
        const el = valueToElement(pdf, parentTreeLookup(pdf, doc.parentTree, sp), elementByObj)
        if (el) doc.annotIndex.set(a.objNum, el)
      }
    }
  }

  // element content assembly
  for (const el of doc.elements) { el.runs = []; el.graphics = []; el.annotations = [] }
  for (const [pIdx, page] of doc.pages.entries()) {
    for (const run of page.runs) {
      const el = run.mcid != null ? doc.mcidIndex.get(keyOf(page.objNum, run.mcid)) : null
      if (el) { el.runs.push(run); run.element = el; run.elementSeq = el.order }
    }
    for (const g of page.graphics) {
      const el = g.mcid != null ? doc.mcidIndex.get(keyOf(page.objNum, g.mcid)) : null
      if (el) { el.graphics.push(g); g.element = el }
    }
    for (const a of page.annots) {
      const el = doc.annotIndex.get(a.objNum)
      if (el) el.annotations.push({ ...a, page: pIdx })
    }
  }
  for (const el of doc.elements) {
    el.allRuns = collectDescendants(el, 'runs')
    el.allGraphics = collectDescendants(el, 'graphics')
    el.allAnnotations = collectDescendants(el, 'annotations')
    el.allText = joinRuns(el.allRuns)
    el.ownText = joinRuns(el.runs)
    el.decoded = el.allRuns.length > 0 && el.allRuns.every((r) => r.text != null)
    el.pages = [...new Set(el.allRuns.map((r) => r.page).concat(el.allGraphics.map((g) => g.page)))]
    const boxes = [...el.allRuns.map((r) => r.box), ...el.allGraphics.map((g) => g.box)]
    el.boxes = boxes.length ? mergeBoxes(boxes) : null
    el.hasGraphics = el.allGraphics.length > 0
    el.hasImage = el.allGraphics.some((g) => g.kind === 'image')
  }
  for (const el of doc.elements) {
    let lang = el.lang
    let anc = el.parent
    while (!lang && anc) { lang = anc.lang; anc = anc.parent }
    el.effectiveLang = lang ?? doc.catalog.lang ?? null
    el.mappedRole = doc.roleMap.get(el.role) ?? el.role
  }

  // linear reading order over content items
  doc.contentOrder = []
  let seq = 0
  const orderWalk = (el) => {
    for (const k of el.kids) {
      if (k.kind === 'mcid') doc.contentOrder.push({ type: 'mcid', elem: el, mcid: k.mcid, seq: seq++ })
      else if (k.kind === 'mcr') doc.contentOrder.push({ type: 'mcr', elem: el, mcid: k.mcid, pageRef: k.pageRef, seq: seq++ })
      else if (k.kind === 'objr') doc.contentOrder.push({ type: 'objr', elem: el, annotObj: k.annotRef?.obj, seq: seq++ })
      else if (k.role) orderWalk(k)
    }
  }
  for (const top of doc.topElements) orderWalk(top)
  return doc
}

function joinRuns(runs) {
  let out = ''
  let prev = null
  for (const r of runs) {
    const t = r.text
    if (prev) {
      const newLine = Math.abs(r.y - prev.y) > Math.max(1.5, prev.size * 0.35)
      if (newLine) out += ' '
    }
    out += t ?? ''
    prev = r
  }
  return out
}

function collectDescendants(el, field) {
  const out = []
  const walk = (e) => {
    out.push(...e[field])
    for (const k of e.kids) if (k.role) walk(k)
  }
  walk(el)
  return out
}

function valueToElement(pdf, value, elementByObj) {
  if (!value) return null
  if (value.t === 'ref') return elementByObj.get(value.obj) ?? null
  if (value.t === 'arr') {
    for (const item of value.v) {
      const el = valueToElement(pdf, item, elementByObj)
      if (el) return el
    }
  }
  return null
}

function mergeBoxes(boxes) {
  let l = Infinity, b = Infinity, r = -Infinity, t = -Infinity
  for (const [bl, bb, br, bt] of boxes) {
    l = Math.min(l, bl); b = Math.min(b, bb); r = Math.max(r, br); t = Math.max(t, bt)
  }
  return [l, b, r, t]
}

function collectPages(pdf, dict, objNum, doc, inherited, depth = 0) {
  if (depth > 64) return
  const type = name(dictValue(dict, 'Type'))
  const mediaArr = arr(dictValue(dict, 'MediaBox'))
  const rotate = num(dictValue(dict, 'Rotate'))
  const resources = dictValue(dict, 'Resources')
  const inh = {
    media: mediaArr ? mediaArr.map((v) => num(v) ?? 0) : inherited.media,
    rotate: rotate ?? inherited.rotate,
    resources: resources ?? inherited.resources,
  }
  if (type === 'Page' || (!type && (dictValue(dict, 'Contents') || dictValue(dict, 'MediaBox')) && !arr(dictValue(dict, 'Kids')))) {
    doc.pages.push(makePage(pdf, dict, objNum, inh, doc))
    return
  }
  const kids = arr(dictValue(dict, 'Kids')) ?? []
  for (const kid of kids) {
    const kd = derefDict(pdf, kid)
    if (kd) collectPages(pdf, kd, kid.t === 'ref' ? kid.obj : null, doc, inh, depth + 1)
  }
}

function makePage(pdf, dict, objNum, inh, doc) {
  const media = inh.media ?? [0, 0, 612, 792]
  const page = {
    objNum, media, rotate: inh.rotate ?? 0,
    structParents: num(dictValue(dict, 'StructParents')) ?? null,
    runs: [], graphics: [], annots: [],
  }
  page.width = media[2] - media[0]
  page.height = media[3] - media[1]
  const contentsValue = dictValue(dict, 'Contents')
  const parts = contentsValue?.t === 'arr' ? contentsValue.v : contentsValue ? [contentsValue] : []
  const dataParts = []
  let missingContent = false
  for (const part of parts) {
    const stream = derefStream(pdf, part)
    if (stream?.data == null) missingContent = true
    else dataParts.push(stream.data)
  }
  if (missingContent) page.errors = ['a content stream uses an unsupported filter']
  const data = Buffer.concat(dataParts)
  const markStack = []
  if (data.length) {
    try {
      interpretContent(pdf, data, inh.resources, doc.pages.length, page, markStack, 0, doc)
    } catch (e) {
      page.errors = ['content interpretation failed: ' + (e?.message ?? e)]
    }
    if (markStack.length) doc.errors.push('page ' + (doc.pages.length) + ' has unbalanced marked content')
  }
  for (const a of arr(dictValue(dict, 'Annots')) ?? []) {
    const ad = derefDict(pdf, a)
    if (ad) {
      page.annots.push({
        objNum: a.t === 'ref' ? a.obj : null,
        dict: ad,
        subtype: name(dictValue(ad, 'Subtype')),
        rect: arr(dictValue(ad, 'Rect'))?.map((v) => num(v) ?? 0) ?? null,
        contents: dictValue(ad, 'Contents') ? decodePdfText(str(dictValue(ad, 'Contents'))) : null,
      })
    }
  }
  return page
}

function readXmp(pdf, catalog) {
  const stream = derefStream(pdf, dictValue(catalog, 'Metadata'))
  if (!stream?.data) return { title: null, pdfuaPart: null, raw: null }
  const text = stream.data.toString('utf8')
  const out = { raw: text, title: null, pdfuaPart: null }
  const m = /<dc:title>([\s\S]*?)<\/dc:title>/.exec(text)
  if (m) {
    const li = /<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/.exec(m[1])
    out.title = li ? decodeXmlEntities(li[1].trim()) : null
  }
  const part = /<pdfuaid:part>\s*(\d+)\s*<\/pdfuaid:part>/.exec(text)
  out.pdfuaPart = part ? parseInt(part[1], 10) : null
  return out
}

function decodeXmlEntities(s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#x([0-9a-fA-F]+);/g, (_, d) => String.fromCodePoint(parseInt(d, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, '&')
}
