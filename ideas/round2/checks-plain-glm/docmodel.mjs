// docmodel.mjs — turns a parsed PdfDocument into a semantic model:
// pages with executed content runs (text + graphics, marked-content scopes),
// fonts with unicode maps, structure elements, annotations, XMP and Info.

import { PdfDocument, PdfName as Name, name, decodeStream, PdfError } from './reader.mjs'

const N = s => name(s)
const num = v => (typeof v === 'number' && Number.isFinite(v)) ? v : null
const deref = (doc, v) => v && typeof v === 'object' && v.$ref !== undefined ? doc.get(v.$ref) : v
const isMap = v => v instanceof Map
const isArr = v => Array.isArray(v)
const asArray = v => isArr(v) ? v : v === undefined || v === null ? [] : [v]

// ------------------------------------------------------------- WinAnsi + AGL

const WIN_ANSI = buildWinAnsi()
function buildWinAnsi() {
  const t = []
  for (let i = 0; i < 32; i++) t[i] = ''
  for (let i = 32; i < 127; i++) t[i] = String.fromCharCode(i)
  t[127] = ''
  const hi = ['€', null, '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', null, 'Ž', null, null, '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', null, 'ž', 'Ÿ']
  for (let i = 0; i < hi.length; i++) t[128 + i] = hi[i] ?? ''
  for (let i = 160; i < 256; i++) t[i] = String.fromCharCode(i)
  return t
}
const AGL = buildAgl()
function buildAgl() {
  const base = 'space exclam quotedbl numbersign dollar percent ampersand quoteright parenleft parenright asterisk plus comma hyphen period slash zero one two three four five six seven eight nine colon semicolon less equal greater question at bracketleft backslash bracketright asciicircum underscore quoteleft braceleft bar braceright asciitilde'.split(' ')
  const m = new Map()
  base.forEach((g, i) => { if (i < 32) m.set(g, ' ') })
  m.set('space', ' '); m.set('exclam', '!'); m.set('quotedbl', '"'); m.set('numbersign', '#'); m.set('dollar', '$')
  m.set('percent', '%'); m.set('ampersand', '&'); m.set('quoteright', '\u2019'); m.set('parenleft', '('); m.set('parenright', ')')
  m.set('asterisk', '*'); m.set('plus', '+'); m.set('comma', ','); m.set('hyphen', '-'); m.set('period', '.'); m.set('slash', '/')
  for (let i = 0; i < 10; i++) m.set('zero one two three four five six seven eight nine'.split(' ')[i], String(i))
  m.set('colon', ':'); m.set('semicolon', ';'); m.set('less', '<'); m.set('equal', '='); m.set('greater', '>'); m.set('question', '?'); m.set('at', '@')
  for (let i = 0; i < 26; i++) { m.set(String.fromCharCode(65 + i), String.fromCharCode(65 + i)); m.set(String.fromCharCode(97 + i), String.fromCharCode(97 + i)) }
  m.set('bracketleft', '['); m.set('backslash', '\\'); m.set('bracketright', ']'); m.set('asciicircum', '^'); m.set('underscore', '_')
  m.set('quoteleft', '\u2018'); m.set('braceleft', '{'); m.set('bar', '|'); m.set('braceright', '}'); m.set('asciitilde', '~')
  m.set('bullet', '\u2022'); m.set('middot', '\u00b7'); m.set('endash', '\u2013'); m.set('emdash', '\u2014')
  m.set('quotedblleft', '\u201c'); m.set('quotedblright', '\u201d')
  m.set('ellipsis', '\u2026'); m.set('dagger', '\u2020'); m.set('degree', '\u00b0'); m.set('plusminus', '\u00b1')
  m.set('mu', '\u00b5'); m.set('multiply', '\u00d7'); m.set('divide', '\u00f7'); m.set('copyright', '\u00a9'); m.set('registered', '\u00ae')
  m.set('trademark', '\u2122'); m.set('section', '\u00a7'); m.set('paragraph', '\u00b6'); m.set('sterling', '\u00a3'); m.set('euro', '\u20ac')
  m.set('dotaccent', '\u02d9'); m.set('circumflex', '\u02c6'); m.set('caron', '\u02c7'); m.set('breve', '\u02d8'); m.set('cedilla', '\u00b8')
  const accents = { acute: '\u0301', grave: '\u0300', circumflex: '\u02c6', dieresis: '\u00a8', tilde: '\u0303', ring: '\u02da', cedilla: '\u00b8', slash: '\u0338', macron: '\u00af', breve: '\u02d8', caron: '\u02c7', ogonek: '\u02db', dotaccent: '\u02d9', hungarumlaut: '\u030b' }
  for (const [a, mark] of Object.entries(accents)) for (const c of 'AEIOUaeiouYyCcNn') m.set(c + a, c + mark)
  m.set('germandbls', '\u00df'); m.set('ae', '\u00e6'); m.set('AE', '\u00c6'); m.set('oe', '\u0153'); m.set('OE', '\u0152')
  m.set('eth', '\u00f0'); m.set('Eth', '\u00d0'); m.set('thorn', '\u00fe'); m.set('Thorn', '\u00de'); m.set('oslash', '\u00f8'); m.set('Oslash', '\u00d8')
  m.set('lslash', '\u0142'); m.set('Lslash', '\u0141'); m.set('ssa', '\u00df')
  return m
}

// ------------------------------------------------------------- fonts

