import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc09',
  slug: 'ponte-chiara-parcheggi',
  language: 'it',
  title: 'Città di Ponte Chiara — Mappa dei Parcheggi e Zone a Traffico Limitato',
};

const FLAWS = {
  f_02_003: {
    condition: '02-003',
    where: 'StructTreeRoot RoleMap dictionary entries ZonaBox and MappaBox',
    why: 'A circular RoleMap cycle exists between ZonaBox and MappaBox.',
    repair: 'Remove the circular mapping so every non-standard structure type terminates at a standard type.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['02-001'],
  },
  f_02_004: {
    condition: '02-004',
    where: 'StructTreeRoot RoleMap dictionary entry H3',
    why: 'The standard structure type H3 is remapped to H2 in RoleMap.',
    repair: 'Remove the H3 entry from the RoleMap dictionary.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_13_008: {
    condition: '13-008',
    where: 'Page 2, stylized vector signage emblem "ZTL-A"',
    why: 'The Figure represents text ("ZTL-A") intended to be consumed primarily as text, but lacks an ActualText attribute and only provides a shape-based Alt.',
    repair: 'Provide ActualText "ZTL-A" on the Figure structure element.',
    personSupplies: 'ZTL-A',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['13-005'],
  },
  f_04_001: {
    condition: '04-001',
    where: 'Page 3, color-coded access status indicator for Zona ZTL-A (red badge without semantic text)',
    why: 'Access restriction status is conveyed visually by red background color and a single letter "R", without semantic ActualText explaining "Accesso riservato ai residenti".',
    repair: 'Add ActualText "Accesso riservato ai residenti (rosso)" to the structure element so meaning is not conveyed by color alone.',
    personSupplies: 'Accesso riservato ai residenti (rosso)',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_30_002: {
    condition: '30-002',
    where: 'Page 4, repeated parking-disc Form XObject referenced twice on the same page',
    why: 'A Form XObject containing marked-content with an MCID is referenced more than once.',
    repair: 'Mark the repeated decorative Form XObject as an Artifact without MCIDs or emit separate XObjects with distinct MCIDs.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_15_004: {
    condition: '15-004',
    where: 'Page 5, two-column municipal mobility office contact layout block',
    why: 'Non-tabular two-column address and office-hours text is tagged as a Table structure element for visual layout.',
    repair: 'Replace the Table/TR/TD layout tags with Div and P structure elements.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
};

export function buildDoc09(fonts, mode) {
  const roleMap = {
    MappaTitolo: 'H2',
    TestoGuida: 'P',
  };
  if (mode === 'flawed') {
    roleMap.ZonaBox = 'MappaBox';
    roleMap.MappaBox = 'ZonaBox';
    roleMap.H3 = 'H2';
  }

  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Assessorato alla Mobilità — Città di Ponte Chiara',
    language: 'it',
    mode,
    fonts,
    flaws: FLAWS,
    pageWidth: 841.89, // Landscape A4!
    pageHeight: 595.28,
    margins: { top: 62, bottom: 52, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: true,
      multiStream: false,
      parentTreeKids: false,
      inheritedResources: false,
      roleMap,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Città di Ponte Chiara — Mappa dei Parcheggi e ZTL 2027',
        rightLabel: 'Formato Panoramico · Mobilità Urbana',
        footerLeft: 'Città di Ponte Chiara · Ufficio Mobilità · Corso del Ponte 9 · 2190 Ponte Chiara',
        pageWord: 'Pagina',
        ofWord: 'di',
        accentColor: '#1C6B48',
      }),
  });

  doc._metaMistakes = [];
  if (doc.hasFlaw('f_02_003')) doc._metaMistakes.push({ flawKey: 'f_02_003', target: 'rolemap' });
  if (doc.hasFlaw('f_02_004')) doc._metaMistakes.push({ flawKey: 'f_02_004', target: 'rolemap' });

  // Nested Form XObject for map pin motif (present in both correct & flawed!)
  const pinInnerId = doc.addFormXObject(
    'PinCore',
    16,
    16,
    `/Artifact BMC\nq ${rgbFill('#1C6B48')} 2 2 12 12 re f ${rgbFill('#FFFFFF')} 5 5 6 6 re f Q\nEMC\n`
  );
  doc.addFormXObject(
    'MapPin',
    22,
    22,
    `/Artifact BMC\nq ${rgbStroke('#1C6B48')} 1 w 1 1 20 20 re S 1 0 0 1 3 3 cm /PinCore Do Q\nEMC\n`,
    { resources: `<< /XObject << /PinCore ${pinInnerId} 0 R >> >>` }
  );

  // --- PAGE 1: Landscape Cover & Citywide Parking Map ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#1C6B48')} 50 510 741.89 44 re f Q`);
    ops.push(`q 1 0 0 1 60 521 cm /MapPin Do Q`);
  });
  doc.cursorY = 546;
  doc.addHeading(1, 'Città di Ponte Chiara — Mappa dei Parcheggi e Zone a Traffico Limitato', {
    font: 'sansBold',
    fontSize: 16,
    lineHeight: 20,
    color: '#FFFFFF',
    x: 92,
    width: 690,
    spaceBefore: 0,
    spaceAfter: 16,
  });
  doc.cursorY = 492;

  doc.addParagraph([
    { text: 'La presente guida panoramica illustra le tre zone tariffarie di sosta, i varchi elettronici della Zona a Traffico Limitato (ZTL) e i due parcheggi di interscambio ' },
    { text: 'Park and Ride', lang: 'en', font: 'sansItalic' },
    { text: ' collegati al centro storico dalla navetta elettrica gratuita ogni dieci minuti.' },
  ], { tagType: 'TestoGuida', fontSize: 10 });

  // Landscape Vector Parking Map with Legend
  doc.addFigure(
    741.89,
    290,
    (ops, x, yBottom, w, h, helpers) => {
      ops.push(`${rgbFill('#F8FAFC')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
      ops.push(`0.9 w ${rgbStroke('#34495E')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
      helpers.emitText('sansBold', 10.5, x + 14, yBottom + h - 20, 'Mappa schematica delle zone di sosta — Ponte Chiara (Centro e Corona)', '#0F172A');

      // River strip
      ops.push(`${rgbFill('#D6EAF8')} ${fmtNum(x + 14)} ${fmtNum(yBottom + 128)} ${fmtNum(w - 28)} 24 re f`);
      helpers.emitText('sansItalic', 8.5, x + 280, yBottom + 136, 'Fiume Chiara — Ponte Vecchio (pedonale) & Ponte Nuovo (bus)', '#1B4F72');

      // Zone A (ZTL Centro - Red/Terracotta)
      ops.push(`${rgbFill('#FADBD8')} ${fmtNum(x + 220)} ${fmtNum(yBottom + 168)} 260 88 re f`);
      ops.push(`1.2 w ${rgbStroke('#A93226')} ${fmtNum(x + 220)} ${fmtNum(yBottom + 168)} 260 88 re S`);
      helpers.emitText('sansBold', 10, x + 234, yBottom + 232, 'ZONA ZTL-A (Centro Storico)', '#7B241C');
      helpers.emitText('sans', 8.5, x + 234, yBottom + 214, 'Accesso residenti e carico/scarico 06–10', '#7B241C');
      helpers.emitText('sansBold', 8.5, x + 234, yBottom + 188, 'P1 Piazza Mercato (120 posti sotterranei)', '#0F172A');

      // Zone B (Corona - Blue)
      ops.push(`${rgbFill('#D4E6F1')} ${fmtNum(x + 24)} ${fmtNum(yBottom + 168)} 180 88 re f`);
      ops.push(`1 w ${rgbStroke('#1F618D')} ${fmtNum(x + 24)} ${fmtNum(yBottom + 168)} 180 88 re S`);
      helpers.emitText('sansBold', 9.5, x + 36, yBottom + 232, 'ZONA B — Stazione Ovest', '#154360');
      helpers.emitText('sans', 8.2, x + 36, yBottom + 212, 'Sosta blu EUR 1.50/ora (max 4 h)', '#154360');
      helpers.emitText('sansBold', 8.2, x + 36, yBottom + 188, 'P2 Autosilo Stazione (340 posti)', '#0F172A');

      // Zone C (Park & Ride - Pine Green)
      ops.push(`${rgbFill('#D4EFDF')} ${fmtNum(x + 498)} ${fmtNum(yBottom + 168)} 220 88 re f`);
      ops.push(`1 w ${rgbStroke('#1C6B48')} ${fmtNum(x + 498)} ${fmtNum(yBottom + 168)} 220 88 re S`);
      helpers.emitText('sansBold', 9.5, x + 510, yBottom + 232, 'ZONA C — Interscambio Est', '#145A32');
      helpers.emitText('sans', 8.2, x + 510, yBottom + 212, 'P+R Parco Nord (520 posti · EUR 3/giorno)', '#145A32');
      helpers.emitText('sansBold', 8.2, x + 510, yBottom + 188, 'Navetta elettrica linea E1 ogni 10 min', '#0F172A');

      // South Bank Zone C2
      ops.push(`${rgbFill('#D4EFDF')} ${fmtNum(x + 24)} ${fmtNum(yBottom + 36)} 320 74 re f`);
      ops.push(`1 w ${rgbStroke('#1C6B48')} ${fmtNum(x + 24)} ${fmtNum(yBottom + 36)} 320 74 re S`);
      helpers.emitText('sansBold', 9.5, x + 36, yBottom + 88, 'ZONA C — Interscambio Sud (Ospedale)', '#145A32');
      helpers.emitText('sans', 8.2, x + 36, yBottom + 68, 'P+R San Giorgio (410 posti · EUR 3/giorno)', '#145A32');
      helpers.emitText('sans', 8.2, x + 36, yBottom + 50, '24 stalli ricarica rapida veicoli elettrici', '#0F172A');

      // Legend Box bottom right
      ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x + 368)} ${fmtNum(yBottom + 36)} 350 74 re f`);
      ops.push(`0.8 w ${rgbStroke('#34495E')} ${fmtNum(x + 368)} ${fmtNum(yBottom + 36)} 350 74 re S`);
      helpers.emitText('sansBold', 9, x + 380, yBottom + 94, 'LEGENDA ZONE DI SOSTA', '#0F172A');
      ops.push(`${rgbFill('#FADBD8')} ${fmtNum(x + 380)} ${fmtNum(yBottom + 74)} 14 10 re f`);
      helpers.emitText('sans', 8, x + 400, yBottom + 75, 'Rosso: ZTL-A (Residenti & autorizzati, P1 120 posti)', '#334155');
      ops.push(`${rgbFill('#D4E6F1')} ${fmtNum(x + 380)} ${fmtNum(yBottom + 58)} 14 10 re f`);
      helpers.emitText('sans', 8, x + 400, yBottom + 59, 'Blu: Zona B corona (EUR 1.50/h, P2 340 posti)', '#334155');
      ops.push(`${rgbFill('#D4EFDF')} ${fmtNum(x + 380)} ${fmtNum(yBottom + 42)} 14 10 re f`);
      helpers.emitText('sans', 8, x + 400, yBottom + 43, 'Verde: Zona C Park & Ride (EUR 3/giorno, 930 posti totali)', '#334155');
    },
    {
      alt: 'Mappa delle zone di parcheggio di Ponte Chiara divise dal Fiume Chiara: a nord Zona B Stazione Ovest (P2 340 posti, EUR 1.50/ora), Zona ZTL-A Centro Storico (P1 120 posti, accesso residenti) e Zona C Interscambio Est (520 posti, EUR 3/giorno); a sud Zona C Interscambio Sud Ospedale (410 posti, EUR 3/giorno).',
      caption: 'Figura 1: Planimetria delle zone di sosta e dei parcheggi di interscambio di Ponte Chiara (totale 1 390 posti in struttura).',
    }
  );

  // --- PAGE 2: ZTL Signage Emblem (with Flaw 13-008 missing ActualText on text-as-graphic Figure) ---
  doc.addPage();
  doc.addHeading(2, 'Segnaletica dei varchi elettronici e regole ZTL', {
    tagType: 'MappaTitolo',
    color: '#1C6B48',
    accentBarColor: '#1C6B48',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Sei telecamere omologate presidiano gli accessi alla Zona ZTL-A del centro storico dalle 07:30 alle 20:00 dal lunedì al sabato. Il pittogramma luminoso riprodotto di seguito identifica i varchi attivi:',
    { tagType: 'TestoGuida' }
  );

  doc.addFigure(
    180,
    56,
    (ops, x, yBottom, w, h, helpers) => {
      ops.push(`${rgbFill('#1C6B48')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
      ops.push(`2 w ${rgbStroke('#FFFFFF')} ${fmtNum(x + 4)} ${fmtNum(yBottom + 4)} ${fmtNum(w - 8)} ${fmtNum(h - 8)} re S`);
      helpers.emitText('sansBold', 22, x + 52, yBottom + 19, 'ZTL-A', '#FFFFFF');
    },
    {
      actualText: 'ZTL-A',
      flaw13008: 'f_13_008',
      flawAltText: 'Rettangolo verde con bordo bianco e scritta maiuscola',
      caption: 'Figura 2: Emblema ufficiale dei varchi elettronici della Zona ZTL-A.',
    }
  );

  doc.addHeading(3, 'Categorie esentate dal divieto di transito', { color: '#34495E' });
  doc.addList(
    [
      'Veicoli al servizio di persone con disabilità muniti di contrassegno europeo (registrazione targa gratuita).',
      'Residenti anagrafici nel centro storico titolari di permesso annuale Zona A.',
      'Veicoli elettrici leggeri per consegne urbane a emissioni zero nella fascia 06:00–11:00.',
      'Mezzi di soccorso, trasporto pubblico locale e taxi in servizio attivo.',
    ],
    { ordered: false, lblColor: '#1C6B48' }
  );

  // --- PAGE 3: Tariff & Zone Legend Table (with Flaw 04-001 color-only indicator) ---
  doc.addPage();
  doc.addHeading(2, 'Tabella comparativa delle tariffe e dei permessi 2027', {
    tagType: 'MappaTitolo',
    color: '#1C6B48',
    accentBarColor: '#1C6B48',
    spaceBefore: 0,
  });

  doc.addTable(
    [
      ['Parcheggio / Zona', 'Capienza', 'Tariffa oraria', 'Massimo giornaliero', 'Fascia a pagamento'],
      ['P1 Piazza Mercato (ZTL-A)', '120 posti', 'EUR 2.40', 'EUR 18.00', 'Lun–Sab 08:00–20:00'],
      ['P2 Autosilo Stazione (Zona B)', '340 posti', 'EUR 1.50', 'EUR 11.00', 'Lun–Sab 08:00–19:00'],
      ['P+R Parco Nord (Zona C Est)', '520 posti', 'EUR 0.80', 'EUR 3.00', 'Tutti i giorni 06:00–22:00'],
      ['P+R San Giorgio (Zona C Sud)', '410 posti', 'EUR 0.80', 'EUR 3.00', 'Tutti i giorni 06:00–22:00'],
    ],
    {
      headerBg: '#1C6B48',
      stripeBg: '#F0F7F4',
      colWidths: [195, 95, 105, 130, 216.89],
    }
  );

  doc.addParagraph([
    { text: 'I pendolari possono sottoscrivere un ' },
    { text: 'abonnement', lang: 'fr', font: 'sansItalic' },
    { text: ' mensile integrato sosta + navetta elettrica al costo di EUR 32.00 per entrambi i parcheggi Park & Ride.' },
  ], { tagType: 'TestoGuida' });

  // Color-coded status indicator (Flaw 04-001: in correct mode carries semantic ActualText; in flawed mode omits it so meaning relies solely on red box + "R")
  const indY = doc.cursorY - 8;
  const indBox = [50, indY - 26, 260, indY];
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#A93226')} 50 ${fmtNum(indY - 24)} 22 22 re f Q`);
  });
  const statusElem = doc.createStructElem('P', doc.currentContainer, {
    actualText: doc.hasFlaw('f_04_001') ? null : 'Stato Zona ZTL-A: R (rosso) — Accesso riservato ai residenti',
  });
  const smcid = doc.allocMcid(statusElem);
  doc.currentPage.bodyOps.push(`/P << /MCID ${smcid} >> BDC`);
  doc.emitTextOps(doc.currentPage.bodyOps, 'sansBold', 11, 57, indY - 17, 'R', '#FFFFFF');
  doc.emitTextOps(doc.currentPage.bodyOps, 'sans', 9.5, 80, indY - 16, 'Indicatore sintetico varco ZTL-A (codice colore rosso)', '#1E293B');
  doc.currentPage.bodyOps.push('EMC');
  if (doc.hasFlaw('f_04_001')) {
    doc.recordMistake('f_04_001', { page: 3, box: indBox, object: statusElem.id });
  }
  doc.cursorY = indY - 36;

  // --- PAGE 4: Parking Disc & Charging Bays (with Flaw 30-002 XObject with MCID referenced twice!) ---
  doc.addPage();
  doc.addHeading(2, 'Sosta a disco orario e colonnine di ricarica elettrica', {
    tagType: 'MappaTitolo',
    color: '#1C6B48',
    accentBarColor: '#1C6B48',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Nelle vie commerciali adiacenti a Corso del Ponte sono istituiti 85 stalli a disco orario gratuito per una durata massima di sessanta minuti, pensati per favorire il ricambio rapido della clientela di prossimità.',
    { tagType: 'TestoGuida' }
  );

  // Create Form XObject drawn TWICE on Page 4 (pixel-identical between correct and flawed!)
  // Correct mode: Artifact Form XObject (no MCID inside XObject).
  // Flawed mode (30-002): Form XObject contains `/Figure << /MCID 0 >> BDC ... EMC` and is referenced twice!
  const discXobjContent = doc.hasFlaw('f_30_002')
    ? `/Figure << /MCID 0 >> BDC\nq ${rgbFill('#1F618D')} 0 0 28 28 re f ${rgbFill('#FFFFFF')} 6 10 16 8 re f Q\nEMC\n`
    : `/Artifact BMC\nq ${rgbFill('#1F618D')} 0 0 28 28 re f ${rgbFill('#FFFFFF')} 6 10 16 8 re f Q\nEMC\n`;
  const discXobjId = doc.addFormXObject('DiscMark', 28, 28, discXobjContent);

  const discY = doc.cursorY - 38;
  doc.drawArtifact((ops) => {
    ops.push(`q 1 0 0 1 50 ${fmtNum(discY)} cm /DiscMark Do Q`);
    ops.push(`q 1 0 0 1 92 ${fmtNum(discY)} cm /DiscMark Do Q`);
  });
  if (doc.hasFlaw('f_30_002')) {
    doc.recordMistake('f_30_002', {
      page: 4,
      box: [50, discY, 120, discY + 28],
      object: discXobjId,
    });
  }
  doc.cursorY = discY - 14;

  doc.addParagraph(
    'Le 24 colonnine di ricarica rapida installate presso il Park & Ride San Giorgio e le 12 prese lente dell’Autosilo Stazione accettano carte bancarie contactless senza necessità di registrazione preventiva. Durante la ricarica la sosta è compresa nella tariffa energetica fino a un massimo di tre ore.',
    { tagType: 'TestoGuida' }
  );

  // --- PAGE 5: Mobility Office Contacts (with Flaw 15-004 layout Table for non-tabular contact cards!) ---
  doc.addPage();
  doc.addHeading(2, 'Sportello Mobilità e rilascio permessi residenti', {
    tagType: 'MappaTitolo',
    color: '#1C6B48',
    accentBarColor: '#1C6B48',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Il rilascio dei permessi ZTL per residenti, artigiani e persone con disabilità avviene allo sportello o tramite portale telematico entro cinque giorni lavorativi dalla presentazione della carta di circolazione.',
    { tagType: 'TestoGuida' }
  );

  // Two-column contact block: tagged as <Div>/<P> in correct mode, and as <Table>/<TR>/<TD> in flawed mode (15-004) — 100% pixel-identical!
  const boxTopY = doc.cursorY;
  const colW = 360;
  const leftX = 50;
  const rightX = 431.89;
  const boxH = 88;
  const boxBottomY = boxTopY - boxH;

  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#F0F7F4')} ${fmtNum(leftX)} ${fmtNum(boxBottomY)} ${fmtNum(colW)} ${fmtNum(boxH)} re f Q`);
    ops.push(`q 0.6 w ${rgbStroke('#1C6B48')} ${fmtNum(leftX)} ${fmtNum(boxBottomY)} ${fmtNum(colW)} ${fmtNum(boxH)} re S Q`);
    ops.push(`q ${rgbFill('#F0F7F4')} ${fmtNum(rightX)} ${fmtNum(boxBottomY)} ${fmtNum(colW)} ${fmtNum(boxH)} re f Q`);
    ops.push(`q 0.6 w ${rgbStroke('#1C6B48')} ${fmtNum(rightX)} ${fmtNum(boxBottomY)} ${fmtNum(colW)} ${fmtNum(boxH)} re S Q`);
  });

  const leftText1 = 'Sportello Fisico — Corso del Ponte 9';
  const leftText2 = 'Orari: Lun–Ven 08:30–12:30 e Mar–Gio 14:30–17:30';
  const leftText3 = 'Telefono: +39 0342 555 810';
  const rightText1 = 'Assistenza Varchi ZTL & Ricariche';
  const rightText2 = 'Segnalazioni 24 h: +39 0342 555 899';
  const rightText3 = 'Email: mobilita@pontechiara.example';

  if (doc.hasFlaw('f_15_004')) {
    const tbl = doc.createStructElem('Table', doc.currentContainer);
    const tr = doc.createStructElem('TR', tbl);
    const td1 = doc.createStructElem('TD', tr);
    const td2 = doc.createStructElem('TD', tr);
    const ops = doc.currentPage.bodyOps;

    const m1 = doc.allocMcid(td1);
    ops.push(`/TD << /MCID ${m1} >> BDC`);
    doc.emitTextOps(ops, 'sansBold', 10, leftX + 12, boxTopY - 22, leftText1, '#1C6B48');
    doc.emitTextOps(ops, 'sans', 9.2, leftX + 12, boxTopY - 44, leftText2, '#1E293B');
    doc.emitTextOps(ops, 'sans', 9.2, leftX + 12, boxTopY - 64, leftText3, '#1E293B');
    ops.push('EMC');

    const m2 = doc.allocMcid(td2);
    ops.push(`/TD << /MCID ${m2} >> BDC`);
    doc.emitTextOps(ops, 'sansBold', 10, rightX + 12, boxTopY - 22, rightText1, '#1C6B48');
    doc.emitTextOps(ops, 'sans', 9.2, rightX + 12, boxTopY - 44, rightText2, '#1E293B');
    doc.emitTextOps(ops, 'sans', 9.2, rightX + 12, boxTopY - 64, rightText3, '#1E293B');
    ops.push('EMC');

    doc.recordMistake('f_15_004', {
      page: 5,
      box: [leftX, boxBottomY, rightX + colW, boxTopY],
      object: tbl.id,
    });
  } else {
    const div = doc.createStructElem('Div', doc.currentContainer);
    const p1 = doc.createStructElem('P', div);
    const p2 = doc.createStructElem('P', div);
    const ops = doc.currentPage.bodyOps;

    const m1 = doc.allocMcid(p1);
    ops.push(`/P << /MCID ${m1} >> BDC`);
    doc.emitTextOps(ops, 'sansBold', 10, leftX + 12, boxTopY - 22, leftText1, '#1C6B48');
    doc.emitTextOps(ops, 'sans', 9.2, leftX + 12, boxTopY - 44, leftText2, '#1E293B');
    doc.emitTextOps(ops, 'sans', 9.2, leftX + 12, boxTopY - 64, leftText3, '#1E293B');
    ops.push('EMC');

    const m2 = doc.allocMcid(p2);
    ops.push(`/P << /MCID ${m2} >> BDC`);
    doc.emitTextOps(ops, 'sansBold', 10, rightX + 12, boxTopY - 22, rightText1, '#1C6B48');
    doc.emitTextOps(ops, 'sans', 9.2, rightX + 12, boxTopY - 44, rightText2, '#1E293B');
    doc.emitTextOps(ops, 'sans', 9.2, rightX + 12, boxTopY - 64, rightText3, '#1E293B');
    ops.push('EMC');
  }
  doc.cursorY = boxBottomY - 18;

  // --- PAGE 6: Electric Shuttle Timetable & Online Portal ---
  doc.addPage();
  doc.addHeading(2, 'Orari della navetta elettrica E1 e mappa in tempo reale', {
    tagType: 'MappaTitolo',
    color: '#1C6B48',
    accentBarColor: '#1C6B48',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'La navetta elettrica gratuita linea E1 collega ogni dieci minuti il Park & Ride Parco Nord, Piazza Mercato, l’Autosilo Stazione e il Park & Ride San Giorgio. Tutti i veicoli dispongono di pianale ribassato e pedana manuale per sedie a rotelle.',
    { tagType: 'TestoGuida' }
  );

  doc.addTable(
    [
      ['Fascia oraria', 'Giorni feriali (Lun–Ven)', 'Sabato', 'Domenica e festivi'],
      ['06:30 – 09:30', 'Ogni 10 minuti', 'Ogni 12 minuti', 'Ogni 20 minuti (dalle 08:00)'],
      ['09:30 – 19:30', 'Ogni 10 minuti', 'Ogni 10 minuti', 'Ogni 15 minuti'],
      ['19:30 – 22:00', 'Ogni 15 minuti', 'Ogni 15 minuti', 'Ogni 20 minuti'],
    ],
    {
      headerBg: '#1C6B48',
      stripeBg: '#F0F7F4',
      colWidths: [140, 200, 180, 221.89],
    }
  );

  doc.addParagraph([
    { text: 'La disponibilità aggiornata dei posti liberi nei quattro parcheggi principali è pubblicata in tempo reale sul ' },
    {
      text: 'portale mobilità della Città di Ponte Chiara',
      link: {
        url: 'https://pontechiara.example/parcheggi',
        alt: 'Portale mobilità e disponibilità parcheggi di Ponte Chiara',
      },
    },
    { text: '.' },
  ], { tagType: 'TestoGuida' });

  return doc.finalize();
}
