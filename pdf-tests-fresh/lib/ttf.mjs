import { readFileSync } from 'node:fs';

/**
 * Minimal zero-dependency TrueType (.ttf) parser for PDF Type0 / CIDFontType2 embedding.
 */
export function loadTrueTypeFont(filePath, psName) {
  const buf = readFileSync(filePath);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  const numTables = view.getUint16(4, false);
  const tables = new Map();
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    const tag = buf.subarray(off, off + 4).toString('ascii');
    const offset = view.getUint32(off + 8, false);
    const length = view.getUint32(off + 12, false);
    tables.set(tag, { offset, length });
  }

  const req = (tag) => {
    const t = tables.get(tag);
    if (!t) throw new Error(`Missing TrueType table: ${tag}`);
    return t;
  };

  // head
  const head = req('head');
  const unitsPerEm = view.getUint16(head.offset + 18, false);
  const xMin = view.getInt16(head.offset + 36, false);
  const yMin = view.getInt16(head.offset + 38, false);
  const xMax = view.getInt16(head.offset + 40, false);
  const yMax = view.getInt16(head.offset + 42, false);

  // hhea
  const hhea = req('hhea');
  const ascent = view.getInt16(hhea.offset + 4, false);
  const descent = view.getInt16(hhea.offset + 6, false);
  const numHMetrics = view.getUint16(hhea.offset + 34, false);

  // maxp
  const maxp = req('maxp');
  const numGlyphs = view.getUint16(maxp.offset + 4, false);

  // OS/2 (optional capHeight)
  let capHeight = Math.round(ascent * 0.72);
  const os2 = tables.get('OS/2');
  if (os2 && os2.length >= 90) {
    const version = view.getUint16(os2.offset, false);
    if (version >= 2) {
      const ch = view.getInt16(os2.offset + 88, false);
      if (ch > 0) capHeight = ch;
    }
  }

  // hmtx
  const hmtx = req('hmtx');
  const widths = new Array(numGlyphs);
  let lastAdvance = 0;
  for (let g = 0; g < numGlyphs; g++) {
    if (g < numHMetrics) {
      lastAdvance = view.getUint16(hmtx.offset + g * 4, false);
    }
    widths[g] = Math.round((lastAdvance * 1000) / unitsPerEm);
  }

  // cmap format 4 (platform 3, encoding 1 or platform 0)
  const cmap = req('cmap');
  const numSubtables = view.getUint16(cmap.offset + 2, false);
  let fmt4Offset = -1;
  for (let i = 0; i < numSubtables; i++) {
    const rec = cmap.offset + 4 + i * 8;
    const pid = view.getUint16(rec, false);
    const eid = view.getUint16(rec + 2, false);
    const subOff = view.getUint32(rec + 4, false);
    const fmt = view.getUint16(cmap.offset + subOff, false);
    if (fmt === 4 && ((pid === 3 && eid === 1) || pid === 0)) {
      fmt4Offset = cmap.offset + subOff;
      if (pid === 3 && eid === 1) break;
    }
  }
  if (fmt4Offset < 0) throw new Error(`No cmap format 4 table in ${filePath}`);

  const segCount = view.getUint16(fmt4Offset + 6, false) >> 1;
  const endCodesOff = fmt4Offset + 14;
  const startCodesOff = endCodesOff + segCount * 2 + 2;
  const idDeltaOff = startCodesOff + segCount * 2;
  const idRangeOff = idDeltaOff + segCount * 2;

  const unicodeToGid = new Map();
  const gidToUnicode = new Map();

  for (let s = 0; s < segCount; s++) {
    const endCode = view.getUint16(endCodesOff + s * 2, false);
    const startCode = view.getUint16(startCodesOff + s * 2, false);
    const idDelta = view.getInt16(idDeltaOff + s * 2, false);
    const idRangeOffset = view.getUint16(idRangeOff + s * 2, false);
    if (startCode === 0xffff) continue;

    for (let c = startCode; c <= endCode; c++) {
      let gid = 0;
      if (idRangeOffset === 0) {
        gid = (c + idDelta) & 0xffff;
      } else {
        const ptr = idRangeOff + s * 2 + idRangeOffset + (c - startCode) * 2;
        gid = view.getUint16(ptr, false);
        if (gid !== 0) gid = (gid + idDelta) & 0xffff;
      }
      if (gid !== 0) {
        unicodeToGid.set(c, gid);
        if (!gidToUnicode.has(gid)) gidToUnicode.set(gid, c);
      }
    }
  }

  const scale = (v) => Math.round((v * 1000) / unitsPerEm);

  return {
    psName,
    rawBytes: buf,
    unitsPerEm,
    numGlyphs,
    bbox: [scale(xMin), scale(yMin), scale(xMax), scale(yMax)],
    ascent: scale(ascent),
    descent: scale(descent),
    capHeight: scale(capHeight),
    widths,
    unicodeToGid,
    gidToUnicode,
    getGid(codePoint) {
      const g = unicodeToGid.get(codePoint);
      if (g === undefined) {
        throw new Error(
          `Character U+${codePoint.toString(16).toUpperCase().padStart(4, '0')} (${String.fromCodePoint(codePoint)}) not in font ${psName}`
        );
      }
      return g;
    },
    measureWidth(text, fontSize) {
      let total = 0;
      for (const ch of text) {
        const g = this.getGid(ch.codePointAt(0));
        total += widths[g];
      }
      return (total * fontSize) / 1000;
    },
    encodeHex(text, usedGids) {
      let out = '<';
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        const g = this.getGid(cp);
        if (usedGids) usedGids.set(g, cp);
        out += g.toString(16).toUpperCase().padStart(4, '0');
      }
      return out + '>';
    },
  };
}
