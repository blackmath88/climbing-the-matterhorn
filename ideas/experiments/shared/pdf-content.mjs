// Paints one content stream into marked-content buckets with text, boxes and weight.
import { Lexer, isRef, refId, streamBytes, stringBytes, decodePdfString } from './pdf-read.mjs'

const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
const ID = [1, 0, 0, 1, 0, 0]

const utf16 = h => { let s = ''; for (let i = 0; i + 3 < h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return s }
function toUnicode(bytes) {
  const map = new Map(), s = bytes.toString('latin1')
  for (const [, body] of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const [, c, u] of body.matchAll(/<([0-9A-Fa-f\s]+)>\s*<([0-9A-Fa-f\s]+)>/g)) map.set(parseInt(c.replace(/\s/g, ''), 16), utf16(u.replace(/\s/g, '')))
  for (const [, body] of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const [, a, b, one, many] of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
      const from = parseInt(a, 16), to = Math.min(parseInt(b, 16), from + 65535)
      const list = many?.match(/[0-9A-Fa-f]+/g)
      for (let c = from; c <= to; c++) {
        if (list) { if (list[c - from]) map.set(c, utf16(list[c - from])) }
        else { const u = utf16(one); map.set(c, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + c - from)) }
      }
    }
  return map
}

const GLYPH = { space: ' ', hyphen: '-', bullet: '•', period: '.', comma: ',', colon: ':', parenleft: '(', parenright: ')', endash: '–', emdash: '—',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', adieresis: 'ä', odieresis: 'ö', udieresis: 'ü',
  Adieresis: 'Ä', Odieresis: 'Ö', Udieresis: 'Ü', germandbls: 'ß', eacute: 'é', egrave: 'è', agrave: 'à', fi: 'fi', fl: 'fl', quoteright: '’' }
const cp1252 = new TextDecoder('windows-1252')

export function makeFonts(pdf) {
  const val = v => (isRef(v) ? pdf.deref(v).value : v), cache = new Map()
  return ref => {
    if (isRef(ref) && cache.has(ref)) return cache.get(ref)
    const d = val(ref) ?? {}, base = String(d['/BaseFont'] ?? ''), composite = d['/Subtype'] === '/Type0'
    const uni = isRef(d['/ToUnicode']) ? toUnicode(streamBytes(pdf.deref(d['/ToUnicode']))) : new Map()
    const widths = new Map()
    let fallback = 500, scale = 0.001
    if (composite) {
      const cid = val(val(d['/DescendantFonts'])?.[0]) ?? {}, w = val(cid['/W']) ?? []
      if (typeof cid['/DW'] === 'number') fallback = cid['/DW']; else fallback = 1000
      for (let i = 0; i < w.length;) {
        const a = w[i++], b = val(w[i++])
        if (Array.isArray(b)) b.forEach((x, j) => widths.set(a + j, x))
        else { const x = w[i++]; for (let g = a; g <= b; g++) widths.set(g, x) }
      }
    } else {
      const first = val(d['/FirstChar']) ?? 0
      ;(val(d['/Widths']) ?? []).forEach((x, j) => widths.set(first + j, val(x)))
      if (d['/Subtype'] === '/Type3') scale = Math.abs(val(d['/FontMatrix'])?.[0] ?? 0.001)
      const diff = val(d['/Encoding'])?.['/Differences']
      if (diff && !uni.size) { let c = 0; for (const x of val(diff)) typeof x === 'number' ? c = x : uni.set(c++, GLYPH[x.slice(1)] ?? (x.length === 2 ? x[1] : '')) }
    }
    const font = {
      baseFont: base, bold: /bold|black|heavy|semibold|demi/i.test(base), toUni: uni, widths,
      decode(token) {
        const b = stringBytes(token), out = []
        for (let i = 0; i < b.length; i += composite ? 2 : 1) {
          const c = composite ? b[i] << 8 | (b[i + 1] ?? 0) : b[i]
          out.push({ c, text: uni.get(c) ?? (composite ? '' : cp1252.decode(b.subarray(i, i + 1))), w: (widths.get(c) ?? fallback) * scale })
        }
        return out
      },
    }
    if (isRef(ref)) cache.set(ref, font)
    return font
  }
}

