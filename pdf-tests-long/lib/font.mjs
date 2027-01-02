// Pure-JS TrueType parser and PDF Type 0 CIDFont builder (zero dependencies)
import fs from 'node:fs';
import zlib from 'node:zlib';

export function loadTrueTypeFont(filePath, psName) {
  const buf = fs.readFileSync(filePath);
  const numTables = buf.readUInt16BE(4);
  const tables = new Map();
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    const tag = buf.toString('ascii', off, off + 4);
    const offset = buf.readUInt32BE(off + 8);
    const length = buf.readUInt32BE(off + 12);
    tables.set(tag, { offset, length });
  }

  // head
  const head = tables.get('head');
  const unitsPerEm = buf.readUInt16BE(head.offset + 18);
  const xMin = buf.readInt16BE(head.offset + 36);
  const yMin = buf.readInt16BE(head.offset + 38);
  const xMax = buf.readInt16BE(head.offset + 40);
  const yMax = buf.readInt16BE(head.offset + 42);

  // hhea
  const hhea = tables.get('hhea');
  const ascent = buf.readInt16BE(hhea.offset + 4);
  const descent = buf.readInt16BE(hhea.offset + 6);
  const numberOfHMetrics = buf.readUInt16BE(hhea.offset + 34);

  // maxp
  const maxp = tables.get('maxp');
  const numGlyphs = buf.readUInt16BE(maxp.offset + 4);

  // OS/2 (for sCapHeight if version >= 2)
  let capHeight = Math.round(ascent * 0.72);
  const os2 = tables.get('OS/2');
  if (os2) {
    const version = buf.readUInt16BE(os2.offset);
    if (version >= 2 && os2.length >= 90) {
      capHeight = buf.readInt16BE(os2.offset + 88);
    }
  }

  // hmtx
  const hmtx = tables.get('hmtx');
  const advanceWidths = new Array(numGlyphs);
  let lastAdvance = 0;
  for (let gid = 0; gid < numGlyphs; gid++) {
    if (gid < numberOfHMetrics) {
      lastAdvance = buf.readUInt16BE(hmtx.offset + gid * 4);
    }
    advanceWidths[gid] = lastAdvance;
  }

  // cmap (prefer platform 3 encoding 1 format 4, fallback platform 0)
  const cmap = tables.get('cmap');
  const numSubtables = buf.readUInt16BE(cmap.offset + 2);
  let subtableOffset = -1;
  for (let i = 0; i < numSubtables; i++) {
    const rec = cmap.offset + 4 + i * 8;
    const plat = buf.readUInt16BE(rec);
    const enc = buf.readUInt16BE(rec + 2);
    const rel = buf.readUInt32BE(rec + 4);
    const abs = cmap.offset + rel;
    const fmt = buf.readUInt16BE(abs);
    if (fmt === 4 && ((plat === 3 && enc === 1) || (plat === 0 && subtableOffset === -1))) {
      subtableOffset = abs;
      if (plat === 3 && enc === 1) break;
    }
  }
  if (subtableOffset === -1) {
    throw new Error(`No format-4 Unicode cmap found in ${filePath}`);
  }

  const segCountX2 = buf.readUInt16BE(subtableOffset + 6);
  const segCount = segCountX2 / 2;
  const endCodeOff = subtableOffset + 14;
  const startCodeOff = endCodeOff + segCountX2 + 2;
  const idDeltaOff = startCodeOff + segCountX2;
  const idRangeOffsetOff = idDeltaOff + segCountX2;

  const unicodeToGid = new Map();
  const gidToUnicode = new Map();

  for (let s = 0; s < segCount; s++) {
    const endCode = buf.readUInt16BE(endCodeOff + s * 2);
    const startCode = buf.readUInt16BE(startCodeOff + s * 2);
    const idDelta = buf.readInt16BE(idDeltaOff + s * 2);
    const idRangeOffset = buf.readUInt16BE(idRangeOffsetOff + s * 2);
    if (startCode === 0xffff && endCode === 0xffff) continue;

    for (let cp = startCode; cp <= endCode; cp++) {
      let gid = 0;
      if (idRangeOffset === 0) {
        gid = (cp + idDelta) & 0xffff;
      } else {
        const ptr = idRangeOffsetOff + s * 2 + idRangeOffset + (cp - startCode) * 2;
        const g = buf.readUInt16BE(ptr);
        if (g !== 0) gid = (g + idDelta) & 0xffff;
      }
      if (gid !== 0) {
        unicodeToGid.set(cp, gid);
        if (!gidToUnicode.has(gid)) {
          gidToUnicode.set(gid, cp);
        }
      }
    }
  }

  const scale = (v) => Math.round((v * 1000) / unitsPerEm);
  const widths1000 = advanceWidths.map(scale);
  const compressed = zlib.deflateSync(buf, { level: 6 });

  function encodeTextHex(text) {
    let hex = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = unicodeToGid.get(cp);
      if (gid === undefined) {
        throw new Error(`Character U+${cp.toString(16).toUpperCase()} ('${ch}') not in font ${psName}`);
      }
      hex += gid.toString(16).padStart(4, '0').toUpperCase();
    }
    return `<${hex}>`;
  }

  function measureWidth(text, fontSize) {
    let sum = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = unicodeToGid.get(cp);
      if (gid === undefined) {
        throw new Error(`Character U+${cp.toString(16).toUpperCase()} ('${ch}') not in font ${psName}`);
      }
      sum += widths1000[gid];
    }
    return (sum * fontSize) / 1000;
  }

  function wrapText(text, fontSize, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureWidth(candidate, fontSize) <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  function buildToUnicodeCMap(corruptions = null) {
    // corruptions: optional Map<gid, replacementHexString> (e.g., '0000' for 31-028, 'FEFF' for 31-029)
    const entries = [];
    const sortedGids = Array.from(gidToUnicode.keys()).sort((a, b) => a - b);
    for (const gid of sortedGids) {
      const cp = gidToUnicode.get(gid);
      const gHex = gid.toString(16).padStart(4, '0').toUpperCase();
      let uHex = cp.toString(16).padStart(4, '0').toUpperCase();
      if (corruptions && corruptions.has(gid)) {
        uHex = corruptions.get(gid);
      }
      entries.push(`<${gHex}> <${uHex}>`);
    }
    const chunks = [];
    for (let i = 0; i < entries.length; i += 100) {
      const slice = entries.slice(i, i + 100);
      chunks.push(`${slice.length} beginbfchar\n${slice.join('\n')}\nendbfchar`);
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
      ...chunks,
      'endcmap',
      'CMapName currentdict /CMap defineresource pop',
      'end',
      'end',
    ].join('\n');
  }

  return {
    psName,
    rawBuffer: buf,
    compressedBuffer: compressed,
    rawLength: buf.length,
    unitsPerEm,
    numGlyphs,
    ascent: scale(ascent),
    descent: scale(descent),
    capHeight: scale(capHeight),
    bbox: [scale(xMin), scale(yMin), scale(xMax), scale(yMax)],
    widths1000,
    unicodeToGid,
    gidToUnicode,
    encodeTextHex,
    measureWidth,
    wrapText,
    buildToUnicodeCMap,
  };
}
