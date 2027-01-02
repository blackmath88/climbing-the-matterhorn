import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC06_META = {
  documentId: 'doc06',
  language: 'en-GB',
  correctFile: 'n8w5c2y6.pdf',
  flawedFile: 'j4s9l1v3.pdf',
};

export function buildDoc06(isFlawed) {
  const realTitle = 'Westbrook Valley Academy — School Timetable and Holiday Calendar 2026–2027';
  const roleMap = {
    AcademyBanner: 'H1',
    TermSection: 'H2',
  };

  let headerFlawHit = null;

  const pdf = new PdfDocument({
    title: isFlawed ? 'Document1' : realTitle, // Mistake 1 (06-004): dc:title does not clearly identify the document
    description: 'Weekly lesson timetable for Year 6 and full 2026–2027 academic holiday calendar for Westbrook Valley Academy.',
    creator: 'Westbrook Valley Academy',
    lang: isFlawed ? null : 'en-GB', // Mistake 2 (11-001): natural language cannot be determined
    seed: isFlawed ? 'doc06-v-b' : 'doc06-v-a',
    inheritedResources: true,
    roleMap,
    createDate: '2026-08-24T09:00:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F4',
    boldFont: 'F5',
    italicFont: 'F6',
    monoFont: 'F7',
    accent: [34, 96, 62],
    accentLight: [236, 244, 238],
    headerText: 'Westbrook Valley Academy · Timetable & Holiday Calendar 2026–2027',
    footerLeft: 'Westbrook Valley Academy · 14 Meadow Lane · Westbrook WB4 2HT',
    pageWord: 'Page',
    splitTextPieces: true,
    headerFlaw: isFlawed
      ? {
          pageIndex: 3, // Page 4 running header tagged as P instead of pagination Artifact (18-001)
          mode: 'taggedAsP',
          onRecord: (hit) => { headerFlawHit = hit; },
        }
      : null,
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '06-004',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'XMP Metadata dc:title entry',
      why: 'The dc:title metadata value is generic ("Document1") and does not clearly identify the school timetable and holiday calendar.',
      repair: 'Replace dc:title with "Westbrook Valley Academy — School Timetable and Holiday Calendar 2026–2027".',
      personSupplies: realTitle,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
    mistakes.push({
      condition: '11-001',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog dictionary (/Lang omitted)',
      why: 'Neither the Catalog nor the document structure elements declare a natural language, so natural language for page text cannot be determined.',
      repair: 'Add /Lang (en-GB) to the Catalog dictionary.',
      personSupplies: 'en-GB',
      evidenceNeeded: 'file',
      acceptAlso: ['11-002', '11-003', '11-006'],
    });
  }

  // PAGE 1: Cover Banner & Welcome Note
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'School Timetable and Holiday Calendar',
    subtitle: 'Westbrook Valley Academy · Academic Year 2026–2027 · Year 6 Cohort',
    metaLine: 'Head Teacher: Margaret Hollis · Issued August 2026 · 14 Meadow Lane, Westbrook',
    titleTag: 'AcademyBanner',
    height: 92,
  });

  L.drawHeading('1. Welcome to the 2026–2027 Academic Year', { level: 2, tag: 'TermSection', underline: true });
  L.drawParagraph(
    'This booklet sets out the weekly Year 6 teaching timetable, key term dates, bank holidays and parent communication routines for the 2026–2027 academic year. Morning registration opens promptly at 08:45 and the main school day concludes at 15:20.'
  );
  L.drawParagraph(
    'Our modern languages curriculum continues twice weekly on Tuesdays and Thursdays, including guided conversation sessions in French where pupils practise everyday greetings such as Bonjour tout le monde and classroom dialogues.',
    { inlineForeign: { phrase: 'Bonjour tout le monde', lang: 'fr-FR' } }
  );

  L.drawHeading('Core school day timings', { level: 3 });
  // Valid trap in BOTH versions: bulletsInSameBT = true
  L.drawList(
    [
      '08:30 — Playground gates open with staff supervision; breakfast club closes at 08:40.',
      '08:45 — Form registration and morning assembly (Monday, Wednesday and Friday).',
      '10:30 – 10:50 — Mid-morning break; fruit snacks available for all primary classes.',
      '12:30 – 13:20 — Lunch break in the West Hall dining room and courtyard.',
      '15:20 — End of core lessons; after-school clubs run until 16:30.',
    ],
    { ordered: false, listNumbering: 'Disc', bulletsInSameBT: true }
  );

  // PAGE 2: Weekly Timetable Grid with Merged Double-Period Cells (09-004 flaw: TH outside TR)
  L.newPage();
  L.drawHeading('2. Year 6 Weekly Lesson Timetable', { level: 2, tag: 'TermSection', underline: true });
  L.drawParagraph(
    'Double periods for Science Laboratory (Wednesday) and Physical Education (Friday) span two consecutive teaching blocks. Pupils should bring laboratory aprons on Wednesdays and outdoor sports kit on Fridays.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 3 (09-004): TH cell "Friday" placed directly under THead outside TR!
  const ttTable = L.drawTable({
    caption: 'Table 1: Year 6 weekly timetable (08:50–15:20, including merged double periods).',
    colWidths: [82, 81, 81, 81, 81, 81],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Period', isHeader: true, scope: 'Column' },
          { text: 'Monday', isHeader: true, scope: 'Column' },
          { text: 'Tuesday', isHeader: true, scope: 'Column' },
          { text: 'Wednesday', isHeader: true, scope: 'Column' },
          { text: 'Thursday', isHeader: true, scope: 'Column' },
          { text: 'Friday', isHeader: true, scope: 'Column', flawCellOutsideRow: isFlawed },
        ],
      },
      {
        cells: [
          { text: '08:50–09:40', isHeader: true, scope: 'Row' },
          { text: 'Mathematics' },
          { text: 'English' },
          { text: 'Science Lab (Double)', rowSpan: 2 },
          { text: 'Mathematics' },
          { text: 'English' },
        ],
      },
      {
        cells: [
          { text: '09:40–10:30', isHeader: true, scope: 'Row' },
          { text: 'English' },
          { text: 'French' },
          { text: 'Geography' },
          { text: 'Mathematics' },
        ],
      },
      {
        cells: [
          { text: '10:50–11:40', isHeader: true, scope: 'Row' },
          { text: 'History' },
          { text: 'Mathematics' },
          { text: 'English' },
          { text: 'French' },
          { text: 'Computing' },
        ],
      },
      {
        cells: [
          { text: '11:40–12:30', isHeader: true, scope: 'Row' },
          { text: 'Art & Design' },
          { text: 'Music' },
          { text: 'Mathematics' },
          { text: 'Science' },
          { text: 'Reading Club' },
        ],
      },
      {
        cells: [
          { text: '13:20–14:20', isHeader: true, scope: 'Row' },
          { text: 'Geography' },
          { text: 'Computing' },
          { text: 'History' },
          { text: 'Art & Design' },
          { text: 'Physical Ed. (Double)', rowSpan: 2 },
        ],
      },
      {
        cells: [
          { text: '14:20–15:20', isHeader: true, scope: 'Row' },
          { text: 'Music' },
          { text: 'Reading Club' },
          { text: 'Citizenship' },
          { text: 'Drama' },
        ],
      },
    ],
  });
  if (isFlawed && ttTable.flawHits.length > 0) {
    const hit = ttTable.flawHits[0];
    mistakes.push({
      condition: '09-004',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 2, Table 1 column header cell "Friday"',
      why: 'The TH cell for "Friday" is attached directly to THead outside its TR header row, violating ISO 32000-1 Table 337.',
      repair: 'Move the TH cell "Friday" inside the TR element of THead as its final column header.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 145, 136], spaceBefore: 14, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Swimming lessons replace Friday afternoon Physical Education during the second half of the Spring Term (February to March 2027).',
    { id: 'fn-westbrook-1' }
  );

  // PAGE 3: Two-Column Parent Info + Untagged Heading (14-001 flaw)
  L.newPage();
  L.drawHeading('3. Parent Information and Daily Routines', { level: 2, tag: 'TermSection', underline: true });
  L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'School lunches and allergies' },
      { type: 'p', text: 'Hot meals are cooked on site daily on a three-week rotating menu. Parents of children with food allergies must update the medical care card at the school office before the start of each term.' },
      { type: 'h3', text: 'Homework expectations' },
      { type: 'p', text: 'Year 6 pupils receive twenty minutes of reading nightly plus one Mathematics and one English task set on Mondays for return on Fridays.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Uniform and lost property' },
      { type: 'p', text: 'Please label all jumpers, coats and sports bags clearly with your child\u2019s full name. Unclaimed items are displayed near the library entrance every Friday afternoon.' },
      { type: 'h3', text: 'Parent consultations' },
      { type: 'p', text: 'Formal progress meetings take place in November 2026 and March 2027, with online booking slots opening two weeks prior to each evening.' },
    ],
  });

  // Mistake 4 (14-001): Visually identical section heading tagged as P instead of H2!
  const untaggedH = L.drawHeading('4. Absence Reporting and School Transport', {
    level: 2,
    tag: isFlawed ? 'P' : 'TermSection',
    underline: true,
    addOutline: !isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '14-001',
      page: untaggedH.page,
      box: untaggedH.box.map((n) => Math.round(n * 100) / 100),
      object: untaggedH.objNum,
      where: 'Page 3, section heading "4. Absence Reporting and School Transport"',
      why: 'The major numbered section heading is styled identically to other H2 headings but is tagged as P instead of an H2 heading.',
      repair: 'Change the structure element type of "4. Absence Reporting and School Transport" from P to H2 (or TermSection role-mapped to H2).',
      personSupplies: 'H2',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawParagraph(
    'If your child is unwell and unable to attend school, please telephone the attendance line on 01632 960 412 before 08:30 on each morning of absence. Unexplained absences are followed up by text message at 09:15.'
  );
  L.drawParagraph(
    'Dedicated school buses serving North Bridge, Millford and Oakridge arrive at Meadow Lane at 08:35 and depart at 15:30 sharp. Bus passes are issued annually by the county transport office.'
  );

  // PAGE 4: Full-Year Holiday Calendar (VALID TRAP: table without row headers!) + Running Header flaw (18-001)
  L.newPage();
  if (isFlawed && headerFlawHit) {
    mistakes.push({
      condition: '18-001',
      page: headerFlawHit.page,
      box: headerFlawHit.box.map((n) => Math.round(n * 100) / 100),
      object: headerFlawHit.object,
      where: 'Page 4, running page header "Westbrook Valley Academy · Timetable & Holiday Calendar 2026–2027"',
      why: 'The running page header on page 4 is tagged as a real-content P element instead of being marked as a Pagination Header Artifact.',
      repair: 'Remove the P structure element for the page 4 running header and mark it as /Artifact << /Type /Pagination /Subtype /Header >>.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-001'],
    });
  }

  L.drawHeading('5. Holiday Calendar and Term Dates 2026–2027', { level: 2, tag: 'TermSection', underline: true });
  L.drawParagraph(
    'The calendar below lists all term starts, half-term breaks, main holidays and staff training (INSET) days for 2026–2027. Pupils do not attend on INSET days.'
  );

  // Valid trap: table without row headers that needs none (chronological date log)
  L.drawTable({
    caption: 'Table 2: Westbrook Valley Academy term dates and holidays for 2026–2027.',
    colWidths: [110, 155, 130, 92],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Term', isHeader: true, scope: 'Column' },
          { text: 'Event / Break', isHeader: true, scope: 'Column' },
          { text: 'Dates', isHeader: true, scope: 'Column' },
          { text: 'School Days', isHeader: true, scope: 'Column', align: 'right' },
        ],
      },
      { cells: [{ text: 'Autumn 2026' }, { text: 'First Half Term' }, { text: '3 Sep – 23 Oct 2026' }, { text: '37', align: 'right' }] },
      { cells: [{ text: 'Autumn 2026' }, { text: 'Autumn Half-Term Holiday' }, { text: '26 Oct – 30 Oct 2026' }, { text: '0', align: 'right' }] },
      { cells: [{ text: 'Autumn 2026' }, { text: 'Second Half Term' }, { text: '2 Nov – 18 Dec 2026' }, { text: '35', align: 'right' }] },
      { cells: [{ text: 'Winter Break' }, { text: 'Christmas Holiday' }, { text: '21 Dec – 1 Jan 2027' }, { text: '0', align: 'right' }] },
      { cells: [{ text: 'Spring 2027' }, { text: 'First Half Term' }, { text: '4 Jan – 12 Feb 2027' }, { text: '30', align: 'right' }] },
      { cells: [{ text: 'Spring 2027' }, { text: 'Spring Half-Term Holiday' }, { text: '15 Feb – 19 Feb 2027' }, { text: '0', align: 'right' }] },
      { cells: [{ text: 'Spring 2027' }, { text: 'Second Half Term' }, { text: '22 Feb – 25 Mar 2027' }, { text: '24', align: 'right' }] },
      { cells: [{ text: 'Spring Break' }, { text: 'Easter Holiday' }, { text: '26 Mar – 9 Apr 2027' }, { text: '0', align: 'right' }] },
      { cells: [{ text: 'Summer 2027' }, { text: 'First Half Term' }, { text: '12 Apr – 28 May 2027' }, { text: '34', align: 'right' }] },
      { cells: [{ text: 'Summer 2027' }, { text: 'Summer Half-Term Holiday' }, { text: '31 May – 4 Jun 2027' }, { text: '0', align: 'right' }] },
      { cells: [{ text: 'Summer 2027' }, { text: 'Second Half Term' }, { text: '7 Jun – 20 Jul 2027' }, { text: '30', align: 'right' }] },
    ],
  });
  L.drawParagraph(
    'Total pupil teaching days across the 2026–2027 academic year: 190 days (Autumn 72, Spring 54, Summer 64), plus 5 staff INSET days.'
  );

  // PAGE 5: Attendance Bar Chart (13-005 flaw: ActualText used instead of Alt on Figure!)
  L.newPage();
  L.drawHeading('6. Attendance Summary by Term (Previous Year)', { level: 2, tag: 'TermSection', underline: true });
  L.drawParagraph(
    'Consistent attendance directly supports pupil progress across all subjects. During 2025–2026, Year 6 achieved an overall average of 96.4 % attendance: 96.8 % in Autumn, 95.6 % in Spring and 96.8 % in Summer.'
  );

  const attAlt = 'Bar chart of Year 6 attendance rates by term in 2025–2026: Autumn 96.8 percent, Spring 95.6 percent, Summer 96.8 percent, compared against the 95.0 percent academy target line.';
  // Mistake 5 (13-005): ActualText used instead of Alt on Figure!
  const attFig = L.drawFigure({
    width: 440,
    height: 170,
    alt: isFlawed ? null : attAlt,
    omitAlt: isFlawed,
    actualText: isFlawed ? attAlt : null,
    caption: 'Figure 1: Year 6 termly attendance percentages compared with the 95.0 % target.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      o.push('0.97 0.98 0.97 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.74 0.80 0.76 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      const baseY = y + 32;
      const plotH = 104;
      // Scale from 90% to 100%
      const yFor = (pct) => baseY + ((pct - 90) / 10) * plotH;
      // Target 95% dashed line
      const ty95 = yFor(95);
      o.push('0.78 0.45 0.14 RG 1.0 w [4 3] 0 d');
      o.push(`${(x + 36).toFixed(2)} ${ty95.toFixed(2)} m ${(x + w - 20).toFixed(2)} ${ty95.toFixed(2)} l S [] 0 d`);
      L._emitTextOps(o, 'F2', 7.8, x + w - 78, ty95 + 5, 'Target: 95.0 %', [170, 92, 24]);

      o.push('0.35 0.40 0.38 RG 0.9 w');
      o.push(`${(x + 36).toFixed(2)} ${baseY.toFixed(2)} m ${(x + w - 20).toFixed(2)} ${baseY.toFixed(2)} l S`);

      const terms = [
        { name: 'Autumn 2025', val: 96.8 },
        { name: 'Spring 2026', val: 95.6 },
        { name: 'Summer 2026', val: 96.8 },
      ];
      terms.forEach((t, idx) => {
        const bx = x + 56 + idx * 96;
        const bh = yFor(t.val) - baseY;
        o.push(`${rgb(34, 96 + idx * 10, 62)} rg`);
        o.push(`${bx.toFixed(2)} ${baseY.toFixed(2)} 54 ${bh.toFixed(2)} re f`);
        L._emitTextOps(o, 'F2', 8.5, bx + 10, baseY + bh + 5, `${t.val.toFixed(1)} %`, [34, 96, 62]);
        L._emitTextOps(o, 'F1', 8.2, bx + 0, baseY - 13, t.name, [45, 55, 48]);
      });
      L._emitTextOps(o, 'F2', 9.2, x + 48, y + h - 18, 'Year 6 Termly Attendance Rate (%)', [34, 96, 62]);
      o.push('Q');
    },
  });
  if (isFlawed) {
    mistakes.push({
      condition: '13-005',
      page: attFig.page,
      box: attFig.box.map((n) => Math.round(n * 100) / 100),
      object: attFig.objNum,
      where: 'Page 5, attendance bar chart Figure 1',
      why: 'The Figure element uses ActualText instead of Alt for a bar chart graphic where alternative text is appropriate.',
      repair: 'Move the chart description from /ActualText to /Alt on the Figure structure element and remove /ActualText.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  // PAGE 6: Parent Portal Links & Permission Slip Form (28-005 flaw: missing TU and Alt on form field)
  L.newPage();
  L.drawHeading('7. Parent Portal and Local Visits Permission Slip', { level: 2, tag: 'TermSection', underline: true });
  L.drawParagraph(
    'Please complete the short permission slip below to confirm consent for supervised local walking visits within Westbrook during the 2026–2027 academic year.'
  );
  L.drawLinkLine({
    prefix: 'Parent portal and lunch menus:',
    linkText: 'https://westbrook-academy.example/parents',
    uri: 'https://westbrook-academy.example/parents',
    contents: 'Open the Westbrook Valley Academy parent portal',
  });

  // Mistake 6 (28-005): Form field widget omits TU and its enclosing Form tag has no Alt
  const pupilField = L.drawTextFieldRow({
    label: 'Pupil full name:',
    fieldName: 'pupil_name',
    tu: 'Full name of Year 6 pupil',
    flawOmitTu: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-005',
      page: pupilField.page,
      box: pupilField.box.map((n) => Math.round(n * 100) / 100),
      object: pupilField.objNum,
      where: 'Page 6, text field widget "pupil_name" ("Pupil full name")',
      why: 'The form field does not have a TU tooltip entry and its enclosing Form structure element has no Alt attribute.',
      repair: 'Add /TU (Full name of Year 6 pupil) to the Widget annotation dictionary.',
      personSupplies: 'Full name of Year 6 pupil',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawTextFieldRow({
    label: 'Emergency daytime telephone:',
    fieldName: 'parent_phone',
    tu: 'Parent or guardian emergency daytime telephone number',
  });
  L.drawCheckboxRow({
    label: 'I grant permission for supervised local walking visits within Westbrook.',
    fieldName: 'local_visits_ok',
    tu: 'Consent for supervised local walking visits',
  });

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
