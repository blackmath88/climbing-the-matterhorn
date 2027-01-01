// Pure-JS generator for minimal, valid, 100% original TrueType (SFNT) font programs.
// Original work released under CC0 1.0 (no external font data copied).
// Generates simple geometric rectangle glyphs with customizable glyph count, widths,
// OS/2 fsType, and cmap subtables ((3,1), (1,0), (3,0), (0,3), or none).
import { buildSFNT, buildCmapFormat4, buildCmapFormat0, buildCmapTable } from './ttf-tools.mjs'

function makeRectGlyph(xMin, yMin, xMax, yMax) {
  // Simple 1-contour 4-point rectangle in TrueType glyf format
  const pts = [
    [xMin, yMin],
    [xMin, yMax],
    [xMax, yMax],
    [xMax, yMin],
  ]
  const flags = [1, 1, 1, 1] // all on-curve, 2-byte signed deltas
  const xDeltas = []
  const yDeltas = []
  let px = 0, py = 0
  for (const [x, y] of pts) {
    xDeltas.push(x - px)
    yDeltas.push(y - py)
    px = x
    py = y
  }
  const buf = Buffer.alloc(10 + 2 + 2 + 4 + 8 + 8)
  let o = 0
  buf.writeInt16BE(1, o); o += 2 // numberOfContours
  buf.writeInt16BE(xMin, o); o += 2
  buf.writeInt16BE(yMin, o); o += 2
  buf.writeInt16BE(xMax, o); o += 2
  buf.writeInt16BE(yMax, o); o += 2
  buf.writeUInt16BE(3, o); o += 2 // endPtsOfContours[0] = 3
  buf.writeUInt16BE(0, o); o += 2 // instructionLength = 0
  for (const f of flags) { buf.writeUInt8(f, o); o += 1 }
  for (const dx of xDeltas) { buf.writeInt16BE(dx, o); o += 2 }
  for (const dy of yDeltas) { buf.writeInt16BE(dy, o); o += 2 }
  // Pad to 4-byte boundary for loca
  const pad = (4 - (buf.length % 4)) % 4
  return pad ? Buffer.concat([buf, Buffer.alloc(pad)]) : buf
}

