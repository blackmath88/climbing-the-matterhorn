import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { drawBarChart, renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc02',
  slug: 'alderford-annual-report',
  language: 'en',
  title: 'Alderford Civic Energy Cooperative — Annual Report 2026',
};

const FLAWS = {
  f_06_002: {
    condition: '06-002',
    where: 'Document XMP metadata stream in Catalog',
    why: 'The XMP metadata stream omits the pdfuaid:part identifier required to declare PDF/UA-1 conformance.',
    repair: 'Add the pdfuaid namespace and pdfuaid:part value 1 to the Catalog XMP metadata stream.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_09_001: {
    condition: '09-001',
    where: 'Page 3, two-column operations review ("Solar Rooftop Fleet" vs "Micro-Hydro Weir Upgrade")',
    why: 'The structure tree places the right-column section before the left-column section, reversing logical reading order.',
    repair: 'Reorder the two Sect structure elements so the left-column section precedes the right-column section.',
    personSupplies: 'Left column ("Solar Rooftop Fleet") before right column ("Micro-Hydro Weir Upgrade")',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_13_004: {
    condition: '13-004',
    where: 'Page 4, Figure showing 2026 Renewable Output by Asset (MWh)',
    why: 'The Figure structure element lacks both an Alt and an ActualText attribute.',
    repair: 'Add an Alt description summarizing the 2026 electricity generation figures by asset.',
    personSupplies: 'Bar chart of 2026 electricity output: School Roofs 420 MWh, Mill Weir Hydro 610 MWh, Depot Canopy 285 MWh, Cold Store Array 345 MWh, East Reservoir Float 190 MWh.',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_13_003: {
    condition: '13-003',
    where: 'Page 4, caption text directly below the generation bar chart',
    why: 'The figure caption is tagged as BodyCopy (role-mapped to P) instead of Caption.',
    repair: 'Change the caption structure element type to Caption.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006', '09-003'],
  },
  f_15_002: {
    condition: '15-002',
    where: 'Page 5, asset output table, column header "2026 (MWh)"',
    why: 'A column header cell is tagged as TD instead of TH.',
    repair: 'Change the structure element from TD to TH and add Scope Column.',
    personSupplies: 'Column',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_14_003: {
    condition: '14-003',
    where: 'Page 6, section heading "Reserve Allocation Rules"',
    why: 'Heading levels skip from H2 directly to H4 without an intervening H3.',
    repair: 'Change the heading tag from H4 to H3.',
    personSupplies: 'Heading level H3',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc02(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Alderford Civic Energy Cooperative',
    language: 'en',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: true,
      multiStream: true,
      parentTreeKids: false,
      inheritedResources: false,
      roleMap: {
        DeckHead: 'H2',
        BodyCopy: 'P',
        PullBox: 'BlockQuote',
      },
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Alderford Civic Energy Cooperative — Annual Report 2026',
        rightLabel: 'Financial Year Ended 31 December 2026',
        footerLeft: 'Alderford Civic Energy Cooperative · Reg. No. AC-88412 · Alderford',
        pageWord: 'Page',
        ofWord: 'of',
        accentColor: '#1B365D',
      }),
  });

  // Flaw 06-002: omit pdfuaid:part in XMP metadata
  if (doc.hasFlaw('f_06_002')) {
    doc.metaOverrides.omitPdfUaId = true;
    doc._metaMistakes = [{ flawKey: 'f_06_002', target: 'metadata' }];
  }

  // --- PAGE 1: Cover / Executive Summary ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#1B365D')} 0 655 595.28 186.89 re f Q`);
    ops.push(`q ${rgbFill('#C27D1A')} 0 649 595.28 6 re f Q`);
  });
  doc.cursorY = 812;
  doc.addParagraph('ANNUAL REPORT · FINANCIAL YEAR 2026', {
    tagType: 'BodyCopy',
    font: 'sansBold',
    fontSize: 10,
    lineHeight: 14,
    color: '#E2C08D',
    spaceAfter: 6,
  });
  doc.addHeading(1, 'Alderford Civic Energy Cooperative — Annual Report 2026', {
    font: 'serifBold',
    fontSize: 20,
    lineHeight: 24,
    color: '#FFFFFF',
    spaceBefore: 0,
    spaceAfter: 6,
  });
  doc.addParagraph('Community-owned solar arrays, small-scale hydro, and local grid storage', {
    tagType: 'BodyCopy',
    font: 'sans',
    fontSize: 11,
    lineHeight: 15,
    color: '#DCE6F2',
    spaceAfter: 8,
  });
  doc.addParagraph('Published 18 March 2027 · Member Assembly Edition · 1 850 MWh Delivered', {
    tagType: 'BodyCopy',
    font: 'sans',
    fontSize: 9,
    lineHeight: 12,
    color: '#B8CCE0',
    spaceAfter: 0,
  });
  doc.cursorY = 626;

  doc.addParagraph(
    'During the 2026 financial year, Alderford Civic Energy Cooperative supplied 1 850 megawatt-hours of clean local electricity to municipal schools, district workshops, and 742 subscribing households. Total generation rose 14.2 percent above the 2025 output of 1 620 MWh, driven by our first full year operating the East Reservoir floating photovoltaic array and the refurbished turbine at Mill Weir.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10.2, spaceAfter: 9 }
  );

  doc.addParagraph(
    'Operating revenue reached GBP 412 600, yielding a net surplus of GBP 68 400 after depreciation, community fund contributions, and debt service. Following member approval at the May assembly, the board proposes a 4.25 percent interest distribution on member share capital while retaining GBP 29 900 in the capital replacement reserve.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10.2, spaceAfter: 12 }
  );

  doc.addHeading(2, 'Key Performance Highlights', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
  });

  doc.addTable(
    [
      ['Indicator', '2025 Actual', '2026 Actual', 'Change'],
      ['Total clean electricity generated', '1 620 MWh', '1 850 MWh', '+14.2%'],
      ['Active cooperative members', '684', '742', '+8.5%'],
      ['Total operating revenue', 'GBP 368 100', 'GBP 412 600', '+12.1%'],
      ['Net operating surplus', 'GBP 54 900', 'GBP 68 400', '+24.6%'],
      ['Local Community Energy Grant disbursed', 'GBP 12 000', 'GBP 16 500', '+37.5%'],
      ['Estimated carbon emissions avoided', '340 t CO2e', '389 t CO2e', '+14.4%'],
    ],
    {
      headerBg: '#1B365D',
      stripeBg: '#F6F8FB',
      colWidths: [215, 95, 95, 90.28],
    }
  );

  doc.addParagraph(
    '"Reliable local power begins with transparent member stewardship. Every kilowatt-hour metered on our rooftops stays accountable to the town that funded it." — Eleanor Vance-Holt, Board Chair',
    {
      tagType: 'PullBox',
      font: 'serifItalic',
      fontSize: 10,
      color: '#1B365D',
      bgColor: '#FBF7F0',
      borderColor: '#C27D1A',
      pad: 10,
      spaceAfter: 8,
    }
  );

  // --- PAGE 2: Chair's Letter (Two-column layout) ---
  doc.addPage();
  doc.addHeading(2, 'Letter from the Chair of the Board', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.startColumns(2, 22);

  doc.addParagraph(
    'Dear Members and Neighbours, 2026 marked a milestone year for our cooperative. Five years after our founding share offer, all five generating sites operated concurrently across every season. Even during an unusually cloudy November, steady autumn rainfall along the River Alder kept our Mill Weir turbine running near peak capacity, balancing seasonal solar dips.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.addParagraph([
    { text: 'Our governance model draws inspiration from long-established European citizen energy societies, known in German-speaking regions as a ' },
    { text: 'Genossenschaft', lang: 'de', font: 'serifItalic' },
    { text: ', where each member holds one vote regardless of share balance. This democratic foundation allowed us to pass our multi-year storage roadmap with 94 percent participation at the autumn extraordinary meeting.' },
  ], { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 });

  doc.addParagraph(
    'Financially, disciplined maintenance contracts kept unplanned outages below 0.6 percent of available hours. We retired GBP 45 000 of early construction loans ahead of schedule, lowering annual interest charges by GBP 2 700 starting in January 2027.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.addParagraph(
    'Beyond megawatt-hours, our Local Community Energy Grant funded draught-proofing and heat-pump assessments for twelve low-income households in North Alderford and insulation upgrades at the Willow Street youth workshop.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.nextColumn();

  doc.addParagraph(
    'Looking ahead, our primary engineering focus for 2027 is commissioning a 600 kWh community battery adjacent to the Depot Canopy substation. By shifting midday solar peaks into evening demand windows, the battery will reduce export curtailment and stabilize local voltage for neighbouring workshops.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.addParagraph([
    { text: 'In preparing this ' },
    { text: 'rapport de gestion', lang: 'fr', font: 'serifItalic' },
    { text: ', the finance committee worked closely with our independent auditors at Greystone & Bell LLP to verify every meter log, power-purchase invoice, and reserve transfer. Full audited statements appear on pages six and seven.' },
  ], { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 });

  doc.addParagraph(
    'I extend sincere gratitude to our volunteer site stewards, who completed 184 visual inverter inspections during the year, and to our operations director, Dr. Samuel Okafor, whose careful engineering oversight delivered every milestone within budget.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.addParagraph(
    'We look forward to welcoming you at the Annual General Meeting on 14 May 2027 at Alderford Guildhall.\n\nWarm regards,\nEleanor Vance-Holt, Chair\nAlderford Civic Energy Cooperative',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.8 }
  );

  doc.endColumns();

  // --- PAGE 3: Two-Column Operations Review (with Flaw 09-001 reversed column reading order!) ---
  doc.addPage();
  doc.addHeading(2, 'Operations Review by Generation Fleet', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.startColumns(2, 22);
  const colPageTopY = doc.cursorY;

  // Create two explicit Sect containers so we can swap them in flawed mode (09-001) with zero pixel change!
  const leftSect = doc.createStructElem('Sect', doc.docStruct);
  const rightSect = doc.createStructElem('Sect', doc.docStruct);

  // Left column content -> tagged under leftSect
  doc.currentContainer = leftSect;
  doc.addHeading(3, 'Solar Rooftop Fleet', { color: '#1B365D', spaceBefore: 4 });
  doc.addParagraph(
    'Our three rooftop and canopy photovoltaic installations—School Roofs (420 MWh), Cold Store Array (345 MWh), and Depot Canopy (285 MWh)—together produced 1 050 MWh in 2026, representing 56.8 percent of cooperative supply. Spring cleaning of panel strings in April restored 3.1 percent average yield across the Cold Store array.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  doc.addParagraph(
    'All sixteen string inverters achieved 99.5 percent uptime. Telemetry feeds updated every fifteen minutes into the open member dashboard, allowing local secondary schools to use live generation figures during physics lessons.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  doc.addParagraph(
    'Roof lease agreements with Alderford District Council run through 2044 with fixed inflation-indexed maintenance allowances and shared lightning protection.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  const leftBottomY = doc.cursorY;

  // Right column content -> tagged under rightSect
  doc.nextColumn();
  doc.currentContainer = rightSect;
  doc.addHeading(3, 'Micro-Hydro Weir Upgrade', { color: '#1B365D', spaceBefore: 4 });
  doc.addParagraph(
    'Mill Weir Hydro remained our single largest contributor at 610 MWh, accounting for 33.0 percent of annual output. Following replacement of the intake trash-rack screen in February, automated self-cleaning cycles eliminated manual winter clearing and increased dry-season flow efficiency by 6.4 percent.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  doc.addParagraph(
    'In partnership with the Alder Valley Rivers Trust, acoustic fish-passage counters recorded 1 420 upstream trout movements across the bypass channel during autumn spawning, confirming full ecological compliance.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  doc.addParagraph(
    'Meanwhile, the East Reservoir floating solar array completed its inaugural twelve months with 190 MWh delivered, benefiting from evaporative cooling over the water surface during July heatwaves.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 9.7 }
  );
  doc.endColumns();
  doc.currentContainer = doc.docStruct;

  // Apply Flaw 09-001: swap rightSect before leftSect in docStruct.kids (visual pixels 100% unchanged!)
  if (doc.hasFlaw('f_09_001')) {
    const kids = doc.docStruct.kids;
    const iLeft = kids.findIndex((k) => k.kind === 'elem' && k.elem === leftSect);
    const iRight = kids.findIndex((k) => k.kind === 'elem' && k.elem === rightSect);
    if (iLeft >= 0 && iRight >= 0 && iLeft < iRight) {
      const tmp = kids[iLeft];
      kids[iLeft] = kids[iRight];
      kids[iRight] = tmp;
      doc.recordMistake('f_09_001', {
        page: 3,
        box: [50, leftBottomY, 545.28, colPageTopY],
        object: rightSect.id,
      });
    }
  }

  // --- PAGE 4: Generation Bar Chart (with 13-004 missing Alt & 13-003 caption tagged as P) ---
  doc.addPage();
  doc.addHeading(2, '2026 Electricity Generation by Site', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.addParagraph(
    'The chart below compares annual metered electricity output across all five cooperative sites in 2026. Mill Weir Hydro led generation with 610 MWh, followed by School Roofs at 420 MWh, Cold Store Array at 345 MWh, Depot Canopy at 285 MWh, and East Reservoir Float at 190 MWh, summing to 1 850 MWh.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  doc.addFigure(
    495.28,
    215,
    (ops, x, yBottom, w, h, helpers) => {
      drawBarChart(ops, x, yBottom, w, h, helpers, {
        title: '2026 Metered Electricity Output by Cooperative Asset',
        unit: 'Megawatt-hours (MWh) · Total: 1 850 MWh',
        maxVal: 700,
        barColor: '#1B365D',
        accentColor: '#C27D1A',
        items: [
          { label: 'Mill Weir', value: 610, highlight: true },
          { label: 'School Roofs', value: 420 },
          { label: 'Cold Store', value: 345 },
          { label: 'Depot Canopy', value: 285 },
          { label: 'East Reservoir', value: 190 },
        ],
      });
    },
    {
      alt: 'Bar chart of 2026 electricity output: Mill Weir Hydro 610 MWh, School Roofs 420 MWh, Cold Store Array 345 MWh, Depot Canopy 285 MWh, East Reservoir Float 190 MWh, totaling 1 850 MWh.',
      caption: 'Figure 1: Annual metered electricity production by generating asset in 2026 (MWh). Source: Alderford Cooperative Telemetry Log.',
      flaw13004: 'f_13_004',
      flaw13003: 'f_13_003',
    }
  );

  doc.addHeading(3, 'Seasonal Generation Balance', { color: '#1B365D' });
  doc.addParagraph(
    'Combining river hydro with solar photovoltaics substantially smooths seasonal revenue volatility. Between April and September, solar assets produced 74 percent of cooperative electricity; between October and March, Mill Weir Hydro supplied 58 percent of total output.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );
  doc.addParagraph(
    'Grid export constraints remained negligible throughout 2026: 79 percent of generated electricity was consumed directly behind the meter by host schools, cold-storage compressors, and municipal workshops under long-term power purchase agreements.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  // --- PAGE 5: Detailed Asset Table (with 15-002 column header tagged as TD) ---
  doc.addPage();
  doc.addHeading(2, 'Asset Portfolio & Output Breakdown', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.addParagraph(
    'Every generating site operates under a dedicated metering point audited quarterly by our licensed electricity supplier. The table below reconciles installed capacity, 2025 output, 2026 output, and site availability.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  doc.addTable(
    [
      [
        { text: 'Generating Asset', header: true, scope: 'Column' },
        { text: 'Capacity (kW)', header: true, scope: 'Column', align: 'right' },
        { text: '2025 (MWh)', header: true, scope: 'Column', align: 'right' },
        { text: '2026 (MWh)', header: true, scope: 'Column', align: 'right', flawKey: 'f_15_002' },
        { text: 'Availability', header: true, scope: 'Column', align: 'right' },
      ],
      [
        { text: 'Mill Weir Hydro', header: true, scope: 'Row', bg: '#F6F8FB' },
        { text: '140', align: 'right' },
        { text: '585', align: 'right' },
        { text: '610', align: 'right' },
        { text: '99.4%', align: 'right' },
      ],
      [
        { text: 'School Roofs (4 sites)', header: true, scope: 'Row', bg: '#FFFFFF' },
        { text: '460', align: 'right' },
        { text: '410', align: 'right' },
        { text: '420', align: 'right' },
        { text: '99.7%', align: 'right' },
      ],
      [
        { text: 'Cold Store Array', header: true, scope: 'Row', bg: '#F6F8FB' },
        { text: '380', align: 'right' },
        { text: '335', align: 'right' },
        { text: '345', align: 'right' },
        { text: '99.6%', align: 'right' },
      ],
      [
        { text: 'Depot Canopy', header: true, scope: 'Row', bg: '#FFFFFF' },
        { text: '310', align: 'right' },
        { text: '290', align: 'right' },
        { text: '285', align: 'right' },
        { text: '99.3%', align: 'right' },
      ],
      [
        { text: 'East Reservoir Float', header: true, scope: 'Row', bg: '#F6F8FB' },
        { text: '210', align: 'right' },
        { text: '0', align: 'right' },
        { text: '190', align: 'right' },
        { text: '99.2%', align: 'right' },
      ],
      [
        { text: 'Total Portfolio', header: true, scope: 'Row', bg: '#E8EEF5' },
        { text: '1 500', align: 'right', bold: true, bg: '#E8EEF5' },
        { text: '1 620', align: 'right', bold: true, bg: '#E8EEF5' },
        { text: '1 850', align: 'right', bold: true, bg: '#E8EEF5' },
        { text: '99.5%', align: 'right', bold: true, bg: '#E8EEF5' },
      ],
    ],
    {
      headerBg: '#1B365D',
      stripeBg: '#F6F8FB',
      colWidths: [175, 80, 80, 80, 80.28],
    }
  );

  doc.addHeading(3, 'Maintenance & Insurance Summary', { color: '#1B365D' });
  doc.addParagraph(
    'Scheduled preventative maintenance totalled GBP 24 800 in 2026, covering infrared thermography of all 3 900 photovoltaic modules, bearing lubrication on the Kaplan turbine, and switchgear calibration at five connection cabinets. All generating assets carry comprehensive replacement-value cover and business interruption protection.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  // --- PAGE 6: Financial Statements & Reserve Policy (with 14-003 skipped heading level H2 -> H4) ---
  doc.addPage();
  doc.addHeading(2, 'Audited Financial Summary', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.addTable(
    [
      ['Income Statement Line (GBP)', '2025', '2026'],
      ['Power purchase agreements (on-site)', '264 500', '302 400'],
      ['Grid export & balancing revenue', '82 400', '86 700'],
      ['Smart export & renewable certificates', '21 200', '23 500'],
      [{ text: 'Total Operating Revenue', bold: true, bg: '#E8EEF5' }, { text: '368 100', bold: true, bg: '#E8EEF5' }, { text: '412 600', bold: true, bg: '#E8EEF5' }],
      ['Maintenance, metering & insurance', '(48 900)', '(53 200)'],
      ['Roof leases & water abstraction fees', '(31 600)', '(35 400)'],
      ['Administration, audit & member portal', '(29 400)', '(31 800)'],
      ['Depreciation of generating assets', '(168 500)', '(189 200)'],
      ['Loan interest & community energy grant', '(34 800)', '(34 600)'],
      [{ text: 'Net Operating Surplus', bold: true, bg: '#E8EEF5' }, { text: '54 900', bold: true, bg: '#E8EEF5' }, { text: '68 400', bold: true, bg: '#E8EEF5' }],
    ],
    {
      headerBg: '#1B365D',
      stripeBg: '#F6F8FB',
      colWidths: [295.28, 100, 100],
    }
  );

  doc.addHeading(3, 'Reserve Allocation Rules', {
    color: '#1B365D',
    flaw14003: 'f_14_003',
    skipTo: 'H4',
  });

  doc.addParagraph(
    'Under Cooperative Rule 19, at least 35 percent of annual net surplus must be transferred into the Capital Replacement Reserve until the reserve equals 15 percent of gross asset replacement cost. For 2026, GBP 29 900 (43.7 percent of net surplus) is allocated to the reserve, raising its closing balance to GBP 142 300.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  doc.addParagraph(
    'Member share interest of 4.25 percent totals GBP 38 500 on eligible share capital of GBP 905 880. Members may elect either direct bank transfer or automatic reinvestment into additional cooperative shares prior to 30 May 2027.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  // --- PAGE 7: Governance & Board Directory ---
  doc.addPage();
  doc.addHeading(2, 'Governance, Board & Member Democracy', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.addParagraph(
    'Alderford Civic Energy Cooperative is registered as a Community Benefit Society with an asset lock protecting cooperative capital for public renewable energy purposes. The Board of Directors comprises seven elected unpaid members who serve staggered three-year terms and meet monthly.',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  doc.addTable(
    [
      ['Director', 'Role', 'Committee', 'Term Ends'],
      ['Eleanor Vance-Holt', 'Board Chair', 'Strategy & Member Relations', 'May 2028'],
      ['Dr. Samuel Okafor', 'Operations Director', 'Engineering & Grid Safety', 'May 2029'],
      ['Nadia Al-Mansoor', 'Treasurer', 'Finance & Audit', 'May 2027'],
      ['Thomas Lindqvist', 'Secretary', 'Governance & Compliance', 'May 2028'],
      ['Priya Subramanian', 'Director', 'Community Energy Grant', 'May 2029'],
      ['Gareth Pendelton', 'Director', 'Hydro & Ecology Liaison', 'May 2027'],
      ['Claire-Marie Dubois', 'Director', 'Schools Education Outreach', 'May 2028'],
    ],
    {
      headerBg: '#1B365D',
      stripeBg: '#F6F8FB',
      colWidths: [145, 110, 165, 75.28],
    }
  );

  doc.addHeading(3, 'Community Energy Grant Recipients 2026', { color: '#1B365D' });
  doc.addList(
    [
      'North Alderford Warm Homes Initiative: GBP 7 500 for draught-proofing and thermal imaging surveys across twelve households.',
      'Willow Street Youth Workshop: GBP 5 200 for loft insulation and high-efficiency LED bench lighting.',
      'Alder Valley Rivers Trust: GBP 3 800 for continuous fish-passage telemetry and riparian shade planting.',
    ],
    { ordered: false, font: 'serif', lblColor: '#C27D1A' }
  );

  // --- PAGE 8: 2027 Outlook & AGM Notice ---
  doc.addPage();
  doc.addHeading(2, '2027 Capital Roadmap & Member Assembly', {
    tagType: 'DeckHead',
    color: '#1B365D',
    accentBarColor: '#C27D1A',
    spaceBefore: 0,
  });

  doc.addParagraph(
    'Three capital initiatives are scheduled for delivery during 2027, funded from existing cash reserves, member reinvestment, and a municipal green-infrastructure bond:',
    { tagType: 'BodyCopy', font: 'serif', fontSize: 10 }
  );

  doc.addList(
    [
      'Depot Canopy Battery (600 kWh / 300 kW): civil works begin in April 2027, with grid commissioning planned for September 2027.',
      'Meadowbrook Primary School Solar Extension (85 kW): installation during the August school holiday under a twenty-year host agreement.',
      'Member Smart-Tariff Pilot: partnering with our regional supplier so participating members receive time-of-use discounts during high local hydro output.',
    ],
    { ordered: true, numbering: 'Decimal', font: 'serif', lblColor: '#1B365D' }
  );

  doc.addHeading(3, 'Notice of Annual General Meeting', { color: '#1B365D' });
  doc.addParagraph([
    { text: 'The 2027 Annual General Meeting will take place on Thursday, 14 May 2027 at 18:30 in Alderford Guildhall (Main Chamber, step-free access via Market Lane). Full resolution papers, proxy voting forms, and audited schedules are published on the ' },
    {
      text: 'Alderford Cooperative Member Portal',
      link: {
        url: 'https://alderford-energy.example/agm-2027',
        alt: 'Alderford Civic Energy Cooperative 2027 Annual General Meeting papers',
      },
    },
    { text: '. Printed large-print copies may be requested from the Cooperative Secretary at least seven days before the meeting.' },
  ], { tagType: 'BodyCopy', font: 'serif', fontSize: 10 });

  doc.addDivider({ color: '#C27D1A' });

  doc.addParagraph(
    'Registered Office: Alderford Civic Energy Cooperative Ltd., 19 Market Lane, Alderford AF1 4QR. Independent Auditors: Greystone & Bell LLP, Chartered Accountants. Published electronically in accessible PDF/UA-1 format.',
    { tagType: 'BodyCopy', font: 'sans', fontSize: 8.5, color: '#475569' }
  );

  return doc.finalize();
}