// out(kind, key) returns the bucket for marked content; buckets are created by the caller.
export function paint(pdf, fontOf, bytes, resources, opts) {
  const val = v => (isRef(v) ? pdf.deref(v).value : v)
  const { bucket, stm = null, depth = 0, warn } = opts
  const lex = new Lexer(bytes.toString('latin1'))
  let g = { ctm: opts.ctm ?? ID, font: null, size: 10, lead: 0, tc: 0, tw: 0, tz: 1, rise: 0, fill: null, stroke: null }
  const saved = [], marks = [...(opts.marks ?? [])]
  let tm = ID, lm = ID, inText = false, st = []
  const cur = () => { for (let i = marks.length - 1; i >= 0; i--) if (marks[i]) return marks[i]; return bucket('unmarked', null, {}) }
  const dictOf = p => (typeof p === 'string' && p.startsWith('/') ? val(val(resources['/Properties'])?.[p]) : p) ?? {}
  const point = (x, y) => cur().expand(...at(g.ctm, x, y))
  const show = parts => {
    if (!g.font) return
    const glyphs = []
    const m0 = mul(tm, g.ctm)
    let adv = 0
    for (const p of parts) {
      if (typeof p === 'number') { const gap = -p / 1000 * g.size * g.tz; if (gap > g.size * 0.18 && glyphs.length && !glyphs.at(-1).endsWith(' ')) glyphs.push(' '); adv += gap; continue }
      for (const q of g.font.decode(p)) { glyphs.push(q.text); adv += (q.w * g.size + g.tc + (q.text === ' ' ? g.tw : 0)) * g.tz }
    }
    const [x, y] = at(m0, 0, g.rise), [x2, y2] = at(m0, adv, g.rise)
    const size = g.size * (Math.hypot(m0[2], m0[3]) || 1)
    cur().text({ text: glyphs.join(''), x, y, x2, y2, size, bold: g.font.bold, color: g.fill })
    tm = mul([1, 0, 0, 1, adv, 0], tm)
  }
  for (;;) {
    const t = lex.next()
    if (t === null) break
    if (/^[+-]?[\d.]/.test(t) || '(</['.includes(t[0]) || ['true', 'false', 'null'].includes(t)) { st.push(lex.value(t, false)); continue }
    const n = st
    switch (t) {
      case 'q': saved.push({ ...g }); break
      case 'Q': if (saved.length) g = saved.pop(); break
      case 'cm': g.ctm = mul(n, g.ctm); break
      case 'BT': inText = true; tm = lm = ID; break
      case 'ET': inText = false; break
      case 'Tf': g.size = n[1]; g.font = fontOf(val(resources['/Font'])?.[n[0]]); break
      case 'Tm': tm = lm = n.slice(-6); break
      case 'Td': tm = lm = mul([1, 0, 0, 1, n[0], n[1]], lm); break
      case 'TD': g.lead = -n[1]; tm = lm = mul([1, 0, 0, 1, n[0], n[1]], lm); break
      case 'T*': tm = lm = mul([1, 0, 0, 1, 0, -g.lead], lm); break
      case 'TL': g.lead = n[0]; break
      case 'Tc': g.tc = n[0]; break
      case 'Tw': g.tw = n[0]; break
      case 'Tz': g.tz = n[0] / 100; break
      case 'Ts': g.rise = n[0]; break
      case 'Tj': show([n[0]]); break
      case 'TJ': show(n[0]); break
      case "'": case '"': if (t === '"') { g.tw = n[0]; g.tc = n[1] } tm = lm = mul([1, 0, 0, 1, 0, -g.lead], lm); show([n.at(-1)]); break
      case 'rg': g.fill = n.slice(-3); if (!inText) cur().vectorFillColor = g.fill; break
      case 'g': g.fill = [n[0], n[0], n[0]]; if (!inText) cur().vectorFillColor = g.fill; break
      case 'RG': g.stroke = n.slice(-3); cur().vectorStrokeColor = g.stroke; break
      case 're': point(n[0], n[1]); point(n[0] + n[2], n[1] + n[3]); cur().vectorOps++; break
      case 'm': case 'l': point(n[0], n[1]); cur().vectorOps++; break
      case 'c': point(n[0], n[1]); point(n[2], n[3]); point(n[4], n[5]); cur().vectorOps++; break
      case 'v': case 'y': point(n[0], n[1]); point(n[2], n[3]); cur().vectorOps++; break
      case 'S': case 's': case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': cur().vectorOps++; break
      case 'BMC': case 'BDC': {
        const type = String(n[0]).slice(1), props = t === 'BDC' ? dictOf(n[1]) : {}, mcid = val(props['/MCID'])
        // A nested sequence without its own number belongs to the sequence around it.
        marks.push(type === 'Artifact' ? bucket('artifact', null, props, type) : typeof mcid === 'number' ? bucket('mcid', { stm, mcid }, props, type) : null)
        break
      }
      case 'EMC': marks.pop(); break
      case 'BI': { // inline image: skip its data
        const end = /\sEI(?=[\s]|$)/g; end.lastIndex = lex.i
        const m = end.exec(lex.s); lex.i = m ? m.index + 3 : lex.s.length
        point(0, 0); point(1, 1); cur().imageOps++; break
      }
      case 'Do': {
        const ref = val(resources['/XObject'])?.[n[0]]
        if (!isRef(ref)) break
        const x = pdf.deref(ref)
        if (x.value?.['/Subtype'] === '/Image') { point(0, 0); point(1, 1); cur().imageOps++; break }
        if (x.value?.['/Subtype'] !== '/Form') break
        if (depth > 8) { warn('Form XObjects nested too deeply'); break }
        paint(pdf, fontOf, streamBytes(x), val(x.value['/Resources']) ?? resources,
          { bucket, stm: refId(ref), depth: depth + 1, warn, marks, ctm: mul(val(x.value['/Matrix']) ?? ID, g.ctm) })
        break
      }
    }
    st = []
  }
}
export { decodePdfString }
