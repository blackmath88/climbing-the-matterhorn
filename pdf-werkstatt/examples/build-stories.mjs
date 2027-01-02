#!/usr/bin/env node
// Erzeugt die drei Geschichten für PDF-Werkstatt samt korrektem Zwilling und Prüfbericht
// mit dem PDF-Schreiber aus twins/pdf.mjs.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageSize, palette, render, textBox } from '../../twins/pdf.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

const B = (id) => '@' + id;
const rect = (x, y, w, h, color = 'wash') => `${palette[color]} rg ${x} ${y} ${w} ${h} re f`;
const strokeRect = (x, y, w, h, color = 'line', width = 1) =>
  `${palette[color]} RG ${width} w ${x} ${y} ${w} ${h} re S`;
const line = (x, y, x2, y2, color = 'line', width = 0.75) =>
  `${palette[color]} RG ${width} w ${x} ${y} m ${x2} ${y2} l S`;

function normBox(box) {
  const [W, H] = pageSize;
  const [x0, y0, x1, y1] = box;
  return [
    Number((x0 / W).toFixed(5)),
    Number(((H - y1) / H).toFixed(5)),
    Number((x1 / W).toFixed(5)),
    Number(((H - y0) / H).toFixed(5)),
  ];
}

function makeDoc(slug, place, title, lang = 'de-CH') {
  const blocks = [];
  const t = (id, text, x, y, { size = 12, lead = 18, font = 'R', color = 'ink' } = {}) => {
    const lines = Array.isArray(text) ? text : [text];
    const box = textBox(lines, x, y, { size, lead, font });
    blocks.push({ id, text: lines.join(' '), lines, x, y, size, lead, font, color, box });
    return B(id);
  };
  const p = (id, draw, box) => {
    blocks.push({ id, draw, box, text: null });
    return B(id);
  };
  const art = (id, x, y, w, h, color = 'wash') => p(id, rect(x, y, w, h, color), [x, y, x + w, y + h]);
  const rule = (id, x, y, x2, color = 'line', width = 0.75) =>
    p(id, line(x, y, x2, y, color, width), [x, y - width, x2, y + width]);

  art('mast-rule', 48, 786, 28, 4, 'accent');
  t('mast', place, 86, 783, { font: 'B', size: 11, color: 'accent' });
  t('title', title, 48, 734, { font: 'B', size: 26, color: 'ink' });
  rule('top-rule', 48, 712, 547, 'line', 1);

  return {
    slug,
    lang,
    title: `${place} | ${title}`,
    blocks,
    t,
    p,
    art,
    rule,
  };
}

