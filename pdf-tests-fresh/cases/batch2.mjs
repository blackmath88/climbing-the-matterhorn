import { DocumentBuilder, PAGE_SIZES } from '../lib/layout.mjs';

/**
 * Batch 2: Conditions 09-002, 09-003, 11-007, 13-001, 13-002, 13-003, 13-005.
 * All people, places, institutions, and notices are invented.
 */
export const casesBatch2 = [
  // =========================================================================
  // 09-002: Structure elements are nested in a semantically inappropriate manner
  // =========================================================================
  {
    condition: '09-002',
    pairId: '09-002-a',
    mechanism: 'table-nested-inside-heading',
    page: 2,
    where: 'Page 2 fare schedule: Table struct element nested as a child of H2 instead of sibling',
    whyFail: 'The entire fare Table on page 2 is nested inside the preceding H2 heading element instead of following it as a sibling.',
    whyPass: 'The H2 heading and the fare Table on page 2 are properly structured as sibling elements under Document.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Ferrovia Regionale Valserena – Orario e tariffe invernali',
        lang: 'it-CH',
        author: 'Ferrovia Regionale Valserena',
        subject: 'Collegamenti ferroviari e abbonamenti',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Ferrovia Regionale Valserena', right: 'Orario invernale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Stazione Centrale Valserena', right: 'Pagina 1 di 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Orario e tariffe invernali', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'I treni regionali della linea Valserena – Passo Chiaro circolano ogni trenta minuti dalle 05:30 alle 23:00. Tutti i convogli dispongono di accesso a pianale ribassato nella carrozza centrale.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, 'Servizi a bordo', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Spazio dedicato per sei biciclette e due sedie a rotelle nella carrozza 2.',
        'Annunci acustici e schermi ad alto contrasto per tutte le fermate intermedie.',
        'Biglietteria automatica con tastiera tattile su ogni marciapiede.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p1,
        'In caso di forti nevicate gli aggiornamenti di circolazione vengono esposti sugli indicatori luminosi di stazione quindici minuti prima della partenza.',
        50, y - 4, 495, { size: 10 }
      );

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Ferrovia Regionale Valserena', right: 'Orario invernale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Stazione Centrale Valserena', right: 'Pagina 2 di 2', y: 28, subtype: 'Footer' });

      let py = 774;
      const h2Res = doc.addHeading(p2, 'Tariffe per zone', 50, py, 495, { level: 2 });
      py = h2Res.y;

      // PLANTED DIFFERENCE: Table nested inside H2 in fail, sibling in pass
      const tblRes = doc.addTable(p2, [
        ['Zone percorse', 'Corsa semplice', 'Giornaliera', 'Mensile'],
        ['1 zona', '3.20 CHF', '6.40 CHF', '62.00 CHF'],
        ['2 zone', '4.80 CHF', '9.60 CHF', '88.00 CHF'],
        ['3 zone', '6.60 CHF', '13.20 CHF', '114.00 CHF'],
        ['Tutta la rete', '9.40 CHF', '18.80 CHF', '145.00 CHF'],
      ], 50, py, [155, 110, 115, 115], {
        size: 9.5,
        headerRow: true,
        parent: isFail ? h2Res.node : null,
      });

      doc.addTextBlock(
        p2,
        'I ragazzi fino a 16 anni accompagnati da un adulto titolare di abbonamento viaggiano gratuitamente nei fine settimana.',
        50, tblRes.y - 6, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '09-002',
    pairId: '09-002-b',
    mechanism: 'section-heading-nested-inside-list-item',
    page: 1,
    where: 'Page 1 "Autumn Pruning Roster" H2 nested inside LBody of the final LI of the preceding list',
    whyFail: 'The section heading "Autumn Pruning Roster" is nested inside the last LI/LBody of the preceding bulleted list instead of closing the list first.',
    whyPass: 'The bulleted list closes cleanly before the sibling H2 section heading "Autumn Pruning Roster".',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Elmwood Community Orchard – September Committee Minutes',
        lang: 'en-GB',
        author: 'Elmwood Community Orchard Trust',
        subject: 'Harvest review and autumn pruning roster',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 742;
      y = doc.addHeading(p1, 'Elmwood Community Orchard – Committee Minutes', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Held on Thursday 10 September 2026 at the Pavilion Room. Present: Owen Price (Chair), Sarah Patel, Martin Lind, and Fiona Reid. Apologies: David Cho.',
        54, y, 504, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Summary of Early Harvest Actions', 54, y, 504, { level: 2 }).y;
      const listRes = doc.addList(p1, [
        'Pressed 180 litres of Discovery and Worcester apple juice for the autumn fair.',
        'Repaired two rabbit guards along the eastern hawthorn hedge.',
        'Ordered twelve bags of woodchip mulch for the young pear saplings.',
      ], 54, y, 504, { size: 10, numbering: 'Disc' });

      const lastLi = listRes.node.children[listRes.node.children.length - 1];
      const lastLBody = lastLi.children[1];

      // PLANTED DIFFERENCE: H2 nested inside last LBody in fail vs sibling under root in pass
      y = doc.addHeading(p1, 'Autumn Pruning Roster', 54, listRes.y - 4, 504, {
        level: 2,
        parent: isFail ? lastLBody : null,
      }).y;

      y = doc.addTable(p1, [
        ['Date', 'Orchard Row', 'Lead Volunteer', 'Tools Needed'],
        ['Sat, 17 Oct', 'Rows 1–3 (Apples)', 'Owen Price', 'Secateurs, loppers'],
        ['Sat, 24 Oct', 'Rows 4–5 (Pears)', 'Sarah Patel', 'Pruning saw, ladder'],
        ['Sat, 31 Oct', 'South Espalier', 'Martin Lind', 'Twine, secateurs'],
      ], 54, y, [95, 135, 124, 150], { size: 9.5, headerRow: true }).y;

      doc.addTextBlock(
        p1,
        'Next committee meeting scheduled for Thursday 12 November at 19:00. Hot cider and tea will be provided at all Saturday work mornings.',
        54, y - 4, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '09-002',
    pairId: null,
    control: true,
    mechanism: 'valid-nested-sublist-inside-lbody-and-sect',
    page: 1,
    where: 'Page 1 nested sub-list (L inside LBody of outer LI) wrapped in a Sect container',
    whyPass: 'Nesting a child L inside an outer LI/LBody and grouping sections in Sect elements is semantically valid PDF/UA-1 nesting.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Hallenbad Sonnenberg – Bade- und Saunaordnung',
        lang: 'de-CH',
        author: 'Sportamt Sonnenberg',
        subject: 'Sicherheits- und Hygieneregeln',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      const sect1 = { tag: 'Sect', children: [] };
      doc.root.children.push(sect1);

      y = doc.addHeading(p1, 'Bade- und Saunaordnung Sonnenberg', 40, y, 418, { level: 1, size: 15, parent: sect1 }).y;
      y = doc.addTextBlock(
        p1,
        'Diese Hausordnung dient der Sicherheit und Erholung aller Gäste im Hallenbad und im angeschlossenen Saunabereich.',
        40, y, 418, { size: 9.5, spaceAfter: 10, parent: sect1 }
      ).y;

      y = doc.addHeading(p1, 'Wichtige Verhaltensregeln', 40, y, 418, { level: 2, size: 12, parent: sect1 }).y;

      // Outer list with a valid nested sublist inside item 2's LBody
      const outerL = { tag: 'L', attrs: { O: 'List', ListNumbering: 'Decimal' }, children: [] };
      sect1.children.push(outerL);

      const addOuterItem = (num, text, subItems = null) => {
        const lblM = p1.marked('Lbl', () => p1.drawText(num, 40, y, { fontKey: 'F1', size: 9.5 }));
        const bodyM = p1.marked('LBody', () => p1.drawText(text, 56, y, { fontKey: 'F1', size: 9.5 }));
        const lbody = { tag: 'LBody', children: [bodyM] };
        y -= 16;
        if (subItems) {
          const subRes = doc.addList(p1, subItems, 60, y, 398, { size: 9, numbering: 'Disc', parent: lbody, spaceAfter: 4 });
          y = subRes.y;
        }
        outerL.children.push({ tag: 'LI', children: [{ tag: 'Lbl', children: [lblM] }, lbody] });
      };

      addOuterItem('1.', 'Vor dem Betreten der Becken gründlich mit Seife duschen.');
      addOuterItem('2.', 'Regeln für den Saunabereich:', [
        'Saunakabinen nur ohne Badekleidung und mit grossem Liegetuch betreten.',
        'Im Ruheraum gilt durchgehend leises Verhalten ohne Mobiltelefone.',
        'Aufgüsse erfolgen ausschliesslich durch das Badepersonal zur vollen Stunde.',
      ]);
      addOuterItem('3.', 'Kinder unter acht Jahren nur in Begleitung einer erwachsenen Aufsichtsperson.');

      doc.addTextBlock(
        p1,
        'Fundgegenstände werden dreissig Tage lang an der Hauptkasse aufbewahrt.',
        40, y - 6, 418, { size: 9.5, parent: sect1 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 09-003: The structure type (after role mapping) of a structure element
  //         is not semantically appropriate
  // =========================================================================
  {
    condition: '09-003',
    pairId: '09-003-a',
    mechanism: 'verbatim-quote-tagged-as-code',
    page: 2,
    where: 'Page 2 indented verbatim quotation from municipal decree tagged as Code instead of BlockQuote',
    whyFail: 'The indented verbatim quotation from the municipal decree on page 2 is tagged as Code (computer source code) instead of BlockQuote.',
    whyPass: 'The indented verbatim quotation from the municipal decree on page 2 is properly tagged as BlockQuote.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Association des locataires du Parc-Nord – Procès-verbal trimestriel',
        lang: 'fr-CH',
        author: 'Association des locataires du Parc-Nord',
        subject: 'Compte rendu de la séance de printemps',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Association Parc-Nord', right: 'Procès-verbal', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Avenue du Parc 18, Morges-Est', right: 'Page 1 / 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Procès-verbal de la séance trimestrielle', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Séance tenue le mardi 7 avril 2026 à 19 h 30 dans la salle polyvalente. Présents : 22 membres. Présidence : Jeanne Mercier. Secrétariat : Olivier Perret.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, '1. Travaux d’aménagement de la cour', 50, y, 495, { level: 2 }).y;
      y = doc.addTextBlock(
        p1,
        'La pose des nouveaux bancs en chêne et la plantation des trois érables champêtres ont été achevées fin mars. Le comité remercie les habitants ayant participé à la journée de nettoyage.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addList(p1, [
        'Vérification de l’éclairage nocturne des allées : deux lampes remplacées.',
        'Mise en service de la fontaine d’eau potable prévue le 15 mai.',
        'Installation de six nouveaux arceaux couverts près de l’entrée ouest.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Association Parc-Nord', right: 'Procès-verbal', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Avenue du Parc 18, Morges-Est', right: 'Page 2 / 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, '2. Réponse de la municipalité sur la zone de rencontre', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'La présidente donne lecture de l’extrait officiel reçu du service de la mobilité concernant la limitation de vitesse devant l’école :',
        50, py, 495, { size: 10, spaceAfter: 10 }
      ).y;

      // Indented quote bar (artifact)
      const qTop = py;
      p2.artifact({ Type: 'Layout' }, () => {
        p2.drawRect(60, qTop - 52, 3, 56, { fill: [0.32, 0.44, 0.6] });
      });

      // PLANTED DIFFERENCE: BlockQuote vs Code
      py = doc.addTextBlock(
        p2,
        '« La rue des Érables sera intégrée au périmètre de zone de rencontre à 20 km/h dès le 1er septembre 2026, avec priorité piétonne généralisée et marquage au sol renforcé devant le préau. »',
        74, py, 460, {
          tag: isFail ? 'Code' : 'BlockQuote',
          size: 10,
          color: [0.18, 0.22, 0.28],
          spaceAfter: 14,
        }
      ).y;

      doc.addTextBlock(
        p2,
        'L’assemblée prend acte avec satisfaction de cette décision et charge le comité de suivre le calendrier de pose de la signalisation durant l’été.',
        50, py, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '09-003',
    pairId: '09-003-b',
    mechanism: 'ordinary-body-paragraph-tagged-as-caption',
    page: 1,
    where: 'Page 1 opening prose paragraph tagged as Caption instead of P',
    whyFail: 'The opening narrative paragraph explaining the repair café is tagged as Caption even though it is ordinary body prose unrelated to any figure or table.',
    whyPass: 'The opening narrative paragraph explaining the repair café is properly tagged as P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Repair-Café Klingenberg – Termine und Hinweise',
        lang: 'de-CH',
        author: 'Initiative Repair-Café Klingenberg',
        subject: 'Gemeinsames Reparieren von Alltagsgeräten',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Repair-Café Klingenberg', 34, y, 351, { level: 1, size: 15.5 }).y;

      // PLANTED DIFFERENCE: body prose tagged as Caption in fail vs P in pass
      y = doc.addTextBlock(
        p1,
        'Jeden zweiten Samstag im Monat helfen ehrenamtliche Fachleute beim Reparieren von Kleingeräten, Textilien, Fahrrädern und Spielsachen. Werkzeug, Nähmaschinen und Ersatzkabel stehen im Quartiertreff kostenlos bereit.',
        34, y, 351, { tag: isFail ? 'Caption' : 'P', size: 9.4, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Was wir gemeinsam reparieren', 34, y, 351, { level: 2, size: 11.5 }).y;
      y = doc.addList(p1, [
        'Kaffeemaschinen, Toaster, Lampen und tragbare Radios.',
        'Reissverschlüsse, Knöpfe und kleine Risse in Jacken oder Taschen.',
        'Fahrradbremsen, Gangschaltungen und lose Schutzbleche.',
        'Stumpfe Küchenmesser und Gartenscheren.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' }).y;

      y = doc.addHeading(p1, 'Nächste Daten (09:30–13:00 Uhr)', 34, y - 2, 351, { level: 2, size: 11.5 }).y;
      doc.addTable(p1, [
        ['Datum', 'Schwerpunkt', 'Raum'],
        ['Sa, 9. Mai', 'Elektro & Textil', 'Saal EG'],
        ['Sa, 13. Juni', 'Velos & Holz', 'Innenhof'],
        ['Sa, 11. Juli', 'Alle Bereiche', 'Saal EG'],
      ], 34, y, [95, 166, 90], { size: 8.8, headerRow: true });

      return doc.build();
    },
  },

  {
    condition: '09-003',
    pairId: null,
    control: true,
    mechanism: 'legitimate-blockquote-and-code-in-same-document',
    page: 1,
    where: 'Page 1 historical logbook BlockQuote and telegraph Code element',
    whyPass: 'Both the historical station-logbook BlockQuote and the machine-readable telemetry Code block match their exact PDF 1.7 semantic types.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Severn Valley Heritage Signal Box – Archive Note',
        lang: 'en-GB',
        author: 'Severn Valley Signal Preservation Group',
        subject: 'Historical bell codes and logbook excerpt',
        fonts,
        options: { objectStreams: true, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Signal Box Archive Note: 1898 Fog Working', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'During winter river fog, signalmen at North Crossing logged every block-bell exchange by hand. The extract below is transcribed verbatim from Ledger Volume IV:',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawRect(60, y - 34, 3, 38, { fill: [0.4, 0.4, 0.45] });
      });
      y = doc.addTextBlock(
        p1,
        '"06:40 Fogmen posted at Up Distant. Visibility under forty yards. Goods train held at home signal until line clear confirmed."',
        72, y, 465, { tag: 'BlockQuote', size: 10, spaceAfter: 12 }
      ).y;

      y = doc.addHeading(p1, 'Digital Catalogue Record Format', 50, y, 495, { level: 2 }).y;
      y = doc.addTextBlock(
        p1,
        'Volunteers entering scanned pages into the catalogue CSV use the following fixed record syntax:',
        50, y, 495, { size: 10, spaceAfter: 6 }
      ).y;

      y = doc.addTextBlock(
        p1,
        'BOX=NORTH_CROSSING;YEAR=1898;VOL=04;FOLIO=112;BELL=3-1-2',
        62, y, 470, { tag: 'Code', size: 9.5, spaceAfter: 12 }
      ).y;

      doc.addTextBlock(
        p1,
        'Completed transcripts are checked against the original ink ledger every Wednesday afternoon in the reading room.',
        50, y, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 11-007: Natural language is not appropriate
  // =========================================================================
  {
    condition: '11-007',
    pairId: '11-007-a',
    mechanism: 'document-root-lang-wrong-for-german-text',
    page: 1,
    where: 'Catalog /Lang and XMP dc:language set to "en-US" on a German document',
    whyFail: 'The document language is declared as en-US in the PDF Catalog and XMP metadata even though the entire two-page leaflet is written in German.',
    whyPass: 'The document language is declared as de-CH in the PDF Catalog and XMP metadata, matching the German text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Wanderpass Berner Oberland-Ost – Bedingungen und Gültigkeit',
        lang: isFail ? 'en-US' : 'de-CH',
        author: 'Verkehrsverbund Oberland-Ost',
        subject: 'Geltungsbereich und Nutzung des Wanderpasses',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Verkehrsverbund Oberland-Ost', right: 'Wanderpass', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Bahnhofplatz 2, Intertal', right: 'Seite 1 von 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Wanderpass Oberland-Ost – Bedingungen', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Der persönliche Wanderpass berechtigt an vier oder sechs frei wählbaren Tagen innerhalb von zwei Wochen zur unbeschränkten Fahrt auf allen angeschlossenen Postautolinien und Bergbahnen der Region.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, 'Enthaltene Leistungen', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Freie Fahrt auf allen Regionalbussen zwischen Intertal, Gletscherdorf und Hasliberg.',
        'Benützung der Luftseilbahnen bis 2 200 Meter über Meer ohne Zuschlag.',
        'Ermässigung von 25 % auf Schifffahrten auf dem Brienzer Ostbecken.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      doc.addTable(p1, [
        ['Variante', 'Erwachsene', 'Halbtax', 'Jugend (6–15)'],
        ['4 Tage in 14 Tagen', '148.00 CHF', '104.00 CHF', '45.00 CHF'],
        ['6 Tage in 14 Tagen', '192.00 CHF', '136.00 CHF', '58.00 CHF'],
      ], 50, y - 4, [185, 105, 100, 105], { size: 9.5, headerRow: true });

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Verkehrsverbund Oberland-Ost', right: 'Wanderpass', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Bahnhofplatz 2, Intertal', right: 'Seite 2 von 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Entwertung und Rückerstattung', 50, py, 495, { level: 2 }).y;
      doc.addTextBlock(
        p2,
        'Vor der ersten Fahrt eines Reisetages ist das jeweilige Datumsfeld mit Kugelschreiber einzutragen. Unbenützte Pässe können bis zum Vortag des ersten Geltungstages gegen eine Gebühr von 10.00 CHF an jeder Verkaufsstelle zurückgegeben werden.',
        50, py, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '11-007',
    pairId: '11-007-b',
    mechanism: 'italian-section-missing-lang-tag-in-french-doc',
    page: 2,
    where: 'Page 2 Italian section (H2 "Informazioni pratiche" and following P) lacks /Lang (it-CH) in a fr-CH document',
    whyFail: 'The Italian-language heading and paragraph on page 2 inherit the document language fr-CH instead of declaring /Lang (it-CH).',
    whyPass: 'Both the Italian-language H2 heading and the Italian paragraph on page 2 declare /Lang (it-CH) inside the French document.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Échange musical Romandie–Tessin – Programme bilingue',
        lang: 'fr-CH',
        author: 'Fondation Harmonie Helvétique',
        subject: 'Rencontres chorales de printemps',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      doc.addRunningBand(p1, { left: 'Échange musical Romandie–Tessin', right: 'Programme', y: 682, marginX: 40, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Fribourg & Bellinzone', right: 'Page 1 / 2', y: 24, marginX: 40, subtype: 'Footer' });

      let y = 646;
      y = doc.addHeading(p1, 'Rencontres chorales de printemps', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Deux chœurs de jeunes issus de Fribourg et du Tessin se retrouvent pour un week-end de répétitions communes et deux concerts publics ouverts à tous.',
        40, y, 418, { size: 9.8, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, 'Programme des répétitions', 40, y, 418, { level: 2, size: 12 }).y;
      doc.addList(p1, [
        'Samedi 09 h 30 : accueil des choristes et échauffement vocal.',
        'Samedi 14 h 00 : travail par pupitres puis répétition générale.',
        'Dimanche 16 h 00 : concert de clôture au temple de la Ville-Haute.',
      ], 40, y, 418, { size: 9.5, numbering: 'Disc' });

      const p2 = doc.addPage(PAGE_SIZES.B5);
      doc.addRunningBand(p2, { left: 'Échange musical Romandie–Tessin', right: 'Programme', y: 682, marginX: 40, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Fribourg & Bellinzone', right: 'Page 2 / 2', y: 24, marginX: 40, subtype: 'Footer' });

      let py = 646;
      // PLANTED DIFFERENCE: Italian heading + paragraph carry /Lang (it-CH) in pass, omitted in fail
      py = doc.addHeading(p2, 'Informazioni pratiche per i partecipanti', 40, py, 418, {
        level: 2,
        size: 12,
        lang: isFail ? null : 'it-CH',
      }).y;
      py = doc.addTextBlock(
        p2,
        'L’alloggio dei giovani coristi ticinesi è organizzato presso l’ostello della gioventù vicino alla stazione. I pasti di mezzogiorno e della sera sono interamente presi a carico dalla fondazione; si prega di segnalare eventuali intolleranze entro il 10 aprile.',
        40, py, 418, {
          size: 9.8,
          spaceAfter: 12,
          lang: isFail ? null : 'it-CH',
        }
      ).y;

      py = doc.addHeading(p2, 'Contacts de coordination', 40, py, 418, { level: 2, size: 12 }).y;
      doc.addTextBlock(
        p2,
        'Responsable romande : Nadine Favre. Responsable tessinois : Matteo Bernasconi.',
        40, py, 418, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '11-007',
    pairId: null,
    control: true,
    mechanism: 'multilingual-headings-and-paragraphs-properly-tagged',
    page: 1,
    where: 'Page 1 English architectural leaflet with properly lang-tagged German and French sections',
    whyPass: 'Every language switch in the English walking-tour leaflet, including the German and French headings and quotations, carries the exact matching /Lang attribute.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Old Town Architectural Walk – Multilingual Plaque Guide',
        lang: 'en-GB',
        author: 'Civic Heritage Trust',
        subject: 'Historic inscriptions along the riverfront walk',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Old Town Architectural Walk – Plaque Guide', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Several nineteenth-century merchant houses along the canal retain original stone inscriptions in German and French. This leaflet transcribes two key plaques along the route.',
        54, y, 504, { size: 10, spaceAfter: 12 }
      ).y;

      y = doc.addHeading(p1, 'Haus zur Alten Waage (1864)', 54, y, 504, { level: 2, lang: 'de-CH' }).y;
      y = doc.addTextBlock(
        p1,
        'Erbaut für die Getreidehändler der Unterstadt mit gewölbtem Lagerkeller und sandsteingerahmtem Rundbogenportal.',
        54, y, 504, { size: 10, lang: 'de-CH', spaceAfter: 12 }
      ).y;

      y = doc.addHeading(p1, 'Maison des Horlogers (1879)', 54, y, 504, { level: 2, lang: 'fr-CH' }).y;
      y = doc.addTextBlock(
        p1,
        'Atelier collectif doté de hautes verrières orientées au nord pour assurer une lumière constante sur les établis.',
        54, y, 504, { size: 10, lang: 'fr-CH', spaceAfter: 12 }
      ).y;

      doc.addTextBlock(
        p1,
        'Guided walks depart every Saturday at 14:00 from the Town Bridge fountain.',
        54, y, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 13-001: Graphics objects other than text objects and artifacts are not
  //         tagged with a Figure tag
  // =========================================================================
  {
    condition: '13-001',
    pairId: '13-001-a',
    mechanism: 'bar-chart-graphics-tagged-as-p-instead-of-figure',
    page: 2,
    where: 'Page 2 quarterly electricity bar chart: vector bars and axes tagged inside P instead of Figure',
    whyFail: 'The vector bar chart showing quarterly electricity use on page 2 is tagged inside a P element instead of a Figure tag with alternative text.',
    whyPass: 'The vector bar chart showing quarterly electricity use on page 2 is properly tagged as a Figure with descriptive /Alt text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Westvale Civic Buildings – Annual Energy Report',
        lang: 'en-GB',
        author: 'Westvale Facilities Office',
        subject: 'Electricity and heating performance across public buildings',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Westvale Facilities Office', right: 'Annual Energy Report', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Town Hall, Westvale', right: 'Page 1 of 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Civic Buildings Annual Energy Report', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Following LED lighting retrofits and heat-pump commissioning at the library and depot, total municipal electricity demand fell by 14 % over the reporting year.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, 'Completed Efficiency Measures', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Replaced 420 fluorescent tubes with dimmable LED panels across three schools.',
        'Installed rooftop solar arrays on the swimming pool plant room.',
        'Added automated night-setback schedules to town hall ventilation fans.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Westvale Facilities Office', right: 'Annual Energy Report', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Town Hall, Westvale', right: 'Page 2 of 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Quarterly Electricity Demand (MWh)', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'The bar chart below compares metered electricity consumption across all four quarters of the reporting year.',
        50, py, 495, { size: 10, spaceAfter: 14 }
      ).y;

      const chartBottom = py - 150;
      const chartLeft = 80;
      const bars = [
        { label: 'Q1', val: 142, h: 112 },
        { label: 'Q2', val: 108, h: 85 },
        { label: 'Q3', val: 96, h: 76 },
        { label: 'Q4', val: 128, h: 101 },
      ];

      const drawChart = () => {
        p2.drawRect(chartLeft - 20, chartBottom - 26, 360, 174, { fill: [0.97, 0.98, 0.99], stroke: [0.75, 0.8, 0.85] });
        p2.drawLine(chartLeft, chartBottom, chartLeft + 310, chartBottom, { stroke: [0.25, 0.25, 0.25], lineWidth: 1 });
        p2.drawLine(chartLeft, chartBottom, chartLeft, chartBottom + 130, { stroke: [0.25, 0.25, 0.25], lineWidth: 1 });
        bars.forEach((b, i) => {
          const bx = chartLeft + 26 + i * 72;
          p2.drawRect(bx, chartBottom, 40, b.h, { fill: [0.2, 0.42, 0.64] });
          p2.drawText(b.label, bx + 13, chartBottom - 14, { fontKey: 'F2', size: 9 });
          p2.drawText(String(b.val), bx + 10, chartBottom + b.h + 5, { fontKey: 'F1', size: 8.5 });
        });
      };

      // PLANTED DIFFERENCE: Tagged as P in fail vs Figure with /Alt in pass
      if (isFail) {
        const m = p2.marked('P', drawChart);
        doc.root.children.push({ tag: 'P', children: [m] });
      } else {
        doc.addFigure(p2, [chartLeft - 20, chartBottom - 26, chartLeft + 340, chartBottom + 148], drawChart, {
          alt: 'Vertical bar chart of quarterly electricity demand in MWh: Q1 142, Q2 108, Q3 96, Q4 128.',
        });
      }

      doc.addTextBlock(
        p2,
        'Summer solar generation offset 31 % of third-quarter daytime load across the civic campus.',
        50, chartBottom - 44, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-001',
    pairId: '13-001-b',
    mechanism: 'sowing-depth-diagram-tagged-as-div-instead-of-figure',
    page: 1,
    where: 'Page 1 sowing-depth and plant-spacing vector diagram tagged inside Div instead of Figure',
    whyFail: 'The vector diagram illustrating seed sowing depth (2 cm) and row spacing (25 cm) is tagged as a generic Div instead of a Figure tag with alternative text.',
    whyPass: 'The vector diagram illustrating seed sowing depth (2 cm) and row spacing (25 cm) is properly tagged as a Figure with /Alt text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Orto Botanico di Mendrisio – Scheda semina fagiolo rampicante',
        lang: 'it-CH',
        author: 'Collezione sementi locali, Mendrisio',
        subject: 'Istruzioni di semina e coltivazione',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Scheda di semina: fagiolo rampicante', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Varietà tradizionale a baccello piatto selezionata per orti familiari di media collina. Seminare all’aperto da metà maggio quando la temperatura del suolo supera i 14 °C.',
        34, y, 351, { size: 9.2, spaceAfter: 12 }
      ).y;

      const boxBottom = y - 110;
      const drawDiagram = () => {
        p1.drawRect(34, boxBottom, 351, 106, { fill: [0.97, 0.96, 0.93], stroke: [0.65, 0.6, 0.52] });
        // Soil line
        p1.drawLine(50, boxBottom + 56, 368, boxBottom + 56, { stroke: [0.45, 0.3, 0.18], lineWidth: 1.5 });
        // Two seeds below soil
        p1.drawCircle(125, boxBottom + 36, 5, { fill: [0.55, 0.32, 0.16] });
        p1.drawCircle(265, boxBottom + 36, 5, { fill: [0.55, 0.32, 0.16] });
        // Depth arrow
        p1.drawLine(90, boxBottom + 56, 90, boxBottom + 36, { stroke: [0.15, 0.4, 0.65], lineWidth: 1 });
        p1.drawText('2 cm', 56, boxBottom + 42, { fontKey: 'F2', size: 8.5, color: [0.15, 0.4, 0.65] });
        // Spacing arrow
        p1.drawLine(125, boxBottom + 76, 265, boxBottom + 76, { stroke: [0.15, 0.48, 0.25], lineWidth: 1 });
        p1.drawText('25 cm tra le piante', 152, boxBottom + 82, { fontKey: 'F2', size: 8.5, color: [0.15, 0.48, 0.25] });
      };

      if (isFail) {
        const m = p1.marked('Div', drawDiagram);
        doc.root.children.push({ tag: 'Div', children: [m] });
      } else {
        doc.addFigure(p1, [34, boxBottom, 385, boxBottom + 106], drawDiagram, {
          alt: 'Schema di semina: linea del terreno con due semi interrati a 2 cm di profondità e distanziati di 25 cm tra le piante.',
        });
      }

      y = boxBottom - 16;
      y = doc.addHeading(p1, 'Cure colturali e raccolta', 34, y, 351, { level: 2, size: 11.5 }).y;
      doc.addList(p1, [
        'Predisporre tutori alti almeno 2 metri prima della germinazione.',
        'Irrigare regolarmente alla base nelle ore fresche del mattino.',
        'Raccogliere i baccelli teneri ogni tre giorni da luglio a settembre.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '13-001',
    pairId: null,
    control: true,
    mechanism: 'decorative-graphics-artifacted-informative-diagram-as-figure',
    page: 1,
    where: 'Page 1 decorative corner bands/rules as Artifacts alongside one properly tagged Figure',
    whyPass: 'Purely decorative colour bands and rules are marked as Artifacts while the only informative seating diagram is properly tagged as a Figure with /Alt.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Stadttheater Aarburg – Abendprogramm Kammermusik',
        lang: 'de-CH',
        author: 'Stadttheater Aarburg',
        subject: 'Konzertprogramm und Saalplan',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      // Multiple decorative vector graphics (all properly artifacted)
      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawRect(0, 814, 595.28, 28, { fill: [0.16, 0.22, 0.34] });
        p1.drawLine(50, 742, 545, 742, { stroke: [0.75, 0.65, 0.4], lineWidth: 1.2 });
        p1.drawRect(50, 56, 495, 3, { fill: [0.16, 0.22, 0.34] });
      });

      let y = 780;
      y = doc.addHeading(p1, 'Kammermusikabend im Kleinen Saal', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Sonntag, 24. Mai 2026, 17:00 Uhr. Das Quartett Bergsee spielt Streichquartette der Klassik und der frühen Romantik mit einer zwanzigminütigen Pause.',
        50, y - 14, 495, { size: 10, spaceAfter: 12 }
      ).y;

      const fb = y - 100;
      doc.addFigure(p1, [50, fb, 280, fb + 94], () => {
        p1.drawRect(50, fb, 230, 94, { fill: [0.96, 0.97, 0.99], stroke: [0.6, 0.65, 0.72] });
        p1.drawRect(95, fb + 62, 140, 22, { fill: [0.22, 0.34, 0.5] });
        p1.drawText('Podium', 148, fb + 69, { fontKey: 'F2', size: 9, color: [1, 1, 1] });
        p1.drawRect(75, fb + 14, 180, 38, { fill: [0.88, 0.91, 0.95], stroke: [0.5, 0.58, 0.68] });
        p1.drawText('Publikumsreihen 1–12', 112, fb + 30, { fontKey: 'F1', size: 9 });
      }, {
        alt: 'Einfacher Saalplan des Kleinen Saals: Podium vorne mittig, dahinter zwölf Publikumsreihen.',
      });

      doc.addTextBlock(
        p1,
        'Die Garderobe und das Foyer-Café öffnen sechzig Minuten vor Konzertbeginn.',
        50, fb - 18, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 13-002: A link with a meaningful background does not include alternative
  //         text describing both the link and the graphic's purpose
  // =========================================================================
  {
    condition: '13-002',
    pairId: '13-002-a',
    mechanism: 'bike-status-icon-link-omits-operational-graphic-meaning',
    page: 2,
    where: 'Page 2 green bike-icon link button: Link /Contents and Figure /Alt state only "Carte des bornes Véloval", omitting the green bicycle-in-service graphic meaning',
    whyFail: 'The clickable green bicycle-status badge on page 2 only names the link destination ("Carte des bornes Véloval") and omits the meaning of its green operational bicycle icon.',
    whyPass: 'The clickable green bicycle-status badge on page 2 includes alternative text describing both the green in-service bicycle icon and the live station map link.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Réseau Véloval – Guide d’utilisation des vélos en libre-service',
        lang: 'fr-CH',
        author: 'Mobilité douce Véloval',
        subject: 'Abonnements et carte des stations',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Réseau Véloval', right: 'Guide pratique', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Place de la Gare 1, Valmont', right: 'Page 1 / 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Vélos en libre-service Véloval', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Vingt-quatre stations réparties entre la gare, les quartiers résidentiels et le bord du lac permettent d’emprunter un vélo mécanique ou à assistance électrique 24 heures sur 24.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Première demi-heure gratuite pour les titulaires de l’abonnement annuel.',
        'Restitution possible dans n’importe quelle borne libre du réseau.',
        'Assistance technique téléphonique disponible tous les jours de 07 h 00 à 21 h 00.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' });

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Réseau Véloval', right: 'Guide pratique', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Place de la Gare 1, Valmont', right: 'Page 2 / 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Consulter la disponibilité en direct', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Avant votre départ, vérifiez le nombre de vélos chargés et de bornes libres via le bouton ci-dessous :',
        50, py, 495, { size: 10, spaceAfter: 14 }
      ).y;

      // Clickable green badge with meaningful bicycle icon
      const bx = 50, by = py - 44, bw = 230, bh = 42;
      const drawBadge = () => {
        p2.drawRect(bx, by, bw, bh, { fill: [0.12, 0.48, 0.28], stroke: [0.08, 0.34, 0.2], lineWidth: 1 });
        // Simple bicycle icon (two wheels + frame)
        p2.drawCircle(bx + 22, by + 16, 7, { stroke: [1, 1, 1], lineWidth: 1.4 });
        p2.drawCircle(bx + 44, by + 16, 7, { stroke: [1, 1, 1], lineWidth: 1.4 });
        p2.drawLine(bx + 22, by + 16, bx + 33, by + 27, { stroke: [1, 1, 1], lineWidth: 1.4 });
        p2.drawLine(bx + 33, by + 27, bx + 44, by + 16, { stroke: [1, 1, 1], lineWidth: 1.4 });
        p2.drawText('Carte des bornes', bx + 64, by + 17, { fontKey: 'F2', size: 11, color: [1, 1, 1] });
      };

      const fullDesc = 'Icône de vélo sur badge vert (réseau en service) – ouvrir la carte en direct des bornes Véloval';
      const poorDesc = 'Carte des bornes Véloval';

      p2.addAnnot({
        key: 'veloval-map-link',
        subtype: 'Link',
        rect: [bx, by, bx + bw, by + bh],
        uri: 'https://veloval.example/carte',
        contents: isFail ? poorDesc : fullDesc,
        border: [0, 0, 0],
      });

      const figMcid = p2.marked('Figure', drawBadge);
      const linkNode = {
        tag: 'Link',
        alt: isFail ? poorDesc : fullDesc,
        children: [
          {
            tag: 'Figure',
            alt: isFail ? poorDesc : fullDesc,
            attrs: { O: 'Layout', BBox: [bx, by, bx + bw, by + bh], Placement: 'Inline' },
            children: [figMcid],
          },
          { type: 'objr', annotKey: 'veloval-map-link' },
        ],
      };
      doc.root.children.push({ tag: 'P', children: [linkNode] });

      doc.addTextBlock(
        p2,
        'Les stations en maintenance apparaissent en gris sur la carte en ligne.',
        50, by - 22, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-002',
    pairId: '13-002-b',
    mechanism: 'warning-triangle-link-omits-graphic-meaning',
    page: 1,
    where: 'Page 1 flood-alert warning-triangle graphic link: /Alt and /Contents omit the warning triangle meaning',
    whyFail: 'The warning-triangle river-gauge link only provides the terse text "River levels" and omits the warning graphic’s meaning and link purpose.',
    whyPass: 'The warning-triangle river-gauge link includes alternative text describing both the amber warning-triangle graphic and the live flood-bulletin destination.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Ouse Catchment Board – Autumn Flood Preparedness Card',
        lang: 'en-GB',
        author: 'Ouse Catchment Board',
        subject: 'River gauge alerts and sandbag collection points',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Autumn Flood Preparedness Card', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Residents living near the Lower Ouse floodplain should check river-gauge telemetry during prolonged autumn rainfall and keep emergency contact numbers accessible.',
        54, y, 504, { size: 10, spaceAfter: 12 }
      ).y;

      // Graphic link with amber warning triangle
      const bx = 54, by = y - 54, bw = 270, bh = 48;
      const drawWarnLink = () => {
        p1.drawRect(bx, by, bw, bh, { fill: [0.99, 0.95, 0.86], stroke: [0.8, 0.52, 0.08], lineWidth: 1.2 });
        p1.drawPolygon(
          [[bx + 26, by + 39], [bx + 11, by + 11], [bx + 41, by + 11]],
          { fill: [0.92, 0.64, 0.08], stroke: [0.45, 0.28, 0.04], lineWidth: 1 }
        );
        p1.drawText('!', bx + 24, by + 16, { fontKey: 'F2', size: 14, color: [0.1, 0.1, 0.1] });
        p1.drawText('Live Ouse Flood Bulletins', bx + 54, by + 20, { fontKey: 'F2', size: 11, color: [0.18, 0.14, 0.08] });
      };

      const fullDesc = 'Amber warning triangle alert badge – open live River Ouse flood level bulletins';
      const poorDesc = 'River levels';

      p1.addAnnot({
        key: 'flood-warn-link',
        subtype: 'Link',
        rect: [bx, by, bx + bw, by + bh],
        uri: 'https://ousewatch.example/bulletins',
        contents: isFail ? poorDesc : fullDesc,
        border: [0, 0, 0],
      });

      const figMcid = p1.marked('Figure', drawWarnLink);
      doc.root.children.push({
        tag: 'P',
        children: [
          {
            tag: 'Link',
            alt: isFail ? poorDesc : fullDesc,
            children: [
              {
                tag: 'Figure',
                alt: isFail ? poorDesc : fullDesc,
                attrs: { O: 'Layout', BBox: [bx, by, bx + bw, by + bh], Placement: 'Inline' },
                children: [figMcid],
              },
              { type: 'objr', annotKey: 'flood-warn-link' },
            ],
          },
        ],
      });

      y = by - 22;
      y = doc.addHeading(p1, 'Sandbag Collection Depots', 54, y, 504, { level: 2 }).y;
      doc.addList(p1, [
        'Mill Yard Depot, Bridge Street – open 24 hours when an amber alert is active.',
        'Recreation Ground Car Park – self-service bunker beside the north gate.',
        'Assisted delivery for housebound residents: call 01234 555 019.',
      ], 54, y, 504, { size: 10, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '13-002',
    pairId: null,
    control: true,
    mechanism: 'styled-text-link-with-purely-decorative-background',
    page: 1,
    where: 'Page 1 solid-colour button Link whose background rectangle is a decorative Artifact',
    whyPass: 'The solid tinted rectangle behind the link text carries no graphic meaning of its own, is marked as an Artifact, and the link text and /Contents clearly state the destination.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Stadtbibliothek Neustadt – Digitale Ausleihe',
        lang: 'de-CH',
        author: 'Stadtbibliothek Neustadt',
        subject: 'Zugang zum Online-Katalog',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Digitale Ausleihe der Stadtbibliothek', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Mit einem gültigen Bibliotheksausweis stehen rund 12 000 E-Books, Hörbücher und Tageszeitungen rund um die Uhr zur Verfügung.',
        34, y, 351, { size: 9.4, spaceAfter: 14 }
      ).y;

      const bx = 34, by = y - 30, bw = 185, bh = 28;
      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawRect(bx, by, bw, bh, { fill: [0.16, 0.34, 0.56] });
      });
      p1.addAnnot({
        key: 'catalog-link',
        subtype: 'Link',
        rect: [bx, by, bx + bw, by + bh],
        uri: 'https://bibliothek-neustadt.example/katalog',
        contents: 'Online-Katalog der Stadtbibliothek Neustadt öffnen',
        border: [0, 0, 0],
      });
      const m = p1.marked('Link', () => {
        p1.drawText('Online-Katalog öffnen', bx + 18, by + 10, { fontKey: 'F2', size: 10, color: [1, 1, 1] });
      });
      doc.root.children.push({
        tag: 'P',
        children: [{ tag: 'Link', children: [m, { type: 'objr', annotKey: 'catalog-link' }] }],
      });

      doc.addTextBlock(
        p1,
        'Einführungskurse für E-Reader finden jeden ersten Mittwoch im Monat um 15:00 Uhr im Lesesaal statt.',
        34, by - 22, 351, { size: 9.4 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 13-003: A caption is not tagged with a Caption tag
  // =========================================================================
  {
    condition: '13-003',
    pairId: '13-003-a',
    mechanism: 'figure-caption-tagged-as-p',
    page: 3,
    where: 'Page 3 caption beneath sand-filter Figure ("Abbildung 1: ...") tagged as P instead of Caption',
    whyFail: 'The caption immediately beneath the sand-filter diagram on page 3 is tagged as P instead of Caption.',
    whyPass: 'The caption immediately beneath the sand-filter diagram on page 3 is properly tagged with a Caption tag.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Wasserwerk Nordtal – Technischer Jahresbericht',
        lang: 'de-CH',
        author: 'Wasserwerk Nordtal',
        subject: 'Trinkwasseraufbereitung und Filterbetrieb',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      // 3-page report, defect on page 3!
      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      const p3 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2, p3].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Wasserwerk Nordtal', right: 'Technischer Jahresbericht', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Pumpwerkstrasse 11, Nordtal', right: `Seite ${idx + 1} von 3`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Technischer Jahresbericht Trinkwasser', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Das Wasserwerk Nordtal versorgt vier Gemeinden mit insgesamt 2,4 Millionen Kubikmetern Trinkwasser pro Jahr. Sämtliche 184 bakteriologischen Proben entsprachen den gesetzlichen Anforderungen.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y1 = doc.addHeading(p1, 'Fördermengen nach Fassung', 50, y1, 495, { level: 2 }).y;
      doc.addTable(p1, [
        ['Fassung', 'Typ', 'Jahresmenge', 'Anteil'],
        ['Quellgruppe Ost', 'Hangquelle', '920 000 m³', '38 %'],
        ['Grundwasserbrunnen Au', 'Vertikalbrunnen', '1 140 000 m³', '48 %'],
        ['Notverbund Talmitte', 'Verbundleitung', '340 000 m³', '14 %'],
      ], 50, y1, [165, 130, 115, 85], { size: 9.5, headerRow: true });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Leitungsnetz und Druckzonen', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Im Berichtsjahr wurden 1,6 Kilometer ältere Graugussleitungen durch duktile Gussrohre ersetzt. Die Netzverluste sanken dadurch auf 6,4 %.',
        50, y2, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p2, [
        'Spülung aller Endstränge im Frühjahr und Herbst durchgeführt.',
        'Zwölf Unterflurhydranten in der Gewerbezone revidiert.',
        'Zwei neue Druckreduzierventile im Reservoir Sonnenhang eingebaut.',
      ], 50, y2, 495, { size: 10, numbering: 'Disc' });

      let y3 = 774;
      y3 = doc.addHeading(p3, 'Schnellfilteranlage im Pumpwerk Nord', 50, y3, 495, { level: 2 }).y;
      y3 = doc.addTextBlock(
        p3,
        'Vor der UV-Desinfektion durchläuft das Rohwasser ein zweischichtiges Quarzsand- und Aktivkohlefilterbecken.',
        50, y3, 495, { size: 10, spaceAfter: 12 }
      ).y;

      const fb = y3 - 120;
      doc.addFigure(p3, [50, fb, 450, fb + 112], () => {
        p3.drawRect(50, fb, 400, 112, { fill: [0.97, 0.98, 0.99], stroke: [0.45, 0.52, 0.6] });
        p3.drawRect(64, fb + 74, 372, 26, { fill: [0.78, 0.88, 0.97] });
        p3.drawText('Rohwasser-Überstau', 190, fb + 83, { fontKey: 'F2', size: 9 });
        p3.drawRect(64, fb + 42, 372, 32, { fill: [0.91, 0.85, 0.72] });
        p3.drawText('Quarzsand-Filterschicht (0,8 mm)', 168, fb + 54, { fontKey: 'F1', size: 9 });
        p3.drawRect(64, fb + 12, 372, 30, { fill: [0.76, 0.78, 0.8] });
        p3.drawText('Stützkies und Reinwasser-Drainage', 165, fb + 23, { fontKey: 'F1', size: 9 });
      }, {
        alt: 'Querschnitt des Schnellfilterbeckens mit drei horizontalen Schichten von oben nach unten: Rohwasser-Überstau, Quarzsand-Filterschicht und Stützkies mit Reinwasser-Drainage.',
      });

      // PLANTED DIFFERENCE: Caption vs P
      y3 = doc.addTextBlock(
        p3,
        'Abbildung 1: Schematischer Aufbau des Schnellfilterbeckens im Pumpwerk Nord.',
        50, fb - 16, 495, {
          tag: isFail ? 'P' : 'Caption',
          size: 9,
          color: [0.25, 0.28, 0.34],
          spaceAfter: 14,
        }
      ).y;

      doc.addTextBlock(
        p3,
        'Die Rückspülung der Filterbetten erfolgt automatisch nach jeweils 72 Betriebsstunden mit Reinwasser und Druckluft.',
        50, y3, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-003',
    pairId: '13-003-b',
    mechanism: 'table-caption-tagged-as-p',
    page: 1,
    where: 'Page 1 table caption ("Table 1: Engraved parish maps...") tagged as P instead of Caption',
    whyFail: 'The caption introducing the archival maps table is tagged as P instead of Caption.',
    whyPass: 'The caption introducing the archival maps table is properly tagged as Caption.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Fenland Historical Society – Reference Map Catalogue',
        lang: 'en-GB',
        author: 'Fenland Historical Society',
        subject: 'Engraved parish maps in the reference collection',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Reference Map Collection (1842–1911)', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Original copperplate and lithographed parish surveys may be examined in the reading room on Wednesday and Saturday afternoons. Gloves and weighted snakes are provided at the desk.',
        40, y, 418, { size: 9.6, spaceAfter: 12 }
      ).y;

      // PLANTED DIFFERENCE: Table caption tagged as P in fail vs Caption in pass
      y = doc.addTextBlock(
        p1,
        'Table 1: Engraved parish maps held in the reference cabinet.',
        40, y, 418, {
          tag: isFail ? 'P' : 'Caption',
          fontKey: 'F2',
          size: 9.2,
          color: [0.2, 0.25, 0.34],
          spaceAfter: 6,
        }
      ).y;

      y = doc.addTable(p1, [
        ['Shelfmark', 'Parish', 'Year', 'Scale'],
        ['MAP-014', 'Little Fen', '1842', '1 : 10 560'],
        ['MAP-029', 'Reedham Marsh', '1868', '1 : 2 500'],
        ['MAP-041', 'Alderford North', '1887', '1 : 10 560'],
        ['MAP-053', 'Sedgewick Drainage', '1911', '1 : 5 000'],
      ], 40, y, [88, 150, 68, 112], { size: 9, headerRow: true }).y;

      doc.addTextBlock(
        p1,
        'High-resolution study copies on archival paper can be ordered through the society secretary.',
        40, y - 4, 418, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-003',
    pairId: null,
    control: true,
    mechanism: 'body-paragraph-mentioning-figure-after-real-caption',
    page: 1,
    where: 'Page 1 Figure with proper Caption followed by body P beginning "Comme le montre la figure 1..."',
    whyPass: 'The actual caption is tagged as Caption, while the following explanatory paragraph that mentions "figure 1" is body prose and rightly tagged as P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Jardins familiaux des Saules – Bulletin de printemps',
        lang: 'fr-CH',
        author: 'Comité des jardins des Saules',
        subject: 'Répartition des parcelles et arrosage',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Bulletin de printemps – Jardins des Saules', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'L’ouverture de l’eau d’arrosage aura lieu le samedi 11 avril à 09 h 00. Merci de vérifier la fermeture des robinets individuels avant la mise en pression.',
        50, y, 495, { size: 10, spaceAfter: 12 }
      ).y;

      const fb = y - 92;
      doc.addFigure(p1, [50, fb, 360, fb + 86], () => {
        p1.drawRect(50, fb, 310, 86, { fill: [0.95, 0.98, 0.94], stroke: [0.4, 0.56, 0.38] });
        p1.drawRect(68, fb + 18, 120, 50, { fill: [0.84, 0.92, 0.82], stroke: [0.35, 0.52, 0.32] });
        p1.drawText('Secteur Nord (1–16)', 82, fb + 40, { fontKey: 'F1', size: 9 });
        p1.drawRect(212, fb + 18, 130, 50, { fill: [0.86, 0.91, 0.96], stroke: [0.35, 0.48, 0.62] });
        p1.drawText('Citerne & compost', 234, fb + 40, { fontKey: 'F1', size: 9 });
      }, {
        alt: 'Plan simplifié montrant le Secteur Nord (parcelles 1 à 16) à gauche et la citerne avec le compost collectif à droite.',
      });

      y = doc.addTextBlock(
        p1,
        'Figure 1 : Emplacement du secteur nord et de la citerne collective.',
        50, fb - 16, 495, { tag: 'Caption', size: 9, color: [0.28, 0.3, 0.34], spaceAfter: 10 }
      ).y;

      // Body prose that mentions Figure 1 — NOT a caption!
      doc.addTextBlock(
        p1,
        'Comme le montre la figure 1, la citerne d’eau de pluie alimente en priorité les parcelles 1 à 16. Les arrosoirs communs doivent être reposés sous l’abri après usage.',
        50, y, 495, { tag: 'P', size: 10 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 13-005: ActualText used for a Figure for which alternative text is more appropriate
  // =========================================================================
  {
    condition: '13-005',
    pairId: '13-005-a',
    mechanism: 'elevation-profile-figure-uses-actualtext-instead-of-alt',
    page: 2,
    where: 'Page 2 trail elevation-profile Figure carries /ActualText instead of /Alt',
    whyFail: 'The trail elevation profile diagram on page 2 uses /ActualText instead of /Alt, even though it is a graphical diagram rather than stylized text.',
    whyPass: 'The trail elevation profile diagram on page 2 uses /Alt to describe the graphical elevation curve.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Parco Naturale Alta Valle – Sentiero didattico del crinale',
        lang: 'it-CH',
        author: 'Ente Parco Alta Valle',
        subject: 'Guida al sentiero panoramico e profilo altimetrico',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Parco Naturale Alta Valle', right: 'Sentiero del crinale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Centro visite Pianoro', right: 'Pagina 1 di 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Sentiero didattico del crinale', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'L’itinerario ad anello collega il Centro visite Pianoro alla bocchetta delle Marmotte attraverso boschi di larice e praterie alpine. Tempo medio di percorrenza: tre ore e trenta minuti.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Lunghezza complessiva: 9,4 chilometri su sentiero segnalato.',
        'Fontane di acqua potabile al chilometro 2,1 e al rifugio intermedio.',
        'Osservazione faunistica consigliata al mattino presto con binocolo.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' });

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Parco Naturale Alta Valle', right: 'Sentiero del crinale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Centro visite Pianoro', right: 'Pagina 2 di 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Profilo altimetrico del percorso', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Il tratto più ripido si concentra tra il chilometro 3 e il passo centrale a 1 850 metri.',
        50, py, 495, { size: 10, spaceAfter: 12 }
      ).y;

      const fb = py - 125;
      const desc = 'Profilo altimetrico del sentiero: partenza da Pianoro a 1 200 m, salita fino alla Bocchetta a 1 850 m al chilometro 5, discesa graduale fino a 1 400 m.';
      doc.addFigure(p2, [50, fb, 470, fb + 118], () => {
        p2.drawRect(50, fb, 420, 118, { fill: [0.97, 0.98, 0.96], stroke: [0.55, 0.62, 0.52] });
        p2.drawPolygon(
          [[70, fb + 22], [70, fb + 42], [260, fb + 98], [440, fb + 58], [440, fb + 22]],
          { fill: [0.8, 0.89, 0.78], stroke: [0.22, 0.48, 0.25], lineWidth: 1.4 }
        );
        p2.drawText('1 200 m', 62, fb + 9, { fontKey: 'F1', size: 8.5 });
        p2.drawText('1 850 m (km 5)', 232, fb + 102, { fontKey: 'F2', size: 8.5 });
        p2.drawText('1 400 m', 415, fb + 9, { fontKey: 'F1', size: 8.5 });
      }, {
        alt: isFail ? undefined : desc,
        actualText: isFail ? desc : undefined,
      });

      doc.addTextBlock(
        p2,
        'In caso di temporale evitare la cresta esposta tra il chilometro 4 e il chilometro 6.',
        50, fb - 18, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-005',
    pairId: '13-005-b',
    mechanism: 'compost-layer-illustration-uses-actualtext-instead-of-alt',
    page: 1,
    where: 'Page 1 three-layer compost bin Figure carries /ActualText instead of /Alt',
    whyFail: 'The vector illustration of compost layers uses /ActualText rather than /Alt, which is inappropriate for a non-text diagram.',
    whyPass: 'The vector illustration of compost layers uses /Alt to describe the visual diagram.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Commune de Clairbois – Guide du compostage domestique',
        lang: 'fr-CH',
        author: 'Service de l’environnement, Clairbois',
        subject: 'Montage et remplissage du bac à compost',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Réussir son compost domestique', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Un bon équilibre entre matières humides riches en azote et matières sèches riches en carbone évite les odeurs et accélère la décomposition en humus.',
        34, y, 351, { size: 9.2, spaceAfter: 12 }
      ).y;

      const fb = y - 114;
      const desc = 'Coupe d’un bac à compost en trois couches : branchages grossiers au fond pour l’aération, épluchures de cuisine au milieu, feuilles mortes et broyat sec sur le dessus.';
      doc.addFigure(p1, [60, fb, 355, fb + 108], () => {
        p1.drawRect(60, fb, 295, 108, { stroke: [0.35, 0.3, 0.24], lineWidth: 1.2 });
        p1.drawRect(64, fb + 74, 287, 30, { fill: [0.89, 0.83, 0.68] });
        p1.drawText('Feuilles mortes et broyat sec', 140, fb + 85, { fontKey: 'F1', size: 8.8 });
        p1.drawRect(64, fb + 40, 287, 34, { fill: [0.78, 0.88, 0.72] });
        p1.drawText('Épluchures et déchets verts', 142, fb + 53, { fontKey: 'F1', size: 8.8 });
        p1.drawRect(64, fb + 4, 287, 36, { fill: [0.74, 0.66, 0.56] });
        p1.drawText('Branchages d’aération (base)', 140, fb + 18, { fontKey: 'F1', size: 8.8 });
      }, {
        alt: isFail ? undefined : desc,
        actualText: isFail ? desc : undefined,
      });

      y = fb - 16;
      y = doc.addHeading(p1, 'À ne pas déposer dans le bac', 34, y, 351, { level: 2, size: 11.5 }).y;
      doc.addList(p1, [
        'Restes de viande, poisson ou produits laitiers.',
        'Plantes malades et graines de mauvaises herbes montées.',
        'Bois traité, cendres de charbon et plastiques.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '13-005',
    pairId: null,
    control: true,
    mechanism: 'stylized-vector-monogram-rightly-uses-actualtext',
    page: 1,
    where: 'Page 1 stylized vector cinema monogram ("REX") tagged as Figure with /ActualText (REX)',
    whyPass: 'The stylized vector wordmark "REX" is intended to be read as text, so using /ActualText on the Figure is the appropriate PDF/UA-1 technique.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'REX Heritage Cinema – Spring Film Season',
        lang: 'en-GB',
        author: 'REX Heritage Cinema Trust',
        subject: 'Classic 35mm screenings and lecture nights',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 748;
      // Vector monogram "REX" drawn with lines (consumed primarily as text -> ActualText!)
      doc.addFigure(p1, [54, y - 34, 158, y + 6], () => {
        p1.drawRect(54, y - 34, 104, 40, { fill: [0.14, 0.14, 0.18] });
        // R
        p1.drawLine(68, y - 26, 68, y - 2, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(68, y - 2, 82, y - 2, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(82, y - 2, 82, y - 13, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(68, y - 13, 82, y - 13, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(75, y - 13, 84, y - 26, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        // E
        p1.drawLine(96, y - 26, 96, y - 2, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(96, y - 2, 112, y - 2, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(96, y - 14, 109, y - 14, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(96, y - 26, 112, y - 26, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        // X
        p1.drawLine(124, y - 2, 142, y - 26, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
        p1.drawLine(142, y - 2, 124, y - 26, { stroke: [0.95, 0.82, 0.36], lineWidth: 2.6 });
      }, { actualText: 'REX' });

      y = doc.addHeading(p1, 'Heritage Cinema – Spring 35mm Season', 174, y - 6, 384, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Every Sunday evening from April to June, the REX auditorium screens restored archival 35mm prints introduced by film historians.',
        54, y - 20, 504, { size: 10, spaceAfter: 12 }
      ).y;

      doc.addTable(p1, [
        ['Date', 'Title', 'Director', 'Runtime'],
        ['Sun, 12 Apr', 'The Harbour Bell (1954)', 'A. Henderson', '94 min'],
        ['Sun, 19 Apr', 'Winter Crossing (1961)', 'M. Lindqvist', '108 min'],
        ['Sun, 26 Apr', 'Night Train to Parma (1958)', 'G. Bellini', '99 min'],
      ], 54, y, [88, 186, 130, 100], { size: 9.5, headerRow: true });

      return doc.build();
    },
  },
];
