// Pure-JS TrueType font parser for PDF Type 0 (CIDFontType2) and simple TrueType embedding.
// Zero dependencies. Deterministic output.

import fs from 'node:fs';

function u16(buf, off) { return buf.readUInt16BE(off); }
function i16(buf, off) { return buf.readInt16BE(off); }
function u32(buf, off) { return buf.readUInt32BE(off); }
function i32(buf, off) { return buf.readInt32BE(off); }

// Standard WinAnsiEncoding map for code points > 127 (ISO 32000-1 Annex D)
const WINANSI_EXTRA = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
  [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
  [0x017E, 0x9E], [0x0178, 0x9F],
]);

export function unicodeToWinAnsi(cp) {
  if (cp >= 0x20 && cp <= 0x7E) return cp;
  if (cp >= 0xA0 && cp <= 0xFF) return cp;
  return WINANSI_EXTRA.get(cp) ?? null;
}

export function winAnsiToUnicode(code) {
  if (code >= 0x20 && code <= 0x7E) return code;
  if (code >= 0xA0 && code <= 0xFF) return code;
  for (const [u, w] of WINANSI_EXTRA.entries()) {
    if (w === code) return u;
  }
  return null;
}

export class TrueTypeFont {
  constructor(filePath, psNameOverride = null) {
    this.filePath = filePath;
    this.buffer = fs.readFileSync(filePath);
    this.tables = this._parseTableDirectory();
    this._parseHead();
    this._parseHhea();
    this._parseMaxp();
    this._parseHmtx();
    this._parseOS2();
    this._parsePost();
    this._parseName();
    this._parseCmap();
    if (psNameOverride) this.psName = psNameOverride;
  }

