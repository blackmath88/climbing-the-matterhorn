import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

/**
 * Format a PDF number cleanly without floating-point noise.
 */
export function fmtNum(n) {
  if (Number.isInteger(n)) return String(n);
  const s = n.toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

/**
 * Encode a JavaScript string as a PDF text string (UTF-16BE with BOM for non-ASCII,
 * or escaped literal ASCII string for pure printable ASCII).
 */
export function pdfString(str) {
  let isAscii = true;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) {
      isAscii = false;
      break;
    }
  }
  if (isAscii) {
    const escaped = str
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
    return `(${escaped})`;
  }
  // UTF-16BE with BOM FEFF
  let hex = 'FEFF';
  for (let i = 0; i < str.length; i++) {
    hex += str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

/**
 * Escape XML text for XMP metadata.
 */
function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Escape a PDF Name (for custom role-map tags or standard names).
 */
export function pdfName(name) {
  return '/' + String(name).replace(/[^A-Za-z0-9._-]/g, (ch) => {
    return '#' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
  });
}

/**
 * Serialize a PDF attribute dictionary (for /A on StructElem).
 */
function serializeAttrValue(v) {
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'string') {
    if (v.startsWith('/')) return v;
    return pdfString(v);
  }
  if (Array.isArray(v)) {
    return '[' + v.map(serializeAttrValue).join(' ') + ']';
  }
  if (v && typeof v === 'object') {
    const parts = [];
    for (const [k, val] of Object.entries(v)) {
      if (val === undefined) continue;
      parts.push(`${pdfName(k)} ${serializeAttrValue(val)}`);
    }
    return `<< ${parts.join(' ')} >>`;
  }
  return 'null';
}

function serializeAttrDict(attr) {
  if (Array.isArray(attr)) {
    return '[' + attr.map(serializeAttrDict).join(' ') + ']';
  }
  const nameKeys = new Set([
    'O', 'Scope', 'Placement', 'WritingMode', 'ListNumbering',
    'Role', 'checked', 'TextAlign', 'BlockAlign', 'InlineAlign',
  ]);
  const parts = [];
  for (const [k, v] of Object.entries(attr)) {
    if (v === undefined) continue;
    if (nameKeys.has(k) && typeof v === 'string' && !v.startsWith('/')) {
      parts.push(`${pdfName(k)} ${pdfName(v)}`);
    } else {
      parts.push(`${pdfName(k)} ${serializeAttrValue(v)}`);
    }
  }
  return `<< ${parts.join(' ')} >>`;
}

/**
 * Build a /ToUnicode CMap stream for used GID -> Unicode mappings.
 */
function buildToUnicodeCMap(usedGids) {
  const entries = [...usedGids.entries()].sort((a, b) => a[0] - b[0]);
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
      const gHex = gid.toString(16).toUpperCase().padStart(4, '0');
      const uHex = cp.toString(16).toUpperCase().padStart(4, '0');
      lines.push(`<${gHex}> <${uHex}>`);
    }
    lines.push('endbfchar');
  }
  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
  return lines.join('\n') + '\n';
}

/**
 * Build /W array for CIDFontType2 from used GIDs and font widths.
 */
function buildWidthsArray(font, usedGids) {
  const gids = [...usedGids.keys()].sort((a, b) => a - b);
  if (gids.length === 0) return '[]';
  const parts = [];
  let i = 0;
  while (i < gids.length) {
    const start = gids[i];
    const run = [font.widths[start]];
    let cur = start;
    while (i + 1 < gids.length && gids[i + 1] === cur + 1) {
      i++;
      cur = gids[i];
      run.push(font.widths[cur]);
    }
    parts.push(`${start} [${run.join(' ')}]`);
    i++;
  }
  return `[${parts.join(' ')}]`;
}

/**
 * Build XMP metadata packet for PDF/UA-1.
 */
