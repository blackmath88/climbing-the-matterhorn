// Low-level PDF reader: tokenizer, indirect objects, xref (classic, stream,
// hybrid), object streams, FlateDecode. No dependencies, Node builtins only.
import { inflateSync } from 'node:zlib'

export class PDFError extends Error {}

const WS = new Set([0, 9, 10, 12, 13, 32])
const DELIM = new Set([0x28, 0x29, 0x3c, 0x3e, 0x5b, 0x5d, 0x7b, 0x7d, 0x2f, 0x25])

function isDigit(c) { return c >= 0x30 && c <= 0x39 }
function isRegular(c) { return !WS.has(c) && !DELIM.has(c) }

function decodeName(buf, s, e) {
  let out = ''
  for (let i = s; i < e; i++) {
    if (buf[i] === 0x23 && i + 2 < e + 1 && isHex(buf[i + 1]) && isHex(buf[i + 2])) {
      out += String.fromCharCode(parseInt(buf.toString('latin1', i + 1, i + 3), 16))
      i += 2
    } else out += String.fromCharCode(buf[i])
  }
  return out
}
function isHex(c) { return isDigit(c) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) }

// Literal string body (after opening paren, stops after matching close).
function readLiteralString(buf, i, end) {
  const bytes = []
  let depth = 1
  while (i < end) {
    const c = buf[i]
    if (c === 0x5c) { // backslash
      const n = buf[i + 1]
      if (n === 0x6e) bytes.push(10) // \n
      else if (n === 0x72) bytes.push(13) // \r
      else if (n === 0x74) bytes.push(9) // \t
      else if (n === 0x62) bytes.push(8) // \b
      else if (n === 0x66) bytes.push(12) // \f
      else if (n === 0x28 || n === 0x29 || n === 0x5c) bytes.push(n)
      else if (isDigit(n)) {
        let oct = 0, k = 0
        while (k < 3 && isDigit(buf[i + 1 + k])) { oct = oct * 8 + (buf[i + 1 + k] - 0x30); k++ }
        bytes.push(oct & 255)
        i += k
      } else if (n === 10) i++ // line continuation \LF
      else if (n === 13) { i++; if (buf[i + 1] === 10) i++ }
      else bytes.push(n ?? 0)
      i += 2
      continue
    }
    if (c === 0x28) depth++
    if (c === 0x29) {
      depth--
      if (!depth) return { bytes: Buffer.from(bytes), next: i + 1 }
    }
    bytes.push(c)
    i++
  }
  throw new PDFError('Unterminated literal string')
}

function readHexString(buf, i, end) {
  const bytes = []
  let cur = -1
  while (i < end) {
    const c = buf[i]
    if (c === 0x3e) return { bytes: Buffer.from(cur < 0 ? bytes : [...bytes, cur]), next: i + 1 }
    if (isHex(c)) {
      const v = parseInt(String.fromCharCode(c), 16)
      cur = cur < 0 ? v : (bytes.push((cur << 4) | v), -1)
    }
    i++
  }
  throw new PDFError('Unterminated hex string')
}

