// Pure-JS generator for minimal, valid, 100% original Adobe Type 1 (PFB) font programs.
// Original work released under CC0 1.0 (no external font data copied).
// Produces binary Type 1 streams ready for PDF /FontFile with exact /Length1, /Length2, /Length3.

function type1Encrypt(plainBytes, initialR, randomPrefixLen) {
  let r = initialR & 0xffff
  const c1 = 52845
  const c2 = 22719
  const input = Buffer.concat([Buffer.alloc(randomPrefixLen, 0x41), plainBytes])
  const out = Buffer.alloc(input.length)
  for (let i = 0; i < input.length; i++) {
    const cipher = (input[i] ^ (r >>> 8)) & 0xff
    out[i] = cipher
    r = ((cipher + r) * c1 + c2) & 0xffff
  }
  return out
}

function encodeCharStringNumber(v) {
  if (v >= -107 && v <= 107) return [v + 139]
  if (v >= 108 && v <= 1131) {
    const n = v - 108
    return [247 + (n >> 8), n & 0xff]
  }
  if (v >= -1131 && v <= -108) {
    const n = -v - 108
    return [251 + (n >> 8), n & 0xff]
  }
  const b = Buffer.alloc(5)
  b[0] = 255
  b.writeInt32BE(v, 1)
  return [...b]
}

// Build a simple valid Type 1 CharString: hsbw (13), optional rectangle, endchar (14)
function makeCharString(width, empty = false) {
  const ops = [
    ...encodeCharStringNumber(60),
    ...encodeCharStringNumber(width),
    13, // hsbw
  ]
  if (!empty) {
    const w = Math.max(100, width - 120)
    ops.push(
      ...encodeCharStringNumber(0),
      ...encodeCharStringNumber(0),
      21, // rmoveto
      ...encodeCharStringNumber(w),
      6, // hlineto
      ...encodeCharStringNumber(650),
      7, // vlineto
      ...encodeCharStringNumber(-w),
      6, // hlineto
      9, // closepath
    )
  }
  ops.push(14) // endchar
  return type1Encrypt(Buffer.from(ops), 4330, 4)
}

// glyphs: array of { name, code (optional 0..255), width, empty? }
// Always includes .notdef automatically.
export function buildOriginalType1({ fontName = 'OrigTypeOne', glyphs }) {
  const allGlyphs = [{ name: '.notdef', width: 500, empty: false }, ...glyphs]

  const encLines = []
  for (const g of glyphs) {
    if (g.code !== undefined) encLines.push(`dup ${g.code} /${g.name} put`)
  }

  const clearPart = Buffer.from(
    [
      `%!PS-AdobeFont-1.0: ${fontName} 001.000`,
      '11 dict begin',
      '/FontInfo 4 dict dup begin',
      `/FullName (${fontName}) readonly def`,
      `/FamilyName (${fontName}) readonly def`,
      '/Weight (Regular) readonly def',
      '/ItalicAngle 0 def',
      'end readonly def',
      `/FontName /${fontName} def`,
      '/Encoding 256 array',
      '0 1 255 {1 index exch /.notdef put} for',
      ...encLines,
      'readonly def',
      '/PaintType 0 def',
      '/FontType 1 def',
      '/FontMatrix [0.001 0 0 0.001 0 0] readonly def',
      '/FontBBox {0 -200 800 800} readonly def',
      'currentdict end',
      'currentfile eexec\n',
    ].join('\n'),
    'latin1',
  )

  const privChunks = [
    Buffer.from(
      [
        'dup /Private 8 dict dup begin',
        '/RD {string currentfile exch readstring pop} executeonly def',
        '/ND {noaccess def} executeonly def',
        '/NP {noaccess put} executeonly def',
        '/BlueValues [] def',
        '/MinFeature {16 16} def',
        '/password 5839 def',
        '/lenIV 4 def',
        `2 index /CharStrings ${allGlyphs.length} dict dup begin`,
        '',
      ].join('\n'),
      'latin1',
    ),
  ]

  for (const g of allGlyphs) {
    const cs = makeCharString(g.width, g.empty)
    privChunks.push(
      Buffer.from(`/${g.name} ${cs.length} RD `, 'latin1'),
      cs,
      Buffer.from(' ND\n', 'latin1'),
    )
  }

  privChunks.push(
    Buffer.from(
      [
        'end',
        'end',
        'readonly put',
        'noaccess put',
        'dup /FontName get exch definefont pop',
        'mark currentfile closefile\n',
      ].join('\n'),
      'latin1',
    ),
  )

  const encryptedPart = type1Encrypt(Buffer.concat(privChunks), 55665, 4)
  const trailerZeros = ('0'.repeat(64) + '\n').repeat(8) + 'cleartomark\n'
  const trailerPart = Buffer.from(trailerZeros, 'latin1')

  return {
    bytes: Buffer.concat([clearPart, encryptedPart, trailerPart]),
    length1: clearPart.length,
    length2: encryptedPart.length,
    length3: trailerPart.length,
    fontName,
  }
}