function parseToUnicode(cmapText) {
  const map = new Map()
  if (!cmapText) return map
  const src = cmapText.toString('latin1')
  const hexVal = h => parseInt(h.replace(/[^0-9A-Fa-f]/g, ''), 16)
  const hexStr = h => {
    const clean = h.replace(/[^0-9A-Fa-f]/g, '')
    let out = ''
    if (clean.length % 4 === 0) { // UTF-16BE code units
      for (let i = 0; i + 3 < clean.length; i += 4) out += String.fromCharCode(parseInt(clean.substr(i, 4), 16))
    } else {
      for (let i = 0; i + 1 < clean.length; i += 2) out += String.fromCharCode(parseInt(clean.substr(i, 2), 16))
    }
    return out
  }
  let m
  const bfchar = /beginbfchar([\s\S]*?)endbfchar/g
  while ((m = bfchar.exec(src))) {
    const pair = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let p
    while ((p = pair.exec(m[1]))) map.set(hexVal(p[1]), hexStr(p[2]))
  }
  const bfrange = /beginbfrange([\s\S]*?)endbfrange/g
  while ((m = bfrange.exec(src))) {
    const single = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let p
    while ((p = single.exec(m[1]))) {
      const lo = hexVal(p[1]), hi = hexVal(p[2]), base = hexStr(p[3])
      if (hi - lo > 65535) continue
      for (let c = lo; c <= hi; c++) map.set(c, base)
    }
    const arr = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([^\]]*)\]/g
    while ((p = arr.exec(m[1]))) {
      const lo = hexVal(p[1]), hi = hexVal(p[2])
      const dsts = p[3].match(/<([0-9A-Fa-f]+)>/g) || []
      for (let c = lo; c <= hi && c - lo < dsts.length; c++) map.set(c, hexStr(dsts[c - lo]))
    }
  }
  return map
}

function parseDifferences(diffArray) {
  // returns Map: code -> glyph name string
  const out = new Map()
  let code = 0
  for (const item of diffArray) {
    if (typeof item === 'number') code = item
    else if (item instanceof Name) { out.set(code, item.v); code++ }
  }
  return out
}

function loadFont(doc, fontRef, resourcesHint) {
  const dict0 = deref(doc, fontRef)
  if (!isMap(dict0)) return null
  const subtype = dict0.get(N('Subtype')) instanceof Name ? dict0.get(N('Subtype')).v : ''
  const baseName = dict0.get(N('BaseFont')) instanceof Name ? dict0.get(N('BaseFont')).v : ''
  let toUnicode = new Map(), codeLen = 1, widthsFn = null, ascent = 800, descent = -200, flags = 0
  let unknownCount = 0, total = 0
  const descriptor = deref(doc, dict0.get(N('FontDescriptor')))
  if (isMap(descriptor)) {
    ascent = num(descriptor.get(N('Ascent'))) ?? 800
    descent = num(descriptor.get(N('Descent'))) ?? -200
    flags = num(descriptor.get(N('Flags'))) ?? 0
  }
  const tu = deref(doc, dict0.get(N('ToUnicode')))
  if (tu && tu.dict && tu.raw) {
    const txt = decodeStream(tu.dict, tu.raw)
    if (txt) toUnicode = parseToUnicode(txt)
  }
  const boldByName = /bold|black|heavy|demi|semib/i.test(baseName)
  const boldByFlags = (flags & (1 << 18)) !== 0
  if (subtype === 'Type0') {
    codeLen = 2
    const enc = deref(doc, dict0.get(N('Encoding')))
    if (enc instanceof Name) {
      if (/Identity-H|Identity-V|OneByteIdentityH|UCS/.test(enc.v)) codeLen = enc.v.startsWith('OneByte') ? 1 : 2
    } else if (enc && enc.dict && enc.raw) {
      const txt = decodeStream(enc.dict, enc.raw)
      if (txt) {
        const src = txt.toString('latin1')
        const m = /begincodespacerange\s*<([0-9A-Fa-f]+)>/i.exec(src)
        if (m) codeLen = Math.max(1, Math.floor(m[1].length / 2))
      }
    }
    const descendants = asArray(deref(doc, dict0.get(N('DescendantFonts'))))
    const cid = deref(doc, descendants[0])
    if (isMap(cid)) {
      const wArr = deref(doc, cid.get(N('W')))
      const dw = num(cid.get(N('DW'))) ?? 1000
      const wMap = new Map()
      if (isArr(wArr)) {
        let i = 0
        while (i < wArr.length) {
          const c = num(wArr[i])
          if (c === null) { i++; continue }
          const nxt = wArr[i + 1]
          if (isArr(nxt)) { nxt.forEach((w, j) => { const ww = num(w); if (ww !== null) wMap.set(c + j, ww) }); i += 2 }
          else {
            const c2 = num(nxt), w = num(wArr[i + 2])
            if (c2 !== null && w !== null) for (let k = c; k <= c2; k++) wMap.set(k, w)
            i += 3
          }
        }
      }
      widthsFn = code => wMap.get(code) ?? dw
    }
    return { subtype, baseName, codeLen, toUnicode, widthsFn: widthsFn || (() => 1000), ascent, descent, bold: boldByName || boldByFlags }
  }
  // simple fonts
  const firstChar = num(dict0.get(N('FirstChar'))) ?? 0
  const widthsRaw = asArray(deref(doc, dict0.get(N('Widths'))))
  const widths = widthsRaw.map(w => num(w))
  const missing = isMap(descriptor) ? (num(descriptor.get(N('MissingWidth'))) ?? 500) : 500
  widthsFn = code => widths[code - firstChar] ?? missing
  let codeToUnicode = null
  const encObj = deref(doc, dict0.get(N('Encoding')))
  let differences = new Map()
  if (isMap(encObj)) {
    const d = deref(doc, encObj.get(N('Differences')))
    if (isArr(d)) differences = parseDifferences(d)
    const base = encObj.get(N('BaseEncoding'))
    if (base instanceof Name && base.v === 'MacRomanEncoding') codeToUnicode = macRomanTable()
  }
  if (!codeToUnicode) codeToUnicode = WIN_ANSI
  return {
    subtype, baseName, codeLen: 1, toUnicode, widthsFn,
    ascent, descent, bold: boldByName || boldByFlags,
    decodeCode: (code, font) => {
      if (font.toUnicode.has(code)) return font.toUnicode.get(code)
      const gname = differences.get(code)
      if (gname !== undefined) {
        if (AGL.has(gname)) return AGL.get(gname)
        if (/^uni([0-9A-Fa-f]{4})/.test(gname)) return String.fromCharCode(parseInt(gname.slice(3, 7), 16))
        return null
      }
      return codeToUnicode[code] ?? null
    },
  }
}
function macRomanTable() {
  const t = []
  for (let i = 32; i < 127; i++) t[i] = String.fromCharCode(i)
  const high = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ'.split('')
  for (let i = 0; i < high.length; i++) t[128 + i] = high[i]
  return t
}

// ------------------------------------------------------------- pages

