import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 02: Job advert brochure (English, en-GB, 5 pages).
 * Variations: hierarchical ParentTree with /Kids, multiple content streams per page,
 *   inherited /Resources on /Pages, split text pieces.
 * Traps in correct version: list mark inside the same BT..ET text object,
 *   decoration painted between two lines of a paragraph.
 */
export function buildDoc02(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Senior Hydrology Technician — Northmoor Water Authority',
    description: 'Recruitment pack for the permanent post of Senior Hydrology Technician (Ref. NWA-2027-041) based in Bramley Moor.',
    creator: 'Northmoor Water Authority — People Services',
    language: 'en-GB',
    seed: flawed ? 'doc02-v2' : 'doc02-v1',
    runningHeader: 'Senior Hydrology Technician — Northmoor Water Authority',
    runningFooter: 'Northmoor Water Authority · Ref. NWA-2027-041',
    parentTreeKids: true,
    multiStreamPages: true,
    inheritedResources: true,
    splitTextPieces: true,
    displayDocTitle: flawed ? false : true,
    colors: {
      primary: [0.06, 0.34, 0.36],
      accent: [0.76, 0.42, 0.10],
      text: [0.12, 0.14, 0.16],
      muted: [0.40, 0.45, 0.48],
      lightBg: [0.93, 0.97, 0.97],
      border: [0.74, 0.82, 0.83],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '07-002',
      page: null,
      box: null,
      objectRef: 'catalog',
      where: 'Document Catalog /ViewerPreferences dictionary',
      why: 'The /DisplayDocTitle entry in /ViewerPreferences is set to false instead of true.',
      repair: 'Change /DisplayDocTitle in the Catalog /ViewerPreferences dictionary from false to true.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Permanent Full-Time · Reference NWA-2027-041',
    title: 'Senior Hydrology Technician — Northmoor Water Authority',
    subtitle: 'Catchment Telemetry & River Gauging Operations · Bramley Moor Field Centre · £38,400 – £45,600',
  });

  // Benign trap: decoration painted between two lines of a paragraph!
  doc.addParagraph(
    'Northmoor Water Authority manages 1,420 square kilometres of upland peatland, reservoir catchments, and lowland river corridors across the Northmoor basin. We are recruiting an experienced Senior Hydrology Technician to lead field calibration, hydrometric telemetry maintenance, and winter flood-warning readiness.',
    { decorationBetweenLines: true }
  );

  const cols = doc.addTwoColumns({
    swapTagOrder: flawed,
    leftFn: ({ x, width, parent }) => {
      doc.addHeading('About the Field Team', { level: 2, x, maxWidth: width, parent, accentBar: true });
      doc.addParagraph(
        'Our twelve-person Hydrometry Unit operates 68 continuous river-level stations, 42 tipping-bucket rain gauges, and 19 groundwater boreholes. Data flows every fifteen minutes to the regional flood control desk and supports ecological flow licensing.',
        { x, maxWidth: width, parent }
      );
      doc.addParagraph(
        'You will pair practical outdoor fieldwork with careful laboratory verification. Each week balances three days at catchment stations with two days at the Bramley Moor workshop reviewing rating curves and sensor drift.',
        { x, maxWidth: width, parent }
      );
    },
    rightFn: ({ x, width, parent }) => {
      doc.addHeading('Key Post Details', { level: 2, x, maxWidth: width, parent, accentBar: true });
      doc.addParagraph(
        'Contract type: Permanent, 37 hours per week with optional paid standby rota (one week in six). Base location: Bramley Moor Field Centre, with a dedicated four-wheel-drive utility vehicle provided for site visits.',
        { x, maxWidth: width, parent }
      );
      doc.addParagraph(
        'Closing date: 19 February 2027 at 17:00 GMT. Interviews and a practical gauging exercise will take place at Bramley Moor during the week commencing 8 March 2027.',
        { x, maxWidth: width, parent }
      );
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '09-001',
      page: cols.pageIdx + 1,
      box: cols.rightDiv.bbox,
      objectRef: cols.rightDiv,
      where: 'Page 1 two-column overview ("About the Field Team" and "Key Post Details")',
      why: 'The right column <Div> ("Key Post Details") precedes the left column <Div> ("About the Field Team") in the structure tree, reversing the logical left-to-right reading order.',
      repair: 'Reorder the two column <Div> structure elements so the left column ("About the Field Team") appears before the right column ("Key Post Details").',
      personSupplies: 'Left column ("About the Field Team") first, then right column ("Key Post Details")',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addHeading('Why Join Northmoor Water Authority', { level: 2, accentBar: true });
  doc.addParagraph(
    'We invest heavily in long-term environmental instrumentation and staff training. Every technician receives an annual £1,500 continuing professional development allowance, full waterproof and cold-weather field kit, and membership fees for one relevant engineering institution.',
    {}
  );

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('Core Responsibilities', { level: 2, accentBar: true });
  doc.addParagraph(
    'Reporting to the Principal Catchment Hydrologist, the post-holder takes day-to-day technical ownership of hydrometric data integrity across the northern sub-catchment:',
    {}
  );

  // Benign trap: list mark inside the same BT..ET text object (properly separated by BDC/EMC)!
  doc.addList([
    'Inspect, calibrate, and service ultrasonic level sensors, pressure transducers, and tipping-bucket rain gauges across 34 northern monitoring stations.',
    'Conduct acoustic Doppler current profiler (ADCP) discharge measurements during both summer baseflow and winter high-flow events to keep stage-discharge rating curves accurate.',
    'Diagnose telemetry outages on solar-powered GSM and LoRaWAN loggers, replacing desiccant packs, batteries, and antenna assemblies safely in remote terrain.',
    'Audit incoming 15-minute hydrometric time series, flagging ice-affected readings, siltation shifts, and weir backwater anomalies before monthly archive sign-off.',
    'Mentor two junior field technicians in safe wading procedures, confined-space chamber entry, and ISO 748 open-channel flow measurement practice.',
    'Prepare concise quarterly station health summaries for the Drought & Flood Resilience Committee.',
  ], { bulletMode: 'sameTextObj' });

  doc.addHeading('Person Specification — Essential Criteria', { level: 2, accentBar: true });
  doc.addParagraph(
    'Shortlisting decisions are based strictly on how clearly your application demonstrates the following essential criteria:',
    {}
  );

  const essList = doc.addList([
    'HNC, HND, or BSc in Hydrology, Environmental Engineering, Physical Geography, or equivalent demonstrable field experience of at least four years.',
    'Proven hands-on competence with hydrometric field instrumentation, datalogger configuration, and open-channel flow gauging.',
    'Full UK manual driving licence (Category B) and willingness to work outdoors in upland weather conditions throughout the year.',
    'Strong numerical accuracy in spreadsheet validation, rating-curve verification, and clear technical record keeping.',
    'Working knowledge of UK health and safety regulations for lone working, riverbank operations, and manual handling.',
  ], { flaw: flawed ? 'mergedMark' : null });

  if (flawed) {
    const firstLi = essList.itemNodes[0];
    const mergedLBody = firstLi.children[0];
    doc.recordMistake({
      condition: '01-006',
      page: mergedLBody.pageIdx + 1,
      box: mergedLBody.bbox,
      objectRef: mergedLBody,
      where: 'Page 2 Essential Criteria list, first list item',
      why: 'The bullet list mark and the item body text are merged together inside a single <LBody> element without a separate <Lbl> tag.',
      repair: 'Separate the bullet mark into its own <Lbl> child inside <LI> ahead of the <LBody> text.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['09-005', '16-003'],
    });
  }

  doc.addHeading('Desirable Experience', { level: 3 });
  doc.addParagraph(
    'Candidates who also hold a swift-water rescue foundation certificate, experience with Python or R time-series quality scripts, or familiarity with telemetry protocols such as SDI-12 and Modbus are particularly encouraged to mention these in their supporting statement.',
    {}
  );

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('Salary Scale and Employment Package', { level: 2, accentBar: true });
  doc.addParagraph(
    'Appointment is normally made at Spine Point 1 of Grade 6, with annual incremental progression subject to satisfactory performance review. Standby allowances are paid in addition to base salary.',
    {}
  );

  doc.addTable({
    caption: 'Table 1: Grade 6 Hydrometry Technician pay progression and total annual package (2027/28)',
    colWidths: [108, 95, 95, 95, 94],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Spine Point', th: true, rowSpan: 2, id: 'g6-sp', scope: 'Column' },
          { text: 'Annual Cash Pay (£)', th: true, colSpan: 2, id: 'g6-cash', scope: 'Column', align: 'center' },
          { text: 'Employer Pension & Leave', th: true, colSpan: 2, id: 'g6-ben', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Base Salary', th: true, id: 'g6-base', headers: ['g6-cash'], align: 'right' },
          { text: 'Standby Est.', th: true, id: 'g6-stdby', headers: ['g6-cash'], align: 'right' },
          { text: 'Pension (18%)', th: true, id: 'g6-pen', headers: ['g6-ben'], align: 'right' },
          { text: 'Annual Leave', th: true, id: 'g6-al', headers: ['g6-ben'], align: 'center' },
        ],
      },
      {
        cells: [
          { text: 'Point 1 (Entry)', th: true, scope: 'Row', id: 'p1' },
          { text: '£38,400', headers: ['p1', 'g6-cash', 'g6-base'], align: 'right' },
          { text: '£2,400', headers: ['p1', 'g6-cash', 'g6-stdby'], align: 'right' },
          { text: '£6,912', headers: ['p1', 'g6-ben', 'g6-pen'], align: 'right' },
          { text: '28 days', headers: ['p1', 'g6-ben', 'g6-al'], align: 'center' },
        ],
      },
      {
        cells: [
          { text: 'Point 2 (Year 2)', th: true, scope: 'Row', id: 'p2' },
          { text: '£40,800', headers: ['p2', 'g6-cash', 'g6-base'], align: 'right' },
          { text: '£2,400', headers: ['p2', 'g6-cash', 'g6-stdby'], align: 'right' },
          { text: '£7,344', headers: ['p2', 'g6-ben', 'g6-pen'], align: 'right' },
          { text: '29 days', headers: ['p2', 'g6-ben', 'g6-al'], align: 'center' },
        ],
      },
      {
        cells: [
          { text: 'Point 3 (Year 3)', th: true, scope: 'Row', id: 'p3' },
          { text: '£43,200', headers: ['p3', 'g6-cash', 'g6-base'], align: 'right' },
          { text: '£2,400', headers: ['p3', 'g6-cash', 'g6-stdby'], align: 'right' },
          { text: '£7,776', headers: ['p3', 'g6-ben', 'g6-pen'], align: 'right' },
          { text: '30 days', headers: ['p3', 'g6-ben', 'g6-al'], align: 'center' },
        ],
      },
      {
        cells: [
          { text: 'Point 4 (Senior)', th: true, scope: 'Row', id: 'p4' },
          { text: '£45,600', headers: ['p4', 'g6-cash', 'g6-base'], align: 'right' },
          { text: '£2,400', headers: ['p4', 'g6-cash', 'g6-stdby'], align: 'right' },
          { text: '£8,208', headers: ['p4', 'g6-ben', 'g6-pen'], align: 'right' },
          { text: '32 days', headers: ['p4', 'g6-ben', 'g6-al'], align: 'center' },
        ],
      },
    ],
  });

  // Vector figure rendered via Form XObject (harmless variation!)
  const fig = doc.addVectorFigure({
    height: 175,
    useFormXObject: true,
    xObjectName: 'FmCatchmentMap',
    alt: 'Schematic map of the Northmoor northern sub-catchment showing the Bramley Moor Field Centre at the bottom centre, four river gauging stations (G1 Upper Tarn, G2 Confluence, G3 Lower Weir, G4 Moss Beck) along the River Tarn and Moss Beck, and two upland rain gauges (R1 High Crag Rain and R2 Peat Ridge Rain).',
    caption: 'Figure 1: Schematic layout of the northern hydrometric network maintained from Bramley Moor Field Centre.',
    captionFlaw: flawed ? '13-003' : null,
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      p.pushOp(`q 0.96 0.98 0.98 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.72 0.80 0.82 RG 0.8 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      // River Tarn curve
      p.pushOp(`q 0.14 0.48 0.68 RG 2.2 w ${fmtNum(x + 28)} ${fmtNum(y + 145)} m ${fmtNum(x + 150)} ${fmtNum(y + 115)} ${fmtNum(x + 260)} ${fmtNum(y + 95)} ${fmtNum(x + 455)} ${fmtNum(y + 42)} c S Q`);
      // Moss Beck tributary
      p.pushOp(`q 0.14 0.48 0.68 RG 1.4 w ${fmtNum(x + 95)} ${fmtNum(y + 30)} m ${fmtNum(x + 165)} ${fmtNum(y + 70)} ${fmtNum(x + 215)} ${fmtNum(y + 85)} ${fmtNum(x + 255)} ${fmtNum(y + 92)} c S Q`);

      // Stations (circles drawn as squares/markers)
      const stations = [
        { sx: 78, sy: 132, dx: 8, dy: 8, name: 'G1 Upper Tarn', col: [0.06, 0.34, 0.36] },
        { sx: 255, sy: 92, dx: 8, dy: 8, name: 'G2 Confluence', col: [0.06, 0.34, 0.36] },
        { sx: 392, sy: 58, dx: 8, dy: 8, name: 'G3 Lower Weir', col: [0.06, 0.34, 0.36] },
        { sx: 145, sy: 56, dx: 8, dy: -8, name: 'G4 Moss Beck', col: [0.06, 0.34, 0.36] },
        { sx: 215, sy: 146, dx: 8, dy: -2, name: 'R1 High Crag Rain', col: [0.76, 0.42, 0.10] },
        { sx: 355, sy: 128, dx: 8, dy: -2, name: 'R2 Peat Ridge Rain', col: [0.76, 0.42, 0.10] },
      ];
      for (const st of stations) {
        const [r, g, bl] = st.col;
        p.pushOp(`q ${r} ${g} ${bl} rg ${fmtNum(x + st.sx - 4)} ${fmtNum(y + st.sy - 4)} 8 8 re f Q`);
        p.pushOp(`BT /F1 7.8 Tf 0.15 0.18 0.22 rg ${fmtNum(x + st.sx + st.dx)} ${fmtNum(y + st.sy + st.dy)} Td ${b.encode('F1', st.name)} Tj ET`);
      }

      // Field Centre box
      p.pushOp(`q 0.06 0.34 0.36 rg ${fmtNum(x + 225)} ${fmtNum(y + 24)} 135 20 re f Q`);
      p.pushOp(`BT /F2 8 Tf 1 1 1 rg ${fmtNum(x + 233)} ${fmtNum(y + 31)} Td ${b.encode('F2', 'Bramley Moor Field Centre')} Tj ET`);
    },
  });

  if (flawed && fig.captionNode) {
    doc.recordMistake({
      condition: '13-003',
      page: fig.captionNode.pageIdx + 1,
      box: fig.captionNode.bbox,
      objectRef: fig.captionNode,
      where: 'Page 3 caption beneath Figure 1',
      why: 'The figure caption ("Figure 1: Schematic layout...") is tagged as a plain <P> instead of a <Caption> structure element.',
      repair: 'Change the structure element type of the Figure 1 caption from <P> to <Caption>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Selection Process and Timetable', { level: 2, accentBar: true });
  doc.addParagraph(
    'Applications are reviewed anonymised against the essential criteria listed on page 2. Shortlisted candidates will be invited to Bramley Moor for a half-day assessment consisting of a structured panel interview and a 40-minute practical station troubleshooting exercise.',
    {}
  );

  doc.addHeading('How to Submit Your Application', { level: 3 });
  const linkPara = doc.addParagraph([
    { text: 'Submit your completed application form and two-page supporting statement through our recruitment portal at ' },
    {
      text: 'https://northmoor-water.example/careers',
      linkUri: 'https://northmoor-water.example/careers',
      linkContents: 'Northmoor Water Authority online careers portal',
      linkFlaw: flawed ? '28-011' : null,
    },
    { text: '. For informal technical questions about the hydrometry network, email the Principal Catchment Hydrologist at ' },
    {
      text: 'recruitment@northmoor-water.example',
      linkUri: 'mailto:recruitment@northmoor-water.example',
      linkContents: 'Email Northmoor Water Authority Recruitment',
    },
    { text: ' quoting reference NWA-2027-041.' },
  ]);

  if (flawed) {
    const linkRec = linkPara.special.find((s) => s.kind === 'linkAnnot');
    doc.recordMistake({
      condition: '28-011',
      page: linkRec.pageIdx + 1,
      box: linkRec.bbox,
      objectRef: () => linkRec.annotEntry.objNum,
      where: 'Page 4 careers portal hyperlink ("https://northmoor-water.example/careers")',
      why: 'The /Link annotation for the careers portal URL is not nested inside a <Link> structure element.',
      repair: 'Wrap the hyperlink text and an OBJR referencing the /Link annotation inside a <Link> structure element.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Workplace Adjustments and Accessibility', { level: 3 });
  doc.addParagraph(
    'Northmoor Water Authority welcomes applications from candidates with disabilities and guarantees an interview to any disabled applicant who meets the essential criteria. Please let People Services know if you require interview questions in advance, British Sign Language interpretation, extra time for the practical exercise, or step-free transport between Bramley Station and the Field Centre.',
    {}
  );

  doc.addParagraph(
    'All field vehicles are fitted with ergonomic equipment hoists, and office workstations at Bramley Moor include height-adjustable desks and high-contrast dual monitors as standard.',
    {}
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Pre-Submission Application Checklist', { level: 2, accentBar: true });
  doc.addParagraph(
    'Please follow these steps in order before submitting your application prior to the 19 February 2027 deadline:',
    {}
  );

  const ordList = doc.addList([
    'Download and verify your driving licence summary code and any relevant water-safety certificates.',
    'Write a supporting statement (maximum 1,000 words) addressing each of the five essential criteria with concrete fieldwork examples.',
    'Provide contact details for two referees, including your current or most recent technical line manager.',
    'Upload your completed pack via the online portal and retain the automated confirmation reference.',
  ], { ordered: true, listNumbering: 'Decimal', flaw: flawed ? '16-001' : null });

  if (flawed) {
    doc.recordMistake({
      condition: '16-001',
      page: ordList.pageIdx + 1,
      box: ordList.bbox,
      objectRef: ordList.lNode,
      where: 'Page 5 numbered Pre-Submission Application Checklist (<L>)',
      why: 'The ordered list <L> omits its required /ListNumbering attribute.',
      repair: 'Add an attribute dictionary << /O /List /ListNumbering /Decimal >> to the ordered <L> structure element.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addHeading('Pre-Employment Checks and Equality Statement', { level: 2, accentBar: true });
  doc.addParagraph(
    'Any offer of employment is subject to satisfactory references, verification of right to work in the United Kingdom, a standard driving licence check, and an occupational health clearance confirming fitness for outdoor hydrometric fieldwork.',
    {}
  );
  doc.addParagraph(
    'Northmoor Water Authority is an equal opportunities employer. Personal data submitted during recruitment is processed solely for selection purposes and retained for six months after the closing date in accordance with our published privacy notice.',
    {}
  );

  doc.addHeading('Contact Address', { level: 3 });
  doc.addParagraph(
    'People Services Team, Northmoor Water Authority, Bramley Moor Field Centre, Moorgate Lane, Bramley, NM4 8QT, United Kingdom. Telephone: +44 (0)1999 482 110 (Monday to Friday, 08:30 to 16:30 GMT).',
    {}
  );

  return doc.finalize();
}
