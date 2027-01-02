import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 04: Municipal waste & recycling calendar (German, de-CH, 6 pages).
 * Variations: hierarchical ParentTree /Kids, /MCR references, split text pieces, nested Form XObjects.
 */
export function buildDoc04(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Abfall- und Recyclingkalender 2027 — Bezirk Lindenbach',
    description: 'Sammeldaten, Trennregeln, Gebühren und Öffnungszeiten der Entsorgungsstelle für die Zonen Nord, Süd und Ost im Bezirk Lindenbach.',
    creator: 'Werkhof und Entsorgung Bezirk Lindenbach',
    language: 'de-CH',
    seed: flawed ? 'doc04-v2' : 'doc04-v1',
    runningHeader: 'Abfall- und Recyclingkalender 2027 — Bezirk Lindenbach',
    runningFooter: 'Werkhof Bezirk Lindenbach · Entsorgungsberatung',
    parentTreeKids: true,
    useMcr: true,
    splitTextPieces: true,
    colors: {
      primary: [0.11, 0.39, 0.22],
      accent: [0.76, 0.49, 0.07],
      text: [0.12, 0.14, 0.15],
      muted: [0.39, 0.44, 0.42],
      lightBg: [0.94, 0.97, 0.95],
      border: [0.75, 0.82, 0.78],
    },
  });

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Gültig vom 1. Januar bis 31. Dezember 2027 · Alle Zonen',
    title: 'Abfall- und Recyclingkalender 2027 — Bezirk Lindenbach',
    subtitle: 'Abfuhrdaten für Kehricht, Grüngut, Papier und Karton sowie Öffnungszeiten des Entsorgungshofs',
  });

  doc.addHeading('Zoneneinteilung im Bezirk Lindenbach', { level: 2, accentBar: true });
  doc.addParagraph(
    'Der Bezirk Lindenbach ist für die ordentliche Hauskehricht- und Grüngutabfuhr in drei Sammelzonen unterteilt: Zone Nord (Dorfteil Oberdorf, Rebenhang und Waldrand), Zone Süd (Bahnhofquartier, Mühlental und Feldstrasse) sowie Zone Ost (Gewerbezone Bachmatte und Weiler Tannholz).',
    {}
  );

  const unmarkedPara = doc.addParagraph(
    'Wichtige Bereitstellungsregel: Kehrichtsäcke, gebündeltes Altpapier und Grüngutcontainer müssen am Abfuhrtag spätestens um 07:00 Uhr gut sichtbar am Strassenrand bereitstehen. Zu spät bereitgestellte Gebinde können nicht nachträglich abgeholt werden.',
    { flaw: flawed ? 'unmarked' : null }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '01-005',
      page: unmarkedPara.pageIdx + 1,
      box: unmarkedPara.bbox,
      objectRef: () => doc.pages[unmarkedPara.pageIdx].objNum,
      where: 'Page 1 readiness reminder paragraph ("Wichtige Bereitstellungsregel...")',
      why: 'The text operators for the readiness reminder paragraph are neither tagged as real content nor marked as an Artifact.',
      repair: 'Wrap the paragraph text operators in a /P marked-content sequence and link its MCID to a <P> element in the structure tree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Feiertagsregelung 2027', { level: 3 });
  doc.addParagraph(
    'Fällt ein ordentlicher Abfuhrtag auf einen gesetzlichen Feiertag (Karfreitag, Ostermontag, Auffahrt, Pfingstmontag oder 1. August), wird die Tour in der Regel auf den darauf folgenden Werktag verschoben. Die genauen Verschiebungsdaten sind im Quartalsplan auf Seite 2 vermerkt.',
    {}
  );

  doc.addHeading('Kontakt bei verpasster Abfuhr', { level: 3 });
  doc.addParagraph(
    'Werkhof Bezirk Lindenbach, Industriestrasse 18, 4992 Lindenbach. Störungsmeldungen nimmt das Abfalltelefon unter +41 62 999 34 10 jeweils Montag bis Freitag von 07:30 bis 11:45 Uhr entgegen.',
    {}
  );

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Abfuhrplan 2027 nach Fraktion und Sammelzone', { level: 2, accentBar: true });
  doc.addParagraph(
    'Die folgende Übersicht zeigt die regulären Abfuhrtage sowie die Halbjahrestermine für Spezialsammlungen. Bei allen Fraktionen gilt die 07:00-Uhr-Bereitstellungsfrist.',
    {}
  );

  const schedTable = doc.addTable({
    caption: 'Tabelle 1: Regelmässige Abfuhren und Spezialsammlungen 2027 nach Zone',
    colWidths: [115, 92, 92, 94, 94],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Abfallfraktion', th: true, rowSpan: 2, id: 'wc-fr', scope: 'Column' },
          { text: 'Wöchentliche / 14-tägliche Touren', th: true, colSpan: 2, id: 'wc-reg', scope: 'Column', align: 'center' },
          { text: 'Quartals- und Jahrestermine', th: true, colSpan: 2, id: 'wc-sp', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Zone Nord & Ost', th: true, id: 'wc-no', headers: ['wc-reg'] },
          { text: 'Zone Süd', th: true, id: 'wc-su', headers: ['wc-reg'], tagOverride: flawed ? 'TD' : 'TH' },
          { text: '1. Halbjahr', th: true, id: 'wc-h1', headers: ['wc-sp'] },
          { text: '2. Halbjahr', th: true, id: 'wc-h2', headers: ['wc-sp'] },
        ],
      },
      {
        cells: [
          { text: 'Hauskehricht', th: true, scope: 'Row', id: 'wr-k' },
          { text: 'Jeden Dienstag', headers: ['wr-k', 'wc-reg', 'wc-no'] },
          { text: 'Jeden Donnerstag', headers: ['wr-k', 'wc-reg', 'wc-su'] },
          { text: 'Ersatz: 30. März', headers: ['wr-k', 'wc-sp', 'wc-h1'] },
          { text: 'Ersatz: 3. Aug.', headers: ['wr-k', 'wc-sp', 'wc-h2'] },
        ],
      },
      {
        cells: [
          { text: 'Grüngut (Biomüll)', th: true, scope: 'Row', id: 'wr-g' },
          { text: 'Mittwoch (gerade KW)', headers: ['wr-g', 'wc-reg', 'wc-no'] },
          { text: 'Mittwoch (ungerade KW)', headers: ['wr-g', 'wc-reg', 'wc-su'] },
          { text: 'Wöchentlich ab Apr.', headers: ['wr-g', 'wc-sp', 'wc-h1'] },
          { text: 'Bis Ende Nov.', headers: ['wr-g', 'wc-sp', 'wc-h2'] },
        ],
      },
      {
        cells: [
          { text: 'Altpapier (gebündelt)', th: true, scope: 'Row', id: 'wr-p' },
          { text: '1. Samstag / Monat', headers: ['wr-p', 'wc-reg', 'wc-no'] },
          { text: '2. Samstag / Monat', headers: ['wr-p', 'wc-reg', 'wc-su'] },
          { text: 'Jan.–Jun. (6×)', headers: ['wr-p', 'wc-sp', 'wc-h1'] },
          { text: 'Jul.–Dez. (6×)', headers: ['wr-p', 'wc-sp', 'wc-h2'] },
        ],
      },
      {
        cells: [
          { text: 'Karton (flach)', th: true, scope: 'Row', id: 'wr-c' },
          { text: '3. Freitag / Monat', headers: ['wr-c', 'wc-reg', 'wc-no'] },
          { text: '3. Freitag / Monat', headers: ['wr-c', 'wc-reg', 'wc-su'] },
          { text: 'Jan.–Jun. (6×)', headers: ['wr-c', 'wc-sp', 'wc-h1'] },
          { text: 'Jul.–Dez. (6×)', headers: ['wr-c', 'wc-sp', 'wc-h2'] },
        ],
      },
      {
        cells: [
          { text: 'Metall & Alttextilien', th: true, scope: 'Row', id: 'wr-m' },
          { text: 'Auf Anmeldung', headers: ['wr-m', 'wc-reg', 'wc-no'] },
          { text: 'Auf Anmeldung', headers: ['wr-m', 'wc-reg', 'wc-su'] },
          { text: '17. April 2027', headers: ['wr-m', 'wc-sp', 'wc-h1'] },
          { text: '16. Oktober 2027', headers: ['wr-m', 'wc-sp', 'wc-h2'] },
        ],
      },
    ],
  });

  if (flawed) {
    const colHdrCell = schedTable.cellNodes.find((cn) => cn.r === 1 && cn.c === 2);
    doc.recordMistake({
      condition: '15-002',
      page: schedTable.pageIdx + 1,
      box: colHdrCell.bbox,
      objectRef: colHdrCell.node,
      where: 'Page 2 Table 1 sub-column header cell "Zone Süd"',
      why: 'The column header cell "Zone Süd" under the merged header "Wöchentliche / 14-tägliche Touren" is tagged as <TD> instead of <TH>.',
      repair: 'Change the structure type of the column header cell "Zone Süd" from <TD> to <TH>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Trennregeln für Haushaltsabfälle', { level: 2, accentBar: true });
  doc.addParagraph(
    'Sauberes Trennen senkt die Entsorgungskosten des Bezirks und ermöglicht die stoffliche Verwertung von über 62 Prozent des jährlichen Abfallaufkommens:',
    {}
  );

  const sortList = doc.addList([
    'Altpapier: Zeitungen, Zeitschriften und Schreibpapier straff mit Schnur bündeln; keine Tragtaschen oder beschichteten Getränkekartons.',
    'Grüngut: Gartenabfälle, Rasenschnitt, Rüstabfälle und Kaffeesatz ohne Plastiksäcke (auch keine «kompostierbaren» Folienbeutel) in den Grüngutcontainer geben.',
    'Altglas: Nach den Farben Weiss, Braun und Grün sortiert in die Quartiercontainer einwerfen; Einwurfzeiten Montag bis Samstag 07:00–20:00 Uhr.',
    'Sonderabfall: Farben, Lösungsmittel, Batterien, Leuchtstoffröhren und Altmedikamente gehören kostenlos in die Verkaufsstelle oder an die Giftannahme im Entsorgungshof.',
  ], { flaw: flawed ? '09-005' : null });

  if (flawed) {
    const badListChild = sortList.itemNodes[1];
    doc.recordMistake({
      condition: '09-005',
      page: badListChild.pageIdx + 1,
      box: badListChild.bbox,
      objectRef: badListChild,
      where: 'Page 3 sorting rules list (<L>), second item ("Grüngut...")',
      why: 'The second list item is tagged as a <P> directly inside <L> with the bullet mark and text merged together, violating ISO 32000-1 Table 336.',
      repair: 'Replace the direct <P> child inside <L> with an <LI> containing a <Lbl> for the bullet and an <LBody> for the text.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  // Register a nested child Form XObject (a small recycling bay legend badge) used inside the parent Form XObject!
  doc.pendingFormXObjects.set('FmBayBadge', {
    bbox: [0, 0, 110, 22],
    ops: [
      `q 0.11 0.39 0.22 rg 0 0 110 22 re f Q`,
      `BT /F2 8 Tf 1 1 1 rg 8 7 Td ${doc.encode('F2', 'Einbahn-Rundkurs')} Tj ET`,
    ],
  });

  // Parent Form XObject referencing FmBayBadge (nested Form XObject variation!)
  const depotOps = [];
  const wFig = doc.contentWidth();
  const hFig = 165;
  depotOps.push(`q 0.95 0.97 0.95 rg 0 0 ${fmtNum(wFig)} ${fmtNum(hFig)} re f Q`);
  depotOps.push(`q 0.72 0.80 0.75 RG 0.8 w 0 0 ${fmtNum(wFig)} ${fmtNum(hFig)} re S Q`);
  // Driveway loop
  depotOps.push(`q 0.85 0.88 0.86 rg 24 58 ${fmtNum(wFig - 48)} 34 re f Q`);
  const bays = [
    { bx: 28, by: 108, bw: 92, label: '1. Glas (W/B/G)' },
    { bx: 132, by: 108, bw: 96, label: '2. Metall & Alu' },
    { bx: 240, by: 108, bw: 102, label: '3. Karton & Papier' },
    { bx: 354, by: 108, bw: 106, label: '4. Elektro & Sonder' },
  ];
  for (const bay of bays) {
    depotOps.push(`q 0.76 0.49 0.07 rg ${bay.bx} ${bay.by} ${bay.bw} 34 re f Q`);
    depotOps.push(`BT /F2 7.8 Tf 1 1 1 rg ${bay.bx + 6} ${bay.by + 13} Td ${doc.encode('F2', bay.label)} Tj ET`);
  }
  depotOps.push(`BT /F2 8.5 Tf 0.12 0.15 0.14 rg 36 72 Td ${doc.encode('F2', 'Einfahrt Industriestrasse  --->  Entladezone  --->  Ausfahrt')} Tj ET`);
  depotOps.push(`q 1 0 0 1 28 18 cm /FmBayBadge Do Q`);
  depotOps.push(`BT /F1 8 Tf 0.25 0.29 0.27 rg 152 24 Td ${doc.encode('F1', 'Annahme-Kiosk & Waage (Sperrgut bis 500 kg)')} Tj ET`);

  doc.pendingFormXObjects.set('FmDepotPlan', {
    bbox: [0, 0, wFig, hFig],
    ops: depotOps,
    nestedNames: ['FmBayBadge'],
  });

  const depotFig = doc.addVectorFigure({
    height: hFig,
    alt: flawed ? null : 'Lageplan des Entsorgungshofs Lindenbach mit Einbahn-Rundkurs von der Einfahrt Industriestrasse vorbei an vier beschrifteten Sammelbuchten (1 Glas, 2 Metall und Alu, 3 Karton und Papier, 4 Elektro und Sonderabfall) sowie dem Annahme-Kiosk mit Waage.',
    caption: 'Abbildung 1: Verkehrsführung und Sammelbuchten im Entsorgungshof Lindenbach (Industriestrasse 18).',
    drawFn: (p, box) => {
      p.xobjects.set('FmDepotPlan', null);
      p.pushOp(`q 1 0 0 1 ${fmtNum(box.x)} ${fmtNum(box.y)} cm /FmDepotPlan Do Q`);
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '13-004',
      page: depotFig.pageIdx + 1,
      box: depotFig.bbox,
      objectRef: depotFig.figNode,
      where: 'Page 3 Figure 1 (Entsorgungshof Lindenbach site plan <Figure>)',
      why: 'The <Figure> structure element for the recycling depot layout omits both /Alt and /ActualText.',
      repair: 'Add an /Alt attribute to the <Figure> element describing the four collection bays, one-way traffic loop, and weighbridge kiosk.',
      personSupplies: 'Lageplan des Entsorgungshofs Lindenbach mit Einbahn-Rundkurs von der Einfahrt Industriestrasse vorbei an vier beschrifteten Sammelbuchten (1 Glas, 2 Metall und Alu, 3 Karton und Papier, 4 Elektro und Sonderabfall) sowie dem Annahme-Kiosk mit Waage.',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 4 ====================
  const p4 = doc.addPage({ headerFlaw: flawed ? '18-001' : null });
  if (flawed && p4._headerNode) {
    doc.recordMistake({
      condition: '18-001',
      page: 4,
      box: p4._headerNode.bbox,
      objectRef: p4._headerNode,
      where: 'Page 4 running page header ("Abfall- und Recyclingkalender 2027 — Bezirk Lindenbach")',
      why: 'The running page header on page 4 is tagged as a <P> element instead of being marked as a pagination Artifact.',
      repair: 'Remove the <P> tag from the page 4 running header and wrap it in /Artifact << /Type /Pagination /Subtype /Header >>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-001'],
    });
  }

  doc.addHeading('Gebührensäcke und Sperrguttarife 2027', { level: 2, accentBar: true });
  doc.addParagraph(
    'Für den Hauskehricht sind ausschliesslich die offiziellen grünen Gebührensäcke des Bezirks Lindenbach zugelassen. Sie sind im Detailhandel, bei der Gemeindeverwaltung und am Kiosk des Entsorgungshofs erhältlich.',
    {}
  );

  doc.addTable({
    caption: 'Tabelle 2: Preise der Gebührensäcke und Sperrgutmarken (inkl. MwSt.)',
    colWidths: [140, 125, 110, 112],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Gebinde / Marke', th: true, scope: 'Column' },
          { text: 'Inhalt / Gewicht', th: true, scope: 'Column' },
          { text: 'Einzelpreis', th: true, scope: 'Column', align: 'right' },
          { text: 'Rolle (10 Stk.)', th: true, scope: 'Column', align: 'right' },
        ],
      },
      { cells: [{ text: 'Kehrichtsack 17 L' }, { text: 'bis 5 kg' }, { text: 'CHF 1.10', align: 'right' }, { text: 'CHF 11.00', align: 'right' }] },
      { cells: [{ text: 'Kehrichtsack 35 L' }, { text: 'bis 10 kg' }, { text: 'CHF 2.00', align: 'right' }, { text: 'CHF 20.00', align: 'right' }] },
      { cells: [{ text: 'Kehrichtsack 60 L' }, { text: 'bis 15 kg' }, { text: 'CHF 3.40', align: 'right' }, { text: 'CHF 34.00', align: 'right' }] },
      { cells: [{ text: 'Kehrichtsack 110 L' }, { text: 'bis 25 kg' }, { text: 'CHF 5.90', align: 'right' }, { text: 'CHF 59.00', align: 'right' }] },
      { cells: [{ text: 'Sperrgutmarke' }, { text: 'pro 10 kg (max. 30 kg)' }, { text: 'CHF 6.50', align: 'right' }, { text: '—', align: 'right' }] },
    ],
  });

  doc.addParagraph(
    'Sperrgutstücke dürfen eine maximale Länge von 180 cm und ein Einzelgewicht von 30 kg nicht überschreiten. Grössere Möbelstücke oder Bauschutt sind direkt beim Entsorgungshof anzuliefern (Grundgebühr CHF 0.38 pro Kilogramm).',
    {}
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Mehrsprachige Kurzhinweise für Neuzuzüger', { level: 2, accentBar: true });
  doc.addParagraph([
    { text: 'Français : ' },
    { text: 'Les sacs officiels verts sont obligatoires pour les ordures ménagères. Les déchets encombrants munis d\'une vignette sont collectés avec la tournée hebdomadaire.', lang: 'fr' },
  ]);
  doc.addParagraph([
    { text: 'Italiano : ' },
    { text: 'Per i rifiuti domestici sono obbligatori i sacchi ufficiali verdi. I rifiuti ingombranti muniti di contrassegno vengono ritirati durante il giro settimanale.', lang: 'it' },
  ]);
  doc.addParagraph([
    { text: 'English : ' },
    { text: 'Official green municipal bags are mandatory for household waste. Hazardous household waste such as paint, batteries, and solvents must be returned free of charge to the recycling depot.', lang: 'en' },
  ]);

  doc.addHeading('Saisonale Grüngut- und Häckselaktion', { level: 2, accentBar: true });
  doc.addParagraph(
    'Im Frühjahr (10. bis 14. März 2027) und im Spätherbst (8. bis 12. November 2027) bietet der Werkhof einen mobilen Häckseldienst direkt vor dem Haus an. Die ersten fünfzehn Minuten pro Liegenschaft sind kostenlos; jede weitere Viertelstunde wird mit CHF 35.00 verrechnet.',
    {}
  );

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('Öffnungszeiten Entsorgungshof und Abholschein', { level: 2, accentBar: true });
  doc.addParagraph(
    'Der Entsorgungshof an der Industriestrasse 18 ist wie folgt geöffnet: Dienstag und Donnerstag 13:30–17:30 Uhr, Freitag 09:00–11:45 Uhr und 13:30–17:00 Uhr, Samstag 08:30–12:30 Uhr. Montag, Mittwoch und Sonntag geschlossen.',
    {}
  );

  doc.addHeading('Anmeldekarte für Sperrgut- oder Häckseldienst (zum Ausfüllen auf Papier)', { level: 3 });
  doc.addParagraph(
    'Bitte trennen Sie diesen Abschnitt ab, füllen Sie die Felder handschriftlich aus und senden Sie ihn mindestens fünf Arbeitstage vor dem Wunschtermin an den Werkhof Lindenbach:',
    {}
  );

  doc.addPrintField({
    label: 'Name / Vorname:',
    desc: 'Handschriftliches Eingabefeld für Name und Vorname',
    role: 'tv',
    width: 260,
  });
  doc.addPrintField({
    label: 'Strasse / Nr. / Zone:',
    desc: 'Handschriftliches Eingabefeld für Adresse und Sammelzone',
    role: 'tv',
    width: 245,
  });
  const pfDate = doc.addPrintField({
    label: 'Wunschtermin (TT.MM.2027):',
    desc: 'Handschriftliches Eingabefeld für den gewünschten Abholtermin',
    role: 'tv',
    width: 190,
    omitPrintFieldAttr: flawed,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '24-001',
      page: pfDate.pageIdx + 1,
      box: pfDate.bbox,
      objectRef: pfDate.node,
      where: 'Page 6 non-interactive print field "Wunschtermin (TT.MM.2027):"',
      why: 'The non-interactive print form field for the requested pickup date omits the required /PrintField attribute dictionary.',
      repair: 'Add an attribute dictionary << /O /PrintField /Role /tv /Desc (...) >> to the <Form> element for "Wunschtermin (TT.MM.2027):".',
      personSupplies: 'Handschriftliches Eingabefeld für den gewünschten Abholtermin',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  return doc.finalize();
}