  _parseTableDirectory() {
    const buf = this.buffer;
    const numTables = u16(buf, 4);
    const tables = {};
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      const tag = buf.toString('ascii', off, off + 4);
      tables[tag] = {
        offset: u32(buf, off + 8),
        length: u32(buf, off + 12),
      };
    }
    return tables;
  }

  _parseHead() {
    const t = this.tables.head;
    const buf = this.buffer;
    this.unitsPerEm = u16(buf, t.offset + 18);
    this.xMin = i16(buf, t.offset + 36);
    this.yMin = i16(buf, t.offset + 38);
    this.xMax = i16(buf, t.offset + 40);
    this.yMax = i16(buf, t.offset + 42);
  }

  _parseHhea() {
    const t = this.tables.hhea;
    const buf = this.buffer;
    this.ascent = i16(buf, t.offset + 4);
    this.descent = i16(buf, t.offset + 6);
    this.numberOfHMetrics = u16(buf, t.offset + 34);
  }

  _parseMaxp() {
    const t = this.tables.maxp;
    this.numGlyphs = u16(this.buffer, t.offset + 4);
  }

  _parseHmtx() {
    const t = this.tables.hmtx;
    const buf = this.buffer;
    this.advanceWidths = new Uint16Array(this.numGlyphs);
    let lastAdv = 0;
    for (let i = 0; i < this.numberOfHMetrics; i++) {
      lastAdv = u16(buf, t.offset + i * 4);
      this.advanceWidths[i] = lastAdv;
    }
    for (let i = this.numberOfHMetrics; i < this.numGlyphs; i++) {
      this.advanceWidths[i] = lastAdv;
    }
  }

  _parseOS2() {
    const t = this.tables['OS/2'];
    if (!t) {
      this.capHeight = Math.round(this.ascent * 0.72);
      this.weightClass = 400;
      this.isItalic = false;
      return;
    }
    const buf = this.buffer;
    const version = u16(buf, t.offset);
    this.weightClass = u16(buf, t.offset + 4);
    const fsSelection = u16(buf, t.offset + 62);
    this.isItalic = (fsSelection & 1) !== 0;
    if (version >= 2 && t.length >= 90) {
      this.capHeight = i16(buf, t.offset + 88);
    } else {
      this.capHeight = Math.round(this.ascent * 0.72);
    }
  }

  _parsePost() {
    const t = this.tables.post;
    if (!t) {
      this.italicAngle = 0;
      this.isFixedPitch = false;
      return;
    }
    const buf = this.buffer;
    this.italicAngle = Math.round(i32(buf, t.offset + 4) / 65536);
    this.isFixedPitch = u32(buf, t.offset + 12) !== 0;
  }

  _parseName() {
    const t = this.tables.name;
    this.psName = 'EmbeddedFont';
    if (!t) return;
    const buf = this.buffer;
    const count = u16(buf, t.offset + 2);
    const stringOffset = t.offset + u16(buf, t.offset + 4);
    for (let i = 0; i < count; i++) {
      const rec = t.offset + 6 + i * 12;
      const platformID = u16(buf, rec);
      const nameID = u16(buf, rec + 6);
      const length = u16(buf, rec + 8);
      const off = stringOffset + u16(buf, rec + 10);
      if (nameID === 6) {
        if (platformID === 3) {
          let s = '';
          for (let j = 0; j < length; j += 2) {
            s += String.fromCharCode(u16(buf, off + j));
          }
          this.psName = s.replace(/[^A-Za-z0-9_-]/g, '');
          return;
        } else if (platformID === 1) {
          this.psName = buf.toString('ascii', off, off + length).replace(/[^A-Za-z0-9_-]/g, '');
        }
      }
    }
  }

  _parseCmap() {
    const t = this.tables.cmap;
    const buf = this.buffer;
    const numSubtables = u16(buf, t.offset + 2);
    let fmt4Off = null;
    let fmt12Off = null;
    for (let i = 0; i < numSubtables; i++) {
      const rec = t.offset + 4 + i * 8;
      const platformID = u16(buf, rec);
      const encodingID = u16(buf, rec + 2);
      const subOff = t.offset + u32(buf, rec + 4);
      const fmt = u16(buf, subOff);
      if (platformID === 3 && encodingID === 10 && fmt === 12) fmt12Off = subOff;
      if ((platformID === 3 && encodingID === 1 && fmt === 4) || (platformID === 0 && fmt === 4 && fmt4Off === null)) {
        fmt4Off = subOff;
      }
    }
    this.unicodeToGid = new Map();
    if (fmt4Off !== null) {
      const segCount = u16(buf, fmt4Off + 6) / 2;
      const endCodeBase = fmt4Off + 14;
      const startCodeBase = endCodeBase + segCount * 2 + 2;
      const idDeltaBase = startCodeBase + segCount * 2;
      const idRangeOffsetBase = idDeltaBase + segCount * 2;
      for (let i = 0; i < segCount; i++) {
        const endCode = u16(buf, endCodeBase + i * 2);
        const startCode = u16(buf, startCodeBase + i * 2);
        const idDelta = i16(buf, idDeltaBase + i * 2);
        const idRangeOffset = u16(buf, idRangeOffsetBase + i * 2);
        if (startCode === 0xFFFF && endCode === 0xFFFF) break;
        for (let cp = startCode; cp <= endCode; cp++) {
          let gid;
          if (idRangeOffset === 0) {
            gid = (cp + idDelta) & 0xFFFF;
          } else {
            const addr = idRangeOffsetBase + i * 2 + idRangeOffset + (cp - startCode) * 2;
            const val = u16(buf, addr);
            gid = val === 0 ? 0 : (val + idDelta) & 0xFFFF;
          }
          if (gid !== 0) this.unicodeToGid.set(cp, gid);
        }
      }
    }
    if (fmt12Off !== null) {
      const numGroups = u32(buf, fmt12Off + 12);
      for (let i = 0; i < numGroups; i++) {
        const g = fmt12Off + 16 + i * 12;
        const startChar = u32(buf, g);
        const endChar = u32(buf, g + 4);
        const startGid = u32(buf, g + 8);
        for (let cp = startChar; cp <= endChar && cp <= 0x10FFFF; cp++) {
          this.unicodeToGid.set(cp, startGid + (cp - startChar));
        }
      }
    }
  }

  gidFor(cp) {
    return this.unicodeToGid.get(cp) ?? 0;
  }

  scale(v) {
    return Math.round((v * 1000) / this.unitsPerEm);
  }

  glyphWidth(gid) {
    if (gid < 0 || gid >= this.numGlyphs) return this.scale(this.advanceWidths[0] || 500);
    return this.scale(this.advanceWidths[gid]);
  }

  measureText(text, fontSize) {
    let total = 0;
    for (const ch of text) {
      const gid = this.gidFor(ch.codePointAt(0));
      total += this.glyphWidth(gid);
    }
    return (total * fontSize) / 1000;
  }

  // Encode text as hex string of 2-byte big-endian GIDs for Identity-H Type 0 font,
  // recording used GID -> Unicode mappings in usedMap.
  encodeIdentityH(text, usedMap) {
    let hex = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = this.gidFor(cp);
      if (!usedMap.has(gid)) usedMap.set(gid, cp);
      hex += gid.toString(16).toUpperCase().padStart(4, '0');
    }
    return `<${hex}>`;
  }

  // Encode text as hex string of 1-byte WinAnsi codes for simple TrueType font.
  encodeWinAnsi(text) {
    let hex = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const code = unicodeToWinAnsi(cp);
      const b = code !== null ? code : 0x3F; // '?'
      hex += b.toString(16).toUpperCase().padStart(2, '0');
    }
    return `<${hex}>`;
  }

  // Build PDF /W array for all used GIDs (plus GID 0 for safety)
  buildWArray(usedMap, overrides = null) {
    const gids = Array.from(new Set([0, ...usedMap.keys()])).sort((a, b) => a - b);
    const parts = [];
    let i = 0;
    while (i < gids.length) {
      const start = gids[i];
      const run = [];
      let cur = start;
      while (i < gids.length && gids[i] === cur) {
        const w = overrides && overrides.has(cur) ? overrides.get(cur) : this.glyphWidth(cur);
        run.push(w);
        cur++;
        i++;
      }
      parts.push(`${start} [${run.join(' ')}]`);
    }
    return `[${parts.join(' ')}]`;
  }

  // Build simple TrueType /Widths array for codes 32..255
  buildWinAnsiWidths(overrides = null) {
    const widths = [];
    for (let code = 32; code <= 255; code++) {
      if (overrides && overrides.has(code)) {
        widths.push(overrides.get(code));
      } else {
        const cp = winAnsiToUnicode(code);
        const gid = cp !== null ? this.gidFor(cp) : 0;
        widths.push(this.glyphWidth(gid));
      }
    }
    return `[${widths.join(' ')}]`;
  }

  // Build /ToUnicode CMap stream text for Identity-H Type 0 font
  buildToUnicodeCMap(usedMap) {
    const entries = Array.from(usedMap.entries())
      .filter(([gid]) => gid !== 0)
      .sort((a, b) => a[0] - b[0]);
    const chunks = [];
    for (let i = 0; i < entries.length; i += 100) {
      const slice = entries.slice(i, i + 100);
      const lines = slice.map(([gid, cp]) => {
        const src = gid.toString(16).toUpperCase().padStart(4, '0');
        let dst;
        if (cp <= 0xFFFF) {
          dst = cp.toString(16).toUpperCase().padStart(4, '0');
        } else {
          const v = cp - 0x10000;
          const hi = 0xD800 + (v >> 10);
          const lo = 0xDC00 + (v & 0x3FF);
          dst = hi.toString(16).toUpperCase().padStart(4, '0') + lo.toString(16).toUpperCase().padStart(4, '0');
        }
        return `<${src}> <${dst}>`;
      });
      chunks.push(`${slice.length} beginbfchar\n${lines.join('\n')}\nendbfchar`);
    }
    return [
      '/CIDInit /ProcSet findresource begin',
      '12 dict begin',
      'begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /Adobe-Identity-UCS def',
      '/CMapType 2 def',
      '1 begincodespacerange',
      '<0000> <FFFF>',
      'endcodespacerange',
      chunks.join('\n'),
      'endcmap',
      'CMapName currentdict /CMap defineresource pop',
      'end',
      'end',
    ].join('\n');
  }

  get descriptorMetrics() {
    const flags = 32 | (this.isItalic ? 64 : 0) | (this.isFixedPitch ? 1 : 0);
    const stemV = this.weightClass >= 600 ? 120 : 80;
    return {
      flags,
      stemV,
      italicAngle: this.italicAngle,
      ascent: this.scale(this.ascent),
      descent: this.scale(this.descent),
      capHeight: this.scale(this.capHeight),
      bbox: [this.scale(this.xMin), this.scale(this.yMin), this.scale(this.xMax), this.scale(this.yMax)],
    };
  }
}

const fontCache = new Map();
export function loadFont(filePath, psNameOverride = null) {
  const key = `${filePath}::${psNameOverride || ''}`;
  if (!fontCache.has(key)) {
    fontCache.set(key, new TrueTypeFont(filePath, psNameOverride));
  }
  return fontCache.get(key);
}
