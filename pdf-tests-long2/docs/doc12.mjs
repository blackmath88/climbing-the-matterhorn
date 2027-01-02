import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc12',
  slug: 'tannental-linie14',
  language: 'de',
  title: 'Verkehrsverbund Tannental — Fahrplan und Zonenplan Linie 14',
};

const FLAWS = {
  f_18_001: {
    condition: '18-001',
    where: 'Page 2, running header bar',
    why: 'The repeated running page header is tagged as P real content instead of a pagination Header artifact.',
    repair: 'Remove the P tag from the running header and mark it as an Artifact with Type Pagination and Subtype Header.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-001'],
  },
  f_13_004: {
    condition: '13-004',
    where: 'Page 2, Line 14 route schematic Figure',
    why: 'The Figure structure element lacks both Alt and ActualText attributes.',
    repair: 'Add an Alt description listing the six stops and three tariff zones of Bus Line 14.',
    personSupplies: 'Linienplan Buslinie 14: Bahnhof Tannental (Zone 10) über Marktplatz (Zone 10), Spital West (Zone 10), Werkhof Brücke (Zone 11), Forsthaus (Zone 11) bis Bergstation Hochwald (Zone 12).',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_13_003: {
    condition: '13-003',
    where: 'Page 2, caption text below the Line 14 route schematic',
    why: 'The figure caption is tagged as P instead of Caption.',
    repair: 'Change the structure element type of the caption from P to Caption.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006', '09-003'],
  },
  f_15_005: {
    condition: '15-005',
    where: 'Page 3, merged-header timetable table, departure cell "07:12" (Spital West / Montag–Freitag Frühkurs)',
    why: 'In a multi-level ColSpan/RowSpan timetable table, the data cell omits the Headers attribute so its governing day-group and direction headers are ambiguous.',
    repair: 'Add a Headers attribute referencing the stop row header ID and both column/sub-column header IDs.',
    personSupplies: 'th-stop3, th-mf, th-mf1',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_14_003: {
    condition: '14-003',
    where: 'Page 5, heading "Nachtzuschlag und Velomitnahme"',
    why: 'Numbered heading levels skip from H2 directly to H4 without an H3.',
    repair: 'Change the heading tag from H4 to H3.',
    personSupplies: 'Heading level H3',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_012: {
    condition: '28-012',
    where: 'Page 7, link annotation to vvt-tannental.example/echtzeit',
    why: 'The Link annotation dictionary omits a Contents alternate description.',
    repair: 'Add a Contents entry describing the live departures portal destination.',
    personSupplies: 'Echtzeit-Abfahrtsanzeige des Verkehrsverbunds Tannental',
    evidenceNeeded: 'file',
    acceptAlso: ['28-004'],
  },
};

export function buildDoc12(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Verkehrsverbund Tannental (VVT)',
    language: 'de',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 66, bottom: 56, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: true,
      multiStream: false,
      splitTextRuns: true,
      parentTreeKids: false,
      inheritedResources: false,
      roleMap: {
        LinieTitel: 'H2',
        FahrText: 'P',
      },
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Verkehrsverbund Tannental — Linie 14 (Bahnhof – Hochwald)',
        rightLabel: 'Fahrplanperiode 2027',
        footerLeft: 'Verkehrsverbund Tannental · Bahnhofplatz 3 · 3745 Tannental',
        pageWord: 'Seite',
        ofWord: 'von',
        accentColor: '#B32025',
        flaw18001Key: 'f_18_001',
      }),
  });

  // --- PAGE 1: Transit Guide Cover & Line Overview ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#B32025')} 50 738 495.28 54 re f Q`);
    ops.push(`q ${rgbFill('#F2F2F2')} 50 704 495.28 34 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('VERKEHRSVERBUND TANNENTAL (VVT) · REGIONALBUS', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#F7D2D4',
    x: 62,
    width: 470,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Fahrplan und Zonenplan Linie 14 (Tannental – Hochwald)', {
    font: 'sansBold',
    fontSize: 16,
    lineHeight: 20,
    color: '#FFFFFF',
    x: 62,
    width: 470,
    spaceBefore: 0,
    spaceAfter: 12,
  });
  doc.addParagraph('Gültig vom 13. Dezember 2026 bis 11. Dezember 2027 · Niederflur-Elektrobusse auf allen Kursen', {
    font: 'sans',
    fontSize: 8.5,
    lineHeight: 12,
    color: '#1E293B',
    x: 62,
    width: 470,
    spaceAfter: 16,
  });
  doc.cursorY = 684;

  doc.addParagraph([
    { text: 'Die Buslinie 14 verbindet im Viertelstundentakt den Bahnhof Tannental über das Spital West und die Werkhofbrücke mit der Bergstation Hochwald als oberem ' },
    { text: 'capolinea', lang: 'it', font: 'sansItalic' },
    { text: '. Sämtliche Kurse werden mit barrierefreien Batterie-Gelenkbussen betrieben und bieten stufenlosen Einstieg an allen sechs Haltestellen.' },
  ], { tagType: 'FahrText', fontSize: 10 });

  doc.addParagraph([
    { text: 'Vor Fahrtantritt lösen Fahrgäste ihr ' },
    { text: 'Billet', lang: 'fr', font: 'sansItalic' },
    { text: ' am Automaten an der Haltestelle, über die VVT-Mobilanwendung oder kontaktlos direkt beim Einstieg an der vorderen Türe.' },
  ], { tagType: 'FahrText', fontSize: 10 });

  doc.addHeading(2, 'Streckenkennzahlen Linie 14', { tagType: 'LinieTitel', color: '#B32025', accentBarColor: '#B32025' });
  doc.addTable(
    [
      ['Merkmal', 'Angabe'],
      ['Streckenlänge und Fahrzeit', '9,4 km · 24 Minuten von Bahnhof Tannental bis Bergstation Hochwald'],
      ['Durchfahrene Tarifzonen', 'Zone 10 (Kernzone), Zone 11 (Talhang), Zone 12 (Hochwald)'],
      ['Grundtakt Montag – Freitag', 'Alle 15 Minuten (05:30–20:30), danach alle 30 Minuten bis 00:15'],
      ['Grundtakt Samstag, Sonn- & Feiertage', 'Alle 20 Minuten (06:30–20:30), danach alle 30 Minuten bis 00:15'],
      ['Anschlussgarantie Bahnhof Tannental', 'Übergangszeit 6 Minuten auf Regionalexpress Richtung Hauptstadt'],
    ],
    {
      headerBg: '#B32025',
      stripeBg: '#F9F2F2',
      colWidths: [195, 300.28],
    }
  );

  // --- PAGE 2: Route Schematic Diagram (with 18-001 header, 13-004 missing Alt, 13-003 caption as P) ---
  doc.addPage();
  doc.addHeading(2, 'Linienverlauf und Tarifzonen 10 bis 12', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Die schematische Darstellung zeigt die sechs bedienten Haltestellen von West nach Ost sowie die beiden Zonengrenzen zwischen Spital West (Zone 10) und Werkhof Brücke (Zone 11) sowie zwischen Forsthaus (Zone 11) und Bergstation Hochwald (Zone 12).',
    { tagType: 'FahrText' }
  );

  doc.addFigure(
    495.28,
    170,
    (ops, x, yBottom, w, h, helpers) => {
      ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
      ops.push(`0.8 w ${rgbStroke('#CBD5E1')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
      helpers.emitText('sansBold', 9.5, x + 12, yBottom + h - 18, 'Linienplan Bus 14 — Haltestellen und Zonen', '#0F172A');

      // Zone background bands
      ops.push(`${rgbFill('#FDECEC')} ${fmtNum(x + 12)} ${fmtNum(yBottom + 24)} 230 110 re f`);
      ops.push(`${rgbFill('#F2F4F8')} ${fmtNum(x + 246)} ${fmtNum(yBottom + 24)} 152 110 re f`);
      ops.push(`${rgbFill('#EEF6F0')} ${fmtNum(x + 402)} ${fmtNum(yBottom + 24)} 81 110 re f`);
      helpers.emitText('sansBold', 8, x + 18, yBottom + 120, 'ZONE 10 (Kern)', '#B32025');
      helpers.emitText('sansBold', 8, x + 252, yBottom + 120, 'ZONE 11 (Talhang)', '#334155');
      helpers.emitText('sansBold', 8, x + 408, yBottom + 120, 'ZONE 12', '#1F6F43');

      // Route line
      const lineY = yBottom + 78;
      ops.push(`3 w ${rgbStroke('#B32025')} ${fmtNum(x + 36)} ${fmtNum(lineY)} m ${fmtNum(x + 444)} ${fmtNum(lineY)} l S`);

      const stops = [
        { name: 'Bahnhof', sub: '0 min', sx: x + 36 },
        { name: 'Marktplatz', sub: '5 min', sx: x + 116 },
        { name: 'Spital West', sub: '10 min', sx: x + 196 },
        { name: 'Werkhof', sub: '15 min', sx: x + 282 },
        { name: 'Forsthaus', sub: '19 min', sx: x + 360 },
        { name: 'Hochwald', sub: '24 min', sx: x + 444 },
      ];
      for (const st of stops) {
        ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(st.sx - 5)} ${fmtNum(lineY - 5)} 10 10 re f`);
        ops.push(`1.6 w ${rgbStroke('#B32025')} ${fmtNum(st.sx - 5)} ${fmtNum(lineY - 5)} 10 10 re S`);
        const nw = helpers.measureText('sansBold', st.name, 7.8);
        helpers.emitText('sansBold', 7.8, st.sx - nw / 2, lineY - 22, st.name, '#0F172A');
        const sw = helpers.measureText('sans', st.sub, 7.2);
        helpers.emitText('sans', 7.2, st.sx - sw / 2, lineY - 34, st.sub, '#475569');
      }
    },
    {
      alt: 'Linienplan Buslinie 14: Bahnhof Tannental (0 min, Zone 10), Marktplatz (5 min, Zone 10), Spital West (10 min, Zone 10), Werkhof Brücke (15 min, Zone 11), Forsthaus (19 min, Zone 11), Bergstation Hochwald (24 min, Zone 12).',
      caption: 'Abbildung 1: Haltestellenfolge, Fahrzeiten ab Bahnhof Tannental und Tarifzonen der Linie 14.',
      flaw13004: 'f_13_004',
      flaw13003: 'f_13_003',
    }
  );

  // --- PAGE 3: Merged-Header Timetable (with Flaw 15-005 missing /Headers on cell "07:12") ---
  doc.addPage();
  doc.addHeading(2, 'Auszug Morgenfahrplan Richtung Bergstation Hochwald', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Alle Zeiten im 24-Stunden-Format. Die Tabelle fasst die ersten zwei Morgenkurse an Werktagen (Montag–Freitag) sowie an Wochenenden (Samstag/Sonntag) zusammen:',
    { tagType: 'FahrText' }
  );

  doc.addTable(
    [
      [
        { text: 'Haltestelle', header: true, rowSpan: 2, id: 'th-stop', scope: 'Column' },
        { text: 'Montag – Freitag', header: true, colSpan: 2, id: 'th-mf', scope: 'Column', align: 'center' },
        { text: 'Samstag & Sonntag', header: true, colSpan: 2, id: 'th-we', scope: 'Column', align: 'center' },
      ],
      [
        { text: 'Kurs 1401', header: true, id: 'th-mf1', scope: 'Column', align: 'center' },
        { text: 'Kurs 1403', header: true, id: 'th-mf2', scope: 'Column', align: 'center' },
        { text: 'Kurs 1451', header: true, id: 'th-we1', scope: 'Column', align: 'center' },
        { text: 'Kurs 1453', header: true, id: 'th-we2', scope: 'Column', align: 'center' },
      ],
      [
        { text: 'Bahnhof Tannental (Abfahrt)', header: true, scope: 'Row', id: 'th-s1', bg: '#F9F2F2' },
        { text: '07:02', align: 'center', headers: ['th-s1', 'th-mf', 'th-mf1'] },
        { text: '07:17', align: 'center', headers: ['th-s1', 'th-mf', 'th-mf2'] },
        { text: '07:30', align: 'center', headers: ['th-s1', 'th-we', 'th-we1'] },
        { text: '07:50', align: 'center', headers: ['th-s1', 'th-we', 'th-we2'] },
      ],
      [
        { text: 'Marktplatz', header: true, scope: 'Row', id: 'th-s2', bg: '#FFFFFF' },
        { text: '07:07', align: 'center', headers: ['th-s2', 'th-mf', 'th-mf1'] },
        { text: '07:22', align: 'center', headers: ['th-s2', 'th-mf', 'th-mf2'] },
        { text: '07:35', align: 'center', headers: ['th-s2', 'th-we', 'th-we1'] },
        { text: '07:55', align: 'center', headers: ['th-s2', 'th-we', 'th-we2'] },
      ],
      [
        { text: 'Spital West', header: true, scope: 'Row', id: 'th-s3', bg: '#F9F2F2' },
        { text: '07:12', align: 'center', headers: ['th-s3', 'th-mf', 'th-mf1'], flawKey: 'f_15_005' },
        { text: '07:27', align: 'center', headers: ['th-s3', 'th-mf', 'th-mf2'] },
        { text: '07:40', align: 'center', headers: ['th-s3', 'th-we', 'th-we1'] },
        { text: '08:00', align: 'center', headers: ['th-s3', 'th-we', 'th-we2'] },
      ],
      [
        { text: 'Werkhof Brücke', header: true, scope: 'Row', id: 'th-s4', bg: '#FFFFFF' },
        { text: '07:17', align: 'center', headers: ['th-s4', 'th-mf', 'th-mf1'] },
        { text: '07:32', align: 'center', headers: ['th-s4', 'th-mf', 'th-mf2'] },
        { text: '07:45', align: 'center', headers: ['th-s4', 'th-we', 'th-we1'] },
        { text: '08:05', align: 'center', headers: ['th-s4', 'th-we', 'th-we2'] },
      ],
      [
        { text: 'Forsthaus', header: true, scope: 'Row', id: 'th-s5', bg: '#F9F2F2' },
        { text: '07:21', align: 'center', headers: ['th-s5', 'th-mf', 'th-mf1'] },
        { text: '07:36', align: 'center', headers: ['th-s5', 'th-mf', 'th-mf2'] },
        { text: '07:49', align: 'center', headers: ['th-s5', 'th-we', 'th-we1'] },
        { text: '08:09', align: 'center', headers: ['th-s5', 'th-we', 'th-we2'] },
      ],
      [
        { text: 'Bergstation Hochwald (Ankunft)', header: true, scope: 'Row', id: 'th-s6', bg: '#FFFFFF' },
        { text: '07:26', align: 'center', headers: ['th-s6', 'th-mf', 'th-mf1'] },
        { text: '07:41', align: 'center', headers: ['th-s6', 'th-mf', 'th-mf2'] },
        { text: '07:54', align: 'center', headers: ['th-s6', 'th-we', 'th-we1'] },
        { text: '08:14', align: 'center', headers: ['th-s6', 'th-we', 'th-we2'] },
      ],
    ],
    {
      headerRowCount: 2,
      headerBg: '#B32025',
      stripeBg: '#F9F2F2',
      font: 'mono',
      boldFont: 'sansBold',
      colWidths: [195.28, 75, 75, 75, 75],
    }
  );

  // --- PAGE 4: Fare Zone Matrix ---
  doc.addPage();
  doc.addHeading(2, 'Zonentarife und Mehrfahrtenkarten 2027', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addTable(
    [
      ['Geltungsbereich', 'Einzelfahrt (CHF)', 'Tageskarte (CHF)', 'Monatsabo (CHF)'],
      ['1 Zone (z. B. Zone 10 Kernzone)', '2.80', '5.60', '62.00'],
      ['2 Zonen (Zone 10 + 11)', '4.40', '8.80', '89.00'],
      ['3 Zonen (Gesamtstrecke 10–12)', '6.00', '12.00', '118.00'],
      ['Ermässigt (Halbtax / Jugend bis 16)', '50 % Rabatt', '50 % Rabatt', '25 % Rabatt'],
    ],
    {
      headerBg: '#B32025',
      stripeBg: '#F9F2F2',
      colWidths: [205.28, 95, 95, 100],
    }
  );

  // --- PAGE 5: Night Surcharge & Bike Rules (with Flaw 14-003 H2 -> H4 skip) ---
  doc.addPage();
  doc.addHeading(2, 'Beförderungsbestimmungen und Sonderleistungen', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Kinder unter sechs Jahren sowie Begleitpersonen von Reisenden mit Ausweis für Reisende mit einer Behinderung fahren auf allen Linien des Verkehrsverbunds Tannental kostenlos mit.',
    { tagType: 'FahrText' }
  );

  doc.addHeading(3, 'Nachtzuschlag und Velomitnahme', {
    color: '#B32025',
    flaw14003: 'f_14_003',
    skipTo: 'H4',
  });
  doc.addList(
    [
      'Nachtkurse am Freitag- und Samstagabend ab 00:30 Uhr erfordern keinen separaten Nachtzuschlag mehr.',
      'Velos werden ausserhalb der Hauptverkehrszeiten (07:00–08:30 und 16:30–18:30 Uhr) im Mehrzweckabteil transportiert.',
      'Rollstühle und Kinderwagen haben im Mehrzweckabteil jederzeit Vorrang vor Velos und Gepäck.',
    ],
    { ordered: false, lblColor: '#B32025' }
  );

  // --- PAGE 6: Lost & Found Inquiry Form ---
  doc.addPage();
  doc.addHeading(2, 'Fundbüro-Meldung für vergessene Gegenstände', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Haben Sie im Bus der Linie 14 einen Gegenstand liegen lassen? Füllen Sie diese Meldung aus und geben Sie sie am Kundenschalter Bahnhof Tannental ab.',
    { tagType: 'FahrText' }
  );
  doc.addFormField('Vorname und Nachname', 'vvt_fund_name', { tu: 'Vorname und Nachname der meldenden Person' });
  doc.addFormField('Datum, ungefähre Uhrzeit und Fahrtrichtung', 'vvt_fund_fahrt', { tu: 'Datum, Uhrzeit und Fahrtrichtung der Busfahrt' });
  doc.addFormField('Beschreibung des Gegenstands', 'vvt_fund_obj', { tu: 'Genaue Beschreibung des vergessenen Gegenstands', fieldHeight: 34 });

  // --- PAGE 7: Customer Service & Live Departures Link (with Flaw 28-012 Link missing /Contents) ---
  doc.addPage();
  doc.addHeading(2, 'Kundencenter und Echtzeit-Abfahrten', {
    tagType: 'LinieTitel',
    color: '#B32025',
    accentBarColor: '#B32025',
    spaceBefore: 0,
  });
  doc.addParagraph([
    { text: 'Baustellenumleitungen, Winterdienstmeldungen und die minutengenaue Abfahrtstafel jeder Haltestelle finden Sie auf der ' },
    {
      text: 'Echtzeit-Abfahrtsanzeige des Verkehrsverbunds Tannental',
      link: {
        url: 'https://vvt-tannental.example/echtzeit',
        alt: 'Echtzeit-Abfahrtsanzeige des Verkehrsverbunds Tannental',
      },
      flawKey: 'f_28_012',
    },
    { text: '.' },
  ], { tagType: 'FahrText' });

  doc.addParagraph(
    'VVT Kundencenter · Bahnhofplatz 3 · 3745 Tannental\nÖffnungszeiten: Mo–Fr 07:30–18:30, Sa 08:30–13:00 · Telefon: +41 33 555 14 00',
    { tagType: 'FahrText', bgColor: '#F2F2F2', borderColor: '#B32025', pad: 10 }
  );

  return doc.finalize();
}