function buildXmpPacket({ title, lang, author, subject, producer, creator, dateIso }) {
  const t = xmlEscape(title);
  const l = xmlEscape(lang || 'en');
  const a = xmlEscape(author || 'Editorial Office');
  const s = xmlEscape(subject || '');
  const p = xmlEscape(producer || 'Typeset Engine 1.2');
  const c = xmlEscape(creator || 'Document Layout');
  const d = xmlEscape(dateIso || '2026-06-15T10:00:00Z');
  const subjectBlock = s
    ? `      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${s}</rdf:li></rdf:Alt></dc:description>\n`
    : '';
  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '    <rdf:Description rdf:about=""',
    '      xmlns:dc="http://purl.org/dc/elements/1.1/"',
    '      xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    '      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"',
    '      xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">',
    '      <pdfuaid:part>1</pdfuaid:part>',
    `      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${t}</rdf:li></rdf:Alt></dc:title>`,
    `      <dc:creator><rdf:Seq><rdf:li>${a}</rdf:li></rdf:Seq></dc:creator>`,
    `      <dc:language><rdf:Bag><rdf:li>${l}</rdf:li></rdf:Bag></dc:language>`,
    subjectBlock.trimEnd(),
    `      <xmp:CreateDate>${d}</xmp:CreateDate>`,
    `      <xmp:ModifyDate>${d}</xmp:ModifyDate>`,
    `      <xmp:CreatorTool>${c}</xmp:CreatorTool>`,
    `      <pdf:Producer>${p}</pdf:Producer>`,
    '    </rdf:Description>',
    '  </rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
  ].filter(Boolean).join('\n') + '\n';
}

/**
 * Assemble a complete, deterministic PDF 1.7 document buffer from a structured spec.
 *
 * spec = {
 *   title, lang, author, subject, producer, creator, dateIso,
 *   fonts: { F1: ttfFont, F2: ttfFont },
 *   pages: [
 *     {
 *       width, height,
 *       content: string, // PDF content stream operators
 *       usedGids: { F1: Map, F2: Map },
 *       annots: [ { subtype, rect, contents, uri, dest, flags, color, border, name, appearance, structParentKey, ... } ],
 *       hasTabsS: boolean, // auto-enabled if annots.length > 0
 *     }
 *   ],
 *   structTree: { tag: 'Document', lang?, children: [...] },
 *   roleMap: { ... },
 *   options: {
 *     objectStreams: false,
 *     useMCR: false,
 *     parentTreeKids: false,
 *     inheritedResources: false,
 *     compressStreams: true,
 *   }
 * }
 */
