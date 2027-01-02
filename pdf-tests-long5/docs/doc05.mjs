import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC05_META = {
  documentId: 'doc05',
  language: 'fr-CH',
  correctFile: 'f7g2m9d4.pdf',
  flawedFile: 'p1x8r4n6.pdf',
};

export function buildDoc05(isFlawed) {
  const title = 'Plan d\u2019alerte crue — Bassin de la Rivière Dorine';
  const pdf = new PdfDocument({
    title,
    description: 'Plan communal et régional d\u2019alerte, de surveillance hydrométrique et d\u2019évacuation pour le bassin de la Rivière Dorine.',
    creator: 'Service de Protection Civile, Dorine-Ville',
    lang: 'fr-CH',
    seed: isFlawed ? 'doc05-v-b' : 'doc05-v-a',
    compressedObjects: true,
    parentTreeKids: true,
    unusedParentTreeKey: !isFlawed, // valid trap in correct version
    omitDisplayDocTitle: isFlawed,  // Mistake 1 (07-001): ViewerPreferences omits DisplayDocTitle
    createDate: '2026-10-05T07:45:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [44, 62, 78],
    accentLight: [236, 240, 244],
    headerText: 'Bassin de la Rivière Dorine · Plan d\u2019alerte crue',
    footerLeft: 'Service de Protection Civile · Avenue du Pont 5 · 1692 Dorine-Ville',
    pageWord: 'Page',
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '07-001',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog ViewerPreferences dictionary',
      why: 'The ViewerPreferences dictionary of the Catalog does not contain a DisplayDocTitle entry.',
      repair: 'Add /DisplayDocTitle true to the ViewerPreferences dictionary in the Catalog.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Nested Form XObject for decorative civil-protection warning emblem
  const innerWaveRef = pdf.addFormXObject('RiverWave', {
    bbox: [0, 0, 32, 32],
    ops: [
      'q',
      `${rgb(198, 122, 24)} rg`,
      '16 28 m 4 6 l 28 6 l h f',
      '1 1 1 RG 1.6 w',
      '10 11 m 16 14 l 22 11 l S',
      '10 16 m 16 19 l 22 16 l S',
      'Q',
    ],
  });
  pdf.addFormXObject('AlertBadge', {
    bbox: [0, 0, 40, 40],
    extraXObjects: new Map([['RiverWave', innerWaveRef]]),
    ops: [
      'q',
      '0.95 0.96 0.97 rg 0 0 40 40 re f',
      '0.20 0.28 0.35 RG 0.8 w 0.5 0.5 39 39 re S',
      '1 0 0 1 4 4 cm /RiverWave Do',
      'Q',
    ],
  });

  // PAGE 1: Cover Banner & Scope
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Plan d\u2019alerte crue — Rivière Dorine',
    subtitle: 'Seuils hydrométriques, zones d\u2019inondation et consignes d\u2019évacuation',
    metaLine: 'Révision 2026 · État-major régional Dorine-Ville · Stations Pont-des-Aulnes, Moulin-Haut et Écluse-Sud',
    height: 92,
  });
  L.ops().push('/Artifact BMC', 'q', '1 0 0 1 495 752 cm', '/AlertBadge Do', 'Q', 'EMC');

  L.drawHeading('1. Objet et périmètre hydrologique', { level: 2, underline: true });
  L.drawParagraph(
    'Ce plan définit la chaîne d\u2019alerte et les mesures de protection applicables aux quatre communes riveraines de la Rivière Dorine sur un tronçon de vingt-six kilomètres. Le bassin versant couvre 310 kilomètres carrés et présente des crues rapides lors d\u2019épisodes orageux ou de fonte nivale prolongée.'
  );
  L.drawParagraph(
    'Trois stations automatiques transmettent toutes les dix minutes la hauteur d\u2019eau et le débit instantané au poste de commandement de Dorine-Ville. En anglais technique hydrologique, la courbe d\u2019évolution du débit est désignée par le terme Flash Flood Hydrograph et sert à anticiper l\u2019arrivée du pic de crue deux à quatre heures à l\u2019avance.',
    { inlineForeign: { phrase: 'Flash Flood Hydrograph', lang: 'en-GB' } }
  );

  L.drawCalloutBox({
    title: 'En cas de sirène d\u2019alarme générale, écoutez immédiatement la radio régionale.',
    body: 'N\u2019encombrez pas les lignes d\u2019urgence 118 ou 117 pour de simples demandes d\u2019information. Les bulletins actualisés sont diffusés toutes les quinze minutes sur la fréquence FM 94.6 et sur le portail régional.',
    boldLeadIn: true,
  });

  // PAGE 2: 5-Level Danger Scale Table (15-005 flaw: ambiguous cell header) + Color-coded badge (04-001 flaw)
  L.newPage();
  L.drawHeading('2. Échelle de danger et seuils hydrométriques', { level: 2, underline: true });
  L.drawParagraph(
    'Le déclenchement des mesures suit une échelle harmonisée à cinq degrés. Chaque niveau correspond à des seuils précis de débit (m³/s) mesurés aux stations de Pont-des-Aulnes (amont) et d\u2019Écluse-Sud (aval).',
    { inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 2 (04-001): Color-coded alert badge where color conveys "Niveau 4 — Danger fort"
  // Correct version tags the badge with ActualText conveying the full meaning; flawed version leaves only "N4" without meaning of red color!
  L.ensureSpace(32);
  const badgePage = L.page.index + 1;
  const badgeTop = L.y + 12;
  const badgeBot = L.y - 8;
  const badgeElem = pdf.createStructElem('P', {
    actualText: isFlawed
      ? null
      : 'Indicateur rouge de référence : Niveau 4 — Danger fort, déclenchement de l\u2019évacuation préventive en zone basse.',
  });
  pdf.appendChild(pdf.structRoot, badgeElem);
  const mBadge = pdf.allocMcid(L.page, badgeElem);
  L.ops().push(`/P << /MCID ${mBadge} >> BDC`);
  L.ops().push('q');
  L.ops().push(`${rgb(186, 36, 36)} rg`);
  L.ops().push(`${L.marginL.toFixed(2)} ${badgeBot.toFixed(2)} 34 18 re f`);
  L._emitTextOps(L.ops(), 'F2', 9.2, L.marginL + 10, L.y - 2, 'N4', [255, 255, 255]);
  L._emitTextOps(L.ops(), 'F1', 9.5, L.marginL + 42, L.y - 2, 'Seuil critique d\u2019évacuation préventive en zone riveraine basse (référence tableau 1).', [28, 34, 40]);
  L.ops().push('Q');
  L.ops().push('EMC');
  L.y -= 24;
  if (isFlawed) {
    mistakes.push({
      condition: '04-001',
      page: badgePage,
      box: [L.marginL, badgeBot, L.marginL + 440, badgeTop].map((n) => Math.round(n * 100) / 100),
      object: badgeElem.num,
      where: 'Page 2, red "N4" danger-level indicator badge above Tableau 1',
      why: 'The red badge conveys danger severity ("Niveau 4 — Danger fort") visually by color and shorthand, but the structure element lacks ActualText or Alt expressing that meaning.',
      repair: 'Add an ActualText entry to the badge structure element stating the full meaning conveyed by the red indicator ("Niveau 4 — Danger fort...").',
      personSupplies: 'Indicateur rouge de référence : Niveau 4 — Danger fort, déclenchement de l\u2019évacuation préventive en zone basse.',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // Mistake 3 (15-005): Ambiguous cell header in complex merged-cell table (wrong /Headers IDs on a data cell)
  const scaleTable = L.drawTable({
    caption: 'Tableau 1 : Seuils de débit (m³/s) et mesures par degré de danger sur la Rivière Dorine.',
    colWidths: [110, 80, 80, 217],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Degré de danger', isHeader: true, scope: 'Column', rowSpan: 2, id: 'd-deg' },
          { text: 'Débit critique (m³/s)', isHeader: true, scope: 'Column', colSpan: 2, id: 'd-deb', align: 'center' },
          { text: 'Mesures opérationnelles principales', isHeader: true, scope: 'Column', rowSpan: 2, id: 'd-mes' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Pont-des-Aulnes', isHeader: true, scope: 'Column', id: 'd-pda', align: 'right' },
          { text: 'Écluse-Sud', isHeader: true, scope: 'Column', id: 'd-ecl', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Niveau 1 (Faible)', isHeader: true, scope: 'Row', id: 'r-n1' },
          { text: '< 45', align: 'right', headers: ['d-deb', 'd-pda', 'r-n1'] },
          { text: '< 70', align: 'right', headers: ['d-deb', 'd-ecl', 'r-n1'] },
          { text: 'Surveillance hydrométrique normale.', headers: ['d-mes', 'r-n1'] },
        ],
      },
      {
        cells: [
          { text: 'Niveau 2 (Limité)', isHeader: true, scope: 'Row', id: 'r-n2' },
          { text: '45 – 75', align: 'right', headers: ['d-deb', 'd-pda', 'r-n2'] },
          { text: '70 – 115', align: 'right', headers: ['d-deb', 'd-ecl', 'r-n2'] },
          { text: 'Fermeture des sentiers de berge et contrôle des grilles.', headers: ['d-mes', 'r-n2'] },
        ],
      },
      {
        cells: [
          { text: 'Niveau 3 (Marqué)', isHeader: true, scope: 'Row', id: 'r-n3' },
          { text: '76 – 110', align: 'right', headers: ['d-deb', 'd-pda', 'r-n3'] },
          { text: '116 – 165', align: 'right', headers: ['d-deb', 'd-ecl', 'r-n3'] },
          { text: 'Pose des batardeaux mobiles et mise en alerte des pompiers.', headers: ['d-mes', 'r-n3'] },
        ],
      },
      {
        cells: [
          { text: 'Niveau 4 (Fort)', isHeader: true, scope: 'Row', id: 'r-n4' },
          { text: '111 – 150', align: 'right', headers: ['d-deb', 'd-pda', 'r-n4'] },
          { text: '166 – 220', align: 'right', headers: ['d-deb', 'd-ecl', 'r-n4'], flawWrongHeaders: isFlawed ? ['d-pda', 'r-n3'] : null },
          { text: 'Évacuation préventive de la zone basse et coupure gaz/électricité.', headers: ['d-mes', 'r-n4'] },
        ],
      },
      {
        cells: [
          { text: 'Niveau 5 (Très fort)', isHeader: true, scope: 'Row', id: 'r-n5' },
          { text: '> 150', align: 'right', headers: ['d-deb', 'd-pda', 'r-n5'] },
          { text: '> 220', align: 'right', headers: ['d-deb', 'd-ecl', 'r-n5'] },
          { text: 'Alarme générale par sirènes, évacuation obligatoire de tout le fond de vallée.', headers: ['d-mes', 'r-n5'] },
        ],
      },
    ],
  });
  if (isFlawed && scaleTable.flawHits.length > 0) {
    const hit = scaleTable.flawHits[0];
    mistakes.push({
      condition: '15-005',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Tableau 1 data cell "166 – 220" in row "Niveau 4 (Fort)" under column "Écluse-Sud"',
      why: 'The Headers attribute of this cell references wrong header IDs ("d-pda" and "r-n3") instead of ("d-deb", "d-ecl", "r-n4"), making its header association ambiguous and incorrect.',
      repair: 'Update the /Headers array of cell "166 – 220" to [(d-deb) (d-ecl) (r-n4)].',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 3: Hydrograph Vector Chart placed at wrong position in tree in flawed version (09-001)
  L.newPage();
  L.drawHeading('3. Hydrogramme de référence (station Écluse-Sud)', { level: 2, underline: true });
  L.drawParagraph(
    'L\u2019hydrogramme ci-dessous retrace le scénario de crue centennale modélisé à la station Écluse-Sud sur vingt-quatre heures : le débit passe de 55 m³/s à T+0 h à un pic de 195 m³/s (Niveau 4, seuil 166–220 m³/s) à T+12 h, avant de redescendre à 85 m³/s à T+24 h.'
  );

  // Mistake 4 (09-001): Picture placed at the very end of the document structure tree instead of page 3!
  const hydroFig = L.drawFigure({
    width: 460,
    height: 180,
    attachToParent: !isFlawed, // In flawed version, we will append it at the very end of page 7!
    alt: 'Hydrogramme de crue de référence à Écluse-Sud : 55 m³/s à 0 h, 110 m³/s à 6 h, pic de 195 m³/s à 12 h (dans la bande Niveau 4 de 166 à 220 m³/s), 140 m³/s à 18 h et 85 m³/s à 24 h.',
    caption: 'Figure 1 : Évolution horaire modélisée du débit à Écluse-Sud (m³/s) et bande de Niveau 4 (166–220 m³/s).',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.97 0.98 0.99 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.72 0.78 0.84 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      const x0 = x + 52;
      const y0 = y + 32;
      const plotW = w - 74;
      const plotH = h - 60;

      // Danger Level 4 shaded band (166–220 out of 240 m3/s)
      const bandY1 = y0 + (166 / 240) * plotH;
      const bandY2 = y0 + (220 / 240) * plotH;
      o.push('0.98 0.88 0.88 rg');
      o.push(`${x0.toFixed(2)} ${bandY1.toFixed(2)} ${plotW.toFixed(2)} ${(bandY2 - bandY1).toFixed(2)} re f`);
      L._emitTextOps(o, 'F2', 7.5, x0 + plotW - 98, bandY1 + 5, 'Zone Niveau 4 (166–220)', [168, 34, 34]);

      // Axes
      o.push('0.30 0.36 0.42 RG 0.9 w');
      o.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m ${(x0 + plotW).toFixed(2)} ${y0.toFixed(2)} l S`);
      o.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m ${x0.toFixed(2)} ${(y0 + plotH).toFixed(2)} l S`);

      // Y ticks
      for (const val of [0, 60, 120, 180, 240]) {
        const ty = y0 + (val / 240) * plotH;
        L._emitTextOps(o, 'F1', 7.5, x + 18, ty - 2, `${val}`, [82, 92, 102]);
      }

      // Line curve points: (0h,55), (6h,110), (12h,195), (18h,140), (24h,85)
      const pts = [
        { hr: 0, q: 55 },
        { hr: 6, q: 110 },
        { hr: 12, q: 195 },
        { hr: 18, q: 140 },
        { hr: 24, q: 85 },
      ];
      o.push(`${rgb(44, 62, 78)} RG 2.0 w`);
      pts.forEach((p, idx) => {
        const px = x0 + (p.hr / 24) * plotW;
        const py = y0 + (p.q / 240) * plotH;
        o.push(`${px.toFixed(2)} ${py.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`);
      });
      o.push('S');
      pts.forEach((p) => {
        const px = x0 + (p.hr / 24) * plotW;
        const py = y0 + (p.q / 240) * plotH;
        o.push(`${rgb(186, 36, 36)} rg`);
        o.push(`${(px - 3).toFixed(2)} ${(py - 3).toFixed(2)} 6 6 re f`);
        L._emitTextOps(o, 'F2', 7.8, px - 10, py + 7, `${p.q}`, [44, 62, 78]);
        L._emitTextOps(o, 'F1', 7.8, px - 8, y0 - 12, `T+${p.hr}h`, [70, 80, 90]);
      });
      L._emitTextOps(o, 'F2', 9.0, x0, y + h - 18, 'Débit horaire à Écluse-Sud (m³/s)', [44, 62, 78]);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '09-001',
      page: hydroFig.page,
      box: hydroFig.box.map((n) => Math.round(n * 100) / 100),
      object: hydroFig.elem.num,
      where: 'Page 3, hydrograph Figure 1 placed at the very end of the Document structure tree after page 7',
      why: 'The Figure element for the hydrograph on page 3 is appended at the end of the structure tree after page 7 content, breaking logical reading order.',
      repair: 'Move the Figure structure element into its logical position on page 3 directly after the section 3 introductory paragraph.',
      personSupplies: 'Directly after the section 3 introductory paragraph on page 3.',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // PAGE 4: Evacuation Route Schematic Figure missing Alt (13-004 flaw)
  L.newPage();
  L.drawHeading('4. Zones d\u2019évacuation et itinéraires de repli', { level: 2, underline: true });
  L.drawParagraph(
    'Deux points de rassemblement hors zone inondable accueillent les habitants évacués : le Gymnase du Coteau au nord (capacité 380 personnes, altitude 512 m) et la Salle Polyvalente des Chênes au sud (capacité 260 personnes, altitude 508 m).'
  );

  // Mistake 5 (13-004): Figure missing Alt text!
  const evacFig = L.drawFigure({
    width: 460,
    height: 175,
    alt: 'Schéma des itinéraires d\u2019évacuation de Dorine-Ville : la Rivière Dorine traverse le centre d\u2019ouest en est ; la zone basse riveraine évacue vers le nord au Gymnase du Coteau (380 places) et vers le sud à la Salle des Chênes (260 places).',
    omitAlt: isFlawed,
    caption: 'Figure 2 : Itinéraires d\u2019évacuation balisés vers les deux centres d\u2019accueil hors zone de crue.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.97 0.98 0.97 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.70 0.76 0.74 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      // River band across middle
      o.push(`${rgb(56, 126, 184)} rg`);
      o.push(`${(x + 14).toFixed(2)} ${(y + 76).toFixed(2)} ${(w - 28).toFixed(2)} 22 re f`);
      L._emitTextOps(o, 'F2', 8.8, x + 175, y + 84, 'RIVIÈRE DORINE  >>>', [255, 255, 255]);
      // Flood zone bands
      o.push('0.96 0.88 0.84 rg');
      o.push(`${(x + 14).toFixed(2)} ${(y + 98).toFixed(2)} ${(w - 28).toFixed(2)} 18 re f`);
      o.push(`${(x + 14).toFixed(2)} ${(y + 58).toFixed(2)} ${(w - 28).toFixed(2)} 18 re f`);
      L._emitTextOps(o, 'F1', 7.8, x + 22, y + 104, 'Zone inondable rive nord', [140, 48, 36]);
      L._emitTextOps(o, 'F1', 7.8, x + 22, y + 64, 'Zone inondable rive sud', [140, 48, 36]);
      // North shelter box
      o.push(`${rgb(44, 62, 78)} rg`);
      o.push(`${(x + 130).toFixed(2)} ${(y + 130).toFixed(2)} 200 32 re f`);
      L._emitTextOps(o, 'F2', 8.6, x + 144, y + 148, 'Gymnase du Coteau (Nord · 512 m)', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 7.8, x + 175, y + 136, 'Capacité : 380 personnes', [225, 234, 242]);
      // South shelter box
      o.push(`${rgb(44, 62, 78)} rg`);
      o.push(`${(x + 130).toFixed(2)} ${(y + 14).toFixed(2)} 200 32 re f`);
      L._emitTextOps(o, 'F2', 8.6, x + 144, y + 32, 'Salle des Chênes (Sud · 508 m)', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 7.8, x + 175, y + 20, 'Capacité : 260 personnes', [225, 234, 242]);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '13-004',
      page: evacFig.page,
      box: evacFig.box.map((n) => Math.round(n * 100) / 100),
      object: evacFig.objNum,
      where: 'Page 4, evacuation schematic Figure 2',
      why: 'The Figure structure element has neither an Alt nor an ActualText entry.',
      repair: 'Add a descriptive /Alt attribute to the Figure structure element summarizing the river flood zones and the two evacuation shelters.',
      personSupplies: 'Schéma des itinéraires d\u2019évacuation de Dorine-Ville : la Rivière Dorine traverse le centre ; évacuation au nord vers le Gymnase du Coteau (380 places) et au sud vers la Salle des Chênes (260 places).',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 5: Ordered Emergency Checklist (16-002 flaw) + Tagged Content Inside Artifact (01-004 flaw)
  L.newPage();
  L.drawHeading('5. Consignes graduées pour la population riveraine', { level: 2, underline: true });

  // Mistake 6 (01-004): Tagged content nested inside Artifact BMC..EMC
  const insideArt = L.drawParagraph(
    'Dès l\u2019annonce d\u2019un Niveau 3, les habitants des rez-de-chaussée situés dans le périmètre rouge doivent mettre à l\u2019abri leurs documents d\u2019identité, leurs médicaments courants et leurs appareils électriques mobiles aux étages supérieurs.',
    { tagInsideArtifact: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '01-004',
      page: insideArt.page,
      box: insideArt.box.map((n) => Math.round(n * 100) / 100),
      object: insideArt.objNum,
      where: 'Page 5, introductory paragraph under section 5',
      why: 'The tagged paragraph marked-content sequence (/P << /MCID ... >> BDC) is erroneously nested inside an /Artifact BMC ... EMC block.',
      repair: 'Remove the enclosing /Artifact BMC ... EMC wrapper around the tagged paragraph content.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawHeading('Ordre impératif des actions en cas d\u2019évacuation (Niveau 4)', { level: 3 });
  // Mistake 7 (16-002): Ordered list has ListNumbering /Disc instead of /Decimal
  const checklist = L.drawList(
    [
      'Couper le disjoncteur électrique principal et fermer la vanne d\u2019arrivée du gaz avant de quitter le logement.',
      'Prendre le sac d\u2019urgence contenant pièces d\u2019identité, médicaments pour 72 heures, lampe de poche et eau potable.',
      'Ne jamais descendre dans les caves ou parkings souterrains déjà envahis par l\u2019eau.',
      'Rejoindre à pied le point de rassemblement de votre rive en suivant les panneaux orange numérotés.',
      'S\u2019enregistrer auprès du poste d\u2019accueil afin que l\u2019état-major confirme l\u2019évacuation complète du secteur.',
    ],
    {
      ordered: true,
      listNumbering: isFlawed ? 'Disc' : 'Decimal',
    }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '16-002',
      page: checklist.page,
      box: checklist.box.map((n) => Math.round(n * 100) / 100),
      object: checklist.objNum,
      where: 'Page 5, numbered 1–5 emergency evacuation checklist',
      why: 'The ordered list uses /ListNumbering /Disc instead of /Decimal (one of the valid ordered values).',
      repair: 'Change /ListNumbering on the L structure element from /Disc to /Decimal.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 6: After-Flood Procedure & Footnote
  L.newPage();
  L.drawHeading('6. Retour à domicile et remise en service après crue', { level: 2, underline: true });
  L.drawParagraph(
    'Le retour dans les bâtiments évacués n\u2019est autorisé qu\u2019après levée officielle de l\u2019ordre d\u2019évacuation par la commune et contrôle de la stabilité des ponts et berges par les ingénieurs civils.'
  );
  L.drawParagraph(
    'Avant toute remise sous tension d\u2019une installation électrique ayant été immergée, un contrôle par une entreprise agréée est obligatoire. L\u2019eau du réseau communal doit être bouillie pendant cinq minutes jusqu\u2019à publication de l\u2019analyse bactériologique conforme.'
  );
  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 140, 150], spaceBefore: 16, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Les seuils hydrométriques sont révisés tous les cinq ans sur la base des séries de mesures de l\u2019Office régional des eaux (rapport hydrologique Dorine 2025).',
    { id: 'fn-dorine-1' }
  );

  // PAGE 7: Emergency Contacts & Links
  L.newPage();
  L.drawHeading('7. Numéros utiles et portails d\u2019information', { level: 2, underline: true });
  L.drawParagraph(
    'Les relevés hydrométriques en direct et la carte interactive des secteurs d\u2019alerte sont consultables en permanence sur le portail du bassin de la Dorine.'
  );
  L.drawLinkLine({
    prefix: 'Carte d\u2019alerte et niveaux en direct :',
    linkText: 'https://dorine-alerte.example/crue',
    uri: 'https://dorine-alerte.example/crue',
    contents: 'Consulter les niveaux hydrométriques en direct de la Rivière Dorine',
  });
  L.drawLinkLine({
    prefix: 'Inscription aux alertes SMS communales :',
    linkText: 'https://dorine-alerte.example/sms',
    uri: 'https://dorine-alerte.example/sms',
    contents: 'S\u2019inscrire gratuitement aux alertes SMS crue de Dorine-Ville',
  });

  // In flawed version, attach the page-3 hydrograph Figure at the very end of the Document tree!
  if (isFlawed) {
    pdf.appendChild(pdf.structRoot, hydroFig.elem);
  }

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
