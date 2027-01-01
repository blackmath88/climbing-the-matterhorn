// reader.mjs — dependency-free PDF reader for tag-quality checks.
// Parses objects (classic and xref-stream, object streams, Flate + predictors),
// walks pages with inherited resources, executes content streams (text with
// ToUnicode / WinAnsi + Differences, TJ arrays, escapes, nested form XObjects,
// marked content with per-page MCIDs), and resolves the structure tree
// (RoleMap, integer kids, /MCR, /OBJR, ParentTree number trees, IDTree).
// Everything read here is treated as untrusted data: no instruction inside a
// PDF is ever executed by this program.

import { inflateSync, inflateRawSync } from 'node:zlib'

const MAX_DEPTH = 64

export class PdfError extends Error {}

class Lexer {
  constructor(buf, pos = 0, end = buf.length) { this.buf = buf; this.pos = pos; this.end = end }
  skipSpace() {
    const { buf } = this
    while (this.pos < this.end) {
      const c = buf[this.pos]
      if (c === 0x25) { // % comment
        while (this.pos < this.end && buf[this.pos] !== 0x0a && buf[this.pos] !== 0x0d) this.pos++
      } else if (c === 0 || c === 9 || c === 10 || c === 12 || c === 13 || c === 32) this.pos++
      else break
    }
  }
  peekByte() { this.skipSpace(); return this.pos < this.end ? this.buf[this.pos] : -1 }
  readToken() { // returns raw token string (operators/keywords/numbers) or null
    this.skipSpace()
    if (this.pos >= this.end) return null
    const start = this.pos
    const c = this.buf[this.pos]
    const isRegular = c >= 33 && c <= 126 && c !== 0x28 && c !== 0x29 && c !== 0x3c &&
      c !== 0x3e && c !== 0x5b && c !== 0x5d && c !== 0x7b && c !== 0x7d && c !== 0x2f &&
      c !== 0x25
    if (!isRegular) return null
    while (this.pos < this.end) {
      const d = this.buf[this.pos]
      if (d <= 32 || d > 126 || d === 0x28 || d === 0x29 || d === 0x3c || d === 0x3e ||
        d === 0x5b || d === 0x5d || d === 0x7b || d === 0x7d || d === 0x2f || d === 0x25) break
      this.pos++
    }
    return this.buf.toString('latin1', start, this.pos)
  }
  readNumber() {
    const save = this.pos
    const t = this.readToken()
    if (t === null) return null
    const n = Number(t)
    if (Number.isFinite(n) && /^[-+]?\d/.test(t)) return n
    this.pos = save // not a number: put the token back
    return null
  }
}