// Token: {t:'num'|'name'|'str'|'kw', v, s, e}
// Stops early when stop(kw, pos) returns true (for lazy object parsing).
export function lex(buf, start, end, stop) {
  const toks = []
  let i = start
  while (i < end) {
    const c = buf[i]
    if (WS.has(c)) { i++; continue }
    if (c === 0x25) { while (i < end && buf[i] !== 10 && buf[i] !== 13) i++; continue }
    if (c === 0x2f) { // name
      const s = ++i
      while (i < end && isRegular(buf[i])) i++
      toks.push({ t: 'name', v: decodeName(buf, s, i), s: s - 1, e: i })
      continue
    }
    if (c === 0x28) { const r = readLiteralString(buf, i + 1, end); toks.push({ t: 'str', v: r.bytes, s: i, e: r.next }); i = r.next; continue }
    if (c === 0x3c) {
      if (buf[i + 1] === 0x3c) { toks.push({ t: 'kw', v: '<<', s: i, e: i + 2 }); i += 2; continue }
      const r = readHexString(buf, i + 1, end); toks.push({ t: 'str', v: r.bytes, s: i, e: r.next }); i = r.next; continue
    }
    if (c === 0x3e) {
      if (buf[i + 1] === 0x3e) { toks.push({ t: 'kw', v: '>>', s: i, e: i + 2 }); i += 2; continue }
      throw new PDFError('Stray >')
    }
    if (c === 0x5b || c === 0x5d || c === 0x7b || c === 0x7d) {
      toks.push({ t: 'kw', v: String.fromCharCode(c), s: i, e: i + 1 }); i++; continue
    }
    if ((c === 0x2b || c === 0x2d || c === 0x2e || isDigit(c))) {
      let s = i
      if (c === 0x2b || c === 0x2d) i++
      let seenDot = false, seenDigit = false
      while (i < end) {
        const d = buf[i]
        if (isDigit(d)) { seenDigit = true; i++; continue }
        if (d === 0x2e && !seenDot) { seenDot = true; i++; continue }
        break
      }
      if (!seenDigit && !seenDot) { toks.push({ t: 'kw', v: String.fromCharCode(c), s, e: i }); continue }
      toks.push({ t: 'num', v: parseFloat(buf.toString('latin1', s, i)), s, e: i })
      continue
    }
    // keyword: letters and '*'
    const s = i
    while (i < end) {
      const d = buf[i]
      if ((d >= 65 && d <= 90) || (d >= 97 && d <= 122) || d === 42 || (d >= 48 && d <= 57) || d === 39) i++
      else break
    }
    if (i === s) throw new PDFError('Unexpected byte 0x' + c.toString(16) + ' at ' + i)
    const kw = buf.toString('latin1', s, i)
    toks.push({ t: 'kw', v: kw, s, e: i })
    if (stop && stop(kw, i)) break
  }
  return toks
}

// ---- value parsing over token list
export function parseValue(toks, i) {
  const tk = toks[i]
  if (!tk) throw new PDFError('Unexpected end of tokens')
  if (tk.t === 'num') {
    if (toks[i + 1]?.t === 'num' && toks[i + 2]?.t === 'kw' && toks[i + 2].v === 'R')
      return [{ t: 'ref', obj: tk.v, gen: toks[i + 1].v }, i + 3]
    return [{ t: 'num', v: tk.v }, i + 1]
  }
  if (tk.t === 'name') return [{ t: 'name', v: tk.v }, i + 1]
  if (tk.t === 'str') return [{ t: 'str', v: tk.v }, i + 1]
  if (tk.t === 'kw') {
    if (tk.v === '[') {
      const arr = []
      i++
      while (toks[i] && !(toks[i].t === 'kw' && toks[i].v === ']')) {
        const [v, ni] = parseValue(toks, i); arr.push(v); i = ni
      }
      if (!toks[i]) throw new PDFError('Unterminated array')
      return [{ t: 'arr', v: arr }, i + 1]
    }
    if (tk.v === '<<') {
      const dict = new Map()
      i++
      while (toks[i] && !(toks[i].t === 'kw' && toks[i].v === '>>')) {
        const key = toks[i]
        if (key.t !== 'name') throw new PDFError('Dict key expected, got ' + key.t)
        const [v, ni] = parseValue(toks, i + 1)
        dict.set(key.v, v)
        i = ni
      }
      if (!toks[i]) throw new PDFError('Unterminated dict')
      return [{ t: 'dict', v: dict }, i + 1]
    }
    if (tk.v === 'true' || tk.v === 'false') return [{ t: 'bool', v: tk.v === 'true' }, i + 1]
    if (tk.v === 'null') return [{ t: 'null' }, i + 1]
    throw new PDFError('Unexpected keyword ' + tk.v)
  }
  throw new PDFError('Unexpected token ' + tk.t)
}

export function dictGet(dict, key) { return dict?.t === 'dict' ? dict.v.get(key) : undefined }
export function dictValue(dict, key) {
  const v = dictGet(dict, key)
  if (v === undefined || v.t === 'null') return null
  return v
}
export function num(v) { return v && v.t === 'num' ? v.v : null }
export function name(v) { return v && v.t === 'name' ? v.v : null }
export function ref(v) { return v && v.t === 'ref' ? v.obj : null }
export function arr(v) { return v && v.t === 'arr' ? v.v : null }
export function str(v) { return v && v.t === 'str' ? v.v : null }

