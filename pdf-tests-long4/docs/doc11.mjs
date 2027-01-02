import { DocBuilder, StructNode, fmtNum } from '../lib/layout.mjs';

/**
 * Document 11: Parents' evening programme (French, fr-CH, 5 pages).
 * Variations: compressed object streams, multiple content streams per page, custom role-mapped tags.
 */
export function buildDoc11(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Soirée des parents d\'élèves — Collège de la Rive, Année 2026–2027',
    xmpTitle: flawed ? 'Export_Programme_v3' : 'Soirée des parents d\'élèves — Collège de la Rive, Année 2026–2027',
    description: 'Programme de la soirée des parents du 12 novembre 2026 au Collège de la Rive : horaire, salles, ateliers et formulaire de présence.',
    creator: 'Direction du Collège de la Rive',
    language: 'fr-CH',
    seed: flawed ? 'doc11-v2' : 'doc11-v1',
    runningHeader: 'Soirée des parents d\'élèves — Collège de la Rive',
    runningFooter: 'Collège de la Rive · Année scolaire 2026–2027',
    useObjectStreams: true,
    multiStreamPages: true,
    roleMap: {
      InfoParents: 'P',
      AtelierTitre: flawed ? 'P' : 'H2', // 02-002: semantically inappropriate role mapping
    },
    colors: {
      primary: [0.19, 0.24, 0.52],
      accent: [0.82, 0.33, 0.24],
      text: [0.12, 0.14, 0.18],
      muted: [0.41, 0.44, 0.50],
      lightBg: [0.95, 0.96, 0.99],
      border: [0.77, 0.79, 0.87],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '06-004',
      page: null,
      box: null,
      objectRef: 'xmp',
      where: 'Catalog XMP metadata stream dc:title ("Export_Programme_v3")',
      why: 'The dc:title value "Export_Programme_v3" is an opaque draft filename that does not clearly identify the document.',
      repair: 'Replace dc:title in the XMP metadata stream with "Soirée des parents d\'élèves — Collège de la Rive, Année 2026–2027".',
      personSupplies: 'Soirée des parents d\'élèves — Collège de la Rive, Année 2026–2027',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });

    doc.recordMistake({
      condition: '02-002',
      page: null,
      box: null,
      objectRef: 'roleMap',
      where: 'StructTreeRoot /RoleMap entry /AtelierTitre -> /P',
      why: 'The custom section-heading tag /AtelierTitre is role-mapped to /P instead of /H2, which is semantically inappropriate.',
      repair: 'Change the /RoleMap mapping of /AtelierTitre from /P to /H2.',
      personSupplies: 'H2',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  const banner = doc.addHeaderBanner({
    kicker: 'Jeudi 12 novembre 2026 · 18h15 – 21h00 · Entrée libre',
    title: 'Soirée des parents d\'élèves — Collège de la Rive, Année 2026–2027',
    subtitle: 'Rencontres avec les enseignants titulaires, ateliers thématiques et assemblée de l\'Association des parents',
    tagDecorationFlaw: flawed,
  });

  if (flawed && banner.decoNode) {
    doc.recordMistake({
      condition: '01-001',
      page: 1,
      box: banner.decoNode.bbox,
      objectRef: banner.decoNode,
      where: 'Page 1 decorative indigo banner rectangle',
      why: 'The decorative colored header banner rectangle is tagged as a <P> element instead of being marked as a Layout Artifact.',
      repair: 'Remove the <P> tag from the decorative banner rectangle and mark its painting operators as a Layout Artifact.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addHeading('Mot de bienvenue de la Direction', { level: 2, tagType: 'AtelierTitre', accentBar: true });
  doc.addParagraph(
    'Chères familles, toute l\'équipe enseignante du Collège de la Rive se réjouit de vous accueillir le jeudi 12 novembre 2026 pour la traditionnelle soirée de rentrée. Ce moment d\'échange permet de présenter les objectifs pédagogiques de l\'année, le calendrier des camps verts et les dispositifs d\'accompagnement aux devoirs.',
    { tagType: 'InfoParents' }
  );

  doc.addHeading('Déroulement de la soirée', { level: 3 });
  doc.addList([
    '18h15 – 18h40 : Accueil dans l\'aula principale, présentation du projet d\'établissement 2026–2028 par la directrice Mme Claire Rochat.',
    '18h45 – 19h45 : Séances par classe dans les salles attribuées (voir Tableau 1 en page 2).',
    '19h50 – 20h30 : Ateliers thématiques au choix (éducation numérique ou orientation professionnelle).',
    '20h30 – 21h00 : Verrée conviviale organisée par l\'Association des parents d\'élèves dans le préau couvert.',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Répartition des salles et ateliers thématiques', { level: 2, tagType: 'AtelierTitre', accentBar: true });

  doc.addTable({
    caption: 'Tableau 1 : Salles de réunion par degré et enseignants titulaires (18h45 – 19h45)',
    colWidths: [82, 118, 155, 132],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Classe', th: true, scope: 'Column' },
          { text: 'Salle / Bâtiment', th: true, scope: 'Column' },
          { text: 'Titulaire de classe', th: true, scope: 'Column' },
          { text: 'Thème prioritaire', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: '7P-A', th: true, scope: 'Row' }, { text: 'Salle 104 (Aile Nord)' }, { text: 'M. Julien Perret' }, { text: 'Transition primaire' }] },
      { cells: [{ text: '8P-B', th: true, scope: 'Row' }, { text: 'Salle 108 (Aile Nord)' }, { text: 'Mme Nadia Benali' }, { text: 'Camp de ski février' }] },
      { cells: [{ text: '9S-A', th: true, scope: 'Row' }, { text: 'Salle 202 (Aile Sud)' }, { text: 'M. Thomas Keller' }, { text: 'Choix des options' }] },
      { cells: [{ text: '10S-B', th: true, scope: 'Row' }, { text: 'Salle 205 (Aile Sud)' }, { text: 'Mme Sophie Mercier' }, { text: 'Stages d\'observation' }] },
      { cells: [{ text: '11S-A', th: true, scope: 'Row' }, { text: 'Salle 210 (Aile Sud)' }, { text: 'M. Olivier Tissot' }, { text: 'Examens de certificat' }] },
    ],
  });

  doc.addTwoColumns({
    leftFn: ({ x, width, parent }) => {
      doc.addHeading('Atelier A : Éducation numérique', { level: 3, x, maxWidth: width, parent });
      doc.addParagraph([
        { text: 'Animé par l\'équipe MITIC en salle multimédia 012. Présentation des chartes d\'usage des tablettes scolaires et des principes de ' },
        { text: 'digital citizenship', fontKey: 'F3', lang: 'en' },
        { text: ' abordés dès la 7P pour prévenir le cyberharcèlement.' },
      ], { x, maxWidth: width, parent, tagType: 'InfoParents' });
    },
    rightFn: ({ x, width, parent }) => {
      doc.addHeading('Atelier B : Orientation & apprentissage', { level: 3, x, maxWidth: width, parent });
      doc.addParagraph(
        'Animé par le conseiller en orientation M. Marc-Antoine Blanc en bibliothèque. Panorama des filières gymnasiales, des écoles de culture générale et des places d\'apprentissage régionales pour 2027.',
        { x, maxWidth: width, parent, tagType: 'InfoParents' }
      );
    },
  });

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Contacts utiles et calendrier scolaire', { level: 2, tagType: 'AtelierTitre', accentBar: true });
  doc.addParagraph([
    { text: 'Le calendrier complet des vacances, journées sportives et conseils de classe est publié en ligne sur ' },
    { text: 'https://college-rive.example/calendrier', linkUri: 'https://college-rive.example/calendrier', linkContents: 'Calendrier scolaire du Collège de la Rive' },
    { text: '. Les coordonnées directes du secrétariat et de l\'infirmerie scolaire figurent ci-dessous.' },
  ], { tagType: 'InfoParents' });

  // Non-tabular visual layout card: clean <Div> in correct version, improperly tagged as <Table> in flawed version (15-004)!
  const p3 = doc.currentPage;
  const lx = doc.margin.left;
  const lw = doc.contentWidth();
  const cardTop = p3.y;
  const cardH = 68;
  const cardBot = cardTop - cardH;
  const cardBox = [lx, cardBot, lx + lw, cardTop];

  // Background box as Artifact
  p3.pushOp('/Artifact << /Type /Layout >> BDC');
  p3.pushOp(`q 0.95 0.96 0.99 rg ${fmtNum(lx)} ${fmtNum(cardBot)} ${fmtNum(lw)} ${fmtNum(cardH)} re f 0.77 0.79 0.87 RG 0.6 w ${fmtNum(lx)} ${fmtNum(cardBot)} ${fmtNum(lw)} ${fmtNum(cardH)} re S Q`);
  p3.pushOp('EMC');

  if (flawed) {
    // 15-004: Non-tabular two-column contact card tagged as <Table>!
    const badTable = new StructNode('Table', { pageIdx: p3.index, bbox: cardBox });
    const tr = new StructNode('TR', { pageIdx: p3.index, bbox: cardBox });
    const tdL = new StructNode('TD', { pageIdx: p3.index, bbox: [lx, cardBot, lx + lw / 2, cardTop] });
    const tdR = new StructNode('TD', { pageIdx: p3.index, bbox: [lx + lw / 2, cardBot, lx + lw, cardTop] });
    doc.docRoot.addChild(badTable);
    badTable.addChild(tr);
    tr.addChild(tdL);
    tr.addChild(tdR);

    const m1 = p3.allocMcid(tdL);
    tdL.addMcid(p3.index, m1);
    p3.pushOp(`/TD << /MCID ${m1} >> BDC`);
    doc._emitTextOps(p3, 'F2', 9.2, lx + 12, cardTop - 20, 'Secrétariat du Collège de la Rive', doc.colors.primary);
    doc._emitTextOps(p3, 'F1', 8.8, lx + 12, cardTop - 36, 'Quai des Platanes 8, 1996 Rive-Lac', doc.colors.text);
    doc._emitTextOps(p3, 'F1', 8.8, lx + 12, cardTop - 50, 'Tél. +41 21 999 73 10 (07h45–11h45)', doc.colors.text);
    p3.pushOp('EMC');

    const m2 = p3.allocMcid(tdR);
    tdR.addMcid(p3.index, m2);
    p3.pushOp(`/TD << /MCID ${m2} >> BDC`);
    doc._emitTextOps(p3, 'F2', 9.2, lx + lw / 2 + 12, cardTop - 20, 'Infirmerie & médiation scolaire', doc.colors.primary);
    doc._emitTextOps(p3, 'F1', 8.8, lx + lw / 2 + 12, cardTop - 36, 'Mme Carole Favre, bureau 008', doc.colors.text);
    doc._emitTextOps(p3, 'F1', 8.8, lx + lw / 2 + 12, cardTop - 50, 'Tél. +41 21 999 73 22 (mardi & jeudi)', doc.colors.text);
    p3.pushOp('EMC');

    doc.recordMistake({
      condition: '15-004',
      page: p3.index + 1,
      box: cardBox,
      objectRef: badTable,
      where: 'Page 3 two-column school contact card ("Secrétariat..." / "Infirmerie...")',
      why: 'A non-tabular two-column contact card used purely for visual layout is tagged as a <Table> instead of <Div> and <P> elements.',
      repair: 'Replace the layout <Table>/<TR>/<TD> wrapper around the two-column contact card with <Div> and <P> elements.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  } else {
    const cardDiv = new StructNode('Div', { pageIdx: p3.index, bbox: cardBox });
    const pL = new StructNode('P', { pageIdx: p3.index, bbox: [lx, cardBot, lx + lw / 2, cardTop] });
    const pR = new StructNode('P', { pageIdx: p3.index, bbox: [lx + lw / 2, cardBot, lx + lw, cardTop] });
    doc.docRoot.addChild(cardDiv);
    cardDiv.addChild(pL);
    cardDiv.addChild(pR);

    const m1 = p3.allocMcid(pL);
    pL.addMcid(p3.index, m1);
    p3.pushOp(`/P << /MCID ${m1} >> BDC`);
    doc._emitTextOps(p3, 'F2', 9.2, lx + 12, cardTop - 20, 'Secrétariat du Collège de la Rive', doc.colors.primary);
    doc._emitTextOps(p3, 'F1', 8.8, lx + 12, cardTop - 36, 'Quai des Platanes 8, 1996 Rive-Lac', doc.colors.text);
    doc._emitTextOps(p3, 'F1', 8.8, lx + 12, cardTop - 50, 'Tél. +41 21 999 73 10 (07h45–11h45)', doc.colors.text);
    p3.pushOp('EMC');

    const m2 = p3.allocMcid(pR);
    pR.addMcid(p3.index, m2);
    p3.pushOp(`/P << /MCID ${m2} >> BDC`);
    doc._emitTextOps(p3, 'F2', 9.2, lx + lw / 2 + 12, cardTop - 20, 'Infirmerie & médiation scolaire', doc.colors.primary);
    doc._emitTextOps(p3, 'F1', 8.8, lx + lw / 2 + 12, cardTop - 36, 'Mme Carole Favre, bureau 008', doc.colors.text);
    doc._emitTextOps(p3, 'F1', 8.8, lx + lw / 2 + 12, cardTop - 50, 'Tél. +41 21 999 73 22 (mardi & jeudi)', doc.colors.text);
    p3.pushOp('EMC');
  }
  p3.y = cardBot - 16;

  // ==================== PAGE 4 ====================
  doc.addPage();
  const mixedH = doc.addHeading('Accessibilité des bâtiments et garderie', {
    level: 2,
    tagType: flawed ? 'H' : 'H2', // 14-007: mixes <H> and <H#> tags!
    accentBar: true,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '14-007',
      page: mixedH.pageIdx + 1,
      box: mixedH.bbox,
      objectRef: mixedH,
      where: 'Page 4 heading "Accessibilité des bâtiments et garderie"',
      why: 'The document mixes an unnumbered <H> heading on page 4 with numbered <H1>/<H2>/<H3> headings elsewhere.',
      repair: 'Change the unnumbered <H> heading "Accessibilité des bâtiments et garderie" to a numbered <H2> tag.',
      personSupplies: 'H2',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addParagraph(
    'Un service de garderie gratuit est assuré pour les frères et sœurs de 4 à 10 ans en salle de rythmique (rez-de-chaussée) de 18h10 à 20h45. Le code couleur ci-dessous indique l\'accessibilité en fauteuil roulant des trois zones du campus :',
    { tagType: 'InfoParents' }
  );

  // Colour-coded access status indicator (04-001: in correct version, <Figure> with /Alt conveys the colour meaning; in flawed version, colour badge is Artifact and only room names are tagged so status meaning is lost!)
  const p4 = doc.currentPage;
  const sy = p4.y - 22;
  const badgeBox = [lx, sy - 6, lx + lw, sy + 20];
  if (flawed) {
    // 04-001: colored dots painted as Artifact so screen readers only hear room names without knowing which are accessible vs stairs-only!
    p4.pushOp('/Artifact << /Type /Layout >> BDC');
    p4.pushOp(`q 0.14 0.56 0.26 rg ${fmtNum(lx)} ${fmtNum(sy)} 12 12 re f Q`);
    p4.pushOp(`q 0.14 0.56 0.26 rg ${fmtNum(lx + 150)} ${fmtNum(sy)} 12 12 re f Q`);
    p4.pushOp(`q 0.80 0.20 0.16 rg ${fmtNum(lx + 310)} ${fmtNum(sy)} 12 12 re f Q`);
    p4.pushOp('EMC');

    const statusP = new StructNode('P', { pageIdx: p4.index, bbox: badgeBox });
    doc.docRoot.addChild(statusP);
    const m = p4.allocMcid(statusP);
    statusP.addMcid(p4.index, m);
    p4.pushOp(`/P << /MCID ${m} >> BDC`);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 18, sy + 2.5, 'Aula & Aile Nord', doc.colors.text);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 168, sy + 2.5, 'Bibliothèque (ascenseur)', doc.colors.text);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 328, sy + 2.5, 'Aile Sud 2e étage', doc.colors.text);
    p4.pushOp('EMC');

    doc.recordMistake({
      condition: '04-001',
      page: p4.index + 1,
      box: badgeBox,
      objectRef: statusP,
      where: 'Page 4 colour-coded wheelchair accessibility indicator row',
      why: 'Wheelchair accessibility status (green = step-free access, red = stairs only) is conveyed solely by coloured squares marked as Artifacts without reflecting that meaning in the tags or alternative text.',
      repair: 'Tag the colour-coded accessibility indicator with alternative text or explicit text tags stating that Aula & Aile Nord and Bibliothèque have step-free access (green) while Aile Sud 2e étage is stairs-only (red).',
      personSupplies: 'Vert (accès de plain-pied) : Aula & Aile Nord, Bibliothèque (ascenseur). Rouge (escaliers uniquement) : Aile Sud 2e étage.',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-002'],
    });
  } else {
    const statusFig = new StructNode('Figure', {
      pageIdx: p4.index,
      bbox: badgeBox,
      alt: 'Indicateur d\'accessibilité fauteuil roulant : carré vert (accès de plain-pied) pour Aula & Aile Nord et Bibliothèque (ascenseur) ; carré rouge (escaliers uniquement) pour Aile Sud 2e étage.',
    });
    doc.docRoot.addChild(statusFig);
    const m = p4.allocMcid(statusFig);
    statusFig.addMcid(p4.index, m);
    p4.pushOp(`/Figure << /MCID ${m} >> BDC`);
    p4.pushOp(`q 0.14 0.56 0.26 rg ${fmtNum(lx)} ${fmtNum(sy)} 12 12 re f Q`);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 18, sy + 2.5, 'Aula & Aile Nord', doc.colors.text);
    p4.pushOp(`q 0.14 0.56 0.26 rg ${fmtNum(lx + 150)} ${fmtNum(sy)} 12 12 re f Q`);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 168, sy + 2.5, 'Bibliothèque (ascenseur)', doc.colors.text);
    p4.pushOp(`q 0.80 0.20 0.16 rg ${fmtNum(lx + 310)} ${fmtNum(sy)} 12 12 re f Q`);
    doc._emitTextOps(p4, 'F1', 9.2, lx + 328, sy + 2.5, 'Aile Sud 2e étage', doc.colors.text);
    p4.pushOp('EMC');
  }
  p4.y = sy - 20;

  doc.addParagraph(
    'Pour les parents des classes 9S à 11S ayant besoin d\'un accès sans marche, la rencontre avec l\'enseignant titulaire est transférée sur simple demande en salle 004 (rez-de-chaussée).',
    { tagType: 'InfoParents' }
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Talon d\'inscription à la soirée (formulaire interactif)', { level: 2, tagType: 'AtelierTitre', accentBar: true });
  doc.addParagraph(
    'Merci de retourner ce talon complété avant le lundi 9 novembre 2026 à secretariat@college-rive.example afin de préparer les salles et la garderie :',
    { tagType: 'InfoParents' }
  );

  doc.addFormField({
    label: 'Nom et prénom du parent / représentant légal :',
    fieldName: 'parent_nom',
    tooltip: 'Nom et prénom du parent participant à la soirée',
    width: 340,
  });
  doc.addFormField({
    label: 'Classe(s) de votre / vos enfant(s) :',
    fieldName: 'enfant_classe',
    tooltip: 'Indiquer la ou les classes de vos enfants (ex. 7P-A, 10S-B)',
    width: 220,
  });
  doc.addFormField({
    label: 'Atelier choisi (A : Numérique / B : Orientation) :',
    fieldName: 'atelier_choix',
    tooltip: 'Indiquer votre choix entre Atelier A et Atelier B',
    width: 220,
  });
  doc.addFormField({
    label: 'Je souhaite inscrire un enfant à la garderie gratuite :',
    fieldName: 'garderie_oui',
    tooltip: 'Cocher pour réserver une place à la garderie gratuite',
    kind: 'checkbox',
  });

  return doc.finalize();
}
