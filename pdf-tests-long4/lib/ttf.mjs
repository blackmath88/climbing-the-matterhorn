import fs from 'node:fs';

/**
 * Minimal pure-JS TrueType font parser for PDF Type 0 (CIDFontType2) embedding.
 * Supports Unicode BMP (cmap format 4) and full Unicode (cmap format 12).
 * Zero external dependencies; deterministic output.
 */
export class TrueTypeFont {
  constructor(filePath, psName) {
    this.filePath = filePath;
    this.data = fs.readFileSync(filePath);
    this.psName = psName;
    this.tables = this._parseTableDirectory();
    this._parseHead();
    this._parseMaxp();
    this._parseHhea();
    this._parseHmtx();
    this._parseOS2();
    this._parsePost();
    this._parseCmap();
  }

  _u16(off) {
    return this.data.readUInt16BE(off);
  }
  _i16(off) {
    return this.data.readInt16BE(off);
  }
  _u32(off) {
    return this.data.readUInt32BE(off);
  }

  _parseTableDirectory() {
    const numTables = this._u16(4);
    const tables = {};
    for (let i = 0; i < numTables; i++) {
      const base = 12 + i * 16;
      const tag = this.data.toString('ascii', base, base + 4);
      tables[tag] = {
        offset: this._u32(base + 8),
        length: this._u32(base + 12),
      };
    }
    return tables;
  }

  _parseHead() {
    const off = this.tables.head.offset;
    this.unitsPerEm = this._u16(off + 18);
    this.xMin = this._i16(off + 36);
    this.yMin = this._i16(off + 38);
    this.xMax = this._i16(off + 40);
    this.yMax = this._i16(off + 42);
  }

  _parseMaxp() {
    const off = this.tables.maxp.offset;
    this.numGlyphs = this._u16(off + 4);
  }

  _parseHhea() {
    const off = this.tables.hhea.offset;
    this.ascent = this._i16(off + 4);
    this.descent = this._i16(off + 6);
    this.numberOfHMetrics = this._u16(off + 34);
  }

  _parseHmtx() {
    const off = this.tables.hmtx.offset;
    this.advanceWidths = new Uint16Array(this.numGlyphs);
    let lastAdv = 0;
    for (let i = 0; i < this.numberOfHMetrics; i++) {
      lastAdv = this._u16(off + i * 4);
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
      return;
    }
    const off = t.offset;
    const version = this._u16(off);
    this.weightClass = this._u16(off + 4);
    if (version >= 2 && t.length >= 90) {
      this.capHeight = this._i16(off + 88);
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
    const off = t.offset;
    const fixed = this.data.readInt32BE(off + 4);
    this.italicAngle = Math.round((fixed / 65536) * 100) / 100;
    this.isFixedPitch = this._u32(off + 12) !== 0;
  }

  _parseCmap() {
    const cmapOff = this.tables.cmap.offset;
    const numSubtables = this._u16(cmapOff + 2);
    let fmt12Off = -1;
    let fmt4Off = -1;
    for (let i = 0; i < numSubtables; i++) {
      const rec = cmapOff + 4 + i * 8;
      const platformID = this._u16(rec);
      const encodingID = this._u16(rec + 2);
      const subOff = cmapOff + this._u32(rec + 4);
      const fmt = this._u16(subOff);
      if (fmt === 12 && (platformID === 3 || platformID === 0)) {
        fmt12Off = subOff;
      } else if (fmt === 4 && ((platformID === 3 && encodingID === 1) || platformID === 0)) {
        fmt4Off = subOff;
      }
    }
    this.unicodeToGid = new Map();
    if (fmt4Off !== -1) {
      this._parseCmapFormat4(fmt4Off);
    }
    if (fmt12Off !== -1) {
      this._parseCmapFormat12(fmt12Off);
    }
  }

  _parseCmapFormat4(off) {
    const segCountX2 = this._u16(off + 6);
    const segCount = segCountX2 / 2;
    const endCodeOff = off + 14;
    const startCodeOff = endCodeOff + segCountX2 + 2;
    const idDeltaOff = startCodeOff + segCountX2;
    const idRangeOffsetOff = idDeltaOff + segCountX2;

    for (let i = 0; i < segCount; i++) {
      const endCode = this._u16(endCodeOff + i * 2);
      const startCode = this._u16(startCodeOff + i * 2);
      const idDelta = this._i16(idDeltaOff + i * 2);
      const idRangeOffset = this._u16(idRangeOffsetOff + i * 2);
      if (startCode === 0xffff && endCode === 0xffff) break;
      for (let cp = startCode; cp <= endCode; cp++) {
        let gid;
        if (idRangeOffset === 0) {
          gid = (cp + idDelta) & 0xffff;
        } else {
          const ptr = idRangeOffsetOff + i * 2 + idRangeOffset + (cp - startCode) * 2;
          gid = this._u16(ptr);
          if (gid !== 0) {
            gid = (gid + idDelta) & 0xffff;
          }
        }
        if (gid !== 0) {
          this.unicodeToGid.set(cp, gid);
        }
      }
    }
  }

  _parseCmapFormat12(off) {
    const numGroups = this._u32(off + 12);
    for (let i = 0; i < numGroups; i++) {
      const g = off + 16 + i * 12;
      const startChar = this._u32(g);
      const endChar = this._u32(g + 4);
      const startGid = this._u32(g + 8);
      for (let cp = startChar; cp <= endChar; cp++) {
        const gid = startGid + (cp - startChar);
        if (gid !== 0) {
          this.unicodeToGid.set(cp, gid);
        }
      }
    }
  }

  scale(v) {
    return Math.round((v * 1000) / this.unitsPerEm);
  }

  charToGid(cp) {
    const gid = this.unicodeToGid.get(cp);
    if (gid !== undefined) return gid;
    // Fallback to space if missing (should never happen for supported Latin/symbols)
    return this.unicodeToGid.get(0x20) || 1;
  }

  gidWidth1000(gid) {
    const raw = this.advanceWidths[gid] || 0;
    return Math.round((raw * 1000) / this.unitsPerEm);
  }

  measureText(text, fontSize) {
    let total1000 = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = this.charToGid(cp);
      total1000 += this.gidWidth1000(gid);
    }
    return (total1000 * fontSize) / 1000;
  }

