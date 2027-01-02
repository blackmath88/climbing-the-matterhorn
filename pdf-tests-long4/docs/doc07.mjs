import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 07: Seasonal cookbook for a nursing home (German, de-CH, 5 pages).
 * Variations: compressed object streams, inherited /Resources, custom role-mapped tags, Liberation Serif typography.
 */
export function buildDoc07(fontsDir, flawed) {
  const roleMap = {
    RezeptTitel: 'H2',
    ZutatAbsatz: 'P',
  };
  if (flawed) {
    // 02-004: Standard type remapped in /RoleMap
    roleMap.Span = 'P';
  }

  const doc = new DocBuilder({
    fontsDir,
    title: 'Saisonale Rezeptsammlung für die Seniorenresidenz Sonnenhalde',
    description: 'Vier erprobte Herbst- und Wintergerichte für die Gemeinschaftsküche der Seniorenresidenz Sonnenhalde mit Nährwert- und Allergentabelle.',
    creator: 'Küchenleitung Seniorenresidenz Sonnenhalde',
    language: 'de-CH',
    seed: flawed ? 'doc07-v2' : 'doc07-v1',
    runningHeader: 'Saisonale Rezeptsammlung — Seniorenresidenz Sonnenhalde',
    runningFooter: 'Seniorenresidenz Sonnenhalde · Hauswirtschaft & Küche',
    useObjectStreams: true,
    inheritedResources: true,
    includeDcTitle: flawed ? false : true,
    roleMap,
    colors: {
      primary: [0.63, 0.25, 0.13],
      accent: [0.40, 0.44, 0.17],
      text: [0.14, 0.12, 0.11],
      muted: [0.44, 0.40, 0.37],
      lightBg: [0.98, 0.96, 0.94],
      border: [0.84, 0.78, 0.73],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '06-003',
      page: null,
      box: null,
      objectRef: 'xmp',
      where: 'Catalog XMP metadata stream',
      why: 'The XMP metadata stream omits the required dc:title element.',
      repair: 'Add a <dc:title> entry containing "Saisonale Rezeptsammlung für die Seniorenresidenz Sonnenhalde" to the XMP metadata stream.',
      personSupplies: 'Saisonale Rezeptsammlung für die Seniorenresidenz Sonnenhalde',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });

    doc.recordMistake({
      condition: '02-004',
      page: null,
      box: null,
      objectRef: 'roleMap',
      where: 'StructTreeRoot /RoleMap dictionary',
      why: 'The /RoleMap dictionary remaps the standard PDF structure type /Span to /P.',
      repair: 'Remove the /Span -> /P entry from the /RoleMap dictionary so no standard structure type is remapped.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Gemeinschaftsküche · Ausgabe Herbst / Winter 2026',
    title: 'Saisonale Rezeptsammlung für die Seniorenresidenz Sonnenhalde',
    subtitle: 'Vier eiweissreiche, kau- und schluckfreundliche Menüs für 10 Portionen inkl. Nährwert- und Allergenübersicht',
    fontTitle: 'F5',
    fontSub: 'F4',
  });

  doc.addHeading('Küchenhinweise für die Zubereitung', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph([
    { text: 'Alle vier Rezepte sind auf zehn vollwertige Seniorenportionen ausgelegt und lassen sich ohne Qualitätsverlust auf die Koststufen weich und püriert (IDDSI 4–6) anpassen. Vor Kochbeginn empfiehlt sich eine saubere ' },
    { text: 'mise en place', fontKey: 'F6', lang: 'fr' },
    { text: ' aller abgewogenen Zutaten; feine Aufläufe garen besonders gleichmässig ' },
    { text: 'au bain-marie', fontKey: 'F6', lang: 'fr' },
    { text: ' im Kombidämpfer.' },
  ], { fontKey: 'F4', tagType: 'ZutatAbsatz' });

  doc.addHeading('Rezept 1: Kürbis-Ingwer-Samtsuppe (10 Portionen)', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addHeading('Zutaten', { level: 3, fontKey: 'F5' });

  const ingList = doc.addList([
    '1,8 kg Butternusskürbis, geschält, entkernt und in 2 cm grosse Würfel geschnitten',
    '300 g mehligkochende Kartoffeln, geschält und gewürfelt',
    '120 g Schalotten und 25 g frischer Ingwer, fein gehackt',
    '1,8 L natriumarme Gemüsebouillon, 250 ml Halbrahm (25 % Fett) und 30 g Rapsöl',
    '1 Prise Muskatnuss, milder weisser Pfeffer und 10 g Jodsalz',
  ], { fontKey: 'F4', flaw: flawed ? '16-003' : null });

  if (flawed) {
    doc.recordMistake({
      condition: '16-003',
      page: ingList.pageIdx + 1,
      box: ingList.bbox,
      objectRef: ingList.itemNodes[0],
      where: 'Page 1 Recipe 1 ingredients bulleted list',
      why: 'The five-item bulleted ingredients list is tagged as separate plain <P> paragraphs instead of an <L> list structure.',
      repair: 'Wrap the five ingredient lines in an <L> structure element with <LI>, <Lbl>, and <LBody> children.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addHeading('Zubereitung', { level: 3, fontKey: 'F5' });
  doc.addList([
    'Schalotten und Ingwer im Rapsöl bei mittlerer Hitze 3 Minuten glasig dünsten, ohne sie zu bräunen.',
    'Kürbis- und Kartoffelwürfel zugeben, mit Gemüsebouillon ablöschen und zugedeckt 22 Minuten weich köcheln.',
    'Suppe im Hochleistungsmixer samtig pürieren, Halbrahm einrühren und mit Muskat, Pfeffer und Salz abschmecken.',
    'Bei 72 °C Kerntemperatur in vorgewärmten Suppenschalen servieren.',
  ], { ordered: true, listNumbering: 'Decimal', fontKey: 'F4' });

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Rezept 2: Zartes Kalbsragout mit Polenta-Creme (10 Portionen)', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Durch langsames Schmoren bei 135 °C entsteht ein besonders mürbes Ragout mit milder, gebundener Sauce, das auch für Bewohnerinnen und Bewohner mit reduziertem Kaudruck bestens geeignet ist.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  const cols2 = doc.addTwoColumns({
    swapTagOrder: flawed,
    leftFn: ({ x, width, parent }) => {
      doc.addHeading('Zutaten (10 Portionen)', { level: 3, fontKey: 'F5', x, maxWidth: width, parent });
      doc.addList([
        '1,5 kg Kalbsschulter, pariert und in 2,5 cm Würfel geschnitten',
        '350 g Karotten und 250 g Knollensellerie, fein gewürfelt',
        '1,2 L heller Kalbsfond und 200 ml Vollrahm',
        '400 g feiner Bramata-Maisgriess, 1,6 L Milch-Wasser-Gemisch (1:1)',
        '80 g geriebener Sbrinz, 50 g Butter, Thymian, Lorbeerblatt',
      ], { fontKey: 'F4', x, maxWidth: width, parent });
    },
    rightFn: ({ x, width, parent }) => {
      doc.addHeading('Zubereitungsschritte', { level: 3, fontKey: 'F5', x, maxWidth: width, parent });
      doc.addList([
        'Kalbfleisch trocken tupfen, in kleinen Portionen hell anbraten und mit Gemüsewürfeln in den Bräter geben.',
        'Mit Kalbsfond aufgiessen, Kräuter beifügen und im Ofen bei 135 °C zugedeckt 95 Minuten schmoren.',
        'Sauce leicht binden, mit Vollrahm verfeinern und abschmecken.',
        'Maisgriess in kochende Milch-Wasser-Mischung einrieseln, 35 Minuten sanft ausquellen und mit Butter sowie Sbrinz cremig rühren.',
      ], { ordered: true, listNumbering: 'Decimal', fontKey: 'F4', x, maxWidth: width, parent });
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '09-001',
      page: cols2.pageIdx + 1,
      box: cols2.rightDiv.bbox,
      objectRef: cols2.rightDiv,
      where: 'Page 2 Recipe 2 two-column layout ("Zutaten" left, "Zubereitungsschritte" right)',
      why: 'The right-hand preparation column <Div> precedes the left-hand ingredients column <Div> in the structure tree, breaking logical reading order.',
      repair: 'Reorder the two column <Div> elements so the left column ("Zutaten") precedes the right column ("Zubereitungsschritte").',
      personSupplies: 'Left column ("Zutaten (10 Portionen)") first, then right column ("Zubereitungsschritte")',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Rezept 3: Gedämpfter Zander auf Fenchelgemüse (10 Portionen)', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Zutaten: 1,4 kg grätenfreies Zanderfilet, 1,6 kg Fenchelknollen in feinen Streifen, 250 ml Gemüsefond, 150 ml laktosefreier Rahm, Zitronenabrieb und frischer Dill. Fenchel 12 Minuten im Fond dünsten; Zanderfilets auf gelochtem Blech bei 85 °C Dampf 9 Minuten schonend garen und mit Dillsauce anrichten.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  doc.addHeading('Rezept 4: Aprikosen-Quark-Auflauf (10 Portionen)', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Zutaten: 1,0 kg Halbfettquark, 600 g reife Aprikosen (gehäutet und halbiert), 6 Eier, 140 g Zucker, 120 g Weichweizengriess, 1 Vanilleschote und 40 g weiche Butter. Eigelb, Quark, Zucker, Vanille und Griess glatt rühren, steif geschlagenes Eiweiss unterheben, Aprikosen einlegen und im Wasserbad bei 155 °C 38 Minuten stocken lassen.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Nährwert- und Allergenübersicht pro Portion', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Die Nährwerte beziehen sich auf eine Standardportion gemäss den oben angegebenen Rezeptmengen (1/10 der Gesamtmenge). Kennzeichnungspflichtige Hauptallergene sind direkt neben den Makronährstoffen aufgeführt.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  const nutTable = doc.addTable({
    caption: 'Tabelle 1: Energie, Eiweiss, Fett und Hauptallergene der vier Rezepte (pro Portion)',
    colWidths: [137, 78, 78, 97, 97],
    fontKey: 'F4',
    headerFontKey: 'F5',
    rows: [
      {
        header: true,
        cells: [
          { text: 'Gericht', th: true, rowSpan: 2, id: 'ck-g', scope: 'Column' },
          { text: 'Nährwerte / Portion', th: true, colSpan: 2, id: 'ck-n', scope: 'Column', align: 'center' },
          { text: 'Allergene & Eignung', th: true, colSpan: 2, id: 'ck-a', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Energie (kcal)', th: true, id: 'ck-kc', headers: ['ck-n'], align: 'right' },
          { text: 'Eiweiss (g)', th: true, id: 'ck-ew', headers: ['ck-n'], align: 'right' },
          { text: 'Enthaltene Allergene', th: true, id: 'ck-al', headers: ['ck-a'] },
          { text: 'IDDSI-Stufe', th: true, id: 'ck-id', headers: ['ck-a'] },
        ],
      },
      {
        cells: [
          { text: '1. Kürbis-Ingwer-Suppe', th: true, scope: 'Row', id: 'cr-1' },
          { text: '215', headers: ['cr-1', 'ck-n', 'ck-kc'], align: 'right' },
          { text: '5,2', headers: ['cr-1', 'ck-n', 'ck-ew'], align: 'right' },
          { text: 'Milch, Sellerie', headers: ['cr-1', 'ck-a', 'ck-al'] },
          { text: 'Stufe 4 (püriert)', headers: ['cr-1', 'ck-a', 'ck-id'] },
        ],
      },
      {
        cells: [
          { text: '2. Kalbsragout & Polenta', th: true, scope: 'Row', id: 'cr-2' },
          { text: '540', headers: ['cr-2', 'ck-n', 'ck-kc'], align: 'right' },
          { text: '36,4', headers: ['cr-2', 'ck-n', 'ck-ew'], align: 'right', omitHeaders: flawed },
          { text: 'Milch, Sellerie', headers: ['cr-2', 'ck-a', 'ck-al'] },
          { text: 'Stufe 6 (weich)', headers: ['cr-2', 'ck-a', 'ck-id'] },
        ],
      },
      {
        cells: [
          { text: '3. Zander auf Fenchel', th: true, scope: 'Row', id: 'cr-3' },
          { text: '310', headers: ['cr-3', 'ck-n', 'ck-kc'], align: 'right' },
          { text: '29,8', headers: ['cr-3', 'ck-n', 'ck-ew'], align: 'right' },
          { text: 'Fisch, Milch (laktosefrei)', headers: ['cr-3', 'ck-a', 'ck-al'] },
          { text: 'Stufe 5–6', headers: ['cr-3', 'ck-a', 'ck-id'] },
        ],
      },
      {
        cells: [
          { text: '4. Aprikosen-Auflauf', th: true, scope: 'Row', id: 'cr-4' },
          { text: '295', headers: ['cr-4', 'ck-n', 'ck-kc'], align: 'right' },
          { text: '15,6', headers: ['cr-4', 'ck-n', 'ck-ew'], align: 'right' },
          { text: 'Ei, Milch, Gluten', headers: ['cr-4', 'ck-a', 'ck-al'] },
          { text: 'Stufe 5 (fein)', headers: ['cr-4', 'ck-a', 'ck-id'] },
        ],
      },
    ],
  });

  if (flawed) {
    const ambigCell = nutTable.cellNodes.find((cn) => cn.r === 3 && cn.c === 2);
    doc.recordMistake({
      condition: '15-005',
      page: nutTable.pageIdx + 1,
      box: ambigCell.bbox,
      objectRef: ambigCell.node,
      where: 'Page 4 Table 1 data cell "36,4" (protein for Kalbsragout & Polenta)',
      why: 'The data cell "36,4" under the merged multi-level header omits its /Headers attribute array, so its governing row and column headers cannot be unambiguously determined.',
      repair: 'Add /Headers [(cr-2) (ck-n) (ck-ew)] to the table attribute dictionary (/A) of the data cell "36,4".',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Tellermodell für die Seniorenernährung', { level: 2, tagType: 'RezeptTitel', fontKey: 'F5', accentBar: true });
  doc.addParagraph(
    'Beim Anrichten der Hauptmahlzeiten orientiert sich die Küche der Seniorenresidenz Sonnenhalde am ausgewogenen Drei-Komponenten-Modell: 40 Prozent Gemüse oder Salat, 35 Prozent hochwertige Eiweisskomponente (erhöhter Bedarf im Alter) und 25 Prozent Sättigungsbeilage.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  const plateFig = doc.addVectorFigure({
    height: 155,
    tagType: flawed ? 'P' : 'Figure',
    alt: 'Schematisches Tellermodell für die Seniorenernährung als proportional geteilter Balken: 40 % Gemüse und Salat (olivgrün), 35 % Eiweisskomponente wie Fleisch, Fisch, Ei oder Milchprodukte (terrakotta), 25 % Stärkebeilage wie Polenta, Kartoffeln oder Griess (ocker).',
    caption: 'Abbildung 1: Empfohlene Anteile der drei Tellerkomponenten bei Hauptmahlzeiten in der Residenz Sonnenhalde.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.98 0.96 0.94 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.84 0.78 0.73 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      const bx = x + 28, by = y + 58, bw = w - 56, bh = 46;
      const w1 = bw * 0.40, w2 = bw * 0.35, w3 = bw * 0.25;
      p.pushOp(`q 0.40 0.44 0.17 rg ${fmtNum(bx)} ${fmtNum(by)} ${fmtNum(w1)} ${fmtNum(bh)} re f Q`);
      p.pushOp(`q 0.63 0.25 0.13 rg ${fmtNum(bx + w1)} ${fmtNum(by)} ${fmtNum(w2)} ${fmtNum(bh)} re f Q`);
      p.pushOp(`q 0.76 0.56 0.18 rg ${fmtNum(bx + w1 + w2)} ${fmtNum(by)} ${fmtNum(w3)} ${fmtNum(bh)} re f Q`);

      p.pushOp(`BT /F5 9 Tf 1 1 1 rg ${fmtNum(bx + 18)} ${fmtNum(by + 19)} Td ${b.encode('F5', '40 % Gemüse & Salat')} Tj ET`);
      p.pushOp(`BT /F5 9 Tf 1 1 1 rg ${fmtNum(bx + w1 + 14)} ${fmtNum(by + 19)} Td ${b.encode('F5', '35 % Eiweiss')} Tj ET`);
      p.pushOp(`BT /F5 9 Tf 1 1 1 rg ${fmtNum(bx + w1 + w2 + 12)} ${fmtNum(by + 19)} Td ${b.encode('F5', '25 % Stärke')} Tj ET`);

      p.pushOp(`BT /F4 8.4 Tf 0.25 0.22 0.20 rg ${fmtNum(bx)} ${fmtNum(y + 24)} Td ${b.encode('F4', 'Richtwert pro Hauptmahlzeit: 450–550 kcal, mindestens 25 g hochwertiges Eiweiss.')} Tj ET`);
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '13-001',
      page: plateFig.pageIdx + 1,
      box: plateFig.bbox,
      objectRef: plateFig.figNode,
      where: 'Page 5 Figure 1 (proportional plate-balance diagram)',
      why: 'The meaningful vector graphic for Figure 1 is tagged as a <P> element instead of a <Figure> tag.',
      repair: 'Change the structure element type of Figure 1 from <P> to <Figure> while retaining its /Alt description.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  doc.addParagraph(
    'Rückfragen zu Spezialdiäten, Texturanpassungen und Allergien beantwortet die Küchenleitung (Tel. intern 204) täglich zwischen 09:00 und 11:00 Uhr.',
    { fontKey: 'F4', tagType: 'ZutatAbsatz' }
  );

  return doc.finalize();
}
