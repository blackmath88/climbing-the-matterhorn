import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC08_META = {
  documentId: 'doc08',
  language: 'it-CH',
  correctFile: 'g6v1b4t8.pdf',
  flawedFile: 'k3n9m2r7.pdf',
};

export function buildDoc08(isFlawed) {
  const title = 'Regolamento degli orti familiari — Associazione Prato Verde';
  const roleMap = {
    OrtoTitolo: 'H1',
    SezioneOrto: 'H2',
  };

  const pdf = new PdfDocument({
    title,
    description: 'Regolamento ufficiale per la conduzione, irrigazione e manutenzione delle parcelle dell\u2019Associazione Orti Familiari Prato Verde.',
    creator: 'Associazione Orti Familiari Prato Verde',
    lang: 'it-CH',
    seed: isFlawed ? 'doc08-v-b' : 'doc08-v-a',
    multiStreamPages: true,
    includeXmpTitle: !isFlawed, // Mistake 1 (06-003): XMP omits dc:title
    roleMap,
    createDate: '2026-04-10T09:30:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F4',
    boldFont: 'F5',
    italicFont: 'F6',
    monoFont: 'F7',
    accent: [68, 96, 44],
    accentLight: [238, 244, 232],
    headerText: 'Associazione Prato Verde · Regolamento degli Orti Familiari',
    footerLeft: 'Associazione Prato Verde · Via degli Orti 18 · 6594 Pratoverde',
    pageWord: 'Pagina',
    splitTextPieces: true,
    multiStreamPages: true,
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '06-003',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog XMP Metadata stream (dc:title omitted)',
      why: 'The XMP metadata stream does not contain a dc:title element.',
      repair: 'Add a dc:title entry containing "Regolamento degli orti familiari — Associazione Prato Verde" to the XMP metadata stream.',
      personSupplies: title,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Nested Form XObject for decorative botanical emblem
  const leafInner = pdf.addFormXObject('LeafInner', {
    bbox: [0, 0, 28, 28],
    ops: [
      'q',
      `${rgb(68, 96, 44)} rg`,
      '14 25 m 5 14 l 14 3 l 23 14 l h f',
      '1 1 1 RG 1.1 w',
      '14 5 m 14 23 l S',
      'Q',
    ],
  });
  pdf.addFormXObject('LeafBadge', {
    bbox: [0, 0, 36, 36],
    extraXObjects: new Map([['LeafInner', leafInner]]),
    ops: [
      'q',
      '0.94 0.96 0.92 rg 0 0 36 36 re f',
      '0.40 0.52 0.30 RG 0.8 w 0.5 0.5 35 35 re S',
      '1 0 0 1 4 4 cm /LeafInner Do',
      'Q',
    ],
  });

  // PAGE 1: Cover Banner & Purpose
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Regolamento degli orti familiari',
    subtitle: 'Associazione Orti Familiari Prato Verde · Area comunale di 48 parcelle',
    metaLine: 'Edizione primavera 2026 · Via degli Orti 18, 6594 Pratoverde',
    titleTag: 'OrtoTitolo',
    height: 92,
  });
  L.ops().push('/Artifact BMC', 'q', '1 0 0 1 498 754 cm', '/LeafBadge Do', 'Q', 'EMC');

  L.drawHeading('1. Scopo dell\u2019area ortiva e principi di coltivazione', { level: 2, tag: 'SezioneOrto', underline: true });
  L.drawParagraph(
    'Gli orti familiari di Prato Verde offrono alle famiglie residenti uno spazio condiviso dedicato alla coltivazione biologica di ortaggi, erbe aromatiche e piccoli frutti per uso domestico. La vendita commerciale del raccolto è vietata.'
  );
  // Valid trap in BOTH versions: decoration painted between two lines of a paragraph
  L.drawParagraph(
    'Ogni concessionario è tenuto a mantenere il terreno fertile attraverso il compostaggio naturale e la rotazione delle colture, privilegiando varietà locali resistenti alla siccità estiva e rispettando la quiete delle parcelle confinanti.',
    { decoBetweenLines: true }
  );
  L.drawParagraph(
    'Per migliorare la ritenzione idrica durante i mesi di luglio e agosto, il comitato incoraggia la pacciamatura con paglia non trattata o fogliame secco, tecnica nota nella letteratura agronomica internazionale come Organic Mulching.',
    { inlineForeign: { phrase: 'Organic Mulching', lang: 'en-GB' } }
  );

  // PAGE 2: Two-Column Seasonal Planting Guide + Decorative Divider Bar (01-001 flaw)
  L.newPage();
  L.drawHeading('2. Calendario stagionale e cura delle parcelle', { level: 2, tag: 'SezioneOrto', underline: true });
  L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Primavera (marzo – maggio)' },
      { type: 'p', text: 'Preparazione delle aiuole con compost maturo, semina di piselli, ravanelli, spinaci e lattughe. L\u2019impianto idrico comune viene riattivato il 1° aprile salvo gelate tardive.' },
      { type: 'h3', text: 'Estate (giugno – agosto)' },
      { type: 'p', text: 'Irrigazione esclusivamente al mattino presto (prima delle 09:00) o dopo le 19:00 per ridurre l\u2019evaporazione. Controllo regolare delle erbe infestanti lungo i sentieri comuni.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Autunno (settembre – novembre)' },
      { type: 'p', text: 'Raccolta di zucche, cavoli e finocchi, semina del sovescio invernale per proteggere il suolo. Svuotamento dei serbatoi e chiusura dell\u2019acqua comune il 15 novembre.' },
      { type: 'h3', text: 'Inverno (dicembre – febbraio)' },
      { type: 'p', text: 'Manutenzione degli attrezzi nelle casette di legno, potatura leggera dei cespugli di ribes e lamponi e pianificazione della rotazione per la stagione seguente.' },
    ],
  });

  // Mistake 2 (01-001): Decorative terracotta bar tagged as Figure instead of Artifact!
  const decoBar = L.drawDecorationBar({
    height: 4,
    color: [166, 86, 52],
    spaceBefore: 8,
    spaceAfter: 10,
    taggedAsReal: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '01-001',
      page: decoBar.page,
      box: decoBar.box.map((n) => Math.round(n * 100) / 100),
      object: decoBar.objNum,
      where: 'Page 2, horizontal terracotta decorative divider bar below the two-column seasonal guide',
      why: 'A purely decorative terracotta rule is tagged as a Figure structure element instead of being marked as an Artifact.',
      repair: 'Remove the Figure tag from the decorative rule and mark its drawing operators as an Artifact.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawParagraph(
    'Ogni anno nel mese di maggio l\u2019associazione organizza una giornata collettiva di manutenzione dei sentieri in ghiaia, delle recinzioni perimetrali e dell\u2019area compostaggio comune; ogni parcella contribuisce con almeno tre ore di lavoro.'
  );

  // PAGE 3: Plot Size & Water Quota Table + Artifact Inside Tagged Content (01-003) + Footnote as P (19-001)
  L.newPage();
  L.drawHeading('3. Dimensioni delle parcelle, canoni e quote idriche', { level: 2, tag: 'SezioneOrto', underline: true });

  // Mistake 3 (01-003): Artifact BMC..EMC nested INSIDE tagged P BDC..EMC!
  // In correct version, decoBetweenLines: true paints the exact same hairline rule cleanly BETWEEN two P BDC blocks (valid PDF/UA trap + 100% pixel-identical!)
  const artInside = L.drawParagraph(
    'L\u2019area ortiva di Prato Verde comprende quarantotto parcelle suddivise in tre tipologie di superficie. Il canone annuo copre l\u2019affitto comunale del terreno, la manutenzione dei rubinetti e la quota forfettaria dell\u2019acqua irrigua.',
    { artifactInsideTag: isFlawed, decoBetweenLines: !isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '01-003',
      page: artInside.page,
      box: artInside.box.map((n) => Math.round(n * 100) / 100),
      object: artInside.objNum,
      where: 'Page 3, first paragraph under section 3',
      why: 'An /Artifact BMC ... EMC hairline rule is erroneously nested inside the /P << /MCID ... >> BDC ... EMC marked-content sequence.',
      repair: 'Close the /P BDC sequence before emitting /Artifact BMC ... EMC and reopen a new MCID for the remaining lines of the paragraph.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawTable({
    caption: 'Tabella 1: Tipologie di parcella, canone annuale e dotazione idrica inclusa.',
    colWidths: [145, 86, 86, 85, 85],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Tipologia parcella', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Superficie e quota', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
          { text: 'Costi annui (CHF)', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Superficie', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Acqua (m³/anno)', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Canone base', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Cauzione', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Parcella ridotta (12 unità)', isHeader: true, scope: 'Row' },
          { text: '60 m²', align: 'right' },
          { text: '12 m³', align: 'right' },
          { text: '95.00', align: 'right' },
          { text: '150.00', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Parcella standard (28 unità)', isHeader: true, scope: 'Row' },
          { text: '100 m²', align: 'right' },
          { text: '20 m³', align: 'right' },
          { text: '145.00', align: 'right' },
          { text: '200.00', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Parcella grande (8 unità)', isHeader: true, scope: 'Row' },
          { text: '140 m²', align: 'right' },
          { text: '28 m³', align: 'right' },
          { text: '190.00', align: 'right' },
          { text: '250.00', align: 'right' },
        ],
      },
    ],
  });

  L.drawParagraph(
    'La cauzione viene restituita integralmente al termine della concessione previa riconsegna della parcella pulita, priva di rifiuti e con la casetta attrezzi in buono stato.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 140, 126], spaceBefore: 14, spaceAfter: 6 });
  // Mistake 4 (19-001): Footnote tagged as P instead of Note!
  const fn1 = L.drawFootnote(
    '1',
    'I consumi idrici eccedenti la quota inclusa vengono fatturati a fine stagione in base alla tariffa comunale dell\u2019acqua non potabile (CHF 1.80/m³).',
    { id: 'fn-pratoverde-1', flawTagAsP: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '19-001',
      page: fn1.page,
      box: fn1.box.map((n) => Math.round(n * 100) / 100),
      object: fn1.objNum,
      where: 'Page 3, numbered footnote 1 at bottom of page',
      why: 'The footnote explaining excess water billing is tagged as P instead of Note with a unique ID.',
      repair: 'Change the structure element type of the footnote from P to Note and assign a unique ID entry.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 4: Plot Layout Vector Diagram + Caption as P (13-003 flaw)
  L.newPage();
  L.drawHeading('4. Schema tipo di una parcella standard (100 m²)', { level: 2, tag: 'SezioneOrto', underline: true });
  L.drawParagraph(
    'Per garantire luce solare uniforme e passaggi sicuri, ogni parcella standard (10 m × 10 m) rispetta la seguente ripartizione massima: almeno 70 m² coltivati, casetta attrezzi fino a 6 m² sul lato nord, area compostaggio da 4 m² e vialetti permeabili.'
  );

  // Mistake 5 (13-003): Caption tagged as P instead of Caption!
  const plotFig = L.drawFigure({
    width: 440,
    height: 185,
    alt: 'Pianta schematica di una parcella standard da 100 metri quadrati (10 m per 10 m): a nord casetta attrezzi (6 m²) e zona compostaggio (4 m²), al centro e a sud quattro aiuole coltivate per complessivi 70 m² separate da vialetti in ghiaia permeabile.',
    caption: 'Figura 1: Ripartizione regolamentare di una parcella standard da 10 × 10 metri a Prato Verde.',
    captionAsP: isFlawed,
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.96 0.97 0.94 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.55 0.65 0.48 RG 1.0 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      // Tool shed (top left)
      o.push(`${rgb(166, 86, 52)} rg`);
      o.push(`${(x + 22).toFixed(2)} ${(y + h - 54).toFixed(2)} 115 36 re f`);
      L._emitTextOps(o, 'F2', 8.4, x + 32, y + h - 38, 'Casetta attrezzi (6 m²)', [255, 255, 255]);
      // Compost area (top right)
      o.push(`${rgb(112, 92, 62)} rg`);
      o.push(`${(x + w - 137).toFixed(2)} ${(y + h - 54).toFixed(2)} 115 36 re f`);
      L._emitTextOps(o, 'F2', 8.4, x + w - 125, y + h - 38, 'Compostaggio (4 m²)', [255, 255, 255]);
      // 4 cultivated beds
      o.push(`${rgb(98, 138, 66)} rg`);
      o.push(`${(x + 22).toFixed(2)} ${(y + 68).toFixed(2)} 185 48 re f`);
      o.push(`${(x + 233).toFixed(2)} ${(y + 68).toFixed(2)} 185 48 re f`);
      o.push(`${(x + 22).toFixed(2)} ${(y + 14).toFixed(2)} 185 44 re f`);
      o.push(`${(x + 233).toFixed(2)} ${(y + 14).toFixed(2)} 185 44 re f`);
      L._emitTextOps(o, 'F2', 8.6, x + 65, y + 89, 'Aiuola 1 · Ortaggi', [255, 255, 255]);
      L._emitTextOps(o, 'F2', 8.6, x + 276, y + 89, 'Aiuola 2 · Legumi', [255, 255, 255]);
      L._emitTextOps(o, 'F2', 8.6, x + 60, y + 33, 'Aiuola 3 · Aromatiche', [255, 255, 255]);
      L._emitTextOps(o, 'F2', 8.6, x + 270, y + 33, 'Aiuola 4 · Piccoli frutti', [255, 255, 255]);
      o.push('Q');
    },
  });
  if (isFlawed && plotFig.captionElem) {
    mistakes.push({
      condition: '13-003',
      page: plotFig.page,
      box: plotFig.captionBox.map((n) => Math.round(n * 100) / 100),
      object: plotFig.captionElem.num,
      where: 'Page 4, caption below Figura 1 allotment plot layout diagram',
      why: 'The figure caption is tagged as P instead of Caption.',
      repair: 'Change the structure element type of the caption from P to Caption and attach it to the Figure element.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 5: Prohibited Materials List NOT tagged as list (16-003 flaw!)
  L.newPage();
  L.drawHeading('5. Divieti, tutela ambientale e smaltimento rifiuti', { level: 2, tag: 'SezioneOrto', underline: true });
  L.drawParagraph(
    'Per salvaguardare la falda freatica e la biodiversità degli impollinatori, sulle parcelle di Prato Verde sono tassativamente vietati i seguenti materiali e comportamenti:'
  );

  // Mistake 6 (16-003): Visual bulleted list tagged as consecutive P elements instead of L/LI/Lbl/LBody!
  const prohibList = L.drawList(
    [
      'Diserbanti chimici di sintesi, pesticidi sistemici e concimi minerali ad alta solubilità.',
      'Accensione di fuochi all\u2019aperto per bruciare ramaglie, foglie secche o residui vegetali.',
      'Posa di pavimentazioni impermeabili in cemento, asfalto o teli sintetici permanenti.',
      'Installazione di piscine gonfiabili, barbecue fissi in muratura o recinzioni superiori a 1.10 m.',
      'Abbandono di plastiche, vasi rotti o rottami metallici lungo i bordi del riale.',
    ],
    {
      ordered: false,
      listNumbering: 'Disc',
      flawNotTaggedAsList: isFlawed,
    }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '16-003',
      page: prohibList.page,
      box: prohibList.box.map((n) => Math.round(n * 100) / 100),
      object: prohibList.objNum,
      where: 'Page 5, 5-item bulleted list of prohibited materials under section 5',
      why: 'The bulleted list is tagged as five separate P elements instead of an L list structure with LI, Lbl and LBody elements.',
      repair: 'Wrap the five items in an L structure element with each item structured as LI containing Lbl (bullet) and LBody (text).',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 6: Inspection Links & Plot Transfer Form (28-009 flaw: /Tabs /R instead of /Tabs /S!)
  const p6 = L.newPage({ tabs: isFlawed ? 'R' : 'S' });
  L.drawHeading('6. Verifiche annuali e modulo di subentro parcella', { level: 2, tag: 'SezioneOrto', underline: true });
  L.drawParagraph(
    'La commissione orti effettua due sopralluoghi annuali (maggio e settembre). In caso di rinuncia o richiesta di subentro familiare, compilare il modulo sottostante.'
  );
  L.drawLinkLine({
    prefix: 'Regolamento e calendario turni acqua:',
    linkText: 'https://pratoverde-orti.example/regolamento',
    uri: 'https://pratoverde-orti.example/regolamento',
    contents: 'Consultare il regolamento aggiornato dell\u2019Associazione Prato Verde',
  });
  L.drawTextFieldRow({
    label: 'Numero parcella (1–48):',
    fieldName: 'orto_parcella_num',
    tu: 'Numero identificativo della parcella da 1 a 48',
  });
  L.drawTextFieldRow({
    label: 'Nome concessionario uscente:',
    fieldName: 'orto_uscente',
    tu: 'Nome e cognome del concessionario uscente',
  });
  L.drawCheckboxRow({
    label: 'Confermo la riconsegna della parcella pulita e conforme al regolamento.',
    fieldName: 'orto_conforme',
    tu: 'Conferma di riconsegna conforme della parcella',
  });

  if (isFlawed) {
    mistakes.push({
      condition: '28-009',
      page: p6.index + 1,
      box: [54, 62, 541.28, 775.89],
      object: p6.num,
      where: 'Page 6 dictionary (/Tabs /R instead of /Tabs /S)',
      why: 'Page 6 contains Link and Widget annotations but sets its Tabs entry to /R (row order) instead of /S (structure order).',
      repair: 'Change the /Tabs entry in the Page 6 dictionary from /R to /S.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
