import { PdfWriter, pdfStr, pdfName, fmtNum } from './pdf-writer.mjs';
import { loadFont } from './ttf.mjs';

export { fmtNum };

export const PAGE_W = 595.28; // A4 width in pt
export const PAGE_H = 841.89; // A4 height in pt

/**
 * Structure tree node.
 */
export class StructNode {
  constructor(type, opts = {}) {
    this.type = type; // Standard or custom tag name (without leading '/')
    this.parent = opts.parent || null;
    this.children = []; // StructNode | { kind: 'mcid', pageIdx, mcid } | { kind: 'objr', pageIdx, objNum }
    this.pageIdx = opts.pageIdx ?? null;
    this.alt = opts.alt ?? null;
    this.actualText = opts.actualText ?? null;
    this.lang = opts.lang ?? null;
    this.id = opts.id ?? null;
    this.attrs = opts.attrs ?? null; // Raw PDF dict or array string for /A
    this.useMcr = Boolean(opts.useMcr);
    this.objNum = null; // Filled during finalization
    this.bbox = opts.bbox ?? null; // [x1, y1, x2, y2] in PDF pts
  }

  addChild(node) {
    node.parent = this;
    this.children.push(node);
    return node;
  }

  addMcid(pageIdx, mcid) {
    if (this.pageIdx === null) this.pageIdx = pageIdx;
    this.children.push({ kind: 'mcid', pageIdx, mcid });
  }

  addObjr(pageIdx, objNum) {
    if (this.pageIdx === null) this.pageIdx = pageIdx;
    this.children.push({ kind: 'objr', pageIdx, objNum });
  }
}

/**
 * Page state holder.
 */
class PageState {
  constructor(index, margin = { top: 62, bottom: 58, left: 54, right: 54 }) {
    this.index = index;
    this.margin = margin;
    this.streams = [[]]; // array of operator arrays (supports multiple streams per page)
    this.mcidToNode = []; // mcid -> StructNode
    this.nextMcid = 0;
    this.annots = []; // { objNum, structParentKey, structNode, rect, dictBuilder }
    this.xobjects = new Map(); // name -> objNum
    this.y = PAGE_H - margin.top;
    this.tabs = '/S'; // null to omit (28-008), '/R' for wrong (28-009)
    this.objNum = null;
  }

  curStream() {
    return this.streams[this.streams.length - 1];
  }

  newStream() {
    this.streams.push([]);
  }

  pushOp(op) {
    this.curStream().push(op);
  }

  allocMcid(structNode) {
    const mcid = this.nextMcid++;
    this.mcidToNode[mcid] = structNode;
    return mcid;
  }
}

/**
 * High-level PDF/UA-1 Document Builder.
 */
export class DocBuilder {
  constructor(opts) {
    this.fontsDir = opts.fontsDir;
    this.title = opts.title;
    this.description = opts.description || '';
    this.creator = opts.creator || '';
    this.language = opts.language || 'en';
    this.seed = opts.seed || 'doc';
    this.margin = opts.margin || { top: 64, bottom: 58, left: 54, right: 54 };

    // Writing-style variations (harmless habits present in BOTH correct and flawed versions)
    this.useObjectStreams = Boolean(opts.useObjectStreams);
    this.parentTreeKids = Boolean(opts.parentTreeKids);
    this.unusedParentTreeKey = Boolean(opts.unusedParentTreeKey);
    this.inheritedResources = Boolean(opts.inheritedResources);
    this.multiStreamPages = Boolean(opts.multiStreamPages);
    this.useMcr = Boolean(opts.useMcr);
    this.splitTextPieces = Boolean(opts.splitTextPieces);
    this.roleMap = { ...(opts.roleMap || {}) };

    // Document-level metadata/catalog overrides (for controlled flaws)
    this.includePdfUaId = opts.includePdfUaId ?? true;
    this.includeDcTitle = opts.includeDcTitle ?? true;
    this.xmpTitle = opts.xmpTitle ?? this.title;
    this.displayDocTitle = opts.displayDocTitle ?? true; // true | false | null (omit)
    this.catalogLang = opts.catalogLang !== undefined ? opts.catalogLang : this.language;
    this.suspects = Boolean(opts.suspects);
    this.runningHeader = opts.runningHeader ?? this.title;
    this.runningFooter = opts.runningFooter ?? '';

    // Color palette
    this.colors = {
      primary: [0.12, 0.25, 0.42],
      accent: [0.75, 0.32, 0.16],
      text: [0.11, 0.13, 0.16],
      muted: [0.42, 0.46, 0.52],
      lightBg: [0.95, 0.96, 0.98],
      border: [0.78, 0.81, 0.85],
      ...(opts.colors || {}),
    };

    // Font registry
    this.fontSpecs = {
      F1: ['LiberationSans-Regular.ttf', 'LiberationSans'],
      F2: ['LiberationSans-Bold.ttf', 'LiberationSans-Bold'],
      F3: ['LiberationSans-Italic.ttf', 'LiberationSans-Italic'],
      F4: ['LiberationSerif-Regular.ttf', 'LiberationSerif'],
      F5: ['LiberationSerif-Bold.ttf', 'LiberationSerif-Bold'],
      F6: ['LiberationSerif-Italic.ttf', 'LiberationSerif-Italic'],
      F7: ['LiberationMono-Regular.ttf', 'LiberationMono'],
      F8: ['DejaVuSans.ttf', 'DejaVuSans'],
      F9: ['DejaVuSans-Bold.ttf', 'DejaVuSans-Bold'],
    };
    this.loadedFonts = {};
    this.usedChars = {}; // F1 -> Map<gid, cp>
    this.toUnicodeOverrides = {}; // F1 -> Map<gid, hexStr>

    // Structure tree root
    this.docRoot = new StructNode('Document');
    this.pages = [];
    this.currentPage = null;
    this.outlines = []; // { title, pageIdx, y }
    this.embeddedFiles = []; // { name, data, includeF, includeUF }
    this.formXObjects = []; // built during finalize
    this.pendingFormXObjects = new Map(); // name -> { bbox, ops, nestedNames, hasMcid }
    this.mistakes = []; // { condition, page, box, objectRefFn, where, why, repair, personSupplies, evidenceNeeded, acceptAlso }

    // References to catalog/metadata/etc. populated at finalize
    this.specialObjNums = {};
    this.textBlocks = []; // For uniqueness test tracking if needed
  }

  font(key) {
    if (!this.loadedFonts[key]) {
      const [file, ps] = this.fontSpecs[key];
      this.loadedFonts[key] = loadFont(this.fontsDir, file, ps);
      this.usedChars[key] = new Map();
    }
    return this.loadedFonts[key];
  }

  encode(fontKey, text) {
    const ttf = this.font(fontKey);
    return ttf.encodeHex(text, this.usedChars[fontKey]);
  }

  measure(fontKey, text, size) {
    return this.font(fontKey).measureText(text, size);
  }

  wrap(fontKey, text, size, maxWidth) {
    return this.font(fontKey).wrapText(text, size, maxWidth);
  }

  contentWidth() {
    return PAGE_W - this.margin.left - this.margin.right;
  }

  /**
   * Record a mistake for key.json. objectRef can be:
   * - a StructNode (uses node.objNum)
   * - a function () => objNum (evaluated after finalize)
   * - a string key into this.specialObjNums ('catalog', 'xmp', 'structTreeRoot', 'roleMap', etc.)
   */
  recordMistake(spec) {
    this.mistakes.push(spec);
  }

  /**
   * Start a new page and optionally draw running header/footer.
   */
  addPage(opts = {}) {
    const idx = this.pages.length;
    const p = new PageState(idx, this.margin);
    this.pages.push(p);
    this.currentPage = p;

    const showHeader = opts.showHeader ?? (idx > 0 && Boolean(this.runningHeader));
    const showFooter = opts.showFooter ?? true;

    if (showHeader && this.runningHeader) {
      this._drawRunningHeader(p, opts.headerFlaw || null);
    }
    if (showFooter) {
      this._drawRunningFooter(p, opts.footerFlaw || null);
    }
    if (this.multiStreamPages) {
      p.newStream();
    }
    return p;
  }

