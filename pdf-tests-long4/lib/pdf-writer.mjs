import zlib from 'node:zlib';
import crypto from 'node:crypto';

/**
 * Format a JS string as a PDF string (ASCII literal or UTF-16BE hex with BOM).
 */
export function pdfStr(str) {
  if (str === null || str === undefined) return '()';
  const s = String(str);
  let ascii = true;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) {
      ascii = false;
      break;
    }
  }
  if (ascii) {
    return '(' + s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
  }
  // UTF-16BE with BOM
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) {
    hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  }
  return `<${hex}>`;
}

/**
 * Format a JS string as a PDF name (escapes special chars).
 */
export function pdfName(name) {
  const s = String(name).replace(/^\//, '');
  let out = '/';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x21 || c > 0x7e || '#()<>[]{}/%'.includes(s[i])) {
      out += '#' + c.toString(16).padStart(2, '0').toUpperCase();
    } else {
      out += s[i];
    }
  }
  return out;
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

/**
 * Low-level deterministic PDF 1.7 writer.
 */
export class PdfWriter {
  constructor(options = {}) {
    this.objects = new Map(); // objNum -> { body: string, stream: Buffer|null, dictExtra: string, compress: boolean, compressibleObj: boolean }
    this.nextObjNum = 1;
    this.useObjectStreams = Boolean(options.useObjectStreams);
    this.seed = options.seed || 'pdf-exam-long4';
  }

  alloc() {
    return this.nextObjNum++;
  }

  ref(num) {
    return `${num} 0 R`;
  }

  setObj(num, body, { compressibleObj = true } = {}) {
    this.objects.set(num, {
      body,
      stream: null,
      compressibleObj,
    });
    return num;
  }

  addObj(body, opts = {}) {
    const num = this.alloc();
    return this.setObj(num, body, opts);
  }