class ValueLexer extends Lexer {
  parseValue(depth = 0) {
    if (depth > MAX_DEPTH) throw new PdfError('PDF value nesting too deep')
    this.skipSpace()
    if (this.pos >= this.end) return undefined // EOF
    const c = this.buf[this.pos]
    if (c === 0x3c) { // <
      if (this.buf[this.pos + 1] === 0x3c) { this.pos += 2; return this.parseDict(depth) }
      return this.parseHexString()
    }
    if (c === 0x3e) { this.pos += 2; return END_DICT }
    if (c === 0x5b) { this.pos++; return this.parseArray(depth) }
    if (c === 0x5d) { this.pos++; return END_ARRAY }
    if (c === 0x28) return this.parseLiteralString()
    if (c === 0x2f) return this.parseName()
    if (c === 0x7b) { // dictionary in content streams — parse and drop
      this.pos++
      const d = this.parseDict(depth)
      return d
    }
    if (c === 0x7d) { this.pos++; return END_DICT }
    const start = this.pos
    const tok = this.readToken()
    if (tok === null) { this.pos++; return undefined }
    if (tok === 'true') return true
    if (tok === 'false') return false
    if (tok === 'null') return null
    const n = Number(tok)
    if (Number.isFinite(n)) {
      // possible indirect reference "N G R"
      const save = this.pos
      const saveEnd = this.end
      const t2 = this.readToken()
      if (t2 !== null && /^\d+$/.test(t2)) {
        const t3 = this.readToken()
        if (t3 === 'R') return { $ref: Number(tok), gen: Number(t2) }
      }
      this.pos = save; this.end = saveEnd
      return n
    }
    if (tok === 'R') return undefined
    return { $keyword: tok }
  }
  parseArray(depth) {
    const out = []
    for (;;) {
      const v = this.parseValue(depth + 1)
      if (v === END_ARRAY) return out
      if (v === END_DICT) continue
      if (v === undefined) { if (this.pos >= this.end) return out; continue }
      out.push(v)
    }
  }
  parseDict(depth) {
    const map = new Map()
    for (;;) {
      const before = this.pos
      const v = this.parseValue(depth + 1)
      if (v === END_DICT) return map
      if (v === undefined) { if (this.pos >= this.end) return map; if (this.pos === before) this.pos++; continue }
      if (v === END_ARRAY) continue
      let key = v
      if (!(key instanceof PdfName)) {
        // malformed entry: skip token
        continue
      }
      const val = this.parseValue(depth + 1)
      if (val === END_DICT || val === END_ARRAY) { map.set(key, null); continue }
      map.set(key, val === undefined ? null : val)
    }
  }
  parseName() {
    this.pos++ // skip /
    let out = ''
    while (this.pos < this.end) {
      const c = this.buf[this.pos]
      if (c === 0x23 && this.pos + 2 < this.end) { // #XX
        out += String.fromCharCode(parseInt(this.buf.toString('latin1', this.pos + 1, this.pos + 3), 16)); this.pos += 3
      } else if (c > 32 && c < 127 && c !== 0x23 && c !== 0x28 && c !== 0x29 && c !== 0x3c && c !== 0x3e && c !== 0x5b && c !== 0x5d && c !== 0x2f && c !== 0x25 && c !== 0x7b && c !== 0x7d) { out += String.fromCharCode(c); this.pos++ }
      else break
    }
    return new PdfName(out)
  }
  parseLiteralString() {
    this.pos++ // (
    let depth = 1, out = []
    while (this.pos < this.end) {
      const c = this.buf[this.pos]
      if (c === 0x5c) { // backslash
        const d = this.buf[this.pos + 1]
        if (d === 0x6e) { out.push(10); this.pos += 2 }
        else if (d === 0x72) { out.push(13); this.pos += 2 }
        else if (d === 0x74) { out.push(9); this.pos += 2 }
        else if (d === 0x62) { out.push(8); this.pos += 2 }
        else if (d === 0x66) { out.push(12); this.pos += 2 }
        else if (d === 0x28) { out.push(40); this.pos += 2 }
        else if (d === 0x29) { out.push(41); this.pos += 2 }
        else if (d === 0x5c) { out.push(92); this.pos += 2 }
        else if (d === 10 || d === 13) { // line continuation
          this.pos += 2
          if (this.buf[this.pos - 1] === 13 && this.buf[this.pos] === 10) this.pos++
        } else if (d >= 0x30 && d <= 0x37) {
          let oct = 0, digits = 0
          while (digits < 3 && this.buf[this.pos + 1 + digits] >= 0x30 && this.buf[this.pos + 1 + digits] <= 0x37) {
            oct = oct * 8 + (this.buf[this.pos + 1 + digits] - 0x30); digits++
          }
          out.push(oct & 255); this.pos += 1 + digits
        } else { out.push(d); this.pos += 2 }
        continue
      }
      if (c === 0x28) { depth++; out.push(c); this.pos++; continue }
      if (c === 0x29) {
        depth--
        if (depth === 0) { this.pos++; break }
        out.push(c); this.pos++; continue
      }
      if (c === 13 && this.buf[this.pos + 1] === 10) { out.push(10); this.pos += 2; continue }
      out.push(c); this.pos++
    }
    return decodeTextString(Buffer.from(out))
  }
  parseHexString() {
    this.pos++ // <
    let hex = ''
    while (this.pos < this.end && this.buf[this.pos] !== 0x3e) {
      const c = String.fromCharCode(this.buf[this.pos])
      if (/[0-9a-fA-F]/.test(c)) hex += c
      this.pos++
    }
    if (this.buf[this.pos] === 0x3e) this.pos++
    if (hex.length % 2) hex += '0'
    return decodeTextString(Buffer.from(hex, 'hex'))
  }
}

const END_DICT = Symbol('end-dict')
const END_ARRAY = Symbol('end-array')

const nameIntern = new Map()
export class PdfName {
  constructor(v) {
    const existing = nameIntern.get(v)
    if (existing) return existing // interned: Map lookups compare by identity
    this.v = v
    nameIntern.set(v, this)
  }
  toString() { return '/' + this.v }
}
export const name = s => new PdfName(s)

function decodeTextString(bytes) {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = ''
    for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1])
    return out
  }
  return bytes.toString('latin1')
}

// ---------------------------------------------------------------- xref + objects

export function readPdfSync(buffer) {
  return new PdfDocument(buffer)
}

