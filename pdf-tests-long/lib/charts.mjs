// Crisp PDF vector charts and municipal icons using embedded fonts
function fmt(n) {
  return Number(n).toFixed(2).replace(/\.00$/, '');
}

export function drawBarChart({
  x,
  y,
  w,
  h,
  title,
  unit = '',
  bars, // [{ label, value, color: [r,g,b] }]
  maxValue = null,
  fontReg,
  fontBold,
}) {
  const ops = [];
  const maxVal = maxValue ?? Math.max(...bars.map((b) => b.value)) * 1.15;
  const padL = 42;
  const padR = 16;
  const padT = 28;
  const padB = 34;
  const plotX = x + padL;
  const plotY = y + padB;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Frame background
  ops.push('q');
  ops.push('0.97 0.98 0.99 rg 0.80 0.84 0.88 RG 0.6 w');
  ops.push(`${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)} re B`);

  // Chart title
  if (title) {
    ops.push('0.10 0.14 0.20 rg');
    ops.push(`BT /F2 9.5 Tf ${fmt(x + 12)} ${fmt(y + h - 18)} Td ${fontBold.encodeTextHex(title)} Tj ET`);
  }
  if (unit) {
    ops.push('0.35 0.40 0.48 rg');
    const uw = fontReg.measureWidth(unit, 7.5);
    ops.push(`BT /F1 7.5 Tf ${fmt(x + w - 12 - uw)} ${fmt(y + h - 17)} Td ${fontReg.encodeTextHex(unit)} Tj ET`);
  }

  // Horizontal grid lines (4 steps)
  const steps = 4;
  ops.push('0.86 0.89 0.92 RG 0.4 w');
  for (let i = 0; i <= steps; i++) {
    const gy = plotY + (plotH * i) / steps;
    ops.push(`${fmt(plotX)} ${fmt(gy)} m ${fmt(plotX + plotW)} ${fmt(gy)} l S`);
    const tickVal = (maxVal * i) / steps;
    const label = maxVal <= 10 && !Number.isInteger(tickVal) ? tickVal.toFixed(1) : String(Math.round(tickVal));
    const lw = fontReg.measureWidth(label, 7);
    ops.push('0.35 0.40 0.48 rg');
    ops.push(`BT /F1 7 Tf ${fmt(plotX - 5 - lw)} ${fmt(gy - 2.5)} Td ${fontReg.encodeTextHex(label)} Tj ET`);
  }

  // Axes
  ops.push('0.35 0.42 0.50 RG 0.8 w');
  ops.push(`${fmt(plotX)} ${fmt(plotY)} m ${fmt(plotX + plotW)} ${fmt(plotY)} l S`);
  ops.push(`${fmt(plotX)} ${fmt(plotY)} m ${fmt(plotX)} ${fmt(plotY + plotH)} l S`);

  // Bars
  const slotW = plotW / bars.length;
  const barW = Math.min(34, slotW * 0.58);
  bars.forEach((bar, i) => {
    const bx = plotX + i * slotW + (slotW - barW) / 2;
    const bh = Math.max(2, (bar.value / maxVal) * plotH);
    const [r, g, b] = bar.color || [0.14, 0.36, 0.58];
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg`);
    ops.push(`${fmt(bx)} ${fmt(plotY)} ${fmt(barW)} ${fmt(bh)} re f`);

    // Value label above bar
    const valStr = String(bar.value);
    const vw = fontBold.measureWidth(valStr, 7.5);
    ops.push('0.12 0.16 0.22 rg');
    ops.push(`BT /F2 7.5 Tf ${fmt(bx + (barW - vw) / 2)} ${fmt(plotY + bh + 3)} Td ${fontBold.encodeTextHex(valStr)} Tj ET`);

    // X label
    const xw = fontReg.measureWidth(bar.label, 7.5);
    ops.push('0.20 0.25 0.32 rg');
    ops.push(`BT /F1 7.5 Tf ${fmt(bx + (barW - xw) / 2)} ${fmt(plotY - 12)} Td ${fontReg.encodeTextHex(bar.label)} Tj ET`);
  });

  ops.push('Q');
  return ops.join('\n');
}

export function drawLineChart({
  x,
  y,
  w,
  h,
  title,
  unit = '',
  labels,
  series, // [{ name, values: number[], color: [r,g,b] }]
  minValue = 0,
  maxValue = null,
  fontReg,
  fontBold,
}) {
  const ops = [];
  const allVals = series.flatMap((s) => s.values);
  const maxVal = maxValue ?? Math.max(...allVals) * 1.15;
  const padL = 42;
  const padR = 16;
  const padT = 44;
  const padB = 34;
  const plotX = x + padL;
  const plotY = y + padB;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ops.push('q');
  ops.push('0.98 0.98 0.99 rg 0.80 0.84 0.88 RG 0.6 w');
  ops.push(`${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)} re B`);

  if (title) {
    ops.push('0.10 0.14 0.20 rg');
    ops.push(`BT /F2 9.5 Tf ${fmt(x + 12)} ${fmt(y + h - 18)} Td ${fontBold.encodeTextHex(title)} Tj ET`);
  }
  if (unit) {
    ops.push('0.35 0.40 0.48 rg');
    const uw = fontReg.measureWidth(unit, 7.5);
    ops.push(`BT /F1 7.5 Tf ${fmt(x + w - 12 - uw)} ${fmt(y + h - 17)} Td ${fontReg.encodeTextHex(unit)} Tj ET`);
  }

  // Legend
  let legX = x + 12;
  const legY = y + h - 29;
  for (const s of series) {
    const [r, g, b] = s.color;
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg`);
    ops.push(`${fmt(legX)} ${fmt(legY)} 10 3.5 re f`);
    ops.push('0.20 0.25 0.32 rg');
    ops.push(`BT /F1 7 Tf ${fmt(legX + 13)} ${fmt(legY - 0.5)} Td ${fontReg.encodeTextHex(s.name)} Tj ET`);
    legX += 18 + fontReg.measureWidth(s.name, 7) + 10;
  }

  // Grid
  const steps = 4;
  ops.push('0.86 0.89 0.92 RG 0.4 w');
  for (let i = 0; i <= steps; i++) {
    const gy = plotY + (plotH * i) / steps;
    ops.push(`${fmt(plotX)} ${fmt(gy)} m ${fmt(plotX + plotW)} ${fmt(gy)} l S`);
    const tickVal = Math.round(minValue + ((maxVal - minValue) * i) / steps);
    const lbl = String(tickVal);
    const lw = fontReg.measureWidth(lbl, 7);
    ops.push('0.35 0.40 0.48 rg');
    ops.push(`BT /F1 7 Tf ${fmt(plotX - 5 - lw)} ${fmt(gy - 2.5)} Td ${fontReg.encodeTextHex(lbl)} Tj ET`);
  }

  // Axes
  ops.push('0.35 0.42 0.50 RG 0.8 w');
  ops.push(`${fmt(plotX)} ${fmt(plotY)} m ${fmt(plotX + plotW)} ${fmt(plotY)} l S`);
  ops.push(`${fmt(plotX)} ${fmt(plotY)} m ${fmt(plotX)} ${fmt(plotY + plotH)} l S`);

  // X labels
  const n = labels.length;
  for (let i = 0; i < n; i++) {
    const px = plotX + (n > 1 ? (plotW * i) / (n - 1) : plotW / 2);
    const lw = fontReg.measureWidth(labels[i], 7.5);
    ops.push('0.20 0.25 0.32 rg');
    ops.push(`BT /F1 7.5 Tf ${fmt(px - lw / 2)} ${fmt(plotY - 12)} Td ${fontReg.encodeTextHex(labels[i])} Tj ET`);
  }

  // Series lines & markers
  for (const s of series) {
    const [r, g, b] = s.color;
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} RG 1.6 w`);
    s.values.forEach((v, i) => {
      const px = plotX + (n > 1 ? (plotW * i) / (n - 1) : plotW / 2);
      const py = plotY + ((v - minValue) / (maxVal - minValue)) * plotH;
      ops.push(`${fmt(px)} ${fmt(py)} ${i === 0 ? 'm' : 'l'}`);
    });
    ops.push('S');
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg`);
    s.values.forEach((v, i) => {
      const px = plotX + (n > 1 ? (plotW * i) / (n - 1) : plotW / 2);
      const py = plotY + ((v - minValue) / (maxVal - minValue)) * plotH;
      ops.push(`${fmt(px - 2.3)} ${fmt(py - 2.3)} 4.6 4.6 re f`);
    });
  }

  ops.push('Q');
  return ops.join('\n');
}

