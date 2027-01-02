// Minimal implementation of the PDF Standard security handler, V=4 / R=4 with one crypt
// filter using RC4 (CFM /V2, 128-bit). Written to be auditable and deterministic:
// the padding block is the ISO 32000 constant, /ID is derived from a fixed seed per file,
// and the trailing 16 bytes of /U are zero bytes (they are ignored by readers).
import {createHash} from 'node:crypto'
import {nm, raw} from './core.mjs'

const PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

const md5 = (...parts) => createHash('md5').update(Buffer.concat(parts)).digest()

export function rc4(key, data) {
  const s = Array.from({length: 256}, (_, i) => i)
  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const out = Buffer.alloc(data.length)
  let i = 0
  j = 0
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) & 0xff
    j = (j + s[i]) & 0xff
    ;[s[i], s[j]] = [s[j], s[i]]
    out[k] = data[k] ^ s[(s[i] + s[j]) & 0xff]
  }
  return out
}

const pad = pw => {
  const bytes = Buffer.from(pw, 'latin1').subarray(0, 32)
  return bytes.length < 32 ? Buffer.concat([bytes, PADDING.subarray(0, 32 - bytes.length)]) : bytes
}

const le32 = n => {
  const b = Buffer.alloc(4)
  b.writeInt32LE(n, 0)
  return b
}

// R=4 owner value: MD5 of padded owner password, 50 iterations, key length n bytes,
// RC4 of padded user password with key XOR i for i = 0..19.
export function ownerValue(userPw, ownerPw, n = 16) {
  let digest = md5(pad(ownerPw || userPw))
  for (let i = 0; i < 50; i++) digest = md5(digest.subarray(0, n))
  const key = digest.subarray(0, n)
  let data = pad(userPw)
  for (let i = 0; i < 20; i++) {
    data = rc4(Buffer.from(key.map(b => b ^ i)), data)
  }
  return data
}

// R=4 file encryption key.
export function fileKey({userPw = '', oValue, p, id0, encryptMetadata = true, n = 16}) {
  const parts = [pad(userPw), oValue, le32(p), id0]
  if (!encryptMetadata) parts.push(Buffer.from('FFFFFFFF', 'hex'))
  let digest = md5(...parts)
  for (let i = 0; i < 50; i++) digest = md5(digest.subarray(0, n))
  return digest.subarray(0, n)
}

// R>=3 user value: MD5 over padding + ID0, then 20 RC4 rounds, then 16 ignored bytes.
export function userValue({key, id0, n = 16}) {
  let v = md5(PADDING, id0)
  for (let i = 0; i < 20; i++) {
    v = rc4(Buffer.from(key.map(b => b ^ i)), v)
  }
  return Buffer.concat([v, Buffer.alloc(16, 0)])
}

function hexRaw(buf) { return raw('<' + buf.toString('hex').toUpperCase() + '>') }

// Returns encryption state. The /Encrypt dictionary is an AST value; the /O, /U entries are
// raw hex strings (they are stored unencrypted). omitP removes the /P entry (26-001 case);
// the key derivation then still uses the p argument so that the file stays consistently
// encrypted with the empty user password and the planted defect is only the missing entry.
export function makeHandler({userPw = '', ownerPw = '', p = -4, id0hex, encryptMetadata = false, omitP = false}) {
  const id0 = Buffer.from(id0hex, 'hex')
  const oValue = ownerValue(userPw, ownerPw, 16)
  const key = fileKey({userPw, oValue, p, id0, encryptMetadata, n: 16})
  const uValue = userValue({key, id0, n: 16})
  const keyFor = n => {
    const suffix = Buffer.alloc(5)
    suffix.writeUIntLE(n, 0, 3)
    suffix.writeUIntLE(0, 3, 2)
    return md5(key, suffix).subarray(0, 16)
  }
  const dict = {
    Filter: nm('Standard'), V: 4, R: 4, Length: 128,
    CF: {StdCF: {Type: nm('CryptFilter'), CFM: nm('V2'), Length: 16}},
    StmF: nm('StdCF'), StrF: nm('StdCF'),
    O: hexRaw(oValue), U: hexRaw(uValue),
    EncryptMetadata: encryptMetadata,
  }
  if (!omitP) dict.P = p
  return {
    fileKey: key, dict, p,
    encryptString: (n, bytes) => rc4(keyFor(n), bytes),
    encryptStream: (n, bytes) => rc4(keyFor(n), bytes),
    decrypt: (n, bytes) => rc4(keyFor(n), bytes), // RC4 is symmetric
  }
}
