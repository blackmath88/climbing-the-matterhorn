// Strict reader for the classical-xref PDF 1.7 subset emitted by this corpus.
// Not a general PDF repair parser: bad files must fail loudly here.
// Output AST: numbers, booleans, null, strings as JS strings, names as '/X',
// indirect refs as 'N 0 R', arrays and plain-object dictionaries (keys without '/').
import assert from 'node:assert/strict'
import {makeHandler} from '../lib/security.mjs'

const refPattern = /^([1-9]\d*) 0 R$/
export const isRef = v => typeof v === 'string' && refPattern.test(v)
export const refId = v => {
  assert.ok(isRef(v), 'Expected indirect reference: ' + JSON.stringify(v))
  return Number(v.match(refPattern)[1])
}

class HexStr { constructor(bytes) { this.bytes = bytes } }

const words = /<<|>>|\[|\]|<[^>]*>|\/[^\s<>()\[\]\/]+|-?(?:\d+(?:\.\d+)?|\.\d+)|R|true|false|null|[0-9A-F]{2}/gy
function valueOf(buf) {
  const s = buf.toString('latin1')
  const tokens = []
  let i = 0
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue }
    words.lastIndex = i
    const m = words.exec(s)
    assert.ok(m, 'Unlexable PDF object at: ' + JSON.stringify(s.slice(i, i + 40)))
    tokens.push(m[0])
    i = words.lastIndex
  }
  assert.equal(i, s.length, 'Trailing unlexable bytes in object')
  let j = 0
  const read = () => {
    assert.ok(j < tokens.length, 'Unexpected end of PDF object')
    const t = tokens[j++]
    if (t === '<<') {
      const dict = {}
      while (tokens[j] !== '>>') {
        const k = tokens[j++]
        assert.ok(k?.startsWith('/') && !(k.slice(1) in dict), 'Invalid or duplicate dictionary key: ' + k)
        dict[k.slice(1)] = read()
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
    if (t === 'true') return true
    if (t === 'false') return false
    if (t === 'null') return null
    if (t.startsWith('/')) return t
    if (t.startsWith('<')) return new HexStr(Buffer.from(t.slice(1, -1), 'hex'))
    if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if (tokens[j] === '0' && tokens[j + 1] === 'R') { j += 2; return t + ' 0 R' }
      return Number(t)
    }
    throw Error('Unexpected token: ' + t)
  }
  const out = read()
  assert.equal(j, tokens.length, 'Extra tokens in object: ' + s.slice(0, 80))
  return out
}

export function parsePDF(buf) {
  assert.equal(buf.subarray(0, 8).toString('ascii'), '%PDF-1.7')
  const tail = buf.toString('latin1', Math.max(0, buf.length - 1024))
  const m = tail.match(/\nstartxref\n(\d+)\n%%EOF\n$/)
  assert.ok(m, 'Missing startxref/EOF')
  const xref = Number(m[1])
  const section = buf.toString('latin1', xref).match(/^xref\n0 (\d+)\n([\s\S]+?)trailer\n([\s\S]+?)\nstartxref\n/)
  assert.ok(section, 'Broken xref pointer/table')
  const count = Number(section[1])
  const entries = section[2].split('\n').slice(0, -1)
  assert.equal(entries.length, count)
  assert.equal(entries[0], '0000000000 65535 f ')
  const offsets = entries.slice(1).map(l => {
    assert.match(l, /^\d{10} 00000 n $/)
    return Number(l.slice(0, 10))
  })
  const objects = [null]
  for (const [i, offset] of offsets.entries()) {
    const id = i + 1
    const end = offsets[i + 1] ?? xref
    assert.ok(offset < end)
    const header = id + ' 0 obj\n', ending = '\nendobj\n'
    assert.equal(buf.toString('latin1', offset, offset + header.length), header)
    assert.equal(buf.toString('latin1', end - ending.length, end), ending)
    const content = buf.subarray(offset + header.length, end - ending.length)
    const streamAt = content.indexOf('\nstream\n')
    if (streamAt === -1) objects.push({value: valueOf(content)})
    else {
      const dict = valueOf(content.subarray(0, streamAt))
      const limit = streamAt + 8 + dict.Length
      assert.equal(content.toString('latin1', limit), '\nendstream', 'Stream byte length does not match /Length')
      objects.push({value: dict, stream: content.subarray(streamAt + 8, limit)})
    }
  }
  const trailer = valueOf(Buffer.from(section[3], 'latin1'))
  assert.equal(trailer.Size, count)
  const deref = r => objects[refId(r)]
  const checkRefs = v => {
    if (isRef(v)) assert.ok(deref(v) && deref(v).value !== null, 'Dangling or null ref ' + v)
    else if (v && typeof v === 'object' && !Array.isArray(v)) {
      if (!(v instanceof HexStr)) Object.values(v).forEach(checkRefs)
    } else if (Array.isArray(v)) v.forEach(checkRefs)
  }
  checkRefs(trailer)
  objects.slice(1).forEach(o => checkRefs(o.stream ? o.value : o.value))
  return {objects, trailer, deref}
}