// =========================================================================
// Geschichte 1: Notfallaushang — zwei Spalten quer statt spaltenweise (09-001)
// =========================================================================
function buildNotfall() {
  const doc = makeDoc('notfall-klingenthal', 'Werkgebäude Klingenthal', 'Notfallplan im Gebäude');

  doc.t(
    'intro',
    'Im Ernstfall zählt jede Sekunde. Halten Sie sich an die passende Spalte.',
    48,
    678,
    { size: 12.5, lead: 18 }
  );

  doc.art('left-bg', 48, 372, 236, 276, 'wash');
  doc.p('left-border', strokeRect(48, 372, 236, 276, 'burgundy', 1.5), [48, 372, 284, 648]);
  doc.art('left-bar', 48, 636, 236, 12, 'burgundy');

  doc.art('right-bg', 311, 372, 236, 276, 'wash');
  doc.p('right-border', strokeRect(311, 372, 236, 276, 'accent', 1.5), [311, 372, 547, 648]);
  doc.art('right-bar', 311, 636, 236, 12, 'accent');

  doc.t('l-head', 'Bei Feueralarm', 64, 606, { font: 'B', size: 16, color: 'burgundy' });
  doc.t(
    'l-step1',
    ['Sofort über die Aussentreppe', 'Nord ins Freie gehen.', 'Sammelplatz ist der Kiesplatz', 'beim Brunnen.'],
    64,
    562,
    { size: 12, lead: 18 }
  );
  doc.t(
    'l-step2',
    ['Alle Türen hinter sich', 'schliessen. Niemals den', 'Lift oder den Keller nutzen.'],
    64,
    460,
    { size: 12, lead: 18 }
  );

  doc.t('r-head', 'Bei Sturmwarnung', 327, 606, { font: 'B', size: 16, color: 'accent' });
  doc.t(
    'r-step1',
    ['Sofort im Gebäude bleiben', 'und alle Fenster verriegeln.', 'Kellerraum West aufsuchen,', 'nicht nach draussen gehen.'],
    327,
    562,
    { size: 12, lead: 18 }
  );
  doc.t(
    'r-step2',
    ['Im Schutzraum bleiben, bis', 'die Entwarnung über den', 'Hausruf durchgegeben wird.'],
    327,
    460,
    { size: 12, lead: 18 }
  );

  doc.rule('foot-rule', 48, 336, 547, 'line', 0.75);
  doc.t(
    'footer',
    'Notfallnummer Hausdienst Klingenthal: 031 555 01 90 (rund um die Uhr besetzt).',
    48,
    308,
    { size: 11, color: 'muted' }
  );

  const slots = [
    'document',
    'mast',
    'title',
    'intro',
    'columns',
    'l-head',
    'l-step1',
    'l-step2',
    'r-head',
    'r-step1',
    'r-step2',
    'footer',
  ];

  const makeTree = (columnOrder) => ({
    nodes: {
      document: { role: 'Document', kids: ['mast', 'title', 'intro', 'columns', 'footer'] },
      mast: { role: 'P', kids: ['@mast'] },
      title: { role: 'H1', kids: ['@title'] },
      intro: { role: 'P', kids: ['@intro'] },
      columns: { role: 'Sect', kids: columnOrder },
      'l-head': { role: 'H2', kids: ['@l-head'] },
      'l-step1': { role: 'P', kids: ['@l-step1'] },
      'l-step2': { role: 'P', kids: ['@l-step2'] },
      'r-head': { role: 'H2', kids: ['@r-head'] },
      'r-step1': { role: 'P', kids: ['@r-step1'] },
      'r-step2': { role: 'P', kids: ['@r-step2'] },
      footer: { role: 'P', kids: ['@footer'] },
    },
  });

  const brokenOrder = ['l-head', 'r-head', 'l-step1', 'r-step1', 'l-step2', 'r-step2'];
  const twinOrder = ['l-head', 'l-step1', 'l-step2', 'r-head', 'r-step1', 'r-step2'];

  const broken = render(doc, makeTree(brokenOrder), slots);
  const twin = render(doc, makeTree(twinOrder), slots);

  const colBox = [48, 372, 547, 648];
  const report = {
    version: 1,
    title: doc.title,
    pageCount: 1,
    provider: 'none',
    issues: [],
    ruleCoverage: 'ausgeführt',
    rules: [],
    notDecided: [],
    review: [],
    findings: [
      {
        id: 'h-notfall-09-001',
        condition: '09-001',
        label: 'Die zwei Spalten werden quer durcheinander vorgelesen.',
        page: 1,
        place: {
          object: `${broken.containers['l-head'].object} 0 R`,
          box: normBox(colBox),
        },
        meaning:
          'Wer zuhört, bekommt Anweisungen für Feuer und Sturm gemischt vorgelesen und weiss nicht, ob man hinaus oder in den Keller gehen muss.',
        repair: 'Ordnen Sie die Abschnitte so, dass zuerst die ganze linke Spalte und danach die rechte Spalte gelesen wird.',
        source: 'looking',
        sources: ['looking'],
        certainty: 'sure',
        evidence: [
          'Spalte «Bei Feueralarm» und Spalte «Bei Sturmwarnung» wechseln sich Zeile für Zeile ab.',
        ],
      },
    ],
  };

  writeFileSync(join(__dirname, 'notfall-klingenthal.pdf'), broken.bytes);
  writeFileSync(join(__dirname, 'notfall-klingenthal.twin.pdf'), twin.bytes);
  writeFileSync(join(__dirname, 'notfall-klingenthal.report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Erzeugt: notfall-klingenthal');
}

// =========================================================================
// Geschichte 2: Preistabelle als Zahlensuppe — Spaltenköpfe als TD (15-002)
// =========================================================================
function buildHallenbad() {
  const doc = makeDoc('hallenbad-tarife', 'Hallenbad Brückenau', 'Eintrittspreise Hallenbad');

  doc.t(
    'intro',
    'Alle Preise gelten pro Person in Schweizer Franken. Kinder unter 6 Jahren haben freien Eintritt.',
    48,
    676,
    { size: 12, lead: 18 }
  );

  // Tabelle 4 Zeilen x 4 Spalten
  const colX = [56, 210, 325, 440];
  const rowY = [604, 558, 514, 470];

  doc.art('tbl-head-bg', 48, 590, 499, 34, 'wash');
  doc.p('tbl-border', strokeRect(48, 454, 499, 170, 'line', 1), [48, 454, 547, 624]);
  doc.rule('tbl-r1', 48, 590, 547, 'accent', 1.2);
  doc.rule('tbl-r2', 48, 544, 547, 'line', 0.75);
  doc.rule('tbl-r3', 48, 500, 547, 'line', 0.75);

  const rows = [
    ['Angebot', 'Einzel', '10er-Abo', 'Jahreskarte'],
    ['Erwachsene', 'CHF 9', 'CHF 78', 'CHF 390'],
    ['Kinder bis 16', 'CHF 5', 'CHF 42', 'CHF 185'],
    ['AHV / IV', 'CHF 7', 'CHF 60', 'CHF 290'],
  ];

  const cellBoxes = {};
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const id = `c-${r}-${c}`;
      const isHead = r === 0;
      const isRowHead = c === 0 && r > 0;
      doc.t(id, rows[r][c], colX[c], rowY[r], {
        font: isHead || isRowHead ? 'B' : 'R',
        size: 12,
        color: isHead ? 'accent' : 'ink',
      });
      cellBoxes[id] = doc.blocks[doc.blocks.length - 1].box;
    }
  }

  doc.t(
    'note',
    'Öffnungszeiten: täglich 7 bis 21 Uhr. Kasse schliesst eine Stunde vor Betriebsschluss.',
    48,
    414,
    { size: 11, color: 'muted' }
  );

  const slots = ['document', 'mast', 'title', 'intro', 'table', 'note'];
  for (let r = 0; r < 4; r++) {
    slots.push(`tr-${r}`);
    for (let c = 0; c < 4; c++) slots.push(`td-${r}-${c}`);
  }

  const makeTree = (headersFixed) => {
    const nodes = {
      document: { role: 'Document', kids: ['mast', 'title', 'intro', 'table', 'note'] },
      mast: { role: 'P', kids: ['@mast'] },
      title: { role: 'H1', kids: ['@title'] },
      intro: { role: 'P', kids: ['@intro'] },
      table: { role: 'Table', kids: ['tr-0', 'tr-1', 'tr-2', 'tr-3'] },
      note: { role: 'P', kids: ['@note'] },
    };
    for (let r = 0; r < 4; r++) {
      nodes[`tr-${r}`] = { role: 'TR', kids: [0, 1, 2, 3].map((c) => `td-${r}-${c}`) };
      for (let c = 0; c < 4; c++) {
        if (r === 0) {
          // Im fehlerhaften PDF sind alle drei Preis-Spaltenköpfe (Spalte 1, 2, 3) nur TD!
          const isTh = c === 0 || headersFixed;
          nodes[`td-${r}-${c}`] = isTh
            ? { role: 'TH', scope: 'Column', kids: [`@c-${r}-${c}`] }
            : { role: 'TD', kids: [`@c-${r}-${c}`] };
        } else if (c === 0) {
          nodes[`td-${r}-${c}`] = { role: 'TH', scope: 'Row', kids: [`@c-${r}-${c}`] };
        } else {
          nodes[`td-${r}-${c}`] = { role: 'TD', kids: [`@c-${r}-${c}`] };
        }
      }
    }
    return { nodes };
  };

  const broken = render(doc, makeTree(false), slots);
  const twin = render(doc, makeTree(true), slots);

  const findings = [1, 2, 3].map((c) => {
    const id = `td-0-${c}`;
    const label = rows[0][c];
    return {
      id: `h-hallenbad-15-002-${c}`,
      condition: '15-002',
      label: `Spaltenüberschrift «${label}» ist als Datenzelle gespeichert.`,
      page: 1,
      place: {
        object: `${broken.containers[id].object} 0 R`,
        box: normBox(cellBoxes[`c-0-${c}`]),
      },
      meaning: `Beim Vorlesen fehlt der Spaltenname «${label}». Die Preise darunter klingen wie lose Zahlen ohne Zusammenhang.`,
      repair: `Kennzeichnen Sie «${label}» als Spaltenkopf.`,
      source: 'looking',
      sources: ['looking'],
      certainty: 'sure',
      evidence: [`Kennzeichnung: /TD in der Kopfzeile der Preistabelle (${label}).`],
    };
  });

  const report = {
    version: 1,
    title: doc.title,
    pageCount: 1,
    provider: 'none',
    issues: [],
    ruleCoverage: 'ausgeführt',
    rules: [],
    notDecided: [],
    review: [],
    findings,
  };

  writeFileSync(join(__dirname, 'hallenbad-tarife.pdf'), broken.bytes);
  writeFileSync(join(__dirname, 'hallenbad-tarife.twin.pdf'), twin.bytes);
  writeFileSync(join(__dirname, 'hallenbad-tarife.report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Erzeugt: hallenbad-tarife');
}