export function collectPages(doc) {
  const root = doc.doc
  const pagesTree = deref(doc, root.get(N('Pages')))
  const pages = []
  if (!isMap(pagesTree)) return pages
  const walk = (node, inherited, depth, nodeObjNum) => {
    if (depth > 64 || !isMap(node)) return
    const inh = { resources: inherited.resources, mediaBox: inherited.mediaBox, rotate: inherited.rotate }
    const r = deref(doc, node.get(N('Resources')))
    if (isMap(r)) inh.resources = mergeResources(inherited.resources, r)
    const mb = node.get(N('MediaBox'))
    if (isArr(mb) && mb.length === 4) inh.mediaBox = mb.map(Number)
    const rot = num(node.get(N('Rotate')))
    if (rot !== null) inh.rotate = rot
    const type = node.get(N('Type'))
    if (type instanceof Name && type.v === 'Page') {
      pages.push(makePage(doc, node, inh, pages.length + 1, nodeObjNum))
      return
    }
    for (const kid of asArray(node.get(N('Kids')))) {
      const kd = deref(doc, kid)
      if (isMap(kd)) walk(kd, inh, depth + 1, kid && kid.$ref !== undefined ? kid.$ref : null)
    }
  }
  const rootRef = doc.doc.get(N('Pages'))
  walk(pagesTree, { resources: null, mediaBox: [0, 0, 595, 842], rotate: 0 }, 0, rootRef && rootRef.$ref !== undefined ? rootRef.$ref : null)
  return pages
}
function mergeResources(a, b) {
  if (!a) return b
  const out = new Map(a)
  for (const [k, v] of b) {
    if (k.v === 'Font' || k.v === 'XObject' || k.v === 'Properties' || k.v === 'ExtGState' || k.v === 'Pattern' || k.v === 'Shading' || k.v === 'ColorSpace') {
      const av = derefSafe(a.get(k)), bv = derefSafe(v)
      if (isMap(av) && isMap(bv)) { const m = new Map(av); for (const [k2, v2] of bv) m.set(k2, v2); out.set(k, m); continue }
    }
    out.set(k, v)
  }
  return out
}
function derefSafe(v) { return v } // caller resolves later

function makePage(doc, dict, inh, index, objNum) {
  const contentsRef = dict.get(N('Contents'))
  const streams = []
  const pushStream = (s, num) => {
    if (s && s.dict && s.raw !== undefined) {
      const data = decodeStream(s.dict, s.raw)
      if (data) streams.push({ objNum: num ?? null, data })
    }
  }
  const contentsRaw = deref(doc, contentsRef)
  if (contentsRaw && contentsRaw.raw !== undefined) pushStream(contentsRaw, contentsRef && contentsRef.$ref !== undefined ? contentsRef.$ref : null)
  else if (isArr(contentsRaw)) for (const c of contentsRaw) pushStream(deref(doc, c), c && c.$ref !== undefined ? c.$ref : null)
  const annots = []
  for (const a of asArray(deref(doc, dict.get(N('Annots'))))) {
    const ad = deref(doc, a)
    if (!isMap(ad)) continue
    const rect = asArray(ad.get(N('Rect'))).map(Number)
    const structParent = num(ad.get(N('StructParent')))
    annots.push({
      objNum: a && a.$ref !== undefined ? a.$ref : null,
      dict: ad,
      subtype: ad.get(N('Subtype')) instanceof Name ? ad.get(N('Subtype')).v : null,
      rect: rect.length === 4 ? rect : null,
      contents: typeof ad.get(N('Contents')) === 'string' ? ad.get(N('Contents')) : null,
      structParent,
      page: index,
    })
  }
  return {
    index, objNum, dict, resources: inh.resources, mediaBox: inh.mediaBox, rotate: inh.rotate ?? 0,
    streams, annots,
    structParents: num(dict.get(N('StructParents'))) ?? 0,
    tabs: dict.get(N('Tabs'),
    ) instanceof Name ? dict.get(N('Tabs')).v : null,
  }
}

// ------------------------------------------------------------- content execution