export function decodePdfText(bytes) {
  if (!bytes?.length) return ''
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return swapUtf16(bytes.subarray(2))
  // BOM-less 16-bit detection: even length, zero bytes at odd positions and non-ASCII → try UTF-16BE
  if (bytes.length > 3 && bytes.length % 2 === 0) {
    let zeros = 0
    for (let i = 1; i < Math.min(bytes.length, 40); i += 2) if (bytes[i] === 0) zeros++
    if (zeros > 2) return swapUtf16(bytes)
  }
  return bytes.toString('latin1')
}
function swapUtf16(bytes) {
  let out = ''
  for (let i = 0; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1])
  return out
}

// ---- filters
function applyFilter(name, data, parms) {
  if (name === 'FlateDecode') {
    try { return inflateSync(data) } catch { try { return inflateSync(data.subarray(2)) } catch { return null } }
  }
  if (name === 'ASCIIHexDecode') {
    const out = []
    let cur = -1
    for (const b of data) {
      const ch = String.fromCharCode(b)
      if (ch === '>') break
      if (isHex(b)) cur = cur < 0 ? parseInt(ch, 16) : (out.push((cur << 4) | parseInt(ch, 16)), -1)
    }
    return Buffer.from(out)
  }
  return null // unsupported filter
}

// ---- xref and object store
export class PDFFile {
  constructor(bytes) {
    this.bytes = bytes
    this.offsets = new Map() // obj -> {off} | {stm, idx}
    this.objCache = new Map()
    this.trailer = new Map()
    this.encrypted = false
    this.load()
  }

  load() {
    const b = this.bytes
    if (b.subarray(0, 5).toString('latin1') !== '%PDF-') throw new PDFError('Not a PDF: missing %PDF header')
    const startxref = this.findStartxref()
    if (startxref == null) throw new PDFError('Missing startxref')
    this.readXrefChain(startxref)
    if (!this.trailer.size || !this.trailer.has('Root'))
      throw new PDFError('Trailer has no /Root; cannot read structure')
    const encrypt = this.trailer.get('Encrypt')
    if (encrypt && encrypt.t !== 'null') this.encrypted = true
  }

  findStartxref() {
    const tail = this.bytes.subarray(Math.max(0, this.bytes.length - 2048))
    const s = tail.toString('latin1')
    const at = s.lastIndexOf('startxref')
    if (at < 0) return null
    const m = /startxref\s*(\d+)/.exec(s.slice(at))
    return m ? parseInt(m[1], 10) : null
  }

  readXrefChain(startOffset, depth = 0) {
    if (depth > 32) throw new PDFError('xref /Prev chain too deep')
    let offset = startOffset
    const seen = new Set()
    while (offset != null && !seen.has(offset)) {
      seen.add(offset)
      const res = this.readXrefAt(offset)
      for (const [obj, entry] of res.entries) if (!this.offsets.has(obj)) this.offsets.set(obj, entry)
      for (const [k, v] of res.trailer) if (!this.trailer.has(k)) this.trailer.set(k, v)
      const prev = res.trailer.get('Prev')
      const prevOff = prev && prev.t === 'num' ? prev.v : null
      const xrefStm = res.trailer.get('XRefStm')
      if (xrefStm && xrefStm.t === 'num') {
        // hybrid file: also merge the xref stream
        try {
          const alt = this.readXrefAt(xrefStm.v)
          for (const [obj, entry] of alt.entries) if (!this.offsets.has(obj)) this.offsets.set(obj, entry)
        } catch { /* best effort */ }
      }
      offset = prevOff
    }
  }

  readXrefAt(offset) {
    const b = this.bytes
    if (offset < 0 || offset >= b.length) throw new PDFError('startxref points outside the file')
    // skip whitespace
    let p = offset
    while (p < b.length && WS.has(b[p])) p++
    if (b.toString('latin1', p, p + 4) === 'xref') return this.readXrefTable(p)
    return this.readXrefStream(offset)
  }

