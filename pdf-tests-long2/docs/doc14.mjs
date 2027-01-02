import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { drawLineChart, renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc14',
  slug: 'valbruna-acque-2026',
  language: 'it',
  title: 'Consorzio Idrico Valbruna — Rapporto Annuale sulla Qualità delle Acque 2026',
};

const FLAWS = {
  f_13_005: {
    condition: '13-005',
    where: 'Page 3, multi-series line chart of nitrate concentrations (2023–2026)',
    why: 'ActualText is used on the Figure element where an Alt description is appropriate for a multi-series data chart.',
    repair: 'Move the chart summary from ActualText to the Alt attribute of the Figure element.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_09_001: {
    condition: '09-001',
    where: 'Page 4, two-column watershed comparison ("Bacino Alto — Sorgenti Alpine" vs "Bacino Basso — Falda Alluvionale")',
    why: 'The right-column Sect element precedes the left-column Sect element in the structure tree, reversing logical reading order.',
    repair: 'Reorder the two Sect structure elements so "Bacino Alto" precedes "Bacino Basso".',
    personSupplies: 'Left column ("Bacino Alto") before right column ("Bacino Basso")',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_01_002: {
    condition: '01-002',
    where: 'Page 6, threshold advisory paragraph on seasonal turbidity after snowmelt',
    why: 'A real informational advisory paragraph is marked as an Artifact instead of being tagged as P.',
    repair: 'Remove the Artifact mark and tag the advisory paragraph as a P (or TestoRapporto) structure element.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_09_005: {
    condition: '09-005',
    where: 'Page 7, first item of the five-step accredited sampling protocol ordered list',
    why: 'An LBody element is placed directly under L without an enclosing LI structure element.',
    repair: 'Wrap the Lbl and LBody elements of the first list item inside an LI structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_19_003: {
    condition: '19-003',
    where: 'Page 8, Note element for Footnote 1 explaining ion-chromatography method',
    why: 'The Note structure element omits the required ID entry.',
    repair: 'Add a unique ID entry (such as "fn-valbruna-1") to the Note structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_011: {
    condition: '28-011',
    where: 'Page 10, open-data portal link to consorziovalbruna.example/dati-2026',
    why: 'The Link annotation is not nested within a Link structure element.',
    repair: 'Nest the link text and OBJR for the Link annotation inside a Link structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['28-002'],
  },
};

export function buildDoc14(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Consorzio Idrico Valbruna — Laboratorio Analisi',
    language: 'it',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: true,
      inheritedResources: true,
      winAnsi: true,
      useMcr: true,
      multiStream: false,
      parentTreeKids: false,
      roleMap: {
        SezTitolo: 'H2',
        TestoRapporto: 'P',
      },
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Consorzio Idrico Valbruna — Qualità delle Acque 2026',
        rightLabel: 'Rapporto Tecnico Annuale',
        footerLeft: 'Consorzio Idrico Valbruna · Via delle Sorgenti 15 · 2384 Valbruna',
        pageWord: 'Pagina',
        ofWord: 'di',
        accentColor: '#0F4C75',
      }),
  });

  // --- PAGE 1: Executive Cover & Summary ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#0F4C75')} 0 665 595.28 176.89 re f Q`);
    ops.push(`q ${rgbFill('#3282B8')} 0 659 595.28 6 re f Q`);
  });
  doc.cursorY = 816;
  doc.addParagraph('CONSORZIO IDRICO VALBRUNA · RAPPORTO AMBIENTALE 2026', {
    tagType: 'TestoRapporto',
    font: 'sansBold',
    fontSize: 9.2,
    lineHeight: 13,
    color: '#BBE1FA',
    spaceAfter: 6,
  });
  doc.addHeading(1, 'Rapporto Annuale sulla Qualità delle Acque 2026', {
    font: 'sansBold',
    fontSize: 19,
    lineHeight: 23,
    color: '#FFFFFF',
    spaceBefore: 0,
    spaceAfter: 6,
  });
  doc.addParagraph('Sintesi dei 480 campioni analizzati lungo i tre bacini del territorio consortile (gennaio – dicembre 2026)', {
    tagType: 'TestoRapporto',
    font: 'sans',
    fontSize: 10,
    lineHeight: 14,
    color: '#DCEEFB',
    spaceAfter: 0,
  });
  doc.cursorY = 636;

  doc.addParagraph(
    'Nel corso del 2026 il Laboratorio Analisi del Consorzio Idrico Valbruna ha eseguito 480 prelievi programmati presso 18 stazioni di campionamento distribuite tra le sorgenti di alta quota, i pozzi alluvionali di fondovalle e i serbatoi di distribuzione urbana. Il 99,4 percento dei parametri chimico-fisici e microbiologici è risultato pienamente conforme ai limiti normativi vigenti.',
    { tagType: 'TestoRapporto', fontSize: 10 }
  );
  doc.addParagraph([
    { text: 'Il programma di ' },
    { text: 'monitoring', lang: 'en', font: 'sansItalic' },
    { text: ' continuo ha confermato la stabilità della falda principale e una riduzione media del 16 percento della concentrazione di nitrati nella stazione Pianura Sud rispetto al 2023, frutto della conversione agricola delle fasce tampone lungo il fiume Bruna.' },
  ], { tagType: 'TestoRapporto', fontSize: 10 });

  doc.addHeading(2, 'Sintesi degli indicatori chiave 2026', { tagType: 'SezTitolo', color: '#0F4C75', accentBarColor: '#0F4C75' });
  doc.addTable(
    [
      ['Indicatore ambientale', 'Valore 2026', 'Limite di legge', 'Conformità'],
      ['Campioni microbiologici conformi (E. coli = 0)', '480 / 480', '0 UFC / 100 mL', '100,0 %'],
      ['Concentrazione media nitrati (NO3)', '13,2 mg/L', '50,0 mg/L', 'Ampio margine'],
      ['pH medio rete di distribuzione', '7,54', '6,50 – 9,50', 'Ottimale'],
      ['Durezza totale media (°F)', '16,8 °F', '15 – 50 °F (consigliata)', 'Acqua dolce-media'],
      ['Residuo fisso a 180 °C', '214 mg/L', '1 500 mg/L', 'Oligominerale'],
    ],
    {
      headerBg: '#0F4C75',
      stripeBg: '#EAF4F9',
      colWidths: [195, 90, 115, 95.28],
    }
  );

  // --- PAGE 2: Sampling Network Overview ---
  doc.addPage();
  doc.addHeading(2, 'Rete consortile di campionamento e stazioni principali', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Il Consorzio serve nove comuni per un totale di 34 600 residenti. L’approvvigionamento si basa per il 55 percento su sorgenti montane a gravità e per il 45 percento su campi pozzi profondi filtrati naturalmente attraverso sedimenti ghiaiosi.',
    { tagType: 'TestoRapporto' }
  );

  doc.addTable(
    [
      ['Stazione', 'Quota (m s.l.m.)', 'Prelievi 2026', 'Portata media (L/s)', 'Tipologia'],
      ['S1 — Sorgente Monte Nero', '1 120', '96', '62', 'Sorgente carsica'],
      ['S2 — Campo Pozzi Valbruna', '410', '144', '95', 'Falda profonda (-48 m)'],
      ['S3 — Stazione Pianura Sud', '265', '120', '74', 'Falda alluvionale (-32 m)'],
      ['S4 — Serbatoio Centrale', '340', '120', '—', 'Miscela distribuzione'],
    ],
    {
      headerBg: '#0F4C75',
      stripeBg: '#EAF4F9',
      colWidths: [155, 85, 75, 90, 90.28],
    }
  );

  // --- PAGE 3: Multi-Year Nitrate Line Chart (with Flaw 13-005 ActualText instead of Alt) ---
  doc.addPage();
  doc.addHeading(2, 'Andamento pluriennale dei nitrati (2023–2026)', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Il grafico riporta la concentrazione media annua di nitrati (mg/L) nelle tre stazioni di captazione dal 2023 al 2026. Monte Nero resta stabile tra 4,2 e 4,0 mg/L; Valbruna scende da 12,8 a 11,4 mg/L; Pianura Sud cala sensibilmente da 28,6 a 24,1 mg/L, rimanendo sempre al di sotto della metà del limite normativo di 50 mg/L.',
    { tagType: 'TestoRapporto' }
  );

  doc.addFigure(
    495.28,
    225,
    (ops, x, yBottom, w, h, helpers) => {
      drawLineChart(ops, x, yBottom, w, h, helpers, {
        title: 'Concentrazione media annua di nitrati (NO3) per stazione',
        unit: 'Milligrammi per litro (mg/L) · Limite di legge: 50 mg/L',
        labels: ['2023', '2024', '2025', '2026'],
        minVal: 0,
        maxVal: 32,
        series: [
          { name: 'Pianura Sud (S3)', color: '#B8543E', values: [28.6, 27.1, 25.4, 24.1] },
          { name: 'Pozzi Valbruna (S2)', color: '#0F4C75', values: [12.8, 12.3, 11.9, 11.4] },
          { name: 'Monte Nero (S1)', color: '#1F6F43', values: [4.2, 4.1, 4.1, 4.0] },
        ],
      });
    },
    {
      alt: 'Grafico a linee dei nitrati medi annui 2023-2026 in mg/L: Pianura Sud scende da 28,6 a 27,1, 25,4 e 24,1; Pozzi Valbruna scende da 12,8 a 12,3, 11,9 e 11,4; Monte Nero resta stabile da 4,2 a 4,1, 4,1 e 4,0.',
      caption: 'Figura 1: Evoluzione della concentrazione media di nitrati nelle tre stazioni di captazione (2023–2026).',
      flaw13005: 'f_13_005',
    }
  );

  // --- PAGE 4: Two-Column Watershed Comparison (with Flaw 09-001 reversed reading order!) ---
  doc.addPage();
  doc.addHeading(2, 'Confronto idrogeologico tra Bacino Alto e Bacino Basso', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });

  doc.startColumns(2, 22);
  const colTopY = doc.cursorY;
  const altoSect = doc.createStructElem('Sect', doc.docStruct);
  const bassoSect = doc.createStructElem('Sect', doc.docStruct);

  doc.currentContainer = altoSect;
  doc.addHeading(3, 'Bacino Alto — Sorgenti Alpine', { color: '#0F4C75', spaceBefore: 4 });
  doc.addParagraph(
    'Le sorgenti del Monte Nero scaturiscono da formazioni dolomitiche fratturate coperte per l’82 percento da boschi di protezione. La conducibilità elettrica si mantiene attorno a 245 µS/cm e i nitrati non superano i 4,0 mg/L durante l’intero anno.',
    { tagType: 'TestoRapporto', fontSize: 9.7 }
  );
  doc.addParagraph(
    'La disinfezione preventiva avviene esclusivamente tramite lampade UV a bassa pressione senza dosaggio di cloro residuo, preservando le caratteristiche organolettiche naturali dell’acqua di montagna.',
    { tagType: 'TestoRapporto', fontSize: 9.7 }
  );
  const altoBottomY = doc.cursorY;

  doc.nextColumn();
  doc.currentContainer = bassoSect;
  doc.addHeading(3, 'Bacino Basso — Falda Alluvionale', { color: '#0F4C75', spaceBefore: 4 });
  doc.addParagraph([
    { text: 'I campi pozzi di Valbruna e Pianura Sud attingono al ' },
    { text: 'Grundwasser', lang: 'de', font: 'sansItalic' },
    { text: ' confinato da uno strato argilloso protettivo spesso dodici metri. La temperatura dell’acqua resta costante tra 10,8 °C e 11,4 °C in tutte le stagioni.' },
  ], { tagType: 'TestoRapporto', fontSize: 9.7 });
  doc.addParagraph(
    'Grazie alle convenzioni agro-ambientali stipulate con quarantadue aziende agricole locali, il carico di fertilizzanti azotati nelle zone di rispetto è diminuito del 22 percento nell’ultimo quadriennio.',
    { tagType: 'TestoRapporto', fontSize: 9.7 }
  );
  doc.endColumns();
  doc.currentContainer = doc.docStruct;

  if (doc.hasFlaw('f_09_001')) {
    const kids = doc.docStruct.kids;
    const iA = kids.findIndex((k) => k.kind === 'elem' && k.elem === altoSect);
    const iB = kids.findIndex((k) => k.kind === 'elem' && k.elem === bassoSect);
    if (iA >= 0 && iB >= 0 && iA < iB) {
      const tmp = kids[iA];
      kids[iA] = kids[iB];
      kids[iB] = tmp;
      doc.recordMistake('f_09_001', {
        page: 4,
        box: [50, altoBottomY, 545.28, colTopY],
        object: bassoSect.id,
      });
    }
  }

  // --- PAGE 5: Merged-Header Chemical Analysis Table ---
  doc.addPage();
  doc.addHeading(2, 'Quadro analitico chimico-fisico per stazione (2026)', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addTable(
    [
      [
        { text: 'Stazione', header: true, rowSpan: 2, id: 'w-st', scope: 'Column' },
        { text: 'Macro-elementi (mg/L)', header: true, colSpan: 2, id: 'w-mac', scope: 'Column', align: 'center' },
        { text: 'Parametri fisici', header: true, colSpan: 2, id: 'w-fis', scope: 'Column', align: 'center' },
      ],
      [
        { text: 'Calcio (Ca)', header: true, id: 'w-ca', scope: 'Column', align: 'right' },
        { text: 'Magnesio (Mg)', header: true, id: 'w-mg', scope: 'Column', align: 'right' },
        { text: 'pH', header: true, id: 'w-ph', scope: 'Column', align: 'right' },
        { text: 'Conducibilità (µS/cm)', header: true, id: 'w-cd', scope: 'Column', align: 'right' },
      ],
      [
        { text: 'S1 — Monte Nero', header: true, scope: 'Row', id: 'w-r1', bg: '#EAF4F9' },
        { text: '38,4', align: 'right', headers: ['w-r1', 'w-mac', 'w-ca'] },
        { text: '9,6', align: 'right', headers: ['w-r1', 'w-mac', 'w-mg'] },
        { text: '7,68', align: 'right', headers: ['w-r1', 'w-fis', 'w-ph'] },
        { text: '245', align: 'right', headers: ['w-r1', 'w-fis', 'w-cd'] },
      ],
      [
        { text: 'S2 — Pozzi Valbruna', header: true, scope: 'Row', id: 'w-r2', bg: '#FFFFFF' },
        { text: '52,1', align: 'right', headers: ['w-r2', 'w-mac', 'w-ca'] },
        { text: '14,2', align: 'right', headers: ['w-r2', 'w-mac', 'w-mg'] },
        { text: '7,49', align: 'right', headers: ['w-r2', 'w-fis', 'w-ph'] },
        { text: '338', align: 'right', headers: ['w-r2', 'w-fis', 'w-cd'] },
      ],
      [
        { text: 'S3 — Pianura Sud', header: true, scope: 'Row', id: 'w-r3', bg: '#EAF4F9' },
        { text: '61,8', align: 'right', headers: ['w-r3', 'w-mac', 'w-ca'] },
        { text: '16,5', align: 'right', headers: ['w-r3', 'w-mac', 'w-mg'] },
        { text: '7,42', align: 'right', headers: ['w-r3', 'w-fis', 'w-ph'] },
        { text: '412', align: 'right', headers: ['w-r3', 'w-fis', 'w-cd'] },
      ],
    ],
    {
      headerRowCount: 2,
      headerBg: '#0F4C75',
      stripeBg: '#F8FAFC',
      font: 'mono',
      boldFont: 'sansBold',
      colWidths: [155.28, 80, 85, 65, 110],
    }
  );

  // --- PAGE 6: Langelier Index Formula & Snowmelt Advisory (with Flaw 01-002 advisory as Artifact) ---
  doc.addPage();
  doc.addHeading(2, 'Equilibrio calco-carbonico e gestione della torbidità', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Per prevenire sia incrostazioni calcaree sia fenomeni corrosivi nelle tubazioni domestiche, il laboratorio verifica trimestralmente l’indice di saturazione di Langelier (LSI):',
    { tagType: 'TestoRapporto' }
  );

  doc.addFormula(
    'LSI = pH_misurato - pH_saturazione',
    'Indice di saturazione di Langelier uguale a pH misurato meno pH di saturazione del carbonato di calcio'
  );

  doc.addParagraph(
    'Avviso operativo stagionale : in occasione del disgelo primaverile rapido o di precipitazioni superiori a 60 mm in 24 ore, i torbidimetri in linea deviano automaticamente allo scarico la sorgente Monte Nero qualora la torbidità superi 0,8 NTU, garantendo continuità idrica dai pozzi profondi.',
    {
      tagType: 'TestoRapporto',
      bgColor: '#EAF4F9',
      borderColor: '#0F4C75',
      font: 'sansBold',
      pad: 10,
      flaw01002: 'f_01_002',
    }
  );

  // --- PAGE 7: Accredited Sampling Protocol (with Flaw 09-005 LBody directly under L) ---
  doc.addPage();
  doc.addHeading(2, 'Protocollo accreditato di campionamento in campo', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Ogni tecnico prelevatore segue rigorosamente la sequenza operativa certificata ISO/IEC 17025 per evitare contaminazioni accidentali del campione:',
    { tagType: 'TestoRapporto' }
  );

  doc.addList(
    [
      'Spurgare il rubinetto di prelievo per almeno tre minuti fino a stabilizzazione della temperatura e della conducibilità.',
      'Disinfettare il beccuccio metallico con fiamma o soluzione alcolica prima del campionamento microbiologico.',
      'Riempire i flaconi sterili da 500 mL lasciando uno spazio di testa di due centimetri per l’omogeneizzazione.',
      'Etichettare immediatamente ogni bottiglia con codice stazione, data, ora esatta e sigla dell’operatore.',
      'Trasportare i campioni in contenitori refrigerati a 4 °C (+/– 2 °C) e avviare le colture entro sei ore.',
    ],
    {
      ordered: true,
      numbering: 'Decimal',
      lblColor: '#0F4C75',
      flaw09005: 'f_09_005',
    }
  );

  // --- PAGE 8: Micropollutants & Methodology Footnote (with Flaw 19-003 Note missing /ID) ---
  doc.addPage();
  doc.addHeading(2, 'Ricerca di microinquinanti, PFAS e residui fitosanitari', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph([
    { text: 'Due campagne semestrali ad alta risoluzione sono state dedicate alla determinazione di trentasei composti fitosanitari e dodici sostanze perfluoroalchiliche (PFAS) mediante spettrometria di massa accoppiata a cromatografia liquida' },
    { text: '1', ref: true, font: 'sansBold', color: '#0F4C75' },
    { text: '. In tutte le stazioni di captazione la somma dei PFAS è risultata inferiore al limite di quantificazione di 0,005 µg/L (venti volte sotto la soglia europea di 0,10 µg/L).' },
  ], { tagType: 'TestoRapporto' });

  doc.addDivider({ color: '#0F4C75' });
  doc.addFootnote(
    'fn-valbruna-1',
    '1',
    'Analisi eseguite secondo metodo EPA 537.1 e UNI EN ISO 10304-1 per anioni disciolti presso il Laboratorio Consortile di Valbruna (accreditamento LAB-0942).',
    { flaw19003: 'f_19_003' }
  );

  // --- PAGE 9: Distribution Network Losses & 2027 Works ---
  doc.addPage();
  doc.addHeading(2, 'Efficienza della rete e investimenti previsti nel 2027', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph(
    'L’installazione di ventidue sensori acustici permanenti sulle dorsali principali ha consentito di individuare e riparare quattordici perdite occulte prima che affiorassero in superficie, portando le perdite idriche complessive dal 14,8 percento del 2024 all’11,2 percento nel 2026.',
    { tagType: 'TestoRapporto' }
  );
  doc.addParagraph(
    'Nel 2027 sono programmati il risanamento del serbatoio pensile di Borgo Alto (capacità 1 200 m3), il raddoppio dell’impianto fotovoltaico sul tetto della stazione di pompaggio Valbruna e la posa di sei nuove fontanelle pubbliche refrigerate nei plessi scolastici.',
    { tagType: 'TestoRapporto' }
  );

  // --- PAGE 10: Public Data Archive & Contacts (with Flaw 28-011 Link not inside <Link>) ---
  doc.addPage();
  doc.addHeading(2, 'Trasparenza, dati aperti e contatti del Consorzio', {
    tagType: 'SezTitolo',
    color: '#0F4C75',
    accentBarColor: '#0F4C75',
    spaceBefore: 0,
  });
  doc.addParagraph([
    { text: 'I certificati analitici completi di ciascun comune, i tracciati CSV delle serie storiche 2018–2026 e la mappa interattiva delle fontanelle pubbliche sono pubblicati in formato aperto sul ' },
    {
      text: 'portale trasparenza del Consorzio Idrico Valbruna',
      link: {
        url: 'https://consorziovalbruna.example/dati-2026',
        alt: 'Portale trasparenza e dati aperti sulla qualità delle acque del Consorzio Idrico Valbruna',
      },
      flawKey: 'f_28_011',
    },
    { text: '.' },
  ], { tagType: 'TestoRapporto' });

  doc.addParagraph(
    'Consorzio Idrico Valbruna · Via delle Sorgenti 15 · 2384 Valbruna\nLaboratorio Analisi: +39 0343 555 210 · Emergenze idriche 24 h: +39 0343 555 299 · Email: laboratorio@consorziovalbruna.example',
    { tagType: 'TestoRapporto', bgColor: '#EAF4F9', borderColor: '#0F4C75', pad: 10, fontSize: 9 }
  );

  return doc.finalize();
}