// glyphs: array of { name, width, unicode, macCode, symCode, box?: [xMin,yMin,xMax,yMax] }
// Index 0 is always .notdef.
export function buildOriginalTTF({
  familyName = 'OrigLab',
  glyphs,
  upem = 1000,
  fsType = 0x0000,
  cmaps = ['3,1'], // array of '3,1' | '1,0' | '3,0' | '0,3', or null to omit cmap table completely
} = {}) {
  const numGlyphs = glyphs.length
  const tables = new Map()

  // glyf + loca (long format, indexToLocFormat = 1)
  const glyfChunks = []
  const locaBuf = Buffer.alloc((numGlyphs + 1) * 4)
  let glyfOff = 0
  for (let i = 0; i < numGlyphs; i++) {
    locaBuf.writeUInt32BE(glyfOff, i * 4)
    const g = glyphs[i]
    const gBuf = g.empty ? Buffer.alloc(0) : makeRectGlyph(...(g.box ?? [60, 0, Math.max(120, g.width - 60), 680]))
    glyfChunks.push(gBuf)
    glyfOff += gBuf.length
  }
  locaBuf.writeUInt32BE(glyfOff, numGlyphs * 4)
  const glyfBuf = glyfChunks.length ? Buffer.concat(glyfChunks) : Buffer.alloc(4)
  tables.set('glyf', glyfBuf)
  tables.set('loca', locaBuf)

  // head (54 bytes)
  const head = Buffer.alloc(54)
  head.writeUInt32BE(0x00010000, 0) // version
  head.writeUInt32BE(0x00010000, 4) // fontRevision
  head.writeUInt32BE(0, 8) // checkSumAdjustment
  head.writeUInt32BE(0x5f0f3cf5, 12) // magicNumber
  head.writeUInt16BE(0x000b, 16) // flags
  head.writeUInt16BE(upem, 18)
  // created/modified = 0 (deterministic)
  head.writeInt16BE(0, 36) // xMin
  head.writeInt16BE(-200, 38) // yMin
  head.writeInt16BE(800, 40) // xMax
  head.writeInt16BE(800, 42) // yMax
  head.writeUInt16BE(0, 44) // macStyle
  head.writeUInt16BE(8, 46) // lowestRecPPEM
  head.writeInt16BE(2, 48) // fontDirectionHint
  head.writeInt16BE(1, 50) // indexToLocFormat = long (32-bit)
  head.writeInt16BE(0, 52) // glyphDataFormat
  tables.set('head', head)

  // hhea (36 bytes)
  const hhea = Buffer.alloc(36)
  hhea.writeUInt32BE(0x00010000, 0)
  hhea.writeInt16BE(800, 4) // ascent
  hhea.writeInt16BE(-200, 6) // descent
  hhea.writeInt16BE(0, 8) // lineGap
  hhea.writeUInt16BE(Math.max(...glyphs.map(g => g.width)), 10)
  hhea.writeUInt16BE(numGlyphs, 34) // numOfLongHorMetrics
  tables.set('hhea', hhea)

  // maxp (32 bytes, version 1.0)
  const maxp = Buffer.alloc(32)
  maxp.writeUInt32BE(0x00010000, 0)
  maxp.writeUInt16BE(numGlyphs, 4)
  maxp.writeUInt16BE(4, 6) // maxPoints
  maxp.writeUInt16BE(1, 8) // maxContours
  tables.set('maxp', maxp)

  // hmtx
  const hmtx = Buffer.alloc(numGlyphs * 4)
  for (let i = 0; i < numGlyphs; i++) {
    hmtx.writeUInt16BE(glyphs[i].width, i * 4)
    hmtx.writeInt16BE(glyphs[i].empty ? 0 : 60, i * 4 + 2)
  }
  tables.set('hmtx', hmtx)

  // OS/2 (version 2, 96 bytes)
  const os2 = Buffer.alloc(96)
  os2.writeUInt16BE(2, 0) // version
  os2.writeInt16BE(500, 2) // xAvgCharWidth
  os2.writeUInt16BE(400, 4) // usWeightClass
  os2.writeUInt16BE(5, 6) // usWidthClass
  os2.writeUInt16BE(fsType, 8) // fsType
  os2.writeInt16BE(650, 10)
  os2.writeInt16BE(600, 12)
  os2.writeInt16BE(0, 14)
  os2.writeInt16BE(75, 16)
  os2.writeInt16BE(650, 18)
  os2.writeInt16BE(600, 20)
  os2.writeInt16BE(0, 22)
  os2.writeInt16BE(350, 24)
  os2.writeInt16BE(50, 26)
  os2.writeInt16BE(300, 28)
  os2.write('ORIG', 58, 4, 'ascii')
  os2.writeUInt16BE(0x0040, 62) // fsSelection REGULAR
  os2.writeUInt16BE(0x0020, 64) // usFirstCharIndex
  os2.writeUInt16BE(0x007e, 66) // usLastCharIndex
  os2.writeInt16BE(800, 68) // sTypoAscender
  os2.writeInt16BE(-200, 70) // sTypoDescender
  os2.writeInt16BE(0, 72) // sTypoLineGap
  os2.writeUInt16BE(800, 74) // usWinAscent
  os2.writeUInt16BE(200, 76) // usWinDescent
  os2.writeInt16BE(500, 86) // sxHeight
  os2.writeInt16BE(700, 88) // sCapHeight
  tables.set('OS/2', os2)

  // post (format 3.0, 32 bytes - no glyph names in post)
  const post = Buffer.alloc(32)
  post.writeUInt32BE(0x00030000, 0)
  post.writeInt16BE(-100, 8)
  post.writeInt16BE(50, 10)
  tables.set('post', post)

  // name (minimal valid Windows Unicode BMP name table)
  const nameRecords = [
    [1, familyName],
    [2, 'Regular'],
    [4, familyName],
    [6, familyName.replace(/\s+/g, '')],
  ]
  const strChunks = []
  let strOff = 0
  const recBufs = []
  for (const [nameID, str] of nameRecords) {
    const utf16 = Buffer.alloc(str.length * 2)
    for (let i = 0; i < str.length; i++) utf16.writeUInt16BE(str.charCodeAt(i), i * 2)
    const r = Buffer.alloc(12)
    r.writeUInt16BE(3, 0) // platformID = Windows
    r.writeUInt16BE(1, 2) // encodingID = Unicode BMP
    r.writeUInt16BE(0x0409, 4) // languageID = en-US
    r.writeUInt16BE(nameID, 6)
    r.writeUInt16BE(utf16.length, 8)
    r.writeUInt16BE(strOff, 10)
    recBufs.push(r)
    strChunks.push(utf16)
    strOff += utf16.length
  }
  const nameHdr = Buffer.alloc(6)
  nameHdr.writeUInt16BE(0, 0)
  nameHdr.writeUInt16BE(nameRecords.length, 2)
  nameHdr.writeUInt16BE(6 + nameRecords.length * 12, 4)
  tables.set('name', Buffer.concat([nameHdr, ...recBufs, ...strChunks]))

  // cmap
  if (cmaps !== null) {
    const subs = []
    for (const spec of cmaps) {
      if (spec === '3,1' || spec === '0,3') {
        const m = new Map()
        for (let i = 1; i < numGlyphs; i++) {
          if (glyphs[i].unicode !== undefined) m.set(glyphs[i].unicode, i)
        }
        const [pid, eid] = spec.split(',').map(Number)
        subs.push({ platformID: pid, encodingID: eid, subtable: buildCmapFormat4(m) })
      } else if (spec === '1,0') {
        const m = new Map()
        for (let i = 1; i < numGlyphs; i++) {
          const code = glyphs[i].macCode ?? (glyphs[i].unicode < 128 ? glyphs[i].unicode : undefined)
          if (code !== undefined) m.set(code, i)
        }
        subs.push({ platformID: 1, encodingID: 0, subtable: buildCmapFormat0(m) })
      } else if (spec === '3,0') {
        const m = new Map()
        for (let i = 1; i < numGlyphs; i++) {
          const code = glyphs[i].symCode ?? (glyphs[i].unicode < 256 ? 0xf000 + glyphs[i].unicode : undefined)
          if (code !== undefined) m.set(code, i)
        }
        subs.push({ platformID: 3, encodingID: 0, subtable: buildCmapFormat4(m) })
      }
    }
    tables.set('cmap', buildCmapTable(subs))
  }

  const bytes = buildSFNT(0x00010000, tables)
  return {
    bytes,
    upem,
    numGlyphs,
    ascent: 800,
    descent: -200,
    capHeight: 700,
    fontBBox: [0, -200, 800, 800],
    italicAngle: 0,
    stemV: 80,
    width: gid => (glyphs[gid] ? glyphs[gid].width : glyphs[0].width),
    glyphForUnicode: cp => {
      for (let i = 1; i < numGlyphs; i++) {
        if (glyphs[i].unicode === cp) return i
      }
      return 0
    },
  }
}

// Standard small Latin subset for original TrueType tests
export function makeOrigLatinGlyphs(chars = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:-') {
  const glyphs = [{ name: '.notdef', width: 500, box: [50, 0, 450, 680] }]
  const seen = new Set()
  for (const ch of chars) {
    const cp = ch.codePointAt(0)
    if (seen.has(cp)) continue
    seen.add(cp)
    glyphs.push({
      name: ch === ' ' ? 'space' : ch,
      width: ch === ' ' ? 280 : 520,
      unicode: cp,
      empty: ch === ' ',
    })
  }
  return glyphs
}