export function drawHorizontalStackedBar({
  x,
  y,
  w,
  h,
  title,
  segments, // [{ label, value, color: [r,g,b] }]
  fontReg,
  fontBold,
}) {
  const ops = [];
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  ops.push('q');
  ops.push('0.98 0.98 0.99 rg 0.80 0.84 0.88 RG 0.6 w');
  ops.push(`${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)} re B`);

  if (title) {
    ops.push('0.10 0.14 0.20 rg');
    ops.push(`BT /F2 9.5 Tf ${fmt(x + 12)} ${fmt(y + h - 18)} Td ${fontBold.encodeTextHex(title)} Tj ET`);
  }

  const barX = x + 12;
  const barY = y + h - 46;
  const barW = w - 24;
  const barH = 20;
  let curX = barX;

  for (const seg of segments) {
    const sw = (seg.value / total) * barW;
    const [r, g, b] = seg.color;
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg`);
    ops.push(`${fmt(curX)} ${fmt(barY)} ${fmt(sw)} ${fmt(barH)} re f`);
    curX += sw;
  }

  // Legend below bar
  let lx = x + 12;
  let ly = barY - 16;
  for (const seg of segments) {
    const pct = Math.round((seg.value / total) * 100);
    const txt = `${seg.label} (${pct}%)`;
    const tw = fontReg.measureWidth(txt, 7.5);
    if (lx + 14 + tw > x + w - 12) {
      lx = x + 12;
      ly -= 12;
    }
    const [r, g, b] = seg.color;
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg`);
    ops.push(`${fmt(lx)} ${fmt(ly)} 8 8 re f`);
    ops.push('0.18 0.22 0.28 rg');
    ops.push(`BT /F1 7.5 Tf ${fmt(lx + 11)} ${fmt(ly + 1)} Td ${fontReg.encodeTextHex(txt)} Tj ET`);
    lx += 11 + tw + 12;
  }

  ops.push('Q');
  return ops.join('\n');
}

