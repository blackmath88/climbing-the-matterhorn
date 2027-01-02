import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc07',
  slug: 'auenbach-tarife',
  language: 'de',
  title: 'Stadtwerke Auenbach — Tarifverzeichnis Wasser und Fernwärme 2027',
};

const FLAWS = {
  f_02_001: {
    condition: '02-001',
    where: 'StructTreeRoot RoleMap dictionary entry "TarifHinweis"',
    why: 'The non-standard RoleMap entry TarifHinweis maps to UnmappedBlock, which does not terminate at a standard PDF/UA-1 structure type.',
    repair: 'Map TarifHinweis in RoleMap to a standard structure type such as P or remove the invalid entry.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_15_005: {
    condition: '15-005',
    where: 'Page 2, merged-header water & district-heating tariff table, data cell "CHF 2.45" (Haushalt / Arbeitspreis Sommer)',
    why: 'In a complex table with multi-level ColSpan and RowSpan headers, the data cell omits the Headers attribute so its governing headers cannot be unambiguously determined.',
    repair: 'Add a Headers attribute referencing the IDs of both governing header cells (row group and column/sub-column headers).',
    personSupplies: 'th-kat, th-arb, th-sommer',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_17_001: {
    condition: '17-001',
    where: 'Page 3, annual district-heating billing equation',
    why: 'The mathematical billing formula is tagged as P instead of Formula.',
    repair: 'Change the structure element type from P to Formula and supply an Alt reading of the equation.',
    personSupplies: 'Jahreskosten gleich Grundpreis mal Anschlussleistung plus Arbeitspreis mal Verbrauch in Megawattstunden',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_01_006: {
    condition: '01-006',
    where: 'Page 4, connection-fee table, column header "Anschlussgrösse"',
    why: 'The column header TH carries Scope Row instead of Scope Column, which is semantically inappropriate for its role.',
    repair: 'Change the Scope attribute on the TH element from Row to Column.',
    personSupplies: 'Column',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['15-005'],
  },
  f_09_004: {
    condition: '09-004',
    where: 'Page 5, meter-rental table, first data cell in row "DN 20 (Standard)"',
    why: 'A TD structure element is placed directly under Table without an enclosing TR element, violating ISO 32000-1 Table 337.',
    repair: 'Move the TD structure element inside the corresponding TR element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_17_002: {
    condition: '17-002',
    where: 'Page 5, Formula element showing water consumption cost calculation',
    why: 'The Formula structure element omits the required Alt attribute.',
    repair: 'Add a spoken Alt attribute describing the water cost calculation formula.',
    personSupplies: 'Wasserkosten gleich Zählergebühr plus Verbrauchsmenge in Kubikmetern mal Kubikmeterpreis',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc07(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Stadtwerke Auenbach AG',
    language: 'de',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      winAnsi: true,
      inheritedResources: true,
      parentTreeKids: false,
      roleMap: mode === 'flawed'
        ? { TarifBox: 'P', TarifHinweis: 'UnmappedBlock' }
        : { TarifBox: 'P' },
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Stadtwerke Auenbach — Tarifverzeichnis 2027',
        rightLabel: 'Wasser & Fernwärme · Gültig ab 1.1.2027',
        footerLeft: 'Stadtwerke Auenbach AG · Werkstrasse 6 · 5412 Auenbach',
        pageWord: 'Seite',
        ofWord: 'von',
        accentColor: '#1D4E89',
      }),
  });

  if (doc.hasFlaw('f_02_001')) {
    doc._metaMistakes = [{ flawKey: 'f_02_001', target: 'rolemap' }];
  }

  // --- PAGE 1: Tariff Schedule Cover & Principles ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#1D4E89')} 50 738 495.28 54 re f Q`);
    ops.push(`q ${rgbFill('#EBF3FA')} 50 704 495.28 34 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('STADTWERKE AUENBACH AG · VERSORGUNGSBETRIEBE', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#C7DDF5',
    x: 62,
    width: 470,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Tarifverzeichnis Trinkwasser und Fernwärme 2027', {
    font: 'sansBold',
    fontSize: 16.5,
    lineHeight: 20,
    color: '#FFFFFF',
    x: 62,
    width: 470,
    spaceBefore: 0,
    spaceAfter: 12,
  });
  doc.addParagraph('Alle Preise in CHF inkl. 8,1 % MWST (Trinkwasser: 2,6 % reduzierter Satz) · Beschluss des Verwaltungsrats vom 3. November 2026', {
    font: 'sans',
    fontSize: 8.3,
    lineHeight: 12,
    color: '#1E293B',
    x: 62,
    width: 470,
    spaceAfter: 16,
  });
  doc.cursorY = 684;

  doc.addParagraph(
    'Die Stadtwerke Auenbach versorgen 6 400 Haushalte und 310 Gewerbebetriebe in der Gemeinde Auenbach sowie im Ortsteil Oberau mit quellfrischem Trinkwasser aus dem Brunnenfeld Ried und mit klimafreundlicher Fernwärme aus dem Holzschnitzelheizwerk Auenbach.',
    { tagType: 'TarifBox', fontSize: 10 }
  );
  doc.addParagraph(
    'Für das Kalenderjahr 2027 bleiben die Trinkwasserpreise unverändert. Im Bereich Fernwärme sinkt der Arbeitspreis im Sommertarif um 4,2 Prozent dank der neuen Wärmerückgewinnung aus dem Hallenbad Auenbach.',
    { tagType: 'TarifBox', fontSize: 10 }
  );

  doc.addHeading(2, 'Übersicht der Versorgungsgebiete', { color: '#1D4E89', accentBarColor: '#1D4E89' });
  doc.addTable(
    [
      ['Sparte', 'Versorgte Liegenschaften', 'Jahresabgabe 2026', 'Primärquelle'],
      ['Trinkwasser', '6 710 Anschlüsse', '1,18 Mio. m3', 'Grundwasser Ried & Quellfassung Berg'],
      ['Fernwärme Netz Nord', '420 Gebäude', '18 400 MWh', 'Holzschnitzelheizwerk Auenbach'],
      ['Fernwärme Netz Süd', '195 Gebäude', '7 900 MWh', 'Abwärme Kläranlage & Wärmepumpe'],
    ],
    {
      headerBg: '#1D4E89',
      stripeBg: '#EBF3FA',
      colWidths: [120, 115, 95, 165.28],
    }
  );

  doc.addParagraph([
    { text: 'Seit Oktober 2026 rüsten wir schrittweise sämtliche Grossbezüger mit einem fernauslesbaren ' },
    { text: 'Smart Meter', lang: 'en', font: 'sansItalic' },
    { text: ' aus, der Verbrauchsspitzen viertelstündlich erfasst und Leckagen frühzeitig meldet.' },
  ]);

  // --- PAGE 2: Merged-Header Multi-Level Tariff Table (with Flaw 15-005 missing /Headers) ---
  doc.addPage();
  doc.addHeading(2, 'Kombinierte Tarifmatrix Trinkwasser & Fernwärme 2027', { color: '#1D4E89', accentBarColor: '#1D4E89', spaceBefore: 0 });
  doc.addParagraph(
    'Die nachfolgende Tabelle weist die Grund- und Arbeitspreise nach Kundengruppe sowie nach Saison aus. Die mehrstufigen Spaltenüberschriften trennen Grundgebühr, Arbeitspreis Sommer (April–September) und Arbeitspreis Winter (Oktober–März).',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      [
        { text: 'Kundengruppe', header: true, rowSpan: 2, id: 'th-kat', scope: 'Column' },
        { text: 'Trinkwasser (pro m3)', header: true, colSpan: 2, id: 'th-tw', scope: 'Column', align: 'center' },
        { text: 'Fernwärme (pro kWh)', header: true, colSpan: 2, id: 'th-fw', scope: 'Column', align: 'center' },
      ],
      [
        { text: 'Grundpreis / Jahr', header: true, id: 'th-tw-g', scope: 'Column', align: 'right' },
        { text: 'Arbeitspreis', header: true, id: 'th-tw-a', scope: 'Column', align: 'right' },
        { text: 'Sommer (Apr–Sep)', header: true, id: 'th-fw-s', scope: 'Column', align: 'right' },
        { text: 'Winter (Okt–Mrz)', header: true, id: 'th-fw-w', scope: 'Column', align: 'right' },
      ],
      [
        { text: 'Haushalt (Einfamilienhaus)', header: true, scope: 'Row', id: 'th-r1', bg: '#EBF3FA' },
        { text: 'CHF 144.00', align: 'right', headers: ['th-r1', 'th-tw', 'th-tw-g'] },
        { text: 'CHF 2.45', align: 'right', headers: ['th-r1', 'th-tw', 'th-tw-a'], flawKey: 'f_15_005' },
        { text: 'CHF 0.114', align: 'right', headers: ['th-r1', 'th-fw', 'th-fw-s'] },
        { text: 'CHF 0.142', align: 'right', headers: ['th-r1', 'th-fw', 'th-fw-w'] },
      ],
      [
        { text: 'Mehrfamilienhaus (ab 4 Whg.)', header: true, scope: 'Row', id: 'th-r2', bg: '#FFFFFF' },
        { text: 'CHF 260.00', align: 'right', headers: ['th-r2', 'th-tw', 'th-tw-g'] },
        { text: 'CHF 2.30', align: 'right', headers: ['th-r2', 'th-tw', 'th-tw-a'] },
        { text: 'CHF 0.108', align: 'right', headers: ['th-r2', 'th-fw', 'th-fw-s'] },
        { text: 'CHF 0.135', align: 'right', headers: ['th-r2', 'th-fw', 'th-fw-w'] },
      ],
      [
        { text: 'Gewerbe & Dienstleistung', header: true, scope: 'Row', id: 'th-r3', bg: '#EBF3FA' },
        { text: 'CHF 380.00', align: 'right', headers: ['th-r3', 'th-tw', 'th-tw-g'] },
        { text: 'CHF 2.15', align: 'right', headers: ['th-r3', 'th-tw', 'th-tw-a'] },
        { text: 'CHF 0.102', align: 'right', headers: ['th-r3', 'th-fw', 'th-fw-s'] },
        { text: 'CHF 0.128', align: 'right', headers: ['th-r3', 'th-fw', 'th-fw-w'] },
      ],
      [
        { text: 'Öffentliche Bauten & Schulen', header: true, scope: 'Row', id: 'th-r4', bg: '#FFFFFF' },
        { text: 'CHF 310.00', align: 'right', headers: ['th-r4', 'th-tw', 'th-tw-g'] },
        { text: 'CHF 2.10', align: 'right', headers: ['th-r4', 'th-tw', 'th-tw-a'] },
        { text: 'CHF 0.098', align: 'right', headers: ['th-r4', 'th-fw', 'th-fw-s'] },
        { text: 'CHF 0.122', align: 'right', headers: ['th-r4', 'th-fw', 'th-fw-w'] },
      ],
    ],
    {
      headerRowCount: 2,
      headerBg: '#1D4E89',
      stripeBg: '#F8FAFC',
      colWidths: [175.28, 80, 80, 80, 80],
    }
  );

  doc.addParagraph(
    'Hinweis zur Leistungskomponente Fernwärme: Zusätzlich zum saisonalen Arbeitspreis wird eine jährliche Leistungspauschale von CHF 68.00 pro installiertem Kilowatt Anschlussleistung erhoben.',
    { fontSize: 9.2, color: '#334155' }
  );

  // --- PAGE 3: Billing Formula & Worked Examples (with Flaw 17-001 Formula tagged as P) ---
  doc.addPage();
  doc.addHeading(2, 'Berechnung der Jahresrechnung Fernwärme', { color: '#1D4E89', accentBarColor: '#1D4E89', spaceBefore: 0 });
  doc.addParagraph(
    'Die jährlichen Gesamtkosten für den Bezug von Fernwärme setzen sich aus der vertraglich vereinbarten Anschlussleistung sowie dem gemessenen Wärmeenergieverbrauch in Sommer- und Wintermonaten zusammen:',
    { spaceAfter: 8 }
  );

  doc.addFormula(
    'K_jahr = (P_anschluss * 68.00) + (E_sommer * p_s) + (E_winter * p_w)',
    'Jahreskosten gleich Anschlussleistung mal 68 Franken plus Sommerverbrauch mal Sommerpreis plus Winterverbrauch mal Winterpreis',
    { flaw17001: 'f_17_001' }
  );

  doc.addHeading(3, 'Rechenbeispiel Einfamilienhaus (12 kW, 11 000 kWh/Jahr)', { color: '#1D4E89' });
  doc.addList(
    [
      'Leistungspauschale: 12 kW × CHF 68.00 = CHF 816.00 pro Jahr',
      'Sommerverbrauch (2 500 kWh × CHF 0.114): CHF 285.00',
      'Winterverbrauch (8 500 kWh × CHF 0.142): CHF 1 207.00',
      'Gesamtbetrag inkl. 8,1 % MWST: CHF 2 308.00 (entspricht CHF 192.33 pro Monat)',
    ],
    { ordered: false, lblColor: '#1D4E89' }
  );

  doc.addHeading(2, 'Abschlagszahlungen und Jahresabrechnung', { color: '#1D4E89', accentBarColor: '#1D4E89' });
  doc.addParagraph(
    'Kundinnen und Kunden erhalten dreimal jährlich (März, Juli, November) eine Akontorechnung auf Basis des Vorjahresverbrauchs. Die Hauptablesung sämtlicher Wasser- und Wärmezähler erfolgt zwischen dem 1. und 15. Dezember; die Schlussabrechnung wird Mitte Januar versandt.',
    { spaceAfter: 8 }
  );

  // --- PAGE 4: Connection Fees (with Flaw 01-006 wrong Scope on TH) ---
  doc.addPage();
  doc.addHeading(2, 'Einmalige Anschlussbeiträge bei Neubauten', { color: '#1D4E89', accentBarColor: '#1D4E89', spaceBefore: 0 });
  doc.addParagraph(
    'Für den erstmaligen Anschluss einer Liegenschaft an das Trinkwasser- oder Fernwärmenetz der Stadtwerke Auenbach gelten die nachstehenden pauschalen Netzanschlussbeiträge inklusive Hauseinführung bis zwei Meter hinter der Grundstücksgrenze.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      [
        { text: 'Anschlussgrösse', header: true, scope: 'Column', flawKey: 'f_01_006' },
        { text: 'Typische Nutzung', header: true, scope: 'Column' },
        { text: 'Trinkwasser (CHF)', header: true, scope: 'Column', align: 'right' },
        { text: 'Fernwärme (CHF)', header: true, scope: 'Column', align: 'right' },
      ],
      ['Bis 15 kW / DN 25', 'Einfamilienhaus, Doppelhaus', { text: '4 200.00', align: 'right' }, { text: '8 900.00', align: 'right' }],
      ['16 bis 40 kW / DN 32', 'Mehrfamilienhaus (4–8 Whg.)', { text: '6 800.00', align: 'right' }, { text: '13 500.00', align: 'right' }],
      ['41 bis 100 kW / DN 50', 'Wohnüberbauung, KMU', { text: '11 400.00', align: 'right' }, { text: '21 800.00', align: 'right' }],
      ['Über 100 kW / DN 80', 'Industriebetrieb, Schulhaus', { text: 'Nach Offerte', align: 'right' }, { text: 'Nach Offerte', align: 'right' }],
    ],
    {
      headerBg: '#1D4E89',
      stripeBg: '#EBF3FA',
      colWidths: [120, 175.28, 100, 100],
    }
  );

  doc.addHeading(3, 'Förderbeitrag beim Heizungsersatz', { color: '#1D4E89' });
  doc.addParagraph(
    'Wer eine bestehende Öl- oder Gasheizung stilllegt und direkt an das Fernwärmenetz Auenbach anschliesst, erhält eine einmalige Gutschrift von CHF 2 500.00 auf den Netzanschlussbeitrag. Das Gesuch ist vor Baubeginn einzureichen.',
    { spaceAfter: 8 }
  );

  // --- PAGE 5: Meter Rentals & Water Formula (with Flaw 09-004 TD under Table & Flaw 17-002 Formula missing Alt) ---
  doc.addPage();
  doc.addHeading(2, 'Zählermieten und Nebenleistungen', { color: '#1D4E89', accentBarColor: '#1D4E89', spaceBefore: 0 });
  doc.addParagraph(
    'Alle Wasserzähler bleiben im Eigentum der Stadtwerke Auenbach und werden alle zwölf Jahre kostenlos geeicht oder ersetzt. Die jährliche Zählermiete richtet sich nach der Nennweite:',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Zählergrösse', 'Nenndurchfluss Q3', 'Jahresmiete (CHF)'],
      [{ text: 'DN 20 (Standard)', flawKey: 'f_09_004' }, '4,0 m3/h', '36.00'],
      ['DN 25 (Mehrfamilienhaus)', '6,3 m3/h', '54.00'],
      ['DN 40 (Gewerbe)', '16,0 m3/h', '96.00'],
      ['Bauwasserzähler (pro Monat)', '4,0 m3/h', '28.00'],
    ],
    {
      headerBg: '#1D4E89',
      stripeBg: '#EBF3FA',
      colWidths: [195, 150, 150.28],
    }
  );

  doc.addHeading(3, 'Berechnungsformel Trinkwasser-Jahreskosten', { color: '#1D4E89' });
  doc.addFormula(
    'K_wasser = G_grund + M_zaehler + (V_m3 * p_m3)',
    'Wasserkosten gleich Grundpreis plus Zählermiete plus Verbrauchsmenge in Kubikmetern mal Kubikmeterpreis',
    { flaw17002: 'f_17_002' }
  );

  // --- PAGE 6: Service Standards & Contact ---
  doc.addPage();
  doc.addHeading(2, 'Kundendienst, Störungsmeldungen und Qualität', { color: '#1D4E89', accentBarColor: '#1D4E89', spaceBefore: 0 });
  doc.addParagraph(
    'Die Stadtwerke Auenbach unterhalten einen 24-Stunden-Pikettdienst für Rohrbrüche, Druckabfälle und Unterbrüche im Fernwärmenetz. Die Trinkwasserqualität wird viermal jährlich durch das akkreditierte Laboratorium Auenbach mikrobiologisch und chemisch geprüft; die Gesamthärte beträgt 18,4 °fH (mittelhart).',
    { spaceAfter: 8 }
  );

  doc.addParagraph([
    { text: 'Aktuelle Wasseranalysewerte, Anschlussgesuche sowie der Online-Tarifrechner stehen rund um die Uhr im ' },
    {
      text: 'Kundenportal der Stadtwerke Auenbach',
      link: {
        url: 'https://stadtwerke-auenbach.example/tarife-2027',
        alt: 'Kundenportal und Tarifrechner der Stadtwerke Auenbach',
      },
    },
    { text: ' bereit.' },
  ]);

  doc.addParagraph(
    'Stadtwerke Auenbach AG · Werkstrasse 6 · 5412 Auenbach\nKundendienst (Mo–Fr 08:00–17:00): +41 56 555 12 00 · Störungsdienst 24 h: +41 56 555 12 99',
    { bgColor: '#EBF3FA', borderColor: '#1D4E89', pad: 10 }
  );

  return doc.finalize();
}
