import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC03_META = {
  documentId: 'doc03',
  language: 'de-CH',
  correctFile: 'h5d9j3k2.pdf',
  flawedFile: 'q8m1z4c7.pdf',
};

export function buildDoc03(isFlawed) {
  const title = 'Vorsorgeausweis 2027 und Begleitbrief — Pensionskasse Tannbach';
  const pdf = new PdfDocument({
    title,
    description: 'Persönlicher Vorsorgeausweis per 1. Januar 2027 und Begleitbrief der Pensionskasse Tannbach.',
    creator: 'Pensionskasse Tannbach',
    lang: 'de-CH',
    seed: isFlawed ? 'doc03-v-b' : 'doc03-v-a',
    inheritedResources: true,
    parentTreeKids: true,
    includePdfUaId: !isFlawed, // Mistake 1 (06-002): missing pdfuaid in XMP
    createDate: '2026-11-02T10:15:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [22, 48, 86],
    accentLight: [234, 240, 248],
    headerText: 'Pensionskasse Tannbach · Vorsorgeausweis 2027',
    footerLeft: 'Pensionskasse Tannbach · Gartenweg 9 · 4491 Tannbach',
    pageWord: 'Seite',
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '06-002',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog XMP Metadata stream',
      why: 'The XMP metadata stream referenced by the Catalog dictionary does not include the pdfuaid:part PDF/UA identifier.',
      repair: 'Add the pdfuaid namespace declaration and <pdfuaid:part>1</pdfuaid:part> to the XMP metadata stream.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Nested Form XObjects (in BOTH versions) for decorative corporate seal in letterhead
  const innerCrestRef = pdf.addFormXObject('SealInner', {
    bbox: [0, 0, 36, 36],
    ops: [
      'q',
      `${rgb(22, 48, 86)} rg`,
      '4 4 28 28 re f',
      '1 1 1 RG 1.4 w',
      '9 10 m 18 27 l 27 10 l S',
      '12 16 m 24 16 l S',
      'Q',
    ],
  });
  pdf.addFormXObject('SealOuter', {
    bbox: [0, 0, 44, 44],
    extraXObjects: new Map([['SealInner', innerCrestRef]]),
    ops: [
      'q',
      `${rgb(234, 240, 248)} rg`,
      '0 0 44 44 re f',
      `${rgb(22, 48, 86)} RG 1.0 w`,
      '0.5 0.5 43 43 re S',
      '1 0 0 1 4 4 cm',
      '/SealInner Do',
      'Q',
    ],
  });

  // PAGE 1: Formal Cover Letter with Nested Form XObject Seal
  L.newPage({ skipHeader: true });
  // Paint nested Form XObject seal as Artifact in top-right corner of letterhead, clear of the title
  L.ops().push('/Artifact BMC', 'q', '1 0 0 1 497 754 cm', '/SealOuter Do', 'Q', 'EMC');

  L.drawHeading('Pensionskasse Tannbach — Vorsorgeausweis 2027', { level: 1, fontSize: 15, spaceBefore: 10, spaceAfter: 10, underline: true });
  L.drawParagraph('Pensionskasse Tannbach · Gartenweg 9 · 4491 Tannbach', { fontSize: 9, color: [92, 102, 112], spaceAfter: 12 });

  L.drawParagraph('Frau Sabine Alder\nBuchenweg 19\n4491 Tannbach', { spaceAfter: 12 });
  L.drawParagraph('Tannbach, 4. Januar 2027 · Versicherten-Nr. TB-482910-03 · Arbeitgeberin: Holzbau Rieder AG', { fontAlias: 'F7', fontSize: 8.8, color: [22, 48, 86], spaceAfter: 12 });

  L.drawParagraph('Sehr geehrte Frau Alder,', { spaceAfter: 8 });
  L.drawParagraph(
    'Mit diesem Schreiben erhalten Sie Ihren persönlichen Vorsorgeausweis per 1. Januar 2027. Der Ausweis dokumentiert Ihr angespartes Altersguthaben, die voraussichtlichen Leistungen bei ordentlicher Pensionierung sowie den aktuellen Versicherungsschutz bei Invalidität und im Todesfall.'
  );
  L.drawParagraph(
    'Der Stiftungsrat hat für das abgeschlossene Geschäftsjahr 2026 eine Verzinsung des gesamten Altersguthabens von 2.75 Prozent beschlossen. Damit liegt die Gutschrift deutlich über dem gesetzlichen Mindestzinssatz und stärkt Ihre individuelle Vorsorge nachhaltig.'
  );
  L.drawParagraph(
    'Auf Seite 3 finden Sie die aktualisierte Kapitalprojektion für drei mögliche Rücktrittsalter (63, 64 und 65 Jahre) sowie die Erläuterung des ab 2027 geltenden Umwandlungssatzes von 5.60 Prozent. Die dazugehörige Grafik auf Seite 4 zeigt die Entwicklung der gleichen Beträge im Überblick.'
  );

  // Valid trap: bold line that is NOT a heading
  L.drawCalloutBox({
    title: 'Bitte prüfen Sie die Angaben zu Ihrem versicherten Jahreslohn innert 30 Tagen.',
    body: 'Weicht der aufgeführte massgebende Jahreslohn von CHF 96\u2019400 von Ihrer aktuellen Lohnabrechnung ab, melden Sie dies bitte direkt Ihrer Personalabteilung bei der Holzbau Rieder AG oder schriftlich unserer Geschäftsstelle.',
    boldLeadIn: true,
  });

  L.drawParagraph('Freundliche Grüsse\nPensionskasse Tannbach\nGeschäftsführung & Versichertenberatung', { spaceAfter: 6 });

  // PAGE 2: Insured Data & Benefit Overview Table (15-001 flaw) + Wrong Lang (11-007 flaw)
  L.newPage();
  L.drawHeading('1. Grundlagen der Versicherung per 1. Januar 2027', { level: 2, underline: true });

  // Mistake 2 (11-007): English term "Defined Contribution" given wrong Lang (fr-CH) instead of en-GB
  const langPara = L.drawParagraph(
    'Die Pensionskasse Tannbach führt den Vorsorgeplan «Standard Plus» im Beitragsprimat, das international als Defined Contribution bezeichnet wird. Sowohl das obligatorische Guthaben nach BVG als auch der überobligatorische Sparanteil werden im selben individuellen Konto geführt.',
    { inlineForeign: { phrase: 'Defined Contribution', lang: isFlawed ? 'fr-CH' : 'en-GB' } }
  );
  if (isFlawed && langPara.foreignElem) {
    mistakes.push({
      condition: '11-007',
      page: langPara.page,
      box: langPara.box.map((n) => Math.round(n * 100) / 100),
      object: langPara.foreignElem.num,
      where: 'Page 2, inline Span around English phrase "Defined Contribution"',
      why: 'The English phrase "Defined Contribution" is tagged with /Lang (fr-CH) instead of an English language code.',
      repair: 'Change the /Lang attribute on the Span structure element for "Defined Contribution" from fr-CH to en-GB.',
      personSupplies: 'en-GB',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // Mistake 3 (15-001): Row header cell "Altersrente ab Alter 65" in merged-cell table tagged as TD instead of TH
  const benTable = L.drawTable({
    caption: 'Tabelle 1: Übersicht der versicherten Grunddaten und Risikoleistungen (in CHF).',
    colWidths: [175, 104, 104, 104],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Leistungs- oder Lohnposition', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Jährliche Beträge (CHF)', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
          { text: 'Monatlich (CHF)', isHeader: true, scope: 'Column', rowSpan: 2, align: 'right' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Obligatorium', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Gesamtplan', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Gemeldeter Jahreslohn', isHeader: true, scope: 'Row' },
          { text: '88\u2019200.00', align: 'right' },
          { text: '96\u2019400.00', align: 'right' },
          { text: '8\u2019033.35', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Versicherter Sparlohn', isHeader: true, scope: 'Row' },
          { text: '62\u2019475.00', align: 'right' },
          { text: '70\u2019675.00', align: 'right' },
          { text: '5\u2019889.60', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Altersrente ab Alter 65', isHeader: true, scope: 'Row', flawTagAsTd: isFlawed },
          { text: '18\u2019640.00', align: 'right' },
          { text: '23\u2019116.80', align: 'right' },
          { text: '1\u2019926.40', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Volle Invalidenrente (100 %)', isHeader: true, scope: 'Row' },
          { text: '16\u2019800.00', align: 'right' },
          { text: '28\u2019270.00', align: 'right' },
          { text: '2\u2019355.85', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Ehegatten- oder Partnerrente', isHeader: true, scope: 'Row' },
          { text: '10\u2019080.00', align: 'right' },
          { text: '16\u2019962.00', align: 'right' },
          { text: '1\u2019413.50', align: 'right' },
        ],
      },
    ],
  });
  if (isFlawed && benTable.flawHits.length > 0) {
    const hit = benTable.flawHits[0];
    mistakes.push({
      condition: '15-001',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Table 1 row header cell "Altersrente ab Alter 65"',
      why: 'The row header cell in this merged-header table is tagged as TD instead of TH with Scope Row.',
      repair: 'Change the structure element type of "Altersrente ab Alter 65" from TD to TH and add /Scope /Row.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Beitragsaufteilung 2027', { level: 3 });
  L.drawParagraph(
    'Ihr monatlicher Spar- und Risikobeitrag beträgt CHF 441.70 (Arbeitnehmeranteil 45 %) und wird direkt über die Lohnabrechnung abgezogen. Die Holzbau Rieder AG trägt den Arbeitgeberanteil von CHF 539.85 (55 %). Der gesamte jährliche Spargutschriftensatz liegt im Alter 48 bei 15 Prozent des versicherten Sparlohns.'
  );

  // PAGE 3: Capital Projection Table with Cell Outside Row (09-004 flaw)
  L.newPage();
  L.drawHeading('2. Entwicklung des Altersguthabens und Kapitalprojektion', { level: 2, underline: true });
  L.drawParagraph(
    'Das ausgewiesene Altersguthaben per 1. Januar 2027 beträgt CHF 194\u2019500. Die nachstehende Hochrechnung geht von einem unveränderten versicherten Lohn und einem projizierten Zinssatz von 2.00 Prozent pro Jahr aus.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 4 (09-004): Data cell placed directly under TBody outside TR!
  const projTable = L.drawTable({
    caption: 'Tabelle 2: Projiziertes Altersguthaben und jährliche Altersrente nach Rücktrittsalter (CHF).',
    colWidths: [145, 114, 114, 114],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Zeitpunkt / Alter', isHeader: true, scope: 'Column' },
          { text: 'Altersguthaben (CHF)', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Umwandlungssatz', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Jahresrente (CHF)', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Stand 01.01.2027 (Alter 48)', isHeader: true, scope: 'Row' },
          { text: '194\u2019500', align: 'right' },
          { text: '—', align: 'right' },
          { text: '—', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Vorbezug Alter 63 (2042)', isHeader: true, scope: 'Row' },
          { text: '362\u2019400', align: 'right' },
          { text: '5.20 %', align: 'right' },
          { text: '18\u2019844.80', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Vorbezug Alter 64 (2043)', isHeader: true, scope: 'Row' },
          { text: '387\u2019100', align: 'right' },
          { text: '5.40 %', align: 'right' },
          { text: '20\u2019903.40', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Ordentlich Alter 65 (2044)', isHeader: true, scope: 'Row' },
          { text: '412\u2019800', align: 'right', flawCellOutsideRow: isFlawed },
          { text: '5.60 %', align: 'right' },
          { text: '23\u2019116.80', align: 'right' },
        ],
      },
    ],
  });
  if (isFlawed && projTable.flawHits.length > 0) {
    const hit = projTable.flawHits[0];
    mistakes.push({
      condition: '09-004',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 3, Table 2 data cell "412\u2019800" in row "Ordentlich Alter 65 (2044)"',
      why: 'The TD cell is attached directly to TBody outside its enclosing TR row element, violating ISO 32000-1 Table 337.',
      repair: 'Move the TD cell "412\u2019800" inside the TR element for the "Ordentlich Alter 65 (2044)" row in its proper column position.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Möglichkeit eines freiwilligen Einkaufs', { level: 3 });
  L.drawParagraph(
    'Per 1. Januar 2027 besteht ein maximales Einkaufspotenzial in die Pensionskasse von CHF 34\u2019200. Freiwillige Einkäufe sind in der Regel vom steuerbaren Einkommen abzugsfähig; nach einem Einkauf gilt eine gesetzliche dreijährige Sperrfrist für Kapitalbezüge.'
  );

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 140, 152], spaceBefore: 16, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Projektionsberechnungen sind unverbindlich und hängen von der künftigen Lohnentwicklung sowie den jährlichen Zinsbeschlüssen des Stiftungsrats ab.',
    { id: 'fn-tannbach-1' }
  );

  // PAGE 4: Projection Bar Chart (13-006 flaw: individual bars tagged separately) + Formula (17-001 flaw)
  L.newPage();
  L.drawHeading('3. Grafische Kapitalprojektion und Rentenformel', { level: 2, underline: true });
  L.drawParagraph(
    'Das nachstehende Balkendiagramm veranschaulicht das erwartete Wachstum des Altersguthabens gemäss Tabelle 2 vom aktuellen Stand (CHF 194\u2019500) bis zum ordentlichen Rücktrittsalter 65 (CHF 412\u2019800).'
  );

  // Mistake 5 (13-006): In flawed version, each bar of the chart is tagged as its own separate <Figure> instead of one grouped <Figure>
  const chartData = [
    { label: '2027 (48)', val: 194500, txt: '194\u2019500' },
    { label: '2042 (63)', val: 362400, txt: '362\u2019400' },
    { label: '2043 (64)', val: 387100, txt: '387\u2019100' },
    { label: '2044 (65)', val: 412800, txt: '412\u2019800' },
  ];
  const chartW = 460;
  const chartH = 175;
  L.ensureSpace(chartH + 34);
  const cx = L.marginL + (L.contentW - chartW) / 2;
  const cyTop = L.y + 4;
  const cyBot = cyTop - chartH;
  const chartPage = L.page.index + 1;
  const o = L.ops();

  const drawChartFrame = () => {
    o.push('q');
    o.push('0.97 0.98 0.99 rg');
    o.push(`${cx.toFixed(2)} ${cyBot.toFixed(2)} ${chartW.toFixed(2)} ${chartH.toFixed(2)} re f`);
    o.push('0.76 0.80 0.86 RG 0.8 w');
    o.push(`${cx.toFixed(2)} ${cyBot.toFixed(2)} ${chartW.toFixed(2)} ${chartH.toFixed(2)} re S`);
    // Baseline & gridlines
    const baseY = cyBot + 34;
    o.push('0.84 0.87 0.91 RG 0.5 w');
    for (let g = 1; g <= 4; g++) {
      const gy = baseY + g * 28;
      o.push(`${(cx + 52).toFixed(2)} ${gy.toFixed(2)} m ${(cx + chartW - 20).toFixed(2)} ${gy.toFixed(2)} l S`);
      L._emitTextOps(o, 'F1', 7.5, cx + 10, gy - 2, `${g * 100}\u2019000`, [92, 102, 112]);
    }
    o.push('0.35 0.40 0.48 RG 0.9 w');
    o.push(`${(cx + 52).toFixed(2)} ${baseY.toFixed(2)} m ${(cx + chartW - 20).toFixed(2)} ${baseY.toFixed(2)} l S`);
    L._emitTextOps(o, 'F2', 9.2, cx + 52, cyTop - 18, 'Projiziertes Altersguthaben (CHF) bei 2.0 % Projektionszins', [22, 48, 86]);
    o.push('Q');
  };

  const drawOneBar = (idx, d) => {
    const baseY = cyBot + 34;
    const barW = 54;
    const bx = cx + 76 + idx * 94;
    const bh = (d.val / 400000) * 112;
    o.push('q');
    o.push(`${rgb(22, 48 + idx * 14, 86 + idx * 12)} rg`);
    o.push(`${bx.toFixed(2)} ${baseY.toFixed(2)} ${barW} ${bh.toFixed(2)} re f`);
    L._emitTextOps(o, 'F2', 8.2, bx + 4, baseY + bh + 4, d.txt, [22, 48, 86]);
    L._emitTextOps(o, 'F1', 8.2, bx + 4, baseY - 13, d.label, [45, 55, 65]);
    o.push('Q');
  };

  let chartParentElem = null;
  if (!isFlawed) {
    const figElem = pdf.createStructElem('Figure', {
      alt: 'Balkendiagramm des projizierten Altersguthabens: 2027 (Alter 48) CHF 194\u2019500, 2042 (Alter 63) CHF 362\u2019400, 2043 (Alter 64) CHF 387\u2019100, 2044 (Alter 65) CHF 412\u2019800.',
      attrs: `<< /O /Layout /BBox [${cx.toFixed(2)} ${cyBot.toFixed(2)} ${(cx + chartW).toFixed(2)} ${cyTop.toFixed(2)}] >>`,
    });
    pdf.appendChild(pdf.structRoot, figElem);
    const m = pdf.allocMcid(L.page, figElem);
    o.push(`/Figure << /MCID ${m} >> BDC`);
    drawChartFrame();
    chartData.forEach((d, idx) => drawOneBar(idx, d));
    o.push('EMC');
    chartParentElem = figElem;
  } else {
    // Flawed (13-006): Frame + each bar tagged as its own standalone Figure!
    const frameFig = pdf.createStructElem('Figure', {
      alt: 'Koordinatenachse des Balkendiagramms für Altersguthaben',
      attrs: `<< /O /Layout /BBox [${cx.toFixed(2)} ${cyBot.toFixed(2)} ${(cx + chartW).toFixed(2)} ${cyTop.toFixed(2)}] >>`,
    });
    pdf.appendChild(pdf.structRoot, frameFig);
    const mf = pdf.allocMcid(L.page, frameFig);
    o.push(`/Figure << /MCID ${mf} >> BDC`);
    drawChartFrame();
    o.push('EMC');
    let firstBarElem = null;
    chartData.forEach((d, idx) => {
      const baseY = cyBot + 34;
      const bx = cx + 76 + idx * 94;
      const bh = (d.val / 400000) * 112;
      const bFig = pdf.createStructElem('Figure', {
        alt: `Balken ${d.label}: CHF ${d.txt}`,
        attrs: `<< /O /Layout /BBox [${bx.toFixed(2)} ${baseY.toFixed(2)} ${(bx + 54).toFixed(2)} ${(baseY + bh).toFixed(2)}] >>`,
      });
      pdf.appendChild(pdf.structRoot, bFig);
      if (!firstBarElem) firstBarElem = bFig;
      const mb = pdf.allocMcid(L.page, bFig);
      o.push(`/Figure << /MCID ${mb} >> BDC`);
      drawOneBar(idx, d);
      o.push('EMC');
    });
    chartParentElem = frameFig;
    mistakes.push({
      condition: '13-006',
      page: chartPage,
      box: [cx, cyBot, cx + chartW, cyTop].map((n) => Math.round(n * 100) / 100),
      object: firstBarElem.num,
      where: 'Page 4, retirement capital projection bar chart',
      why: 'Individual bars and axes of the bar chart, which only have semantic meaning together as one chart, are tagged as separate standalone Figure elements.',
      repair: 'Combine the chart axes and all four bars into a single Figure structure element with one unified Alt description.',
      personSupplies: 'Balkendiagramm des projizierten Altersguthabens: 2027 CHF 194\u2019500, 2042 CHF 362\u2019400, 2043 CHF 387\u2019100, 2044 CHF 412\u2019800.',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.y = cyBot - 14;
  const capElem = pdf.createStructElem('Caption');
  pdf.appendChild(chartParentElem, capElem);
  const mcCap = pdf.allocMcid(L.page, capElem);
  o.push(`/Caption << /MCID ${mcCap} >> BDC`);
  L._emitTextOps(o, 'F3', 9, cx, L.y, 'Abbildung 1: Projiziertes Altersguthaben (CHF) für 2027 sowie die Rücktrittsalter 63, 64 und 65.', [92, 102, 112]);
  o.push('EMC');
  L.y -= 22;

  L.drawHeading('Berechnungsformel der ordentlichen Altersrente', { level: 3 });
  L.drawParagraph(
    'Die jährliche Altersrente ergibt sich aus dem zum Rücktrittszeitpunkt vorhandenen Altersguthaben multipliziert mit dem altersabhängigen Umwandlungssatz:'
  );

  // Mistake 6 (17-001): Mathematical formula tagged as P instead of Formula with Alt
  L.ensureSpace(26);
  const fTop = L.y + 11;
  const fPage = L.page.index + 1;
  const fTag = isFlawed ? 'P' : 'Formula';
  const fElem = pdf.createStructElem(fTag, {
    alt: isFlawed ? null : 'Jahresrente R gleich Altersguthaben K mal Umwandlungssatz u; Beispiel bei Alter 65: R gleich 412\u2019800 mal 0.056 gleich 23\u2019116.80 Franken',
  });
  pdf.appendChild(pdf.structRoot, fElem);
  const mForm = pdf.allocMcid(L.page, fElem);
  o.push(`/${fTag} << /MCID ${mForm} >> BDC`);
  L._emitTextOps(o, 'F7', 10.5, L.marginL + 18, L.y, 'R = K × u   (Alter 65: 412\u2019800 × 0.056 = CHF 23\u2019116.80 / Jahr)', [22, 48, 86]);
  o.push('EMC');
  const fBot = L.y - 4;
  L.y -= 22;
  if (isFlawed) {
    mistakes.push({
      condition: '17-001',
      page: fPage,
      box: [L.marginL + 18, fBot, L.marginL + 420, fTop].map((n) => Math.round(n * 100) / 100),
      object: fElem.num,
      where: 'Page 4, pension conversion formula "R = K × u"',
      why: 'The mathematical expression for calculating the annual pension is tagged as P instead of Formula with an Alt description.',
      repair: 'Change the structure element type of the mathematical formula from P to Formula and add an Alt attribute reading out the equation.',
      personSupplies: 'Jahresrente R gleich Altersguthaben K mal Umwandlungssatz u; Beispiel bei Alter 65: R gleich 412\u2019800 mal 0.056 gleich 23\u2019116.80 Franken',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 5: Wohneigentumsförderung & Reglementarische Hinweise
  L.newPage();
  L.drawHeading('4. Wohneigentumsförderung und Begünstigtenordnung', { level: 2, underline: true });
  L.drawParagraph(
    'Für den Erwerb oder die Amortisation von selbstbewohntem Wohneigentum kann das vorhandene Altersguthaben ganz oder teilweise vorbezogen oder verpfändet werden. Ab Alter 50 ist der maximal verfügbare Betrag gesetzlich auf das Guthaben im Alter 50 oder die Hälfte des aktuellen Guthabens begrenzt.'
  );
  L.drawParagraph(
    'Im Todesfall vor der Pensionierung richtet die Pensionskasse Tannbach Leistungen gemäss Artikel 18 des Vorsorgereglements aus. Lebenspartnerinnen und Lebenspartner können begünstigt werden, sofern die Lebensgemeinschaft mindestens fünf Jahre ununterbrochen bestanden hat und der Kasse zu Lebzeiten schriftlich gemeldet wurde.'
  );

  L.drawHeading('Wichtige Fristen im Überblick', { level: 3 });
  L.drawList(
    [
      'Kapitalbezug statt Rente: Schriftliche Anmeldung spätestens drei Monate vor dem gewünschten Pensionierungsdatum.',
      'Freiwilliger Einkauf für das laufende Steuerjahr: Zahlungseingang bis spätestens 15. Dezember.',
      'Austritt bei Stellenwechsel: Angabe der neuen Vorsorgeeinrichtung innert 30 Tagen nach Beendigung des Arbeitsverhältnisses.',
      'Adress- oder Zivilstandsänderung: Meldung innert vier Wochen an die Geschäftsstelle in Tannbach.',
    ],
    { ordered: false, listNumbering: 'Disc' }
  );

  L.drawLinkLine({
    prefix: 'Versichertenportal und Reglement:',
    linkText: 'https://pk-tannbach.example/portal',
    uri: 'https://pk-tannbach.example/portal',
    contents: 'Versichertenportal der Pensionskasse Tannbach öffnen',
  });

  // PAGE 6: Return Slip Interactive Form (28-010 flaw: widget annotation not nested in <Form>)
  L.newPage();
  L.drawHeading('5. Rückmeldetalon für Einkaufsanfrage oder Adressänderung', { level: 2, underline: true });
  L.drawParagraph(
    'Nutzen Sie dieses ausfüllbare Formular, um eine unverbindliche Offerte für einen freiwilligen Einkauf anzufordern oder eine Änderung Ihrer Kontaktangaben zu übermitteln.'
  );

  // Mistake 7 (28-010): Text field widget annotation not nested within a <Form> tag!
  const tf1 = L.drawTextFieldRow({
    label: 'Versicherten-Nummer:',
    fieldName: 'versicherten_nr',
    tu: 'Persönliche Versicherten-Nummer gemäss Vorsorgeausweis',
    value: 'TB-482910-03',
    flawUntaggedWidget: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-010',
      page: tf1.page,
      box: tf1.box.map((n) => Math.round(n * 100) / 100),
      object: tf1.objNum,
      where: 'Page 6, text field widget "versicherten_nr" ("Versicherten-Nummer")',
      why: 'The Widget annotation for the insured-number text field is not nested within a Form structure element via an OBJR reference.',
      repair: 'Wrap an OBJR referencing the widget annotation inside a Form structure element in the logical reading order.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['28-002'],
    });
  }

  L.drawTextFieldRow({
    label: 'Gewünschter Einkaufsbetrag (CHF):',
    fieldName: 'einkauf_betrag',
    tu: 'Gewünschter freiwilliger Einkaufsbetrag in Schweizer Franken',
  });
  L.drawTextFieldRow({
    label: 'Telefonnummer für Rückfragen:',
    fieldName: 'telefon_rueckfrage',
    tu: 'Telefonnummer für Rückfragen der Geschäftsstelle',
  });
  L.drawCheckboxRow({
    label: 'Ich wünsche eine schriftliche Einkaufsofferte für das Steuerjahr 2027.',
    fieldName: 'wunsch_offerte',
    tu: 'Anforderung einer schriftlichen Einkaufsofferte',
  });
  L.drawCheckboxRow({
    label: 'Ich bitte um Zusendung des Formulars zur Begünstigung von Lebenspartnern.',
    fieldName: 'wunsch_beguenstigung',
    tu: 'Anforderung des Formulars zur Begünstigtenordnung',
  });

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
