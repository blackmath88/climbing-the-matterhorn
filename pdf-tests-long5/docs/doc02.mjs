import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC02_META = {
  documentId: 'doc02',
  language: 'fr-CH',
  correctFile: 'c9p4x1h7.pdf',
  flawedFile: 'w2f6b8z3.pdf',
};

export function buildDoc02(isFlawed) {
  const title = 'Saison de concerts d\u2019automne — Orchestre de Chambre de Valclair';
  // Mistake 3 (02-002): Custom tag ProgramNote (prose paragraphs) mapped to Code instead of P in flawed version
  const roleMap = {
    ConcertTitle: 'H1',
    SeasonSection: 'H2',
    ProgramNote: isFlawed ? 'Code' : 'P',
    HallPlan: 'Figure',
  };

  const pdf = new PdfDocument({
    title,
    description: 'Brochure officielle de la saison de concerts d\u2019automne de l\u2019Orchestre de Chambre de Valclair à la Salle des Tilleuls.',
    creator: 'Orchestre de Chambre de Valclair',
    lang: 'fr-CH',
    seed: isFlawed ? 'doc02-v-b' : 'doc02-v-a',
    multiStreamPages: true,
    roleMap,
    createDate: '2026-09-18T14:00:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F4',     // Caladea serif for editorial elegance
    boldFont: 'F5',     // Caladea bold
    italicFont: 'F6',   // Caladea italic
    monoFont: 'F7',
    accent: [118, 28, 52],       // Deep burgundy
    accentLight: [248, 240, 238], // Warm ivory-rose
    headerText: 'Orchestre de Chambre de Valclair · Saison d\u2019automne',
    footerLeft: 'Salle des Tilleuls · Rue du Lac 28 · 1984 Valclair',
    pageWord: 'Page',
    splitTextPieces: true,
    multiStreamPages: true,
  });

  const mistakes = [];

  // PAGE 1: Cover Banner + Vector Monogram Emblem (13-008 flaw) + Artistic Editorial
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Saison de concerts d\u2019automne',
    subtitle: 'Orchestre de Chambre de Valclair · Direction musicale : Claire Duvillard',
    metaLine: 'Octobre à décembre 2026 · Salle des Tilleuls, 1984 Valclair · 34e saison',
    titleTag: 'ConcertTitle',
    height: 94,
  });

  // Mistake 1 (13-008): Stylized monogram emblem drawn as vector paths (consumed primarily as text "OCV")
  // Correct version provides ActualText "OCV" + descriptive Alt; flawed version omits ActualText!
  const emblem = L.drawFigure({
    width: 170,
    height: 64,
    alt: 'Emblème typographique de l\u2019Orchestre de Chambre de Valclair composé des lettres OCV dans un cadre bordeaux',
    actualText: isFlawed ? null : 'OCV',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push(`${rgb(248, 240, 238)} rg`);
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push(`${rgb(118, 28, 52)} RG 1.8 w`);
      o.push(`${(x + 3).toFixed(2)} ${(y + 3).toFixed(2)} ${(w - 6).toFixed(2)} ${(h - 6).toFixed(2)} re S`);
      // Draw stylized geometric vector letters "O C V" using paths (not text operators!)
      o.push(`${rgb(118, 28, 52)} RG 3.2 w`);
      // Letter O (rectangle with rounded feel via polygon/box)
      const ox = x + 30;
      const oy = y + 17;
      o.push(`${ox} ${oy} 26 30 re S`);
      // Letter C (open path on right)
      const cx = x + 74;
      o.push(`${cx + 24} ${oy + 30} m ${cx} ${oy + 30} l ${cx} ${oy} l ${cx + 24} ${oy} l S`);
      // Letter V
      const vx = x + 114;
      o.push(`${vx} ${oy + 30} m ${vx + 13} ${oy} l ${vx + 26} ${oy + 30} l S`);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '13-008',
      page: emblem.page,
      box: emblem.box.map((n) => Math.round(n * 100) / 100),
      object: emblem.objNum,
      where: 'Page 1, vector monogram emblem "OCV" below the season cover banner',
      why: 'The vector-drawn typographic monogram "OCV" is intended to be consumed primarily as text but its Figure element lacks an ActualText entry.',
      repair: 'Add /ActualText (OCV) to the Figure structure element representing the vector monogram emblem.',
      personSupplies: 'OCV',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['13-004'],
    });
  }

  L.drawHeading('Éditorial de la direction artistique', { level: 2, tag: 'SeasonSection', underline: true });
  const edPara = L.drawParagraph(
    'Chères auditrices, chers auditeurs, cette trente-quatrième saison d\u2019automne réunit vingt-huit musiciennes et musiciens autour d\u2019un fil rouge consacré aux correspondances entre le répertoire classique viennois et les pages contemporaines de l\u2019arc alpin. Cinq soirées symphoniques et deux matinées de musique de chambre jalonnent ce trimestre.',
    { tag: 'ProgramNote' }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '02-002',
      page: edPara.page,
      box: edPara.box.map((n) => Math.round(n * 100) / 100),
      object: pdf.structTreeRootNum,
      where: 'RoleMap entry /ProgramNote (used for concert program prose paragraphs starting on page 1)',
      why: 'The non-standard structure type ProgramNote used for ordinary prose paragraphs is role-mapped to Code instead of P, which is semantically inappropriate.',
      repair: 'Change the RoleMap entry for /ProgramNote from /Code to /P.',
      personSupplies: 'P',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }
  L.drawParagraph(
    'Nous avons le plaisir d\u2019accueillir cette année le violoncelliste italien Matteo Bellini ainsi que la flûtiste Henriette Favre, qui proposeront ensemble un programme centré sur les concertos en mode mineur et une création commandée spécialement pour l\u2019acoustique boisée de la Salle des Tilleuls.',
    { tag: 'ProgramNote' }
  );

  // Valid trap: bold line that is NOT a heading
  L.drawCalloutBox({
    title: 'Les portes de la salle ouvrent quarante-cinq minutes avant le lever du rideau.',
    body: 'Une présentation des œuvres de vingt minutes, animée par le musicologue Lukas Imhof, a lieu au foyer du premier étage avant chaque concert du vendredi soir. L\u2019entrée à cette introduction est comprise dans le billet.',
    boldLeadIn: true,
  });

  // PAGE 2: Program Notes Part I + Valid trap (decoration painted between two lines of a paragraph)
  L.newPage();
  L.drawHeading('Programme d\u2019octobre : Lumières du Nord et cordes graves', { level: 2, tag: 'SeasonSection', underline: true });
  L.drawParagraph(
    'Le concert d\u2019ouverture du vendredi 16 octobre met en regard une sérénade nordique pour orchestre à cordes et le concerto en ré mineur pour violoncelle. La transparence des pupitres permet de suivre chaque dialogue contrapuntique sans amplification artificielle.',
    { tag: 'ProgramNote', decoBetweenLines: true } // valid trap in BOTH versions!
  );
  L.drawParagraph(
    'En seconde partie, les vents rejoignent les cordes pour une symphonie de chambre dont le mouvement lent porte l\u2019indication italienne Adagio ma non troppo, rappelant le souffle calme des sérénades de plein air.',
    { tag: 'ProgramNote', inlineForeign: { phrase: 'Adagio ma non troppo', lang: 'it-CH' } }
  );

  L.drawHeading('Programme de novembre : Souffles et clair-obscur', { level: 2, tag: 'SeasonSection', underline: true });
  L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Vendredi 6 novembre · 20h00' },
      { type: 'p', text: 'Ouverture en sol majeur pour orchestre de chambre, suivie du concerto pour flûte et harpe interprété par Henriette Favre et la harpiste invitée Sabine Rochat. Entracte de vingt minutes au foyer.' },
      { type: 'h3', text: 'Dimanche 15 novembre · 11h00' },
      { type: 'p', text: 'Matinée de quatuors à cordes consacrée aux pièces brèves du début du XXe siècle. Programme conçu pour un public familial dès huit ans, suivi d\u2019une rencontre avec les interprètes.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Vendredi 20 novembre · 20h00' },
      { type: 'p', text: 'Création valclairoise du triptyque symphonique « Eaux d\u2019automne » de la compositrice Nadine Keller, encadrée par deux pages concertantes pour basson et cordes.' },
      { type: 'h3', text: 'Dimanche 29 novembre · 17h00' },
      { type: 'p', text: 'Récital piano et violoncelle réunissant Matteo Bellini et la pianiste Claire-Lise Perret autour de trois sonates romantiques et d\u2019une suite contemporaine.' },
    ],
  });

  // PAGE 3: December Program & Musicians
  L.newPage();
  L.drawHeading('Programme de décembre : Veillée d\u2019hiver et gala', { level: 2, tag: 'SeasonSection', underline: true });
  L.drawParagraph(
    'Le mois de décembre conclut le cycle avec deux rendez-vous festifs. Le concert du 11 décembre associe le chœur de chambre de la vallée à nos pupitres pour un oratorio pastoral, tandis que le gala du 19 décembre réunit l\u2019ensemble des solistes invités.',
    { tag: 'ProgramNote' }
  );
  L.drawParagraph(
    'L\u2019enregistrement radiophonique du concert de clôture sera diffusé en différé le 26 décembre à 19h00 sur la chaîne culturelle régionale, avec sous-titrage en direct sur l\u2019application partenaire.',
    { tag: 'ProgramNote' }
  );

  L.drawHeading('Solistes et cheffe invitée', { level: 3 });
  L.drawList(
    [
      'Claire Duvillard (direction) — Directrice musicale de l\u2019orchestre depuis 2022, spécialiste du répertoire de chambre classique et contemporain.',
      'Matteo Bellini (violoncelle) — Lauréat du concours international de Montclair 2021, joue un instrument de lutherie moderne de 2016.',
      'Henriette Favre (flûte traversière) — Soliste principale au sein de l\u2019ensemble depuis neuf saisons et professeure au Conservatoire de Valclair.',
      'Lukas Imhof (musicologie) — Auteur des notices de programme et animateur des introductions d\u2019avant-concert.',
    ],
    { ordered: false, listNumbering: 'Disc' }
  );

  L.drawHeading('Accessibilité de la Salle des Tilleuls', { level: 3 });
  L.drawParagraph(
    'La salle dispose de six emplacements de plain-pied réservés aux personnes en fauteuil roulant au parterre nord, d\u2019un ascenseur reliant le parking souterrain au foyer ainsi que d\u2019une boucle d\u2019induction magnétique couvrant les rangs 4 à 12. Des programmes en grands caractères sont remis gratuitement à l\u2019accueil.',
    { tag: 'ProgramNote' }
  );

  // PAGE 4: Subscription & Ticket Pricing Table (15-003 flaw) + Footnote Reference (19-002 flaw)
  L.newPage();
  L.drawHeading('Calendrier tarifaire et abonnements', { level: 2, tag: 'SeasonSection', underline: true });

  // Mistake 2 (19-002): Footnote superscript reference tagged as Span instead of Reference
  const refPara = L.drawParagraph(
    'Les tarifs ci-dessous s\u2019appliquent à l\u2019ensemble des concerts de la saison d\u2019automne 2026. Les titulaires d\u2019un abonnement complet bénéficient d\u2019une place numérotée garantie et de l\u2019échange gratuit jusqu\u2019à quarante-huit heures avant la représentation.',
    { tag: 'ProgramNote', inlineRef: { marker: '1', asReference: !isFlawed, refTag: 'Span' } }
  );
  if (isFlawed && refPara.refElem) {
    mistakes.push({
      condition: '19-002',
      page: refPara.page,
      box: refPara.box.map((n) => Math.round(n * 100) / 100),
      object: refPara.refElem.num,
      where: 'Page 4, superscript footnote reference "1" at the end of the pricing introduction paragraph',
      why: 'The footnote reference marker is tagged as Span instead of Reference.',
      repair: 'Change the structure element type of the superscript footnote reference from Span to Reference.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // Mistake 4 (15-003): TH cell omits Scope attribute in table not using Headers/IDs
  const priceTable = L.drawTable({
    caption: 'Tableau 1 : Tarifs des billets individuels et abonnements en francs suisses (CHF).',
    colWidths: [145, 86, 86, 85, 85],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Catégorie de place', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Billet individuel (CHF)', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
          { text: 'Abonnement 5 concerts (CHF)', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Tarif plein', isHeader: true, scope: 'Column', align: 'right', flawOmitScope: isFlawed },
          { text: 'Tarif réduit', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Tarif plein', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Tarif réduit', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Catégorie 1 (Parterre centre)', isHeader: true, scope: 'Row' },
          { text: '68.00', align: 'right' },
          { text: '48.00', align: 'right' },
          { text: '290.00', align: 'right' },
          { text: '205.00', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Catégorie 2 (Parterre côtés)', isHeader: true, scope: 'Row' },
          { text: '52.00', align: 'right' },
          { text: '36.00', align: 'right' },
          { text: '220.00', align: 'right' },
          { text: '155.00', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Catégorie 3 (Balcon face)', isHeader: true, scope: 'Row' },
          { text: '38.00', align: 'right' },
          { text: '24.00', align: 'right' },
          { text: '160.00', align: 'right' },
          { text: '105.00', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Matinée familiale (placement libre)', isHeader: true, scope: 'Row' },
          { text: '25.00', align: 'right' },
          { text: '15.00', align: 'right' },
          { text: '—', align: 'right' },
          { text: '—', align: 'right' },
        ],
      },
    ],
  });
  if (isFlawed && priceTable.flawHits.length > 0) {
    const hit = priceTable.flawHits[0];
    mistakes.push({
      condition: '15-003',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 4, Tableau 1 header cell "Tarif plein" under "Billet individuel (CHF)"',
      why: 'In a table not organized with Headers attributes and IDs, this TH cell does not contain a Scope attribute.',
      repair: 'Add a Table attribute dictionary with /Scope /Column to the TH cell for "Tarif plein".',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawDecorationBar({ height: 0.7, width: 130, color: [150, 140, 142], spaceBefore: 16, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Le tarif réduit est accordé sur présentation d\u2019un justificatif aux étudiantes, étudiants, apprentis, personnes au bénéfice de l\u2019AVS/AI et membres de l\u2019Association des Amis de l\u2019Orchestre.',
    { id: 'fn-valclair-1' }
  );

  // PAGE 5: Seating Chart Figure nested inside H2 in flawed version (09-002)
  L.newPage();
  const hallHeading = L.drawHeading('Plan de la Salle des Tilleuls (420 places)', { level: 2, tag: 'SeasonSection', underline: true });
  L.drawParagraph(
    'La Salle des Tilleuls offre trois zones d\u2019écoute réparties entre le parterre en pente douce (280 places réparties en quatorze rangs) et le balcon surélevé (140 places). Les six emplacements pour fauteuils roulants se situent en bordure du parterre côté nord.',
    { tag: 'ProgramNote' }
  );

  // Mistake 5 (09-002): Picture (HallPlan -> Figure) nested inside the H2 heading element in flawed version!
  const hallFig = L.drawFigure({
    width: 460,
    height: 210,
    tag: 'HallPlan',
    parent: isFlawed ? hallHeading.elem : pdf.structRoot,
    alt: 'Plan schématique de la Salle des Tilleuls montrant la scène au nord, la Catégorie 1 au centre du parterre (160 places), la Catégorie 2 sur les côtés du parterre (120 places), six emplacements PMR côté nord et la Catégorie 3 au balcon (140 places).',
    caption: 'Figure 1 : Répartition des 420 places par catégorie de prix et accès PMR à la Salle des Tilleuls.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.98 0.96 0.95 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.78 0.72 0.72 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);

      // Stage at top
      o.push(`${rgb(74, 52, 58)} rg`);
      o.push(`${(x + 90).toFixed(2)} ${(y + h - 38).toFixed(2)} 280 28 re f`);
      L._emitTextOps(o, 'F2', 9.5, x + 190, y + h - 28, 'SCÈNE · ORCHESTRE', [255, 255, 255]);

      // Cat 1 center parterre
      o.push(`${rgb(118, 28, 52)} rg`);
      o.push(`${(x + 125).toFixed(2)} ${(y + 72).toFixed(2)} 210 86 re f`);
      L._emitTextOps(o, 'F2', 9.5, x + 168, y + 122, 'Catégorie 1 · Parterre centre', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 8.5, x + 196, y + 106, '160 places (rangs 1–10)', [245, 232, 234]);

      // Cat 2 left & right parterre
      o.push(`${rgb(184, 96, 110)} rg`);
      o.push(`${(x + 28).toFixed(2)} ${(y + 72).toFixed(2)} 88 86 re f`);
      o.push(`${(x + 344).toFixed(2)} ${(y + 72).toFixed(2)} 88 86 re f`);
      L._emitTextOps(o, 'F2', 8.5, x + 44, y + 118, 'Cat. 2 Nord', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 8.0, x + 46, y + 104, '60 places', [255, 245, 245]);
      L._emitTextOps(o, 'F1', 7.5, x + 40, y + 86, '+ 6 places PMR', [255, 245, 245]);
      L._emitTextOps(o, 'F2', 8.5, x + 362, y + 118, 'Cat. 2 Sud', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 8.0, x + 364, y + 104, '60 places', [255, 245, 245]);

      // Cat 3 balcony at bottom
      o.push(`${rgb(214, 168, 134)} rg`);
      o.push(`${(x + 60).toFixed(2)} ${(y + 18).toFixed(2)} 340 42 re f`);
      L._emitTextOps(o, 'F2', 9.2, x + 135, y + 40, 'Catégorie 3 · Balcon face (140 places)', [50, 32, 30]);
      L._emitTextOps(o, 'F1', 8.2, x + 150, y + 26, 'Accès escalier principal et ascenseur sud', [70, 50, 46]);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '09-002',
      page: hallFig.page,
      box: hallFig.box.map((n) => Math.round(n * 100) / 100),
      object: hallFig.objNum,
      where: 'Page 5, seating chart figure (HallPlan role-mapped to Figure)',
      why: 'The seating-chart Figure structure element is nested inside the section heading element instead of being a sibling in the document flow.',
      repair: 'Move the HallPlan (Figure) element out of the section heading element and place it as a direct child of the Document after the introductory paragraph.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['09-001'],
    });
  }

  // PAGE 6: Box Office Hours (01-002 flaw: real content marked as Artifact) + Online Ticketing Link (28-011 flaw)
  L.newPage();
  L.drawHeading('Billetterie et renseignements pratiques', { level: 2, tag: 'SeasonSection', underline: true });

  // Mistake 6 (01-002): Real content (box office opening hours & phone number) marked as Artifact
  const boxOffice = L.drawParagraph(
    'La billetterie physique de la Salle des Tilleuls est ouverte du mardi au vendredi de 13h30 à 18h00 ainsi que le samedi de 10h00 à 13h00. Pour toute réservation par téléphone ou demande de placement PMR, veuillez appeler le +41 27 555 81 20.',
    { tag: 'ProgramNote', asArtifact: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '01-002',
      page: boxOffice.page,
      box: boxOffice.box.map((n) => Math.round(n * 100) / 100),
      object: boxOffice.objNum,
      where: 'Page 6, first paragraph under "Billetterie et renseignements pratiques"',
      why: 'Real informational content stating box-office opening hours and telephone reservation number is marked as an Artifact instead of being tagged as real content.',
      repair: 'Replace the Artifact marked-content sequence with a tagged P (or ProgramNote) structure element containing the paragraph text.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  L.drawParagraph(
    'Les billets achetés en ligne peuvent être présentés sur papier ou sur écran mobile à l\u2019entrée du foyer. Aucun frais de dossier n\u2019est perçu sur les réservations directes.',
    { tag: 'ProgramNote' }
  );

  // Mistake 7 (28-011): Link annotation not nested within a <Link> tag
  const ticketLink = L.drawLinkLine({
    prefix: 'Billetterie en ligne :',
    linkText: 'https://valclair-musique.example/saison',
    uri: 'https://valclair-musique.example/saison',
    contents: 'Accéder à la billetterie officielle de l\u2019Orchestre de Chambre de Valclair',
    flawUntaggedLink: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-011',
      page: ticketLink.page,
      box: ticketLink.box.map((n) => Math.round(n * 100) / 100),
      object: ticketLink.objNum,
      where: 'Page 6, URI link annotation "https://valclair-musique.example/saison"',
      why: 'The Link annotation is not nested within a Link structure element via an OBJR reference.',
      repair: 'Wrap the link text and an OBJR referencing the Link annotation inside a Link structure element.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['28-002'],
    });
  }

  L.drawLinkLine({
    prefix: 'Transports publics régionaux :',
    linkText: 'https://mobilite-valclair.example/ligne-4',
    uri: 'https://mobilite-valclair.example/ligne-4',
    contents: 'Consulter les horaires du bus nocturne ligne 4 desservant la Salle des Tilleuls',
  });

  // PAGE 7: Newsletter & Seat Preference Form
  L.newPage();
  L.drawHeading('Demande d\u2019abonnement et préférences de placement', { level: 2, tag: 'SeasonSection', underline: true });
  L.drawParagraph(
    'Ce bulletin interactif permet de communiquer vos coordonnées et vos souhaits de catégorie pour la saison d\u2019automne 2026. Notre secrétariat vous confirme votre attribution de sièges sous trois jours ouvrables.',
    { tag: 'ProgramNote' }
  );

  L.drawTextFieldRow({
    label: 'Nom et prénom :',
    fieldName: 'abonne_nom',
    tu: 'Nom et prénom du titulaire de l\u2019abonnement',
  });
  L.drawTextFieldRow({
    label: 'Adresse électronique :',
    fieldName: 'abonne_email',
    tu: 'Adresse électronique pour la confirmation de réservation',
  });
  L.drawTextFieldRow({
    label: 'Catégorie souhaitée (1, 2 ou 3) :',
    fieldName: 'categorie_souhaitee',
    tu: 'Numéro de catégorie de place souhaitée (1, 2 ou 3)',
  });
  L.drawCheckboxRow({
    label: 'Je souhaite recevoir la lettre d\u2019information mensuelle de l\u2019orchestre.',
    fieldName: 'lettre_info',
    tu: 'Inscription à la lettre d\u2019information mensuelle',
  });
  L.drawCheckboxRow({
    label: 'Je demande un emplacement accessible en fauteuil roulant ou en bout de rangée.',
    fieldName: 'besoin_pmr',
    tu: 'Demande d\u2019emplacement PMR ou en bout de rangée',
  });

  L.drawHeading('Soutenir les jeunes interprètes', { level: 3 });
  L.drawParagraph(
    'L\u2019Association des Amis de l\u2019Orchestre finance chaque automne deux bourses de perfectionnement destinées aux élèves diplômés du Conservatoire de Valclair. Les cotisations et dons bénéficient d\u2019une attestation fiscale délivrée en janvier.',
    { tag: 'ProgramNote' }
  );

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
