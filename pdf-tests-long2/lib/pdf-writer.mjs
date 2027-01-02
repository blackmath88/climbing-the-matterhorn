import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { UNICODE_TO_WINANSI, winAnsiCodePoint } from './ttf.mjs';

export function pdfEscapeAscii(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

export function pdfString(str) {
  const s = String(str);
  let ascii = true;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) {
      ascii = false;
      break;
    }
  }
  if (ascii) return `(${pdfEscapeAscii(s)})`;
  // UTF-16BE with BOM
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    hex += code.toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

export function pdfName(name) {
  return '/' + String(name).replace(/[^A-Za-z0-9._\-+]/g, (ch) => {
    return '#' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
  });
}

export function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function fmtNum(n) {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(3)).toString();
}

export class PdfWriter {
  constructor(options = {}) {
    this.options = {
      compressedObjects: Boolean(options.compressedObjects),
      inheritedResources: Boolean(options.inheritedResources),
      parentTreeKids: Boolean(options.parentTreeKids),
      seed: options.seed || 'default-seed',
      ...options,
    };
    this.objects = new Map(); // id -> { dict, stream, raw, compressible }
    this.nextId = 1;
    this.fontRegistrations = new Map(); // key -> { font, mode, pdfName, objId, usedGids: Map<gid, cp>, usedWinAnsi: Set<byte>, zeroToUnicodeGid }
    this.fontCounter = 0;
  }

  alloc() {
    return this.nextId++;
  }

  setObject(id, body, compressible = true) {
    this.objects.set(id, { raw: body, compressible });
    return id;
  }

  addObject(body, compressible = true) {
    const id = this.alloc();
    this.setObject(id, body, compressible);
    return id;
  }

  setStream(id, dictEntries, dataBuf, compress = true) {
    const rawBuf = Buffer.isBuffer(dataBuf) ? dataBuf : Buffer.from(String(dataBuf), 'utf8');
    const outBuf = compress ? zlib.deflateSync(rawBuf, { level: 9 }) : rawBuf;
    const entries = { ...dictEntries, Length: outBuf.length };
    if (compress) entries.Filter = '/FlateDecode';
    this.objects.set(id, { dict: entries, stream: outBuf, compressible: false });
    return id;
  }

  addStream(dictEntries, dataBuf, compress = true) {
    const id = this.alloc();
    return this.setStream(id, dictEntries, dataBuf, compress);
  }

  registerFont(key, ttfFont, mode = 'type0') {
    if (this.fontRegistrations.has(key)) return this.fontRegistrations.get(key);
    this.fontCounter += 1;
    const resName = `F${this.fontCounter}`;
    const objId = this.alloc();
    const reg = {
      key,
      font: ttfFont,
      mode, // 'type0' or 'winansi'
      resName,
      objId,
      usedGids: new Map(), // gid -> codePoint
      usedWinAnsi: new Set(),
      zeroToUnicodeGid: null, // optional flaw 31-028
    };
    this.fontRegistrations.set(key, reg);
    return reg;
  }

