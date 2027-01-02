import fs from 'node:fs';
import path from 'node:path';

const fontCache = new Map();

export function loadFont(fontPath, postScriptName) {
  const abs = path.resolve(fontPath);
  if (fontCache.has(abs)) return fontCache.get(abs);
  const buf = fs.readFileSync(abs);
  const font = parseTTF(buf, postScriptName);
  fontCache.set(abs, font);
  return font;
}

function readU16(buf, off) { return buf.readUInt16BE(off); }
function readI16(buf, off) { return buf.readInt16BE(off); }
function readU32(buf, off) { return buf.readUInt32BE(off); }
function readI32(buf, off) { return buf.readInt32BE(off); }

function parseTTF(buf, postScriptName) {
  const numTables = readU16(buf, 4);
  const tables = new Map();
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    const tag = buf.toString('ascii', off, off + 4);
    const offset = readU32(buf, off + 8);
    const length = readU32(buf, off + 12);
    tables.set(tag, { offset, length });
  }

  const head = tables.get('head');
  const unitsPerEm = readU16(buf, head.offset + 18);
  const xMin = readI16(buf, head.offset + 36);
  const yMin = readI16(buf, head.offset + 38);
  const xMax = readI16(buf, head.offset + 40);
  const yMax = readI16(buf, head.offset + 42);

  const hhea = tables.get('hhea');
  const ascent = readI16(buf, hhea.offset + 4);
  const descent = readI16(buf, hhea.offset + 6);
  const numHMetrics = readU16(buf, hhea.offset + 34);

  const maxp = tables.get('maxp');
  const numGlyphs = readU16(buf, maxp.offset + 4);

  const hmtx = tables.get('hmtx');
  const widths = new Uint16Array(numGlyphs);
  let lastAdv = 0;
  for (let g = 0; g < numGlyphs; g++) {
    if (g < numHMetrics) {
      lastAdv = readU16(buf, hmtx.offset + g * 4);
    }
    widths[g] = lastAdv;
  }

  const post = tables.get('post');
  const italicAngle = post ? readI32(buf, post.offset + 4) / 65536 : 0;
  const isFixedPitch = post ? readU32(buf, post.offset + 12) !== 0 : false;

  const os2 = tables.get('OS/2');
  let capHeight = Math.round(ascent * 0.72);
  let weightClass = 400;
  if (os2) {
    const ver = readU16(buf, os2.offset);
    weightClass = readU16(buf, os2.offset + 4);
    if (ver >= 2 && os2.length >= 90) {
      const ch = readI16(buf, os2.offset + 88);
      if (ch > 0) capHeight = ch;
    }
  }

  const cmap = tables.get('cmap');
  const numSubtables = readU16(buf, cmap.offset + 2);
  let fmt4Off = -1;
  let fmt12Off = -1;
  for (let i = 0; i < numSubtables; i++) {
    const rec = cmap.offset + 4 + i * 8;
    const plat = readU16(buf, rec);
    const enc = readU16(buf, rec + 2);
    const subOff = cmap.offset + readU32(buf, rec + 4);
    const fmt = readU16(buf, subOff);
    if (fmt === 12 && (plat === 3 && enc === 10 || plat === 0)) {
      fmt12Off = subOff;
    } else if (fmt === 4 && (plat === 3 && enc === 1 || plat === 0)) {
      if (fmt4Off === -1 || plat === 3) fmt4Off = subOff;
    }
  }

  const cpToGid = new Map();
  if (fmt4Off !== -1) {
    const segCountX2 = readU16(buf, fmt4Off + 6);
    const segCount = segCountX2 / 2;
    const endCodeOff = fmt4Off + 14;
    const startCodeOff = endCodeOff + segCountX2 + 2;
    const idDeltaOff = startCodeOff + segCountX2;
    const idRangeOff = idDeltaOff + segCountX2;
    for (let s = 0; s < segCount; s++) {
      const endCode = readU16(buf, endCodeOff + s * 2);
      const startCode = readU16(buf, startCodeOff + s * 2);
      if (startCode === 0xFFFF && endCode === 0xFFFF) break;
      const idDelta = readI16(buf, idDeltaOff + s * 2);
      const rangeOffset = readU16(buf, idRangeOff + s * 2);
      for (let cp = startCode; cp <= endCode; cp++) {
        let gid;
        if (rangeOffset === 0) {
          gid = (cp + idDelta) & 0xFFFF;
        } else {
          const roPos = idRangeOff + s * 2 + rangeOffset + (cp - startCode) * 2;
          const g = readU16(buf, roPos);
          gid = g === 0 ? 0 : (g + idDelta) & 0xFFFF;
        }
        if (gid !== 0) cpToGid.set(cp, gid);
      }
    }
  }
  if (fmt12Off !== -1) {
    const numGroups = readU32(buf, fmt12Off + 12);
    for (let g = 0; g < numGroups; g++) {
      const off = fmt12Off + 16 + g * 12;
      const startCp = readU32(buf, off);
      const endCp = readU32(buf, off + 4);
      const startGid = readU32(buf, off + 8);
      for (let cp = startCp; cp <= endCp && cp <= 0x10FFFF; cp++) {
        const gid = startGid + (cp - startCp);
        if (gid !== 0 && gid < numGlyphs) cpToGid.set(cp, gid);
      }
    }
  }

  const scale = 1000 / unitsPerEm;
  const isBold = weightClass >= 600 || /Bold/i.test(postScriptName);
  const isItalic = italicAngle !== 0 || /Italic|Oblique/i.test(postScriptName);
  const isSerif = /Caladea|Serif/i.test(postScriptName);

  let flags = 32; // Non-symbolic
  if (isFixedPitch) flags |= 1;
  if (isSerif) flags |= 2;
  if (isItalic) flags |= 64;

  const stemV = isBold ? 120 : 80;

  return {
    name: postScriptName,
    buffer: buf,
    unitsPerEm,
    scale,
    bbox: [
      Math.round(xMin * scale),
      Math.round(yMin * scale),
      Math.round(xMax * scale),
      Math.round(yMax * scale),
    ],
    ascent: Math.round(ascent * scale),
    descent: Math.round(descent * scale),
    capHeight: Math.round(capHeight * scale),
    italicAngle: Math.round(italicAngle * 100) / 100,
    flags,
    stemV,
    widths,
    cpToGid,
    glyphForCodePoint(cp) {
      const g = cpToGid.get(cp);
      if (g !== undefined) return g;
      // Fallback to space if missing (never emit .notdef gid 0)
      return cpToGid.get(0x20) || 1;
    },
    glyphWidth1000(gid) {
      return Math.round((widths[gid] || 0) * scale);
    },
    measureText(text, fontSize) {
      let total = 0;
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        const gid = this.glyphForCodePoint(cp);
        total += (widths[gid] || 0) * scale;
      }
      return (total / 1000) * fontSize;
    },
    encodeHex(text, usedGlyphs) {
      let hex = '';
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        const gid = this.glyphForCodePoint(cp);
        if (usedGlyphs) usedGlyphs.set(gid, cp);
        hex += gid.toString(16).padStart(4, '0').toUpperCase();
      }
      return `<${hex}>`;
    },
  };
}

