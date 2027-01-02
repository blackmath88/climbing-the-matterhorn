import { DocBuilder } from '../lib/layout.mjs';

/**
 * Document 10: Community Heritage & Craft Micro-Grant Application Form (English, en-GB, 7 pages).
 * Variations: hierarchical ParentTree /Kids, inherited /Resources, multiple content streams per page.
 */
export function buildDoc10(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Community Heritage & Craft Micro-Grant Application — Alderton Civic Trust',
    description: 'Application guidance, scoring matrix, budget template, and interactive AcroForm for Alderton Civic Trust micro-grants (£500–£5,000).',
    creator: 'Alderton Civic Trust — Grants Committee',
    language: 'en-GB',
    seed: flawed ? 'doc10-v2' : 'doc10-v1',
    runningHeader: 'Community Heritage & Craft Micro-Grant — Alderton Civic Trust',
    runningFooter: 'Alderton Civic Trust · Registered Charity No. 0094812',
    parentTreeKids: true,
    inheritedResources: true,
    multiStreamPages: true,
    suspects: flawed, // 01-007: MarkInfo /Suspects true
    colors: {
      primary: [0.43, 0.12, 0.21],
      accent: [0.34, 0.32, 0.29],
      text: [0.13, 0.13, 0.14],
      muted: [0.42, 0.41, 0.40],
      lightBg: [0.97, 0.95, 0.95],
      border: [0.80, 0.76, 0.77],
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '01-007',
      page: null,
      box: null,
      objectRef: 'catalog',
      where: 'Catalog /MarkInfo dictionary',
      why: 'The /Suspects entry in the Catalog /MarkInfo dictionary has a value of true.',
      repair: 'Remove /Suspects true (or set /Suspects false) in the Catalog /MarkInfo dictionary.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  const banner = doc.addHeaderBanner({
    kicker: 'Spring 2027 Funding Round · Grants £500 – £5,000',
    title: 'Community Heritage & Craft Micro-Grant Application — Alderton Civic Trust',
    subtitle: 'Supporting local archives, traditional building crafts, oral history projects, and public heritage workshops across Alderton Parish',
    tagType: flawed ? 'H2' : 'H1',
  });

  if (flawed) {
    doc.recordMistake({
      condition: '14-002',
      page: 1,
      box: banner.hNode.bbox,
      objectRef: banner.hNode,
      where: 'Page 1 document main heading ("Community Heritage & Craft Micro-Grant Application...")',
      why: 'The document uses numbered headings, but the first heading tag is <H2> instead of <H1>.',
      repair: 'Change the first numbered heading tag on page 1 from <H2> to <H1>.',
      personSupplies: 'H1',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('1. Programme Purpose and Eligibility', { level: 2, accentBar: true });
  doc.addParagraph(
    'Alderton Civic Trust awards micro-grants between £500 and £5,000 to constituted voluntary groups, parish heritage societies, community interest companies, and local schools within twenty miles of Alderton Market Cross. Projects must deliver a lasting public heritage or traditional craft benefit within twelve months of award.',
    {}
  );

  doc.addList([
    'Eligible applicants: Registered charities, unincorporated community groups with a written constitution and bank account, parish councils, and CICs.',
    'Match funding: At least 15 % of total project cost must be contributed in cash or documented volunteer time (valued at £15 per hour).',
    'Closing date: 30 April 2027 at 17:00 BST. Panel decisions are notified by 4 June 2027.',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('2. Assessment Criteria and Sample Budget Structure', { level: 2, accentBar: true });

  doc.addTable({
    caption: 'Table 1: Grants Committee scoring framework (maximum 100 points)',
    colWidths: [155, 245, 87],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Assessment Criterion', th: true, scope: 'Column' },
          { text: 'Evidence Reviewed by Panel', th: true, scope: 'Column' },
          { text: 'Weight', th: true, scope: 'Column', align: 'right' },
        ],
      },
      { cells: [{ text: 'Heritage & Craft Significance' }, { text: 'Preservation of endangered local skills, sites, or records' }, { text: '35 pts', align: 'right' }] },
      { cells: [{ text: 'Public Access & Inclusion' }, { text: 'Free workshops, open digital archive, step-free venue' }, { text: '30 pts', align: 'right' }] },
      { cells: [{ text: 'Budget Realism & Value' }, { text: 'Written supplier quotes and clear match-funding breakdown' }, { text: '20 pts', align: 'right' }] },
      { cells: [{ text: 'Governance & Delivery' }, { text: 'Named project lead, safeguarding policy, realistic schedule' }, { text: '15 pts', align: 'right' }] },
    ],
  });

  const budgetTable = doc.addTable({
    caption: 'Table 2: Illustrative micro-grant budget breakdown (£)',
    colWidths: [165, 80, 80, 80, 82],
    tableFlaw: flawed ? 'cellOutsideRow' : null,
    rows: [
      {
        header: true,
        cells: [
          { text: 'Cost Category', th: true, rowSpan: 2, id: 'gr-cat', scope: 'Column' },
          { text: 'Funding Sources (£)', th: true, colSpan: 2, id: 'gr-src', scope: 'Column', align: 'center' },
          { text: 'Line Totals (£)', th: true, colSpan: 2, id: 'gr-tot', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'Trust Grant', th: true, id: 'gr-tr', headers: ['gr-src'], align: 'right' },
          { text: 'Match / In-Kind', th: true, id: 'gr-mt', headers: ['gr-src'], align: 'right' },
          { text: 'Total Cost', th: true, id: 'gr-tc', headers: ['gr-tot'], align: 'right' },
          { text: 'Share (%)', th: true, id: 'gr-sh', headers: ['gr-tot'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Specialist craft tutor fees', th: true, scope: 'Row', id: 'gb-1' },
          { text: '1,600', headers: ['gb-1', 'gr-src', 'gr-tr'], align: 'right' },
          { text: '200', headers: ['gb-1', 'gr-src', 'gr-mt'], align: 'right' },
          { text: '1,800', headers: ['gb-1', 'gr-tot', 'gr-tc'], align: 'right' },
          { text: '45.0 %', headers: ['gb-1', 'gr-tot', 'gr-sh'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Timber, lime mortar & tools', th: true, scope: 'Row', id: 'gb-2' },
          { text: '1,150', headers: ['gb-2', 'gr-src', 'gr-tr'], align: 'right' },
          { text: '250', headers: ['gb-2', 'gr-src', 'gr-mt'], align: 'right' },
          { text: '1,400', headers: ['gb-2', 'gr-tot', 'gr-tc'], align: 'right' },
          { text: '35.0 %', headers: ['gb-2', 'gr-tot', 'gr-sh'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Venue hire & volunteer hours', th: true, scope: 'Row', id: 'gb-3' },
          { text: '450', headers: ['gb-3', 'gr-src', 'gr-tr'], align: 'right' },
          { text: '350', headers: ['gb-3', 'gr-src', 'gr-mt'], align: 'right' },
          { text: '800', headers: ['gb-3', 'gr-tot', 'gr-tc'], align: 'right' },
          { text: '20.0 %', headers: ['gb-3', 'gr-tot', 'gr-sh'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Project Total', th: true, scope: 'Row', id: 'gb-tot' },
          { text: '3,200', headers: ['gb-tot', 'gr-src', 'gr-tr'], align: 'right' },
          { text: '800', headers: ['gb-tot', 'gr-src', 'gr-mt'], align: 'right' },
          { text: '4,000', headers: ['gb-tot', 'gr-tot', 'gr-tc'], align: 'right' },
          { text: '100.0 %', headers: ['gb-tot', 'gr-tot', 'gr-sh'], align: 'right' },
        ],
      },
    ],
  });

  if (flawed) {
    const outCell = budgetTable.cellNodes.find((cn) => cn.r === 5 && cn.c === 0);
    doc.recordMistake({
      condition: '09-004',
      page: budgetTable.pageIdx + 1,
      box: outCell.bbox,
      objectRef: outCell.node,
      where: 'Page 2 Table 2 final row first cell ("Project Total")',
      why: 'The cell "Project Total" is placed directly under <Table> outside its <TR> row, violating ISO 32000-1 Table 337.',
      repair: 'Move the <TH> cell "Project Total" inside the final <TR> row as its first child.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('3. Governance Documents and Policies', { level: 2, accentBar: true });
  const polPara = doc.addParagraph([
    { text: 'Before completing Sections A–C, applicants should review our grant-making terms in the Trust Constitution at ' },
    { text: 'https://alderton-trust.example/constitution', linkUri: 'https://alderton-trust.example/constitution', linkContents: 'Alderton Civic Trust Constitution and Grant Terms' },
    { text: '. Any project involving children or vulnerable adults must also confirm compliance with our Safeguarding Policy available at ' },
    {
      text: 'https://alderton-trust.example/safeguarding',
      linkUri: 'https://alderton-trust.example/safeguarding',
      linkContents: 'Alderton Civic Trust Safeguarding Policy',
      linkFlaw: flawed ? '28-011' : null,
    },
    { text: '.' },
  ]);

  if (flawed) {
    const linkRec = polPara.special.find((s) => s.kind === 'linkAnnot');
    doc.recordMistake({
      condition: '28-011',
      page: linkRec.pageIdx + 1,
      box: linkRec.bbox,
      objectRef: () => linkRec.annotEntry.objNum,
      where: 'Page 3 Safeguarding Policy hyperlink ("https://alderton-trust.example/safeguarding")',
      why: 'The /Link annotation for the Safeguarding Policy URL is not nested inside a <Link> structure element.',
      repair: 'Wrap the hyperlink text and an OBJR referencing the Safeguarding Policy /Link annotation inside a <Link> structure element.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addParagraph(
    'Ineligible costs include retrospective expenditure incurred before the grant offer letter, routine statutory maintenance, political campaigning, and hospitality alcohol.',
    {}
  );

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('Section A: Applicant Organisation Details', { level: 2, accentBar: true });
  doc.addFormField({
    label: 'Name of applicant organisation:',
    fieldName: 'org_name',
    tooltip: 'Enter the full legal name of the applicant organisation',
    width: 350,
  });
  doc.addFormField({
    label: 'Charity / CIC / Registration number (if applicable):',
    fieldName: 'org_reg',
    tooltip: 'Enter the Charity Commission or Companies House registration number',
    width: 220,
  });
  doc.addFormField({
    label: 'Primary contact full name and role:',
    fieldName: 'lead_name',
    tooltip: 'Full name and role of the primary project contact',
    width: 350,
  });
  doc.addFormField({
    label: 'Primary contact email address:',
    fieldName: 'lead_email',
    tooltip: 'Email address for panel correspondence',
    width: 320,
  });
  doc.addFormField({
    label: 'Daytime telephone number:',
    fieldName: 'lead_phone',
    tooltip: 'Daytime telephone number for the primary contact',
    width: 220,
  });

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('Section B: Project Summary and Grant Request', { level: 2, accentBar: true });
  doc.addFormField({
    label: 'Project title (maximum 12 words):',
    fieldName: 'proj_title',
    tooltip: 'Short descriptive title for the proposed heritage or craft project',
    width: 360,
  });
  doc.addFormField({
    label: 'Planned start date (DD/MM/YYYY):',
    fieldName: 'proj_start',
    tooltip: 'Planned project start date in day month year format',
    width: 180,
  });
  doc.addFormField({
    label: 'Planned completion date (DD/MM/YYYY):',
    fieldName: 'proj_end',
    tooltip: 'Planned project completion date within twelve months of award',
    width: 180,
  });
  doc.addFormField({
    label: 'Total estimated project cost (£):',
    fieldName: 'proj_total_cost',
    tooltip: 'Total project cost in pounds sterling including match funding',
    width: 180,
  });
  const untaggedGrant = doc.addFormField({
    label: 'Grant amount requested from Alderton Civic Trust (£500–£5,000):',
    fieldName: 'proj_grant_req',
    tooltip: 'Grant amount requested between 500 and 5000 pounds',
    width: 180,
    flaw: flawed ? '28-010' : null,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '28-010',
      page: untaggedGrant.pageIdx + 1,
      box: untaggedGrant.bbox,
      objectRef: () => untaggedGrant.annotEntry.objNum,
      where: 'Page 5 interactive form field "Grant amount requested from Alderton Civic Trust"',
      why: 'The widget annotation for the requested grant amount is not nested within a <Form> structure element.',
      repair: 'Wrap the "proj_grant_req" widget annotation OBJR inside a <Form> structure element and add its /StructParent entry to the ParentTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 6 ====================
  const p6 = doc.addPage();
  if (flawed) {
    p6.tabs = null; // 28-008: Page containing annotations omits /Tabs entry
    doc.recordMistake({
      condition: '28-008',
      page: 6,
      box: [0, 0, 595.28, 841.89],
      objectRef: () => p6.objNum,
      where: 'Page 6 dictionary (page containing interactive form fields)',
      why: 'Page 6 contains interactive widget annotations, but its page dictionary omits the required /Tabs entry.',
      repair: 'Add /Tabs /S to the Page 6 dictionary.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  doc.addHeading('Section C: Declarations and Authorised Signatory', { level: 2, accentBar: true });
  doc.addFormField({
    label: 'We confirm the organisation holds current public liability insurance:',
    fieldName: 'decl_insurance',
    tooltip: 'Confirmation of current public liability insurance',
    kind: 'checkbox',
  });
  doc.addFormField({
    label: 'We confirm compliance with the Alderton Civic Trust Safeguarding Policy:',
    fieldName: 'decl_safeguarding',
    tooltip: 'Confirmation of compliance with the Safeguarding Policy',
    kind: 'checkbox',
  });
  doc.addFormField({
    label: 'Authorised signatory full name and position:',
    fieldName: 'decl_signatory',
    tooltip: 'Full name and position of the authorised committee signatory',
    width: 340,
  });
  doc.addFormField({
    label: 'Date of declaration (DD/MM/YYYY):',
    fieldName: 'decl_date',
    tooltip: 'Date on which the application declaration is signed',
    width: 180,
  });

  // ==================== PAGE 7 ====================
  doc.addPage();
  doc.addHeading('4. Submission Checklist and Contact', { level: 2, accentBar: true });
  doc.addList([
    'Save this completed PDF form together with your latest annual accounts and two supplier quotes.',
    'Email the complete pack to grants@alderton-trust.example before 17:00 BST on 30 April 2027.',
    'Postal submissions may be sent to: Grants Officer, Alderton Civic Trust, 9 Market Cross, Alderton, AD2 7PL.',
  ], { ordered: true, listNumbering: 'Decimal' });

  doc.addParagraph(
    'All applicants receive an email acknowledgement within three working days. Unsuccessful applicants are offered written panel feedback on request.',
    {}
  );

  return doc.finalize();
}
