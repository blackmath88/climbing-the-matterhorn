// TrueType loader for the bundled NoticeLab subsets (renamed Lato subsets from
// ../twins/). Provides glyph lookup, widths, encoding and the embed dictionaries.
// Reads the same .ttf files the twins corpus uses; nothing is copied into this folder.
import {readFileSync} from 'node:fs'
import {nm, ref, astr} from './core.mjs'

const hex4 = n => n.toString(16).padStart(4, '0').toUpperCase()

export function loadFont(style, prefix) {
  const bytes = readFileSync(new URL('../../twins/NoticeLab-' + style + '.ttf', import.meta.url))
  const u = i => bytes.readUInt16BE(i)
  const s = i => bytes.readInt16BE(i)
  const d = i => bytes.readUInt32BE(i)
  const tables = new Map(Array.from({length: u(4)}, (_, i) => {
    const p = 12 + i * 16
    return [bytes.toString('ascii', p, p + 4), d(p + 8)]
  }))
  const head = tables.get('head'), cmap = tables.get('cmap'), hhea = tables.get('hhea')
  const hmtx = tables.get('hmtx'), os2 = tables.get('OS/2')
  const scale = n => Math.round(n * 1000 / u(head + 18))
  const p = Array.from({length: u(cmap + 2)}, (_, i) => cmap + d(cmap + 8 + i * 8))
    .find(q => u(q) === 4)
  if (!p) throw Error('TrueType Unicode BMP cmap required')
  const segments = u(p + 6) / 2, end = p + 14, start = end + segments * 2 + 2
  const delta = start + segments * 2, range = delta + segments * 2
  const glyph = c => {
    for (let i = 0; i < segments; i++) {
      if (c < u(start + i * 2) || c > u(end + i * 2)) continue
      const a = range + i * 2, off = u(a)
      const index = off ? u(a + off + (c - u(start + i * 2)) * 2) : c
      return index ? (index + s(delta + i * 2)) & 65535 : 0
    }
    return 0
  }
  const width = gid => scale(u(hmtx + Math.min(gid, u(hhea + 34) - 1) * 4))
  const encode = (text, used) => Array.from(text, ch => {
    const code = ch.codePointAt(0), gid = glyph(code)
    if (!gid || code > 65535) throw Error('Missing fixture glyph: ' + JSON.stringify(ch))
    if (used.has(gid) && used.get(gid) !== code) throw Error('Non-injective glyph mapping')
    used.set(gid, code)
    return hex4(gid)
  }).join('')
  const num = n => String(Number(n.toFixed(3)))
  return {
    bytes, glyph, width, encode, name: prefix + '+NoticeLab-' + style,
    ascent: scale(s(hhea + 4)), descent: scale(s(hhea + 6)),
    fontBox: [36, 38, 40, 42].map(i => scale(s(head + i))),
    italic: 0, stem: style === 'Bold' ? 120 : 80,
    cap: u(os2) >= 2 ? scale(s(os2 + 88)) : 660,
    num,
  }
}

export function embedFont(pdf, font, used) {
  const ff = pdf.addStream({Length1: font.bytes.length}, font.bytes)
  const name = nm(font.name)
  const entries = [...used].sort((a, b) => a[0] - b[0])
  const cmap = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /NoticeLab-UCS def', '/CMapType 2 def',
    '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange']
  for (let i = 0; i < entries.length; i += 100) {
    const group = entries.slice(i, i + 100)
    cmap.push(group.length + ' beginbfchar', ...group.map(([g, u]) => '<' + hex4(g) + '> <' + hex4(u) + '>'), 'endbfchar')
  }
  cmap.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', '')
  const toUnicode = pdf.addStream({}, cmap.join('\n'))
  const fd = pdf.add({
    Type: nm('FontDescriptor'), FontName: name, Flags: 32,
    FontBBox: font.fontBox, ItalicAngle: font.italic, Ascent: font.ascent, Descent: font.descent,
    CapHeight: font.cap, StemV: font.stem, FontFile2: ref(ff),
  })
  const cid = pdf.add({
    Type: nm('Font'), Subtype: nm('CIDFontType2'), BaseFont: name,
    CIDSystemInfo: {Registry: astr('Adobe'), Ordering: astr('Identity'), Supplement: 0},
    FontDescriptor: ref(fd), CIDToGIDMap: nm('Identity'), DW: 1000,
    W: entries.flatMap(([g]) => [g, [font.width(g)]]),
  })
  return pdf.add({
    Type: nm('Font'), Subtype: nm('Type0'), BaseFont: name, Encoding: nm('Identity-H'),
    DescendantFonts: [ref(cid)], ToUnicode: ref(toUnicode),
  })
}
