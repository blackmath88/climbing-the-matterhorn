// Shared deterministic IDs, hashing, and realistic invented document builders
// in German (de-CH), French (fr-CH), Italian (it-CH), and English (en-GB).

import crypto from 'node:crypto';

// Deterministic random-looking 8-char lowercase alphanumeric ID (no leak words)
export function makeId(seed) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const digest = crypto.createHash('sha256').update(`fresh2-id:${seed}`).digest();
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[digest[i] % alphabet.length];
  }
  return out;
}

export function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function makeKeyEntry({
  seed,
  condition,
  expected,
  control,
  pairId,
  mechanism,
  page,
  where,
  why,
  evidenceNeeded,
  samePixels,
  alsoTriggers = [],
  ambiguous = false,
  ambiguityReason = null,
}) {
  const id = makeId(seed);
  return {
    id,
    file: `${id}.pdf`,
    condition,
    expected,
    control,
    pairId,
    mechanism,
    page,
    where,
    why,
    evidenceNeeded,
    samePixels,
    alsoTriggers,
    ambiguous,
    ambiguityReason,
    sha256: '', // filled after build
  };
}

// Helper to populate standard rich filler sections (headings, paragraphs with foreign spans,
// list, table, figure, caption) so every document is realistic and 1-5 pages long.
export function addRichMunicipalReportDE(doc, { town = 'Talbach', year = '2026', extraPages = 1 } = {}) {
  doc.addHeading(1, `Jahresbericht Werkbetrieb ${town} ${year}`);
  doc.addTOC([
    { title: '1. Betriebsübersicht und Kennzahlen', page: 1 },
    { title: '2. Investitionen und Unterhalt', page: extraPages >= 1 ? 2 : 1 },
    { title: '3. Résumé pour les communes partenaires', page: extraPages >= 1 ? 2 : 1, lang: 'fr-CH' },
  ]);
  doc.addHeading(2, '1. Betriebsübersicht und Kennzahlen');
  doc.addParagraph([
    { text: `Der kommunale Werkbetrieb der Gemeinde ${town} betreute im Berichtsjahr 38 Kilometer Gemeindestrassen, vier Pumpstationen sowie zwei öffentliche Parkanlagen. Im Rahmen des interkommunalen ` },
    { text: 'benchmarking', lang: 'en' },
    { text: ' erreichte die Betriebskostenquote den drittbesten Wert im Bezirk.' },
  ]);
  doc.addList([
    'Winterdienst auf 38 km Haupt- und Quartierstrassen mit 142 Einsatzstunden.',
    'Sanierung von 18 Strassenschächten entlang der Lindenallee und Mühleweg.',
    'Umrüstung von 64 Strassenleuchten auf warmweisse LED-Module (2700 K).',
  ], { ordered: true, numbering: 'Decimal' });
  doc.addTable(
    ['Bereich', 'Budget (CHF)', 'Rechnung (CHF)', 'Abweichung'],
    [
      ['Strassenunterhalt', '284 000', '279 450', '-1,6 %'],
      ['Wasserversorgung', '196 500', '198 120', '+0,8 %'],
      ['Grünanlagen', '112 000', '109 800', '-2,0 %'],
      ['Werkhof & Fuhrpark', '88 500', '87 940', '-0,6 %'],
    ]
  );
  if (extraPages >= 1) doc.newPage();
  doc.addHeading(2, '2. Investitionen und Unterhalt');
  doc.addParagraph(`Die wichtigste Einzelmassnahme im Jahr ${year} war der Ersatz der Steuerungsanlage im Reservoir Sonnenhalde durch die Firma Kellenberger Automation (fiktiver Werkvertrag 44-B). Sämtliche Druckmessungen werden nun halbstündlich protokolliert.`);
  doc.addFigure({
    alt: `Balkendiagramm der vier Budgetbereiche des Werkbetriebs ${town} mit höchstem Anteil beim Strassenunterhalt.`,
    caption: `Abbildung 1: Ausgabenverteilung Werkbetrieb ${town} ${year}.`,
    nestedFormXObject: true,
  });
  doc.addHeading(2, '3. Résumé pour les communes partenaires', { lang: 'fr-CH' });
  doc.addParagraph(`La régie communale de ${town} maintient la convention d\u2019entraide technique avec les villages voisins pour le déneigement et la relève des compteurs.`, { lang: 'fr-CH' });
}

