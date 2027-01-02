import { DocBuilder } from '../lib/layout.mjs';

/**
 * Document 08: Residential lease with numbered clauses (French, fr-CH, 7 pages).
 * Variations: hierarchical ParentTree /Kids, /MCR references, multiple content streams per page, Liberation Serif legal layout.
 */
export function buildDoc08(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Contrat de bail à loyer pour locaux d\'habitation — Régie des Tilleuls',
    description: 'Bail à loyer résidentiel comportant seize articles numérotés, décompte de loyer, état des lieux et annexe des conditions générales.',
    creator: 'Régie des Tilleuls SA',
    language: 'fr-CH',
    seed: flawed ? 'doc08-v2' : 'doc08-v1',
    runningHeader: 'Contrat de bail à loyer — Régie des Tilleuls SA',
    runningFooter: 'Régie des Tilleuls SA · Bail réf. RT-2027-318',
    parentTreeKids: true,
    useMcr: true,
    multiStreamPages: true,
    displayDocTitle: flawed ? 'empty' : true, // 07-001: ViewerPreferences present without DisplayDocTitle
    colors: {
      primary: [0.16, 0.22, 0.30],
      accent: [0.22, 0.40, 0.56],
      text: [0.12, 0.13, 0.15],
      muted: [0.40, 0.43, 0.47],
      lightBg: [0.95, 0.96, 0.98],
      border: [0.76, 0.79, 0.84],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '07-001',
      page: null,
      box: null,
      objectRef: 'catalog',
      where: 'Catalog /ViewerPreferences dictionary',
      why: 'The /ViewerPreferences dictionary in the Catalog does not contain a /DisplayDocTitle entry.',
      repair: 'Add /DisplayDocTitle true to the Catalog /ViewerPreferences dictionary.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Contrat officiel · Référence RT-2027-318',
    title: 'Contrat de bail à loyer pour locaux d\'habitation — Régie des Tilleuls',
    subtitle: 'Immeuble Rue des Vergers 14, 1995 Val-d\'Orge · Appartement de 3,5 pièces au 2e étage (84 m²)',
    fontTitle: 'F5',
    fontSub: 'F4',
  });

  doc.addHeading('Parties contractantes', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Bailleresse : Régie des Tilleuls SA, agissant en qualité de représentante de la propriétaire Foncière Val-d\'Orge Sàrl, Avenue de la Gare 22, 1995 Val-d\'Orge.',
    { fontKey: 'F4' }
  );
  doc.addParagraph(
    'Locataire : Monsieur Laurent Favre, né le 14 mai 1988, domicilié provisoirement Chemin du Moulin 6, 1995 Val-d\'Orge.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 1 — Objet du bail', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'La bailleresse remet au locataire, exclusivement à usage d\'habitation, l\'appartement de 3,5 pièces situé au 2e étage gauche de l\'immeuble sis Rue des Vergers 14 à Val-d\'Orge, comprenant un hall d\'entrée, un séjour avec balcon sud (9 m²), une cuisine agencée, deux chambres, une salle de bains avec WC ainsi que la cave n° 7 au sous-sol.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 2 — Durée et renouvellement', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Le présent bail entre en vigueur le 1er avril 2027 pour une durée initiale déterminée d\'un an, soit jusqu\'au 31 mars 2028. Sauf résiliation signifiée par l\'une des parties dans le respect du délai prévu à l\'article 3, il se renouvelle tacitement d\'année en année aux mêmes conditions.',
    { fontKey: 'F4' }
  );

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Art. 3 — Résiliation ordinaire', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Chaque partie peut résilier le contrat pour l\'échéance annuelle moyennant un préavis écrit de trois mois. La résiliation du locataire doit parvenir à la bailleresse au plus tard le dernier jour ouvrable précédant le début du délai de congé. La bailleresse utilise impérativement la formule officielle agréée par le canton.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 4 — Loyer net et frais accessoires', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph([
    { text: 'Le loyer et les acomptes de frais accessoires sont payables d\'avance le premier jour de chaque mois par virement bancaire. Le décompte annuel des frais de chauffage et d\'eau chaude est établi au 30 juin conformément aux principes du Code des obligations' },
    { text: '1', tag: 'Reference', superscript: true },
    { text: '.' },
  ], { fontKey: 'F4' });

  doc.addTable({
    caption: 'Tableau 1 : Récapitulation mensuelle du loyer et des acomptes dès le 1er avril 2027',
    colWidths: [295, 192],
    fontKey: 'F4',
    headerFontKey: 'F5',
    rows: [
      {
        header: true,
        cells: [
          { text: 'Poste contractuel', th: true, scope: 'Column' },
          { text: 'Montant mensuel (CHF)', th: true, scope: 'Column', align: 'right' },
        ],
      },
      { cells: [{ text: 'Loyer net de l\'appartement (base taux hypothécaire 1,75 %)' }, { text: '1 680.00', align: 'right' }] },
      { cells: [{ text: 'Acompte frais de chauffage et d\'eau chaude' }, { text: '190.00', align: 'right' }] },
      { cells: [{ text: 'Place de parc extérieure n° 12 (bail accessoire)' }, { text: '110.00', align: 'right' }] },
      { cells: [{ text: 'Total mensuel dû le 1er de chaque mois' }, { text: '1 980.00', align: 'right' }] },
    ],
  });

  const fn1 = doc.addFootnote({
    number: '1',
    text: 'Art. 257a et 257b du Code des obligations (CO) relatifs aux frais accessoires effectivement encourus par le bailleur.',
    id: flawed ? null : 'fn-bail-1',
  });

  if (flawed) {
    doc.recordMistake({
      condition: '19-003',
      page: fn1.pageIdx + 1,
      box: fn1.bbox,
      objectRef: fn1.node,
      where: 'Page 2 footnote 1 (<Note> element)',
      why: 'The <Note> structure element for footnote 1 omits its required /ID entry.',
      repair: 'Add a unique /ID entry (such as "fn-bail-1") to the <Note> element and register it in the StructTreeRoot /IDTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Art. 5 — Garantie de loyer', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Avant la remise des clés, le locataire constitue une garantie bancaire bloquée à son nom auprès d\'un établissement suisse à hauteur de CHF 5 040.00, correspondant à trois mois de loyer net. Les intérêts reviennent intégralement au locataire.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 6 — État des lieux d\'entrée', { level: 2, fontKey: 'F5', accentBar: true });
  const artInsideTag = doc.addParagraph(
    'Un procès-verbal d\'état des lieux contradictoire est dressé et signé par les deux parties le jour de la remise des clés. Tout défaut caché constaté dans les dix jours suivant l\'emménagement doit être annoncé par écrit à la régie afin d\'être consigné en annexe.',
    { fontKey: 'F4', decorationBetweenLines: !flawed, flaw: flawed ? 'artifactInsideTag' : null }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '01-003',
      page: artInsideTag.pageIdx + 1,
      box: artInsideTag.bbox,
      objectRef: artInsideTag.node,
      where: 'Page 3 Art. 6 paragraph (<P> containing nested /Artifact BDC)',
      why: 'A Layout Artifact marked-content sequence is nested directly inside the tagged /P marked-content sequence of Art. 6.',
      repair: 'Close the /P marked-content sequence before painting the decorative Artifact rule and reopen a new /P MCID after the Artifact ends.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Art. 7 — Entretien courant et menus travaux', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Les menus travaux de nettoyage et de réfection indispensables à l\'entretien normal de la chose louée incombent au locataire jusqu\'à concurrence de CHF 150.00 par intervention (remplacement des joints de robinetterie, ampoules, filtres de hotte et détartrage des mousseurs).',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 8 — Sous-location', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Toute sous-location totale ou partielle requiert le consentement écrit préalable de la bailleresse. La demande précise l\'identité du sous-locataire, la durée prévue et le montant du sous-loyer envisagé.',
    { fontKey: 'F4' }
  );

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Art. 9 — Règlement de maison et tranquillité', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Le locataire s\'engage à user des locaux avec diligence et à respecter le repos des voisins entre 22h00 et 07h00 ainsi que les dimanches et jours fériés. L\'usage de la buanderie commune s\'effectue selon le tournus affiché au sous-sol.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 10 — Détention d\'animaux domestiques', { level: 2, fontKey: 'F5', accentBar: true });
  const tagInsideArt = doc.addParagraph(
    'La détention de petits animaux ne causant ni nuisance sonore ni dégradation est tolérée. La garde d\'un chien ou d\'un chat nécessite une autorisation écrite révocable de la bailleresse en cas de plaintes fondées du voisinage.',
    { fontKey: 'F4', flaw: flawed ? 'tagInsideArtifact' : null }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '01-004',
      page: tagInsideArt.pageIdx + 1,
      box: tagInsideArt.bbox,
      objectRef: tagInsideArt.node,
      where: 'Page 4 Art. 10 paragraph (tagged <P> wrapped inside /Artifact BDC)',
      why: 'The tagged /P marked-content sequence for Art. 10 is illegally nested inside an outer /Artifact marked-content sequence.',
      repair: 'Remove the enclosing /Artifact marked-content wrapper around the Art. 10 <P> paragraph.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Art. 11 — Rénovations et modifications', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Aucun percement dans les faïences, aucune modification électrique ni pose d\'antenne extérieure ne peut être entrepris sans accord écrit préalable de la bailleresse.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 12 — Assurances obligatoires', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Le locataire souscrit une assurance responsabilité civile privée couvrant les dommages locatifs à hauteur d\'au moins CHF 5 000 000 et en fournit l\'attestation à la première demande de la régie.',
    { fontKey: 'F4' }
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Art. 13 — Restitution des locaux', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'À l\'expiration du bail, l\'appartement, le balcon et la cave doivent être restitués entièrement vidés, nettoyés à fond et munis de tous les équipements figurant à l\'état des lieux d\'entrée, au plus tard le dernier jour du bail à 12h00.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 14 — Remise et reproduction des clés', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Trois jeux complets de clés sécurisées (entrée d\'immeuble, appartement, boîte aux lettres et cave) sont remis au locataire. Toute clé supplémentaire est commandée exclusivement par l\'intermédiaire de la régie aux frais du locataire.',
    { fontKey: 'F4' }
  );

  doc.addHeading('Art. 15 — For juridique et autorité de conciliation', { level: 2, fontKey: 'F5', accentBar: true });
  const art15Para = doc.addParagraph([
    { text: 'Tout litige découlant du présent contrat est soumis en premier lieu à la Commission de conciliation en matière de baux et loyers du district de Val-d\'Orge, puis aux tribunaux civils du lieu de situation de l\'immeuble' },
    { text: '2', tag: flawed ? 'Span' : 'Reference', superscript: true },
    { text: '.' },
  ], { fontKey: 'F4' });

  if (flawed) {
    const refSpan = art15Para.special.find((s) => s.kind === 'Span');
    doc.recordMistake({
      condition: '19-002',
      page: refSpan.pageIdx + 1,
      box: refSpan.bbox,
      objectRef: refSpan.node,
      where: 'Page 5 Art. 15 superscript footnote reference "2"',
      why: 'The superscript footnote reference "2" in Art. 15 is tagged as <Span> instead of <Reference>.',
      repair: 'Change the structure type of the superscript footnote reference "2" from <Span> to <Reference>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addHeading('Art. 16 — Dispositions complémentaires', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Les conditions générales annexées au présent document (fichier joint conditions-generales-2026.txt) font partie intégrante du contrat dans la mesure où elles ne dérogent pas aux dispositions impératives du droit fédéral.',
    { fontKey: 'F4' }
  );

  doc.addFootnote({
    number: '2',
    text: 'Conformément à l\'art. 33 du Code de procédure civile suisse (CPC), le for impératif est celui du lieu de situation de l\'immeuble.',
    id: 'fn-bail-2',
  });

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('Annexe A : Résumé de l\'état des lieux par pièce', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addTable({
    caption: 'Tableau 2 : Constat sommaire des surfaces et équipements à l\'entrée',
    colWidths: [110, 125, 125, 127],
    fontKey: 'F4',
    headerFontKey: 'F5',
    rows: [
      {
        header: true,
        cells: [
          { text: 'Pièce', th: true, scope: 'Column' },
          { text: 'Revêtement de sol', th: true, scope: 'Column' },
          { text: 'Murs & plafonds', th: true, scope: 'Column' },
          { text: 'Équipements notables', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: 'Séjour / Balcon', th: true, scope: 'Row' }, { text: 'Parquet chêne vitrifié (neuf)' }, { text: 'Crépi blanc intact' }, { text: 'Store toile motorisé' }] },
      { cells: [{ text: 'Cuisine agencée', th: true, scope: 'Row' }, { text: 'Carrelage grès gris' }, { text: 'Peinture lavable' }, { text: 'Four, plaques induction, LV' }] },
      { cells: [{ text: 'Chambre nord & sud', th: true, scope: 'Row' }, { text: 'Parquet chêne (bon état)' }, { text: 'Peinture mate blanche' }, { text: 'Armoires murales 3 portes' }] },
      { cells: [{ text: 'Salle de bains / WC', th: true, scope: 'Row' }, { text: 'Carrelage antidérapant' }, { text: 'Faïence toute hauteur' }, { text: 'Baignoire, armoire miroir' }] },
    ],
  });

  doc.addHeading('Signatures des parties', { level: 3, fontKey: 'F5' });
  doc.addFormField({
    label: 'Lieu et date de signature (Locataire) :',
    fieldName: 'sig_locataire_date',
    tooltip: 'Lieu et date de signature du locataire',
    width: 260,
  });
  doc.addFormField({
    label: 'Lieu et date de signature (Régie des Tilleuls SA) :',
    fieldName: 'sig_regie_date',
    tooltip: 'Lieu et date de signature de la régie',
    width: 260,
  });

  // ==================== PAGE 7 ====================
  doc.addPage();
  doc.addHeading('Annexe B : Pièce jointe et coordonnées de la régie', { level: 2, fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Le présent fichier PDF intègre en pièce jointe le texte intégral des conditions générales de location 2026 (conditions-generales-2026.txt), conforme aux usages locatifs romands.',
    { fontKey: 'F4' }
  );
  doc.addParagraph([
    { text: 'Pour toute demande d\'intervention technique ou de décompte, le locataire peut contacter la gérance via le portail ' },
    { text: 'https://regie-tilleuls.example/locataires', linkUri: 'https://regie-tilleuls.example/locataires', linkContents: 'Portail locataires de la Régie des Tilleuls SA' },
    { text: ' ou par téléphone au +41 26 999 18 40 (lundi–vendredi 08h30–12h00 et 13h30–17h00).' },
  ], { fontKey: 'F4' });

  doc.addEmbeddedFile({
    name: 'conditions-generales-2026.txt',
    content: 'Conditions generales de location 2026 - Regie des Tilleuls SA.\nArt. 1: Les locaux sont remis propres et conformes a leur destination.\nArt. 2: Les avis de defauts sont transmis par ecrit a la gerance.\n',
    includeF: true,
    includeUF: flawed ? false : true,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '21-001',
      page: null,
      box: null,
      objectRef: 'embeddedFileSpec',
      where: 'Catalog /Names /EmbeddedFiles file specification for "conditions-generales-2026.txt"',
      why: 'The file specification dictionary for the embedded file contains /F but omits the required /UF entry.',
      repair: 'Add /UF (conditions-generales-2026.txt) to the embedded file specification dictionary.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  return doc.finalize();
}
