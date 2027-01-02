import { PdfWriter, pdfString, pdfName, fmtNum } from './pdf-writer.mjs';

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

export function rgbFill(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} rg`;
}

export function rgbStroke(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} RG`;
}

/**
 * Word-wrap text into lines fitting maxWidth using exact TTF glyph metrics.
 */
export function wrapText(ttfFont, text, fontSize, maxWidth) {
  const paragraphs = String(text).split('\n');
  const allLines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      allLines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (ttfFont.measureText(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        allLines.push(current);
        current = words[i];
      }
    }
    allLines.push(current);
  }
  return allLines;
}

/**
 * High-level PDF/UA-1 document builder with layout, tagging, annotations, forms,
 * vector graphics, XObjects, and surgical flaw injection.
 */
export class PdfDocument {
  constructor(config) {
    this.config = config;
    this.mode = config.mode || 'correct'; // 'correct' | 'flawed'
    this.flaws = config.flaws || {}; // keyed by custom flaw tag id
    this.recordedMistakes = [];
    this.recordedFlawKeys = new Set();
    this.fonts = config.fonts;
    this.pageWidth = config.pageWidth || 595.28;
    this.pageHeight = config.pageHeight || 841.89;
    this.margins = config.margins || { top: 64, bottom: 58, left: 54, right: 54 };
    this.writerOptions = config.writerOptions || {};
    this.writer = new PdfWriter({
      compressedObjects: this.writerOptions.compressedObjects,
      inheritedResources: this.writerOptions.inheritedResources,
      parentTreeKids: this.writerOptions.parentTreeKids,
      seed: `${config.documentId}:${this.mode}`,
    });

    // Register fonts
    this.fontRegs = {};
    const useWinAnsi = Boolean(this.writerOptions.winAnsi);
    for (const [key, ttf] of Object.entries(this.fonts)) {
      const mode = useWinAnsi && key === 'sans' ? 'winansi' : 'type0';
      this.fontRegs[key] = this.writer.registerFont(key, ttf, mode);
    }

    // Pages & structure tree
    this.pages = [];
    this.currentPage = null;
    this.cursorY = 0;

    // RoleMap (custom tags -> standard PDF/UA-1 tags)
    this.roleMap = { ...(this.writerOptions.roleMap || {}) };

    // Structure tree root & Document node
    this.structTreeRootId = this.writer.alloc();
    this.docStruct = this.createStructElem('Document', null, { isRootDoc: true });
    this.currentContainer = this.docStruct;

    // ParentTree tracking
    this.nextStructParent = 0;
    this.parentTreeMap = new Map(); // structParentKey -> PDF value

    // AcroForm fields & Outlines & XObjects
    this.acroFields = [];
    this.outlines = [];
    this.pageXObjects = new Map(); // pageIndex -> Map<name, objId>
    this.globalXObjects = new Map(); // name -> objId (when inheritedResources)

    // Column state
    this.columns = null; // null or { count, gap, width, activeCol, topY, bottomY }

    // Page header/footer callback
    this.headerFooter = config.headerFooter || null;

    // Extra metadata overrides (for flaws like 06-002, 06-003, 06-004, 07-001, 07-002, 01-007, 11-001)
    this.metaOverrides = {};
  }

  get isFlawed() {
    return this.mode === 'flawed';
  }

  hasFlaw(key) {
    return this.isFlawed && Boolean(this.flaws[key]);
  }

  recordMistake(flawKey, { page, box, object }) {
    if (!this.hasFlaw(flawKey) || this.recordedFlawKeys.has(flawKey)) return;
    this.recordedFlawKeys.add(flawKey);
    const def = this.flaws[flawKey];
    const cleanBox = box.map((v) => Number(v.toFixed(1)));
    this.recordedMistakes.push({
      condition: def.condition,
      page,
      box: cleanBox,
      object,
      where: def.where,
      why: def.why,
      repair: def.repair,
      personSupplies: def.personSupplies ?? null,
      evidenceNeeded: def.evidenceNeeded,
      acceptAlso: def.acceptAlso || [],
    });
  }

  contentWidth() {
    if (this.columns) return this.columns.width;
    return this.pageWidth - this.margins.left - this.margins.right;
  }

  contentLeft() {
    if (this.columns) {
      return this.margins.left + this.columns.activeCol * (this.columns.width + this.columns.gap);
    }
    return this.margins.left;
  }

  createStructElem(type, parent = this.currentContainer, opts = {}) {
    const id = this.writer.alloc();
    const elem = {
      id,
      type,
      parent: parent ? parent.id : this.structTreeRootId,
      kids: [], // array of { kind: 'elem', elem } | { kind: 'mcid', mcid, pageObjId } | { kind: 'objr', annotId, pageObjId }
      lang: opts.lang || null,
      alt: opts.alt || null,
      actualText: opts.actualText || null,
      elemId: opts.elemId || null, // PDF /ID string (for Note / TH)
      attrs: opts.attrs || null, // raw PDF attribute dict string(s)
      pgObjId: opts.pgObjId || null,
      isRootDoc: Boolean(opts.isRootDoc),
    };
    if (parent) {
      parent.kids.push({ kind: 'elem', elem });
    }
    return elem;
  }

  addPage() {
    const pageIndex = this.pages.length;
    const pageObjId = this.writer.alloc();
    const structParents = this.nextStructParent++;
    const page = {
      index: pageIndex,
      number: pageIndex + 1,
      objId: pageObjId,
      structParents,
      mcidElems: [], // index = mcid, value = structElemId
      headerOps: [],
      bodyOps: [],
      gfxOps: [],
      annots: [], // { objId, rect, subtype }
      tabsOverride: undefined, // for 28-008 / 28-009
      xobjects: new Map(),
    };
    this.pages.push(page);
    this.currentPage = page;
    this.cursorY = this.pageHeight - this.margins.top;
    if (this.columns) {
      this.columns.activeCol = 0;
      this.columns.topY = this.cursorY;
    }
    return page;
  }

  ensureSpace(neededHeight) {
    if (!this.currentPage) this.addPage();
    const bottomLimit = this.margins.bottom;
    if (this.cursorY - neededHeight < bottomLimit) {
      if (this.columns && this.columns.activeCol + 1 < this.columns.count) {
        this.columns.activeCol += 1;
        this.cursorY = this.columns.topY;
      } else {
        this.addPage();
      }
    }
  }

  startColumns(count = 2, gap = 20) {
    const totalW = this.pageWidth - this.margins.left - this.margins.right;
    const colW = (totalW - gap * (count - 1)) / count;
    this.columns = {
      count,
      gap,
      width: colW,
      activeCol: 0,
      topY: this.cursorY,
      maxBottomY: this.cursorY,
    };
  }

  endColumns() {
    if (!this.columns) return;
    this.cursorY = Math.min(this.cursorY, this.columns.maxBottomY) - 10;
    this.columns = null;
  }

  nextColumn() {
    if (!this.columns) return;
    this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    if (this.columns.activeCol + 1 < this.columns.count) {
      this.columns.activeCol += 1;
      this.cursorY = this.columns.topY;
    } else {
      this.addPage();
    }
  }

  /**
   * Allocate an MCID on the current page and attach it to structElem.
   */
  allocMcid(structElem, page = this.currentPage) {
    const mcid = page.mcidElems.length;
    page.mcidElems.push(structElem.id);
    if (!structElem.pgObjId) structElem.pgObjId = page.objId;
    structElem.kids.push({ kind: 'mcid', mcid, pageObjId: page.objId });
    return mcid;
  }

  /**
   * Emit text inside an already-opened marked-content or raw stream.
   * Supports writer variation `splitTextRuns`.
   */
  emitTextOps(ops, fontKey, fontSize, x, y, text, colorHex = '#1A1A1A') {
    const reg = this.fontRegs[fontKey];
    ops.push('BT');
    ops.push(rgbFill(colorHex));
    ops.push(`/${reg.resName} ${fmtNum(fontSize)} Tf`);
    ops.push(`1 0 0 1 ${fmtNum(x)} ${fmtNum(y)} Tm`);
    if (this.writerOptions.splitTextRuns && text.length > 10) {
      // Split into word chunks like browser/layout PDF exports (preserving leading spaces)
      const parts = text.match(/\s+|\S+\s*/g) || [text];
      for (const part of parts) {
        ops.push(`${this.writer.encodeText(reg, part)} Tj`);
      }
    } else {
      ops.push(`${this.writer.encodeText(reg, text)} Tj`);
    }
    ops.push('ET');
  }