export function addRichConservatoryGuideFR(doc, { place = 'Valclair', year = '2026', pages = 3 } = {}) {
  doc.addHeading(1, `Guide saisonnier du Conservatoire botanique de ${place}`);
  doc.addTOC([
    { title: '1. Collections alpines et serres tempérées', page: 1 },
    { title: '2. Programme des ateliers publics', page: 2 },
    { title: '3. Raccolta semi e scambi', page: pages >= 3 ? 3 : 2, lang: 'it-CH' },
  ]);
  doc.addHeading(2, '1. Collections alpines et serres tempérées');
  doc.addParagraph([
    { text: `Fondé sur les terrasses calcaires de ${place}, le conservatoire rassemble 1 420 taxons vivants répartis en six secteurs climatiques. Les visiteurs suivent un parcours balisé qui met en valeur la flore d\u2019altitude ainsi que les ` },
    { text: 'Trockenrasen', lang: 'de' },
    { text: ' des versants sud.' },
  ]);
  doc.addList([
    'Jardin des gentianes et saxifrages sur éboulis reconstitués.',
    'Verger conservatoire de 48 variétés anciennes de poiriers et pommiers.',
    'Serre de multiplication réservée aux espèces menacées du bassin lémanique.',
  ], { ordered: false, numbering: 'Disc' });
  doc.addTable(
    ['Secteur', 'Surface (m\u00B2)', 'Espèces', 'Accès'],
    [
      ['Rocaille alpine', '1 850', '410', 'Libre'],
      ['Prairie sèche', '2 400', '295', 'Libre'],
      ['Verger ancien', '3 100', '165', 'Guidé'],
      ['Serre tempérée', '620', '550', 'Horaires'],
    ]
  );
  if (pages >= 2) doc.newPage();
  doc.addHeading(2, '2. Programme des ateliers publics');
  doc.addParagraph(`Durant la saison ${year}, la botaniste Claire Delacroix et le jardinier chef Marc Vernet animent des séances pratiques de bouturage et d\u2019observation des pollinisateurs. L\u2019inscription s\u2019effectue à l\u2019accueil dix minutes avant le départ.`);
  doc.addFigure({
    alt: `Diagramme en barres montrant le nombre d\u2019espèces par secteur du conservatoire de ${place}, avec un maximum dans la serre tempérée.`,
    caption: `Figure 1 : Répartition des taxons au conservatoire de ${place}.`,
    nestedFormXObject: false,
  });
  if (pages >= 3) {
    doc.newPage();
    doc.addHeading(2, '3. Raccolta semi e scambi', { lang: 'it-CH' });
    doc.addParagraph(`La banca dei semi di ${place} pubblica ogni autunno un catalogo di scambio destinato agli orti botanici alpini e agli istituti di ricerca agraria.`, { lang: 'it-CH' });
    doc.addParagraph('Les demandes de sachets destinés à la recherche universitaire sont traitées par ordre d\u2019arrivée jusqu\u2019au 15 novembre.');
  }
}

