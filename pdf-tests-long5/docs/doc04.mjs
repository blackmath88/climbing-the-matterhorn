import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC04_META = {
  documentId: 'doc04',
  language: 'it-CH',
  correctFile: 'b3r7n6p1.pdf',
  flawedFile: 'v9t2k5s8.pdf',
};

export function buildDoc04(isFlawed) {
  const title = 'Listino prezzi inverno 2026/2027 — Scuola Sci Monte Corvo';
  // Mistake 1 (02-001): Non-standard tag SchedaCorso maps to BloccoInfo which does not terminate in a standard type
  const roleMap = {
    TariffaNota: 'P',
    SchedaCorso: isFlawed ? 'BloccoInfo' : 'Div',
  };

  const pdf = new PdfDocument({
    title,
    description: 'Listino prezzi ufficiale dei corsi collettivi, lezioni private e noleggio attrezzatura della Scuola Sci Monte Corvo.',
    creator: 'Scuola Sci Monte Corvo',
    lang: 'it-CH',
    seed: isFlawed ? 'doc04-v-b' : 'doc04-v-a',
    multiStreamPages: true,
    useMcrDicts: true,
    roleMap,
    createDate: '2026-10-20T11:00:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [18, 78, 138],
    accentLight: [232, 243, 252],
    headerText: 'Scuola Sci Monte Corvo · Listino Prezzi Inverno 2026/2027',
    footerLeft: 'Scuola Sci Monte Corvo · Via della Funivia 12 · 6842 Valcorvo',
    pageWord: 'Pagina',
    multiStreamPages: true,
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '02-001',
      page: 1,
      box: [54, 62, 541.28, 775.89],
      object: pdf.structTreeRootNum,
      where: 'StructTreeRoot RoleMap dictionary entry /SchedaCorso -> /BloccoInfo',
      why: 'The non-standard tag /SchedaCorso maps to /BloccoInfo, which is not a standard PDF structure type and has no further mapping.',
      repair: 'Map /SchedaCorso in /RoleMap to the standard structure type /Div.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 1: Cover Banner (14-002 flaw: first heading is H2 instead of H1)
  L.newPage({ skipHeader: true });
  const banner = L.drawBanner({
    title: 'Listino prezzi inverno 2026/2027',
    subtitle: 'Scuola Sci Monte Corvo · Corsi collettivi, lezioni private e freeride guidato',
    metaLine: 'Stagione 5 dicembre 2026 – 11 aprile 2027 · Valcorvo (1\u2019480 – 2\u2019640 m s.l.m.)',
    titleTag: isFlawed ? 'H2' : 'H1',
    height: 92,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '14-002',
      page: banner.page,
      box: banner.box.map((n) => Math.round(n * 100) / 100),
      object: banner.titleElem.num,
      where: 'Page 1, main document title in top banner',
      why: 'The document uses numbered headings, but the first heading tag is H2 instead of H1.',
      repair: 'Change the structure element type of the main document title from H2 to H1.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawHeading('1. Benvenuti sulle piste di Monte Corvo', { level: 2, underline: true });
  L.drawParagraph(
    'La Scuola Sci Monte Corvo accompagna principianti, famiglie e sciatori esperti su quarantadue chilometri di piste battute tra la stazione intermedia di Pian Alto e la vetta del Corvo. Tutti i nostri diciotto maestri possiedono il brevetto federale e insegnano in italiano, tedesco, francese e inglese.',
    { tag: 'TariffaNota' }
  );
  L.drawParagraph(
    'Per gli appassionati di neve fresca offriamo uscite accompagnate in sicurezza con attrezzatura di autosoccorso completa, note anche nel linguaggio alpino internazionale come Freeride Touring, sempre previa verifica del bollettino valanghe.',
    { tag: 'TariffaNota', inlineForeign: { phrase: 'Freeride Touring', lang: 'en-GB' } }
  );

  const infoBox = pdf.createStructElem('SchedaCorso');
  pdf.appendChild(pdf.structRoot, infoBox);
  L.drawCalloutBox({
    title: 'Ufficio prenotazioni e punto di ritrovo principale',
    body: 'La sede della scuola si trova direttamente accanto alla partenza della cabinovia di Valcorvo, aperta tutti i giorni dalle 08:15 alle 17:15. Telefono: +41 91 555 42 18 · Posta elettronica: info@montecorvo-sci.example.',
    parent: infoBox,
    boldLeadIn: true,
  });

  // PAGE 2: Group Course Pricing Table (15-002 flaw) + Footnote missing ID (19-003 flaw)
  L.newPage();
  L.drawHeading('2. Tariffe corsi collettivi (bambini e adulti)', { level: 2, underline: true });
  L.drawParagraph(
    'I corsi collettivi si svolgono dal lunedì al venerdì in gruppi omogenei di massimo otto partecipanti. Le tariffe includono la pettorina identificativa e la gara conclusiva del venerdì con consegna del libretto di progresso.',
    { tag: 'TariffaNota', inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 2 (15-002): Merged column header "Tariffa settimanale (CHF)" tagged as TD instead of TH
  const groupTable = L.drawTable({
    caption: 'Tabella 1: Tariffe dei corsi collettivi per fascia d\u2019età e durata (CHF, skipass escluso).',
    colWidths: [155, 83, 83, 83, 83],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Corso e livello', isHeader: true, scope: 'Column', rowSpan: 2, id: 'c-liv' },
          { text: 'Mezza giornata (CHF)', isHeader: true, scope: 'Column', colSpan: 2, id: 'c-half', align: 'center' },
          { text: 'Tariffa settimanale (CHF)', isHeader: true, scope: 'Column', colSpan: 2, id: 'c-week', align: 'center', flawTagAsTd: isFlawed },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: '1 giorno', isHeader: true, scope: 'Column', id: 'c-1d', align: 'right' },
          { text: '3 giorni', isHeader: true, scope: 'Column', id: 'c-3d', align: 'right' },
          { text: '5 mattine', isHeader: true, scope: 'Column', id: 'c-5m', align: 'right' },
          { text: '5 giornate', isHeader: true, scope: 'Column', id: 'c-5f', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Giardino neve (4–6 anni)', isHeader: true, scope: 'Row', id: 'r-g' },
          { text: '58.00', align: 'right', headers: ['c-half', 'c-1d', 'r-g'] },
          { text: '155.00', align: 'right', headers: ['c-half', 'c-3d', 'r-g'] },
          { text: '230.00', align: 'right', headers: ['c-week', 'c-5m', 'r-g'] },
          { text: '345.00', align: 'right', headers: ['c-week', 'c-5f', 'r-g'] },
        ],
      },
      {
        cells: [
          { text: 'Ragazzi Blu / Rosso (7–14 anni)', isHeader: true, scope: 'Row', id: 'r-r' },
          { text: '64.00', align: 'right', headers: ['c-half', 'c-1d', 'r-r'] },
          { text: '172.00', align: 'right', headers: ['c-half', 'c-3d', 'r-r'] },
          { text: '255.00', align: 'right', headers: ['c-week', 'c-5m', 'r-r'] },
          { text: '380.00', align: 'right', headers: ['c-week', 'c-5f', 'r-r'] },
        ],
      },
      {
        cells: [
          { text: 'Adulti Principianti / Intermedio', isHeader: true, scope: 'Row', id: 'r-a' },
          { text: '72.00', align: 'right', headers: ['c-half', 'c-1d', 'r-a'] },
          { text: '195.00', align: 'right', headers: ['c-half', 'c-3d', 'r-a'] },
          { text: '290.00', align: 'right', headers: ['c-week', 'c-5m', 'r-a'] },
          { text: '430.00', align: 'right', headers: ['c-week', 'c-5f', 'r-a'] },
        ],
      },
      {
        cells: [
          { text: 'Snowboard Collettivo (tutti)', isHeader: true, scope: 'Row', id: 'r-s' },
          { text: '70.00', align: 'right', headers: ['c-half', 'c-1d', 'r-s'] },
          { text: '188.00', align: 'right', headers: ['c-half', 'c-3d', 'r-s'] },
          { text: '275.00', align: 'right', headers: ['c-week', 'c-5m', 'r-s'] },
          { text: '410.00', align: 'right', headers: ['c-week', 'c-5f', 'r-s'] },
        ],
      },
    ],
  });
  if (isFlawed && groupTable.flawHits.length > 0) {
    const hit = groupTable.flawHits[0];
    mistakes.push({
      condition: '15-002',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Tabella 1 merged column header "Tariffa settimanale (CHF)"',
      why: 'The spanning column header cell in the header row is tagged as TD instead of TH with Scope Column.',
      repair: 'Change the structure element type of "Tariffa settimanale (CHF)" from TD to TH and add /Scope /Column.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Lezioni private individuali e piccoli gruppi', { level: 3 });
  L.drawParagraph(
    'Una lezione privata di due ore costa CHF 165 per una persona, CHF 195 per due partecipanti e CHF 225 per tre partecipanti. La giornata intera (cinque ore di insegnamento personalizzato) ammonta a CHF 390 fino a due persone.',
    { tag: 'TariffaNota' }
  );

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 145, 160], spaceBefore: 14, spaceAfter: 6 });
  // Mistake 3 (19-003): Note tag omits required /ID entry
  const fn1 = L.drawFootnote(
    '1',
    'Lo skipass degli impianti di risalita Monte Corvo non è incluso nei prezzi dei corsi. I bambini fino a sei anni accedono gratuitamente al tappeto mobile del Giardino neve.',
    { id: 'fn-corvo-1', flawOmitId: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '19-003',
      page: fn1.page,
      box: fn1.box.map((n) => Math.round(n * 100) / 100),
      object: fn1.objNum,
      where: 'Page 2, footnote 1 Note structure element',
      why: 'The Note structure element does not contain the required ID entry.',
      repair: 'Add a unique /ID entry (e.g. "fn-corvo-1") to the Note structure element and register it in StructTreeRoot /IDTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 3: Two-Column Safety & Equipment Rules (09-001 interleaved) + Checklist (09-005 flaw)
  L.newPage();
  L.drawHeading('3. Norme di sicurezza e attrezzatura consigliata', { level: 2, underline: true });

  // Mistake 4 (09-001): Two columns read interleaved across columns instead of column-by-column
  const rulesCols = L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Casco e protezione visiva' },
      { type: 'p', text: 'Il casco omologato è obbligatorio per tutti i minori di sedici anni iscritti ai corsi collettivi e vivamente raccomandato agli adulti. Maschera da sci o occhiali con filtro UV proteggono dal riverbero in quota.' },
      { type: 'h3', text: 'Condizioni meteorologiche' },
      { type: 'p', text: 'Le lezioni si tengono con qualsiasi tempo, salvo chiusura totale degli impianti per vento forte o rischio valanghe. In caso di chiusura, le ore non fruite vengono convertite in buono stagionale.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Assicurazione infortuni' },
      { type: 'p', text: 'La copertura contro gli infortuni e la responsabilità civile personale sono a carico dei partecipanti. La scuola non risponde di eventuali danni all\u2019attrezzatura personale durante le esercitazioni.' },
      { type: 'h3', text: 'Annullamento della prenotazione' },
      { type: 'p', text: 'Disdette comunicate fino a 48 ore prima dell\u2019inizio del corso sono gratuite. Per cancellazioni tardive senza certificato medico viene trattenuto il cinquanta percento della quota.' },
    ],
    flawOrder: isFlawed ? 'interleaved' : null,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '09-001',
      page: rulesCols.page,
      box: rulesCols.box.map((n) => Math.round(n * 100) / 100),
      object: rulesCols.objNum,
      where: 'Page 3, two-column safety and cancellation rules under section 3',
      why: 'The structure tree interleaves headings and paragraphs alternately across the left and right columns instead of reading the left column completely before the right column.',
      repair: 'Reorder the children of the two-column Sect so all left-column items precede all right-column items.',
      personSupplies: 'Left column (Casco e protezione visiva, Condizioni meteorologiche) followed by right column (Assicurazione infortuni, Annullamento della prenotazione).',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  L.drawHeading('Lista di controllo prima della partenza', { level: 3 });
  // Mistake 5 (09-005): List mark and text combined in a single P directly inside LI
  const equipList = L.drawList(
    [
      'Sci o tavola con lamine controllate e attacchi regolati in base a peso e livello tecnico.',
      'Scarponi ben asciutti della misura corretta e calze tecniche senza pieghe.',
      'Guanti impermeabili, giacca antivento a strati e crema solare ad alta protezione.',
      'Tessera skipass carica e numero di cellulare di un contatto d\u2019emergenza per i minori.',
    ],
    {
      ordered: false,
      listNumbering: 'Disc',
      flawCombineMarkAndText: isFlawed,
    }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '09-005',
      page: equipList.page,
      box: equipList.box.map((n) => Math.round(n * 100) / 100),
      object: equipList.objNum,
      where: 'Page 3, bulleted pre-departure equipment checklist',
      why: 'Each LI directly contains a single P combining the bullet mark and item text instead of separate Lbl and LBody elements.',
      repair: 'Split each LI child into an Lbl element for the bullet marker and an LBody element for the item text.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 4: Slope Difficulty Distribution Chart + Caption flaw (13-003)
  L.newPage();
  L.drawHeading('4. Comprensorio sciistico e distribuzione delle piste', { level: 2, underline: true });
  L.drawParagraph(
    'Il comprensorio di Monte Corvo conta complessivamente 42 chilometri di piste suddivisi in 14 km di piste blu (facili, 33 %), 20 km di piste rosse (medie, 48 %) e 8 km di piste nere (difficili, 19 %). Le aree scuola si concentrano sui pendii dolci di Pian Alto a 1\u2019820 metri.',
    { tag: 'TariffaNota' }
  );

  // Mistake 6 (13-003): Figure caption tagged as P instead of Caption
  const slopeFig = L.drawFigure({
    width: 460,
    height: 168,
    alt: 'Grafico a barre orizzontali della ripartizione dei 42 km di piste a Monte Corvo: piste blu facili 14 km (33 percento), piste rosse medie 20 km (48 percento), piste nere difficili 8 km (19 percento).',
    caption: 'Figura 1: Ripartizione dei 42 chilometri di piste del comprensorio Monte Corvo per difficoltà.',
    captionAsP: isFlawed,
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.96 0.98 1.00 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.74 0.82 0.90 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      L._emitTextOps(o, 'F2', 9.4, x + 18, y + h - 22, 'Distribuzione dei 42 km di piste per categoria di difficoltà', [18, 78, 138]);

      const bars = [
        { lbl: 'Piste blu (facili)', km: 14, pct: '33 %', color: [36, 118, 196] },
        { lbl: 'Piste rosse (medie)', km: 20, pct: '48 %', color: [192, 46, 54] },
        { lbl: 'Piste nere (difficili)', km: 8, pct: '19 %', color: [38, 44, 52] },
      ];
      bars.forEach((b, i) => {
        const by = y + h - 62 - i * 38;
        const bw = (b.km / 22) * 230;
        L._emitTextOps(o, 'F2', 8.8, x + 18, by + 6, b.lbl, [28, 34, 40]);
        o.push(`${rgb(...b.color)} rg`);
        o.push(`${(x + 148).toFixed(2)} ${by.toFixed(2)} ${bw.toFixed(2)} 20 re f`);
        L._emitTextOps(o, 'F2', 8.5, x + 156 + bw, by + 6, `${b.km} km (${b.pct})`, [28, 34, 40]);
      });
      o.push('Q');
    },
  });
  if (isFlawed && slopeFig.captionElem) {
    mistakes.push({
      condition: '13-003',
      page: slopeFig.page,
      box: slopeFig.captionBox.map((n) => Math.round(n * 100) / 100),
      object: slopeFig.captionElem.num,
      where: 'Page 4, caption below Figura 1 slope distribution chart',
      why: 'The figure caption is tagged as P instead of Caption.',
      repair: 'Change the structure element type of the caption from P to Caption and associate it with the Figure element.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 5: Meeting Points Table (VALID TRAP: table without row headers that needs none!)
  L.newPage();
  L.drawHeading('5. Punti di ritrovo e orari giornalieri', { level: 2, underline: true });
  L.drawParagraph(
    'Si prega di presentarsi al punto di ritrovo indicato quindici minuti prima dell\u2019inizio della lezione. La tabella seguente elenca gli orari e le zone di partenza suddivisi per fascia.',
    { tag: 'TariffaNota' }
  );

  // Valid trap: table without row headers that needs none (pure schedule log with column headers only)
  L.drawTable({
    caption: 'Tabella 2: Orari giornalieri e punti di ritrovo presso le stazioni di Valcorvo.',
    colWidths: [110, 120, 145, 112],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Orario', isHeader: true, scope: 'Column' },
          { text: 'Fascia corso', isHeader: true, scope: 'Column' },
          { text: 'Punto di ritrovo', isHeader: true, scope: 'Column' },
          { text: 'Quota', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '09:30 – 12:00' },
          { text: 'Giardino neve' },
          { text: 'Bandiera gialla Pian Alto' },
          { text: '1\u2019820 m', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '09:45 – 12:15' },
          { text: 'Ragazzi Blu / Rosso' },
          { text: 'Arrivo cabinovia Valcorvo' },
          { text: '1\u2019840 m', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '10:00 – 12:30' },
          { text: 'Adulti collettivo' },
          { text: 'Piazzale Rifugio Stella' },
          { text: '2\u2019050 m', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '13:30 – 15:30' },
          { text: 'Sessione pomeridiana' },
          { text: 'Arrivo cabinovia Valcorvo' },
          { text: '1\u2019840 m', align: 'right' },
        ],
      },
    ],
  });

  // PAGE 6: Booking Links & Inquiry Form
  L.newPage();
  L.drawHeading('6. Iscrizione online e richiesta disponibilità', { level: 2, underline: true });
  L.drawParagraph(
    'Durante le settimane di alta stagione (Natale, Capodanno e vacanze di febbraio) consigliamo di riservare i corsi collettivi e le lezioni private con almeno dieci giorni di anticipo.',
    { tag: 'TariffaNota' }
  );

  L.drawLinkLine({
    prefix: 'Portale iscrizioni:',
    linkText: 'https://montecorvo-sci.example/iscrizioni',
    uri: 'https://montecorvo-sci.example/iscrizioni',
    contents: 'Aprire il portale di iscrizione online della Scuola Sci Monte Corvo',
  });

  L.drawTextFieldRow({
    label: 'Nome e cognome partecipante:',
    fieldName: 'sci_partecipante',
    tu: 'Nome e cognome del partecipante al corso di sci',
  });
  L.drawTextFieldRow({
    label: 'Data inizio corso desiderata:',
    fieldName: 'sci_data_inizio',
    tu: 'Data di inizio corso desiderata (GG.MM.AAAA)',
  });
  L.drawCheckboxRow({
    label: 'Richiedo anche la prenotazione del noleggio sci e scarponi presso il partner locale.',
    fieldName: 'sci_noleggio',
    tu: 'Richiesta prenotazione noleggio attrezzatura',
  });

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
