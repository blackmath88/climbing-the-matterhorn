// Deterministic classical PDF writer with an explicit value AST.
// Values: number | boolean | null | string (name, see nm/str) | array | plain object (dictionary)
// Wrapped: nm('Annot') -> /Annot, ref(3) -> '3 0 R', str('Hallo') -> UTF-16BE hex text string,
// raw('<FEFF0041>') -> verbatim token. Streams are Buffers. Nothing here is encrypted unless
// finish() is given a security handler.
import {createHash} from 'node:crypto'

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
export const nm = n => ({[marker]: 'n', v: n})
export const str = s => ({[marker]: 's', v: s})
export const astr = s => ({[marker]: 'a', v: s}) // ASCII byte string (URLs, names of JS entries)
export const raw = r => ({[marker]: 'r', v: r})
export const ref = n => ({[marker]: 'f', v: n})
const marker = Symbol('pdf-value')
const keyAttr = Symbol.for('pdf-tests-objects/key-attr')
export const isName = v => v && v[marker] === 'n'
export const isStr = v => v && v[marker] === 's'
export const isRaw = v => v && v[marker] === 'r'
export const isRef = v => v && v[marker] === 'f'

const hex = n => n.toString(16).padStart(4, '0').toUpperCase()
const utf16be = s => {
  const b = Buffer.alloc(2 + s.length * 2)
  b.writeUInt16BE(0xfeff, 0)
  for (let i = 0; i < s.length; i++) b.writeUInt16BE(s.charCodeAt(i), 2 + i * 2)
  return b
}
const toUtf16beWithoutBom = s => {
  const b = Buffer.alloc(s.length * 2)
  for (let i = 0; i < s.length; i++) b.writeUInt16BE(s.charCodeAt(i), i * 2)
  return b
}

// Extra dictionary entries with the same name as existing ones (e.g. both EF.F and
// EF.UF of a file specification). Appended during serialization after the own keys.
export const withKeyAttr = (dict, entries) => {
  dict[keyAttr] = entries
  return dict
}

const serialName = v => '/' + String(v)

function serializeValue(v, ctx) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw Error('Non-finite number in PDF')
    return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)))
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (isName(v)) return serialName(v.v)
  if (isRaw(v)) return v.v
  if (isStr(v)) {
    let bytes = toUtf16beWithoutBom(v.v)
    if (ctx.encryptString) bytes = ctx.encryptString(bytes)
    if (!ctx.encryptString) bytes = Buffer.concat([Buffer.from('FEFF', 'hex'), bytes])
    return '<' + bytes.toString('hex').toUpperCase() + '>'
  }
  if (v && v[marker] === 'a') {
    let bytes = Buffer.from(v.v, 'latin1')
    if (ctx.encryptString) bytes = ctx.encryptString(bytes)
    return '<' + bytes.toString('hex').toUpperCase() + '>'
  }
  if (isRef(v)) return v.v + ' 0 R'
  if (Array.isArray(v)) return '[' + v.map(x => serializeValue(x, ctx)).join(' ') + ']'
  if (typeof v === 'object') {
    const parts = []
    for (const [k, x] of Object.entries(v)) {
      if (x === undefined) continue
      parts.push(serialName(k) + ' ' + serializeValue(x, ctx))
    }
    for (const [k, x] of (v[keyAttr] ?? [])) {
      parts.push(serialName(k) + ' ' + serializeValue(x, ctx))
    }
    return '<< ' + parts.join(' ') + ' >>'
  }
  throw Error('Unserializable PDF value: ' + String(v))
}