// Hilfsfunktion: 7-Segment-Vektorziffern für reinen Grafik-Plan (kein Text im PDF-Stream)
function vectorDigit(digit, x, y, w, h) {
  const segs = {
    '0': [1, 1, 1, 0, 1, 1, 1],
    '1': [0, 0, 1, 0, 0, 1, 0],
    '2': [1, 0, 1, 1, 1, 0, 1],
    '3': [1, 0, 1, 1, 0, 1, 1],
    '4': [0, 1, 1, 1, 0, 1, 0],
    '5': [1, 1, 0, 1, 0, 1, 1],
    '6': [1, 1, 0, 1, 1, 1, 1],
    '7': [1, 0, 1, 0, 0, 1, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1],
  }[digit] || [0, 0, 0, 0, 0, 0, 0];
  const ym = y + h / 2;
  const yt = y + h;
  const xr = x + w;
  const cmds = [];
  if (segs[0]) cmds.push(`${x} ${yt} m ${xr} ${yt} l S`);
  if (segs[1]) cmds.push(`${x} ${yt} m ${x} ${ym} l S`);
  if (segs[2]) cmds.push(`${xr} ${yt} m ${xr} ${ym} l S`);
  if (segs[3]) cmds.push(`${x} ${ym} m ${xr} ${ym} l S`);
  if (segs[4]) cmds.push(`${x} ${ym} m ${x} ${y} l S`);
  if (segs[5]) cmds.push(`${xr} ${ym} m ${xr} ${y} l S`);
  if (segs[6]) cmds.push(`${x} ${y} m ${xr} ${y} l S`);
  return cmds.join('\n');
}