function mul(m1, m2) { // m1 × m2 (apply m2 first, then m1)
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ]
}
function applyM(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] }
function transformBox(m, x0, y0, x1, y1) {
  const pts = [applyM(m, x0, y0), applyM(m, x1, y0), applyM(m, x0, y1), applyM(m, x1, y1)]
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

function cmykToRgb(c, m, y, k) {
  return [Math.min(1, 1 - Math.min(1, c + k)), Math.min(1, 1 - Math.min(1, m + k)), Math.min(1, 1 - Math.min(1, y + k))]
}

class ContentLexer {
  constructor(buf) { this.buf = buf; this.pos = 0; this.len = buf.length }
  skipSpace() {
    const b = this.buf
    while (this.pos < this.len) {
      const c = b[this.pos]
      if (c === 0x25) { while (this.pos < this.len && b[this.pos] !== 10 && b[this.pos] !== 13) this.pos++ }
      else if (c === 0 || c === 9 || c === 10 || c === 12 || c === 13 || c === 32) this.pos++
      else break
    }
  }
  next() { // returns {op} for operators or operand values
    this.skipSpace()
    if (this.pos >= this.len) return null
    const c = this.buf[this.pos]
    if (c === 0x28) { this.pos++; let depth = 1, out = []
      while (this.pos < this.len) {
        const d = this.buf[this.pos]
        if (d === 0x5c) { const e = this.buf[this.pos + 1]
          if (e === 0x6e) out.push(10); else if (e === 0x72) out.push(13); else if (e === 0x74) out.push(9); else if (e === 0x62) out.push(8); else if (e === 0x66) out.push(12)
          else if (e >= 0x30 && e <= 0x37) { let oct = 0, n = 0; while (n < 3 && this.buf[this.pos + 1 + n] >= 0x30 && this.buf[this.pos + 1 + n] <= 0x37) { oct = oct * 8 + this.buf[this.pos + 1 + n] - 48; n++ }; out.push(oct & 255); this.pos += 1 + n; continue }
          else out.push(e)
          this.pos += 2; continue }
        if (d === 10 && this.buf[this.pos + 1] === 13) { out.push(10); this.pos += 2; continue }
        if (d === 13) { out.push(10); this.pos++; continue }
        if (d === 0x28) depth++
        if (d === 0x29) { depth--; if (depth === 0) { this.pos++; break } }
        out.push(d); this.pos++
      }
      return { str: Buffer.from(out) }
    }
    if (c === 0x3c) {
      if (this.buf[this.pos + 1] === 0x3c) return this.readDict()
      this.pos++
      let hex = ''
      while (this.pos < this.len && this.buf[this.pos] !== 0x3e) {
        const ch = String.fromCharCode(this.buf[this.pos])
        if (/[0-9A-Fa-f]/.test(ch)) hex += ch
        this.pos++
      }
      this.pos++
      if (hex.length % 2) hex += '0'
      return { str: Buffer.from(hex, 'hex') }
    }
    if (c === 0x2f) { this.pos++; let out = ''
      while (this.pos < this.len) {
        const d = this.buf[this.pos]
        if (d === 0x23 && this.pos + 2 < this.len) { out += String.fromCharCode(parseInt(this.buf.toString('latin1', this.pos + 1, this.pos + 3), 16)); this.pos += 3 }
        else if (d > 32 && d < 127) { out += String.fromCharCode(d); this.pos++ }
        else break
      }
      return { name: out }
    }
    if (c === 0x5b) { this.pos++; const out = []
      for (;;) { const t = this.next(); if (!t) break; if (t.endArray) break; out.push(t) }
      return { arr: out }
    }
    if (c === 0x3e) { this.pos += (this.buf[this.pos + 1] === 0x3e ? 2 : 1); return { endDict: true } }
    if (c === 0x5d) { this.pos++; return { endArray: true } }
    // number or operator
    const start = this.pos
    while (this.pos < this.len) {
      const d = this.buf[this.pos]
      if (d <= 32 || d > 126) break
      if ('[]<>(){}/%'.includes(String.fromCharCode(d))) break
      this.pos++
    }
    const tok = this.buf.toString('latin1', start, this.pos)
    if (!tok) { this.pos++; return null }
    const n = Number(tok)
    if (tok !== '' && Number.isFinite(n)) return { num: n }
    if (tok === 'true') return { bool: true }
    if (tok === 'false') return { bool: false }
    if (tok === 'null') return { null: true }
    return { op: tok }
  }
  readDict() {
    this.pos += 2
    const out = []
    for (;;) {
      const t = this.next()
      if (!t) break
      if (t.endDict) break
      out.push(t)
    }
    return { dict: out }
  }
  readInlineImage() { // after BI; returns {dict, data} or null
    const dict = []
    for (;;) {
      const t = this.next()
      if (!t) return null
      if (t.op === 'ID') break
      dict.push(t)
    }
    // binary data until EI on its own (approximately: whitespace EI)
    const start = this.pos
    const b = this.buf
    // skip single whitespace after ID
    if (b[this.pos] === 13 || b[this.pos] === 10 || b[this.pos] === 32) this.pos++
    const idx = b.indexOf('EI', this.pos)
    const data = idx > 0 ? b.subarray(this.pos, idx) : b.subarray(this.pos)
    this.pos = idx > 0 ? idx + 2 : this.len
    return { dict, data }
  }
}

class Executor {
  constructor(model, page, fontCache) {
    this.model = model
    this.doc = model.doc
    this.page = page
    this.fontCache = fontCache
    this.ctm = [1, 0, 0, 1, 0, 0]
    this.stack = []
    this.fill = null
    this.font = null
    this.fontSize = 0
    this.tm = [1, 0, 0, 1, 0, 0]
    this.lm = [1, 0, 0, 1, 0, 0]
    this.leading = 0
    this.charSpace = 0
    this.wordSpace = 0
    this.horizScale = 1
    this.path = []
    this.runs = []
    this.frames = [] // marked content stack
    this.artifacts = []
    this.currentStmKey = null
    this.depth = 0
    this.unknownGlyphs = 0
    this.totalGlyphs = 0
  }
  resources() { return this.resStack.length ? this.resStack[this.resStack.length - 1] : this.page.resources }
  resStack = []
  pushFrame(f) { this.frames.push(f) }
  popFrame() { this.frames.pop() }
  innerMcid() { for (let i = this.frames.length - 1; i >= 0; i--) if (this.frames[i].mcid !== undefined) return this.frames[i]; return null }
  innerArtifact() { for (let i = this.frames.length - 1; i >= 0; i--) if (this.frames[i].artifact !== undefined) return this.frames[i]; return null }
  recordRun(run) {
    run.objNum = this.currentObjNum ?? null
    const mc = this.innerMcid()
    const art = this.innerArtifact()
    run.mcid = mc ? mc.mcid : null
    run.mcidStmKey = mc ? mc.stmKey : null
    run.artifactIndex = art ? art.artifactIndex : null
    this.runs.push(run)
    if (art) this.artifacts[art.artifactIndex].runs.push(run)
  }
  getFont(fontName) {
    const res = this.resources()
    if (!isMap(res)) return null
    const fonts = deref(this.doc, res.get(N('Font')))
    if (!isMap(fonts)) return null
    const ref = fonts.get(new Name(fontName))
    if (ref === undefined) return null
    const key = ref && ref.$ref !== undefined ? ref.$ref : fontName
    if (!this.fontCache.has(key)) {
      const f = loadFont(this.doc, ref)
      this.fontCache.set(key, f)
    }
    return this.fontCache.get(key)
  }
  getXObject(xname) {
    const res = this.resources()
    if (!isMap(res)) return null
    const xo = deref(this.doc, res.get(N('XObject')))
    if (!isMap(xo)) return null
    const v = xo.get(new Name(xname))
    if (v === undefined) return null
    const d = deref(this.doc, v)
    if (!d || d.dict === undefined) return null
    return { objNum: v && v.$ref !== undefined ? v.$ref : null, stream: d }
  }
  resolveProps(props) {
    if (props && props.name !== undefined) {
      const res = this.resources()
      if (isMap(res)) {
        const pr = deref(this.doc, res.get(N('Properties')))
        if (isMap(pr)) {
          const v = pr.get(new Name(props.name))
          if (v !== undefined) {
            const d = deref(this.doc, v)
            if (isMap(d)) return { dict: d }
          }
        }
      }
      return {}
    }
    if (props && props.dict !== undefined) {
      // convert token list to Map of normalized PDF values
      const m = new Map()
      const toks = props.dict
      const norm = t => {
        if (!t) return null
        if (t.num !== undefined) return t.num
        if (t.name !== undefined) return new Name(t.name)
        if (t.str !== undefined) return t.str.toString('latin1')
        if (t.arr !== undefined) return t.arr.map(norm)
        if (t.bool !== undefined) return t.bool
        return null
      }
      for (let i = 0; i < toks.length; i += 2) {
        const k = toks[i]
        if (k && k.name !== undefined) m.set(new Name(k.name), norm(toks[i + 1]))
      }
      return { dict: m }
    }
    return {}
  }
  execute(data, stmKey, objNum) {
    const prevStm = this.currentStmKey
    const prevObj = this.currentObjNum
    this.currentStmKey = stmKey
    this.currentObjNum = objNum ?? null
    const lx = new ContentLexer(data)
    const operands = []
    let guard = 0
    for (;;) {
      if (++guard > 4e6) break
      const t = lx.next()
      if (!t) break
      if (t.op === 'BI') {
        const img = lx.readInlineImage()
        const props = {}
        for (let i = 0; img && i + 1 < img.dict.length; i += 2) {
          const k = img.dict[i]
          if (k && k.name) props[k.name] = img.dict[i + 1]
        }
        const w = props.W ? props.W.num : 1, h = props.H ? props.H.num : 1
        const box = transformBox(this.ctm, 0, 0, w, h)
        this.recordRun({ kind: 'image', bbox: box, stmKey })
        continue
      }
      if (t.op) {
        this.applyOp(t.op, operands, stmKey, lx)
        operands.length = 0
        continue
      }
      if (t.endArray) { // nested ] inside dict parse handled elsewhere
        continue
      }
      operands.push(t)
      if (operands.length > 64) operands.shift()
    }
    this.currentStmKey = prevStm
    this.currentObjNum = prevObj
  }
  applyOp(op, operands, stmKey, lx) {
    const last = () => operands[operands.length - 1]
    const numAt = i => { const v = operands[i]; return v && v.num !== undefined ? v.num : null }
    switch (op) {
      case 'q': this.stack.push({ ctm: this.ctm, fill: this.fill }); if (this.stack.length > 128) this.stack.shift(); break
      case 'Q': { const s = this.stack.pop(); if (s) { this.ctm = s.ctm; this.fill = s.fill } break }
      case 'cm': {
        const v = [0, 1, 2, 3, 4, 5].map(i => numAt(i))
        if (v.every(x => x !== null)) this.ctm = mul(v, this.ctm)
        break
      }
      case 'gs': {
        const g = last()
        if (g && g.name !== undefined) {
          const res = this.resources()
          if (isMap(res)) {
            const eg = deref(this.doc, res.get(N('ExtGState')))
            if (isMap(eg)) {
              const gd = deref(this.doc, eg.get(new Name(g.name)))
              if (isMap(gd)) {
                const f = gd.get(N('Font'))
                if (isArr(f) && f.length >= 2) { this.setFontRef(f[0], num(f[1]) ?? this.fontSize) }
              }
            }
          }
        }
        break
      }
      case 'rg': { const v = [0, 1, 2].map(i => numAt(i)); if (v.every(x => x !== null)) this.fill = v; break }
      case 'g': { const v = numAt(0); if (v !== null) this.fill = [v, v, v]; break }
      case 'k': { const v = [0, 1, 2, 3].map(i => numAt(i)); if (v.every(x => x !== null)) this.fill = cmykToRgb(...v); break }
      case 'sc': case 'scn': {
        const vals = operands.filter(o => o.num !== undefined).map(o => o.num)
        if (vals.length === 3) this.fill = vals
        else if (vals.length === 1) this.fill = [vals[0], vals[0], vals[0]]
        else if (vals.length === 4) this.fill = cmykToRgb(...vals)
        break
      }
      case 'BT': this.tm = [1, 0, 0, 1, 0, 0]; this.lm = [1, 0, 0, 1, 0, 0]; break
      case 'ET': break
      case 'Tf': {
        const f = operands[0], s = numAt(1)
        if (f && f.name !== undefined && s !== null) this.setFontRef(f.name, s)
        break
      }
      case 'Tm': {
        const v = [0, 1, 2, 3, 4, 5].map(i => numAt(i))
        if (v.every(x => x !== null)) { this.tm = v.slice(); this.lm = v.slice() }
        break
      }
      case 'Td': { const x = numAt(0), y = numAt(1); if (x !== null && y !== null) { this.lm = mul([1, 0, 0, 1, x, y], this.lm); this.tm = this.lm.slice() } break }
      case 'TD': { const x = numAt(0), y = numAt(1); if (x !== null && y !== null) { this.leading = -y; this.lm = mul([1, 0, 0, 1, x, y], this.lm); this.tm = this.lm.slice() } break }
      case 'TL': { const v = numAt(0); if (v !== null) this.leading = v; break }
      case 'Tc': { const v = numAt(0); if (v !== null) this.charSpace = v; break }
      case 'Tw': { const v = numAt(0); if (v !== null) this.wordSpace = v; break }
      case 'Tz': { const v = numAt(0); if (v !== null && v !== 0) this.horizScale = v / 100; break }
      case 'T*': this.lm = mul([1, 0, 0, 1, 0, -this.leading], this.lm); this.tm = this.lm.slice(); break
      case 'Tj': { const s = last(); if (s && s.str) this.showString(s.str); break }
      case "'": { this.applyOp('T*', [], stmKey, lx); const s = last(); if (s && s.str) this.showString(s.str); break }
      case '"': { const w = numAt(0), v = numAt(1); if (w !== null) this.wordSpace = w; if (v !== null) this.charSpace = v; this.applyOp('T*', [], stmKey, lx); const s = operands[2]; if (s && s.str) this.showString(s.str); break }
      case 'TJ': {
        const a = last()
        if (a && a.arr) {
          for (const item of a.arr) {
            if (item.str) this.showString(item.str)
            else if (item.num !== undefined) { this.tm = mul([1, 0, 0, 1, -item.num / 1000 * this.fontSize, 0], this.tm) }
          }
        }
        break
      }
      case 're': {
        const x = numAt(0), y = numAt(1), w = numAt(2), h = numAt(3)
        if (x !== null && y !== null && w !== null && h !== null) this.path.push([x, y, x + w, y + h])
        break
      }
      case 'm': case 'l': {
        const x = numAt(0), y = numAt(1)
        if (x !== null && y !== null) this.path.push([x, y, x, y])
        break
      }
      case 'c': case 'v': case 'y': {
        const pts = []
        for (let i = 0; i + 1 < operands.length; i += 2) { const x = numAt(i), y = numAt(i + 1); if (x !== null && y !== null) pts.push([x, y, x, y]) }
        this.path.push(...pts)
        break
      }
      case 'S': case 's': case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': {
        this.flushPath('painted')
        break
      }
      case 'n': this.flushPath('nocolor'); break
      case 'Do': {
        const x = last()
        if (x && x.name !== undefined) this.doXObject(x.name)
        break
      }
      case 'BDC': {
        const tag = operands[0], props = operands[1]
        if (tag && tag.name !== undefined) {
          const resolved = this.resolveProps(props)
          const d = resolved.dict || new Map()
          const mcid = num(d.get(N('MCID')))
          if (tag.name === 'Artifact') {
            const type = d.get(N('Type'))
            const subtype = d.get(N('Subtype'))
            const idx = this.artifacts.push({
              page: this.page.index, type: type instanceof Name ? type.v : null,
              subtype: subtype instanceof Name ? subtype.v : null,
              rawType: type !== undefined && !(type instanceof Name) ? type : undefined,
              bbox: null, runs: [], text: null, stmKey,
              tag: tag.name,
            }) - 1
            this.pushFrame({ artifact: true, artifactIndex: idx })
          } else if (mcid !== null) {
            this.pushFrame({ mcid, stmKey: this.currentStmKey, page: this.page.index, tag: tag.name })
          } else {
            this.pushFrame({ other: true, tag: tag.name })
          }
        }
        break
      }
      case 'BMC': {
        const tag = operands[0]
        if (tag && tag.name === 'Artifact') {
          const idx = this.artifacts.push({ page: this.page.index, type: null, subtype: null, bbox: null, runs: [], text: null, stmKey: this.currentStmKey, tag: 'Artifact' }) - 1
          this.pushFrame({ artifact: true, artifactIndex: idx })
        } else this.pushFrame({ other: true, tag: tag && tag.name })
        break
      }
      case 'EMC': this.popFrame(); break
      default: break
    }
  }
  setFontRef(fontName, size) {
    const f = this.getFont(fontName)
    this.font = f
    this.fontSize = size
    this.fontName = fontName
  }
  flushPath(kind) {
    if (!this.path.length) { return }
    let box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x0, y0, x1, y1] of this.path) {
      box = [Math.min(box[0], Math.min(x0, x1)), Math.min(box[1], Math.min(y0, y1)), Math.max(box[2], Math.max(x0, x1)), Math.max(box[3], Math.max(y0, y1))]
    }
    const devBox = transformBox(this.ctm, ...box)
    this.recordRun({ kind: 'graphic', bbox: devBox, stmKey: this.currentStmKey, color: this.fill ? this.fill.slice() : null })
    this.path = []
  }
  doXObject(xname) {
    if (this.depth > 8) return
    const xo = this.getXObject(xname)
    if (!xo) return
    const d = xo.stream
    const sub = d.dict.get(N('Subtype'))
    if (!(sub instanceof Name)) return
    if (sub.v === 'Form') {
      const data = decodeStream(d.dict, d.raw)
      if (!data) return
      let matrix = [1, 0, 0, 1, 0, 0]
      const m = d.dict.get(N('Matrix'))
      if (isArr(m) && m.length === 6 && m.every(v => typeof v === 'number')) matrix = m.map(Number)
      const savedCtm = this.ctm
      this.ctm = mul(matrix, this.ctm)
      const savedRes = this.resStack[this.resStack.length - 1]
      const fres = deref(this.doc, d.dict.get(N('Resources')))
      this.resStack.push(isMap(fres) ? fres : savedRes || this.page.resources)
      this.depth++
      try { this.execute(data, xo.objNum !== null ? 'form:' + xo.objNum : this.currentStmKey, xo.objNum) }
      finally { this.depth--; this.ctm = savedCtm; this.resStack.pop() }
    } else if (sub.v === 'Image' || sub.v === 'PS') {
      const box = transformBox(this.ctm, 0, 0, 1, 1)
      this.recordRun({ kind: 'image', bbox: box, stmKey: this.currentStmKey })
    }
  }
  showString(strBytes) {
    const font = this.font
    if (!font) {
      const text = strBytes.toString('latin1')
      this.recordRun({ kind: 'text', text, bbox: null, stmKey: this.currentStmKey, size: this.fontSize, unknownFont: true })
      return
    }
    const codes = []
    for (let i = 0; i < strBytes.length;) {
      if (font.codeLen === 2 && i + 1 < strBytes.length) { codes.push((strBytes[i] << 8) | strBytes[i + 1]); i += 2 }
      else { codes.push(strBytes[i]); i += 1 }
    }
    let text = ''
    let unknown = 0
    for (const code of codes) {
      this.totalGlyphs++
      let u = null
      if (font.toUnicode && font.toUnicode.has(code)) u = font.toUnicode.get(code)
      else if (font.decodeCode) u = font.decodeCode(code, font)
      if (u === null || u === undefined) { u = '?'; unknown++; this.unknownGlyphs++ }
      text += u
      // advance
      const w = (font.widthsFn(code) / 1000) * this.fontSize * this.horizScale + (u === ' ' ? this.wordSpace : 0) + this.charSpace
      this.tm = mul([1, 0, 0, 1, w, 0], this.tm)
    }
    if (codes.length) {
      const full = mul(this.ctm, this.tmStart)
      const p0 = applyM(full, 0, 0)
      const p1 = applyM(mul(this.ctm, this.tm), 0, 0)
      const asc = (font.ascent / 1000) * this.fontSize, desc = (font.descent / 1000) * this.fontSize
      const box = [
        Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]) + Math.min(0, desc),
        Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1]) + Math.max(0, asc),
      ]
      this.recordRun({
        kind: 'text', text, bbox: box, baseline: p0[1], x0: p0[0], y0: p0[1],
        size: this.fontSize * Math.hypot(this.ctm[0], this.ctm[1]),
        bold: !!font.bold, fontName: font.baseName || this.fontName,
        color: this.fill ? this.fill.slice() : null, stmKey: this.currentStmKey,
      })
    }
  }
}

