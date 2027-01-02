// Tolerant single-PDF reader: classic and compressed files, any number of pages,
// nested marked content, form XObjects, simple and composite fonts.
// Values keep the shape of twins/pdf-test-parser.mjs: names '/X', references '7 0 R',
// strings as their raw '(…)' or '<…>' token.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

const WS = /[\0\t\n\f\r ]/
const DELIM = /[\0\t\n\f\r ()<>[\]{}/%]/
export const isRef = v => typeof v === 'string' && /^[1-9]\d* \d+ R$/.test(v)
export const refId = v => {
  if (!isRef(v)) throw new Error('Expected indirect reference: ' + JSON.stringify(v))
  return parseInt(v, 10)
}

export class Lexer {
  constructor(s, at = 0) { this.s = s; this.i = at }
  skip() {
    const { s } = this
    for (;;) {
      while (this.i < s.length && WS.test(s[this.i])) this.i++
      if (s[this.i] !== '%') return
      while (this.i < s.length && s[this.i] !== '\n' && s[this.i] !== '\r') this.i++
    }
  }
  next() {
    this.skip()
    const { s } = this, start = this.i
    if (start >= s.length) return null
    const c = s[start]
    if (c === '(') {
      let depth = 0
      for (; this.i < s.length; this.i++) {
        const d = s[this.i]
        if (d === '\\') this.i++
        else if (d === '(') depth++
        else if (d === ')' && --depth === 0) { this.i++; return s.slice(start, this.i) }
      }
      throw new Error('Unclosed string')
    }
    if (s.startsWith('<<', start) || s.startsWith('>>', start)) { this.i += 2; return s.slice(start, this.i) }
    if (c === '<') {
      const end = s.indexOf('>', start)
      if (end < 0) throw new Error('Unclosed hex string')
      this.i = end + 1
      return s.slice(start, this.i).replace(/\s+/g, '')
    }
    if ('[]{}>)'.includes(c)) { this.i++; return c }
    this.i++
    while (this.i < s.length && !DELIM.test(s[this.i])) this.i++
    return s.slice(start, this.i)
  }
  // refs: resolve 'n g R'. Content streams have no references.
  value(t = this.next(), refs = true) {
    if (t === null) throw new Error('Unexpected end of PDF value')
    if (t === '<<') {
      const d = {}
      for (let k = this.next(); k !== '>>'; k = this.next()) {
        if (!k?.startsWith('/')) throw new Error('Invalid dictionary key: ' + k)
        d[k] = this.value(undefined, refs)
      }
      return d
    }
    if (t === '[') {
      const a = []
      for (let x = this.next(); x !== ']'; x = this.next()) a.push(this.value(x, refs))
      return a
    }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) {
      if (refs && /^\d+$/.test(t)) {
        const m = /^\s+(\d+)\s+R(?![^\0\t\n\f\r ()<>[\]{}/%])/.exec(this.s.slice(this.i, this.i + 24))
        if (m) { this.i += m[0].length; return t + ' ' + m[1] + ' R' }
      }
      return Number(t)
    }
    return t === 'true' ? true : t === 'false' ? false : t === 'null' ? null : t
  }
}

function parseClassic(buf) {
  const s = buf.toString('latin1')
  const sx = [...s.slice(-2048).matchAll(/startxref\s+(\d+)\s+%%EOF/g)].at(-1)
  if (!sx) throw new Error('No startxref')
  const lex = new Lexer(s, Number(sx[1]))
  if (lex.next() !== 'xref') throw new Error('No classic cross-reference table')
  const objects = [null]
  let t = lex.next()
  const offsets = []
  while (t !== 'trailer') {
    const first = Number(t), count = Number(lex.next())
    if (!Number.isInteger(first) || !Number.isInteger(count)) throw new Error('Broken cross-reference table')
    for (let i = 0; i < count; i++) {
      const at = Number(lex.next()); lex.next()
      if (lex.next() === 'n') offsets[first + i] = at
    }
    t = lex.next()
  }
  const trailer = lex.value()
  if (trailer['/Prev'] !== undefined || trailer['/XRefStm'] !== undefined || trailer['/Encrypt']) throw new Error('Needs normalising')
  const late = []
  offsets.forEach((at, id) => {
    const l = new Lexer(s, at)
    if (Number(l.next()) !== id) throw new Error('Wrong object offset ' + id)
    l.next(); if (l.next() !== 'obj') throw new Error('Wrong object header ' + id)
    const value = l.value()
    l.skip()
    if (s.startsWith('stream', l.i)) {
      let from = l.i + 6
      if (s[from] === '\r') from++
      if (s[from] === '\n') from++
      late.push([id, from])
    }
    objects[id] = { value }
  })
  for (let i = 1; i < objects.length; i++) objects[i] ??= { value: null }
  for (const [id, from] of late) {
    const len = objects[id].value['/Length']
    const n = isRef(len) ? objects[refId(len)].value : len
    if (!/^\s*endstream/.test(s.slice(from + n, from + n + 16))) throw new Error('Stream length mismatch ' + id)
    objects[id].stream = buf.subarray(from, from + n)
  }
  return { objects, trailer, deref: r => objects[refId(r)] ?? { value: null } }
}

