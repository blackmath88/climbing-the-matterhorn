// Character maps: ToUnicode CMaps, WinAnsi/MacRoman/Standard, glyph names.

// Adobe glyph name → Unicode, common Latin and punctuation names.
export const GLYPH_NAMES = {
  space: 32, exclam: 33, quotedbl: 34, numbersign: 35, dollar: 36, percent: 37,
  ampersand: 38, quotesingle: 39, parenleft: 40, parenright: 41, asterisk: 42,
  plus: 43, comma: 44, hyphen: 45, period: 46, slash: 47, zero: 48, one: 49,
  two: 50, three: 51, four: 52, five: 53, six: 54, seven: 55, eight: 56, nine: 57,
  colon: 58, semicolon: 59, less: 60, equal: 61, greater: 62, question: 63,
  at: 64, bracketleft: 91, backslash: 92, bracketright: 93, asciicircum: 94,
  underscore: 95, grave: 96, braceleft: 123, bar: 124, braceright: 125,
  asciitilde: 126, exclamdown: 161, cent: 162, sterling: 163, currency: 164,
  yen: 165, brokenbar: 166, section: 167, dieresis: 168, copyright: 169,
  ordfeminine: 170, guillemotleft: 171, logicalnot: 172, registered: 174,
  macron: 175, degree: 176, plusminus: 177, twosuperior: 178, threesuperior: 179,
  acute: 180, mu: 181, paragraph: 182, periodcentered: 183, cedilla: 184,
  onesuperior: 185, ordmasculine: 186, guillemotright: 187, onequarter: 188,
  onehalf: 189, threequarters: 190, questiondown: 191, Agrave: 192, Aacute: 193,
  Acircumflex: 194, Atilde: 195, Adieresis: 196, Aring: 197, AE: 198, Ccedilla: 199,
  Egrave: 200, Eacute: 201, Ecircumflex: 202, Edieresis: 203, Igrave: 204,
  Iacute: 205, Icircumflex: 206, Idieresis: 207, Eth: 208, Ntilde: 209, Ograve: 210,
  Oacute: 211, Ocircumflex: 212, Otilde: 213, Odieresis: 214, multiply: 215,
  Oslash: 216, Ugrave: 217, Uacute: 218, Ucircumflex: 219, Udieresis: 220,
  Yacute: 221, Thorn: 222, germandbls: 223, agrave: 224, aacute: 225,
  acircumflex: 226, atilde: 227, adieresis: 228, aring: 229, ae: 230, ccedilla: 231,
  egrave: 232, eacute: 233, ecircumflex: 234, edieresis: 235, igrave: 236,
  iacute: 237, icircumflex: 238, idieresis: 239, eth: 240, ntilde: 241, ograve: 242,
  oacute: 243, ocircumflex: 244, otilde: 245, odieresis: 246, divide: 247,
  oslash: 248, ugrave: 249, uacute: 250, ucircumflex: 251, udieresis: 252,
  yacute: 253, thorn: 254, ydieresis: 255, quoteleft: 8216, quoteright: 8217,
  quotedblleft: 8220, quotedblright: 8221, quotesinglbase: 8218,
  quotedblbase: 8222, dagger: 8224, daggerdbl: 8225, bullet: 8226, ellipsis: 8230,
  perthousand: 8240, guilsinglleft: 8249, guilsinglright: 8250, fraction: 8260,
  Euro: 8364, minus: 8722, fl: 64258, fi: 64257, endash: 8211, emdash: 8212,
  trade: 8482, Lslash: 321, lslash: 322, Zcaron: 381, zcaron: 382, Scaron: 352,
  scaron: 353, Ydieresis: 376, ydieresis: 255, Ox: 0, trademark: 8482,
  dotlessi: 305, circlemultiply: 8855, radical: 8730, lessequal: 8804,
  greaterequal: 8805, notequal: 8800, infinity: 8734, Alpha: 913, alpha: 945,
  pi: 960, mu1: 181, afii61352: 8250, nonbreakingspace: 160,
}

