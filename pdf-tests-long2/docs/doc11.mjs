import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc11',
  slug: 'falkenburg-acoustics-lab',
  language: 'en',
  title: 'Falkenburg Polytechnic — Applied Acoustics Lab Manual (Course AC-204)',
};

const FLAWS = {
  f_19_001: {
    condition: '19-001',
    where: 'Page 2, Footnote 1 citing ISO 3382 room-acoustics measurement standard',
    why: 'The footnote text at the bottom of page 2 is tagged as P instead of Note.',
    repair: 'Change the structure element type from P to Note and assign a unique ID.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_17_002: {
    condition: '17-002',
    where: 'Page 3, Sabine reverberation-time Formula element',
    why: 'The Formula structure element omits the required Alt attribute.',
    repair: 'Add a spoken Alt attribute reading the Sabine reverberation time equation.',
    personSupplies: 'T60 equals 0.161 times room volume V divided by total equivalent absorption area A',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_14_006: {
    condition: '14-006',
    where: 'Page 4, Sect structure element containing two sibling H headings ("Lab 3: Impedance Tube" and "Microphone Calibration Procedure")',
    why: 'A single Sect structure element contains more than one H heading tag.',
    repair: 'Wrap the second H heading and its body paragraphs in a nested child Sect structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_11_007: {
    condition: '11-007',
    where: 'Page 5, foreign-language span "Schallpegel" in the decibel weighting section',
    why: 'The German technical term carries Lang fr instead of Lang de.',
    repair: 'Change the Lang attribute on the Span structure element from fr to de.',
    personSupplies: 'de',
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_15_002: {
    condition: '15-002',
    where: 'Page 6, laboratory instrumentation table, column header "Tolerance"',
    why: 'The column header cell is tagged as TD instead of TH.',
    repair: 'Change the structure element from TD to TH and add Scope Column.',
    personSupplies: 'Column',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_28_005: {
    condition: '28-005',
    where: 'Page 8, lab report sign-off form field "Student Matriculation ID"',
    why: 'The Widget form field omits a TU tooltip entry and has no Alt on its enclosing Form element.',
    repair: 'Add a descriptive TU entry to the Widget annotation dictionary.',
    personSupplies: 'Student Matriculation ID number',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc11(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Department of Mechanical & Acoustic Engineering, Falkenburg Polytechnic',
    language: 'en',
    mode,
    fonts,
    flaws: FLAWS,
    pageWidth: 612, // US Letter!
    pageHeight: 792,
    margins: { top: 66, bottom: 56, left: 54, right: 54 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      useMcr: true,
      inheritedResources: true,
      parentTreeKids: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Falkenburg Polytechnic — Applied Acoustics Lab Manual (AC-204)',
        rightLabel: 'Spring Semester 2027',
        footerLeft: 'Department of Acoustic Engineering · Lab Building South · Falkenburg',
        pageWord: 'Page',
        ofWord: 'of',
        accentColor: '#2C3570',
      }),
  });

  // Helper to create strongly-structured <Sect> with a single <H> (valid PDF/UA-1!)
  const beginSect = (headingText, opts = {}) => {
    const sect = doc.createStructElem('Sect', doc.docStruct);
    doc.currentContainer = sect;
    doc.addHeading(0, headingText, {
      color: '#2C3570',
      accentBarColor: '#2C3570',
      fontSize: opts.fontSize || 13.5,
      spaceBefore: opts.spaceBefore ?? 10,
      ...opts,
    });
    return sect;
  };

  // --- PAGE 1: Syllabus Cover & Lab TOC ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#2C3570')} 54 686 504 54 re f Q`);
    ops.push(`q ${rgbFill('#F2F3FA')} 54 654 504 32 re f Q`);
  });
  doc.cursorY = 730;
  const coverSect = doc.createStructElem('Sect', doc.docStruct);
  doc.currentContainer = coverSect;
  doc.addParagraph('FALKENBURG POLYTECHNIC · FACULTY OF ENGINEERING', {
    font: 'sansBold',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#D5DAF5',
    x: 66,
    width: 480,
    spaceAfter: 3,
  });
  doc.addHeading(0, 'Applied Acoustics Laboratory Manual — Course AC-204', {
    font: 'serifBold',
    fontSize: 17.5,
    lineHeight: 21,
    color: '#FFFFFF',
    x: 66,
    width: 480,
    spaceBefore: 0,
    spaceAfter: 12,
  });
  doc.addParagraph('Instructor: Prof. Henrik Lindholm · Lab Coordinator: Dr. Mei-Ling Zhou · Term: Spring 2027', {
    font: 'sans',
    fontSize: 8.5,
    lineHeight: 12,
    color: '#1E293B',
    x: 66,
    width: 480,
    spaceAfter: 16,
  });
  doc.cursorY = 634;

  doc.addParagraph(
    'This laboratory manual guides second-year undergraduate students through four quantitative acoustic experiments conducted in the Falkenburg Anechoic & Reverberation Suite. Every experiment pairs analytical wave physics with calibrated digital signal acquisition.',
    { font: 'serif', fontSize: 10.2 }
  );

  beginSect('Laboratory Syllabus & Contents', { spaceBefore: 8 });
  doc.addToc([
    { title: 'Lab 1: Free-Field Inverse Square Law & Anechoic Chamber Safety', pageNum: 2 },
    { title: 'Lab 2: Reverberation Time (T60) and Sabine Absorption Analysis', pageNum: 3 },
    { title: 'Lab 3: Normal-Incidence Impedance Tube & Microphone Calibration', pageNum: 4 },
    { title: 'Lab 4: Sound Level Weighting, Octave Bands & Psychoacoustic Thresholds', pageNum: 5 },
    { title: 'Laboratory Equipment Calibration & Tolerance Schedule', pageNum: 6 },
    { title: 'Data Uncertainty, Report Grading Rubric & Submission Policy', pageNum: 7 },
    { title: 'Laboratory Safety Sign-Off & Report Cover Form', pageNum: 8 },
  ]);

  // --- PAGE 2: Lab 1 & Footnote 1 (with Flaw 19-001 Footnote tagged as P) ---
  doc.addPage();
  beginSect('Lab 1: Free-Field Propagation & Inverse Square Law', { spaceBefore: 0 });
  doc.addParagraph([
    { text: 'In an ideal reflection-free space, acoustic intensity emitted by a point source decreases proportionally to the square of radial distance, yielding a 6.0 dB reduction per doubling of distance. Students verify this relationship inside the Falkenburg full-anechoic chamber (cutoff frequency 95 Hz) following standard measurement geometry' },
    { text: '1', ref: true, font: 'serifBold', color: '#2C3570' },
    { text: '.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addFormula(
    'L_p(r2) = L_p(r1) - 20 * log10(r2 / r1)',
    'Sound pressure level at distance r2 equals sound pressure level at r1 minus 20 times base-10 logarithm of r2 divided by r1'
  );

  doc.addList(
    [
      'Mount the dodecahedral omnidirectional loudspeaker at the geometric centre of the wire-mesh floor.',
      'Position the calibrated Class 1 condenser microphone along the graduated laser track at distances 0.5 m, 1.0 m, 2.0 m, and 4.0 m.',
      'Excite the room with pink noise filtered to the 1 kHz third-octave band at 85 dB reference output.',
      'Record thirty-second equivalent continuous levels (Leq) at each distance and plot deviation from the ideal 6 dB slope.',
    ],
    { ordered: true, numbering: 'Decimal', font: 'serif', lblColor: '#2C3570' }
  );

  doc.addDivider({ color: '#2C3570' });
  doc.addFootnote(
    'fn-ac204-1',
    '1',
    'Adapted from ISO 3745 and ISO 3382-2 engineering methods for precision acoustic chambers and room decay measurements.',
    { font: 'serif', flaw19001: 'f_19_001' }
  );

  // --- PAGE 3: Lab 2 & Sabine Formula (with Flaw 17-002 Formula missing Alt) ---
  doc.addPage();
  beginSect('Lab 2: Reverberation Time (T60) & Absorption Coefficients', { spaceBefore: 0 });
  doc.addParagraph(
    'Reverberation time T60 is defined as the interval required for sound energy density in an enclosure to decay by 60 decibels after the sound source ceases. Using the integrated impulse response method with a logarithmic sine sweep (100 Hz to 8 kHz), each lab pair measures the bare reverberation chamber and then introduces 12 square metres of mineral-wool panels.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addFormula(
    'T60 = (0.161 * V) / A',
    'T60 equals 0.161 times room volume V divided by total equivalent absorption area A',
    { flaw17002: 'f_17_002' }
  );

  doc.addParagraph(
    'Compare your measured decay curves across the 250 Hz, 500 Hz, 1 kHz, 2 kHz, and 4 kHz octave bands against the Sabine prediction. Discuss why high-frequency air absorption causes measured T60 values at 4 kHz to fall slightly below the geometric surface-only estimate.',
    { font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 4: Lab 3 (with Flaw 14-006 two sibling <H> inside one <Sect>!) ---
  doc.addPage();
  const lab3Sect = beginSect('Lab 3: Normal-Incidence Impedance Tube', { spaceBefore: 0 });
  doc.addParagraph(
    'A rigid circular aluminium impedance tube (inner diameter 40 mm, working range 200 Hz to 4 200 Hz) allows rapid determination of the complex reflection factor and normal-incidence absorption coefficient using the two-microphone transfer-function method.',
    { font: 'serif', fontSize: 10.2 }
  );

  // In correct mode: nest a child <Sect> for the sub-heading so every <Sect> has at most ONE <H>!
  // In flawed mode (14-006): emit the second <H> directly inside lab3Sect (two <H> tags in one node!)
  if (doc.hasFlaw('f_14_006')) {
    const h2Res = doc.addHeading(0, 'Microphone Phase Calibration Procedure', {
      parent: lab3Sect,
      color: '#2C3570',
      fontSize: 11.5,
      spaceBefore: 12,
    });
    doc.recordMistake('f_14_006', {
      page: 4,
      box: h2Res.box,
      object: lab3Sect.id,
    });
  } else {
    const subSect = doc.createStructElem('Sect', lab3Sect);
    doc.currentContainer = subSect;
    doc.addHeading(0, 'Microphone Phase Calibration Procedure', {
      parent: subSect,
      color: '#2C3570',
      fontSize: 11.5,
      spaceBefore: 12,
    });
  }

  doc.addParagraph(
    'Before inserting any porous specimen, switch the two quarter-inch pressure microphones between ports A and B to compute the phase-mismatch correction factor H_c. Without channel-switching calibration, even a 0.8-degree phase drift distorts low-frequency absorption readings by more than 10 percent.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.currentContainer = doc.docStruct;

  // --- PAGE 5: Lab 4 & Foreign Terms (with Flaw 11-007 wrong Lang on "Schallpegel") ---
  doc.addPage();
  beginSect('Lab 4: Frequency Weighting & Dynamic Range', { spaceBefore: 0 });
  doc.addParagraph([
    { text: 'Human auditory sensitivity varies strongly with frequency and sound level. In German acoustic engineering standards, the weighted sound pressure level is termed ' },
    { text: 'Schallpegel', lang: 'de', font: 'serifItalic', flawKey: 'f_11_007', flawWrongLang: 'fr' },
    { text: ' and reported in dB(A) for community noise or dB(C) for high-energy industrial impulses. Musical passages spanning from ' },
    { text: 'pianissimo', lang: 'it', font: 'serifItalic' },
    { text: ' (around 35 dB) to orchestral peaks (105 dB) illustrate why logarithmic decibel scaling matches perceived loudness.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addParagraph(
    'Students record a calibrated acoustic guitar note and a ventilation fan spectrum, then apply digital A-, C-, and Z-weighting filters in Python or Octave to observe how low-frequency rumble below 125 Hz is attenuated by A-weighting.',
    { font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 6: Equipment Schedule (with Flaw 15-002 column header "Tolerance" as TD) ---
  doc.addPage();
  beginSect('Laboratory Equipment & Calibration Schedule', { spaceBefore: 0 });
  doc.addParagraph(
    'All laboratory instruments carry valid annual acoustic calibration certificates issued by the Falkenburg Metrology Lab. Verify the serial number on your bench sheet before logging data.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addTable(
    [
      [
        { text: 'Instrument', header: true, scope: 'Column' },
        { text: 'Model / Class', header: true, scope: 'Column' },
        { text: 'Tolerance', header: true, scope: 'Column', flawKey: 'f_15_002' },
        { text: 'Next Calibration', header: true, scope: 'Column' },
      ],
      ['Free-Field Condenser Mic', 'AcousticLab MK-41 (Class 1)', '+/- 0.2 dB', 'November 2027'],
      ['Pistonphone Calibrator', 'ToneRef 94/114 dB @ 1 kHz', '+/- 0.1 dB', 'October 2027'],
      ['Dual-Channel USB Interface', 'WaveDAQ 24-bit / 96 kHz', '+/- 0.05 dB', 'January 2028'],
      ['Impedance Tube Assembly', 'AluTube 40 mm / 100 mm', '+/- 0.3 mm', 'Verified yearly'],
    ],
    {
      headerBg: '#2C3570',
      stripeBg: '#F2F3FA',
      colWidths: [150, 145, 95, 114],
    }
  );

  // --- PAGE 7: Grading Rubric & Submission Policy ---
  doc.addPage();
  beginSect('Report Grading Rubric & Uncertainty Requirements', { spaceBefore: 0 });
  doc.addParagraph(
    'Each laboratory report is due seven calendar days after the bench session. Reports must include raw CSV measurement logs, propagated uncertainty bars (95 percent confidence interval), and a concise comparison between measured values and theoretical predictions.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addTable(
    [
      ['Assessment Criterion', 'Weight', 'Expectation'],
      ['Calibration & Experimental Setup', '20 %', 'Complete instrument IDs, ambient temperature/humidity, phase check'],
      ['Data Analysis & Uncertainty', '35 %', 'Clean plots, clear axis units, explicit uncertainty propagation'],
      ['Physical Interpretation', '30 %', 'Explains deviations from theory using acoustic boundary physics'],
      ['Clarity & Reproducibility', '15 %', 'Structured headings, equations defined, clean script appendix'],
    ],
    {
      headerBg: '#2C3570',
      stripeBg: '#F2F3FA',
      colWidths: [155, 65, 284],
    }
  );

  // --- PAGE 8: Lab Safety Sign-Off Form (with Flaw 28-005 missing /TU) ---
  doc.addPage();
  beginSect('Laboratory Safety Sign-Off & Report Cover Form', { spaceBefore: 0 });
  doc.addParagraph(
    'Complete and attach this cover sheet to your first laboratory submission. Hearing protection must be worn whenever loudspeaker sweep levels exceed 85 dB(A) inside the reverberation room.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addFormField('Student Full Name', 'ac204_student_name', {
    tu: 'Full name of enrolled AC-204 student',
  });
  doc.addFormField('Student Matriculation ID', 'ac204_matric_id', {
    tu: 'Student Matriculation ID number',
    flaw28005: 'f_28_005',
  });
  doc.addFormField('Lab Partner Name & Bench Group (A–F)', 'ac204_partner', {
    tu: 'Name of laboratory partner and assigned bench group letter',
  });
  doc.addFormField('I have completed the anechoic chamber wire-floor and hearing-protection briefing.', 'ac204_safety_chk', {
    fieldType: 'checkbox',
    tu: 'Confirm completion of anechoic chamber and hearing-protection safety briefing',
  });

  doc.addParagraph([
    { text: 'Digital calibration certificates and Python analysis templates are hosted on the ' },
    {
      text: 'Falkenburg Acoustics Course Repository',
      link: {
        url: 'https://falkenburg-poly.example/courses/ac-204',
        alt: 'Falkenburg Polytechnic Course AC-204 digital resources and calibration files',
      },
    },
    { text: '.' },
  ], { font: 'serif', fontSize: 10.2 });

  return doc.finalize();
}