// Anything the classic reader refuses (object streams, updates, encryption with an
// empty password, damaged offsets) is rewritten once by qpdf, which renumbers objects.
export function parsePDF(buf) {
  try { return parseClassic(buf) } catch { /* normalise below */ }
  const dir = mkdtempSync(join(tmpdir(), 'pdf-read-'))
  try {
    writeFileSync(join(dir, 'in.pdf'), buf)
    try {
      execFileSync('qpdf', ['--warning-exit-0', '--decrypt', '--object-streams=disable', '--stream-data=uncompress',
        '--decode-level=generalized', join(dir, 'in.pdf'), join(dir, 'out.pdf')], { stdio: 'pipe' })
    } catch (e) { throw new Error('qpdf could not read this file: ' + String(e.stderr || e.message).slice(0, 200)) }
    return parseClassic(readFileSync(join(dir, 'out.pdf')))
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

export function streamBytes(obj) {
  const f = [obj.value['/Filter'] ?? []].flat()
  if (!f.length) return obj.stream
  if (f.length === 1 && f[0] === '/FlateDecode' && !obj.value['/DecodeParms']) return inflateSync(obj.stream)
  throw new Error('Unsupported stream filter ' + f.join(' '))
}

export function decodePdfString(v) {
  if (typeof v !== 'string') return ''
  const b = stringBytes(v)
  if (!b) return v
  if (b[0] === 0xFE && b[1] === 0xFF) {
    let out = ''
    for (let i = 2; i + 1 < b.length; i += 2) out += String.fromCharCode(b[i] << 8 | b[i + 1])
    return out
  }
  if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return b.subarray(3).toString('utf8')
  return b.toString('latin1')
}

export function stringBytes(v) {
  if (v.startsWith('<')) { const h = v.slice(1, -1); return Buffer.from(h.length % 2 ? h + '0' : h, 'hex') }
  if (!v.startsWith('(')) return null
  const named = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }
  return Buffer.from(v.slice(1, -1).replace(/\\(\r\n|[0-7]{1,3}|[\s\S])/g, (_, e) =>
    /^[0-7]/.test(e) ? String.fromCharCode(parseInt(e, 8) & 255) : /^[\r\n]/.test(e) ? '' : named[e] ?? e), 'latin1')
}

// Depth-first page list with inherited attributes.
export function pageList({ trailer, deref }) {
  const val = v => (isRef(v) ? deref(v).value : v)
  const out = [], seen = new Set()
  const walk = (ref, inherited) => {
    if (seen.has(ref)) return
    seen.add(ref)
    const d = val(ref)
    if (!d) return
    const own = { ...inherited }
    for (const k of ['/Resources', '/MediaBox', '/CropBox', '/Rotate']) if (d[k] !== undefined) own[k] = d[k]
    if (d['/Kids']) val(d['/Kids']).forEach(k => walk(k, own))
    else out.push({ ref, id: isRef(ref) ? refId(ref) : null, dict: d, resources: val(own['/Resources']) ?? {}, mediaBox: (val(own['/MediaBox']) ?? [0, 0, 595, 842]).map(val) })
  }
  walk(val(trailer['/Root'])['/Pages'], {})
  return out
}
