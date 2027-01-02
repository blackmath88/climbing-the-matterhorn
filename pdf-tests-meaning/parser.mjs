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
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue }
    if (s[i] === '%') {
      while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++
      continue
    }
    if (s.startsWith('<<', i)) { tokens.push('<<'); i += 2; continue }
    if (s.startsWith('>>', i)) { tokens.push('>>'); i += 2; continue }
    if (s[i] === '[' || s[i] === ']') { tokens.push(s[i]); i++; continue }
    if (s[i] === '(') {
      let depth = 1, j = i + 1
      while (j < s.length && depth > 0) {
        if (s[j] === '\\') { j += 2; continue }
        if (s[j] === '(') depth++
        else if (s[j] === ')') depth--
        j++
      }
      assert.equal(depth, 0, 'Unclosed literal string')
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    if (s[i] === '<') {
      const end = s.indexOf('>', i + 1)
      assert.ok(end > i, 'Unclosed hex string')
      tokens.push(s.slice(i, end + 1))
      i = end + 1
      continue
    }
    if (s[i] === '/') {
      let j = i + 1
      while (j < s.length && !/[\s<>()\[\]\/%]/.test(s[j])) j++
      tokens.push(s.slice(i, j))
      i = j
      continue
    }
    let j = i
    while (j < s.length && !/[\s<>()\[\]\/%]/.test(s[j])) j++
    tokens.push(s.slice(i, j))
    i = j
  }
  return tokens
}

export function parseValue(bytes) {
  const s = Buffer.isBuffer(bytes) ? bytes.toString('latin1') : String(bytes)
  const tokens = tokenize(s)
  let j = 0
  const read = () => {
    assert.ok(j < tokens.length, 'Unexpected end of PDF object')
    const t = tokens[j++]
    if (t === '<<') {
      const dict = {}
      while (tokens[j] !== '>>') {
        const k = tokens[j++]
        assert.ok(k?.startsWith('/') && !(k in dict), 'Invalid or duplicate dictionary key: ' + k)
        dict[k] = read()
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
    if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if (tokens[j] === '0' && tokens[j + 1] === 'R') { j += 2; return t + ' 0 R' }
      return Number(t)
    }
    if (t === 'true') return true
    if (t === 'false') return false
    if (t === 'null') return null
    assert.match(t, /^(\/|<|\()/, 'Unexpected token: ' + t)
    return t
  }
  const out = read()
  assert.equal(j, tokens.length, 'Extra tokens in object')
  return out
}

export function decodePdfString(tok) {
  if (typeof tok !== 'string') return null
  if (tok.startsWith('(') && tok.endsWith(')')) {
    return tok.slice(1, -1).replace(/\\([\\()])/g, '$1')
  }
  if (tok.startsWith('<') && tok.endsWith('>')) {
    const hex = tok.slice(1, -1).replace(/\s+/g, '')
    const buf = Buffer.from(hex, 'hex')
    if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) {
      let out = ''
      for (let i = 2; i + 1 < buf.length; i += 2) {
        out += String.fromCharCode((buf[i] << 8) | buf[i + 1])
      }
      return out
    }
    return buf.toString('latin1')
  }
  return null
}

export function parsePDF(buf) {
  assert.equal(buf.subarray(0, 8).toString('ascii'), '%PDF-1.7')
  const tail = buf.toString('latin1', Math.max(0, buf.length - 120))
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
  const rawObjects = [null]
  for (const [i, offset] of offsets.entries()) {
    const id = i + 1
    const end = offsets[i + 1] ?? xref
    assert.ok(offset < end)
    const header = id + ' 0 obj\n', ending = '\nendobj\n'
    assert.equal(buf.toString('latin1', offset, offset + header.length), header)
    assert.equal(buf.toString('latin1', end - ending.length, end), ending)
    rawObjects.push(buf.subarray(offset + header.length, end - ending.length))
  }
  // Two-pass parse so indirect /Length references resolve cleanly
  const objects = [null]
  for (let id = 1; id < rawObjects.length; id++) {
    const content = rawObjects[id]
    const streamIdx = content.indexOf('\nstream\n')
    if (streamIdx === -1) {
      objects.push({ value: parseValue(content) })
    } else {
      const dict = parseValue(content.subarray(0, streamIdx))
      objects.push({ value: dict, _rawStreamTail: content.subarray(streamIdx + 8) })
    }
  }
  const resolveVal = v => (isRef(v) ? objects[refId(v)]?.value : v)
  for (let id = 1; id < objects.length; id++) {
    const o = objects[id]
    if (o._rawStreamTail) {
      const len = resolveVal(o.value['/Length'])
      assert.equal(typeof len, 'number', 'Stream /Length must resolve to number')
      assert.equal(o._rawStreamTail.toString('latin1', len), '\nendstream', 'Stream byte length mismatch in obj ' + id)
      o.stream = o._rawStreamTail.subarray(0, len)
      delete o._rawStreamTail
    }
  }
  const trailer = parseValue(Buffer.from(section[3], 'latin1'))
  assert.equal(trailer['/Size'], count)
  const deref = r => objects[refId(r)]
  function checkRefs(v) {
    if (isRef(v)) assert.ok(deref(v) && deref(v).value !== undefined, 'Dangling ref ' + v)
    else if (v && typeof v === 'object') Object.values(v).forEach(checkRefs)
  }
  checkRefs(trailer)
  objects.slice(1).forEach(o => checkRefs(o.value))
  return { objects, trailer, deref, resolve: v => (isRef(v) ? deref(v).value : v) }
}

export function parseXmpInfo(xmlStr) {
  // Lightweight namespace-aware XMP inspection for pdfuaid:part and dc:title
  const nsMap = {}
  for (const m of xmlStr.matchAll(/xmlns:([A-Za-z_][\w.-]*)\s*=\s*"([^"]+)"/g)) {
    nsMap[m[1]] = m[2]
  }
  const pdfuaPrefixes = Object.entries(nsMap)
    .filter(([, uri]) => uri === 'http://www.aiim.org/pdfua/ns/id/')
    .map(([p]) => p)

  let pdfuaPart = null
  for (const p of pdfuaPrefixes) {
    const elMatch = xmlStr.match(new RegExp(`<${p}:part>\\s*([^<]+?)\\s*</${p}:part>`))
    if (elMatch) pdfuaPart = elMatch[1]
    const attrMatch = xmlStr.match(new RegExp(`\\b${p}:part\\s*=\\s*"([^"]+)"`))
    if (attrMatch) pdfuaPart = attrMatch[1]
  }

  const dcPrefixes = Object.entries(nsMap)
    .filter(([, uri]) => uri === 'http://purl.org/dc/elements/1.1/')
    .map(([p]) => p)

  const titles = []
  for (const p of dcPrefixes) {
    const titleBlock = xmlStr.match(new RegExp(`<${p}:title>([\\s\\S]*?)</${p}:title>`))
    if (titleBlock) {
      for (const li of titleBlock[1].matchAll(/<rdf:li\b([^>]*)>([\s\S]*?)<\/rdf:li>/g)) {
        const langM = li[1].match(/xml:lang\s*=\s*"([^"]+)"/)
        titles.push({ lang: langM ? langM[1] : null, text: li[2].trim() })
      }
    }
  }
  return { nsMap, pdfuaPart, titles }
}