export function buildToUnicodeCMap(usedGlyphs) {
  const entries = [...usedGlyphs.entries()]
    .filter(([gid, cp]) => gid > 0 && cp > 0 && cp !== 0xFEFF && cp !== 0xFFFE)
    .sort((a, b) => a[0] - b[0]);

  const lines = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
  ];

  for (let i = 0; i < entries.length; i += 100) {
    const chunk = entries.slice(i, i + 100);
    lines.push(`${chunk.length} beginbfchar`);
    for (const [gid, cp] of chunk) {
      const gHex = gid.toString(16).padStart(4, '0').toUpperCase();
      let uHex;
      if (cp <= 0xFFFF) {
        uHex = cp.toString(16).padStart(4, '0').toUpperCase();
      } else {
        const v = cp - 0x10000;
        const hi = 0xD800 + (v >> 10);
        const lo = 0xDC00 + (v & 0x3FF);
        uHex = hi.toString(16).padStart(4, '0').toUpperCase() +
               lo.toString(16).padStart(4, '0').toUpperCase();
      }
      lines.push(`<${gHex}> <${uHex}>`);
    }
    lines.push('endbfchar');
  }

  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
  return lines.join('\n') + '\n';
}

export function buildWidthArray(font, usedGlyphs) {
  const gids = [...usedGlyphs.keys()].sort((a, b) => a - b);
  if (gids.length === 0) return '[]';
  const parts = [];
  let i = 0;
  while (i < gids.length) {
    const start = gids[i];
    const run = [font.glyphWidth1000(start)];
    while (i + 1 < gids.length && gids[i + 1] === gids[i] + 1) {
      i++;
      run.push(font.glyphWidth1000(gids[i]));
    }
    parts.push(`${start} [${run.join(' ')}]`);
    i++;
  }
  return `[${parts.join(' ')}]`;
}
