import { DocumentBuilder, PAGE_SIZES } from '../lib/layout.mjs';

/**
 * Conditions 02-002, 04-001, 06-004, 09-001 (completing first 7 conditions).
 * All people, places, institutions, and notices are invented.
 */
export const casesBatch1Part2 = [
  // =========================================================================
  // 02-002: The mapping of one or more non-standard types is semantically inappropriate
  // =========================================================================
  {
    condition: '02-002',
    pairId: '02-002-a',
    mechanism: 'rolemap-section-heading-to-caption',
    page: 2,
    where: 'StructTreeRoot /RoleMap: /SectionHead mapped to /Caption instead of /H2 (used on Page 2 headings)',
    whyFail: 'The custom structure type SectionHead used for major section headings on page 2 is role-mapped to Caption instead of H2.',
    whyPass: 'The custom structure type SectionHead used for major section headings on page 2 is role-mapped to H2.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Alderford Borough – Cycling Network Progress Report',
        lang: 'en-GB',
        author: 'Alderford Transport Planning Office',
        subject: 'Annual cycling lanes and junction improvements',
        fonts,
        roleMap: {
          SectionHead: isFail ? 'Caption' : 'H2',
        },
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Alderford Borough Transport Office', right: 'Cycling Network Report', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Civic Hall, Alderford', right: 'Page 1 of 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Alderford Cycling Network Progress Report', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Between April and December the borough completed 4.8 kilometres of continuous kerb-protected cycle tracks along the riverfront and station corridor. This report summarises completed works, usage counts, and maintenance priorities.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Corridor Count Summary', 50, y, 495, { level: 2 }).y;
      y = doc.addTable(p1, [
        ['Corridor', 'Length', 'Weekday Riders', 'Change'],
        ['Mill Street to Station', '1.9 km', '1 420', '+28 %'],
        ['Riverfront Towpath', '2.1 km', '1 180', '+19 %'],
        ['North Park Link', '0.8 km', '640', '+34 %'],
      ], 50, y, [195, 90, 120, 90], { size: 9.5, headerRow: true }).y;

      y = doc.addHeading(p1, 'Winter Surface Maintenance', 50, y - 4, 495, { level: 2 }).y;
      doc.addList(p1, [
        'Primary cycle tracks are brushed and salted before 07:00 on frost mornings.',
        'Leaf clearance on the Riverfront Towpath runs twice weekly in October and November.',
        'Drainage gullies at underpass approaches are inspected monthly.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' });

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Alderford Borough Transport Office', right: 'Cycling Network Report', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Civic Hall, Alderford', right: 'Page 2 of 2', y: 28, subtype: 'Footer' });

      let py = 774;
      // Uses custom tag SectionHead (role-mapped to H2 in pass, Caption in fail)
      py = doc.addHeading(p2, 'Protected Lanes and Kerb Profiles', 50, py, 495, { level: 2, tag: 'SectionHead' }).y;
      py = doc.addTextBlock(
        p2,
        'All new tracks on streets with speed limits above 30 km/h use a 120 mm splayed granite kerb separating riders from motor traffic. Dropped crossings at side streets keep cyclists at carriageway level with clear priority markings.',
        50, py, 495, { size: 10, spaceAfter: 12 }
      ).y;

      py = doc.addHeading(p2, 'Junction Signal Phasing', 50, py, 495, { level: 2, tag: 'SectionHead' }).y;
      py = doc.addTextBlock(
        p2,
        'Three signalised crossroads along Mill Street now provide a five-second early release phase for bicycles before general traffic turns left. Inductive loops embedded in the asphalt detect waiting riders automatically.',
        50, py, 495, { size: 10, spaceAfter: 10 }
      ).y;

      doc.addList(p2, [
        'Station Forecourt: separate cycle signal head and two-stage right turn box.',
        'Bridge Approach: widened holding bay for cargo bikes and trailers.',
        'Market Square: tactile blister paving aligned to the new zebra crossing.',
      ], 50, py, 495, { size: 10, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '02-002',
    pairId: '02-002-b',
    mechanism: 'rolemap-venue-prose-to-blockquote',
    page: 1,
    where: 'StructTreeRoot /RoleMap: /AccessNote mapped to /BlockQuote instead of /P (used on Page 1 original venue accessibility prose)',
    whyFail: 'The custom structure type AccessNote wrapping an original factual paragraph about wheelchair seating and hearing support is role-mapped to BlockQuote instead of P.',
    whyPass: 'The custom structure type AccessNote wrapping the factual paragraph about wheelchair seating and hearing support is role-mapped to P.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Kammerchor Lindental – Eintrittspreise Sommerkonzert',
        lang: 'de-CH',
        author: 'Kammerchor Lindental',
        subject: 'Kartenkategorien und Vorverkauf',
        fonts,
        roleMap: {
          AccessNote: isFail ? 'BlockQuote' : 'P',
        },
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.B5);
      let y = 666;
      y = doc.addHeading(p1, 'Sommerkonzert im Stadtsaal – Eintrittspreise', 40, y, 418, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Der Kammerchor Lindental singt am Samstag, 19. Juni um 19:30 Uhr geistliche und weltliche A-cappella-Werke. Türöffnung und Abendkasse ab 18:45 Uhr.',
        40, y, 418, { size: 9.8, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Kartenkategorien', 40, y, 418, { level: 2, size: 12 }).y;
      y = doc.addTable(p1, [
        ['Kategorie', 'Sitzbereich', 'Normal', 'Ermässigt'],
        ['Kategorie A', 'Parkett Reihen 1–8', '38.00 CHF', '26.00 CHF'],
        ['Kategorie B', 'Parkett Reihen 9–16', '28.00 CHF', '19.00 CHF'],
        ['Kategorie C', 'Empore seitlich', '20.00 CHF', '14.00 CHF'],
      ], 40, y, [98, 140, 90, 90], { size: 9.2, headerRow: true }).y;

      y = doc.addHeading(p1, 'Barrierefreiheit und Platzreservation', 40, y - 4, 418, { level: 2, size: 12 }).y;
      // Custom tag AccessNote: role-mapped to P in pass, Formula in fail
      y = doc.addTextBlock(
        p1,
        'Vier ebenerdige Rollstuhlplätze mit Begleitsitz befinden sich am rechten Mittelgang im Parkett. Die Reihen 3 bis 10 sind vollständig mit einer induktiven Höranlage versorgt. Bitte melden Sie Platzwünsche bis drei Tage vor dem Konzert telefonisch an.',
        40, y, 418, { tag: 'AccessNote', size: 9.8, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Vorverkaufsstellen', 40, y, 418, { level: 2, size: 12 }).y;
      doc.addList(p1, [
        'Papeterie Brückner, Hauptgasse 18, Lindental.',
        'Kulturkasse im Rathaus, Montag bis Freitag 09:00–12:00 Uhr.',
        'Abendkasse am Konzertabend gegen Barzahlung oder Karte.',
      ], 40, y, 418, { size: 9.5, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '02-002',
    pairId: null,
    control: true,
    mechanism: 'extensive-valid-custom-rolemap',
    page: 1,
    where: 'StructTreeRoot /RoleMap with five custom French structure types mapped accurately to H1, H2, P, L, LI',
    whyPass: 'All five custom non-standard structure types in the RoleMap map to semantically exact standard PDF 1.7 tags.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Refuge de la Combe-Haute – Règlement de séjour',
        lang: 'fr-CH',
        author: 'Section alpine de Montclair',
        subject: 'Consignes de nuitée et vie en refuge',
        fonts,
        roleMap: {
          TitreRefuge: 'H1',
          SousTitre: 'H2',
          TexteCourant: 'P',
          BlocRegles: 'Div',
        },
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      doc.addRunningBand(p1, { left: 'Refuge de la Combe-Haute', right: 'Règlement', y: 568, marginX: 34, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Altitude 2 140 m', right: 'Page 1 / 2', y: 22, marginX: 34, subtype: 'Footer' });

      let y = 540;
      y = doc.addHeading(p1, 'Règlement de séjour au refuge', 34, y, 351, { level: 1, tag: 'TitreRefuge', size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Le refuge de la Combe-Haute accueille les randonneurs de juin à septembre. Les réservations sont obligatoires pour les nuitées en dortoir et la demi-pension.',
        34, y, 351, { tag: 'TexteCourant', size: 9.2, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Horaires des repas et silence nocturne', 34, y, 351, { level: 2, tag: 'SousTitre', size: 11.5 }).y;
      const bloc = { tag: 'BlocRegles', children: [] };
      doc.root.children.push(bloc);
      y = doc.addList(p1, [
        'Souper unique servi à 18 h 30 dans la salle à manger.',
        'Petit-déjeuner de 06 h 00 à 07 h 30 selon les départs en course.',
        'Extinction des lumières et silence complet dans les dortoirs dès 22 h 00.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc', parent: bloc }).y;

      doc.addTextBlock(
        p1,
        'Les chaussures de montagne et les bâtons restent dans le vestibule d’entrée. Des chaussons de maison sont mis à disposition gratuitement.',
        34, y - 4, 351, { tag: 'TexteCourant', size: 9.2 }
      );

      const p2 = doc.addPage(PAGE_SIZES.A5);
      doc.addRunningBand(p2, { left: 'Refuge de la Combe-Haute', right: 'Règlement', y: 568, marginX: 34, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Altitude 2 140 m', right: 'Page 2 / 2', y: 22, marginX: 34, subtype: 'Footer' });

      let y2 = 540;
      y2 = doc.addHeading(p2, 'Gestion de l’eau et des déchets', 34, y2, 351, { level: 2, tag: 'SousTitre', size: 11.5 }).y;
      y2 = doc.addTextBlock(
        p2,
        'L’eau potable provient d’une source captée à débit limité. Merci d’utiliser l’eau avec parcimonie et de redescendre tous vos déchets personnels dans la vallée.',
        34, y2, 351, { tag: 'TexteCourant', size: 9.2, spaceAfter: 10 }
      ).y;
      doc.addTable(p2, [
        ['Prestation', 'Membre', 'Non-membre'],
        ['Nuitée en dortoir', '28.00 CHF', '40.00 CHF'],
        ['Demi-pension complète', '68.00 CHF', '82.00 CHF'],
        ['Thé de marche (1 litre)', '4.00 CHF', '4.00 CHF'],
      ], 34, y2, [171, 90, 90], { size: 8.8, headerRow: true });

      return doc.build();
    },
  },

  // =========================================================================
  // 04-001: Information is conveyed by contrast, color, format or layout
  //         but the content is not tagged to reflect that meaning
  // =========================================================================
  {
    condition: '04-001',
    pairId: '04-001-a',
    mechanism: 'colour-only-trail-status-text-without-actualtext',
    page: 2,
    where: 'Page 2 mountain trail table: trail names coloured green (open), amber (caution), or red (closed) without semantic status text or /ActualText',
    whyFail: 'Trail open, caution, and closed status on page 2 is conveyed solely by the text colour of each route name without /ActualText or tagged status wording.',
    whyPass: 'Each colour-coded trail name cell on page 2 carries /ActualText stating both the route name and its open, caution, or closed status.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Wanderwege Region Felsental – Wegzustand Frühsommer',
        lang: 'de-CH',
        author: 'Wegkommission Felsental',
        subject: 'Begehbarkeit der Bergwanderwege nach Schneeschmelze',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'Wegkommission Felsental', right: 'Wegzustand Frühsommer', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Gemeindehaus Felsental', right: 'Seite 1 von 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Wegzustand der Bergwanderwege im Frühsommer', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Nach den starken Schneefällen im März sind einzelne Höhenwege oberhalb von 1 900 Metern noch nicht vollständig geräumt. Die Wegkommission prüft die Strecken wöchentlich und veröffentlicht den aktuellen Zustand.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Farblegende für die Übersichtstabelle', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Grüne Schrift: Weg durchgehend offen und markiert.',
        'Ockerfarbene Schrift: Altschneefelder oder nasse Stellen, erhöhte Vorsicht erforderlich.',
        'Rote Schrift: Weg wegen Steinschlag oder Brückenreparatur gesperrt.',
      ], 50, y, 495, { size: 10, numbering: 'Disc' }).y;

      y = doc.addHeading(p1, 'Ausrüstungsempfehlung', 50, y - 4, 495, { level: 2 }).y;
      doc.addTextBlock(
        p1,
        'Auf allen rot-weiss markierten Bergwegen werden knöchelhohe Wanderschuhe mit Profilsohle, Regenschutz und ausreichend Trinkwasser empfohlen. Bitte beachten Sie Absperrbänder vor Ort.',
        50, y, 495, { size: 10 }
      );

      // Page 2: Trail table where route name text colour alone conveys open/caution/closed status
      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'Wegkommission Felsental', right: 'Wegzustand Frühsommer', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Gemeindehaus Felsental', right: 'Seite 2 von 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Aktuelle Übersicht nach Streckenabschnitt', 50, py, 495, { level: 2 }).y;
      py = doc.addTextBlock(
        p2,
        'Die Schriftfarbe des Streckennamens zeigt die aktuelle Freigabe gemäss Farblegende auf Seite 1.',
        50, py, 495, { size: 10, spaceAfter: 10 }
      ).y;

      const trailRows = [
        { route: 'Felsental – Alp Rosswiese', elev: '1 420 m', dist: '5,2 km', color: [0.09, 0.44, 0.2], status: 'Weg offen' },
        { route: 'Alp Rosswiese – Gratweg Ost', elev: '2 050 m', dist: '3,8 km', color: [0.68, 0.42, 0.04], status: 'Altschneefelder, Vorsicht' },
        { route: 'Schluchtweg Nordbrücke', elev: '1 180 m', dist: '2,4 km', color: [0.72, 0.12, 0.12], status: 'Weg gesperrt' },
        { route: 'Panoramaweg Sonnenhang', elev: '1 640 m', dist: '6,1 km', color: [0.09, 0.44, 0.2], status: 'Weg offen' },
        { route: 'Passübergang Hochjoch', elev: '2 310 m', dist: '4,5 km', color: [0.72, 0.12, 0.12], status: 'Weg gesperrt' },
        { route: 'Seeweg Unteralp', elev: '1 290 m', dist: '3,1 km', color: [0.09, 0.44, 0.2], status: 'Weg offen' },
      ];

      const colW = [265, 115, 115];
      const x0 = 50;
      const rowH = 26;
      const tableNode = { tag: 'Table', children: [] };

      const hdrBottom = py - rowH;
      p2.artifact({ Type: 'Layout' }, () => {
        let cx = x0;
        for (const w of colW) {
          p2.drawRect(cx, hdrBottom, w, rowH, { fill: [0.91, 0.94, 0.97] });
          p2.drawRect(cx, hdrBottom, w, rowH, { stroke: [0.7, 0.75, 0.8], lineWidth: 0.6 });
          cx += w;
        }
      });
      const hdrTr = { tag: 'TR', children: [] };
      const headers = ['Streckenabschnitt (Farbe = Status)', 'Höhe', 'Distanz'];
      let hx = x0;
      for (let c = 0; c < 3; c++) {
        const m = p2.marked('TH', () => {
          p2.drawText(headers[c], hx + 7, py - 17, { fontKey: 'F2', size: 9.5 });
        });
        hdrTr.children.push({ tag: 'TH', attrs: { O: 'Table', Scope: 'Column' }, children: [m] });
        hx += colW[c];
      }
      tableNode.children.push(hdrTr);
      py = hdrBottom;

      for (let r = 0; r < trailRows.length; r++) {
        const tr = trailRows[r];
        const rBottom = py - rowH;
        const fill = r % 2 === 1 ? [0.97, 0.98, 0.99] : null;
        p2.artifact({ Type: 'Layout' }, () => {
          let cx = x0;
          for (const w of colW) {
            if (fill) p2.drawRect(cx, rBottom, w, rowH, { fill });
            p2.drawRect(cx, rBottom, w, rowH, { stroke: [0.7, 0.75, 0.8], lineWidth: 0.6 });
            cx += w;
          }
        });

        const rowNode = { tag: 'TR', children: [] };
        const m1 = p2.marked('TD', () => {
          p2.drawText(tr.route, x0 + 7, py - 17, { fontKey: 'F2', size: 9.5, color: tr.color });
        });
        const td1 = { tag: 'TD', children: [m1] };
        // PLANTED DIFFERENCE: ActualText conveys the colour-coded status in pass, absent in fail
        if (!isFail) {
          td1.actualText = `${tr.route} (${tr.status})`;
        }
        rowNode.children.push(td1);

        const m2 = p2.marked('TD', () => {
          p2.drawText(tr.elev, x0 + colW[0] + 7, py - 17, { fontKey: 'F1', size: 9.5 });
        });
        rowNode.children.push({ tag: 'TD', children: [m2] });

        const m3 = p2.marked('TD', () => {
          p2.drawText(tr.dist, x0 + colW[0] + colW[1] + 7, py - 17, { fontKey: 'F1', size: 9.5 });
        });
        rowNode.children.push({ tag: 'TD', children: [m3] });

        tableNode.children.push(rowNode);
        py = rBottom;
      }
      doc.root.children.push(tableNode);

      doc.addTextBlock(
        p2,
        'Nächste Aktualisierung erfolgt am kommenden Freitag um 16:00 Uhr. Meldungen über umgestürzte Bäume nimmt das Forstamt entgegen.',
        50, py - 12, 495, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '04-001',
    pairId: '04-001-b',
    mechanism: 'visual-strikethrough-price-without-semantic-text',
    page: 1,
    where: 'Page 1 seasonal price reductions: struck-through old prices lack /ActualText indicating deletion',
    whyFail: 'Superseded ticket prices are crossed out only with a visual red line marked as an Artifact, without ActualText or tagging to indicate they are no longer valid.',
    whyPass: 'Each struck-through superseded ticket price is wrapped in a Span with /ActualText stating that the old price is superseded.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Bramwell Playhouse – Autumn Matinee Tariff Revision',
        lang: 'en-GB',
        author: 'Bramwell Playhouse Box Office',
        subject: 'Revised matinee ticket prices',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.LETTER);
      let y = 740;
      y = doc.addHeading(p1, 'Autumn Matinee Tariff Revision', 54, y, 504, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'To widen afternoon attendance for schools, seniors, and shift workers, Bramwell Playhouse has lowered its Wednesday and Saturday matinee seat tariffs effective immediately. Evening performance prices remain unchanged.',
        54, y, 504, { size: 10, spaceAfter: 12 }
      ).y;

      y = doc.addHeading(p1, 'Updated Matinee Seat Prices', 54, y, 504, { level: 2 }).y;

      const items = [
        ['Front Stalls (Rows A–F): ', '24.00 GBP', '18.00 GBP'],
        ['Rear Stalls (Rows G–N): ', '19.00 GBP', '14.50 GBP'],
        ['Dress Circle Centre: ', '26.00 GBP', '20.00 GBP'],
        ['Upper Gallery Bench: ', '12.00 GBP', '9.00 GBP'],
      ];

      const size = 10;
      for (const [label, oldP, newP] of items) {
        const lblW = fonts.F1.measureWidth(label, size);
        const oldW = fonts.F1.measureWidth(oldP, size);
        const oldX = 64 + lblW;
        const newX = oldX + oldW + 14;

        // Visual red strikethrough line over oldP (always drawn identically as Layout Artifact)
        p1.artifact({ Type: 'Layout' }, () => {
          p1.drawLine(oldX - 1, y + 3.5, oldX + oldW + 1, y + 3.5, { stroke: [0.76, 0.14, 0.14], lineWidth: 1.1 });
        });

        const mLbl = p1.marked('Span', () => {
          p1.drawText(label, 64, y, { fontKey: 'F1', size });
        });
        const mOld = p1.marked('Span', () => {
          p1.drawText(oldP, oldX, y, { fontKey: 'F1', size, color: [0.48, 0.48, 0.48] });
        });
        const mNew = p1.marked('Span', () => {
          p1.drawText(newP, newX, y, { fontKey: 'F2', size, color: [0.1, 0.34, 0.18] });
        });

        const oldSpan = { tag: 'Span', children: [mOld] };
        if (!isFail) {
          oldSpan.actualText = `(formerly ${oldP}, reduced to) `;
        }

        doc.root.children.push({
          tag: 'P',
          children: [
            { tag: 'Span', children: [mLbl] },
            oldSpan,
            { tag: 'Span', children: [mNew] },
          ],
        });
        y -= 20;
      }

      y -= 8;
      y = doc.addHeading(p1, 'Booking and Exchange Conditions', 54, y, 504, { level: 2 }).y;
      y = doc.addList(p1, [
        'Patrons who already bought matinee tickets at the former tariff receive the difference as box-office credit.',
        'Companion seats for visitors requiring assistance remain complimentary.',
        'Captioned performances run on the first Saturday matinee of each month.',
      ], 54, y, 504, { size: 10, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p1,
        'Box office desk hours: Tuesday to Saturday, 10:00 to 18:00, at 8 Station Road, Bramwell.',
        54, y - 4, 504, { size: 9.5 }
      );

      return doc.build();
    },
  },

  {
    condition: '04-001',
    pairId: null,
    control: true,
    mechanism: 'colour-badges-with-explicit-text-labels',
    page: 1,
    where: 'Page 1 coloured waste-category badges accompanied by full explicit text labels',
    whyPass: 'Coloured category badges are purely redundant visual decoration because every category name and collection day is stated explicitly in tagged text.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Comune di Valbassa – Calendario raccolta differenziata',
        lang: 'it-CH',
        author: 'Ufficio tecnico di Valbassa',
        subject: 'Giorni di raccolta dei rifiuti urbani',
        fonts,
        options: { objectStreams: true, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Calendario della raccolta differenziata', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'I contenitori e i sacchi ufficiali vanno esposti sul bordo strada entro le ore 07:00 del giorno di raccolta. Il colore del riquadro richiama il colore del contenitore comunale.',
        50, y, 495, { size: 10, spaceAfter: 12 }
      ).y;

      const cats = [
        { color: [0.16, 0.44, 0.72], label: 'Carta e cartone', info: 'Ogni primo e terzo martedì del mese. Legare i pacchi con spago naturale.' },
        { color: [0.18, 0.56, 0.28], label: 'Vetro', info: 'Campane stradali accessibili dal lunedì al sabato, ore 07:00–20:00.' },
        { color: [0.54, 0.36, 0.16], label: 'Scarti vegetali e umido', info: 'Ogni giovedì mattina da marzo a novembre; quindicinale in inverno.' },
        { color: [0.35, 0.37, 0.4], label: 'Rifiuti urbani residui', info: 'Ogni lunedì mattina esclusivamente nel sacco ufficiale tassato.' },
      ];

      for (const c of cats) {
        p1.artifact({ Type: 'Layout' }, () => {
          p1.drawRect(50, y - 10, 12, 12, { fill: c.color });
        });
        y = doc.addHeading(p1, c.label, 70, y, 475, { level: 2, size: 11.5, spaceAfter: 3 }).y;
        y = doc.addTextBlock(p1, c.info, 70, y, 475, { size: 9.8, spaceAfter: 10 }).y;
      }

      doc.addTextBlock(
        p1,
        'Per ingombranti e apparecchi elettrici è aperto l’ecocentro in Via del Mulino 4 ogni mercoledì pomeriggio e sabato mattina.',
        50, y - 4, 495, { size: 9.8 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 06-004: dc:title does not clearly identify the document
  // =========================================================================
  {
    condition: '06-004',
    pairId: '06-004-a',
    mechanism: 'dc-title-is-raw-export-filename',
    page: 1,
    where: 'XMP dc:title and Info /Title set to "Layout_Export_v4_FINAL.indd"',
    whyFail: 'The XMP dc:title metadata contains an opaque layout export filename ("Layout_Export_v4_FINAL.indd") instead of clearly identifying the school canteen guide.',
    whyPass: 'The XMP dc:title metadata clearly identifies the document as the school canteen menu and allergen guide.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: isFail
          ? 'Layout_Export_v4_FINAL.indd'
          : 'École de Chêne-Bourg – Menus de cantine et guide des allergènes',
        lang: 'fr-CH',
        author: 'Service des restaurants scolaires, Chêne-Bourg',
        subject: 'Menus du deuxième trimestre et déclaration des allergènes',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p1, { left: 'École primaire de Chêne-Bourg', right: 'Cantine scolaire', y: 812, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Rue du Verger 6, Chêne-Bourg', right: 'Page 1 / 2', y: 28, subtype: 'Footer' });

      let y = 774;
      y = doc.addHeading(p1, 'Menus de cantine et guide des allergènes', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Les repas sont préparés chaque matin dans la cuisine centrale de la commune avec des légumes de saison. Une alternative végétarienne équilibrée est proposée tous les jours sans inscription préalable.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Semaine type du deuxième trimestre', 50, y, 495, { level: 2 }).y;
      y = doc.addTable(p1, [
        ['Jour', 'Plat principal', 'Accompagnement', 'Allergènes majeurs'],
        ['Lundi', 'Gratin de courgettes au fromage', 'Salade mêlée', 'Lait, gluten'],
        ['Mardi', 'Filet de colin au four', 'Riz complet et carottes', 'Poisson'],
        ['Jeudi', 'Lentilles mijotées aux herbes', 'Pain complet', 'Gluten, céleri'],
        ['Vendredi', 'Émincé de volaille', 'Purée de pommes de terre', 'Lait'],
      ], 50, y, [75, 170, 140, 110], { size: 9.2, headerRow: true }).y;

      doc.addTextBlock(
        p1,
        'En cas de régime médical attesté par un pédiatre, un protocole d’accueil individualisé est établi avant la rentrée trimestrielle.',
        50, y - 4, 495, { size: 10 }
      );

      const p2 = doc.addPage(PAGE_SIZES.A4);
      doc.addRunningBand(p2, { left: 'École primaire de Chêne-Bourg', right: 'Cantine scolaire', y: 812, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Rue du Verger 6, Chêne-Bourg', right: 'Page 2 / 2', y: 28, subtype: 'Footer' });

      let py = 774;
      py = doc.addHeading(p2, 'Inscriptions et absences', 50, py, 495, { level: 2 }).y;
      py = doc.addList(p2, [
        'Toute absence prévisible doit être annoncée avant 08 h 30 le jour même.',
        'Les factures mensuelles sont envoyées le 5 du mois suivant.',
        'Les familles bénéficiant d’un tarif réduit présentent leur attestation au secrétariat.',
      ], 50, py, 495, { size: 10, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p2,
        'Contact de la responsable de cuisine : Claire Rochat, joignable du lundi au vendredi de 07 h 30 à 11 h 00.',
        50, py - 4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  {
    condition: '06-004',
    pairId: '06-004-b',
    mechanism: 'dc-title-is-generic-placeholder',
    page: 1,
    where: 'XMP dc:title and Info /Title set to "Documento senza titolo"',
    whyFail: 'The XMP dc:title metadata is the generic placeholder "Documento senza titolo", which fails to identify the rowing club fee schedule.',
    whyPass: 'The XMP dc:title metadata clearly identifies the document as the Circolo Canottieri Bellano membership fee schedule.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: isFail
          ? 'Documento senza titolo'
          : 'Circolo Canottieri Bellano – Quote associative 2027',
        lang: 'it-CH',
        author: 'Circolo Canottieri Bellano',
        subject: 'Quote annuali e accesso alla rimessa barche',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      let y = 556;
      y = doc.addHeading(p1, 'Quote associative 2027', 34, y, 351, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(
        p1,
        'Il Circolo Canottieri Bellano conferma le quote di iscrizione approvate dall’assemblea per la stagione remiera 2027. La quota comprende l’accesso alla rimessa barche, agli spogliatoi e alle uscite sociali.',
        34, y, 351, { size: 9.2, spaceAfter: 10 }
      ).y;

      y = doc.addTable(p1, [
        ['Categoria', 'Quota annua', 'Tassa ingresso'],
        ['Socio ordinario adulto', '340.00 CHF', '80.00 CHF'],
        ['Giovani (14–22 anni)', '150.00 CHF', 'Esente'],
        ['Socio sostenitore', '120.00 CHF', 'Esente'],
        ['Corso di avviamento (6 lezioni)', '190.00 CHF', 'Esente'],
      ], 34, y, [175, 88, 88], { size: 8.8, headerRow: true }).y;

      y = doc.addHeading(p1, 'Modalità di pagamento', 34, y - 4, 351, { level: 2, size: 11.5 }).y;
      doc.addList(p1, [
        'Versamento unico entro il 28 febbraio tramite bollettino della segreteria.',
        'La chiave elettronica della rimessa viene attivata al ricevimento del pagamento.',
        'Certificato medico sportivo richiesto per tutti i soci attivi in acqua.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' });

      return doc.build();
    },
  },

  {
    condition: '06-004',
    pairId: null,
    control: true,
    mechanism: 'concise-title-differs-from-h1-wording',
    page: 1,
    where: 'XMP dc:title ("Museumsbahn Wutach – Protokoll Mitgliederversammlung 2026") differs from verbose H1 wording',
    whyPass: 'Although dc:title is worded differently from the H1 heading, it clearly and accurately identifies the organisation, document type, and year.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Museumsbahn Wutach – Protokoll Mitgliederversammlung 2026',
        lang: 'de-CH',
        author: 'Verein Museumsbahn Wutach',
        subject: 'Beschlussprotokoll der Jahresversammlung',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: false, inheritedResources: true },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Protokoll der 14. ordentlichen Jahresversammlung', 50, y, 495, { level: 1 }).y;
      y = doc.addTextBlock(
        p1,
        'Ort: Lokschuppen Bahnhof Wutach-Süd. Datum: Freitag, 13. März 2026, 19:00 bis 20:45 Uhr. Anwesend: 37 stimmberechtigte Mitglieder. Vorsitz: Markus Frei. Protokoll: Karin Baumann.',
        50, y, 495, { size: 10, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Traktanden und Beschlüsse', 50, y, 495, { level: 2 }).y;
      y = doc.addList(p1, [
        'Genehmigung des Protokolls 2025: einstimmig angenommen.',
        'Jahresrechnung 2025: Überschuss von 4 210 CHF wird dem Kesselrevisionsfonds zugewiesen.',
        'Fahrplan 2026: zwölf öffentliche Dampffahrten zwischen Mai und Oktober bewilligt.',
        'Wahlen: Der bisherige Vorstand wird für eine weitere Amtszeit von zwei Jahren bestätigt.',
      ], 50, y, 495, { size: 10, numbering: 'Decimal' }).y;

      doc.addTextBlock(
        p1,
        'Der Präsident schliesst die Versammlung um 20:45 Uhr und dankt den ehrenamtlichen Lokführern sowie dem Werkstatteam für über 1 800 geleistete Arbeitsstunden.',
        50, y - 4, 495, { size: 10 }
      );

      return doc.build();
    },
  },

  // =========================================================================
  // 09-001: Tags are not in logical reading order
  // (Avoid: columns, footnote, middle heading, paper form, sidebar, table caption)
  // =========================================================================
  {
    condition: '09-001',
    pairId: '09-001-a',
    mechanism: 'swapped-procedure-list-items-in-struct-tree',
    page: 2,
    where: 'Page 2 five-step audio-guide return list: LI #2 and LI #4 swapped in StructTree',
    whyFail: 'In the structure tree on page 2, step 4 of the audio-guide return procedure appears before step 2, breaking the logical reading order.',
    whyPass: 'All five steps of the audio-guide return procedure on page 2 follow their exact sequential 1-to-5 order in the structure tree.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Harbour History Museum – Audio Guide & Locker Instructions',
        lang: 'en-GB',
        author: 'Harbour History Museum',
        subject: 'Visitor instructions for handsets and cloakroom lockers',
        fonts,
        options: { objectStreams: false, useMCR: true, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A5);
      doc.addRunningBand(p1, { left: 'Harbour History Museum', right: 'Visitor Guide', y: 568, marginX: 34, subtype: 'Header' });
      doc.addRunningBand(p1, { left: 'Quayside 4, Portsea', right: 'Page 1 of 2', y: 22, marginX: 34, subtype: 'Footer' });

      let y = 540;
      y = doc.addHeading(p1, 'Audio Guide & Locker Instructions', 34, y, 351, { level: 1, size: 15 }).y;
      y = doc.addTextBlock(
        p1,
        'Complimentary audio-guide handsets with tactile keypads and inductive neck loops are issued at the foyer desk. Commentary is available in English, French, German, and Italian.',
        34, y, 351, { size: 9.2, spaceAfter: 10 }
      ).y;

      y = doc.addHeading(p1, 'Using the Handset in the Galleries', 34, y, 351, { level: 2, size: 11.5 }).y;
      y = doc.addList(p1, [
        'Enter the two-digit stop number printed beside each display case.',
        'Press the round green button to start or pause playback.',
        'Use the raised plus and minus keys on the right edge to adjust volume.',
      ], 34, y, 351, { size: 9.2, numbering: 'Disc' }).y;

      doc.addTextBlock(
        p1,
        'Cloakroom lockers on the lower concourse take a refundable 1 GBP token supplied free of charge at reception. Large rucksacks must be stored before entering the ship-model gallery.',
        34, y - 4, 351, { size: 9.2 }
      );

      const p2 = doc.addPage(PAGE_SIZES.A5);
      doc.addRunningBand(p2, { left: 'Harbour History Museum', right: 'Visitor Guide', y: 568, marginX: 34, subtype: 'Header' });
      doc.addRunningBand(p2, { left: 'Quayside 4, Portsea', right: 'Page 2 of 2', y: 22, marginX: 34, subtype: 'Footer' });

      let y2 = 540;
      y2 = doc.addHeading(p2, 'Returning Your Handset at the Exit', 34, y2, 351, { level: 2, size: 12 }).y;
      y2 = doc.addTextBlock(
        p2,
        'Please complete the five steps below in order when leaving the exhibition floor:',
        34, y2, 351, { size: 9.2, spaceAfter: 8 }
      ).y;

      const listRes = doc.addList(p2, [
        'Switch the handset off by holding the red power button for two seconds.',
        'Unplug single-use earphones and place them in the blue recycling tray.',
        'Wipe the keypad lightly with a sanitising tissue from the wall dispenser.',
        'Slot the handset upright into an empty charging bay on the return rack.',
        'Collect your cloakroom locker token deposit from the exit attendant.',
      ], 34, y2, 351, { size: 9.2, numbering: 'Decimal' });

      // PLANTED DIFFERENCE: Swap LI index 1 (Step 2) and LI index 3 (Step 4) in StructTree only
      if (isFail) {
        const items = listRes.node.children;
        const tmp = items[1];
        items[1] = items[3];
        items[3] = tmp;
      }

      doc.addTextBlock(
        p2,
        'Lost property enquiries are handled at the main desk daily until 17:45.',
        34, listRes.y - 6, 351, { size: 9.2 }
      );

      return doc.build();
    },
  },

  {
    condition: '09-001',
    pairId: '09-001-b',
    mechanism: 'letter-signature-placed-before-body-in-struct-tree',
    page: 1,
    where: 'Page 1 formal letter: closing signature block precedes the two body paragraphs in StructTree',
    whyFail: 'In the structure tree, the letter closing and signature appear before the body paragraphs instead of at the end of the letter.',
    whyPass: 'The letter elements follow the natural top-to-bottom reading order from sender and recipient through subject, body paragraphs, and closing signature.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts, variant) {
      const isFail = variant === 'fail';
      const doc = new DocumentBuilder({
        title: 'Musikschule Bergdorf – Bestätigung Instrumentenmiete',
        lang: 'de-CH',
        author: 'Musikschule Bergdorf',
        subject: 'Mietbestätigung Violoncello 3/4',
        fonts,
        options: { objectStreams: true, useMCR: false, parentTreeKids: false, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4);
      let y = 786;
      y = doc.addHeading(p1, 'Musikschule Bergdorf', 54, y, 487, { level: 1, size: 15.5 }).y;
      y = doc.addTextBlock(p1, 'Schulhausplatz 3, 3099 Bergdorf  |  Sekretariat Instrumentenverleih', 54, y, 487, { size: 8.8, color: [0.35, 0.35, 0.38], spaceAfter: 18 }).y;

      y = doc.addTextBlock(p1, 'Familie Beat und Claudia Hofer\nBirkenweg 22\n3099 Bergdorf', 54, y, 260, { size: 10, spaceAfter: 14 }).y;
      y = doc.addTextBlock(p1, 'Bergdorf, 18. August 2026', 54, y, 487, { size: 9.5, align: 'right', spaceAfter: 12 }).y;
      y = doc.addHeading(p1, 'Bestätigung der Instrumentenmiete – Violoncello 3/4', 54, y, 487, { level: 2, size: 12.5 }).y;

      const b1 = doc.addTextBlock(
        p1,
        'Sehr geehrte Familie Hofer,\nwir bestätigen die Reservation des Schülerinstruments Violoncello 3/4 (Inventarnummer VC-019) für Ihre Tochter Lena ab dem neuen Semester am 1. September 2026. Zum Lieferumfang gehören Bogen, gepolsterte Hülle, Kolophonium und Stachelsicherung.',
        54, y, 487, { size: 10, spaceAfter: 10, attach: false }
      );
      const b2 = doc.addTextBlock(
        p1,
        'Die Semestermiete beträgt 95.00 CHF und wird mit der regulären Unterrichtsrechnung erhoben. Die Übergabe erfolgt am Dienstag, 25. August zwischen 16:00 und 18:00 Uhr im Instrumentenraum im Erdgeschoss.',
        54, b1.y, 487, { size: 10, spaceAfter: 10, attach: false }
      );
      const b3 = doc.addList(p1, [
        'Bitte prüfen Sie das Instrument bei der Übernahme gemeinsam mit der Lehrperson.',
        'Saitenrisse während des Semesters werden durch die Musikschule kostenlos ersetzt.',
        'Die Rückgabe erfolgt jeweils in der letzten Woche vor den Sommerferien.',
      ], 54, b2.y, 487, { size: 9.8, numbering: 'Disc', attach: false });

      const sig = doc.addTextBlock(
        p1,
        'Freundliche Grüsse\n\nDr. Sabine Albrecht\nLeitung Musikschule Bergdorf',
        54, b3.y - 12, 487, { size: 10, attach: false }
      );

      // PLANTED DIFFERENCE: In fail, signature node is placed BEFORE the body paragraphs
      if (isFail) {
        doc.root.children.push(sig.node, b1.node, b2.node, b3.node);
      } else {
        doc.root.children.push(b1.node, b2.node, b3.node, sig.node);
      }

      return doc.build();
    },
  },

  {
    condition: '09-001',
    pairId: null,
    control: true,
    mechanism: 'stream-order-differs-from-visual-but-struct-tree-is-logical',
    page: 1,
    where: 'Page 1 three-column landscape programme: content stream draws column 3 before column 1, while StructTree is in exact column 1 -> 2 -> 3 order',
    whyPass: 'Even though the PDF content stream paints the right column first, the structure tree orders all three columns in exact left-to-right reading order.',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    build(fonts) {
      const doc = new DocumentBuilder({
        title: 'Nuit des Musées du Jura-Sud – Programme des visites',
        lang: 'fr-CH',
        author: 'Coordination culturelle du Jura-Sud',
        subject: 'Programme horaire en trois colonnes',
        fonts,
        options: { objectStreams: false, useMCR: false, parentTreeKids: true, inheritedResources: false },
      });

      const p1 = doc.addPage(PAGE_SIZES.A4_LANDSCAPE);
      let yTop = 550;
      const h1 = doc.addHeading(p1, 'Nuit des Musées du Jura-Sud – Programme', 44, yTop, 754, { level: 1, size: 16, attach: false });
      const intro = doc.addTextBlock(
        p1,
        'Samedi 16 mai, de 17 h 00 à 23 h 00. Un billet unique donne accès aux trois musées partenaires et à la navette gratuite toutes les vingt minutes.',
        44, h1.y, 754, { size: 9.8, spaceAfter: 14, attach: false }
      );

      const colW = 236;
      const xs = [44, 303, 562];
      const yStart = intro.y;

      // Paint column 3 FIRST in the content stream, then column 2, then column 1
      // while attaching them in logical order (1 -> 2 -> 3) in the StructTree!
      const buildCol = (colIdx, heading, body, items) => {
        let cy = yStart;
        const ch = doc.addHeading(p1, heading, xs[colIdx], cy, colW, { level: 2, size: 11.5, attach: false });
        cy = ch.y;
        const cp = doc.addTextBlock(p1, body, xs[colIdx], cy, colW, { size: 9.2, spaceAfter: 8, attach: false });
        cy = cp.y;
        const cl = doc.addList(p1, items, xs[colIdx], cy, colW, { size: 9, numbering: 'Disc', attach: false });
        return [ch.node, cp.node, cl.node];
      };

      const col3Nodes = buildCol(
        2,
        '3. Musée de l’Horlogerie',
        'Démonstrations d’assemblage de mouvements mécaniques anciens au deuxième étage.',
        ['18 h 30 : réglage d’une pendule neuchâteloise.', '20 h 15 : visite guidée aux lampes de poche.', '21 h 45 : concert de carillon dans la cour.']
      );
      const col2Nodes = buildCol(
        1,
        '2. Maison de la Céramique',
        'Présentation des faïences utilitaires du XIXe siècle et atelier de tournage en direct.',
        ['17 h 45 : démonstration d’émaillage au pinceau.', '19 h 30 : causerie sur les argiles régionales.', '21 h 00 : cuisson raku dans le jardin nord.']
      );
      const col1Nodes = buildCol(
        0,
        '1. Ancienne Forge du Canal',
        'Visite commentée de la roue à aubes restaurée et des marteaux-pilons hydrauliques.',
        ['17 h 15 : mise en eau de la roue principale.', '19 h 00 : forgeage d’outils traditionnels.', '20 h 45 : lecture d’archives ouvrières.']
      );

      doc.root.children.push(h1.node, intro.node, ...col1Nodes, ...col2Nodes, ...col3Nodes);
      return doc.build();
    },
  },
];
