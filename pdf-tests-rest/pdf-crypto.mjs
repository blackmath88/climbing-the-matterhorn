// Pure Node built-in PDF Standard Security Handler (V=2, R=3, 128-bit RC4) for conditions 26-001 and 26-002.
// Implements ISO 32000-1 §7.6.3.3 Algorithms 1, 2, 3, 5 with empty user password "".
import { createHash } from 'node:crypto'
import { decodePdfStringBytes, makeRef } from './pdf-edit.mjs'

const PAD = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

const md5 = (...bufs) => {
  const h = createHash('md5')
  for (const b of bufs) h.update(b)
  return h.digest()
}

function rc4(key, data) {
  const s = new Uint8Array(256)
  for (let i = 0; i < 256; i++) s[i] = i
  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff
    const tmp = s[i]
    s[i] = s[j]
    s[j] = tmp
  }
  const out = Buffer.alloc(data.length)
  let x = 0
  let y = 0
  for (let k = 0; k < data.length; k++) {
    x = (x + 1) & 0xff
    y = (y + s[x]) & 0xff
    const tmp = s[x]
    s[x] = s[y]
    s[y] = tmp
    out[k] = data[k] ^ s[(s[x] + s[y]) & 0xff]
  }
  return out
}

function padPassword(str) {
  const b = Buffer.from(str, 'latin1')
  if (b.length >= 32) return b.subarray(0, 32)
  return Buffer.concat([b, PAD.subarray(0, 32 - b.length)])
}

function int32LE(n) {
  const b = Buffer.alloc(4)
  b.writeInt32LE(n, 0)
  return b
}

function computeO(ownerPassword, userPassword, R = 3) {
  let k = md5(padPassword(ownerPassword))
  if (R >= 3) {
    for (let i = 0; i < 50; i++) k = md5(k)
  }
  const keyLen = R >= 3 ? 16 : 5
  const key = k.subarray(0, keyLen)
  let data = padPassword(userPassword)
  if (R === 2) {
    return rc4(key, data)
  }
  for (let i = 0; i < 20; i++) {
    const ki = Buffer.from(key.map(byte => byte ^ i))
    data = rc4(ki, data)
  }
  return data
}

function computeFileKey(userPassword, O, P, id0, R = 3) {
  const keyLen = R >= 3 ? 16 : 5
  let k = md5(padPassword(userPassword), O, int32LE(P), id0)
  if (R >= 3) {
    for (let i = 0; i < 50; i++) k = md5(k.subarray(0, keyLen))
  }
  return k.subarray(0, keyLen)
}

function computeU(fileKey, id0, R = 3) {
  if (R === 2) {
    return rc4(fileKey, PAD)
  }
  let data = md5(PAD, id0)
  for (let i = 0; i < 20; i++) {
    const ki = Buffer.from(fileKey.map(byte => byte ^ i))
    data = rc4(ki, data)
  }
  return Buffer.concat([data, Buffer.alloc(16, 0)])
}

function objectKey(fileKey, objNum, genNum = 0) {
  const suffix = Buffer.from([
    objNum & 0xff,
    (objNum >> 8) & 0xff,
    (objNum >> 16) & 0xff,
    genNum & 0xff,
    (genNum >> 8) & 0xff,
  ])
  return md5(fileKey, suffix).subarray(0, Math.min(fileKey.length + 5, 16))
}

function encryptValue(v, key) {
  if (typeof v === 'string') {
    if ((v.startsWith('(') && v.endsWith(')')) || (v.startsWith('<') && v.endsWith('>'))) {
      const plain = decodePdfStringBytes(v)
      const cipher = rc4(key, plain)
      return '<' + cipher.toString('hex').toUpperCase() + '>'
    }
    return v
  }
  if (Array.isArray(v)) return v.map(x => encryptValue(x, key))
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, val] of Object.entries(v)) out[k] = encryptValue(val, key)
    return out
  }
  return v
}

/**
 * Encrypts a PdfDoc in-place using RC4-128 (V=2, R=3) with empty user password "".
 * Options:
 *   P: signed 32-bit permissions integer (used in key derivation and /P unless omitP is true)
 *   omitP: if true, /P is omitted from the /Encrypt dictionary (for condition 26-001)
 *   indirectP: if true, /P is stored as an indirect integer object
 *   ownerPassword: string (default 'notice-owner')
 *   idSeed: deterministic seed string for trailer /ID
 *   encryptMetadata: boolean (default true)
 */
export function encryptPdfDoc(
  doc,
  { P = -4, omitP = false, indirectP = false, R = 3, ownerPassword = 'notice-owner', idSeed = 'seed' } = {}
) {
  const id0 = md5(Buffer.from('pdf-tests-rest-id:' + idSeed, 'utf8'))
  const idHex = '<' + id0.toString('hex').toUpperCase() + '>'
  const O = computeO(ownerPassword, '', R)
  const effectiveP = omitP ? 0 : P
  const fileKey = computeFileKey('', O, effectiveP, id0, R)
  const U = computeU(fileKey, id0, R)

  // Encrypt all existing objects (streams and strings)
  for (let i = 1; i < doc.objects.length; i++) {
    const obj = doc.objects[i]
    if (!obj) continue
    const key = objectKey(fileKey, i, 0)
    obj.value = encryptValue(obj.value, key)
    if (obj.stream !== undefined) {
      obj.stream = rc4(key, obj.stream)
    }
  }

  let pVal = P
  if (!omitP && indirectP) {
    const pObjId = doc.add(P)
    pVal = makeRef(pObjId)
  }

  const encryptDict = {
    '/Filter': '/Standard',
    '/V': R >= 3 ? 2 : 1,
    '/R': R,
    ...(R >= 3 ? { '/Length': 128 } : {}),
    '/O': '<' + O.toString('hex').toUpperCase() + '>',
    '/U': '<' + U.toString('hex').toUpperCase() + '>',
    ...(omitP ? {} : { '/P': pVal }),
  }
  const encId = doc.add(encryptDict)
  doc.trailer['/Encrypt'] = makeRef(encId)
  doc.trailer['/ID'] = [idHex, idHex]
  return encId
}
