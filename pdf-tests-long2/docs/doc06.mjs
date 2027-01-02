import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc06',
  slug: 'montverre-conseil',
  language: 'fr',
  title: 'Commune de Montverre — Procès-verbal du Conseil municipal',
};

const FLAWS = {
  f_06_004: {
    condition: '06-004',
    where: 'Catalog XMP metadata dc:title entry',
    why: 'The dc:title value ("PV_Export_09") does not clearly identify the council minutes document.',
    repair: 'Replace dc:title with "Commune de Montverre — Procès-verbal du Conseil municipal".',
    personSupplies: 'Commune de Montverre — Procès-verbal du Conseil municipal',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_01_007: {
    condition: '01-007',
    where: 'Catalog MarkInfo dictionary',
    why: 'The MarkInfo dictionary sets Suspects to true.',
    repair: 'Remove the Suspects entry or set Suspects to false in MarkInfo.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_09_006: {
    condition: '09-006',
    where: 'Page 1, agenda table of contents (TOC), first entry',
    why: 'The first agenda entry inside TOC is tagged as P instead of TOCI, violating ISO 32000-1 Table 333.',
    repair: 'Change the structure element type of the first TOC child from P to TOCI.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_16_002: {
    condition: '16-002',
    where: 'Page 2, ordered list of voting procedure rules',
    why: 'The ordered list sets ListNumbering to Disc instead of a valid ordered numbering value such as Decimal.',
    repair: 'Change ListNumbering on the L structure element from Disc to Decimal.',
    personSupplies: 'Decimal',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_15_001: {
    condition: '15-001',
    where: 'Page 5, roll-call vote summary table, row header "Délibération 2027-04"',
    why: 'A row header cell is tagged as TD instead of TH.',
    repair: 'Change the structure element from TD to TH and set Scope to Row.',
    personSupplies: 'Row',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_28_009: {
    condition: '28-009',
    where: 'Page 9 dictionary containing the municipal archive link annotation',
    why: 'The page containing an annotation sets Tabs to /R instead of /S.',
    repair: 'Change the Tabs entry on page 9 from /R to /S.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc06(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Secrétariat général de la Commune de Montverre',
    language: 'fr',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 52, right: 52 },
    writerOptions: {
      compressedObjects: true,
      multiStream: true,
      parentTreeKids: true,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Commune de Montverre — Procès-verbal du Conseil municipal',
        rightLabel: 'Séance ordinaire du 12 janvier 2027',
        footerLeft: 'Mairie de Montverre · Place de la Fontaine 1 · 1948 Montverre',
        pageWord: 'Page',
        ofWord: 'sur',
        accentColor: '#234B8A',
      }),
  });

  doc._metaMistakes = [];
  if (doc.hasFlaw('f_06_004')) {
    doc.metaOverrides.title = 'PV_Export_09';
    doc._metaMistakes.push({ flawKey: 'f_06_004', target: 'metadata' });
  }
  if (doc.hasFlaw('f_01_007')) {
    doc.metaOverrides.suspectsTrue = true;
    doc._metaMistakes.push({ flawKey: 'f_01_007', target: 'catalog' });
  }

  // --- PAGE 1: Session Header, Roll Call & Agenda TOC (with Flaw 09-006) ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#234B8A')} 52 742 491.28 50 re f Q`);
    ops.push(`q ${rgbFill('#EEF1F6')} 52 706 491.28 36 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('COMMUNE DE MONTVERRE · RÉPUBLIQUE ET CANTON', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#CBD9F2',
    x: 64,
    width: 465,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Procès-verbal du Conseil municipal — Séance du 12 janvier 2027', {
    font: 'sansBold',
    fontSize: 14.5,
    lineHeight: 18,
    color: '#FFFFFF',
    x: 64,
    width: 465,
    spaceBefore: 0,
    spaceAfter: 12,
  });
  doc.addParagraph('Salle des délibérations de l’Hôtel de Ville · Ouverture à 19 h 30 · Présidence : Mme Claire-Lise Perret, Maire', {
    font: 'sans',
    fontSize: 8.8,
    lineHeight: 12,
    color: '#1E293B',
    x: 64,
    width: 465,
    spaceAfter: 16,
  });
  doc.cursorY = 686;

  doc.addHeading(2, 'Ordre du jour de la séance', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addToc(
    [
      { title: '1. Appel nominal, quorum et approbation du procès-verbal précédent', pageNum: 2 },
      { title: '2. Délibération 2027-01 : Réfection de la conduite d’eau de la Rue Haute', pageNum: 3 },
      { title: '3. Délibération 2027-02 : Extension de l’éclairage public à détection crépusculaire', pageNum: 4 },
      { title: '4. Délibération 2027-03 : Subvention annuelle aux sociétés sportives et culturelles', pageNum: 5 },
      { title: '5. Délibération 2027-04 : Convention intercommunale pour la déchetterie du Vallon', pageNum: 5 },
      { title: '6. Budget d’investissement 2027 : suivi trimestriel des engagements', pageNum: 6 },
      { title: '7. Motion citoyenne sur les cheminements piétons autour du collège', pageNum: 7 },
      { title: '8. Communications du Bureau municipal et questions diverses', pageNum: 8 },
      { title: '9. Clôture de la séance, signatures et voies de recours', pageNum: 9 },
    ],
    { flaw09006: 'f_09_006' }
  );

  doc.addHeading(2, 'Constatation de présence', { color: '#234B8A', accentBarColor: '#234B8A' });
  doc.addParagraph(
    'Sur les dix-neuf conseillers municipaux en exercice, dix-sept sont présents à l’ouverture de la séance. Deux conseillers (M. Damien Rochat et Mme Sylvie Favre-Morel) sont excusés et ont transmis leur procuration conformément au règlement communal. Le quorum fixé à dix membres est largement atteint.',
    { spaceAfter: 8 }
  );

  // --- PAGE 2: Attendance Table & Procedural Rules (with Flaw 16-002 ListNumbering /Disc) ---
  doc.addPage();
  doc.addHeading(2, '1. Appel nominal et règles de délibération', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });

  doc.addTable(
    [
      ['Groupe politique', 'Sièges', 'Présents', 'Excusés', 'Procurations'],
      ['Entente Civique de Montverre', '7', '6', '1', '1'],
      ['Alliance Écologique et Solidaire', '5', '5', '0', '0'],
      ['Liste Indépendante des Villages', '4', '3', '1', '1'],
      ['Mouvement Artisans & Commerces', '3', '3', '0', '0'],
      [
        { text: 'Total du Conseil municipal', bold: true, bg: '#EEF1F6' },
        { text: '19', bold: true, bg: '#EEF1F6' },
        { text: '17', bold: true, bg: '#EEF1F6' },
        { text: '2', bold: true, bg: '#EEF1F6' },
        { text: '2', bold: true, bg: '#EEF1F6' },
      ],
    ],
    {
      headerBg: '#234B8A',
      stripeBg: '#F8FAFC',
      colWidths: [210, 65, 70, 70, 76.28],
    }
  );

  doc.addParagraph([
    { text: 'Mme la Maire rappelle les quatre principes de procédure applicables aux scrutins de ce soir, conformément au ' },
    { text: 'standing order', lang: 'en', font: 'sansItalic' },
    { text: ' révisé en 2025 :' },
  ]);

  doc.addList(
    [
      'Chaque intervention en plénière est limitée à quatre minutes pour le premier tour de parole et deux minutes pour les répliques.',
      'Les amendements financiers doivent être déposés par écrit auprès du secrétaire général avant la clôture de la discussion générale.',
      'Les votes portant sur un crédit d’investissement supérieur à CHF 100 000 s’effectuent par appel nominal consigné au procès-verbal.',
      'Le procès-verbal de la séance précédente (8 décembre 2026) est approuvé à l’unanimité sans observation.',
    ],
    {
      ordered: true,
      numbering: 'Decimal',
      lblColor: '#234B8A',
      flaw16002: 'f_16_002',
    }
  );

  // --- PAGE 3: Délibération 2027-01 ---
  doc.addPage();
  doc.addHeading(2, '2. Délibération 2027-01 : Conduite d’eau de la Rue Haute', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'Rapporteur : M. Bernard Gauthier, adjoint aux travaux publics. La conduite principale d’eau potable en fonte grise posée en 1961 sous la Rue Haute a subi trois fuites hivernales au cours des vingt-quatre derniers mois. Les pertes cumulées sont estimées à 14 200 mètres cubes par an.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'Le projet prévoit le remplacement intégral sur 480 mètres linéaires par une conduite en fonte ductile revêtue de diamètre 150 mm, accompagné de la réfection coordonnée des branchements de vingt-six immeubles et de la pose de trois bornes hydrantes conformes aux normes cantonales incendie.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Poste budgétaire (DEL-2027-01)', 'Montant estimé (CHF)', 'Part du total'],
      ['Terrassement, fouilles et réfection de chaussée', '142 000', '44,4 %'],
      ['Fourniture et pose de la conduite ductile DN 150', '118 000', '36,9 %'],
      ['Branchements particuliers et bornes hydrantes', '36 000', '11,2 %'],
      ['Direction de travaux, essais pression et imprévus', '24 000', '7,5 %'],
      [
        { text: 'Crédit total sollicité (TTC)', bold: true, bg: '#EEF1F6' },
        { text: '320 000', bold: true, bg: '#EEF1F6' },
        { text: '100,0 %', bold: true, bg: '#EEF1F6' },
      ],
    ],
    {
      headerBg: '#234B8A',
      stripeBg: '#F8FAFC',
      colWidths: [275, 125, 91.28],
    }
  );

  doc.addParagraph(
    'Débat : Mme Hélène Mercier demande si les travaux perturberont la desserte de la ligne de bus 4. M. Gauthier précise que la circulation sera maintenue en alternat par demi-chaussée du 15 avril au 20 juin 2027 et qu’aucun arrêt ne sera supprimé. Vote : 18 pour, 0 contre, 1 abstention. La délibération 2027-01 est adoptée.',
    { bgColor: '#EEF1F6', borderColor: '#234B8A', pad: 9 }
  );

  // --- PAGE 4: Délibération 2027-02 ---
  doc.addPage();
  doc.addHeading(2, '3. Délibération 2027-02 : Éclairage public à détection crépusculaire', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'Rapporteure : Mme Nadia Benali, conseillère déléguée à la transition énergétique. Après la modernisation réussie du secteur Nord en 2025, la commune propose d’équiper quatre-vingt-douze mâts d’éclairage des quartiers des Vergers et de la Gare de luminaires LED à température chaude (2 700 K) dotés d’un abaissement nocturne automatique à 30 % entre 23 h 00 et 05 h 00.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'L’investissement brut s’élève à CHF 114 000, dont CHF 28 500 couverts par le programme cantonal d’efficacité énergétique. La consommation électrique annuelle du secteur baissera de 38 400 kWh à 11 900 kWh, soit une économie nette de CHF 7 950 par an et un retour sur investissement en dix ans.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'Débat : M. Laurent Piguet souligne l’importance de maintenir un éclairage à 100 % sur les passages piétons équipés de détecteurs de présence. Mme Benali confirme que les sept passages piétons du périmètre disposeront d’un capteur radar dédié. Vote : 19 pour, 0 contre, 0 abstention. La délibération 2027-02 est adoptée à l’unanimité.',
    { bgColor: '#EEF1F6', borderColor: '#234B8A', pad: 9 }
  );

  // --- PAGE 5: Délibérations 2027-03 & 2027-04 + Roll-Call Table (with Flaw 15-001 row header as TD) ---
  doc.addPage();
  doc.addHeading(2, '4. Délibération 2027-03 : Subventions aux sociétés locales', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'La commission culturelle et sportive propose de reconduire l’enveloppe globale de CHF 64 500 répartie entre dix-huit associations actives dans la jeunesse, la musique d’harmonie, l’athlétisme et l’aide aux aînés, avec une bonification de 10 % pour les clubs disposant d’une section junior ouverte sans sélection.',
    { spaceAfter: 8 }
  );

  doc.addHeading(2, '5. Délibération 2027-04 : Déchetterie intercommunale du Vallon', { color: '#234B8A', accentBarColor: '#234B8A' });
  doc.addParagraph([
    { text: 'La convention révisée avec les communes voisines de Clairmont et de Val-d’Orbe actualise la clé de répartition au prorata du nombre d’habitants (Montverre : 41,2 %). Après une brève ' },
    { text: 'Abstimmung', lang: 'de', font: 'sansItalic' },
    { text: ' de principe sur l’ouverture du samedi après-midi, le Conseil passe au vote récapitulatif des quatre délibérations.' },
  ]);

  doc.addTable(
    [
      [
        { text: 'Objet soumis au scrutin', header: true, scope: 'Column' },
        { text: 'Pour', header: true, scope: 'Column', align: 'right' },
        { text: 'Contre', header: true, scope: 'Column', align: 'right' },
        { text: 'Abst.', header: true, scope: 'Column', align: 'right' },
        { text: 'Issue', header: true, scope: 'Column' },
      ],
      [
        { text: 'Délibération 2027-01 (Conduite Rue Haute)', header: true, scope: 'Row', bg: '#F8FAFC' },
        { text: '18', align: 'right' },
        { text: '0', align: 'right' },
        { text: '1', align: 'right' },
        'Adoptée',
      ],
      [
        { text: 'Délibération 2027-02 (Éclairage LED)', header: true, scope: 'Row', bg: '#FFFFFF' },
        { text: '19', align: 'right' },
        { text: '0', align: 'right' },
        { text: '0', align: 'right' },
        'Adoptée',
      ],
      [
        { text: 'Délibération 2027-03 (Subventions locales)', header: true, scope: 'Row', bg: '#F8FAFC' },
        { text: '17', align: 'right' },
        { text: '1', align: 'right' },
        { text: '1', align: 'right' },
        'Adoptée',
      ],
      [
        { text: 'Délibération 2027-04', header: true, scope: 'Row', bg: '#FFFFFF', flawKey: 'f_15_001' },
        { text: '16', align: 'right' },
        { text: '2', align: 'right' },
        { text: '1', align: 'right' },
        'Adoptée',
      ],
    ],
    {
      headerBg: '#234B8A',
      stripeBg: '#F8FAFC',
      colWidths: [220, 52, 58, 52, 109.28],
    }
  );

  // --- PAGE 6: Investment Budget Tracking ---
  doc.addPage();
  doc.addHeading(2, '6. Budget d’investissement 2027 : état des engagements', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'M. Olivier Chappuis, boursier communal, présente la synthèse des crédits d’investissement ouverts au 12 janvier 2027. La capacité d’autofinancement demeure solide grâce à la progression modérée des recettes fiscales et à la maîtrise des charges de fonctionnement.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Programme pluriannuel', 'Crédit voté (CHF)', 'Engagé (CHF)', 'Solde disponible (CHF)'],
      ['Réseaux d’eau et assainissement', '840 000', '320 000', '520 000'],
      ['Bâtiments scolaires et crèche', '1 150 000', '690 000', '460 000'],
      ['Voirie, mobilité douce et éclairage', '520 000', '214 000', '306 000'],
      ['Espaces verts et patrimoine forestier', '190 000', '45 000', '145 000'],
      [
        { text: 'Total engagements 2027', bold: true, bg: '#EEF1F6' },
        { text: '2 700 000', bold: true, bg: '#EEF1F6' },
        { text: '1 269 000', bold: true, bg: '#EEF1F6' },
        { text: '1 431 000', bold: true, bg: '#EEF1F6' },
      ],
    ],
    {
      headerBg: '#234B8A',
      stripeBg: '#F8FAFC',
      colWidths: [195, 98, 98, 100.28],
    }
  );

  doc.addParagraph(
    'La commission des finances remercie le service comptable pour la clarté du suivi trimestriel et recommande de maintenir la réserve conjoncturelle au-dessus de CHF 600 000 afin d’absorber d’éventuelles hausses des matériaux de construction.',
    { spaceAfter: 8 }
  );

  // --- PAGE 7: Citizen Motion on School Walkways ---
  doc.addPage();
  doc.addHeading(2, '7. Motion citoyenne : cheminements piétons du collège', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'Déposée le 18 décembre 2026 avec 164 signatures valables d’habitants de Montverre, la motion demande l’élargissement du trottoir nord de l’Avenue du Collège et la mise en place d’une zone de rencontre limitée à 20 km/h aux heures d’entrée et de sortie des classes.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'Le Bureau municipal accueille favorablement l’objectif de sécurisation des trajets scolaires. Il propose de renvoyer la motion à la commission de mobilité avec mandat de présenter d’ici le 15 mai 2027 une étude chiffrée incluant un comptage de trafic, un plan de signalisation et l’avis de la direction des écoles.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'Le Conseil municipal approuve le renvoi en commission à l’unanimité (19 voix). Les représentants des signataires seront auditionnés lors de la séance de commission du 10 mars 2027.',
    { spaceAfter: 8 }
  );

  // --- PAGE 8: Municipal Communications & Miscellaneous ---
  doc.addPage();
  doc.addHeading(2, '8. Communications du Bureau municipal et divers', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addList(
    [
      'Recensement annuel de la population : au 31 décembre 2026, la Commune de Montverre compte 4 862 habitants (+74 en un an).',
      'Fête des promotions et accueil des nouveaux habitants : fixée au samedi 26 juin 2027 sur l’esplanade du Parc des Marronniers.',
      'Réouverture de la bibliothèque communale après rénovation thermique : lundi 1er février 2027 aux horaires habituels.',
      'Prochaine séance ordinaire du Conseil municipal : mardi 9 mars 2027 à 19 h 30 en salle des délibérations.',
    ],
    { ordered: false, lblColor: '#234B8A' }
  );

  doc.addHeading(3, 'Interpellations orales des conseillers', { color: '#234B8A' });
  doc.addParagraph(
    'M. Marc-Antoine Blanc signale un affaissement mineur du revêtement près de la fontaine du Bourg. Le service de la voirie procèdera à une réparation provisoire dès cette semaine avant le reprofilage printanier. Mme Céline Vuilleumier demande un bilan de la fréquentation de la navette seniors : 1 280 trajets ont été assurés durant l’année 2026.',
    { spaceAfter: 8 }
  );

  // --- PAGE 9: Closure, Signatures & Official Archive Link (with Flaw 28-009 /Tabs /R) ---
  doc.addPage();
  doc.addHeading(2, '9. Clôture de la séance, signatures et voies de recours', { color: '#234B8A', accentBarColor: '#234B8A', spaceBefore: 0 });
  doc.addParagraph(
    'L’ordre du jour étant épuisé et la parole n’étant plus demandée, Mme la Maire lève la séance à 21 h 42. Le présent procès-verbal est soumis à l’approbation du Conseil lors de sa prochaine séance.',
    { spaceAfter: 10 }
  );

  doc.addParagraph(
    'Au nom du Conseil municipal de Montverre :\nLa Maire : Claire-Lise Perret\nLe Secrétaire général : Julien Deschamps\nMontverre, le 15 janvier 2027',
    { bgColor: '#EEF1F6', borderColor: '#234B8A', pad: 10, spaceAfter: 12 }
  );

  doc.addHeading(3, 'Publication officielle et droit de référendum', { color: '#234B8A' });
  doc.addParagraph([
    { text: 'Conformément à la loi cantonale sur les communes, les délibérations soumises au référendum facultatif peuvent faire l’objet d’une demande dans un délai de trente jours suivant leur affichage au pilier public. L’intégralité des annexes techniques et des procès-verbaux archivés est consultable sur le ' },
    {
      text: 'registre officiel de la Commune de Montverre',
      link: {
        url: 'https://commune-montverre.example/deliberations/2027-01',
        alt: 'Registre officiel des délibérations de la Commune de Montverre',
      },
      flawKey: 'f_28_009',
    },
    { text: '.' },
  ]);

  return doc.finalize();
}