// patch: showString needs tmStart; wrap it
const origShow = Executor.prototype.showString
Executor.prototype.showString = function (strBytes) {
  this.tmStart = this.tm ? this.tm.slice() : [1, 0, 0, 1, 0, 0]
  origShow.call(this, strBytes)
}

// ------------------------------------------------------------- structure

export function buildModel(buffer) {
  const doc = new PdfDocument(buffer)
  if (doc.trailer && doc.trailer.get(N('Encrypt')) !== undefined)
    throw new Error('this PDF is encrypted; encrypted files are outside what these checks can read')
  const model = { doc, pages: [], elements: [], annotations: [], artifacts: [], xmp: {}, warnings: [] }
  model.pages = collectPages(doc)
  const fontCache = new Map()
  for (const page of model.pages) {
    const ex = new Executor(model, page, fontCache)
    for (const s of page.streams) ex.execute(s.data, 'page:' + page.index, s.objNum)
    page.runs = ex.runs
    page.artifacts = ex.artifacts.map(a => ({ ...a, page: page.index }))
    for (const a of page.artifacts) {
      a.text = a.runs.filter(r => r.kind === 'text').map(r => r.text).join(' ').trim() || null
      a.bbox = unionBox(a.runs.map(r => r.bbox))
      a.objNum = a.runs.length ? a.runs[0].objNum : null
    }
    model.artifacts.push(...page.artifacts)
    model.unknownGlyphs = (model.unknownGlyphs || 0) + ex.unknownGlyphs
    model.totalGlyphs = (model.totalGlyphs || 0) + ex.totalGlyphs
  }
  // form runs are keyed by 'form:N' inside page.runs already (stmKey)
  buildStructure(model)
  readMetadata(model)
  return model
}

