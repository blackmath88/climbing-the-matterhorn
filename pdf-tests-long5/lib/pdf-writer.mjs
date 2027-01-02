import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { buildToUnicodeCMap, buildWidthArray } from './ttf.mjs';

export function pdfName(s) {
  return '/' + s.replace(/[^\x21-\x7E]/g, (c) => '#' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
}

export function pdfString(str) {
  // Always encode non-ASCII as UTF-16BE with BOM for full PDF/UA-1 compatibility
  let ascii = true;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x20 || c > 0x7E) { ascii = false; break; }
  }
  if (ascii) {
    return '(' + str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
  }
  return pdfUtf16Hex(str);
}

export function pdfUtf16Hex(str) {
  const bytes = [0xFE, 0xFF];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes.push((code >> 8) & 0xFF, code & 0xFF);
  }
  return '<' + Buffer.from(bytes).toString('hex').toUpperCase() + '>';
}

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildXmpMetadata({
  title,
  description = '',
  creator = 'Editorial Press',
  lang = 'en',
  includePdfUaId = true,
  includeTitle = true,
  createDate = '2026-10-15T09:00:00Z',
}) {
  const uaNs = includePdfUaId ? ' xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/"' : '';
  const uaBlock = includePdfUaId ? '      <pdfuaid:part>1</pdfuaid:part>\n' : '';
  const titleBlock = includeTitle
    ? `      <dc:title>\n        <rdf:Alt>\n          <rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li>\n        </rdf:Alt>\n      </dc:title>\n`
    : '';
  const descBlock = description
    ? `      <dc:description>\n        <rdf:Alt>\n          <rdf:li xml:lang="x-default">${xmlEscape(description)}</rdf:li>\n        </rdf:Alt>\n      </dc:description>\n`
    : '';
  const creatorBlock = creator
    ? `      <dc:creator>\n        <rdf:Seq>\n          <rdf:li>${xmlEscape(creator)}</rdf:li>\n        </rdf:Seq>\n      </dc:creator>\n`
    : '';

  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"${uaNs}>
      <dc:format>application/pdf</dc:format>
${titleBlock}${descBlock}${creatorBlock}      <xmp:CreateDate>${createDate}</xmp:CreateDate>
      <xmp:ModifyDate>${createDate}</xmp:ModifyDate>
      <xmp:CreatorTool>Typeset Engine 2.4</xmp:CreatorTool>
      <pdf:Producer>Typeset Engine 2.4</pdf:Producer>
${uaBlock}    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

export class PdfDocument {
  constructor(opts = {}) {
    this.opts = {
      title: opts.title || 'Document',
      description: opts.description || '',
      creator: opts.creator || 'Editorial Press',
      lang: opts.lang !== undefined ? opts.lang : 'en',
      seed: opts.seed || 'default-seed',
      compressedObjects: Boolean(opts.compressedObjects),
      multiStreamPages: Boolean(opts.multiStreamPages),
      inheritedResources: Boolean(opts.inheritedResources),
      parentTreeKids: Boolean(opts.parentTreeKids),
      useMcrDicts: Boolean(opts.useMcrDicts),
      unusedParentTreeKey: Boolean(opts.unusedParentTreeKey),
      includePdfUaId: opts.includePdfUaId !== false,
      includeXmp: opts.includeXmp !== false,
      includeXmpTitle: opts.includeXmpTitle !== false,
      displayDocTitle: opts.displayDocTitle !== undefined ? opts.displayDocTitle : true,
      omitDisplayDocTitle: Boolean(opts.omitDisplayDocTitle),
      suspects: Boolean(opts.suspects),
      roleMap: opts.roleMap || null,
      createDate: opts.createDate || '2026-10-15T09:00:00Z',
    };

    this.nextObjNum = 1;
    this.objects = []; // { num, body, stream, compressible }
    this.fonts = new Map(); // alias -> { font, usedGlyphs, refNum }
    this.formXObjects = new Map(); // name -> { refNum }
    this.pages = [];
    this.outlines = [];
    this.acroFormFields = [];
    this.parentTreeEntries = new Map(); // int -> string (PDF array or ref)
    this.nextStructParent = 0;

    // Reserve core root object numbers upfront so they are known during build
    this.catalogNum = this.allocObj();
    this.pagesRootNum = this.allocObj();
    this.structTreeRootNum = this.allocObj();
    // Structure tree root node (Document)
    this.structRoot = this.createStructElem('Document');
  }

  allocObj() {
    return this.nextObjNum++;
  }

  setObj(num, body, stream = null, compressible = true) {
    this.objects.push({ num, body, stream, compressible: stream ? false : compressible });
    return num;
  }

  addObj(body, stream = null, compressible = true) {
    const num = this.allocObj();
    this.setObj(num, body, stream, compressible);
    return num;
  }

  registerFont(alias, font) {
    if (!this.fonts.has(alias)) {
      this.fonts.set(alias, { alias, font, usedGlyphs: new Map(), refNum: this.allocObj() });
    }
    return this.fonts.get(alias);
  }

  encodeFontText(alias, text) {
    const entry = this.fonts.get(alias);
    if (!entry) throw new Error(`Unknown font alias: ${alias}`);
    return entry.font.encodeHex(text, entry.usedGlyphs);
  }

  createStructElem(type, opts = {}) {
    const elem = {
      num: this.allocObj(),
      type,
      parent: null,
      children: [], // struct elems, { type: 'mcid', page, mcid }, { type: 'objr', page, annotNum }
      lang: opts.lang || null,
      alt: opts.alt !== undefined ? opts.alt : null,
      actualText: opts.actualText !== undefined ? opts.actualText : null,
      id: opts.id || null,
      attrs: opts.attrs || null, // array of PDF dict strings or single PDF dict string
      title: opts.title || null,
      pg: opts.pg || null,
      meta: opts.meta || null,
    };
    return elem;
  }

  appendChild(parent, child) {
    if (child && typeof child === 'object' && 'num' in child && 'children' in child) {
      child.parent = parent;
    }
    parent.children.push(child);
    return child;
  }

  addPage({ width = 595.28, height = 841.89, tabs = 'S', omitTabs = false } = {}) {
    const structParent = this.nextStructParent++;
    const page = {
      index: this.pages.length,
      num: this.allocObj(),
      width,
      height,
      tabs,
      omitTabs,
      structParent,
      streams: [[]], // array of arrays of PDF content ops
      annots: [], // { num, dict, structParent, rect }
      mcidOwners: [], // mcid -> structElem
      nextMcid: 0,
      extraXObjects: new Map(),
    };
    this.pages.push(page);
    return page;
  }

  addFormXObject(name, { bbox, ops, resources = null, extraXObjects = null }) {
    const refNum = this.allocObj();
    this.formXObjects.set(name, { name, refNum, bbox, ops, resources, extraXObjects });
    return refNum;
  }

  allocMcid(page, structElem, attachToElem = true) {
    const mcid = page.nextMcid++;
    page.mcidOwners[mcid] = structElem;
    if (attachToElem && structElem) {
      structElem.children.push({ kind: 'mcid', page, mcid });
    }
    return mcid;
  }

  addLinkAnnotation(page, { rect, uri, contents, structElem, omitContents = false, attachObjr = true }) {
    const annotNum = this.allocObj();
    let structParent = null;
    if (attachObjr && structElem) {
      structParent = this.nextStructParent++;
      this.parentTreeEntries.set(structParent, `${structElem.num} 0 R`);
      structElem.children.push({ kind: 'objr', page, annotNum });
    }
    const parts = [
      '/Type /Annot',
      '/Subtype /Link',
      `/Rect [${rect.map((n) => n.toFixed(2)).join(' ')}]`,
      '/Border [0 0 0]',
      '/F 4',
      `/A << /Type /Action /S /URI /URI ${pdfString(uri)} >>`,
      `/P ${page.num} 0 R`,
    ];
    if (!omitContents && contents) {
      parts.push(`/Contents ${pdfString(contents)}`);
    }
    if (structParent !== null) {
      parts.push(`/StructParent ${structParent}`);
    }
    const dict = `<< ${parts.join(' ')} >>`;
    page.annots.push({ num: annotNum, dict, rect });
    return annotNum;
  }

  addTextFieldAnnotation(page, {
    rect,
    name,
    tu,
    value = '',
    fontAlias = 'F1',
    fontSize = 10,
    structElem,
    omitTu = false,
    attachObjr = true,
  }) {
    const annotNum = this.allocObj();
    let structParent = null;
    if (attachObjr && structElem) {
      structParent = this.nextStructParent++;
      this.parentTreeEntries.set(structParent, `${structElem.num} 0 R`);
      structElem.children.push({ kind: 'objr', page, annotNum });
    }
    const w = rect[2] - rect[0];
    const h = rect[3] - rect[1];
    // Build appearance stream (marked as Artifact inside form appearance? No, PDF/UA requires AP stream or clean drawing)
    const apOps = [
      'q',
      '0.97 0.98 0.99 rg',
      `0 0 ${w.toFixed(2)} ${h.toFixed(2)} re f`,
      '0.45 0.50 0.56 RG 0.7 w',
      `0.35 0.35 ${(w - 0.7).toFixed(2)} ${(h - 0.7).toFixed(2)} re S`,
    ];
    if (value) {
      const hex = this.encodeFontText(fontAlias, value);
      apOps.push('BT', `/${fontAlias} ${fontSize} Tf`, '0.1 0.1 0.1 rg', `4 ${(h * 0.28).toFixed(2)} Td`, `${hex} Tj`, 'ET');
    }
    apOps.push('Q');
    const apNum = this.allocObj();
    const apStream = Buffer.from(apOps.join('\n') + '\n', 'utf8');

    const parts = [
      '/Type /Annot',
      '/Subtype /Widget',
      '/FT /Tx',
      `/T ${pdfString(name)}`,
      `/Rect [${rect.map((n) => n.toFixed(2)).join(' ')}]`,
      '/F 4',
      `/V ${pdfString(value)}`,
      `/DV ${pdfString(value)}`,
      `/DA (/${fontAlias} ${fontSize} Tf 0.1 0.1 0.1 rg)`,
      `/AP << /N ${apNum} 0 R >>`,
      `/P ${page.num} 0 R`,
    ];
    if (!omitTu && tu) {
      parts.push(`/TU ${pdfString(tu)}`);
    }
    if (structParent !== null) {
      parts.push(`/StructParent ${structParent}`);
    }
    const dict = `<< ${parts.join(' ')} >>`;
    page.annots.push({ num: annotNum, dict, rect, apNum, apStream, apBBox: [0, 0, w, h] });
    this.acroFormFields.push(annotNum);
    return annotNum;
  }

  addCheckboxAnnotation(page, {
    rect,
    name,
    tu,
    checked = false,
    structElem,
    omitTu = false,
    attachObjr = true,
  }) {
    const annotNum = this.allocObj();
    let structParent = null;
    if (attachObjr && structElem) {
      structParent = this.nextStructParent++;
      this.parentTreeEntries.set(structParent, `${structElem.num} 0 R`);
      structElem.children.push({ kind: 'objr', page, annotNum });
    }
    const w = rect[2] - rect[0];
    const h = rect[3] - rect[1];
    const offNum = this.allocObj();
    const offStream = Buffer.from([
      'q',
      '1 1 1 rg',
      `0 0 ${w.toFixed(2)} ${h.toFixed(2)} re f`,
      '0.30 0.35 0.40 RG 0.9 w',
      `0.45 0.45 ${(w - 0.9).toFixed(2)} ${(h - 0.9).toFixed(2)} re S`,
      'Q',
    ].join('\n') + '\n', 'utf8');

    const yesNum = this.allocObj();
    const yesStream = Buffer.from([
      'q',
      '1 1 1 rg',
      `0 0 ${w.toFixed(2)} ${h.toFixed(2)} re f`,
      '0.20 0.35 0.50 RG 0.9 w',
      `0.45 0.45 ${(w - 0.9).toFixed(2)} ${(h - 0.9).toFixed(2)} re S`,
      '0.12 0.38 0.52 RG 1.4 w',
      `${(w * 0.22).toFixed(2)} ${(h * 0.48).toFixed(2)} m ${(w * 0.42).toFixed(2)} ${(h * 0.26).toFixed(2)} l ${(w * 0.80).toFixed(2)} ${(h * 0.76).toFixed(2)} l S`,
      'Q',
    ].join('\n') + '\n', 'utf8');

    const state = checked ? '/Yes' : '/Off';
    const parts = [
      '/Type /Annot',
      '/Subtype /Widget',
      '/FT /Btn',
      `/T ${pdfString(name)}`,
      `/Rect [${rect.map((n) => n.toFixed(2)).join(' ')}]`,
      '/F 4',
      `/V ${state}`,
      `/AS ${state}`,
      `/AP << /N << /Yes ${yesNum} 0 R /Off ${offNum} 0 R >> >>`,
      `/P ${page.num} 0 R`,
    ];
    if (!omitTu && tu) {
      parts.push(`/TU ${pdfString(tu)}`);
    }
    if (structParent !== null) {
      parts.push(`/StructParent ${structParent}`);
    }
    const dict = `<< ${parts.join(' ')} >>`;
    page.annots.push({
      num: annotNum,
      dict,
      rect,
      apExtra: [
        { num: offNum, stream: offStream, bbox: [0, 0, w, h] },
        { num: yesNum, stream: yesStream, bbox: [0, 0, w, h] },
      ],
    });
    this.acroFormFields.push(annotNum);
    return annotNum;
  }

  addOutline(title, page, yTop) {
    this.outlines.push({ title, page, yTop });
  }

  finalize() {
    const pagesRootNum = this.pagesRootNum;

    // 1. Emit Fonts
    const fontResEntries = [];
    for (const { alias, font, usedGlyphs, refNum } of this.fonts.values()) {
      // Ensure at least space glyph is in usedGlyphs if font registered
      if (usedGlyphs.size === 0) {
        const g = font.glyphForCodePoint(0x20);
        usedGlyphs.set(g, 0x20);
      }
      const compressedTtf = zlib.deflateSync(font.buffer, { level: 6 });
      const fontFileNum = this.addObj(
        `<< /Length ${compressedTtf.length} /Length1 ${font.buffer.length} /Filter /FlateDecode >>`,
        compressedTtf,
        false
      );
      const fdNum = this.addObj(
        `<< /Type /FontDescriptor /FontName /${font.name} /Flags ${font.flags} ` +
        `/FontBBox [${font.bbox.join(' ')}] /ItalicAngle ${font.italicAngle} ` +
        `/Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} ` +
        `/StemV ${font.stemV} /FontFile2 ${fontFileNum} 0 R >>`
      );
      const wArr = buildWidthArray(font, usedGlyphs);
      const cidNum = this.addObj(
        `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${font.name} ` +
        `/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ` +
        `/FontDescriptor ${fdNum} 0 R /DW 1000 /W ${wArr} /CIDToGIDMap /Identity >>`
      );
      const cmapBuf = Buffer.from(buildToUnicodeCMap(usedGlyphs), 'utf8');
      const cmapCompressed = zlib.deflateSync(cmapBuf, { level: 6 });
      const toUnicodeNum = this.addObj(
        `<< /Length ${cmapCompressed.length} /Filter /FlateDecode >>`,
        cmapCompressed,
        false
      );
      this.setObj(
        refNum,
        `<< /Type /Font /Subtype /Type0 /BaseFont /${font.name} /Encoding /Identity-H ` +
        `/DescendantFonts [${cidNum} 0 R] /ToUnicode ${toUnicodeNum} 0 R >>`
      );
      fontResEntries.push(`/${alias} ${refNum} 0 R`);
    }

    const fontResDict = `<< ${fontResEntries.join(' ')} >>`;

    // 2. Emit Form XObjects
    const xobjResEntries = [];
    for (const { name, refNum, bbox, ops, extraXObjects } of this.formXObjects.values()) {
      const xParts = [];
      if (extraXObjects) {
        for (const [xn, xr] of extraXObjects.entries()) {
          xParts.push(`/${xn} ${xr} 0 R`);
        }
      }
      const xDict = xParts.length ? ` /XObject << ${xParts.join(' ')} >>` : '';
      const raw = Buffer.from(ops.join('\n') + '\n', 'utf8');
      const comp = zlib.deflateSync(raw, { level: 6 });
      this.setObj(
        refNum,
        `<< /Type /XObject /Subtype /Form /FormType 1 /BBox [${bbox.map((n) => n.toFixed(2)).join(' ')}] ` +
        `/Resources << /Font ${fontResDict}${xDict} >> /Length ${comp.length} /Filter /FlateDecode >>`,
        comp,
        false
      );
      xobjResEntries.push(`/${name} ${refNum} 0 R`);
    }
    const xobjResDict = xobjResEntries.length ? ` /XObject << ${xobjResEntries.join(' ')} >>` : '';
    const sharedResources = `<< /Font ${fontResDict}${xobjResDict} /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] >>`;

    // 3. Emit Pages & Annotations
    const pageNums = [];
    for (const page of this.pages) {
      pageNums.push(page.num);

      // Build page ParentTree array
      const mcidRefs = [];
      for (let m = 0; m < page.nextMcid; m++) {
        const owner = page.mcidOwners[m];
        mcidRefs.push(owner ? `${owner.num} 0 R` : 'null');
      }
      this.parentTreeEntries.set(page.structParent, `[${mcidRefs.join(' ')}]`);

      // Emit content stream(s)
      const streamNums = [];
      const nonEmptyStreams = page.streams.filter((s) => s.length > 0);
      const streamsToWrite = nonEmptyStreams.length ? nonEmptyStreams : [[]];
      for (const ops of streamsToWrite) {
        const raw = Buffer.from(ops.join('\n') + '\n', 'utf8');
        const comp = zlib.deflateSync(raw, { level: 6 });
        const sNum = this.addObj(
          `<< /Length ${comp.length} /Filter /FlateDecode >>`,
          comp,
          false
        );
        streamNums.push(sNum);
      }

      // Emit annotations and their AP streams
      const annotRefs = [];
      for (const a of page.annots) {
        if (a.apNum) {
          const comp = zlib.deflateSync(a.apStream, { level: 6 });
          this.setObj(
            a.apNum,
            `<< /Type /XObject /Subtype /Form /FormType 1 /BBox [${a.apBBox.map((n) => n.toFixed(2)).join(' ')}] ` +
            `/Resources << /Font ${fontResDict} >> /Length ${comp.length} /Filter /FlateDecode >>`,
            comp,
            false
          );
        }
        if (a.apExtra) {
          for (const ex of a.apExtra) {
            const comp = zlib.deflateSync(ex.stream, { level: 6 });
            this.setObj(
              ex.num,
              `<< /Type /XObject /Subtype /Form /FormType 1 /BBox [${ex.bbox.map((n) => n.toFixed(2)).join(' ')}] ` +
              `/Length ${comp.length} /Filter /FlateDecode >>`,
              comp,
              false
            );
          }
        }
        this.setObj(a.num, a.dict);
        annotRefs.push(`${a.num} 0 R`);
      }

      const contentsVal = streamNums.length === 1
        ? `${streamNums[0]} 0 R`
        : `[${streamNums.map((n) => `${n} 0 R`).join(' ')}]`;
      const pageParts = [
        '/Type /Page',
        `/Parent ${pagesRootNum} 0 R`,
        `/MediaBox [0 0 ${page.width.toFixed(2)} ${page.height.toFixed(2)}]`,
        `/Contents ${contentsVal}`,
        `/StructParents ${page.structParent}`,
      ];
      if (!this.opts.inheritedResources) {
        pageParts.push(`/Resources ${sharedResources}`);
      }
      if (annotRefs.length > 0) {
        pageParts.push(`/Annots [${annotRefs.join(' ')}]`);
      }
      if (!page.omitTabs && page.tabs) {
        pageParts.push(`/Tabs /${page.tabs}`);
      }
      this.setObj(page.num, `<< ${pageParts.join(' ')} >>`);
    }

    const pagesParts = [
      '/Type /Pages',
      `/Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}]`,
      `/Count ${pageNums.length}`,
    ];
    if (this.opts.inheritedResources) {
      pagesParts.push(`/Resources ${sharedResources}`);
    }
    this.setObj(pagesRootNum, `<< ${pagesParts.join(' ')} >>`);

    // 4. Emit Structure Elements & collect IDTree
    const idEntries = [];
    const emitStructElem = (elem, parentRef) => {
      const kItems = [];
      let singlePg = elem.pg;
      for (const ch of elem.children) {
        if (ch && ch.kind === 'mcid') {
          if (this.opts.useMcrDicts || (singlePg && singlePg !== ch.page)) {
            kItems.push(`<< /Type /MCR /Pg ${ch.page.num} 0 R /MCID ${ch.mcid} >>`);
          } else {
            if (!singlePg) singlePg = ch.page;
            kItems.push(`${ch.mcid}`);
          }
        } else if (ch && ch.kind === 'objr') {
          kItems.push(`<< /Type /OBJR /Pg ${ch.page.num} 0 R /Obj ${ch.annotNum} 0 R >>`);
        } else if (ch && typeof ch === 'object' && 'num' in ch) {
          emitStructElem(ch, `${elem.num} 0 R`);
          kItems.push(`${ch.num} 0 R`);
        }
      }
      const parts = [
        '/Type /StructElem',
        `/S ${pdfName(elem.type)}`,
        `/P ${parentRef}`,
      ];
      if (singlePg && !this.opts.useMcrDicts) {
        parts.push(`/Pg ${singlePg.num} 0 R`);
      }
      if (kItems.length === 1) {
        parts.push(`/K ${kItems[0]}`);
      } else if (kItems.length > 1) {
        parts.push(`/K [${kItems.join(' ')}]`);
      }
      if (elem.lang) parts.push(`/Lang ${pdfString(elem.lang)}`);
      if (elem.alt !== null) parts.push(`/Alt ${pdfString(elem.alt)}`);
      if (elem.actualText !== null) parts.push(`/ActualText ${pdfString(elem.actualText)}`);
      if (elem.title) parts.push(`/T ${pdfString(elem.title)}`);
      if (elem.id) {
        parts.push(`/ID ${pdfString(elem.id)}`);
        idEntries.push([elem.id, elem.num]);
      }
      if (elem.attrs) {
        if (Array.isArray(elem.attrs)) {
          parts.push(`/A [${elem.attrs.join(' ')}]`);
        } else {
          parts.push(`/A ${elem.attrs}`);
        }
      }
      this.setObj(elem.num, `<< ${parts.join(' ')} >>`);
    };

    emitStructElem(this.structRoot, `${this.structTreeRootNum} 0 R`);

    // 5. ParentTree (flat or multi-level /Kids, plus optional unused key trap)
    if (this.opts.unusedParentTreeKey) {
      const unusedKey = this.nextStructParent + 5;
      this.parentTreeEntries.set(unusedKey, '[]');
    }
    const sortedParents = [...this.parentTreeEntries.entries()].sort((a, b) => a[0] - b[0]);
    let parentTreeNum;
    if (this.opts.parentTreeKids && sortedParents.length > 2) {
      const mid = Math.ceil(sortedParents.length / 2);
      const left = sortedParents.slice(0, mid);
      const right = sortedParents.slice(mid);
      const leftNum = this.addObj(
        `<< /Limits [${left[0][0]} ${left[left.length - 1][0]}] /Nums [${left.map(([k, v]) => `${k} ${v}`).join(' ')}] >>`
      );
      const rightNum = this.addObj(
        `<< /Limits [${right[0][0]} ${right[right.length - 1][0]}] /Nums [${right.map(([k, v]) => `${k} ${v}`).join(' ')}] >>`
      );
      parentTreeNum = this.addObj(`<< /Kids [${leftNum} 0 R ${rightNum} 0 R] >>`);
    } else {
      parentTreeNum = this.addObj(
        `<< /Nums [${sortedParents.map(([k, v]) => `${k} ${v}`).join(' ')}] >>`
      );
    }

    const maxParentKey = sortedParents.length ? sortedParents[sortedParents.length - 1][0] + 1 : 0;
    const strRootParts = [
      '/Type /StructTreeRoot',
      `/K ${this.structRoot.num} 0 R`,
      `/ParentTree ${parentTreeNum} 0 R`,
      `/ParentTreeNextKey ${maxParentKey}`,
    ];
    if (this.opts.roleMap && Object.keys(this.opts.roleMap).length > 0) {
      const rm = Object.entries(this.opts.roleMap)
        .map(([k, v]) => `${pdfName(k)} ${pdfName(v)}`)
        .join(' ');
      strRootParts.push(`/RoleMap << ${rm} >>`);
    }
    if (idEntries.length > 0) {
      // Sort IDTree entries lexicographically by byte value (PDF 1.7 Table 36)
      idEntries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      const namesArr = idEntries.map(([id, num]) => `${pdfString(id)} ${num} 0 R`).join(' ');
      const idTreeNum = this.addObj(`<< /Names [${namesArr}] >>`);
      strRootParts.push(`/IDTree ${idTreeNum} 0 R`);
    }
    this.setObj(this.structTreeRootNum, `<< ${strRootParts.join(' ')} >>`);

    // 6. Outlines (Bookmarks)
    let outlinesNum = null;
    if (this.outlines.length > 0) {
      outlinesNum = this.allocObj();
      const itemNums = this.outlines.map(() => this.allocObj());
      for (let i = 0; i < this.outlines.length; i++) {
        const o = this.outlines[i];
        const parts = [
          `/Title ${pdfString(o.title)}`,
          `/Parent ${outlinesNum} 0 R`,
          `/Dest [${o.page.num} 0 R /XYZ 0 ${o.yTop.toFixed(2)} null]`,
        ];
        if (i > 0) parts.push(`/Prev ${itemNums[i - 1]} 0 R`);
        if (i + 1 < itemNums.length) parts.push(`/Next ${itemNums[i + 1]} 0 R`);
        this.setObj(itemNums[i], `<< ${parts.join(' ')} >>`);
      }
      this.setObj(
        outlinesNum,
        `<< /Type /Outlines /First ${itemNums[0]} 0 R /Last ${itemNums[itemNums.length - 1]} 0 R /Count ${itemNums.length} >>`
      );
    }

    // 7. XMP Metadata
    let metaNum = null;
    if (this.opts.includeXmp) {
      const xmpStr = buildXmpMetadata({
        title: this.opts.title,
        description: this.opts.description,
        creator: this.opts.creator,
        lang: this.opts.lang || 'en',
        includePdfUaId: this.opts.includePdfUaId,
        includeTitle: this.opts.includeXmpTitle,
        createDate: this.opts.createDate,
      });
      const xmpBuf = Buffer.from(xmpStr, 'utf8');
      metaNum = this.addObj(
        `<< /Type /Metadata /Subtype /XML /Length ${xmpBuf.length} >>`,
        xmpBuf,
        false
      );
    }

    // 8. Catalog
    const catParts = [
      '/Type /Catalog',
      `/Pages ${pagesRootNum} 0 R`,
      `/StructTreeRoot ${this.structTreeRootNum} 0 R`,
      `/MarkInfo << /Marked true${this.opts.suspects ? ' /Suspects true' : ''} >>`,
    ];
    if (this.opts.lang) {
      catParts.push(`/Lang ${pdfString(this.opts.lang)}`);
    }
    if (!this.opts.omitDisplayDocTitle) {
      catParts.push(`/ViewerPreferences << /DisplayDocTitle ${this.opts.displayDocTitle ? 'true' : 'false'} >>`);
    } else {
      catParts.push('/ViewerPreferences << >>');
    }
    if (metaNum) catParts.push(`/Metadata ${metaNum} 0 R`);
    if (outlinesNum) catParts.push(`/Outlines ${outlinesNum} 0 R`);
    if (this.acroFormFields.length > 0) {
      catParts.push(
        `/AcroForm << /Fields [${this.acroFormFields.map((n) => `${n} 0 R`).join(' ')}] ` +
        `/DR << /Font ${fontResDict} >> /NeedAppearances false >>`
      );
    }
    this.setObj(this.catalogNum, `<< ${catParts.join(' ')} >>`, null, false);

    // 9. Serialize PDF (either classic xref or compressed ObjStm + XRef stream)
    const idHash = crypto.createHash('sha256').update(this.opts.seed).digest('hex').slice(0, 32).toUpperCase();
    return this.opts.compressedObjects
      ? this._serializeCompressed(idHash)
      : this._serializeClassic(idHash);
  }

  _serializeClassic(idHash) {
    this.objects.sort((a, b) => a.num - b.num);
    const chunks = [];
    let offset = 0;
    const push = (buf) => {
      const b = typeof buf === 'string' ? Buffer.from(buf, 'latin1') : buf;
      chunks.push(b);
      offset += b.length;
    };

    push('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n');
    const offsets = new Map();
    for (const obj of this.objects) {
      offsets.set(obj.num, offset);
      push(`${obj.num} 0 obj\n${obj.body}\n`);
      if (obj.stream) {
        push('stream\n');
        push(obj.stream);
        push('\nendstream\n');
      }
      push('endobj\n');
    }

    const maxNum = this.nextObjNum;
    const xrefOffset = offset;
    push(`xref\n0 ${maxNum}\n`);
    push('0000000000 65535 f \n');
    for (let i = 1; i < maxNum; i++) {
      const off = offsets.get(i);
      if (off !== undefined) {
        push(`${String(off).padStart(10, '0')} 00000 n \n`);
      } else {
        push('0000000000 65535 f \n');
      }
    }
    push(
      `trailer\n<< /Size ${maxNum} /Root ${this.catalogNum} 0 R /ID [<${idHash}> <${idHash}>] >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`
    );
    return Buffer.concat(chunks);
  }

  _serializeCompressed(idHash) {
    this.objects.sort((a, b) => a.num - b.num);
    const compressedList = [];
    const regularList = [];
    for (const obj of this.objects) {
      if (obj.compressible && !obj.stream) {
        compressedList.push(obj);
      } else {
        regularList.push(obj);
      }
    }

    // Group compressed objects into chunks of up to 80 per ObjStm
    const objStmEntries = new Map(); // objNum -> { stmNum, idx }
    const objStmObjs = [];
    for (let i = 0; i < compressedList.length; i += 80) {
      const chunk = compressedList.slice(i, i + 80);
      const stmNum = this.allocObj();
      const headerParts = [];
      const bodyParts = [];
      let relOff = 0;
      for (let idx = 0; idx < chunk.length; idx++) {
        const o = chunk[idx];
        headerParts.push(`${o.num} ${relOff}`);
        const b = o.body + '\n';
        bodyParts.push(b);
        relOff += Buffer.byteLength(b, 'latin1');
        objStmEntries.set(o.num, { stmNum, idx });
      }
      const headerStr = headerParts.join(' ') + '\n';
      const raw = Buffer.from(headerStr + bodyParts.join(''), 'latin1');
      const comp = zlib.deflateSync(raw, { level: 6 });
      objStmObjs.push({
        num: stmNum,
        body: `<< /Type /ObjStm /N ${chunk.length} /First ${Buffer.byteLength(headerStr, 'latin1')} /Length ${comp.length} /Filter /FlateDecode >>`,
        stream: comp,
      });
    }

    const xrefNum = this.allocObj();
    const allDirect = [...regularList, ...objStmObjs].sort((a, b) => a.num - b.num);

    const chunks = [];
    let offset = 0;
    const push = (buf) => {
      const b = typeof buf === 'string' ? Buffer.from(buf, 'latin1') : buf;
      chunks.push(b);
      offset += b.length;
    };

    push('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n');
    const offsets = new Map();
    for (const obj of allDirect) {
      offsets.set(obj.num, offset);
      push(`${obj.num} 0 obj\n${obj.body}\n`);
      if (obj.stream) {
        push('stream\n');
        push(obj.stream);
        push('\nendstream\n');
      }
      push('endobj\n');
    }

    const xrefOffset = offset;
    offsets.set(xrefNum, xrefOffset);
    const maxNum = this.nextObjNum;

    // Build XRef stream with /W [1 4 2]
    const xrefBuf = Buffer.alloc(maxNum * 7);
    // Entry 0: free
    xrefBuf.writeUInt8(0, 0);
    xrefBuf.writeUInt32BE(0, 1);
    xrefBuf.writeUInt16BE(65535, 5);

    for (let i = 1; i < maxNum; i++) {
      const pos = i * 7;
      if (offsets.has(i)) {
        xrefBuf.writeUInt8(1, pos);
        xrefBuf.writeUInt32BE(offsets.get(i), pos + 1);
        xrefBuf.writeUInt16BE(0, pos + 5);
      } else if (objStmEntries.has(i)) {
        const { stmNum, idx } = objStmEntries.get(i);
        xrefBuf.writeUInt8(2, pos);
        xrefBuf.writeUInt32BE(stmNum, pos + 1);
        xrefBuf.writeUInt16BE(idx, pos + 5);
      } else {
        xrefBuf.writeUInt8(0, pos);
        xrefBuf.writeUInt32BE(0, pos + 1);
        xrefBuf.writeUInt16BE(65535, pos + 5);
      }
    }

    const xrefComp = zlib.deflateSync(xrefBuf, { level: 6 });
    push(
      `${xrefNum} 0 obj\n` +
      `<< /Type /XRef /Size ${maxNum} /W [1 4 2] /Root ${this.catalogNum} 0 R ` +
      `/ID [<${idHash}> <${idHash}>] /Length ${xrefComp.length} /Filter /FlateDecode >>\n` +
      `stream\n`
    );
    push(xrefComp);
    push(`\nendstream\nendobj\nstartxref\n${xrefOffset}\n%%EOF\n`);
    return Buffer.concat(chunks);
  }
}