// cp1252 (WinAnsiEncoding): bytes → unicode
const CP1252_EXTRAS = {
  128: 8364, 130: 8218, 131: 402, 132: 8222, 133: 8230, 134: 8224, 135: 8225,
  136: 710, 137: 8240, 138: 352, 139: 8249, 140: 338, 142: 381, 145: 8216,
  146: 8217, 147: 8220, 148: 8221, 149: 8226, 150: 8211, 151: 8212, 152: 732,
  153: 8482, 154: 353, 155: 8250, 156: 339, 158: 382, 159: 376,
}
export function winAnsiChar(code) {
  if (code in CP1252_EXTRAS) return CP1252_EXTRAS[code]
  if (code === 127) return 0
  return code // latin1
}

// MacRomanEncoding
const MACROMAN = {
  128: 196, 129: 197, 130: 199, 131: 201, 132: 209, 133: 214, 134: 220, 135: 225,
  136: 224, 137: 226, 138: 228, 139: 229, 140: 231, 141: 233, 142: 232, 143: 235,
  144: 237, 145: 236, 146: 244, 147: 251, 148: 258, 149: 250, 150: 249, 151: 311,
  152: 328, 153: 332, 154: 333, 155: 261, 156: 262, 157: 347, 158: 223, 159: 216,
  160: 8260, 161: 8225, 162: 8240, 163: 8226, 164: 8212, 165: 8211, 166: 198,
  167: 224, 168: 346, 169: 8216, 170: 8217, 171: 8220, 172: 8221, 173: 8226,
  174: 8230, 175: 8212, 176: 176, 177: 8482, 178: 249, 179: 250, 180: 96,
  181: 729, 182: 168, 183: 167, 184: 711, 185: 184, 186: 216, 187: 8216,
  188: 8217, 189: 8220, 190: 8221, 191: 8226, 192: 8212, 193: 8211, 194: 192,
  195: 195, 196: 227, 197: 248, 198: 243, 199: 238, 200: 206, 201: 239, 202: 233,
  203: 196, 204: 194, 205: 226, 206: 246, 207: 247, 208: 227, 209: 227, 210: 241,
  211: 223, 212: 245, 213: 232, 214: 212, 215: 228, 216: 243, 217: 237, 218: 222,
  219: 196, 220: 216, 221: 226, 222: 251, 223: 238,
}
export function macRomanChar(code) {
  if (code in MACROMAN) return MACROMAN[code]
  if (code >= 127 && code < 160) return 0
  return code
}

// StandardEncoding approximates as ASCII; most bytes in 32..126 match ASCII.
export function standardChar(code) {
  if (code >= 32 && code <= 126) return code
  // a few StandardEncoding specials below 32 and above 126
  if (code === 0) return 0
  return 0
}

// Parse a ToUnicode CMap text into Map(code → string).
export function parseToUnicode(text) {
  const map = new Map()
  const clean = text.replace(/[\r\n]+/g, ' ')
  let m
  const bfchar = /beginbfchar([\s\S]*?)endbfchar/g
  while ((m = bfchar.exec(clean))) {
    const body = m[1]
    const pairs = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>/g
    let pm
    while ((pm = pairs.exec(body))) {
      const src = parseInt(pm[1], 16)
      map.set(src, hexToUnicode(pm[2]))
    }
  }
  const bfrange = /beginbfrange([\s\S]*?)endbfrange/g
  while ((m = bfrange.exec(clean))) {
    const body = m[1]
    const lines = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<([0-9A-Fa-f]*)>|\[([^\]]*)\])/g
    let lm
    while ((lm = lines.exec(body))) {
      const lo = parseInt(lm[1], 16), hi = parseInt(lm[2], 16)
      if (hi - lo > 65535) continue
      if (lm[4] !== undefined) {
        const dst = hexToUnicode(lm[4])
        const dstCode = parseInt(lm[4], 16)
        for (let c = lo; c <= hi; c++) map.set(c, String.fromCodePoint(dstCode + (c - lo)))
      } else {
        const items = lm[5].match(/<([0-9A-Fa-f]*)>/g) ?? []
        for (let i = 0; i < items.length && lo + i <= hi; i++)
          map.set(lo + i, hexToUnicode(items[i].slice(1, -1)))
      }
    }
  }
  return map
}

function hexToUnicode(hex) {
  if (!hex) return ''
  const bytes = []
  for (let i = 0; i + 1 < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16))
  let out = ''
  for (let i = 0; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1])
  if (!out && bytes.length) out = String.fromCharCode(bytes[0])
  return out
}