function unionBox(boxes) {
  let box = null
  for (const b of boxes) {
    if (!b) continue
    box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b.slice()
  }
  return box
}

function buildStructure(model) {
  const doc = model.doc
  const root = deref(doc, doc.doc.get(N('StructTreeRoot')))
  if (!isMap(root)) { model.structRoot = null; return }
  model.structRoot = root
  const roleMap = new Map()
  const rm = deref(doc, root.get(N('RoleMap')))
  if (isMap(rm)) for (const [k, v] of rm) roleMap.set(k.v, v instanceof Name ? v.v : String(v))
  model.roleMap = roleMap
  model.parentTree = deref(doc, root.get(N('ParentTree')))
  let counter = 0
  const walk = (kidVal, parent, pageObjNum, depth) => {
    if (depth > 48) return null
    if (typeof kidVal === 'number') {
      const el = { type: 'mcid', mcid: kidVal, pageObjNum: pageObjNum, parent }
      parent && parent.rawKids.push(el)
      return el
    }
    if (kidVal && kidVal.$ref !== undefined) {
      const d = deref(doc, kidVal)
      return walkResolved(kidVal.$ref, d, parent, pageObjNum, depth)
    }
    if (isMap(kidVal)) return walkResolved(null, kidVal, parent, pageObjNum, depth)
    return null
  }
  const walkResolved = (objNum, d, parent, pageObjNum, depth) => {
    if (!isMap(d)) return null
    const type = d.get(N('Type'))
    if (type instanceof Name && type.v === 'OBJR') {
      const objRef = d.get(N('Obj'))
      const el = { type: 'objr', objNum, objRef, pageObjNum: pageObjNumFrom(d.get(N('Pg')), model), parent }
      parent && parent.rawKids.push(el)
      model.objrs.push(el)
      return el
    }
    if (type instanceof Name && type.v === 'MCR') {
      const el = {
        type: 'mcr', objNum,
        mcid: num(d.get(N('MCID'))),
        pageObjNum: pageObjNumFrom(d.get(N('Pg')), model),
        stmRef: d.get(N('Stm')) && d.get(N('Stm')).$ref !== undefined ? d.get(N('Stm')).$ref : null,
        parent,
      }
      parent && parent.rawKids.push(el)
      return el
    }
    // StructElem (with or without explicit /Type)
    const s = d.get(N('S'))
    if (!(s instanceof Name) && !d.has(N('K')) && !d.has(N('P'))) return null
    const pgRef = d.get(N('Pg'))
    const elem = {
      type: 'elem', objNum, ref: objNum, dict: d, parent,
      role: s instanceof Name ? s.v : (s ? String(s) : null),
      alt: textString(d.get(N('Alt'))), actual: textString(d.get(N('ActualText'))),
      lang: textString(d.get(N('Lang'))), id: textString(d.get(N('ID'))),
      pageObjNum: pageObjNum ?? pageObjNumFrom(pgRef, model),
      rawKids: [], kids: [], depth,
      index: counter++,
      attrs: readAttrs(doc, d.get(N('A'))),
    }
    model.elements.push(elem)
    if (parent) parent.rawKids.push(elem)
    const kRaw = d.get(N('K'))
    for (const k of asArray(kRaw)) walk(k, elem, elem.pageObjNum, depth + 1)
    return elem
  }
  model.objrs = []
  const kids = asArray(root.get(N('K')))
  for (const k of kids) walk(k, null, null, 0)
  // resolve role map
  for (const el of model.elements) el.effRole = roleMap.get(el.role) ?? el.role
  // attach content runs and build text
  for (const el of model.elements) {
    el.runs = []
    el.mcidKids = []
    el.annotKids = []
    for (const rk of el.rawKids) {
      if (rk.type === 'mcid' || rk.type === 'mcr') {
        const runs = resolveMcidRuns(model, rk)
        rk.runs = runs || []
        rk.page = runs && runs.length ? Number(String(runs[0].stmKey).split(':')[1]) : null
        el.mcidKids.push(rk)
        if (runs) el.runs.push(...runs)
        else rk.unresolved = true
      } else if (rk.type === 'objr') {
        el.annotKids.push(rk)
      } else if (rk.type === 'elem') {
        el.kids.push(rk)
      }
    }
    const pagesWithRuns = new Set(el.runs.map(r => r.stmKey).filter(k => typeof k === 'string' && k.startsWith('page:')).map(k => Number(k.split(':')[1])))
    el.pageNum = pagesWithRuns.size ? Math.min(...pagesWithRuns) : null
    el.bbox = unionBox(el.runs.map(r => r.bbox))
    el.textRuns = el.runs.filter(r => r.kind === 'text')
    el.graphicRuns = el.runs.filter(r => r.kind !== 'text')
    el.text = el.textRuns.map(r => r.text).join(' ').replace(/\s+/g, ' ').trim()
    el.lines = buildLines(el.textRuns)
    el.style = summarizeStyle(el)
  }
  // annotations in structure
  model.annotations = []
  for (const page of model.pages) model.annotations.push(...page.annots)
  for (const annot of model.annotations) {
    const objr = model.objrs.find(o => o.objRef && o.objRef.$ref === annot.objNum)
    annot.structureElement = objr ? objr.parent : null
  }
  // reading-order flattening (leaf elements and annotations in tree order)
  model.sequence = []
  const flat = el => {
    for (const k of el.rawKids) {
      if (k.type === 'elem') flat(k)
      else if (k.type === 'mcid' || k.type === 'mcr') model.sequence.push({ elem: el, mcid: k })
      else if (k.type === 'objr') model.sequence.push({ isAnnot: true, objr: k, elem: el, annot: model.annotations.find(a => a.objNum === (k.objRef && k.objRef.$ref)) })
    }
  }
  for (const el of model.elements.filter(e => e.depth === 0)) flat(el)
}

