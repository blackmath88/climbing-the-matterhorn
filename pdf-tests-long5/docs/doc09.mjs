import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC09_META = {
  documentId: 'doc09',
  language: 'en-GB',
  correctFile: 'r5c8w2j4.pdf',
  flawedFile: 'x9m4t1q6.pdf',
};

export function buildDoc09(isFlawed) {
  const title = 'Adult Seasonal Immunisation Guide and Consent Form — Northmere Community Health';
  const pdf = new PdfDocument({
    title,
    description: 'Patient information sheet, vaccine efficacy comparison and consent form for the 2026–2027 adult seasonal immunisation clinic at Northmere Community Health Trust.',
    creator: 'Northmere Community Health Trust',
    lang: 'en-GB',
    seed: isFlawed ? 'doc09-v-b' : 'doc09-v-a',
    compressedObjects: true,
    inheritedResources: true,
    useMcrDicts: true,
    displayDocTitle: !isFlawed, // Mistake 1 (07-002): DisplayDocTitle = false
    createDate: '2026-09-28T08:00:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [14, 92, 118],
    accentLight: [234, 244, 248],
    headerText: 'Northmere Community Health · Adult Immunisation Guide & Consent Form',
    footerLeft: 'Northmere Community Health Trust · 42 Harbour Road · Northmere NM2 7PL',
    pageWord: 'Page',
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '07-002',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog ViewerPreferences dictionary (/DisplayDocTitle false)',
      why: 'The ViewerPreferences dictionary contains DisplayDocTitle set to false instead of true.',
      repair: 'Change /DisplayDocTitle in the Catalog ViewerPreferences dictionary from false to true.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Mistake 7 (30-002): Form XObject containing MCID referenced more than once!
  // In correct version, ClinicCross is drawn as Artifact without MCID; in flawed version it contains /Span <</MCID 0>> BDC inside the Form XObject and is referenced twice (p.1 and p.5)!
  // Pixels are 100% identical!
  const crossDrawOps = [
    'q',
    `${rgb(14, 92, 118)} rg`,
    '0 0 28 28 re f',
    '1 1 1 rg',
    '11 5 6 18 re f',
    '5 11 18 6 re f',
    'Q',
  ];
  const xobjOps = isFlawed
    ? ['/Figure << /MCID 0 >> BDC', ...crossDrawOps, 'EMC']
    : ['/Artifact BMC', ...crossDrawOps, 'EMC'];
  const crossRef = pdf.addFormXObject('ClinicCross', {
    bbox: [0, 0, 28, 28],
    ops: xobjOps,
  });

  // PAGE 1: Cover Banner + Unmarked vector badge (01-005 flaw) + ClinicCross XObject call #1
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Adult Seasonal Immunisation Guide',
    subtitle: 'Northmere Community Health Trust · Autumn–Winter 2026–2027 Clinic',
    metaLine: 'Clinical Guidance Leaflet NCH-2026-09 · 42 Harbour Road, Northmere NM2 7PL',
    height: 92,
  });
  // First reference to ClinicCross Form XObject (top right inside banner)
  L.ops().push('q', '1 0 0 1 504 758 cm', '/ClinicCross Do', 'Q');

  L.drawHeading('1. Why Seasonal Immunisation Matters', { level: 2, underline: true });
  L.drawParagraph(
    'Respiratory viruses circulate most actively between October and March, placing older adults, pregnant patients and people with chronic heart, lung or metabolic conditions at higher risk of hospital admission. Vaccination reduces severe illness and shortens recovery time.'
  );
  L.drawParagraph(
    'Our clinic follows standard aseptic preparation protocols and provides bilingual consultation notes on request, including patient leaflets titled Carnet de vaccination for French-speaking residents.',
    { inlineForeign: { phrase: 'Carnet de vaccination', lang: 'fr-FR' } }
  );

  // Mistake 2 (01-005): Vector graphic box (clinic cold-chain badge) drawn with NO marked-content operator at all!
  const coldChain = L.drawFigure({
    width: 440,
    height: 56,
    unmarked: isFlawed,
    alt: 'Clinic cold-chain assurance notice: all vaccines are stored between 2 °C and 8 °C with continuous digital temperature logging.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.94 0.97 0.99 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push(`${rgb(14, 92, 118)} RG 1.0 w`);
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      L._emitTextOps(o, 'F2', 9.2, x + 14, y + 34, 'Verified Cold-Chain Storage (2 °C – 8 °C)', [14, 92, 118]);
      L._emitTextOps(o, 'F1', 8.5, x + 14, y + 16, 'Continuous digital monitoring across all Northmere Community Health clinic fridges.', [40, 48, 56]);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '01-005',
      page: coldChain.page,
      box: coldChain.box.map((n) => Math.round(n * 100) / 100),
      object: coldChain.objNum,
      where: 'Page 1, cold-chain assurance graphic box under section 1',
      why: 'The graphic and text operators inside the cold-chain assurance box are neither marked as Artifact nor tagged as real content.',
      repair: 'Wrap the box drawing and text operators in a /Figure << /MCID ... >> BDC ... EMC sequence and link it to a Figure structure element with Alt text.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // Valid trap: bold line that is NOT a heading
  L.drawCalloutBox({
    title: 'Please bring your personal immunisation record card to your appointment.',
    body: 'If you received a vaccine at a pharmacy or workplace clinic within the last twelve months, let the nurse know before your injection so your medical record stays accurate.',
    boldLeadIn: true,
  });

  // PAGE 2: Vaccine Comparison Table (15-001 flaw) + Footnote Reference as Span (19-002 flaw)
  L.newPage();
  L.drawHeading('2. Seasonal Vaccines Offered This Winter', { level: 2, underline: true });

  // Mistake 3 (19-002): Footnote superscript reference tagged as Span instead of Reference!
  const refP = L.drawParagraph(
    'Eligible adults may receive the seasonal influenza and updated respiratory booster vaccines during the same visit in opposite arms. Table 1 compares eligibility, dosing and typical protection.',
    { inlineRef: { marker: '1', asReference: !isFlawed, refTag: 'Span' } }
  );
  if (isFlawed && refP.refElem) {
    mistakes.push({
      condition: '19-002',
      page: refP.page,
      box: refP.box.map((n) => Math.round(n * 100) / 100),
      object: refP.refElem.num,
      where: 'Page 2, superscript footnote reference "1" at the end of the section 2 introductory paragraph',
      why: 'The footnote reference marker is tagged as Span instead of Reference.',
      repair: 'Change the structure element type of the superscript footnote reference from Span to Reference.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // Mistake 4 (15-001): Row header cell "RSV Adult Vaccine" in merged-cell table tagged as TD instead of TH!
  const vaxTable = L.drawTable({
    caption: 'Table 1: Seasonal adult vaccines offered at Northmere Community Health (2026–2027).',
    colWidths: [145, 92, 82, 84, 84],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Vaccine', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Target Cohort', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Schedule', isHeader: true, scope: 'Column', rowSpan: 2 },
          { text: 'Clinical Protection (%)', isHeader: true, scope: 'Column', colSpan: 2, align: 'center' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Symptomatic', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Severe Illness', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Quadrivalent Influenza', isHeader: true, scope: 'Row' },
          { text: 'All adults 60+ & risk groups' },
          { text: '1 dose / year' },
          { text: '58 %', align: 'right' },
          { text: '79 %', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Updated Seasonal Booster', isHeader: true, scope: 'Row' },
          { text: 'Adults 65+ & clinical risk' },
          { text: '1 dose / autumn' },
          { text: '64 %', align: 'right' },
          { text: '86 %', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'RSV Adult Vaccine', isHeader: true, scope: 'Row', flawTagAsTd: isFlawed },
          { text: 'Adults aged 75–79' },
          { text: 'Single dose' },
          { text: '78 %', align: 'right' },
          { text: '89 %', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Pneumococcal (PPV23)', isHeader: true, scope: 'Row' },
          { text: 'Adults 65+ (once)' },
          { text: '1 dose lifetime' },
          { text: '62 %', align: 'right' },
          { text: '81 %', align: 'right' },
        ],
      },
    ],
  });
  if (isFlawed && vaxTable.flawHits.length > 0) {
    const hit = vaxTable.flawHits[0];
    mistakes.push({
      condition: '15-001',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Table 1 row header cell "RSV Adult Vaccine"',
      why: 'The row header cell "RSV Adult Vaccine" in this merged-header table is tagged as TD instead of TH with Scope Row.',
      repair: 'Change the structure element type of "RSV Adult Vaccine" from TD to TH and add /Scope /Row.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 145, 152], spaceBefore: 14, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Protection figures represent pooled adult clinical effectiveness estimates against laboratory-confirmed illness and hospitalisation from regional surveillance reports (2025–2026).',
    { id: 'fn-northmere-1' }
  );

  // PAGE 3: Vaccine Efficacy Grouped Bar Chart (matching Table 1 numbers!)
  L.newPage();
  L.drawHeading('3. Visual Comparison of Clinical Effectiveness', { level: 2, underline: true });
  L.drawParagraph(
    'The chart below displays the severe-illness protection percentages from Table 1 across all four seasonal adult vaccines: Influenza (79 %), Seasonal Booster (86 %), RSV Adult (89 %) and Pneumococcal PPV23 (81 %).'
  );

  L.drawFigure({
    width: 460,
    height: 175,
    alt: 'Bar chart of severe-illness protection percentages from Table 1: Quadrivalent Influenza 79 percent, Updated Seasonal Booster 86 percent, RSV Adult Vaccine 89 percent, Pneumococcal PPV23 81 percent.',
    caption: 'Figure 1: Protection against severe illness (%) for seasonal adult vaccines offered in 2026–2027.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.96 0.98 0.99 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.72 0.82 0.86 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      const baseY = y + 32;
      const plotH = 108;
      o.push('0.30 0.38 0.42 RG 0.9 w');
      o.push(`${(x + 42).toFixed(2)} ${baseY.toFixed(2)} m ${(x + w - 20).toFixed(2)} ${baseY.toFixed(2)} l S`);
      const items = [
        { name: 'Influenza', val: 79 },
        { name: 'Booster', val: 86 },
        { name: 'RSV Adult', val: 89 },
        { name: 'PPV23', val: 81 },
      ];
      items.forEach((it, i) => {
        const bx = x + 68 + i * 96;
        const bh = (it.val / 100) * plotH;
        o.push(`${rgb(14, 92 + i * 12, 118 + i * 8)} rg`);
        o.push(`${bx.toFixed(2)} ${baseY.toFixed(2)} 52 ${bh.toFixed(2)} re f`);
        L._emitTextOps(o, 'F2', 8.8, bx + 12, baseY + bh + 5, `${it.val} %`, [14, 92, 118]);
        L._emitTextOps(o, 'F1', 8.4, bx + 4, baseY - 13, it.name, [40, 48, 56]);
      });
      L._emitTextOps(o, 'F2', 9.2, x + 42, y + h - 18, 'Severe-Illness Protection Rate (%)', [14, 92, 118]);
      o.push('Q');
    },
  });

  // PAGE 4: Two-Column Side Effects & Aftercare + Real Content Marked as Artifact (01-002 flaw!)
  L.newPage();
  L.drawHeading('4. Expected Side Effects and Aftercare', { level: 2, underline: true });
  L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Common mild reactions (1–2 days)' },
      { type: 'p', text: 'Temporary soreness or redness at the injection site, mild fatigue, low-grade fever or headache are normal signs that your immune system is building protection.' },
      { type: 'h3', text: 'Practical self-care' },
      { type: 'p', text: 'Keep your arm moving gently, drink plenty of fluids and rest if you feel tired. Standard paracetamol may be taken according to packet instructions if needed.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Post-vaccination observation' },
      { type: 'p', text: 'Please remain seated in the clinic waiting lounge for fifteen minutes after your injection if you have a history of fainting or previous allergies.' },
      { type: 'h3', text: 'When to contact your GP' },
      { type: 'p', text: 'Seek medical advice if a high fever persists beyond 48 hours, or if swelling at the injection site worsens after the third day.' },
    ],
  });

  L.drawHeading('Urgent Safety Notice', { level: 3 });
  // Mistake 5 (01-002): Critical anaphylaxis safety paragraph marked as Artifact!
  const safetyPara = L.drawParagraph(
    'Severe allergic reactions (anaphylaxis) are very rare, occurring in fewer than one in 100\u2019000 doses. If you experience sudden difficulty breathing, swelling of the lips or throat, or widespread hives after leaving the clinic, call emergency services on 999 immediately.',
    { asArtifact: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '01-002',
      page: safetyPara.page,
      box: safetyPara.box.map((n) => Math.round(n * 100) / 100),
      object: safetyPara.objNum,
      where: 'Page 4, urgent anaphylaxis safety paragraph under "Urgent Safety Notice"',
      why: 'Critical patient safety instructions about severe allergic reactions are marked as an Artifact instead of being tagged as real content.',
      repair: 'Replace the Artifact marked-content sequence with a tagged P structure element in reading order.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // PAGE 5: Pre-Appointment Checklist (bullets in same BT) + Second reference to ClinicCross (30-002 flaw!)
  L.newPage();
  L.drawHeading('5. Before Your Clinic Appointment', { level: 2, underline: true });
  // Second reference to ClinicCross Form XObject (triggers 30-002 in flawed version because XObject has MCID!)
  L.ops().push('q', '1 0 0 1 508 756 cm', '/ClinicCross Do', 'Q');
  if (isFlawed) {
    mistakes.push({
      condition: '30-002',
      page: 5,
      box: [508, 756, 536, 784],
      object: crossRef,
      where: 'Form XObject /ClinicCross referenced on both Page 1 and Page 5',
      why: 'The Form XObject /ClinicCross contains an MCID marked-content sequence and is referenced more than once in the document.',
      repair: 'Mark the decorative clinic cross inside /ClinicCross as an /Artifact instead of using an MCID, or emit separate non-reused Form XObjects.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawList(
    [
      'Wear loose short-sleeved clothing so the upper arm is easily accessible.',
      'Eat a light meal and drink water beforehand to reduce the chance of feeling light-headed.',
      'Bring a list of current prescribed medicines, especially blood thinners or immunosuppressants.',
      'Postpone your appointment if you currently have a fever above 38.0 °C.',
    ],
    { ordered: false, listNumbering: 'Disc', bulletsInSameBT: true }
  );

  L.drawLinkLine({
    prefix: 'Online booking and clinic directions:',
    linkText: 'https://northmere-health.example/vaccines',
    uri: 'https://northmere-health.example/vaccines',
    contents: 'Open the Northmere Community Health online vaccine booking portal',
  });

  // PAGE 6: Interactive Consent Form (28-010 flaw: checkbox widget not nested in <Form>)
  L.newPage();
  L.drawHeading('6. Patient Immunisation Consent Form', { level: 2, underline: true });
  L.drawParagraph(
    'Please complete all fields below prior to your clinic appointment. Your responses will be reviewed with you by the vaccinating nurse before any dose is given.'
  );

  L.drawTextFieldRow({
    label: 'Patient full name:',
    fieldName: 'patient_name',
    tu: 'Patient full legal name',
  });
  L.drawTextFieldRow({
    label: 'Date of birth (DD/MM/YYYY):',
    fieldName: 'patient_dob',
    tu: 'Patient date of birth in DD/MM/YYYY format',
  });
  L.drawTextFieldRow({
    label: 'GP practice name:',
    fieldName: 'gp_practice',
    tu: 'Name of registered GP practice',
  });

  // Mistake 6 (28-010): Checkbox widget annotation not nested in <Form>!
  const cb1 = L.drawCheckboxRow({
    label: 'I confirm I have no history of severe allergic reaction to any vaccine ingredient.',
    fieldName: 'consent_allergy_none',
    tu: 'Confirmation of no severe vaccine allergy history',
    flawUntaggedWidget: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-010',
      page: cb1.page,
      box: cb1.box.map((n) => Math.round(n * 100) / 100),
      object: cb1.objNum,
      where: 'Page 6, checkbox widget "consent_allergy_none"',
      why: 'The Widget annotation for the allergy confirmation checkbox is not nested within a Form structure element.',
      repair: 'Create a Form structure element containing an OBJR reference to the checkbox Widget annotation in logical reading order.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['28-002'],
    });
  }

  L.drawCheckboxRow({
    label: 'I consent to receive the seasonal vaccines ticked during my nurse consultation.',
    fieldName: 'consent_give',
    tu: 'Patient consent to receive seasonal immunisation',
  });

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
