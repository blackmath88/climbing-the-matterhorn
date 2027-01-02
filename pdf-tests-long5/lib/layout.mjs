import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadFont } from './ttf.mjs';
import { pdfName } from './pdf-writer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const FONTS_DIR = path.resolve(__dirname, '../fonts');

export function loadStandardFonts(pdf) {
  const fonts = {
    sans: loadFont(path.join(FONTS_DIR, 'LiberationSans-Regular.ttf'), 'LiberationSans'),
    sansBold: loadFont(path.join(FONTS_DIR, 'LiberationSans-Bold.ttf'), 'LiberationSans-Bold'),
    sansItalic: loadFont(path.join(FONTS_DIR, 'LiberationSans-Italic.ttf'), 'LiberationSans-Italic'),
    serif: loadFont(path.join(FONTS_DIR, 'Caladea-Regular.ttf'), 'Caladea'),
    serifBold: loadFont(path.join(FONTS_DIR, 'Caladea-Bold.ttf'), 'Caladea-Bold'),
    serifItalic: loadFont(path.join(FONTS_DIR, 'Caladea-Italic.ttf'), 'Caladea-Italic'),
    mono: loadFont(path.join(FONTS_DIR, 'LiberationMono-Regular.ttf'), 'LiberationMono'),
  };
  pdf.registerFont('F1', fonts.sans);
  pdf.registerFont('F2', fonts.sansBold);
  pdf.registerFont('F3', fonts.sansItalic);
  pdf.registerFont('F4', fonts.serif);
  pdf.registerFont('F5', fonts.serifBold);
  pdf.registerFont('F6', fonts.serifItalic);
  pdf.registerFont('F7', fonts.mono);
  return {
    F1: fonts.sans,
    F2: fonts.sansBold,
    F3: fonts.sansItalic,
    F4: fonts.serif,
    F5: fonts.serifBold,
    F6: fonts.serifItalic,
    F7: fonts.mono,
  };
}

export function rgb(r, g, b) {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
}