function pageObjNumFrom(pgVal, model) {
  if (pgVal && pgVal.$ref !== undefined) return pgVal.$ref
  return null
}
function textString(v) {
  if (typeof v === 'string') return v
  return null
}
function readAttrs(doc, a) {
  const out = []
  for (const item of asArray(a)) {
    const d = deref(doc, item)
    if (isMap(d)) {
      const owner = d.get(N('O'))
      out.push({ owner: owner instanceof Name ? owner.v : null, dict: d })
    }
  }
  return out
}

function resolveMcidRuns(model, rk) {
  const pages = model.pages
  const matchPage = (page) => {
    const stmWanted = rk.stmRef !== null && rk.stmRef !== undefined ? rk.stmRef : null
    return page.runs.filter(r => {
      if (r.mcid !== rk.mcid || r.mcid === null) return false
      if (stmWanted !== null) return r.stmKey === 'form:' + stmWanted
      return typeof r.stmKey === 'string' && r.stmKey.startsWith('page:')
    })
  }
  if (rk.pageObjNum !== null && rk.pageObjNum !== undefined) {
    const page = pages.find(p => p.objNum === rk.pageObjNum)
    if (page) {
      const runs = matchPage(page)
      if (runs.length || rk.type === 'mcr') return runs.length ? runs : (rk.type === 'mcr' ? matchAnyForm(model, rk) : runs)
      // MCID not on declared page — search other pages (single hit only)
    }
  }
  const candidates = []
  for (const page of pages) {
    const runs = matchPage(page)
    if (runs.length) candidates.push(runs)
  }
  if (candidates.length === 1) return candidates[0]
  if (rk.type === 'mcr') return matchAnyForm(model, rk)
  return null
}
function matchAnyForm(model, rk) {
  if (rk.stmRef === null || rk.stmRef === undefined) return null
  const out = []
  for (const page of model.pages) for (const r of page.runs) if (r.mcid === rk.mcid && r.stmKey === 'form:' + rk.stmRef) out.push(r)
  return out
}

