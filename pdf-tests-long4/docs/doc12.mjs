import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 12: Fire inspection report with photos as architectural/safety drawings (Italian, it-CH, 6 pages).
 * Variations: hierarchical ParentTree /Kids, /MCR references, inherited /Resources, split text pieces.
 */
export function buildDoc12(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Rapporto d\'ispezione antincendio — Edificio Artigianale Corte Nuova',
    description: 'Verbale di controllo periodico antincendio per l\'edificio artigianale Corte Nuova con rilievi grafici, tabella di conformità e scadenze di adeguamento.',
    creator: 'Ispettorato Antincendio Distretto Valserena',
    language: 'it-CH',
    catalogLang: flawed ? null : 'it-CH', // 11-001: Natural language cannot be determined
    seed: flawed ? 'doc12-v2' : 'doc12-v1',
    runningHeader: 'Rapporto d\'ispezione antincendio — Corte Nuova',
    runningFooter: 'Ispettorato Antincendio Valserena · Verbale IA-2026-419',
    parentTreeKids: true,
    useMcr: true,
    inheritedResources: true,
    splitTextPieces: true,
    colors: {
      primary: [0.70, 0.13, 0.11],
      accent: [0.21, 0.24, 0.28],
      text: [0.12, 0.13, 0.15],
      muted: [0.40, 0.43, 0.46],
      lightBg: [0.98, 0.95, 0.95],
      border: [0.80, 0.76, 0.76],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '11-001',
      page: null,
      box: null,
      objectRef: 'catalog',
      where: 'Document Catalog /Lang entry',
      why: 'The Catalog dictionary omits the /Lang entry and no structure elements declare a language, so the natural language of page content cannot be determined.',
      repair: 'Add /Lang (it-CH) to the Document Catalog dictionary.',
      personSupplies: 'it-CH',
      evidenceNeeded: 'file',
      acceptAlso: ['11-002'],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Controllo periodico · Verbale n. IA-2026-419 · 14 novembre 2026',
    title: 'Rapporto d\'ispezione antincendio — Edificio Artigianale Corte Nuova',
    subtitle: 'Verifica vie di fuga, compartimentazioni EI 60, estintori portatili e segnaletica d\'emergenza — Via dell\'Officina 11, 6991 Castiglione',
  });

  doc.addHeading('1. Dati generali dell\'edificio e oggetto del controllo', { level: 2, accentBar: true });
  doc.addParagraph([
    { text: 'Il giorno 14 novembre 2026 l\'Ispettorato Antincendio del Distretto Valserena ha eseguito l\'ispezione quinquennale dell\'edificio artigianale Corte Nuova (3 piani fuori terra, superficie lorda di pavimento 1 480 m², occupazione massima autorizzata 45 persone). Il controllo è stato svolto alla presenza del responsabile della sicurezza Ing. Marco Bellini secondo le prescrizioni antincendio vigenti' },
    { text: '1', tag: 'Reference', superscript: true },
    { text: '.' },
  ]);

  doc.addList([
    'Destinazione d\'uso: falegnameria e deposito al piano terreno (Compartimento A), uffici tecnici al primo piano (Compartimento B), archivio e locale impianti al secondo piano (Compartimento C).',
    'Impianti esistenti: rivelazione automatica d\'incendio con centrale all\'ingresso principale, sei estintori a polvere/CO₂ da 6 kg, illuminazione d\'emergenza autonoma.',
    'Esito sintetico: conforme con tre prescrizioni minori da sanare entro il 31 gennaio 2027 (dettaglio a pagina 5).',
  ]);

  doc.addFootnote({
    number: '1',
    text: 'Direttiva antincendio AICAA 2026, articoli 14–22 (vie di fuga e impianti di spegnimento negli edifici artigianali).',
    id: 'fn-fire-1',
  });

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('2. Rilievo fotografico-grafico: Planimetria vie di fuga piano terreno', { level: 2, accentBar: true });
  doc.addParagraph(
    'La Figura 1 riproduce lo schema rilevato al piano terreno con le due uscite di sicurezza contrapposte, la posizione dei tre estintori portatili E1–E3 e il percorso di evacuazione verso il punto di raccolta esterno sul piazzale est.',
    {}
  );

  const fig1 = doc.addVectorFigure({
    height: 220,
    alt: 'Disegno planimetrico del piano terreno dell\'edificio Corte Nuova: a sinistra la falegnameria con porta tagliafuoco EI 60 verso il corridoio centrale, al centro il vano scale protetto, a destra il deposito; tre estintori rossi (E1 ingresso, E2 corridoio, E3 deposito) e due uscite di sicurezza verdi a nord e ad est verso il punto di raccolta.',
    caption: 'Figura 1: Planimetria rilevata al piano terreno con uscite di sicurezza (verde) e postazioni estintori E1–E3 (rosso).',
    captionFlaw: flawed ? '13-003' : null,
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.97 0.97 0.98 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.22 0.24 0.28 RG 1.4 w ${fmtNum(x + 24)} ${fmtNum(y + 34)} ${fmtNum(w - 110)} ${fmtNum(h - 68)} re S Q`);

      // Interior walls
      p.pushOp(`q 0.22 0.24 0.28 RG 1 w ${fmtNum(x + 175)} ${fmtNum(y + 34)} m ${fmtNum(x + 175)} ${fmtNum(y + h - 34)} l ${fmtNum(x + 265)} ${fmtNum(y + 34)} m ${fmtNum(x + 265)} ${fmtNum(y + h - 34)} l S Q`);
      // Room labels
      p.pushOp(`BT /F2 8.5 Tf 0.18 0.20 0.24 rg ${fmtNum(x + 58)} ${fmtNum(y + 112)} Td ${b.encode('F2', 'Falegnameria')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.35 0.38 0.42 rg ${fmtNum(x + 62)} ${fmtNum(y + 98)} Td ${b.encode('F1', '(Compartimento A)')} Tj ET`);
      p.pushOp(`BT /F2 8.2 Tf 0.18 0.20 0.24 rg ${fmtNum(x + 188)} ${fmtNum(y + 112)} Td ${b.encode('F2', 'Vano scale')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.35 0.38 0.42 rg ${fmtNum(x + 196)} ${fmtNum(y + 98)} Td ${b.encode('F1', 'EI 60')} Tj ET`);
      p.pushOp(`BT /F2 8.5 Tf 0.18 0.20 0.24 rg ${fmtNum(x + 305)} ${fmtNum(y + 112)} Td ${b.encode('F2', 'Deposito')} Tj ET`);

      // Green emergency exits
      p.pushOp(`q 0.10 0.56 0.24 rg ${fmtNum(x + 205)} ${fmtNum(y + h - 38)} 34 8 re f Q`);
      p.pushOp(`BT /F2 7.5 Tf 0.10 0.56 0.24 rg ${fmtNum(x + 192)} ${fmtNum(y + h - 22)} Td ${b.encode('F2', 'USCITA NORD')} Tj ET`);
      p.pushOp(`q 0.10 0.56 0.24 rg ${fmtNum(x + w - 90)} ${fmtNum(y + 96)} 8 34 re f Q`);
      p.pushOp(`BT /F2 7.5 Tf 0.10 0.56 0.24 rg ${fmtNum(x + w - 76)} ${fmtNum(y + 116)} Td ${b.encode('F2', 'USCITA EST')} Tj ET`);
      p.pushOp(`BT /F1 7.4 Tf 0.10 0.56 0.24 rg ${fmtNum(x + w - 76)} ${fmtNum(y + 104)} Td ${b.encode('F1', 'Punto raccolta')} Tj ET`);

      // Red extinguisher stations E1, E2, E3
      const exts = [
        { ex: 40, ey: 44, lbl: 'E1' },
        { ex: 184, ey: 44, lbl: 'E2' },
        { ex: 368, ey: 44, lbl: 'E3' },
      ];
      for (const e of exts) {
        p.pushOp(`q 0.72 0.13 0.11 rg ${fmtNum(x + e.ex)} ${fmtNum(y + e.ey)} 18 14 re f Q`);
        p.pushOp(`BT /F2 7.5 Tf 1 1 1 rg ${fmtNum(x + e.ex + 4)} ${fmtNum(y + e.ey + 4)} Td ${b.encode('F2', e.lbl)} Tj ET`);
      }
    },
  });

  if (flawed && fig1.captionNode) {
    doc.recordMistake({
      condition: '13-003',
      page: fig1.captionNode.pageIdx + 1,
      box: fig1.captionNode.bbox,
      objectRef: fig1.captionNode,
      where: 'Page 2 caption beneath Figure 1',
      why: 'The caption for Figure 1 is tagged as a regular <P> instead of a <Caption> structure element.',
      repair: 'Change the structure element type of the Figure 1 caption from <P> to <Caption>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('3. Rilievi fotografici come disegni tecnici (Postazioni e vano scale)', { level: 2, accentBar: true });

  const fig2 = doc.addVectorFigure({
    height: 145,
    alt: 'Disegno in prospetto della postazione estintore E2 nel corridoio centrale: estintore rosso da 6 kg appeso a 1,10 m da terra con etichetta di revisione valida fino a ottobre 2027, sovrastato dal pittogramma fotoluminescente e dalla lampada di sicurezza verde sopra la porta.',
    caption: 'Figura 2: Prospetto della postazione estintore E2 e segnaletica luminosa d\'uscita nel corridoio centrale.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.96 0.96 0.97 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.78 0.79 0.82 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);
      // Floor line
      p.pushOp(`q 0.35 0.37 0.40 RG 1 w ${fmtNum(x + 20)} ${fmtNum(y + 22)} m ${fmtNum(x + w - 20)} ${fmtNum(y + 22)} l S Q`);
      // Fire extinguisher cylinder
      p.pushOp(`q 0.72 0.13 0.11 rg ${fmtNum(x + 86)} ${fmtNum(y + 48)} 26 52 re f Q`);
      p.pushOp(`q 0.18 0.19 0.21 rg ${fmtNum(x + 93)} ${fmtNum(y + 100)} 12 8 re f Q`);
      p.pushOp(`BT /F2 7.5 Tf 1 1 1 rg ${fmtNum(x + 92)} ${fmtNum(y + 72)} Td ${b.encode('F2', '6 kg')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.20 0.22 0.25 rg ${fmtNum(x + 124)} ${fmtNum(y + 84)} Td ${b.encode('F1', 'Estintore E2 (revisione 10/2027)')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.20 0.22 0.25 rg ${fmtNum(x + 124)} ${fmtNum(y + 68)} Td ${b.encode('F1', 'Altezza maniglia: 1,10 m (conforme)')} Tj ET`);
      // Illuminated exit sign
      p.pushOp(`q 0.10 0.56 0.24 rg ${fmtNum(x + 310)} ${fmtNum(y + 92)} 135 28 re f Q`);
      p.pushOp(`BT /F2 9 Tf 1 1 1 rg ${fmtNum(x + 324)} ${fmtNum(y + 102)} Td ${b.encode('F2', 'USCITA  --->')} Tj ET`);
    },
  });

  doc.addVectorFigure({
    height: 145,
    alt: 'Disegno in sezione del vano scale protetto tra piano terreno e primo piano: larghezza libera della rampa pari a 1,25 m (minimo normativo 1,20 m), corrimano continuo su entrambi i lati e assenza di materiale combustibile sui pianerottoli.',
    caption: 'Figura 3: Verifica della larghezza utile del vano scale protetto (1,25 m liberi, nessun ingombro).',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.96 0.96 0.97 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.78 0.79 0.82 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);
      // Staircase steps profile
      p.pushOp(`q 0.24 0.26 0.30 RG 1.4 w ${fmtNum(x + 40)} ${fmtNum(y + 28)} m ${fmtNum(x + 110)} ${fmtNum(y + 28)} l ${fmtNum(x + 110)} ${fmtNum(y + 46)} l ${fmtNum(x + 150)} ${fmtNum(y + 46)} l ${fmtNum(x + 150)} ${fmtNum(y + 64)} l ${fmtNum(x + 190)} ${fmtNum(y + 64)} l ${fmtNum(x + 190)} ${fmtNum(y + 82)} l ${fmtNum(x + 230)} ${fmtNum(y + 82)} l ${fmtNum(x + 230)} ${fmtNum(y + 100)} l ${fmtNum(x + 320)} ${fmtNum(y + 100)} l S Q`);
      // Handrail line
      p.pushOp(`q 0.70 0.13 0.11 RG 1.6 w ${fmtNum(x + 110)} ${fmtNum(y + 68)} m ${fmtNum(x + 230)} ${fmtNum(y + 122)} l S Q`);
      p.pushOp(`BT /F2 8.2 Tf 0.18 0.20 0.24 rg ${fmtNum(x + 335)} ${fmtNum(y + 92)} Td ${b.encode('F2', 'Larghezza libera: 1,25 m')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.32 0.35 0.39 rg ${fmtNum(x + 335)} ${fmtNum(y + 76)} Td ${b.encode('F1', 'Minimo AICAA: 1,20 m')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.10 0.56 0.24 rg ${fmtNum(x + 335)} ${fmtNum(y + 60)} Td ${b.encode('F1', 'Esito: CONFORME')} Tj ET`);
    },
  });

  if (flawed) {
    // 09-001: Move Figure 2 <Figure> to the END of Page 3's structure tree (after Figure 3 and its Caption)!
    const idx = doc.docRoot.children.indexOf(fig2.figNode);
    if (idx !== -1) {
      doc.docRoot.children.splice(idx, 1);
      doc.docRoot.children.push(fig2.figNode);
    }
    doc.recordMistake({
      condition: '09-001',
      page: fig2.pageIdx + 1,
      box: fig2.bbox,
      objectRef: fig2.figNode,
      where: 'Page 3 Figure 2 (<Figure> element placed after Figure 3 in the tag tree)',
      why: 'The <Figure> structure element for Figure 2 appears at the end of Page 3 after Figure 3 and its caption instead of immediately before its own caption, breaking logical reading order.',
      repair: 'Move the Figure 2 <Figure> structure element back above its own <Caption> and before Figure 3 in the structure tree.',
      personSupplies: 'Immediately after the Section 3 heading and before the Figure 2 Caption',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('4. Tabella riepilogativa di conformità per compartimento', { level: 2, accentBar: true });
  doc.addParagraph(
    'La Tabella 1 sintetizza l\'esito delle verifiche tecniche eseguite nei tre compartimenti tagliafuoco dell\'edificio.',
    {}
  );

  const compTable = doc.addTable({
    caption: 'Tabella 1: Esito controlli antincendio per compartimento (14 novembre 2026)',
    colWidths: [115, 93, 93, 93, 93],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Compartimento', th: true, rowSpan: 2, id: 'fi-c', scope: 'Column' },
          { text: 'Sistemi attivi', th: true, colSpan: 2, id: 'fi-a', scope: 'Column', align: 'center' },
          { text: 'Esodo e compartimentazione', th: true, colSpan: 2, id: 'fi-e', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Rilevazione', th: true, id: 'fi-r', headers: ['fi-a'] },
          { text: 'Estintori', th: true, id: 'fi-x', headers: ['fi-a'] },
          { text: 'Vie di fuga', th: true, id: 'fi-v', headers: ['fi-e'], tagOverride: flawed ? 'TD' : 'TH' },
          { text: 'Porte EI 60', th: true, id: 'fi-p', headers: ['fi-e'] },
        ],
      },
      {
        cells: [
          { text: 'A · Falegnameria (PT)', th: true, scope: 'Row', id: 'fr-a' },
          { text: 'Conforme', headers: ['fr-a', 'fi-a', 'fi-r'] },
          { text: 'Conforme (E1–E3)', headers: ['fr-a', 'fi-a', 'fi-x'] },
          { text: 'Conforme', headers: ['fr-a', 'fi-e', 'fi-v'] },
          { text: 'Chiudiporta da tarare', headers: ['fr-a', 'fi-e', 'fi-p'] },
        ],
      },
      {
        cells: [
          { text: 'B · Uffici tecnici (1° P)', th: true, scope: 'Row', id: 'fr-b' },
          { text: 'Conforme', headers: ['fr-b', 'fi-a', 'fi-r'] },
          { text: 'Conforme (E4–E5)', headers: ['fr-b', 'fi-a', 'fi-x'] },
          { text: 'Conforme', headers: ['fr-b', 'fi-e', 'fi-v'] },
          { text: 'Conforme', headers: ['fr-b', 'fi-e', 'fi-p'] },
        ],
      },
      {
        cells: [
          { text: 'C · Archivio (2° P)', th: true, scope: 'Row', id: 'fr-c' },
          { text: 'Sensore da pulire', headers: ['fr-c', 'fi-a', 'fi-r'] },
          { text: 'Etichetta E6 scaduta', headers: ['fr-c', 'fi-a', 'fi-x'] },
          { text: 'Conforme', headers: ['fr-c', 'fi-e', 'fi-v'] },
          { text: 'Conforme', headers: ['fr-c', 'fi-e', 'fi-p'] },
        ],
      },
    ],
  });

  if (flawed) {
    const colHdr = compTable.cellNodes.find((cn) => cn.r === 1 && cn.c === 3);
    doc.recordMistake({
      condition: '15-002',
      page: compTable.pageIdx + 1,
      box: colHdr.bbox,
      objectRef: colHdr.node,
      where: 'Page 4 Table 1 sub-column header cell "Vie di fuga"',
      why: 'The column header cell "Vie di fuga" under the merged header "Esodo e compartimentazione" is tagged as <TD> instead of <TH>.',
      repair: 'Change the structure type of the column header cell "Vie di fuga" from <TD> to <TH>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('5. Prescrizioni di adeguamento e termini', { level: 2, accentBar: true });
  doc.addParagraph([
    { text: 'Le tre non conformità minori elencate di seguito devono essere eliminate entro il 31 gennaio 2027, trasmettendo prova fotografica all\'Ispettorato Antincendio' },
    { text: '2', tag: 'Reference', superscript: true },
    { text: ':' },
  ]);

  doc.addList([
    'Compartimento A (porta EI 60 verso vano scale): regolare la forza di chiusura del chiudiporta idraulico affinché l\'anta agganci automaticamente lo scrocco.',
    'Compartimento C (archivio): eseguire la pulizia e la prova funzionale del rivelatore ottico di fumo n. 14 tramite ditta certificata.',
    'Compartimento C (estintore E6): rinnovare la revisione triennale dell\'estintore CO₂ da 6 kg (ultima verifica scaduta nell\'ottobre 2026).',
  ], { ordered: true, listNumbering: 'Decimal' });

  const fn2 = doc.addFootnote({
    number: '2',
    text: 'Mancato adempimento entro il termine fissato comporta un sopralluogo supplementare a pagamento secondo l\'art. 9 del tariffario cantonale.',
    id: flawed ? null : 'fn-fire-2',
    tagType: flawed ? 'P' : 'Note',
  });

  if (flawed) {
    doc.recordMistake({
      condition: '19-001',
      page: fn2.pageIdx + 1,
      box: fn2.bbox,
      objectRef: fn2.node,
      where: 'Page 5 footnote 2 at the bottom of Section 5',
      why: 'Footnote 2 is tagged as a regular <P> paragraph instead of a <Note> structure element.',
      repair: 'Change footnote 2 from <P> to <Note> and assign it a unique /ID (such as "fn-fire-2").',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 6 ====================
  const p6 = doc.addPage({ footerFlaw: flawed ? '18-001' : null });
  if (flawed && p6._footerNode) {
    doc.recordMistake({
      condition: '18-001',
      page: 6,
      box: p6._footerNode.bbox,
      objectRef: p6._footerNode,
      where: 'Page 6 running page footer ("Ispettorato Antincendio Valserena · Verbale IA-2026-419" and page number 6)',
      why: 'The running page footer on page 6 is tagged as a <P> element instead of being marked as a pagination Artifact.',
      repair: 'Remove the <P> tag from the page 6 running footer and mark it as /Artifact << /Type /Pagination /Subtype /Footer >>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-001'],
    });
  }

  doc.addHeading('6. Dichiarazione dell\'ispettore e visto di presa conoscenza', { level: 2, accentBar: true });
  doc.addParagraph(
    'Il presente rapporto attesta lo stato di fatto riscontrato in data 14 novembre 2026. Il prossimo controllo periodico ordinario è pianificato per novembre 2031, fatte salve eventuali modifiche strutturali o cambi di destinazione d\'uso.',
    {}
  );

  doc.addPrintField({
    label: 'Firma dell\'ispettore (Geom. Davide Ferri):',
    desc: 'Spazio per la firma manoscritta dell\'ispettore antincendio',
    role: 'tv',
    width: 210,
  });
  doc.addPrintField({
    label: 'Visto responsabile sicurezza (Ing. Marco Bellini):',
    desc: 'Spazio per la firma di presa conoscenza del responsabile sicurezza',
    role: 'tv',
    width: 190,
  });

  return doc.finalize();
}
