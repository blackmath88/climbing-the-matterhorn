// High-level PDF/UA-1 compliant document builder with configurable PDF serialization
// variations (object streams, /MCR, /Kids number trees, inherited resources,
// direct/indirect dicts, nested Form XObjects) and clean mutation hooks for test pairs.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PdfWriter, name, ref, raw, hex, lit, stream, pdfString, utf16Hex } from './pdf.mjs';
import { loadFont } from './ttf.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '..', 'fonts');

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 58;
const CONTENT_W = PAGE_W - 2 * MARGIN_X;

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildXmpPacket({
  title,
  lang = 'en',
  author = 'Editorial Office',
  creator = 'Document Typesetter',
  producer = 'Typesetter 1.0',
  date = '2026-11-15T10:00:00Z',
  pdfuaPart = 1,
  pdfuaNs = 'http://www.aiim.org/pdfua/ns/id/',
  includePdfuaId = true,
  extraRdf = '',
}) {
  const uaSchema = includePdfuaId ? `
    <rdf:Description rdf:about="" xmlns:pdfuaid="${xmlEscape(pdfuaNs)}">
      ${pdfuaPart !== null ? `<pdfuaid:part>${xmlEscape(pdfuaPart)}</pdfuaid:part>` : ''}
    </rdf:Description>` : '';

  const extSchema = `
    <rdf:Description rdf:about=""
      xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/"
      xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#"
      xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
      <pdfaExtension:schemas>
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
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>corr</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>internal</pdfaProperty:category>
                  <pdfaProperty:description>Corrigendum of ISO 14289 standard</pdfaProperty:description>
                </rdf:li>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>rev</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>internal</pdfaProperty:category>
                  <pdfaProperty:description>Revision of ISO 14289 standard</pdfaProperty:description>
                </rdf:li>
              </rdf:Seq>
            </pdfaSchema:property>
          </rdf:li>
        </rdf:Bag>
      </pdfaExtension:schemas>
    </rdf:Description>`;

  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
      <dc:format>application/pdf</dc:format>
      <dc:title>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li>
        </rdf:Alt>
      </dc:title>
      <dc:creator>
        <rdf:Seq>
          <rdf:li>${xmlEscape(author)}</rdf:li>
        </rdf:Seq>
      </dc:creator>
      <dc:language>
        <rdf:Bag>
          <rdf:li>${xmlEscape(lang)}</rdf:li>
        </rdf:Bag>
      </dc:language>
      <xmp:CreatorTool>${xmlEscape(creator)}</xmp:CreatorTool>
      <xmp:CreateDate>${xmlEscape(date)}</xmp:CreateDate>
      <xmp:ModifyDate>${xmlEscape(date)}</xmp:ModifyDate>
      <pdf:Producer>${xmlEscape(producer)}</pdf:Producer>
    </rdf:Description>${uaSchema}${extSchema}${extraRdf}
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

export class UADocument {
  constructor(opts = {}) {
    this.title = opts.title || 'Untitled Document';
    this.lang = opts.lang || 'en';
    this.author = opts.author || 'Municipal Office';
    this.headerText = opts.headerText ?? this.title;
    this.footerPrefix = opts.footerPrefix ?? 'Page';
    this.seed = opts.seed || this.title;
    this.date = opts.date || '2026-11-15T10:00:00Z';

    // Serialization variation knobs
    this.useObjectStreams = Boolean(opts.useObjectStreams);
    this.useMCR = Boolean(opts.useMCR);
    this.useNumberTreeKids = Boolean(opts.useNumberTreeKids);
    this.useInheritedResources = Boolean(opts.useInheritedResources);
    this.useIndirectDicts = Boolean(opts.useIndirectDicts);
    this.useSans = Boolean(opts.useSans);
    this.useWinAnsiFont = Boolean(opts.useWinAnsiFont);

    this.writer = new PdfWriter({ useObjectStreams: this.useObjectStreams, seed: this.seed });

    // Load bundled fonts
    const regFile = this.useSans ? 'LiberationSans-Regular.ttf' : 'Caladea-Regular.ttf';
    const boldFile = this.useSans ? 'LiberationSans-Bold.ttf' : 'Caladea-Bold.ttf';
    const italFile = this.useSans ? 'LiberationSans-Regular.ttf' : 'Caladea-Italic.ttf';

    this.fonts = {
      F1: { ttf: loadFont(path.join(FONTS_DIR, regFile)), used: new Map(), mode: this.useWinAnsiFont ? 'winansi' : 'identity-h' },
      F2: { ttf: loadFont(path.join(FONTS_DIR, boldFile)), used: new Map(), mode: this.useWinAnsiFont ? 'winansi' : 'identity-h' },
      F3: { ttf: loadFont(path.join(FONTS_DIR, italFile)), used: new Map(), mode: this.useWinAnsiFont ? 'winansi' : 'identity-h' },
    };

    // Reserve core refs
    this.catalogRef = this.writer.alloc();
    this.pagesRef = this.writer.alloc();
    this.structTreeRootRef = this.writer.alloc();
    this.docElemRef = this.writer.alloc();
    this.writer.catalogRef = this.catalogRef;

    this.pages = []; // { ref, ops: string[], nextMcid, parentItems: [], annots: [], xobjects: {}, extraFonts: {}, tabs: null, hasAnnot: false }
    this.structElems = []; // { ref, dict }
    this.docChildren = []; // refs under <Document>
    this.roleMap = {}; // custom tag -> standard tag
    this.idTreeEntries = []; // { id: string, ref: PdfRef }
    this.outlines = []; // { title, pageIdx, y }
    this.extraParentTree = []; // { key: number, val: PdfRef } for annotations (/StructParent)
    this.nextAnnotStructParent = 1000;
    this.extraXObjects = {}; // shared XObjects if inherited resources
    this.extraCatalogEntries = {};
    this.xmpOptions = {};
    this.hooks = opts.hooks || {};

    this.curPageIdx = -1;
    this.cursorY = PAGE_H - MARGIN_TOP;
    this.newPage();
  }

  newPage() {
    const pageRef = this.writer.alloc();
    const page = {
      ref: pageRef,
      index: this.pages.length,
      ops: [],
      nextMcid: 0,
      parentItems: [], // indexed by MCID -> structElemRef
      annots: [],
      xobjects: {},
      extraFonts: {},
      hasAnnot: false,
      tabs: null,
    };
    this.pages.push(page);
    this.curPageIdx = page.index;
    this.cursorY = PAGE_H - MARGIN_TOP;
    return page;
  }

  get page() {
    return this.pages[this.curPageIdx];
  }

  ensureSpace(neededHeight) {
    if (this.cursorY - neededHeight < MARGIN_BOTTOM) {
      this.newPage();
    }
  }

  encodeText(fontKey, text) {
    const f = this.fonts[fontKey];
    if (f.mode === 'winansi') return f.ttf.encodeWinAnsi(text);
    return f.ttf.encodeIdentityH(text, f.used);
  }

  measure(fontKey, text, size) {
    return this.fonts[fontKey].ttf.measureText(text, size);
  }

  wrapText(fontKey, text, size, maxW) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (this.measure(fontKey, test, size) <= maxW || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  createStructElem(tag, parentRef, extra = {}) {
    const r = this.writer.alloc();
    const dict = {
      Type: name('StructElem'),
      S: name(tag),
      P: parentRef,
      ...extra,
    };
    const entry = { ref: r, dict, children: [] };
    this.structElems.push(entry);
    if (extra.ID !== undefined) {
      const idStr = typeof extra.ID === 'string' ? extra.ID : (extra.ID.text || String(extra.ID));
      this.idTreeEntries.push({ id: idStr, ref: r });
    }
    return entry;
  }

  // Register an MCID on the current page and attach to structElem
  beginMarked(structElem, tagForOp = null, pageOverride = null) {
    const pg = pageOverride || this.page;
    const mcid = pg.nextMcid++;
    pg.parentItems[mcid] = structElem.ref;
    const opTag = tagForOp || (structElem.dict.S.value);
    pg.ops.push(`/${opTag} << /MCID ${mcid} >> BDC`);
    if (this.useMCR) {
      structElem.children.push({ Type: name('MCR'), Pg: pg.ref, MCID: mcid });
    } else {
      if (!structElem.dict.Pg) {
        structElem.dict.Pg = pg.ref;
        structElem.children.push(mcid);
      } else if (structElem.dict.Pg.num === pg.ref.num) {
        structElem.children.push(mcid);
      } else {
        structElem.children.push({ Type: name('MCR'), Pg: pg.ref, MCID: mcid });
      }
    }
    return mcid;
  }

  endMarked(pageOverride = null) {
    const pg = pageOverride || this.page;
    pg.ops.push('EMC');
  }

  drawTextLine(fontKey, size, x, y, text, color = '0.1 0.1 0.12 rg', pageOverride = null) {
    const pg = pageOverride || this.page;
    const encoded = this.encodeText(fontKey, text);
    pg.ops.push(`BT ${color} /${fontKey} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${encoded} Tj ET`);
  }

  // Add heading H1..H6 (or H7+ with roleMap, or custom tag)
  addHeading(levelOrTag, text, opts = {}) {
    const tag = typeof levelOrTag === 'number' ? `H${levelOrTag}` : levelOrTag;
    const size = opts.size || (tag === 'H1' ? 18 : tag === 'H2' ? 13.5 : tag === 'H3' ? 11.5 : 10.5);
    const leading = size * 1.35;
    const lines = this.wrapText('F2', text, size, CONTENT_W);
    const spaceBefore = opts.spaceBefore ?? (tag === 'H1' ? 4 : 14);
    const spaceAfter = opts.spaceAfter ?? 6;
    this.ensureSpace(spaceBefore + lines.length * leading + spaceAfter + 20);

    this.cursorY -= spaceBefore;
    if (opts.bookmark !== false && (tag === 'H1' || tag === 'H2')) {
      this.outlines.push({ title: text, pageIdx: this.curPageIdx, y: this.cursorY + size });
    }

    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;
    const extra = {};
    if (opts.lang) extra.Lang = pdfString(opts.lang);
    const elem = this.createStructElem(tag, parentRef, extra);
    if (opts.parent) opts.parent.children.push(elem.ref);
    else this.docChildren.push(elem.ref);

    this.beginMarked(elem, tag);
    for (const line of lines) {
      this.drawTextLine('F2', size, MARGIN_X, this.cursorY - size, line, opts.color || '0.08 0.14 0.24 rg');
      this.cursorY -= leading;
    }
    this.endMarked();
    this.cursorY -= spaceAfter;
    return elem;
  }

  // Add paragraph. `content` can be a string or an array of runs:
  // { text, font?: 'F1'|'F2'|'F3', lang?: 'fr', tag?: 'Span'|'Quote'|'Code'|'Reference', alt?: string, actualText?: string }
  addParagraph(content, opts = {}) {
    const size = opts.size || 10.2;
    const leading = opts.leading || 14.2;
    const spaceAfter = opts.spaceAfter ?? 7;
    const fontKey = opts.font || 'F1';
    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;
    const tag = opts.tag || 'P';
    const extra = {};
    if (opts.lang) extra.Lang = pdfString(opts.lang);
    if (opts.alt) extra.Alt = utf16Hex(opts.alt);
    if (opts.actualText) extra.ActualText = utf16Hex(opts.actualText);
    const elem = this.createStructElem(tag, parentRef, extra);
    if (opts.parent) opts.parent.children.push(elem.ref);
    else this.docChildren.push(elem.ref);

    if (typeof content === 'string') {
      const lines = this.wrapText(fontKey, content, size, CONTENT_W);
      this.ensureSpace(lines.length * leading + spaceAfter);
      this.beginMarked(elem, tag);
      for (const line of lines) {
        this.drawTextLine(fontKey, size, MARGIN_X, this.cursorY - size, line, opts.color || '0.1 0.1 0.12 rg');
        this.cursorY -= leading;
      }
      this.endMarked();
      this.cursorY -= spaceAfter;
      return elem;
    }

    // Inline runs (word-wrapped with inline child struct elements for tagged runs)
    this.ensureSpace(leading * 2 + spaceAfter);
    let x = MARGIN_X;
    let curY = this.cursorY;

    for (const run of content) {
      const rFont = run.font || fontKey;
      const rColor = run.color || opts.color || '0.1 0.1 0.12 rg';
      const needsChild = Boolean(run.lang || run.tag || run.alt || run.actualText);
      let targetElem = elem;
      let opTag = tag;
      if (needsChild) {
        const cExtra = {};
        if (run.lang) cExtra.Lang = pdfString(run.lang);
        if (run.alt) cExtra.Alt = utf16Hex(run.alt);
        if (run.actualText) cExtra.ActualText = utf16Hex(run.actualText);
        opTag = run.tag || 'Span';
        targetElem = this.createStructElem(opTag, elem.ref, cExtra);
        elem.children.push(targetElem.ref);
      }

      const tokens = run.text.split(/(\s+)/).filter((t) => t.length > 0);
      let segBuf = '';
      const flushSeg = () => {
        if (!segBuf) return;
        this.beginMarked(targetElem, opTag);
        this.drawTextLine(rFont, size, x, curY - size, segBuf, rColor);
        this.endMarked();
        x += this.measure(rFont, segBuf, size);
        segBuf = '';
      };

      for (const tok of tokens) {
        const w = this.measure(rFont, segBuf + tok, size);
        if (x + w > MARGIN_X + CONTENT_W && (x > MARGIN_X || segBuf)) {
          flushSeg();
          curY -= leading;
          x = MARGIN_X;
          if (curY - leading < MARGIN_BOTTOM) {
            this.cursorY = curY;
            this.newPage();
            curY = this.cursorY;
          }
          if (/^\s+$/.test(tok)) continue;
        }
        segBuf += tok;
      }
      flushSeg();
    }
    this.cursorY = curY - leading - spaceAfter;
    return elem;
  }

  // Add a list (L -> LI -> Lbl + LBody) with proper /ListNumbering attribute
  addList(items, opts = {}) {
    const ordered = Boolean(opts.ordered);
    const numbering = opts.numbering !== undefined ? opts.numbering : (ordered ? 'Decimal' : 'Disc');
    const size = opts.size || 10;
    const leading = 14;
    const indent = opts.indent ?? 18;
    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;

    const listExtra = {};
    if (numbering !== null) {
      const attrDict = { O: name('List'), ListNumbering: name(numbering) };
      listExtra.A = this.useIndirectDicts ? this.writer.add(attrDict) : attrDict;
    }
    const listElem = this.createStructElem('L', parentRef, listExtra);
    if (opts.parent) opts.parent.children.push(listElem.ref);
    else this.docChildren.push(listElem.ref);

    items.forEach((item, idx) => {
      const text = typeof item === 'string' ? item : item.text;
      const lblText = (typeof item === 'object' && item.label)
        ? item.label
        : (ordered ? `${idx + 1}.` : '\u2022');
      const lines = this.wrapText('F1', text, size, CONTENT_W - indent - 18);
      this.ensureSpace(lines.length * leading + 4);

      const li = this.createStructElem('LI', listElem.ref);
      listElem.children.push(li.ref);

      const lbl = this.createStructElem('Lbl', li.ref);
      li.children.push(lbl.ref);
      this.beginMarked(lbl, 'Lbl');
      this.drawTextLine('F2', size, MARGIN_X + indent - 14, this.cursorY - size, lblText);
      this.endMarked();

      const lbody = this.createStructElem('LBody', li.ref);
      li.children.push(lbody.ref);
      this.beginMarked(lbody, 'LBody');
      for (const line of lines) {
        this.drawTextLine('F1', size, MARGIN_X + indent + 4, this.cursorY - size, line);
        this.cursorY -= leading;
      }
      this.endMarked();
      this.cursorY -= 2;
    });
    this.cursorY -= 5;
    return listElem;
  }

  // Add a clean data table (Table -> THead/TBody -> TR -> TH(Scope=Column)/TD)
  addTable(headers, rows, opts = {}) {
    const colCount = headers.length;
    const colWidths = opts.colWidths || Array(colCount).fill(CONTENT_W / colCount);
    const size = opts.size || 9.2;
    const rowH = opts.rowH || 20;
    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;

    const totalH = (rows.length + 1) * rowH + 12;
    this.ensureSpace(Math.min(totalH, 120));

    const tableElem = this.createStructElem('Table', parentRef);
    if (opts.parent) opts.parent.children.push(tableElem.ref);
    else this.docChildren.push(tableElem.ref);

    const drawRow = (cells, isHeader, sectionElem) => {
      this.ensureSpace(rowH + 4);
      const yTop = this.cursorY;
      const yBot = yTop - rowH;
      const tr = this.createStructElem('TR', sectionElem.ref);
      sectionElem.children.push(tr.ref);

      // Draw row border/fill as Artifact
      this.page.ops.push('/Artifact << /Type /Layout >> BDC');
      if (isHeader) {
        this.page.ops.push(`q 0.92 0.94 0.97 rg ${MARGIN_X.toFixed(2)} ${yBot.toFixed(2)} ${CONTENT_W.toFixed(2)} ${rowH.toFixed(2)} re f Q`);
      }
      this.page.ops.push(`q 0.65 0.68 0.72 RG 0.5 w ${MARGIN_X.toFixed(2)} ${yBot.toFixed(2)} ${CONTENT_W.toFixed(2)} ${rowH.toFixed(2)} re S Q`);
      this.page.ops.push('EMC');

      let x = MARGIN_X;
      cells.forEach((cellVal, ci) => {
        const cellObj = typeof cellVal === 'object' ? cellVal : { text: String(cellVal) };
        const cellTag = cellObj.tag || (isHeader ? 'TH' : 'TD');
        const cellExtra = {};
        if (cellTag === 'TH' && !cellObj.noScope) {
          const scopeAttr = { O: name('Table'), Scope: name(cellObj.scope || 'Column') };
          if (cellObj.colSpan) scopeAttr.ColSpan = cellObj.colSpan;
          if (cellObj.rowSpan) scopeAttr.RowSpan = cellObj.rowSpan;
          cellExtra.A = this.useIndirectDicts ? this.writer.add(scopeAttr) : scopeAttr;
        } else if (cellObj.headers || cellObj.colSpan || cellObj.rowSpan) {
          const tAttr = { O: name('Table') };
          if (cellObj.headers) tAttr.Headers = cellObj.headers.map((h) => lit(h));
          if (cellObj.colSpan) tAttr.ColSpan = cellObj.colSpan;
          if (cellObj.rowSpan) tAttr.RowSpan = cellObj.rowSpan;
          cellExtra.A = this.useIndirectDicts ? this.writer.add(tAttr) : tAttr;
        }
        if (cellObj.id) cellExtra.ID = lit(cellObj.id);
        if (cellObj.lang) cellExtra.Lang = pdfString(cellObj.lang);

        const cellElem = this.createStructElem(cellTag, tr.ref, cellExtra);
        tr.children.push(cellElem.ref);

        const cw = colWidths[ci] || (CONTENT_W / colCount);
        this.beginMarked(cellElem, cellTag);
        this.drawTextLine(cellTag === 'TH' ? 'F2' : 'F1', size, x + 5, yBot + 6, cellObj.text);
        this.endMarked();
        x += cw;
      });
      this.cursorY = yBot;
    };

    const thead = this.createStructElem('THead', tableElem.ref);
    tableElem.children.push(thead.ref);
    drawRow(headers, true, thead);

    const tbody = this.createStructElem('TBody', tableElem.ref);
    tableElem.children.push(tbody.ref);
    for (const r of rows) {
      drawRow(r, false, tbody);
    }
    this.cursorY -= 10;
    return tableElem;
  }

  // Add a vector Figure with Alt text, Layout BBox, optional Caption, and optional nested Form XObject
  addFigure({ width = 320, height = 96, alt, caption = null, draw = null, nestedFormXObject = false, parent = null, extraAttrs = {} }) {
    this.ensureSpace(height + (caption ? 24 : 10));
    const x0 = MARGIN_X;
    const y0 = this.cursorY - height;
    const parentRef = parent ? parent.ref : this.docElemRef;

    const layoutAttr = { O: name('Layout'), BBox: [x0, y0, x0 + width, y0 + height] };
    const figExtra = {
      Alt: utf16Hex(alt),
      A: this.useIndirectDicts ? this.writer.add(layoutAttr) : layoutAttr,
      ...extraAttrs,
    };
    const figElem = this.createStructElem('Figure', parentRef, figExtra);
    if (parent) parent.children.push(figElem.ref);
    else this.docChildren.push(figElem.ref);

    const defaultDraw = (w, h) => [
      `q 0.96 0.97 0.99 rg 0 0 ${w} ${h} re f`,
      `0.2 0.35 0.55 RG 1 w 0 0 ${w} ${h} re S`,
      `0.22 0.48 0.72 rg 28 16 38 ${(h * 0.42).toFixed(1)} re f`,
      `0.30 0.60 0.52 rg 86 16 38 ${(h * 0.65).toFixed(1)} re f`,
      `0.78 0.46 0.24 rg 144 16 38 ${(h * 0.54).toFixed(1)} re f`,
      `0.42 0.36 0.68 rg 202 16 38 ${(h * 0.76).toFixed(1)} re f`,
      `0.25 0.28 0.32 RG 0.7 w 18 16 m ${(w - 18).toFixed(1)} 16 l S Q`,
    ].join('\n');

    const drawOps = draw ? draw(width, height) : defaultDraw(width, height);

    if (nestedFormXObject) {
      // Inner Form XObject called by Outer Form XObject
      const innerRef = this.writer.add(stream({
        Type: name('XObject'),
        Subtype: name('Form'),
        BBox: [0, 0, width, height],
        Resources: {},
      }, drawOps));
      const innerName = `FmIn${innerRef.num}`;
      const outerRef = this.writer.add(stream({
        Type: name('XObject'),
        Subtype: name('Form'),
        BBox: [0, 0, width, height],
        Resources: { XObject: { [innerName]: innerRef } },
      }, `q /${innerName} Do Q`));
      const outerName = `FmOut${outerRef.num}`;
      if (this.useInheritedResources) {
        this.extraXObjects[outerName] = outerRef;
      } else {
        this.page.xobjects[outerName] = outerRef;
      }
      this.beginMarked(figElem, 'Figure');
      this.page.ops.push(`q 1 0 0 1 ${x0.toFixed(2)} ${y0.toFixed(2)} cm /${outerName} Do Q`);
      this.endMarked();
    } else {
      this.beginMarked(figElem, 'Figure');
      this.page.ops.push(`q 1 0 0 1 ${x0.toFixed(2)} ${y0.toFixed(2)} cm\n${drawOps}\nQ`);
      this.endMarked();
    }

    this.cursorY = y0 - 6;

    if (caption) {
      const capElem = this.createStructElem('Caption', parentRef);
      if (parent) parent.children.push(capElem.ref);
      else this.docChildren.push(capElem.ref);
      this.beginMarked(capElem, 'Caption');
      this.drawTextLine('F3', 9, MARGIN_X, this.cursorY - 9, caption, '0.28 0.3 0.34 rg');
      this.endMarked();
      this.cursorY -= 16;
    } else {
      this.cursorY -= 6;
    }
    return figElem;
  }

  // Add a Table of Contents (TOC -> TOCI, with foreign-language Span where entries specify lang)
  addTOC(entries, opts = {}) {
    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;
    const tocElem = this.createStructElem('TOC', parentRef);
    if (opts.parent) opts.parent.children.push(tocElem.ref);
    else this.docChildren.push(tocElem.ref);

    for (const ent of entries) {
      this.ensureSpace(16);
      const toci = this.createStructElem('TOCI', tocElem.ref);
      tocElem.children.push(toci.ref);
      if (ent.lang && ent.lang !== this.lang) {
        const sp = this.createStructElem('Span', toci.ref, { Lang: pdfString(ent.lang) });
        toci.children.push(sp.ref);
        this.beginMarked(sp, 'Span');
        this.drawTextLine('F1', 9.8, MARGIN_X + 8, this.cursorY - 10, `${ent.title} .... ${ent.page}`);
        this.endMarked();
      } else {
        this.beginMarked(toci, 'TOCI');
        this.drawTextLine('F1', 9.8, MARGIN_X + 8, this.cursorY - 10, `${ent.title} .... ${ent.page}`);
        this.endMarked();
      }
      this.cursorY -= 14;
    }
    this.cursorY -= 8;
    return tocElem;
  }

  // Add a Footnote (<Note> with /ID registered in IDTree)
  addNote(idStr, text, opts = {}) {
    const parentRef = opts.parent ? opts.parent.ref : this.docElemRef;
    const noteExtra = {};
    if (idStr !== null) noteExtra.ID = lit(idStr);
    const noteElem = this.createStructElem('Note', parentRef, noteExtra);
    if (opts.parent) opts.parent.children.push(noteElem.ref);
    else this.docChildren.push(noteElem.ref);

    const lines = this.wrapText('F1', text, 8.8, CONTENT_W - 12);
    this.ensureSpace(lines.length * 12 + 6);
    this.beginMarked(noteElem, 'Note');
    for (const line of lines) {
      this.drawTextLine('F1', 8.8, MARGIN_X + 8, this.cursorY - 9, line, '0.25 0.25 0.28 rg');
      this.cursorY -= 12;
    }
    this.endMarked();
    this.cursorY -= 4;
    return noteElem;
  }

  // Attach an annotation to a page and optionally link it via /OBJR into a structure element
  addAnnotation(annotDict, { pageIdx = this.curPageIdx, structParentElem = null, setStructParent = true, setTabs = true } = {}) {
    const pg = this.pages[pageIdx];
    const annotRef = this.writer.alloc();
    const dict = { Type: name('Annot'), P: pg.ref, ...annotDict };
    if (setStructParent && structParentElem) {
      const spKey = this.nextAnnotStructParent++;
      dict.StructParent = spKey;
      this.extraParentTree.push({ key: spKey, val: structParentElem.ref });
      structParentElem.children.push({ Type: name('OBJR'), Obj: annotRef, Pg: pg.ref });
    }
    this.writer.set(annotRef, dict);
    pg.annots.push(annotRef);
    pg.hasAnnot = true;
    if (setTabs && !pg.tabs) pg.tabs = name('S');
    return { ref: annotRef, dict };
  }

  // Build running Header and Footer Pagination Artifacts on every page
  _emitHeadersAndFooters() {
    const total = this.pages.length;
    for (let i = 0; i < total; i++) {
      const pg = this.pages[i];
      const headerOps = [];
      if (this.headerText) {
        headerOps.push('/Artifact << /Type /Pagination /Subtype /Header >> BDC');
        const enc = this.encodeText('F3', this.headerText);
        headerOps.push(`BT 0.42 0.44 0.48 rg /F3 8.5 Tf 1 0 0 1 ${MARGIN_X.toFixed(2)} ${(PAGE_H - 36).toFixed(2)} Tm ${enc} Tj ET`);
        headerOps.push(`q 0.78 0.80 0.84 RG 0.5 w ${MARGIN_X.toFixed(2)} ${(PAGE_H - 42).toFixed(2)} m ${(PAGE_W - MARGIN_X).toFixed(2)} ${(PAGE_H - 42).toFixed(2)} l S Q`);
        headerOps.push('EMC');
      }
      const footerOps = [];
      footerOps.push('/Artifact << /Type /Pagination /Subtype /Footer >> BDC');
      const footText = `${this.footerPrefix} ${i + 1} / ${total}`;
      const encF = this.encodeText('F1', footText);
      footerOps.push(`BT 0.42 0.44 0.48 rg /F1 8.5 Tf 1 0 0 1 ${MARGIN_X.toFixed(2)} 32.00 Tm ${encF} Tj ET`);
      footerOps.push('EMC');

      pg.ops = [...headerOps, ...pg.ops, ...footerOps];
    }
  }

  _buildFontObject(fontKey) {
    const f = this.fonts[fontKey];
    const ttf = f.ttf;
    const m = ttf.descriptorMetrics;

    const fontFileRef = this.writer.add(stream({
      Length1: ttf.buffer.length,
    }, ttf.buffer, true));

    const fdRef = this.writer.add({
      Type: name('FontDescriptor'),
      FontName: name(ttf.psName),
      Flags: m.flags,
      FontBBox: m.bbox,
      ItalicAngle: m.italicAngle,
      Ascent: m.ascent,
      Descent: m.descent,
      CapHeight: m.capHeight,
      StemV: m.stemV,
      FontFile2: fontFileRef,
    });

    if (f.mode === 'winansi') {
      const widthsStr = ttf.buildWinAnsiWidths(f.widthOverrides || null);
      const fontDict = {
        Type: name('Font'),
        Subtype: name('TrueType'),
        BaseFont: name(ttf.psName),
        FirstChar: 32,
        LastChar: 255,
        Widths: raw(widthsStr),
        Encoding: name('WinAnsiEncoding'),
        FontDescriptor: fdRef,
      };
      if (this.hooks.mutateFont) this.hooks.mutateFont(fontKey, fontDict, { writer: this.writer, fdRef, ttf });
      return this.writer.add(fontDict);
    }

    // Type 0 Identity-H CIDFontType2
    const wStr = ttf.buildWArray(f.used, f.widthOverrides || null);
    const cidFontDict = {
      Type: name('Font'),
      Subtype: name('CIDFontType2'),
      BaseFont: name(ttf.psName),
      CIDSystemInfo: { Registry: lit('Adobe'), Ordering: lit('Identity'), Supplement: 0 },
      FontDescriptor: fdRef,
      DW: ttf.glyphWidth(0),
      W: raw(wStr),
      CIDToGIDMap: name('Identity'),
    };
    const cidFontRef = this.writer.add(cidFontDict);
    const toUniRef = this.writer.add(stream({}, ttf.buildToUnicodeCMap(f.used), true));

    const type0Dict = {
      Type: name('Font'),
      Subtype: name('Type0'),
      BaseFont: name(`${ttf.psName}-Identity-H`),
      Encoding: name('Identity-H'),
      DescendantFonts: [cidFontRef],
      ToUnicode: toUniRef,
    };
    if (this.hooks.mutateFont) {
      this.hooks.mutateFont(fontKey, type0Dict, { writer: this.writer, cidFontRef, cidFontDict, fdRef, toUniRef, ttf });
    }
    return this.writer.add(type0Dict);
  }

  _buildNumberTree(entries) {
    // entries: Array<{ key: number, val: any }> sorted by key
    const sorted = [...entries].sort((a, b) => a.key - b.key);
    if (!this.useNumberTreeKids || sorted.length <= 1) {
      const nums = [];
      for (const e of sorted) nums.push(e.key, e.val);
      return this.writer.add({ Nums: nums });
    }
    // Split into 2 leaf kids so ParentTree exercises /Kids + /Limits
    const mid = Math.ceil(sorted.length / 2);
    const left = sorted.slice(0, mid);
    const right = sorted.slice(mid);
    const makeLeaf = (slice) => {
      const nums = [];
      for (const e of slice) nums.push(e.key, e.val);
      return this.writer.add({
        Limits: [slice[0].key, slice[slice.length - 1].key],
        Nums: nums,
      });
    };
    return this.writer.add({ Kids: [makeLeaf(left), makeLeaf(right)] });
  }

  _buildNameTree(entries) {
    // entries: Array<{ id: string, ref: PdfRef }> sorted lexicographically by id bytes
    const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (!this.useNumberTreeKids || sorted.length <= 1) {
      const names = [];
      for (const e of sorted) names.push(lit(e.id), e.ref);
      return this.writer.add({ Names: names });
    }
    const mid = Math.ceil(sorted.length / 2);
    const left = sorted.slice(0, mid);
    const right = sorted.slice(mid);
    const makeLeaf = (slice) => {
      const names = [];
      for (const e of slice) names.push(lit(e.id), e.ref);
      return this.writer.add({
        Limits: [lit(slice[0].id), lit(slice[slice.length - 1].id)],
        Names: names,
      });
    };
    return this.writer.add({ Kids: [makeLeaf(left), makeLeaf(right)] });
  }

  _buildOutlines() {
    if (!this.outlines.length) return null;
    const rootRef = this.writer.alloc();
    const itemRefs = this.outlines.map(() => this.writer.alloc());
    for (let i = 0; i < this.outlines.length; i++) {
      const o = this.outlines[i];
      const pg = this.pages[o.pageIdx];
      const d = {
        Title: utf16Hex(o.title),
        Parent: rootRef,
        Dest: [pg.ref, name('XYZ'), MARGIN_X, Math.round(o.y), null],
      };
      if (i > 0) d.Prev = itemRefs[i - 1];
      if (i < itemRefs.length - 1) d.Next = itemRefs[i + 1];
      this.writer.set(itemRefs[i], d);
    }
    this.writer.set(rootRef, {
      Type: name('Outlines'),
      First: itemRefs[0],
      Last: itemRefs[itemRefs.length - 1],
      Count: itemRefs.length,
    });
    return rootRef;
  }

  build() {
    if (!this.hooks.skipHeadersAndFooters) {
      this._emitHeadersAndFooters();
    }
    if (this.hooks.beforeFinalize) {
      this.hooks.beforeFinalize(this);
    }

    // Build fonts
    const fontRefs = {};
    for (const k of Object.keys(this.fonts)) {
      if (this.fonts[k].used.size > 0 || this.fonts[k].mode === 'winansi') {
        fontRefs[k] = this._buildFontObject(k);
      }
    }

    // Build pages & ParentTree entries
    const parentTreeEntries = [];
    const pageRefs = [];
    for (const pg of this.pages) {
      const contentStream = stream({}, pg.ops.join('\n'), true);
      const contentRef = this.writer.add(contentStream);

      const pageDict = {
        Type: name('Page'),
        Parent: this.pagesRef,
        MediaBox: [0, 0, PAGE_W, PAGE_H],
        Contents: contentRef,
        StructParents: pg.index,
      };

      if (!this.useInheritedResources) {
        const resDict = { Font: { ...fontRefs, ...pg.extraFonts } };
        if (Object.keys(pg.xobjects).length) resDict.XObject = pg.xobjects;
        pageDict.Resources = this.useIndirectDicts ? this.writer.add(resDict) : resDict;
      } else if (Object.keys(pg.xobjects).length || Object.keys(pg.extraFonts).length) {
        // Merge page-specific xobjects/fonts into shared resources
        Object.assign(this.extraXObjects, pg.xobjects);
        Object.assign(fontRefs, pg.extraFonts);
      }

      if (pg.annots.length) pageDict.Annots = pg.annots;
      if (pg.tabs) pageDict.Tabs = pg.tabs;

      if (this.hooks.mutatePage) this.hooks.mutatePage(pg, pageDict, this);
      this.writer.set(pg.ref, pageDict);
      pageRefs.push(pg.ref);

      parentTreeEntries.push({ key: pg.index, val: pg.parentItems });
    }

    for (const ep of this.extraParentTree) {
      parentTreeEntries.push(ep);
    }

    const pagesDict = {
      Type: name('Pages'),
      Kids: pageRefs,
      Count: pageRefs.length,
    };
    if (this.useInheritedResources) {
      const sharedRes = { Font: fontRefs };
      if (Object.keys(this.extraXObjects).length) sharedRes.XObject = this.extraXObjects;
      pagesDict.Resources = this.useIndirectDicts ? this.writer.add(sharedRes) : sharedRes;
    }
    this.writer.set(this.pagesRef, pagesDict);

    // Finalize StructElems
    for (const se of this.structElems) {
      if (se.children.length === 1) se.dict.K = se.children[0];
      else if (se.children.length > 1) se.dict.K = se.children;
      this.writer.set(se.ref, se.dict);
    }

    this.writer.set(this.docElemRef, {
      Type: name('StructElem'),
      S: name('Document'),
      P: this.structTreeRootRef,
      K: this.docChildren.length === 1 ? this.docChildren[0] : this.docChildren,
    });

    const parentTreeRef = this._buildNumberTree(parentTreeEntries);
    const structTreeRootDict = {
      Type: name('StructTreeRoot'),
      K: this.docElemRef,
      ParentTree: parentTreeRef,
      ParentTreeNextKey: Math.max(this.pages.length, this.nextAnnotStructParent),
    };

    if (Object.keys(this.roleMap).length > 0) {
      const rmObj = {};
      for (const [k, v] of Object.entries(this.roleMap)) {
        rmObj[k] = typeof v === 'string' ? name(v) : v;
      }
      structTreeRootDict.RoleMap = this.useIndirectDicts ? this.writer.add(rmObj) : rmObj;
    }

    if (this.idTreeEntries.length > 0) {
      structTreeRootDict.IDTree = this._buildNameTree(this.idTreeEntries);
    }

    if (this.hooks.mutateStructTree) this.hooks.mutateStructTree(structTreeRootDict, this);
    this.writer.set(this.structTreeRootRef, structTreeRootDict);

    // XMP Metadata stream (uncompressed as recommended by PDF/A & PDF/UA best practices)
    const xmpStr = this.hooks.customXmp
      ? this.hooks.customXmp(this)
      : buildXmpPacket({
          title: this.title,
          lang: this.lang,
          author: this.author,
          date: this.date,
          ...this.xmpOptions,
        });
    const metadataRef = this.writer.add(stream({
      Type: name('Metadata'),
      Subtype: name('XML'),
    }, Buffer.from(xmpStr, 'utf8'), false));

    const markInfoVal = this.useIndirectDicts ? this.writer.add({ Marked: true }) : { Marked: true };
    const vpVal = this.useIndirectDicts ? this.writer.add({ DisplayDocTitle: true }) : { DisplayDocTitle: true };

    const outlinesRef = this._buildOutlines();
    const catalogDict = {
      Type: name('Catalog'),
      Pages: this.pagesRef,
      Lang: pdfString(this.lang),
      MarkInfo: markInfoVal,
      ViewerPreferences: vpVal,
      Metadata: metadataRef,
      StructTreeRoot: this.structTreeRootRef,
      ...this.extraCatalogEntries,
    };
    if (outlinesRef) catalogDict.Outlines = outlinesRef;

    if (this.hooks.mutateCatalog) this.hooks.mutateCatalog(catalogDict, this);
    this.writer.set(this.catalogRef, catalogDict);

    if (this.hooks.afterBuild) this.hooks.afterBuild(this);
    return this.writer.toBuffer();
  }
}