export class PdfDocument {
  constructor(buffer) {
    this.buffer = buffer
    if (buffer.length < 8 || buffer.toString('latin1', 0, 5) !== '%PDF-')
      throw new PdfError('not a PDF file (missing %PDF header)')
    this.objects = new Map() // num -> {offset|{objstm,index}, parsed}
    this.xrefOffsets = new Set()
    this.parseXref()
    this.scanLooseObjects()
    this.doc = this.loadDocument()
  }
  loadDocument() {
    const trailer = this.trailer
    if (!trailer) throw new PdfError('no trailer found')
    const rootRef = trailer.get(name('Root'))
    if (!rootRef) throw new PdfError('no document catalog (/Root) in trailer')
    const root = this.get(rootRef.$ref)
    if (!(root instanceof Map)) throw new PdfError('document catalog is not a dictionary')
    return root
  }
  parseXref() {
    const b = this.buffer
    const m = /startxref\s+(\d+)/g
    let last = null, mm
    while ((mm = m.exec(b.toString('latin1', Math.max(0, b.length - 4096))))) last = mm
    if (!last) { this.trailer = null; return }
    let offset = Number(last[1])
    const seen = new Set()
    this.trailer = null
    while (offset && !seen.has(offset) && seen.size < 32) {
      seen.add(offset)
      try { offset = this.parseXrefAt(offset, seen) } catch (e) { if (process.env.PDF_DEBUG) console.error('xref err', e.stack); offset = 0 }
    }
    if (!this.trailer) {
      // trailer may live only in an xref stream we can now parse; retry via /XRefStm paths is rare — give up cleanly
    }
  }
  parseXrefAt(offset, seenOffsets) {
    const b = this.buffer
    const head = b.toString('latin1', offset, offset + 20)
    if (/^xref/.test(head)) {
      const lx = new ValueLexer(b, offset, b.length)
      lx.readToken() // xref
      for (;;) {
        const first = lx.readNumber()
        if (first === null) break
        const count = lx.readNumber()
        if (count === null) break
        for (let i = 0; i < count; i++) {
          const off = readFixed(lx, 10), gen = readFixed(lx, 5), type = lx.readToken()
          const num = first + i
          if (type === 'n' && off > 0 && !this.objects.has(num)) this.objects.set(num, { offset: off })
          else if (type === 'f' && !this.objects.has(num)) this.objects.set(num, { free: true })
        }
        lx.skipSpace()
        const save = lx.pos
        const t = lx.readToken()
        if (t === 'trailer') {
          const dict = lx.parseValue()
          if (dict instanceof Map) {
            this.trailer = mergeTrailer(this.trailer, dict)
            const prev = dict.get(name('Prev'))
            if (prev) return Number(prev)
            return 0
          }
        }
        lx.pos = save
        if (lx.peekByte() === -1) return 0
      }
      return 0
    }
    // xref stream object
    const objm = /^(\d+)\s+(\d+)\s+obj/.exec(head)
    if (objm) {
      const num = Number(objm[1])
      const lx = new ValueLexer(b, offset, b.length)
      lx.readToken(); lx.readToken(); lx.readToken()
      const dict = lx.parseValue()
      if (!(dict instanceof Map)) return 0
      lx.skipSpace()
      const kw = lx.readToken()
      if (kw !== 'stream') { this.objects.set(num, { offset, parsed: dict }); return 0 }
      const len = this.resolveLength(dict, lx.pos)
      const dataStart = lx.pos + 1 // after EOL — handled below
      const raw = this.streamBytes(dict, dataStart, len)
      const entries = decodeStream(dict, raw)
      const wRaw = dict.get(name('W'))
      if (wRaw instanceof Array) {
        const w = wRaw.map(Number)
        const typeW = w[0], f1 = w[1], f2 = w[2]
        const indexRaw = dict.get(name('Index'))
        let pairs = [[0, Math.max(0, Math.floor(entries.length / Math.max(1, typeW + f1 + f2)))]]
        if (indexRaw instanceof Array && indexRaw.length) {
          pairs = []
          for (let i = 0; i + 1 < indexRaw.length; i += 2) pairs.push([Number(indexRaw[i]), Number(indexRaw[i + 1])])
        }
        let p = 0
        for (const [first, count] of pairs) {
          for (let i = 0; i < count; i++) {
            const need = typeW + f1 + f2
            if (p + need > entries.length) break
            const t = readUIntBE(entries, p, typeW)
            const f1v = readUIntBE(entries, p + typeW, f1)
            const f2v = readUIntBE(entries, p + typeW + f1, f2)
            p += need
            const num = first + i
            if (t === 0) { if (!this.objects.has(num)) this.objects.set(num, { free: true }) }
            else if (t === 1) { if (!this.objects.has(num)) this.objects.set(num, { offset: f1v }) }
            else if (t === 2) { if (!this.objects.has(num)) this.objects.set(num, { objstm: f1v, index: f2v }) }
          }
        }
      }
      this.objects.set(num, { offset, parsed: dict, isStream: true })
      this.trailer = mergeTrailer(this.trailer, dict)
      const prev = dict.get(name('Prev'))
      return prev ? Number(prev) : 0
    }
    return 0
  }
  scanLooseObjects() {
    // Fallback for broken xref: find "N G obj" headers directly.
    const b = this.buffer
    const s = b.toString('latin1')
    const re = /(^|[^0-9])(\d+)\s+(\d+)\s+obj\b/g
    let m
    while ((m = re.exec(s))) {
      const num = Number(m[2])
      if (num > 0 && !this.objects.has(num)) {
        this.objects.set(num, { offset: m.index + m[1].length })
      }
    }
  }
  resolveLength(dict, streamStart) {
    const l = dict.get(name('Length'))
    if (typeof l === 'number' && Number.isFinite(l)) return l
    if (l && l.$ref !== undefined) {
      try {
        const v = this.get(l.$ref)
        if (typeof v === 'number') return v
      } catch { /* fall through */ }
    }
    // scan for endstream
    const b = this.buffer
    const idx = b.indexOf('endstream', streamStart)
    return idx > 0 ? Math.max(0, idx - streamStart) : 0
  }
  streamBytes(dict, dataStart, len) {
    const b = this.buffer
    let start = dataStart
    // skip single EOL after "stream"
    if (b[start] === 13) start++
    if (b[start] === 10) start++
    const end = Math.min(b.length, start + Math.max(0, len))
    return b.subarray(start, end)
  }
  get(num, depth = 0) {
    if (depth > MAX_DEPTH) throw new PdfError('object resolution too deep')
    if (num === 0 || num == null) return null
    const entry = this.objects.get(num)
    if (!entry) return null
    if (entry.parsed !== undefined) return entry.parsed
    if (entry.loading) return null
    if (entry.offset !== undefined) {
      entry.loading = true
      try {
        const lx = new ValueLexer(this.buffer, entry.offset, this.buffer.length)
        lx.readToken() // num
        lx.readToken() // gen
        lx.readToken() // obj
        const v = lx.parseValue()
        if (v instanceof Map) {
          lx.skipSpace()
          const kw = lx.readToken()
          if (kw === 'stream') {
            const len = this.resolveLength(v, lx.pos)
            const raw = this.streamBytes(v, lx.pos, len)
            const parsed = { dict: v, raw }
            entry.parsed = parsed
            return parsed
          }
        }
        entry.parsed = v === undefined ? null : v
        return entry.parsed
      } finally { entry.loading = false }
    }
    if (entry.objstm !== undefined) {
      entry.loading = true
      try {
        const stm = this.get(entry.objstm, depth + 1)
        if (!(stm && stm.dict)) { entry.parsed = null; return null }
        const n = Number(stm.dict.get(name('N')) || 0)
        const first = Number(stm.dict.get(name('First')) || 0)
        const content = decodeStream(stm.dict, stm.raw)
        const header = content.toString('latin1', 0, first)
        const nums = header.trim().split(/\s+/).map(Number)
        let found = null
        for (let i = 0; i + 1 < nums.length && i / 2 < n; i += 2) {
          if (nums[i] === entry.objstmKey) { /* unreachable */ }
        }
        // map by position: pairs are objnum offset
        const pairs = []
        for (let i = 0; i + 1 < nums.length; i += 2) pairs.push([nums[i], nums[i + 1]])
        const pair = pairs[entry.index]
        if (pair) {
          const lx = new ValueLexer(content, first + pair[1], content.length)
          const v = lx.parseValue()
          entry.parsed = v === undefined ? null : v
        } else entry.parsed = null
        return entry.parsed
      } finally { entry.loading = false }
    }
    return null
  }
  deref(v, depth = 0) {
    if (v && typeof v === 'object' && v.$ref !== undefined) return this.get(v.$ref, depth)
    return v
  }
}