export function drawMunicipalCrest({ x, y, size = 34, accent = [0.11, 0.31, 0.52] }) {
  // Shield with stylised bridge & river wave (invented Stadt Talbruck coat of arms)
  const ops = [];
  const [r, g, b] = accent;
  const w = size * 0.85;
  const h = size;
  ops.push('q');
  // Shield outline
  ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg 0.08 0.14 0.22 RG 0.9 w`);
  ops.push(`${fmt(x)} ${fmt(y + h)} m`);
  ops.push(`${fmt(x + w)} ${fmt(y + h)} l`);
  ops.push(`${fmt(x + w)} ${fmt(y + h * 0.38)} l`);
  ops.push(`${fmt(x + w * 0.5)} ${fmt(y)} l`);
  ops.push(`${fmt(x)} ${fmt(y + h * 0.38)} l h B`);

  // White bridge arch bar
  ops.push('1 1 1 rg');
  ops.push(`${fmt(x + w * 0.14)} ${fmt(y + h * 0.54)} ${fmt(w * 0.72)} ${fmt(h * 0.11)} re f`);
  ops.push(`${fmt(x + w * 0.20)} ${fmt(y + h * 0.38)} ${fmt(w * 0.12)} ${fmt(h * 0.18)} re f`);
  ops.push(`${fmt(x + w * 0.68)} ${fmt(y + h * 0.38)} ${fmt(w * 0.12)} ${fmt(h * 0.18)} re f`);
  // Gold diamond above bridge
  ops.push('0.92 0.74 0.20 rg');
  ops.push(`${fmt(x + w * 0.5)} ${fmt(y + h * 0.88)} m`);
  ops.push(`${fmt(x + w * 0.64)} ${fmt(y + h * 0.76)} l`);
  ops.push(`${fmt(x + w * 0.5)} ${fmt(y + h * 0.67)} l`);
  ops.push(`${fmt(x + w * 0.36)} ${fmt(y + h * 0.76)} l h f`);
  ops.push('Q');
  return ops.join('\n');
}

export function drawIcon({ type, x, y, size = 18, color = [0.14, 0.36, 0.58] }) {
  const ops = [];
  const [r, g, b] = color;
  ops.push('q');
  ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg ${fmt(r)} ${fmt(g)} ${fmt(b)} RG 1 w`);
  if (type === 'calendar') {
    ops.push(`${fmt(x)} ${fmt(y)} ${fmt(size)} ${fmt(size * 0.85)} re S`);
    ops.push(`${fmt(x)} ${fmt(y + size * 0.62)} ${fmt(size)} ${fmt(size * 0.23)} re f`);
    ops.push(`${fmt(x + size * 0.22)} ${fmt(y + size * 0.18)} ${fmt(size * 0.18)} ${fmt(size * 0.18)} re f`);
    ops.push(`${fmt(x + size * 0.58)} ${fmt(y + size * 0.18)} ${fmt(size * 0.18)} ${fmt(size * 0.18)} re f`);
  } else if (type === 'building') {
    ops.push(`${fmt(x + size * 0.12)} ${fmt(y)} ${fmt(size * 0.76)} ${fmt(size * 0.72)} re S`);
    ops.push(`${fmt(x)} ${fmt(y + size * 0.72)} m ${fmt(x + size * 0.5)} ${fmt(y + size)} l ${fmt(x + size)} ${fmt(y + size * 0.72)} l h f`);
    ops.push(`${fmt(x + size * 0.42)} ${fmt(y)} ${fmt(size * 0.16)} ${fmt(size * 0.30)} re f`);
  } else if (type === 'recycle') {
    ops.push(`${fmt(x + size * 0.18)} ${fmt(y)} ${fmt(size * 0.64)} ${fmt(size * 0.72)} re S`);
    ops.push(`${fmt(x + size * 0.10)} ${fmt(y + size * 0.74)} ${fmt(size * 0.80)} ${fmt(size * 0.14)} re f`);
    ops.push(`${fmt(x + size * 0.38)} ${fmt(y + size * 0.88)} ${fmt(size * 0.24)} ${fmt(size * 0.10)} re f`);
  } else {
    // info circle/square badge
    ops.push(`${fmt(x)} ${fmt(y)} ${fmt(size)} ${fmt(size)} re f`);
    ops.push('1 1 1 rg');
    ops.push(`${fmt(x + size * 0.44)} ${fmt(y + size * 0.18)} ${fmt(size * 0.12)} ${fmt(size * 0.42)} re f`);
    ops.push(`${fmt(x + size * 0.44)} ${fmt(y + size * 0.70)} ${fmt(size * 0.12)} ${fmt(size * 0.12)} re f`);
  }
  ops.push('Q');
  return ops.join('\n');
}
