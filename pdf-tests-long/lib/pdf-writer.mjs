// PDF/UA-1 compliant PDF 1.7 serializer with 4 producer profiles (zero dependencies)
import crypto from 'node:crypto';
import zlib from 'node:zlib';

export function pdfStr(text) {
  if (text == null) return '()';
  const s = String(text);
  let asciiOnly = true;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) {
      asciiOnly = false;
      break;
    }
  }
  if (asciiOnly) {
    return '(' + s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
  }
  // UTF-16BE with BOM
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) {
    hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  }
  return `<${hex}>`;
}

export function pdfName(name) {
  // Encode any special chars in PDF name
  return '/' + String(name).replace(/[#\s()<>[\]{}/%]/g, (ch) =>
    '#' + ch.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()
  );
}

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const PROFILES = {
  'office-writer': {
    name: 'office-writer',
    producer: 'KanzleiWrite 14.2',
    creator: 'KanzleiWrite Office Suite',
    useObjStm: false,
    useParentTreeKids: false,
    useMCR: false,
    inheritedResources: false,
    addHarmlessEmptyP: true,
    deepNesting: false,
    useNonStruct: false,
    roleMap: {
      Heading1: 'H1',
      Heading2: 'H2',
      Heading3: 'H3',
      Heading4: 'H4',
      Normal: 'P',
      BodyText: 'P',
      ListParagraph: 'LI',
      FootnoteText: 'Note',
      CaptionStyle: 'Caption',
      CalloutBox: 'Sect',
    },
    tagAlias: {
      H1: 'Heading1',
      H2: 'Heading2',
      H3: 'Heading3',
      H4: 'Heading4',
      P: 'Normal',
      Caption: 'CaptionStyle',
      Note: 'FootnoteText',
    },
  },
  'objstm-indesign': {
    name: 'objstm-indesign',
    producer: 'PagePress Layout Engine 9.4',
    creator: 'PagePress Editorial',
    useObjStm: true,
    useParentTreeKids: true,
    useMCR: true,
    inheritedResources: false,
    addHarmlessEmptyP: false,
    deepNesting: true,
    useNonStruct: false,
    roleMap: {
      Story: 'Sect',
      TitleHead: 'H1',
      Subhead: 'H2',
      MinorHead: 'H3',
      Deck: 'P',
      TableTitle: 'Caption',
      Sidebar: 'Div',
    },
    tagAlias: {
      H1: 'TitleHead',
      H2: 'Subhead',
      H3: 'MinorHead',
      P: 'Deck',
      Caption: 'TableTitle',
    },
  },
  'inherited-gov-cms': {
    name: 'inherited-gov-cms',
    producer: 'AmtPublikation PDF-Export 6.1',
    creator: 'AmtPublikation CMS',
    useObjStm: false,
    useParentTreeKids: true,
    useMCR: true,
    inheritedResources: true,
    addHarmlessEmptyP: false,
    deepNesting: false,
    useNonStruct: false,
    roleMap: {
      Titel1: 'H1',
      Titel2: 'H2',
      Titel3: 'H3',
      Fliess: 'P',
      HinweisBox: 'Sect',
      Fussnote: 'Note',
      Legende: 'Caption',
    },
    tagAlias: {
      H1: 'Titel1',
      H2: 'Titel2',
      H3: 'Titel3',
      P: 'Fliess',
      Note: 'Fussnote',
      Caption: 'Legende',
    },
  },
  'objstm-inherited-hybrid': {
    name: 'objstm-inherited-hybrid',
    producer: 'OpenAmt Document Builder 3.8',
    creator: 'OpenAmt Writer',
    useObjStm: true,
    useParentTreeKids: true,
    useMCR: true,
    inheritedResources: true,
    addHarmlessEmptyP: true,
    deepNesting: true,
    useNonStruct: true,
    roleMap: {
      Section: 'Sect',
      TextBody: 'P',
      Standard: 'P',
      Heading_20_1: 'H1',
      Heading_20_2: 'H2',
      Heading_20_3: 'H3',
      IllustrationCaption: 'Caption',
    },
    tagAlias: {
      H1: 'Heading_20_1',
      H2: 'Heading_20_2',
      H3: 'Heading_20_3',
      P: 'TextBody',
      Caption: 'IllustrationCaption',
    },
  },
};

export function buildXmpPacket({
  title,
  lang,
  producer,
  creator,
  createDate = '2026-09-15T10:00:00+02:00',
  includePdfUaId = true,
  includeTitle = true,
  includeLangOnTitle = true,
}) {
  const titleBlock = includeTitle
    ? `      <dc:title>
        <rdf:Alt>
          <rdf:li${includeLangOnTitle ? ` xml:lang="${xmlEscape(lang || 'x-default')}"` : ' xml:lang="x-default"'}>${xmlEscape(title)}</rdf:li>
        </rdf:Alt>
      </dc:title>`
    : '';
  const uaBlock = includePdfUaId
    ? `      <pdfuaid:part>1</pdfuaid:part>`
    : '';
  const uaExt = includePdfUaId
    ? `      <pdfaExtension:schemas>
        <rdf:Bag>
          <rdf:li rdf:parseType="Resource">
            <pdfaSchema:schema>PDF/UA Universal Accessibility Schema</pdfaSchema:schema>
            <pdfaSchema:namespaceURI>http://www.aiim.org/pdfua/ns/id/</pdfaSchema:namespaceURI>
            <pdfaSchema:prefix>pdfuaid</pdfaSchema:prefix>
            <pdfaSchema:property>
              <rdf:Seq>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>part</pdfaProperty:name>
                  <pdfaProperty:valueType>Integer</pdfaProperty:valueType>
                  <pdfaProperty:category>internal</pdfaProperty:category>
                  <pdfaProperty:description>Part of ISO 14289 standard</pdfaProperty:description>
                </rdf:li>
              </rdf:Seq>
            </pdfaSchema:property>
          </rdf:li>
        </rdf:Bag>
      </pdfaExtension:schemas>`
    : '';

  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
      xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/"
      xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/"
      xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#"
      xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
      <dc:format>application/pdf</dc:format>
${titleBlock}
      <xmp:CreateDate>${createDate}</xmp:CreateDate>
      <xmp:ModifyDate>${createDate}</xmp:ModifyDate>
      <xmp:CreatorTool>${xmlEscape(creator)}</xmp:CreatorTool>
      <pdf:Producer>${xmlEscape(producer)}</pdf:Producer>
${uaBlock}
${uaExt}
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

export class PdfDocumentWriter {
  constructor({ profileName, seed }) {
    this.profile = PROFILES[profileName];
    if (!this.profile) throw new Error(`Unknown profile: ${profileName}`);
    this.seed = seed || 'default-seed';
    this.objects = []; // index 0 unused; objNum = index
    this.objects.push(null);
  }

  allocObj(body = null, { stream = null, compressible = true } = {}) {
    const num = this.objects.length;
    this.objects.push({ num, body, stream, compressible });
    return num;
  }

  setObj(num, body, { stream = null, compressible = true } = {}) {
    this.objects[num] = { num, body, stream, compressible };
  }

  ref(num) {
    return `${num} 0 R`;
  }

  embedFont(fontObj, { stemV = 80, corruptToUnicode = null } = {}) {
    // FontFile2 stream
    const fontFileRef = this.allocObj(
      `<< /Length ${fontObj.compressedBuffer.length} /Length1 ${fontObj.rawLength} /Filter /FlateDecode >>`,
      { stream: fontObj.compressedBuffer, compressible: false }
    );

    // FontDescriptor
    const fdRef = this.allocObj(
      `<< /Type /FontDescriptor /FontName /${fontObj.psName} /Flags 32 /FontBBox [${fontObj.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${fontObj.ascent} /Descent ${fontObj.descent} /CapHeight ${fontObj.capHeight} /StemV ${stemV} /FontFile2 ${this.ref(fontFileRef)} >>`
    );

    // Widths array: [0 [w0 w1 ...]]
    const wArr = `[0 [${fontObj.widths1000.join(' ')}]]`;

    // CIDFontType2
    const cidFontRef = this.allocObj(
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${fontObj.psName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${this.ref(fdRef)} /DW 1000 /W ${wArr} /CIDToGIDMap /Identity >>`
    );

    // ToUnicode CMap
    const cmapStr = fontObj.buildToUnicodeCMap(corruptToUnicode);
    const cmapBuf = zlib.deflateSync(Buffer.from(cmapStr, 'ascii'), { level: 6 });
    const toUnicodeRef = this.allocObj(
      `<< /Length ${cmapBuf.length} /Filter /FlateDecode >>`,
      { stream: cmapBuf, compressible: false }
    );

    // Type0 Font
    const type0Ref = this.allocObj(
      `<< /Type /Font /Subtype /Type0 /BaseFont /${fontObj.psName} /Encoding /Identity-H /DescendantFonts [${this.ref(cidFontRef)}] /ToUnicode ${this.ref(toUnicodeRef)} >>`
    );

    return type0Ref;
  }

  serialize({ catalogNum, infoNum }) {
    const idHash = crypto
      .createHash('sha256')
      .update(this.seed + ':' + this.objects.length)
      .digest('hex')
      .slice(0, 32)
      .toUpperCase();
    const idArray = `[<${idHash}> <${idHash}>]`;

    if (!this.profile.useObjStm) {
      return this._serializeClassic({ catalogNum, infoNum, idArray });
    }
    return this._serializeObjStm({ catalogNum, infoNum, idArray });
  }

  _serializeClassic({ catalogNum, infoNum, idArray }) {
    const chunks = [];
    let offset = 0;
    const pushBuf = (b) => {
      chunks.push(b);
      offset += b.length;
    };
    const pushStr = (s) => pushBuf(Buffer.from(s, 'latin1'));

    pushBuf(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const offsets = new Array(this.objects.length).fill(0);
    for (let i = 1; i < this.objects.length; i++) {
      const obj = this.objects[i];
      offsets[i] = offset;
      pushStr(`${i} 0 obj\n${obj.body}\n`);
      if (obj.stream !== null) {
        pushStr('stream\n');
        pushBuf(obj.stream);
        pushStr('\nendstream\n');
      }
      pushStr('endobj\n');
    }

    const xrefOffset = offset;
    pushStr(`xref\n0 ${this.objects.length}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i < this.objects.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(
      `trailer\n<< /Size ${this.objects.length} /Root ${this.ref(catalogNum)} /Info ${this.ref(infoNum)} /ID ${idArray} >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );

    return Buffer.concat(chunks);
  }

  _serializeObjStm({ catalogNum, infoNum, idArray }) {
    // Partition objects into compressed (non-stream, not catalog/info) and top-level
    const toCompress = [];
    const topLevel = [];
    for (let i = 1; i < this.objects.length; i++) {
      const obj = this.objects[i];
      if (obj.stream === null && obj.compressible && i !== catalogNum && i !== infoNum) {
        toCompress.push(obj);
      } else {
        topLevel.push(obj);
      }
    }

    // Create /ObjStm streams in batches of 75
    const objStmRecords = []; // { objStmNum, entries: [{num, indexInStm}] }
    const objStmMapping = new Map(); // objNum -> { stmNum, idx }
    const batchSize = 75;

    for (let b = 0; b < toCompress.length; b += batchSize) {
      const batch = toCompress.slice(b, b + batchSize);
      const headerParts = [];
      const bodyParts = [];
      let relOffset = 0;
      for (let j = 0; j < batch.length; j++) {
        const o = batch[j];
        const text = o.body + '\n';
        headerParts.push(`${o.num} ${relOffset}`);
        bodyParts.push(text);
        relOffset += Buffer.byteLength(text, 'latin1');
      }
      const headerStr = headerParts.join(' ') + '\n';
      const fullUncompressed = Buffer.from(headerStr + bodyParts.join(''), 'latin1');
      const compressed = zlib.deflateSync(fullUncompressed, { level: 6 });
      const first = Buffer.byteLength(headerStr, 'latin1');
      const stmNum = this.allocObj(
        `<< /Type /ObjStm /N ${batch.length} /First ${first} /Length ${compressed.length} /Filter /FlateDecode >>`,
        { stream: compressed, compressible: false }
      );
      topLevel.push(this.objects[stmNum]);
      for (let j = 0; j < batch.length; j++) {
        objStmMapping.set(batch[j].num, { stmNum, idx: j });
      }
      objStmRecords.push({ stmNum, count: batch.length });
    }

    // Allocate XRef stream object number
    const xrefObjNum = this.objects.length;
    const totalSize = xrefObjNum + 1;

    const chunks = [];
    let offset = 0;
    const pushBuf = (b) => {
      chunks.push(b);
      offset += b.length;
    };
    const pushStr = (s) => pushBuf(Buffer.from(s, 'latin1'));

    pushBuf(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const topOffsets = new Map();
    topLevel.sort((a, b) => a.num - b.num);
    for (const obj of topLevel) {
      topOffsets.set(obj.num, offset);
      pushStr(`${obj.num} 0 obj\n${obj.body}\n`);
      if (obj.stream !== null) {
        pushStr('stream\n');
        pushBuf(obj.stream);
        pushStr('\nendstream\n');
      }
      pushStr('endobj\n');
    }

    const xrefOffset = offset;
    topOffsets.set(xrefObjNum, xrefOffset);

    // Build XRef stream data with /W [1 4 2] (7 bytes per entry)
    const xrefRaw = Buffer.alloc(totalSize * 7);
    // Entry 0: free, next=0, gen=65535
    xrefRaw.writeUInt8(0, 0);
    xrefRaw.writeUInt32BE(0, 1);
    xrefRaw.writeUInt16BE(65535, 5);

    for (let i = 1; i < totalSize; i++) {
      const base = i * 7;
      if (objStmMapping.has(i)) {
        const { stmNum, idx } = objStmMapping.get(i);
        xrefRaw.writeUInt8(2, base);
        xrefRaw.writeUInt32BE(stmNum, base + 1);
        xrefRaw.writeUInt16BE(idx, base + 5);
      } else {
        const off = topOffsets.get(i);
        xrefRaw.writeUInt8(1, base);
        xrefRaw.writeUInt32BE(off, base + 1);
        xrefRaw.writeUInt16BE(0, base + 5);
      }
    }

    const xrefComp = zlib.deflateSync(xrefRaw, { level: 6 });
    pushStr(
      `${xrefObjNum} 0 obj\n<< /Type /XRef /Size ${totalSize} /W [1 4 2] /Root ${this.ref(catalogNum)} /Info ${this.ref(infoNum)} /ID ${idArray} /Filter /FlateDecode /Length ${xrefComp.length} >>\nstream\n`
    );
    pushBuf(xrefComp);
    pushStr(`\nendstream\nendobj\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return Buffer.concat(chunks);
  }
}
