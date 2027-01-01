import { fmtNum, pdfString, pdfName, writePdf } from './pdf-writer.mjs';

export const PAGE_SIZES = {
  A4: { width: 595.28, height: 841.89 },
  A4_LANDSCAPE: { width: 841.89, height: 595.28 },
  A5: { width: 419.53, height: 595.28 },
  LETTER: { width: 612, height: 792 },
  B5: { width: 498.9, height: 708.66 },
  LEAFLET: { width: 420, height: 680 },
};

export function rgbFill([r, g, b]) {
  return `${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} rg`;
}

export function rgbStroke([r, g, b]) {
  return `${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} RG`;
}

/**
 * Word-wrap text cleanly to fit maxWidth using exact TrueType glyph metrics.
 */
export function wrapText(text, maxWidth, font, size) {
  const paragraphs = String(text).split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (font.measureWidth(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Page state for emitting PDF content streams and tracking MCIDs & annotations.
 */
class PageBuilder {
  constructor(index, width, height, fonts) {
    this.index = index;
    this.width = width;
    this.height = height;
    this.fonts = fonts;
    this.ops = [];
    this.nextMcid = 0;
    this.usedGids = { F1: new Map(), F2: new Map() };
    this.annots = [];
    this.hasTabsS = false;
  }

  raw(op) {
    this.ops.push(op);
  }

  /**
   * Wrap drawing ops in an Artifact marked-content sequence.
   */
  artifact(props, drawFn) {
    if (props && Object.keys(props).length > 0) {
      const parts = [];
      for (const [k, v] of Object.entries(props)) {
        if (typeof v === 'string' && v.startsWith('/')) {
          parts.push(`/${k} ${v}`);
        } else if (typeof v === 'string') {
          parts.push(`/${k} ${pdfName(v)}`);
        } else if (Array.isArray(v)) {
          parts.push(`/${k} [${v.map(fmtNum).join(' ')}]`);
        }
      }
      this.ops.push(`/Artifact << ${parts.join(' ')} >> BDC`);
    } else {
      this.ops.push('/Artifact BMC');
    }
    drawFn();
    this.ops.push('EMC');
  }

  /**
   * Wrap drawing ops in a tagged marked-content sequence with a new MCID.
   * Returns { type: 'mcid', pageIndex, mcid }.
   */
  marked(tag, drawFn, extraProps = null) {
    const mcid = this.nextMcid++;
    const propParts = [`/MCID ${mcid}`];
    if (extraProps) {
      if (extraProps.lang) propParts.push(`/Lang ${pdfString(extraProps.lang)}`);
      if (extraProps.actualText !== undefined) {
        propParts.push(`/ActualText ${pdfString(extraProps.actualText)}`);
      }
      if (extraProps.alt !== undefined) {
        propParts.push(`/Alt ${pdfString(extraProps.alt)}`);
      }
    }
    this.ops.push(`${pdfName(tag)} << ${propParts.join(' ')} >> BDC`);
    drawFn();
    this.ops.push('EMC');
    return { type: 'mcid', pageIndex: this.index, mcid };
  }

  /**
   * Low-level text drawing (no BMC/BDC wrapper — caller wraps in marked() or artifact()).
   */
  drawText(text, x, y, { fontKey = 'F1', size = 10, color = [0.1, 0.1, 0.1] } = {}) {
    const font = this.fonts[fontKey];
    const hex = font.encodeHex(text, this.usedGids[fontKey]);
    this.ops.push(
      `q ${rgbFill(color)} BT /${fontKey} ${fmtNum(size)} Tf 1 0 0 1 ${fmtNum(x)} ${fmtNum(y)} Tm ${hex} Tj ET Q`
    );
  }

  drawRect(x, y, w, h, { fill = null, stroke = null, lineWidth = 0.75 } = {}) {
    const parts = ['q'];
    if (fill) parts.push(rgbFill(fill));
    if (stroke) parts.push(`${fmtNum(lineWidth)} w ${rgbStroke(stroke)}`);
    parts.push(`${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re`);
    if (fill && stroke) parts.push('B');
    else if (fill) parts.push('f');
    else if (stroke) parts.push('S');
    parts.push('Q');
    this.ops.push(parts.join(' '));
  }

  drawLine(x1, y1, x2, y2, { stroke = [0.3, 0.3, 0.3], lineWidth = 0.75, dash = null } = {}) {
    const parts = ['q', `${fmtNum(lineWidth)} w`, rgbStroke(stroke)];
    if (dash) parts.push(`[${dash.map(fmtNum).join(' ')}] 0 d`);
    parts.push(`${fmtNum(x1)} ${fmtNum(y1)} m ${fmtNum(x2)} ${fmtNum(y2)} l S Q`);
    this.ops.push(parts.join(' '));
  }

  drawPolygon(points, { fill = null, stroke = null, lineWidth = 0.8 } = {}) {
    if (points.length < 2) return;
    const parts = ['q'];
    if (fill) parts.push(rgbFill(fill));
    if (stroke) parts.push(`${fmtNum(lineWidth)} w ${rgbStroke(stroke)}`);
    parts.push(`${fmtNum(points[0][0])} ${fmtNum(points[0][1])} m`);
    for (let i = 1; i < points.length; i++) {
      parts.push(`${fmtNum(points[i][0])} ${fmtNum(points[i][1])} l`);
    }
    parts.push('h');
    if (fill && stroke) parts.push('B');
    else if (fill) parts.push('f');
    else if (stroke) parts.push('S');
    parts.push('Q');
    this.ops.push(parts.join(' '));
  }

  drawCircle(cx, cy, r, { fill = null, stroke = null, lineWidth = 0.8 } = {}) {
    const k = 0.55228475 * r;
    const parts = ['q'];
    if (fill) parts.push(rgbFill(fill));
    if (stroke) parts.push(`${fmtNum(lineWidth)} w ${rgbStroke(stroke)}`);
    parts.push(`${fmtNum(cx + r)} ${fmtNum(cy)} m`);
    parts.push(`${fmtNum(cx + r)} ${fmtNum(cy + k)} ${fmtNum(cx + k)} ${fmtNum(cy + r)} ${fmtNum(cx)} ${fmtNum(cy + r)} c`);
    parts.push(`${fmtNum(cx - k)} ${fmtNum(cy + r)} ${fmtNum(cx - r)} ${fmtNum(cy + k)} ${fmtNum(cx - r)} ${fmtNum(cy)} c`);
    parts.push(`${fmtNum(cx - r)} ${fmtNum(cy - k)} ${fmtNum(cx - k)} ${fmtNum(cy - r)} ${fmtNum(cx)} ${fmtNum(cy - r)} c`);
    parts.push(`${fmtNum(cx + k)} ${fmtNum(cy - r)} ${fmtNum(cx + r)} ${fmtNum(cy - k)} ${fmtNum(cx + r)} ${fmtNum(cy)} c h`);
    if (fill && stroke) parts.push('B');
    else if (fill) parts.push('f');
    else if (stroke) parts.push('S');
    parts.push('Q');
    this.ops.push(parts.join(' '));
  }

  addAnnot(annot) {
    this.annots.push(annot);
    this.hasTabsS = true;
  }

  toSpec() {
    return {
      width: this.width,
      height: this.height,
      content: this.ops.join('\n') + '\n',
      usedGids: this.usedGids,
      annots: this.annots,
      hasTabsS: this.hasTabsS,
    };
  }
}

/**
 * High-level DocumentBuilder for building accessible PDF/UA-1 test documents
 * and surgical pair variants.
 */
export class DocumentBuilder {
  constructor({
    title,
    xmpTitle,
    infoTitle,
    lang = 'en',
    author = 'Editorial Office',
    subject = '',
    producer = 'Typeset Engine 1.2',
    creator = 'Document Layout',
    dateIso = '2026-06-15T10:00:00Z',
    fonts,
    roleMap = null,
    options = {},
  }) {
    this.meta = { title, xmpTitle, infoTitle, lang, author, subject, producer, creator, dateIso };
    this.fonts = fonts;
    this.roleMap = roleMap;
    this.options = options;
    this.pages = [];
    this.root = { tag: 'Document', children: [] };
  }

  addPage(size = PAGE_SIZES.A4) {
    const p = new PageBuilder(this.pages.length, size.width, size.height, this.fonts);
    this.pages.push(p);
    return p;
  }

  /**
   * Draw wrapped text lines starting at (x, y) top-down.
   * Returns new y cursor after the block.
   */
  addTextBlock(page, text, x, y, maxWidth, {
    tag = 'P',
    fontKey = 'F1',
    size = 10,
    leading = null,
    color = [0.1, 0.1, 0.1],
    spaceAfter = 6,
    lang = null,
    alt = undefined,
    actualText = undefined,
    attrs = null,
    asArtifact = false,
    artifactProps = null,
    parent = null,
    attach = true,
    align = 'left',
  } = {}) {
    const font = this.fonts[fontKey];
    const lineH = leading ?? Math.round(size * 1.38 * 100) / 100;
    const lines = wrapText(text, maxWidth, font, size);

    const drawLines = () => {
      let cy = y;
      for (const line of lines) {
        if (line.length > 0) {
          let lx = x;
          if (align === 'right') {
            lx = x + maxWidth - font.measureWidth(line, size);
          } else if (align === 'center') {
            lx = x + (maxWidth - font.measureWidth(line, size)) / 2;
          }
          page.drawText(line, lx, cy, { fontKey, size, color });
        }
        cy -= lineH;
      }
    };

    const nextY = y - lines.length * lineH - spaceAfter;

    if (asArtifact) {
      page.artifact(artifactProps, drawLines);
      return { y: nextY, node: null, lines };
    }

    const mcidRef = page.marked(tag, drawLines);
    const node = { tag, children: [mcidRef] };
    if (lang) node.lang = lang;
    if (alt !== undefined) node.alt = alt;
    if (actualText !== undefined) node.actualText = actualText;
    if (attrs) node.attrs = attrs;
    if (attach) (parent || this.root).children.push(node);
    return { y: nextY, node, lines };
  }

  /**
   * Add a heading (H1, H2, H3, ...).
   */
  addHeading(page, text, x, y, maxWidth, {
    level = 1,
    tag = null,
    size = null,
    color = [0.08, 0.14, 0.24],
    spaceAfter = 8,
    lang = null,
    parent = null,
    attach = true,
    asArtifact = false,
  } = {}) {
    const defaultSizes = { 1: 17, 2: 13, 3: 11, 4: 10 };
    return this.addTextBlock(page, text, x, y, maxWidth, {
      tag: tag || `H${level}`,
      fontKey: 'F2',
      size: size ?? defaultSizes[level] ?? 11,
      color,
      spaceAfter,
      lang,
      parent,
      attach,
      asArtifact,
    });
  }

  /**
   * Add a bulleted or numbered list (L -> LI -> Lbl + LBody).
   * If `asParagraphs` is true (e.g., for 16-003 fail), draws the exact same pixels
   * but tags each item as P instead of L/LI/Lbl/LBody.
   */
  addList(page, items, x, y, maxWidth, {
    fontKey = 'F1',
    size = 10,
    leading = null,
    color = [0.1, 0.1, 0.1],
    marker = '•',
    numbering = 'Disc', // 'Disc', 'Decimal', 'UpperAlpha', etc.
    indent = 14,
    itemGap = 4,
    spaceAfter = 6,
    asParagraphs = false,
    parent = null,
    attach = true,
    lang = null,
  } = {}) {
    const font = this.fonts[fontKey];
    const lineH = leading ?? Math.round(size * 1.38 * 100) / 100;
    let cy = y;

    const listNode = asParagraphs
      ? null
      : {
          tag: 'L',
          attrs: { O: 'List', ListNumbering: numbering },
          children: [],
        };
    if (listNode && lang) listNode.lang = lang;

    const pNodes = [];

    for (let idx = 0; idx < items.length; idx++) {
      const rawItem = items[idx];
      const itemText = typeof rawItem === 'string' ? rawItem : rawItem.text;
      const itemLang = typeof rawItem === 'object' ? rawItem.lang : null;
      const lblText =
        typeof rawItem === 'object' && rawItem.label !== undefined
          ? rawItem.label
          : numbering === 'Decimal'
            ? `${idx + 1}.`
            : marker;

      const lines = wrapText(itemText, maxWidth - indent, font, size);

      if (asParagraphs) {
        const mcidRef = page.marked('P', () => {
          page.drawText(lblText, x, cy, { fontKey, size, color });
          let ly = cy;
          for (const line of lines) {
            page.drawText(line, x + indent, ly, { fontKey, size, color });
            ly -= lineH;
          }
        });
        const pNode = { tag: 'P', children: [mcidRef] };
        if (itemLang) pNode.lang = itemLang;
        pNodes.push(pNode);
        if (attach) (parent || this.root).children.push(pNode);
      } else {
        const lblMcid = page.marked('Lbl', () => {
          page.drawText(lblText, x, cy, { fontKey, size, color });
        });
        const bodyMcid = page.marked('LBody', () => {
          let ly = cy;
          for (const line of lines) {
            page.drawText(line, x + indent, ly, { fontKey, size, color });
            ly -= lineH;
          }
        });
        const bodyNode = { tag: 'LBody', children: [bodyMcid] };
        if (itemLang) bodyNode.lang = itemLang;
        listNode.children.push({
          tag: 'LI',
          children: [
            { tag: 'Lbl', children: [lblMcid] },
            bodyNode,
          ],
        });
      }
      cy -= lines.length * lineH + itemGap;
    }

    if (!asParagraphs && attach) {
      (parent || this.root).children.push(listNode);
    }

    return {
      y: cy - spaceAfter + itemGap,
      node: asParagraphs ? pNodes : listNode,
    };
  }

  /**
   * Add a data table with clean borders, optional header row/column shading,
   * and full control over TH vs TD tagging per cell.
   *
   * rows: array of arrays of strings or { text, isHeader, scope, bold, align, fill, lang, forceTag }
   */
  addTable(page, rows, x, y, colWidths, {
    size = 9.5,
    leading = 13,
    padX = 6,
    padY = 5,
    headerRow = true,
    headerCol = false,
    headerFill = [0.91, 0.94, 0.97],
    stripeFill = [0.97, 0.98, 0.99],
    borderColor = [0.7, 0.75, 0.8],
    textColor = [0.1, 0.1, 0.1],
    spaceAfter = 8,
    parent = null,
    attach = true,
    cellHook = null, // (r, c, defaultCell) => modifiedCell
  } = {}) {
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const tableNode = { tag: 'Table', children: [] };
    let cy = y;

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const prepared = [];
      let maxLines = 1;

      for (let c = 0; c < row.length; c++) {
        const raw = row[c];
        const base =
          typeof raw === 'string'
            ? { text: raw }
            : { ...raw };

        const isColHeader = base.isHeader ?? (headerRow && r === 0);
        const isRowHeader = base.isRowHeader ?? (headerCol && c === 0 && (!headerRow || r > 0));
        const defaultTag = isColHeader || isRowHeader ? 'TH' : 'TD';
        const defaultScope = isColHeader ? 'Column' : isRowHeader ? 'Row' : null;
        const bold = base.bold ?? (isColHeader || isRowHeader);
        const fontKey = bold ? 'F2' : 'F1';
        const lines = wrapText(base.text, colWidths[c] - padX * 2, this.fonts[fontKey], size);
        if (lines.length > maxLines) maxLines = lines.length;

        let cellInfo = {
          ...base,
          tag: base.forceTag || defaultTag,
          scope: base.forceScope !== undefined ? base.forceScope : defaultScope,
          fontKey,
          lines,
          align: base.align || 'left',
          fill:
            base.fill !== undefined
              ? base.fill
              : isColHeader || isRowHeader
                ? headerFill
                : r % 2 === 1 && headerRow
                  ? null
                  : stripeFill,
        };
        if (cellHook) cellInfo = cellHook(r, c, cellInfo) || cellInfo;
        prepared.push(cellInfo);
      }

      const rowH = maxLines * leading + padY * 2;
      const rowBottom = cy - rowH;

      // Draw row background & borders as Artifact so paths are never untagged
      page.artifact({ Type: 'Layout' }, () => {
        let cx = x;
        for (let c = 0; c < prepared.length; c++) {
          const w = colWidths[c];
          if (prepared[c].fill) {
            page.drawRect(cx, rowBottom, w, rowH, { fill: prepared[c].fill });
          }
          page.drawRect(cx, rowBottom, w, rowH, { stroke: borderColor, lineWidth: 0.6 });
          cx += w;
        }
      });

      const trNode = { tag: 'TR', children: [] };
      let cx = x;
      for (let c = 0; c < prepared.length; c++) {
        const cell = prepared[c];
        const w = colWidths[c];
        const font = this.fonts[cell.fontKey];

        const mcidRef = page.marked(cell.tag, () => {
          let ty = cy - padY - size * 0.85;
          for (const line of cell.lines) {
            let tx = cx + padX;
            if (cell.align === 'right') {
              tx = cx + w - padX - font.measureWidth(line, size);
            } else if (cell.align === 'center') {
              tx = cx + (w - font.measureWidth(line, size)) / 2;
            }
            page.drawText(line, tx, ty, { fontKey: cell.fontKey, size, color: textColor });
            ty -= leading;
          }
        });

        const cellNode = { tag: cell.tag, children: [mcidRef] };
        if (cell.tag === 'TH' && cell.scope) {
          cellNode.attrs = { O: 'Table', Scope: cell.scope };
        }
        if (cell.lang) cellNode.lang = cell.lang;
        trNode.children.push(cellNode);
        cx += w;
      }

      tableNode.children.push(trNode);
      cy = rowBottom;
    }

    if (attach) (parent || this.root).children.push(tableNode);
    return { y: cy - spaceAfter, node: tableNode, width: totalW };
  }

  /**
   * Add a Figure (vector drawing) with BBox, Alt or ActualText.
   */
  addFigure(page, bbox, drawFn, {
    alt = undefined,
    actualText = undefined,
    tag = 'Figure',
    asArtifact = false,
    artifactProps = null,
    placement = 'Block',
    parent = null,
    attach = true,
  } = {}) {
    if (asArtifact) {
      page.artifact(artifactProps, drawFn);
      return null;
    }
    const mcidRef = page.marked(tag, drawFn);
    const node = {
      tag,
      attrs: { O: 'Layout', BBox: bbox, Placement: placement },
      children: [mcidRef],
    };
    if (alt !== undefined) node.alt = alt;
    if (actualText !== undefined) node.actualText = actualText;
    if (attach) (parent || this.root).children.push(node);
    return node;
  }

  /**
   * Add a running header or footer (artifacted by default per PDF/UA-1,
   * or tagged as P when testing 18-001 or 01-001).
   */
  addRunningBand(page, { left = '', right = '', y, marginX = 50, size = 8.5, subtype = 'Header', taggedAs = null, color = [0.42, 0.45, 0.5] }) {
    const font = this.fonts.F1;
    const draw = () => {
      if (left) page.drawText(left, marginX, y, { fontKey: 'F1', size, color });
      if (right) {
        const rx = page.width - marginX - font.measureWidth(right, size);
        page.drawText(right, rx, y, { fontKey: 'F1', size, color });
      }
      const ruleY = subtype === 'Header' ? y - 6 : y + 11;
      page.drawLine(marginX, ruleY, page.width - marginX, ruleY, {
        stroke: [0.8, 0.83, 0.87],
        lineWidth: 0.5,
      });
    };

    if (taggedAs) {
      const mcidRef = page.marked(taggedAs, draw);
      const node = { tag: taggedAs, children: [mcidRef] };
      this.root.children.push(node);
      return node;
    }

    page.artifact({ Type: 'Pagination', Subtype: subtype }, draw);
    return null;
  }

  build() {
    return writePdf({
      ...this.meta,
      fonts: this.fonts,
      pages: this.pages.map((p) => p.toSpec()),
      structTree: this.root,
      roleMap: this.roleMap,
      options: this.options,
    });
  }
}