  _drawRunningHeader(p, flaw) {
    const y = PAGE_H - 36;
    const fKey = 'F1';
    const size = 8.5;
    const hex = this.encode(fKey, this.runningHeader);
    const [r, g, b] = this.colors.muted;
    const [br, bg, bb] = this.colors.border;

    if (flaw === '18-001') {
      // Tagged as <P> instead of pagination Artifact!
      const node = new StructNode('P', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [this.margin.left, y - 3, PAGE_W - this.margin.right, y + 10],
      });
      const mcid = p.allocMcid(node);
      node.addMcid(p.index, mcid);
      this.docRoot.addChild(node);
      p.pushOp(`/P << /MCID ${mcid} >> BDC`);
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${hex} Tj ET`);
      p.pushOp('EMC');
      p.pushOp(`/Artifact << /Type /Layout >> BDC`);
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y - 6)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y - 6)} l S Q`);
      p.pushOp('EMC');
      p._headerNode = node;
    } else if (flaw === '18-002') {
      // Marked as /Artifact /Pagination without /Subtype /Header
      p.pushOp('/Artifact << /Type /Pagination >> BDC');
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${hex} Tj ET`);
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y - 6)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y - 6)} l S Q`);
      p.pushOp('EMC');
    } else {
      p.pushOp('/Artifact << /Type /Pagination /Subtype /Header >> BDC');
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${hex} Tj ET`);
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y - 6)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y - 6)} l S Q`);
      p.pushOp('EMC');
    }
  }

  _drawRunningFooter(p, flaw) {
    const y = 30;
    const fKey = 'F1';
    const size = 8.5;
    const [r, g, b] = this.colors.muted;
    const [br, bg, bb] = this.colors.border;
    const pageLabel = String(p.index + 1);
    const leftText = this.runningFooter || this.creator || '';
    const leftHex = leftText ? this.encode(fKey, leftText) : null;
    const rightHex = this.encode(fKey, pageLabel);
    const rightW = this.measure(fKey, pageLabel, size);
    const rightX = PAGE_W - this.margin.right - rightW;

    if (flaw === '18-001') {
      const node = new StructNode('P', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [this.margin.left, y - 3, PAGE_W - this.margin.right, y + 10],
      });
      const mcid = p.allocMcid(node);
      node.addMcid(p.index, mcid);
      this.docRoot.addChild(node);
      p.pushOp(`/Artifact << /Type /Layout >> BDC`);
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y + 13)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y + 13)} l S Q`);
      p.pushOp('EMC');
      p.pushOp(`/P << /MCID ${mcid} >> BDC`);
      if (leftHex) {
        p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${leftHex} Tj ET`);
      }
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(rightX)} ${fmtNum(y)} Td ${rightHex} Tj ET`);
      p.pushOp('EMC');
      p._footerNode = node;
    } else if (flaw === '18-002') {
      p.pushOp('/Artifact BDC');
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y + 13)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y + 13)} l S Q`);
      if (leftHex) {
        p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${leftHex} Tj ET`);
      }
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(rightX)} ${fmtNum(y)} Td ${rightHex} Tj ET`);
      p.pushOp('EMC');
    } else {
      p.pushOp('/Artifact << /Type /Pagination /Subtype /Footer >> BDC');
      p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(this.margin.left)} ${fmtNum(y + 13)} m ${fmtNum(PAGE_W - this.margin.right)} ${fmtNum(y + 13)} l S Q`);
      if (leftHex) {
        p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(this.margin.left)} ${fmtNum(y)} Td ${leftHex} Tj ET`);
      }
      p.pushOp(`BT /${fKey} ${size} Tf ${r} ${g} ${b} rg ${fmtNum(rightX)} ${fmtNum(y)} Td ${rightHex} Tj ET`);
      p.pushOp('EMC');
    }
  }

  ensureSpace(neededHeight, pageOpts = {}) {
    if (!this.currentPage || this.currentPage.y - neededHeight < this.margin.bottom) {
      this.addPage(pageOpts);
    }
  }

  /**
   * Emit text line(s), optionally split into multiple Tj chunks (harmless habit).
   */
  _emitTextOps(p, fKey, size, x, y, text, color) {
    const [r, g, b] = color;
    if (this.splitTextPieces && text.length > 18) {
      // Split into 2-4 pieces inside one BT..ET
      const words = text.split(' ');
      const mid = Math.ceil(words.length / 2);
      const part1 = words.slice(0, mid).join(' ') + (mid < words.length ? ' ' : '');
      const part2 = words.slice(mid).join(' ');
      const h1 = this.encode(fKey, part1);
      const h2 = part2 ? this.encode(fKey, part2) : null;
      p.pushOp(
        `BT /${fKey} ${fmtNum(size)} Tf ${r} ${g} ${b} rg ${fmtNum(x)} ${fmtNum(y)} Td ${h1} Tj` +
          (h2 ? ` ${h2} Tj` : '') +
          ' ET'
      );
    } else {
      const hex = this.encode(fKey, text);
      p.pushOp(`BT /${fKey} ${fmtNum(size)} Tf ${r} ${g} ${b} rg ${fmtNum(x)} ${fmtNum(y)} Td ${hex} Tj ET`);
    }
  }

  /**
   * Draw a decorative banner or colored header box (as Artifact) + title H1 inside.
   */
  addHeaderBanner({
    title,
    subtitle = '',
    kicker = '',
    bgColor = null,
    textColor = [1, 1, 1],
    fontTitle = 'F2',
    fontSub = 'F1',
    tagType = 'H1',
    parent = null,
    tagDecorationFlaw = false, // if true, tags decorative bg rect as <P> (01-001)
  }) {
    const p = this.currentPage || this.addPage({ showHeader: false });
    const bg = bgColor || this.colors.primary;
    const x = this.margin.left;
    const w = this.contentWidth();
    const titleLines = this.wrap(fontTitle, title, 18, w - 32);
    const subLines = subtitle ? this.wrap(fontSub, subtitle, 10.5, w - 32) : [];
    const h = 24 + (kicker ? 14 : 0) + titleLines.length * 23 + subLines.length * 14 + 14;
    const yTop = p.y;
    const yBot = yTop - h;

    let decoNode = null;
    if (tagDecorationFlaw) {
      decoNode = new StructNode('P', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [x, yBot, x + w, yTop],
      });
      const mcid = p.allocMcid(decoNode);
      decoNode.addMcid(p.index, mcid);
      (parent || this.docRoot).addChild(decoNode);
      p.pushOp(`/P << /MCID ${mcid} >> BDC`);
      p.pushOp(`q ${bg[0]} ${bg[1]} ${bg[2]} rg ${fmtNum(x)} ${fmtNum(yBot)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp('EMC');
    } else {
      p.pushOp('/Artifact << /Type /Layout >> BDC');
      p.pushOp(`q ${bg[0]} ${bg[1]} ${bg[2]} rg ${fmtNum(x)} ${fmtNum(yBot)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp('EMC');
    }

    let cy = yTop - 22;
    const parentNode = parent || this.docRoot;
    let kickerNode = null;
    if (kicker) {
      kickerNode = new StructNode('P', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [x + 16, cy - 3, x + w - 16, cy + 10],
      });
      const mcid = p.allocMcid(kickerNode);
      kickerNode.addMcid(p.index, mcid);
      parentNode.addChild(kickerNode);
      p.pushOp(`/P << /MCID ${mcid} >> BDC`);
      this._emitTextOps(p, 'F2', 8.5, x + 16, cy, kicker.toUpperCase(), [0.85, 0.9, 0.96]);
      p.pushOp('EMC');
      cy -= 18;
    }

    const hNode = new StructNode(tagType, {
      pageIdx: p.index,
      useMcr: this.useMcr,
      bbox: [x + 16, cy - titleLines.length * 23 + 12, x + w - 16, cy + 16],
    });
    const hMcid = p.allocMcid(hNode);
    hNode.addMcid(p.index, hMcid);
    parentNode.addChild(hNode);
    p.pushOp(`/${tagType} << /MCID ${hMcid} >> BDC`);
    for (const line of titleLines) {
      this._emitTextOps(p, fontTitle, 18, x + 16, cy, line, textColor);
      cy -= 23;
    }
    p.pushOp('EMC');
    this.outlines.push({ title, pageIdx: p.index, y: yTop });

    let subNode = null;
    if (subLines.length) {
      cy -= 2;
      subNode = new StructNode('P', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [x + 16, cy - subLines.length * 14 + 8, x + w - 16, cy + 11],
      });
      const sMcid = p.allocMcid(subNode);
      subNode.addMcid(p.index, sMcid);
      parentNode.addChild(subNode);
      p.pushOp(`/P << /MCID ${sMcid} >> BDC`);
      for (const line of subLines) {
        this._emitTextOps(p, fontSub, 10.5, x + 16, cy, line, [0.92, 0.94, 0.98]);
        cy -= 14;
      }
      p.pushOp('EMC');
    }

    p.y = yBot - 16;
    return { hNode, subNode, decoNode };
  }

  /**
   * Add a heading (H1..H4 or H, or custom role-mapped tag, or P for 14-001 flaw).
   */
  addHeading(text, {
    level = 2,
    tagType = null,
    fontKey = 'F2',
    size = null,
    color = null,
    spaceBefore = 12,
    spaceAfter = 6,
    parent = null,
    addOutline = true,
    accentBar = false,
    x = null,
    maxWidth = null,
  } = {}) {
    const sz = size || (level === 1 ? 16 : level === 2 ? 13 : level === 3 ? 11 : 10);
    const col = color || (level <= 2 ? this.colors.primary : this.colors.text);
    const leftX = x ?? this.margin.left;
    const width = maxWidth ?? this.contentWidth();
    const lines = this.wrap(fontKey, text, sz, width);
    const lineH = sz * 1.3;
    const totalH = spaceBefore + lines.length * lineH + spaceAfter;
    this.ensureSpace(totalH + 28); // keep heading with following content

    const p = this.currentPage;
    p.y -= spaceBefore;
    const yTop = p.y + sz;
    const yStart = p.y;
    const actualTag = tagType || `H${level}`;

    if (accentBar) {
      p.pushOp('/Artifact << /Type /Layout >> BDC');
      const [ar, ag, ab] = this.colors.accent;
      p.pushOp(`q ${ar} ${ag} ${ab} rg ${fmtNum(leftX)} ${fmtNum(yStart - 3)} ${fmtNum(width)} 1.2 re f Q`);
      p.pushOp('EMC');
    }

    const node = new StructNode(actualTag, {
      pageIdx: p.index,
      useMcr: this.useMcr,
      bbox: [leftX, yStart - (lines.length - 1) * lineH - 4, leftX + width, yTop],
    });
    const mcid = p.allocMcid(node);
    node.addMcid(p.index, mcid);
    (parent || this.docRoot).addChild(node);

    p.pushOp(`/${actualTag} << /MCID ${mcid} >> BDC`);
    let cy = yStart;
    for (const line of lines) {
      this._emitTextOps(p, fontKey, sz, leftX, cy, line, col);
      cy -= lineH;
    }
    p.pushOp('EMC');

    if (addOutline && level <= 2) {
      this.outlines.push({ title: text, pageIdx: p.index, y: yTop });
    }

    p.y = cy - spaceAfter + (lineH - sz);
    return node;
  }

  /**
   * Add a paragraph. Supports:
   * - plain string OR array of inline segments: { text, fontKey?, color?, lang?, tag?, refNoteId?, linkUri?, linkContents?, linkFlaw? }
   * - flaw modes: 'unmarked' (01-005), 'artifact' (01-002), 'artifactInsideTag' (01-003), 'tagInsideArtifact' (01-004)
   * - trap: decorationBetweenLines (paints a subtle /Artifact rule between line 1 and line 2 of the paragraph!)
   */
  addParagraph(content, {
    fontKey = 'F1',
    size = 9.8,
    lineHeight = 13.8,
    color = null,
    spaceAfter = 7,
    tagType = 'P',
    parent = null,
    lang = null,
    x = null,
    maxWidth = null,
    flaw = null, // null | 'unmarked' | 'artifact' | 'artifactInsideTag' | 'tagInsideArtifact'
    decorationBetweenLines = false,
  } = {}) {
    const col = color || this.colors.text;
    const leftX = x ?? this.margin.left;
    const width = maxWidth ?? this.contentWidth();

    // Simple string path
    if (typeof content === 'string') {
      const lines = this.wrap(fontKey, content, size, width);
      const totalH = lines.length * lineHeight + spaceAfter;
      this.ensureSpace(totalH);
      const p = this.currentPage;
      const yStart = p.y;
      const yBot = yStart - (lines.length - 1) * lineHeight - 3;
      const bbox = [leftX, yBot, leftX + width, yStart + size];

      if (flaw === 'unmarked') {
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, leftX, cy, line, col);
          cy -= lineHeight;
        }
        p.y = cy - spaceAfter + (lineHeight - size);
        return { node: null, pageIdx: p.index, bbox };
      }

      if (flaw === 'artifact') {
        p.pushOp('/Artifact << /Type /Layout >> BDC');
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, leftX, cy, line, col);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.y = cy - spaceAfter + (lineHeight - size);
        return { node: null, pageIdx: p.index, bbox };
      }

      const node = new StructNode(tagType, {
        pageIdx: p.index,
        useMcr: this.useMcr,
        lang,
        bbox,
      });
      (parent || this.docRoot).addChild(node);

      if (flaw === 'artifactInsideTag') {
        // 01-003: Content marked as Artifact is present inside tagged content (matches decorationBetweenLines visually!)
        const mcid = p.allocMcid(node);
        node.addMcid(p.index, mcid);
        p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
        let cy = yStart;
        for (let i = 0; i < lines.length; i++) {
          if (i === 1) {
            p.pushOp('/Artifact << /Type /Layout >> BDC');
            const [br, bg, bb] = this.colors.border;
            p.pushOp(`q ${br} ${bg} ${bb} RG 0.35 w ${fmtNum(leftX)} ${fmtNum(cy + size + 1.8)} m ${fmtNum(leftX + width * 0.35)} ${fmtNum(cy + size + 1.8)} l S Q`);
            p.pushOp('EMC');
          }
          this._emitTextOps(p, fontKey, size, leftX, cy, lines[i], col);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.y = cy - spaceAfter + (lineHeight - size);
        return { node, pageIdx: p.index, bbox };
      }

      if (flaw === 'tagInsideArtifact') {
        // 01-004: Tagged content is present inside content marked as Artifact
        const mcid = p.allocMcid(node);
        node.addMcid(p.index, mcid);
        p.pushOp('/Artifact << /Type /Layout >> BDC');
        p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, leftX, cy, line, col);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.pushOp('EMC');
        p.y = cy - spaceAfter + (lineHeight - size);
        return { node, pageIdx: p.index, bbox };
      }

      if (decorationBetweenLines && lines.length >= 2) {
        // Valid PDF/UA-1 trap: decoration painted as /Artifact between two lines of the same <P>
        let cy = yStart;
        const mcid1 = p.allocMcid(node);
        node.addMcid(p.index, mcid1);
        p.pushOp(`/${tagType} << /MCID ${mcid1} >> BDC`);
        this._emitTextOps(p, fontKey, size, leftX, cy, lines[0], col);
        p.pushOp('EMC');
        cy -= lineHeight;

        p.pushOp('/Artifact << /Type /Layout >> BDC');
        const [br, bg, bb] = this.colors.border;
        p.pushOp(`q ${br} ${bg} ${bb} RG 0.35 w ${fmtNum(leftX)} ${fmtNum(cy + size + 1.8)} m ${fmtNum(leftX + width * 0.35)} ${fmtNum(cy + size + 1.8)} l S Q`);
        p.pushOp('EMC');

        const mcid2 = p.allocMcid(node);
        node.addMcid(p.index, mcid2);
        p.pushOp(`/${tagType} << /MCID ${mcid2} >> BDC`);
        for (let i = 1; i < lines.length; i++) {
          this._emitTextOps(p, fontKey, size, leftX, cy, lines[i], col);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.y = cy - spaceAfter + (lineHeight - size);
        return { node, pageIdx: p.index, bbox };
      }

      // Standard clean paragraph
      const mcid = p.allocMcid(node);
      node.addMcid(p.index, mcid);
      p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
      let cy = yStart;
      for (const line of lines) {
        this._emitTextOps(p, fontKey, size, leftX, cy, line, col);
        cy -= lineHeight;
      }
      p.pushOp('EMC');
      p.y = cy - spaceAfter + (lineHeight - size);
      return { node, pageIdx: p.index, bbox };
    }

    // Rich inline segments path: array of { text, fontKey?, color?, lang?, tag?, superscript?, linkUri?, linkContents?, linkFlaw? }
    return this._addRichParagraph(content, { fontKey, size, lineHeight, color: col, spaceAfter, tagType, parent, lang, x: leftX, maxWidth: width });
  }

  _addRichParagraph(segments, { fontKey, size, lineHeight, color, spaceAfter, tagType, parent, lang, x, maxWidth }) {
    // Word-wrap across segments preserving segment metadata
    const tokens = [];
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const f = seg.fontKey || fontKey;
      const sz = seg.superscript ? size * 0.72 : (seg.size || size);
      const parts = seg.text.split(/(\s+)/).filter((t) => t.length > 0);
      for (const part of parts) {
        tokens.push({
          text: part,
          isSpace: /^\s+$/.test(part),
          fontKey: f,
          size: sz,
          seg,
          segIdx: sIdx,
          width: this.measure(f, part, sz),
        });
      }
    }

    const lines = [];
    let curLine = [];
    let curW = 0;
    for (const tok of tokens) {
      if (curLine.length === 0 && tok.isSpace) continue;
      if (curW + tok.width > maxWidth && curLine.length > 0 && !tok.isSpace) {
        // trim trailing space
        while (curLine.length && curLine[curLine.length - 1].isSpace) curLine.pop();
        lines.push(curLine);
        curLine = [tok];
        curW = tok.width;
      } else {
        curLine.push(tok);
        curW += tok.width;
      }
    }
    if (curLine.length) lines.push(curLine);

    const totalH = lines.length * lineHeight + spaceAfter;
    this.ensureSpace(totalH);
    const p = this.currentPage;
    const yStart = p.y;
    const yBot = yStart - (lines.length - 1) * lineHeight - 3;
    const bbox = [x, yBot, x + maxWidth, yStart + size];

    const pNode = new StructNode(tagType, {
      pageIdx: p.index,
      useMcr: this.useMcr,
      lang,
      bbox,
    });
    (parent || this.docRoot).addChild(pNode);

    const createdSpecialNodes = [];
    let cy = yStart;

    for (const line of lines) {
      let cx = x;
      // Group consecutive tokens from the same segment on this line
      let i = 0;
      while (i < line.length) {
        const seg = line[i].seg;
        const f = line[i].fontKey;
        const sz = line[i].size;
        let runText = line[i].text;
        let runW = line[i].width;
        while (i + 1 < line.length && line[i + 1].segIdx === line[i].segIdx) {
          i++;
          runText += line[i].text;
          runW += line[i].width;
        }
        i++;

        const runY = seg.superscript ? cy + size * 0.34 : cy;
        const runCol = seg.color || (seg.linkUri ? this.colors.primary : color);
        const runBox = [cx, runY - 2, cx + runW, runY + sz + 1];

        if (seg.linkUri) {
          // Link annotation!
          const linkFlaw = seg.linkFlaw || null; // null | '28-011' (no <Link> tag) | '28-012' (missing Contents) | '28-004' (missing Contents & Alt)
          const annotEntry = this._registerLinkAnnot(p, {
            rect: runBox,
            uri: seg.linkUri,
            contents: (linkFlaw === '28-012' || linkFlaw === '28-004') ? null : (seg.linkContents || seg.text),
          });
          if (linkFlaw === '28-011') {
            // Link text placed directly in <P>, annotation NOT nested inside <Link>
            const mcid = p.allocMcid(pNode);
            pNode.addMcid(p.index, mcid);
            p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
            this._emitTextOps(p, f, sz, cx, runY, runText, runCol);
            p.pushOp('EMC');
            p.pushOp('/Artifact << /Type /Layout >> BDC');
            p.pushOp(`q ${runCol[0]} ${runCol[1]} ${runCol[2]} RG 0.5 w ${fmtNum(cx)} ${fmtNum(runY - 1.5)} m ${fmtNum(cx + runW)} ${fmtNum(runY - 1.5)} l S Q`);
            p.pushOp('EMC');
            createdSpecialNodes.push({ kind: 'linkAnnot', annotEntry, bbox: runBox, pageIdx: p.index });
          } else {
            const linkNode = new StructNode('Link', {
              pageIdx: p.index,
              useMcr: this.useMcr,
              alt: linkFlaw === '28-004' ? null : (seg.linkAlt || null),
              bbox: runBox,
            });
            pNode.addChild(linkNode);
            const mcid = p.allocMcid(linkNode);
            linkNode.addMcid(p.index, mcid);
            annotEntry.structNode = linkNode;
            p.pushOp(`/Link << /MCID ${mcid} >> BDC`);
            this._emitTextOps(p, f, sz, cx, runY, runText, runCol);
            p.pushOp('EMC');
            p.pushOp('/Artifact << /Type /Layout >> BDC');
            p.pushOp(`q ${runCol[0]} ${runCol[1]} ${runCol[2]} RG 0.5 w ${fmtNum(cx)} ${fmtNum(runY - 1.5)} m ${fmtNum(cx + runW)} ${fmtNum(runY - 1.5)} l S Q`);
            p.pushOp('EMC');
            createdSpecialNodes.push({ kind: 'link', node: linkNode, annotEntry, bbox: runBox, pageIdx: p.index });
          }
        } else if (seg.tag || seg.lang) {
          const childTag = seg.tag || 'Span';
          const childNode = new StructNode(childTag, {
            pageIdx: p.index,
            useMcr: this.useMcr,
            lang: seg.lang || null,
            actualText: seg.actualText || null,
            bbox: runBox,
          });
          pNode.addChild(childNode);
          const mcid = p.allocMcid(childNode);
          childNode.addMcid(p.index, mcid);
          p.pushOp(`/${childTag} << /MCID ${mcid} >> BDC`);
          this._emitTextOps(p, f, sz, cx, runY, runText, runCol);
          p.pushOp('EMC');
          createdSpecialNodes.push({ kind: childTag, node: childNode, bbox: runBox, pageIdx: p.index });
        } else {
          const mcid = p.allocMcid(pNode);
          pNode.addMcid(p.index, mcid);
          p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
          this._emitTextOps(p, f, sz, cx, runY, runText, runCol);
          p.pushOp('EMC');
        }
        cx += runW;
      }
      cy -= lineHeight;
    }

    p.y = cy - spaceAfter + (lineHeight - size);
    return { node: pNode, special: createdSpecialNodes, pageIdx: p.index, bbox };
  }

  _registerLinkAnnot(p, { rect, uri, contents }) {
    const entry = {
      kind: 'Link',
      pageIdx: p.index,
      rect,
      uri,
      contents,
      objNum: null,
      structNode: null,
      structParentKey: null,
    };
    p.annots.push(entry);
    return entry;
  }

  /**
   * Add a list (<L> -> <LI> -> <Lbl> + <LBody>).
   * Supports harmless variations:
   * - bulletMode: 'separate' (separate BT..ET) | 'sameTextObj' (trap: bullet & first line inside same BT..ET with separate BDC/EMC) | 'vector' (small circle inside <Lbl>)
   * Supports controlled flaws:
   * - flaw: '16-001' (ordered list missing ListNumbering)
   * - flaw: '16-002' (ordered list wrong ListNumbering /Disc)
   * - flaw: '16-003' (visual list tagged as plain <P> paragraphs)
   * - flaw: '09-005' (list item violates Table 336: <LBody> directly under <L> without <LI>, or <P> under <L>)
   * - flaw: 'mergedMark' (list mark and text in one piece inside <LBody> without <Lbl>)
   */
  addList(items, {
    ordered = false,
    listNumbering = null, // 'Decimal' | 'UpperAlpha' | 'LowerRoman' | 'Disc'
    bulletChar = '•',
    bulletMode = 'separate',
    fontKey = 'F1',
    size = 9.6,
    lineHeight = 13.6,
    indent = 16,
    spaceAfter = 7,
    parent = null,
    flaw = null,
    x = null,
    maxWidth = null,
  } = {}) {
    const leftX = x ?? this.margin.left;
    const width = maxWidth ?? this.contentWidth();
    const textX = leftX + indent;
    const textW = width - indent;
    const parentNode = parent || this.docRoot;

    let attrs = null;
    if (ordered) {
      if (flaw === '16-001') {
        attrs = null;
      } else if (flaw === '16-002') {
        attrs = '<< /O /List /ListNumbering /Disc >>';
      } else {
        const ln = listNumbering || 'Decimal';
        attrs = `<< /O /List /ListNumbering /${ln} >>`;
      }
    }

    const lNode = flaw === '16-003' ? null : new StructNode('L', { attrs, useMcr: this.useMcr });
    if (lNode) parentNode.addChild(lNode);

    const itemNodes = [];
    let firstPageIdx = null;
    let listBoxTop = null;
    let listBoxBot = null;

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const text = typeof item === 'string' ? item : item.text;
      const lblText = ordered ? (typeof item === 'object' && item.label ? item.label : `${idx + 1}.`) : bulletChar;
      const lines = this.wrap(fontKey, text, size, textW);
      const itemH = lines.length * lineHeight + 3;
      this.ensureSpace(itemH);
      const p = this.currentPage;
      const yStart = p.y;
      if (firstPageIdx === null) {
        firstPageIdx = p.index;
        listBoxTop = yStart + size;
      }
      const itemBox = [leftX, yStart - (lines.length - 1) * lineHeight - 3, leftX + width, yStart + size];
      listBoxBot = itemBox[1];

      if (flaw === '16-003') {
        // Tagged as plain <P> with bullet + text in one piece
        const pNode = new StructNode('P', { pageIdx: p.index, useMcr: this.useMcr, bbox: itemBox });
        parentNode.addChild(pNode);
        const mcid = p.allocMcid(pNode);
        pNode.addMcid(p.index, mcid);
        p.pushOp(`/P << /MCID ${mcid} >> BDC`);
        this._emitTextOps(p, fontKey, size, leftX, yStart, lblText, this.colors.accent);
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, textX, cy, line, this.colors.text);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        itemNodes.push(pNode);
        p.y = cy - 3 + (lineHeight - size);
        continue;
      }

      if (flaw === '09-005' && idx === 1) {
        // Violation of Table 336: <P> directly inside <L> with bullet & text in one piece (no <LI>)
        const badNode = new StructNode('P', { pageIdx: p.index, useMcr: this.useMcr, bbox: itemBox });
        lNode.addChild(badNode);
        const mcid = p.allocMcid(badNode);
        badNode.addMcid(p.index, mcid);
        p.pushOp(`/P << /MCID ${mcid} >> BDC`);
        this._emitTextOps(p, fontKey, size, leftX, yStart, lblText, this.colors.accent);
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, textX, cy, line, this.colors.text);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        itemNodes.push(badNode);
        p.y = cy - 3 + (lineHeight - size);
        continue;
      }

      const liNode = new StructNode('LI', { pageIdx: p.index, useMcr: this.useMcr, bbox: itemBox });
      lNode.addChild(liNode);

      if (flaw === 'mergedMark' && idx === 0) {
        // List mark and text in one piece inside <LBody> without <Lbl>
        const lbody = new StructNode('LBody', { pageIdx: p.index, useMcr: this.useMcr, bbox: itemBox });
        liNode.addChild(lbody);
        const mcid = p.allocMcid(lbody);
        lbody.addMcid(p.index, mcid);
        p.pushOp(`/LBody << /MCID ${mcid} >> BDC`);
        this._emitTextOps(p, fontKey, size, leftX, yStart, lblText, this.colors.accent);
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, textX, cy, line, this.colors.text);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        itemNodes.push(liNode);
        p.y = cy - 3 + (lineHeight - size);
        continue;
      }

      const lblNode = new StructNode('Lbl', { pageIdx: p.index, useMcr: this.useMcr, bbox: [leftX, yStart - 2, leftX + indent - 2, yStart + size] });
      const lbodyNode = new StructNode('LBody', { pageIdx: p.index, useMcr: this.useMcr, bbox: [textX, itemBox[1], leftX + width, yStart + size] });
      liNode.addChild(lblNode);
      liNode.addChild(lbodyNode);

      const lblMcid = p.allocMcid(lblNode);
      lblNode.addMcid(p.index, lblMcid);
      const bodyMcid = p.allocMcid(lbodyNode);
      lbodyNode.addMcid(p.index, bodyMcid);

      if (bulletMode === 'sameTextObj') {
        // Trap: list mark inside the SAME BT..ET text object, properly split by BDC/EMC!
        const [ar, ag, ab] = this.colors.accent;
        const [tr, tg, tb] = this.colors.text;
        const lblHex = this.encode(fontKey, lblText);
        const firstHex = this.encode(fontKey, lines[0]);
        p.pushOp('BT');
        p.pushOp(`/Lbl << /MCID ${lblMcid} >> BDC`);
        p.pushOp(`/${fontKey} ${fmtNum(size)} Tf ${ar} ${ag} ${ab} rg 1 0 0 1 ${fmtNum(leftX)} ${fmtNum(yStart)} Tm ${lblHex} Tj`);
        p.pushOp('EMC');
        p.pushOp(`/LBody << /MCID ${bodyMcid} >> BDC`);
        p.pushOp(`/${fontKey} ${fmtNum(size)} Tf ${tr} ${tg} ${tb} rg 1 0 0 1 ${fmtNum(textX)} ${fmtNum(yStart)} Tm ${firstHex} Tj`);
        let cy = yStart - lineHeight;
        for (let li = 1; li < lines.length; li++) {
          const lh = this.encode(fontKey, lines[li]);
          p.pushOp(`1 0 0 1 ${fmtNum(textX)} ${fmtNum(cy)} Tm ${lh} Tj`);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.pushOp('ET');
        p.y = cy - 3 + (lineHeight - size);
      } else {
        p.pushOp(`/Lbl << /MCID ${lblMcid} >> BDC`);
        this._emitTextOps(p, fontKey, size, leftX, yStart, lblText, this.colors.accent);
        p.pushOp('EMC');
        p.pushOp(`/LBody << /MCID ${bodyMcid} >> BDC`);
        let cy = yStart;
        for (const line of lines) {
          this._emitTextOps(p, fontKey, size, textX, cy, line, this.colors.text);
          cy -= lineHeight;
        }
        p.pushOp('EMC');
        p.y = cy - 3 + (lineHeight - size);
      }
      itemNodes.push(liNode);
    }

    if (this.currentPage) {
      this.currentPage.y -= spaceAfter;
    }
    if (lNode) {
      lNode.pageIdx = firstPageIdx;
      lNode.bbox = [leftX, listBoxBot ?? 0, leftX + width, listBoxTop ?? 0];
    }
    return { lNode, itemNodes, pageIdx: firstPageIdx, bbox: [leftX, listBoxBot ?? 0, leftX + width, listBoxTop ?? 0] };
  }

  /**
   * Add a table with full support for merged cells (colSpan, rowSpan), Scope, Headers/IDs, and Captions.
   * rows: array of row objects { header?: boolean, cells: [ { text, th?: boolean, scope?: 'Column'|'Row'|'Both', colSpan?, rowSpan?, id?, headers?: string[], align?: 'left'|'right'|'center', flaw?: ... } ] }
   */
  addTable({
    caption = null,
    captionFlaw = null, // '13-003' (tag caption as <P> instead of <Caption>)
    colWidths,
    rows,
    fontKey = 'F1',
    headerFontKey = 'F2',
    size = 8.6,
    lineHeight = 11.5,
    padX = 5,
    padY = 4,
    spaceAfter = 10,
    parent = null,
    x = null,
    tableFlaw = null, // 'cellOutsideRow' (09-004)
  }) {
    const leftX = x ?? this.margin.left;
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const parentNode = parent || this.docRoot;

    // Precompute grid placement to handle colSpan & rowSpan accurately
    const numCols = colWidths.length;
    const numRows = rows.length;
    const grid = Array.from({ length: numRows }, () => Array(numCols).fill(null));
    const placedCells = [];

    for (let r = 0; r < numRows; r++) {
      let c = 0;
      for (const cell of rows[r].cells) {
        while (c < numCols && grid[r][c] !== null) c++;
        const cs = cell.colSpan || 1;
        const rs = cell.rowSpan || 1;
        const cellW = colWidths.slice(c, c + cs).reduce((a, b) => a + b, 0);
        const fKey = cell.th || rows[r].header ? headerFontKey : fontKey;
        const lines = this.wrap(fKey, String(cell.text ?? ''), size, Math.max(20, cellW - 2 * padX));
        const info = { r, c, cs, rs, cell, cellW, fKey, lines };
        placedCells.push(info);
        for (let dr = 0; dr < rs; dr++) {
          for (let dc = 0; dc < cs; dc++) {
            if (r + dr < numRows && c + dc < numCols) {
              grid[r + dr][c + dc] = info;
            }
          }
        }
        c += cs;
      }
    }

    // Compute row heights
    const rowHeights = Array(numRows).fill(lineHeight + 2 * padY);
    for (const info of placedCells) {
      if (info.rs === 1) {
        const needed = info.lines.length * lineHeight + 2 * padY;
        if (needed > rowHeights[info.r]) rowHeights[info.r] = needed;
      }
    }
    for (const info of placedCells) {
      if (info.rs > 1) {
        const needed = info.lines.length * lineHeight + 2 * padY;
        let spanH = 0;
        for (let dr = 0; dr < info.rs; dr++) spanH += rowHeights[info.r + dr];
        if (needed > spanH) {
          rowHeights[info.r + info.rs - 1] += needed - spanH;
        }
      }
    }

    const totalTableH = rowHeights.reduce((a, b) => a + b, 0) + (caption ? 18 : 0) + spaceAfter;
    this.ensureSpace(Math.min(totalTableH, 260));
    if (this.currentPage.y - totalTableH < this.margin.bottom) {
      this.addPage();
    }

    const p = this.currentPage;
    const tableNode = new StructNode('Table', { pageIdx: p.index, useMcr: this.useMcr });
    parentNode.addChild(tableNode);

    let captionNode = null;
    if (caption) {
      const capY = p.y;
      const capLines = this.wrap('F2', caption, 9.2, totalW);
      const capBox = [leftX, capY - (capLines.length - 1) * 12 - 3, leftX + totalW, capY + 10];
      if (captionFlaw === '13-003') {
        // Flaw: caption tagged as <P> sibling before <Table> instead of <Caption>
        captionNode = new StructNode('P', { pageIdx: p.index, useMcr: this.useMcr, bbox: capBox });
        // Insert before tableNode in parentNode
        parentNode.children.pop();
        parentNode.addChild(captionNode);
        parentNode.addChild(tableNode);
        const mcid = p.allocMcid(captionNode);
        captionNode.addMcid(p.index, mcid);
        p.pushOp(`/P << /MCID ${mcid} >> BDC`);
        let cy = capY;
        for (const l of capLines) {
          this._emitTextOps(p, 'F2', 9.2, leftX, cy, l, this.colors.primary);
          cy -= 12;
        }
        p.pushOp('EMC');
        p.y = cy - 4;
      } else {
        captionNode = new StructNode('Caption', { pageIdx: p.index, useMcr: this.useMcr, bbox: capBox });
        tableNode.addChild(captionNode);
        const mcid = p.allocMcid(captionNode);
        captionNode.addMcid(p.index, mcid);
        p.pushOp(`/Caption << /MCID ${mcid} >> BDC`);
        let cy = capY;
        for (const l of capLines) {
          this._emitTextOps(p, 'F2', 9.2, leftX, cy, l, this.colors.primary);
          cy -= 12;
        }
        p.pushOp('EMC');
        p.y = cy - 4;
      }
    }

    const tableTopY = p.y;
    const rowTopYs = [];
    let curY = tableTopY;
    for (let r = 0; r < numRows; r++) {
      rowTopYs.push(curY);
      curY -= rowHeights[r];
    }
    const tableBotY = curY;

    // Precompute column X positions
    const colXs = [leftX];
    for (let c = 0; c < numCols; c++) colXs.push(colXs[c] + colWidths[c]);

    const cellNodes = [];
    const trNodes = [];

    for (let r = 0; r < numRows; r++) {
      const trNode = new StructNode('TR', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: [leftX, rowTopYs[r] - rowHeights[r], leftX + totalW, rowTopYs[r]],
      });
      tableNode.addChild(trNode);
      trNodes.push(trNode);

      const rowCells = placedCells.filter((info) => info.r === r);
      for (const info of rowCells) {
        const { c, cs, rs, cell, cellW, fKey, lines } = info;
        const cx = colXs[c];
        const cyTop = rowTopYs[r];
        let cellH = 0;
        for (let dr = 0; dr < rs; dr++) cellH += rowHeights[r + dr];
        const cyBot = cyTop - cellH;

        // Draw cell background and border as Artifact
        p.pushOp('/Artifact << /Type /Layout >> BDC');
        if (rows[r].header || cell.th) {
          const [pr, pg, pb] = rows[r].header ? this.colors.primary : this.colors.lightBg;
          p.pushOp(`q ${pr} ${pg} ${pb} rg ${fmtNum(cx)} ${fmtNum(cyBot)} ${fmtNum(cellW)} ${fmtNum(cellH)} re f Q`);
        } else if (r % 2 === 1) {
          const [lr, lg, lb] = this.colors.lightBg;
          p.pushOp(`q ${lr} ${lg} ${lb} rg ${fmtNum(cx)} ${fmtNum(cyBot)} ${fmtNum(cellW)} ${fmtNum(cellH)} re f Q`);
        }
        const [br, bg, bb] = this.colors.border;
        p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(cx)} ${fmtNum(cyBot)} ${fmtNum(cellW)} ${fmtNum(cellH)} re S Q`);
        p.pushOp('EMC');

        // Build structure element for cell
        const isTh = cell.tagOverride ? cell.tagOverride === 'TH' : Boolean(cell.th || rows[r].header);
        const cellTag = cell.tagOverride || (isTh ? 'TH' : 'TD');

        const attrParts = [];
        if (cs > 1 && !cell.omitColSpan) attrParts.push(`/ColSpan ${cs}`);
        if (rs > 1 && !cell.omitRowSpan) attrParts.push(`/RowSpan ${rs}`);
        if (isTh && !cell.omitScope && !cell.headers) {
          const scope = cell.scope || (rows[r].header ? 'Column' : 'Row');
          if (scope) attrParts.push(`/Scope /${scope}`);
        }
        if (cell.headers && cell.headers.length && !cell.omitHeaders) {
          attrParts.push(`/Headers [${cell.headers.map((h) => pdfStr(h)).join(' ')}]`);
        }
        const attrs = attrParts.length ? `<< /O /Table ${attrParts.join(' ')} >>` : null;

        const cellNode = new StructNode(cellTag, {
          pageIdx: p.index,
          useMcr: this.useMcr,
          id: cell.id || null,
          attrs,
          bbox: [cx, cyBot, cx + cellW, cyTop],
        });

        if (cell.outsideRow || (tableFlaw === 'cellOutsideRow' && r === numRows - 1 && c === 0)) {
          // 09-004: Cell placed directly under <Table> outside its <TR>!
          tableNode.addChild(cellNode);
        } else {
          trNode.addChild(cellNode);
        }

        const mcid = p.allocMcid(cellNode);
        cellNode.addMcid(p.index, mcid);
        const txtCol = rows[r].header ? [1, 1, 1] : this.colors.text;

        p.pushOp(`/${cellTag} << /MCID ${mcid} >> BDC`);
        let ty = cyTop - padY - size + 1;
        for (const l of lines) {
          let tx = cx + padX;
          if (cell.align === 'right') {
            tx = cx + cellW - padX - this.measure(fKey, l, size);
          } else if (cell.align === 'center') {
            tx = cx + (cellW - this.measure(fKey, l, size)) / 2;
          }
          this._emitTextOps(p, fKey, size, tx, ty, l, txtCol);
          ty -= lineHeight;
        }
        p.pushOp('EMC');

        cellNodes.push({ r, c, node: cellNode, bbox: [cx, cyBot, cx + cellW, cyTop] });
      }
    }

    tableNode.bbox = [leftX, tableBotY, leftX + totalW, tableTopY];
    p.y = tableBotY - spaceAfter - 8;
    return { tableNode, captionNode, trNodes, cellNodes, pageIdx: p.index };
  }

  /**
   * Add a vector figure (chart, map, architectural drawing, badge) with optional Caption.
   * drawFn(p, box) emits vector/text ops inside the figure BDC (or Form XObject).
   */
  addVectorFigure({
    width = null,
    height = 170,
    alt = null,
    actualText = null,
    caption = null,
    captionFlaw = null, // '13-003'
    tagType = 'Figure', // can be overridden to 'P' for 13-001
    parent = null,
    spaceAfter = 10,
    x = null,
    useFormXObject = false,
    xObjectName = null,
    drawFn,
  }) {
    const leftX = x ?? this.margin.left;
    const w = width ?? this.contentWidth();
    const needed = height + (caption ? 20 : 0) + spaceAfter;
    this.ensureSpace(needed);
    const p = this.currentPage;
    const yTop = p.y;
    const yBot = yTop - height;
    const bbox = [leftX, yBot, leftX + w, yTop];

    const figNode = new StructNode(tagType, {
      pageIdx: p.index,
      useMcr: this.useMcr,
      alt,
      actualText,
      bbox,
    });
    (parent || this.docRoot).addChild(figNode);

    const mcid = p.allocMcid(figNode);
    figNode.addMcid(p.index, mcid);

    if (useFormXObject && xObjectName) {
      // Draw ops inside a Form XObject!
      const subOps = [];
      const fakePage = {
        pushOp: (op) => subOps.push(op),
        encode: (fk, t) => this.encode(fk, t),
      };
      drawFn(fakePage, { x: 0, y: 0, w, h: height }, this);
      this.pendingFormXObjects.set(xObjectName, {
        bbox: [0, 0, w, height],
        ops: subOps,
      });
      p.xobjects.set(xObjectName, null); // resolved at finalize
      p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
      p.pushOp(`q 1 0 0 1 ${fmtNum(leftX)} ${fmtNum(yBot)} cm /${xObjectName} Do Q`);
      p.pushOp('EMC');
    } else {
      p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
      drawFn(p, { x: leftX, y: yBot, w, h: height }, this);
      p.pushOp('EMC');
    }

    p.y = yBot - 14;

    let captionNode = null;
    if (caption) {
      const capLines = this.wrap('F3', caption, 8.8, w);
      const capY = p.y;
      const capBox = [leftX, capY - (capLines.length - 1) * 11.5 - 3, leftX + w, capY + 9.5];
      const capTag = captionFlaw === '13-003' ? 'P' : 'Caption';
      captionNode = new StructNode(capTag, {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: capBox,
      });
      (parent || this.docRoot).addChild(captionNode);
      const cMcid = p.allocMcid(captionNode);
      captionNode.addMcid(p.index, cMcid);
      p.pushOp(`/${capTag} << /MCID ${cMcid} >> BDC`);
      let cy = capY;
      for (const l of capLines) {
        this._emitTextOps(p, 'F3', 8.8, leftX, cy, l, this.colors.muted);
        cy -= 11.5;
      }
      p.pushOp('EMC');
      p.y = cy - spaceAfter + 4;
    } else {
      p.y -= spaceAfter;
    }

    return { figNode, captionNode, pageIdx: p.index, bbox };
  }

  /**
   * Add a mathematical formula (<Formula> with /Alt, or <P> for 17-001, or missing /Alt for 17-002).
   */
  addFormula(expression, {
    alt = null,
    tagType = 'Formula',
    fontKey = 'F8',
    size = 10.5,
    spaceAfter = 14,
    parent = null,
    x = null,
  } = {}) {
    const leftX = (x ?? this.margin.left) + 12;
    const width = this.contentWidth() - 24;
    let drawSize = size;
    while (drawSize > 7.2 && this.measure(fontKey, expression, drawSize) > width - 24) {
      drawSize -= 0.4;
    }
    this.ensureSpace(34 + spaceAfter);
    const p = this.currentPage;
    const yTop = p.y;
    const boxH = 26;
    const yBot = yTop - boxH;
    const bbox = [leftX, yBot, leftX + width, yTop];

    // Subtle shaded box as Artifact
    p.pushOp('/Artifact << /Type /Layout >> BDC');
    const [lr, lg, lb] = this.colors.lightBg;
    const [br, bg, bb] = this.colors.border;
    p.pushOp(`q ${lr} ${lg} ${lb} rg ${fmtNum(leftX)} ${fmtNum(yBot)} ${fmtNum(width)} ${fmtNum(boxH)} re f Q`);
    p.pushOp(`q ${br} ${bg} ${bb} RG 0.5 w ${fmtNum(leftX)} ${fmtNum(yBot)} ${fmtNum(width)} ${fmtNum(boxH)} re S Q`);
    p.pushOp('EMC');

    const node = new StructNode(tagType, {
      pageIdx: p.index,
      useMcr: this.useMcr,
      alt,
      bbox,
    });
    (parent || this.docRoot).addChild(node);
    const mcid = p.allocMcid(node);
    node.addMcid(p.index, mcid);

    p.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
    this._emitTextOps(p, fontKey, drawSize, leftX + 12, yBot + 9, expression, this.colors.text);
    p.pushOp('EMC');

    p.y = yBot - spaceAfter;
    return { node, pageIdx: p.index, bbox };
  }

  /**
   * Add a footnote block (<Note> with unique /ID, or controlled flaws: 19-001 <P>, 19-003 missing ID, 19-004 duplicate ID).
   */
  addFootnote({
    number,
    text,
    id = null,
    tagType = 'Note',
    parent = null,
    drawRule = true,
  }) {
    const p = this.currentPage;
    const leftX = this.margin.left;
    const width = this.contentWidth();
    const fullText = `${number}  ${text}`;
    const lines = this.wrap('F1', fullText, 8.3, width);
    const totalH = lines.length * 11 + (drawRule ? 12 : 4);
    this.ensureSpace(totalH);

    const cp = this.currentPage;
    if (drawRule) {
      cp.y -= 6;
      cp.pushOp('/Artifact << /Type /Layout >> BDC');
      const [br, bg, bb] = this.colors.border;
      cp.pushOp(`q ${br} ${bg} ${bb} RG 0.6 w ${fmtNum(leftX)} ${fmtNum(cp.y + 4)} m ${fmtNum(leftX + 140)} ${fmtNum(cp.y + 4)} l S Q`);
      cp.pushOp('EMC');
      cp.y -= 8;
    }

    const yStart = cp.y;
    const yBot = yStart - (lines.length - 1) * 11 - 2;
    const bbox = [leftX, yBot, leftX + width, yStart + 9];

    const node = new StructNode(tagType, {
      pageIdx: cp.index,
      useMcr: this.useMcr,
      id,
      bbox,
    });
    (parent || this.docRoot).addChild(node);
    const mcid = cp.allocMcid(node);
    node.addMcid(cp.index, mcid);

    cp.pushOp(`/${tagType} << /MCID ${mcid} >> BDC`);
    let cy = yStart;
    for (const l of lines) {
      this._emitTextOps(cp, 'F1', 8.3, leftX, cy, l, this.colors.muted);
      cy -= 11;
    }
    cp.pushOp('EMC');

    cp.y = cy - 3;
    return { node, pageIdx: cp.index, bbox };
  }

  /**
   * Add an interactive AcroForm field (text or checkbox) with visual /AP stream so it renders identically everywhere.
   * flaw: null | '28-010' (not nested in <Form>) | '28-005' (missing TU & Alt)
   */
  addFormField({
    label,
    fieldName,
    tooltip,
    kind = 'text', // 'text' | 'checkbox'
    value = '',
    width = 240,
    height = 20,
    parent = null,
    flaw = null,
    spaceAfter = 9,
    x = null,
  }) {
    const leftX = x ?? this.margin.left;
    const totalW = this.contentWidth();
    this.ensureSpace(height + 20 + spaceAfter);
    const p = this.currentPage;
    const yTop = p.y;
    const parentNode = parent || this.docRoot;

    // Label <P>
    const lblNode = new StructNode('P', {
      pageIdx: p.index,
      useMcr: this.useMcr,
      bbox: [leftX, yTop - 13, leftX + totalW, yTop],
    });
    parentNode.addChild(lblNode);
    const lblMcid = p.allocMcid(lblNode);
    lblNode.addMcid(p.index, lblMcid);
    p.pushOp(`/P << /MCID ${lblMcid} >> BDC`);
    this._emitTextOps(p, 'F2', 9.2, leftX, yTop - 10, label, this.colors.text);
    p.pushOp('EMC');

    const fieldYTop = kind === 'checkbox' ? yTop - 1 : yTop - 15;
    const fx = kind === 'checkbox' ? leftX + this.measure('F2', label, 9.2) + 12 : leftX;
    const fw = kind === 'checkbox' ? 14 : Math.min(width, totalW);
    const fh = kind === 'checkbox' ? 14 : height;
    const fyBot = fieldYTop - fh;
    const rect = [fx, fyBot, fx + fw, fieldYTop];

    const annotEntry = {
      kind: 'Widget',
      fieldKind: kind,
      pageIdx: p.index,
      rect,
      fieldName,
      tooltip: flaw === '28-005' ? null : tooltip,
      value,
      objNum: null,
      structNode: null,
      structParentKey: null,
    };
    p.annots.push(annotEntry);

    let formNode = null;
    if (flaw !== '28-010') {
      formNode = new StructNode('Form', {
        pageIdx: p.index,
        useMcr: this.useMcr,
        bbox: rect,
      });
      parentNode.addChild(formNode);
      annotEntry.structNode = formNode;
    }

    p.y = fyBot - spaceAfter - 6;
    return { formNode, lblNode, annotEntry, pageIdx: p.index, bbox: rect };
  }

  /**
   * Add a non-interactive print form line/box with /PrintField attribute (or omit for 24-001).
   */
  addPrintField({
    label,
    desc,
    role = 'tv', // 'tv' | 'cb' | 'rb'
    width = 220,
    parent = null,
    omitPrintFieldAttr = false, // 24-001 flaw
    spaceAfter = 9,
  }) {
    const leftX = this.margin.left;
    this.ensureSpace(24 + spaceAfter);
    const p = this.currentPage;
    const y = p.y;
    const lblW = this.measure('F1', label, 9.5);
    const boxX = leftX + lblW + 10;
    const boxY = y - 3;
    const boxH = 14;
    const bbox = [leftX, boxY, boxX + width, boxY + boxH];

    const attrs = omitPrintFieldAttr
      ? null
      : `<< /O /PrintField /Role /${role} /Desc ${pdfStr(desc || label)} >>`;

    const node = new StructNode('Form', {
      pageIdx: p.index,
      useMcr: this.useMcr,
      attrs,
      bbox,
    });
    (parent || this.docRoot).addChild(node);
    const mcid = p.allocMcid(node);
    node.addMcid(p.index, mcid);

    p.pushOp(`/Form << /MCID ${mcid} >> BDC`);
    this._emitTextOps(p, 'F1', 9.5, leftX, y, label, this.colors.text);
    const [br, bg, bb] = this.colors.border;
    p.pushOp(`q ${br} ${bg} ${bb} RG 0.7 w ${fmtNum(boxX)} ${fmtNum(boxY)} ${fmtNum(width)} ${fmtNum(boxH)} re S Q`);
    p.pushOp('EMC');

    p.y = boxY - spaceAfter - 12;
    return { node, pageIdx: p.index, bbox };
  }

  /**
   * Add a two-column section. Supports swapping column order in the structure tree for 09-001!
   */
  addTwoColumns({
    leftFn,
    rightFn,
    gap = 20,
    swapTagOrder = false, // 09-001 flaw: right column tagged before left column!
    parent = null,
  }) {
    const p = this.currentPage;
    const startY = p.y;
    const colW = (this.contentWidth() - gap) / 2;
    const leftX = this.margin.left;
    const rightX = leftX + colW + gap;
    const parentNode = parent || this.docRoot;

    const leftDiv = new StructNode('Div', { pageIdx: p.index, useMcr: this.useMcr });
    const rightDiv = new StructNode('Div', { pageIdx: p.index, useMcr: this.useMcr });

    if (swapTagOrder) {
      parentNode.addChild(rightDiv);
      parentNode.addChild(leftDiv);
    } else {
      parentNode.addChild(leftDiv);
      parentNode.addChild(rightDiv);
    }

    p.y = startY;
    leftFn({ x: leftX, width: colW, parent: leftDiv });
    const leftEndY = p.y;

    p.y = startY;
    rightFn({ x: rightX, width: colW, parent: rightDiv });
    const rightEndY = p.y;

    const minY = Math.min(leftEndY, rightEndY);
    leftDiv.bbox = [leftX, leftEndY, leftX + colW, startY];
    rightDiv.bbox = [rightX, rightEndY, rightX + colW, startY];
    p.y = minY - 6;
    return { leftDiv, rightDiv, pageIdx: p.index };
  }

  /**
   * Add a Table of Contents (<TOC> -> <TOCI>).
   * flaw: '09-006' puts a <P> directly inside <TOC> instead of <TOCI>.
   */
  addToc(entries, { parent = null, flaw = null } = {}) {
    const p = this.currentPage;
    const leftX = this.margin.left;
    const width = this.contentWidth();
    const parentNode = parent || this.docRoot;
    const tocNode = new StructNode('TOC', { pageIdx: p.index, useMcr: this.useMcr });
    parentNode.addChild(tocNode);
    const yTop = p.y;
    const itemNodes = [];

    for (let i = 0; i < entries.length; i++) {
      const { label, pageNum } = entries[i];
      this.ensureSpace(16);
      const cp = this.currentPage;
      const y = cp.y;
      const itemTag = flaw === '09-006' && i === 1 ? 'P' : 'TOCI';
      const itemNode = new StructNode(itemTag, {
        pageIdx: cp.index,
        useMcr: this.useMcr,
        bbox: [leftX, y - 3, leftX + width, y + 10],
      });
      tocNode.addChild(itemNode);
      const mcid = cp.allocMcid(itemNode);
      itemNode.addMcid(cp.index, mcid);

      const pageStr = String(pageNum);
      const pw = this.measure('F1', pageStr, 9.5);
      const lw = this.measure('F1', label, 9.5);

      cp.pushOp(`/${itemTag} << /MCID ${mcid} >> BDC`);
      this._emitTextOps(cp, 'F1', 9.5, leftX, y, label, this.colors.text);
      this._emitTextOps(cp, 'F1', 9.5, leftX + width - pw, y, pageStr, this.colors.text);
      cp.pushOp('EMC');

      // Dot leader as Artifact
      if (leftX + lw + 12 < leftX + width - pw - 8) {
        cp.pushOp('/Artifact << /Type /Layout >> BDC');
        const [br, bg, bb] = this.colors.border;
        cp.pushOp(`q ${br} ${bg} ${bb} RG [1 3] 0 d 0.7 w ${fmtNum(leftX + lw + 8)} ${fmtNum(y + 1.5)} m ${fmtNum(leftX + width - pw - 8)} ${fmtNum(y + 1.5)} l S Q`);
        cp.pushOp('EMC');
      }

      cp.y -= 15;
      itemNodes.push(itemNode);
    }

    tocNode.bbox = [leftX, this.currentPage.y, leftX + width, yTop];
    this.currentPage.y -= 8;
    return { tocNode, itemNodes };
  }

  /**
   * Add a non-Widget/Link sticky-note (/Text) annotation with crisp visual icon appearance stream.
   * flaw: '28-002' (not a direct child of <Annot>), '28-004' (missing Contents & Alt).
   */
  addTextAnnot({ x, y, contents, title = 'Note', parent = null, flaw = null }) {
    const p = this.currentPage;
    const rect = [x, y, x + 16, y + 16];
    const annotEntry = {
      kind: 'Text',
      pageIdx: p.index,
      rect,
      contents: flaw === '28-004' ? null : contents,
      title,
      objNum: null,
      structNode: null,
      structParentKey: null,
    };
    p.annots.push(annotEntry);

    let annotNode = null;
    if (flaw === '28-002') {
      // Flaw: nested inside <P> instead of <Annot>
      annotNode = new StructNode('P', { pageIdx: p.index, useMcr: this.useMcr, bbox: rect });
      (parent || this.docRoot).addChild(annotNode);
      annotEntry.structNode = annotNode;
    } else {
      annotNode = new StructNode('Annot', { pageIdx: p.index, useMcr: this.useMcr, bbox: rect });
      (parent || this.docRoot).addChild(annotNode);
      annotEntry.structNode = annotNode;
    }
    return { annotNode, annotEntry, pageIdx: p.index, bbox: rect };
  }

  /**
   * Attach an embedded file to Catalog /Names /EmbeddedFiles (for 21-001 testing).
   */
  addEmbeddedFile({ name, content, includeF = true, includeUF = true }) {
    this.embeddedFiles.push({ name, content, includeF, includeUF });
  }

  /**
   * Finalize and serialize the PDF into a Buffer, plus resolved mistakes list.
   */
  finalize() {
    const w = new PdfWriter({
      useObjectStreams: this.useObjectStreams,
      seed: this.seed,
    });

    // 1. Reserve core object numbers
    const catalogRef = w.alloc();
    const pagesRef = w.alloc();
    const structTreeRootRef = w.alloc();
    const xmpRef = w.alloc();
    const infoRef = w.alloc();

    this.specialObjNums.catalog = catalogRef;
    this.specialObjNums.pages = pagesRef;
    this.specialObjNums.structTreeRoot = structTreeRootRef;
    this.specialObjNums.xmp = xmpRef;
    this.specialObjNums.info = infoRef;

    // 2. Embed all used fonts
    const fontRefs = {};
    this.specialObjNums.fonts = {};
    for (const key of Object.keys(this.loadedFonts)) {
      const ttf = this.loadedFonts[key];
      const usedMap = this.usedChars[key];
      if (usedMap.size === 0) {
        usedMap.set(ttf.charToGid(0x20), 0x20);
      }
      const embedded = w.embedTrueTypeFont(ttf, usedMap, {
        toUnicodeOverrides: this.toUnicodeOverrides[key] || null,
      });
      fontRefs[key] = embedded.fontRef;
      this.specialObjNums.fonts[key] = embedded;
    }

    const fontDictStr =
      '<< ' +
      Object.entries(fontRefs)
        .map(([k, ref]) => `/${k} ${w.ref(ref)}`)
        .join(' ') +
      ' >>';

    // 3. Build Form XObjects (in insertion order so nested child XObjects can be referenced by parent XObjects)
    const xobjRefs = {};
    for (const [name, spec] of this.pendingFormXObjects.entries()) {
      const body = spec.ops.join('\n');
      let nestedXObjStr = '';
      if (spec.nestedNames && spec.nestedNames.length > 0) {
        const pairs = spec.nestedNames
          .filter((n) => xobjRefs[n] !== undefined)
          .map((n) => `/${n} ${w.ref(xobjRefs[n])}`)
          .join(' ');
        if (pairs) nestedXObjStr = ` /XObject << ${pairs} >>`;
      }
      const ref = w.addStream(
        {
          Type: '/XObject',
          Subtype: '/Form',
          FormType: '1',
          BBox: `[${spec.bbox.map(fmtNum).join(' ')}]`,
          Resources: `<< /Font ${fontDictStr}${nestedXObjStr} >>`,
        },
        body,
        { compress: true }
      );
      xobjRefs[name] = ref;
    }
    this.specialObjNums.xobjects = xobjRefs;

    // 4. Allocate Page object numbers
    for (const p of this.pages) {
      p.objNum = w.alloc();
    }

    // 5. Allocate object numbers for all StructNodes (depth-first)
    const allStructNodes = [];
    const idEntries = []; // [idString, objNum]
    const collectNodes = (node) => {
      node.objNum = w.alloc();
      allStructNodes.push(node);
      if (node.id !== null) {
        idEntries.push([node.id, node.objNum]);
      }
      for (const ch of node.children) {
        if (ch instanceof StructNode) collectNodes(ch);
      }
    };
    collectNodes(this.docRoot);

    // 6. Build Annotations & AcroForm widgets
    let nextParentTreeKey = this.pages.length; // 0..pages.length-1 are page MCID arrays
    const parentTreeMap = new Map(); // key -> PDF value string
    const acroFieldRefs = [];

    for (const p of this.pages) {
      for (const ann of p.annots) {
        ann.objNum = w.alloc();
        if (ann.structNode) {
          ann.structParentKey = nextParentTreeKey++;
          ann.structNode.addObjr(p.index, ann.objNum);
          parentTreeMap.set(ann.structParentKey, w.ref(ann.structNode.objNum));
        }
        const rectStr = `[${ann.rect.map(fmtNum).join(' ')}]`;
        const spPart = ann.structParentKey !== null ? ` /StructParent ${ann.structParentKey}` : '';

        if (ann.kind === 'Link') {
          const contentsPart = ann.contents !== null ? ` /Contents ${pdfStr(ann.contents)}` : '';
          w.setObj(
            ann.objNum,
            `<< /Type /Annot /Subtype /Link /Rect ${rectStr} /Border [0 0 0] /F 4 /P ${w.ref(p.objNum)}${spPart}${contentsPart} ` +
              `/A << /Type /Action /S /URI /URI ${pdfStr(ann.uri)} >> >>`
          );
        } else if (ann.kind === 'Widget') {
          // Build crisp appearance stream /AP << /N apRef >>
          const bw = ann.rect[2] - ann.rect[0];
          const bh = ann.rect[3] - ann.rect[1];
          const [br, bg, bb] = this.colors.border;
          let apOps;
          if (ann.fieldKind === 'checkbox') {
            apOps = [
              '/Artifact << /Type /Layout >> BDC',
              `q 1 1 1 rg 0 0 ${fmtNum(bw)} ${fmtNum(bh)} re f ${br} ${bg} ${bb} RG 0.8 w 0.4 0.4 ${fmtNum(bw - 0.8)} ${fmtNum(bh - 0.8)} re S Q`,
              'EMC',
            ].join('\n');
          } else {
            const valOps = ann.value
              ? `BT /F1 9 Tf 0.15 0.17 0.2 rg 4 ${fmtNum(bh / 2 - 3)} Td ${this.encode('F1', ann.value)} Tj ET`
              : '';
            apOps = [
              '/Artifact << /Type /Layout >> BDC',
              `q 0.99 0.99 1 rg 0 0 ${fmtNum(bw)} ${fmtNum(bh)} re f ${br} ${bg} ${bb} RG 0.8 w 0.4 0.4 ${fmtNum(bw - 0.8)} ${fmtNum(bh - 0.8)} re S Q`,
              valOps,
              'EMC',
            ]
              .filter(Boolean)
              .join('\n');
          }
          const apRef = w.addStream(
            {
              Type: '/XObject',
              Subtype: '/Form',
              FormType: '1',
              BBox: `[0 0 ${fmtNum(bw)} ${fmtNum(bh)}]`,
              Resources: `<< /Font ${fontDictStr} >>`,
            },
            apOps,
            { compress: true }
          );
          const tuPart = ann.tooltip !== null ? ` /TU ${pdfStr(ann.tooltip)}` : '';
          const ft = ann.fieldKind === 'checkbox' ? '/Btn' : '/Tx';
          const vPart = ann.fieldKind === 'checkbox' ? ' /V /Off /AS /Off' : (ann.value ? ` /V ${pdfStr(ann.value)}` : '');
          const apDict =
            ann.fieldKind === 'checkbox'
              ? `<< /N << /Off ${w.ref(apRef)} >> >>`
              : `<< /N ${w.ref(apRef)} >>`;
          w.setObj(
            ann.objNum,
            `<< /Type /Annot /Subtype /Widget /FT ${ft} /T ${pdfStr(ann.fieldName)}${tuPart}${vPart} ` +
              `/Rect ${rectStr} /F 4 /P ${w.ref(p.objNum)}${spPart} /DA (/F1 9 Tf 0 g) /AP ${apDict} >>`
          );
          acroFieldRefs.push(ann.objNum);
        } else if (ann.kind === 'Text') {
          const bw = ann.rect[2] - ann.rect[0];
          const bh = ann.rect[3] - ann.rect[1];
          const [ar, ag, ab] = this.colors.accent;
          const apOps = [
            '/Artifact << /Type /Layout >> BDC',
            `q ${ar} ${ag} ${ab} rg 0 0 ${fmtNum(bw)} ${fmtNum(bh)} re f 1 1 1 RG 1.2 w 3 ${fmtNum(bh * 0.65)} m ${fmtNum(bw - 3)} ${fmtNum(bh * 0.65)} l 3 ${fmtNum(bh * 0.35)} m ${fmtNum(bw - 5)} ${fmtNum(bh * 0.35)} l S Q`,
            'EMC',
          ].join('\n');
          const apRef = w.addStream(
            {
              Type: '/XObject',
              Subtype: '/Form',
              FormType: '1',
              BBox: `[0 0 ${fmtNum(bw)} ${fmtNum(bh)}]`,
            },
            apOps,
            { compress: true }
          );
          const contentsPart = ann.contents !== null ? ` /Contents ${pdfStr(ann.contents)}` : '';
          w.setObj(
            ann.objNum,
            `<< /Type /Annot /Subtype /Text /Rect ${rectStr} /F 4 /P ${w.ref(p.objNum)}${spPart}${contentsPart} /T ${pdfStr(ann.title)} /AP << /N ${w.ref(apRef)} >> >>`
          );
        }
      }
    }

    // 7. Write Page content streams & Page dictionaries
    const globalXObjStr =
      Object.keys(xobjRefs).length > 0
        ? ` /XObject << ${Object.entries(xobjRefs)
            .map(([k, r]) => `/${k} ${w.ref(r)}`)
            .join(' ')} >>`
        : '';
    const sharedResourcesStr = `<< /Font ${fontDictStr}${globalXObjStr} >>`;

    for (const p of this.pages) {
      const contentRefs = [];
      for (const ops of p.streams) {
        if (ops.length === 0 && p.streams.length > 1) continue;
        const cRef = w.addStream({}, ops.join('\n'), { compress: true });
        contentRefs.push(cRef);
      }
      const contentsEntry =
        contentRefs.length === 1 ? w.ref(contentRefs[0]) : `[${contentRefs.map((r) => w.ref(r)).join(' ')}]`;

      const annotsEntry =
        p.annots.length > 0 ? ` /Annots [${p.annots.map((a) => w.ref(a.objNum)).join(' ')}]` : '';
      const tabsEntry = p.tabs ? ` /Tabs ${p.tabs}` : '';
      const resEntry = this.inheritedResources ? '' : ` /Resources ${sharedResourcesStr}`;

      w.setObj(
        p.objNum,
        `<< /Type /Page /Parent ${w.ref(pagesRef)} /MediaBox [0 0 ${fmtNum(PAGE_W)} ${fmtNum(PAGE_H)}] ` +
          `/Contents ${contentsEntry}${resEntry}${annotsEntry} /StructParents ${p.index}${tabsEntry} >>`
      );

      // ParentTree entry for this page's MCIDs
      const mcidArr = p.mcidToNode.map((n) => (n ? w.ref(n.objNum) : 'null')).join(' ');
      parentTreeMap.set(p.index, `[${mcidArr}]`);
    }

    // Optional benign trap: unused parent tree key!
    if (this.unusedParentTreeKey) {
      parentTreeMap.set(nextParentTreeKey++, '[]');
    }

    // 8. Write /Pages dictionary
    const pagesResEntry = this.inheritedResources ? ` /Resources ${sharedResourcesStr}` : '';
    w.setObj(
      pagesRef,
      `<< /Type /Pages /Kids [${this.pages.map((p) => w.ref(p.objNum)).join(' ')}] /Count ${this.pages.length}${pagesResEntry} >>`
    );

    // 9. Write all StructElem objects
    for (const node of allStructNodes) {
      const parentRef = node.parent ? w.ref(node.parent.objNum) : w.ref(structTreeRootRef);
      const pgEntry = node.pageIdx !== null ? ` /Pg ${w.ref(this.pages[node.pageIdx].objNum)}` : '';

      const kParts = [];
      for (const ch of node.children) {
        if (ch instanceof StructNode) {
          kParts.push(w.ref(ch.objNum));
        } else if (ch.kind === 'mcid') {
          if (node.useMcr || ch.pageIdx !== node.pageIdx) {
            kParts.push(`<< /Type /MCR /Pg ${w.ref(this.pages[ch.pageIdx].objNum)} /MCID ${ch.mcid} >>`);
          } else {
            kParts.push(String(ch.mcid));
          }
        } else if (ch.kind === 'objr') {
          kParts.push(`<< /Type /OBJR /Pg ${w.ref(this.pages[ch.pageIdx].objNum)} /Obj ${w.ref(ch.objNum)} >>`);
        }
      }
      const kEntry = kParts.length === 1 ? ` /K ${kParts[0]}` : kParts.length > 1 ? ` /K [${kParts.join(' ')}]` : '';
      const altEntry = node.alt !== null ? ` /Alt ${pdfStr(node.alt)}` : '';
      const actualEntry = node.actualText !== null ? ` /ActualText ${pdfStr(node.actualText)}` : '';
      const langEntry = node.lang !== null ? ` /Lang ${pdfStr(node.lang)}` : '';
      const idEntry = node.id !== null ? ` /ID ${pdfStr(node.id)}` : '';
      const aEntry = node.attrs !== null ? ` /A ${node.attrs}` : '';

      w.setObj(
        node.objNum,
        `<< /Type /StructElem /S ${pdfName(node.type)} /P ${parentRef}${pgEntry}${kEntry}${altEntry}${actualEntry}${langEntry}${idEntry}${aEntry} >>`
      );
    }

    // 10. Write /ParentTree (flat /Nums OR hierarchical /Kids with /Limits)
    const sortedKeys = Array.from(parentTreeMap.keys()).sort((a, b) => a - b);
    let parentTreeRef;
    if (this.parentTreeKids && sortedKeys.length >= 4) {
      const mid = Math.ceil(sortedKeys.length / 2);
      const leftKeys = sortedKeys.slice(0, mid);
      const rightKeys = sortedKeys.slice(mid);
      const leftLeaf = w.addObj(
        `<< /Limits [${leftKeys[0]} ${leftKeys[leftKeys.length - 1]}] /Nums [${leftKeys
          .map((k) => `${k} ${parentTreeMap.get(k)}`)
          .join(' ')}] >>`
      );
      const rightLeaf = w.addObj(
        `<< /Limits [${rightKeys[0]} ${rightKeys[rightKeys.length - 1]}] /Nums [${rightKeys
          .map((k) => `${k} ${parentTreeMap.get(k)}`)
          .join(' ')}] >>`
      );
      parentTreeRef = w.addObj(`<< /Kids [${w.ref(leftLeaf)} ${w.ref(rightLeaf)}] >>`);
    } else {
      parentTreeRef = w.addObj(
        `<< /Nums [${sortedKeys.map((k) => `${k} ${parentTreeMap.get(k)}`).join(' ')}] >>`
      );
    }

    // 11. Optional /IDTree
    let idTreeEntry = '';
    if (idEntries.length > 0) {
      // Sort lexicographically by ID bytes (dedupe only if valid, keep sorted)
      const sortedIds = [...idEntries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      const idTreeRef = w.addObj(
        `<< /Names [${sortedIds.map(([id, ref]) => `${pdfStr(id)} ${w.ref(ref)}`).join(' ')}] >>`
      );
      idTreeEntry = ` /IDTree ${w.ref(idTreeRef)}`;
    }

    // 12. Optional /RoleMap
    let roleMapEntry = '';
    const rmEntries = Object.entries(this.roleMap);
    if (rmEntries.length > 0) {
      const roleMapRef = w.addObj(
        `<< ${rmEntries.map(([k, v]) => `${pdfName(k)} ${pdfName(v)}`).join(' ')} >>`
      );
      this.specialObjNums.roleMap = roleMapRef;
      roleMapEntry = ` /RoleMap ${w.ref(roleMapRef)}`;
    }

    w.setObj(
      structTreeRootRef,
      `<< /Type /StructTreeRoot /K ${w.ref(this.docRoot.objNum)} /ParentTree ${w.ref(parentTreeRef)} ` +
        `/ParentTreeNextKey ${nextParentTreeKey}${idTreeEntry}${roleMapEntry} >>`
    );

    // 13. Outlines (bookmarks)
    let outlinesEntry = '';
    if (this.outlines.length > 0) {
      const outlinesRef = w.alloc();
      const itemRefs = this.outlines.map(() => w.alloc());
      for (let i = 0; i < this.outlines.length; i++) {
        const o = this.outlines[i];
        const prev = i > 0 ? ` /Prev ${w.ref(itemRefs[i - 1])}` : '';
        const next = i < this.outlines.length - 1 ? ` /Next ${w.ref(itemRefs[i + 1])}` : '';
        w.setObj(
          itemRefs[i],
          `<< /Title ${pdfStr(o.title)} /Parent ${w.ref(outlinesRef)}${prev}${next} ` +
            `/Dest [${w.ref(this.pages[o.pageIdx].objNum)} /XYZ 0 ${fmtNum(o.y)} null] >>`
        );
      }
      w.setObj(
        outlinesRef,
        `<< /Type /Outlines /First ${w.ref(itemRefs[0])} /Last ${w.ref(itemRefs[itemRefs.length - 1])} /Count ${itemRefs.length} >>`
      );
      outlinesEntry = ` /Outlines ${w.ref(outlinesRef)}`;
    }

    // 14. Embedded Files (/Names /EmbeddedFiles)
    let namesEntry = '';
    if (this.embeddedFiles.length > 0) {
      const efPairs = [];
      for (const ef of this.embeddedFiles) {
        const efStreamRef = w.addStream({ Type: '/EmbeddedFile', Subtype: '/text#2Fplain' }, ef.content, { compress: true });
        const fPart = ef.includeF ? ` /F ${pdfStr(ef.name)}` : '';
        const ufPart = ef.includeUF ? ` /UF ${pdfStr(ef.name)}` : '';
        const fspecRef = w.addObj(
          `<< /Type /Filespec${fPart}${ufPart} /EF << /F ${w.ref(efStreamRef)} >> >>`
        );
        this.specialObjNums.embeddedFileSpec = fspecRef;
        efPairs.push(`${pdfStr(ef.name)} ${w.ref(fspecRef)}`);
      }
      const efTreeRef = w.addObj(`<< /Names [${efPairs.join(' ')}] >>`);
      const namesRef = w.addObj(`<< /EmbeddedFiles ${w.ref(efTreeRef)} >>`);
      namesEntry = ` /Names ${w.ref(namesRef)}`;
    }

    // 15. AcroForm dictionary
    let acroFormEntry = '';
    if (acroFieldRefs.length > 0) {
      const acroRef = w.addObj(
        `<< /Fields [${acroFieldRefs.map((r) => w.ref(r)).join(' ')}] /DR << /Font ${fontDictStr} >> >>`
      );
      acroFormEntry = ` /AcroForm ${w.ref(acroRef)}`;
    }

    // 16. XMP Metadata stream (uncompressed for clean inspection)
    const xmpStr = w.buildXmp({
      title: this.xmpTitle,
      description: this.description,
      creator: this.creator,
      language: this.language,
      includePdfUaId: this.includePdfUaId,
      includeDcTitle: this.includeDcTitle,
    });
    w.setStream(xmpRef, { Type: '/Metadata', Subtype: '/XML' }, xmpStr, { compress: false });

    // 17. Info dictionary
    w.setObj(
      infoRef,
      `<< /Title ${pdfStr(this.xmpTitle)} /Creator ${pdfStr('Document Publishing Engine 2.4')} ` +
        `/Producer ${pdfStr('Document Publishing Engine 2.4')} ` +
        `/CreationDate (D:20261015120000+02'00') /ModDate (D:20261015120000+02'00') >>`,
      { compressibleObj: false }
    );

    // 18. Catalog dictionary
    const markInfoStr = this.suspects ? '<< /Marked true /Suspects true >>' : '<< /Marked true >>';
    let vpEntry = '';
    if (this.displayDocTitle === true) {
      vpEntry = ' /ViewerPreferences << /DisplayDocTitle true >>';
    } else if (this.displayDocTitle === false) {
      vpEntry = ' /ViewerPreferences << /DisplayDocTitle false >>';
    } else if (this.displayDocTitle === 'empty') {
      vpEntry = ' /ViewerPreferences << /HideToolbar false >>';
    }
    const langEntry = this.catalogLang !== null ? ` /Lang ${pdfStr(this.catalogLang)}` : '';

    w.setObj(
      catalogRef,
      `<< /Type /Catalog /Pages ${w.ref(pagesRef)} /Metadata ${w.ref(xmpRef)} ` +
        `/StructTreeRoot ${w.ref(structTreeRootRef)} /MarkInfo ${markInfoStr}${vpEntry}${langEntry}${outlinesEntry}${namesEntry}${acroFormEntry} >>`,
      { compressibleObj: false }
    );

    const pdfBuffer = w.serialize(catalogRef, infoRef);

    // Resolve mistakes with exact object numbers
    const resolvedMistakes = this.mistakes.map((m) => {
      let objNum = m.object;
      if (typeof m.objectRef === 'function') {
        objNum = m.objectRef(this);
      } else if (m.objectRef instanceof StructNode) {
        objNum = m.objectRef.objNum;
      } else if (typeof m.objectRef === 'string') {
        objNum = this.specialObjNums[m.objectRef];
      }
      return {
        condition: m.condition,
        page: m.page ?? null,
        box: m.box ? m.box.map((v) => Number(v.toFixed(2))) : null,
        object: objNum,
        where: m.where,
        why: m.why,
        repair: m.repair,
        personSupplies: m.personSupplies ?? null,
        evidenceNeeded: m.evidenceNeeded,
        acceptAlso: m.acceptAlso || [],
      };
    });

    return {
      buffer: pdfBuffer,
      pages: this.pages.length,
      mistakes: resolvedMistakes,
    };
  }
}