function decodeString(bytes) {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const out = []
    for (let k = 2; k + 1 < bytes.length; k += 2) out.push(String.fromCharCode(bytes.readUInt16BE(k)))
    return out.join('')
  }
  return bytes.toString('latin1')
}

// Normalize: decrypt when the file is encrypted, then decode every string.
// crypto: {p: number|null} — p is read from the file's /Encrypt dictionary, or supplied
// by the key (cryptoP) when the file omits /P by design.
export function normalizePdf(parsed, crypto = null) {
  const trailer = parsed.trailer
  const encRef = trailer.Encrypt
  let handler = null, encObjNum = null, metadataNum = null, encryptMetadata = true
  const id0 = trailer.ID && trailer.ID[0] instanceof HexStr ? trailer.ID[0].bytes : null
  const rootRef = trailer.Root
  const rootObj = parsed.deref(rootRef)
  if (rootObj.value.Metadata && isRef(rootObj.value.Metadata)) metadataNum = refId(rootObj.value.Metadata)
  if (encRef) {
    encObjNum = refId(encRef)
    const encDict = parsed.deref(encRef).value
    encryptMetadata = encDict.EncryptMetadata !== false
    const p = typeof encDict.P === 'number' ? encDict.P : (crypto && typeof crypto.p === 'number' ? crypto.p : null)
    if (p === null) throw Error('Encrypted file without recoverable P; key must supply cryptoP')
    handler = makeHandler({p, id0hex: id0.toString('hex'), encryptMetadata})
  }
  const decryptBytes = (n, bytes) => handler && n !== encObjNum ? handler.decrypt(n, bytes) : bytes
  const normValue = (v, n) => {
    if (v instanceof HexStr) return decodeString(decryptBytes(n, v.bytes))
    if (Array.isArray(v)) return v.map(x => normValue(x, n))
    if (v && typeof v === 'object') {
      const out = {}
      for (const [k, x] of Object.entries(v)) out[k] = normValue(x, n)
      return out
    }
    return v
  }
  const objects = [null]
  for (let n = 1; n < parsed.objects.length; n++) {
    const o = parsed.objects[n]
    if (!o || o.value === null) { objects.push({value: null}); continue }
    if (!o.stream) objects.push({value: normValue(o.value, n)})
    else {
      const skipStream = handler && n === metadataNum && !encryptMetadata
      objects.push({
        value: normValue(o.value, n),
        stream: (handler && !skipStream) ? handler.decrypt(n, o.stream) : o.stream,
      })
    }
  }
  const normTrailer = {...trailer, ID: trailer.ID.map(x => x instanceof HexStr ? x.bytes.toString('hex') : x)}
  return {
    objects, trailer: normTrailer,
    deref: v => {
      if (isRef(v)) return objects[refId(v)].value
      return v
    },
    stream: v => objects[refId(v)].stream,
    encrypted: Boolean(handler),
    encryptObject: encObjNum,
  }
}

// Canonical JSON for object-level diffs (trailer excluded; streams as hashes).
import {createHash} from 'node:crypto'
export function canonicalObjects(norm) {
  const canon = v => {
    if (v === null || typeof v === 'number' || typeof v === 'boolean') return v
    if (typeof v === 'string') return isRef(v) ? {r: refId(v)} : {s: v}
    if (Array.isArray(v)) return v.map(canon)
    if (v && typeof v === 'object') {
      const out = {}
      for (const k of Object.keys(v).sort()) out[k] = canon(v[k])
      return out
    }
    return v
  }
  const map = new Map()
  for (let n = 1; n < norm.objects.length; n++) {
    const o = norm.objects[n]
    if (!o || o.value === null) continue
    map.set(n, {
      value: canon(o.value),
      stream: o.stream ? createHash('sha256').update(o.stream).digest('hex') : null,
    })
  }
  return map
}

export function diffCanonical(a, b) {
  const changed = []
  const keys = new Set([...a.keys(), ...b.keys()])
  for (const k of [...keys].sort((x, y) => x - y)) {
    const va = a.get(k), vb = b.get(k)
    if (JSON.stringify(va) !== JSON.stringify(vb)) changed.push(k)
  }
  return changed
}