  readXrefTable(p) {
    const b = this.bytes
    p += 4
    const entries = new Map()
    const trailer = new Map()
    for (;;) {
      while (p < b.length && WS.has(b[p])) p++
      if (b.toString('latin1', p, p + 7) === 'trailer') {
        const toks = lex(b, p, b.length, (kw) => kw === 'endobj' || kw === 'startxref')
        let i = 0
        while (toks[i] && !(toks[i].t === 'kw' && toks[i].v === 'trailer')) i++
        const [dict] = parseValue(toks, i + 1)
        for (const [k, v] of dict.v) trailer.set(k, v)
        return { entries, trailer }
      }
      // subsection header: first count
      const head = lex(b, p, p + 32)
      if (head.length < 2 || head[0].t !== 'num' || head[1].t !== 'num') throw new PDFError('Bad xref subsection header')
      const first = head[0].v, count = head[1].v
      p = head[1].e
      for (let n = 0; n < count; n++) {
        // each entry: 20 bytes typical; tolerate sloppy EOLs by scanning to the type char
        while (p < b.length && WS.has(b[p])) p++
        const entryEnd = Math.min(b.length, p + 25)
        const seg = b.toString('latin1', p, entryEnd)
        const m = /^(\d{1,10})\s+(\d{1,5})\s+([fn])/.exec(seg)
        if (!m) throw new PDFError('Bad xref entry at byte ' + p)
        const type = m[3]
        if (type === 'n') entries.set(first + n, { off: parseInt(m[1], 10) })
        p += m[0].length
        // consume the 2-byte EOL (or whatever whitespace follows)
        while (p < b.length && WS.has(b[p])) p++
      }
    }
  }

  readXrefStream(offset) {
    const parsed = this.parseIndirect(offset)
    const dict = parsed.dict
    const xrefType = name(dictValue(dict, 'Type'))
    if (xrefType !== 'XRefStm' && xrefType !== 'XRef') throw new PDFError('Expected xref stream, found /' + xrefType)
    const data = this.getStreamBytes(parsed, dict)
    if (data == null) throw new PDFError('xref stream uses an unsupported filter')
    const wArr = arr(dictValue(dict, 'W'))?.map(num)
    const size = num(dictValue(dict, 'Size'))
    let index = arr(dictValue(dict, 'Index'))
    if (!index) index = [{ t: 'num', v: 0 }, { t: 'num', v: size }]
    const [w1, w2, w3] = wArr
    const rowLen = w1 + w2 + w3
    const entries = new Map()
    const trailer = new Map()
    for (const [k, v] of dict.v) trailer.set(k, v)
    let pos = 0
    for (let pair = 0; pair + 1 < index.length; pair += 2) {
      const first = num(index[pair]), count = num(index[pair + 1])
      for (let n = 0; n < count; n++) {
        const fields = [0, 0, 0]
        for (let w = 0; w < 3; w++) {
          let v = 0
          const width = [w1, w2, w3][w]
          for (let k = 0; k < width; k++) { v = (v << 8) | data[pos + k] }
          fields[w] = v
          pos += width
        }
        const obj = first + n
        if (fields[0] === 1) entries.set(obj, { off: fields[1] })
        else if (fields[0] === 2) entries.set(obj, { stm: fields[1], idx: fields[2] })
      }
    }
    return { entries, trailer }
  }

  // Parse object header and body at a file offset.
  parseIndirect(offset, opts = {}) {
    const b = this.bytes
    let p = offset
    while (p < b.length && WS.has(b[p])) p++
    if (p >= b.length) throw new PDFError('Object offset outside file')
    // tolerate junk before "N G obj"
    const probe = b.toString('latin1', p, Math.min(b.length, p + 64))
    const m = /^\s*(\d+)\s+(\d+)\s+obj\b/.exec(' ' + probe)
    if (!m) throw new PDFError('Expected "N G obj" at offset ' + offset)
    const head = lex(b, p, Math.min(b.length, p + 48))
    p = head[2].e
    const toks = lex(b, p, b.length, (kw, pos) => kw === 'endobj' || kw === 'stream')
    const [value, ni] = parseValue(toks, 0)
    if (value.t !== 'dict') throw new PDFError('Indirect object body is not a dictionary')
    const after = toks[ni]
    if (after && after.t === 'kw' && after.v === 'stream') {
      return { dict: value, streamStartTok: after, bodyStart: after.e }
    }
    return { dict: value }
  }

