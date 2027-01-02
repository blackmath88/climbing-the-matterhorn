import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 01: Swiss municipal tax guide with worked examples (German, de-CH, 6 pages).
 * Variations: compressed object streams, /MCR references, custom tags with /RoleMap.
 * Traps in correct version: unused parent tree key, bold non-heading paragraph,
 *   simple data table without row headers that needs none.
 */
export function buildDoc01(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Wegleitung zur Einkommenssteuer der Gemeinde Falkenried 2026',
    description: 'Amtliche Anleitung zur Berechnung der Gemeindesteuer mit Steuertarifen und Rechenbeispielen für das Steuerjahr 2026.',
    creator: 'Steuerverwaltung Gemeinde Falkenried',
    language: 'de-CH',
    seed: flawed ? 'doc01-v2' : 'doc01-v1',
    runningHeader: 'Wegleitung zur Einkommenssteuer der Gemeinde Falkenried 2026',
    runningFooter: 'Steuerverwaltung Gemeinde Falkenried',
    useObjectStreams: true,
    useMcr: true,
    unusedParentTreeKey: true,
    roleMap: {
      SteuerAbsatz: 'P',
      KapitelTitel: 'H2',
    },
    colors: {
      primary: [0.10, 0.23, 0.39],
      accent: [0.68, 0.22, 0.14],
      text: [0.11, 0.13, 0.16],
      muted: [0.40, 0.44, 0.49],
      lightBg: [0.94, 0.96, 0.98],
      border: [0.76, 0.80, 0.85],
    },
  });

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  const banner = doc.addHeaderBanner({
    kicker: 'Steuerjahr 2026 · Ausgabe Januar 2027',
    title: 'Wegleitung zur Einkommenssteuer der Gemeinde Falkenried 2026',
    subtitle: 'Übersicht über Abzüge, Steuertarife, Rechenbeispiele und Einreichungsfristen für natürliche Personen',
    tagDecorationFlaw: flawed,
  });

  if (flawed && banner.decoNode) {
    doc.recordMistake({
      condition: '01-001',
      page: 1,
      box: banner.decoNode.bbox,
      objectRef: banner.decoNode,
      where: 'Page 1 decorative header banner background rectangle',
      why: 'The purely decorative colored banner background rectangle is tagged as a <P> element instead of being marked as an Artifact.',
      repair: 'Remove the <P> tag from the decorative banner background rectangle and mark its painting operators as a Layout Artifact.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addHeading('Inhaltsverzeichnis', { level: 2, tagType: 'KapitelTitel', accentBar: true, addOutline: false });
  doc.addToc([
    { label: '1. Allgemeine Hinweise und Einreichungsfristen', pageNum: 1 },
    { label: '2. Steuerbare Einkünfte und zulässige Abzüge', pageNum: 2 },
    { label: '3. Gemeindesteuertarif 2026 nach Zivilstand', pageNum: 3 },
    { label: '4. Rechenbeispiel 1: Einzelhaushalt mit Berufsauslagen', pageNum: 4 },
    { label: '5. Rechenbeispiel 2: Verheiratetes Paar mit zwei Einkommen', pageNum: 5 },
    { label: '6. Einspracheverfahren, Ratenzahlung und Auskunftsstelle', pageNum: 6 },
  ]);

  doc.addHeading('1. Allgemeine Hinweise und Einreichungsfristen', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph([
    { text: 'Alle am 31. Dezember 2026 in der Gemeinde Falkenried wohnhaften volljährigen Personen sind verpflichtet, eine vollständige Steuererklärung einzureichen. Die ordentliche Einreichungsfrist endet am 31. März 2027. Der Gemeindesteuerfuss beträgt für das Steuerjahr 2026 unverändert 1,18 Einheiten der einfachen Kantonssteuer' },
    { text: '1', tag: 'Reference', superscript: true },
    { text: '.' },
  ], { tagType: 'SteuerAbsatz' });

  doc.addParagraph(
    'Wer die Frist aus wichtigen Gründen nicht einhalten kann, beantragt vor deren Ablauf eine Verlängerung bis längstens 30. September 2027. Für Fristerstreckungen bis zum 30. Juni 2027 wird keine Gebühr erhoben; darüber hinaus fällt eine Bearbeitungsgebühr von CHF 20.00 an.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addParagraph(
    'Belege zu Lohnabrechnungen, Zinsbescheinigungen und Weiterbildungskosten sind geordnet beizulegen oder als durchsuchbares elektronisches Dossier einzureichen. Unvollständige Deklarationen verzögern die definitive Veranlagung und können zu einer Ermessenseinschätzung führen.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addHeading('Wichtige Termine im Veranlagungsjahr 2027', { level: 3 });
  doc.addList([
    '31. Januar 2027: Versand der provisorischen Steuerrechnung und der Zugangsdaten für das Gemeindesteuerportal.',
    '31. März 2027: Ordentliche Frist zur Einreichung der Steuererklärung 2026 ohne Gesuch um Fristerstreckung.',
    '30. Juni 2027: Gebührenfreie erste Fristerstreckung bei rechtzeitiger Anmeldung vor dem 31. März.',
    '31. Oktober 2027: Fälligkeit der ordentlichen Schlusszahlung; ab dem 1. November läuft der Verzugszins von 3,0 Prozent.',
  ]);

  const fn1 = doc.addFootnote({
    number: '1',
    text: 'Beschluss der Gemeindeversammlung Falkenried vom 12. November 2025 über das Budget 2026 und den Gemeindesteuerfuss (Art. 4 Abs. 2 Gemeindesteuerreglement).',
    id: flawed ? null : 'fn-tax-1',
  });

  if (flawed) {
    doc.recordMistake({
      condition: '19-003',
      page: fn1.pageIdx + 1,
      box: fn1.bbox,
      objectRef: fn1.node,
      where: 'Page 1 footnote 1 (<Note> element)',
      why: 'The <Note> structure element for footnote 1 does not contain a required /ID entry.',
      repair: 'Add a unique /ID entry (such as "fn-tax-1") to the <Note> structure element and register it in the StructTreeRoot /IDTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('2. Steuerbare Einkünfte und zulässige Abzüge', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph(
    'Zum steuerbaren Einkommen zählen sämtliche wiederkehrenden und einmaligen Einkünfte aus unselbstständiger und selbstständiger Erwerbstätigkeit, Ersatzeinkommen wie Taggelder, Renten der Alters- und Hinterlassenenversicherung sowie Erträge aus beweglichem und unbeweglichem Vermögen.',
    { tagType: 'SteuerAbsatz' }
  );

  const langPara = doc.addParagraph([
    { text: 'Personen ohne Niederlassungsbewilligung unterliegen im laufenden Jahr der Quellenbesteuerung; im interkantonalen Sprachgebrauch wird dieses Verfahren als ' },
    { text: 'imposition à la source', fontKey: 'F3', lang: flawed ? 'de-CH' : 'fr' },
    { text: ' bezeichnet. Übersteigt das Bruttoeinkommen die Schwelle von CHF 120 000 pro Jahr, erfolgt zwingend eine nachträgliche ordentliche Veranlagung nach den Tarifen dieser Wegleitung.' },
  ], { tagType: 'SteuerAbsatz' });

  if (flawed) {
    const spanRec = langPara.special.find((s) => s.kind === 'Span');
    doc.recordMistake({
      condition: '11-007',
      page: spanRec.pageIdx + 1,
      box: spanRec.bbox,
      objectRef: spanRec.node,
      where: 'Page 2 French phrase "imposition à la source" inside section 2',
      why: 'The French phrase "imposition à la source" is declared with /Lang (de-CH) instead of French (fr), so screen readers pronounce it with German phonetics.',
      repair: 'Change the /Lang attribute on the <Span> enclosing "imposition à la source" from "de-CH" to "fr".',
      personSupplies: 'fr',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addHeading('Berufskosten und Pauschalen', { level: 3 });
  doc.addParagraph([
    { text: 'Für Fahrkosten zwischen Wohn- und Arbeitsstätte können die tatsächlichen Auslagen für den öffentlichen Verkehr bis maximal CHF 3 200 abgezogen werden. Für auswärtige Verpflegung gilt eine Pauschale von CHF 15 pro Arbeitstag (höchstens CHF 3 200 pro Jahr). Für übrige Berufskosten sieht das kantonale Recht einen pauschalen Abzug von 3 Prozent des Nettolohns vor, mindestens CHF 2 000 und höchstens CHF 4 000; in englischsprachigen Merkblättern wird dies als ' },
    { text: 'lump-sum deduction', fontKey: 'F3', lang: 'en' },
    { text: ' erläutert.' },
  ], { tagType: 'SteuerAbsatz' });

  // Benign trap: Bold line that is NOT a heading and could not be taken for one!
  doc.addParagraph(
    'Hinweis: Selbst getragene Krankheitskosten sind erst abzugsfähig, soweit sie 5 Prozent des Reineinkommens übersteigen und durch datierte Apotheken- oder Arztrechnungen belegt sind.',
    { fontKey: 'F2', size: 9.6, tagType: 'SteuerAbsatz' }
  );

  doc.addHeading('Vorsorge-, Versicherungs- und Sozialabzüge', { level: 3 });
  doc.addList([
    'Säule 3a (gebundene Selbstvorsorge): Maximalabzug CHF 7 258 für Erwerbstätige mit Pensionskasse; CHF 36 288 (max. 20 % des Erwerbseinkommens) ohne Pensionskasse.',
    'Versicherungsprämien und Sparzinsen: Bis CHF 2 600 für Alleinstehende, bis CHF 5 200 für gemeinsam veranlagte Ehepaare, zuzüglich CHF 700 pro Kind.',
    'Kinderabzug: CHF 6 700 für jedes minderjährige oder in beruflicher Erstausbildung stehende Kind im gemeinsamen Haushalt.',
    'Zweitverdienerabzug: 50 Prozent des niedrigeren Erwerbseinkommens bei verheirateten Doppelverdienern, mindestens CHF 8 500 und höchstens CHF 13 900.',
    'Weiterbildungskosten: Berufsorientierte Aus- und Weiterbildungskosten bis CHF 12 400 pro Person gegen Quittung.',
  ]);

  doc.addParagraph(
    'Schuldzinsen aus Hypotheken und Privatkrediten können im Umfang des steuerbaren Vermögensertrags zuzüglich CHF 50 000 abgezogen werden. Nicht abzugsfähig sind hingegen Leasingraten für Privatfahrzeuge sowie laufende Lebenshaltungskosten.',
    { tagType: 'SteuerAbsatz' }
  );

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('3. Gemeindesteuertarif 2026 nach Zivilstand', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph(
    'Die nachfolgende Tabelle zeigt die einfache Gemeindesteuer (bei Steuerfuss 1,18) sowie den jeweiligen Grenzsteuersatz in Abhängigkeit vom steuerbaren Einkommen. Die Beträge gelten für das volle Kalenderjahr 2026 und sind auf ganze Franken gerundet.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addTable({
    caption: 'Tabelle 1: Gemeindesteuer 2026 (Steuerfuss 1,18) nach Einkommensstufe und Tarifgruppe',
    colWidths: [115, 92, 92, 92, 96],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Steuerbares Einkommen (CHF)', th: true, rowSpan: 2, id: 'th-inc', scope: 'Column' },
          { text: 'Tarif A: Alleinstehende', th: true, colSpan: 2, id: 'th-tA', scope: 'Column', align: 'center' },
          { text: 'Tarif B: Verheiratete', th: true, colSpan: 2, id: 'th-tB', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Steuer (CHF)', th: true, id: 'th-a-amt', headers: ['th-tA'], align: 'right' },
          { text: 'Effektiv (%)', th: true, id: 'th-a-pct', headers: ['th-tA'], align: 'right' },
          { text: 'Steuer (CHF)', th: true, id: 'th-b-amt', headers: ['th-tB'], align: 'right' },
          { text: 'Effektiv (%)', th: true, id: 'th-b-pct', headers: ['th-tB'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '30 000', th: true, scope: 'Row', id: 'r-30' },
          { text: '1 140', headers: ['r-30', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '3,80 %', headers: ['r-30', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '690', headers: ['r-30', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '2,30 %', headers: ['r-30', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '50 000', th: true, scope: 'Row', id: 'r-50' },
          { text: '2 850', headers: ['r-50', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '5,70 %', headers: ['r-50', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '1 850', headers: ['r-50', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '3,70 %', headers: ['r-50', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '75 000', th: true, scope: 'Row', id: 'r-75' },
          { text: '5 475', headers: ['r-75', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '7,30 %', headers: ['r-75', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '3 825', headers: ['r-75', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '5,10 %', headers: ['r-75', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '100 000', th: true, scope: 'Row', id: 'r-100' },
          { text: '8 700', headers: ['r-100', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '8,70 %', headers: ['r-100', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '6 300', headers: ['r-100', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '6,30 %', headers: ['r-100', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '125 000', th: true, scope: 'Row', id: 'r-125' },
          { text: '12 375', headers: ['r-125', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '9,90 %', headers: ['r-125', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '9 250', headers: ['r-125', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '7,40 %', headers: ['r-125', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '150 000', th: true, scope: 'Row', id: 'r-150' },
          { text: '16 350', headers: ['r-150', 'th-tA', 'th-a-amt'], align: 'right' },
          { text: '10,90 %', headers: ['r-150', 'th-tA', 'th-a-pct'], align: 'right' },
          { text: '12 600', headers: ['r-150', 'th-tB', 'th-b-amt'], align: 'right' },
          { text: '8,40 %', headers: ['r-150', 'th-tB', 'th-b-pct'], align: 'right' },
        ],
      },
    ],
  });

  doc.addParagraph(
    'Zwischenstufen werden linear nach der kantonalen Tarifformel interpoliert. Einkommen unter CHF 18 000 im Tarif A beziehungsweise unter CHF 26 000 im Tarif B bleiben von der Gemeindeeinkommenssteuer befreit.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addHeading('Anwendung des Gemeindesteuerfusses', { level: 3 });
  doc.addParagraph(
    'Der in Tabelle 1 ausgewiesene Frankenbetrag entspricht bereits dem Produkt aus einfacher Kantonssteuer und dem Gemeindesteuerfuss von 1,18. Die direkte Bundessteuer sowie allfällige Kirchensteuern werden separat erhoben und sind in den obigen Zahlen nicht enthalten.',
    { tagType: 'SteuerAbsatz' }
  );

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('4. Rechenbeispiel 1: Einzelhaushalt mit Berufsauslagen', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph(
    'Ausgangslage: Frau Mirjam Keller, ledig, wohnhaft am Lärchenweg 14 in Falkenried, arbeitet als Laborantin in einem 100-Prozent-Pensum. Ihr Nettolohn gemäss Lohnausweis beträgt CHF 89 400. Sie pendelt täglich mit dem Regionalzug (Generalabonnement Zone 1–4: CHF 2 180) und isst an 210 Arbeitstagen auswärts (CHF 3 150).',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addParagraph(
    'Im Jahr 2026 zahlte sie CHF 7 258 in die Säule 3a ein und bezahlte Krankenkassenprämien von CHF 4 920 (abzugsfähiges Maximum CHF 2 600). Zusätzlich weist sie eine berufliche Weiterbildung von CHF 1 840 sowie Sparzinsen von CHF 460 aus.',
    { tagType: 'SteuerAbsatz' }
  );

  const formula1 = doc.addFormula(
    'E_steuerbar = (89 400 + 460) − (2 180 + 3 150 + 2 682 + 7 258 + 2 600 + 1 840) = CHF 70 150',
    {
      alt: flawed ? null : 'Steuerbares Einkommen gleich 89 400 plus 460 minus Summe der Abzüge von 19 710 gleich 70 150 Franken',
    }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '17-002',
      page: formula1.pageIdx + 1,
      box: formula1.bbox,
      objectRef: formula1.node,
      where: 'Page 4 taxable income calculation <Formula> in Worked Example 1',
      why: 'The <Formula> structure element does not provide an /Alt attribute describing the mathematical expression.',
      repair: 'Add an /Alt attribute to the <Formula> tag with a spoken German text equivalent of the calculation.',
      personSupplies: 'Steuerbares Einkommen gleich 89 400 plus 460 minus Summe der Abzüge von 19 710 gleich 70 150 Franken',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Benign trap: Simple data table without row headers that needs none!
  const ex1Table = doc.addTable({
    caption: 'Tabelle 2: Aufstellung der Positionen im Rechenbeispiel 1 (Ziffern gemäss Steuererklärung)',
    colWidths: [68, 285, 134],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Ziffer', th: true, scope: 'Column' },
          { text: 'Bezeichnung der Position', th: true, scope: 'Column' },
          { text: 'Betrag (CHF)', th: true, scope: 'Column', omitScope: flawed, align: 'right' },
        ],
      },
      { cells: [{ text: '100' }, { text: 'Nettolohn aus Haupterwerb' }, { text: '+ 89 400', align: 'right' }] },
      { cells: [{ text: '310' }, { text: 'Zinserträge aus Sparkonten' }, { text: '+ 460', align: 'right' }] },
      { cells: [{ text: '410' }, { text: 'Fahrkosten öffentlicher Verkehr' }, { text: '− 2 180', align: 'right' }] },
      { cells: [{ text: '420' }, { text: 'Auswärtige Verpflegung (210 Tage × CHF 15)' }, { text: '− 3 150', align: 'right' }] },
      { cells: [{ text: '430' }, { text: 'Übrige Berufskosten (3 % von CHF 89 400)' }, { text: '− 2 682', align: 'right' }] },
      { cells: [{ text: '510' }, { text: 'Beitrag an die gebundene Vorsorge Säule 3a' }, { text: '− 7 258', align: 'right' }] },
      { cells: [{ text: '520' }, { text: 'Versicherungsprämienabzug (Pauschale Alleinstehende)' }, { text: '− 2 600', align: 'right' }] },
      { cells: [{ text: '540' }, { text: 'Berufsorientierte Weiterbildungskosten' }, { text: '− 1 840', align: 'right' }] },
      { cells: [{ text: '700' }, { text: 'Steuerbares Einkommen (abgerundet auf CHF 100)' }, { text: '70 100', align: 'right' }] },
    ],
  });

  if (flawed) {
    const targetCell = ex1Table.cellNodes.find((cn) => cn.r === 0 && cn.c === 2);
    doc.recordMistake({
      condition: '15-003',
      page: ex1Table.pageIdx + 1,
      box: targetCell.bbox,
      objectRef: targetCell.node,
      where: 'Page 4 Table 2 column header cell "Betrag (CHF)"',
      why: 'In Table 2 (which is not organized with Headers attributes and IDs), the <TH> cell "Betrag (CHF)" omits its /Scope attribute.',
      repair: 'Add /Scope /Column to the table attribute dictionary (/A) of the <TH> cell "Betrag (CHF)".',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addParagraph(
    'Ergebnis: Für das steuerbare Einkommen von CHF 70 100 im Tarif A ergibt die Interpolation zwischen CHF 50 000 (CHF 2 850) und CHF 75 000 (CHF 5 475) eine Gemeindesteuer von CHF 4 960. Dies entspricht einer effektiven Steuerbelastung von 7,08 Prozent des steuerbaren Einkommens.',
    { tagType: 'SteuerAbsatz' }
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('5. Rechenbeispiel 2: Verheiratetes Paar mit zwei Einkommen', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph(
    'Ausgangslage: Das Ehepaar Reto und Nadia Brünner, wohnhaft an der Bachgasse 7 in Falkenried, betreut ein schulpflichtiges Kind (Jahrgang 2016). Reto Brünner erzielt einen Nettolohn von CHF 96 000, Nadia Brünner arbeitet Teilzeit mit einem Nettolohn von CHF 42 000. Gemeinsame Vermögenserträge belaufen sich auf CHF 1 200.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addParagraph(
    'Die abzugsfähigen Berufsauslagen beider Ehegatten betragen zusammen CHF 10 400. Beide zahlen den Maximalbetrag in die Säule 3a ein (2 × CHF 7 258 = CHF 14 516). Der Versicherungsabzug beträgt CHF 5 200 plus CHF 700 für das Kind (= CHF 5 900). Hinzu kommen der Kinderabzug von CHF 6 700 sowie der Zweitverdienerabzug von CHF 13 900 (Maximalbetrag, da 50 % von CHF 42 000 darüber liegen).',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addParagraph(
    'Die Gesamtsumme der Abzüge beträgt CHF 51 416. Vom Brutto-Gesamteinkommen von CHF 139 200 verbleibt ein steuerbares Einkommen von CHF 87 784, abgerundet CHF 87 700. Im Tarif B ergibt sich eine Gemeindesteuer von CHF 5 082 (effektiver Steuersatz 5,79 Prozent).',
    { tagType: 'SteuerAbsatz' }
  );

  // Vector bar chart comparing effective tax rates from Table 1 (exact numerical agreement!)
  doc.addVectorFigure({
    height: 195,
    alt: 'Balkendiagramm der effektiven Gemeindesteuersätze 2026 für sechs Einkommensstufen von 30 000 bis 150 000 Franken: Tarif A steigt von 3,8 % über 5,7 %, 7,3 %, 8,7 % und 9,9 % auf 10,9 %; Tarif B steigt von 2,3 % über 3,7 %, 5,1 %, 6,3 % und 7,4 % auf 8,4 %.',
    caption: 'Abbildung 1: Vergleich der effektiven Gemeindesteuerbelastung (%) zwischen Tarif A (Alleinstehende) und Tarif B (Verheiratete) gemäss Tabelle 1.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      const padL = 44, padR = 16, padT = 26, padB = 34;
      const cw = w - padL - padR;
      const ch = h - padT - padB;
      const ox = x + padL;
      const oy = y + padB;

      // Chart frame & background
      p.pushOp(`q 0.98 0.985 0.995 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.80 0.83 0.88 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      // Y gridlines (0% to 12%)
      for (let pct = 0; pct <= 12; pct += 3) {
        const gy = oy + (pct / 12) * ch;
        p.pushOp(`q 0.86 0.88 0.91 RG 0.4 w ${fmtNum(ox)} ${fmtNum(gy)} m ${fmtNum(ox + cw)} ${fmtNum(gy)} l S Q`);
        const lbl = `${pct} %`;
        p.pushOp(`BT /F1 7.8 Tf 0.35 0.39 0.44 rg ${fmtNum(ox - 26)} ${fmtNum(gy - 2.5)} Td ${b.encode('F1', lbl)} Tj ET`);
      }

      const tiers = [
        { label: '30k', a: 3.8, bVal: 2.3 },
        { label: '50k', a: 5.7, bVal: 3.7 },
        { label: '75k', a: 7.3, bVal: 5.1 },
        { label: '100k', a: 8.7, bVal: 6.3 },
        { label: '125k', a: 9.9, bVal: 7.4 },
        { label: '150k', a: 10.9, bVal: 8.4 },
      ];
      const groupW = cw / tiers.length;
      const barW = Math.min(20, groupW * 0.32);

      tiers.forEach((t, idx) => {
        const gx = ox + idx * groupW + groupW * 0.16;
        const hA = (t.a / 12) * ch;
        const hB = (t.bVal / 12) * ch;
        p.pushOp(`q 0.10 0.23 0.39 rg ${fmtNum(gx)} ${fmtNum(oy)} ${fmtNum(barW)} ${fmtNum(hA)} re f Q`);
        p.pushOp(`q 0.68 0.22 0.14 rg ${fmtNum(gx + barW + 4)} ${fmtNum(oy)} ${fmtNum(barW)} ${fmtNum(hB)} re f Q`);
        p.pushOp(`BT /F1 7.6 Tf 0.20 0.23 0.27 rg ${fmtNum(gx + 6)} ${fmtNum(oy - 13)} Td ${b.encode('F1', t.label)} Tj ET`);
      });

      // Axes
      p.pushOp(`q 0.25 0.29 0.35 RG 0.8 w ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox)} ${fmtNum(oy + ch)} l ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox + cw)} ${fmtNum(oy)} l S Q`);

      // Legend
      const legY = y + h - 16;
      p.pushOp(`q 0.10 0.23 0.39 rg ${fmtNum(ox)} ${fmtNum(legY)} 10 8 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 14)} ${fmtNum(legY + 1)} Td ${b.encode('F1', 'Tarif A (Alleinstehende)')} Tj ET`);
      p.pushOp(`q 0.68 0.22 0.14 rg ${fmtNum(ox + 135)} ${fmtNum(legY)} 10 8 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 149)} ${fmtNum(legY + 1)} Td ${b.encode('F1', 'Tarif B (Verheiratete)')} Tj ET`);
    },
  });

  doc.addParagraph(
    'Der Vergleich verdeutlicht die progressive Wirkung beider Tarife: Zwischen CHF 30 000 und CHF 150 000 steigt der effektive Satz im Tarif A um 7,1 Prozentpunkte und im Tarif B um 6,1 Prozentpunkte.',
    { tagType: 'SteuerAbsatz' }
  );

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('6. Einspracheverfahren, Ratenzahlung und Auskunftsstelle', { level: 2, tagType: 'KapitelTitel', accentBar: true });
  doc.addParagraph([
    { text: 'Gegen die definitive Veranlagungsverfügung kann innert 30 Tagen nach Zustellung schriftlich und begründet Einsprache bei der Steuerverwaltung Gemeinde Falkenried erhoben werden. Die Frist beginnt am Tag nach der Eröffnung und steht während der gesetzlichen Gerichtsferien nicht still' },
    { text: '2', tag: flawed ? 'Span' : 'Reference', superscript: true },
    { text: '.' },
  ], { tagType: 'SteuerAbsatz' });

  if (flawed) {
    // Find the Span we just created for footnote 2 reference
    const p6Nodes = doc.docRoot.children[doc.docRoot.children.length - 1];
    const refSpan = p6Nodes.children.find((ch) => ch.type === 'Span');
    doc.recordMistake({
      condition: '19-002',
      page: refSpan.pageIdx + 1,
      box: refSpan.bbox,
      objectRef: refSpan,
      where: 'Page 6 superscript footnote reference "2" in section 6',
      why: 'The superscript footnote reference "2" is tagged as a generic <Span> instead of a <Reference> structure element.',
      repair: 'Change the structure type of the superscript footnote reference "2" from <Span> to <Reference>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addParagraph(
    'Steuerpflichtige mit vorübergehenden Liquiditätsengpässen können vor Fälligkeit eine Ratenzahlung in höchstens sechs Monatsraten beantragen. Ein schriftliches Gesuch mit Zahlungsvorschlag genügt; die Bewilligung erfolgt in der Regel innert zehn Arbeitstagen.',
    { tagType: 'SteuerAbsatz' }
  );

  doc.addHeading('Auskunftsstelle und Online-Formulare', { level: 3 });
  doc.addParagraph([
    { text: 'Steuerverwaltung Gemeinde Falkenried, Gemeindehausplatz 2, 3999 Falkenried. Schalteröffnungszeiten: Montag bis Donnerstag 08:30–11:45 Uhr und 14:00–17:00 Uhr, Freitag 08:00–14:00 Uhr. Elektronische Formulare stehen unter ' },
    { text: 'https://falkenried.example/steuern', linkUri: 'https://falkenried.example/steuern', linkContents: 'Steuerportal der Gemeinde Falkenried' },
    { text: ' bereit.' },
  ], { tagType: 'SteuerAbsatz' });

  doc.addFootnote({
    number: '2',
    text: 'Gemäss Art. 191 des kantonalen Steuergesetzes gilt im Einspracheverfahren kein Fristenstillstand; bei Postaufgabe am letzten Tag der Frist ist der Poststempel massgebend.',
    id: 'fn-tax-2',
  });

  return doc.finalize();
}
