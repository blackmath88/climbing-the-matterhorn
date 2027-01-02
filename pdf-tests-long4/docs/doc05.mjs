import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 05: Swimming course programme with an interactive enrolment form (Italian, it-CH, 6 pages).
 * Variations: inherited /Resources on /Pages, compressed object streams, custom role-mapped tags.
 */
export function buildDoc05(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Programma corsi di nuoto e modulo d\'iscrizione — Piscina Comunale Valverde',
    description: 'Calendario corsi di nuoto primavera-estate 2027, livelli didattici, orari delle corsie e modulo interattivo d\'iscrizione.',
    creator: 'Direzione Piscina Comunale Valverde',
    language: 'it-CH',
    seed: flawed ? 'doc05-v2' : 'doc05-v1',
    runningHeader: 'Corsi di nuoto 2027 — Piscina Comunale Valverde',
    runningFooter: 'Piscina Comunale Valverde · Stagione 2027',
    inheritedResources: true,
    useObjectStreams: true,
    roleMap: {
      CorsoTesto: 'P',
      SezioneNuoto: 'H2',
    },
    colors: {
      primary: [0.05, 0.35, 0.60],
      accent: [0.80, 0.28, 0.20],
      text: [0.11, 0.14, 0.18],
      muted: [0.39, 0.44, 0.49],
      lightBg: [0.93, 0.96, 0.99],
      border: [0.74, 0.81, 0.88],
    },
  });

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Stagione Primavera / Estate 2027 · Iscrizioni aperte',
    title: 'Programma corsi di nuoto e modulo d\'iscrizione — Piscina Comunale Valverde',
    subtitle: 'Corsi per bambini, ragazzi e adulti da marzo a luglio 2027 · Vasca coperta da 25 m e vasca didattica',
  });

  doc.addHeading('Calendario della stagione 2027', { level: 2, tagType: 'SezioneNuoto', accentBar: true });
  doc.addParagraph(
    'La Piscina Comunale Valverde propone due cicli didattici di dieci lezioni ciascuno tra marzo e luglio 2027. Il Ciclo Primavera si svolge dall\'8 marzo al 15 maggio 2027 (pausa pasquale dal 29 marzo al 5 aprile); il Ciclo Estate si tiene dal 18 maggio al 24 luglio 2027.',
    { tagType: 'CorsoTesto' }
  );
  doc.addParagraph(
    'Ogni gruppo è composto da un massimo di otto partecipanti per i livelli base e di dieci partecipanti per i corsi di perfezionamento adulti. Tutti i monitori possiedono il brevetto federale di salvataggio e la qualifica didattica per l\'insegnamento acquatico.',
    { tagType: 'CorsoTesto' }
  );

  doc.addHeading('Norme d\'accesso e igiene in vasca', { level: 3 });
  doc.addList([
    'È obbligatorio indossare la cuffia da nuoto e fare la doccia saponata prima di accedere al piano vasca.',
    'Gli accompagnatori dei bambini sotto gli 8 anni possono entrare negli spogliatoi dedicati 15 minuti prima della lezione.',
    'Il biglietto d\'ingresso alla piscina per la durata del corso è incluso nella quota d\'iscrizione.',
    'In caso di assenza per malattia certificata superiore a due lezioni consecutive, viene riconosciuto un buono per il ciclo successivo.',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  const h2Levels = doc.addHeading('Livelli didattici e prerequisiti', {
    level: 2,
    tagType: flawed ? 'P' : 'SezioneNuoto',
    accentBar: true,
    addOutline: !flawed,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '14-001',
      page: h2Levels.pageIdx + 1,
      box: h2Levels.bbox,
      objectRef: h2Levels,
      where: 'Page 2 section heading "Livelli didattici e prerequisiti"',
      why: 'The visual level-2 section heading "Livelli didattici e prerequisiti" is tagged as a plain <P> instead of an <H2> heading.',
      repair: 'Change the structure type of "Livelli didattici e prerequisiti" from <P> to <H2> (or the role-mapped <SezioneNuoto>).',
      personSupplies: 'H2',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addParagraph(
    'La progressione didattica segue cinque livelli ufficiali. Prima dell\'iscrizione al livello Delfino o Stile libero, i nuovi allievi sostengono una breve valutazione gratuita in acqua.',
    { tagType: 'CorsoTesto' }
  );

  doc.addTable({
    caption: 'Tabella 1: Livelli didattici, età consigliata e tariffe per ciclo (10 lezioni)',
    colWidths: [98, 132, 82, 85, 90],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Livello', th: true, rowSpan: 2, id: 'sw-lv', scope: 'Column' },
          { text: 'Obiettivo principale', th: true, rowSpan: 2, id: 'sw-ob', scope: 'Column' },
          { text: 'Età / Durata', th: true, rowSpan: 2, id: 'sw-et', scope: 'Column' },
          { text: 'Tariffa (CHF)', th: true, colSpan: 2, id: 'sw-tf', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Residenti', th: true, id: 'sw-res', headers: ['sw-tf'], align: 'right' },
          { text: 'Esterni', th: true, id: 'sw-est', headers: ['sw-tf'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '1. Granchio', th: true, scope: 'Row', id: 'sr-1' },
          { text: 'Acquaticità, immersione del viso, galleggiamento', headers: ['sr-1', 'sw-ob'] },
          { text: '4–6 anni · 35 min', headers: ['sr-1', 'sw-et'] },
          { text: '145', headers: ['sr-1', 'sw-tf', 'sw-res'], align: 'right' },
          { text: '175', headers: ['sr-1', 'sw-tf', 'sw-est'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '2. Cavalluccio', th: true, scope: 'Row', id: 'sr-2' },
          { text: 'Spinta dal bordo, battuta gambe dorso e stile', headers: ['sr-2', 'sw-ob'] },
          { text: '6–8 anni · 40 min', headers: ['sr-2', 'sw-et'] },
          { text: '155', headers: ['sr-2', 'sw-tf', 'sw-res'], align: 'right' },
          { text: '185', headers: ['sr-2', 'sw-tf', 'sw-est'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '3. Delfino', th: true, scope: 'Row', id: 'sr-3' },
          { text: 'Coordinazione braccia-respirazione su 25 m', headers: ['sr-3', 'sw-ob'] },
          { text: '8–11 anni · 45 min', headers: ['sr-3', 'sw-et'] },
          { text: '165', headers: ['sr-3', 'sw-tf', 'sw-res'], align: 'right' },
          { text: '195', headers: ['sr-3', 'sw-tf', 'sw-est'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '4. Stile libero', th: true, scope: 'Row', id: 'sr-4' },
          { text: 'Perfezionamento crawl, rana, virate e resistenza', headers: ['sr-4', 'sw-ob'] },
          { text: '12+ / Adulti · 50 min', headers: ['sr-4', 'sw-et'] },
          { text: '185', headers: ['sr-4', 'sw-tf', 'sw-res'], align: 'right' },
          { text: '220', headers: ['sr-4', 'sw-tf', 'sw-est'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: '5. Salvamento', th: true, scope: 'Row', id: 'sr-5' },
          { text: 'Trasporto in acqua, apnea 15 m, soccorso base', headers: ['sr-5', 'sw-ob'] },
          { text: '15+ anni · 60 min', headers: ['sr-5', 'sw-et'] },
          { text: '210', headers: ['sr-5', 'sw-tf', 'sw-res'], align: 'right' },
          { text: '245', headers: ['sr-5', 'sw-tf', 'sw-est'], align: 'right' },
        ],
      },
    ],
  });

  // ==================== PAGE 3 ====================
  doc.addPage();
  const h2Pool = doc.addHeading('Orari settimanali e profilo delle vasche', { level: 2, tagType: 'SezioneNuoto', accentBar: true });

  doc.addTable({
    caption: 'Tabella 2: Distribuzione settimanale dei corsi per fascia oraria',
    colWidths: [105, 95, 95, 95, 97],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Giorno', th: true, scope: 'Column' },
          { text: '15:30 – 16:15', th: true, scope: 'Column' },
          { text: '16:30 – 17:15', th: true, scope: 'Column' },
          { text: '17:30 – 18:20', th: true, scope: 'Column' },
          { text: '19:00 – 20:00', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: 'Lunedì', th: true, scope: 'Row' }, { text: 'Granchio A' }, { text: 'Cavalluccio A' }, { text: 'Delfino A' }, { text: 'Stile libero' }] },
      { cells: [{ text: 'Mercoledì', th: true, scope: 'Row' }, { text: 'Granchio B' }, { text: 'Cavalluccio B' }, { text: 'Delfino B' }, { text: 'Salvamento' }] },
      { cells: [{ text: 'Venerdì', th: true, scope: 'Row' }, { text: 'Granchio C' }, { text: 'Delfino C' }, { text: 'Stile libero' }, { text: 'Nuoto libero' }] },
      { cells: [{ text: 'Sabato (mattina)', th: true, scope: 'Row' }, { text: '09:00 Granchio' }, { text: '09:45 Cavalluccio' }, { text: '10:30 Delfino' }, { text: '11:30 Adulti' }] },
    ],
  });

  // Picture in the wrong place of the tree (09-002): nested inside h2Pool when flawed!
  const poolFig = doc.addVectorFigure({
    height: 155,
    parent: flawed ? h2Pool : null,
    alt: 'Sezione longitudinale delle due vasche della Piscina Comunale Valverde: a sinistra la vasca didattica lunga 10 metri con profondità costante di 0,90 m (temperatura 30 °C); a destra la vasca sportiva da 25 metri con profondità crescente da 1,35 m a 2,20 m (temperatura 27 °C).',
    caption: 'Figura 1: Profilo di profondità e temperatura dell\'acqua delle vasche impiegate nei corsi.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.96 0.98 1 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.74 0.81 0.88 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      // Vasca didattica (left)
      p.pushOp(`q 0.35 0.70 0.90 rg ${fmtNum(x + 22)} ${fmtNum(y + 64)} 130 56 re f Q`);
      p.pushOp(`q 0.05 0.35 0.60 RG 1.2 w ${fmtNum(x + 22)} ${fmtNum(y + 120)} m ${fmtNum(x + 22)} ${fmtNum(y + 64)} l ${fmtNum(x + 152)} ${fmtNum(y + 64)} l ${fmtNum(x + 152)} ${fmtNum(y + 120)} l S Q`);
      p.pushOp(`BT /F2 8.2 Tf 1 1 1 rg ${fmtNum(x + 32)} ${fmtNum(y + 92)} Td ${b.encode('F2', 'Vasca didattica (10 m)')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.12 0.16 0.22 rg ${fmtNum(x + 24)} ${fmtNum(y + 46)} Td ${b.encode('F1', 'Profondità: 0,90 m · 30 °C')} Tj ET`);

      // Vasca sportiva (right, sloped bottom)
      const sx = x + 188;
      const sw = w - 210;
      p.pushOp(`q 0.12 0.50 0.78 rg ${fmtNum(sx)} ${fmtNum(y + 120)} m ${fmtNum(sx)} ${fmtNum(y + 52)} l ${fmtNum(sx + sw)} ${fmtNum(y + 24)} l ${fmtNum(sx + sw)} ${fmtNum(y + 120)} l h f Q`);
      p.pushOp(`q 0.05 0.35 0.60 RG 1.2 w ${fmtNum(sx)} ${fmtNum(y + 120)} m ${fmtNum(sx)} ${fmtNum(y + 52)} l ${fmtNum(sx + sw)} ${fmtNum(y + 24)} l ${fmtNum(sx + sw)} ${fmtNum(y + 120)} l S Q`);
      p.pushOp(`BT /F2 8.2 Tf 1 1 1 rg ${fmtNum(sx + 58)} ${fmtNum(y + 92)} Td ${b.encode('F2', 'Vasca sportiva (25 m · 6 corsie)')} Tj ET`);
      p.pushOp(`BT /F1 7.8 Tf 0.12 0.16 0.22 rg ${fmtNum(sx)} ${fmtNum(y + 10)} Td ${b.encode('F1', '1,35 m (lato nord)  --->  2,20 m (lato sud) · 27 °C')} Tj ET`);
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '09-002',
      page: poolFig.pageIdx + 1,
      box: poolFig.bbox,
      objectRef: poolFig.figNode,
      where: 'Page 3 Figure 1 (pool depth profile <Figure>)',
      why: 'The <Figure> element for Figure 1 is nested as a child of the <H2> heading ("Orari settimanali e profilo delle vasche") instead of being a sibling after Table 2.',
      repair: 'Move the <Figure> structure element out of the <H2> heading so it sits directly under <Document> right after Table 2 and before its <Caption>.',
      personSupplies: 'After Table 2 and before its Caption, as a sibling under Document',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['09-001'],
    });
  }

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Condizioni d\'iscrizione e documentazione', { level: 2, tagType: 'SezioneNuoto', accentBar: true });
  doc.addParagraph(
    'Le iscrizioni vengono registrate in ordine cronologico fino a esaurimento dei posti disponibili. La conferma definitiva, accompagnata dalla fattura con codice QR, viene inviata via e-mail entro cinque giorni lavorativi dal ricevimento del modulo compilato.',
    { tagType: 'CorsoTesto' }
  );

  const regLinkPara = doc.addParagraph([
    { text: 'Il regolamento completo dell\'impianto è consultabile alla pagina ' },
    { text: 'https://valverde-piscina.example/regolamento', linkUri: 'https://valverde-piscina.example/regolamento', linkContents: 'Regolamento della Piscina Comunale Valverde' },
    { text: '. Per il livello Salvamento è richiesto un certificato medico sportivo conforme al modello disponibile su ' },
    {
      text: 'https://valverde-piscina.example/certificato',
      linkUri: 'https://valverde-piscina.example/certificato',
      linkContents: 'Modulo certificato medico sportivo',
      linkFlaw: flawed ? '28-012' : null,
    },
    { text: '.' },
  ], { tagType: 'CorsoTesto' });

  if (flawed) {
    const linkRec = regLinkPara.special.filter((s) => s.kind === 'link')[1];
    doc.recordMistake({
      condition: '28-012',
      page: linkRec.pageIdx + 1,
      box: linkRec.bbox,
      objectRef: () => linkRec.annotEntry.objNum,
      where: 'Page 4 second hyperlink ("https://valverde-piscina.example/certificato")',
      why: 'The /Link annotation for the medical certificate URL omits its /Contents alternate description.',
      repair: 'Add a /Contents entry describing the link destination ("Modulo certificato medico sportivo") to the /Link annotation dictionary.',
      personSupplies: 'Modulo certificato medico sportivo',
      evidenceNeeded: 'file',
      acceptAlso: ['28-004'],
    });
  }

  doc.addHeading('Rimborsi e riduzioni familiari', { level: 3 });
  doc.addParagraph(
    'Le famiglie che iscrivono contemporaneamente due o più figli beneficiano di uno sconto del 15 % a partire dal secondo iscritto. Eventuali disdette comunicate per iscritto almeno dieci giorni prima dell\'inizio del ciclo danno diritto al rimborso integrale della quota.',
    { tagType: 'CorsoTesto' }
  );

  // ==================== PAGE 5 ====================
  const p5 = doc.addPage();
  if (flawed) {
    p5.tabs = '/R';
    doc.recordMistake({
      condition: '28-009',
      page: 5,
      box: [0, 0, 595.28, 841.89],
      objectRef: () => p5.objNum,
      where: 'Page 5 dictionary /Tabs entry (page containing interactive form fields)',
      why: 'Page 5 contains interactive widget annotations, but its /Tabs entry is set to /R instead of /S (structure order).',
      repair: 'Change the /Tabs entry in the Page 5 dictionary from /R to /S.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Modulo d\'iscrizione — Parte 1: Dati del partecipante', { level: 2, tagType: 'SezioneNuoto', accentBar: true });
  doc.addParagraph(
    'Compilare i campi interattivi sottostanti e salvare il documento prima dell\'invio a iscrizioni@valverde-piscina.example:',
    { tagType: 'CorsoTesto' }
  );

  doc.addFormField({
    label: 'Cognome e nome del partecipante:',
    fieldName: 'partecipante_nome',
    tooltip: 'Inserire cognome e nome del partecipante al corso',
    width: 340,
  });
  doc.addFormField({
    label: 'Data di nascita (GG.MM.AAAA):',
    fieldName: 'partecipante_nascita',
    tooltip: 'Data di nascita del partecipante nel formato giorno mese anno',
    width: 180,
  });
  doc.addFormField({
    label: 'Indirizzo e-mail per la conferma:',
    fieldName: 'contatto_email',
    tooltip: 'Indirizzo di posta elettronica per ricevere la conferma e la fattura',
    width: 340,
  });
  const untaggedField = doc.addFormField({
    label: 'Livello corso richiesto (Granchio / Cavalluccio / Delfino / Stile libero / Salvamento):',
    fieldName: 'livello_corso',
    tooltip: 'Indicare il livello didattico desiderato tra i cinque corsi disponibili',
    width: 260,
    flaw: flawed ? '28-010' : null,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '28-010',
      page: untaggedField.pageIdx + 1,
      box: untaggedField.bbox,
      objectRef: () => untaggedField.annotEntry.objNum,
      where: 'Page 5 interactive form field "Livello corso richiesto"',
      why: 'The widget annotation for the requested course level is not nested inside a <Form> structure element.',
      repair: 'Add a <Form> structure element containing an OBJR referencing the "livello_corso" widget annotation and link its /StructParent in the ParentTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addFormField({
    label: 'Giorno e fascia oraria preferiti:',
    fieldName: 'orario_preferito',
    tooltip: 'Indicare il giorno e l\'orario preferito secondo la Tabella 2',
    width: 280,
  });

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('Modulo d\'iscrizione — Parte 2: Consensi e contatti d\'emergenza', { level: 2, tagType: 'SezioneNuoto', accentBar: true });

  doc.addFormField({
    label: 'Confermo che il partecipante è idoneo alla pratica del nuoto:',
    fieldName: 'idoneita_nuoto',
    tooltip: 'Conferma di idoneità fisica alla pratica del nuoto',
    kind: 'checkbox',
  });
  doc.addFormField({
    label: 'Accetto il regolamento della Piscina Comunale Valverde:',
    fieldName: 'accettazione_regolamento',
    tooltip: 'Accettazione del regolamento della Piscina Comunale Valverde',
    kind: 'checkbox',
  });

  const missingTuField = doc.addFormField({
    label: 'Numero di telefono d\'emergenza durante le lezioni:',
    fieldName: 'telefono_emergenza',
    tooltip: 'Numero di telefono reperibile in caso di emergenza durante il corso',
    width: 240,
    flaw: flawed ? '28-005' : null,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '28-005',
      page: missingTuField.pageIdx + 1,
      box: missingTuField.bbox,
      objectRef: () => missingTuField.annotEntry.objNum,
      where: 'Page 6 interactive form field "Numero di telefono d\'emergenza durante le lezioni"',
      why: 'The widget annotation for the emergency phone number has no /TU tooltip entry and its enclosing <Form> tag has no /Alt attribute.',
      repair: 'Add a /TU entry ("Numero di telefono reperibile in caso di emergenza durante il corso") to the widget annotation dictionary.',
      personSupplies: 'Numero di telefono reperibile in caso di emergenza durante il corso',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addFormField({
    label: 'Luogo e data di compilazione:',
    fieldName: 'luogo_data',
    tooltip: 'Indicare luogo e data di compilazione del modulo',
    width: 260,
  });

  doc.addParagraph(
    'Segreteria Piscina Comunale Valverde, Via dello Sport 9, 6994 Valverde. Telefono: +41 91 999 62 15 (martedì–sabato 08:30–12:00).',
    { tagType: 'CorsoTesto' }
  );

  return doc.finalize();
}
