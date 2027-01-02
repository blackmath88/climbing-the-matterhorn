import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc10',
  slug: 'northbridge-newsletter',
  language: 'en',
  title: 'Northbridge Botanical Garden — Seasonal Dispatch (Spring 2027)',
};

const FLAWS = {
  f_11_001: {
    condition: '11-001',
    where: 'Catalog dictionary (Lang entry omitted)',
    why: 'No natural language is declared on the Catalog or ancestor structure elements, so the language of page text cannot be determined.',
    repair: 'Add /Lang (en) to the Catalog dictionary.',
    personSupplies: 'en',
    evidenceNeeded: 'file',
    acceptAlso: ['11-002', '11-006'],
  },
  f_09_001: {
    condition: '09-001',
    where: 'Page 2, main feature article ("Alpine Rockery Restoration") and right sidebar ("Quick Visitor Hours")',
    why: 'The right sidebar section appears before the main feature article in the structure tree, breaking logical reading order.',
    repair: 'Reorder the two Sect structure elements so the main feature column precedes the sidebar box.',
    personSupplies: 'Main feature article before right sidebar box',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_13_006: {
    condition: '13-006',
    where: 'Page 3, spring tulip & iris bloom-count bar chart',
    why: 'Each individual bar of the chart is tagged as a separate Figure element instead of grouping the chart as a single Figure.',
    repair: 'Combine the chart frame, axes, labels, and all four bars into a single Figure structure element with one comprehensive Alt attribute.',
    personSupplies: 'Bar chart of 2027 spring bulb plantings: Tulips 14 200, Daffodils 9 800, Alliums 5 400, Irises 3 600 (total 33 000 bulbs).',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['13-001'],
  },
  f_14_007: {
    condition: '14-007',
    where: 'Page 4, section heading "Glasshouse Propagation Notes"',
    why: 'The document uses numbered headings (H1, H2, H3) elsewhere, but this heading uses an unnumbered H tag.',
    repair: 'Change the structure element type from H to H2 so heading syntax is consistent across the document.',
    personSupplies: 'Heading level H2',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_14_001: {
    condition: '14-001',
    where: 'Page 6, visual section heading "Seed Exchange & Propagator Clinic"',
    why: 'The visual section heading is tagged as P instead of H2.',
    repair: 'Change the structure element type from P to H2.',
    personSupplies: 'Heading level H2',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006', '09-003'],
  },
  f_31_028: {
    condition: '31-028',
    where: 'Embedded Type 0 font LiberationSerif-Regular ToUnicode CMap (glyph for letter "Z")',
    why: 'The ToUnicode CMap maps a used glyph to Unicode value U+0000 (zero).',
    repair: 'Correct the ToUnicode CMap entry for the glyph so it maps to its actual Unicode code point U+005A ("Z").',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['10-001'],
  },
};

export function buildDoc10(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Northbridge Botanical Garden Trust',
    language: 'en',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 66, bottom: 56, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: false,
      multiStream: true,
      splitTextRuns: true,
      parentTreeKids: true,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Northbridge Botanical Garden — Seasonal Dispatch',
        rightLabel: 'Issue 42 · Spring 2027',
        footerLeft: 'Northbridge Botanical Garden Trust · Meadow Road 8 · Northbridge',
        pageWord: 'Page',
        ofWord: 'of',
        accentColor: '#3B5E2B',
      }),
  });

  doc._metaMistakes = [];
  if (doc.hasFlaw('f_11_001')) {
    doc.metaOverrides.lang = '';
    doc._metaMistakes.push({ flawKey: 'f_11_001', target: 'catalog' });
  }

  // Flaw 31-028: map glyph for 'Z' in serif font to U+0000 in ToUnicode CMap (pixels 100% identical!)
  if (doc.hasFlaw('f_31_028')) {
    const zGid = fonts.serif.gidForCodePoint('Z'.codePointAt(0));
    doc.fontRegs.serif.zeroToUnicodeGid = zGid;
    doc.recordMistake('f_31_028', {
      page: 1,
      box: [50, 620, 545.28, 700],
      object: doc.fontRegs.serif.objId,
    });
  }

  // --- PAGE 1: Masthead & Spring Editorial ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#3B5E2B')} 50 734 495.28 58 re f Q`);
    ops.push(`q ${rgbFill('#EDF3E8')} 50 704 495.28 30 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('NORTHBRIDGE BOTANICAL GARDEN TRUST · MEMBER NEWSLETTER', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#D4E6C8',
    x: 62,
    width: 470,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Seasonal Dispatch — Spring 2027 (Issue 42)', {
    font: 'serifBold',
    fontSize: 19,
    lineHeight: 23,
    color: '#FFFFFF',
    x: 62,
    width: 470,
    spaceBefore: 0,
    spaceAfter: 12,
  });
  doc.addParagraph('Curator’s Notes · Bulb Census · Volunteer Roster · Propagation Workshops · April – June 2027', {
    font: 'sans',
    fontSize: 8.5,
    lineHeight: 12,
    color: '#2F4A22',
    x: 62,
    width: 470,
    spaceAfter: 16,
  });
  doc.cursorY = 684;

  doc.addParagraph(
    'Zinnia trays, hardy primulas, and thirty-three thousand autumn-planted bulbs are waking across Northbridge Botanical Garden after a brisk but snow-rich winter. Our curatorial team welcomes members back for a full season of open-air walks, rainwater harvesting demonstrations, and heritage seed exchanges.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addParagraph([
    { text: 'Inside the restored south conservatory—modelled on a nineteenth-century Italian ' },
    { text: 'aranciera', lang: 'it', font: 'serifItalic' },
    { text: '—our dwarf citrus collection is now in fragrant blossom. Outside, the newly clipped box-free herb ' },
    { text: 'parterre', lang: 'fr', font: 'serifItalic' },
    { text: ' replaces blight-prone shrubs with hardy germander and culinary thyme.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addHeading(2, 'Spring Highlights at a Glance', { color: '#3B5E2B', accentBarColor: '#3B5E2B' });
  doc.addTable(
    [
      ['Date (2027)', 'Event', 'Location', 'Booking'],
      ['10 April', 'Dawn Birdsong & Woodland Walk', 'East Gate Meadow', 'Free for members'],
      ['24 April', 'Tulip & Allium Photography Morning', 'South Lawn Beds', 'Pre-register online'],
      ['8 May', 'Rainwater Cistern & Mulch Clinic', 'Compost Yard', 'GBP 8.00 materials'],
      ['29 May', 'Annual Heritage Seed Exchange', 'Timber Pavilion', 'Open drop-in'],
    ],
    {
      headerBg: '#3B5E2B',
      stripeBg: '#EDF3E8',
      colWidths: [82, 185, 118, 110.28],
    }
  );

  // --- PAGE 2: Main Feature + Shaded Sidebar Box (with Flaw 09-001 reversed reading order!) ---
  doc.addPage();
  const p2TopY = doc.cursorY;

  const mainSect = doc.createStructElem('Sect', doc.docStruct);
  const sideSect = doc.createStructElem('Sect', doc.docStruct);

  // Left main column (width 310pt)
  doc.currentContainer = mainSect;
  doc.addHeading(2, 'Alpine Rockery Restoration Completed', {
    color: '#3B5E2B',
    accentBarColor: '#3B5E2B',
    x: 50,
    width: 310,
    spaceBefore: 0,
  });
  doc.addParagraph(
    'Over the past fourteen months, stone masons and horticulturists rebuilt the upper limestone scree slope above the fern dell. Ninety tonnes of local weathered dolomitic stone were hand-laid to form deep cool crevices suited to saxifrages, gentians, and dwarf campanulas.',
    { font: 'serif', fontSize: 9.8, x: 50, width: 310 }
  );
  doc.addParagraph(
    'Improved gravel drainage channels now divert heavy spring cloudbursts away from root crowns, reducing winter rot losses by more than half compared with previous seasons. Thirty-eight newly propagated alpine accessions were planted out in late March.',
    { font: 'serif', fontSize: 9.8, x: 50, width: 310 }
  );
  doc.addParagraph(
    'Accessible level timber boardwalks skirt the western rim of the rockery so visitors using mobility scooters or pushchairs can inspect cushion plants at close range without climbing steps.',
    { font: 'serif', fontSize: 9.8, x: 50, width: 310 }
  );
  const p2MainBottom = doc.cursorY;

  // Right shaded sidebar box (x: 378, width: 167.28)
  const sideBoxH = 260;
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#EDF3E8')} 378 ${fmtNum(p2TopY - sideBoxH)} 167.28 ${fmtNum(sideBoxH)} re f Q`);
    ops.push(`q 0.8 w ${rgbStroke('#3B5E2B')} 378 ${fmtNum(p2TopY - sideBoxH)} 167.28 ${fmtNum(sideBoxH)} re S Q`);
  });

  doc.currentContainer = sideSect;
  doc.cursorY = p2TopY - 12;
  doc.addHeading(3, 'Quick Visitor Hours', {
    color: '#3B5E2B',
    x: 388,
    width: 147,
    spaceBefore: 0,
    spaceAfter: 6,
  });
  doc.addParagraph(
    'Garden Grounds:\nDaily 09:00 – 19:00 (last entry 18:15).',
    { font: 'sans', fontSize: 9, x: 388, width: 147, spaceAfter: 8 }
  );
  doc.addParagraph(
    'Conservatory & Fern House:\nDaily 10:00 – 17:30.',
    { font: 'sans', fontSize: 9, x: 388, width: 147, spaceAfter: 8 }
  );
  doc.addParagraph(
    'Garden Tea Room:\nTue – Sun 10:00 – 16:45 (hot lunches from 12:00).',
    { font: 'sans', fontSize: 9, x: 388, width: 147, spaceAfter: 8 }
  );
  doc.addParagraph(
    'Plant Sales Bench:\nOpen Thu – Sun beside East Gate.',
    { font: 'sans', fontSize: 9, x: 388, width: 147, spaceAfter: 8 }
  );

  doc.currentContainer = doc.docStruct;
  doc.cursorY = Math.min(p2MainBottom, p2TopY - sideBoxH) - 16;

  // Apply Flaw 09-001: swap sideSect before mainSect in docStruct.kids
  if (doc.hasFlaw('f_09_001')) {
    const kids = doc.docStruct.kids;
    const iMain = kids.findIndex((k) => k.kind === 'elem' && k.elem === mainSect);
    const iSide = kids.findIndex((k) => k.kind === 'elem' && k.elem === sideSect);
    if (iMain >= 0 && iSide >= 0 && iMain < iSide) {
      const tmp = kids[iMain];
      kids[iMain] = kids[iSide];
      kids[iSide] = tmp;
      doc.recordMistake('f_09_001', {
        page: 2,
        box: [50, p2MainBottom, 545.28, p2TopY],
        object: sideSect.id,
      });
    }
  }

  // --- PAGE 3: Spring Bulb Census Chart (with Flaw 13-006 individual bars tagged as separate Figures!) ---
  doc.addPage();
  doc.addHeading(2, '2027 Spring Bulb Census', { color: '#3B5E2B', accentBarColor: '#3B5E2B', spaceBefore: 0 });
  doc.addParagraph(
    'Volunteers and apprentices planted exactly 33 000 bulbs across four display borders last November: 14 200 late tulips, 9 800 heritage daffodils, 5 400 ornamental alliums, and 3 600 Dutch irises.',
    { font: 'serif', fontSize: 10 }
  );

  const chartX = 50;
  const chartW = 495.28;
  const chartH = 210;
  const chartTopY = doc.cursorY;
  const chartBottomY = chartTopY - chartH;
  const bars = [
    { label: 'Tulips', value: 14200, color: '#3B5E2B' },
    { label: 'Daffodils', value: 9800, color: '#6A8D39' },
    { label: 'Alliums', value: 5400, color: '#7D5A8C' },
    { label: 'Irises', value: 3600, color: '#3B6E8C' },
  ];
  const maxVal = 16000;
  const plotL = chartX + 46;
  const plotR = chartX + chartW - 18;
  const plotB = chartBottomY + 32;
  const plotT = chartBottomY + chartH - 42;
  const plotW = plotR - plotL;
  const plotH = plotT - plotB;
  const slotW = plotW / bars.length;
  const barW = 46;

  const drawFrameAndAxes = (ops) => {
    ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(chartX)} ${fmtNum(chartBottomY)} ${fmtNum(chartW)} ${fmtNum(chartH)} re f`);
    ops.push(`0.7 w ${rgbStroke('#CBD5E1')} ${fmtNum(chartX)} ${fmtNum(chartBottomY)} ${fmtNum(chartW)} ${fmtNum(chartH)} re S`);
    doc.emitTextOps(ops, 'sansBold', 10, chartX + 12, chartBottomY + chartH - 18, 'Spring 2027 Bulb Plantings by Genus', '#0F172A');
    doc.emitTextOps(ops, 'sans', 8, chartX + 12, chartBottomY + chartH - 30, 'Number of bulbs planted · Total: 33 000', '#475569');
    for (let i = 0; i <= 4; i++) {
      const val = (maxVal * i) / 4;
      const gy = plotB + (plotH * i) / 4;
      ops.push(`0.5 w ${rgbStroke('#E2E8F0')} ${fmtNum(plotL)} ${fmtNum(gy)} m ${fmtNum(plotR)} ${fmtNum(gy)} l S`);
      const lbl = String(val);
      const lw = doc.fonts.sans.measureText(lbl, 7.5);
      doc.emitTextOps(ops, 'sans', 7.5, plotL - lw - 5, gy - 2.5, lbl, '#475569');
    }
    ops.push(`0.9 w ${rgbStroke('#475569')} ${fmtNum(plotL)} ${fmtNum(plotB)} m ${fmtNum(plotR)} ${fmtNum(plotB)} l S`);
  };

  const drawSingleBar = (ops, item, idx) => {
    const bh = (item.value / maxVal) * plotH;
    const bx = plotL + idx * slotW + (slotW - barW) / 2;
    ops.push(`${rgbFill(item.color)} ${fmtNum(bx)} ${fmtNum(plotB)} ${fmtNum(barW)} ${fmtNum(bh)} re f`);
    const vStr = String(item.value);
    const vw = doc.fonts.sansBold.measureText(vStr, 7.8);
    doc.emitTextOps(ops, 'sansBold', 7.8, bx + (barW - vw) / 2, plotB + bh + 4, vStr, '#0F172A');
    const cw = doc.fonts.sans.measureText(item.label, 8);
    doc.emitTextOps(ops, 'sans', 8, bx + (barW - cw) / 2, plotB - 13, item.label, '#334155');
  };

  const gfxOps = doc.currentPage.gfxOps;
  if (doc.hasFlaw('f_13_006')) {
    // Flaw 13-006: chart frame + each bar tagged as separate individual <Figure> elements (pixels 100% identical!)
    const frameFig = doc.createStructElem('Figure', doc.currentContainer, {
      alt: 'Spring 2027 Bulb Plantings chart axes',
      attrs: `<< /O /Layout /BBox [${[chartX, chartBottomY, chartX + chartW, chartTopY].map(fmtNum).join(' ')}] >>`,
    });
    const fMcid = doc.allocMcid(frameFig);
    gfxOps.push(`/Figure << /MCID ${fMcid} >> BDC`);
    gfxOps.push('q');
    drawFrameAndAxes(gfxOps);
    gfxOps.push('Q');
    gfxOps.push('EMC');

    let firstBarFigId = null;
    bars.forEach((item, idx) => {
      const bFig = doc.createStructElem('Figure', doc.currentContainer, {
        alt: `${item.label} bar: ${item.value} bulbs`,
      });
      if (idx === 0) firstBarFigId = bFig.id;
      const bMcid = doc.allocMcid(bFig);
      gfxOps.push(`/Figure << /MCID ${bMcid} >> BDC`);
      gfxOps.push('q');
      drawSingleBar(gfxOps, item, idx);
      gfxOps.push('Q');
      gfxOps.push('EMC');
    });

    doc.recordMistake('f_13_006', {
      page: 3,
      box: [chartX, chartBottomY, chartX + chartW, chartTopY],
      object: firstBarFigId,
    });
  } else {
    // Correct: one grouped <Figure> for the whole chart
    const wholeFig = doc.createStructElem('Figure', doc.currentContainer, {
      alt: 'Bar chart of 2027 spring bulb plantings: Tulips 14 200, Daffodils 9 800, Alliums 5 400, Irises 3 600, totaling 33 000 bulbs.',
      attrs: `<< /O /Layout /BBox [${[chartX, chartBottomY, chartX + chartW, chartTopY].map(fmtNum).join(' ')}] >>`,
    });
    const mcid = doc.allocMcid(wholeFig);
    gfxOps.push(`/Figure << /MCID ${mcid} >> BDC`);
    gfxOps.push('q');
    drawFrameAndAxes(gfxOps);
    bars.forEach((item, idx) => drawSingleBar(gfxOps, item, idx));
    gfxOps.push('Q');
    gfxOps.push('EMC');
  }
  doc.cursorY = chartBottomY - 8;

  doc.addParagraph('Figure 1: Spring 2027 bulb plantings by genus across the four Northbridge display borders.', {
    tagType: 'Caption',
    font: 'sansItalic',
    fontSize: 8.8,
    color: '#475569',
    spaceAfter: 12,
  });

  // --- PAGE 4: Glasshouse Propagation Notes (with Flaw 14-007 unnumbered <H> mixed with <H#>) ---
  doc.addPage();
  doc.addHeading(2, 'Glasshouse Propagation Notes', {
    color: '#3B5E2B',
    accentBarColor: '#3B5E2B',
    spaceBefore: 0,
    flaw14007: 'f_14_007',
  });
  doc.addParagraph(
    'Our propagation team shifted entirely to peat-free coir and bark-fibre mixes across all 420 seed trays this spring. Germination rates for native meadow cranesbill and wild marjoram reached 89 percent under bottom-heated benches set to 18 degrees Celsius.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(3, 'Five Steps for Home Seed Sowing', { color: '#3B5E2B' });
  doc.addList(
    [
      'Fill clean modular trays with sieved peat-free seed compost and tap gently to settle air pockets.',
      'Moisten the surface evenly using a fine-rose watering can before sowing tiny seeds.',
      'Cover seeds only to a depth matching their own diameter; leave light-requiring species uncovered.',
      'Label every tray with botanical name, seed origin, and sowing date using waterproof pencil.',
      'Prick out seedlings by their seed leaves once the first pair of true leaves unfurls.',
    ],
    { ordered: true, numbering: 'Decimal', font: 'serif', lblColor: '#3B5E2B' }
  );

  // --- PAGE 5: Volunteer Roster & Soil Health ---
  doc.addPage();
  doc.addHeading(2, 'Volunteer Gardening Shifts — Spring Term', { color: '#3B5E2B', accentBarColor: '#3B5E2B', spaceBefore: 0 });
  doc.addParagraph(
    'More than ninety local volunteers contribute twelve thousand hours annually to weeding, pruning, seed cleaning, and visitor guiding. New volunteers receive an introductory tool-safety session on their first morning.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addTable(
    [
      ['Team', 'Meeting Day & Time', 'Lead Horticulturist', 'Focus Area'],
      ['Herbaceous Borders', 'Tuesday 09:30 – 12:30', 'Hannah Pritchard', 'Staking, deadheading & mulching'],
      ['Alpine & Fern Crew', 'Wednesday 09:30 – 12:30', 'Kenji Takahashi', 'Limestone scree weeding & watering'],
      ['Woodland & Ponds', 'Thursday 13:30 – 16:30', 'Martin Osei', 'Path chipping & invasive bramble control'],
      ['Seed Bank & Herbarium', 'Friday 10:00 – 13:00', 'Dr. Fiona MacLeod', 'Seed drying, sorting & catalogue entry'],
    ],
    {
      headerBg: '#3B5E2B',
      stripeBg: '#EDF3E8',
      colWidths: [115, 118, 108, 154.28],
    }
  );

  // --- PAGE 6: Seed Exchange & Propagator Clinic (with Flaw 14-001 heading tagged as P) ---
  doc.addPage();
  doc.addHeading(2, 'Seed Exchange & Propagator Clinic', {
    color: '#3B5E2B',
    accentBarColor: '#3B5E2B',
    spaceBefore: 0,
    flaw14001: 'f_14_001',
  });
  doc.addParagraph(
    'Bring labelled packets of open-pollinated vegetable, herb, or wildflower seeds to the Timber Pavilion on Saturday, 29 May 2027, between 10:00 and 15:00. Even if you have no seeds to swap, you may select up to four packets for a voluntary donation toward our school garden programme.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'At 11:30 and 14:00, Head Propagator Owen Gallagher demonstrates softwood stem cuttings for rosemary, sage, and pelargoniums using recycled nursery pots.',
    { font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 7: Membership Renewal & Online Bookings ---
  doc.addPage();
  doc.addHeading(2, 'Membership, Donations & Workshop Registration', { color: '#3B5E2B', accentBarColor: '#3B5E2B', spaceBefore: 0 });
  doc.addParagraph(
    'Annual membership supports year-round free entry for local primary schools and funds conservation of rare regional flora. Individual membership is GBP 28 per year, household membership is GBP 46, and concessionary membership is GBP 16.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addParagraph([
    { text: 'Workshop tickets, volunteer sign-up calendars, and our seasonal plant list are published on the ' },
    {
      text: 'Northbridge Botanical Garden website',
      link: {
        url: 'https://northbridge-garden.example/spring-2027',
        alt: 'Northbridge Botanical Garden Spring 2027 events and membership portal',
      },
    },
    { text: '.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addParagraph(
    'Northbridge Botanical Garden Trust · Meadow Road 8 · Northbridge NB4 2LP\nVisitor Desk: +44 1632 555 410 · Email: dispatch@northbridge-garden.example',
    { bgColor: '#EDF3E8', borderColor: '#3B5E2B', pad: 10, font: 'sans', fontSize: 9 }
  );

  return doc.finalize();
}