export function addRichFerryTariffIT(doc, { lake = 'Lago di Verbania Nord', year = '2026', pages = 2 } = {}) {
  doc.addHeading(1, `Tariffario e orari di navigazione \u2014 ${lake} ${year}`);
  doc.addTOC([
    { title: '1. Linee regolari e zone tariffarie', page: 1 },
    { title: '2. Condizioni per biciclette e gruppi', page: pages >= 2 ? 2 : 1 },
    { title: '3. Saisonkarte und Pendlerabo', page: pages >= 2 ? 2 : 1, lang: 'de-CH' },
  ]);
  doc.addHeading(2, '1. Linee regolari e zone tariffarie');
  doc.addParagraph([
    { text: `La Società di Navigazione del ${lake} collega sei scali rivieraschi da aprile a ottobre con battelli elettrici silenziosi. I titoli di trasporto includono la coincidenza con il servizio ` },
    { text: 'navette', lang: 'fr' },
    { text: ' verso la stazione ferroviaria di Monteverde.' },
  ]);
  doc.addTable(
    ['Tratta', 'Durata (min)', 'Corsa semplice (CHF)', 'Andata e ritorno (CHF)'],
    [
      ['Porto Chiaro \u2013 Riva Alta', '18', '6.40', '11.20'],
      ['Porto Chiaro \u2013 Isola Verde', '32', '9.80', '16.50'],
      ['Riva Alta \u2013 Borgo Nuovo', '24', '7.60', '13.40'],
      ['Giro completo del bacino', '75', '18.00', '18.00'],
    ]
  );
  doc.addList([
    'Imbarco prioritario per passeggeri con carrozzina o passeggino.',
    'Biglietteria automatica attiva su tutti gli scali principali.',
    'Riduzione del 50 % per giovani fino a 16 anni compiuti.',
  ], { ordered: true, numbering: 'Decimal' });
  if (pages >= 2) doc.newPage();
  doc.addHeading(2, '2. Condizioni per biciclette e gruppi');
  doc.addParagraph('Ogni battello dispone di dodici rastrelliere sul ponte inferiore. I gruppi composti da almeno dieci persone sono pregati di annunciare la partenza con 48 ore di anticipo presso lo sportello di Porto Chiaro.');
  doc.addFigure({
    alt: `Grafico a barre dei tempi di percorrenza sulle quattro tratte del ${lake}, da 18 a 75 minuti.`,
    caption: `Figura 1: Tempi di traversata sulle linee del ${lake}.`,
    nestedFormXObject: true,
  });
  doc.addHeading(2, '3. Saisonkarte und Pendlerabo', { lang: 'de-CH' });
  doc.addParagraph('Pendlerinnen und Pendler mit Wohnsitz in den Ufergemeinden erhalten die Saisonkarte am Schalter Porto Chiaro zum ermässigten Tarif.', { lang: 'de-CH' });
}

export function addRichLabReportEN(doc, { station = 'Alderbrook', year = '2026', pages = 2 } = {}) {
  doc.addHeading(1, `${station} River Basin Water Quality Summary ${year}`);
  doc.addTOC([
    { title: '1. Sampling Network and Methodology', page: 1 },
    { title: '2. Seasonal Nutrient Trends', page: pages >= 2 ? 2 : 1 },
    { title: '3. Note méthodologique bilingue', page: pages >= 2 ? 2 : 1, lang: 'fr' },
  ]);
  doc.addHeading(2, '1. Sampling Network and Methodology');
  doc.addParagraph([
    { text: `The ${station} Environmental Monitoring Office collected 192 surface-water samples across four gauging stations between January and December ${year}. Field technicians recorded dissolved oxygen, turbidity, and conductivity ` },
    { text: 'in situ', lang: 'la' },
    { text: ' prior to laboratory filtration.' },
  ]);
  doc.addList([
    'Upper Weir (Station A1): forested headwater catchment at 640 m elevation.',
    'Mill Bridge (Station B2): mixed pasture and orchard drainage.',
    'South Meadow (Station C3): downstream of the municipal reed-bed filter.',
  ], { ordered: true, numbering: 'Decimal' });
  doc.addTable(
    ['Station', 'Mean pH', 'Nitrate (mg/L)', 'Dissolved O2 (mg/L)'],
    [
      ['A1 Upper Weir', '7.4', '2.1', '10.8'],
      ['B2 Mill Bridge', '7.6', '4.8', '9.9'],
      ['C3 South Meadow', '7.5', '3.9', '10.2'],
      ['D4 Estuary Lock', '7.7', '4.3', '9.6'],
    ]
  );
  if (pages >= 2) doc.newPage();
  doc.addHeading(2, '2. Seasonal Nutrient Trends');
  doc.addParagraph('Nitrate concentrations peaked briefly after heavy April rainfall and declined steadily through late summer. All four stations remained well within the regional drinking-water guidance band throughout the monitoring period.');
  doc.addFigure({
    alt: `Bar chart comparing mean nitrate concentrations across the four ${station} gauging stations, highest at Mill Bridge.`,
    caption: `Figure 1: Mean annual nitrate values in the ${station} basin (${year}).`,
    nestedFormXObject: false,
  });
  doc.addHeading(2, '3. Note méthodologique bilingue', { lang: 'fr' });
  doc.addParagraph('Les prélèvements suivent un protocole harmonisé afin de permettre la comparaison directe entre les stations amont et aval.', { lang: 'fr' });
}
