import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 09: Hiking map with a legend & trail guide (Italian, it-CH, 6 pages).
 * Variations: compressed object streams, split text pieces, /MCR references, custom role-mapped tags.
 */
export function buildDoc09(fontsDir, flawed) {
  const roleMap = {
    NotaSentiero: 'P',
    SezioneValle: 'H2',
  };
  if (flawed) {
    // 02-001: Non-standard tag mapping does not terminate with a standard type
    roleMap.InfoSentiero = 'BloccoTesto';
  }

  const doc = new DocBuilder({
    fontsDir,
    title: 'Carta escursionistica e guida ai sentieri — Valle del Torrente Chiaro',
    description: 'Mappa dei tre itinerari segnalati, legenda cartografica, profilo altimetrico e orari dei trasporti pubblici della Valle del Torrente Chiaro.',
    creator: 'Ente Escursionistico Valle del Torrente Chiaro',
    language: 'it-CH',
    seed: flawed ? 'doc09-v2' : 'doc09-v1',
    runningHeader: 'Guida ai sentieri — Valle del Torrente Chiaro',
    runningFooter: 'Ente Escursionistico Valle del Torrente Chiaro · Edizione 2027',
    useObjectStreams: true,
    splitTextPieces: true,
    useMcr: true,
    roleMap,
    colors: {
      primary: [0.21, 0.35, 0.18],
      accent: [0.68, 0.29, 0.12],
      text: [0.13, 0.14, 0.12],
      muted: [0.40, 0.43, 0.38],
      lightBg: [0.95, 0.97, 0.94],
      border: [0.76, 0.80, 0.74],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '02-001',
      page: null,
      box: null,
      objectRef: 'roleMap',
      where: 'StructTreeRoot /RoleMap dictionary',
      why: 'The non-standard tag /InfoSentiero in /RoleMap maps to /BloccoTesto, which is not a standard PDF structure type and has no further mapping.',
      repair: 'Map /InfoSentiero (or /BloccoTesto) in /RoleMap so the mapping chain terminates at a standard PDF structure type such as /P.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Rete sentieristica estiva · Giugno – Ottobre 2027',
    title: 'Carta escursionistica e guida ai sentieri — Valle del Torrente Chiaro',
    subtitle: 'Tre itinerari ufficiali tra Alpe del Chiaro (820 m), Rifugio Pian di Sasso (1 640 m) e Passo delle Genziane (2 180 m)',
  });

  doc.addHeading('Panoramica della valle e gradi di difficoltà', { level: 2, tagType: 'SezioneValle', accentBar: true });
  doc.addParagraph(
    'La Valle del Torrente Chiaro si estende per dodici chilometri dalle selve di castagno di Alpe del Chiaro (820 m) fino alle praterie alpine del Passo delle Genziane (2 180 m). La rete dei sentieri è mantenuta ogni primavera dalle squadre comunali e segue la segnaletica bianco-rossa-bianca per i percorsi di montagna.',
    { tagType: 'NotaSentiero' }
  );

  doc.addList([
    'T1 (Sentiero escursionistico — giallo): traccia ampia e ben tracciata, pendenze moderate, adatto a famiglie (itinerario S1 Sentiero del Bosco).',
    'T2 (Sentiero di montagna — bianco-rosso-bianco): pendii in parte ripidi, fondo sconnesso ma senza tratti esposti (itinerario S2 Cresta Nord).',
    'T3 (Sentiero di montagna impegnativo — bianco-rosso-bianco): passaggi su pietraia e brevi tratti attrezzati con catena fissa (itinerario S3 Giro del Lago).',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Carta topografica schematica e legenda', { level: 2, tagType: 'SezioneValle', accentBar: true });

  doc.addVectorFigure({
    height: 235,
    alt: 'Carta escursionistica schematica della Valle del Torrente Chiaro con curve di livello (1000 m, 1500 m, 2000 m), il corso del Torrente Chiaro, tre sentieri segnalati (S1 Sentiero del Bosco in verde, S2 Cresta Nord in ruggine, S3 Giro del Lago in blu scuro) e quattro punti chiave: Alpe del Chiaro 820 m a sud-ovest, Ponte Vecchio 1120 m al centro, Rifugio Pian di Sasso 1640 m a nord-est e Passo delle Genziane 2180 m a nord.',
    caption: 'Figura 1: Mappa schematica dei sentieri S1, S2 e S3 nella Valle del Torrente Chiaro (nord in alto).',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.96 0.97 0.93 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.72 0.77 0.69 RG 0.8 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      // Topographic contour arcs
      p.pushOp(`q 0.84 0.86 0.79 RG 0.7 w ${fmtNum(x + 25)} ${fmtNum(y + 110)} m ${fmtNum(x + 150)} ${fmtNum(y + 135)} ${fmtNum(x + 310)} ${fmtNum(y + 125)} ${fmtNum(x + 460)} ${fmtNum(y + 95)} c S Q`);
      p.pushOp(`q 0.84 0.86 0.79 RG 0.7 w ${fmtNum(x + 40)} ${fmtNum(y + 160)} m ${fmtNum(x + 180)} ${fmtNum(y + 195)} ${fmtNum(x + 320)} ${fmtNum(y + 180)} ${fmtNum(x + 450)} ${fmtNum(y + 150)} c S Q`);

      // Torrente Chiaro stream (blue)
      p.pushOp(`q 0.20 0.52 0.74 RG 1.8 w ${fmtNum(x + 42)} ${fmtNum(y + 28)} m ${fmtNum(x + 160)} ${fmtNum(y + 82)} ${fmtNum(x + 280)} ${fmtNum(y + 108)} ${fmtNum(x + 435)} ${fmtNum(y + 178)} c S Q`);

      // S1 Sentiero del Bosco (olive dashed)
      p.pushOp(`q 0.21 0.48 0.20 RG 1.8 w [5 3] 0 d ${fmtNum(x + 56)} ${fmtNum(y + 42)} m ${fmtNum(x + 195)} ${fmtNum(y + 96)} l S Q`);
      // S2 Cresta Nord (rust solid)
      p.pushOp(`q 0.68 0.29 0.12 RG 2.2 w ${fmtNum(x + 195)} ${fmtNum(y + 96)} m ${fmtNum(x + 330)} ${fmtNum(y + 148)} l ${fmtNum(x + 265)} ${fmtNum(y + 206)} l S Q`);
      // S3 Giro del Lago (navy dotted)
      p.pushOp(`q 0.16 0.26 0.48 RG 1.6 w [2 3] 0 d ${fmtNum(x + 330)} ${fmtNum(y + 148)} m ${fmtNum(x + 412)} ${fmtNum(y + 195)} l ${fmtNum(x + 265)} ${fmtNum(y + 206)} l S Q`);

      // Waypoint markers
      const pts = [
        { px: 56, py: 42, lbl: 'Alpe del Chiaro (820 m)', dx: 8, dy: -3 },
        { px: 195, py: 96, lbl: 'Ponte Vecchio (1 120 m)', dx: 8, dy: -11 },
        { px: 330, py: 148, lbl: 'Rifugio Pian di Sasso (1 640 m)', dx: 8, dy: -4 },
        { px: 265, py: 206, lbl: 'Passo delle Genziane (2 180 m)', dx: 8, dy: 2 },
      ];
      for (const pt of pts) {
        p.pushOp(`q 0.68 0.29 0.12 rg ${fmtNum(x + pt.px - 4)} ${fmtNum(y + pt.py - 4)} 8 8 re f Q`);
        p.pushOp(`BT /F2 7.8 Tf 0.14 0.16 0.13 rg ${fmtNum(x + pt.px + pt.dx)} ${fmtNum(y + pt.py + pt.dy)} Td ${b.encode('F2', pt.lbl)} Tj ET`);
      }

      // North arrow
      p.pushOp(`q 0.20 0.22 0.19 RG 1.2 w ${fmtNum(x + 455)} ${fmtNum(y + 22)} m ${fmtNum(x + 455)} ${fmtNum(y + 44)} l S Q`);
      p.pushOp(`BT /F2 9 Tf 0.20 0.22 0.19 rg ${fmtNum(x + 451)} ${fmtNum(y + 48)} Td ${b.encode('F2', 'N')} Tj ET`);
    },
  });

  doc.addTable({
    caption: 'Tabella 1: Legenda dei sentieri segnalati in Figura 1',
    colWidths: [55, 130, 82, 85, 135],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Codice', th: true, scope: 'Column' },
          { text: 'Denominazione', th: true, scope: 'Column' },
          { text: 'Grado', th: true, scope: 'Column' },
          { text: 'Lunghezza', th: true, scope: 'Column', align: 'right' },
          { text: 'Simbolo in mappa', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: 'S1', th: true, scope: 'Row' }, { text: 'Sentiero del Bosco' }, { text: 'T1 (giallo)' }, { text: '4,2 km', align: 'right' }, { text: 'Linea verde tratteggiata' }] },
      { cells: [{ text: 'S2', th: true, scope: 'Row' }, { text: 'Cresta Nord' }, { text: 'T2 (bianco-rosso)' }, { text: '11,5 km', align: 'right' }, { text: 'Linea ruggine continua' }] },
      { cells: [{ text: 'S3', th: true, scope: 'Row' }, { text: 'Giro del Lago Alto' }, { text: 'T3 (bianco-rosso)' }, { text: '6,8 km', align: 'right' }, { text: 'Linea blu punteggiata' }] },
    ],
  });

  // ==================== PAGE 3 ====================
  const p3 = doc.addPage({ headerFlaw: flawed ? '18-002' : null });
  if (flawed) {
    doc.recordMistake({
      condition: '18-002',
      page: 3,
      box: [doc.margin.left, 800, 595.28 - doc.margin.right, 816],
      objectRef: () => p3.objNum,
      where: 'Page 3 running page header ("Guida ai sentieri — Valle del Torrente Chiaro")',
      why: 'The running page header on page 3 is marked as a bare /Artifact without /Type /Pagination /Subtype /Header.',
      repair: 'Add the property list << /Type /Pagination /Subtype /Header >> to the /Artifact BDC operator for the page 3 running header.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addHeading('Profilo altimetrico dell\'itinerario principale S2', { level: 2, tagType: 'SezioneValle', accentBar: true });
  doc.addVectorFigure({
    height: 170,
    alt: 'Profilo altimetrico del sentiero S2 su 11,5 km: partenza ad Alpe del Chiaro (0 km, 820 m), Ponte Vecchio (4,2 km, 1 120 m), Rifugio Pian di Sasso (8,0 km, 1 640 m) e arrivo al Passo delle Genziane (11,5 km, 2 180 m); dislivello positivo complessivo 1 360 m.',
    caption: 'Figura 2: Profilo altimetrico del percorso S2 da Alpe del Chiaro (820 m) al Passo delle Genziane (2 180 m).',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      const padL = 46, padR = 16, padT = 20, padB = 30;
      const ox = x + padL, oy = y + padB;
      const cw = w - padL - padR, ch = h - padT - padB;
      p.pushOp(`q 0.97 0.98 0.95 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.76 0.80 0.74 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      const minAlt = 600, maxAlt = 2400;
      for (let alt = 600; alt <= 2400; alt += 600) {
        const gy = oy + ((alt - minAlt) / (maxAlt - minAlt)) * ch;
        p.pushOp(`q 0.86 0.88 0.84 RG 0.4 w ${fmtNum(ox)} ${fmtNum(gy)} m ${fmtNum(ox + cw)} ${fmtNum(gy)} l S Q`);
        p.pushOp(`BT /F1 7.6 Tf 0.34 0.38 0.32 rg ${fmtNum(ox - 36)} ${fmtNum(gy - 2.5)} Td ${b.encode('F1', `${alt} m`)} Tj ET`);
      }

      const prof = [
        { km: 0, alt: 820, lbl: '0 km' },
        { km: 4.2, alt: 1120, lbl: '4,2 km' },
        { km: 8.0, alt: 1640, lbl: '8,0 km' },
        { km: 11.5, alt: 2180, lbl: '11,5 km' },
      ];
      const coords = prof.map((pt) => [ox + (pt.km / 11.5) * cw, oy + ((pt.alt - minAlt) / (maxAlt - minAlt)) * ch]);
      let fillOps = `${fmtNum(coords[0][0])} ${fmtNum(oy)} m `;
      for (const [px, py] of coords) fillOps += `${fmtNum(px)} ${fmtNum(py)} l `;
      fillOps += `${fmtNum(coords[coords.length - 1][0])} ${fmtNum(oy)} l h f`;
      p.pushOp(`q 0.83 0.89 0.79 rg ${fillOps} Q`);

      let lineOps = `${fmtNum(coords[0][0])} ${fmtNum(coords[0][1])} m `;
      for (let i = 1; i < coords.length; i++) lineOps += `${fmtNum(coords[i][0])} ${fmtNum(coords[i][1])} l `;
      p.pushOp(`q 0.68 0.29 0.12 RG 2 w ${lineOps}S Q`);

      prof.forEach((pt, i) => {
        const [px, py] = coords[i];
        const lblDx = i === prof.length - 1 ? -24 : -10;
        p.pushOp(`q 0.21 0.35 0.18 rg ${fmtNum(px - 2.5)} ${fmtNum(py - 2.5)} 5 5 re f Q`);
        p.pushOp(`BT /F1 7.6 Tf 0.25 0.28 0.24 rg ${fmtNum(px + lblDx)} ${fmtNum(oy - 13)} Td ${b.encode('F1', pt.lbl)} Tj ET`);
      });
    },
  });

  doc.addTable({
    caption: 'Tabella 2: Tappe, quote e tempi di percorrenza del percorso S2',
    colWidths: [175, 80, 80, 76, 76],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Tappa', th: true, scope: 'Column' },
          { text: 'Distanza', th: true, scope: 'Column', align: 'right' },
          { text: 'Quota (m)', th: true, scope: 'Column', align: 'right' },
          { text: 'Dislivello +', th: true, scope: 'Column', align: 'right' },
          { text: 'Tempo', th: true, scope: 'Column', align: 'right' },
        ],
      },
      { cells: [{ text: 'Alpe del Chiaro (partenza)' }, { text: '0,0 km', align: 'right' }, { text: '820 m', align: 'right' }, { text: '—', align: 'right' }, { text: '0h00', align: 'right' }] },
      { cells: [{ text: 'Ponte Vecchio' }, { text: '4,2 km', align: 'right' }, { text: '1 120 m', align: 'right' }, { text: '+ 300 m', align: 'right' }, { text: '1h15', align: 'right' }] },
      { cells: [{ text: 'Rifugio Pian di Sasso' }, { text: '8,0 km', align: 'right' }, { text: '1 640 m', align: 'right' }, { text: '+ 820 m', align: 'right' }, { text: '2h45', align: 'right' }] },
      { cells: [{ text: 'Passo delle Genziane' }, { text: '11,5 km', align: 'right' }, { text: '2 180 m', align: 'right' }, { text: '+ 1 360 m', align: 'right' }, { text: '4h20', align: 'right' }] },
    ],
  });

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Sicurezza in montagna e comportamento sui sentieri', { level: 2, tagType: 'SezioneValle', accentBar: true });
  doc.addParagraph([
    { text: 'Prima di intraprendere i percorsi T2 e T3, classificati nella terminologia svizzera di lingua tedesca come ' },
    { text: 'Bergwanderweg', fontKey: 'F3', lang: 'de' },
    { text: ', è indispensabile verificare il bollettino meteorologico alpino, calzare scarponi con suola scolpita e portare almeno 1,5 litri d\'acqua per persona. Le temperature al Passo delle Genziane possono scendere fino a 4 °C anche in luglio.' },
  ], { tagType: 'NotaSentiero' });

  const unmarkedRescue = doc.addParagraph(
    'Numeri di soccorso alpino: REGA 1414 (chiamata d\'emergenza elicottero), Polizia 117, Pronto soccorso 144. In assenza di copertura telefonica al Passo, il Rifugio Pian di Sasso dispone di una radio d\'emergenza collegata alla centrale.',
    { tagType: 'NotaSentiero', flaw: flawed ? 'unmarked' : null }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '01-005',
      page: unmarkedRescue.pageIdx + 1,
      box: unmarkedRescue.bbox,
      objectRef: () => doc.pages[unmarkedRescue.pageIdx].objNum,
      where: 'Page 4 mountain rescue phone numbers paragraph ("Numeri di soccorso alpino...")',
      why: 'The text operators for the emergency rescue paragraph are neither tagged as real content nor marked as an Artifact.',
      repair: 'Wrap the emergency rescue paragraph in a /NotaSentiero (or /P) marked-content sequence and link its MCID in the structure tree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Inject 31-029: map the degree symbol '°' in F1 ToUnicode CMap to FEFF (pixel-identical!)
  if (flawed) {
    const f1 = doc.font('F1');
    const degGid = f1.charToGid(0x00b0); // '°'
    doc.toUnicodeOverrides.F1 = new Map([[degGid, 'FEFF']]);
    doc.recordMistake({
      condition: '31-029',
      page: 4,
      box: [doc.margin.left, doc.currentPage.y + 45, doc.margin.left + doc.contentWidth(), doc.currentPage.y + 90],
      objectRef: (d) => d.specialObjNums.fonts.F1.toUnicodeRef,
      where: 'Page 4 degree symbol "°" in LiberationSans-Regular ToUnicode CMap',
      why: 'The ToUnicode CMap for font F1 (LiberationSans-Regular) maps the degree-symbol glyph to U+FEFF.',
      repair: 'Replace the <FEFF> target in the ToUnicode CMap of LiberationSans-Regular with <00B0> for the degree-symbol glyph.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['10-001'],
    });
  }

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Flora alpina e apertura del Rifugio Pian di Sasso', { level: 2, tagType: 'SezioneValle', accentBar: true });
  doc.addParagraph(
    'Lungo il tratto tra Ponte Vecchio e Pian di Sasso fioriscono tra giugno e luglio rododendri ferruginei, genziane acauli e gigli martagoni. L\'intera conca del Passo delle Genziane rientra nella riserva botanica cantonale: è vietato raccogliere fiori e lasciare i sentieri segnalati.',
    { tagType: 'NotaSentiero' }
  );
  doc.addParagraph(
    'Il Rifugio Pian di Sasso (1 640 m, 38 posti letto, cucina calda 11:30–19:30) è custodito dal 12 giugno al 10 ottobre 2027. La prenotazione per il pernottamento è consigliata nei fine settimana estivi.',
    { tagType: 'NotaSentiero' }
  );

  doc.addParagraph(
    'Nota del guardiano del rifugio (cliccare sull\'icona sottostante per leggere l\'aggiornamento stagionale):',
    { tagType: 'NotaSentiero', fontKey: 'F3' }
  );

  const txtAnn = doc.addTextAnnot({
    x: doc.margin.left,
    y: doc.currentPage.y - 16,
    title: 'Avviso guardiano',
    contents: 'Passerella del Torrente Chiaro rinnovata nel maggio 2027; percorso pienamente agibile.',
    flaw: flawed ? '28-002' : null,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '28-002',
      page: txtAnn.pageIdx + 1,
      box: txtAnn.bbox,
      objectRef: () => txtAnn.annotEntry.objNum,
      where: 'Page 5 sticky-note /Text annotation ("Avviso guardiano")',
      why: 'The /Text annotation is nested under a <P> structure element instead of being a direct child of an <Annot> structure element.',
      repair: 'Change the enclosing structure element of the /Text annotation OBJR from <P> to <Annot>.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('Trasporti pubblici e contrassegno di vetta', { level: 2, tagType: 'SezioneValle', accentBar: true });
  doc.addParagraph([
    { text: 'La linea autopostale 412 collega la stazione ferroviaria di Valchiaro ad Alpe del Chiaro ogni ora dalle 07:15 alle 18:15. Eventuali chiusure temporanee dei sentieri per lavori forestali sono pubblicate su ' },
    { text: 'https://vallechiaro.example/sentieri', linkUri: 'https://vallechiaro.example/sentieri', linkContents: 'Bollettino stato dei sentieri Valle del Torrente Chiaro' },
    { text: '.' },
  ], { tagType: 'NotaSentiero' });

  // Typographic trail marker seal intended to be consumed primarily as text (13-008: ActualText vs Alt)
  const sealFig = doc.addVectorFigure({
    width: 190,
    height: 54,
    actualText: flawed ? null : 'T2 · PASSO DELLE GENZIANE · 2 180 m',
    alt: flawed ? 'T2 · PASSO DELLE GENZIANE · 2 180 m' : null,
    caption: 'Figura 3: Riproduzione del cartello metallico di vetta al Passo delle Genziane.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.99 0.84 0.14 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.76 0.12 0.12 rg ${fmtNum(x + w - 34)} ${fmtNum(y)} 34 ${fmtNum(h)} re f Q`);
      p.pushOp(`q 1 1 1 rg ${fmtNum(x + w - 34)} ${fmtNum(y + 18)} 34 18 re f Q`);
      p.pushOp(`q 0.15 0.15 0.15 RG 1.2 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);
      p.pushOp(`BT /F2 9.5 Tf 0.10 0.10 0.10 rg ${fmtNum(x + 10)} ${fmtNum(y + 32)} Td ${b.encode('F2', 'PASSO DELLE GENZIANE')} Tj ET`);
      p.pushOp(`BT /F2 10.5 Tf 0.10 0.10 0.10 rg ${fmtNum(x + 10)} ${fmtNum(y + 14)} Td ${b.encode('F2', 'T2 · 2 180 m')} Tj ET`);
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '13-008',
      page: sealFig.pageIdx + 1,
      box: sealFig.bbox,
      objectRef: sealFig.figNode,
      where: 'Page 6 Figure 3 (typographic summit sign "T2 · PASSO DELLE GENZIANE · 2 180 m")',
      why: 'The typographic summit sign <Figure>, which is intended to be consumed primarily as text, lacks an /ActualText attribute (providing only /Alt).',
      repair: 'Add /ActualText (T2 · PASSO DELLE GENZIANE · 2 180 m) to the Figure 3 <Figure> structure element.',
      personSupplies: 'T2 · PASSO DELLE GENZIANE · 2 180 m',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  return doc.finalize();
}
