import fs from 'node:fs';
import zlib from 'node:zlib';

/**
 * Minimal deterministic TrueType (.ttf) parser for PDF/UA-1 embedding.
 * Supports Type 0 (Identity-H + CIDFontType2 + ToUnicode) and simple WinAnsi TrueType fonts.
 */
export class TrueTypeFont {
  constructor(filePath, alias) {
    this.filePath = filePath;
    this.alias = alias;
    this.data = fs.readFileSync(filePath);
    this.view = new DataView(this.data.buffer, this.data.byteOffset, this.data.byteLength);
    this.tables = this.#parseTableDirectory();
    this.head = this.#parseHead();
    this.hhea = this.#parseHhea();
    this.maxp = this.#parseMaxp();
    this.os2 = this.#parseOS2();
    this.post = this.#parsePost();
    this.postScriptName = this.#parsePostScriptName() || alias;
    this.hmtx = this.#parseHmtx();
    this.cmap = this.#parseCmap();
    this.compressedData = zlib.deflateSync(this.data, { level: 9 });
  }

  #parseTableDirectory() {
    const numTables = this.view.getUint16(4, false);
    const tables = new Map();
    for (let i = 0; i < numTables; i++) {
      const base = 12 + i * 16;
      const tag = String.fromCharCode(
        this.data[base],
        this.data[base + 1],
        this.data[base + 2],
        this.data[base + 3]
      );
      const offset = this.view.getUint32(base + 8, false);
      const length = this.view.getUint32(base + 12, false);
      tables.set(tag, { offset, length });
    }
    return tables;
  }

  #parseHead() {
    const t = this.tables.get('head');
    const o = t.offset;
    return {
      unitsPerEm: this.view.getUint16(o + 18, false),
      xMin: this.view.getInt16(o + 36, false),
      yMin: this.view.getInt16(o + 38, false),
      xMax: this.view.getInt16(o + 40, false),
      yMax: this.view.getInt16(o + 42, false),
    };
  }

  #parseHhea() {
    const t = this.tables.get('hhea');
    const o = t.offset;
    return {
      ascent: this.view.getInt16(o + 4, false),
      descent: this.view.getInt16(o + 6, false),
      lineGap: this.view.getInt16(o + 8, false),
      numberOfHMetrics: this.view.getUint16(o + 34, false),
    };
  }

  #parseMaxp() {
    const t = this.tables.get('maxp');
    const o = t.offset;
    return {
      numGlyphs: this.view.getUint16(o + 4, false),
    };
  }

  #parseOS2() {
    const t = this.tables.get('OS/2');
    if (!t) return { sTypoAscender: this.hhea.ascent, sTypoDescender: this.hhea.descent, sCapHeight: Math.round(this.hhea.ascent * 0.7), fsType: 0 };
    const o = t.offset;
    const version = this.view.getUint16(o, false);
    const fsType = this.view.getUint16(o + 8, false);
    const sTypoAscender = this.view.getInt16(o + 68, false);
    const sTypoDescender = this.view.getInt16(o + 70, false);
    const sCapHeight = version >= 2 && t.length >= 90 ? this.view.getInt16(o + 88, false) : Math.round(sTypoAscender * 0.72);
    return { version, fsType, sTypoAscender, sTypoDescender, sCapHeight };
  }

  #parsePost() {
    const t = this.tables.get('post');
    if (!t) return { italicAngle: 0, isFixedPitch: 0 };
    const o = t.offset;
    const italicAngle = this.view.getInt32(o + 4, false) / 65536;
    const isFixedPitch = this.view.getUint32(o + 12, false);
    return { italicAngle, isFixedPitch };
  }

  #parsePostScriptName() {
    const t = this.tables.get('name');
    if (!t) return null;
    const o = t.offset;
    const count = this.view.getUint16(o + 2, false);
    const stringOffset = o + this.view.getUint16(o + 4, false);
    let fallback = null;
    for (let i = 0; i < count; i++) {
      const rec = o + 6 + i * 12;
      const platformID = this.view.getUint16(rec, false);
      const encodingID = this.view.getUint16(rec + 2, false);
      const nameID = this.view.getUint16(rec + 6, false);
      const length = this.view.getUint16(rec + 8, false);
      const offset = this.view.getUint16(rec + 10, false);
      if (nameID !== 6) continue;
      const start = stringOffset + offset;
      if (platformID === 3 && encodingID === 1) {
        let s = '';
        for (let j = 0; j < length; j += 2) {
          s += String.fromCharCode(this.view.getUint16(start + j, false));
        }
        return s.replace(/[^A-Za-z0-9\-_]/g, '');
      }
      if (platformID === 1 && encodingID === 0) {
        let s = '';
        for (let j = 0; j < length; j++) {
          s += String.fromCharCode(this.data[start + j]);
        }
        fallback = s.replace(/[^A-Za-z0-9\-_]/g, '');
      }
    }
    return fallback;
  }

  #parseHmtx() {
    const t = this.tables.get('hmtx');
    const o = t.offset;
    const numHMetrics = this.hhea.numberOfHMetrics;
    const numGlyphs = this.maxp.numGlyphs;
    const widths = new Uint16Array(numGlyphs);
    let lastWidth = 0;
    for (let i = 0; i < numHMetrics; i++) {
      lastWidth = this.view.getUint16(o + i * 4, false);
      widths[i] = lastWidth;
    }
    for (let i = numHMetrics; i < numGlyphs; i++) {
      widths[i] = lastWidth;
    }
    return widths;
  }

  #parseCmap() {
    const t = this.tables.get('cmap');
    const o = t.offset;
    const numTables = this.view.getUint16(o + 2, false);
    let fmt12Offset = -1;
    let fmt4Offset = -1;
    for (let i = 0; i < numTables; i++) {
      const rec = o + 4 + i * 8;
      const platformID = this.view.getUint16(rec, false);
      const encodingID = this.view.getUint16(rec + 2, false);
      const subOffset = o + this.view.getUint32(rec + 4, false);
      const format = this.view.getUint16(subOffset, false);
      if (format === 12 && (platformID === 3 && encodingID === 10 || platformID === 0)) {
        fmt12Offset = subOffset;
      } else if (format === 4 && (platformID === 3 && encodingID === 1 || platformID === 0)) {
        if (fmt4Offset < 0 || platformID === 3) fmt4Offset = subOffset;
      }
    }
    const map = new Map();
    if (fmt4Offset >= 0) {
      const segCount = this.view.getUint16(fmt4Offset + 6, false) >> 1;
      const endCodeBase = fmt4Offset + 14;
      const startCodeBase = endCodeBase + segCount * 2 + 2;
      const idDeltaBase = startCodeBase + segCount * 2;
      const idRangeOffsetBase = idDeltaBase + segCount * 2;
      for (let i = 0; i < segCount; i++) {
        const endCode = this.view.getUint16(endCodeBase + i * 2, false);
        const startCode = this.view.getUint16(startCodeBase + i * 2, false);
        const idDelta = this.view.getInt16(idDeltaBase + i * 2, false);
        const idRangeOffset = this.view.getUint16(idRangeOffsetBase + i * 2, false);
        if (startCode === 0xffff && endCode === 0xffff) continue;
        for (let cp = startCode; cp <= endCode; cp++) {
          let gid = 0;
          if (idRangeOffset === 0) {
            gid = (cp + idDelta) & 0xffff;
          } else {
            const addr = idRangeOffsetBase + i * 2 + idRangeOffset + (cp - startCode) * 2;
            const raw = this.view.getUint16(addr, false);
            gid = raw === 0 ? 0 : (raw + idDelta) & 0xffff;
          }
          if (gid !== 0) map.set(cp, gid);
        }
      }
    }
    if (fmt12Offset >= 0) {
      const numGroups = this.view.getUint32(fmt12Offset + 12, false);
      for (let i = 0; i < numGroups; i++) {
        const g = fmt12Offset + 16 + i * 12;
        const startChar = this.view.getUint32(g, false);
        const endChar = this.view.getUint32(g + 4, false);
        const startGid = this.view.getUint32(g + 8, false);
        for (let cp = startChar; cp <= endChar; cp++) {
          map.set(cp, startGid + (cp - startChar));
        }
      }
    }
    return map;
  }

  scale(val) {
    return Math.round((val * 1000) / this.head.unitsPerEm);
  }

  gidForCodePoint(cp) {
    const gid = this.cmap.get(cp);
    if (gid !== undefined) return gid;
    return this.cmap.get(0x20) ?? 0;
  }

  glyphWidth1000(gid) {
    const raw = gid < this.hmtx.length ? this.hmtx[gid] : this.hmtx[0];
    return Math.round((raw * 1000) / this.head.unitsPerEm);
  }

  measureText(text, fontSize) {
    let total = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = this.gidForCodePoint(cp);
      total += this.glyphWidth1000(gid);
    }
    return (total * fontSize) / 1000;
  }

  getFlags() {
    let flags = 32; // Nonsymbolic
    if (this.post.isFixedPitch) flags |= 1;
    if (this.post.italicAngle !== 0) flags |= 64;
    if (this.postScriptName.toLowerCase().includes('serif')) flags |= 2;
    return flags;
  }

  getBBox() {
    return [
      this.scale(this.head.xMin),
      this.scale(this.head.yMin),
      this.scale(this.head.xMax),
      this.scale(this.head.yMax),
    ];
  }
}