// Vektor-Buchstaben O, S, T (für "OST" auf dem Plan, rein grafisch)
function vectorOST(x, y, h) {
  const w = h * 0.62;
  const gap = h * 0.35;
  const cmds = [];
  // O
  cmds.push(`${x} ${y} ${w} ${h} re S`);
  // S
  const sx = x + w + gap;
  cmds.push(vectorDigit('5', sx, y, w, h));
  // T
  const tx = sx + w + gap;
  cmds.push(`${tx} ${y + h} m ${tx + w} ${y + h} l S`);
  cmds.push(`${tx + w / 2} ${y + h} m ${tx + w / 2} ${y} l S`);
  return cmds.join('\n');
}

// =========================================================================
// Geschichte 3: Brief mit Lageplan ohne Beschreibung (13-004)
// =========================================================================
function buildSchluesselBrief() {
  const doc = makeDoc('schluessel-brief', 'Gemeindeverwaltung Schilfau', 'Schlüsselübergabe Gemeindesaal');

  doc.t('salutation', 'Guten Tag Frau Nora Keller', 48, 672, { font: 'B', size: 12.5 });
  doc.t(
    'p1',
    [
      'Ihre Reservation für den Gemeindesaal am Samstag, 14. März, ist bestätigt.',
      'Der Saal steht Ihnen ab 8 Uhr offen.',
    ],
    48,
    636,
    { size: 12, lead: 18 }
  );
  doc.t(
    'p2',
    [
      'Der Schlüssel liegt im Schlüsseltresor direkt beim Eingang.',
      'Welche Tür offen ist und wie der vierstellige Code lautet, sehen Sie im Plan unten.',
    ],
    48,
    582,
    { size: 12, lead: 18 }
  );

  // Rein grafische Abbildung (Vektor-Lageplan mit Gebäude, Pfeil zu "OST" und Code "4829")
  const figBox = [48, 330, 547, 520];
  const figDraw = [
    // Hintergrundkasten
    `${palette.wash} rg 48 330 499 190 re f`,
    `${palette.accent} RG 1.5 w 48 330 499 190 re S`,
    // Gebäude-Grundriss links
    `1 1 1 rg 76 368 180 116 re f`,
    `${palette.ink} RG 2 w 76 368 180 116 re S`,
    // Türöffnung an der rechten Wand (Ostseite)
    `${palette.burgundy} rg 252 406 10 38 re f`,
    // Pfeil von rechts auf die Osttür
    `${palette.burgundy} RG 3 w 310 425 m 266 425 l S`,
    `${palette.burgundy} RG 3 w 278 436 m 266 425 l 278 414 l S`,
    // Vektor-Beschriftung "OST" neben dem Pfeil
    `${palette.burgundy} RG 2.4 w`,
    vectorOST(318, 415, 20),
    // Schlüsseltresor-Kasten rechts mit Code 4829 in klaren Vektorziffern
    `1 1 1 rg 390 368 134 116 re f`,
    `${palette.burgundy} RG 2 w 390 368 134 116 re S`,
    // Schlüsselloch-Symbol oben im Kasten
    `${palette.accent} rg 452 456 10 10 re f`,
    `${palette.accent} rg 455 446 4 12 re f`,
    // Vierstelliger Code: 4 8 2 9
    `${palette.ink} RG 3.2 w 1 J 1 j`,
    vectorDigit('4', 406, 388, 18, 36),
    vectorDigit('8', 434, 388, 18, 36),
    vectorDigit('2', 462, 388, 18, 36),
    vectorDigit('9', 490, 388, 18, 36),
  ].join('\n');

  doc.p('plan-fig', figDraw, figBox);

  doc.t(
    'p3',
    [
      'Bitte legen Sie den Schlüssel am Sonntag bis 18 Uhr wieder in den Tresor.',
      'Bei Fragen erreichen Sie die Kanzlei Schilfau unter 061 555 02 40.',
    ],
    48,
    290,
    { size: 12, lead: 18 }
  );
  doc.t('closing', ['Freundliche Grüsse', 'Gemeindeverwaltung Schilfau'], 48, 232, {
    size: 12,
    lead: 18,
  });

  const slots = ['document', 'mast', 'title', 'salutation', 'p1', 'p2', 'figure', 'p3', 'closing'];

  const makeTree = (altText) => ({
    nodes: {
      document: {
        role: 'Document',
        kids: ['mast', 'title', 'salutation', 'p1', 'p2', 'figure', 'p3', 'closing'],
      },
      mast: { role: 'P', kids: ['@mast'] },
      title: { role: 'H1', kids: ['@title'] },
      salutation: { role: 'P', kids: ['@salutation'] },
      p1: { role: 'P', kids: ['@p1'] },
      p2: { role: 'P', kids: ['@p2'] },
      figure: altText
        ? { role: 'Figure', alt: altText, kids: ['@plan-fig'] }
        : { role: 'Figure', kids: ['@plan-fig'] },
      p3: { role: 'P', kids: ['@p3'] },
      closing: { role: 'P', kids: ['@closing'] },
    },
  });

  const twinAlt = 'Seiteneingang Ost, Schlüsseltresor mit Code 4829.';
  const broken = render(doc, makeTree(null), slots);
  const twin = render(doc, makeTree(twinAlt), slots);

  const report = {
    version: 1,
    title: doc.title,
    pageCount: 1,
    provider: 'none',
    issues: [],
    ruleCoverage: 'ausgeführt',
    rules: [],
    notDecided: [],
    review: [],
    findings: [
      {
        id: 'h-schluessel-13-004',
        condition: '13-004',
        label: 'Dem Lageplan fehlt eine Bildbeschreibung.',
        page: 1,
        place: {
          object: `${broken.containers.figure.object} 0 R`,
          box: normBox(figBox),
        },
        meaning:
          'Wer zuhört, hört nur «Bild, ohne Beschreibung». Eingang und Tresor-Code stehen ausschliesslich in der Grafik und gehen komplett verloren.',
        repair: 'Beschreiben Sie kurz, welche Tür gemeint ist und wie der Code lautet.',
        source: 'looking',
        sources: ['looking'],
        certainty: 'sure',
        evidence: ['Abbildung (/Figure) ohne /Alt-Beschreibung.'],
      },
    ],
  };

  writeFileSync(join(__dirname, 'schluessel-brief.pdf'), broken.bytes);
  writeFileSync(join(__dirname, 'schluessel-brief.twin.pdf'), twin.bytes);
  writeFileSync(join(__dirname, 'schluessel-brief.report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Erzeugt: schluessel-brief');
}

buildNotfall();
buildHallenbad();
buildSchluesselBrief();