  encodeText(reg, text) {
    if (reg.mode === 'winansi') {
      let hex = '';
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        const b = UNICODE_TO_WINANSI.get(cp) ?? 0x20;
        reg.usedWinAnsi.add(b);
        hex += b.toString(16).toUpperCase().padStart(2, '0');
      }
      return `<${hex}>`;
    }
    let hex = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const gid = reg.font.gidForCodePoint(cp);
      if (!reg.usedGids.has(gid)) {
        reg.usedGids.set(gid, cp);
      }
      hex += gid.toString(16).toUpperCase().padStart(4, '0');
    }
    return `<${hex}>`;
  }

  finalizeFonts() {
    const fontResourceEntries = [];
    for (const reg of this.fontRegistrations.values()) {
      fontResourceEntries.push(`/${reg.resName} ${reg.objId} 0 R`);
      const ttf = reg.font;
      // Embed full TTF FontFile2
      const fontFileId = this.addStream(
        { Length1: ttf.data.length },
        ttf.compressedData,
        false // already deflated
      );
      // Mark FlateDecode manually since we passed pre-compressed buffer
      this.objects.get(fontFileId).dict.Filter = '/FlateDecode';

      const bbox = ttf.getBBox();
      const ascent = ttf.scale(ttf.os2.sTypoAscender || ttf.hhea.ascent);
      const descent = ttf.scale(ttf.os2.sTypoDescender || ttf.hhea.descent);
      const capHeight = ttf.scale(ttf.os2.sCapHeight || Math.round(ttf.hhea.ascent * 0.72));
      const stemV = ttf.postScriptName.toLowerCase().includes('bold') ? 120 : 80;
      const baseFont = ttf.postScriptName;

      const fdId = this.addObject(
        `<< /Type /FontDescriptor /FontName /${baseFont} /Flags ${ttf.getFlags()} /FontBBox [${bbox.join(' ')}] /ItalicAngle ${fmtNum(ttf.post.italicAngle)} /Ascent ${ascent} /Descent ${descent} /CapHeight ${capHeight} /StemV ${stemV} /FontFile2 ${fontFileId} 0 R >>`
      );

      if (reg.mode === 'winansi') {
        const firstChar = 32;
        const lastChar = 255;
        const widths = [];
        for (let b = firstChar; b <= lastChar; b++) {
          const cp = winAnsiCodePoint(b);
          const gid = ttf.gidForCodePoint(cp);
          widths.push(ttf.glyphWidth1000(gid));
        }
        const widthsId = this.addObject(`[${widths.join(' ')}]`);
        this.setObject(
          reg.objId,
          `<< /Type /Font /Subtype /TrueType /BaseFont /${baseFont} /FirstChar ${firstChar} /LastChar ${lastChar} /Widths ${widthsId} 0 R /FontDescriptor ${fdId} 0 R /Encoding /WinAnsiEncoding >>`
        );
      } else {
        // Type 0 + CIDFontType2 + ToUnicode
        // Ensure space glyph is always included
        const spGid = ttf.gidForCodePoint(0x20);
        if (!reg.usedGids.has(spGid)) reg.usedGids.set(spGid, 0x20);

        const sortedGids = [...reg.usedGids.keys()].sort((a, b) => a - b);
        const wParts = [];
        for (const gid of sortedGids) {
          wParts.push(`${gid} [${ttf.glyphWidth1000(gid)}]`);
        }

        // Build ToUnicode CMap (chunked <= 100 entries per beginbfchar block per spec)
        const cmapLines = [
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
        for (let i = 0; i < sortedGids.length; i += 80) {
          const slice = sortedGids.slice(i, i + 80);
          cmapLines.push(`${slice.length} beginbfchar`);
          for (const gid of slice) {
            let cp = reg.usedGids.get(gid);
            if (reg.zeroToUnicodeGid !== null && gid === reg.zeroToUnicodeGid) {
              cp = 0x0000;
            }
            const gidHex = gid.toString(16).toUpperCase().padStart(4, '0');
            const uniHex = cp <= 0xffff
              ? cp.toString(16).toUpperCase().padStart(4, '0')
              : (() => {
                  const v = cp - 0x10000;
                  const hi = 0xd800 + (v >> 10);
                  const lo = 0xdc00 + (v & 0x3ff);
                  return hi.toString(16).toUpperCase().padStart(4, '0') + lo.toString(16).toUpperCase().padStart(4, '0');
                })();
            cmapLines.push(`<${gidHex}> <${uniHex}>`);
          }
          cmapLines.push('endbfchar');
        }
        cmapLines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
        const toUnicodeId = this.addStream({}, cmapLines.join('\n') + '\n', true);

        const cidFontId = this.addObject(
          `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${baseFont} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${fdId} 0 R /DW ${ttf.glyphWidth1000(0)} /W [${wParts.join(' ')}] /CIDToGIDMap /Identity >>`
        );

        this.setObject(
          reg.objId,
          `<< /Type /Font /Subtype /Type0 /BaseFont /${baseFont} /Encoding /Identity-H /DescendantFonts [${cidFontId} 0 R] /ToUnicode ${toUnicodeId} 0 R >>`
        );
      }
    }
    return `<< ${fontResourceEntries.join(' ')} >>`;
  }

  buildXmpMetadata({ title, author, lang, createDate, producer, omitPdfUaId = false, omitDcTitle = false }) {
    const dcTitleBlock = omitDcTitle
      ? ''
      : `      <dc:title>\n        <rdf:Alt>\n          <rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li>\n        </rdf:Alt>\n      </dc:title>\n`;
    const pdfUaBlock = omitPdfUaId
      ? ''
      : `    <rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">\n      <pdfuaid:part>1</pdfuaid:part>\n    </rdf:Description>\n`;

    const xmp = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:format>application/pdf</dc:format>
${dcTitleBlock}      <dc:creator>
        <rdf:Seq>
          <rdf:li>${xmlEscape(author)}</rdf:li>
        </rdf:Seq>
      </dc:creator>
      <dc:language>
        <rdf:Bag>
          <rdf:li>${xmlEscape(lang)}</rdf:li>
        </rdf:Bag>
      </dc:language>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
      <xmp:CreateDate>${xmlEscape(createDate)}</xmp:CreateDate>
      <xmp:ModifyDate>${xmlEscape(createDate)}</xmp:ModifyDate>
      <xmp:CreatorTool>${xmlEscape(producer)}</xmp:CreatorTool>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
      <pdf:Producer>${xmlEscape(producer)}</pdf:Producer>
    </rdf:Description>
${pdfUaBlock}  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
    return this.addStream({ Type: '/Metadata', Subtype: '/XML' }, Buffer.from(xmp, 'utf8'), false);
  }

  buildParentTree(entriesMap) {
    // entriesMap: Map<number, string> (key -> PDF value string like "[12 0 R 13 0 R]" or "14 0 R")
    const sortedKeys = [...entriesMap.keys()].sort((a, b) => a - b);
    if (!this.options.parentTreeKids || sortedKeys.length <= 2) {
      const nums = [];
      for (const k of sortedKeys) {
        nums.push(`${k} ${entriesMap.get(k)}`);
      }
      return this.addObject(`<< /Nums [${nums.join(' ')}] >>`);
    }
    // Split into leaf /Kids nodes of ~3 entries each (PDF number tree with /Kids)
    const kidIds = [];
    const chunkSize = Math.max(2, Math.ceil(sortedKeys.length / 3));
    for (let i = 0; i < sortedKeys.length; i += chunkSize) {
      const chunk = sortedKeys.slice(i, i + chunkSize);
      const nums = chunk.map((k) => `${k} ${entriesMap.get(k)}`).join(' ');
      const kidId = this.addObject(`<< /Limits [${chunk[0]} ${chunk[chunk.length - 1]}] /Nums [${nums}] >>`);
      kidIds.push(`${kidId} 0 R`);
    }
    return this.addObject(`<< /Kids [${kidIds.join(' ')}] >>`);
  }

  serialize(rootId, infoId) {
    const fileIdHex = crypto
      .createHash('sha256')
      .update(`pdf-id:${this.options.seed}`)
      .digest('hex')
      .slice(0, 32)
      .toUpperCase();

    if (this.options.compressedObjects) {
      return this.#serializeWithObjStm(rootId, infoId, fileIdHex);
    }
    return this.#serializeClassic(rootId, infoId, fileIdHex);
  }

  #formatDict(dict) {
    const parts = [];
    for (const [k, v] of Object.entries(dict)) {
      parts.push(`/${k} ${v}`);
    }
    return `<< ${parts.join(' ')} >>`;
  }

  #serializeClassic(rootId, infoId, fileIdHex) {
    const chunks = [];
    const header = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
    chunks.push(header);
    let offset = header.length;

    const maxId = this.nextId - 1;
    const offsets = new Array(maxId + 1).fill(0);

    for (let id = 1; id <= maxId; id++) {
      const obj = this.objects.get(id);
      if (!obj) continue;
      offsets[id] = offset;
      let buf;
      if (obj.stream !== undefined) {
        const prefix = Buffer.from(`${id} 0 obj\n${this.#formatDict(obj.dict)}\nstream\n`, 'latin1');
        const suffix = Buffer.from(`\nendstream\nendobj\n`, 'latin1');
        buf = Buffer.concat([prefix, obj.stream, suffix]);
      } else {
        buf = Buffer.from(`${id} 0 obj\n${obj.raw}\nendobj\n`, 'latin1');
      }
      chunks.push(buf);
      offset += buf.length;
    }

    const xrefOffset = offset;
    const xrefLines = [`xref`, `0 ${maxId + 1}`, `0000000000 65535 f `];
    for (let id = 1; id <= maxId; id++) {
      if (offsets[id] > 0) {
        xrefLines.push(`${String(offsets[id]).padStart(10, '0')} 00000 n `);
      } else {
        xrefLines.push(`0000000000 65535 f `);
      }
    }
    const trailer = `${xrefLines.join('\n')}\ntrailer\n<< /Size ${maxId + 1} /Root ${rootId} 0 R /Info ${infoId} 0 R /ID [<${fileIdHex}> <${fileIdHex}>] >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(Buffer.from(trailer, 'latin1'));
    return Buffer.concat(chunks);
  }

  #serializeWithObjStm(rootId, infoId, fileIdHex) {
    const chunks = [];
    const header = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
    chunks.push(header);
    let offset = header.length;

    // Partition objects into uncompressed (streams, catalog, info) and compressed (ObjStm)
    const compressedIds = [];
    const directIds = [];
    for (let id = 1; id < this.nextId; id++) {
      const obj = this.objects.get(id);
      if (!obj) continue;
      if (obj.stream === undefined && obj.compressible && id !== rootId && id !== infoId) {
        compressedIds.push(id);
      } else {
        directIds.push(id);
      }
    }

    // Build ObjStm chunks (max 60 objects per ObjStm)
    const xrefEntries = new Map(); // id -> { type, f2, f3 }
    const objStmDefs = [];
    for (let i = 0; i < compressedIds.length; i += 60) {
      const batch = compressedIds.slice(i, i + 60);
      const stmId = this.alloc();
      const headerParts = [];
      const bodyParts = [];
      let relOffset = 0;
      batch.forEach((oid, idx) => {
        const raw = this.objects.get(oid).raw + '\n';
        headerParts.push(`${oid} ${relOffset}`);
        bodyParts.push(raw);
        relOffset += Buffer.byteLength(raw, 'latin1');
        xrefEntries.set(oid, { type: 2, f2: stmId, f3: idx });
      });
      const headerStr = headerParts.join(' ') + '\n';
      const payload = Buffer.from(headerStr + bodyParts.join(''), 'latin1');
      const compressed = zlib.deflateSync(payload, { level: 9 });
      objStmDefs.push({
        id: stmId,
        dict: {
          Type: '/ObjStm',
          N: batch.length,
          First: Buffer.byteLength(headerStr, 'latin1'),
          Length: compressed.length,
          Filter: '/FlateDecode',
        },
        stream: compressed,
      });
    }

    // Write direct objects
    for (const id of directIds) {
      const obj = this.objects.get(id);
      xrefEntries.set(id, { type: 1, f2: offset, f3: 0 });
      let buf;
      if (obj.stream !== undefined) {
        const prefix = Buffer.from(`${id} 0 obj\n${this.#formatDict(obj.dict)}\nstream\n`, 'latin1');
        const suffix = Buffer.from(`\nendstream\nendobj\n`, 'latin1');
        buf = Buffer.concat([prefix, obj.stream, suffix]);
      } else {
        buf = Buffer.from(`${id} 0 obj\n${obj.raw}\nendobj\n`, 'latin1');
      }
      chunks.push(buf);
      offset += buf.length;
    }

    // Write ObjStm objects
    for (const stm of objStmDefs) {
      xrefEntries.set(stm.id, { type: 1, f2: offset, f3: 0 });
      const prefix = Buffer.from(`${stm.id} 0 obj\n${this.#formatDict(stm.dict)}\nstream\n`, 'latin1');
      const suffix = Buffer.from(`\nendstream\nendobj\n`, 'latin1');
      const buf = Buffer.concat([prefix, stm.stream, suffix]);
      chunks.push(buf);
      offset += buf.length;
    }

    // Write XRef stream
    const xrefId = this.alloc();
    const xrefOffset = offset;
    const size = this.nextId;
    xrefEntries.set(xrefId, { type: 1, f2: xrefOffset, f3: 0 });

    // W [1 4 2] -> 7 bytes per entry
    const rawXref = Buffer.alloc(size * 7);
    // Entry 0: free
    rawXref.writeUInt8(0, 0);
    rawXref.writeUInt32BE(0, 1);
    rawXref.writeUInt16BE(65535, 5);
    for (let id = 1; id < size; id++) {
      const pos = id * 7;
      const e = xrefEntries.get(id);
      if (!e) {
        rawXref.writeUInt8(0, pos);
        rawXref.writeUInt32BE(0, pos + 1);
        rawXref.writeUInt16BE(65535, pos + 5);
      } else {
        rawXref.writeUInt8(e.type, pos);
        rawXref.writeUInt32BE(e.f2, pos + 1);
        rawXref.writeUInt16BE(e.f3, pos + 5);
      }
    }
    const compXref = zlib.deflateSync(rawXref, { level: 9 });
    const xrefDict = {
      Type: '/XRef',
      Size: size,
      W: '[1 4 2]',
      Root: `${rootId} 0 R`,
      Info: `${infoId} 0 R`,
      ID: `[<${fileIdHex}> <${fileIdHex}>]`,
      Length: compXref.length,
      Filter: '/FlateDecode',
    };
    const prefix = Buffer.from(`${xrefId} 0 obj\n${this.#formatDict(xrefDict)}\nstream\n`, 'latin1');
    const suffix = Buffer.from(`\nendstream\nendobj\nstartxref\n${xrefOffset}\n%%EOF\n`, 'latin1');
    chunks.push(prefix, compXref, suffix);
    return Buffer.concat(chunks);
  }
}