/**
 * Standard WinAnsiEncoding byte -> Unicode code point table (128..255).
 */
const WINANSI_HIGH = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026,
  0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160,
  0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014,
  0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153,
  0x9e: 0x017e, 0x9f: 0x0178,
};

export const UNICODE_TO_WINANSI = new Map();
for (let b = 0x20; b <= 0x7e; b++) UNICODE_TO_WINANSI.set(b, b);
for (let b = 0xa0; b <= 0xff; b++) UNICODE_TO_WINANSI.set(b, b);
for (const [bStr, cp] of Object.entries(WINANSI_HIGH)) {
  UNICODE_TO_WINANSI.set(cp, Number(bStr));
}

export function canEncodeWinAnsi(text) {
  for (const ch of text) {
    if (!UNICODE_TO_WINANSI.has(ch.codePointAt(0))) return false;
  }
  return true;
}

export function winAnsiCodePoint(byteVal) {
  if (byteVal >= 0x20 && byteVal <= 0x7e) return byteVal;
  if (byteVal >= 0xa0 && byteVal <= 0xff) return byteVal;
  return WINANSI_HIGH[byteVal] ?? 0x20;
}

export function loadFontSet(fontsDir) {
  return {
    sans: new TrueTypeFont(`${fontsDir}/LiberationSans-Regular.ttf`, 'LiberationSans'),
    sansBold: new TrueTypeFont(`${fontsDir}/LiberationSans-Bold.ttf`, 'LiberationSans-Bold'),
    sansItalic: new TrueTypeFont(`${fontsDir}/LiberationSans-Italic.ttf`, 'LiberationSans-Italic'),
    serif: new TrueTypeFont(`${fontsDir}/LiberationSerif-Regular.ttf`, 'LiberationSerif'),
    serifBold: new TrueTypeFont(`${fontsDir}/LiberationSerif-Bold.ttf`, 'LiberationSerif-Bold'),
    serifItalic: new TrueTypeFont(`${fontsDir}/LiberationSerif-Italic.ttf`, 'LiberationSerif-Italic'),
    mono: new TrueTypeFont(`${fontsDir}/LiberationMono-Regular.ttf`, 'LiberationMono'),
    monoBold: new TrueTypeFont(`${fontsDir}/LiberationMono-Bold.ttf`, 'LiberationMono-Bold'),
  };
}
