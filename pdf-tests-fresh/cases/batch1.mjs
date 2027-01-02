import { DocumentBuilder, PAGE_SIZES } from '../lib/layout.mjs';

/**
 * Conditions 01-001, 01-002, 01-006 (Milestone 1).
 * All people, places, institutions, and notices are invented.
 */
export const casesM1 = [
  // =========================================================================
  // 01-001: Artifact is tagged as real content
  // =========================================================================
  {
    condition: '01-001',
    pairId: '01-001-a',
    mechanism: 'decorative-corner-crop-marks-tagged-as-figure',
    page: 2,
    where: 'Page 2 four-corner decorative printer registration/crop marks (StructElem Figure between H2 and P)',
    whyFail: 'The purely decorative printer crop and corner registration marks on page 2 are tagged as a Figure element instead of being marked as a Background Artifact.',
    whyPass: 'The purely decorative printer crop and corner registration marks on page 2 are marked as a Background Artifact so assistive technology ignores them.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Kammerorchester Talbach – Probenplan Herbstzyklus',
        lang: 'de-CH',
        author: 'Orchesterbüro Talbach',
        subject: 'Probenzeiten und Besetzung für den Herbstzyklus',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      // Page 1: Two-column orchestra rehearsal programme (A4)
      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Kammerorchester Talbach', right: 'Herbstzyklus', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Kulturhaus am Bach, Talbach', right: 'Seite 1 von 2', y: 28, subtype: 'Footer' });

      let y = 776;
      y = doc.addHeading(p1, 'Probenplan Herbstzyklus', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Dieser Probenplan gilt für alle Streicherinnen, Bläser und das Schlagwerk des Kammerorchesters Talbach. Bitte erscheinen Sie jeweils fünfzehn Minuten vor Probenbeginn zum Einspielen im Kleinen Saal.',
        50, y, 495, { size: 10, spaceAfter: 12 }
      ).y;

      // Two columns on page 1
      const colW = 235;
      const col1X = 50;
      const col2X = 310;
      let y1 = y;
      let y2 = y;

      y1 = doc.addHeading(p1, 'Allgemeine Hinweise', col1X, y1, colW, { level: 2 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Notenmaterial liegt ab dem 4. Oktober im Schrank neben der Bühne bereit. Änderungen bei den Registerproben werden jeweils am Dienstagmittag im Aushang bekannt gegeben.',
        col1X, y1, colW, { size: 9.5 }
      ).y;
      y1 = doc.addList(p1, [
        'Stimmton a = 442 Hz, Angabe durch die erste Oboe.',
        'Bleistift für Strichbezeichnungen bitte selbst mitbringen.',
        'Abmeldungen bis spätestens 48 Stunden vor der Probe an das Orchesterbüro.',
        'Getränke mit Schraubverschluss sind im Saal erlaubt.',
      ], col1X, y1, colW, { size: 9.5, numbering: 'Disc' }).y;

      y1 = doc.addHeading(p1, 'Werkfolge des Konzerts', col1X, y1 - 4, colW, { level: 2 }).y;
      y1 = doc.addList(p1, [
        'Clara Lindner: Ouvertüre in d-Moll, op. 14',
        'Lukas Breitenstein: Konzert für Klarinette und Streicher',
        'Hanna Vetter: Sinfonietta für Kammerorchester',
      ], col1X, y1, colW, { size: 9.5, numbering: 'Decimal' }).y;

      y2 = doc.addHeading(p1, 'Ansprechpersonen', col2X, y2, colW, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p1,
        'Künstlerische Leitung: Mirjam Koster. Orchesterwart: Reto Haldimann. Für Fragen zu Leihinstrumenten wenden Sie sich bitte direkt an die Hausverwaltung im ersten Obergeschoss.',
        col2X, y2, colW, { size: 9.5 }
      ).y;
      y2 = doc.addHeading(p1, 'Kleiderordnung Generalprobe', col2X, y2 - 4, colW, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p1,
        'Zur Generalprobe ist keine Konzertkleidung nötig. Für das Abschlusskonzert am 18. November gilt dunkle Kleidung ohne glänzende Accessoires. Die Garderoben öffnen um 18:15 Uhr.',
        col2X, y2, colW, { size: 9.5 }
      ).y;

      // Simple stage seating diagram (valid Figure)
      const figBBox = [col2X, y2 - 125, col2X + colW, y2 - 10];
      doc.addFigure(p1, figBBox, () => {
        p1.drawRect(col2X, y2 - 125, colW, 115, { fill: [0.96, 0.97, 0.99], stroke: [0.65, 0.7, 0.78] });
        p1.drawRect(col2X + 85, y2 - 115, 65, 22, { fill: [0.22, 0.34, 0.52] });
        p1.drawText('Dirigent', col2X + 99, y2 - 108, { fontKey: 'F2', size: 8.5, color: [1, 1, 1] });
        p1.drawRect(col2X + 16, y2 - 80, 90, 26, { fill: [0.85, 0.9, 0.96], stroke: [0.4, 0.5, 0.65] });
        p1.drawText('Violinen I & II', col2X + 30, y2 - 70, { fontKey: 'F1', size: 8.5 });
        p1.drawRect(col2X + 128, y2 - 80, 90, 26, { fill: [0.85, 0.9, 0.96], stroke: [0.4, 0.5, 0.65] });
        p1.drawText('Bratschen & Celli', col2X + 136, y2 - 70, { fontKey: 'F1', size: 8.5 });
        p1.drawRect(col2X + 45, y2 - 42, 145, 24, { fill: [0.92, 0.89, 0.82], stroke: [0.55, 0.48, 0.38] });
        p1.drawText('Holzbläser und Schlagwerk', col2X + 60, y2 - 33, { fontKey: 'F1', size: 8.5 });
      }, {
        alt: 'Schematische Bühnenaufstellung: Vorne mittig das Dirigentenpult, links Violinen I und II, rechts Bratschen und Celli, dahinter Holzbläser und Schlagwerk.',
      });

      // Page 2: Rehearsal timetable with faint background watermark
      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Kammerorchester Talbach', right: 'Herbstzyklus', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Kulturhaus am Bach, Talbach', right: 'Seite 2 von 2', y: 28, subtype: 'Footer' });

      let py = 776;
      py = doc.addHeading(p2, 'Termine nach Probenwochen', 50, py, 495, { level: 2 }).y;

      // PLANTED DIFFERENCE: Purely decorative corner crop/registration marks on page 2
      const drawCropMarks = () => {
        const c = [0.62, 0.65, 0.7];
        // Top-left corner marks
        p2.drawLine(24, 800, 38, 800, { stroke: c, lineWidth: 0.6 });
        p2.drawLine(42, 804, 42, 818, { stroke: c, lineWidth: 0.6 });
        // Top-right corner marks
        p2.drawLine(557, 800, 571, 800, { stroke: c, lineWidth: 0.6 });
        p2.drawLine(553, 804, 553, 818, { stroke: c, lineWidth: 0.6 });
        // Bottom-left corner marks
        p2.drawLine(24, 42, 38, 42, { stroke: c, lineWidth: 0.6 });
        p2.drawLine(42, 24, 42, 38, { stroke: c, lineWidth: 0.6 });
        // Bottom-right corner marks
        p2.drawLine(557, 42, 571, 42, { stroke: c, lineWidth: 0.6 });
        p2.drawLine(553, 24, 553, 38, { stroke: c, lineWidth: 0.6 });
      };
      if (isFail) {
        doc.addFigure(p2, [24, 24, 571, 818], drawCropMarks, {
          alt: 'Dekorative Schnittmarken in den vier Seitenecken',
        });
      } else {
        p2.artifact({ Type: 'Background' }, drawCropMarks);
      }

      py = doc.addTextBlock(
        p2,
        'Alle Abendproben dauern von 19:30 bis 21:45 Uhr mit einer fünfzehnminütigen Pause um 20:30 Uhr.',
        50, py, 495, { size: 10, spaceAfter: 10 }
      ).y;

      py = doc.addTable(p2, [
        ['Datum', 'Zeit', 'Besetzung', 'Saal'],
        ['Do, 15. Okt.', '19:30–21:45', 'Tutti (Ouvertüre)', 'Grosser Saal'],
        ['Do, 22. Okt.', '19:30–21:45', 'Streicher separat', 'Kleiner Saal'],
        ['Sa, 24. Okt.', '10:00–13:00', 'Bläser & Schlagwerk', 'Proberaum B'],
        ['Do, 29. Okt.', '19:30–21:45', 'Tutti (Klarinettenkonzert)', 'Grosser Saal'],
        ['Do, 05. Nov.', '19:30–21:45', 'Tutti (Sinfonietta)', 'Grosser Saal'],
        ['Do, 12. Nov.', '19:30–22:00', 'Hauptprobe mit Solist', 'Grosser Saal'],
        ['Sa, 14. Nov.', '14:00–17:30', 'Generalprobe', 'Grosser Saal'],
      ], 50, py, [95, 95, 195, 110], { size: 9.5, headerRow: true }).y;

      doc.addTextBlock(
        p2,
        'Nach der Generalprobe am Samstag steht im Foyer ein kleiner Imbiss bereit. Der Kartenverkauf für das Konzert läuft über die Buchhandlung am Marktplatz.',
        50, py - 6, 495, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '01-001',
    pairId: '01-001-b',
    mechanism: 'dot-leaders-tagged-as-content',
    page: 1,
    where: 'Page 1 menu price lines: dot-leaders ("........") between dish names and prices',
    whyFail: 'Visual dot-leaders connecting menu dishes to prices are tagged as real Span content instead of being marked as Layout Artifacts.',
    whyPass: 'Visual dot-leaders connecting menu dishes to prices are marked as Layout Artifacts while dish names and prices remain tagged content.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Auberge du Pont-Vieux – Carte de printemps',
        lang: 'fr-CH',
        author: 'Auberge du Pont-Vieux, Verneuil',
        subject: 'Menu saisonnier et tarifs',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      // Decorative top border bar (always artifact)
      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawRect(34, 556, 351.53, 5, { fill: [0.46, 0.24, 0.16] });
        p1.drawRect(34, 34, 351.53, 2, { fill: [0.46, 0.24, 0.16] });
      });

      let y = 532;
      y = doc.addHeading(p1, 'Auberge du Pont-Vieux', 36, y, 347, { level: 1, size: 16, color: [0.35, 0.16, 0.1] }).y;
      y = doc.addTextBlock(
        p1,
        'Cuisine de saison élaborée avec les producteurs de la vallée de Verneuil. Service de midi de 11 h 45 à 14 h 00, du mercredi au dimanche.',
        36, y, 347, { size: 9, spaceAfter: 10 }
      ).y;

      const drawMenuSection = (heading, items) => {
        y = doc.addHeading(p1, heading, 36, y, 347, { level: 2, size: 11.5, color: [0.46, 0.24, 0.16], spaceAfter: 6 }).y;
        const leftX = 36;
        const rightEdge = 383;
        const size = 9.5;
        const font = fonts.F1;

        for (const [dish, price, desc] of items) {
          const dishW = font.measureWidth(dish, size);
          const priceW = font.measureWidth(price, size);
          const dotStart = leftX + dishW + 6;
          const dotEnd = rightEdge - priceW - 6;
          const dotUnit = font.measureWidth('.', size);
          const dotCount = Math.max(3, Math.floor((dotEnd - dotStart) / dotUnit));
          const dots = '.'.repeat(dotCount);

          // PLANTED DIFFERENCE: dot-leaders tagged as Span in fail, Artifact in pass
          const dishMcid = p1.marked('Span', () => {
            p1.drawText(dish, leftX, y, { fontKey: 'F1', size });
          });
          let dotNode = null;
          if (isFail) {
            const dotMcid = p1.marked('Span', () => {
              p1.drawText(dots, dotStart, y, { fontKey: 'F1', size, color: [0.55, 0.55, 0.55] });
            });
            dotNode = { tag: 'Span', children: [dotMcid] };
          } else {
            p1.artifact({ Type: 'Layout' }, () => {
              p1.drawText(dots, dotStart, y, { fontKey: 'F1', size, color: [0.55, 0.55, 0.55] });
            });
          }
          const priceMcid = p1.marked('Span', () => {
            p1.drawText(price, rightEdge - priceW, y, { fontKey: 'F1', size });
          });

          const children = [{ tag: 'Span', children: [dishMcid] }];
          if (dotNode) children.push(dotNode);
          children.push({ tag: 'Span', children: [priceMcid] });
          doc.root.children.push({ tag: 'P', children });

          y -= 13;
          if (desc) {
            y = doc.addTextBlock(p1, desc, leftX + 6, y, 330, {
              size: 8.2,
              color: [0.35, 0.35, 0.38],
              spaceAfter: 5,
            }).y;
          }
        }
        y -= 4;
      };

      drawMenuSection('Entrées', [
        ['Velouté d’asperges vertes', '11.50 CHF', 'Croûtons dorés au beurre de ferme et ciboulette fraîche.'],
        ['Salade de lentilles du plateau', '12.00 CHF', 'Échalotes confites, noix grillées et vinaigrette au cidre.'],
        ['Terrine campagnarde maison', '14.50 CHF', 'Pickles de légumes croquants et pain au levain.'],
      ]);

      drawMenuSection('Plats principaux', [
        ['Truite de rivière poêlée', '27.00 CHF', 'Pommes vapeur aux herbes et sauce au citron doux.'],
        ['Ragoût d’agneau aux olives', '29.50 CHF', 'Polenta crémeuse au fromage affiné de la région.'],
        ['Tarte fine aux poireaux', '22.00 CHF', 'Pâte feuilletée pur beurre et jeunes pousses d’épinards.'],
      ]);

      drawMenuSection('Desserts', [
        ['Tartelette à la rhubarbe', '8.50 CHF', null],
        ['Crème brûlée à la verveine', '9.00 CHF', null],
      ]);

      doc.addTextBlock(
        p1,
        'Tous les prix s’entendent TVA comprise. Merci d’informer le personnel en cas d’allergie alimentaire.',
        36, Math.max(y - 2, 54), 347, { size: 8.2, color: [0.3, 0.3, 0.3] }
      );

      return doc.build();
    },
  },

  {
    condition: '01-001',
    pairId: null,
    control: true,
    mechanism: 'bottom-margin-order-reference-is-real-content',
    page: 1,
    where: 'Page 1 bottom-margin catalogue reference "Catalogue code K-419 – quote this code when ordering prints"',
    whyPass: 'Although positioned near the bottom edge like a footer, the catalogue reference code is real content needed by visitors and is rightly tagged as P while decorative bars are Artifacts.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Northbridge Civic Gallery – Spring Printmaking Exhibition',
        lang: 'en-GB',
        author: 'Northbridge Civic Gallery',
        subject: 'Exhibition leaflet and print ordering guide',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.LEAFLET);
      // Decorative colour banner (properly artifacted)
      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawRect(0, 646, 420, 34, { fill: [0.12, 0.24, 0.34] });
        p1.drawLine(36, 70, 384, 70, { stroke: [0.75, 0.78, 0.82], lineWidth: 0.6 });
      });

      let y = 618;
      y = doc.addHeading(p1, 'Woodcut & Linocut: Four Coastal Workshops', 36, y, 348, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Open Tuesday to Sunday, 10:00 to 17:30, in Galleries 2 and 3. Admission to the printmaking rooms is free of charge for all visitors.',
        36, y, 348, { size: 9.5, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Featured Print Series', 36, y, 348, { level: 2, size: 12 }).y;
      y = doc.addList(p1, [
        'Tide Marks (1978–1984): twelve two-colour linocuts by Eleanor Finch.',
        'Harbour Cranes: large-format cedar woodblocks by Martin Osei.',
        'Salt Marshes at Dusk: reduction prints by Claire Bramwell.',
        'Net Loft Studies: monochrome drypoint proofs by Tomas Lindholm.',
      ], 36, y, 348, { size: 9.5, numbering: 'Disc' }).y;

      y = doc.addHeading(p1, 'Gallery Talks and Demonstrations', 36, y - 2, 348, { level: 2, size: 12 }).y;
      y = doc.addTable(p1, [
        ['Day', 'Time', 'Session'],
        ['Sat, 11 Apr', '11:00', 'Carving Japanese ply with hand gouges'],
        ['Wed, 15 Apr', '14:30', 'Curator tour: ink density and paper grain'],
        ['Sat, 18 Apr', '11:00', 'Family drop-in: relief printing on cotton rag'],
      ], 36, y, [78, 52, 218], { size: 9, headerRow: true }).y;

      y = doc.addTextBlock(
        p1,
        'Limited-edition exhibition posters and study postcards are held at the ground-floor bookshop. Magnifying loupes and large-print wall labels may be borrowed at the reception desk.',
        36, y - 4, 348, { size: 9.5 }
      ).y;

      // Suspicious-looking bottom-margin line that IS real content (not a page number/footer)
      doc.addTextBlock(
        p1,
        'Catalogue code K-419 – quote this code when ordering archive prints by post.',
        36, 52, 348, { size: 8.5, color: [0.22, 0.25, 0.3] }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 01-002: Real content is marked as artifact
  // =========================================================================
  {
    condition: '01-002',
    pairId: '01-002-a',
    mechanism: 'callout-box-deadline-artifacted',
    page: 2,
    where: 'Page 2 shaded callout box: summer loan extension deadline sentence marked as /Artifact',
    whyFail: 'The binding summer loan extension deadline inside the shaded notice box on page 2 is real content, but it is marked as an Artifact.',
    whyPass: 'Only the shaded rectangle of the notice box on page 2 is marked as an Artifact, while the summer loan extension deadline text is tagged as P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Biblioteca Civica di Castelverde – Rapporto annuale dei prestiti',
        lang: 'it-CH',
        author: 'Biblioteca Civica di Castelverde',
        subject: 'Statistiche di prestito e calendario estivo',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      // Page 1
      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Biblioteca Civica di Castelverde', right: 'Rapporto annuale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Via delle Scuole 9, Castelverde', right: 'Pagina 1 di 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Rapporto annuale sui prestiti e servizi', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Nel corso dell’ultimo esercizio la Biblioteca Civica di Castelverde ha registrato una crescita costante delle iscrizioni familiari e delle richieste di prestito interbibliotecario. Il presente documento riassume i dati principali e le modalità operative per il periodo estivo.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Riepilogo dei prestiti per sezione', 50, y, 495, { level: 2 }).y;
      y = doc.addTable(p1, [
        ['Sezione', 'Volumi prestati', 'Variazione', 'Durata standard'],
        ['Narrativa adulti', '14 820', '+4,2 %', '28 giorni'],
        ['Letteratura ragazzi', '11 340', '+7,8 %', '28 giorni'],
        ['Saggistica e storia locale', '6 190', '+1,5 %', '28 giorni'],
        ['Riviste e periodici', '3 410', '-2,1 %', '14 giorni'],
        ['Audiolibri e CD', '2 080', '+3,0 %', '14 giorni'],
      ], 50, y, [175, 105, 95, 120], { size: 9.5, headerRow: true }).y;

      y = doc.addHeading(p1, 'Nuove acquisizioni e laboratori', 50, y - 4, 495, { level: 2 }).y;
      doc.addList(p1, [
        'Ampliazione dello scaffale in caratteri grandi con 180 nuovi titoli.',
        'Sei incontri pomeridiani di lettura ad alta voce per le scuole primarie.',
        'Rinnovo delle postazioni di consultazione del catalogo nella sala nord.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' });

      // Page 2
      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Biblioteca Civica di Castelverde', right: 'Rapporto annuale', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Via delle Scuole 9, Castelverde', right: 'Pagina 2 di 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Modalità del prestito estivo', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Durante i mesi di luglio e agosto gli utenti iscritti possono richiedere fino a dieci volumi contemporaneamente con una durata estesa a sei settimane. I documenti riservati da altri lettori non rientrano nel prestito estivo.',
        50, py, 495, { size: 10, spaceAfter: 12 }
      ).y;

      // Shaded callout box background (always artifact)
      const boxTop = py;
      const boxH = 74;
      p2.artifact({ Type: 'Layout' }, () => {
        p2.drawRect(50, boxTop - boxH, 495, boxH, { fill: [0.94, 0.96, 0.99], stroke: [0.3, 0.45, 0.65], lineWidth: 1 });
      });

      let by = boxTop - 18;
      by = doc.addHeading(p2, 'Scadenza importante per le proroghe estive', 64, by, 467, { level: 3, size: 10.5, spaceAfter: 4 }).y;

      // PLANTED DIFFERENCE: binding deadline sentence marked as Artifact in fail, P in pass
      doc.addTextBlock(
        p2,
        'Le richieste di proroga estiva devono pervenire allo sportello o via posta entro il 14 giugno; dopo tale data si applica la tariffa di ritardo ordinaria di 0.50 CHF al giorno.',
        64, by, 467, {
          size: 9.8,
          asArtifact: isFail,
          artifactProps: isFail ? { Type: 'Layout' } : null,
        }
      );

      py = boxTop - boxH - 18;
      py = doc.addHeading(p2, 'Orari di apertura estivi', 50, py, 495, { level: 2 }).y;
      doc.addTextBlock(
        p2,
        'Dal 6 luglio al 22 agosto la biblioteca osserva l’orario continuato del mattino dal martedì al sabato, dalle 09:00 alle 13:30. Il cassetto di restituzione esterno rimane accessibile ogni giorno.',
        50, py, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '01-002',
    pairId: '01-002-b',
    mechanism: 'payment-reference-block-artifacted',
    page: 1,
    where: 'Page 1 top-right reference block: Account code and payment IBAN marked as /Artifact',
    whyFail: 'The allotment renewal payment reference and IBAN in the top-right letter block are essential real content, but they are marked as an Artifact.',
    whyPass: 'The allotment renewal payment reference and IBAN in the top-right letter block are properly tagged as P content.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Meadowbrook Parish Council – Allotment Plot Renewal Notice',
        lang: 'en-GB',
        author: 'Meadowbrook Parish Council',
        subject: 'Annual allotment tenancy renewal',
        fonts,
        options: { objectStreams: true, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      // Decorative divider line (artifact)
      p1.artifact({ Type: 'Layout' }, () => {
        p1.drawLine(54, 718, 558, 718, { stroke: [0.22, 0.36, 0.28], lineWidth: 1.5 });
      });

      // Top-left sender
      doc.addHeading(p1, 'Meadowbrook Parish Council', 54, 748, 280, { level: 1, size: 15, color: [0.16, 0.3, 0.22] });
      doc.addTextBlock(p1, 'Clerk’s Office, 14 Orchard Lane, Meadowbrook MB4 2LP', 54, 728, 290, { size: 8.8, color: [0.35, 0.35, 0.35] });

      // PLANTED DIFFERENCE: Top-right payment reference block artifacted in fail, tagged P in pass
      doc.addTextBlock(
        p1,
        'Plot Ref: MB-PLOT-047\nPayment IBAN: GB00MDBC00001234567890\nDue Date: 31 March 2027',
        345, 750, 213, {
          size: 8.8,
          align: 'right',
          color: [0.12, 0.12, 0.12],
          asArtifact: isFail,
          artifactProps: isFail ? { Type: 'Pagination', Subtype: 'Header' } : null,
        }
      );

      let y = 690;
      y = doc.addTextBlock(p1, 'Ms Hannah Gallagher\n29 Millfield Terrace\nMeadowbrook MB4 1QT', 54, y, 260, { size: 10, spaceAfter: 14 }).y;
      y = doc.addHeading(p1, 'Annual Allotment Tenancy Renewal – Plot 47', 54, y, 504, { level: 2, size: 12.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Dear Ms Gallagher,\nYour annual tenancy for Plot 47 at the East Meadow allotment site is due for renewal for the coming growing season. Please quote the Plot Reference and IBAN shown at the top right when making your bank transfer.',
        54, y, 504, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addTable(p1, [
        ['Charge item', 'Basis', 'Amount'],
        ['Full-size plot rent (250 sq m)', 'Annual parish scale', '48.00 GBP'],
        ['Shared standpipe water levy', 'Flat seasonal contribution', '12.00 GBP'],
        ['Total payable', 'Single transfer', '60.00 GBP'],
      ], 54, y, [220, 174, 110], { size: 9.5, headerRow: true }).y;

      y = doc.addHeading(p1, 'Site Rules Reminder', 54, y - 4, 504, { level: 2, size: 11.5 }).y;
      y = doc.addList(p1, [
        'Keep the boundary footpath clear of compost bins and canes.',
        'Bonfires are permitted only on the first Saturday of November and March.',
        'Lock the main vehicle gate after every visit, even during daylight hours.',
      ], 54, y, 504, { size: 9.8, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p1,
        'If you no longer wish to cultivate Plot 47, please notify the Clerk’s Office in writing before the due date so the plot can be offered to the waiting list.\n\nYours sincerely,\nDavid Aldridge, Parish Clerk',
        54, y - 4, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '01-002',
    pairId: null,
    control: true,
    mechanism: 'substantial-legitimate-artifact-text',
    page: 1,
    where: 'Pages 1–2 running headers, running footers, and faint decorative margin watermark',
    whyPass: 'All text inside Artifact containers consists strictly of repeated pagination headers, footers, and a decorative background stamp, while every piece of visitor information is tagged.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Botanischer Garten Oberhof – Besucherführer',
        lang: 'de-CH',
        author: 'Stiftung Botanischer Garten Oberhof',
        subject: 'Rundgang durch das Freiland und die Gewächshäuser',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const pages = [doc.addPage(PAGE_SIZES.B5), doc.addPage(PAGE_SIZES.B5)];
      pages.forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Botanischer Garten Oberhof', right: 'Besucherführer', y: 682, marginX: 40, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Eintritt frei – Spenden willkommen', right: `Seite ${idx + 1} von 2`, y: 24, marginX: 40, subtype: 'Footer' });
        pg.artifact({ Type: 'Background' }, () => {
          pg.drawText('OBERHOF', 155, 340, { fontKey: 'F2', size: 38, color: [0.94, 0.95, 0.94] });
        });
      });

      let y = 646;
      y = doc.addHeading(pages[0], 'Rundgang durch den Botanischen Garten', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        pages[0],
        'Auf vier Hektaren gedeihen über dreitausend Pflanzenarten aus alpinen, mediterranen und gemässigten Zonen. Der Hauptweg ist durchgehend befestigt und für Rollstühle sowie Kinderwagen geeignet.',
        40, y, 418, { size: 9.8, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(pages[0], 'Stationen im Freiland', 40, y, 418, { level: 2, size: 12 }).y;
      y = doc.addList(pages[0], [
        'Alpinum: Kalk- und Silikatfelsen mit Enzian, Steinbrech und Edelweiss.',
        'Arzneipflanzenbeet: Heilkräuter geordnet nach historischen Anwendungsgebieten.',
        'Teichanlage: Seerosen, Rohrkolben und geschützte Amphibienlebensräume.',
        'Streuobstwiese: Alte Hochstamm-Apfelsorten aus dem Mittelland.',
      ], 40, y, 418, { size: 9.5, numbering: 'Decimal' }).y;

      doc.addTextBlock(
        pages[0],
        'Bitte bleiben Sie auf den gekennzeichneten Wegen und pflücken Sie keine Blüten oder Samen. Hunde sind an der kurzen Leine im Freiland erlaubt, in den Gewächshäusern jedoch nicht.',
        40, y - 4, 418, { size: 9.5 }
      );

      let y2 = 646;
      y2 = doc.addHeading(pages[1], 'Gewächshäuser und Führungen', 40, y2, 418, { level: 2, size: 12.5 }).y;
      y2 = doc.addTable(pages[1], [
        ['Haus', 'Klima', 'Öffnungszeit'],
        ['Tropenhaus', '24 °C, 80 % Luftfeuchte', '09:30–17:00'],
        ['Sukkulentenhaus', '18 °C, trocken', '09:30–17:00'],
        ['Farnpavillon', '16 °C, schattig', '10:00–16:30'],
      ], 40, y2, [130, 178, 110], { size: 9.2, headerRow: true }).y;
      doc.addTextBlock(
        pages[1],
        'Öffentliche Sonntagsführungen starten jeweils um 11:00 Uhr beim Haupteingang am Rosenbrunnen. Eine Anmeldung ist für Einzelpersonen nicht erforderlich.',
        40, y2 - 6, 418, { size: 9.8 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 01-006: The structure type and attributes of a structure element are not
  //         semantically appropriate for the content
  // =========================================================================
  {
    condition: '01-006',
    pairId: '01-006-a',
    mechanism: 'table-column-headers-wrong-scope-attribute',
    page: 2,
    where: 'Page 2 budget table: top-row TH cells carry /Scope /Row instead of /Scope /Column',
    whyFail: 'The top-row column header cells in the budget table on page 2 have the attribute /Scope /Row instead of /Scope /Column, misstating which cells they govern.',
    whyPass: 'The top-row column header cells in the budget table on page 2 carry the semantically appropriate attribute /Scope /Column.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Coopérative d’habitation Les Tilleuls – Compte rendu financier',
        lang: 'fr-CH',
        author: 'Comité de gestion Les Tilleuls',
        subject: 'Rapport financier et prévisions de charges',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Coopérative Les Tilleuls', right: 'Compte rendu financier', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Chemin des Tilleuls 12, Nyon-Nord', right: 'Page 1 / 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Compte rendu financier de l’exercice écoulé', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Le comité présente aux membres coopérateurs la synthèse des recettes locatives, des dépenses d’entretien courant et de l’attribution au fonds de rénovation pour les trois immeubles du quartier.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Faits marquants de l’année', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Isolation thermique des combles du bâtiment B achevée dans le budget voté.',
        'Remplacement des pompes de circulation de la chaufferie centrale en octobre.',
        'Taux de vacance nul sur l’ensemble des quarante-huit logements.',
        'Création d’un atelier partagé de réparation de vélos au sous-sol du bâtiment C.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      y = doc.addHeading(p1, 'Calendrier de l’assemblée générale', 50, y - 4, 495, { level: 2 }).y;
      doc.addTextBlock(
        p1,
        'L’assemblée générale ordinaire se tiendra le jeudi 21 mai à 19 h 00 dans la salle commune. Les pièces comptables détaillées peuvent être consultées sur rendez-vous au secrétariat dès le 4 mai.',
        50, y, 495, { size: 10 }
      );

      // Page 2 with the budget table
      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Coopérative Les Tilleuls', right: 'Compte rendu financier', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Chemin des Tilleuls 12, Nyon-Nord', right: 'Page 2 / 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Tableau comparatif des postes budgétaires', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Les montants ci-dessous sont exprimés en francs suisses et comparent le budget voté au résultat effectif de l’exercice.',
        50, py, 495, { size: 10, spaceAfter: 10 }
      ).y;

      // PLANTED DIFFERENCE: top row TH cells get Scope /Row in fail vs /Column in pass
      py = doc.addTable(p2, [
        ['Poste de dépenses', 'Budget voté', 'Résultat effectif', 'Écart'],
        ['Chauffage et eau chaude', '64 000 CHF', '61 450 CHF', '-2 550 CHF'],
        ['Entretien courant des immeubles', '48 500 CHF', '50 120 CHF', '+1 620 CHF'],
        ['Espaces verts et conciergerie', '32 000 CHF', '31 800 CHF', '-200 CHF'],
        ['Assurances et taxes communales', '19 200 CHF', '19 200 CHF', '0 CHF'],
        ['Attribution au fonds de rénovation', '55 000 CHF', '55 000 CHF', '0 CHF'],
      ], 50, py, [215, 95, 105, 80], {
        size: 9.5,
        headerRow: true,
        cellHook: (r, _c, cell) => {
          if (r === 0 && isFail) {
            return { ...cell, scope: 'Row' };
          }
          return cell;
        },
      }).y;

      doc.addTextBlock(
        p2,
        'L’excédent net de 1 130 CHF est proposé en report à nouveau sur le compte de réserve général. Les vérificateurs des comptes recommandent l’approbation sans réserve.',
        50, py - 6, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '01-006',
    pairId: '01-006-b',
    mechanism: 'ordered-procedure-list-wrong-listnumbering-attribute',
    page: 1,
    where: 'Page 1 numbered emergency shutoff steps (1. to 5.): L element carries /ListNumbering /Disc instead of /Decimal',
    whyFail: 'The numbered five-step workshop shutoff sequence is tagged with /ListNumbering /Disc instead of /ListNumbering /Decimal, contradicting its ordered numbering.',
    whyPass: 'The numbered five-step workshop shutoff sequence is tagged as L with the matching attribute /ListNumbering /Decimal.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Holzwerkstatt Rheinau – Abschaltprotokoll bei Betriebsschluss',
        lang: 'de-CH',
        author: 'Werkstattleitung Rheinau',
        subject: 'Sicherheitsabfolge für die gemeinschaftliche Holzwerkstatt',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 788;
      y = doc.addHeading(p1, 'Abschaltprotokoll bei Betriebsschluss', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Dieses Merkblatt hängt neben dem Hauptschalter der Gemeinschaftswerkstatt Rheinau. Wer den Raum als letzte Person verlässt, führt die untenstehende Reihenfolge vollständig aus.',
        50, y, 495, { size: 10, spaceAfter: 12 }
      ).y;

      // Two columns
      const colW = 235;
      let y1 = y;
      let y2 = y;

      y1 = doc.addHeading(p1, 'Verbindliche Reihenfolge', 50, y1, colW, { level: 2 }).y;

      // PLANTED DIFFERENCE: numbered 1..5 steps get ListNumbering /Disc in fail vs /Decimal in pass
      const steps = [
        { label: '1.', text: 'Alle Handmaschinen vom Stromnetz trennen und auf die Ablage legen.' },
        { label: '2.', text: 'Absauganlage an der Wandsteuerung herunterfahren und 30 Sekunden nachlaufen lassen.' },
        { label: '3.', text: 'Spänesack kontrollieren; bei mehr als zwei Dritteln Füllstand in den Metallcontainer entleeren.' },
        { label: '4.', text: 'Roten Hauptschalter für die Dreiphasen-Steckdosen auf Stellung Aus drehen.' },
        { label: '5.', text: 'Dachfenster schliessen, Licht ausschalten und Türschloss zweifach abschliessen.' },
      ];
      y1 = doc.addList(p1, steps, 50, y1, colW, {
        size: 9.5,
        numbering: isFail ? 'Disc' : 'Decimal',
      }).y;

      y1 = doc.addHeading(p1, 'Störungsmeldungen', 50, y1 - 4, colW, { level: 2 }).y;
      doc.addTextBlock(
        p1,
        'Defekte Sägeblätter oder beschädigte Schutzhauben sofort mit dem gelben Sperranhänger markieren und im Werkstattbuch auf der Werkbank eintragen.',
        50, y1, colW, { size: 9.5 }
      );

      y2 = doc.addHeading(p1, 'Schutzausrüstung', 310, y2, colW, { level: 2 }).y;
      y2 = doc.addList(p1, [
        'Gehörschutz bei Kreissäge, Hobelmaschine und Oberfräse.',
        'Schutzbrille bei allen spanabhebenden Arbeiten.',
        'Staubmaske FFP2 beim Schleifen von Hartholz.',
        'Keine weiten Ärmel, Schals oder Handschuhe an rotierenden Wellen.',
      ], 310, y2, colW, { size: 9.5, numbering: 'Disc' }).y;

      y2 = doc.addHeading(p1, 'Notfallkontakte', 310, y2 - 4, colW, { level: 2 }).y;
      doc.addTable(p1, [
        ['Funktion', 'Name', 'Telefon'],
        ['Werkstattleitung', 'Stefan Moser', '061 555 01 40'],
        ['Hauswartung', 'Nadia Keller', '061 555 01 44'],
        ['Erste Hilfe', 'Sanitätskasten', 'Eingang links'],
      ], 310, y2, [82, 78, 75], { size: 8.5, headerRow: true });

      return doc.build();
    },
  },

  {
    condition: '01-006',
    pairId: null,
    control: true,
    mechanism: 'mixed-row-and-col-scopes-and-numbered-route-names-in-disc-list',
    page: 1,
    where: 'Page 1 fare table with both /Scope /Column and /Scope /Row headers, and /Disc list of bus route numbers',
    whyPass: 'The fare table legitimately combines Column and Row header scopes, and the unordered list of route numbers rightly uses /ListNumbering /Disc because the routes are not a sequence.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Navigazione Lago di Soglio – Orario e tariffe primaverili',
        lang: 'it-CH',
        author: 'Navigazione Lago di Soglio',
        subject: 'Collegamenti lacustri e tariffe',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 664;
      y = doc.addHeading(p1, 'Orario e tariffe primaverili', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'I battelli della Navigazione Lago di Soglio effettuano corse giornaliere tra i quattro imbarcaderi della sponda settentrionale dal 1° aprile al 30 giugno.',
        40, y, 418, { size: 9.8, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Tariffe per tratta (andata semplice)', 40, y, 418, { level: 2, size: 12 }).y;
      y = doc.addTable(p1, [
        ['Tratta', 'Adulti', 'Ridotto', 'Bicicletta'],
        ['Soglio – Riva Alta', '6.40 CHF', '3.20 CHF', '3.00 CHF'],
        ['Soglio – Punta Verde', '9.80 CHF', '4.90 CHF', '4.00 CHF'],
        ['Soglio – Porto Vecchio', '12.60 CHF', '6.30 CHF', '5.00 CHF'],
      ], 40, y, [158, 86, 86, 88], { size: 9.2, headerRow: true, headerCol: true }).y;

      y = doc.addHeading(p1, 'Coincidenze con gli autobus regionali', 40, y - 4, 418, { level: 2, size: 12 }).y;
      y = doc.addList(p1, [
        'Linea 12 – partenza da Riva Alta ai minuti 15 e 45 verso la stazione.',
        'Linea 18 – collegamento da Punta Verde verso il parco naturalistico.',
        'Linea 24 – navetta serale da Porto Vecchio fino alle 21:30.',
      ], 40, y, 418, { size: 9.5, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p1,
        'I biglietti sono acquistabili a bordo senza supplemento. L’imbarco con sedia a rotelle è garantito su tutti i battelli della flotta mediante passerella mobile.',
        40, y - 4, 418, { size: 9.5 }
      );

      return doc.build();
    },
  },
];