  /**
   * Draw an artifact (decorative rule, tinted background, border, etc.)
   */
  drawArtifact(opsFn, subtype = 'Layout', streamTarget = 'body', page = this.currentPage) {
    const target = streamTarget === 'header' ? page.headerOps : streamTarget === 'gfx' ? page.gfxOps : page.bodyOps;
    if (subtype === null) {
      target.push('/Artifact BMC');
    } else if (subtype === 'Header' || subtype === 'Footer') {
      target.push(`/Artifact << /Type /Pagination /Subtype /${subtype} >> BDC`);
    } else if (subtype === 'PaginationOnly') {
      target.push(`/Artifact << /Type /Pagination >> BDC`);
    } else {
      target.push(`/Artifact << /Type /${subtype} >> BDC`);
    }
    opsFn(target);
    target.push('EMC');
  }

  /**
   * Add a visual divider line (artifact in correct mode; can be flawed as 01-001 or 01-005).
   */
  addDivider(opts = {}) {
    this.ensureSpace(16);
    const x = opts.x ?? this.contentLeft();
    const w = opts.width ?? this.contentWidth();
    const y = this.cursorY - 6;
    const color = opts.color || '#CBD5E1';
    const lineWidth = opts.lineWidth || 0.8;
    const box = [x, y - 1, x + w, y + 1];

    if (opts.flaw01001 && this.hasFlaw(opts.flaw01001)) {
      // Flaw 01-001: Decorative divider line tagged as <Figure> (artifact tagged as real content)
      const fig = this.createStructElem('Figure', this.currentContainer, {
        alt: opts.flawAlt || 'Horizontal line',
      });
      const mcid = this.allocMcid(fig);
      this.currentPage.bodyOps.push(`/Figure << /MCID ${mcid} >> BDC`);
      this.currentPage.bodyOps.push(`q ${fmtNum(lineWidth)} w ${rgbStroke(color)} ${fmtNum(x)} ${fmtNum(y)} m ${fmtNum(x + w)} ${fmtNum(y)} l S Q`);
      this.currentPage.bodyOps.push('EMC');
      this.recordMistake(opts.flaw01001, { page: this.currentPage.number, box, object: fig.id });
    } else if (opts.flaw01005 && this.hasFlaw(opts.flaw01005)) {
      // Flaw 01-005: Content neither marked as Artifact nor tagged as real content
      this.currentPage.bodyOps.push(`q ${fmtNum(lineWidth)} w ${rgbStroke(color)} ${fmtNum(x)} ${fmtNum(y)} m ${fmtNum(x + w)} ${fmtNum(y)} l S Q`);
      this.recordMistake(opts.flaw01005, { page: this.currentPage.number, box, object: this.currentPage.objId });
    } else {
      this.drawArtifact((ops) => {
        ops.push(`q ${fmtNum(lineWidth)} w ${rgbStroke(color)} ${fmtNum(x)} ${fmtNum(y)} m ${fmtNum(x + w)} ${fmtNum(y)} l S Q`);
      });
    }
    this.cursorY -= (opts.spaceAfter ?? 12);
    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
  }

  /**
   * Add a heading (H1..H6 or H, or custom role-mapped tag).
   */
  addHeading(level, text, opts = {}) {
    const fontKey = opts.font || 'sansBold';
    const fontSize = opts.fontSize || (level === 1 ? 19 : level === 2 ? 13.5 : 11.2);
    const lineHeight = opts.lineHeight || fontSize * 1.3;
    const color = opts.color || '#1B365D';
    const maxW = opts.width ?? this.contentWidth();
    const lines = wrapText(this.fonts[fontKey], text, fontSize, maxW);
    const spaceBefore = opts.spaceBefore ?? (level === 1 ? 4 : 14);
    const spaceAfter = opts.spaceAfter ?? (level === 1 ? 10 : 6);
    const totalH = spaceBefore + lines.length * lineHeight + spaceAfter;
    this.ensureSpace(totalH + 28); // keep heading with following text

    this.cursorY -= spaceBefore;
    const x = opts.x ?? this.contentLeft();
    const topY = this.cursorY;

    let tagType = opts.tagType || (level === 0 ? 'H' : `H${level}`);
    let parent = opts.parent || this.currentContainer;

    // Check flaw overrides on heading tag
    let recordedKey = null;
    if (opts.flaw14001 && this.hasFlaw(opts.flaw14001)) {
      tagType = 'P';
      recordedKey = opts.flaw14001;
    } else if (opts.flaw14002 && this.hasFlaw(opts.flaw14002)) {
      tagType = 'H2';
      recordedKey = opts.flaw14002;
    } else if (opts.flaw14003 && this.hasFlaw(opts.flaw14003)) {
      tagType = opts.skipTo || 'H4';
      recordedKey = opts.flaw14003;
    } else if (opts.flaw14007 && this.hasFlaw(opts.flaw14007)) {
      tagType = 'H';
      recordedKey = opts.flaw14007;
    }

    const elem = this.createStructElem(tagType, parent, { lang: opts.lang || null });
    const mcid = this.allocMcid(elem);
    const ops = this.currentPage.bodyOps;

    if (opts.accentBarColor) {
      this.drawArtifact((aOps) => {
        aOps.push(`q ${rgbFill(opts.accentBarColor)} ${fmtNum(x)} ${fmtNum(topY - lines.length * lineHeight + 2)} 3.5 ${fmtNum(lines.length * lineHeight - 2)} re f Q`);
      });
    }
    const textX = opts.accentBarColor ? x + 10 : x;

    ops.push(`/${tagType} << /MCID ${mcid} >> BDC`);
    for (const line of lines) {
      this.cursorY -= lineHeight;
      this.emitTextOps(ops, fontKey, fontSize, textX, this.cursorY + fontSize * 0.25, line, color);
    }
    ops.push('EMC');

    const box = [x, this.cursorY, x + maxW, topY];
    if (recordedKey) {
      this.recordMistake(recordedKey, { page: this.currentPage.number, box, object: elem.id });
    }
    if (opts.flawRecordOnElem && this.hasFlaw(opts.flawRecordOnElem)) {
      this.recordMistake(opts.flawRecordOnElem, { page: this.currentPage.number, box, object: elem.id });
    }

    if (opts.bookmark !== false && (level === 1 || level === 2 || level === 0)) {
      this.outlines.push({
        title: text,
        pageObjId: this.currentPage.objId,
        y: topY,
        level: level === 1 ? 1 : 2,
      });
    }

    this.cursorY -= spaceAfter;
    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return { elem, box, page: this.currentPage.number };
  }