  getStreamBytes(parsed, dict) {
    const b = this.bytes
    let length = num(dictValue(dict, 'Length'))
    if (length == null) {
      const lenRef = dictValue(dict, 'Length')
      if (lenRef?.t === 'ref') {
        const obj = this.resolveRefNoStream(lenRef.obj)
        length = num(obj && obj.t === 'num' ? obj : null)
      }
    }
    if (length == null) {
      // fall back: locate endstream
      const at = b.indexOf('endstream', parsed.bodyStart)
      if (at < 0) throw new PDFError('Stream without /Length and without endstream')
      length = at - parsed.bodyStart
    }
    // skip the EOL after 'stream'
    let p = parsed.bodyStart
    if (b[p] === 13 && b[p + 1] === 10) p += 2
    else if (b[p] === 10 || b[p] === 13 || b[p] === 32) p += 1
    const raw = b.subarray(p, Math.min(b.length, p + length))
    let filter = dictValue(dict, 'Filter')
    let filters = []
    if (filter?.t === 'name') filters = [filter.v]
    else if (filter?.t === 'arr') filters = filter.v.map((f) => f.v)
    if (filter?.t === 'ref') {
      const f = this.getObject(filter.obj)
      filters = f?.t === 'name' ? [f.v] : f?.t === 'arr' ? f.v.map((x) => x.v) : []
    }
    let parms = []
    const dp = dictValue(dict, 'DecodeParms') ?? dictValue(dict, 'DP')
    if (dp?.t === 'dict') parms = [dp]
    else if (dp?.t === 'arr') parms = dp.v
    else parms = filters.map(() => null)
    let data = Buffer.from(raw)
    for (let i = 0; i < filters.length; i++) {
      if (filters[i] !== 'FlateDecode' && filters[i] !== 'ASCIIHexDecode' && filters[i] !== 'Fl') {
        // Predictor handling skipped: text content does not need exact image data.
        if (filters[i] === 'Fl') filters[i] = 'FlateDecode'
        else return null
      }
      data = applyFilter(filters[i], data, parms[i])
      if (!data) return null
    }
    return data
  }

  resolveRefNoStream(objNum) {
    // For /Length references: parse just a number, avoid recursion into streams.
    const entry = this.offsets.get(objNum)
    if (!entry) return null
    if (entry.stm != null) return null
    const toks = lex(this.bytes, entry.off, Math.min(this.bytes.length, entry.off + 40))
    if (toks.length < 5) return null
    return toks[3].t === 'num' ? toks[3] : null
  }

  getObject(objNum, depth = 0) {
    if (this.objCache.has(objNum)) return this.objCache.get(objNum)
    if (depth > 24) return null
    const entry = this.offsets.get(objNum)
    let result = { t: 'null' }
    if (entry) {
      if (entry.stm != null) {
        const stmData = this.objectStream(entry.stm, depth)
        if (stmData && stmData.map.has(entry.idx)) result = stmData.map.get(entry.idx)
      } else if (entry.off >= 0 && entry.off < this.bytes.length) {
        try {
          const parsed = this.parseIndirect(entry.off)
          const tok = parsed.streamStartTok
          if (tok) {
            const data = this.getStreamBytes(parsed, parsed.dict)
            result = { t: 'stream', dict: parsed.dict, data, rawStart: parsed.bodyStart }
          } else result = parsed.dict
        } catch (e) {
          if (e instanceof PDFError) result = { t: 'null' }
          else throw e
        }
      }
    }
    this.objCache.set(objNum, result)
    return result
  }

  objectStream(objNum, depth) {
    if (this.objStreamCache?.has(objNum)) return this.objStreamCache.get(objNum)
    this.objStreamCache ??= new Map()
    const obj = this.getObject(objNum, depth)
    if (obj?.t !== 'stream' || obj.data == null) {
      this.objStreamCache.set(objNum, null)
      return null
    }
    const n = num(dictValue(obj.dict, 'N')) ?? 0
    const first = num(dictValue(obj.dict, 'First')) ?? 0
    const toks = lex(obj.data, 0, first)
    const pairs = []
    for (let i = 0; i + 1 < toks.length; i += 2) {
      if (toks[i].t !== 'num' || toks[i + 1].t !== 'num') break
      pairs.push([toks[i].v, toks[i + 1].v])
    }
    const map = new Map()
    for (let i = 0; i < Math.min(pairs.length, n); i++) {
      const [objId, off] = pairs[i]
      try {
        const bodyToks = lex(obj.data, first + off, obj.data.length, (kw) => kw === 'endobj')
        const [value] = parseValue(bodyToks, 0)
        map.set(i, value)
      } catch { /* skip broken entry */ }
    }
    const byIdx = new Map()
    for (let i = 0; i < pairs.length; i++) byIdx.set(i, map.get(i) ?? { t: 'null' })
    const out = { map: byIdx, pairs }
    this.objStreamCache.set(objNum, out)
    return out
  }
}