  wrapText(text, fontSize, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (this.measureText(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  /**
   * Encode string to PDF hex string of 2-byte big-endian GIDs, recording used GID->Unicode pairs.
   */
  encodeHex(text, usedMap) {
    let hex = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = this.charToGid(cp);
      if (usedMap && !usedMap.has(gid)) {
        usedMap.set(gid, cp);
      }
      hex += gid.toString(16).padStart(4, '0').toUpperCase();
    }
    return `<${hex}>`;
  }

  /**
   * Build PDF /W array for the given set of used GIDs.
   */
  buildWArray(usedGids) {
    const sorted = Array.from(usedGids).sort((a, b) => a - b);
    if (sorted.length === 0) return '[]';
    const parts = [];
    let i = 0;
    while (i < sorted.length) {
      const start = sorted[i];
      const widths = [this.gidWidth1000(start)];
      while (i + 1 < sorted.length && sorted[i + 1] === sorted[i] + 1 && widths.length < 64) {
        i++;
        widths.push(this.gidWidth1000(sorted[i]));
      }
      parts.push(`${start} [${widths.join(' ')}]`);
      i++;
    }
    return `[${parts.join(' ')}]`;
  }

  /**
   * Build ToUnicode CMap stream.
   * Optional overrideMap: Map<gid, hexString> for controlled flaw injection (e.g. 31-028, 31-029).
   */
  buildToUnicodeCMap(usedMap, overrideMap = null) {
    const entries = Array.from(usedMap.entries()).sort((a, b) => a[0] - b[0]);
    const chunks = [];
    for (let i = 0; i < entries.length; i += 100) {
      const slice = entries.slice(i, i + 100);
      const lines = slice.map(([gid, cp]) => {
        const gidHex = gid.toString(16).padStart(4, '0').toUpperCase();
        let uniHex;
        if (overrideMap && overrideMap.has(gid)) {
          uniHex = overrideMap.get(gid);
        } else if (cp <= 0xffff) {
          uniHex = cp.toString(16).padStart(4, '0').toUpperCase();
        } else {
          // UTF-16BE surrogate pair
          const v = cp - 0x10000;
          const hi = 0xd800 + (v >> 10);
          const lo = 0xdc00 + (v & 0x3ff);
          uniHex =
            hi.toString(16).padStart(4, '0').toUpperCase() +
            lo.toString(16).padStart(4, '0').toUpperCase();
        }
        return `<${gidHex}> <${uniHex}>`;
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

  getFlags() {
    // Non-symbolic (bit 6 = 32), FixedPitch (bit 1 = 1), Italic (bit 7 = 64)
    let flags = 32;
    if (this.isFixedPitch) flags |= 1;
    if (this.italicAngle !== 0) flags |= 64;
    return flags;
  }

  getFontBBox() {
    return [
      this.scale(this.xMin),
      this.scale(this.yMin),
      this.scale(this.xMax),
      this.scale(this.yMax),
    ];
  }
}

const fontCache = new Map();

export function loadFont(fontsDir, filename, psName) {
  const fullPath = `${fontsDir}/${filename}`;
  if (!fontCache.has(fullPath)) {
    fontCache.set(fullPath, new TrueTypeFont(fullPath, psName));
  }
  return fontCache.get(fullPath);
}
