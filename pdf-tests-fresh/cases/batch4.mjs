import { DocumentBuilder, PAGE_SIZES } from '../lib/layout.mjs';

/**
 * Batch 4: Conditions 17-001, 18-001, 19-001, 19-002, 24-001, 28-001.
 * Completes all 27 Matterhorn Protocol 1.1 conditions (135 PDFs total).
 * All people, places, institutions, and notices are invented.
 */
export const casesBatch4 = [
  // =========================================================================
  // 17-001: Content is a mathematical expression but is not tagged with a Formula tag
  // =========================================================================
  {
    condition: '17-001',
    pairId: '17-001-a',
    mechanism: 'display-solar-yield-equation-tagged-as-p',
    page: 2,
    where: 'Page 2 centered display equation "E = A × 0.19 × (1 - 0.14) × 1120" tagged as P instead of Formula',
    whyFail: 'The standalone mathematical equation for annual solar yield on page 2 is tagged as P instead of Formula.',
    whyPass: 'The standalone mathematical equation for annual solar yield on page 2 is properly tagged as Formula with /Alt text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Energieberatung Oberland – Merkblatt Dach-Photovoltaik',
        lang: 'de-CH',
        author: 'Energieberatung Oberland',
        subject: 'Ertragsabschätzung für Schrägdächer',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Energieberatung Oberland', right: 'Merkblatt Photovoltaik', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Beratungsstelle Thun-Süd', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Ertragsabschätzung für Dach-Photovoltaikanlagen', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Dieses Merkblatt unterstützt Hausbesitzerinnen und Hausbesitzer bei einer ersten überschlägigen Berechnung des jährlichen Solarstromertrags auf geneigten Dächern.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Dachneigung zwischen 20° und 38° liefert im Mittelland die gleichmässigsten Jahreserträge.',
        'Ost-West-Dächer glätten die Mittagsspitze und erhöhen den direkten Eigenverbrauch.',
        'Verschattung durch Kamine oder Bäume sollte vor der Modulplanung vermessen werden.',
      ], 50, y1, 495, { size: 10, numbering: 'Disc' });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Überschlagsformel für den Jahresertrag', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Für eine Modulfläche A (in m²) mit Modulwirkungsgrad 19 %, Systemverlusten von 14 % und einer mittleren Einstrahlung von 1 120 kWh/m² ergibt sich der Jahresertrag E:',
        50, y2, 495, { size: 10, spaceAfter: 12 }
      ).y;

      // Shaded equation box (artifact)
      p2.artifact({ Type: 'Layout' }, () => {
        p2.drawRect(85, y2 - 32, 425, 38, { fill: [0.95, 0.96, 0.99], stroke: [0.65, 0.72, 0.82], lineWidth: 0.8 });
      });

      // PLANTED DIFFERENCE: Formula vs P
      y2 = doc.addTextBlock(
        p2,
        'E = A × 0.19 × (1 - 0.14) × 1120 kWh/m²',
        85, y2 - 17, 425, {
          tag: isFail ? 'P' : 'Formula',
          alt: isFail ? undefined : 'E gleich A mal 0,19 mal Klammer auf 1 minus 0,14 Klammer zu mal 1120 Kilowattstunden pro Quadratmeter',
          fontKey: 'F2',
          size: 11,
          align: 'center',
          spaceAfter: 24,
        }
      ).y;

      doc.addTextBlock(
        p2,
        'Bei einer nutzbaren Fläche von 40 m² resultiert nach dieser Näherung ein Jahresertrag von rund 7 320 kWh.',
        50, y2, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '17-001',
    pairId: '17-001-b',
    mechanism: 'inline-hydration-equation-tagged-as-span',
    page: 1,
    where: 'Page 1 inline baker’s percentage expression "H = (W ÷ F) × 100 %" tagged as Span instead of Formula',
    whyFail: 'The inline mathematical formula for dough hydration ("H = (W ÷ F) × 100 %") is tagged as an ordinary Span instead of Formula.',
    whyPass: 'The inline mathematical formula for dough hydration ("H = (W ÷ F) × 100 %") is properly tagged as an inline Formula with /Alt text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Millstone Community Bakery – Sourdough Hydration Sheet',
        lang: 'en-GB',
        author: 'Millstone Community Bakery',
        subject: 'Workshop reference for dough ratios',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Sourdough Hydration Reference', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Consistent crumb structure depends on measuring water weight relative to total flour weight including the starter culture.',
        34, y, 351, { size: 9.4, spaceAfter: 10 }
      ).y;

      // Paragraph containing an inline Formula
      const prefix = 'Calculate dough hydration with ';
      const expr = 'H = (W ÷ F) × 100 %';
      const suffix = ', where W is water and F is flour.';
      const sz = 9.4;
      const pw = fonts.F1.measureWidth(prefix, sz);
      const ew = fonts.F2.measureWidth(expr, sz);

      const mPre = p1.marked('Span', () => p1.drawText(prefix, 34, y, { fontKey: 'F1', size: sz }));
      const mExpr = p1.marked(isFail ? 'Span' : 'Formula', () => {
        p1.drawText(expr, 34 + pw, y, { fontKey: 'F2', size: sz });
      });
      const mSuf = p1.marked('Span', () => p1.drawText(suffix, 34 + pw + ew, y, { fontKey: 'F1', size: sz }));

      const exprNode = { tag: isFail ? 'Span' : 'Formula', children: [mExpr] };
      if (!isFail) {
        exprNode.alt = 'H equals open parenthesis W divided by F close parenthesis times 100 percent';
      }

      doc.root.children.push({
        tag: 'P',
        children: [
          { tag: 'Span', children: [mPre] },
          exprNode,
          { tag: 'Span', children: [mSuf] },
        ],
      });

      y -= 24;
      doc.addTable(p1, [
        ['Loaf Style', 'Target Hydration', 'Bulk Ferment'],
        ['Country White', '70 %', '3.5 hours at 23 °C'],
        ['Wholemeal Rye Blend', '78 %', '3.0 hours at 24 °C'],
        ['Ciabatta Slipper', '82 %', '4.0 hours at 22 °C'],
      ], 34, y, [135, 96, 120], { size: 8.8, headerRow: true });

      return doc.build();
    },
  },

  {
    condition: '17-001',
    pairId: null,
    control: true,
    mechanism: 'timber-cross-section-dimensions-with-times-sign-are-not-formulas',
    page: 1,
    where: 'Page 1 timber dimension strings ("60 × 80 mm", "24 × 140 mm") rightly tagged as TD, not Formula',
    whyPass: 'Product dimensions using a multiplication sign ("60 × 80 mm") are physical measurements rather than mathematical expressions, so tagging them as plain TD cells is right.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Scierie du Val-d’Orbe – Liste des sections de bois',
        lang: 'fr-CH',
        author: 'Scierie du Val-d’Orbe',
        subject: 'Tarifs des chevrons et planches rabotées',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Sections courantes en sapin local', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Bois séché à l’air et raboté quatre faces, disponible au dépôt en longueurs de 3 ou 4 mètres.',
        40, y, 418, { size: 9.6, spaceAfter: 12 }
      ).y;

      doc.addTable(p1, [
        ['Désignation', 'Section', 'Prix au mètre'],
        ['Latte de toiture', '24 × 48 mm', '2.40 CHF'],
        ['Chevron léger', '60 × 80 mm', '6.80 CHF'],
        ['Planche d’étagère', '24 × 140 mm', '5.90 CHF'],
        ['Poutrelle porteuse', '100 × 160 mm', '19.50 CHF'],
      ], 40, y, [178, 125, 115], { size: 9.2, headerRow: true });

      return doc.build();
    },
  },

  // =========================================================================
  // 18-001: Headers and footers are not marked as pagination artifacts
  // =========================================================================
  {
    condition: '18-001',
    pairId: '18-001-a',
    mechanism: 'running-headers-tagged-as-p-across-three-pages',
    page: 2,
    where: 'Pages 1–3 repeated running header ("Commissione Forestale Valbella | Bollettino autunnale") tagged as P instead of Pagination Artifact',
    whyFail: 'The repeated running header on all three pages is tagged as P content instead of being marked as a Pagination Header Artifact.',
    whyPass: 'The repeated running header on all three pages is properly marked as /Artifact << /Type /Pagination /Subtype /Header >>.',
    alsoTriggers: ['01-001'],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Commissione Forestale Valbella – Bollettino autunnale',
        lang: 'it-CH',
        author: 'Commissione Forestale Valbella',
        subject: 'Tagli boschivi e sicurezza dei sentieri',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const pages = [0, 1, 2].map(() => doc.addPage(PAGE_SIZES.A4));
      pages.forEach((pg, idx) => {
        // PLANTED DIFFERENCE: Running header tagged as P in fail vs Pagination Artifact in pass
        doc.addRunningBand(pg, {
          left: 'Commissione Forestale Valbella',
          right: 'Bollettino autunnale',
          y: 812,
          subtype: 'Header',
          taggedAs: isFail ? 'P' : null,
        });
        doc.addRunningBand(pg, {
          left: 'Ufficio forestale, Valbella',
          right: `Pagina ${idx + 1} di 3`,
          y: 28,
          subtype: 'Footer',
        });
      });

      let y1 = 774;
      y1 = doc.addHeading(pages[0], 'Bollettino autunnale della gestione boschiva', 50, y1, 495, { level: 1 }).y;
      doc.addTextBlock(
        pages[0],
        'Durante i mesi di ottobre e novembre le squadre forestali eseguiranno interventi di diradamento selettivo nei boschi di protezione sopra l’abitato.',
        50, y1, 495, { size: 10 }
      );

      let y2 = 774;
      y2 = doc.addHeading(pages[1], 'Lotti di legna da ardere per i residenti', 50, y2, 495, { level: 2 }).y;
      doc.addTable(pages[1], [
        ['Essenza', 'Unità', 'Prezzo'],
        ['Faggio stagionato (2 anni)', '1 stero', '135.00 CHF'],
        ['Carpino e quercia misti', '1 stero', '128.00 CHF'],
        ['Abete rosso per accensione', '1 stero', '92.00 CHF'],
      ], 50, y2, [245, 120, 130], { size: 9.5, headerRow: true });

      let y3 = 774;
      y3 = doc.addHeading(pages[2], 'Chiusure temporanee dei sentieri', 50, y3, 495, { level: 2 }).y;
      doc.addList(pages[2], [
        'Sentiero del Ronco: chiuso dal lunedì al venerdì ore 07:30–16:30.',
        'Strada forestale Alpe Bassa: transito consentito solo ai mezzi di servizio.',
        'Riapertura completa prevista per il 20 novembre.',
      ], 50, y3, 495, { size: 10, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '18-001',
    pairId: '18-001-b',
    mechanism: 'running-footers-tagged-as-p-across-two-pages',
    page: 1,
    where: 'Pages 1–2 repeated running footer ("Ashford Parish Council | Page N of 2") tagged as P instead of Pagination Artifact',
    whyFail: 'The repeated running footer with page numbers on both pages is tagged as P instead of being marked as a Pagination Footer Artifact.',
    whyPass: 'The repeated running footer with page numbers on both pages is properly marked as /Artifact << /Type /Pagination /Subtype /Footer >>.',
    alsoTriggers: ['01-001'],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Ashford Parish Council – Annual Internal Audit Summary',
        lang: 'en-GB',
        author: 'Ashford Parish Council',
        subject: 'Year-end financial controls and reserve balances',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      const p2 = doc.addPage(PAGE_SIZES.LETTER);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Ashford Parish Council', right: 'Internal Audit Summary', y: 762, marginX: 54, subtype: 'Header' });
      });

      let y1 = 724;
      y1 = doc.addHeading(p1, 'Annual Internal Audit Summary', 54, y1, 504, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'The independent internal auditor reviewed cashbooks, payroll returns, bank reconciliations, and asset registers for the financial year ending 31 March.',
        54, y1, 504, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'All twelve monthly bank reconciliations were signed off by two councillors.',
        'Precept income matched the district council remittance advices exactly.',
        'Playground inspection logs were complete and up to date.',
      ], 54, y1, 504, { size: 10, numbering: 'Disc' });

      // PLANTED DIFFERENCE: Footer tagged as P in fail vs Pagination Artifact in pass
      doc.addRunningBand(p1, {
        left: 'Ashford Parish Council – Audit Return',
        right: 'Page 1 of 2',
        y: 28,
        marginX: 54,
        subtype: 'Footer',
        taggedAs: isFail ? 'P' : null,
      });

      let y2 = 724;
      y2 = doc.addHeading(p2, 'Earmarked Reserve Balances', 54, y2, 504, { level: 2 }).y;
      doc.addTable(p2, [
        ['Reserve Fund', 'Opening Balance', 'Closing Balance'],
        ['Village Hall Roof Fund', '18 400 GBP', '22 400 GBP'],
        ['Footpath Maintenance', '6 200 GBP', '5 850 GBP'],
        ['General Contingency', '14 000 GBP', '14 500 GBP'],
      ], 54, y2, [234, 135, 135], { size: 9.5, headerRow: true });

      doc.addRunningBand(p2, {
        left: 'Ashford Parish Council – Audit Return',
        right: 'Page 2 of 2',
        y: 28,
        marginX: 54,
        subtype: 'Footer',
        taggedAs: isFail ? 'P' : null,
      });

      return doc.build();
    },
  },

  {
    condition: '18-001',
    pairId: null,
    control: true,
    mechanism: 'unique-page-1-top-kicker-is-real-content-while-running-bands-are-artifacts',
    page: 1,
    where: 'Page 1 top-of-page non-repeating kicker ("Saison 2026/2027 – Konzerte im Stadtsaal") rightly tagged as P alongside artifacted running headers/footers',
    whyPass: 'The repeated running headers and footers on both pages are marked as Pagination Artifacts, while the unique season kicker on page 1 is real content rightly tagged as P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Sinfonieverein Solothurn-Süd – Saisonprogramm',
        lang: 'de-CH',
        author: 'Sinfonieverein Solothurn-Süd',
        subject: 'Abo-Konzerte im Stadtsaal',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Sinfonieverein Solothurn-Süd', right: 'Saisonprogramm', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Stadtsaal Solothurn-Süd', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 782;
      // Unique non-repeating top kicker on page 1 (real content!)
      y1 = doc.addTextBlock(p1, 'SAISON 2026/2027 – ABONNEMENTSKONZERTE IM STADTSAAL', 50, y1, 495, { size: 8.5, fontKey: 'F2', color: [0.3, 0.36, 0.45], spaceAfter: 6 }).y;
      y1 = doc.addHeading(p1, 'Vier Orchesterkonzerte mit Solistinnen und Solisten', 50, y1, 495, { level: 1 }).y;
      doc.addTextBlock(
        p1,
        'Das neue Abonnement umfasst vier Sonntagskonzerte zwischen Oktober und März. Der Vorverkauf für Einzeltickets beginnt jeweils vier Wochen vor dem Konzerttermin.',
        50, y1, 495, { size: 10 }
      );

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Abonnementspreise', 50, y2, 495, { level: 2 }).y;
      doc.addTable(p2, [
        ['Platzkategorie', '4 Konzerte', 'Einzelkarte'],
        ['Parkett Mitte', '136.00 CHF', '38.00 CHF'],
        ['Parkett Seite', '104.00 CHF', '29.00 CHF'],
        ['Galerie', '72.00 CHF', '20.00 CHF'],
      ], 50, y2, [215, 140, 140], { size: 9.5, headerRow: true });

      return doc.build();
    },
  },

  // =========================================================================
  // 19-001: Footnotes or endnotes are not tagged as Note
  // =========================================================================
  {
    condition: '19-001',
    pairId: '19-001-a',
    mechanism: 'bottom-of-page-footnotes-tagged-as-p',
    page: 2,
    where: 'Page 2 two numbered footnotes below horizontal rule tagged as P instead of Note',
    whyFail: 'The two numbered footnotes at the bottom of page 2 are tagged as ordinary P elements instead of Note.',
    whyPass: 'The two numbered footnotes at the bottom of page 2 are properly tagged as Note elements.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Transports régionaux du Léman-Est – Barème des abonnements',
        lang: 'fr-CH',
        author: 'Transports régionaux du Léman-Est',
        subject: 'Tarifs annuels et réductions',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Transports Léman-Est', right: 'Barème tarifaire', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Gare routière de Vevey-Est', right: `Page ${idx + 1} / 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Barème des abonnements régionaux', 50, y1, 495, { level: 1 }).y;
      doc.addTextBlock(
        p1,
        'Les abonnements mensuels et annuels sont valables sans limitation sur l’ensemble des lignes de bus et trains régionaux des zones choisies.',
        50, y1, 495, { size: 10 }
      );

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Tarifs réduits et conditions particulières', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Les cartes journalières dégriffées¹ et les titres accompagnés pour les familles² bénéficient de conditions préférentielles aux automates et au guichet.',
        50, y2, 495, { size: 10, spaceAfter: 14 }
      ).y;

      doc.addTable(p2, [
        ['Titre de transport', 'Plein tarif', 'Tarif réduit¹'],
        ['Carte journalière 2 zones', '10.40 CHF', '5.20 CHF'],
        ['Abonnement mensuel 2 zones', '76.00 CHF', '54.00 CHF'],
        ['Carte famille week-end²', '18.00 CHF', '12.00 CHF'],
      ], 50, y2, [235, 130, 130], { size: 9.5, headerRow: true });

      // Footnote separator rule (artifact)
      p2.artifact({ Type: 'Layout' }, () => {
        p2.drawLine(50, 118, 210, 118, { stroke: [0.45, 0.45, 0.45], lineWidth: 0.6 });
      });

      // PLANTED DIFFERENCE: Footnotes tagged as P in fail vs Note in pass
      let fy = 104;
      fy = doc.addTextBlock(
        p2,
        '¹ Valable uniquement sur présentation d’un abonnement demi-tarif en cours de validité.',
        50, fy, 495, { tag: isFail ? 'P' : 'Note', size: 8.6, color: [0.25, 0.25, 0.28], spaceAfter: 4 }
      ).y;
      doc.addTextBlock(
        p2,
        '² Gratuit pour les enfants de moins de 6 ans accompagnés d’un adulte muni d’un titre valable.',
        50, fy, 495, { tag: isFail ? 'P' : 'Note', size: 8.6, color: [0.25, 0.25, 0.28] }
      );

      return doc.build();
    },
  },

  {
    condition: '19-001',
    pairId: '19-001-b',
    mechanism: 'endnotes-section-items-tagged-as-p',
    page: 2,
    where: 'Page 2 Endnotes section: two endnotes ("[1] ...", "[2] ...") tagged as P instead of Note',
    whyFail: 'The two endnotes at the end of page 2 under the Endnotes heading are tagged as P instead of Note.',
    whyPass: 'The two endnotes at the end of page 2 under the Endnotes heading are properly tagged as Note.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Wessex Field Archaeology Group – Roman Kiln Excavation Brief',
        lang: 'en-GB',
        author: 'Wessex Field Archaeology Group',
        subject: 'Interim summary of Trench B pottery finds',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      const p2 = doc.addPage(PAGE_SIZES.B5);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Wessex Field Archaeology', right: 'Excavation Brief', y: 682, marginX: 40, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'County Museum Store', right: `Page ${idx + 1} of 2`, y: 24, marginX: 40, subtype: 'Footer' });
      });

      let y1 = 646;
      y1 = doc.addHeading(p1, 'Interim Brief: Roman Pottery Kiln at Highfield', 40, y1, 418, { level: 1, size: 15 }).y;
      doc.addTextBlock(
        p1,
        'Trial trenching along the southern ridge revealed a well-preserved circular updraught kiln flanked by two clay-puddling pits. Fired rim sherds point to late second-century greyware production.',
        40, y1, 418, { size: 9.6 }
      );

      let y2 = 646;
      y2 = doc.addHeading(p2, 'Stratigraphy and Dating', 40, y2, 418, { level: 2, size: 12 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Charcoal samples recovered from the flue floor [1] and sealed ash layers in the stokehole [2] confirm two firing phases separated by a partial relining of the kiln wall.',
        40, y2, 418, { size: 9.6, spaceAfter: 16 }
      ).y;

      y2 = doc.addHeading(p2, 'Endnotes', 40, y2, 418, { level: 2, size: 11.5 }).y;
      y2 = doc.addTextBlock(
        p2,
        '[1] Sample HF-26-04, oak heartwood charcoal from Context 118, analysed at the Southern Radiocarbon Unit.',
        40, y2, 418, { tag: isFail ? 'P' : 'Note', size: 8.8, spaceAfter: 6 }
      ).y;
      doc.addTextBlock(
        p2,
        '[2] Context 122 sealed beneath collapsed turf-wall clay; calibrated range AD 175–215 at 95 % confidence.',
        40, y2, 418, { tag: isFail ? 'P' : 'Note', size: 8.8 }
      );

      return doc.build();
    },
  },

  {
    condition: '19-001',
    pairId: null,
    control: true,
    mechanism: 'small-print-closing-disclaimer-without-callout-is-not-footnote',
    page: 1,
    where: 'Page 1 small-font closing refund policy paragraph without footnote callout rightly tagged as P',
    whyPass: 'The small-print refund policy at the bottom of the flyer has no footnote reference in the text and is an ordinary closing paragraph rightly tagged as P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Schwimmschule Seeblick – Herbstkurse für Kinder',
        lang: 'de-CH',
        author: 'Schwimmschule Seeblick',
        subject: 'Kursdaten und Anmeldung',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Kinderschwimmkurse im Herbst', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Kleine Gruppen mit maximal sechs Kindern pro Lehrperson fördern Wassergewöhnung, sicheres Gleiten und erste Schwimmzüge.',
        34, y, 351, { size: 9.4, spaceAfter: 10 }
      ).y;
      y = doc.addList(p1, [
        'Stufe Krebs: Mittwochs 14:00–14:40 Uhr (4–5 Jahre).',
        'Stufe Seepferd: Mittwochs 14:50–15:30 Uhr (5–7 Jahre).',
        'Stufe Frosch: Freitags 15:30–16:15 Uhr (6–8 Jahre).',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' }).y;

      // Small-print closing notice (NOT a footnote!)
      doc.addTextBlock(
        p1,
        'Hinweis: Bei ärztlich bescheinigter Abwesenheit von mehr als zwei aufeinanderfolgenden Lektionen wird der anteilige Kursbetrag gutgeschrieben.',
        34, 92, 351, { tag: 'P', size: 8.2, color: [0.32, 0.34, 0.38] }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 19-002: References are not tagged as Reference
  // =========================================================================
  {
    condition: '19-002',
    pairId: '19-002-a',
    mechanism: 'inline-footnote-callout-numbers-tagged-as-span',
    page: 2,
    where: 'Page 2 inline footnote callout "[1]" inside body paragraph tagged as Span instead of Reference',
    whyFail: 'The inline footnote callout "[1]" on page 2 pointing to the bottom-of-page Note is tagged as a plain Span instead of Reference.',
    whyPass: 'The inline footnote callout "[1]" on page 2 pointing to the bottom-of-page Note is properly tagged as Reference.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Denkmalpflegeamt Altstadt – Gutachten Sandsteinfassade',
        lang: 'de-CH',
        author: 'Denkmalpflegeamt Altstadt',
        subject: 'Restaurierungsempfehlungen für das Kornhaus',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Denkmalpflegeamt Altstadt', right: 'Gutachten Kornhaus', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Rathausgasse 5', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Kurzgutachten: Sandsteinfassade Altes Kornhaus', 50, y1, 495, { level: 1 }).y;
      doc.addTextBlock(
        p1,
        'Die Südfassade des Alten Kornhauses aus dem Jahr 1742 zeigt lokale Schalenbildungen im Sockelbereich. Ziel der Sanierung ist die substanzschonende Festigung ohne Zementmörtel.',
        50, y1, 495, { size: 10 }
      );

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Empfohlene Mörtelzusammensetzung', 50, y2, 495, { level: 2 }).y;

      const pre = 'Für die Neuverfugung wird ein historischer Luftkalkmörtel empfohlen ';
      const refTxt = '[1]';
      const suf = ', der kapillar offen bleibt.';
      const sz = 10;
      const pw = fonts.F1.measureWidth(pre, sz);
      const rw = fonts.F2.measureWidth(refTxt, sz);

      const mPre = p2.marked('Span', () => p2.drawText(pre, 50, y2, { fontKey: 'F1', size: sz }));
      const mRef = p2.marked(isFail ? 'Span' : 'Reference', () => {
        p2.drawText(refTxt, 50 + pw, y2, { fontKey: 'F2', size: sz, color: [0.15, 0.34, 0.62] });
      });
      const mSuf = p2.marked('Span', () => p2.drawText(suf, 50 + pw + rw, y2, { fontKey: 'F1', size: sz }));

      doc.root.children.push({
        tag: 'P',
        children: [
          { tag: 'Span', children: [mPre] },
          { tag: isFail ? 'Span' : 'Reference', children: [mRef] },
          { tag: 'Span', children: [mSuf] },
        ],
      });

      p2.artifact({ Type: 'Layout' }, () => {
        p2.drawLine(50, 110, 200, 110, { stroke: [0.45, 0.45, 0.45], lineWidth: 0.6 });
      });
      doc.addTextBlock(
        p2,
        '[1] Siehe Laborbericht Nr. 2026-14 der Steinrestaurierungswerkstatt, Mischungsverhältnis 1 Teil Sumpfkalk zu 3 Teilen gewaschenem Flusssand.',
        50, 96, 495, { tag: 'Note', size: 8.8 }
      );

      return doc.build();
    },
  },

  {
    condition: '19-002',
    pairId: '19-002-b',
    mechanism: 'in-text-bibliographic-citation-tagged-as-span',
    page: 1,
    where: 'Page 1 in-text bibliographic citation "(Marchetti & Rossi, 2024)" tagged as Span instead of Reference',
    whyFail: 'The in-text bibliographic citation "(Marchetti & Rossi, 2024)" pointing to the literature list is tagged as a plain Span instead of Reference.',
    whyPass: 'The in-text bibliographic citation "(Marchetti & Rossi, 2024)" pointing to the literature list is properly tagged as Reference.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Stazione Idrobiologica del Ticino – Nota sulla trota marmorata',
        lang: 'it-CH',
        author: 'Stazione Idrobiologica del Ticino',
        subject: 'Monitoraggio ittico dei torrenti laterali',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Ripristino delle zone di frega nei torrenti laterali', 54, y, 504, { level: 1, size: 15 }).y;

      const pre = 'Il rilievo pluriennale documenta un aumento della densità giovanile ';
      const cite = '(Marchetti & Rossi, 2024)';
      const suf = ' dopo la rimozione delle soglie.';
      const sz = 9.8;
      const pw = fonts.F1.measureWidth(pre, sz);
      const cw = fonts.F2.measureWidth(cite, sz);

      const mPre = p1.marked('Span', () => p1.drawText(pre, 54, y, { fontKey: 'F1', size: sz }));
      const mCite = p1.marked(isFail ? 'Span' : 'Reference', () => {
        p1.drawText(cite, 54 + pw, y, { fontKey: 'F2', size: sz });
      });
      const mSuf = p1.marked('Span', () => p1.drawText(suf, 54 + pw + cw, y, { fontKey: 'F1', size: sz }));

      doc.root.children.push({
        tag: 'P',
        children: [
          { tag: 'Span', children: [mPre] },
          { tag: isFail ? 'Span' : 'Reference', children: [mCite] },
          { tag: 'Span', children: [mSuf] },
        ],
      });

      y -= 28;
      y = doc.addHeading(p1, 'Bibliografia essenziale', 54, y, 504, { level: 2, size: 12 }).y;
      doc.addTextBlock(
        p1,
        'Marchetti, L. & Rossi, P. (2024). Dinamica delle popolazioni di trota marmorata nei bacini prealpini. Quaderni di Ecologia Fluviale, 18, 41–58.',
        54, y, 504, { tag: 'BibEntry', size: 9.4 }
      );

      return doc.build();
    },
  },

  {
    condition: '19-002',
    pairId: null,
    control: true,
    mechanism: 'parenthetical-years-and-counts-in-prose-are-not-references',
    page: 1,
    where: 'Page 1 parenthetical year "(1924)" and seat count "(240 places)" rightly tagged inside P without Reference',
    whyPass: 'The parenthetical year "(1924)" and capacity "(240 places)" are ordinary factual phrases rather than citations or cross-references, so no Reference tag is needed.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Théâtre du Midi – Historique et accès',
        lang: 'fr-CH',
        author: 'Théâtre du Midi',
        subject: 'Présentation de la salle',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Le Théâtre du Midi', 34, y, 351, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Inauguré au printemps (1924), le bâtiment conserve sa charpente en mélèze d’origine et sa salle en amphithéâtre (240 places au total).',
        34, y, 351, { size: 9.6, spaceAfter: 10 }
      ).y;
      doc.addTextBlock(
        p1,
        'Les billets sont disponibles au guichet une heure avant chaque représentation.',
        34, y, 351, { size: 9.6 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 24-001: Non-interactive forms are not tagged with the PrintField attributes
  // =========================================================================
  {
    condition: '24-001',
    pairId: '24-001-a',
    mechanism: 'paper-text-fill-lines-missing-printfield-attributes',
    page: 2,
    where: 'Page 2 printed library application fill-in lines lack /O /PrintField /Role /tv attributes',
    whyFail: 'The printed blank text fill-in lines on the paper library application form on page 2 lack /O /PrintField attributes.',
    whyPass: 'Each printed blank text fill-in line on page 2 carries /A << /O /PrintField /Role /tv /Desc (...) >> attributes.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Gemeindebibliothek Waldheim – Anmeldeformular (Druckversion)',
        lang: 'de-CH',
        author: 'Gemeindebibliothek Waldheim',
        subject: 'Papierformular für neuen Bibliotheksausweis',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Gemeindebibliothek Waldheim', right: 'Anmeldeformular', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Dorfstrasse 14, Waldheim', right: `Seite ${idx + 1} von 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Informationen zum Bibliotheksausweis', 50, y1, 495, { level: 1 }).y;
      y1 = doc.addTextBlock(
        p1,
        'Bitte drucken Sie Seite 2 aus, füllen Sie die Felder von Hand aus und bringen Sie das unterschriebene Blatt mit einem amtlichen Ausweis an die Ausleihtheke.',
        50, y1, 495, { size: 10, spaceAfter: 10 }
      ).y;
      doc.addList(p1, [
        'Jahresbeitrag Erwachsene: 35.00 CHF.',
        'Kinder und Jugendliche bis 18 Jahre: kostenlos.',
        'Ausleihfrist für Bücher: vier Wochen, zweimal verlängerbar.',
      ], 50, y1, 495, { size: 10, numbering: 'Disc' });

      let y2 = 774;
      y2 = doc.addHeading(p2, 'Anmeldeformular zum Ausdrucken', 50, y2, 495, { level: 2 }).y;

      const fields = [
        { label: 'Vorname und Nachname:', desc: 'Vorname und Nachname der antragstellenden Person' },
        { label: 'Strasse und Hausnummer:', desc: 'Wohnadresse Strasse und Hausnummer' },
        { label: 'PLZ und Ort:', desc: 'Postleitzahl und Wohnort' },
        { label: 'Telefonnummer:', desc: 'Telefonnummer für Rückfragen' },
      ];

      for (const f of fields) {
        const lblM = p2.marked('Span', () => {
          p2.drawText(f.label, 50, y2, { fontKey: 'F2', size: 10 });
        });
        const lineM = p2.marked('Span', () => {
          p2.drawLine(210, y2 - 2, 520, y2 - 2, { stroke: [0.3, 0.3, 0.35], lineWidth: 0.8 });
        });
        const fieldSpan = { tag: 'Span', children: [lineM] };
        if (!isFail) {
          fieldSpan.attrs = { O: 'PrintField', Role: 'tv', Desc: f.desc };
        }
        doc.root.children.push({
          tag: 'P',
          children: [{ tag: 'Span', children: [lblM] }, fieldSpan],
        });
        y2 -= 30;
      }

      doc.addTextBlock(
        p2,
        'Mit Ihrer Unterschrift an der Theke bestätigen Sie die Kenntnisnahme der Benutzungsordnung.',
        50, y2 - 8, 495, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '24-001',
    pairId: '24-001-b',
    mechanism: 'paper-checkbox-squares-missing-printfield-attributes',
    page: 1,
    where: 'Page 1 printed voice-part checkboxes (Soprano, Alto, Tenor, Bass) lack /O /PrintField /Role /cb attributes',
    whyFail: 'The printed voice-part checkboxes on the paper choir audition form lack /O /PrintField /Role /cb attributes.',
    whyPass: 'Each printed voice-part checkbox carries /A << /O /PrintField /Role /cb /checked /off /Desc (...) >> attributes.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'St Jude’s Choral Society – Paper Audition Form',
        lang: 'en-GB',
        author: 'St Jude’s Choral Society',
        subject: 'Printed singer registration slip',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Autumn Choir Audition Registration (Print Form)', 54, y, 504, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Please print this form, tick your preferred voice section below, and hand it to the choir secretary on audition evening.',
        54, y, 504, { size: 10, spaceAfter: 14 }
      ).y;

      y = doc.addHeading(p1, 'Voice Section (tick one)', 54, y, 504, { level: 2, size: 12 }).y;

      const voices = ['Soprano', 'Alto', 'Tenor', 'Bass'];
      for (const v of voices) {
        const cbM = p1.marked('Span', () => {
          p1.drawRect(60, y - 2, 11, 11, { stroke: [0.2, 0.2, 0.25], lineWidth: 0.9 });
        });
        const lblM = p1.marked('Span', () => {
          p1.drawText(v, 80, y, { fontKey: 'F1', size: 10 });
        });
        const cbSpan = { tag: 'Span', children: [cbM] };
        if (!isFail) {
          cbSpan.attrs = { O: 'PrintField', Role: 'cb', checked: 'off', Desc: `Voice section: ${v}` };
        }
        doc.root.children.push({
          tag: 'P',
          children: [cbSpan, { tag: 'Span', children: [lblM] }],
        });
        y -= 22;
      }

      doc.addTextBlock(
        p1,
        'Rehearsals run on Tuesday evenings from 19:30 to 21:30 at the Parish Hall.',
        54, y - 10, 504, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '24-001',
    pairId: null,
    control: true,
    mechanism: 'read-only-bulleted-list-with-square-markers-is-not-a-form',
    page: 1,
    where: 'Page 1 informational checklist using bulleted L/LI (read-only document, not a fillable form)',
    whyPass: 'The document is a read-only informational list of required enclosures rather than a fillable paper form, so PrintField attributes are not applicable.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Ufficio Edilizia di San Pietro – Documenti per domanda di costruzione',
        lang: 'it-CH',
        author: 'Ufficio Edilizia di San Pietro',
        subject: 'Elenco informativo degli allegati richiesti',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Documenti richiesti per la domanda di costruzione', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Il presente foglio informativo elenca gli allegati obbligatori da consegnare allo sportello tecnico per i lavori di ristrutturazione ordinaria.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      doc.addList(p1, [
        'Estratto aggiornato del registro fondiario in duplice copia.',
        'Planimetria di situazione in scala 1 : 500 con indicazione dei confini.',
        'Relazione tecnica firmata dal progettista incaricato.',
        'Calcolo energetico semplificato per interventi sull’involucro.',
      ], 50, y, 495, { size: 10, numbering: 'Square', marker: '•' });

      return doc.build();
    },
  },

  // =========================================================================
  // 28-001: An annotation is not in correct reading order
  // =========================================================================
  {
    condition: '28-001',
    pairId: '28-001-a',
    mechanism: 'review-comment-annotation-displaced-to-end-of-page',
    page: 2,
    where: 'Page 2 reviewer Text annotation anchored to Paragraph 1 placed at the very end of the StructTree after later sections',
    whyFail: 'The reviewer Text annotation visually anchored beside the first paragraph on page 2 is placed at the very end of the structure tree after unrelated sections.',
    whyPass: 'The reviewer Text annotation visually anchored beside the first paragraph on page 2 appears immediately after that paragraph in the structure tree.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Northfield Borough – Draft Capital Budget Review Memo',
        lang: 'en-GB',
        author: 'Finance Scrutiny Office, Northfield',
        subject: 'Draft capital estimates for committee review',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      const p2 = doc.addPage(PAGE_SIZES.A4);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Northfield Finance Office', right: 'Draft Capital Memo', y: 812, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Civic Centre, Northfield', right: `Page ${idx + 1} of 2`, y: 28, subtype: 'Footer' });
      });

      let y1 = 774;
      y1 = doc.addHeading(p1, 'Draft Capital Budget Review Memorandum', 50, y1, 495, { level: 1 }).y;
      doc.addTextBlock(
        p1,
        'This memorandum summarises three proposed capital projects for the upcoming financial year ahead of the scrutiny committee meeting on 18 November.',
        50, y1, 495, { size: 10 }
      );

      let y2 = 774;
      y2 = doc.addHeading(p2, '1. Library Heating Upgrade', 50, y2, 495, { level: 2 }).y;
      const para1Y = y2;
      y2 = doc.addTextBlock(
        p2,
        'Replacing the oil boiler with an air-source heat pump is budgeted at 145 000 GBP, assuming an electricity tariff of 0.24 GBP/kWh over the ten-year payback model.',
        50, y2, 450, { size: 10, spaceAfter: 12 }
      ).y;

      // Reviewer Text annotation visually anchored beside Paragraph 1 at right margin
      p2.addAnnot({
        key: 'tariff-review-note',
        subtype: 'Text',
        rect: [516, para1Y - 18, 536, para1Y + 2],
        contents: 'Verify the 0.24 GBP/kWh electricity tariff assumption with Treasury before final print.',
        author: 'R. Thornton',
        name: 'Comment',
        color: [0.98, 0.85, 0.25],
      });
      const annotNode = {
        tag: 'Annot',
        children: [{ type: 'objr', annotKey: 'tariff-review-note' }],
      };
      if (!isFail) {
        doc.root.children.push(annotNode);
      }

      y2 = doc.addHeading(p2, '2. Park Footbridge Resurfacing', 50, y2, 495, { level: 2 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Anti-slip timber deck boards and stainless handrail brackets along the West Park footbridge are estimated at 38 500 GBP.',
        50, y2, 495, { size: 10, spaceAfter: 12 }
      ).y;

      y2 = doc.addHeading(p2, '3. Depot Workshop Roof', 50, y2, 495, { level: 2 }).y;
      doc.addTextBlock(
        p2,
        'Insulated standing-seam panels over the north maintenance bay are costed at 72 000 GBP including gutter replacement.',
        50, y2, 495, { size: 10 }
      );

      // PLANTED DIFFERENCE: In fail, comment annotation for Section 1 is placed at the very end after Section 3
      if (isFail) {
        doc.root.children.push(annotNode);
      }

      return doc.build();
    },
  },

  {
    condition: '28-001',
    pairId: '28-001-b',
    mechanism: 'section-2-link-annotation-displaced-into-section-3',
    page: 1,
    where: 'Page 1 Link annotation ("Formulaire de remarques en ligne") visually in Section 2 placed after Section 3 heading and body in StructTree',
    whyFail: 'The Link annotation visually located inside Section 2 is placed at the end of Section 3 in the structure tree, separating it from its introducing sentence.',
    whyPass: 'The Link annotation sits at its exact visual position inside Section 2 immediately after its introducing sentence in the structure tree.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Commune de Beaupré – Consultation modération du trafic',
        lang: 'fr-CH',
        author: 'Service de la mobilité, Beaupré',
        subject: 'Participation citoyenne sur le plan de circulation',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      const h1 = doc.addHeading(p1, 'Consultation publique : modération du trafic', 50, y, 495, { level: 1, attach: false });
      y = h1.y;
      const intro = doc.addTextBlock(
        p1,
        'La commune de Beaupré met en consultation le projet d’aménagement des rues résidentielles autour du collège des Chênes du 1er au 31 mai.',
        50, y, 495, { size: 10, spaceAfter: 12, attach: false }
      );
      y = intro.y;
      const h2a = doc.addHeading(p1, '1. Mesures proposées', 50, y, 495, { level: 2, attach: false });
      y = h2a.y;
      const listA = doc.addList(p1, [
        'Création d’un plateau surélevé devant l’entrée principale de l’école.',
        'Élargissement du trottoir sud à 2,20 mètres sur toute la rue des Lilas.',
        'Mise en sens unique du tronçon est pour réduire le trafic de transit.',
      ], 50, y, 495, { size: 10, numbering: 'Disc', attach: false });
      y = listA.y;

      const h2b = doc.addHeading(p1, '2. Déposer votre avis', 50, y - 4, 495, { level: 2, attach: false });
      y = h2b.y;
      const pLinkIntro = doc.addTextBlock(
        p1,
        'Les habitantes et habitants peuvent transmettre leurs remarques jusqu’au 31 mai via le lien ci-dessous :',
        50, y, 495, { size: 10, spaceAfter: 8, attach: false }
      );
      y = pLinkIntro.y;

      const lx = 50, ly = y - 14, lw = 220, lh = 16;
      p1.addAnnot({
        key: 'beaupre-feedback-link',
        subtype: 'Link',
        rect: [lx, ly, lx + lw, ly + lh],
        uri: 'https://beaupre.example/consultation-trafic',
        contents: 'Ouvrir le formulaire de remarques en ligne de la commune de Beaupré',
        border: [0, 0, 0],
      });
      const mLink = p1.marked('Link', () => {
        p1.drawText('Formulaire de remarques en ligne', lx, ly + 3, { fontKey: 'F2', size: 10, color: [0.1, 0.32, 0.62] });
        p1.drawLine(lx, ly + 1, lx + 172, ly + 1, { stroke: [0.1, 0.32, 0.62], lineWidth: 0.7 });
      });
      const linkParaNode = {
        tag: 'P',
        children: [{ tag: 'Link', children: [mLink, { type: 'objr', annotKey: 'beaupre-feedback-link' }] }],
      };

      const h2c = doc.addHeading(p1, '3. Séance publique d’information', 50, ly - 22, 495, { level: 2, attach: false });
      const closing = doc.addTextBlock(
        p1,
        'Une séance publique d’information aura lieu le jeudi 14 mai à 19 h 00 à la salle communale. Les plans détaillés seront affichés dans le foyer dès 18 h 30.',
        50, h2c.y, 495, { size: 10, attach: false }
      );

      // PLANTED DIFFERENCE: Link annotation from Section 2 displaced to end of Section 3 in fail
      if (isFail) {
        doc.root.children.push(h1.node, intro.node, h2a.node, listA.node, h2b.node, pLinkIntro.node, h2c.node, closing.node, linkParaNode);
      } else {
        doc.root.children.push(h1.node, intro.node, h2a.node, listA.node, h2b.node, pLinkIntro.node, linkParaNode, h2c.node, closing.node);
      }

      return doc.build();
    },
  },

  {
    condition: '28-001',
    pairId: null,
    control: true,
    mechanism: 'annots-array-reversed-but-tabs-s-and-struct-tree-order-correct',
    page: 2,
    where: 'Page 2 two annotations (Link in Section 1, Text comment in Section 2) reversed in /Annots array but properly ordered in StructTree with /Tabs /S',
    whyPass: 'With /Tabs /S set on the page, annotation reading order follows the structure tree, which places the Section 1 Link before the Section 2 Text comment despite /Annots array order.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Sportamt Lindenhof – Anleitung Hallenreservation',
        lang: 'de-CH',
        author: 'Sportamt Lindenhof',
        subject: 'Buchungsablauf für Vereine',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      const p2 = doc.addPage(PAGE_SIZES.B5);
      [p1, p2].forEach((pg, idx) => {
        doc.addRunningBand(pg, { left: 'Sportamt Lindenhof', right: 'Hallenreservation', y: 682, marginX: 40, subtype: 'Header' });
        doc.addRunningBand(pg, { left: 'Sportzentrum Lindenhof', right: `Seite ${idx + 1} von 2`, y: 24, marginX: 40, subtype: 'Footer' });
      });

      let y1 = 646;
      y1 = doc.addHeading(p1, 'Anleitung zur Hallenreservation für Vereine', 40, y1, 418, { level: 1, size: 15 }).y;
      doc.addTextBlock(
        p1,
        'Ortsansässige Sportvereine können Einzeltermine in der Dreifachhalle bis zwölf Wochen im Voraus online anfragen.',
        40, y1, 418, { size: 9.6 }
      );

      let y2 = 646;
      y2 = doc.addHeading(p2, '1. Belegungsplan prüfen', 40, y2, 418, { level: 2, size: 12 }).y;
      const linkY = y2 - 14;

      // Add Section 2 Text annot FIRST to /Annots array, and Section 1 Link SECOND
      // so /Annots array order is reversed while StructTree order is 100% logical!
      const sec2Y = linkY - 64;
      p2.addAnnot({
        key: 'key-pickup-note',
        subtype: 'Text',
        rect: [432, sec2Y - 16, 452, sec2Y + 4],
        contents: 'Schlüsselübergabe für Wochenendturniere bereits am Freitagnachmittag bis 16:30 Uhr.',
        author: 'Sportamt',
        name: 'Note',
        color: [0.98, 0.85, 0.25],
      });
      p2.addAnnot({
        key: 'hall-calendar-link',
        subtype: 'Link',
        rect: [40, linkY, 210, linkY + 15],
        uri: 'https://lindenhof.example/hallenplan',
        contents: 'Aktuellen Belegungsplan der Dreifachhalle Lindenhof öffnen',
        border: [0, 0, 0],
      });

      const mLink = p2.marked('Link', () => {
        p2.drawText('Belegungsplan online aufrufen', 40, linkY + 3, { fontKey: 'F2', size: 9.6, color: [0.1, 0.32, 0.62] });
        p2.drawLine(40, linkY + 1, 185, linkY + 1, { stroke: [0.1, 0.32, 0.62], lineWidth: 0.7 });
      });
      doc.root.children.push({
        tag: 'P',
        children: [{ tag: 'Link', children: [mLink, { type: 'objr', annotKey: 'hall-calendar-link' }] }],
      });

      let y2b = doc.addHeading(p2, '2. Schlüsselausgabe', 40, linkY - 26, 418, { level: 2, size: 12 }).y;
      doc.addTextBlock(
        p2,
        'Der elektronische Zutrittsbadge wird am Werktag vor der Reservation im Hauswartbüro abgeholt.',
        40, y2b, 380, { size: 9.6 }
      );
      doc.root.children.push({
        tag: 'Annot',
        children: [{ type: 'objr', annotKey: 'key-pickup-note' }],
      });

      return doc.build();
    },
  },
];