export function wrapText(font, text, fontSize, maxWidth) {
  const paragraphs = String(text).split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const w of words) {
      const test = current ? current + ' ' + w : w;
      if (font.measureText(test, fontSize) <= maxWidth || !current) {
        current = test;
      } else {
        lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [''];
}

export class LayoutEngine {
  constructor(pdf, fontMap, opts = {}) {
    this.pdf = pdf;
    this.fonts = fontMap;
    this.pageW = opts.pageW || 595.28;
    this.pageH = opts.pageH || 841.89;
    this.marginL = opts.marginL || 54;
    this.marginR = opts.marginR || 54;
    this.marginT = opts.marginT || 66;
    this.marginB = opts.marginB || 62;
    this.contentW = this.pageW - this.marginL - this.marginR;
    this.bodyFont = opts.bodyFont || 'F1';
    this.boldFont = opts.boldFont || 'F2';
    this.italicFont = opts.italicFont || 'F3';
    this.monoFont = opts.monoFont || 'F7';
    this.accent = opts.accent || [24, 92, 114];
    this.accentLight = opts.accentLight || [235, 244, 247];
    this.textColor = opts.textColor || [28, 34, 40];
    this.mutedColor = opts.mutedColor || [92, 102, 112];
    this.headerText = opts.headerText || '';
    this.footerLeft = opts.footerLeft || '';
    this.pageWord = opts.pageWord || 'Page';
    this.splitTextPieces = Boolean(opts.splitTextPieces);
    this.multiStreamPages = Boolean(opts.multiStreamPages);
    this.headerFlaw = opts.headerFlaw || null; // { pageIndex, mode: 'unmarked'|'noSubtype'|'taggedAsP' }
    this.footerFlaw = opts.footerFlaw || null;

    this.page = null;
    this.y = this.pageH - this.marginT;
    this.currentStreamIdx = 0;
    this.flawRecords = [];
  }

  recordMistake(record) {
    this.flawRecords.push(record);
  }

  ops() {
    return this.page.streams[this.currentStreamIdx];
  }

  nextStream() {
    if (!this.multiStreamPages) return;
    this.page.streams.push([]);
    this.currentStreamIdx = this.page.streams.length - 1;
  }

  newPage({ skipHeader = false, tabs = 'S', omitTabs = false } = {}) {
    this.page = this.pdf.addPage({ width: this.pageW, height: this.pageH, tabs, omitTabs });
    this.currentStreamIdx = 0;
    this.y = this.pageH - this.marginT;
    const pageIndex = this.page.index;

    // Running Header
    if (!skipHeader && this.headerText) {
      const hY = this.pageH - 34;
      const box = [this.marginL, hY - 4, this.pageW - this.marginR, hY + 11];
      const flaw = this.headerFlaw && this.headerFlaw.pageIndex === pageIndex ? this.headerFlaw : null;
      if (flaw && flaw.mode === 'taggedAsP') {
        const pElem = this.pdf.createStructElem('P');
        this.pdf.appendChild(this.pdf.structRoot, pElem);
        const mcid = this.pdf.allocMcid(this.page, pElem);
        this.ops().push(`/P << /MCID ${mcid} >> BDC`);
        this._drawHeaderVisual(hY);
        this.ops().push('EMC');
        flaw.onRecord?.({ page: pageIndex + 1, box, object: pElem.num });
      } else if (flaw && flaw.mode === 'noSubtype') {
        this.ops().push('/Artifact BMC');
        this._drawHeaderVisual(hY);
        this.ops().push('EMC');
        flaw.onRecord?.({ page: pageIndex + 1, box, object: this.page.num });
      } else {
        this.ops().push('/Artifact << /Type /Pagination /Subtype /Header >> BDC');
        this._drawHeaderVisual(hY);
        this.ops().push('EMC');
      }
      this.nextStream();
    }

    // Running Footer
    const fY = 32;
    const fBox = [this.marginL, fY - 4, this.pageW - this.marginR, fY + 11];
    const fFlaw = this.footerFlaw && this.footerFlaw.pageIndex === pageIndex ? this.footerFlaw : null;
    if (fFlaw && fFlaw.mode === 'taggedAsP') {
      const pElem = this.pdf.createStructElem('P');
      this.pdf.appendChild(this.pdf.structRoot, pElem);
      const mcid = this.pdf.allocMcid(this.page, pElem);
      this.ops().push(`/P << /MCID ${mcid} >> BDC`);
      this._drawFooterVisual(fY, pageIndex + 1);
      this.ops().push('EMC');
      fFlaw.onRecord?.({ page: pageIndex + 1, box: fBox, object: pElem.num });
    } else if (fFlaw && fFlaw.mode === 'noSubtype') {
      this.ops().push('/Artifact BMC');
      this._drawFooterVisual(fY, pageIndex + 1);
      this.ops().push('EMC');
      fFlaw.onRecord?.({ page: pageIndex + 1, box: fBox, object: this.page.num });
    } else {
      this.ops().push('/Artifact << /Type /Pagination /Subtype /Footer >> BDC');
      this._drawFooterVisual(fY, pageIndex + 1);
      this.ops().push('EMC');
    }
    this.nextStream();
    return this.page;
  }

  _drawHeaderVisual(hY) {
    const o = this.ops();
    o.push('q');
    o.push(`${rgb(...this.mutedColor)} rg`);
    this._emitTextOps(o, this.bodyFont, 8.5, this.marginL, hY, this.headerText);
    o.push(`${rgb(...this.accent)} RG 0.6 w`);
    o.push(`${this.marginL.toFixed(2)} ${(hY - 6).toFixed(2)} m ${(this.pageW - this.marginR).toFixed(2)} ${(hY - 6).toFixed(2)} l S`);
    o.push('Q');
  }

  _drawFooterVisual(fY, pageNum) {
    const o = this.ops();
    const rightStr = `${this.pageWord} ${pageNum}`;
    const rightW = this.fonts[this.bodyFont].measureText(rightStr, 8.5);
    o.push('q');
    o.push(`${rgb(...this.accent)} RG 0.5 w`);
    o.push(`${this.marginL.toFixed(2)} ${(fY + 12).toFixed(2)} m ${(this.pageW - this.marginR).toFixed(2)} ${(fY + 12).toFixed(2)} l S`);
    o.push(`${rgb(...this.mutedColor)} rg`);
    if (this.footerLeft) {
      this._emitTextOps(o, this.bodyFont, 8.5, this.marginL, fY, this.footerLeft);
    }
    this._emitTextOps(o, this.bodyFont, 8.5, this.pageW - this.marginR - rightW, fY, rightStr);
    o.push('Q');
  }

  ensureSpace(needed) {
    if (!this.page || this.y - needed < this.marginB) {
      this.newPage();
    }
  }

  _emitTextOps(ops, fontAlias, fontSize, x, y, text, color = null) {
    ops.push('BT');
    ops.push(`/${fontAlias} ${fontSize.toFixed(2)} Tf`);
    if (color) ops.push(`${rgb(...color)} rg`);
    ops.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
    if (this.splitTextPieces && text.length > 10) {
      // Split text into multiple Tj calls (common in layout/web tools)
      const parts = text.match(/.{1,6}/g) || [text];
      for (const p of parts) {
        ops.push(`${this.pdf.encodeFontText(fontAlias, p)} Tj`);
      }
    } else {
      ops.push(`${this.pdf.encodeFontText(fontAlias, text)} Tj`);
    }
    ops.push('ET');
  }

  drawBanner({ title, subtitle, metaLine, parent = this.pdf.structRoot, titleTag = 'H1', bandColor = this.accent, height = 88 }) {
    if (!this.page) this.newPage({ skipHeader: true });
    const topY = this.y + 12;
    const botY = topY - height;
    const o = this.ops();
    // Decorative banner background as Artifact
    o.push('/Artifact BMC');
    o.push('q');
    o.push(`${rgb(...bandColor)} rg`);
    o.push(`${this.marginL.toFixed(2)} ${botY.toFixed(2)} ${this.contentW.toFixed(2)} ${height.toFixed(2)} re f`);
    o.push('Q');
    o.push('EMC');

    // Title
    const titleElem = this.pdf.createStructElem(titleTag);
    this.pdf.appendChild(parent, titleElem);
    const m1 = this.pdf.allocMcid(this.page, titleElem);
    const tLines = wrapText(this.fonts[this.boldFont], title, 18, this.contentW - 32);
    let ty = topY - 28;
    o.push(`${pdfName(titleTag)} << /MCID ${m1} >> BDC`);
    for (const ln of tLines) {
      this._emitTextOps(o, this.boldFont, 18, this.marginL + 16, ty, ln, [255, 255, 255]);
      ty -= 21;
    }
    o.push('EMC');
    this.pdf.addOutline(title, this.page, topY);

    let subElem = null;
    if (subtitle) {
      subElem = this.pdf.createStructElem('P');
      this.pdf.appendChild(parent, subElem);
      const m2 = this.pdf.allocMcid(this.page, subElem);
      o.push(`/P << /MCID ${m2} >> BDC`);
      this._emitTextOps(o, this.bodyFont, 10.5, this.marginL + 16, ty + 2, subtitle, [235, 242, 246]);
      o.push('EMC');
      ty -= 15;
    }
    if (metaLine) {
      const metaElem = this.pdf.createStructElem('P');
      this.pdf.appendChild(parent, metaElem);
      const m3 = this.pdf.allocMcid(this.page, metaElem);
      o.push(`/P << /MCID ${m3} >> BDC`);
      this._emitTextOps(o, this.italicFont, 8.8, this.marginL + 16, botY + 10, metaLine, [220, 232, 238]);
      o.push('EMC');
    }

    this.y = botY - 18;
    this.nextStream();
    return { titleElem, subElem, page: this.page.index + 1, box: [this.marginL, botY, this.marginL + this.contentW, topY] };
  }

  drawHeading(text, {
    level = 2,
    tag = null,
    parent = this.pdf.structRoot,
    fontSize = null,
    spaceBefore = 14,
    spaceAfter = 6,
    addOutline = true,
    color = this.accent,
    underline = false,
  } = {}) {
    const fSize = fontSize || (level === 1 ? 16 : level === 2 ? 13 : level === 3 ? 11 : 10);
    const lines = wrapText(this.fonts[this.boldFont], text, fSize, this.contentW);
    const lineH = fSize * 1.28;
    const totalH = spaceBefore + lines.length * lineH + spaceAfter + 18;
    this.ensureSpace(totalH);
    this.y -= spaceBefore;

    const tagType = tag || `H${level}`;
    const elem = this.pdf.createStructElem(tagType);
    this.pdf.appendChild(parent, elem);
    const mcid = this.pdf.allocMcid(this.page, elem);

    const topY = this.y + fSize;
    const o = this.ops();
    o.push(`${pdfName(tagType)} << /MCID ${mcid} >> BDC`);
    for (const ln of lines) {
      this._emitTextOps(o, this.boldFont, fSize, this.marginL, this.y, ln, color);
      this.y -= lineH;
    }
    o.push('EMC');
    const botY = this.y + lineH - 3;

    if (underline) {
      o.push('/Artifact BMC');
      o.push(`q ${rgb(...this.accent)} RG 0.75 w ${this.marginL.toFixed(2)} ${(botY - 2).toFixed(2)} m ${(this.pageW - this.marginR).toFixed(2)} ${(botY - 2).toFixed(2)} l S Q`);
      o.push('EMC');
    }

    if (addOutline && level <= 2) {
      this.pdf.addOutline(text, this.page, topY);
    }

    this.y -= spaceAfter;
    return { elem, page: this.page.index + 1, box: [this.marginL, botY, this.marginL + this.contentW, topY], objNum: elem.num };
  }

  drawParagraph(text, {
    parent = this.pdf.structRoot,
    tag = 'P',
    fontAlias = this.bodyFont,
    fontSize = 10,
    lineHeight = 14.2,
    spaceAfter = 7,
    x = this.marginL,
    maxWidth = this.contentW,
    color = this.textColor,
    lang = null,
    unmarked = false,
    asArtifact = false,
    artifactInsideTag = false,
    tagInsideArtifact = false,
    decoBetweenLines = false,
    inlineForeign = null, // { phrase, lang }
    inlineRef = null, // { marker, asReference: true|false, refTag: 'Reference'|'Span' }
  } = {}) {
    const lines = wrapText(this.fonts[fontAlias], text, fontSize, maxWidth);
    const totalH = lines.length * lineHeight + spaceAfter;
    this.ensureSpace(totalH);

    const topY = this.y + fontSize;
    const o = this.ops();
    let elem = null;

    if (unmarked) {
      for (const ln of lines) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
        this.y -= lineHeight;
      }
      const botY = this.y + lineHeight - 3;
      this.y -= spaceAfter;
      return { elem: null, page: this.page.index + 1, box: [x, botY, x + maxWidth, topY], objNum: this.page.num };
    }

    if (asArtifact) {
      o.push('/Artifact BMC');
      for (const ln of lines) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
        this.y -= lineHeight;
      }
      o.push('EMC');
      const botY = this.y + lineHeight - 3;
      this.y -= spaceAfter;
      return { elem: null, page: this.page.index + 1, box: [x, botY, x + maxWidth, topY], objNum: this.page.num };
    }

    elem = this.pdf.createStructElem(tag, { lang });
    this.pdf.appendChild(parent, elem);

    // Special case: inline foreign phrase or inline footnote reference
    if (inlineForeign || inlineRef) {
      let refElem = null;
      let foreignElem = null;
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        if (inlineForeign && ln.includes(inlineForeign.phrase)) {
          const idx = ln.indexOf(inlineForeign.phrase);
          const before = ln.slice(0, idx);
          const mid = inlineForeign.phrase;
          const after = ln.slice(idx + mid.length);
          let cx = x;
          if (before) {
            const m = this.pdf.allocMcid(this.page, elem);
            o.push(`${pdfName(tag)} << /MCID ${m} >> BDC`);
            this._emitTextOps(o, fontAlias, fontSize, cx, this.y, before, color);
            o.push('EMC');
            cx += this.fonts[fontAlias].measureText(before, fontSize);
          }
          foreignElem = this.pdf.createStructElem('Span', { lang: inlineForeign.lang });
          this.pdf.appendChild(elem, foreignElem);
          const mf = this.pdf.allocMcid(this.page, foreignElem);
          o.push(`/Span << /MCID ${mf} >> BDC`);
          this._emitTextOps(o, this.italicFont, fontSize, cx, this.y, mid, color);
          o.push('EMC');
          cx += this.fonts[this.italicFont].measureText(mid, fontSize);
          if (after) {
            const ma = this.pdf.allocMcid(this.page, elem);
            o.push(`${pdfName(tag)} << /MCID ${ma} >> BDC`);
            this._emitTextOps(o, fontAlias, fontSize, cx, this.y, after, color);
            o.push('EMC');
          }
        } else if (inlineRef && i === lines.length - 1) {
          const m = this.pdf.allocMcid(this.page, elem);
          o.push(`${pdfName(tag)} << /MCID ${m} >> BDC`);
          this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
          o.push('EMC');
          const rx = x + this.fonts[fontAlias].measureText(ln, fontSize) + 1.5;
          const rTag = inlineRef.asReference !== false ? 'Reference' : (inlineRef.refTag || 'Span');
          refElem = this.pdf.createStructElem(rTag);
          this.pdf.appendChild(elem, refElem);
          const mr = this.pdf.allocMcid(this.page, refElem);
          o.push(`${pdfName(rTag)} << /MCID ${mr} >> BDC`);
          this._emitTextOps(o, this.boldFont, fontSize * 0.72, rx, this.y + 3.5, inlineRef.marker, this.accent);
          o.push('EMC');
        } else {
          const m = this.pdf.allocMcid(this.page, elem);
          o.push(`${pdfName(tag)} << /MCID ${m} >> BDC`);
          this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
          o.push('EMC');
        }
        this.y -= lineHeight;
      }
      const botY = this.y + lineHeight - 3;
      this.y -= spaceAfter;
      return { elem, refElem, foreignElem, page: this.page.index + 1, box: [x, botY, x + maxWidth, topY], objNum: elem.num };
    }

    // Special trap: decoration painted between two lines of a paragraph (valid PDF/UA!)
    if (decoBetweenLines && lines.length >= 2) {
      const m1 = this.pdf.allocMcid(this.page, elem);
      o.push(`${pdfName(tag)} << /MCID ${m1} >> BDC`);
      this._emitTextOps(o, fontAlias, fontSize, x, this.y, lines[0], color);
      o.push('EMC');
      const ruleY = this.y - 3.5;
      o.push('/Artifact BMC');
      o.push(`q ${rgb(...this.accentLight)} RG 0.6 w ${x.toFixed(2)} ${ruleY.toFixed(2)} m ${(x + maxWidth * 0.35).toFixed(2)} ${ruleY.toFixed(2)} l S Q`);
      o.push('EMC');
      this.y -= lineHeight;
      const m2 = this.pdf.allocMcid(this.page, elem);
      o.push(`${pdfName(tag)} << /MCID ${m2} >> BDC`);
      for (let i = 1; i < lines.length; i++) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, lines[i], color);
        this.y -= lineHeight;
      }
      o.push('EMC');
      const botY = this.y + lineHeight - 3;
      this.y -= spaceAfter;
      return { elem, page: this.page.index + 1, box: [x, botY, x + maxWidth, topY], objNum: elem.num };
    }

    const mcid = this.pdf.allocMcid(this.page, elem);
    if (tagInsideArtifact) {
      o.push('/Artifact BMC');
      o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
      for (const ln of lines) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
        this.y -= lineHeight;
      }
      o.push('EMC');
      o.push('EMC');
    } else if (artifactInsideTag) {
      o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
      for (let i = 0; i < lines.length; i++) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, lines[i], color);
        if (i === 0) {
          // Hairline artifact erroneously nested INSIDE the BDC (exact same pixels as decoBetweenLines)
          o.push('/Artifact BMC');
          o.push(`q ${rgb(...this.accentLight)} RG 0.6 w ${x.toFixed(2)} ${(this.y - 3.5).toFixed(2)} m ${(x + maxWidth * 0.35).toFixed(2)} ${(this.y - 3.5).toFixed(2)} l S Q`);
          o.push('EMC');
        }
        this.y -= lineHeight;
      }
      o.push('EMC');
    } else {
      o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
      for (const ln of lines) {
        this._emitTextOps(o, fontAlias, fontSize, x, this.y, ln, color);
        this.y -= lineHeight;
      }
      o.push('EMC');
    }

    const botY = this.y + lineHeight - 3;
    this.y -= spaceAfter;
    return { elem, page: this.page.index + 1, box: [x, botY, x + maxWidth, topY], objNum: elem.num };
  }

  drawDecorationBar({ height = 4, width = this.contentW, color = this.accent, spaceBefore = 4, spaceAfter = 8, taggedAsReal = false, parent = this.pdf.structRoot } = {}) {
    this.ensureSpace(height + spaceBefore + spaceAfter);
    this.y -= spaceBefore;
    const topY = this.y;
    const botY = topY - height;
    const o = this.ops();
    let elem = null;
    if (taggedAsReal) {
      elem = this.pdf.createStructElem('Figure', { alt: 'Decorative rule' });
      this.pdf.appendChild(parent, elem);
      const mcid = this.pdf.allocMcid(this.page, elem);
      o.push(`/Figure << /MCID ${mcid} >> BDC`);
      o.push(`q ${rgb(...color)} rg ${this.marginL.toFixed(2)} ${botY.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f Q`);
      o.push('EMC');
    } else {
      o.push('/Artifact BMC');
      o.push(`q ${rgb(...color)} rg ${this.marginL.toFixed(2)} ${botY.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f Q`);
      o.push('EMC');
    }
    this.y = botY - spaceAfter;
    return { elem, page: this.page.index + 1, box: [this.marginL, botY, this.marginL + width, topY], objNum: elem ? elem.num : this.page.num };
  }

  drawList(items, {
    parent = this.pdf.structRoot,
    ordered = false,
    listNumbering = 'Decimal', // Decimal, UpperRoman, LowerRoman, UpperAlpha, LowerAlpha, Disc, Circle, Square, None
    omitListNumbering = false,
    bulletsInSameBT = false,
    bulletsOutside = false,
    flawCombineMarkAndText = false, // 09-005: LI contains P directly with bullet+text in one piece
    flawNotTaggedAsList = false, // 16-003: tagged as consecutive P elements
    fontSize = 9.8,
    lineHeight = 14,
    indent = 16,
    spaceAfter = 8,
  } = {}) {
    const startPage = this.page ? this.page.index + 1 : 1;
    let lElem = null;
    if (!flawNotTaggedAsList) {
      let attrs = null;
      if (ordered && !omitListNumbering && listNumbering) {
        attrs = `<< /O /List /ListNumbering /${listNumbering} >>`;
      } else if (!ordered && listNumbering && !omitListNumbering) {
        attrs = `<< /O /List /ListNumbering /${listNumbering} >>`;
      }
      lElem = this.pdf.createStructElem('L', { attrs });
      this.pdf.appendChild(parent, lElem);
    }

    let firstTopY = null;
    let lastBotY = null;
    let firstFlawElem = null;

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const lblText = ordered ? `${idx + 1}.` : '•';
      const textX = this.marginL + indent;
      const lines = wrapText(this.fonts[this.bodyFont], item, fontSize, this.contentW - indent);
      const itemH = lines.length * lineHeight + 3;
      this.ensureSpace(itemH);
      if (firstTopY === null) firstTopY = this.y + fontSize;

      const o = this.ops();

      if (flawNotTaggedAsList) {
        const pElem = this.pdf.createStructElem('P');
        this.pdf.appendChild(parent, pElem);
        if (!firstFlawElem) firstFlawElem = pElem;
        const mcid = this.pdf.allocMcid(this.page, pElem);
        o.push(`/P << /MCID ${mcid} >> BDC`);
        this._emitTextOps(o, this.boldFont, fontSize, this.marginL + 2, this.y, lblText, this.accent);
        for (const ln of lines) {
          this._emitTextOps(o, this.bodyFont, fontSize, textX, this.y, ln, this.textColor);
          this.y -= lineHeight;
        }
        o.push('EMC');
      } else if (flawCombineMarkAndText) {
        // 09-005 violation: LI directly contains a single P with both bullet and text (violates ISO 32000-1 Table 336)
        const liElem = this.pdf.createStructElem('LI');
        this.pdf.appendChild(lElem, liElem);
        const pElem = this.pdf.createStructElem('P');
        this.pdf.appendChild(liElem, pElem);
        if (!firstFlawElem) firstFlawElem = liElem;
        const mcid = this.pdf.allocMcid(this.page, pElem);
        o.push(`/P << /MCID ${mcid} >> BDC`);
        this._emitTextOps(o, this.boldFont, fontSize, this.marginL + 2, this.y, lblText, this.accent);
        for (const ln of lines) {
          this._emitTextOps(o, this.bodyFont, fontSize, textX, this.y, ln, this.textColor);
          this.y -= lineHeight;
        }
        o.push('EMC');
      } else {
        const liElem = this.pdf.createStructElem('LI');
        this.pdf.appendChild(lElem, liElem);
        const lblElem = this.pdf.createStructElem('Lbl');
        const bodyElem = this.pdf.createStructElem('LBody');
        this.pdf.appendChild(liElem, lblElem);
        this.pdf.appendChild(liElem, bodyElem);

        const mLbl = this.pdf.allocMcid(this.page, lblElem);
        const mBody = this.pdf.allocMcid(this.page, bodyElem);

        if (bulletsInSameBT) {
          // Valid PDF/UA trap: Lbl and first line of LBody inside the same BT...ET text object!
          o.push('BT');
          o.push(`/Lbl << /MCID ${mLbl} >> BDC`);
          o.push(`/${this.boldFont} ${fontSize.toFixed(2)} Tf ${rgb(...this.accent)} rg 1 0 0 1 ${(this.marginL + 2).toFixed(2)} ${this.y.toFixed(2)} Tm`);
          o.push(`${this.pdf.encodeFontText(this.boldFont, lblText)} Tj`);
          o.push('EMC');
          o.push(`/LBody << /MCID ${mBody} >> BDC`);
          o.push(`/${this.bodyFont} ${fontSize.toFixed(2)} Tf ${rgb(...this.textColor)} rg 1 0 0 1 ${textX.toFixed(2)} ${this.y.toFixed(2)} Tm`);
          o.push(`${this.pdf.encodeFontText(this.bodyFont, lines[0])} Tj`);
          for (let li = 1; li < lines.length; li++) {
            this.y -= lineHeight;
            o.push(`1 0 0 1 ${textX.toFixed(2)} ${this.y.toFixed(2)} Tm`);
            o.push(`${this.pdf.encodeFontText(this.bodyFont, lines[li])} Tj`);
          }
          o.push('EMC');
          o.push('ET');
          this.y -= lineHeight;
        } else {
          o.push(`/Lbl << /MCID ${mLbl} >> BDC`);
          this._emitTextOps(o, this.boldFont, fontSize, this.marginL + 2, this.y, lblText, this.accent);
          o.push('EMC');
          o.push(`/LBody << /MCID ${mBody} >> BDC`);
          for (const ln of lines) {
            this._emitTextOps(o, this.bodyFont, fontSize, textX, this.y, ln, this.textColor);
            this.y -= lineHeight;
          }
          o.push('EMC');
        }
      }
      lastBotY = this.y + lineHeight - 3;
      this.y -= 3;
    }

    this.y -= spaceAfter;
    const box = [this.marginL, lastBotY ?? this.y, this.marginL + this.contentW, firstTopY ?? this.y];
    return { elem: lElem || firstFlawElem, flawElem: firstFlawElem || lElem, page: startPage, box, objNum: (firstFlawElem || lElem).num };
  }

  drawTwoColumns({
    leftItems, // array of { type: 'h3'|'p', text }
    rightItems,
    parent = this.pdf.structRoot,
    gap = 20,
    fontSize = 9.5,
    lineHeight = 13.6,
    flawOrder = null, // null | 'rightFirst' | 'interleaved'
  }) {
    const colW = (this.contentW - gap) / 2;
    const leftX = this.marginL;
    const rightX = this.marginL + colW + gap;

    // Pre-calculate heights to ensure both columns fit on current page
    const measureCol = (items) => {
      let h = 0;
      for (const it of items) {
        const f = it.type === 'h3' ? this.boldFont : this.bodyFont;
        const fs = it.type === 'h3' ? fontSize + 1 : fontSize;
        const lns = wrapText(this.fonts[f], it.text, fs, colW);
        h += lns.length * lineHeight + (it.type === 'h3' ? 4 : 6);
      }
      return h;
    };
    const totalH = Math.max(measureCol(leftItems), measureCol(rightItems)) + 8;
    this.ensureSpace(totalH);

    const startY = this.y;
    const topY = startY + fontSize + 2;
    const pageNum = this.page.index + 1;
    const sectElem = this.pdf.createStructElem('Sect');
    this.pdf.appendChild(parent, sectElem);

    const leftElems = [];
    const rightElems = [];

    const paintCol = (items, colX, targetArr) => {
      let cy = startY;
      const o = this.ops();
      for (const it of items) {
        const isH = it.type === 'h3';
        const f = isH ? this.boldFont : this.bodyFont;
        const fs = isH ? fontSize + 1 : fontSize;
        const clr = isH ? this.accent : this.textColor;
        const tag = isH ? 'H3' : 'P';
        const lns = wrapText(this.fonts[f], it.text, fs, colW);
        const elem = this.pdf.createStructElem(tag);
        const mcid = this.pdf.allocMcid(this.page, elem);
        o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
        for (const ln of lns) {
          this._emitTextOps(o, f, fs, colX, cy, ln, clr);
          cy -= lineHeight;
        }
        o.push('EMC');
        cy -= isH ? 4 : 6;
        targetArr.push(elem);
      }
      return cy;
    };

    const endLY = paintCol(leftItems, leftX, leftElems);
    const endRY = paintCol(rightItems, rightX, rightElems);

    // Attach to structure tree in either correct or flawed reading order (pixels are 100% identical!)
    if (flawOrder === 'rightFirst') {
      for (const e of rightElems) this.pdf.appendChild(sectElem, e);
      for (const e of leftElems) this.pdf.appendChild(sectElem, e);
    } else if (flawOrder === 'interleaved') {
      const maxLen = Math.max(leftElems.length, rightElems.length);
      for (let i = 0; i < maxLen; i++) {
        if (leftElems[i]) this.pdf.appendChild(sectElem, leftElems[i]);
        if (rightElems[i]) this.pdf.appendChild(sectElem, rightElems[i]);
      }
    } else {
      for (const e of leftElems) this.pdf.appendChild(sectElem, e);
      for (const e of rightElems) this.pdf.appendChild(sectElem, e);
    }

    const botY = Math.min(endLY, endRY) + 4;
    this.y = botY - 8;
    return { elem: sectElem, page: pageNum, box: [leftX, botY, rightX + colW, topY], objNum: sectElem.num };
  }

  /**
   * Rich table renderer supporting ColSpan, RowSpan, Scope, ID, Headers, THead/TBody,
   * and surgical flaw injection (15-001, 15-002, 15-003, 15-005, 09-004).
   * rows: array of { isHeaderRow?: boolean, cells: [{ text, isHeader?, scope?, colSpan?, rowSpan?, id?, headers?, align?, flawTagAsTd?, flawOmitScope?, flawCellOutsideRow?, flawWrongHeaders? }] }
   */
  drawTable({
    colWidths,
    rows,
    parent = this.pdf.structRoot,
    caption = null,
    captionAsP = false,
    fontSize = 8.8,
    lineHeight = 12,
    padX = 5,
    padY = 5,
    spaceAfter = 10,
  }) {
    const tableW = colWidths.reduce((a, b) => a + b, 0);
    const numCols = colWidths.length;

    // Build occupancy grid for RowSpan / ColSpan
    const grid = Array.from({ length: rows.length }, () => Array(numCols).fill(null));
    const placedCells = []; // { r, c, colSpan, rowSpan, cell, lines }
    for (let r = 0; r < rows.length; r++) {
      let c = 0;
      for (const cell of rows[r].cells) {
        while (c < numCols && grid[r][c] !== null) c++;
        const cs = cell.colSpan || 1;
        const rs = cell.rowSpan || 1;
        let cellW = 0;
        for (let k = 0; k < cs; k++) cellW += colWidths[c + k];
        const f = cell.isHeader ? this.boldFont : this.bodyFont;
        const lines = wrapText(this.fonts[f], cell.text, fontSize, Math.max(20, cellW - padX * 2));
        const placed = { r, c, colSpan: cs, rowSpan: rs, cell, cellW, lines };
        placedCells.push(placed);
        for (let rr = r; rr < r + rs && rr < rows.length; rr++) {
          for (let cc = c; cc < c + cs && cc < numCols; cc++) {
            grid[rr][cc] = placed;
          }
        }
        c += cs;
      }
    }

    // Compute row heights
    const rowHeights = rows.map((_, r) => {
      let maxH = lineHeight + padY * 2;
      for (const p of placedCells) {
        if (p.r === r && p.rowSpan === 1) {
          maxH = Math.max(maxH, p.lines.length * lineHeight + padY * 2);
        }
      }
      return maxH;
    });

    const totalH = rowHeights.reduce((a, b) => a + b, 0) + (caption ? 18 : 0) + spaceAfter;
    this.ensureSpace(totalH);

    const tableElem = this.pdf.createStructElem('Table');
    this.pdf.appendChild(parent, tableElem);

    let captionElem = null;
    if (caption) {
      const cTag = captionAsP ? 'P' : 'Caption';
      captionElem = this.pdf.createStructElem(cTag);
      this.pdf.appendChild(captionAsP ? parent : tableElem, captionElem);
      const mc = this.pdf.allocMcid(this.page, captionElem);
      const o = this.ops();
      o.push(`${pdfName(cTag)} << /MCID ${mc} >> BDC`);
      this._emitTextOps(o, this.italicFont, 9.2, this.marginL, this.y, caption, this.mutedColor);
      o.push('EMC');
      this.y -= 15;
    }

    const startY = this.y + 8;
    const pageNum = this.page.index + 1;
    const rowTops = [];
    let curY = startY;
    for (let r = 0; r < rows.length; r++) {
      rowTops.push(curY);
      curY -= rowHeights[r];
    }
    const endY = curY;

    const colXs = [];
    let cx = this.marginL;
    for (let c = 0; c < numCols; c++) {
      colXs.push(cx);
      cx += colWidths[c];
    }

    // Create THead and TBody
    const hasHeaderRows = rows.some((r) => r.isHeaderRow);
    const theadElem = hasHeaderRows ? this.pdf.createStructElem('THead') : null;
    const tbodyElem = this.pdf.createStructElem('TBody');
    if (theadElem) this.pdf.appendChild(tableElem, theadElem);
    this.pdf.appendChild(tableElem, tbodyElem);

    const flawHits = [];
    const o = this.ops();

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const sectionParent = row.isHeaderRow && theadElem ? theadElem : tbodyElem;
      const trElem = this.pdf.createStructElem('TR');
      this.pdf.appendChild(sectionParent, trElem);

      const rowPlaced = placedCells.filter((p) => p.r === r);
      for (const p of rowPlaced) {
        const { cell, c, colSpan, rowSpan, cellW, lines } = p;
        const x1 = colXs[c];
        const yTop = rowTops[r];
        let cellH = 0;
        for (let rr = r; rr < r + rowSpan; rr++) cellH += rowHeights[rr];
        const yBot = yTop - cellH;

        // Paint cell background and border as Artifact (identical in both versions!)
        o.push('/Artifact BMC');
        o.push('q');
        if (row.isHeaderRow) {
          o.push(`${rgb(...this.accent)} rg`);
          o.push(`${x1.toFixed(2)} ${yBot.toFixed(2)} ${cellW.toFixed(2)} ${cellH.toFixed(2)} re f`);
        } else if (cell.isHeader) {
          o.push(`${rgb(...this.accentLight)} rg`);
          o.push(`${x1.toFixed(2)} ${yBot.toFixed(2)} ${cellW.toFixed(2)} ${cellH.toFixed(2)} re f`);
        } else if (r % 2 === 1) {
          o.push('0.965 0.972 0.978 rg');
          o.push(`${x1.toFixed(2)} ${yBot.toFixed(2)} ${cellW.toFixed(2)} ${cellH.toFixed(2)} re f`);
        }
        o.push('0.75 0.78 0.82 RG 0.5 w');
        o.push(`${x1.toFixed(2)} ${yBot.toFixed(2)} ${cellW.toFixed(2)} ${cellH.toFixed(2)} re S`);
        o.push('Q');
        o.push('EMC');

        // Build structure element for cell
        const tag = (cell.isHeader && !cell.flawTagAsTd) ? 'TH' : 'TD';
        const attrParts = ['/O /Table'];
        if (tag === 'TH' && cell.scope && !cell.flawOmitScope) {
          attrParts.push(`/Scope /${cell.scope}`);
        }
        if (colSpan > 1) attrParts.push(`/ColSpan ${colSpan}`);
        if (rowSpan > 1) attrParts.push(`/RowSpan ${rowSpan}`);
        if (cell.headers && cell.headers.length > 0 && !cell.flawWrongHeaders) {
          attrParts.push(`/Headers [${cell.headers.map((h) => `(${h})`).join(' ')}]`);
        } else if (cell.flawWrongHeaders && cell.flawWrongHeaders.length > 0) {
          attrParts.push(`/Headers [${cell.flawWrongHeaders.map((h) => `(${h})`).join(' ')}]`);
        }
        const attrs = attrParts.length > 1 ? `<< ${attrParts.join(' ')} >>` : null;
        const cellElem = this.pdf.createStructElem(tag, { attrs, id: cell.id || null });

        if (cell.flawCellOutsideRow) {
          // 09-004: cell placed directly under TBody/THead outside TR!
          this.pdf.appendChild(sectionParent, cellElem);
        } else {
          this.pdf.appendChild(trElem, cellElem);
        }

        const mcid = this.pdf.allocMcid(this.page, cellElem);
        const f = cell.isHeader ? this.boldFont : this.bodyFont;
        const txtColor = row.isHeaderRow ? [255, 255, 255] : this.textColor;
        o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
        let ty = yTop - padY - fontSize + 1.5;
        for (const ln of lines) {
          let tx = x1 + padX;
          if (cell.align === 'right') {
            tx = x1 + cellW - padX - this.fonts[f].measureText(ln, fontSize);
          } else if (cell.align === 'center') {
            tx = x1 + (cellW - this.fonts[f].measureText(ln, fontSize)) / 2;
          }
          this._emitTextOps(o, f, fontSize, tx, ty, ln, txtColor);
          ty -= lineHeight;
        }
        o.push('EMC');

        if (cell.flawTagAsTd || cell.flawOmitScope || cell.flawCellOutsideRow || cell.flawWrongHeaders || cell.trackCell) {
          flawHits.push({
            tag,
            elem: cellElem,
            objNum: cellElem.num,
            page: pageNum,
            box: [x1, yBot, x1 + cellW, yTop],
            text: cell.text,
          });
        }
      }
    }

    this.y = endY - spaceAfter;
    this.nextStream();
    return {
      elem: tableElem,
      captionElem,
      page: pageNum,
      box: [this.marginL, endY, this.marginL + tableW, startY],
      objNum: tableElem.num,
      flawHits,
    };
  }

  drawFootnote(marker, text, {
    id,
    parent = this.pdf.structRoot,
    flawTagAsP = false, // 19-001
    flawOmitId = false, // 19-003
    overrideId = null,  // 19-004 (duplicate ID)
    fontSize = 8.6,
    lineHeight = 11.8,
  }) {
    const fullText = `${marker} ${text}`;
    const lines = wrapText(this.fonts[this.bodyFont], fullText, fontSize, this.contentW - 12);
    this.ensureSpace(lines.length * lineHeight + 16);
    this.y -= 6;

    const topY = this.y + fontSize;
    const tag = flawTagAsP ? 'P' : 'Note';
    const finalId = flawTagAsP || flawOmitId ? null : (overrideId || id);
    const elem = this.pdf.createStructElem(tag, { id: finalId });
    this.pdf.appendChild(parent, elem);
    const mcid = this.pdf.allocMcid(this.page, elem);

    const o = this.ops();
    o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
    for (const ln of lines) {
      this._emitTextOps(o, this.bodyFont, fontSize, this.marginL + 6, this.y, ln, this.mutedColor);
      this.y -= lineHeight;
    }
    o.push('EMC');
    const botY = this.y + lineHeight - 3;
    this.y -= 5;
    return { elem, page: this.page.index + 1, box: [this.marginL + 6, botY, this.marginL + this.contentW, topY], objNum: elem.num };
  }

  drawFigure({
    width = this.contentW,
    height = 170,
    alt = '',
    actualText = null,
    caption = null,
    captionAsP = false,
    tag = 'Figure',
    omitAlt = false,
    parent = this.pdf.structRoot,
    attachToParent = true,
    unmarked = false,
    drawFn, // (ops, box: { x, y, w, h }) => void
  }) {
    this.ensureSpace(height + (caption ? 22 : 0) + 12);
    const x = this.marginL + (this.contentW - width) / 2;
    const yTop = this.y + 4;
    const yBot = yTop - height;
    const pageNum = this.page.index + 1;
    const o = this.ops();

    let elem = null;
    if (unmarked) {
      drawFn(o, { x, y: yBot, w: width, h: height });
    } else {
      const attrs = `<< /O /Layout /BBox [${x.toFixed(2)} ${yBot.toFixed(2)} ${(x + width).toFixed(2)} ${yTop.toFixed(2)}] >>`;
      elem = this.pdf.createStructElem(tag, {
        alt: omitAlt ? null : alt,
        actualText,
        attrs,
      });
      if (attachToParent) this.pdf.appendChild(parent, elem);
      const mcid = this.pdf.allocMcid(this.page, elem);
      o.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
      drawFn(o, { x, y: yBot, w: width, h: height });
      o.push('EMC');
    }

    this.y = yBot - 14;
    let captionElem = null;
    let captionBox = null;
    if (caption) {
      const cTag = captionAsP ? 'P' : 'Caption';
      captionElem = this.pdf.createStructElem(cTag);
      this.pdf.appendChild(captionAsP ? parent : (elem || parent), captionElem);
      const mc = this.pdf.allocMcid(this.page, captionElem);
      const cTop = this.y + 9;
      o.push(`${pdfName(cTag)} << /MCID ${mc} >> BDC`);
      this._emitTextOps(o, this.italicFont, 9, x, this.y, caption, this.mutedColor);
      o.push('EMC');
      captionBox = [x, this.y - 3, x + width, cTop];
      this.y -= 16;
    }

    this.nextStream();
    return {
      elem,
      captionElem,
      captionBox,
      page: pageNum,
      box: [x, yBot, x + width, yTop],
      objNum: elem ? elem.num : this.page.num,
    };
  }

  drawLinkLine({
    prefix = '',
    linkText,
    uri,
    contents,
    parent = this.pdf.structRoot,
    flawUntaggedLink = false, // 28-011: link annotation not nested in <Link>
    flawOmitContents = false, // 28-012: link annotation missing Contents
    fontSize = 9.8,
  }) {
    this.ensureSpace(22);
    const pageNum = this.page.index + 1;
    const pElem = this.pdf.createStructElem('P');
    this.pdf.appendChild(parent, pElem);
    const o = this.ops();
    let cx = this.marginL;
    if (prefix) {
      const mp = this.pdf.allocMcid(this.page, pElem);
      o.push(`/P << /MCID ${mp} >> BDC`);
      this._emitTextOps(o, this.bodyFont, fontSize, cx, this.y, prefix, this.textColor);
      o.push('EMC');
      cx += this.fonts[this.bodyFont].measureText(prefix, fontSize) + 3;
    }
    const linkW = this.fonts[this.bodyFont].measureText(linkText, fontSize);
    const rect = [cx - 1, this.y - 3, cx + linkW + 1, this.y + fontSize + 1];

    let linkElem = null;
    let annotNum = null;
    if (flawUntaggedLink) {
      // Link text in P, annotation unlinked from <Link> tag (28-011)
      const ml = this.pdf.allocMcid(this.page, pElem);
      o.push(`/P << /MCID ${ml} >> BDC`);
      this._emitTextOps(o, this.bodyFont, fontSize, cx, this.y, linkText, this.accent);
      o.push('EMC');
      annotNum = this.pdf.addLinkAnnotation(this.page, {
        rect,
        uri,
        contents,
        structElem: null,
        omitContents: flawOmitContents,
        attachObjr: false,
      });
    } else {
      linkElem = this.pdf.createStructElem('Link');
      this.pdf.appendChild(pElem, linkElem);
      const ml = this.pdf.allocMcid(this.page, linkElem);
      o.push(`/Link << /MCID ${ml} >> BDC`);
      this._emitTextOps(o, this.bodyFont, fontSize, cx, this.y, linkText, this.accent);
      o.push('EMC');
      annotNum = this.pdf.addLinkAnnotation(this.page, {
        rect,
        uri,
        contents,
        structElem: linkElem,
        omitContents: flawOmitContents,
        attachObjr: true,
      });
    }

    // Subtle underline as Artifact
    o.push('/Artifact BMC');
    o.push(`q ${rgb(...this.accent)} RG 0.6 w ${cx.toFixed(2)} ${(this.y - 1.8).toFixed(2)} m ${(cx + linkW).toFixed(2)} ${(this.y - 1.8).toFixed(2)} l S Q`);
    o.push('EMC');

    this.y -= 17;
    return { elem: linkElem || pElem, annotNum, page: pageNum, box: rect, objNum: annotNum };
  }

  drawTextFieldRow({
    label,
    fieldName,
    tu,
    value = '',
    fieldWidth = 240,
    parent = this.pdf.structRoot,
    flawUntaggedWidget = false, // 28-010
    flawOmitTu = false,         // 28-005
  }) {
    this.ensureSpace(26);
    const pageNum = this.page.index + 1;
    const pElem = this.pdf.createStructElem('P');
    this.pdf.appendChild(parent, pElem);
    const ml = this.pdf.allocMcid(this.page, pElem);
    const o = this.ops();
    o.push(`/P << /MCID ${ml} >> BDC`);
    this._emitTextOps(o, this.boldFont, 9.5, this.marginL, this.y, label, this.textColor);
    o.push('EMC');

    const fx = this.marginL + 175;
    const rect = [fx, this.y - 4, fx + fieldWidth, this.y + 13];
    let formElem = null;
    let annotNum = null;
    if (flawUntaggedWidget) {
      annotNum = this.pdf.addTextFieldAnnotation(this.page, {
        rect,
        name: fieldName,
        tu,
        value,
        fontAlias: this.bodyFont,
        structElem: null,
        omitTu: flawOmitTu,
        attachObjr: false,
      });
    } else {
      formElem = this.pdf.createStructElem('Form');
      this.pdf.appendChild(pElem, formElem);
      annotNum = this.pdf.addTextFieldAnnotation(this.page, {
        rect,
        name: fieldName,
        tu,
        value,
        fontAlias: this.bodyFont,
        structElem: formElem,
        omitTu: flawOmitTu,
        attachObjr: true,
      });
    }

    this.y -= 24;
    return { elem: formElem || pElem, annotNum, page: pageNum, box: rect, objNum: annotNum };
  }

  drawCheckboxRow({
    label,
    fieldName,
    tu,
    checked = false,
    parent = this.pdf.structRoot,
    flawUntaggedWidget = false,
    flawOmitTu = false,
  }) {
    this.ensureSpace(22);
    const pageNum = this.page.index + 1;
    const pElem = this.pdf.createStructElem('P');
    this.pdf.appendChild(parent, pElem);
    const rect = [this.marginL, this.y - 2, this.marginL + 12, this.y + 10];
    let formElem = null;
    let annotNum = null;
    if (flawUntaggedWidget) {
      annotNum = this.pdf.addCheckboxAnnotation(this.page, {
        rect,
        name: fieldName,
        tu,
        checked,
        structElem: null,
        omitTu: flawOmitTu,
        attachObjr: false,
      });
    } else {
      formElem = this.pdf.createStructElem('Form');
      this.pdf.appendChild(pElem, formElem);
      annotNum = this.pdf.addCheckboxAnnotation(this.page, {
        rect,
        name: fieldName,
        tu,
        checked,
        structElem: formElem,
        omitTu: flawOmitTu,
        attachObjr: true,
      });
    }

    const ml = this.pdf.allocMcid(this.page, pElem);
    const o = this.ops();
    o.push(`/P << /MCID ${ml} >> BDC`);
    this._emitTextOps(o, this.bodyFont, 9.5, this.marginL + 19, this.y, label, this.textColor);
    o.push('EMC');

    this.y -= 20;
    return { elem: formElem || pElem, annotNum, page: pageNum, box: rect, objNum: annotNum };
  }

  drawCalloutBox({ title, body, parent = this.pdf.structRoot, boldLeadIn = false }) {
    const bodyLines = wrapText(this.fonts[this.bodyFont], body, 9.5, this.contentW - 24);
    const h = (title ? 16 : 0) + bodyLines.length * 13.5 + 18;
    this.ensureSpace(h + 8);
    const topY = this.y + 6;
    const botY = topY - h;
    const o = this.ops();
    o.push('/Artifact BMC');
    o.push('q');
    o.push(`${rgb(...this.accentLight)} rg`);
    o.push(`${this.marginL.toFixed(2)} ${botY.toFixed(2)} ${this.contentW.toFixed(2)} ${h.toFixed(2)} re f`);
    o.push(`${rgb(...this.accent)} rg`);
    o.push(`${this.marginL.toFixed(2)} ${botY.toFixed(2)} 4 ${h.toFixed(2)} re f`);
    o.push('Q');
    o.push('EMC');

    const sect = this.pdf.createStructElem('Div');
    this.pdf.appendChild(parent, sect);
    let cy = topY - 15;
    if (title) {
      // If boldLeadIn is true, this is a bold line that is NOT a heading (a valid trap!)
      const tTag = boldLeadIn ? 'P' : 'H3';
      const tElem = this.pdf.createStructElem(tTag);
      this.pdf.appendChild(sect, tElem);
      const mt = this.pdf.allocMcid(this.page, tElem);
      o.push(`${pdfName(tTag)} << /MCID ${mt} >> BDC`);
      this._emitTextOps(o, this.boldFont, 9.8, this.marginL + 14, cy, title, this.accent);
      o.push('EMC');
      cy -= 15;
    }
    const bElem = this.pdf.createStructElem('P');
    this.pdf.appendChild(sect, bElem);
    const mb = this.pdf.allocMcid(this.page, bElem);
    o.push(`/P << /MCID ${mb} >> BDC`);
    for (const ln of bodyLines) {
      this._emitTextOps(o, this.bodyFont, 9.5, this.marginL + 14, cy, ln, this.textColor);
      cy -= 13.5;
    }
    o.push('EMC');
    this.y = botY - 10;
    return { elem: sect, page: this.page.index + 1, box: [this.marginL, botY, this.marginL + this.contentW, topY], objNum: sect.num };
  }
}
