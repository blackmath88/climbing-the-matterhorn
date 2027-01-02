import { DocBuilder, fmtNum } from '../lib/layout.mjs';

/**
 * Document 06: Environmental acoustic noise study with measured curves (English, en-GB, 7 pages).
 * Variations: multiple content streams per page, hierarchical ParentTree /Kids, /MCR references, split text pieces.
 */
export function buildDoc06(fontsDir, flawed) {
  const doc = new DocBuilder({
    fontsDir,
    title: 'Environmental Acoustic Survey — Eastbridge Bypass Corridor',
    description: 'Seven-day continuous noise monitoring report, diurnal dB(A) curves, octave-band spectra, and mitigation assessment for the Eastbridge Bypass Corridor.',
    creator: 'Alder & Fen Acoustic Consultants',
    language: 'en-GB',
    seed: flawed ? 'doc06-v2' : 'doc06-v1',
    runningHeader: 'Environmental Acoustic Survey — Eastbridge Bypass Corridor',
    runningFooter: 'Alder & Fen Acoustic Consultants · Report AF-2026-88',
    multiStreamPages: true,
    parentTreeKids: true,
    useMcr: true,
    splitTextPieces: true,
    colors: {
      primary: [0.18, 0.24, 0.31],
      accent: [0.78, 0.46, 0.05],
      text: [0.12, 0.14, 0.16],
      muted: [0.41, 0.45, 0.49],
      lightBg: [0.95, 0.96, 0.97],
      border: [0.77, 0.80, 0.84],
    },
  });

  // ==================== PAGE 1 ====================
  doc.addPage({ showHeader: false });
  doc.addHeaderBanner({
    kicker: 'Technical Report AF-2026-88 · November 2026',
    title: 'Environmental Acoustic Survey — Eastbridge Bypass Corridor',
    subtitle: 'Continuous 168-hour Class 1 sound monitoring across four corridor receptors (M1–M4) and acoustic mitigation modelling',
  });

  doc.addHeading('1. Executive Summary', { level: 2, accentBar: true });
  doc.addParagraph(
    'This report presents the findings of a seven-day environmental noise survey carried out between 5 and 12 October 2026 along the proposed Eastbridge Bypass Corridor. Continuous A-weighted sound pressure levels were logged in 15-minute intervals at four representative receptors spanning roadside verges and adjacent residential gardens.',
    {}
  );
  doc.addParagraph(
    'Measured daytime averages (07:00–23:00) ranged from 66.2 dB(A) at the M1 A412 Roadside verge down to 51.4 dB(A) at the M4 Meadowbrook Allotment receptor. Night-time levels (23:00–07:00) exceeded the 45.0 dB(A) residential guidance threshold at both M1 (56.8 dB) and M2 (49.1 dB), confirming the need for targeted barrier and surface-course mitigation.',
    {}
  );

  doc.addHeading('Survey Instrumentation and Weather Conditions', { level: 3 });
  doc.addList([
    'Sound level meters: Four IEC 61672-1 Class 1 integrating loggers fitted with weatherproof outdoor microphones at 1.5 m above local ground.',
    'Calibration: Field-verified before and after deployment using a 94.0 dB, 1 kHz acoustic calibrator; maximum observed drift was 0.1 dB.',
    'Meteorology: Dry conditions with wind speeds below 3.8 m/s throughout the seven days; no rainfall-corrupted intervals required exclusion.',
  ]);

  // ==================== PAGE 2 ====================
  doc.addPage();
  doc.addHeading('2. Monitoring Locations and Acoustic Metrics', { level: 2, accentBar: true });
  doc.addParagraph(
    'Four receptor sites were selected to capture free-field propagation perpendicular to the carriageway centreline at distances from 12 m to 145 m.',
    {}
  );

  doc.addTable({
    caption: 'Table 1: Acoustic monitoring locations along the Eastbridge Bypass Corridor',
    colWidths: [48, 138, 86, 115, 100],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Site', th: true, scope: 'Column' },
          { text: 'Receptor Description', th: true, scope: 'Column' },
          { text: 'Offset (m)', th: true, scope: 'Column', align: 'right' },
          { text: 'Ground Cover', th: true, scope: 'Column' },
          { text: 'Traffic Flow', th: true, scope: 'Column' },
        ],
      },
      { cells: [{ text: 'M1', th: true, scope: 'Row' }, { text: 'A412 Roadside Verge' }, { text: '12 m', align: 'right' }, { text: 'Hard tarmac / gravel' }, { text: '18,400 veh/day' }] },
      { cells: [{ text: 'M2', th: true, scope: 'Row' }, { text: 'Mill Lane Terrace Front' }, { text: '42 m', align: 'right' }, { text: 'Mixed grass / paving' }, { text: 'Direct line of sight' }] },
      { cells: [{ text: 'M3', th: true, scope: 'Row' }, { text: 'Orchard Close Garden' }, { text: '85 m', align: 'right' }, { text: 'Soft lawn / hedges' }, { text: 'Partially screened' }] },
      { cells: [{ text: 'M4', th: true, scope: 'Row' }, { text: 'Meadowbrook Allotments' }, { text: '145 m', align: 'right' }, { text: 'Open cultivated soil' }, { text: 'Acoustic shadow' }] },
    ],
  });

  doc.addParagraph(
    'Equivalent continuous A-weighted sound pressure levels over each measurement period T were computed from the instantaneous A-weighted pressure p_A(t) relative to reference pressure p_0 = 20 µPa:',
    {}
  );

  const eqFormula = doc.addFormula(
    'L_Aeq,T = 10 × log10( (1 / T) × ∫_0^T [ p_A(t) / p_0 ]² dt )   [dB(A)]',
    {
      tagType: flawed ? 'P' : 'Formula',
      alt: flawed ? null : 'L A e q T equals ten times base-ten logarithm of one over T times the integral from zero to T of squared ratio of A-weighted sound pressure to reference pressure p zero, in A-weighted decibels',
    }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '17-001',
      page: eqFormula.pageIdx + 1,
      box: eqFormula.bbox,
      objectRef: eqFormula.node,
      where: 'Page 2 L_Aeq,T acoustic equation box',
      why: 'The displayed mathematical expression for L_Aeq,T is tagged as a regular <P> paragraph instead of a <Formula> structure element.',
      repair: 'Change the structure type of the L_Aeq,T equation from <P> to <Formula> and supply an /Alt description.',
      personSupplies: 'L A e q T equals ten times base-ten logarithm of one over T times the integral from zero to T of squared ratio of A-weighted sound pressure to reference pressure p zero, in A-weighted decibels',
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // ==================== PAGE 3 ====================
  doc.addPage();
  doc.addHeading('3. Diurnal 24-Hour Noise Profiles', { level: 2, accentBar: true });
  doc.addParagraph(
    'Figure 1 compares the weekday median hourly L_Aeq,1h profiles recorded at M1 (A412 Roadside Verge) and M3 (Orchard Close Garden). Both receptors exhibit a steep morning ramp between 05:00 and 08:00 corresponding to commuter and heavy goods vehicle traffic, followed by a stable daytime plateau and a gradual decline after 19:00.',
    {}
  );

  const diurnalText = 'Line graph of weekday hourly L_Aeq,1h noise levels from 00:00 to 24:00 at two sites: Site M1 Roadside dips to 53.5 dB(A) at 02:00, climbs to a morning peak of 68.4 dB(A) at 08:00, stays between 66 and 67.5 dB(A) until 17:00, and drops to 57.0 dB(A) at 23:00; Site M3 Orchard Close Garden follows the same curve approximately 12 to 13 dB(A) lower, from 41.0 dB(A) at 02:00 to 55.6 dB(A) at 08:00 and 44.5 dB(A) at 23:00.';

  const fig1 = doc.addVectorFigure({
    height: 220,
    alt: flawed ? null : diurnalText,
    actualText: flawed ? diurnalText : null,
    caption: 'Figure 1: Weekday median hourly L_Aeq,1h curves (dB(A)) at M1 Roadside Verge and M3 Orchard Close Garden.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      const padL = 44, padR = 16, padT = 26, padB = 34;
      const ox = x + padL, oy = y + padB;
      const cw = w - padL - padR, ch = h - padT - padB;

      p.pushOp(`q 0.98 0.985 0.99 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.78 0.81 0.85 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      // Y-axis: 35 to 75 dB(A)
      const minY = 35, maxY = 75;
      for (let db = 35; db <= 75; db += 10) {
        const gy = oy + ((db - minY) / (maxY - minY)) * ch;
        p.pushOp(`q 0.86 0.88 0.90 RG 0.4 w ${fmtNum(ox)} ${fmtNum(gy)} m ${fmtNum(ox + cw)} ${fmtNum(gy)} l S Q`);
        p.pushOp(`BT /F1 7.8 Tf 0.35 0.39 0.44 rg ${fmtNum(ox - 32)} ${fmtNum(gy - 2.5)} Td ${b.encode('F1', `${db} dB`)} Tj ET`);
      }

      // X-axis ticks (00, 04, 08, 12, 16, 20, 24)
      for (let hr = 0; hr <= 24; hr += 4) {
        const gx = ox + (hr / 24) * cw;
        p.pushOp(`q 0.88 0.90 0.92 RG 0.4 w ${fmtNum(gx)} ${fmtNum(oy)} m ${fmtNum(gx)} ${fmtNum(oy + ch)} l S Q`);
        const lbl = String(hr).padStart(2, '0') + ':00';
        p.pushOp(`BT /F1 7.6 Tf 0.30 0.34 0.39 rg ${fmtNum(gx - 10)} ${fmtNum(oy - 13)} Td ${b.encode('F1', lbl)} Tj ET`);
      }

      // Plotted curves (every 2 hours, 13 points 0..24)
      const hrs = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
      const m1 = [55.2, 53.5, 55.8, 63.4, 68.4, 66.5, 66.1, 66.8, 67.5, 65.8, 62.2, 58.6, 56.0];
      const m3 = [42.4, 41.0, 43.2, 50.8, 55.6, 53.8, 53.4, 54.0, 54.8, 53.1, 49.6, 46.1, 43.5];

      const drawCurve = (vals, col) => {
        const [r, g, bl] = col;
        const pts = vals.map((v, i) => [ox + (hrs[i] / 24) * cw, oy + ((v - minY) / (maxY - minY)) * ch]);
        let pathOps = `${fmtNum(pts[0][0])} ${fmtNum(pts[0][1])} m `;
        for (let i = 1; i < pts.length; i++) pathOps += `${fmtNum(pts[i][0])} ${fmtNum(pts[i][1])} l `;
        p.pushOp(`q ${r} ${g} ${bl} RG 1.8 w ${pathOps}S Q`);
        for (const [px, py] of pts) {
          p.pushOp(`q ${r} ${g} ${bl} rg ${fmtNum(px - 2.2)} ${fmtNum(py - 2.2)} 4.4 4.4 re f Q`);
        }
      };

      drawCurve(m1, [0.18, 0.24, 0.31]);
      drawCurve(m3, [0.78, 0.46, 0.05]);

      // Axes
      p.pushOp(`q 0.25 0.29 0.35 RG 0.8 w ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox)} ${fmtNum(oy + ch)} l ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox + cw)} ${fmtNum(oy)} l S Q`);

      // Legend
      const ly = y + h - 16;
      p.pushOp(`q 0.18 0.24 0.31 rg ${fmtNum(ox)} ${fmtNum(ly)} 12 6 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 16)} ${fmtNum(ly)} Td ${b.encode('F1', 'M1 A412 Roadside Verge')} Tj ET`);
      p.pushOp(`q 0.78 0.46 0.05 rg ${fmtNum(ox + 150)} ${fmtNum(ly)} 12 6 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 166)} ${fmtNum(ly)} Td ${b.encode('F1', 'M3 Orchard Close Garden')} Tj ET`);
    },
  });

  if (flawed) {
    doc.recordMistake({
      condition: '13-005',
      page: fig1.pageIdx + 1,
      box: fig1.bbox,
      objectRef: fig1.figNode,
      where: 'Page 3 Figure 1 (24-hour diurnal noise curve <Figure>)',
      why: 'The <Figure> element uses /ActualText instead of /Alt to describe a complex measured-curve chart.',
      repair: 'Move the descriptive chart text on Figure 1 from the /ActualText attribute to the /Alt attribute.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addParagraph(
    'The average level attenuation between M1 (12 m) and M3 (85 m) is 12.7 dB(A), closely matching the 12.5 dB(A) theoretical geometric divergence plus soft-ground absorption predicted by ISO 9613-2.',
    {}
  );

  // ==================== PAGE 4 ====================
  doc.addPage();
  doc.addHeading('4. Summary of Measured Period Levels', { level: 2, accentBar: true });
  doc.addParagraph(
    'Table 2 consolidates the seven-day logarithmic average sound levels across the four statutory assessment periods for every monitoring station.',
    {}
  );

  doc.addTable({
    caption: 'Table 2: Seven-day measured noise descriptors by monitoring site (all values in dB(A))',
    colWidths: [95, 98, 98, 98, 98],
    rows: [
      {
        header: true,
        cells: [
          { text: 'Site', th: true, rowSpan: 2, id: 'ns-s', scope: 'Column' },
          { text: 'Daytime (07:00–23:00)', th: true, colSpan: 2, id: 'ns-d', scope: 'Column', align: 'center' },
          { text: 'Night-time (23:00–07:00)', th: true, colSpan: 2, id: 'ns-n', scope: 'Column', align: 'center' },
        ],
      },
      {
        header: true,
        cells: [
          { text: 'L_Aeq,16h', th: true, id: 'ns-d1', headers: ['ns-d'], align: 'right' },
          { text: 'L_A90,16h', th: true, id: 'ns-d2', headers: ['ns-d'], align: 'right' },
          { text: 'L_Aeq,8h', th: true, id: 'ns-n1', headers: ['ns-n'], align: 'right' },
          { text: 'L_Amax (98%)', th: true, id: 'ns-n2', headers: ['ns-n'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'M1 Roadside', th: true, scope: 'Row', id: 'nr-1' },
          { text: '66.2', headers: ['nr-1', 'ns-d', 'ns-d1'], align: 'right' },
          { text: '58.4', headers: ['nr-1', 'ns-d', 'ns-d2'], align: 'right' },
          { text: '56.8', headers: ['nr-1', 'ns-n', 'ns-n1'], align: 'right' },
          { text: '79.5', headers: ['nr-1', 'ns-n', 'ns-n2'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'M2 Mill Lane', th: true, scope: 'Row', id: 'nr-2' },
          { text: '58.9', headers: ['nr-2', 'ns-d', 'ns-d1'], align: 'right' },
          { text: '51.2', headers: ['nr-2', 'ns-d', 'ns-d2'], align: 'right' },
          { text: '49.1', headers: ['nr-2', 'ns-n', 'ns-n1'], align: 'right' },
          { text: '70.8', headers: ['nr-2', 'ns-n', 'ns-n2'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'M3 Orchard', th: true, scope: 'Row', id: 'nr-3' },
          { text: '53.5', headers: ['nr-3', 'ns-d', 'ns-d1'], align: 'right' },
          { text: '46.0', headers: ['nr-3', 'ns-d', 'ns-d2'], align: 'right' },
          { text: '44.2', headers: ['nr-3', 'ns-n', 'ns-n1'], align: 'right' },
          { text: '63.4', headers: ['nr-3', 'ns-n', 'ns-n2'], align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'M4 Allotments', th: true, scope: 'Row', id: 'nr-4' },
          { text: '51.4', headers: ['nr-4', 'ns-d', 'ns-d1'], align: 'right' },
          { text: '43.8', headers: ['nr-4', 'ns-d', 'ns-d2'], align: 'right' },
          { text: '41.9', headers: ['nr-4', 'ns-n', 'ns-n1'], align: 'right' },
          { text: '59.2', headers: ['nr-4', 'ns-n', 'ns-n2'], align: 'right' },
        ],
      },
    ],
  });

  doc.addParagraph(
    'At M2 Mill Lane Terrace, the night-time L_Aeq,8h of 49.1 dB(A) exceeds the 45.0 dB(A) threshold by 4.1 dB(A), primarily driven by heavy goods vehicle pass-bys between 04:30 and 06:30.',
    {}
  );

  // ==================== PAGE 5 ====================
  doc.addPage();
  doc.addHeading('5. Octave-Band Frequency Spectra', { level: 2, accentBar: true });
  doc.addParagraph(
    'Spectral analysis at Site M1 distinguishes low-frequency engine and exhaust energy (63–250 Hz) during heavy goods pass-bys from mid-to-high-frequency tyre-road contact noise (500 Hz–2 kHz) that dominates steady light-vehicle flow.',
    {}
  );

  doc.addVectorFigure({
    height: 190,
    alt: 'Octave-band frequency spectrum from 63 Hz to 8 kHz at Site M1: Heavy Goods Vehicles peak at 69 dB in the 125 Hz band and 68 dB at 1 kHz, while Light Traffic peaks at 63 dB in the 1 kHz band and drops to 48 dB at 8 kHz.',
    caption: 'Figure 2: Measured linear octave-band sound pressure levels (dB) at Site M1 for heavy goods vehicles versus light traffic.',
    drawFn: (p, box, b) => {
      const { x, y, w, h } = box;
      const padL = 44, padR = 16, padT = 26, padB = 34;
      const ox = x + padL, oy = y + padB;
      const cw = w - padL - padR, ch = h - padT - padB;

      p.pushOp(`q 0.98 0.985 0.99 rg ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f Q`);
      p.pushOp(`q 0.78 0.81 0.85 RG 0.6 w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S Q`);

      const bands = ['63 Hz', '125 Hz', '250 Hz', '500 Hz', '1 kHz', '2 kHz', '4 kHz', '8 kHz'];
      const hgv = [66, 69, 65, 66, 68, 63, 57, 51];
      const light = [54, 56, 58, 61, 63, 59, 53, 48];
      const minY = 40, maxY = 75;

      for (let db = 40; db <= 75; db += 10) {
        const gy = oy + ((db - minY) / (maxY - minY)) * ch;
        p.pushOp(`q 0.86 0.88 0.90 RG 0.4 w ${fmtNum(ox)} ${fmtNum(gy)} m ${fmtNum(ox + cw)} ${fmtNum(gy)} l S Q`);
        p.pushOp(`BT /F1 7.6 Tf 0.35 0.39 0.44 rg ${fmtNum(ox - 30)} ${fmtNum(gy - 2.5)} Td ${b.encode('F1', `${db} dB`)} Tj ET`);
      }

      bands.forEach((lbl, i) => {
        const gx = ox + (i / (bands.length - 1)) * cw;
        p.pushOp(`BT /F1 7.4 Tf 0.28 0.32 0.36 rg ${fmtNum(gx - 11)} ${fmtNum(oy - 13)} Td ${b.encode('F1', lbl)} Tj ET`);
      });

      const plot = (vals, col) => {
        const [r, g, bl] = col;
        const pts = vals.map((v, i) => [ox + (i / (vals.length - 1)) * cw, oy + ((v - minY) / (maxY - minY)) * ch]);
        let ops = `${fmtNum(pts[0][0])} ${fmtNum(pts[0][1])} m `;
        for (let i = 1; i < pts.length; i++) ops += `${fmtNum(pts[i][0])} ${fmtNum(pts[i][1])} l `;
        p.pushOp(`q ${r} ${g} ${bl} RG 1.8 w ${ops}S Q`);
      };
      plot(hgv, [0.78, 0.46, 0.05]);
      plot(light, [0.18, 0.24, 0.31]);

      p.pushOp(`q 0.25 0.29 0.35 RG 0.8 w ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox)} ${fmtNum(oy + ch)} l ${fmtNum(ox)} ${fmtNum(oy)} m ${fmtNum(ox + cw)} ${fmtNum(oy)} l S Q`);
      const ly = y + h - 16;
      p.pushOp(`q 0.78 0.46 0.05 rg ${fmtNum(ox)} ${fmtNum(ly)} 12 6 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 16)} ${fmtNum(ly)} Td ${b.encode('F1', 'Heavy Goods Vehicles')} Tj ET`);
      p.pushOp(`q 0.18 0.24 0.31 rg ${fmtNum(ox + 145)} ${fmtNum(ly)} 12 6 re f Q`);
      p.pushOp(`BT /F1 8 Tf 0.15 0.18 0.22 rg ${fmtNum(ox + 161)} ${fmtNum(ly)} Td ${b.encode('F1', 'Light Traffic')} Tj ET`);
    },
  });

  // ==================== PAGE 6 ====================
  doc.addPage();
  doc.addHeading('6. Recommended Mitigation Measures', { level: 2, accentBar: true });
  doc.addParagraph([
    { text: 'To bring night-time levels at M2 Mill Lane below 45.0 dB(A) and protect gardens at M3, three prioritised engineering interventions are recommended in sequence' },
    { text: '1', tag: 'Reference', superscript: true },
    { text: ' and costed at 2026 tender rates' },
    { text: '2', tag: 'Reference', superscript: true },
    { text: ':' },
  ]);

  const mitList = doc.addList([
    'Resurface the 1.4 km bypass section with 10 mm low-noise stone mastic asphalt (SMA), delivering an immediate 3.2 dB(A) reduction across the 500 Hz–2 kHz tyre-noise peak.',
    'Construct a 3.2 m high absorptive timber acoustic barrier along the 420 m Mill Lane frontage, adding a further 5.8 dB(A) screening attenuation at M2.',
    'Introduce a night-time (23:00–06:00) 50 mph speed restriction for vehicles over 7.5 tonnes, cutting low-frequency 125 Hz engine spikes by 2.1 dB(A).',
  ], { ordered: true, listNumbering: 'Decimal', flaw: flawed ? '16-002' : null });

  if (flawed) {
    doc.recordMistake({
      condition: '16-002',
      page: mitList.pageIdx + 1,
      box: mitList.bbox,
      objectRef: mitList.lNode,
      where: 'Page 6 numbered mitigation priority list (<L>)',
      why: 'The ordered mitigation list declares /ListNumbering /Disc, which is not a valid ordered-list value (Decimal, UpperRoman, LowerRoman, UpperAlpha, LowerAlpha).',
      repair: 'Change the /ListNumbering attribute on the ordered mitigation <L> element from /Disc to /Decimal.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  doc.addFootnote({
    number: '1',
    text: 'Acoustic barrier insertion loss modelled using ISO 9613-2:2024 with a minimum surface density of 18 kg/m².',
    id: 'fn-ac-1',
  });
  const fn2 = doc.addFootnote({
    number: '2',
    text: 'Indicative civil engineering cost estimates exclude utility diversions and traffic management.',
    id: flawed ? 'fn-ac-1' : 'fn-ac-2',
    drawRule: false,
  });

  if (flawed) {
    doc.recordMistake({
      condition: '19-004',
      page: fn2.pageIdx + 1,
      box: fn2.bbox,
      objectRef: fn2.node,
      where: 'Page 6 footnote 2 (<Note> element)',
      why: 'Footnote 2 reuses the non-unique /ID "fn-ac-1" already assigned to footnote 1.',
      repair: 'Assign a unique /ID (such as "fn-ac-2") to the second <Note> structure element and update the StructTreeRoot /IDTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // ==================== PAGE 7 ====================
  doc.addPage();
  doc.addHeading('7. Compliance Conclusions and Statutory Reference', { level: 2, accentBar: true });
  doc.addParagraph(
    'With the combined SMA resurfacing and 3.2 m Mill Lane barrier in place, modelled post-mitigation night-time levels fall to 41.8 dB(A) at M2 and 39.6 dB(A) at M3, achieving full compliance with local authority planning guidance (§ 14.2 of the Regional Noise Action Plan).',
    {}
  );

  // Inject 31-028: map the '§' character's GID in F1's ToUnicode CMap to 0000 (pixel-identical!)
  if (flawed) {
    const f1 = doc.font('F1');
    const secGid = f1.charToGid(0x00a7); // '§'
    doc.toUnicodeOverrides.F1 = new Map([[secGid, '0000']]);
    doc.recordMistake({
      condition: '31-028',
      page: 7,
      box: [doc.margin.left, doc.currentPage.y + 8, doc.margin.left + doc.contentWidth(), doc.currentPage.y + 52],
      objectRef: (d) => d.specialObjNums.fonts.F1.toUnicodeRef,
      where: 'Page 7 section symbol "§" in LiberationSans-Regular ToUnicode CMap',
      why: 'The ToUnicode CMap for font F1 (LiberationSans-Regular) maps the glyph for "§" to Unicode value 0000 (zero).',
      repair: 'Replace the <0000> target in the ToUnicode CMap of LiberationSans-Regular with <00A7> for the section-sign glyph.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['10-001'],
    });
  }

  const artConclusion = doc.addParagraph(
    'Post-completion validation monitoring for 72 hours at M1 and M2 is recommended within three months of resurfacing to confirm predicted insertion losses.',
    { flaw: flawed ? 'artifact' : null }
  );

  if (flawed) {
    doc.recordMistake({
      condition: '01-002',
      page: artConclusion.pageIdx + 1,
      box: artConclusion.bbox,
      objectRef: () => doc.pages[artConclusion.pageIdx].objNum,
      where: 'Page 7 final recommendation paragraph ("Post-completion validation monitoring...")',
      why: 'Real body text recommending post-completion validation monitoring is marked as a Layout Artifact instead of being tagged as a <P> element.',
      repair: 'Replace the /Artifact wrapper around the final recommendation paragraph with a tagged /P marked-content sequence linked to a <P> structure element.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  return doc.finalize();
}
