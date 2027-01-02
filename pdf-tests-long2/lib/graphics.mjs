import { rgbFill, rgbStroke } from './layout.mjs';
import { fmtNum } from './pdf-writer.mjs';

/**
 * Draw a crisp data-driven vertical bar chart inside a <Figure>.
 */
export function drawBarChart(ops, x, yBottom, w, h, helpers, spec) {
  const { title, unit, items, maxVal, barColor = '#1B365D', gridColor = '#E2E8F0', accentColor = '#C27D1A' } = spec;
  // Background card
  ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
  ops.push(`0.7 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);

  // Title
  helpers.emitText('sansBold', 10, x + 12, yBottom + h - 18, title, '#0F172A');
  if (unit) {
    helpers.emitText('sans', 8, x + 12, yBottom + h - 30, unit, '#475569');
  }

  const plotL = x + 42;
  const plotR = x + w - 16;
  const plotB = yBottom + 32;
  const plotT = yBottom + h - 42;
  const plotW = plotR - plotL;
  const plotH = plotT - plotB;

  // Gridlines & Y labels
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const val = (maxVal * i) / steps;
    const gy = plotB + (plotH * i) / steps;
    ops.push(`0.5 w ${rgbStroke(gridColor)} ${fmtNum(plotL)} ${fmtNum(gy)} m ${fmtNum(plotR)} ${fmtNum(gy)} l S`);
    const lbl = Number.isInteger(val) ? String(val) : val.toFixed(1);
    const lw = helpers.measureText('sans', lbl, 7.5);
    helpers.emitText('sans', 7.5, plotL - lw - 5, gy - 2.5, lbl, '#475569');
  }

  // Baseline axis
  ops.push(`0.9 w ${rgbStroke('#475569')} ${fmtNum(plotL)} ${fmtNum(plotB)} m ${fmtNum(plotR)} ${fmtNum(plotB)} l S`);

  // Bars
  const slotW = plotW / items.length;
  const barW = Math.min(38, slotW * 0.56);
  items.forEach((item, idx) => {
    const bh = (item.value / maxVal) * plotH;
    const bx = plotL + idx * slotW + (slotW - barW) / 2;
    const fill = item.color || (item.highlight ? accentColor : barColor);
    ops.push(`${rgbFill(fill)} ${fmtNum(bx)} ${fmtNum(plotB)} ${fmtNum(barW)} ${fmtNum(bh)} re f`);

    // Value label above bar
    const valStr = item.valueLabel ?? String(item.value);
    const vw = helpers.measureText('sansBold', valStr, 7.8);
    helpers.emitText('sansBold', 7.8, bx + (barW - vw) / 2, plotB + bh + 4, valStr, '#0F172A');

    // Category label below axis
    const cw = helpers.measureText('sans', item.label, 7.8);
    helpers.emitText('sans', 7.8, bx + (barW - cw) / 2, plotB - 13, item.label, '#334155');
  });
}

/**
 * Draw a horizontal bar chart (for variety across documents).
 */
export function drawHorizontalBarChart(ops, x, yBottom, w, h, helpers, spec) {
  const { title, unit, items, maxVal, barColor = '#0E6B74' } = spec;
  ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
  ops.push(`0.7 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
  helpers.emitText('sansBold', 10, x + 12, yBottom + h - 18, title, '#0F172A');
  if (unit) helpers.emitText('sans', 8, x + 12, yBottom + h - 30, unit, '#475569');

  const labelW = 120;
  const plotL = x + labelW;
  const plotR = x + w - 44;
  const plotW = plotR - plotL;
  const topY = yBottom + h - 46;
  const rowStep = (topY - (yBottom + 14)) / items.length;
  const barH = Math.min(16, rowStep * 0.62);

  items.forEach((item, idx) => {
    const cy = topY - idx * rowStep - rowStep / 2;
    const bw = (item.value / maxVal) * plotW;
    helpers.emitText('sans', 8.2, x + 12, cy - 3, item.label, '#1E293B');
    ops.push(`${rgbFill('#E2E8F0')} ${fmtNum(plotL)} ${fmtNum(cy - barH / 2)} ${fmtNum(plotW)} ${fmtNum(barH)} re f`);
    ops.push(`${rgbFill(item.color || barColor)} ${fmtNum(plotL)} ${fmtNum(cy - barH / 2)} ${fmtNum(bw)} ${fmtNum(barH)} re f`);
    const vStr = item.valueLabel ?? String(item.value);
    helpers.emitText('sansBold', 8, plotL + bw + 5, cy - 3, vStr, '#0F172A');
  });
}

/**
 * Draw a simple vector line chart with data points.
 */
export function drawLineChart(ops, x, yBottom, w, h, helpers, spec) {
  const { title, unit, labels, series, minVal = 0, maxVal } = spec;
  ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
  ops.push(`0.7 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
  helpers.emitText('sansBold', 10, x + 12, yBottom + h - 18, title, '#0F172A');
  if (unit) helpers.emitText('sans', 8, x + 12, yBottom + h - 30, unit, '#475569');

  const plotL = x + 42;
  const plotR = x + w - 18;
  const plotB = yBottom + 34;
  const plotT = yBottom + h - 42;
  const plotW = plotR - plotL;
  const plotH = plotT - plotB;

  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const val = minVal + ((maxVal - minVal) * i) / steps;
    const gy = plotB + (plotH * i) / steps;
    ops.push(`0.5 w ${rgbStroke('#E2E8F0')} ${fmtNum(plotL)} ${fmtNum(gy)} m ${fmtNum(plotR)} ${fmtNum(gy)} l S`);
    const lbl = Number.isInteger(val) ? String(val) : val.toFixed(1);
    const lw = helpers.measureText('sans', lbl, 7.5);
    helpers.emitText('sans', 7.5, plotL - lw - 5, gy - 2.5, lbl, '#475569');
  }
  ops.push(`0.9 w ${rgbStroke('#475569')} ${fmtNum(plotL)} ${fmtNum(plotB)} m ${fmtNum(plotR)} ${fmtNum(plotB)} l S`);

  const xStep = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
  labels.forEach((lbl, idx) => {
    const px = plotL + idx * xStep;
    const lw = helpers.measureText('sans', lbl, 7.5);
    helpers.emitText('sans', 7.5, px - lw / 2, plotB - 13, lbl, '#334155');
  });

  // Series lines + dots + legend
  let legX = plotL;
  for (const s of series) {
    ops.push(`1.6 w ${rgbStroke(s.color)}`);
    s.values.forEach((v, idx) => {
      const px = plotL + idx * xStep;
      const py = plotB + ((v - minVal) / (maxVal - minVal)) * plotH;
      ops.push(idx === 0 ? `${fmtNum(px)} ${fmtNum(py)} m` : `${fmtNum(px)} ${fmtNum(py)} l`);
    });
    ops.push('S');
    s.values.forEach((v, idx) => {
      const px = plotL + idx * xStep;
      const py = plotB + ((v - minVal) / (maxVal - minVal)) * plotH;
      ops.push(`${rgbFill(s.color)} ${fmtNum(px - 2.5)} ${fmtNum(py - 2.5)} 5 5 re f`);
    });
    // Legend swatch
    ops.push(`${rgbFill(s.color)} ${fmtNum(legX)} ${fmtNum(yBottom + 8)} 10 6 re f`);
    helpers.emitText('sans', 7.5, legX + 14, yBottom + 8, s.name, '#334155');
    legX += helpers.measureText('sans', s.name, 7.5) + 28;
  }
}

/**
 * Draw a clean running header/footer helper used by documents (supports 18-001 and 18-002 flaws).
 */
export function renderStandardHeaderFooter(doc, page, totalPages, spec) {
  const { leftTitle, rightLabel, footerLeft, pageWord = 'Page', ofWord = 'of', accentColor = '#1B365D', flaw18001Key, flaw18002Key } = spec;
  const xL = doc.margins.left;
  const xR = doc.pageWidth - doc.margins.right;
  const headerY = doc.pageHeight - 36;
  const footerY = 30;
  const pageText = `${pageWord} ${page.number} ${ofWord} ${totalPages}`;
  const pw = doc.fonts.sans.measureText(pageText, 8);
  const rw = rightLabel ? doc.fonts.sans.measureText(rightLabel, 8) : 0;

  // Header on pages > 1
  if (page.number > 1) {
    const isFlaw18001 = flaw18001Key && page.number === 2 && doc.hasFlaw(flaw18001Key);
    const isFlaw18002 = flaw18002Key && page.number === 2 && doc.hasFlaw(flaw18002Key);
    if (isFlaw18001) {
      // Flaw 18-001: Running header tagged as <P> real content instead of pagination artifact
      const pElem = doc.createStructElem('P', doc.docStruct);
      const mcid = doc.allocMcid(pElem, page);
      page.headerOps.push(`/P << /MCID ${mcid} >> BDC`);
      doc.emitTextOps(page.headerOps, 'sansBold', 8, xL, headerY, leftTitle, accentColor);
      if (rightLabel) doc.emitTextOps(page.headerOps, 'sans', 8, xR - rw, headerY, rightLabel, '#475569');
      page.headerOps.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(xL)} ${fmtNum(headerY - 5)} m ${fmtNum(xR)} ${fmtNum(headerY - 5)} l S Q`);
      page.headerOps.push('EMC');
      doc.recordMistake(flaw18001Key, {
        page: page.number,
        box: [xL, headerY - 6, xR, headerY + 10],
        object: pElem.id,
      });
    } else if (isFlaw18002) {
      // Flaw 18-002: Header marked as Pagination Artifact without /Subtype /Header
      doc.drawArtifact((ops) => {
        doc.emitTextOps(ops, 'sansBold', 8, xL, headerY, leftTitle, accentColor);
        if (rightLabel) doc.emitTextOps(ops, 'sans', 8, xR - rw, headerY, rightLabel, '#475569');
        ops.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(xL)} ${fmtNum(headerY - 5)} m ${fmtNum(xR)} ${fmtNum(headerY - 5)} l S Q`);
      }, 'PaginationOnly', 'header', page);
      doc.recordMistake(flaw18002Key, {
        page: page.number,
        box: [xL, headerY - 6, xR, headerY + 10],
        object: page.objId,
      });
    } else {
      doc.drawArtifact((ops) => {
        doc.emitTextOps(ops, 'sansBold', 8, xL, headerY, leftTitle, accentColor);
        if (rightLabel) doc.emitTextOps(ops, 'sans', 8, xR - rw, headerY, rightLabel, '#475569');
        ops.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(xL)} ${fmtNum(headerY - 5)} m ${fmtNum(xR)} ${fmtNum(headerY - 5)} l S Q`);
      }, 'Header', 'header', page);
    }
  }

  // Footer on all pages
  doc.drawArtifact((ops) => {
    ops.push(`q 0.5 w ${rgbStroke('#CBD5E1')} ${fmtNum(xL)} ${fmtNum(footerY + 11)} m ${fmtNum(xR)} ${fmtNum(footerY + 11)} l S Q`);
    if (footerLeft) doc.emitTextOps(ops, 'sans', 8, xL, footerY, footerLeft, '#475569');
    doc.emitTextOps(ops, 'sans', 8, xR - pw, footerY, pageText, '#475569');
  }, 'Footer', 'header', page);
}