  setStream(num, dictEntries, data, { compress = true } = {}) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
    let payload = raw;
    const entries = { ...dictEntries };
    if (compress) {
      payload = zlib.deflateSync(raw, { level: 6 });
      entries.Filter = '/FlateDecode';
    }
    entries.Length = String(payload.length);
    const dictStr =
      '<< ' +
      Object.entries(entries)
        .map(([k, v]) => `/${k} ${v}`)
        .join(' ') +
      ' >>';
    this.objects.set(num, {
      body: dictStr,
      stream: payload,
      compressibleObj: false,
    });
    return num;
  }

  addStream(dictEntries, data, opts = {}) {
    const num = this.alloc();
    return this.setStream(num, dictEntries, data, opts);
  }

  /**
   * Build XMP metadata XML string.
   */
  buildXmp({
    title,
    description = '',
    creator = '',
    language = 'en',
    includePdfUaId = true,
    includeDcTitle = true,
    producer = 'Document Publishing Engine 2.4',
    createDate = '2026-10-15T12:00:00+02:00',
  }) {
    const dcTitleXml = includeDcTitle
      ? `      <dc:title>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li>
        </rdf:Alt>
      </dc:title>\n`
      : '';
    const pdfUaXml = includePdfUaId
      ? `    <rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">
      <pdfuaid:part>1</pdfuaid:part>
    </rdf:Description>\n`
      : '';
    const descXml = description
      ? `      <dc:description>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${xmlEscape(description)}</rdf:li>
        </rdf:Alt>
      </dc:description>\n`
      : '';
    const creatorXml = creator
      ? `      <dc:creator>
        <rdf:Seq>
          <rdf:li>${xmlEscape(creator)}</rdf:li>
        </rdf:Seq>
      </dc:creator>\n`
      : '';

    return (
      `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n` +
      `<x:xmpmeta xmlns:x="adobe:ns:meta/">\n` +
      `  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n` +
      `    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">\n` +
      `      <dc:format>application/pdf</dc:format>\n` +
      dcTitleXml +
      descXml +
      creatorXml +
      `      <dc:language>\n` +
      `        <rdf:Bag>\n` +
      `          <rdf:li>${xmlEscape(language)}</rdf:li>\n` +
      `        </rdf:Bag>\n` +
      `      </dc:language>\n` +
      `    </rdf:Description>\n` +
      `    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">\n` +
      `      <xmp:CreateDate>${createDate}</xmp:CreateDate>\n` +
      `      <xmp:ModifyDate>${createDate}</xmp:ModifyDate>\n` +
      `      <xmp:CreatorTool>${xmlEscape(producer)}</xmp:CreatorTool>\n` +
      `    </rdf:Description>\n` +
      `    <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">\n` +
      `      <pdf:Producer>${xmlEscape(producer)}</pdf:Producer>\n` +
      `    </rdf:Description>\n` +
      pdfUaXml +
      `  </rdf:RDF>\n` +
      `</x:xmpmeta>\n` +
      `<?xpacket end="w"?>`
    );
  }

  /**
   * Embed a TrueType font as Type 0 CIDFontType2.
   * Returns { fontRef, toUnicodeRef, cidFontRef, fontDescRef }.
   */
  embedTrueTypeFont(ttf, usedMap, { toUnicodeOverrides = null } = {}) {
    // 1. FontFile2 stream
    const ffRef = this.addStream(
      { Length1: String(ttf.data.length) },
      ttf.data,
      { compress: true }
    );

    // 2. FontDescriptor
    const bbox = ttf.getFontBBox();
    const fdRef = this.addObj(
      `<< /Type /FontDescriptor /FontName /${ttf.psName} /Flags ${ttf.getFlags()} ` +
        `/FontBBox [${bbox.join(' ')}] /ItalicAngle ${ttf.italicAngle} ` +
        `/Ascent ${ttf.scale(ttf.ascent)} /Descent ${ttf.scale(ttf.descent)} ` +
        `/CapHeight ${ttf.scale(ttf.capHeight)} /StemV ${ttf.weightClass >= 600 ? 120 : 80} ` +
        `/FontFile2 ${this.ref(ffRef)} >>`
    );

    // 3. CIDFontType2
    const wArr = ttf.buildWArray(usedMap.keys());
    const cidRef = this.addObj(
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${ttf.psName} ` +
        `/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ` +
        `/FontDescriptor ${this.ref(fdRef)} /DW 1000 /W ${wArr} /CIDToGIDMap /Identity >>`
    );

    // 4. ToUnicode CMap
    const cmapStr = ttf.buildToUnicodeCMap(usedMap, toUnicodeOverrides);
    const toUnicodeRef = this.addStream({}, cmapStr, { compress: true });

    // 5. Type 0 Font
    const fontRef = this.addObj(
      `<< /Type /Font /Subtype /Type0 /BaseFont /${ttf.psName} /Encoding /Identity-H ` +
        `/DescendantFonts [${this.ref(cidRef)}] /ToUnicode ${this.ref(toUnicodeRef)} >>`
    );

    return { fontRef, toUnicodeRef, cidFontRef: cidRef, fontDescRef: fdRef };
  }

  /**
   * Serialize the entire PDF to a Buffer.
   */
  serialize(catalogRef, infoRef = null) {
    const fileId = crypto.createHash('md5').update(this.seed).digest('hex').toUpperCase();
    if (this.useObjectStreams) {
      return this._serializeWithObjStm(catalogRef, infoRef, fileId);
    }
    return this._serializeClassic(catalogRef, infoRef, fileId);
  }

  _serializeClassic(catalogRef, infoRef, fileId) {
    const chunks = [];
    const offsets = new Map();
    let pos = 0;

    const push = (bufOrStr) => {
      const b = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(bufOrStr, 'binary');
      chunks.push(b);
      pos += b.length;
    };

    push(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const maxObj = this.nextObjNum - 1;
    for (let num = 1; num <= maxObj; num++) {
      const obj = this.objects.get(num);
      if (!obj) continue;
      offsets.set(num, pos);
      push(`${num} 0 obj\n${obj.body}\n`);
      if (obj.stream !== null) {
        push('stream\n');
        push(obj.stream);
        push('\nendstream\n');
      }
      push('endobj\n');
    }

    const xrefPos = pos;
    push(`xref\n0 ${maxObj + 1}\n`);
    push('0000000000 65535 f \n');
    for (let num = 1; num <= maxObj; num++) {
      const off = offsets.get(num);
      if (off === undefined) {
        push('0000000000 65535 f \n');
      } else {
        push(String(off).padStart(10, '0') + ' 00000 n \n');
      }
    }

    const infoPart = infoRef ? ` /Info ${this.ref(infoRef)}` : '';
    push(
      `trailer\n<< /Size ${maxObj + 1} /Root ${this.ref(catalogRef)}${infoPart} /ID [<${fileId}> <${fileId}>] >>\n` +
        `startxref\n${xrefPos}\n%%EOF\n`
    );
    return Buffer.concat(chunks);
  }

  _serializeWithObjStm(catalogRef, infoRef, fileId) {
    // Partition objects: compressible non-stream objects go into ObjStm(s)
    const compressedNums = [];
    const directNums = [];
    const maxOrig = this.nextObjNum - 1;

    for (let num = 1; num <= maxOrig; num++) {
      const obj = this.objects.get(num);
      if (!obj) continue;
      if (obj.stream === null && obj.compressibleObj && num !== catalogRef && num !== infoRef) {
        compressedNums.push(num);
      } else {
        directNums.push(num);
      }
    }

    // Create Object Streams in batches of 80
    const objStmEntries = new Map(); // num -> { stmNum, idx }
    const objStmRefs = [];
    for (let i = 0; i < compressedNums.length; i += 80) {
      const batch = compressedNums.slice(i, i + 80);
      const stmNum = this.alloc();
      let header = '';
      let body = '';
      for (let idx = 0; idx < batch.length; idx++) {
        const n = batch[idx];
        const obj = this.objects.get(n);
        const offset = Buffer.byteLength(body, 'binary');
        header += `${n} ${offset} `;
        body += `${obj.body}\n`;
        objStmEntries.set(n, { stmNum, idx });
      }
      const first = Buffer.byteLength(header, 'binary');
      const fullPayload = Buffer.from(header + body, 'binary');
      this.setStream(
        stmNum,
        {
          Type: '/ObjStm',
          N: String(batch.length),
          First: String(first),
        },
        fullPayload,
        { compress: true }
      );
      objStmRefs.push(stmNum);
      directNums.push(stmNum);
    }

    const xrefStmNum = this.alloc();
    const totalSize = this.nextObjNum;

    const chunks = [];
    const offsets = new Map();
    let pos = 0;
    const push = (bufOrStr) => {
      const b = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(bufOrStr, 'binary');
      chunks.push(b);
      pos += b.length;
    };

    push(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    directNums.sort((a, b) => a - b);
    for (const num of directNums) {
      const obj = this.objects.get(num);
      offsets.set(num, pos);
      push(`${num} 0 obj\n${obj.body}\n`);
      if (obj.stream !== null) {
        push('stream\n');
        push(obj.stream);
        push('\nendstream\n');
      }
      push('endobj\n');
    }

    const xrefPos = pos;
    offsets.set(xrefStmNum, xrefPos);

    // Build XRef stream entries: W = [1, 4, 2] (7 bytes per entry)
    const xrefBuf = Buffer.alloc(totalSize * 7);
    // Entry 0: free
    xrefBuf.writeUInt8(0, 0);
    xrefBuf.writeUInt32BE(0, 1);
    xrefBuf.writeUInt16BE(65535, 5);

    for (let num = 1; num < totalSize; num++) {
      const base = num * 7;
      if (objStmEntries.has(num)) {
        const { stmNum, idx } = objStmEntries.get(num);
        xrefBuf.writeUInt8(2, base);
        xrefBuf.writeUInt32BE(stmNum, base + 1);
        xrefBuf.writeUInt16BE(idx, base + 5);
      } else if (offsets.has(num)) {
        xrefBuf.writeUInt8(1, base);
        xrefBuf.writeUInt32BE(offsets.get(num), base + 1);
        xrefBuf.writeUInt16BE(0, base + 5);
      } else {
        xrefBuf.writeUInt8(0, base);
        xrefBuf.writeUInt32BE(0, base + 1);
        xrefBuf.writeUInt16BE(65535, base + 5);
      }
    }

    const compressedXref = zlib.deflateSync(xrefBuf, { level: 6 });
    const infoPart = infoRef ? ` /Info ${this.ref(infoRef)}` : '';
    const xrefDict =
      `<< /Type /XRef /Size ${totalSize} /W [1 4 2] /Root ${this.ref(catalogRef)}${infoPart} ` +
      `/ID [<${fileId}> <${fileId}>] /Filter /FlateDecode /Length ${compressedXref.length} >>`;

    push(`${xrefStmNum} 0 obj\n${xrefDict}\nstream\n`);
    push(compressedXref);
    push(`\nendstream\nendobj\nstartxref\n${xrefPos}\n%%EOF\n`);

    return Buffer.concat(chunks);
  }
}
