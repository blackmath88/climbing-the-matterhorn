// Strict PDF 1.7 parser for test verification (no repair).
// Handles dictionaries, arrays, hex/literal strings (with nested parens/escapes),
// indirect references, streams, CMaps, and object-graph resolution.
import assert from 'node:assert/strict'

const refPattern = /^([1-9]\d*) 0 R$/
export const isRef = v => typeof v === 'string' && refPattern.test(v)
export const refId = v => {
  assert.ok(isRef(v), 'Expected indirect reference: ' + JSON.stringify(v))
  return Number(v.match(refPattern)[1])
}

function tokenize(s) {
  const tokens = []
  let i = 0
  const n = s.length
  while (i < n) {
    const ch = s[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '%') {
      while (i < n && s[i] !== '\n' && s[i] !== '\r') i++
      continue
    }
    if (s.startsWith('<<', i)) { tokens.push('<<'); i += 2; continue }
    if (s.startsWith('>>', i)) { tokens.push('>>'); i += 2; continue }
    if (ch === '[' || ch === ']') { tokens.push(ch); i++; continue }
    if (ch === '<') {
      const end = s.indexOf('>', i + 1)
      assert.ok(end !== -1, 'Unterminated hex string')
      tokens.push(s.slice(i, end + 1))
      i = end + 1
      continue
    }
    if (ch === '(') {
      let depth = 1, j = i + 1
      while (j < n && depth > 0) {
        if (s[j] === '\\') { j += 2; continue }
        if (s[j] === '(') depth++
        else if (s[j] === ')') depth--
        j++
      }
      assert.equal(depth, 0, 'Unterminated literal string')
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    if (ch === '/') {
      let j = i + 1
      while (j < n && !/[\s<>()\[\]\/%]/.test(s[j])) j++
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    let j = i
    while (j < n && !/[\s<>()\[\]\/%]/.test(s[j])) j++
    tokens.push(s.slice(i, j))
    i = j
  }
  return tokens
}

export function parseValue(bytes) {
  const tokens = tokenize(Buffer.isBuffer(bytes) ? bytes.toString('latin1') : bytes)
  let j = 0
  const read = () => {
    assert.ok(j < tokens.length, 'Unexpected end of PDF object')
    const t = tokens[j++]
    if (t === '<<') {
      const dict = {}
      while (tokens[j] !== '>>') {
        assert.ok(j < tokens.length, 'Unterminated dictionary')
        const k = tokens[j++]
        assert.ok(k.startsWith('/') && !(k in dict), 'Invalid or duplicate dict key: ' + k)
        dict[k] = read()
      }
      j++
      return dict
    }
    if (t === '[') {
      const a = []
      while (tokens[j] !== ']') {
        assert.ok(j < tokens.length, 'Unterminated array')
        a.push(read())
      }
      j++
      return a
    }
    if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if (tokens[j] === '0' && tokens[j + 1] === 'R') {
        j += 2
        return `${t} 0 R`
      }
      return Number(t)
    }
    if (t === 'true') return true
    if (t === 'false') return false
    if (t === 'null') return null
    assert.match(t, /^(\/|<|\()/, 'Unexpected token: ' + t)
    return t
  }
  const out = read()
  assert.equal(j, tokens.length, 'Extra tokens in PDF object')
  return out
}

export function parsePDF(buf) {
  assert.equal(buf.subarray(0, 8).toString('ascii'), '%PDF-1.7')
  const tail = buf.toString('latin1', Math.max(0, buf.length - 128))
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
    assert.ok(offset < end, `Invalid object offset order for obj ${id}`)
    const header = `${id} 0 obj\n`
    const ending = '\nendobj\n'
    assert.equal(buf.toString('latin1', offset, offset + header.length), header)
    assert.equal(buf.toString('latin1', end - ending.length, end), ending)
    const content = buf.subarray(offset + header.length, end - ending.length)
    const streamIdx = content.indexOf('\nstream\n')
    if (streamIdx === -1) {
      objects.push({ id, value: parseValue(content) })
    } else {
      const dict = parseValue(content.subarray(0, streamIdx))
      const len = typeof dict['/Length'] === 'number' ? dict['/Length'] : null
      assert.ok(len !== null, `Stream obj ${id} missing numeric /Length`)
      const limit = streamIdx + 8 + len
      assert.equal(content.toString('latin1', limit), '\nendstream', `Stream byte length mismatch in obj ${id}`)
      objects.push({ id, value: dict, stream: content.subarray(streamIdx + 8, limit) })
    }
  }
  const trailer = parseValue(Buffer.from(section[3], 'latin1'))
  assert.equal(trailer['/Size'], count)
  const deref = v => (isRef(v) ? objects[refId(v)] : { id: null, value: v })
  const checkRefs = v => {
    if (isRef(v)) assert.ok(objects[refId(v)] && objects[refId(v)].value !== null, 'Dangling ref ' + v)
    else if (v && typeof v === 'object') Object.values(v).forEach(checkRefs)
  }
  checkRefs(trailer)
  for (let i = 1; i < objects.length; i++) checkRefs(objects[i].value)
  return { objects, trailer, deref }
}

// Parse a ToUnicode CMap stream into a Map<number, string> (code -> hex unicode string)
export function parseToUnicodeCMap(buf) {
  const s = buf.toString('latin1')
  const map = new Map()
  for (const m of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pair of m[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      map.set(parseInt(pair[1], 16), pair[2].toUpperCase())
    }
  }
  for (const m of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const line of m[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const start = parseInt(line[1], 16)
      const end = parseInt(line[2], 16)
      let dst = parseInt(line[3], 16)
      for (let c = start; c <= end; c++, dst++) {
        map.set(c, dst.toString(16).padStart(line[3].length, '0').toUpperCase())
      }
    }
  }
  return map
}