  /**
   * Add a paragraph, optionally with inline spans (foreign language, footnote reference, inline link).
   * segments: string OR array of { text, font?, color?, lang?, ref?, link? }
   */
  addParagraph(textOrSegments, opts = {}) {
    const fontKey = opts.font || 'sans';
    const fontSize = opts.fontSize || 10;
    const lineHeight = opts.lineHeight || fontSize * 1.42;
    const color = opts.color || '#1E293B';
    const maxW = opts.width ?? this.contentWidth();
    const x = opts.x ?? this.contentLeft();
    const spaceAfter = opts.spaceAfter ?? 8;
    const tagType = opts.tagType || 'P';

    // Simple string path (most paragraphs)
    if (typeof textOrSegments === 'string') {
      const lines = wrapText(this.fonts[fontKey], textOrSegments, fontSize, maxW);
      const totalH = lines.length * lineHeight;
      const boxPad = opts.bgColor ? (opts.pad ?? 8) : 0;
      this.ensureSpace(totalH + spaceAfter + boxPad * 2);
      if (boxPad > 0) this.cursorY -= boxPad;
      const topY = this.cursorY;
      const ops = this.currentPage.bodyOps;

      // Background box if requested (e.g. callout or shaded box)
      if (opts.bgColor) {
        const pad = boxPad;
        this.drawArtifact((aOps) => {
          aOps.push(`q ${rgbFill(opts.bgColor)} ${fmtNum(x - pad)} ${fmtNum(topY - totalH - pad + 2)} ${fmtNum(maxW + pad * 2)} ${fmtNum(totalH + pad * 2 - 4)} re f Q`);
          if (opts.borderColor) {
            aOps.push(`q 0.8 w ${rgbStroke(opts.borderColor)} ${fmtNum(x - pad)} ${fmtNum(topY - totalH - pad + 2)} ${fmtNum(maxW + pad * 2)} ${fmtNum(totalH + pad * 2 - 4)} re S Q`);
          }
        });
      }

      // Flaw 01-002: Real content marked as Artifact
      if (opts.flaw01002 && this.hasFlaw(opts.flaw01002)) {
        ops.push('/Artifact BMC');
        for (const line of lines) {
          this.cursorY -= lineHeight;
          this.emitTextOps(ops, fontKey, fontSize, x, this.cursorY + fontSize * 0.25, line, color);
        }
        ops.push('EMC');
        const box = [x, this.cursorY, x + maxW, topY];
        this.recordMistake(opts.flaw01002, { page: this.currentPage.number, box, object: this.currentPage.objId });
        if (boxPad > 0) this.cursorY -= boxPad;
        this.cursorY -= spaceAfter;
        if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
        return { elem: null, box, page: this.currentPage.number };
      }

      const elem = this.createStructElem(tagType, opts.parent || this.currentContainer, {
        lang: opts.lang || null,
        alt: opts.alt || null,
        actualText: opts.actualText || null,
        elemId: opts.elemId || null,
      });
      const mcid = this.allocMcid(elem);
      ops.push(`/${tagType} << /MCID ${mcid} >> BDC`);
      for (let i = 0; i < lines.length; i++) {
        this.cursorY -= lineHeight;
        // Flaw 01-003: Artifact nested inside tagged content
        if (i === 0 && opts.flaw01003 && this.hasFlaw(opts.flaw01003)) {
          ops.push('/Artifact BMC');
          ops.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(this.cursorY - 2)} m ${fmtNum(x + 24)} ${fmtNum(this.cursorY - 2)} l S Q`);
          ops.push('EMC');
        }
        this.emitTextOps(ops, fontKey, fontSize, x, this.cursorY + fontSize * 0.25, lines[i], color);
      }
      ops.push('EMC');

      // In correct mode, if flaw01003 exists on this paragraph, draw the exact same subtle 24pt accent mark as a proper sibling Artifact so both versions are pixel-identical!
      if (opts.flaw01003 && !this.hasFlaw(opts.flaw01003)) {
        const lineY = topY - lineHeight - 2;
        this.drawArtifact((aOps) => {
          aOps.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(lineY)} m ${fmtNum(x + 24)} ${fmtNum(lineY)} l S Q`);
        });
      }

      const box = [x, this.cursorY, x + maxW, topY];
      if (opts.flaw01003 && this.hasFlaw(opts.flaw01003)) {
        this.recordMistake(opts.flaw01003, { page: this.currentPage.number, box, object: elem.id });
      }
      if (opts.flawRecord && this.hasFlaw(opts.flawRecord)) {
        this.recordMistake(opts.flawRecord, { page: this.currentPage.number, box, object: elem.id });
      }
      if (boxPad > 0) this.cursorY -= boxPad;
      this.cursorY -= spaceAfter;
      if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
      return { elem, box, page: this.currentPage.number };
    }

    // Rich inline segments path (foreign language <Span>, <Reference>, <Link>)
    // Lay out words across lines preserving segment metadata
    const tokens = [];
    for (const seg of textOrSegments) {
      const segFont = seg.font || fontKey;
      const segSize = seg.fontSize || fontSize;
      const segColor = seg.color || (seg.link ? '#1D4ED8' : color);
      const parts = seg.text.match(/\S+|\s+/g) || [];
      for (const p of parts) {
        tokens.push({ ...seg, text: p, font: segFont, fontSize: segSize, color: segColor });
      }
    }
    const richLines = [[]];
    let curW = 0;
    for (const tok of tokens) {
      const w = this.fonts[tok.font].measureText(tok.text, tok.fontSize);
      if (curW > 0 && tok.text.trim() !== '' && curW + w > maxW) {
        richLines.push([tok]);
        curW = w;
      } else {
        if (curW === 0 && tok.text.trim() === '') continue;
        richLines[richLines.length - 1].push(tok);
        curW += w;
      }
    }

    const totalH = richLines.length * lineHeight;
    this.ensureSpace(totalH + spaceAfter);
    const topY = this.cursorY;
    const ops = this.currentPage.bodyOps;

    const pElem = this.createStructElem(tagType, opts.parent || this.currentContainer, { lang: opts.lang || null });

    for (const rLine of richLines) {
      this.cursorY -= lineHeight;
      let curX = x;
      const baseY = this.cursorY + fontSize * 0.25;
      // Group consecutive tokens with identical semantic identity
      let i = 0;
      while (i < rLine.length) {
        const tok = rLine[i];
        let runText = tok.text;
        let j = i + 1;
        while (
          j < rLine.length &&
          rLine[j].font === tok.font &&
          rLine[j].color === tok.color &&
          rLine[j].lang === tok.lang &&
          rLine[j].ref === tok.ref &&
          rLine[j].link?.url === tok.link?.url &&
          rLine[j].flawKey === tok.flawKey
        ) {
          runText += rLine[j].text;
          j++;
        }
        const runW = this.fonts[tok.font].measureText(runText, tok.fontSize);

        if (tok.link) {
          // Create Link annotation + <Link> struct element
          const linkRect = [curX, this.cursorY + 1, curX + runW, this.cursorY + lineHeight - 1];
          const linkInfo = this.#emitLinkRun(pElem, runText, tok, curX, baseY, runW, linkRect);
          if (tok.flawKey && this.hasFlaw(tok.flawKey)) {
            this.recordMistake(tok.flawKey, { page: this.currentPage.number, box: linkRect, object: linkInfo.recordObjId });
          }
        } else if (tok.ref) {
          // Footnote reference marker (<Reference> in correct mode; <Span> if flawed 19-002)
          const isFlawedRef = tok.flawKey && this.hasFlaw(tok.flawKey);
          const refTag = isFlawedRef ? 'Span' : 'Reference';
          const refElem = this.createStructElem(refTag, pElem);
          const mcid = this.allocMcid(refElem);
          ops.push(`/${refTag} << /MCID ${mcid} >> BDC`);
          this.emitTextOps(ops, tok.font, tok.fontSize * 0.78, curX, baseY + fontSize * 0.32, runText, tok.color);
          ops.push('EMC');
          if (isFlawedRef) {
            this.recordMistake(tok.flawKey, {
              page: this.currentPage.number,
              box: [curX, this.cursorY, curX + runW, this.cursorY + lineHeight],
              object: refElem.id,
            });
          }
        } else if (tok.lang) {
          // Foreign language span
          const isFlawedLang = tok.flawKey && this.hasFlaw(tok.flawKey);
          const spanLang = isFlawedLang ? (tok.flawWrongLang || null) : tok.lang;
          const spanElem = this.createStructElem('Span', pElem, { lang: spanLang });
          const mcid = this.allocMcid(spanElem);
          ops.push(`/Span << /MCID ${mcid} >> BDC`);
          this.emitTextOps(ops, tok.font, tok.fontSize, curX, baseY, runText, tok.color);
          ops.push('EMC');
          if (isFlawedLang) {
            this.recordMistake(tok.flawKey, {
              page: this.currentPage.number,
              box: [curX, this.cursorY, curX + runW, this.cursorY + lineHeight],
              object: spanElem.id,
            });
          }
        } else {
          const mcid = this.allocMcid(pElem);
          ops.push(`/${tagType} << /MCID ${mcid} >> BDC`);
          this.emitTextOps(ops, tok.font, tok.fontSize, curX, baseY, runText, tok.color);
          ops.push('EMC');
        }
        curX += runW;
        i = j;
      }
    }

    const box = [x, this.cursorY, x + maxW, topY];
    this.cursorY -= spaceAfter;
    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return { elem: pElem, box, page: this.currentPage.number };
  }

  #emitLinkRun(parentElem, text, tok, x, baseY, width, rect) {
    const ops = this.currentPage.bodyOps;
    const annotId = this.writer.alloc();
    const structParent = this.nextStructParent++;
    const flaw = tok.flawKey && this.hasFlaw(tok.flawKey) ? this.flaws[tok.flawKey] : null;
    const cond = flaw ? flaw.condition : null;

    // 28-011: Link annotation not nested within <Link> tag
    const linkElem = cond === '28-011'
      ? parentElem
      : this.createStructElem('Link', parentElem);

    const mcid = this.allocMcid(linkElem);
    ops.push(`/${linkElem.type} << /MCID ${mcid} >> BDC`);
    this.emitTextOps(ops, tok.font, tok.fontSize, x, baseY, text, tok.color);
    // Subtle underline
    ops.push(`q 0.6 w ${rgbStroke(tok.color)} ${fmtNum(x)} ${fmtNum(baseY - 1.5)} m ${fmtNum(x + width)} ${fmtNum(baseY - 1.5)} l S Q`);
    ops.push('EMC');

    // Attach OBJR
    if (cond !== '28-011') {
      linkElem.kids.push({ kind: 'objr', annotId, pageObjId: this.currentPage.objId });
    }
    this.parentTreeMap.set(structParent, `${linkElem.id} 0 R`);

    // 28-012: Link annotation missing /Contents
    const contentsEntry = cond === '28-012' ? '' : `/Contents ${pdfString(tok.link.alt || text)}`;
    const uri = tok.link.url;
    this.writer.setObject(
      annotId,
      `<< /Type /Annot /Subtype /Link /Rect [${rect.map(fmtNum).join(' ')}] /Border [0 0 0] ${contentsEntry} /F 4 /P ${this.currentPage.objId} 0 R /StructParent ${structParent} /A << /S /URI /URI ${pdfString(uri)} >> >>`
    );
    this.currentPage.annots.push({ objId: annotId, rect, subtype: 'Link' });

    // 28-008 / 28-009 page Tabs flaw
    if (cond === '28-008') this.currentPage.tabsOverride = null;
    if (cond === '28-009') this.currentPage.tabsOverride = '/R';

    return {
      annotId,
      linkElem,
      recordObjId: cond === '28-008' || cond === '28-009' ? this.currentPage.objId : annotId,
    };
  }

  /**
   * Add a list (<L>, <LI>, <Lbl>, <LBody>).
   * opts.ordered: boolean, opts.numbering: 'Decimal' | 'UpperAlpha' | 'LowerAlpha' | 'UpperRoman' | 'LowerRoman'
   */
  addList(items, opts = {}) {
    const fontKey = opts.font || 'sans';
    const fontSize = opts.fontSize || 10;
    const lineHeight = opts.lineHeight || fontSize * 1.4;
    const color = opts.color || '#1E293B';
    const x = opts.x ?? this.contentLeft();
    const maxW = opts.width ?? this.contentWidth();
    const indent = opts.indent ?? 18;
    const ordered = Boolean(opts.ordered);
    const numbering = opts.numbering || (ordered ? 'Decimal' : 'Disc');
    const bulletChar = opts.bullet || '\u2022';

    const flaw16003 = opts.flaw16003 && this.hasFlaw(opts.flaw16003);
    const flaw16001 = opts.flaw16001 && this.hasFlaw(opts.flaw16001);
    const flaw16002 = opts.flaw16002 && this.hasFlaw(opts.flaw16002);
    const flaw09005 = opts.flaw09005 && this.hasFlaw(opts.flaw09005);

    let listAttrs = null;
    if (ordered) {
      if (flaw16001) {
        listAttrs = null; // omit ListNumbering
      } else if (flaw16002) {
        listAttrs = `<< /O /List /ListNumbering /Disc >>`; // invalid for ordered list
      } else {
        listAttrs = `<< /O /List /ListNumbering /${numbering} >>`;
      }
    } else {
      listAttrs = `<< /O /List /ListNumbering /Disc >>`;
    }

    const listElem = flaw16003
      ? null
      : this.createStructElem('L', opts.parent || this.currentContainer, { attrs: listAttrs });

    let firstPage = null;
    let listTopY = null;
    let listBottomY = null;

    for (let idx = 0; idx < items.length; idx++) {
      const itemText = items[idx];
      let lblText = bulletChar;
      if (ordered) {
        if (numbering === 'UpperAlpha') lblText = `${String.fromCharCode(65 + idx)}.`;
        else if (numbering === 'LowerAlpha') lblText = `${String.fromCharCode(97 + idx)}.`;
        else lblText = `${idx + 1}.`;
      }
      const lines = wrapText(this.fonts[fontKey], itemText, fontSize, maxW - indent);
      const itemH = lines.length * lineHeight + 3;
      this.ensureSpace(itemH);
      if (firstPage === null) {
        firstPage = this.currentPage.number;
        listTopY = this.cursorY;
      }

      const ops = this.currentPage.bodyOps;
      const itemTopY = this.cursorY;

      if (flaw16003) {
        // Flaw 16-003: Visual list tagged as plain <P> paragraphs
        const pElem = this.createStructElem('P', opts.parent || this.currentContainer);
        const mcid = this.allocMcid(pElem);
        ops.push(`/P << /MCID ${mcid} >> BDC`);
        this.cursorY -= lineHeight;
        this.emitTextOps(ops, opts.lblFont || fontKey, fontSize, x + 2, this.cursorY + fontSize * 0.25, lblText, opts.lblColor || color);
        this.emitTextOps(ops, fontKey, fontSize, x + indent, this.cursorY + fontSize * 0.25, lines[0], color);
        for (let li = 1; li < lines.length; li++) {
          this.cursorY -= lineHeight;
          this.emitTextOps(ops, fontKey, fontSize, x + indent, this.cursorY + fontSize * 0.25, lines[li], color);
        }
        ops.push('EMC');
        if (idx === 0) {
          this.recordMistake(opts.flaw16003, {
            page: this.currentPage.number,
            box: [x, this.cursorY, x + maxW, itemTopY],
            object: pElem.id,
          });
        }
      } else {
        // Flaw 09-005: LBody directly under L (skipping LI) for first item
        const useBadNest = flaw09005 && idx === 0;
        const liElem = useBadNest ? listElem : this.createStructElem('LI', listElem);

        const lblElem = this.createStructElem('Lbl', liElem);
        const lbodyElem = this.createStructElem('LBody', liElem);

        this.cursorY -= lineHeight;
        const firstBaseY = this.cursorY + fontSize * 0.25;

        // Writer variation: bulletsInside vs separate Lbl mark
        const lblMcid = this.allocMcid(lblElem);
        ops.push(`/Lbl << /MCID ${lblMcid} >> BDC`);
        this.emitTextOps(ops, opts.lblFont || fontKey, fontSize, x + 2, firstBaseY, lblText, opts.lblColor || color);
        ops.push('EMC');

        const bodyMcid = this.allocMcid(lbodyElem);
        ops.push(`/LBody << /MCID ${bodyMcid} >> BDC`);
        this.emitTextOps(ops, fontKey, fontSize, x + indent, firstBaseY, lines[0], color);
        for (let li = 1; li < lines.length; li++) {
          this.cursorY -= lineHeight;
          this.emitTextOps(ops, fontKey, fontSize, x + indent, this.cursorY + fontSize * 0.25, lines[li], color);
        }
        ops.push('EMC');

        if (useBadNest) {
          this.recordMistake(opts.flaw09005, {
            page: this.currentPage.number,
            box: [x, this.cursorY, x + maxW, itemTopY],
            object: lbodyElem.id,
          });
        }
      }
      this.cursorY -= 3;
      listBottomY = this.cursorY;
    }

    if (listElem && (flaw16001 || flaw16002)) {
      const key = flaw16001 ? opts.flaw16001 : opts.flaw16002;
      this.recordMistake(key, {
        page: firstPage,
        box: [x, listBottomY, x + maxW, listTopY],
        object: listElem.id,
      });
    }

    this.cursorY -= (opts.spaceAfter ?? 8);
    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return listElem;
  }

  /**
   * Add a structured Table (<Table>, <THead>, <TBody>, <TR>, <TH>, <TD>).
   * Supports ColSpan, RowSpan, Scope, ID, Headers!
   * rows: Array<Array<{ text, header?, scope?, colSpan?, rowSpan?, id?, headers?, align?, bg?, bold?, flawKey? } | string>>
   */
  addTable(rows, opts = {}) {
    const x = opts.x ?? this.contentLeft();
    const maxW = opts.width ?? this.contentWidth();
    const fontKey = opts.font || 'sans';
    const boldKey = opts.boldFont || 'sansBold';
    const fontSize = opts.fontSize || 9.2;
    const lineHeight = fontSize * 1.32;
    const padX = opts.padX ?? 6;
    const padY = opts.padY ?? 5;
    const headerBg = opts.headerBg || '#1B365D';
    const headerColor = opts.headerColor || '#FFFFFF';
    const stripeBg = opts.stripeBg || '#F8FAFC';
    const borderColor = opts.borderColor || '#CBD5E1';
    const headerRowCount = opts.headerRowCount ?? 1;

    // Normalize cells
    const normRows = rows.map((r, rIdx) =>
      r.map((c) => {
        if (typeof c === 'string') {
          return { text: c, header: rIdx < headerRowCount, scope: rIdx < headerRowCount ? 'Column' : null, colSpan: 1, rowSpan: 1 };
        }
        return {
          text: c.text ?? '',
          header: c.header ?? (rIdx < headerRowCount),
          scope: c.scope ?? (c.header || rIdx < headerRowCount ? 'Column' : null),
          colSpan: c.colSpan || 1,
          rowSpan: c.rowSpan || 1,
          id: c.id || null,
          headers: c.headers || null,
          align: c.align || 'left',
          bg: c.bg || null,
          bold: Boolean(c.bold),
          color: c.color || null,
          flawKey: c.flawKey || null,
          flawType: c.flawType || null,
        };
      })
    );

    // Determine number of grid columns
    const colCount = opts.colWidths
      ? opts.colWidths.length
      : normRows[0].reduce((sum, c) => sum + c.colSpan, 0);
    const colWidths = opts.colWidths || Array(colCount).fill(maxW / colCount);

    // Build grid occupancy for RowSpan / ColSpan
    const grid = Array.from({ length: normRows.length }, () => Array(colCount).fill(null));
    const placements = []; // per row: array of { cell, colStart, rowStart }
    for (let r = 0; r < normRows.length; r++) {
      const rowPlacements = [];
      let cCursor = 0;
      for (const cell of normRows[r]) {
        while (cCursor < colCount && grid[r][cCursor] !== null) cCursor++;
        for (let dr = 0; dr < cell.rowSpan; dr++) {
          for (let dc = 0; dc < cell.colSpan; dc++) {
            if (r + dr < normRows.length && cCursor + dc < colCount) {
              grid[r + dr][cCursor + dc] = cell;
            }
          }
        }
        rowPlacements.push({ cell, colStart: cCursor, rowStart: r });
        cCursor += cell.colSpan;
      }
      placements.push(rowPlacements);
    }

    // Compute row heights
    const rowHeights = normRows.map((_, rIdx) => {
      let maxH = lineHeight + padY * 2;
      for (const p of placements[rIdx]) {
        if (p.cell.rowSpan > 1) continue;
        const spanW = colWidths.slice(p.colStart, p.colStart + p.cell.colSpan).reduce((a, b) => a + b, 0);
        const fKey = p.cell.header || p.cell.bold ? boldKey : fontKey;
        const lines = wrapText(this.fonts[fKey], p.cell.text, fontSize, Math.max(20, spanW - padX * 2));
        const h = lines.length * lineHeight + padY * 2;
        if (h > maxH) maxH = h;
      }
      return maxH;
    });

    const totalTableH = rowHeights.reduce((a, b) => a + b, 0);
    this.ensureSpace(Math.min(totalTableH + 10, 180));

    // Create Table struct element
    const tableParent = opts.parent || this.currentContainer;
    const tableElem = this.createStructElem('Table', tableParent);
    const theadElem = headerRowCount > 0 ? this.createStructElem('THead', tableElem) : null;
    const tbodyElem = this.createStructElem('TBody', tableElem);

    const tableStartPage = this.currentPage.number;
    const tableTopY = this.cursorY;

    // Track y positions per row (supports page breaks between non-rowspan rows)
    for (let r = 0; r < normRows.length; r++) {
      const rh = rowHeights[r];
      // Check if we need a page break (only when not inside a rowspan)
      const inRowSpan = placements[r].some((p) => p.cell.rowSpan > 1);
      if (!inRowSpan && this.cursorY - rh < this.margins.bottom) {
        this.addPage();
      }

      const rowYTop = this.cursorY;
      const rowParent = r < headerRowCount && theadElem ? theadElem : tbodyElem;
      const trElem = this.createStructElem('TR', rowParent);
      const ops = this.currentPage.bodyOps;

      for (const p of placements[r]) {
        const cell = p.cell;
        const cellX = x + colWidths.slice(0, p.colStart).reduce((a, b) => a + b, 0);
        const cellW = colWidths.slice(p.colStart, p.colStart + cell.colSpan).reduce((a, b) => a + b, 0);
        const cellH = rowHeights.slice(r, r + cell.rowSpan).reduce((a, b) => a + b, 0);
        const cellYBottom = rowYTop - cellH;

        // Cell background & border (Artifact)
        const fillHex = cell.bg || (cell.header && r < headerRowCount ? headerBg : (r % 2 === 1 ? stripeBg : '#FFFFFF'));
        this.drawArtifact((aOps) => {
          aOps.push(`q ${rgbFill(fillHex)} ${fmtNum(cellX)} ${fmtNum(cellYBottom)} ${fmtNum(cellW)} ${fmtNum(cellH)} re f Q`);
          aOps.push(`q 0.5 w ${rgbStroke(borderColor)} ${fmtNum(cellX)} ${fmtNum(cellYBottom)} ${fmtNum(cellW)} ${fmtNum(cellH)} re S Q`);
        });

        // Determine cell tag & attributes (with flaw hooks!)
        const activeFlaw = cell.flawKey && this.hasFlaw(cell.flawKey) ? this.flaws[cell.flawKey] : null;
        const cond = activeFlaw ? activeFlaw.condition : null;

        let cellTag = cell.header ? 'TH' : 'TD';
        if (cond === '15-001' || cond === '15-002') cellTag = 'TD';

        const attrParts = ['/O /Table'];
        if (cell.colSpan > 1) attrParts.push(`/ColSpan ${cell.colSpan}`);
        if (cell.rowSpan > 1) attrParts.push(`/RowSpan ${cell.rowSpan}`);

        if (cellTag === 'TH') {
          if (cond === '15-003') {
            // Omit Scope on TH
          } else if (cond === '01-006') {
            // Inappropriate Scope (Row instead of Column or vice versa)
            const wrongScope = cell.scope === 'Row' ? 'Column' : 'Row';
            attrParts.push(`/Scope /${wrongScope}`);
          } else if (cell.scope) {
            attrParts.push(`/Scope /${cell.scope}`);
          }
        }
        if (cell.headers && cell.headers.length > 0 && cond !== '15-005') {
          attrParts.push(`/Headers [${cell.headers.map(pdfString).join(' ')}]`);
        }

        const attrsStr = attrParts.length > 1 ? `<< ${attrParts.join(' ')} >>` : null;

        // 09-004: TD placed directly under Table (bypassing TR)
        const cellParent = cond === '09-004' ? tableElem : trElem;
        const cellElem = this.createStructElem(cellTag, cellParent, {
          attrs: attrsStr,
          elemId: cell.id || null,
        });

        const fKey = cell.header || cell.bold ? boldKey : fontKey;
        const textColor = cell.color || (cell.header && r < headerRowCount && !cell.bg ? headerColor : '#1E293B');
        const lines = wrapText(this.fonts[fKey], cell.text, fontSize, Math.max(20, cellW - padX * 2));

        const mcid = this.allocMcid(cellElem);
        ops.push(`/${cellTag} << /MCID ${mcid} >> BDC`);
        let ty = rowYTop - padY;
        for (const line of lines) {
          ty -= lineHeight;
          let tx = cellX + padX;
          if (cell.align === 'right') {
            const lw = this.fonts[fKey].measureText(line, fontSize);
            tx = cellX + cellW - padX - lw;
          } else if (cell.align === 'center') {
            const lw = this.fonts[fKey].measureText(line, fontSize);
            tx = cellX + (cellW - lw) / 2;
          }
          this.emitTextOps(ops, fKey, fontSize, tx, ty + fontSize * 0.25, line, textColor);
        }
        ops.push('EMC');

        if (activeFlaw) {
          this.recordMistake(cell.flawKey, {
            page: this.currentPage.number,
            box: [cellX, cellYBottom, cellX + cellW, rowYTop],
            object: cellElem.id,
          });
        }
      }
      this.cursorY -= rh;
    }

    if (opts.flaw15004 && this.hasFlaw(opts.flaw15004)) {
      this.recordMistake(opts.flaw15004, {
        page: tableStartPage,
        box: [x, this.cursorY, x + maxW, tableTopY],
        object: tableElem.id,
      });
    }

    this.cursorY -= (opts.spaceAfter ?? 10);
    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return tableElem;
  }

  /**
   * Add a <Figure> with vector graphics callback and optional <Caption>.
   * drawFn(ops, x, yBottom, width, height, helpers)
   */
  addFigure(width, height, drawFn, opts = {}) {
    const x = opts.x ?? this.contentLeft();
    const captionH = opts.caption ? 22 : 0;
    this.ensureSpace(height + captionH + 16);
    const yTop = this.cursorY;
    const yBottom = yTop - height;
    const box = [x, yBottom, x + width, yTop];

    const flaw13001 = opts.flaw13001 && this.hasFlaw(opts.flaw13001);
    const flaw13004 = opts.flaw13004 && this.hasFlaw(opts.flaw13004);
    const flaw13005 = opts.flaw13005 && this.hasFlaw(opts.flaw13005);
    const flaw13008 = opts.flaw13008 && this.hasFlaw(opts.flaw13008);

    const figTag = flaw13001 ? 'P' : 'Figure';
    let alt = opts.alt || null;
    let actualText = opts.actualText || null;

    if (flaw13004) {
      alt = null;
      actualText = null;
    } else if (flaw13005) {
      // ActualText used where Alt is more appropriate
      actualText = alt;
      alt = null;
    } else if (flaw13008) {
      // Alt used where ActualText is required (text-as-graphic figure)
      alt = opts.flawAltText || 'Stylized graphic emblem';
      actualText = null;
    }

    const bboxAttr = figTag === 'Figure'
      ? `<< /O /Layout /BBox [${box.map(fmtNum).join(' ')}] >>`
      : null;

    const figElem = this.createStructElem(figTag, opts.parent || this.currentContainer, {
      alt,
      actualText,
      attrs: bboxAttr,
    });

    const mcid = this.allocMcid(figElem);
    const ops = this.writerOptions.multiStream ? this.currentPage.gfxOps : this.currentPage.bodyOps;
    ops.push(`/${figTag} << /MCID ${mcid} >> BDC`);
    ops.push('q');
    drawFn(ops, x, yBottom, width, height, {
      emitText: (fontKey, fontSize, tx, ty, text, colorHex) =>
        this.emitTextOps(ops, fontKey, fontSize, tx, ty, text, colorHex),
      measureText: (fontKey, text, fontSize) => this.fonts[fontKey].measureText(text, fontSize),
    });
    ops.push('Q');
    ops.push('EMC');

    const activeFlawKey = flaw13001 ? opts.flaw13001 : flaw13004 ? opts.flaw13004 : flaw13005 ? opts.flaw13005 : flaw13008 ? opts.flaw13008 : null;
    if (activeFlawKey) {
      this.recordMistake(activeFlawKey, { page: this.currentPage.number, box, object: figElem.id });
    }

    this.cursorY = yBottom - 6;

    if (opts.caption) {
      const flaw13003 = opts.flaw13003 && this.hasFlaw(opts.flaw13003);
      const capTag = flaw13003 ? 'P' : 'Caption';
      const capRes = this.addParagraph(opts.caption, {
        tagType: capTag,
        font: opts.captionFont || 'sansItalic',
        fontSize: opts.captionSize || 8.8,
        color: '#475569',
        x,
        width,
        spaceAfter: opts.spaceAfter ?? 10,
      });
      if (flaw13003) {
        this.recordMistake(opts.flaw13003, {
          page: capRes.page,
          box: capRes.box,
          object: capRes.elem.id,
        });
      }
    } else {
      this.cursorY -= (opts.spaceAfter ?? 8);
    }

    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return { elem: figElem, box };
  }

  /**
   * Add a <Formula> block with /Alt.
   */
  addFormula(displayText, altText, opts = {}) {
    const flaw17001 = opts.flaw17001 && this.hasFlaw(opts.flaw17001);
    const flaw17002 = opts.flaw17002 && this.hasFlaw(opts.flaw17002);
    const tagType = flaw17001 ? 'P' : 'Formula';
    const alt = flaw17002 ? null : altText;
    const res = this.addParagraph(displayText, {
      tagType,
      alt,
      font: opts.font || 'monoBold',
      fontSize: opts.fontSize || 10.5,
      color: opts.color || '#0F172A',
      bgColor: opts.bgColor || '#F1F5F9',
      borderColor: opts.borderColor || '#CBD5E1',
      pad: 8,
      spaceAfter: opts.spaceAfter ?? 10,
    });
    if (flaw17001) {
      this.recordMistake(opts.flaw17001, { page: res.page, box: res.box, object: res.elem.id });
    } else if (flaw17002) {
      this.recordMistake(opts.flaw17002, { page: res.page, box: res.box, object: res.elem.id });
    }
    return res;
  }

  /**
   * Add an interactive AcroForm field (<Form> with Widget annotation + appearance stream).
   * fieldType: 'text' | 'checkbox'
   */
  addFormField(label, fieldName, opts = {}) {
    const fieldType = opts.fieldType || 'text';
    const x = opts.x ?? this.contentLeft();
    const maxW = opts.width ?? this.contentWidth();
    const labelFont = opts.labelFont || 'sansBold';
    const fontSize = opts.fontSize || 9.5;
    const fieldH = fieldType === 'checkbox' ? 14 : (opts.fieldHeight || 20);
    const totalH = fieldType === 'checkbox' ? 20 : fieldH + 18;
    this.ensureSpace(totalH + 8);

    const ops = this.currentPage.bodyOps;
    const topY = this.cursorY;

    const flaw28005 = opts.flaw28005 && this.hasFlaw(opts.flaw28005);
    const flaw28010 = opts.flaw28010 && this.hasFlaw(opts.flaw28010);
    const flaw28001 = opts.flaw28001 && this.hasFlaw(opts.flaw28001);

    let rect;
    if (fieldType === 'checkbox') {
      const boxY = topY - 15;
      rect = [x, boxY, x + 14, boxY + 14];
      // Draw visual label as <P>
      const pElem = this.createStructElem('P', this.currentContainer);
      const mcid = this.allocMcid(pElem);
      ops.push(`/P << /MCID ${mcid} >> BDC`);
      this.emitTextOps(ops, 'sans', fontSize, x + 22, boxY + 3, label, '#1E293B');
      ops.push('EMC');
      this.cursorY = boxY - 8;
    } else {
      // Draw label above field
      const pElem = this.createStructElem('P', this.currentContainer);
      const mcid = this.allocMcid(pElem);
      ops.push(`/P << /MCID ${mcid} >> BDC`);
      this.emitTextOps(ops, labelFont, fontSize, x, topY - 11, label, '#1E293B');
      ops.push('EMC');
      const boxY = topY - 16 - fieldH;
      rect = [x, boxY, x + maxW, boxY + fieldH];
      this.cursorY = boxY - 10;
    }

    // Create appearance stream (marked as Artifact so no untagged content)
    const w = rect[2] - rect[0];
    const h = rect[3] - rect[1];
    const apContent = `/Artifact BMC\nq 0.98 0.99 1 rg 0 0 ${fmtNum(w)} ${fmtNum(h)} re f 0.6 0.65 0.72 RG 0.8 w 0.4 0.4 ${fmtNum(w - 0.8)} ${fmtNum(h - 0.8)} re S Q\nEMC\n`;
    const apId = this.writer.addStream(
      {
        Type: '/XObject',
        Subtype: '/Form',
        FormType: 1,
        BBox: `[0 0 ${fmtNum(w)} ${fmtNum(h)}]`,
        Resources: '<< >>',
      },
      apContent,
      true
    );

    const widgetId = this.writer.alloc();
    const structParent = this.nextStructParent++;

    // Flaw 28-010: Widget not nested inside <Form> (placed inside <P> instead)
    const formElem = flaw28010
      ? this.createStructElem('P', this.currentContainer)
      : this.createStructElem('Form', this.currentContainer);

    formElem.kids.push({ kind: 'objr', annotId: widgetId, pageObjId: this.currentPage.objId });
    this.parentTreeMap.set(structParent, `${formElem.id} 0 R`);

    // Flaw 28-005: Missing /TU and no /Alt on <Form>
    const tuEntry = flaw28005 ? '' : `/TU ${pdfString(opts.tu || label)}`;
    const ft = fieldType === 'checkbox' ? '/Btn' : '/Tx';
    const extraBtn = fieldType === 'checkbox'
      ? `/AS /Off /V /Off /AP << /N << /Off ${apId} 0 R /Yes ${apId} 0 R >> >>`
      : `/V () /DA (/F1 10 Tf 0 g) /AP << /N ${apId} 0 R >>`;

    this.writer.setObject(
      widgetId,
      `<< /Type /Annot /Subtype /Widget /FT ${ft} /T ${pdfString(fieldName)} ${tuEntry} /Rect [${rect.map(fmtNum).join(' ')}] /F 4 /P ${this.currentPage.objId} 0 R /StructParent ${structParent} ${extraBtn} >>`
    );

    this.currentPage.annots.push({ objId: widgetId, rect, subtype: 'Widget' });
    this.acroFields.push(widgetId);

    if (flaw28005) {
      this.recordMistake(opts.flaw28005, { page: this.currentPage.number, box: rect, object: widgetId });
    } else if (flaw28010) {
      this.recordMistake(opts.flaw28010, { page: this.currentPage.number, box: rect, object: widgetId });
    } else if (flaw28001) {
      // Flaw 28-001: Move <Form> struct elem to end of document container later (out of reading order)
      this._deferredOrderMove = this._deferredOrderMove || [];
      this._deferredOrderMove.push({ elem: formElem, parent: this.currentContainer, flawKey: opts.flaw28001, page: this.currentPage.number, box: rect });
    }

    if (this.columns) this.columns.maxBottomY = Math.min(this.columns.maxBottomY, this.cursorY);
    return { widgetId, formElem, rect };
  }

  /**
   * Add a footnote (<Note> with unique /ID) at the bottom of the current flow.
   */
  addFootnote(noteId, marker, text, opts = {}) {
    const flaw19001 = opts.flaw19001 && this.hasFlaw(opts.flaw19001);
    const flaw19003 = opts.flaw19003 && this.hasFlaw(opts.flaw19003);
    const flaw19004 = opts.flaw19004 && this.hasFlaw(opts.flaw19004);

    const tagType = flaw19001 ? 'P' : 'Note';
    const elemId = flaw19001 || flaw19003 ? null : (flaw19004 ? opts.duplicateId : noteId);

    const res = this.addParagraph(`${marker} ${text}`, {
      tagType,
      elemId,
      font: opts.font || 'sans',
      fontSize: opts.fontSize || 8.5,
      color: '#475569',
      spaceAfter: opts.spaceAfter ?? 4,
    });
    if (flaw19001) {
      this.recordMistake(opts.flaw19001, { page: res.page, box: res.box, object: res.elem.id });
    } else if (flaw19003) {
      this.recordMistake(opts.flaw19003, { page: res.page, box: res.box, object: res.elem.id });
    } else if (flaw19004) {
      this.recordMistake(opts.flaw19004, { page: res.page, box: res.box, object: res.elem.id });
    }
    return res;
  }

  /**
   * Add a Table of Contents (<TOC> / <TOCI>).
   */
  addToc(entries, opts = {}) {
    const flaw09006 = opts.flaw09006 && this.hasFlaw(opts.flaw09006);
    const tocElem = this.createStructElem('TOC', this.currentContainer);
    const x = opts.x ?? this.contentLeft();
    const maxW = opts.width ?? this.contentWidth();
    const fontKey = opts.font || 'sans';
    const fontSize = opts.fontSize || 9.8;
    const lineHeight = fontSize * 1.55;

    for (let i = 0; i < entries.length; i++) {
      const { title, pageNum } = entries[i];
      this.ensureSpace(lineHeight + 4);
      const topY = this.cursorY;
      this.cursorY -= lineHeight;
      const badItem = flaw09006 && i === 0;
      const itemTag = badItem ? 'P' : 'TOCI';
      const itemElem = this.createStructElem(itemTag, tocElem);
      const mcid = this.allocMcid(itemElem);
      const ops = this.currentPage.bodyOps;
      const baseY = this.cursorY + fontSize * 0.25;
      const pageStr = String(pageNum);
      const pw = this.fonts[fontKey].measureText(pageStr, fontSize);

      ops.push(`/${itemTag} << /MCID ${mcid} >> BDC`);
      this.emitTextOps(ops, fontKey, fontSize, x, baseY, title, '#1E293B');
      this.emitTextOps(ops, fontKey, fontSize, x + maxW - pw, baseY, pageStr, '#475569');
      ops.push('EMC');

      // Dotted leader as Artifact
      const tw = this.fonts[fontKey].measureText(title, fontSize);
      if (x + tw + 12 < x + maxW - pw - 10) {
        this.drawArtifact((aOps) => {
          aOps.push(`q [1 3] 0 d 0.5 w ${rgbStroke('#94A3B8')} ${fmtNum(x + tw + 6)} ${fmtNum(baseY + 1)} m ${fmtNum(x + maxW - pw - 6)} ${fmtNum(baseY + 1)} l S Q`);
        });
      }

      if (badItem) {
        this.recordMistake(opts.flaw09006, {
          page: this.currentPage.number,
          box: [x, this.cursorY, x + maxW, topY],
          object: itemElem.id,
        });
      }
    }
    this.cursorY -= (opts.spaceAfter ?? 12);
    return tocElem;
  }

  /**
   * Register a Form XObject (supports nested XObjects!) and draw it on the current page.
   */
  addFormXObject(name, width, height, contentStr, opts = {}) {
    const xobjRes = opts.resources || '<< >>';
    const xobjId = this.writer.addStream(
      {
        Type: '/XObject',
        Subtype: '/Form',
        FormType: 1,
        BBox: `[0 0 ${fmtNum(width)} ${fmtNum(height)}]`,
        Resources: xobjRes,
      },
      contentStr,
      true
    );
    if (this.writerOptions.inheritedResources || !this.currentPage) {
      this.globalXObjects.set(name, xobjId);
    } else {
      this.currentPage.xobjects.set(name, xobjId);
    }
    return xobjId;
  }

  /**
   * Render headers & footers on all pages, serialize StructTreeRoot, Catalog, and return PDF Buffer.
   */
  finalize() {
    // Apply any deferred reading-order moves (e.g., 28-001)
    if (this._deferredOrderMove) {
      for (const mv of this._deferredOrderMove) {
        const idx = mv.parent.kids.findIndex((k) => k.kind === 'elem' && k.elem === mv.elem);
        if (idx >= 0) {
          const [item] = mv.parent.kids.splice(idx, 1);
          mv.parent.kids.push(item);
          this.recordMistake(mv.flawKey, { page: mv.page, box: mv.box, object: mv.elem.id });
        }
      }
    }

    // Apply running headers & footers across all pages
    const totalPages = this.pages.length;
    if (this.headerFooter) {
      for (const page of this.pages) {
        this.headerFooter(this, page, totalPages);
      }
    }

    // Finalize fonts
    const fontResDict = this.writer.finalizeFonts();

    // Build /Pages tree
    const pagesRootId = this.writer.alloc();
    const pageRefs = [];

    for (const page of this.pages) {
      pageRefs.push(`${page.objId} 0 R`);

      // Content streams: single or multi-stream
      let contentsEntry;
      if (this.writerOptions.multiStream) {
        const streamIds = [];
        if (page.headerOps.length > 0) {
          streamIds.push(this.writer.addStream({}, page.headerOps.join('\n') + '\n', true));
        }
        streamIds.push(this.writer.addStream({}, page.bodyOps.join('\n') + '\n', true));
        if (page.gfxOps.length > 0) {
          streamIds.push(this.writer.addStream({}, page.gfxOps.join('\n') + '\n', true));
        }
        contentsEntry = `[${streamIds.map((id) => `${id} 0 R`).join(' ')}]`;
      } else {
        const allOps = [...page.headerOps, ...page.bodyOps, ...page.gfxOps].join('\n') + '\n';
        const stmId = this.writer.addStream({}, allOps, true);
        contentsEntry = `${stmId} 0 R`;
      }

      // Page Resources (omitted if inheritedResources is true and page has no local XObjects)
      let resEntry = '';
      if (!this.writerOptions.inheritedResources || page.xobjects.size > 0) {
        const xobjParts = [];
        for (const [xn, xid] of page.xobjects.entries()) xobjParts.push(`/${xn} ${xid} 0 R`);
        for (const [xn, xid] of this.globalXObjects.entries()) {
          if (!page.xobjects.has(xn)) xobjParts.push(`/${xn} ${xid} 0 R`);
        }
        const xobjStr = xobjParts.length > 0 ? `/XObject << ${xobjParts.join(' ')} >>` : '';
        resEntry = `/Resources << /Font ${fontResDict} ${xobjStr} >>`;
      }

      // Page Annots & Tabs
      let annotsEntry = '';
      let tabsEntry = '';
      if (page.annots.length > 0) {
        annotsEntry = `/Annots [${page.annots.map((a) => `${a.objId} 0 R`).join(' ')}]`;
        if (page.tabsOverride === undefined) {
          tabsEntry = '/Tabs /S';
        } else if (page.tabsOverride !== null) {
          tabsEntry = `/Tabs ${page.tabsOverride}`;
        }
      }

      // ParentTree entry for page MCIDs
      if (page.mcidElems.length > 0) {
        const arr = page.mcidElems.map((eid) => `${eid} 0 R`).join(' ');
        this.parentTreeMap.set(page.structParents, `[${arr}]`);
      }

      this.writer.setObject(
        page.objId,
        `<< /Type /Page /Parent ${pagesRootId} 0 R /MediaBox [0 0 ${fmtNum(this.pageWidth)} ${fmtNum(this.pageHeight)}] /Contents ${contentsEntry} ${resEntry} ${annotsEntry} ${tabsEntry} /StructParents ${page.structParents} >>`
      );
    }

    // Inherited Resources on /Pages root if enabled
    let pagesResEntry = '';
    if (this.writerOptions.inheritedResources) {
      const xobjParts = [];
      for (const [xn, xid] of this.globalXObjects.entries()) xobjParts.push(`/${xn} ${xid} 0 R`);
      const xobjStr = xobjParts.length > 0 ? `/XObject << ${xobjParts.join(' ')} >>` : '';
      pagesResEntry = `/Resources << /Font ${fontResDict} ${xobjStr} >>`;
    }

    this.writer.setObject(
      pagesRootId,
      `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${this.pages.length} ${pagesResEntry} >>`
    );

    // Serialize StructElems recursively
    const useMcr = Boolean(this.writerOptions.useMcr);
    const serializeElem = (elem) => {
      const parts = [`/Type /StructElem`, `/S ${pdfName(elem.type)}`, `/P ${elem.parent} 0 R`];
      if (elem.pgObjId) parts.push(`/Pg ${elem.pgObjId} 0 R`);
      if (elem.lang) parts.push(`/Lang ${pdfString(elem.lang)}`);
      if (elem.alt !== null) parts.push(`/Alt ${pdfString(elem.alt)}`);
      if (elem.actualText !== null) parts.push(`/ActualText ${pdfString(elem.actualText)}`);
      if (elem.elemId !== null) parts.push(`/ID ${pdfString(elem.elemId)}`);
      if (elem.attrs) parts.push(`/A ${elem.attrs}`);

      if (elem.kids.length > 0) {
        const kParts = [];
        for (const k of elem.kids) {
          if (k.kind === 'elem') {
            serializeElem(k.elem);
            kParts.push(`${k.elem.id} 0 R`);
          } else if (k.kind === 'mcid') {
            if (useMcr || k.pageObjId !== elem.pgObjId) {
              kParts.push(`<< /Type /MCR /Pg ${k.pageObjId} 0 R /MCID ${k.mcid} >>`);
            } else {
              kParts.push(String(k.mcid));
            }
          } else if (k.kind === 'objr') {
            kParts.push(`<< /Type /OBJR /Obj ${k.annotId} 0 R /Pg ${k.pageObjId} 0 R >>`);
          }
        }
        parts.push(kParts.length === 1 ? `/K ${kParts[0]}` : `/K [${kParts.join(' ')}]`);
      }

      this.writer.setObject(elem.id, `<< ${parts.join(' ')} >>`);
    };

    serializeElem(this.docStruct);

    // ParentTree & RoleMap
    const parentTreeId = this.writer.buildParentTree(this.parentTreeMap);
    let roleMapEntry = '';
    const rmKeys = Object.keys(this.roleMap);
    if (rmKeys.length > 0) {
      const rmBody = rmKeys.map((k) => `${pdfName(k)} ${pdfName(this.roleMap[k])}`).join(' ');
      const rmId = this.writer.addObject(`<< ${rmBody} >>`);
      roleMapEntry = `/RoleMap ${rmId} 0 R`;
    }

    this.writer.setObject(
      this.structTreeRootId,
      `<< /Type /StructTreeRoot /K ${this.docStruct.id} 0 R /ParentTree ${parentTreeId} 0 R /ParentTreeNextKey ${this.nextStructParent} ${roleMapEntry} >>`
    );

    // Outlines (Bookmarks)
    let outlinesEntry = '';
    if (this.outlines.length > 0) {
      const outlinesRootId = this.writer.alloc();
      const itemIds = this.outlines.map(() => this.writer.alloc());
      for (let i = 0; i < this.outlines.length; i++) {
        const o = this.outlines[i];
        const prev = i > 0 ? `/Prev ${itemIds[i - 1]} 0 R` : '';
        const next = i < this.outlines.length - 1 ? `/Next ${itemIds[i + 1]} 0 R` : '';
        this.writer.setObject(
          itemIds[i],
          `<< /Title ${pdfString(o.title)} /Parent ${outlinesRootId} 0 R ${prev} ${next} /Dest [${o.pageObjId} 0 R /XYZ null ${fmtNum(o.y)} null] >>`
        );
      }
      this.writer.setObject(
        outlinesRootId,
        `<< /Type /Outlines /First ${itemIds[0]} 0 R /Last ${itemIds[itemIds.length - 1]} 0 R /Count ${itemIds.length} >>`
      );
      outlinesEntry = `/Outlines ${outlinesRootId} 0 R`;
    }

    // AcroForm
    let acroFormEntry = '';
    if (this.acroFields.length > 0) {
      const acroId = this.writer.addObject(
        `<< /Fields [${this.acroFields.map((id) => `${id} 0 R`).join(' ')}] /DR << /Font ${fontResDict} >> /DA (/F1 10 Tf 0 g) >>`
      );
      acroFormEntry = `/AcroForm ${acroId} 0 R`;
    }

    // Metadata & Info
    const title = this.metaOverrides.title ?? this.config.title;
    const author = this.config.author || 'Municipal Publishing Office';
    const lang = this.metaOverrides.lang !== undefined ? this.metaOverrides.lang : this.config.language;
    const createDate = this.config.createDate || '2027-01-02T10:00:00+01:00';
    const producer = this.config.producer || 'CivicPress PDF Engine 2.4';

    const metaId = this.writer.buildXmpMetadata({
      title,
      author,
      lang: lang || this.config.language,
      createDate,
      producer,
      omitPdfUaId: Boolean(this.metaOverrides.omitPdfUaId),
      omitDcTitle: Boolean(this.metaOverrides.omitDcTitle),
    });

    const infoId = this.writer.addObject(
      `<< /Title ${pdfString(title)} /Author ${pdfString(author)} /Creator ${pdfString(producer)} /Producer ${pdfString(producer)} /CreationDate (D:20270102100000+01'00') /ModDate (D:20270102100000+01'00') >>`,
      false
    );

    // MarkInfo & ViewerPreferences
    const suspectsEntry = this.metaOverrides.suspectsTrue ? ' /Suspects true' : '';
    const markInfoEntry = `/MarkInfo << /Marked true${suspectsEntry} >>`;

    let viewerPrefEntry = '/ViewerPreferences << /DisplayDocTitle true >>';
    if (this.metaOverrides.omitDisplayDocTitle) {
      viewerPrefEntry = '/ViewerPreferences << /FitWindow false >>';
    } else if (this.metaOverrides.displayDocTitleFalse) {
      viewerPrefEntry = '/ViewerPreferences << /DisplayDocTitle false >>';
    }

    const langEntry = lang ? `/Lang ${pdfString(lang)}` : '';

    const catalogId = this.writer.addObject(
      `<< /Type /Catalog /Pages ${pagesRootId} 0 R ${langEntry} ${markInfoEntry} ${viewerPrefEntry} /Metadata ${metaId} 0 R /StructTreeRoot ${this.structTreeRootId} 0 R ${outlinesEntry} ${acroFormEntry} >>`,
      false
    );

    // Record any catalog/metadata-level mistakes with exact object IDs
    if (this._metaMistakes) {
      for (const m of this._metaMistakes) {
        const objId = m.target === 'metadata' ? metaId : m.target === 'rolemap' ? this.structTreeRootId : catalogId;
        this.recordMistake(m.flawKey, { page: 1, box: [0, 0, this.pageWidth, this.pageHeight], object: objId });
      }
    }

    return {
      buffer: this.writer.serialize(catalogId, infoId),
      pages: this.pages.length,
      mistakes: this.recordedMistakes,
      catalogId,
      metaId,
      structTreeRootId: this.structTreeRootId,
    };
  }
}
