import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc05',
  slug: 'castelverde-museo',
  language: 'it',
  title: 'Museo Civico di Castelverde — Guida alle Sale Permanenti',
};

const FLAWS = {
  f_06_003: {
    condition: '06-003',
    where: 'Catalog XMP metadata stream',
    why: 'The XMP metadata stream omits the dc:title entry.',
    repair: 'Add a dc:title element containing "Museo Civico di Castelverde — Guida alle Sale Permanenti" to the XMP metadata stream.',
    personSupplies: 'Museo Civico di Castelverde — Guida alle Sale Permanenti',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_02_002: {
    condition: '02-002',
    where: 'StructTreeRoot RoleMap entry for custom tag SalaTitolo (used for gallery section headings)',
    why: 'The non-standard heading tag SalaTitolo is role-mapped to P instead of H2, which is semantically inappropriate.',
    repair: 'Change the RoleMap mapping of SalaTitolo from P to H2.',
    personSupplies: 'H2',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_01_001: {
    condition: '01-001',
    where: 'Page 3, decorative terracotta horizontal rule between Sala II and Sala III',
    why: 'A purely decorative horizontal divider rule is tagged as a Figure real content element instead of an Artifact.',
    repair: 'Remove the Figure structure element and mark the decorative divider line as a Layout Artifact.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_16_001: {
    condition: '16-001',
    where: 'Page 4, ordered itinerary list "Percorso consigliato in sei tappe"',
    why: 'The ordered list structure element L omits the required ListNumbering attribute.',
    repair: 'Add a List attribute dictionary with ListNumbering Decimal to the L structure element.',
    personSupplies: 'Decimal',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_01_005: {
    condition: '01-005',
    where: 'Page 5, horizontal divider rule below the textile collection section',
    why: 'The path operators drawing the horizontal rule are neither marked as an Artifact nor tagged inside a structure element.',
    repair: 'Wrap the divider rule drawing operators inside an Artifact Layout marked-content sequence.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_011: {
    condition: '28-011',
    where: 'Page 8, website link to museocastelverde.example/biglietti',
    why: 'The Link annotation is not nested within a Link structure element.',
    repair: 'Place the link text and OBJR for the Link annotation inside a Link structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['28-002'],
  },
};

export function buildDoc05(fonts, mode) {
  const isFlaw02002 = mode === 'flawed';
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Fondazione Museo Civico di Castelverde',
    language: 'it',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 54, right: 54 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      parentTreeKids: false,
      inheritedResources: false,
      roleMap: {
        SalaTitolo: isFlaw02002 ? 'P' : 'H2',
        Didascalia: 'Caption',
        NotaSala: 'P',
      },
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Museo Civico di Castelverde — Guida alle Sale Permanenti',
        rightLabel: 'Edizione 2027',
        footerLeft: 'Museo Civico di Castelverde · Piazza del Duomo Vecchio 4 · 6742 Castelverde',
        pageWord: 'Pagina',
        ofWord: 'di',
        accentColor: '#9E3E26',
      }),
  });

  doc._metaMistakes = [];
  if (doc.hasFlaw('f_06_003')) {
    doc.metaOverrides.omitDcTitle = true;
    doc._metaMistakes.push({ flawKey: 'f_06_003', target: 'metadata' });
  }
  if (doc.hasFlaw('f_02_002')) {
    doc._metaMistakes.push({ flawKey: 'f_02_002', target: 'rolemap' });
  }

  // Nested Form XObject demonstration (present in both correct and flawed versions!)
  // Inner XObject: decorative terracotta crest motif (Artifact)
  const innerCrestId = doc.addFormXObject(
    'CrestInner',
    28,
    28,
    `/Artifact BMC\nq ${rgbFill('#9E3E26')} 14 2 m 26 14 l 14 26 l 2 14 l f ${rgbFill('#FAF6F0')} 14 7 m 21 14 l 14 21 l 7 14 l f Q\nEMC\n`
  );
  // Outer XObject: museum emblem frame referencing /CrestInner
  doc.addFormXObject(
    'MuseumBadge',
    36,
    36,
    `/Artifact BMC\nq ${rgbStroke('#9E3E26')} 1 w 1 1 34 34 re S 1 0 0 1 4 4 cm /CrestInner Do Q\nEMC\n`,
    { resources: `<< /XObject << /CrestInner ${innerCrestId} 0 R >> >>` }
  );

  // --- PAGE 1: Museum Cover & Introduction ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#FAF6F0')} 54 710 487.28 84 re f Q`);
    ops.push(`q 1.5 w ${rgbStroke('#9E3E26')} 54 710 487.28 84 re S Q`);
    ops.push(`q 1 0 0 1 68 734 cm /MuseumBadge Do Q`);
  });
  doc.cursorY = 780;
  doc.addParagraph('FONDAZIONE MUSEO CIVICO DI CASTELVERDE', {
    tagType: 'NotaSala',
    font: 'sansBold',
    fontSize: 8.8,
    lineHeight: 12,
    color: '#9E3E26',
    x: 116,
    width: 412,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Guida alle Sale Permanenti', {
    font: 'serifBold',
    fontSize: 21,
    lineHeight: 25,
    color: '#2C1E1A',
    x: 116,
    width: 412,
    spaceBefore: 0,
    spaceAfter: 4,
  });
  doc.addParagraph('Archeologia valligiana, pittura dal Quattrocento al Settecento e arti decorative', {
    tagType: 'NotaSala',
    font: 'serifItalic',
    fontSize: 10,
    color: '#5C4740',
    x: 116,
    width: 412,
    spaceAfter: 20,
  });
  doc.cursorY = 690;

  doc.addParagraph(
    'Ospitato dal 1924 nell’antico Palazzo dei Vicari affacciato su Piazza del Duomo Vecchio, il Museo Civico di Castelverde custodisce oltre duemila opere che raccontano la storia artistica, civile e artigianale della valle del Torrente Chiaro dall’età del Ferro fino al primo Ottocento.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Il percorso permanente si articola in sei sale tematiche disposte su due piani interamente accessibili tramite ascensore panoramico. La visita completa richiede circa novanta minuti; in ogni sala sono disponibili schede tattili in rilievo e audioguide descrittive in quattro lingue.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, 'Mappa sintetica delle sei sale permanenti', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
  });

  // Floorplan schematic Figure
  doc.addFigure(
    487.28,
    185,
    (ops, x, yBottom, w, h, helpers) => {
      ops.push(`${rgbFill('#FAF6F0')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
      ops.push(`0.8 w ${rgbStroke('#9E3E26')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
      helpers.emitText('sansBold', 9.5, x + 12, yBottom + h - 18, 'Pianta schematica — Piano Terra (Sale I–III) e Primo Piano (Sale IV–VI)', '#2C1E1A');

      const rooms = [
        { code: 'Sala I', sub: 'Archeologia', rx: x + 16, ry: yBottom + 94, rw: 142, rh: 56, bg: '#F2E5DC' },
        { code: 'Sala II', sub: 'Scultura lignea', rx: x + 172, ry: yBottom + 94, rw: 142, rh: 56, bg: '#EFE0D5' },
        { code: 'Sala III', sub: 'Pinacoteca antica', rx: x + 328, ry: yBottom + 94, rw: 142, rh: 56, bg: '#EBD9CC' },
        { code: 'Sala IV', sub: 'Affreschi & Ritratti', rx: x + 16, ry: yBottom + 22, rw: 142, rh: 56, bg: '#E8EDF2' },
        { code: 'Sala V', sub: 'Tessuti & Maioliche', rx: x + 172, ry: yBottom + 22, rw: 142, rh: 56, bg: '#E2E9F0' },
        { code: 'Sala VI', sub: 'Gabinetto dei Disegni', rx: x + 328, ry: yBottom + 22, rw: 142, rh: 56, bg: '#DCE5EE' },
      ];
      for (const r of rooms) {
        ops.push(`${rgbFill(r.bg)} ${fmtNum(r.rx)} ${fmtNum(r.ry)} ${fmtNum(r.rw)} ${fmtNum(r.rh)} re f`);
        ops.push(`0.8 w ${rgbStroke('#9E3E26')} ${fmtNum(r.rx)} ${fmtNum(r.ry)} ${fmtNum(r.rw)} ${fmtNum(r.rh)} re S`);
        helpers.emitText('sansBold', 9.5, r.rx + 10, r.ry + 33, r.code, '#9E3E26');
        helpers.emitText('sans', 8.2, r.rx + 10, r.ry + 17, r.sub, '#2C1E1A');
      }
      // Connecting arrows
      ops.push(`1 w ${rgbStroke('#9E3E26')} ${fmtNum(x + 158)} ${fmtNum(yBottom + 122)} m ${fmtNum(x + 172)} ${fmtNum(yBottom + 122)} l S`);
      ops.push(`1 w ${rgbStroke('#9E3E26')} ${fmtNum(x + 314)} ${fmtNum(yBottom + 122)} m ${fmtNum(x + 328)} ${fmtNum(yBottom + 122)} l S`);
      ops.push(`1 w ${rgbStroke('#9E3E26')} ${fmtNum(x + 158)} ${fmtNum(yBottom + 50)} m ${fmtNum(x + 172)} ${fmtNum(yBottom + 50)} l S`);
      ops.push(`1 w ${rgbStroke('#9E3E26')} ${fmtNum(x + 314)} ${fmtNum(yBottom + 50)} m ${fmtNum(x + 328)} ${fmtNum(yBottom + 50)} l S`);
    },
    {
      alt: 'Pianta schematica del Museo Civico di Castelverde: al piano terra si susseguono Sala I Archeologia, Sala II Scultura lignea e Sala III Pinacoteca antica; al primo piano Sala IV Affreschi e Ritratti, Sala V Tessuti e Maioliche e Sala VI Gabinetto dei Disegni.',
      caption: 'Figura 1: Distribuzione delle sei sale permanenti tra piano terra e primo piano di Palazzo dei Vicari.',
    }
  );

  // --- PAGE 2: Sala I & Sala II ---
  doc.addPage();
  doc.addHeading(2, 'Sala I — Le radici archeologiche della valle', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'La prima sala raccoglie i reperti emersi durante gli scavi condotti tra il 1958 e il 2012 lungo il terrazzo fluviale di Castelverde. Le vetrine seguono una scansione cronologica che conduce dai corredi funebri golasecchiani in bronzo sbalzato fino alle iscrizioni lapidee di età imperiale romana.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Di particolare rilievo è la stele votiva dedicata alle divinità delle sorgenti (II secolo d.C.), scolpita in calcare locale e caratterizzata da una cornice a fogliami incisi ancora perfettamente leggibile.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, 'Sala II — Scultura lignea alpina e oreficeria sacra', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
  });
  doc.addParagraph(
    'Intagliate in legno di tiglio e cirmolo tra il 1440 e il 1530, le statue policrome della Sala II testimoniano la vivacità delle botteghe alpine attive lungo le vie mercantili di valico. Il recente restauro conservativo ha recuperato le dorature originali a foglia d’oro e i pigmenti azzurrite sui manti.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addTable(
    [
      ['Opera in Sala II', 'Bottega / Autore', 'Datazione', 'Materiale'],
      ['Madonna in trono con Bambino', 'Maestro di Valchiara', 'ca. 1465', 'Legno di tiglio policromo'],
      ['San Martino a cavallo', 'Bottega di Castelverde', '1492', 'Cirmolo dorato e tempera'],
      ['Croce astile processionale', 'Orefice Martino Ferri', '1514', 'Argento sbalzato e smalti'],
      ['Reliquiario a tempietto', 'Anonimo lombardo-alpino', 'ca. 1525', 'Rame dorato e cristallo'],
    ],
    {
      headerBg: '#9E3E26',
      stripeBg: '#FAF6F0',
      colWidths: [148, 130, 68, 141.28],
    }
  );

  // --- PAGE 3: Sala III & Sala IV (with Flaw 01-001 decorative rule tagged as Figure) ---
  doc.addPage();
  doc.addHeading(2, 'Sala III — La Pinacoteca del Quattrocento e Cinquecento', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Le grandi tavole d’altare riunite nella Sala III provengono da cappelle soppresse nel corso dell’Ottocento e affidate alla custodia civica. Il polittico smembrato di Santa Dorotea, opera di Lorenzo da Montelago (1508), mostra l’incontro tra il rigore prospettico padano e il paesaggio luminoso delle prealpi.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  doc.addDivider({ color: '#9E3E26', lineWidth: 1.2, flaw01001: 'f_01_001', flawAlt: 'Linea decorativa color terracotta' });

  doc.addHeading(2, 'Sala IV — Cicli ad affresco e ritrattistica barocca', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
  });
  doc.addParagraph([
    { text: 'Al primo piano, la Sala IV ospita gli affreschi strappati nel 1931 da Villa Belvedere, celebri per le architetture dipinte in ' },
    { text: 'trompe-l’œil', lang: 'fr', font: 'serifItalic' },
    { text: ' che dilatano illusionisticamente le pareti verso giardini immaginari popolati da uccelli esotici e fontane.' },
  ], { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 });
  doc.addParagraph(
    'Sulla parete nord è esposta la serie di dodici ritratti di magistrati e benefattori cittadini dipinti tra il 1640 e il 1760, utile anche per osservare l’evoluzione dell’abbigliamento cerimoniale e dei merletti locali.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 4: Recommended Visit Route (with Flaw 16-001 ordered list missing ListNumbering) ---
  doc.addPage();
  doc.addHeading(2, 'Percorso consigliato in sei tappe', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Per apprezzare il dialogo tra reperti archeologici, pittura e arti applicate, la direzione scientifica propone la seguente sequenza di visita della durata complessiva di novanta minuti:',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addList(
    [
      'Sala I (15 minuti): iniziare dalla stele delle sorgenti e dalle fibule bronzee della necropoli sud.',
      'Sala II (15 minuti): osservare la policromia della Madonna di Valchiara con la luce radente delle vetrine.',
      'Sala III (20 minuti): soffermarsi davanti al polittico di Santa Dorotea e alla predella restaurata.',
      'Sala IV (15 minuti): salire al primo piano tramite lo scalone monumentale o l’ascensore per gli affreschi di Villa Belvedere.',
      'Sala V (15 minuti): esaminare i tessuti serici, i merletti a fuselli e la farmacia settecentesca in maiolica.',
      'Sala VI (10 minuti): concludere nel Gabinetto dei Disegni con le vedute a sanguigna della valle.',
    ],
    {
      ordered: true,
      numbering: 'Decimal',
      font: 'serif',
      lblColor: '#9E3E26',
      flaw16001: 'f_16_001',
    }
  );

  doc.addHeading(3, 'Tempi di visita e accessibilità', { color: '#9E3E26' });
  doc.addParagraph(
    'In tutte le sale sono collocate sedute con braccioli ogni venti metri. Presso la biglietteria sono disponibili gratuitamente sedie a rotelle leggere, lenti d’ingrandimento illuminate e guide in caratteri ad alta leggibilità.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 5: Sala V — Textiles & Ceramics (with Flaw 01-005 unmarked divider rule) ---
  doc.addPage();
  doc.addHeading(2, 'Sala V — Arti decorative, tessuti e maioliche', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'La quinta sala documenta la produzione manifatturiera che rese prospera Castelverde tra il Seicento e il Settecento. Le vetrine climatizzate proteggono paramenti liturgici in damasco di seta, merletti a fuselli eseguiti dalle cooperative femminili della valle e ottantaquattro albarelli da spezieria dipinti in blu cobalto e giallo antimonio.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph([
    { text: 'Una sezione speciale ricostruisce la piccola ' },
    { text: 'Kunstkammer', lang: 'de', font: 'serifItalic' },
    { text: ' raccolta dal naturalista cittadino Bartolomeo Rinaldi (1712–1784), con strumenti di misurazione in ottone, campioni mineralogici delle cave alpine ed erbari essiccati rilegati in pergamena.' },
  ], { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 });

  doc.addDivider({ color: '#9E3E26', lineWidth: 1.0, flaw01005: 'f_01_005' });

  doc.addHeading(3, 'Conservazione preventiva della collezione tessile', { color: '#9E3E26' });
  doc.addParagraph(
    'Per evitare il degrado fotochimico delle fibre naturali, l’illuminazione della Sala V non supera i cinquanta lux e i manufatti più fragili ruotano in esposizione ogni sei mesi secondo un calendario pubblico.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 6: Sala VI — Prints, Drawings & Archives ---
  doc.addPage();
  doc.addHeading(2, 'Sala VI — Gabinetto dei Disegni e delle Stampe', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Il Gabinetto conserva seicento fogli tra disegni preparatori, mappe catastali acquerellate e incisioni su rame. Ogni trimestre una mostra a rotazione presenta ventiquattro fogli selezionati attorno a un tema urbano o paesaggistico.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Gli studiosi e gli studenti possono consultare i fondi non esposti nella sala studio adiacente su prenotazione scritta da inviare con almeno cinque giorni lavorativi di anticipo.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, 'Cronologia essenziale delle collezioni', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
  });
  doc.addTable(
    [
      ['Anno', 'Evento nella storia del Museo'],
      ['1924', 'Inaugurazione del Museo Civico nelle sale al piano terra di Palazzo dei Vicari'],
      ['1931', 'Acquisizione e restauro degli affreschi seicenteschi di Villa Belvedere'],
      ['1964', 'Apertura della sezione archeologica dedicata agli scavi del terrazzo fluviale'],
      ['1998', 'Istituzione del Gabinetto dei Disegni e della biblioteca specialistica d’arte'],
      ['2023', 'Rinnovamento integrale dell’illuminazione museale e del percorso senza barriere'],
    ],
    {
      headerBg: '#9E3E26',
      stripeBg: '#FAF6F0',
      colWidths: [80, 407.28],
    }
  );

  // --- PAGE 7: Educational Workshops & Guided Tours ---
  doc.addPage();
  doc.addHeading(2, 'Attività educative e visite guidate', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Il servizio educativo del Museo Civico propone ogni domenica alle ore 11:00 una visita tematica compresa nel biglietto d’ingresso. Per le scuole primarie e secondarie sono attivi quattro laboratori pratici sull’affresco, la lavorazione dell’argilla, la carta marmorizzata e la lettura delle mappe storiche.',
    { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 }
  );

  doc.addTable(
    [
      ['Tipologia di biglietto', 'Tariffa', 'Note'],
      ['Intero (adulti)', 'EUR 9.00', 'Include audioguida in IT, DE, FR, EN'],
      ['Ridotto (studenti, over 65, gruppi >= 10)', 'EUR 6.00', 'Su presentazione di documento valido'],
      ['Famiglia (2 adulti + fino a 3 ragazzi)', 'EUR 20.00', 'Include quaderno giochi per bambini'],
      ['Gratuito (under 14, disabilità + accompagnatore)', 'EUR 0.00', 'Accesso prioritario senza prenotazione'],
    ],
    {
      headerBg: '#9E3E26',
      stripeBg: '#FAF6F0',
      colWidths: [200, 75, 212.28],
    }
  );

  // --- PAGE 8: Visitor Information & Online Tickets (with Flaw 28-011 Link not inside <Link>) ---
  doc.addPage();
  doc.addHeading(2, 'Informazioni pratiche e orari di apertura', {
    tagType: 'SalaTitolo',
    font: 'serifBold',
    color: '#9E3E26',
    accentBarColor: '#9E3E26',
    spaceBefore: 0,
  });
  doc.addList(
    [
      'Martedì – Venerdì: 10:00 – 18:00 (ultimo ingresso ore 17:15)',
      'Sabato, Domenica e festivi: 10:00 – 19:00 (ultimo ingresso ore 18:15)',
      'Giorno di chiusura settimanale: lunedì (eccetto festivi nazionali)',
      'Trasporto pubblico: linea autobus urbana 3, fermata Piazza Duomo Vecchio (80 metri dall’ingresso)',
    ],
    { ordered: false, font: 'serif', lblColor: '#9E3E26' }
  );

  doc.addParagraph([
    { text: 'I biglietti a fascia oraria, il calendario delle conferenze serali e le schede di approfondimento delle singole sale sono consultabili sul ' },
    {
      text: 'sito ufficiale del Museo Civico di Castelverde',
      link: {
        url: 'https://museocastelverde.example/biglietti',
        alt: 'Biglietteria e orari del Museo Civico di Castelverde',
      },
      flawKey: 'f_28_011',
    },
    { text: '. Per visite guidate in lingua dei segni o percorsi tattili dedicati, scrivere a didattica@museocastelverde.example.' },
  ], { tagType: 'NotaSala', font: 'serif', fontSize: 10.2 });

  doc.addParagraph(
    'Museo Civico di Castelverde · Palazzo dei Vicari · Piazza del Duomo Vecchio 4 · 6742 Castelverde\nCentralino: +39 0341 555 712 · Email: info@museocastelverde.example',
    {
      tagType: 'NotaSala',
      bgColor: '#FAF6F0',
      borderColor: '#9E3E26',
      pad: 10,
      font: 'sans',
      fontSize: 9,
    }
  );

  return doc.finalize();
}