export class Pdf {
  constructor() {
    this.objects = [null] // {value}|{value,stream}|{rawString}|{placeholder:true}
    this.reserveList = []
  }
  reserve() { this.objects.push(null); return this.objects.length - 1 }
  put(n, body) {
    if (this.objects[n] !== null) throw Error('Double PDF object assignment: ' + n)
    this.objects[n] = (body && (body.stream !== undefined || body.value !== undefined))
      ? {value: body.value, stream: body.stream}
      : {value: body}
    return n
  }
  add(body) { return this.put(this.reserve(), body) }
  stream(n, attrs, body) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body)
    return this.put(n, {value: attrs, stream: buf})
  }
  addStream(attrs, body) { return this.put(this.reserve(), {value: attrs, stream: Buffer.from(body)}) }

  // security: {handler: {fileKey:Buffer, id0:Buffer, rc4keyFor(n):Buffer, encryptDictValue per spec itself},
  //            dict: JS value for /Encrypt, encryptMetadata:boolean}
  finish({root, info, security = null, id0 = null}) {
    const count = this.objects.length
    const id = id0 ?? sha256('pdf-tests-objects/v1/id/' + root + '/' + count).slice(0, 32)
    const idBytes = Buffer.from(id, 'hex')
    // Serialize every object. Strings and streams are encrypted with the per-object key.
    const bodies = [null]
    for (let n = 1; n < count; n++) {
      const o = this.objects[n] ?? {value: null}
      const isEncryptDict = security && security.encryptObject === n
      const isMetadata = security && security.metadataObjects && security.metadataObjects.has(n)
      const doEncrypt = security && !isEncryptDict
      const ctx = doEncrypt ? {encryptString: bytes => security.encryptString(n, bytes)} : {}
      let body
      if (o.stream) {
        const dict = '<< ' + Object.entries({...(o.value ?? {}), Length: undefined})
          .filter(([, x]) => x !== undefined)
          .map(([k, x]) => serialName(k) + ' ' + serializeValue(x, ctx)).join(' ') +
          ' /Length ' + o.stream.length + ' >>'
        let streamBytes = o.stream
        if (doEncrypt && !isMetadata) streamBytes = security.encryptStream(n, o.stream)
        body = Buffer.concat([Buffer.from(dict + '\nstream\n', 'latin1'), streamBytes, Buffer.from('\nendstream', 'latin1')])
      } else {
        body = Buffer.from(serializeValue(o.value ?? null, ctx), 'latin1')
      }
      bodies[n] = body
    }
    if (security) {
      // /Encrypt must be a plain dictionary (no encryption applied to itself); Length 128.
      bodies[security.encryptObject] = Buffer.from(serializeValue(security.dict, {}), 'latin1')
    }
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < count; i++) {
      const parts = [Buffer.from(i + ' 0 obj\n', 'latin1'), bodies[i], Buffer.from('\nendobj\n', 'latin1')]
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      chunks.push(...parts)
      offset += parts.reduce((a, b) => a + b.length, 0)
    }
    const trailer = {
      Size: count, Root: ref(root), Info: ref(info),
      ID: [raw('<' + id + '>'), raw('<' + id + '>')],
      ...(security ? {Encrypt: ref(security.encryptObject)} : {}),
    }
    // Trailer /Info strings are encrypted; /ID and /Encrypt never are.
    const trailerSrc = 'trailer\n' + serializeValueRefOnly(trailer) + '\n'
    chunks.push(Buffer.from('xref\n0 ' + count + '\n' + entries.join('') + trailerSrc +
      'startxref\n' + offset + '\n%%EOF\n', 'latin1'))
    return Buffer.concat(chunks)
  }
}

function serializeValueRefOnly(v) {
  // Trailer values never contain encryptable user strings in this corpus; /ID uses raw tokens.
  if (Array.isArray(v)) return '[' + v.map(serializeValueRefOnly).join(' ') + ']'
  if (isRef(v)) return v.v + ' 0 R'
  if (isRaw(v)) return v.v
  if (isName(v)) return serialName(v.v)
  if (typeof v === 'number') return String(v)
  if (typeof v === 'object' && v !== null) {
    return '<< ' + Object.entries(v).map(([k, x]) => serialName(k) + ' ' + serializeValueRefOnly(x)).join(' ') + ' >>'
  }
  throw Error('Trailer value not supported: ' + String(v))
}

export {utf16be, hex as hex4}
