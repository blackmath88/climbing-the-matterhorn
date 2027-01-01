import { DocumentBuilder, PAGE_SIZES } from '../lib/layout.mjs';

/**
 * Batch 3: Conditions 13-006, 13-008, 14-001, 15-001, 15-002, 15-004, 16-003.
 * All people, places, institutions, and notices are invented.
 */
export const casesBatch3 = [
  // =========================================================================
  // 13-006: Graphics objects that possess semantic value only within a group
  //         of graphics objects are tagged on their own
  // =========================================================================
  {
    condition: '13-006',
    pairId: '13-006-a',
    mechanism: 'solar-energy-flow-schematic-split-into-separate-figures',
    page: 2,
    where: 'Page 2 solar-to-battery energy-flow schematic: four component shapes tagged as separate Figures instead of one grouped Figure',
    whyFail: 'The four shapes forming the solar-energy flow schematic on page 2 only have meaning together, yet each primitive shape is tagged as its own separate Figure.',
    whyPass: 'All four shapes of the solar-energy flow schematic on page 2 are grouped inside a single Figure with one cohesive /Alt description.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Wetter- und Energiewarte Berghof – Jahresbericht Solarspeicher',
        lang: 'de-CH',
        author: 'Energiewarte Berghof',
        subject: 'Betriebsdaten der Photovoltaikanlage und Batteriespeicher',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Energiewarte Berghof', right: 'Jahresbericht Solarspeicher', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Höhenweg 8, Berghof', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y = 774;
      y = doc.addHeading(p1, 'Jahresbericht der Solarspeicheranlage Berghof', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Die gemeinschaftliche Photovoltaikanlage auf dem Dach des Werkhofs erzeugte im vergangenen Jahr 34 600 Kilowattstunden Strom. Durch den neuen Lithium-Eisenphosphat-Speicher stieg der Eigenverbrauchsanteil auf 68 %.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addTable(p1, [
        ['Kennzahl', 'Vorjahr', 'Berichtsjahr'],
        ['Solarertrag gesamt', '31 900 kWh', '34 600 kWh'],
        ['Eigenverbrauch direkt', '15 200 kWh', '16 800 kWh'],
        ['Über Speicher genutzt', '2 400 kWh', '6 730 kWh'],
        ['Netzeinspeisung', '14 300 kWh', '11 070 kWh'],
      ], 50, y, [225, 135, 135], { size: 9.5, headerRow: true });

      let py = 774;
      py = doc.addHeading(p2, 'Schematischer Energiefluss im Tagesbetrieb', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Bei Sonnenschein speist das Dachmodul zuerst die Verbraucher im Werkhof und lädt den Überschuss in den Batteriespeicher.',
        50, py, 495, { size: 10, spaceAfter: 16 }
      ).y;

      const fy = py - 90;
      const drawSun = () => {
        p2.drawCircle(95, fy + 45, 22, { fill: [0.95, 0.78, 0.18], stroke: [0.72, 0.52, 0.06], lineWidth: 1.2 });
      };
      const drawArrow1 = () => {
        p2.drawLine(126, fy + 45, 182, fy + 45, { stroke: [0.2, 0.35, 0.55], lineWidth: 2 });
        p2.drawPolygon([[182, fy + 51], [194, fy + 45], [182, fy + 39]], { fill: [0.2, 0.35, 0.55] });
      };
      const drawPanel = () => {
        p2.drawRect(204, fy + 22, 86, 46, { fill: [0.22, 0.4, 0.64], stroke: [0.12, 0.24, 0.42], lineWidth: 1.2 });
        p2.drawText('Solarmodul', 218, fy + 42, { fontKey: 'F2', size: 9, color: [1, 1, 1] });
      };
      const drawArrow2AndBat = () => {
        p2.drawLine(298, fy + 45, 352, fy + 45, { stroke: [0.16, 0.5, 0.28], lineWidth: 2 });
        p2.drawPolygon([[352, fy + 51], [364, fy + 45], [352, fy + 39]], { fill: [0.16, 0.5, 0.28] });
        p2.drawRect(374, fy + 22, 96, 46, { fill: [0.2, 0.54, 0.32], stroke: [0.12, 0.36, 0.2], lineWidth: 1.2 });
        p2.drawText('Speicher', 398, fy + 42, { fontKey: 'F2', size: 9, color: [1, 1, 1] });
      };

      // PLANTED DIFFERENCE: 4 separate Figures in fail vs 1 grouped Figure in pass
      if (isFail) {
        doc.addFigure(p2, [72, fy + 22, 118, fy + 68], drawSun, { alt: 'Gelber Kreis' });
        doc.addFigure(p2, [126, fy + 38, 195, fy + 52], drawArrow1, { alt: 'Blauer Pfeil nach rechts' });
        doc.addFigure(p2, [204, fy + 22, 290, fy + 68], drawPanel, { alt: 'Blaues Rechteck Solarmodul' });
        doc.addFigure(p2, [298, fy + 22, 470, fy + 68], drawArrow2AndBat, { alt: 'Grüner Pfeil und Rechteck Speicher' });
      } else {
        doc.addFigure(p2, [72, fy + 20, 470, fy + 70], () => {
          drawSun();
          drawArrow1();
          drawPanel();
          drawArrow2AndBat();
        }, {
          alt: 'Energiefluss-Schema von links nach rechts: Sonnenstrahlung trifft auf das Solarmodul und lädt über eine Leitung den Batteriespeicher.',
        });
      }

      doc.addTextBlock(
        p2,
        'Die Wechselrichter werden einmal jährlich im März durch den Elektrofachbetrieb geprüft.',
        50, fy - 18, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-006',
    pairId: '13-006-b',
    mechanism: 'stacked-proportion-bar-segments-tagged-individually',
    page: 1,
    where: 'Page 1 three-segment stacked funding bar: each coloured bar segment tagged as a separate Figure',
    whyFail: 'The three coloured segments of the single stacked funding bar only make sense as parts of one proportion graphic, but each segment is tagged as an isolated Figure.',
    whyPass: 'All three segments of the stacked funding bar are grouped inside one Figure with a single combined /Alt description.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Midland Branch Line Trust – Annual Funding Summary',
        lang: 'en-GB',
        author: 'Midland Branch Line Trust',
        subject: 'Operating income breakdown',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Annual Operating Funding Summary', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'The branch-line shuttle between Oakham and Riverford is funded through three streams: passenger fares (60 %), county transport grant (25 %), and station workshop rents (15 %).',
        54, y, 504, { size: 10, spaceAfter: 16 }
      ).y;

      const by = y - 46;
      const drawSeg1 = () => {
        p1.drawRect(54, by, 300, 34, { fill: [0.18, 0.38, 0.62] });
        p1.drawText('Fares 60 %', 174, by + 13, { fontKey: 'F2', size: 9.5, color: [1, 1, 1] });
      };
      const drawSeg2 = () => {
        p1.drawRect(354, by, 125, 34, { fill: [0.16, 0.54, 0.44] });
        p1.drawText('Grant 25 %', 386, by + 13, { fontKey: 'F2', size: 9.5, color: [1, 1, 1] });
      };
      const drawSeg3 = () => {
        p1.drawRect(479, by, 75, 34, { fill: [0.78, 0.62, 0.24] });
        p1.drawText('15 %', 504, by + 13, { fontKey: 'F2', size: 9.5, color: [0.1, 0.1, 0.1] });
      };

      if (isFail) {
        doc.addFigure(p1, [54, by, 354, by + 34], drawSeg1, { alt: 'Blue rectangle: Fares 60 %' });
        doc.addFigure(p1, [354, by, 479, by + 34], drawSeg2, { alt: 'Green rectangle: Grant 25 %' });
        doc.addFigure(p1, [479, by, 554, by + 34], drawSeg3, { alt: 'Gold rectangle: 15 %' });
      } else {
        doc.addFigure(p1, [54, by, 554, by + 34], () => {
          drawSeg1();
          drawSeg2();
          drawSeg3();
        }, {
          alt: 'Horizontal stacked proportion bar of annual operating income: 60 % passenger fares, 25 % county grant, 15 % station workshop rents.',
        });
      }

      y = by - 26;
      y = doc.addHeading(p1, 'Capital Reserve Allocations', 54, y, 504, { level: 2 }).y;
      doc.addList(p1, [
        'Track-ballast tamping along the northern embankment: 42 000 GBP.',
        'Waiting-shelter glazing replacement at Riverford Halt: 11 500 GBP.',
        'Step-free boarding ramp inspection and repainting: 4 200 GBP.',
      ], 54, y, 504, { size: 10, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '13-006',
    pairId: null,
    control: true,
    mechanism: 'two-distinct-complete-floorplan-figures-side-by-side',
    page: 1,
    where: 'Page 1 two adjacent independent floor-plan Figures (Piano terra and Primo piano)',
    whyPass: 'The ground-floor and first-floor maps are two independent, self-contained diagrams, so tagging each as its own Figure with complete /Alt text is correct.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Museo Civico di Rovereto-Est – Pianta dei due piani',
        lang: 'it-CH',
        author: 'Museo Civico di Rovereto-Est',
        subject: 'Orientamento nelle sale espositive',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Pianta delle sale espositive', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Il percorso museale si sviluppa su due livelli collegati da ascensore e scala principale. Ogni piano dispone di servizi accessibili e posti a sedere.',
        40, y, 418, { size: 9.6, spaceAfter: 14 }
      ).y;

      const fy = y - 120;
      doc.addFigure(p1, [40, fy, 238, fy + 112], () => {
        p1.drawRect(40, fy, 198, 112, { fill: [0.96, 0.97, 0.99], stroke: [0.45, 0.52, 0.62] });
        p1.drawText('Piano terra', 105, fy + 94, { fontKey: 'F2', size: 9.5 });
        p1.drawRect(54, fy + 16, 80, 66, { fill: [0.86, 0.91, 0.96], stroke: [0.4, 0.5, 0.6] });
        p1.drawText('Sala 1', 78, fy + 46, { fontKey: 'F1', size: 9 });
        p1.drawRect(144, fy + 16, 80, 66, { fill: [0.92, 0.9, 0.84], stroke: [0.5, 0.45, 0.35] });
        p1.drawText('Biglietteria', 158, fy + 46, { fontKey: 'F1', size: 9 });
      }, { alt: 'Pianta del piano terra: Sala 1 a sinistra e Biglietteria a destra.' });

      doc.addFigure(p1, [260, fy, 458, fy + 112], () => {
        p1.drawRect(260, fy, 198, 112, { fill: [0.96, 0.98, 0.96], stroke: [0.45, 0.58, 0.48] });
        p1.drawText('Primo piano', 322, fy + 94, { fontKey: 'F2', size: 9.5 });
        p1.drawRect(274, fy + 16, 80, 66, { fill: [0.84, 0.92, 0.86], stroke: [0.38, 0.54, 0.42] });
        p1.drawText('Sala 2', 298, fy + 46, { fontKey: 'F1', size: 9 });
        p1.drawRect(364, fy + 16, 80, 66, { fill: [0.84, 0.92, 0.86], stroke: [0.38, 0.54, 0.42] });
        p1.drawText('Sala 3', 388, fy + 46, { fontKey: 'F1', size: 9 });
      }, { alt: 'Pianta del primo piano: Sala 2 a sinistra e Sala 3 a destra.' });

      doc.addTextBlock(
        p1,
        'Audioguide e sedie pieghevoli sono disponibili gratuitamente presso la biglietteria al piano terra.',
        40, fy - 18, 418, { size: 9.6 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 13-008: ActualText not present when a Figure is intended to be consumed
  //         primarily as text
  // =========================================================================
  {
    condition: '13-008',
    pairId: '13-008-a',
    mechanism: 'vector-festival-wordmark-missing-actualtext',
    page: 2,
    where: 'Page 2 stylized vector banner wordmark "JAZZ" tagged as Figure with /Alt only instead of /ActualText',
    whyFail: 'The stylized vector wordmark "JAZZ" on page 2 is meant to be read as text, yet its Figure lacks /ActualText and provides only a visual /Alt description.',
    whyPass: 'The stylized vector wordmark "JAZZ" on page 2 carries /ActualText (JAZZ) so assistive technology reads it directly as text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Bridgwater Autumn Jazz Weekend – Programme',
        lang: 'en-GB',
        author: 'Bridgwater Arts Committee',
        subject: 'Concert schedule and venues',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      const p2 = doc.addPage(PAGE_SIZES.A5);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Bridgwater Autumn Jazz', right: 'Programme', y: 568, marginX: 34, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Town Corn Exchange', right: `Page ${idx + 1} of 2`, y: 22, marginX: 34, subtype: 'Footer' });
      });

      let y1 = 540;
      y1 = doc.addHeading(p1, 'Bridgwater Autumn Jazz Weekend', 34, y1, 351, { level: 1, size: 15 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Three evenings of acoustic trios, brass ensembles, and late-night jam sessions across the Corn Exchange and River Room from 16 to 18 October.',
        34, y1, 351, { size: 9.2, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Friday 20:00: Clara Vance Quartet – Corn Exchange Main Hall.',
        'Saturday 19:30: Harbour Brass Octet – Corn Exchange Main Hall.',
        'Sunday 15:00: Youth Big Band Matinee – River Room.',
      ], 34, y1, 351, { size: 9.2, numbering: 'Disc' });

      let y2 = 540;
      // Stylized vector lettering "JAZZ" drawn purely with paths
      const wy = y2 - 36;
      doc.addFigure(p2, [34, wy, 174, wy + 38], () => {
        p2.drawRect(34, wy, 140, 38, { fill: [0.12, 0.2, 0.34] });
        const gold = [0.95, 0.8, 0.32];
        // J
        p2.drawLine(58, wy + 30, 58, wy + 10, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(58, wy + 10, 48, wy + 10, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(48, wy + 10, 48, wy + 16, { stroke: gold, lineWidth: 2.6 });
        // A
        p2.drawLine(72, wy + 10, 81, wy + 30, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(81, wy + 30, 90, wy + 10, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(75, wy + 17, 87, wy + 17, { stroke: gold, lineWidth: 2.4 });
        // Z
        p2.drawLine(102, wy + 30, 120, wy + 30, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(120, wy + 30, 102, wy + 10, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(102, wy + 10, 120, wy + 10, { stroke: gold, lineWidth: 2.6 });
        // Z
        p2.drawLine(132, wy + 30, 150, wy + 30, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(150, wy + 30, 132, wy + 10, { stroke: gold, lineWidth: 2.6 });
        p2.drawLine(132, wy + 10, 150, wy + 10, { stroke: gold, lineWidth: 2.6 });
      }, {
        actualText: isFail ? undefined : 'JAZZ',
        alt: isFail ? 'Gold geometric strokes on a dark navy banner' : undefined,
      });

      y2 = doc.addHeading(p2, 'Late-Night Club & Box Office', 34, wy - 18, 351, { level: 2, size: 12 }).y;
      doc.addTextBlock(
        p2,
        'Festival wristbands are exchanged at the Corn Exchange foyer desk from 18:00 each evening. Step-free lift access serves all seating tiers.',
        34, y2, 351, { size: 9.2 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-008',
    pairId: '13-008-b',
    mechanism: 'decorative-drop-cap-letter-missing-actualtext',
    page: 1,
    where: 'Page 1 decorative vector drop-cap "L" starting "La source thermale..." lacks /ActualText',
    whyFail: 'The decorative vector drop-cap initial "L" starting the opening paragraph lacks /ActualText, causing the word "La" to lose its first letter in text extraction.',
    whyPass: 'The decorative vector drop-cap initial "L" carries /ActualText (L) so the opening word reads cleanly as "La source thermale".',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Thermes de Valclair – Tarifs et soins d’eau',
        lang: 'fr-CH',
        author: 'Thermes de Valclair',
        subject: 'Entrées thermales et horaires',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LEAFLET);
      let y = 640;
      y = doc.addHeading(p1, 'Thermes de Valclair – Saison d’automne', 36, y, 348, { level: 1, size: 15.5 }).y;

      // Decorative drop-cap "L" drawn as vector strokes inside a tinted square
      const dy = y - 26;
      const dropCapNode = doc.addFigure(p1, [36, dy, 66, dy + 30], () => {
        p1.drawRect(36, dy, 30, 30, { fill: [0.16, 0.36, 0.44] });
        p1.drawLine(45, dy + 24, 45, dy + 7, { stroke: [1, 1, 1], lineWidth: 3 });
        p1.drawLine(44, dy + 7, 58, dy + 7, { stroke: [1, 1, 1], lineWidth: 3 });
      }, {
        actualText: isFail ? undefined : 'L',
        alt: isFail ? 'Initiale décorative sur carré bleu' : undefined,
        placement: 'Inline',
        attach: false,
      });

      const restRes = doc.addTextBlock(
        p1,
        'a source thermale de Valclair jaillit naturellement à 36 °C au pied des falaises calcaires. Les bassins intérieurs et extérieurs sont ouverts tous les jours de 09 h 00 à 20 h 30.',
        74, y - 4, 310, { size: 9.6, spaceAfter: 12, attach: false }
      );
      doc.root.children.push({ tag: 'P', children: [dropCapNode, ...restRes.node.children] });

      y = restRes.y - 4;
      y = doc.addHeading(p1, 'Tarifs d’entrée', 36, y, 348, { level: 2, size: 12 }).y;
      y = doc.addTable(p1, [
        ['Prestation', 'Semaine', 'Week-end'],
        ['Entrée 3 heures (adulte)', '24.00 CHF', '28.00 CHF'],
        ['Journée complète', '36.00 CHF', '41.00 CHF'],
        ['Tarif réduit (AVS / AI)', '19.00 CHF', '22.00 CHF'],
      ], 36, y, [188, 80, 80], { size: 9, headerRow: true }).y;

      doc.addTextBlock(
        p1,
        'Un lève-personne hydraulique est installé au bassin principal. Merci de vous annoncer à l’accueil pour son utilisation.',
        36, y - 4, 348, { size: 9.4 }
      );

      return doc.build();
    },
  },

  {
    condition: '13-008',
    pairId: null,
    control: true,
    mechanism: 'pictorial-leaf-emblem-uses-alt-not-actualtext',
    page: 1,
    where: 'Page 1 pictorial leaf emblem Figure uses /Alt with no /ActualText',
    whyPass: 'The leaf emblem is a purely pictorial symbol with no lettering, so using /Alt without /ActualText is semantically correct.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Botanische Gesellschaft Aargau-Ost – Exkursionen',
        lang: 'de-CH',
        author: 'Botanische Gesellschaft Aargau-Ost',
        subject: 'Sommerexkursionen und Bestimmungskurse',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      // Purely pictorial leaf emblem (no letters)
      doc.addFigure(p1, [50, y - 28, 82, y + 6], () => {
        p1.drawCircle(66, y - 11, 15, { fill: [0.88, 0.94, 0.86], stroke: [0.22, 0.5, 0.24], lineWidth: 1.1 });
        p1.drawPolygon([[66, y - 2], [58, y - 13], [66, y - 22], [74, y - 13]], { fill: [0.22, 0.5, 0.24] });
        p1.drawLine(66, y - 22, 66, y - 4, { stroke: [0.95, 0.98, 0.94], lineWidth: 0.9 });
      }, { alt: 'Grünes stilisiertes Blattsymbol der Botanischen Gesellschaft' });

      y = doc.addHeading(p1, 'Sommerexkursionen und Bestimmungskurse', 96, y - 4, 449, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Alle Exkursionen werden von erfahrenen Feldbotanikerinnen geleitet und finden bei jeder Witterung statt. Gäste ohne Mitgliedschaft sind herzlich willkommen.',
        50, y - 14, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        '16. Mai: Trockenwiesen am Jura-Südhang (Treffpunkt Bahnhof Oberbözberg, 09:15 Uhr).',
        '06. Juni: Flachmoor-Flora im Reusstal (Treffpunkt Brücke Rottenschwil, 08:45 Uhr).',
        '20. Juni: Bestimmungskurs Gräser und Seggen im Gemeindesaal.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' });

      return doc.build();
    },
  },

  // =========================================================================
  // 14-001: Headings are not tagged
  // =========================================================================
  {
    condition: '14-001',
    pairId: '14-001-a',
    mechanism: 'two-column-section-headings-tagged-as-p',
    page: 2,
    where: 'Page 2 two-column programme: bold 12.5pt headings "Cori ospiti della serata" and "Informazioni sul trasporto" tagged as P instead of H2',
    whyFail: 'The two bold section headings on page 2 are tagged as P instead of H2, hiding the section structure from assistive technology.',
    whyPass: 'The two bold section headings on page 2 are properly tagged as H2.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Rassegna Corale delle Prealpi – Programma di sala',
        lang: 'it-CH',
        author: 'Comitato Rassegna Corale delle Prealpi',
        subject: 'Programma musicale e logistica',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Rassegna Corale delle Prealpi', right: 'Programma di sala', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Chiesa di San Lorenzo, Bellano', right: `Pagina ${idx + 1} di 2`, y: 28, subtype: 'Footer' });
      });

      let y = 774;
      y = doc.addHeading(p1, 'Rassegna Corale delle Prealpi', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'La dodicesima edizione della rassegna riunisce quattro cori polifonici dell’arco alpino in un concerto dedicato al canto popolare e alla polifonia del Novecento.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;
      y = doc.addHeading(p1, 'Ordine dei brani nella prima parte', 50, y, 495, { level: 2 }).y;
      doc.addList(p1, [
        'Coro Monte Rosa: Il canto del vento, armonizzazione di L. Ferri.',
        'Gruppo Vocale Solstizio: Tre mottetti brevi per coro misto.',
        'Coro Femminile Valchiara: Ninna nanna delle valli.',
      ], 50, y, 495, { size: 10, numbering: 'Decimal' });

      let y2L = 774;
      let y2R = 774;
      const colW = 235;
      // PLANTED DIFFERENCE: bold section headings tagged as P in fail vs H2 in pass
      y2L = doc.addHeading(p2, 'Cori ospiti della serata', 50, y2L, colW, {
        level: 2,
        size: 12.5,
        tag: isFail ? 'P' : 'H2',
      }).y;
      y2L = doc.addTextBlock(
        p2,
        'Il Coro Monte Rosa conta trentadue elementi diretti da Elena Conti. Il Gruppo Vocale Solstizio è stato fondato nel 2014 e si dedica al repertorio a cappella contemporaneo.',
        50, y2L, colW, { size: 9.8 }
      ).y;

      y2R = doc.addHeading(p2, 'Informazioni sul trasporto', 310, y2R, colW, {
        level: 2,
        size: 12.5,
        tag: isFail ? 'P' : 'H2',
      }).y;
      doc.addTextBlock(
        p2,
        'Una navetta gratuita collega la stazione ferroviaria alla piazza della chiesa ogni venti minuti a partire dalle 19:00 fino al termine del concerto.',
        310, y2R, colW, { size: 9.8 }
      );

      return doc.build();
    },
  },

  {
    condition: '14-001',
    pairId: '14-001-b',
    mechanism: 'four-page-report-page-3-heading-tagged-as-p',
    page: 3,
    where: 'Page 3 major section heading "Essences recommandées pour les cours intérieures" tagged as P instead of H2',
    whyFail: 'The major section heading on page 3 of the urban-forestry plan is styled in 13pt bold but tagged as P instead of H2.',
    whyPass: 'The major section heading on page 3 of the urban-forestry plan is properly tagged as H2.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Ville de Clairmont – Plan directeur de l’arborisation urbaine',
        lang: 'fr-CH',
        author: 'Service des parcs et promenades, Clairmont',
        subject: 'Stratégie de plantation 2026–2030',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const pages = [0, 1, 2, 3].map(() => doc.addPage(PAGE_SIZES.A4));
      pages.forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Ville de Clairmont', right: 'Plan d’arborisation urbaine', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Service des parcs', right: `Page ${idx + 1} / 4`, y: 28, subtype: 'Footer' });
      });

      // Page 1
      let y1 = 774;
      y1 = doc.addHeading(pages[0], 'Plan directeur de l’arborisation urbaine', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        pages[0],
        'Ce plan fixe les objectifs de plantation, de diversification des essences et de protection des sols perméables dans les six quartiers de la ville de Clairmont.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addTable(pages[0], [
        ['Quartier', 'Arbres actuels', 'Plantations prévues'],
        ['Centre-Gare', '410', '+85'],
        ['Coteau Nord', '690', '+60'],
        ['Rive du Lac', '520', '+75'],
      ], 50, y1, [215, 140, 140], { size: 9.5, headerRow: true });

      // Page 2
      let y2 = 774;
      y2 = doc.addHeading(pages[1], 'Préparation des fosses de plantation', 50, y2, 495, { level: 2 }).y;
      doc.addTextBlock(
        pages[1],
        'Chaque nouvel arbre d’alignement bénéficie d’un volume minimal de 16 mètres cubes de substrat terre-pierre permettant l’infiltration des eaux pluviales et le développement racinaire durable.',
        50, y2, 495, { size: 10 }
      );

      // Page 3 (defect here)
      let y3 = 774;
      y3 = doc.addHeading(pages[2], 'Essences recommandées pour les cours intérieures', 50, y3, 495, {
        level: 2,
        size: 13,
        tag: isFail ? 'P' : 'H2',
      }).y;
      doc.addList(pages[2], [
        'Érable champêtre (Acer campestre) : résistant à la sécheresse et au vent.',
        'Amélanchier de Lamarck : floraison printanière et petit gabarit adapté aux cours.',
        'Charme commun : feuillage dense offrant un ombrage estival régulier.',
      ], 50, y3, 495, { size: 10, numbering: 'Disc' });

      // Page 4
      let y4 = 774;
      y4 = doc.addHeading(pages[3], 'Suivi et arrosage des jeunes sujets', 50, y4, 495, { level: 2 }).y;
      doc.addTextBlock(
        pages[3],
        'Durant les trois premiers étés suivant la plantation, les équipes municipales assurent un arrosage hebdomadaire par poche goutte-à-goutte de 60 litres.',
        50, y4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '14-001',
    pairId: null,
    control: true,
    mechanism: 'bold-emphasis-sentence-inside-prose-is-not-heading',
    page: 1,
    where: 'Page 1 bold emphasized statement ("All proceeds fund the mobile library van.") rightly tagged as P',
    whyPass: 'The bold standalone sentence is visual emphasis rather than a section heading, so tagging it as P rather than a heading tag is semantically right.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Friends of Greenhill Library – Autumn Book Sale',
        lang: 'en-GB',
        author: 'Friends of Greenhill Library',
        subject: 'Second-hand book sale dates and donations',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Autumn Second-Hand Book Sale', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Over two thousand donated novels, biographies, children’s picture books, and local history titles will be on sale in the reading room on Saturday 10 October from 10:00 to 15:00.',
        34, y, 351, { size: 9.4, spaceAfter: 8 }
      ).y;
      // Bold emphasized sentence (NOT a heading!)
      y = doc.addTextBlock(
        p1,
        'All proceeds fund the weekly rural mobile library van.',
        34, y, 351, { fontKey: 'F2', size: 10, spaceAfter: 8 }
      ).y;
      doc.addTextBlock(
        p1,
        'Clean paperback and hardback donations may be left in the foyer crate any weekday afternoon up to 8 October. Please do not donate encyclopaedias or damaged magazines.',
        34, y, 351, { size: 9.4 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 15-001: A row has a header cell, but that header cell is not tagged as a header
  // =========================================================================
  {
    condition: '15-001',
    pairId: '15-001-a',
    mechanism: 'seed-table-row-headers-tagged-as-td',
    page: 2,
    where: 'Page 2 seed-library inventory table: column 1 row header cells tagged as TD instead of TH (/Scope /Row)',
    whyFail: 'The bold shaded cultivar names in column 1 of the seed-library table on page 2 are row headers, but they are tagged as TD instead of TH.',
    whyPass: 'The bold shaded cultivar names in column 1 of the seed-library table on page 2 are properly tagged as TH with /Scope /Row.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Saatgutbibliothek Oberdorf – Sortenliste Frühjahr',
        lang: 'de-CH',
        author: 'Saatgutbibliothek Oberdorf',
        subject: 'Samenfeste Gemüsesorten im Bestand',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Saatgutbibliothek Oberdorf', right: 'Sortenliste', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Gemeindebibliothek Oberdorf', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Saatgutbibliothek Oberdorf – Ausleihe', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Hobbygärtnerinnen und Hobbygärtner können bis zu drei Samentütchen pro Saison kostenlos ausleihen. Im Herbst wird ein Teil des selbst geernteten, samenfesten Saatguts zurückgebracht.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Ausgabe ab 1. März während der regulären Bibliotheksöffnungszeiten.',
        'Jedes Tütchen enthält eine kurze Anbau- und Vermehrungsanleitung.',
        'Rückgabe gereinigter und getrockneter Samen bis 30. November.',
      ], 50, y1, 495, { size: 10, numbering: 'Disc' });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Verfügbare Kultursorten im Frühjahr', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTable(p2, [
        ['Sorte', 'Keimdauer', 'Keimfähigkeit', 'Tütchen an Lager'],
        ['Tomate Berner Rose', '10–14 Tage', '4 Jahre', '18'],
        ['Zwiebel Wädenswil', '14–18 Tage', '2 Jahre', '12'],
        ['Salat Forellenschluss', '7–10 Tage', '3 Jahre', '24'],
        ['Stangenbohne Neckargold', '8–12 Tage', '3 Jahre', '15'],
      ], 50, y2, [195, 100, 100, 100], {
        size: 9.5,
        headerRow: true,
        headerCol: true,
        cellHook: (r, c, cell) => {
          if (r > 0 && c === 0 && isFail) {
            return { ...cell, tag: 'TD', scope: null };
          }
          return cell;
        },
      }).y;

      doc.addTextBlock(
        p2,
        'Bei Sorten mit kleinem Bestand bitten wir um Beschränkung auf ein Tütchen pro Haushalt.',
        50, y2 - 4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-001',
    pairId: '15-001-b',
    mechanism: 'parcel-zone-matrix-row-headers-tagged-as-td',
    page: 1,
    where: 'Page 1 parcel-rate matrix: column 1 zone headers ("Zone locale", "Zone nationale", "Zone Europe") tagged as TD instead of TH',
    whyFail: 'The shipping-zone row headers in column 1 of the parcel tariff matrix are tagged as TD instead of TH with /Scope /Row.',
    whyPass: 'The shipping-zone row headers in column 1 of the parcel tariff matrix are properly tagged as TH with /Scope /Row.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Agence postale de Saint-Loup – Tarifs des colis',
        lang: 'fr-CH',
        author: 'Agence postale de Saint-Loup',
        subject: 'Grille tarifaire par zone et poids',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Tarifs d’expédition des colis – Agence de Saint-Loup', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Les colis déposés avant 16 h 30 partent le jour même. Les dimensions maximales autorisées sont de 100 x 60 x 60 cm.',
        54, y, 504, { size: 10, spaceAfter: 12 }
      ).y;

      y = doc.addTable(p1, [
        ['Zone d’envoi', 'Jusqu’à 2 kg', 'Jusqu’à 10 kg', 'Jusqu’à 20 kg'],
        ['Zone locale', '6.50 CHF', '9.50 CHF', '14.50 CHF'],
        ['Zone nationale', '8.50 CHF', '11.50 CHF', '18.50 CHF'],
        ['Zone Europe', '24.00 CHF', '38.00 CHF', '54.00 CHF'],
      ], 54, y, [154, 116, 117, 117], {
        size: 9.5,
        headerRow: true,
        headerCol: true,
        cellHook: (r, c, cell) => {
          if (r > 0 && c === 0 && isFail) {
            return { ...cell, tag: 'TD', scope: null };
          }
          return cell;
        },
      }).y;

      doc.addTextBlock(
        p1,
        'Un supplément de 2.50 CHF s’applique pour la remise contre signature.',
        54, y - 4, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-001',
    pairId: null,
    control: true,
    mechanism: 'table-with-only-column-headers-no-row-headers',
    page: 1,
    where: 'Page 1 raffle-results table where column 1 holds plain ticket numbers (TD, not row headers)',
    whyPass: 'The raffle results table only has column headers in row 1; the ticket numbers in column 1 are ordinary data cells and rightly tagged as TD.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Oakridge Village Fete – Summer Raffle Winning Numbers',
        lang: 'en-GB',
        author: 'Oakridge Fete Committee',
        subject: 'Prize draw results',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Summer Fete Raffle – Winning Numbers', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Prizes may be claimed at the Village Hall office on Monday or Wednesday mornings upon presentation of the matching counterfoil.',
        40, y, 418, { size: 9.6, spaceAfter: 12 }
      ).y;

      doc.addTable(p1, [
        ['Ticket No.', 'Prize', 'Donated By'],
        ['0142', 'Wicker picnic hamper', 'Oakridge Farm Shop'],
        ['0289', 'Two theatre vouchers', 'Bramwell Playhouse'],
        ['0411', 'Handmade stoneware jug', 'Mill Lane Pottery'],
        ['0537', 'Garden tool set', 'Valley Hardware'],
      ], 40, y, [88, 175, 155], { size: 9.2, headerRow: true, headerCol: false });

      return doc.build();
    },
  },

  // =========================================================================
  // 15-002: A column has a header cell, but that header cell is not tagged as a header
  // =========================================================================
  {
    condition: '15-002',
    pairId: '15-002-a',
    mechanism: 'all-column-headers-tagged-as-td',
    page: 2,
    where: 'Page 2 blood-donor clinic table: all four top-row column headers tagged as TD instead of TH',
    whyFail: 'All four bold shaded column header cells in the clinic schedule table on page 2 are tagged as TD instead of TH.',
    whyPass: 'All four bold shaded column header cells in the clinic schedule table on page 2 are properly tagged as TH with /Scope /Column.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Servizio Trasfusionale Valmaggia – Calendario donazioni mobili',
        lang: 'it-CH',
        author: 'Servizio Trasfusionale Valmaggia',
        subject: 'Date delle raccolte sangue sul territorio',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Servizio Trasfusionale Valmaggia', right: 'Donazioni mobili', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Centro medico di valle', right: `Pagina ${idx + 1} di 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Calendario delle donazioni mobili di sangue', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'L’unità mobile effettua raccolte pomeridiane nei comuni della valle per facilitare la partecipazione dei donatori abituali e dei nuovi iscritti.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Portare un documento d’identità valido e il tesserino di donatore.',
        'Consumare un pasto leggero e bere acqua prima della donazione.',
        'Ristoro gratuito offerto al termine del prelievo.',
      ], 50, y1, 495, { size: 10, numbering: 'Disc' });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Date e sedi del trimestre', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTable(p2, [
        ['Comune', 'Sede', 'Data', 'Orario'],
        ['Cevio', 'Sala comunale', '14 maggio', '15:00–19:30'],
        ['Maggia', 'Centro scolastico', '28 maggio', '15:00–19:30'],
        ['Avegno', 'Casa patriziale', '11 giugno', '15:30–19:30'],
        ['Bignasco', 'Palestra nord', '25 giugno', '15:00–19:00'],
      ], 50, y2, [105, 165, 110, 115], {
        size: 9.5,
        headerRow: true,
        cellHook: (r, _c, cell) => {
          if (r === 0 && isFail) {
            return { ...cell, tag: 'TD', scope: null };
          }
          return cell;
        },
      }).y;

      doc.addTextBlock(
        p2,
        'I nuovi donatori sono pregati di presentarsi almeno quarantacinque minuti prima della chiusura.',
        50, y2 - 4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-002',
    pairId: '15-002-b',
    mechanism: 'single-column-header-cell-tagged-as-td',
    page: 1,
    where: 'Page 1 instrument-care table: third column header cell "Zuständig" tagged as TD while columns 1–2 are TH',
    whyFail: 'The third column header cell ("Zuständig") in the instrument-care table is tagged as TD instead of TH, leaving that column without a header.',
    whyPass: 'All three column header cells including "Zuständig" are properly tagged as TH with /Scope /Column.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Jugendmusik Seetal – Pflegeplan Leihinstrumente',
        lang: 'de-CH',
        author: 'Jugendmusik Seetal',
        subject: 'Wartungsintervalle für Blasinstrumente',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Pflegeplan für Leihinstrumente', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Regelmässige Reinigung erhält die Ansprache der Instrumente und vermeidet kostspielige Reparaturen an Ventilen und Polstern.',
        34, y, 351, { size: 9.2, spaceAfter: 12 }
      ).y;

      y = doc.addTable(p1, [
        ['Instrument', 'Pflegeintervall', 'Zuständig'],
        ['Querflöte', 'Nach jeder Probe wischen', 'Schüler/in'],
        ['Klarinette', 'Klappenöl alle 6 Monate', 'Fachwerkstatt'],
        ['Trompete', 'Ventilöl wöchentlich', 'Schüler/in'],
        ['Euphonium', 'Zugfett monatlich', 'Registerleitung'],
      ], 34, y, [105, 146, 100], {
        size: 8.8,
        headerRow: true,
        cellHook: (r, c, cell) => {
          if (r === 0 && c === 2 && isFail) {
            return { ...cell, tag: 'TD', scope: null };
          }
          return cell;
        },
      }).y;

      doc.addTextBlock(
        p1,
        'Pflegesets sind kostenlos beim Materialwart erhältlich.',
        34, y - 4, 351, { size: 9.2 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-002',
    pairId: null,
    control: true,
    mechanism: 'two-column-key-value-table-with-row-headers-only',
    page: 1,
    where: 'Page 1 two-column key-value table with TH (/Scope /Row) in column 1 and no column-header row',
    whyPass: 'The two-column key-value card has no column headers at the top; column 1 consists of row headers (TH /Scope /Row) and column 2 holds values (TD).',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Bibliothèque d’outils de Rive-Gauche – Fiche pratique',
        lang: 'fr-CH',
        author: 'Association Rive-Gauche',
        subject: 'Coordonnées et conditions de prêt',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Bibliothèque d’outils – Fiche pratique', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Empruntez perceuses, ponceuses, échelles et outils de jardin pour vos travaux ponctuels.',
        34, y, 351, { size: 9.4, spaceAfter: 12 }
      ).y;

      doc.addTable(p1, [
        ['Adresse', 'Rue de l’Atelier 7, Rive-Gauche'],
        ['Horaires', 'Mercredi 17 h 00–19 h 30, Samedi 09 h 30–12 h 30'],
        ['Cotisation', '40.00 CHF par année (famille)'],
        ['Durée de prêt', 'Sept jours, renouvelable une fois'],
      ], 34, y, [110, 241], { size: 9.2, headerRow: false, headerCol: true });

      return doc.build();
    },
  },

  // =========================================================================
  // 15-004: Content is tagged as a table for information that is not organized
  //         in rows and columns
  // =========================================================================
  {
    condition: '15-004',
    pairId: '15-004-a',
    mechanism: 'two-column-narrative-prose-wrapped-in-layout-table',
    page: 2,
    where: 'Page 2 two-column continuous biography wrapped in Table -> TR -> [TD, TD] instead of P elements',
    whyFail: 'The continuous two-column biographical prose on page 2 is not tabular data, yet it is tagged as a layout Table with two TD cells.',
    whyPass: 'The continuous two-column biographical prose on page 2 is tagged as sequential P elements without a layout Table.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Cromford Mill Museum – Portrait of Inventor Arthur Bramwell',
        lang: 'en-GB',
        author: 'Cromford Mill Museum',
        subject: 'Exhibition biographical leaflet',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Cromford Mill Museum', right: 'Exhibition Leaflet', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Mill Lane, Cromford', right: `Page ${idx + 1} of 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Arthur Bramwell (1831–1904): Waterwheel Engineer', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'This exhibition traces the workshop drawings, cast-iron gearing patents, and correspondence of nineteenth-century hydraulic engineer Arthur Bramwell.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Gallery A: Early apprentice notebooks and brass dividers (1848–1856).',
        'Gallery B: Scale models of overshot and breastshot river wheels.',
        'Gallery C: Letters to county canal commissioners.',
      ], 50, y1, 495, { size: 10, numbering: 'Disc' });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Later Career and Canal Workshops', 50, y2, 495, { level: 2 }).y;

      const col1Text = 'In 1867 Bramwell leased the disused foundry beside the lower lock and recruited twelve patternmakers from Derbyshire. Over the next decade his workshop cast curved iron buckets that raised wheel efficiency by nearly a third on slow summer streams.';
      const col2Text = 'Rather than patenting every minor improvement, Bramwell published open workshop manuals for rural millwrights. Many of his balanced sluice gates remained in daily service well into the 1930s and can still be seen along the upper weir.';

      const c1 = doc.addTextBlock(p2, col1Text, 50, y2, 232, { size: 9.8, attach: false });
      const c2 = doc.addTextBlock(p2, col2Text, 312, y2, 232, { size: 9.8, attach: false });

      // PLANTED DIFFERENCE: Wrapped in a layout Table in fail vs plain P siblings in pass
      if (isFail) {
        doc.root.children.push({
          tag: 'Table',
          children: [
            {
              tag: 'TR',
              children: [
                { tag: 'TD', children: [c1.node] },
                { tag: 'TD', children: [c2.node] },
              ],
            },
          ],
        });
      } else {
        doc.root.children.push(c1.node, c2.node);
      }

      doc.addTextBlock(
        p2,
        'The exhibition continues in the North Granary until 30 November.',
        50, Math.min(c1.y, c2.y) - 10, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-004',
    pairId: '15-004-b',
    mechanism: 'letterhead-sender-and-date-wrapped-in-layout-table',
    page: 1,
    where: 'Page 1 letter header (sender address left, date right) tagged as a 1x2 Table instead of P elements',
    whyFail: 'The sender address and date at the top of the invitation letter are positioned side by side using a 1x2 layout Table instead of ordinary P elements.',
    whyPass: 'The sender address and date at the top of the invitation letter are tagged as ordinary P elements without a layout Table.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Parrocchia di San Martino – Invito concerto d’organo',
        lang: 'it-CH',
        author: 'Parrocchia di San Martino',
        subject: 'Invito al concerto inaugurale dell’organo restaurato',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      const leftAddr = doc.addTextBlock(
        p1,
        'Parrocchia di San Martino\nPiazza della Chiesa 2\n6999 Montefiore',
        54, 742, 240, { size: 9.5, attach: false }
      );
      const rightDate = doc.addTextBlock(
        p1,
        'Montefiore, 2 ottobre 2026\nRif. Org-2026/04',
        340, 742, 218, { size: 9.5, align: 'right', attach: false }
      );

      if (isFail) {
        doc.root.children.push({
          tag: 'Table',
          children: [
            {
              tag: 'TR',
              children: [
                { tag: 'TD', children: [leftAddr.node] },
                { tag: 'TD', children: [rightDate.node] },
              ],
            },
          ],
        });
      } else {
        doc.root.children.push(leftAddr.node, rightDate.node);
      }

      let y = 676;
      y = doc.addHeading(p1, 'Invito al concerto inaugurale dell’organo restaurato', 54, y, 504, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Gentili abitanti,\ndopo otto mesi di accurato restauro delle canne in stagno e della consolle storica, siamo lieti di invitarvi al concerto inaugurale che si terrà domenica 18 ottobre alle ore 17:00.',
        54, y, 504, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addTextBlock(
        p1,
        'All’organo siederà il maestro Lorenzo Cattaneo con un programma dedicato ai compositori lombardi del Settecento. L’ingresso è libero e al termine sarà offerto un rinfresco sul sagrato.',
        54, y, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '15-004',
    pairId: null,
    control: true,
    mechanism: 'borderless-minimal-data-table-is-real-tabular-data',
    page: 1,
    where: 'Page 1 borderless 4-column regional train timetable rightly tagged as Table',
    whyPass: 'Although styled without heavy vertical borders, the departure timetable is genuine row-and-column data and is rightly tagged as a Table.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'S-Bahn Aaretal – Morgenverbindungen ab Münsingen-Nord',
        lang: 'de-CH',
        author: 'S-Bahn Aaretal',
        subject: 'Abfahrtszeiten Werktags',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Morgenverbindungen ab Münsingen-Nord', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Gültig Montag bis Freitag ohne allgemeine Feiertage. Alle Züge führen Niederflurwagen mit Velostellplätzen.',
        50, y, 495, { size: 10, spaceAfter: 12 }
      ).y;

      doc.addTable(p1, [
        ['Linie', 'Abfahrt', 'Ankunft Bern', 'Gleis'],
        ['S1', '06:14', '06:31', '2'],
        ['S1', '06:44', '07:01', '2'],
        ['RE4', '07:02', '07:14', '1'],
        ['S1', '07:14', '07:31', '2'],
      ], 50, y, [110, 125, 150, 110], {
        size: 9.5,
        headerRow: true,
        borderColor: [0.95, 0.96, 0.97],
        headerFill: [0.94, 0.95, 0.97],
        stripeFill: null,
      });

      return doc.build();
    },
  },

  // =========================================================================
  // 16-003: Content is a list but is not tagged as a list
  // =========================================================================
  {
    condition: '16-003',
    pairId: '16-003-a',
    mechanism: 'bulleted-safety-list-tagged-as-paragraphs',
    page: 2,
    where: 'Page 2 five-item bulleted winter-clearing list tagged as five P elements instead of L/LI',
    whyFail: 'The five bulleted safety items on page 2 are visually formatted as a list with bullet markers, but they are tagged as separate P elements instead of L/LI.',
    whyPass: 'The five bulleted safety items on page 2 are properly tagged as L -> LI -> (Lbl + LBody).',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Commune de Haut-Verger – Consignes de déneigement bénévole',
        lang: 'fr-CH',
        author: 'Voirie de Haut-Verger',
        subject: 'Sécurité lors du déblaiement des trottoirs',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Voirie de Haut-Verger', right: 'Déneigement bénévole', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Place de la Mairie 1', right: `Page ${idx + 1} / 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Réseau d’entraide pour le déneigement', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Chaque hiver, les bénévoles inscrits aident les personnes âgées ou à mobilité réduite à dégager l’accès entre leur porte d’entrée et le trottoir communal.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addTable(p1, [
        ['Secteur', 'Point de retrait du gravier', 'Responsable'],
        ['Village Haut', 'Abri près de la fontaine', 'Marc Vuille'],
        ['Quartier Gare', 'Coffre derrière le kiosque', 'Lucie Gasser'],
        ['Hameau Sud', 'Entrée du verger communal', 'Paul Chappuis'],
      ], 50, y1, [130, 220, 145], { size: 9.5, headerRow: true });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Consignes de sécurité sur le terrain', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Avant chaque intervention matinale, veuillez respecter les cinq précautions suivantes :',
        50, y2, 495, { size: 10, spaceAfter: 8 }
      ).y;

      // PLANTED DIFFERENCE: asParagraphs=true in fail vs L/LI in pass
      const lr = doc.addList(p2, [
        'Porter un gilet réfléchissant visible dès qu’il fait encore sombre.',
        'Chausser des bottes à semelle crantée ou munies de crampons amovibles.',
        'Pousser la neige vers le bord du jardin plutôt que sur la chaussée dégagée.',
        'Privilégier le gravillon fin fourni par la commune au sel sur les dalles poreuses.',
        'Signaler toute plaque de verglas persistante au numéro de permanence 021 555 01 80.',
      ], 50, y2, 495, { size: 10, numbering: 'Disc', asParagraphs: isFail });

      doc.addTextBlock(
        p2,
        'Les pelles ergonomiques prêtées par la voirie sont restituées en avril.',
        50, lr.y - 4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '16-003',
    pairId: '16-003-b',
    mechanism: 'numbered-cancellation-rules-tagged-as-paragraphs',
    page: 1,
    where: 'Page 1 four-item numbered cancellation list (1. to 4.) tagged as P elements instead of L/LI',
    whyFail: 'The four numbered cancellation rules (1. to 4.) are visually structured as an ordered list, but they are tagged as P elements instead of L/LI.',
    whyPass: 'The four numbered cancellation rules (1. to 4.) are properly tagged as L (/Decimal) -> LI -> (Lbl + LBody).',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Capanna Cristallina-Est – Condizioni di prenotazione',
        lang: 'it-CH',
        author: 'Gestione Capanna Cristallina-Est',
        subject: 'Regole di disdetta per pernottamenti',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Condizioni di prenotazione e disdetta', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'La capanna dispone di trentasei posti letto suddivisi in quattro camerette. Per garantire un’organizzazione equa dei pasti e degli approvvigionamenti valgono le seguenti regole di disdetta:',
        40, y, 418, { size: 9.6, spaceAfter: 10 }
      ).y;

      const lr = doc.addList(p1, [
        'Disdetta comunicata fino a 72 ore prima dell’arrivo: gratuita senza penali.',
        'Disdetta tra 72 e 24 ore prima dell’arrivo: rimborso del 50 % dell’acconto.',
        'Mancata presentazione senza avviso: addebito dell’intero importo del pernottamento.',
        'In caso di allerta meteo ufficiale di grado 3 o superiore la capanna offre il rinvio gratuito.',
      ], 40, y, 418, { size: 9.5, numbering: 'Decimal', asParagraphs: isFail });

      doc.addTextBlock(
        p1,
        'Le modifiche del numero di persone vanno segnalate telefonicamente entro le ore 18:00 del giorno precedente.',
        40, lr.y - 6, 418, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '16-003',
    pairId: null,
    control: true,
    mechanism: 'short-date-prefixed-prose-paragraphs-not-a-list',
    page: 1,
    where: 'Page 1 three short prose paragraphs starting with dates rightly tagged as P',
    whyPass: 'The three narrative announcements are full prose paragraphs without list markers or indentation, so tagging them as P is semantically appropriate.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Literaturhaus am Graben – Mai-Lesungen',
        lang: 'de-CH',
        author: 'Literaturhaus am Graben',
        subject: 'Veranstaltungshinweise Mai',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Lesungen im Mai', 34, y, 351, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        '14. Mai: Autorin Katrin Bucher liest aus ihrem neuen Erzählband über Bahnreisen durch die Alpen. Anschliessend moderiertes Gespräch im Lesesaal.',
        34, y, 351, { size: 9.4, spaceAfter: 10 }
      ).y;
      y = doc.addTextBlock(
        p1,
        '21. Mai: Übersetzer Marco Pellegrini stellt zweisprachige Gedichte aus dem Tessin vor und erläutert Werkstattfragen der literarischen Übertragung.',
        34, y, 351, { size: 9.4, spaceAfter: 10 }
      ).y;
      doc.addTextBlock(
        p1,
        '28. Mai: Offener Leseabend für junge Schreibende aus der Region. Beginn jeweils um 19:30 Uhr, Eintritt mit Kollekte.',
        34, y, 351, { size: 9.4 }
      );

      return doc.build();
    },
  },
];