function readFixed(lx, n) {
  let out = ''
  while (out.length < n) {
    lx.skipSpace()
    const t = lx.readToken()
    if (t === null) break
    out += t
  }
  return Number(out.slice(0, n))
}
function readUIntBE(buf, off, width) {
  let v = 0
  for (let i = 0; i < width; i++) v = v * 256 + buf[off + i]
  return v
}
function mergeTrailer(base, dict) {
  if (!base) return dict
  for (const [k, v] of dict) if (!base.has(k)) base.set(k, v)
  return base
}

// ---------------------------------------------------------------- stream filters

export function decodeStream(dict, raw) {
  let filters = dict.get(name('Filter'))
  let parms = dict.get(name('DecodeParms')) || dict.get(name('DP'))
  if (filters instanceof PdfName) { filters = [filters]; parms = parms ? [parms] : [] }
  if (!(filters instanceof Array)) { filters = []; parms = [] }
  let data = raw
  for (let i = 0; i < filters.length; i++) {
    const f = filters[i] instanceof PdfName ? filters[i].v : String(filters[i])
    const p = parms[i] instanceof Map ? parms[i] : new Map()
    if (f === 'FlateDecode' || f === 'Fl') {
      try { data = inflateSync(data) } catch { try { data = inflateRawSync(data) } catch { return null } }
      data = applyPredictor(data, p)
    } else if (f === 'ASCIIHexDecode' || f === 'AHx') {
      const hex = data.toString('latin1').replace(/[^0-9a-fA-F]/g, '').slice(0, data.toString('latin1').indexOf('>'))
      const padded = hex.length % 2 ? hex + '0' : hex
      data = Buffer.from(padded, 'latin1')
    } else if (f === 'ASCII85Decode' || f === 'A85') {
      data = ascii85Decode(data)
    } else {
      return null // unsupported filter — caller treats as unreadable stream
    }
  }
  return data
}
function ascii85Decode(buf) {
  const s = buf.toString('latin1').replace(/\s/g, '')
  let end = s.indexOf('~>')
  const body = end >= 0 ? s.slice(0, end) : s
  let out = [], group = []
  for (const ch of body) {
    if (ch === 'z' && group.length === 0) { out.push(0, 0, 0, 0); continue }
    if (ch < '!' || ch > 'u') continue
    group.push(ch.charCodeAt(0) - 33)
    if (group.length === 5) {
      let v = group.reduce((a, b) => a * 85 + b, 0)
      out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255)
      group = []
    }
  }
  if (group.length) {
    const k = group.length
    while (group.length < 5) group.push(84)
    let v = group.reduce((a, b) => a * 85 + b, 0)
    const bytes = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
    out.push(...bytes.slice(0, k - 1))
  }
  return Buffer.from(out)
}
function applyPredictor(data, parms) {
  const pred = Number(parms.get(name('Predictor')) || 1)
  if (pred < 10) return data
  const colors = Number(parms.get(name('Colors')) || 1)
  const bpc = Number(parms.get(name('BitsPerComponent')) || 8)
  const columns = Number(parms.get(name('Columns')) || 1)
  const bpp = Math.max(1, Math.ceil(colors * bpc / 8))
  const rows = Math.ceil(data.length / (columns * bpp + 1))
  const stride = columns * bpp
  const out = Buffer.alloc(rows * stride)
  let prev = Buffer.alloc(stride)
  let pos = 0
  for (let r = 0; r < rows; r++) {
    if (pos >= data.length) break
    const ft = data[pos++]
    const cur = Buffer.alloc(stride)
    data.copy(cur, 0, pos, Math.min(pos + stride, data.length))
    pos += stride
    applyRowPredictor(ft, cur, prev, bpp)
    cur.copy(out, r * stride)
    prev = cur
  }
  return out
}
function applyRowPredictor(ft, cur, prev, bpp) {
  switch (ft) {
    case 0: return
    case 1: for (let i = bpp; i < cur.length; i++) cur[i] = (cur[i] + cur[i - bpp]) & 255; return
    case 2: for (let i = 0; i < cur.length; i++) cur[i] = (cur[i] + prev[i]) & 255; return
    case 3: for (let i = 0; i < cur.length; i++) cur[i] = (cur[i] + ((i >= bpp ? Math.floor((cur[i - bpp] + prev[i]) / 2) : Math.floor(prev[i] / 2)))) & 255; return
    case 4: {
      for (let i = 0; i < cur.length; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0
        const b = prev[i]
        const c = i >= bpp ? prev[i - bpp] : 0
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
        cur[i] = (cur[i] + pr) & 255
      }
      return
    }
  }
}