function buildLines(textRuns) {
  const lines = new Map()
  for (const r of textRuns) {
    if (!r.bbox) continue
    const key = Math.round((r.baseline ?? r.bbox[1]) * 2) / 2
    if (!lines.has(key)) lines.set(key, [])
    lines.get(key).push(r)
  }
  const out = [...lines.entries()].map(([y, runs]) => {
    runs.sort((a, b) => (a.x0 ?? a.bbox[0]) - (b.x0 ?? b.bbox[0]))
    return {
      y, text: runs.map(r => r.text).join(''), x0: runs[0].x0 ?? runs[0].bbox[0],
      x1: Math.max(...runs.map(r => r.bbox ? r.bbox[2] : 0)),
      size: runs[0].size, bold: runs[0].bold, color: runs[0].color,
      fontName: runs[0].fontName,
    }
  })
  out.sort((a, b) => b.y - a.y)
  return out
}
function summarizeStyle(el) {
  const runs = el.textRuns || []
  if (!runs.length) return { hasText: false }
  const boldChars = runs.reduce((a, r) => a + (r.bold ? r.text.length : 0), 0)
  const total = runs.reduce((a, r) => a + r.text.length, 0) || 1
  return {
    hasText: true,
    bold: boldChars / total > 0.5,
    size: Math.max(...runs.map(r => r.size || 0)),
    sizes: runs.map(r => r.size),
    color: runs[0].color,
    fontName: runs[0].fontName,
  }
}

function readMetadata(model) {
  const doc = model.doc
  const info = deref(doc, doc.trailer && doc.trailer.get(N('Info')))
  model.infoTitle = isMap(info) ? textString(info.get(N('Title'))) : null
  model.info = info
  const md = deref(doc, doc.doc.get(N('Metadata')))
  if (md && md.dict && md.raw) {
    const xml = decodeStream(md.dict, md.raw)
    if (xml) {
      const s = xml.toString('utf8')
      const title = /<dc:title>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/.exec(s)
      model.xmp.title = title ? decodeXml(title[1]) : null
      const part = /<pdfuaid:part>(\d+)<\/pdfuaid:part>/.exec(s)
      model.xmp.part = part ? Number(part[1]) : null
    }
  }
  model.docLang = textString(doc.doc.get(N('Lang')))
  const vp = deref(doc, doc.doc.get(N('ViewerPreferences')))
  model.displayDocTitle = isMap(vp) ? deref(doc, vp.get(N('DisplayDocTitle'))) === true : false
}
function decodeXml(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'") }
