import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc08',
  slug: 'kestrel-bay-emergency',
  language: 'en',
  title: 'Kestrel Bay Industrial Park — Emergency Response Handbook',
};

const FLAWS = {
  f_14_002: {
    condition: '14-002',
    where: 'Page 1, main document heading "Emergency Response Handbook — Quick Action Card"',
    why: 'The document uses numbered headings, but the first heading tag is H2 instead of H1.',
    repair: 'Change the first heading structure element from H2 to H1.',
    personSupplies: 'Heading level H1',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_01_003: {
    condition: '01-003',
    where: 'Page 2, first paragraph under "Fire Alarm Activation Steps"',
    why: 'An Artifact marked-content sequence is nested inside a tagged P marked-content sequence.',
    repair: 'Move the Artifact marked-content sequence outside the P marked-content sequence as a sibling.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_13_001: {
    condition: '13-001',
    where: 'Page 3, Kestrel Bay Industrial Park assembly-point site schematic',
    why: 'The vector site diagram graphics are tagged as P instead of Figure.',
    repair: 'Change the structure element type from P to Figure and include a descriptive Alt attribute.',
    personSupplies: 'Site schematic showing Halls A, B, and C, North Gate access road, and Assembly Points Alpha (North Lawn) and Bravo (Harbour Quayside).',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_09_002: {
    condition: '09-002',
    where: 'Page 4, hazardous-material response table nested inside the H2 heading element',
    why: 'A Table structure element is nested as a child of an H2 heading element, which is semantically inappropriate.',
    repair: 'Move the Table structure element out of the H2 element so it is a sibling following the heading.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_28_001: {
    condition: '28-001',
    where: 'Page 5, interactive form field "Site Safety Warden Name"',
    why: 'The Form widget structure element is placed at the end of the structure tree instead of its visual reading position before the inspection checkboxes.',
    repair: 'Move the Form structure element into logical reading order immediately after its label paragraph.',
    personSupplies: 'Place Form field after "Site Safety Warden Name" label and before the drill checklist',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['09-001'],
  },
  f_28_010: {
    condition: '28-010',
    where: 'Page 5, interactive checkbox "Quarterly evacuation drill logged in site register"',
    why: 'The Widget annotation is nested inside a P structure element instead of a Form structure element.',
    repair: 'Change the enclosing structure element for the Widget OBJR from P to Form.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: ['28-002'],
  },
};

export function buildDoc08(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Kestrel Bay Estate Safety Office',
    language: 'en',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 66, bottom: 56, left: 50, right: 50 },
    writerOptions: {
      compressedObjects: false,
      multiStream: true,
      useMcr: true,
      parentTreeKids: false,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Kestrel Bay Industrial Park — Emergency Response Handbook',
        rightLabel: 'Safety Revision 2027.1 · Keep Accessible',
        footerLeft: 'Kestrel Bay Estate Safety Office · Control Gatehouse · Ext. 2222',
        pageWord: 'Page',
        ofWord: 'of',
        accentColor: '#A61C1C',
      }),
  });

  // --- PAGE 1: Emergency Contacts & Immediate Action Card (with Flaw 14-002 H2 as first heading) ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#A61C1C')} 50 738 495.28 56 re f Q`);
    ops.push(`q ${rgbFill('#B86B00')} 50 732 495.28 6 re f Q`);
  });
  doc.cursorY = 784;
  doc.addParagraph('KESTREL BAY INDUSTRIAL PARK · ESTATE SAFETY OFFICE', {
    font: 'sansBold',
    fontSize: 8.8,
    lineHeight: 11,
    color: '#FAD4D4',
    x: 62,
    width: 470,
    spaceAfter: 3,
  });
  doc.addHeading(1, 'Emergency Response Handbook — Quick Action Card', {
    font: 'sansBold',
    fontSize: 16.5,
    lineHeight: 20,
    color: '#FFFFFF',
    x: 62,
    width: 470,
    spaceBefore: 0,
    spaceAfter: 18,
    flaw14002: 'f_14_002',
  });
  doc.cursorY = 712;

  doc.addParagraph(
    'This handbook applies to all tenant staff, visiting contractors, and delivery drivers operating across Halls A, B, and C at Kestrel Bay Industrial Park. Review the emergency numbers and evacuation routes on your first day on site and following any quarterly layout change.',
    { fontSize: 10, spaceAfter: 10 }
  );

  doc.addHeading(2, 'Priority Emergency Numbers (24/7)', { color: '#A61C1C', accentBarColor: '#A61C1C' });
  doc.addTable(
    [
      ['Service / Desk', 'Telephone / Radio', 'When to Call'],
      ['Public Emergency Services (Fire, Ambulance, Police)', '999 or 112', 'Life-threatening injury, active fire, major chemical release'],
      ['Kestrel Bay 24-Hour Control Gatehouse', '+44 1632 555 222 (Ext. 2222)', 'Immediately after dialling 999 to guide responders through North Gate'],
      ['Estate Electrical & Gas Isolation Team', '+44 1632 555 240 (Ch. 4)', 'Power failure, damaged overhead line, suspected natural gas smell'],
      ['Harbour Spill Containment Unit', '+44 1632 555 265 (Ch. 6)', 'Oil, coolant, or solvent spill near quayside surface drains'],
    ],
    {
      headerBg: '#A61C1C',
      stripeBg: '#FDF4F4',
      colWidths: [175, 130, 190.28],
    }
  );

  doc.addHeading(2, 'Alarm Tone Identification', { color: '#A61C1C', accentBarColor: '#B86B00' });
  doc.addList(
    [
      'Continuous rising-and-falling siren: Full estate evacuation. Leave immediately via the nearest green-lit exit to Assembly Point Alpha or Bravo.',
      'Intermittent pulsed horn (3 seconds on, 3 seconds off): Shelter-in-place advisory for external vapour plume. Close vents, shut roller doors, and await gatehouse radio clearance.',
      'Weekly Tuesday 10:00 ten-second chime: Scheduled sounder verification only; no evacuation required unless chime continues beyond fifteen seconds.',
    ],
    { ordered: false, lblColor: '#A61C1C' }
  );

  // --- PAGE 2: Fire Evacuation Procedure (with Flaw 01-003 Artifact nested inside P) ---
  doc.addPage();
  doc.addHeading(2, 'Fire Alarm Activation Steps', { color: '#A61C1C', accentBarColor: '#A61C1C', spaceBefore: 0 });
  doc.addParagraph(
    'If you discover smoke, flame, or overheated plant equipment, act decisively without putting yourself in danger. Personal safety always takes precedence over machinery or stock.',
    { spaceAfter: 8, flaw01003: 'f_01_003' }
  );

  doc.addList(
    [
      'Break the glass on the nearest red manual call point and alert colleagues in your bay verbally.',
      'Shut down open welding torches or fuel-fed heaters only if it takes fewer than five seconds and your exit remains clear.',
      'Leave the building promptly through the closest marked fire exit; never use goods lifts or passenger elevators.',
      'Close fire-rated corridor doors firmly behind you to slow smoke spread, without locking them.',
      'Walk briskly to your designated muster point and report to your floor warden for the headcount roll call.',
      'Remain at the muster point until the Incident Commander issues an official all-clear announcement.',
    ],
    { ordered: true, numbering: 'Decimal', lblColor: '#A61C1C' }
  );

  doc.addHeading(2, 'Medical First Aid & Casualty Triage', { color: '#A61C1C', accentBarColor: '#B86B00' });
  doc.addParagraph([
    { text: 'Trained first-aid responders stationed in each hall perform initial casualty ' },
    { text: 'triage', lang: 'fr', font: 'sansItalic' },
    { text: ' while paramedics are en route from Kestrel General Hospital (average response time seven minutes). Automated external defibrillators (AEDs) are mounted beside the main pedestrian entrance of Halls A, B, and C, as well as inside the Control Gatehouse.' },
  ]);

  doc.addParagraph(
    'Eye-wash fountains and drench showers are installed at the north end of Hall B (chemical blending bay) and Hall C (battery charging room). Flush affected skin or eyes continuously for at least fifteen minutes with clean water.',
    { spaceAfter: 8 }
  );

  // --- PAGE 3: Assembly-Point Site Schematic (with Flaw 13-001 graphics tagged as P instead of Figure) ---
  doc.addPage();
  doc.addHeading(2, 'Estate Evacuation Map & Assembly Points', { color: '#A61C1C', accentBarColor: '#A61C1C', spaceBefore: 0 });
  doc.addParagraph([
    { text: 'Staff from Hall A and Hall B muster at Assembly Point Alpha (North Lawn, adjacent to the visitor car park). Staff from Hall C and the Quayside Workshop muster at Assembly Point Bravo (Harbour Quayside West). Multilingual contractors may recognize the green sign marked ' },
    { text: 'Sammelplatz', lang: 'de', font: 'sansItalic' },
    { text: ' alongside the English Assembly Point placard.' },
  ]);

  doc.addFigure(
    495.28,
    225,
    (ops, x, yBottom, w, h, helpers) => {
      ops.push(`${rgbFill('#FFFFFF')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re f`);
      ops.push(`0.8 w ${rgbStroke('#334155')} ${fmtNum(x)} ${fmtNum(yBottom)} ${fmtNum(w)} ${fmtNum(h)} re S`);
      helpers.emitText('sansBold', 9.5, x + 12, yBottom + h - 18, 'Kestrel Bay Industrial Park — Muster Zones & Emergency Access', '#0F172A');

      // Road strip
      ops.push(`${rgbFill('#E2E8F0')} ${fmtNum(x + 12)} ${fmtNum(yBottom + 102)} ${fmtNum(w - 24)} 22 re f`);
      helpers.emitText('sansBold', 7.8, x + 185, yBottom + 109, 'NORTH GATE ACCESS ROAD (KEEP CLEAR)', '#334155');

      // Halls A, B, C
      const halls = [
        { name: 'Hall A (Logistics)', hx: x + 22, hy: yBottom + 136, hw: 120, hh: 52 },
        { name: 'Hall B (Blending)', hx: x + 158, hy: yBottom + 136, hw: 120, hh: 52 },
        { name: 'Hall C (Workshop)', hx: x + 22, hy: yBottom + 28, hw: 140, hh: 58 },
      ];
      for (const hl of halls) {
        ops.push(`${rgbFill('#F1F5F9')} ${fmtNum(hl.hx)} ${fmtNum(hl.hy)} ${fmtNum(hl.hw)} ${fmtNum(hl.hh)} re f`);
        ops.push(`1 w ${rgbStroke('#475569')} ${fmtNum(hl.hx)} ${fmtNum(hl.hy)} ${fmtNum(hl.hw)} ${fmtNum(hl.hh)} re S`);
        helpers.emitText('sansBold', 8.5, hl.hx + 10, hl.hy + 22, hl.name, '#0F172A');
      }

      // Assembly Point Alpha
      ops.push(`${rgbFill('#1F6F43')} ${fmtNum(x + 315)} ${fmtNum(yBottom + 136)} 155 52 re f`);
      helpers.emitText('sansBold', 9, x + 325, yBottom + 165, 'ASSEMBLY POINT ALPHA', '#FFFFFF');
      helpers.emitText('sans', 7.8, x + 325, yBottom + 148, 'North Lawn (Halls A & B)', '#DCFCE7');

      // Assembly Point Bravo
      ops.push(`${rgbFill('#1F6F43')} ${fmtNum(x + 315)} ${fmtNum(yBottom + 28)} 155 58 re f`);
      helpers.emitText('sansBold', 9, x + 325, yBottom + 60, 'ASSEMBLY POINT BRAVO', '#FFFFFF');
      helpers.emitText('sans', 7.8, x + 325, yBottom + 43, 'Harbour Quayside (Hall C)', '#DCFCE7');

      // Control Gatehouse
      ops.push(`${rgbFill('#A61C1C')} ${fmtNum(x + 185)} ${fmtNum(yBottom + 36)} 105 42 re f`);
      helpers.emitText('sansBold', 8.2, x + 195, yBottom + 54, 'Control Gatehouse', '#FFFFFF');
    },
    {
      alt: 'Site schematic of Kestrel Bay Industrial Park showing North Gate Access Road separating Halls A and B on the north side from Hall C and the Control Gatehouse on the south side, with Assembly Point Alpha at North Lawn and Assembly Point Bravo at Harbour Quayside.',
      caption: 'Figure 1: Designated evacuation assembly points and emergency vehicle access corridor.',
      flaw13001: 'f_13_001',
    }
  );

  // --- PAGE 4: Hazardous Material Quick Reference (with Flaw 09-002 Table nested inside H2!) ---
  doc.addPage();
  const hazHead = doc.addHeading(2, 'Hazardous Material Spill Response Matrix', {
    color: '#A61C1C',
    accentBarColor: '#B86B00',
    spaceBefore: 0,
  });

  doc.addParagraph(
    'Consult the Safety Data Sheet (SDS) binder mounted at each bay entrance before handling any chemical container. For spills exceeding five litres or involving toxic vapours, evacuate the hall immediately and notify the Gatehouse.',
    { spaceAfter: 8 }
  );

  // Flaw 09-002: nest Table inside H2 heading element in flawed mode (pixels 100% identical!)
  const tableParent = doc.hasFlaw('f_09_002') ? hazHead.elem : doc.currentContainer;
  const hazTableYTop = doc.cursorY;
  const hazTable = doc.addTable(
    [
      ['Material Class', 'Primary Hazard', 'Immediate Containment Action'],
      ['Hydraulic Oil / Diesel', 'Slip hazard & harbour runoff', 'Deploy hydrophobic absorbent socks around nearest gully drain'],
      ['Corrosive Acids / Alkalis', 'Severe skin & eye burns', 'Use yellow chemical spill kit only; wear splash visor & nitrile gloves'],
      ['Lithium-Ion Battery Thermal Event', 'Toxic HF smoke & reignition', 'Evacuate bay, keep 15 m upwind, await Fire Brigade water-lance cooling'],
      ['Compressed Nitrogen / Argon', 'Oxygen displacement indoors', 'Open bay doors if safe from outside; prohibit entry without O2 monitor'],
    ],
    {
      parent: tableParent,
      headerBg: '#A61C1C',
      stripeBg: '#FDF4F4',
      colWidths: [145, 130, 220.28],
    }
  );
  if (doc.hasFlaw('f_09_002')) {
    doc.recordMistake('f_09_002', {
      page: 4,
      box: [50, doc.cursorY, 545.28, hazTableYTop],
      object: hazTable.id,
    });
  }

  // --- PAGE 5: Quarterly Warden Sign-Off Form (with Flaw 28-001 reading order & Flaw 28-010 Widget in P) ---
  doc.addPage();
  doc.addHeading(2, 'Quarterly Safety Inspection & Drill Log', { color: '#A61C1C', accentBarColor: '#A61C1C', spaceBefore: 0 });
  doc.addParagraph(
    'Each tenant floor warden completes this sign-off record after the quarterly evacuation drill and submits it electronically to the Kestrel Bay Estate Safety Office.',
    { spaceAfter: 10 }
  );

  doc.addFormField('Site Safety Warden Name', 'warden_name', {
    tu: 'Full name of the tenant floor safety warden',
    flaw28001: 'f_28_001',
  });
  doc.addFormField('Tenant Unit & Hall (e.g. Hall B, Unit 14)', 'tenant_unit', {
    tu: 'Tenant company unit number and hall designation',
  });
  doc.addFormField('Drill Date and Total Evacuation Time (minutes:seconds)', 'drill_time', {
    tu: 'Date of quarterly drill and elapsed time to complete headcount',
  });

  doc.addHeading(3, 'Verification Checklist', { color: '#A61C1C', spaceBefore: 6 });
  doc.addFormField('All emergency exit doors opened smoothly and illuminated exit signs operated cleanly.', 'chk_exits', {
    fieldType: 'checkbox',
    tu: 'Confirm emergency exit doors and illuminated exit signs functioned',
  });
  doc.addFormField('Quarterly evacuation drill logged in site register and debriefing notes archived.', 'chk_logged', {
    fieldType: 'checkbox',
    tu: 'Confirm quarterly evacuation drill was logged in site register',
    flaw28010: 'f_28_010',
  });
  doc.addFormField('AED battery indicator and nearest spill-kit seal inspected intact.', 'chk_aed', {
    fieldType: 'checkbox',
    tu: 'Confirm AED indicator and spill-kit seal are intact',
  });

  doc.addParagraph([
    { text: 'Full Safety Data Sheets and annual fire-warden training schedules are maintained on the ' },
    {
      text: 'Kestrel Bay Estate Safety Portal',
      link: {
        url: 'https://kestrelbay-safety.example/handbook',
        alt: 'Kestrel Bay Industrial Park Safety Portal and SDS library',
      },
    },
    { text: '.' },
  ]);

  return doc.finalize();
}
