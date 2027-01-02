import { PdfDocument, rgbFill } from '../lib/layout.mjs';
import { drawHorizontalBarChart, renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc03',
  slug: 'valclair-sommeil',
  language: 'fr',
  title: 'Centre de Santé de Valclair — Prévenir les troubles du sommeil',
};

const FLAWS = {
  f_07_001: {
    condition: '07-001',
    where: 'Catalog ViewerPreferences dictionary',
    why: 'The ViewerPreferences dictionary omits the DisplayDocTitle entry.',
    repair: 'Add DisplayDocTitle true to the ViewerPreferences dictionary in the Catalog.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_01_002: {
    condition: '01-002',
    where: 'Page 2, clinical warning paragraph on persistent insomnia and medical consultation',
    why: 'A real informational warning paragraph is marked as an Artifact instead of being tagged as P.',
    repair: 'Remove the Artifact mark and tag the paragraph as a P structure element.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_13_005: {
    condition: '13-005',
    where: 'Page 3, horizontal bar chart of recommended sleep duration by age group',
    why: 'ActualText is used on the Figure element where an Alt description is appropriate for a graphic chart.',
    repair: 'Move the description from ActualText to the Alt attribute of the Figure element.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_11_007: {
    condition: '11-007',
    where: 'Page 4, foreign-language span "jet lag" in the circadian rhythm section',
    why: 'The English loan phrase is tagged with Lang de instead of Lang en.',
    repair: 'Change the Lang attribute on the Span structure element from de to en.',
    personSupplies: 'en',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_09_005: {
    condition: '09-005',
    where: 'Page 5, first item of the evening sleep-hygiene ordered list',
    why: 'An LBody element is placed directly under L without an enclosing LI structure element.',
    repair: 'Wrap the Lbl and LBody elements of the first list item inside an LI structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_008: {
    condition: '28-008',
    where: 'Page 6 dictionary containing the sleep clinic web link annotation',
    why: 'The page contains a Link annotation but omits the required Tabs entry.',
    repair: 'Add Tabs /S to the page dictionary for page 6.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc03(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Centre de Santé Communautaire de Valclair',
    language: 'fr',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 66, bottom: 56, left: 52, right: 52 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      splitTextRuns: true,
      useMcr: true,
      parentTreeKids: false,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Centre de Santé de Valclair — Prévenir les troubles du sommeil',
        rightLabel: 'Brochure d’information publique',
        footerLeft: 'Centre de Santé de Valclair · Avenue des Tilleuls 12 · 2840 Valclair',
        pageWord: 'Page',
        ofWord: 'sur',
        accentColor: '#0E6B74',
      }),
  });

  if (doc.hasFlaw('f_07_001')) {
    doc.metaOverrides.omitDisplayDocTitle = true;
    doc._metaMistakes = [{ flawKey: 'f_07_001', target: 'catalog' }];
  }

  // --- PAGE 1: Brochure Header & Overview ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#0E6B74')} 52 738 491.28 54 re f Q`);
    ops.push(`q ${rgbFill('#D96B52')} 52 732 491.28 6 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('CENTRE DE SANTÉ COMMUNAUTAIRE DE VALCLAIR · PRÉVENTION', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#CBEAEF',
    x: 64,
    width: 465,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Prévenir les troubles du sommeil au quotidien', {
    font: 'sansBold',
    fontSize: 17,
    lineHeight: 21,
    color: '#FFFFFF',
    x: 64,
    width: 465,
    spaceBefore: 0,
    spaceAfter: 18,
  });
  doc.cursorY = 712;

  doc.addParagraph(
    'Un sommeil réparateur soutient la mémoire, l’équilibre émotionnel, la régulation cardiovasculaire et les défenses immunitaires. Pourtant, près d’un adulte sur quatre dans le district de Valclair signale des difficultés régulières d’endormissement ou des réveils nocturnes prolongés.',
    { fontSize: 10.2, spaceAfter: 9 }
  );

  doc.addParagraph(
    'Cette brochure rassemble des repères pratiques validés par l’équipe pluridisciplinaire du Centre de Santé de Valclair. Elle s’adresse aux habitants souhaitant améliorer durablement leur rythme veille-sommeil sans recourir systématiquement aux somnifères.',
    { fontSize: 10.2, spaceAfter: 12 }
  );

  doc.addHeading(2, 'Comprendre les cycles du sommeil', { color: '#0E6B74', accentBarColor: '#0E6B74' });
  doc.addParagraph(
    'Une nuit complète se compose de quatre à six cycles successifs d’environ quatre-vingt-dix minutes chacun. Chaque cycle alterne une phase de sommeil lent léger, un sommeil lent profond essentiel à la récupération physique, puis une phase de sommeil paradoxal dédiée à la consolidation des apprentissages.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Phase du cycle', 'Part d’une nuit type', 'Fonction biologique principale'],
      ['Endormissement (N1)', '5 %', 'Transition calme entre l’éveil et le relâchement musculaire'],
      ['Sommeil lent léger (N2)', '45 %', 'Stabilisation du rythme cardiaque et tri sensoriel'],
      ['Sommeil lent profond (N3)', '25 %', 'Réparation tissulaire, sécrétion hormonale et immunité'],
      ['Sommeil paradoxal (REM)', '25 %', 'Régulation émotionnelle et consolidation de la mémoire'],
    ],
    {
      headerBg: '#0E6B74',
      stripeBg: '#F0F8F9',
      colWidths: [145, 105, 241.28],
    }
  );

  doc.addParagraph(
    'De brefs micro-réveils surviennent naturellement entre deux cycles. Ils ne constituent pas une pathologie tant que le rendormissement intervient en quelques minutes sans anxiété excessive.',
    { spaceAfter: 8 }
  );

  // --- PAGE 2: Recognizing Sleep Disorders (with Flaw 01-002 warning marked as Artifact) ---
  doc.addPage();
  doc.addHeading(2, 'Reconnaître les signes d’alerte', { color: '#0E6B74', accentBarColor: '#0E6B74', spaceBefore: 0 });
  doc.addParagraph(
    'Une mauvaise nuit isolée après une journée chargée reste banale. On parle en revanche de trouble chronique lorsque les perturbations persistent au moins trois nuits par semaine durant plus de trois mois et retentissent sur la vigilance diurne.',
    { spaceAfter: 8 }
  );

  doc.addList(
    [
      'Délai d’endormissement supérieur à trente minutes malgré une fatigue marquée',
      'Réveils nocturnes répétés avec difficulté prolongée à retrouver le sommeil',
      'Réveil matinal précoce une heure ou plus avant l’heure souhaitée',
      'Somnolence diurne, baisse de concentration ou irritabilité inhabituelle',
      'Ronflements sonores entrecoupés de pauses respiratoires observées par l’entourage',
    ],
    { ordered: false, lblColor: '#D96B52' }
  );

  doc.addParagraph(
    'Avertissement clinique : si vous ressentez une somnolence sévère au volant, des pauses respiratoires nocturnes ou une détresse psychologique persistante, consultez rapidement votre médecin de famille avant toute automédication.',
    {
      bgColor: '#FDF2EF',
      borderColor: '#D96B52',
      color: '#7C2D12',
      font: 'sansBold',
      pad: 10,
      spaceAfter: 12,
      flaw01002: 'f_01_002',
    }
  );

  doc.addHeading(2, 'Facteurs fréquents de perturbation', { color: '#0E6B74', accentBarColor: '#0E6B74' });
  doc.addTable(
    [
      ['Facteur', 'Mécanisme d’action', 'Ajustement recommandé'],
      ['Lumière bleue tardive', 'Freine la sécrétion naturelle de mélatonine', 'Éteindre les écrans 60 minutes avant le coucher'],
      ['Caféine après 14 h', 'Bloque les récepteurs d’adénosine jusqu’à 8 h', 'Privilégier tisanes ou eau dès l’après-midi'],
      ['Température élevée', 'Empêche la baisse thermique nocturne', 'Maintenir la chambre entre 17 °C et 19 °C'],
      ['Horaires irréguliers', 'Désynchronise l’horloge biologique interne', 'Conserver une heure de lever stable le week-end'],
    ],
    {
      headerBg: '#0E6B74',
      stripeBg: '#F0F8F9',
      colWidths: [125, 180, 186.28],
    }
  );

  // --- PAGE 3: Sleep Duration Chart by Age (with Flaw 13-005 ActualText instead of Alt) ---
  doc.addPage();
  doc.addHeading(2, 'Besoins moyens de sommeil selon l’âge', { color: '#0E6B74', accentBarColor: '#0E6B74', spaceBefore: 0 });
  doc.addParagraph(
    'Les besoins individuels varient génétiquement entre petits et grands dormeurs. Le graphique ci-dessous présente la durée médiane recommandée par tranche d’âge : 10,0 heures pour les enfants de 6 à 12 ans, 9,0 heures pour les adolescents de 13 à 17 ans, 8,0 heures pour les jeunes adultes de 18 à 25 ans, 7,5 heures pour les adultes de 26 à 64 ans et 7,0 heures dès 65 ans.',
    { spaceAfter: 10 }
  );

  doc.addFigure(
    491.28,
    210,
    (ops, x, yBottom, w, h, helpers) => {
      drawHorizontalBarChart(ops, x, yBottom, w, h, helpers, {
        title: 'Durée médiane de sommeil recommandée par nuit',
        unit: 'Heures par 24 h · Repères cliniques du Centre de Valclair',
        maxVal: 12,
        barColor: '#0E6B74',
        items: [
          { label: 'Enfants (6–12 ans)', value: 10.0, valueLabel: '10,0 h', color: '#0E6B74' },
          { label: 'Adolescents (13–17 ans)', value: 9.0, valueLabel: '9,0 h', color: '#15838D' },
          { label: 'Jeunes adultes (18–25)', value: 8.0, valueLabel: '8,0 h', color: '#2B99A3' },
          { label: 'Adultes (26–64 ans)', value: 7.5, valueLabel: '7,5 h', color: '#D96B52' },
          { label: 'Seniors (65 ans et +)', value: 7.0, valueLabel: '7,0 h', color: '#B8543E' },
        ],
      });
    },
    {
      alt: 'Graphique à barres horizontales des durées médianes de sommeil recommandées : enfants 6 à 12 ans 10,0 heures, adolescents 13 à 17 ans 9,0 heures, jeunes adultes 18 à 25 ans 8,0 heures, adultes 26 à 64 ans 7,5 heures, seniors 65 ans et plus 7,0 heures.',
      caption: 'Figure 1 : Durée médiane de sommeil recommandée selon la tranche d’âge (en heures par nuit).',
      flaw13005: 'f_13_005',
    }
  );

  doc.addHeading(3, 'Adapter son emploi du temps sans pression', { color: '#0E6B74' });
  doc.addParagraph(
    'Un bon indicateur de suffisance consiste à observer sa forme matinale vingt minutes après le réveil. Si vous parvenez à rester alerte durant la matinée sans recourir à plusieurs cafés serrés, votre quota nocturne correspond probablement à vos besoins physiologiques.',
    { spaceAfter: 8 }
  );

  // --- PAGE 4: Circadian Rhythm & Shift Work (with Flaw 11-007 wrong Lang on "jet lag") ---
  doc.addPage();
  doc.addHeading(2, 'Horloge biologique, lumière et travail en équipe', { color: '#0E6B74', accentBarColor: '#0E6B74', spaceBefore: 0 });
  doc.addParagraph([
    { text: 'Notre organisme suit une horloge interne d’environ vingt-quatre heures appelée ' },
    { text: 'ritmo circadiano', lang: 'it', font: 'sansItalic' },
    { text: ' dans la littérature médicale italienne. Cette horloge est synchronisée chaque matin par la lumière naturelle captée par la rétine, qui signale au cerveau l’arrêt de la mélatonine et la montée progressive du cortisol matinal.' },
  ]);

  doc.addParagraph([
    { text: 'Les horaires décalés de fin de semaine produisent un effet comparable au ' },
    { text: 'jet lag', lang: 'en', font: 'sansItalic', flawKey: 'f_11_007', flawWrongLang: 'de' },
    { text: ' social : se coucher deux heures plus tard le vendredi et le samedi complique l’endormissement du dimanche soir et accroît la fatigue du lundi matin.' },
  ]);

  doc.addHeading(3, 'Conseils pour les personnes travaillant en horaires irréguliers', { color: '#0E6B74' });
  doc.addList(
    [
      'S’exposer à la lumière du jour pendant vingt à trente minutes dès le réveil matinal.',
      'Limiter la sieste diurne à vingt minutes avant 15 heures afin de préserver la pression de sommeil du soir.',
      'Utiliser des rideaux occultants et des bouchons d’oreilles confortables lors des repos de jour après un service de nuit.',
      'Prendre un repas léger et digeste au moins deux heures avant de rejoindre son lit.',
    ],
    { ordered: false, lblColor: '#0E6B74' }
  );

  doc.addHeading(2, 'Activité physique et alimentation du soir', { color: '#0E6B74', accentBarColor: '#0E6B74' });
  doc.addParagraph(
    'La pratique régulière d’une marche rapide, de la natation ou du vélo accroît la proportion de sommeil lent profond. Il convient toutefois d’achever les séances sportives intenses au moins trois heures avant le coucher pour permettre à la température corporelle de redescendre.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'L’alcool favorise parfois un assoupissement rapide mais fragmente la seconde moitié de la nuit, accentue les ronflements et réduit nettement le sommeil paradoxal.',
    { spaceAfter: 8 }
  );

  // --- PAGE 5: 6-Step Evening Routine (with Flaw 09-005 LBody directly under L) ---
  doc.addPage();
  doc.addHeading(2, 'Six gestes simples pour préparer la nuit', { color: '#0E6B74', accentBarColor: '#0E6B74', spaceBefore: 0 });
  doc.addParagraph(
    'L’instauration d’un rituel apaisant répété chaque soir envoie au système nerveux un signal clair de transition vers le repos. Appliquez ces six étapes durant trois semaines consécutives avant d’évaluer leurs effets :',
    { spaceAfter: 8 }
  );

  doc.addList(
    [
      'Fixer une heure de lever régulière sept jours sur sept, avec un écart maximal de quarante-cinq minutes le week-end.',
      'Tamiser l’éclairage du salon une heure avant le coucher et activer le mode silencieux sur les téléphones.',
      'Noter sur papier les tâches ou préoccupations du lendemain afin de libérer l’esprit avant d’éteindre la lumière.',
      'Aérer la chambre dix minutes en fin de journée pour renouveler l’air et abaisser la température ambiante.',
      'Réserver le lit exclusivement au sommeil et au repos calme, sans travailler ni consulter de messages.',
      'En cas d’éveil prolongé au-delà de vingt minutes, se lever calmement pour lire quelques pages sous une lampe douce.',
    ],
    {
      ordered: true,
      numbering: 'Decimal',
      lblColor: '#0E6B74',
      flaw09005: 'f_09_005',
    }
  );

  doc.addHeading(2, 'Que penser des somnifères et des plantes ?', { color: '#0E6B74', accentBarColor: '#0E6B74' });
  doc.addParagraph(
    'Les tisanes de mélisse, de passiflore ou de valériane accompagnent agréablement le rituel du soir sans provoquer d’accoutumance. À l’inverse, les somnifères sur ordonnance ne devraient être prescrits que sur une durée brève, de deux à quatre semaines au maximum, dans le cadre d’un suivi médical structuré.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'La thérapie cognitivo-comportementale de l’insomnie (TCC-I) constitue aujourd’hui le traitement de référence de première intention : elle aide à corriger les habitudes contre-productives et obtient des bénéfices durables chez sept patients sur dix.',
    { spaceAfter: 8 }
  );

  // --- PAGE 6: Local Consultations & Resources (with Flaw 28-008 missing /Tabs on page) ---
  doc.addPage();
  doc.addHeading(2, 'Ateliers et consultations au Centre de Valclair', { color: '#0E6B74', accentBarColor: '#0E6B74', spaceBefore: 0 });
  doc.addParagraph(
    'Le Centre de Santé de Valclair organise chaque trimestre un cycle de quatre soirées collectives consacrées à la gestion du sommeil et de la relaxation respiratoire. L’inscription est ouverte à toutes les personnes résidant dans le district.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Prestation', 'Horaires', 'Participation'],
      ['Atelier collectif « Retrouver un rythme serein » (4 séances)', 'Mardi, 18 h 30 – 20 h 00', 'CHF 40.00 (cycle complet)'],
      ['Entretien individuel avec infirmière en prévention', 'Jeudi, 09 h 00 – 17 h 00', 'Gratuit sur rendez-vous'],
      ['Consultation médicale spécialisée du sommeil', 'Vendredi, 08 h 30 – 16 h 30', 'Prise en charge LAMal'],
    ],
    {
      headerBg: '#0E6B74',
      stripeBg: '#F0F8F9',
      colWidths: [230, 130, 131.28],
    }
  );

  doc.addHeading(2, 'Journal du sommeil et ressources en ligne', { color: '#0E6B74', accentBarColor: '#0E6B74' });
  doc.addParagraph([
    { text: 'Avant votre premier entretien, nous vous invitons à tenir un agenda du sommeil durant quatorze jours en notant l’heure du coucher, la durée estimée d’endormissement et la fraîcheur au réveil. Un modèle imprimable ainsi que les dates des prochains ateliers sont disponibles sur le ' },
    {
      text: 'portail prévention du Centre de Santé de Valclair',
      link: {
        url: 'https://sante-valclair.example/sommeil',
        alt: 'Portail prévention sommeil du Centre de Santé de Valclair',
      },
      flawKey: 'f_28_008',
    },
    { text: '.' },
  ]);

  doc.addParagraph(
    'Accueil téléphonique : +41 32 555 44 10 (lundi au vendredi, 08 h 00 – 12 h 00 et 13 h 30 – 17 h 30).\nAdresse : Centre de Santé Communautaire de Valclair, Avenue des Tilleuls 12, 2840 Valclair.',
    {
      bgColor: '#F0F8F9',
      borderColor: '#0E6B74',
      pad: 10,
      spaceAfter: 8,
    }
  );

  return doc.finalize();
}
