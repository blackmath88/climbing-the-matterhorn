import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc13',
  slug: 'clairval-bibliotheque',
  language: 'fr',
  title: 'Bibliothèque municipale de Clairval — Guide du lecteur 2027',
};

const FLAWS = {
  f_06_002: {
    condition: '06-002',
    where: 'Catalog XMP metadata stream',
    why: 'The XMP metadata stream omits the pdfuaid:part identifier required for PDF/UA-1 conformance.',
    repair: 'Add the pdfuaid namespace and pdfuaid:part value 1 to the Catalog XMP metadata stream.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_15_003: {
    condition: '15-003',
    where: 'Page 1, floor directory table, column header "Collection"',
    why: 'In a table without Headers/ID associations, the TH cell omits a Scope attribute.',
    repair: 'Add a Table attribute dictionary with Scope Column to the TH structure element.',
    personSupplies: 'Column',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_15_001: {
    condition: '15-001',
    where: 'Page 2, borrowing-limits table, row header "Abonnement Jeune"',
    why: 'The row header cell is tagged as TD instead of TH.',
    repair: 'Change the structure element from TD to TH and add Scope Row.',
    personSupplies: 'Row',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_19_002: {
    condition: '19-002',
    where: 'Page 3, inline footnote marker "1" in the interlibrary loan paragraph',
    why: 'The inline footnote reference marker is tagged as Span instead of Reference.',
    repair: 'Change the inline structure element type from Span to Reference.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_16_003: {
    condition: '16-003',
    where: 'Page 4, bulleted list of digital catalogue and press services',
    why: 'The visual bulleted list items are tagged as separate P elements instead of L/LI/Lbl/LBody.',
    repair: 'Wrap the list items in an L structure element with LI, Lbl and LBody children.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_28_010: {
    condition: '28-010',
    where: 'Page 6, interactive checkbox "J’accepte le règlement de prêt de la Bibliothèque de Clairval"',
    why: 'The Widget annotation is nested inside a P structure element instead of a Form structure element.',
    repair: 'Change the enclosing structure element for the Widget OBJR from P to Form.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['28-002'],
  },
};

export function buildDoc13(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Bibliothèque municipale de Clairval',
    language: 'fr',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 54, right: 54 },
    writerOptions: {
      compressedObjects: false,
      multiStream: true,
      parentTreeKids: true,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Bibliothèque municipale de Clairval — Guide du lecteur 2027',
        rightLabel: 'Réseau de lecture publique',
        footerLeft: 'Bibliothèque municipale de Clairval · Rue des Écoles 7 · 1426 Clairval',
        pageWord: 'Page',
        ofWord: 'sur',
        accentColor: '#5B2C6F',
      }),
  });

  if (doc.hasFlaw('f_06_002')) {
    doc.metaOverrides.omitPdfUaId = true;
    doc._metaMistakes = [{ flawKey: 'f_06_002', target: 'metadata' }];
  }

  // Nested Form XObject: bookplate emblem (present in both correct and flawed versions!)
  const pageIconId = doc.addFormXObject(
    'BookPages',
    24,
    24,
    `/Artifact BMC\nq ${rgbFill('#FFFFFF')} 3 4 8 16 re f 13 4 8 16 re f Q\nEMC\n`
  );
  doc.addFormXObject(
    'LibraryPlate',
    32,
    32,
    `/Artifact BMC\nq ${rgbFill('#5B2C6F')} 0 0 32 32 re f 1 0 0 1 4 4 cm /BookPages Do Q\nEMC\n`,
    { resources: `<< /XObject << /BookPages ${pageIconId} 0 R >> >>` }
  );

  // --- PAGE 1: Library Cover & Floor Directory (with Flaw 15-003 TH missing Scope) ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#FBF8F3')} 54 694 487.28 100 re f Q`);
    ops.push(`q 1.2 w ${rgbStroke('#5B2C6F')} 54 694 487.28 100 re S Q`);
    ops.push(`q 1 0 0 1 68 728 cm /LibraryPlate Do Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('VILLE DE CLAIRVAL · SERVICE DES AFFAIRES CULTURELLES', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#5B2C6F',
    x: 114,
    width: 414,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Guide du lecteur — Bibliothèque municipale de Clairval', {
    font: 'serifBold',
    fontSize: 17.5,
    lineHeight: 21,
    color: '#2C1836',
    x: 114,
    width: 414,
    spaceBefore: 0,
    spaceAfter: 4,
  });
  doc.addParagraph('Édition 2027 · 48 000 ouvrages imprimés, presse, partitions et ressources numériques', {
    font: 'serifItalic',
    fontSize: 9.3,
    color: '#5C4B66',
    x: 114,
    width: 414,
    spaceAfter: 16,
  });
  doc.cursorY = 676;

  doc.addParagraph(
    'Ouverte à toutes et à tous sans condition de domicile, la Bibliothèque municipale de Clairval accueille ses lecteurs sur trois niveaux lumineux. La consultation sur place, l’accès aux postes informatiques et la connexion sans fil sont gratuits.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, 'Répertoire des espaces par étage', { color: '#5B2C6F', accentBarColor: '#5B2C6F' });
  doc.addTable(
    [
      [
        { text: 'Niveau', header: true, scope: 'Column' },
        { text: 'Collection', header: true, scope: 'Column', flawKey: 'f_15_003' },
        { text: 'Aménagement et services', header: true, scope: 'Column' },
      ],
      ['Rez-de-chaussée', 'Accueil, presse quotidienne, nouveautés, romans grands caractères', 'Bornes de prêt automatiques, retour 24 h/24 extérieur'],
      ['1er étage', 'Littérature adulte, documentaires, fonds régional de Clairval', 'Quarante places de lecture calme et quatre cabines d’étude'],
      ['2e étage', 'Albums jeunesse, bandes dessinées, jeux de société, partitions', 'Espace contes modulable et piano numérique avec casques'],
    ],
    {
      headerBg: '#5B2C6F',
      stripeBg: '#FBF8F3',
      colWidths: [95, 195, 197.28],
    }
  );

  // --- PAGE 2: Membership Tiers & Borrowing Limits (with Flaw 15-001 row header as TD) ---
  doc.addPage();
  doc.addHeading(2, 'Abonnements et quotas de prêt', { color: '#5B2C6F', accentBarColor: '#5B2C6F', spaceBefore: 0 });
  doc.addParagraph(
    'La durée standard d’emprunt est fixée à vingt-huit jours renouvelables deux fois, sauf si le document fait l’objet d’une réservation par un autre lecteur.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addTable(
    [
      [
        { text: 'Formule d’abonnement', header: true, scope: 'Column' },
        { text: 'Cotisation annuelle', header: true, scope: 'Column' },
        { text: 'Documents simultanés', header: true, scope: 'Column' },
        { text: 'Accès numérique', header: true, scope: 'Column' },
      ],
      [
        { text: 'Abonnement Adulte (Clairval)', header: true, scope: 'Row', bg: '#FBF8F3' },
        'CHF 30.00',
        '15 documents',
        'Inclus',
      ],
      [
        { text: 'Abonnement Jeune', header: true, scope: 'Row', bg: '#FFFFFF', flawKey: 'f_15_001' },
        'Gratuit (jusqu’à 20 ans)',
        '12 documents',
        'Inclus',
      ],
      [
        { text: 'Abonnement Hors-Commune', header: true, scope: 'Row', bg: '#FBF8F3' },
        'CHF 45.00',
        '15 documents',
        'Inclus',
      ],
      [
        { text: 'Carte Découverte (3 mois)', header: true, scope: 'Row', bg: '#FFFFFF' },
        'CHF 10.00',
        '6 documents',
        'Sur place',
      ],
    ],
    {
      headerBg: '#5B2C6F',
      stripeBg: '#FBF8F3',
      colWidths: [155, 118, 112, 102.28],
    }
  );

  // --- PAGE 3: Classification System & Interlibrary Loan Footnote (with Flaw 19-002 Reference as Span) ---
  doc.addPage();
  doc.addHeading(2, 'Classement des rayons et prêt entre bibliothèques', { color: '#5B2C6F', accentBarColor: '#5B2C6F', spaceBefore: 0 });
  doc.addParagraph(
    'Les ouvrages documentaires suivent une adaptation claire des grandes classes alphabétiques affichées en tête de chaque travée :',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addList(
    [
      'Arts, architecture, musique et photographie régionale',
      'Biographies, mémoires et correspondances littéraires',
      'Civilisations, histoire contemporaine et géographie alpine',
      'Droit pratique, vie civique, économie et écologie',
      'Enseignement, sciences naturelles, informatique et techniques',
    ],
    { ordered: true, numbering: 'UpperAlpha', font: 'serif', lblColor: '#5B2C6F' }
  );

  doc.addParagraph([
    { text: 'Si un ouvrage spécialisé ne figure pas dans nos rayonnages, notre équipe peut le commander auprès du réseau cantonal ou par ' },
    { text: 'Fernleihe', lang: 'de', font: 'serifItalic' },
    { text: ' auprès des bibliothèques universitaires partenaires' },
    { text: '1', ref: true, font: 'serifBold', color: '#5B2C6F', flawKey: 'f_19_002' },
    { text: '. Le délai moyen d’acheminement est de quatre jours ouvrables.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addDivider({ color: '#5B2C6F' });
  doc.addFootnote(
    'fn-clairval-1',
    '1',
    'Une participation forfaitaire de CHF 5.00 par volume commandé hors canton couvre les frais d’expédition postale aller-retour.',
    { font: 'serif' }
  );

  // --- PAGE 4: Digital Media & Accessibility Services (with Flaw 16-003 list tagged as P) ---
  doc.addPage();
  doc.addHeading(2, 'Ressources numériques et médiathèque en ligne', { color: '#5B2C6F', accentBarColor: '#5B2C6F', spaceBefore: 0 });
  doc.addParagraph([
    { text: 'Votre carte de lecteur donne accès vingt-quatre heures sur vingt-quatre à notre plateforme de prêt numérique, incluant le téléchargement d’' },
    { text: 'e-book', lang: 'en', font: 'serifItalic' },
    { text: ' compatibles avec la majorité des liseuses et synthèses vocales :' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addList(
    [
      'Plus de 9 500 livres numériques en français, allemand, italien et anglais (prêt de 21 jours)',
      'Kiosque de presse donnant accès à 180 revues culturelles, scientifiques et magazines d’actualité',
      'Plateforme de livres audio lus par des comédiens et compatibles avec les lecteurs DAISY',
      'Cours d’autoformation en langues vivantes, bureautique et solfège sans publicité',
    ],
    { ordered: false, font: 'serif', lblColor: '#5B2C6F', flaw16003: 'f_16_003' }
  );

  doc.addHeading(3, 'Services d’accessibilité et portage à domicile', { color: '#5B2C6F' });
  doc.addParagraph(
    'Les habitants de Clairval rencontrant des difficultés de déplacement peuvent bénéficier gratuitement du portage à domicile assuré chaque premier jeudi du mois par nos bénévoles. Deux postes équipés de loupes électroniques et de claviers contrastés sont installés au premier étage.',
    { font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 5: Reading Room Etiquette & Cultural Calendar ---
  doc.addPage();
  doc.addHeading(2, 'Règles de vie et rendez-vous culturels', { color: '#5B2C6F', accentBarColor: '#5B2C6F', spaceBefore: 0 });
  doc.addParagraph(
    'Afin de préserver la sérénité des salles de lecture, les téléphones portables sont placés en mode silencieux dès l’entrée. Les boissons en gourde fermée sont tolérées au rez-de-chaussée ; la nourriture reste réservée à la terrasse du jardin.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Chaque mercredi à 15 h 00, la section jeunesse propose l’Heure du conte pour les enfants de quatre à huit ans (entrée libre). Un club de lecture adulte se réunit le dernier mardi du mois à 18 h 30 autour d’auteurs romands et européens.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addParagraph([
    { text: 'Le catalogue complet, les réservations en ligne et l’agenda des rencontres d’auteurs sont accessibles sur le ' },
    {
      text: 'catalogue en ligne de la Bibliothèque de Clairval',
      link: {
        url: 'https://biblio-clairval.example/catalogue',
        alt: 'Catalogue en ligne et agenda de la Bibliothèque municipale de Clairval',
      },
    },
    { text: '.' },
  ], { font: 'serif', fontSize: 10.2 });

  // --- PAGE 6: Library Card Registration Form (with Flaw 28-010 Widget in P) ---
  doc.addPage();
  doc.addHeading(2, 'Formulaire d’inscription à la bibliothèque', { color: '#5B2C6F', accentBarColor: '#5B2C6F', spaceBefore: 0 });
  doc.addParagraph(
    'Remplissez ce formulaire et présentez une pièce d’identité au comptoir d’accueil pour recevoir immédiatement votre carte de lecteur.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addFormField('Nom et prénom du lecteur', 'biblio_nom', { tu: 'Nom et prénom complets du futur lecteur' });
  doc.addFormField('Adresse postale complète (rue, NPA, localité)', 'biblio_adresse', { tu: 'Adresse postale de domicile' });
  doc.addFormField('Adresse électronique pour les avis de réservation', 'biblio_email', { tu: 'Adresse électronique pour recevoir les avis de disponibilité' });
  doc.addFormField('J’accepte le règlement de prêt de la Bibliothèque de Clairval.', 'biblio_reglement', {
    fieldType: 'checkbox',
    tu: 'Acceptation du règlement de prêt de la Bibliothèque municipale de Clairval',
    flaw28010: 'f_28_010',
  });

  doc.addParagraph(
    'Horaires : Mar–Ven 10 h 00 – 19 h 00 · Sam 09 h 30 – 17 h 00 · Fermé dimanche et lundi.\nBibliothèque municipale de Clairval · Rue des Écoles 7 · 1426 Clairval · Tél. +41 24 555 62 00',
    { bgColor: '#FBF8F3', borderColor: '#5B2C6F', pad: 10, font: 'sans', fontSize: 9 }
  );

  return doc.finalize();
}