export function writePdf(spec) {
  const opts = {
    objectStreams: false,
    useMCR: false,
    parentTreeKids: false,
    inheritedResources: false,
    compressStreams: true,
    ...(spec.options || {}),
  };

  // Object store: id (1-based) -> { body: string, stream?: Buffer, compressible: boolean }
  const objects = [];
  const alloc = () => {
    const id = objects.length + 1;
    objects.push(null);
    return id;
  };
  const setObj = (id, body, { stream = null, compressible = true } = {}) => {
    objects[id - 1] = { id, body, stream, compressible: stream ? false : compressible };
  };
  const addObj = (body, extra) => {
    const id = alloc();
    setObj(id, body, extra);
    return id;
  };

  const catalogId = alloc();
  const pagesId = alloc();
  const infoId = alloc();
  const metadataId = alloc();
  const structTreeRootId = alloc();
  const parentTreeId = alloc();

  // Merge usedGids across all pages per font key
  const fontKeys = Object.keys(spec.fonts);
  const fontObjIds = {};
  for (const fk of fontKeys) {
    const font = spec.fonts[fk];
    const merged = new Map();
    // Always include space (U+0020) so /W and ToUnicode are never empty
    merged.set(font.getGid(0x20), 0x20);
    for (const p of spec.pages) {
      const m = p.usedGids?.[fk];
      if (m) {
        for (const [gid, cp] of m.entries()) merged.set(gid, cp);
      }
    }

    const fontFileData = opts.compressStreams ? deflateSync(font.rawBytes) : font.rawBytes;
    const fontFileDict = opts.compressStreams
      ? `<< /Length ${fontFileData.length} /Length1 ${font.rawBytes.length} /Filter /FlateDecode >>`
      : `<< /Length ${fontFileData.length} /Length1 ${font.rawBytes.length} >>`;
    const fontFileId = addObj(fontFileDict, { stream: fontFileData, compressible: false });

    const toUnicodeStr = buildToUnicodeCMap(merged);
    const toUnicodeRaw = Buffer.from(toUnicodeStr, 'ascii');
    const toUnicodeData = opts.compressStreams ? deflateSync(toUnicodeRaw) : toUnicodeRaw;
    const toUnicodeDict = opts.compressStreams
      ? `<< /Length ${toUnicodeData.length} /Filter /FlateDecode >>`
      : `<< /Length ${toUnicodeData.length} >>`;
    const toUnicodeId = addObj(toUnicodeDict, { stream: toUnicodeData, compressible: false });

    const isBold = font.psName.toLowerCase().includes('bold');
    const stemV = isBold ? 120 : 80;
    const flags = 32; // Nonsymbolic
    const fdId = addObj(
      `<< /Type /FontDescriptor /FontName /${font.psName} /Flags ${flags} ` +
        `/FontBBox [${font.bbox.join(' ')}] /ItalicAngle 0 ` +
        `/Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} ` +
        `/StemV ${stemV} /FontFile2 ${fontFileId} 0 R >>`
    );

    const wArray = buildWidthsArray(font, merged);
    const cidFontId = addObj(
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${font.psName} ` +
        `/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ` +
        `/FontDescriptor ${fdId} 0 R /DW 500 /W ${wArray} /CIDToGIDMap /Identity >>`
    );

    const type0Id = addObj(
      `<< /Type /Font /Subtype /Type0 /BaseFont /${font.psName} ` +
        `/Encoding /Identity-H /DescendantFonts [${cidFontId} 0 R] ` +
        `/ToUnicode ${toUnicodeId} 0 R >>`
    );
    fontObjIds[fk] = type0Id;
  }

  const fontResDict =
    '<< ' + fontKeys.map((fk) => `/${fk} ${fontObjIds[fk]} 0 R`).join(' ') + ' >>';
  const resourcesDict = `<< /Font ${fontResDict} /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] >>`;

  // Allocate page IDs first so annotations/links and struct elems can reference them
  const pageIds = spec.pages.map(() => alloc());

  // Track ParentTree entries:
  // Key 0..pages.length-1 -> array of StructElem refs indexed by MCID
  // Key pages.length+ -> single StructElem ref for each annotation (by annotKey)
  const pageMcidOwners = spec.pages.map(() => new Map());
  let nextStructParent = spec.pages.length;

  // Build annotations per page
  const annotIdByKey = new Map();
  const annotStructParentByKey = new Map();
  const pageAnnotIds = spec.pages.map(() => []);
  const annotOwners = new Map(); // structParentInt -> structElemId

  for (let pi = 0; pi < spec.pages.length; pi++) {
    const page = spec.pages[pi];
    for (const a of page.annots || []) {
      const aid = alloc();
      pageAnnotIds[pi].push(aid);
      const sp = nextStructParent++;
      if (a.key) {
        annotIdByKey.set(a.key, { id: aid, pageIndex: pi, sp });
        annotStructParentByKey.set(a.key, sp);
      }

      // Optional appearance stream
      let apEntry = '';
      if (a.appearance) {
        const apRaw = Buffer.from(a.appearance.content, 'latin1');
        const apData = opts.compressStreams ? deflateSync(apRaw) : apRaw;
        const apFilter = opts.compressStreams ? ' /Filter /FlateDecode' : '';
        const apId = addObj(
          `<< /Type /XObject /Subtype /Form /BBox [${a.appearance.bbox.map(fmtNum).join(' ')}] ` +
            `/Resources ${resourcesDict} /Length ${apData.length}${apFilter} >>`,
          { stream: apData, compressible: false }
        );
        apEntry = ` /AP << /N ${apId} 0 R >>`;
      }

      const rectStr = `[${a.rect.map(fmtNum).join(' ')}]`;
      const parts = [
        '/Type /Annot',
        `/Subtype ${pdfName(a.subtype)}`,
        `/Rect ${rectStr}`,
        `/P ${pageIds[pi]} 0 R`,
        `/F ${a.flags ?? 4}`,
        `/StructParent ${sp}`,
      ];
      if (a.contents !== undefined) parts.push(`/Contents ${pdfString(a.contents)}`);
      if (a.border) parts.push(`/Border [${a.border.map(fmtNum).join(' ')}]`);
      if (a.color) parts.push(`/C [${a.color.map(fmtNum).join(' ')}]`);
      if (a.name) parts.push(`/Name ${pdfName(a.name)}`);
      if (a.author) parts.push(`/T ${pdfString(a.author)}`);
      if (a.da) parts.push(`/DA ${pdfString(a.da)}`);
      if (a.uri) {
        parts.push(`/A << /Type /Action /S /URI /URI ${pdfString(a.uri)} >>`);
      } else if (a.destPageIndex !== undefined) {
        const destY = a.destY !== undefined ? fmtNum(a.destY) : 'null';
        parts.push(`/Dest [${pageIds[a.destPageIndex]} 0 R /XYZ null ${destY} null]`);
      }
      if (apEntry) parts.push(apEntry.trim());

      setObj(aid, `<< ${parts.join(' ')} >>`);
    }
  }

  // Emit pages & content streams
  for (let pi = 0; pi < spec.pages.length; pi++) {
    const page = spec.pages[pi];
    const contentRaw = Buffer.from(page.content, 'latin1');
    const contentData = opts.compressStreams ? deflateSync(contentRaw) : contentRaw;
    const contentDict = opts.compressStreams
      ? `<< /Length ${contentData.length} /Filter /FlateDecode >>`
      : `<< /Length ${contentData.length} >>`;
    const contentId = addObj(contentDict, { stream: contentData, compressible: false });

    const pageParts = [
      '/Type /Page',
      `/Parent ${pagesId} 0 R`,
      `/MediaBox [0 0 ${fmtNum(page.width)} ${fmtNum(page.height)}]`,
      `/Contents ${contentId} 0 R`,
      `/StructParents ${pi}`,
    ];
    if (!opts.inheritedResources) {
      pageParts.push(`/Resources ${resourcesDict}`);
    }
    if (pageAnnotIds[pi].length > 0) {
      pageParts.push(`/Annots [${pageAnnotIds[pi].map((id) => `${id} 0 R`).join(' ')}]`);
      pageParts.push('/Tabs /S');
    } else if (page.hasTabsS) {
      pageParts.push('/Tabs /S');
    }
    setObj(pageIds[pi], `<< ${pageParts.join(' ')} >>`);
  }

  // Pages root
  const pagesParts = [
    '/Type /Pages',
    `/Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}]`,
    `/Count ${pageIds.length}`,
  ];
  if (opts.inheritedResources) {
    pagesParts.push(`/Resources ${resourcesDict}`);
  }
  setObj(pagesId, `<< ${pagesParts.join(' ')} >>`);

  // Build Structure Tree recursively
  let autoNoteIdx = 1;
  function emitStructNode(node, parentId) {
    const id = alloc();
    const kItems = [];
    let commonPageIndex = null;
    let mixedPages = false;

    for (const child of node.children || []) {
      if (child.type === 'mcid') {
        pageMcidOwners[child.pageIndex].set(child.mcid, id);
        if (opts.useMCR) {
          kItems.push(`<< /Type /MCR /Pg ${pageIds[child.pageIndex]} 0 R /MCID ${child.mcid} >>`);
        } else {
          if (commonPageIndex === null) commonPageIndex = child.pageIndex;
          else if (commonPageIndex !== child.pageIndex) mixedPages = true;
          kItems.push({ kind: 'mcid', pageIndex: child.pageIndex, mcid: child.mcid });
        }
      } else if (child.type === 'objr') {
        const info = annotIdByKey.get(child.annotKey);
        if (!info) throw new Error(`Unknown annotation key for OBJR: ${child.annotKey}`);
        annotOwners.set(info.sp, id);
        kItems.push(`<< /Type /OBJR /Obj ${info.id} 0 R /Pg ${pageIds[info.pageIndex]} 0 R >>`);
      } else {
        const childId = emitStructNode(child, id);
        kItems.push(`${childId} 0 R`);
      }
    }

    // Resolve bare integer MCIDs vs MCRs if mixedPages
    const resolvedK = kItems.map((item) => {
      if (typeof item === 'string') return item;
      if (mixedPages) {
        return `<< /Type /MCR /Pg ${pageIds[item.pageIndex]} 0 R /MCID ${item.mcid} >>`;
      }
      return String(item.mcid);
    });

    const parts = [
      '/Type /StructElem',
      `/S ${pdfName(node.tag)}`,
      `/P ${parentId} 0 R`,
    ];
    if (!opts.useMCR && !mixedPages && commonPageIndex !== null) {
      parts.push(`/Pg ${pageIds[commonPageIndex]} 0 R`);
    }
    if (node.lang) parts.push(`/Lang ${pdfString(node.lang)}`);
    if (node.alt !== undefined) parts.push(`/Alt ${pdfString(node.alt)}`);
    if (node.actualText !== undefined) parts.push(`/ActualText ${pdfString(node.actualText)}`);
    if (node.idStr) {
      parts.push(`/ID ${pdfString(node.idStr)}`);
    } else if (node.tag === 'Note') {
      parts.push(`/ID ${pdfString(`note-${autoNoteIdx++}`)}`);
    }
    if (node.attrs) parts.push(`/A ${serializeAttrDict(node.attrs)}`);

    if (resolvedK.length === 1) {
      parts.push(`/K ${resolvedK[0]}`);
    } else if (resolvedK.length > 1) {
      parts.push(`/K [${resolvedK.join(' ')}]`);
    }

    setObj(id, `<< ${parts.join(' ')} >>`);
    return id;
  }

  const rootElemId = emitStructNode(spec.structTree, structTreeRootId);

  // Build ParentTree (either flat /Nums or /Kids tree)
  const parentEntries = [];
  for (let pi = 0; pi < spec.pages.length; pi++) {
    const map = pageMcidOwners[pi];
    const maxMcid = map.size > 0 ? Math.max(...map.keys()) : -1;
    const arr = [];
    for (let m = 0; m <= maxMcid; m++) {
      const owner = map.get(m);
      arr.push(owner ? `${owner} 0 R` : 'null');
    }
    parentEntries.push({ key: pi, val: `[${arr.join(' ')}]` });
  }
  const sortedAnnotKeys = [...annotOwners.keys()].sort((a, b) => a - b);
  for (const sp of sortedAnnotKeys) {
    parentEntries.push({ key: sp, val: `${annotOwners.get(sp)} 0 R` });
  }

  if (opts.parentTreeKids && parentEntries.length >= 2) {
    const mid = Math.ceil(parentEntries.length / 2);
    const left = parentEntries.slice(0, mid);
    const right = parentEntries.slice(mid);
    const leftNums = left.map((e) => `${e.key} ${e.val}`).join(' ');
    const rightNums = right.map((e) => `${e.key} ${e.val}`).join(' ');
    const leftId = addObj(
      `<< /Limits [${left[0].key} ${left[left.length - 1].key}] /Nums [${leftNums}] >>`
    );
    const rightId = addObj(
      `<< /Limits [${right[0].key} ${right[right.length - 1].key}] /Nums [${rightNums}] >>`
    );
    setObj(parentTreeId, `<< /Kids [${leftId} 0 R ${rightId} 0 R] >>`);
  } else {
    const nums = parentEntries.map((e) => `${e.key} ${e.val}`).join(' ');
    setObj(parentTreeId, `<< /Nums [${nums}] >>`);
  }

  // StructTreeRoot
  const strParts = [
    '/Type /StructTreeRoot',
    `/K ${rootElemId} 0 R`,
    `/ParentTree ${parentTreeId} 0 R`,
    `/ParentTreeNextKey ${nextStructParent}`,
  ];
  if (spec.roleMap && Object.keys(spec.roleMap).length > 0) {
    const rm = Object.entries(spec.roleMap)
      .map(([k, v]) => `${pdfName(k)} ${pdfName(v)}`)
      .join(' ');
    strParts.push(`/RoleMap << ${rm} >>`);
  }
  setObj(structTreeRootId, `<< ${strParts.join(' ')} >>`);

  // XMP Metadata (uncompressed per PDF/UA-1 & PDF/A convention)
  const xmpStr = buildXmpPacket({
    title: spec.xmpTitle ?? spec.title,
    lang: spec.lang,
    author: spec.author,
    subject: spec.subject,
    producer: spec.producer,
    creator: spec.creator,
    dateIso: spec.dateIso,
  });
  const xmpBuf = Buffer.from(xmpStr, 'utf8');
  setObj(
    metadataId,
    `<< /Type /Metadata /Subtype /XML /Length ${xmpBuf.length} >>`,
    { stream: xmpBuf, compressible: false }
  );

  // Info dictionary
  const pdfDate = 'D:20260615100000Z';
  const infoParts = [
    `/Title ${pdfString(spec.infoTitle ?? spec.title)}`,
    `/Author ${pdfString(spec.author || 'Editorial Office')}`,
    `/Creator ${pdfString(spec.creator || 'Document Layout')}`,
    `/Producer ${pdfString(spec.producer || 'Typeset Engine 1.2')}`,
    `/CreationDate (${pdfDate})`,
    `/ModDate (${pdfDate})`,
  ];
  if (spec.subject) infoParts.push(`/Subject ${pdfString(spec.subject)}`);
  setObj(infoId, `<< ${infoParts.join(' ')} >>`, { compressible: false });

  // Catalog
  const catParts = [
    '/Type /Catalog',
    `/Pages ${pagesId} 0 R`,
    `/Lang ${pdfString(spec.lang || 'en')}`,
    '/MarkInfo << /Marked true >>',
    '/ViewerPreferences << /DisplayDocTitle true >>',
    `/StructTreeRoot ${structTreeRootId} 0 R`,
    `/Metadata ${metadataId} 0 R`,
  ];
  setObj(catalogId, `<< ${catParts.join(' ')} >>`, { compressible: false });

  // Deterministic file ID
  const idHash = createHash('sha256')
    .update(String(spec.title || ''))
    .update(String(spec.lang || ''))
    .update(String(spec.pages.length))
    .update(JSON.stringify(opts))
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();

  // Serialize PDF
  const chunks = [];
  let offset = 0;
  const pushBuf = (b) => {
    chunks.push(b);
    offset += b.length;
  };
  const pushStr = (s) => pushBuf(Buffer.from(s, 'latin1'));

  pushBuf(Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1'));

  if (!opts.objectStreams) {
    // Classic xref table
    const offsets = new Array(objects.length + 1).fill(0);
    for (const obj of objects) {
      offsets[obj.id] = offset;
      pushStr(`${obj.id} 0 obj\n${obj.body}`);
      if (obj.stream) {
        pushStr('\nstream\n');
        pushBuf(obj.stream);
        pushStr('\nendstream');
      }
      pushStr('\nendobj\n');
    }

    const xrefOffset = offset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i++) {
      pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R ` +
        `/ID [<${idHash}> <${idHash}>] >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );
  } else {
    // Compressed Object Streams (/ObjStm) + Cross-Reference Stream (/XRef)
    const directObjs = [];
    const compressedObjs = [];
    for (const obj of objects) {
      if (obj.compressible && !obj.stream) {
        compressedObjs.push(obj);
      } else {
        directObjs.push(obj);
      }
    }

    // Reserve IDs for ObjStm(s) and XRef stream
    const OBJSTM_CHUNK = 80;
    const objStmSpecs = [];
    for (let i = 0; i < compressedObjs.length; i += OBJSTM_CHUNK) {
      const group = compressedObjs.slice(i, i + OBJSTM_CHUNK);
      const stmId = alloc();
      objStmSpecs.push({ stmId, group });
    }
    const xrefId = alloc();
    const totalSize = objects.length + 1; // 0..xrefId

    // xref entries: { type: 0|1|2, f2, f3 }
    const xrefEntries = new Array(totalSize);
    xrefEntries[0] = { type: 0, f2: 0, f3: 65535 };

    // Write direct objects
    for (const obj of directObjs) {
      xrefEntries[obj.id] = { type: 1, f2: offset, f3: 0 };
      pushStr(`${obj.id} 0 obj\n${obj.body}`);
      if (obj.stream) {
        pushStr('\nstream\n');
        pushBuf(obj.stream);
        pushStr('\nendstream');
      }
      pushStr('\nendobj\n');
    }

    // Write ObjStm objects
    for (const { stmId, group } of objStmSpecs) {
      const headerParts = [];
      const bodyParts = [];
      let relOff = 0;
      for (let idx = 0; idx < group.length; idx++) {
        const obj = group[idx];
        xrefEntries[obj.id] = { type: 2, f2: stmId, f3: idx };
        headerParts.push(`${obj.id} ${relOff}`);
        const b = obj.body + '\n';
        bodyParts.push(b);
        relOff += Buffer.byteLength(b, 'latin1');
      }
      const headerStr = headerParts.join(' ') + '\n';
      const first = Buffer.byteLength(headerStr, 'latin1');
      const raw = Buffer.from(headerStr + bodyParts.join(''), 'latin1');
      const comp = deflateSync(raw);

      xrefEntries[stmId] = { type: 1, f2: offset, f3: 0 };
      pushStr(
        `${stmId} 0 obj\n<< /Type /ObjStm /N ${group.length} /First ${first} ` +
          `/Length ${comp.length} /Filter /FlateDecode >>\nstream\n`
      );
      pushBuf(comp);
      pushStr('\nendstream\nendobj\n');
    }

    // Write XRef stream
    const xrefOffset = offset;
    xrefEntries[xrefId] = { type: 1, f2: xrefOffset, f3: 0 };

    // /W [1 4 2] => 7 bytes per entry
    const xrefRaw = Buffer.alloc(totalSize * 7);
    for (let i = 0; i < totalSize; i++) {
      const e = xrefEntries[i] || { type: 0, f2: 0, f3: 0 };
      const p = i * 7;
      xrefRaw.writeUInt8(e.type, p);
      xrefRaw.writeUInt32BE(e.f2 >>> 0, p + 1);
      xrefRaw.writeUInt16BE(e.f3 & 0xffff, p + 5);
    }
    const xrefComp = deflateSync(xrefRaw);
    pushStr(
      `${xrefId} 0 obj\n<< /Type /XRef /Size ${totalSize} /W [1 4 2] ` +
        `/Root ${catalogId} 0 R /Info ${infoId} 0 R /ID [<${idHash}> <${idHash}>] ` +
        `/Length ${xrefComp.length} /Filter /FlateDecode >>\nstream\n`
    );
    pushBuf(xrefComp);
    pushStr(`\nendstream\nendobj\nstartxref\n${xrefOffset}\n%%EOF\n`);
  }

  return Buffer.concat(chunks);
}
