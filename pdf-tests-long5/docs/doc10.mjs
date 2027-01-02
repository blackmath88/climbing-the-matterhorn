import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC10_META = {
  documentId: 'doc10',
  language: 'de-CH',
  correctFile: 'y2h6q9f3.pdf',
  flawedFile: 'e8c1w5k9.pdf',
};

export function buildDoc10(isFlawed) {
  const title = 'Holzheizungen im Vergleich — Energieberatung Oberfeld';
  // Mistake 1 (02-004): Standard structure type /P is remapped in /RoleMap in flawed version!
  const roleMap = isFlawed
    ? { BerichtTitel: 'H1', P: 'Span' }
    : { BerichtTitel: 'H1' };

  const pdf = new PdfDocument({
    title,
    description: 'Technischer und wirtschaftlicher Vergleich von Holzheizsystemen (Pellets, Hackschnitzel, Stückholz, Hybrid) für Einfamilienhäuser durch die Energieberatung Oberfeld.',
    creator: 'Energieberatung Oberfeld',
    lang: 'de-CH',
    seed: isFlawed ? 'doc10-v-b' : 'doc10-v-a',
    multiStreamPages: true,
    parentTreeKids: true,
    roleMap,
    createDate: '2026-11-18T13:20:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [176, 74, 24],
    accentLight: [250, 240, 232],
    textColor: [34, 38, 36],
    headerText: 'Energieberatung Oberfeld · Holzheizungen im Vergleich',
    footerLeft: 'Energieberatung Oberfeld · Mühlenplatz 4 · 8342 Oberfeld',
    pageWord: 'Seite',
    splitTextPieces: true,
    multiStreamPages: true,
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '02-004',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.structTreeRootNum,
      where: 'StructTreeRoot RoleMap dictionary (/P remapped to /Span)',
      why: 'The standard PDF structure type /P is remapped in the RoleMap dictionary, which violates Matterhorn condition 02-004.',
      repair: 'Remove the /P entry from the /RoleMap dictionary so standard structure types are not remapped.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Nested Form XObject for decorative flame/leaf emblem
  const flameInner = pdf.addFormXObject('FlameInner', {
    bbox: [0, 0, 28, 28],
    ops: [
      'q',
      `${rgb(176, 74, 24)} rg`,
      '14 25 m 6 12 l 14 4 l 22 12 l h f',
      '0.98 0.88 0.65 rg',
      '14 19 m 10 12 l 14 7 l 18 12 l h f',
      'Q',
    ],
  });
  pdf.addFormXObject('HeatBadge', {
    bbox: [0, 0, 36, 36],
    extraXObjects: new Map([['FlameInner', flameInner]]),
    ops: [
      'q',
      '0.98 0.95 0.92 rg 0 0 36 36 re f',
      '0.69 0.29 0.09 RG 0.8 w 0.5 0.5 35 35 re S',
      '1 0 0 1 4 4 cm /FlameInner Do',
      'Q',
    ],
  });

  // PAGE 1: Cover Banner & Overview
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Holzheizungen im Vergleich',
    subtitle: 'Pellets, Hackschnitzel, Stückholz und Hybridanlagen für 15-kW-Wohngebäude',
    metaLine: 'Fachbericht 2026/2027 · Energieberatung Oberfeld · Mühlenplatz 4, 8342 Oberfeld',
    titleTag: 'BerichtTitel',
    bandColor: [44, 52, 48],
    height: 92,
  });
  L.ops().push('/Artifact BMC', 'q', '1 0 0 1 498 754 cm', '/HeatBadge Do', 'Q', 'EMC');

  L.drawHeading('1. Ausgangslage und Referenzgebäude', { level: 2, underline: true });
  L.drawParagraph(
    'Dieser Vergleich richtet sich an Eigentümerinnen und Eigentümer älterer Einfamilien- und Zweifamilienhäuser, die eine Öl- oder Gasheizung durch ein erneuerbares Holzheizsystem ersetzen möchten. Sämtliche Berechnungen beziehen sich auf ein saniertes Referenzgebäude mit 15 kW Heizlast und einem Jahreswärmebedarf von 24\u2019000 kWh.'
  );
  L.drawParagraph(
    'Die Preise für Brennstoffe, Investitionen, Kaminumbauten und Wartung basieren auf regionalen Richtwerten aus dem Herbst 2026. In der europäischen Normung wird der feinstaubarme Kesselbetrieb unter dem Fachbegriff Ecodesign Standard geführt, der für alle neu installierten Anlagen verbindlich ist.',
    { inlineForeign: { phrase: 'Ecodesign Standard', lang: 'en-GB' } }
  );

  // PAGE 2: Multi-System Comparison Table with Merged Headers (15-005 flaw: ambiguous cell header!)
  L.newPage();
  L.drawHeading('2. Systemvergleich nach Kosten, Wirkungsgrad und Platzbedarf', { level: 2, underline: true });
  L.drawParagraph(
    'Tabelle 1 fasst die vier gängigsten Holzheizsysteme zusammen. Alle drei Diagramme auf den Seiten 3 bis 5 visualisieren exakt diese Kennzahlen.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 2 (15-005): Ambiguous cell header in complex merged-cell table (wrong /Headers IDs on a data cell)
  const compTable = L.drawTable({
    caption: 'Tabelle 1: Kennzahlenvergleich für ein Referenzgebäude (15 kW, 24\u2019000 kWh/Jahr).',
    colWidths: [120, 76, 76, 72, 72, 71],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Heizsystem', isHeader: true, scope: 'Column', rowSpan: 2, id: 'w-sys' },
          { text: 'Kosten (CHF)', isHeader: true, scope: 'Column', colSpan: 2, id: 'w-cost', align: 'center' },
          { text: 'Technik & Umwelt', isHeader: true, scope: 'Column', colSpan: 2, id: 'w-tech', align: 'center' },
          { text: 'Lagerraum', isHeader: true, scope: 'Column', rowSpan: 2, id: 'w-lag', align: 'right' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Investition', isHeader: true, scope: 'Column', id: 'w-inv', align: 'right' },
          { text: 'Jahr gesamt', isHeader: true, scope: 'Column', id: 'w-yr', align: 'right' },
          { text: 'Wirkung', isHeader: true, scope: 'Column', id: 'w-eff', align: 'right' },
          { text: 'CO2 g/kWh', isHeader: true, scope: 'Column', id: 'w-co2', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Pelletheizung', isHeader: true, scope: 'Row', id: 'r-pel' },
          { text: '38\u2019500', align: 'right', headers: ['w-cost', 'w-inv', 'r-pel'] },
          { text: '3\u2019420', align: 'right', headers: ['w-cost', 'w-yr', 'r-pel'] },
          { text: '92 %', align: 'right', headers: ['w-tech', 'w-eff', 'r-pel'] },
          { text: '26', align: 'right', headers: ['w-tech', 'w-co2', 'r-pel'] },
          { text: '6.5 m²', align: 'right', headers: ['w-lag', 'r-pel'] },
        ],
      },
      {
        cells: [
          { text: 'Hackschnitzel', isHeader: true, scope: 'Row', id: 'r-hac' },
          { text: '46\u2019000', align: 'right', headers: ['w-cost', 'w-inv', 'r-hac'] },
          { text: '2\u2019980', align: 'right', headers: ['w-cost', 'w-yr', 'r-hac'] },
          { text: '89 %', align: 'right', headers: ['w-tech', 'w-eff', 'r-hac'], flawWrongHeaders: isFlawed ? ['w-co2', 'r-pel'] : null },
          { text: '21', align: 'right', headers: ['w-tech', 'w-co2', 'r-hac'] },
          { text: '14.0 m²', align: 'right', headers: ['w-lag', 'r-hac'] },
        ],
      },
      {
        cells: [
          { text: 'Stückholzkessel', isHeader: true, scope: 'Row', id: 'r-stu' },
          { text: '34\u2019000', align: 'right', headers: ['w-cost', 'w-inv', 'r-stu'] },
          { text: '2\u2019740', align: 'right', headers: ['w-cost', 'w-yr', 'r-stu'] },
          { text: '88 %', align: 'right', headers: ['w-tech', 'w-eff', 'r-stu'] },
          { text: '19', align: 'right', headers: ['w-tech', 'w-co2', 'r-stu'] },
          { text: '11.5 m²', align: 'right', headers: ['w-lag', 'r-stu'] },
        ],
      },
      {
        cells: [
          { text: 'Hybrid (Holz + Solar)', isHeader: true, scope: 'Row', id: 'r-hyb' },
          { text: '49\u2019500', align: 'right', headers: ['w-cost', 'w-inv', 'r-hyb'] },
          { text: '3\u2019690', align: 'right', headers: ['w-cost', 'w-yr', 'r-hyb'] },
          { text: '94 %', align: 'right', headers: ['w-tech', 'w-eff', 'r-hyb'] },
          { text: '14', align: 'right', headers: ['w-tech', 'w-co2', 'r-hyb'] },
          { text: '5.5 m²', align: 'right', headers: ['w-lag', 'r-hyb'] },
        ],
      },
    ],
  });
  if (isFlawed && compTable.flawHits.length > 0) {
    const hit = compTable.flawHits[0];
    mistakes.push({
      condition: '15-005',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Table 1 data cell "89 %" (Hackschnitzel / Wirkung)',
      why: 'The Headers attribute on cell "89 %" references wrong header IDs ("w-co2" and "r-pel") instead of ("w-tech", "w-eff", "r-hac").',
      repair: 'Update the /Headers array of cell "89 %" to [(w-tech) (w-eff) (r-hac)].',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawDecorationBar({ height: 0.7, width: 130, color: [150, 140, 132], spaceBefore: 16, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Jährliche Gesamtkosten inkl. Abschreibung über 20 Jahre, Brennstoff, Kaminfeger und Jahresservice, vor Abzug kantonaler Förderbeiträge.',
    { id: 'fn-oberfeld-1' }
  );

  // PAGE 3: Chart 1 — Annual Heating Costs Bar Chart (exact agreement with Table 1)
  L.newPage();
  L.drawHeading('3. Vergleich der jährlichen Gesamtkosten', { level: 2, underline: true });
  L.drawParagraph(
    'Die jährlichen Vollkosten reichen von CHF 2\u2019740 beim Stückholzkessel bis zu CHF 3\u2019690 bei der kombinierten Hybridanlage mit Solarthermie. Bei hohem Eigenleistungsanteil (eigene Waldbewirtschaftung) bleibt Stückholz am günstigsten, erfordert jedoch manuelles Nachlegen.'
  );

  L.drawFigure({
    width: 460,
    height: 175,
    alt: 'Balkendiagramm der jährlichen Gesamtkosten gemäss Tabelle 1: Pelletheizung CHF 3\u2019420, Hackschnitzel CHF 2\u2019980, Stückholzkessel CHF 2\u2019740, Hybrid Holz plus Solar CHF 3\u2019690.',
    caption: 'Abbildung 1: Jährliche Gesamtkosten (CHF/Jahr) für 24\u2019000 kWh Wärmebedarf.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.98 0.96 0.95 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.82 0.75 0.70 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      const baseY = y + 32;
      const plotH = 108;
      o.push('0.35 0.32 0.30 RG 0.9 w');
      o.push(`${(x + 42).toFixed(2)} ${baseY.toFixed(2)} m ${(x + w - 20).toFixed(2)} ${baseY.toFixed(2)} l S`);
      const items = [
        { name: 'Pellets', val: 3420, txt: '3\u2019420' },
        { name: 'Hackschnitzel', val: 2980, txt: '2\u2019980' },
        { name: 'Stückholz', val: 2740, txt: '2\u2019740' },
        { name: 'Hybrid', val: 3690, txt: '3\u2019690' },
      ];
      items.forEach((it, i) => {
        const bx = x + 64 + i * 98;
        const bh = (it.val / 4200) * plotH;
        o.push(`${rgb(176, 74 + i * 12, 24 + i * 10)} rg`);
        o.push(`${bx.toFixed(2)} ${baseY.toFixed(2)} 54 ${bh.toFixed(2)} re f`);
        L._emitTextOps(o, 'F2', 8.5, bx + 10, baseY + bh + 5, it.txt, [44, 52, 48]);
        L._emitTextOps(o, 'F1', 8.0, bx - 2, baseY - 13, it.name, [44, 52, 48]);
      });
      L._emitTextOps(o, 'F2', 9.2, x + 42, y + h - 18, 'Jährliche Gesamtkosten (CHF/Jahr)', [176, 74, 24]);
      o.push('Q');
    },
  });

  // PAGE 4: Chart 2 — Efficiency & CO2 Comparison + Formula missing Alt (17-002 flaw!)
  L.newPage();
  L.drawHeading('4. Wirkungsgrad, CO2-Bilanz und Kesselformel', { level: 2, underline: true });
  L.drawParagraph(
    'Moderne Holzkessel erreichen Kesselwirkungsgrade zwischen 88 % (Stückholz) und 94 % (Hybrid). Die grauen CO2-Emissionen über den gesamten Lebenszyklus liegen zwischen 14 g/kWh (Hybrid) und 26 g/kWh (Pellets) und damit über 90 % tiefer als bei Heizöl.'
  );

  L.drawFigure({
    width: 460,
    height: 170,
    alt: 'Balkendiagramm der Kesselwirkungsgrade und CO2-Emissionen: Pellets 92 % und 26 g/kWh, Hackschnitzel 89 % und 21 g/kWh, Stückholz 88 % und 19 g/kWh, Hybrid 94 % und 14 g/kWh.',
    caption: 'Abbildung 2: Thermischer Jahreswirkungsgrad (%) und Lebenszyklus-CO2 (g/kWh) je System.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.97 0.97 0.96 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.76 0.78 0.75 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      L._emitTextOps(o, 'F2', 9.0, x + 20, y + h - 20, 'Wirkungsgrad (%) vs. Lebenszyklus-CO2 (g/kWh)', [44, 52, 48]);
      const rows = [
        { name: 'Pellets', eff: 92, co2: 26 },
        { name: 'Hackschnitzel', eff: 89, co2: 21 },
        { name: 'Stückholz', eff: 88, co2: 19 },
        { name: 'Hybrid', eff: 94, co2: 14 },
      ];
      rows.forEach((r, idx) => {
        const ry = y + h - 54 - idx * 30;
        L._emitTextOps(o, 'F2', 8.4, x + 20, ry + 5, r.name, [34, 38, 36]);
        // Efficiency bar
        const ew = (r.eff / 100) * 180;
        o.push(`${rgb(44, 112, 74)} rg`);
        o.push(`${(x + 115).toFixed(2)} ${ry.toFixed(2)} ${ew.toFixed(2)} 14 re f`);
        L._emitTextOps(o, 'F2', 8.0, x + 120 + ew, ry + 3, `${r.eff} %`, [44, 112, 74]);
        // CO2 badge bar
        const cw = (r.co2 / 30) * 65;
        o.push(`${rgb(176, 74, 24)} rg`);
        o.push(`${(x + 345).toFixed(2)} ${ry.toFixed(2)} ${cw.toFixed(2)} 14 re f`);
        L._emitTextOps(o, 'F1', 8.0, x + 350 + cw, ry + 3, `${r.co2} g`, [140, 52, 16]);
      });
      o.push('Q');
    },
  });

  // Mistake 3 (17-002): <Formula> tag missing Alt attribute!
  L.ensureSpace(28);
  const fTop = L.y + 11;
  const fPage = L.page.index + 1;
  const fElem = pdf.createStructElem('Formula', {
    alt: isFlawed ? null : 'Wirkungsgrad eta gleich Nutzwärme Q_nutz geteilt durch zugeführte Brennstoffenergie Q_zu; Beispiel Pellets: 24\u2019000 geteilt durch 26\u2019087 gleich 0.92 oder 92 Prozent',
  });
  pdf.appendChild(pdf.structRoot, fElem);
  const mF = pdf.allocMcid(L.page, fElem);
  L.ops().push(`/Formula << /MCID ${mF} >> BDC`);
  L._emitTextOps(L.ops(), 'F7', 10.2, L.marginL + 16, L.y, 'η = Q_nutz / Q_zu   (Pellets: 24\u2019000 / 26\u2019087 = 92 %)', [44, 52, 48]);
  L.ops().push('EMC');
  const fBot = L.y - 4;
  L.y -= 20;
  if (isFlawed) {
    mistakes.push({
      condition: '17-002',
      page: fPage,
      box: [L.marginL + 16, fBot, L.marginL + 420, fTop].map((n) => Math.round(n * 100) / 100),
      object: fElem.num,
      where: 'Page 4, Formula structure element "η = Q_nutz / Q_zu"',
      why: 'The Formula structure element is missing the required Alt attribute.',
      repair: 'Add a spoken-text /Alt attribute to the Formula structure element.',
      personSupplies: 'Wirkungsgrad eta gleich Nutzwärme Q_nutz geteilt durch zugeführte Brennstoffenergie Q_zu; Beispiel Pellets: 24\u2019000 geteilt durch 26\u2019087 gleich 0.92 oder 92 Prozent',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 5: Mixed H + H# heading flaw (14-007) + Chart 3 tagged as P instead of Figure (13-001)
  L.newPage();
  // Mistake 4 (14-007): Uses unnumbered <H> while the document uses numbered <H1>/<H2>/<H3>!
  const mixedH = L.drawHeading('5. Platzbedarf für Brennstofflagerung (15 kW)', {
    level: 2,
    tag: isFlawed ? 'H' : 'H2',
    underline: true,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '14-007',
      page: mixedH.page,
      box: mixedH.box.map((n) => Math.round(n * 100) / 100),
      object: mixedH.objNum,
      where: 'Page 5, heading "5. Platzbedarf für Brennstofflagerung (15 kW)" tagged as <H>',
      why: 'The document uses numbered headings (H1, H2, H3) elsewhere but mixes in an unnumbered H heading tag here.',
      repair: 'Change the structure element type of the section 5 heading from H to H2.',
      personSupplies: 'H2',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawParagraph(
    'Je nach Brennstoffdichte benötigt ein Jahresvorrat für 24\u2019000 kWh deutlich unterschiedliche Lagerflächen im Keller oder Nebengebäude: 5.5 m² bei Hybrid, 6.5 m² bei Pellets, 11.5 m² bei Stückholz und 14.0 m² bei Hackschnitzeln.'
  );

  // Mistake 5 (13-001): Vector storage footprint diagram tagged as P instead of Figure!
  const storFig = L.drawFigure({
    width: 460,
    height: 165,
    tag: isFlawed ? 'P' : 'Figure',
    alt: isFlawed ? null : 'Grundrissvergleich der benötigten Lagerflächen: Hybrid 5.5 m², Pellets 6.5 m², Stückholz 11.5 m², Hackschnitzel 14.0 m².',
    omitAlt: isFlawed,
    caption: 'Abbildung 3: Flächenbedarf (m²) für einen Jahresbrennstoffvorrat bei 2.2 m Raumhöhe.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.98 0.97 0.95 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.80 0.74 0.68 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      L._emitTextOps(o, 'F2', 9.0, x + 20, y + h - 20, 'Lagerraum-Grundfläche für Jahresvorrat (m²)', [44, 52, 48]);
      const rooms = [
        { name: 'Hybrid', m2: 5.5, side: 46 },
        { name: 'Pellets', m2: 6.5, side: 52 },
        { name: 'Stückholz', m2: 11.5, side: 68 },
        { name: 'Hackschnitzel', m2: 14.0, side: 76 },
      ];
      let rx = x + 28;
      rooms.forEach((rm, idx) => {
        const ry = y + 34;
        o.push(`${rgb(176 - idx * 24, 90 + idx * 10, 40 + idx * 12)} rg`);
        o.push(`${rx.toFixed(2)} ${ry.toFixed(2)} ${rm.side} ${rm.side} re f`);
        L._emitTextOps(o, 'F2', 8.4, rx + 6, ry + rm.side / 2 - 3, `${rm.m2.toFixed(1)} m²`, [255, 255, 255]);
        L._emitTextOps(o, 'F1', 8.2, rx, ry - 14, rm.name, [44, 52, 48]);
        rx += rm.side + 36;
      });
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '13-001',
      page: storFig.page,
      box: storFig.box.map((n) => Math.round(n * 100) / 100),
      object: storFig.objNum,
      where: 'Page 5, fuel storage room footprint diagram (Abbildung 3)',
      why: 'The meaningful vector diagram comparing storage areas is tagged as P instead of Figure with Alt text.',
      repair: 'Change the structure element type of the storage diagram from P to Figure and add a descriptive Alt attribute.',
      personSupplies: 'Grundrissvergleich der benötigten Lagerflächen: Hybrid 5.5 m², Pellets 6.5 m², Stückholz 11.5 m², Hackschnitzel 14.0 m².',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 6: Two-Column Cantonal Subsidy Guide
  L.newPage();
  L.drawHeading('6. Kantonale Förderbeiträge und Bewilligung', { level: 2, underline: true });
  L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Förderbeiträge beim Ersatz fossiler Anlagen' },
      { type: 'p', text: 'Der Ersatz einer bestehenden Öl- oder Gasheizung durch eine automatische Holzfeuerung bis 25 kW wird im Kanton mit einem Grundbeitrag von CHF 6\u2019500 zuzüglich CHF 220 pro Kilowatt Nennleistung unterstützt.' },
      { type: 'h3', text: 'Gesuchstellung vor Baubeginn' },
      { type: 'p', text: 'Das Fördergesuch muss zwingend vor Beginn der Demontage- oder Installationsarbeiten online eingereicht werden. Nachträgliche Gesuche sind von der Auszahlung ausgeschlossen.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Kaminsanierung und Brandschutz' },
      { type: 'p', text: 'Für neue Pellet- und Stückholzkessel ist eine Abnahme durch die kommunale Feuerpolizei erforderlich. Bestehende Kamine benötigen meist ein korrosionsfestes Chromstahlrohr.' },
      { type: 'h3', text: 'Feinstaub-Abscheider' },
      { type: 'p', text: 'Anlagen ab 20 kW sowie dicht überbaute Dorfkerne profitieren von einem elektrostatischen Partikelabscheider, der die Feinstaubemissionen um bis zu 85 % senkt.' },
    ],
  });

  // PAGE 7: Links — one out of reading order (28-001) and one untagged Link annotation (28-011)!
  L.newPage();
  L.drawHeading('7. Weiterführende Beratungsangebote und Förderportal', { level: 2, underline: true });
  L.drawParagraph(
    'Die Energieberatung Oberfeld bietet eine kostenlose Erstberatung von sechzig Minuten vor Ort an, bei der Kesselgrösse, Lagerraum und Fördergesuch gemeinsam geprüft werden.'
  );

  const linkA = L.drawLinkLine({
    prefix: 'Förderrechner Holzheizungen:',
    linkText: 'https://energie-oberfeld.example/holz',
    uri: 'https://energie-oberfeld.example/holz',
    contents: 'Förderrechner für Holzheizungen der Energieberatung Oberfeld öffnen',
  });

  // Mistake 7 (28-011): Second URI link annotation not nested within <Link>!
  const linkB = L.drawLinkLine({
    prefix: 'Merkblatt Feuerpolizei und Lagerbau:',
    linkText: 'https://energie-oberfeld.example/lagerbau',
    uri: 'https://energie-oberfeld.example/lagerbau',
    contents: 'Merkblatt zu Brandschutz und Brennstofflagerung öffnen',
    flawUntaggedLink: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-011',
      page: linkB.page,
      box: linkB.box.map((n) => Math.round(n * 100) / 100),
      object: linkB.objNum,
      where: 'Page 7, second Link annotation "https://energie-oberfeld.example/lagerbau"',
      why: 'The Link annotation is not nested within a Link structure element via an OBJR reference.',
      repair: 'Wrap the link text and an OBJR referencing the Link annotation inside a Link structure element.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['28-002'],
    });
  }

  L.drawParagraph(
    'Für eine Terminvereinbarung erreichen Sie unser Beratungsteam von Montag bis Donnerstag unter +41 44 555 71 30 oder per E-Mail an beratung@energie-oberfeld.example.'
  );

  // Mistake 6 (28-001): Reorder the first link's enclosing P element in structRoot so the Link annotation is out of reading order (after the closing contact paragraph)!
  if (isFlawed) {
    const ch = pdf.structRoot.children;
    const pIdx = ch.indexOf(linkA.elem.parent);
    if (pIdx !== -1) {
      const [moved] = ch.splice(pIdx, 1);
      ch.push(moved);
    }
    mistakes.push({
      condition: '28-001',
      page: linkA.page,
      box: linkA.box.map((n) => Math.round(n * 100) / 100),
      object: linkA.annotNum,
      where: 'Page 7, first Link annotation "https://energie-oberfeld.example/holz"',
      why: 'The Link annotation and its enclosing paragraph appear at the end of page 7 in the structure tree, after the second link and closing paragraph, violating visual reading order.',
      repair: 'Move the first link paragraph back to its logical position immediately after the section 7 introductory paragraph.',
      personSupplies: 'Immediately after the section 7 introductory paragraph and before the second link.',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['09-001'],
    });
  }

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
