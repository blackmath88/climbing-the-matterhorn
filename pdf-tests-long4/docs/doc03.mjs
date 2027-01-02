import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 03: Swiss municipal voting booklet (French, fr-CH, 6 pages).
 * Variations: compressed object streams, multiple content streams per page, custom role-mapped tags.
 */
export function buildDoc03(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Brochure explicative pour la votation communale de Montclair — 18 octobre 2026',
    description: 'Informations officielles du Conseil communal de Montclair concernant les deux objets soumis au scrutin du 18 octobre 2026.',
    creator: 'Chancellerie communale de Montclair',
    language: 'fr-CH',
    seed: flawed ? 'doc03-v2' : 'doc03-v1',
    runningHeader: 'Votation communale de Montclair — 18 octobre 2026',
    runningFooter: 'Chancellerie communale de Montclair',
    useObjectStreams: true,
    multiStreamPages: true,
    includePdfUaId: flawed ? false : true,
    roleMap: {
      ParagrapheVote: 'P',
      TitreObjet: 'H2',
    },
    colors: {
      primary: [0.56, 0.11, 0.16],
      accent: [0.18, 0.24, 0.34],
      text: [0.12, 0.14, 0.17],
      muted: [0.42, 0.45, 0.50],
      lightBg: [0.97, 0.95, 0.95],
      border: [0.80, 0.76, 0.77],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '06-002',
      page: null,
      box: null,
      objectRef: 'xmp',
      where: 'Catalog XMP metadata stream',
      why: 'The XMP metadata stream in the Catalog dictionary omits the required pdfuaid:part PDF/UA identifier.',
      repair: 'Add the PDF/UA identification schema with <pdfuaid:part>1</pdfuaid:part> to the Catalog XMP metadata stream.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Scrutin communal · Dimanche 18 octobre 2026',
    title: 'Brochure explicative pour la votation communale de Montclair — 18 octobre 2026',
    subtitle: 'Crédit de rénovation énergétique du collège des Cèdres et réaménagement piétonnier de la Place du Marché',
  });

  doc.addHeading('Sommaire de la brochure', { level: 2, tagType: 'TitreObjet', accentBar: true, addOutline: false });
  const tocRes = doc.addToc([
    { label: 'Modalités du vote par correspondance et au bureau de vote', pageNum: 1 },
    { label: 'Objet 1 : Rénovation énergétique du collège des Cèdres', pageNum: 2 },
    { label: 'Plan de financement et répartition des coûts (2027–2029)', pageNum: 3 },
    { label: 'Arguments du Conseil communal et du comité référendaire', pageNum: 4 },
    { label: 'Objet 2 : Zone piétonne sur la Place du Marché', pageNum: 5 },
    { label: 'Horaires des bureaux de vote et renseignements pratiques', pageNum: 6 },
  ], { flaw: flawed ? '09-006' : null });

  if (flawed) {
    const badTocItem = tocRes.itemNodes[1];
    doc.recordMistake({
      condition: '09-006',
      page: badTocItem.pageIdx + 1,
      box: badTocItem.bbox,
      objectRef: badTocItem,
      where: 'Page 1 Table of Contents (<TOC>), second entry ("Objet 1 : Rénovation énergétique...")',
      why: 'The second table-of-contents entry is tagged as a <P> directly inside <TOC> instead of a <TOCI> element, violating ISO 32000-1 Table 333.',
      repair: 'Change the structure type of the second entry inside <TOC> from <P> to <TOCI>.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  doc.addHeading('Modalités du scrutin', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph(
    'Les citoyennes et citoyens inscrits au registre électoral de Montclair sont appelés à se prononcer le dimanche 18 octobre 2026 sur deux projets communaux distincts. Chaque enveloppe officielle contient deux bulletins séparés ainsi que la carte de légitimation à signer impérativement.',
    { tagType: 'ParagrapheVote' }
  );
  doc.addParagraph(
    'Le vote par correspondance est ouvert dès réception du matériel de vote. L\'enveloppe de transmission affranchie doit parvenir à la Chancellerie communale au plus tard le samedi 17 octobre 2026 à 12h00, ou être déposée dans la boîte aux lettres de la Maison de Commune avant le dimanche 18 octobre à 10h00.',
    { tagType: 'ParagrapheVote' }
  );

  doc.addHeading('Conditions de validité', { level: 3 });
  doc.addList([
    'Inscrire clairement OUI ou NON à la main sur chaque bulletin de vote, sans commentaire ni rature.',
    'Glisser les bulletins dans l\'enveloppe de vote anonyme, puis placer celle-ci avec la carte de légitimation signée dans l\'enveloppe de transmission.',
    'Les bulletins blancs ou nuls ne sont pas pris en compte dans le calcul de la majorité absolue.',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Objet 1 : Rénovation énergétique du collège des Cèdres', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph([
    { text: 'Construit en 1974 et agrandi en 1991, le collège des Cèdres accueille actuellement 340 élèves répartis dans seize classes primaires et un réfectoire parascolaire. Son enveloppe thermique présente des déperditions importantes : la chaudière à mazout consomme en moyenne 48 000 litres par hiver' },
    { text: '1', tag: 'Reference', superscript: true },
    { text: '.' },
  ], { tagType: 'ParagrapheVote' });

  doc.addParagraph([
    { text: 'Le crédit d\'engagement soumis au vote s\'élève à CHF 4 850 000 TTC (marge d\'incertitude de ± 10 %). Le projet prévoit l\'isolation périphérique des façades, le remplacement des 118 fenêtres par du triple vitrage, la pose de 620 m² de panneaux photovoltaïques en toiture et le raccordement au chauffage à distance à bois de la commune. Lors des échanges intercantonaux avec les communes tessinoises partenaires, le processus d\'approbation budgétaire a été comparé au vote en ' },
    { text: 'assemblea comunale', fontKey: 'F3', lang: 'it' },
    { text: '.' },
  ], { tagType: 'ParagrapheVote' });

  doc.addHeading('Effets énergétiques et pédagogiques attendus', { level: 3 });
  doc.addList([
    'Réduction de 78 % des émissions annuelles de CO₂ liées au chauffage du complexe scolaire (soit environ 100 tonnes de CO₂ évitées par an).',
    'Production photovoltaïque estimée à 115 000 kWh par an, couvrant 64 % des besoins électriques diurnes du collège et du réfectoire.',
    'Amélioration du confort acoustique et thermique en été grâce à des stores motorisés et à une ventilation double flux silencieuse.',
    'Maintien de l\'enseignement sur site pendant les travaux grâce à un phasage par aile sur deux étés consécutifs (2027 et 2028).',
  ]);

  doc.addParagraph(
    'Question figurant sur le bulletin 1 : « Acceptez-vous le crédit d\'engagement de CHF 4 850 000 destiné à la rénovation énergétique complète du collège des Cèdres ? »',
    { fontKey: 'F2', tagType: 'ParagrapheVote' }
  );

  doc.addFootnote({
    number: '1',
    text: 'Relevé moyen des exercices 2021–2025 établi par le Service des bâtiments de Montclair (rapport technique SB-2026-09).',
    id: 'fn-vote-1',
  });

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Plan de financement et répartition des coûts', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph(
    'Le financement de l\'Objet 1 combine les fonds propres de la commune, un emprunt amorti sur vingt-cinq ans et des subventions cantonales garanties pour l\'assainissement énergétique des bâtiments publics. Le tableau ci-dessous détaille les postes de dépenses par étape.',
    { tagType: 'ParagrapheVote' }
  );

  const finTable = doc.addTable({
    caption: 'Tableau 1 : Coût brut, subventions et charge nette par poste de travaux (en milliers de CHF)',
    colWidths: [145, 85, 85, 85, 87],
    tableFlaw: flawed ? 'cellOutsideRow' : null,
    rows: [
      {
        header: true,
        cells: [
          { text: 'Poste de travaux', th: true, rowSpan: 2, id: 'vt-p', scope: 'Column' },
          { text: 'Phases d\'exécution', th: true, colSpan: 2, id: 'vt-ph', scope: 'Column', align: 'center' },
          { text: 'Financement net', th: true, colSpan: 2, id: 'vt-fn', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Été 2027', th: true, id: 'vt-27', headers: ['vt-ph'], align: 'right' },
          { text: 'Été 2028', th: true, id: 'vt-28', headers: ['vt-ph'], align: 'right' },
          { text: 'Subvention', th: true, id: 'vt-sub', headers: ['vt-fn'], align: 'right' },
          { text: 'Charge nette', th: true, id: 'vt-net', headers: ['vt-fn'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Enveloppe & fenêtres', th: true, scope: 'Row', id: 'vr-1' },
          { text: '1 320', headers: ['vr-1', 'vt-ph', 'vt-27'], align: 'right' },
          { text: '880', headers: ['vr-1', 'vt-ph', 'vt-28'], align: 'right' },
          { text: '420', headers: ['vr-1', 'vt-fn', 'vt-sub'], align: 'right' },
          { text: '1 780', headers: ['vr-1', 'vt-fn', 'vt-net'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Chauffage & ventilation', th: true, scope: 'Row', id: 'vr-2', tagOverride: flawed ? 'TD' : 'TH' },
          { text: '640', headers: ['vr-2', 'vt-ph', 'vt-27'], align: 'right' },
          { text: '510', headers: ['vr-2', 'vt-ph', 'vt-28'], align: 'right' },
          { text: '230', headers: ['vr-2', 'vt-fn', 'vt-sub'], align: 'right' },
          { text: '920', headers: ['vr-2', 'vt-fn', 'vt-net'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Toiture photovoltaïque', th: true, scope: 'Row', id: 'vr-3' },
          { text: '480', headers: ['vr-3', 'vt-ph', 'vt-27'], align: 'right' },
          { text: '120', headers: ['vr-3', 'vt-ph', 'vt-28'], align: 'right' },
          { text: '140', headers: ['vr-3', 'vt-fn', 'vt-sub'], align: 'right' },
          { text: '460', headers: ['vr-3', 'vt-fn', 'vt-net'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Honoraires & réserve', th: true, scope: 'Row', id: 'vr-4' },
          { text: '500', headers: ['vr-4', 'vt-ph', 'vt-27'], align: 'right' },
          { text: '400', headers: ['vr-4', 'vt-ph', 'vt-28'], align: 'right' },
          { text: '0', headers: ['vr-4', 'vt-fn', 'vt-sub'], align: 'right' },
          { text: '900', headers: ['vr-4', 'vt-fn', 'vt-net'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Total (milliers CHF)', th: true, scope: 'Row', id: 'vr-tot' },
          { text: '2 940', headers: ['vr-tot', 'vt-ph', 'vt-27'], align: 'right' },
          { text: '1 910', headers: ['vr-tot', 'vt-ph', 'vt-28'], align: 'right' },
          { text: '790', headers: ['vr-tot', 'vt-fn', 'vt-sub'], align: 'right' },
          { text: '4 060', headers: ['vr-tot', 'vt-fn', 'vt-net'], align: 'right' },
        ],
      },
    ],
  });

  if (flawed) {
    const rowHdrCell = finTable.cellNodes.find((cn) => cn.r === 3 && cn.c === 0);
    doc.recordMistake({
      condition: '15-001',
      page: finTable.pageIdx + 1,
      box: rowHdrCell.bbox,
      objectRef: rowHdrCell.node,
      where: 'Page 3 Table 1 row header cell "Chauffage & ventilation"',
      why: 'The row header cell "Chauffage & ventilation" in the merged-header financing table is tagged as <TD> instead of <TH>.',
      repair: 'Change the structure type of the row header cell "Chauffage & ventilation" from <TD> to <TH> with /Scope /Row.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });

    const outsideCell = finTable.cellNodes.find((cn) => cn.r === 6 && cn.c === 0);
    doc.recordMistake({
      condition: '09-004',
      page: finTable.pageIdx + 1,
      box: outsideCell.bbox,
      objectRef: outsideCell.node,
      where: 'Page 3 Table 1 final row first cell ("Total (milliers CHF)")',
      why: 'The cell "Total (milliers CHF)" is placed directly under <Table> outside its enclosing <TR> row, violating ISO 32000-1 Table 337.',
      repair: 'Move the <TH> cell "Total (milliers CHF)" inside the last <TR> row as its first child.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Horizontal bar chart agreeing 100% with Table 1 gross totals (2200, 1150, 600, 900 -> 4850)
  doc.addVectorFigure({
    height: 155,
    alt: 'Diagramme à barres horizontales montrant la répartition du coût brut de 4 850 milliers de CHF : Enveloppe et fenêtres 2 200 (45,4 %), Chauffage et ventilation 1 150 (23,7 %), Honoraires et réserve 900 (18,6 %), Toiture photovoltaïque 600 (12,4 %).',
    caption: 'Figure 1 : Répartition du coût brut total (4 850 milliers de CHF) entre les quatre postes du Tableau 1.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.98 0.97 0.97 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.82 0.77 0.78 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      const bars = [
        { name: 'Enveloppe & fenêtres', val: 2200, pct: '45,4 %', col: [0.56, 0.11, 0.16] },
        { name: 'Chauffage & ventilation', val: 1150, pct: '23,7 %', col: [0.18, 0.24, 0.34] },
        { name: 'Honoraires & réserve', val: 900, pct: '18,6 %', col: [0.46, 0.49, 0.54] },
        { name: 'Toiture photovoltaïque', val: 600, pct: '12,4 %', col: [0.76, 0.45, 0.14] },
      ];
      const barStart = x + 148;
      const maxBarW = w - 235;
      bars.forEach((item, i) => {
        const by = y + h - 32 - i * 30;
        const bw = (item.val / 2200) * maxBarW;
        const [r, g, bl] = item.col;
        p.pushOp(`BT /F1 8.3 Tf 0.15 0.17 0.20 rg ${fmtNum(x + 12)} ${fmtNum(by + 4)} Td ${b.encode('F1', item.name)} Tj ET`);
        p.pushOp(`q ${r} ${g} ${bl} rg ${fmtNum(barStart)} ${fmtNum(by)} ${fmtNum(bw)} 16 re f Q`);
        const lbl = `${item.val} kCHF (${item.pct})`;
        p.pushOp(`BT /F2 8 Tf 0.15 0.17 0.20 rg ${fmtNum(barStart + bw + 6)} ${fmtNum(by + 4)} Td ${b.encode('F2', lbl)} Tj ET`);
      });
    },
  });

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Positions en présence sur l\'Objet 1', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph(
    'Conformément au règlement communal sur les droits politiques, le Conseil communal et le comité référendaire disposent chacun d\'un espace équivalent pour exposer leurs arguments.',
    { tagType: 'ParagrapheVote' }
  );

  let skippedHNode = null;
  doc.addTwoColumns({
    leftFn: ({ x, width, parent }) => {
      doc.addHeading('Recommandation du Conseil communal (OUI)', { level: 3, x, maxWidth: width, parent });
      doc.addParagraph(
        'Le collège des Cèdres arrive en fin de cycle technique. Reporter l\'assainissement obligerait à financer des réparations provisoires sur la chaudière et les fenêtres sans pouvoir obtenir les CHF 790 000 de subventions cantonales actuelles.',
        { x, maxWidth: width, parent, tagType: 'ParagrapheVote' }
      );
      doc.addParagraph(
        'Après travaux, les économies de combustible et d\'électricité atteindront CHF 112 000 par an. L\'impact sur le taux d\'imposition communal reste nul grâce aux réserves constituées depuis 2022.',
        { x, maxWidth: width, parent, tagType: 'ParagrapheVote' }
      );
    },
    rightFn: ({ x, width, parent }) => {
      skippedHNode = doc.addHeading('Position du comité référendaire (NON)', {
        level: flawed ? 4 : 3,
        size: 11,
        x,
        maxWidth: width,
        parent,
      });
      doc.addParagraph(
        'Le comité reconnaît la nécessité de remplacer la chaudière, mais juge le crédit global de CHF 4 850 000 excessif au regard des autres investissements prévus pour la voirie et les crèches entre 2027 et 2030.',
        { x, maxWidth: width, parent, tagType: 'ParagrapheVote' }
      );
      doc.addParagraph(
        'Une rénovation par étapes ciblée sur le chauffage et la toiture coûterait environ CHF 2,1 millions et limiterait l\'endettement communal tout en préservant une marge de manœuvre budgétaire.',
        { x, maxWidth: width, parent, tagType: 'ParagrapheVote' }
      );
    },
  });

  if (flawed && skippedHNode) {
    doc.recordMistake({
      condition: '14-003',
      page: skippedHNode.pageIdx + 1,
      box: skippedHNode.bbox,
      objectRef: skippedHNode,
      where: 'Page 4 right-column heading "Position du comité référendaire (NON)"',
      why: 'The heading is tagged as <H4> directly beneath an <H2> section without an intervening <H3>, skipping a numbered heading level.',
      repair: 'Change the structure type of "Position du comité référendaire (NON)" from <H4> to <H3>.',
      personSupplies: 'H3',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Objet 2 : Création d\'une zone piétonne sur la Place du Marché', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph([
    { text: 'Le second objet porte sur le réaménagement permanent de la Place du Marché (surface de 2 450 m²) en zone piétonne végétalisée, avec suppression de 28 places de stationnement en surface et création d\'un parking souterrain compensatoire de 36 places rue des Tanneurs' },
    { text: '2', tag: 'Reference', superscript: true },
    { text: '. Le crédit net demandé s\'élève à CHF 1 620 000.' },
  ], { tagType: 'ParagrapheVote' });

  doc.addHeading('Principales mesures du projet', { level: 3 });
  doc.addList([
    'Plantation de dix-huit arbres d\'essences locales résistantes à la sécheresse et pose de pavés perméables réduisant le ruissellement pluvial.',
    'Accès maintenu pour les véhicules d\'urgence, les livraisons commerciales de 06h00 à 10h30 et les personnes à mobilité réduite.',
    'Installation de deux fontaines d\'eau potable, de douze bancs avec accoudoirs et de quarante arceaux couverts pour vélos.',
    'Extension du marché hebdomadaire du jeudi matin avec dix emplacements supplémentaires équipés de bornes électriques.',
  ]);

  doc.addParagraph(
    'Question figurant sur le bulletin 2 : « Approuvez-vous le crédit de CHF 1 620 000 pour la transformation de la Place du Marché en zone piétonne végétalisée ? »',
    { fontKey: 'F2', tagType: 'ParagrapheVote' }
  );

  const fn2 = doc.addFootnote({
    number: '2',
    text: 'Étude de mobilité du centre-ville de Montclair réalisée en mars 2026 par le bureau Transplan SA (annexe consultable à la Chancellerie).',
    id: flawed ? null : 'fn-vote-2',
    tagType: flawed ? 'P' : 'Note',
  });

  if (flawed) {
    doc.recordMistake({
      condition: '19-001',
      page: fn2.pageIdx + 1,
      box: fn2.bbox,
      objectRef: fn2.node,
      where: 'Page 5 footnote 2 at the bottom of Objet 2',
      why: 'Footnote 2 is tagged as a regular <P> paragraph instead of a <Note> structure element.',
      repair: 'Change footnote 2 from <P> to <Note> and assign it a unique /ID (such as "fn-vote-2").',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('Bureaux de vote et renseignements pratiques', { level: 2, tagType: 'TitreObjet', accentBar: true });
  doc.addParagraph(
    'Les électrices et électeurs souhaitant déposer leur bulletin en personne peuvent se rendre dans l\'un des trois bureaux de vote ouverts le dimanche 18 octobre 2026. Tous les locaux disposent d\'un accès de plain-pied et d\'isoloirs adaptés aux fauteuils roulants.',
    { tagType: 'ParagrapheVote' }
  );

  doc.addTable({
    caption: 'Tableau 2 : Lieux et horaires d\'ouverture des bureaux de vote le 18 octobre 2026',
    colWidths: [165, 195, 127],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Bureau de vote', th: true, scope: 'Column' },
          { text: 'Adresse', th: true, scope: 'Column' },
          { text: 'Horaires', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: 'Maison de Commune' }, { text: 'Grand-Rue 12, 1998 Montclair' }, { text: '09h00 – 12h00' }] },
      { cells: [{ text: 'Collège des Cèdres' }, { text: 'Chemin des Écoles 4, Montclair' }, { text: '09h30 – 11h30' }] },
      { cells: [{ text: 'Salle polyvalente du Lac' }, { text: 'Route du Port 19, Montclair' }, { text: '09h30 – 11h30' }] },
    ],
  });

  doc.addParagraph([
    { text: 'Les résultats provisoires seront affichés à la Maison de Commune dès 14h30 et publiés sur le portail communal ' },
    { text: 'https://montclair.example/votations', linkUri: 'https://montclair.example/votations', linkContents: 'Portail des votations de la commune de Montclair' },
    { text: '. Pour toute question relative au registre électoral, contacter la Chancellerie au +41 21 999 41 00.' },
  ], { tagType: 'ParagrapheVote' });

  return doc.finalize();
}
