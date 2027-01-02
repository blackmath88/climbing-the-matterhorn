// Batch 5: Conditions 15-005, 16-001, 16-002, 18-002, 22-001, 28-003, 28-013, 29-001
// (8 conditions x 5 files = 40 files)

import { UADocument } from '../lib/doc.mjs';
import { name, lit, stream, pdfString, utf16Hex } from '../lib/pdf.mjs';
import {
  makeId,
  makeKeyEntry,
  addRichMunicipalReportDE,
  addRichConservatoryGuideFR,
  addRichFerryTariffIT,
  addRichLabReportEN,
} from '../lib/helpers.mjs';

function makeSimpleAppearance(doc, w, h, drawOps) {
  return doc.writer.add(stream({
    Type: name('XObject'),
    Subtype: name('Form'),
    BBox: [0, 0, w, h],
    Resources: {},
  }, drawOps));
}

export function buildBatch05() {
  const results = [];

  // =========================================================================
  // 15-005: A given cell's header cannot be unambiguously determined. (See: 01-006)
  // Already used: spans without Headers, wrong Headers array
  // =========================================================================
  {
    const pairA = makeId('15-005-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `15-005-A-${mode}`;
      const doc = new UADocument({
        title: 'Schülerstatistik Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Schulverwaltung Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Klassenbestand nach Schulstufe');
      if (isFail) {
        // Mid-table subheader rows (Primarschule / Sekundarschule) as TH Scope=Row with NO IDs/Headers on data cells
        doc.addTable(
          ['Abteilung', 'Klassen', 'Schüler'],
          [
            [{ text: 'Primarschule', tag: 'TH', scope: 'Row' }, { text: '—' }, { text: '—' }],
            ['Schulhaus Nord', '6', '128'],
            [{ text: 'Sekundarschule', tag: 'TH', scope: 'Row' }, { text: '—' }, { text: '—' }],
            ['Schulhaus Nord', '4', '89'],
          ]
        );
      } else {
        // Explicit IDs on all TH cells + explicit Headers arrays on every TD
        doc.addTable(
          [
            { text: 'Abteilung', id: 'c-abt' },
            { text: 'Klassen', id: 'c-kl' },
            { text: 'Schüler', id: 'c-sch' },
          ],
          [
            [{ text: 'Primarschule', tag: 'TH', scope: 'Row', id: 'r-prim' }, { text: '—', headers: ['c-kl', 'r-prim'] }, { text: '—', headers: ['c-sch', 'r-prim'] }],
            [{ text: 'Schulhaus Nord', headers: ['c-abt', 'r-prim'] }, { text: '6', headers: ['c-kl', 'r-prim'] }, { text: '128', headers: ['c-sch', 'r-prim'] }],
            [{ text: 'Sekundarschule', tag: 'TH', scope: 'Row', id: 'r-sek' }, { text: '—', headers: ['c-kl', 'r-sek'] }, { text: '—', headers: ['c-sch', 'r-sek'] }],
            [{ text: 'Schulhaus Nord', headers: ['c-abt', 'r-sek'] }, { text: '4', headers: ['c-kl', 'r-sek'] }, { text: '89', headers: ['c-sch', 'r-sek'] }],
          ]
        );
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '15-005',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Mid-table section subheader rows (Primarschule, Sekundarschule) lack IDs and data cells lack Headers arrays, leaving section association ambiguous'
            : 'All column and section TH cells declare unique IDs and every TD explicitly lists its Headers array',
          page: 2,
          where: 'Page 2 Section 4 StructElem /Table',
          why: isFail
            ? 'Data cells below mid-table section subheaders cannot unambiguously resolve their section header without ID and Headers attributes.'
            : 'Every data cell explicitly references both its column header and its section subheader via /Headers.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    const pairB = makeId('15-005-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `15-005-B-${mode}`;
      const doc = new UADocument({
        title: 'Récolte viticole du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Domaine expérimental de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addHeading(2, '3. Rendements par parcelle (est et ouest)');
      if (isFail) {
        // Split-table layout: two separate row-header TH columns (Col 1 and Col 3) in the same row with no ID/Headers!
        doc.addTable(
          ['Parcelle Est', 'Récolte (kg)', 'Parcelle Ouest', 'Récolte (kg)'],
          [
            [{ text: 'Coteau A', tag: 'TH', scope: 'Row' }, '420', { text: 'Terrasse D', tag: 'TH', scope: 'Row' }, '385'],
            [{ text: 'Coteau B', tag: 'TH', scope: 'Row' }, '510', { text: 'Terrasse E', tag: 'TH', scope: 'Row' }, '460'],
          ]
        );
      } else {
        doc.addTable(
          [
            { text: 'Parcelle Est', id: 'pe' },
            { text: 'Récolte (kg)', id: 're' },
            { text: 'Parcelle Ouest', id: 'po' },
            { text: 'Récolte (kg)', id: 'ro' },
          ],
          [
            [
              { text: 'Coteau A', tag: 'TH', scope: 'Row', id: 'ca' },
              { text: '420', headers: ['re', 'ca'] },
              { text: 'Terrasse D', tag: 'TH', scope: 'Row', id: 'td' },
              { text: '385', headers: ['ro', 'td'] },
            ],
            [
              { text: 'Coteau B', tag: 'TH', scope: 'Row', id: 'cb' },
              { text: '510', headers: ['re', 'cb'] },
              { text: 'Terrasse E', tag: 'TH', scope: 'Row', id: 'te' },
              { text: '460', headers: ['ro', 'te'] },
            ],
          ]
        );
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '15-005',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Side-by-side split table places two row-header TH columns (Col 1 and Col 3) in each row without ID/Headers, making Col 4 row header ambiguous'
            : 'Same side-by-side table assigns unique IDs to every TH and explicit Headers arrays to every TD',
          page: 2,
          where: 'Page 2 Section 3 StructElem /Table',
          why: isFail
            ? 'Having two Scope=Row TH cells in the same row without Headers attributes makes the row header for column 4 ambiguous.'
            : 'Explicit /ID and /Headers attributes unambiguously bind each yield cell to its own parcel header.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    // Extra suspicious-looking correct file: complex table with full /ID and /Headers on every cell
    {
      const seed = '15-005-extra';
      const doc = new UADocument({
        title: 'Alderbrook Harbour Tide Reference Table 2026',
        lang: 'en-GB',
        author: 'Alderbrook Harbour Master',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addTable(
        [
          { text: 'Month', id: 't-m' },
          { text: 'Spring High (m)', id: 't-sh' },
          { text: 'Spring Low (m)', id: 't-sl' },
          { text: 'Neap Range (m)', id: 't-nr' },
        ],
        [
          [
            { text: 'April', tag: 'TH', scope: 'Row', id: 'm-apr' },
            { text: '4.8', headers: ['t-sh', 'm-apr'] },
            { text: '0.6', headers: ['t-sl', 'm-apr'] },
            { text: '2.1', headers: ['t-nr', 'm-apr'] },
          ],
          [
            { text: 'October', tag: 'TH', scope: 'Row', id: 'm-oct' },
            { text: '5.1', headers: ['t-sh', 'm-oct'] },
            { text: '0.4', headers: ['t-sl', 'm-oct'] },
            { text: '2.3', headers: ['t-nr', 'm-oct'] },
          ],
        ]
      );

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '15-005',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Two-axis matrix table with both Column and Row TH cells where every TH has an ID and every TD has a complete Headers array',
          page: 2,
          where: 'Page 2 StructElem /Table',
          why: 'Every data cell explicitly lists both its column and row header IDs, leaving zero ambiguity.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 16-001: Ordered list missing ListNumbering attribute value.
  // Already used: no ListNumbering, nested list without it
  // =========================================================================
  {
    const pairA = makeId('16-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `16-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Piano di evacuazione — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Protezione Civile Rivierasca',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Sequenza di sbarco di emergenza');
      const listElem = doc.addList([
        'Indossare il giubbotto di salvataggio riposto sotto il sedile.',
        'Raggiungere ordinatamente il ponte di imbarco centrale.',
        'Attendere il segnale acustico del comandante prima di scendere.',
      ], { ordered: true, numbering: isFail ? null : 'Decimal' });
      if (isFail) {
        // Attach an /A dictionary with /O /List (and Layout SpaceAfter) WITHOUT /ListNumbering!
        listElem.dict.A = [{ O: name('List') }, { O: name('Layout'), SpaceAfter: 6 }];
      } else {
        listElem.dict.A = [{ O: name('List'), ListNumbering: name('Decimal') }, { O: name('Layout'), SpaceAfter: 6 }];
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Ordered list <L> carries an /A attribute array containing << /O /List >> and Layout attributes, but omits /ListNumbering'
            : 'Same /A attribute array includes /ListNumbering /Decimal inside << /O /List >>',
          page: 2,
          where: 'Page 2 Section 4 StructElem /L /A',
          why: isFail
            ? 'Although the ordered list has an /A array with /O /List, the /ListNumbering key is missing.'
            : 'The /O /List attribute dictionary inside /A specifies /ListNumbering /Decimal.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('16-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `16-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Community Grant Application Steps 2026',
        lang: 'en-GB',
        author: 'Alderbrook Grants Panel',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
        useIndirectDicts: true,
        hooks: {
          mutateStructTree: (rootDict, d) => {
            rootDict.ClassMap = d.writer.add({
              OrderedSteps: { O: name('List'), ListNumbering: name('UpperAlpha') },
              StepLayout: { O: name('Layout'), SpaceAfter: 6 },
            });
          },
        },
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Stages of Grant Review');
      const listElem = doc.addList([
        { label: 'A.', text: 'Submit project budget and two local references by 31 March.' },
        { label: 'B.', text: 'Attend the ten-minute panel briefing in late April.' },
        { label: 'C.', text: 'Sign the funding agreement before purchasing equipment.' },
      ], { ordered: true, numbering: null });
      // Reference ClassMap via /C: in fail, references StepLayout (no ListNumbering); in pass, OrderedSteps (ListNumbering UpperAlpha)
      listElem.dict.C = name(isFail ? 'StepLayout' : 'OrderedSteps');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Ordered list <L> uses /C /StepLayout (ClassMap entry with Layout SpaceAfter only, no ListNumbering)'
            : 'Same ordered list <L> uses /C /OrderedSteps (ClassMap entry supplying /ListNumbering /UpperAlpha)',
          page: 2,
          where: 'Page 2 Section 4 StructElem /L /C and StructTreeRoot /ClassMap',
          why: isFail
            ? 'The ordered list references a ClassMap entry that defines only Layout attributes and omits ListNumbering.'
            : 'The ordered list inherits /ListNumbering /UpperAlpha through StructTreeRoot /ClassMap.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: UNORDERED bulleted list with NO ListNumbering attribute
    {
      const seed = '16-001-extra';
      const doc = new UADocument({
        title: 'Marktordnung Wochenmarkt Tannwil 2026',
        lang: 'de-CH',
        author: 'Marktkommission Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Zugelassene Warengruppen');
      doc.addList([
        'Saisonales Gemüse und Obst aus regionalem Anbau.',
        'Käse, Brot und Honig von Direktvermarktern.',
        'Schnittblumen und Setzlinge ohne Torfsubstrat.',
      ], { ordered: false, numbering: null });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Unordered bulleted list with no /ListNumbering attribute (16-001 applies only to ordered lists)',
          page: 2,
          where: 'Page 2 Section 4 StructElem /L',
          why: 'Because the list is an unordered bulleted list, omitting ListNumbering does not violate 16-001.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 16-002: Ordered list ListNumbering value not one of Decimal, UpperRoman,
  //         LowerRoman, UpperAlpha, LowerAlpha.
  // Already used: upper Roman inherits Decimal, numbers set to Disc
  // =========================================================================
  {
    const pairA = makeId('16-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `16-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Étapes du sentier botanique de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addHeading(2, '3. Parcours conseillé');
      doc.addList([
        { label: 'a)', text: 'Départ devant la serre tempérée et lecture du plan.' },
        { label: 'b)', text: 'Montée douce vers la rocaille des gentianes.' },
        { label: 'c)', text: 'Retour par le verger conservatoire jusqu\u2019à l\u2019accueil.' },
      ], { ordered: true, numbering: isFail ? 'Square' : 'LowerAlpha' });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Lower-alpha ordered list (a, b, c) sets /ListNumbering to /Square'
            : 'Same ordered list sets /ListNumbering to /LowerAlpha',
          page: 2,
          where: 'Page 2 Section 3 StructElem /L /A /ListNumbering',
          why: isFail
            ? 'The ordered list uses /ListNumbering /Square, which is not one of the five permitted ordered numbering values.'
            : 'The ordered list uses the valid /ListNumbering /LowerAlpha value.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('16-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `16-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Gemeinderatsbeschlüsse Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindekanzlei Tannwil',
        footerPrefix: 'Seite',
        seed,
        useInheritedResources: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Beschlusspunkte');
      doc.addList([
        { label: 'i.', text: 'Genehmigung der Kreditabrechnung Werkhof.' },
        { label: 'ii.', text: 'Erneuerung der Leistungsvereinbarung mit dem Forstbetrieb.' },
        { label: 'iii.', text: 'Festlegung des Wahltermins für die Baukommission.' },
      ], { ordered: true, numbering: isFail ? 'None' : 'LowerRoman' });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Lower-Roman ordered list (i., ii., iii.) explicitly sets /ListNumbering to /None'
            : 'Same ordered list sets /ListNumbering to /LowerRoman',
          page: 2,
          where: 'Page 2 Section 4 StructElem /L /A /ListNumbering',
          why: isFail
            ? 'The ordered list sets /ListNumbering to /None rather than one of the five allowed ordered values.'
            : 'The ordered list sets /ListNumbering to /LowerRoman matching its Roman numeral labels.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: UNORDERED list with /ListNumbering /Circle
    {
      const seed = '16-002-extra';
      const doc = new UADocument({
        title: 'Regole di bordo — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Società di Navigazione',
        footerPrefix: 'Pagina',
        seed,
        useNumberTreeKids: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Dotazioni gratuite a bordo');
      doc.addList([
        { label: '\u2022', text: 'Fontanella di acqua potabile sul ponte inferiore.' },
        { label: '\u2022', text: 'Spazio coperto per passeggini e carrozzine.' },
        { label: '\u2022', text: 'Mappe tattili degli scali presso la cabina del personale.' },
      ], { ordered: false, numbering: 'Circle' });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '16-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Unordered list with /ListNumbering /Circle (valid for unordered lists; 16-002 applies only to ordered lists)',
          page: 2,
          where: 'Page 2 Section 4 StructElem /L /A /ListNumbering',
          why: 'Setting /ListNumbering /Circle is valid on an unordered list because 16-002 restricts only ordered lists.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 18-002: Header or footer artifacts are not classified as Header or Footer subtypes.
  // Already used: header and footer artifact without subtype
  // =========================================================================
  {
    const pairA = makeId('18-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `18-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Harbour Annual Safety Bulletin 2026',
        lang: 'en-GB',
        author: 'Alderbrook Harbour Authority',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
        hooks: {
          beforeFinalize: (d) => {
            if (!isFail) return;
            // Replace /Subtype /Header with wrong Pagination subtype /Subtype /Watermark on running headers
            for (const pg of d.pages) {
              pg.ops = pg.ops.map((op) =>
                op.replace('/Artifact << /Type /Pagination /Subtype /Header >> BDC', '/Artifact << /Type /Pagination /Subtype /Watermark >> BDC')
              );
            }
          },
        },
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '18-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Running page headers are classified as /Type /Pagination /Subtype /Watermark instead of /Subtype /Header'
            : 'Running page headers are properly classified as /Type /Pagination /Subtype /Header',
          page: 1,
          where: 'Pages 1-2 content stream running header /Artifact /Subtype',
          why: isFail
            ? 'The running header artifacts carry /Subtype /Watermark instead of /Subtype /Header.'
            : 'The running header artifacts are classified with /Subtype /Header.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('18-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `18-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Rapporto acquedotto — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Azienda Acqua Potabile',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
        useIndirectDicts: true,
        hooks: {
          beforeFinalize: (d) => {
            if (!isFail) return;
            // Classify running footers as /Type /Layout (no Pagination/Footer subtype)
            for (const pg of d.pages) {
              pg.ops = pg.ops.map((op) =>
                op.replace('/Artifact << /Type /Pagination /Subtype /Footer >> BDC', '/Artifact << /Type /Layout >> BDC')
              );
            }
          },
        },
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '18-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Running page footers are marked as /Artifact << /Type /Layout >> instead of /Type /Pagination /Subtype /Footer'
            : 'Running page footers are marked as /Artifact << /Type /Pagination /Subtype /Footer >>',
          page: 1,
          where: 'Pages 1-2 content stream running footer /Artifact',
          why: isFail
            ? 'The running footer artifacts are marked as Layout artifacts without /Subtype /Footer.'
            : 'The running footer artifacts are properly classified as Pagination artifacts with /Subtype /Footer.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: valid Header/Footer + additional Watermark and Layout artifacts
    {
      const seed = '18-002-extra';
      const doc = new UADocument({
        title: 'Forstmitteilung Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Forstamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useInheritedResources: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      // Add a legitimate subtle diagonal-style background Watermark artifact on page 2 (not a header/footer)
      doc.page.ops.push('/Artifact << /Type /Pagination /Subtype /Watermark >> BDC');
      doc.page.ops.push('q 0.92 0.92 0.94 rg 220 380 150 4 re f Q');
      doc.page.ops.push('EMC');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '18-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Headers and footers use /Subtype /Header and /Subtype /Footer while a separate centre-page rule uses /Subtype /Watermark',
          page: 2,
          where: 'Page 2 content stream /Artifact sequences',
          why: 'All headers and footers carry Header/Footer subtypes; a non-header watermark artifact legitimately uses /Subtype /Watermark.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 22-001: Article threads do not reflect logical reading order.
  // Already used: thread starts in column two, thread jumps across pages
  // =========================================================================
  {
    const pairA = makeId('22-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `22-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Gemeindeblatt Sonderteil Tannwil 2026',
        lang: 'de-CH',
        author: 'Redaktion Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
        hooks: {
          beforeFinalize: (d) => {
            // Attach a 3-bead article thread on Page 2: top -> middle -> bottom (pass) vs top -> bottom -> middle (fail)
            const pg2 = d.pages[1];
            const threadRef = d.writer.alloc();
            const b1 = d.writer.alloc(), b2 = d.writer.alloc(), b3 = d.writer.alloc();
            const rects = [
              [56, 620, 539, 775], // top section
              [56, 430, 539, 610], // middle section
              [56, 220, 539, 420], // bottom section
            ];
            const order = isFail ? [rects[0], rects[2], rects[1]] : [rects[0], rects[1], rects[2]];
            d.writer.set(b1, { Type: name('Bead'), T: threadRef, P: pg2.ref, R: order[0], N: b2, V: b3 });
            d.writer.set(b2, { Type: name('Bead'), T: threadRef, P: pg2.ref, R: order[1], N: b3, V: b1 });
            d.writer.set(b3, { Type: name('Bead'), T: threadRef, P: pg2.ref, R: order[2], N: b1, V: b2 });
            d.writer.set(threadRef, { Type: name('Thread'), F: b1, I: { Title: utf16Hex('Investitionen und Ausblick') } });
            d.extraCatalogEntries.Threads = [threadRef];
          },
        },
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '22-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Single-page article thread on page 2 visits top bead, jumps to bottom bead, then back up to middle bead (1 -> 3 -> 2)'
            : 'Same article thread on page 2 visits top, middle, and bottom beads in logical reading order (1 -> 2 -> 3)',
          page: 2,
          where: 'Catalog /Threads[0] beads on Page 2',
          why: isFail
            ? 'The article thread skips the middle section and jumps back up from the bottom of page 2, breaking reading order.'
            : 'The article thread follows the top, middle, and bottom sections of page 2 in logical reading order.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('22-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `22-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Bulletin saisonnier — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
        hooks: {
          beforeFinalize: (d) => {
            const pg2 = d.pages[1];
            const threadRef = d.writer.alloc();
            const b1 = d.writer.alloc(), b2 = d.writer.alloc();
            const rHeading = [56, 735, 539, 775];
            const rBody = [56, 560, 539, 730];
            const order = isFail ? [rBody, rHeading] : [rHeading, rBody];
            d.writer.set(b1, { Type: name('Bead'), T: threadRef, P: pg2.ref, R: order[0], N: b2, V: b2 });
            d.writer.set(b2, { Type: name('Bead'), T: threadRef, P: pg2.ref, R: order[1], N: b1, V: b1 });
            d.writer.set(threadRef, { Type: name('Thread'), F: b1, I: { Title: utf16Hex('Programme des ateliers') } });
            d.extraCatalogEntries.Threads = [threadRef];
          },
        },
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '22-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Article thread starts on the body text bead and visits the section H2 heading bead second'
            : 'Article thread starts on the section H2 heading bead and continues to the body text bead',
          page: 2,
          where: 'Catalog /Threads[0] /F bead order',
          why: isFail
            ? 'The article thread places the body paragraph before its own heading, reversing logical reading order.'
            : 'The article thread begins at the heading and continues to the following body paragraph.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: two distinct valid threads in Catalog /Threads
    {
      const seed = '22-001-extra';
      const doc = new UADocument({
        title: 'Alderbrook Civic Bulletin 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civic Office',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        hooks: {
          beforeFinalize: (d) => {
            const t1 = d.writer.alloc(), t1b1 = d.writer.alloc(), t1b2 = d.writer.alloc();
            d.writer.set(t1b1, { Type: name('Bead'), T: t1, P: d.pages[0].ref, R: [56, 120, 539, 775], N: t1b2, V: t1b2 });
            d.writer.set(t1b2, { Type: name('Bead'), T: t1, P: d.pages[1].ref, R: [56, 480, 539, 775], N: t1b1, V: t1b1 });
            d.writer.set(t1, { Type: name('Thread'), F: t1b1, I: { Title: utf16Hex('Main Monitoring Report') } });

            const t2 = d.writer.alloc(), t2b1 = d.writer.alloc();
            d.writer.set(t2b1, { Type: name('Bead'), T: t2, P: d.pages[1].ref, R: [56, 200, 539, 440], N: t2b1, V: t2b1 });
            d.writer.set(t2, { Type: name('Thread'), F: t2b1, I: { Title: utf16Hex('Bilingual Method Note') } });

            d.extraCatalogEntries.Threads = [t1, t2];
          },
        },
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '22-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Two separate article threads in Catalog /Threads (one spanning Page 1 to Page 2, one self-contained on Page 2), both in logical order',
          page: 1,
          where: 'Catalog /Threads',
          why: 'Both article threads follow their respective articles in strict top-to-bottom, page-1-to-page-2 reading order.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-003: Annotation used for visual formatting not tagged according to
  //         its semantic function.
  // Already used: decorative frame, decorative highlight
  // =========================================================================
  {
    const pairA = makeId('28-003-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-003-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Budget Amendment Notice 2026',
        lang: 'en-GB',
        author: 'Alderbrook Treasury',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Revised Capital Allocation');
      const lineY = doc.cursorY + 4;
      if (isFail) {
        // Use a /Line annotation as a visual heading underline rule tagged as a generic <Annot>
        const annotElem = doc.createStructElem('Annot', doc.docElemRef, { Alt: utf16Hex('Horizontal rule') });
        doc.docChildren.push(annotElem.ref);
        const apLine = makeSimpleAppearance(doc, 220, 4, 'q 0.15 0.3 0.5 RG 1.2 w 0 2 m 220 2 l S Q');
        doc.addAnnotation({
          Subtype: name('Line'),
          Rect: [56, lineY - 2, 276, lineY + 2],
          L: [56, lineY, 276, lineY],
          Contents: utf16Hex('Horizontal rule'),
          F: 4,
          AP: { N: apLine },
        }, { pageIdx: 1, structParentElem: annotElem });
      } else {
        // Same visual underline drawn properly as a Layout Artifact (not an annotation)
        doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
        doc.page.ops.push(`q 0.15 0.3 0.5 RG 1.2 w 56 ${lineY.toFixed(2)} m 276 ${lineY.toFixed(2)} l S Q`);
        doc.page.ops.push('EMC');
      }
      doc.addParagraph('The capital reserve for weir masonry repairs is increased to GBP 18,400 for the autumn window.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Line annotation used purely as a visual heading underline rule and tagged as generic <Annot> instead of Artifact'
            : 'Identical heading underline drawn in page content as a Layout Artifact',
          page: 2,
          where: 'Page 2 Section 4 /Line annotation vs /Artifact',
          why: isFail
            ? 'A Line annotation is used for visual underline formatting and tagged as a generic Annot rather than treated as decorative layout.'
            : 'The heading underline is drawn as a Layout Artifact in the page content stream.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-003-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-003-B-${mode}`;
      const doc = new UADocument({
        title: 'Avviso sicurezza — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Capitaneria di Porto Chiaro',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      if (isFail) {
        // FreeText annotation draws the exact same tinted box AND bold warning heading text inside /AP /N,
        // tagged only as generic <Annot> instead of <H2>
        doc.ensureSpace(36);
        const y0 = doc.cursorY - 26;
        const warnText = 'AVVISO: Giubbotto obbligatorio sul ponte aperto';
        const encWarn = doc.encodeText('F2', warnText);
        const annotElem = doc.createStructElem('Annot', doc.docElemRef, { Alt: utf16Hex(warnText) });
        doc.docChildren.push(annotElem.ref);
        const apBoxRef = doc.writer.alloc();
        doc.hooks.afterBuild = (d) => {
          // Resolve F2 font ref from pages resources so FreeText /AP /N uses the exact same embedded font
          const pgDict = d.writer.get(d.pages[1].ref);
          const resObj = pgDict.Resources.num ? d.writer.get(pgDict.Resources) : pgDict.Resources;
          const f2Ref = resObj.Font.F2;
          d.writer.set(apBoxRef, stream({
            Type: name('XObject'),
            Subtype: name('Form'),
            BBox: [0, 0, 320, 24],
            Resources: { Font: { F2: f2Ref } },
          }, [
            'q 0.99 0.95 0.85 rg 0.5 0.5 319 23 re f 0.72 0.45 0.1 RG 1 w 0.5 0.5 319 23 re S Q',
            `BT 0.08 0.14 0.24 rg /F2 10.5 Tf 1 0 0 1 8 7 Tm ${encWarn} Tj ET`,
          ].join('\n')));
        };
        doc.addAnnotation({
          Subtype: name('FreeText'),
          Rect: [56, y0, 376, y0 + 24],
          Contents: utf16Hex(warnText),
          DA: lit('/F2 10.5 Tf 0.08 0.14 0.24 rg'),
          F: 4,
          AP: { N: apBoxRef },
        }, { pageIdx: 1, structParentElem: annotElem });
        doc.cursorY = y0 - 10;
      } else {
        doc.ensureSpace(36);
        const y0 = doc.cursorY - 26;
        const warnText = 'AVVISO: Giubbotto obbligatorio sul ponte aperto';
        doc.page.ops.push('/Artifact << /Type /Background >> BDC');
        doc.page.ops.push(`q 0.99 0.95 0.85 rg 56.5 ${(y0 + 0.5).toFixed(2)} 319 23 re f 0.72 0.45 0.1 RG 1 w 56.5 ${(y0 + 0.5).toFixed(2)} 319 23 re S Q`);
        doc.page.ops.push('EMC');
        const h2 = doc.createStructElem('H2', doc.docElemRef);
        doc.docChildren.push(h2.ref);
        doc.beginMarked(h2, 'H2');
        doc.drawTextLine('F2', 10.5, 64, y0 + 7, warnText, '0.08 0.14 0.24 rg');
        doc.endMarked();
        doc.cursorY = y0 - 10;
      }
      doc.addParagraph('In caso di vento superiore a 25 nodi il personale distribuisce i giubbotti all\u2019ingresso del ponte.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'FreeText annotation renders a boxed warning heading visually in /AP /N, tagged only as generic <Annot> instead of <H2>'
            : 'Pixel-identical warning box rendered as a Background Artifact with semantically tagged <H2> heading',
          page: 2,
          where: 'Page 2 FreeText annotation vs StructElem /H2',
          why: isFail
            ? 'A FreeText annotation is used to format a warning heading visually without semantic heading markup.'
            : 'The warning heading is tagged as H2 over a decorative Background Artifact box.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: genuine editorial Text comment annotation properly under <Annot>
    {
      const seed = '28-003-extra';
      const doc = new UADocument({
        title: 'Entwurf Quartierplan Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Baukommission Tannwil',
        footerPrefix: 'Seite',
        seed,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Redaktionelle Randbemerkung: Datum der Gemeindeversammlung vor Druck prüfen'),
      });
      doc.docChildren.push(annotElem.ref);
      const apNote = makeSimpleAppearance(doc, 16, 16, 'q 0.98 0.88 0.35 rg 0 0 16 16 re f 0.4 0.32 0.08 RG 1 w 0 0 16 16 re S Q');
      doc.addAnnotation({
        Subtype: name('Text'),
        Rect: [500, 700, 516, 716],
        Contents: utf16Hex('Datum der Gemeindeversammlung vor Druck prüfen.'),
        F: 4,
        AP: { N: apNote },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-003',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Genuine editorial Text comment annotation (not visual formatting) properly tagged inside <Annot>',
          page: 2,
          where: 'Page 2 Text annotation under StructElem /Annot',
          why: 'The Text annotation is an authentic editorial comment rather than visual formatting, and is properly tagged as Annot.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-013: IsMap entry present with value true without alternative functionality.
  // Already used: IsMap link, IsMap on a figure
  // =========================================================================
  {
    const pairA = makeId('28-013-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-013-A-${mode}`;
      const doc = new UADocument({
        title: 'Plan interactif des secteurs — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addHeading(2, '3. Carte cliquable des secteurs');
      const formElem = doc.createStructElem('Form', doc.docElemRef, {
        Alt: utf16Hex('Carte cliquable des secteurs du conservatoire'),
      });
      doc.docChildren.push(formElem.ref);
      const apMap = makeSimpleAppearance(doc, 140, 40, 'q 0.92 0.96 0.92 rg 0 0 140 40 re f 0.2 0.45 0.25 RG 1 w 0 0 140 40 re S 0.2 0.45 0.25 RG 70 0 m 70 40 l S Q');
      const btn = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Btn'),
        Ff: 65536,
        T: utf16Hex('CarteSecteurs'),
        TU: utf16Hex('Cliquer sur un secteur de la carte pour ouvrir sa fiche'),
        Rect: [56, doc.cursorY - 42, 196, doc.cursorY - 2],
        F: 4,
        AP: { N: apMap },
        A: { Type: name('Action'), S: name('URI'), URI: lit('https://valclair.example/carte'), IsMap: true },
      }, { pageIdx: 1, structParentElem: formElem });
      doc.extraCatalogEntries.AcroForm = { Fields: [btn.ref] };
      doc.cursorY -= 50;

      if (!isFail) {
        // Provide equivalent keyboard-accessible text links for each sector
        doc.addParagraph('Accès direct sans carte cliquable :');
        for (const [label, slug] of [['Secteur Rocaille alpine', 'rocaille'], ['Secteur Serre tempérée', 'serre']]) {
          const ly = doc.cursorY;
          const lEl = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex(`Ouvrir la fiche ${label}`) });
          doc.docChildren.push(lEl.ref);
          doc.beginMarked(lEl, 'Link');
          doc.drawTextLine('F1', 9.8, 64, ly - 10, label, '0.1 0.3 0.65 rg');
          doc.endMarked();
          doc.addAnnotation({
            Subtype: name('Link'),
            Rect: [64, ly - 13, 220, ly],
            Contents: utf16Hex(`Ouvrir la fiche ${label}`),
            Border: [0, 0, 0],
            F: 4,
            A: { Type: name('Action'), S: name('URI'), URI: lit(`https://valclair.example/carte/${slug}`) },
          }, { pageIdx: 1, structParentElem: lEl });
          doc.cursorY = ly - 16;
        }
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-013',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Pushbutton Widget executes a URI action with /IsMap true over a sector map with no alternative links'
            : 'Same /IsMap true Pushbutton Widget accompanied by direct accessible text links for every sector',
          page: 2,
          where: 'Page 2 Widget /A /IsMap',
          why: isFail
            ? 'The Pushbutton URI action sets /IsMap true without providing equivalent non-coordinate access.'
            : 'Direct accessible links below the map provide the same sector access without requiring map coordinates.',
          evidenceNeeded: 'picture and tags',
          samePixels: false,
        }),
      });
    }

    const pairB = makeId('28-013-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-013-B-${mode}`;
      const doc = new UADocument({
        title: 'Hafenplan Steganlage Tannwil 2026',
        lang: 'de-CH',
        author: 'Hafenamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Liegeplatzkarte');
      doc.ensureSpace(32);
      const ly = doc.cursorY;
      const linkEl = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex('Liegeplatzkarte öffnen') });
      doc.docChildren.push(linkEl.ref);
      doc.beginMarked(linkEl, 'Link');
      doc.drawTextLine('F2', 10, 56, ly - 11, 'Liegeplatzkarte anklicken (Steg A / Steg B)', '0.1 0.3 0.65 rg');
      doc.endMarked();
      // /IsMap true nested inside a /Next chained action!
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [56, ly - 14, 280, ly],
        Contents: utf16Hex('Liegeplatzkarte öffnen'),
        Border: [0, 0, 0],
        F: 4,
        A: {
          Type: name('Action'),
          S: name('GoTo'),
          D: [doc.pages[1].ref, name('Fit')],
          Next: {
            Type: name('Action'),
            S: name('URI'),
            URI: lit('https://tannwil.example/hafen-karte'),
            IsMap: true,
          },
        },
      }, { pageIdx: 1, structParentElem: linkEl });
      doc.cursorY = ly - 20;

      if (!isFail) {
        for (const [label, slug] of [['Steg A (Nord)', 'steg-a'], ['Steg B (Süd)', 'steg-b']]) {
          const y2 = doc.cursorY;
          const al = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex(`Belegung ${label} anzeigen`) });
          doc.docChildren.push(al.ref);
          doc.beginMarked(al, 'Link');
          doc.drawTextLine('F1', 9.8, 64, y2 - 10, `Direktlink: ${label}`, '0.1 0.3 0.65 rg');
          doc.endMarked();
          doc.addAnnotation({
            Subtype: name('Link'),
            Rect: [64, y2 - 13, 210, y2],
            Contents: utf16Hex(`Belegung ${label} anzeigen`),
            Border: [0, 0, 0],
            F: 4,
            A: { Type: name('Action'), S: name('URI'), URI: lit(`https://tannwil.example/${slug}`) },
          }, { pageIdx: 1, structParentElem: al });
          doc.cursorY = y2 - 16;
        }
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-013',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Link action chains a /Next URI action with /IsMap true and provides no alternative berth links'
            : 'Same chained /Next /IsMap true action accompanied by direct text links for Steg A and Steg B',
          page: 2,
          where: 'Page 2 Link /A /Next /IsMap',
          why: isFail
            ? 'The chained /Next URI action sets /IsMap true without offering alternative non-map links.'
            : 'Direct text links for Steg A and Steg B provide the same functionality without coordinate clicking.',
          evidenceNeeded: 'picture and tags',
          samePixels: false,
        }),
      });
    }

    // Extra suspicious-looking correct file: URI action explicitly setting /IsMap false
    {
      const seed = '28-013-extra';
      const doc = new UADocument({
        title: 'Alderbrook Trail Map Information 2026',
        lang: 'en-GB',
        author: 'Alderbrook Parks Office',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.ensureSpace(24);
      const ly = doc.cursorY;
      const lEl = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex('Open Alderbrook trail index') });
      doc.docChildren.push(lEl.ref);
      doc.beginMarked(lEl, 'Link');
      doc.drawTextLine('F1', 10, 56, ly - 10, 'Alderbrook Trail Index', '0.1 0.3 0.65 rg');
      doc.endMarked();
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [56, ly - 13, 190, ly],
        Contents: utf16Hex('Open Alderbrook trail index'),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('URI'), URI: lit('https://alderbrook.example/trails'), IsMap: false },
      }, { pageIdx: 1, structParentElem: lEl });
      doc.cursorY = ly - 18;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-013',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Link URI action explicitly includes /IsMap false (condition 28-013 applies only when /IsMap is true)',
          page: 2,
          where: 'Page 2 Link /A /IsMap',
          why: 'Because /IsMap is explicitly false, no coordinate-dependent image-map behaviour is active.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 29-001: A script requires specific timing for individual keystrokes.
  // Already used: field cleared after 2 seconds, 300 ms between keys
  // =========================================================================
  {
    const pairA = makeId('29-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `29-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Modulo tessera biblioteca — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Biblioteca Civica',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const ksJs = isFail
        ? 'if(!this._t0){ this._t0=(new Date()).getTime(); } if(((new Date()).getTime()-this._t0)>1500){ event.rc=false; }'
        : 'if(event.change && event.change.match(/[^A-Za-z0-9]/)){ event.rc=false; }';
      const apTxt = makeSimpleAppearance(doc, 110, 20, 'q 0.98 0.98 0.99 rg 0 0 110 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 110 20 re S Q');
      const f = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Codice tessera biblioteca') });
      doc.docChildren.push(f.ref);
      const fld = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('CodiceTessera'),
        TU: utf16Hex('Inserire il codice della tessera biblioteca'),
        Rect: [410, 680, 520, 700],
        F: 4,
        AP: { N: apTxt },
        AA: { K: { Type: name('Action'), S: name('JavaScript'), JS: lit(ksJs) } },
      }, { pageIdx: 1, structParentElem: f });
      doc.extraCatalogEntries.AcroForm = { Fields: [fld.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '29-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Keystroke script (/AA /K) rejects any keystroke typed more than 1500 ms after the first keystroke'
            : 'Same Keystroke script validates only alphanumeric characters with no elapsed-time limit',
          page: 2,
          where: 'Page 2 Widget CodiceTessera /AA /K /JS',
          why: isFail
            ? 'The keystroke script enforces a 1500 ms window from the first keystroke, requiring timed typing.'
            : 'The keystroke script checks character syntax only and imposes no timing requirement.',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('29-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `29-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Demande de badge d\u2019accès — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Administration de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const ksJs = isFail
        ? 'var now=(new Date()).getTime(); if(this._prevKey && (now-this._prevKey)<800){ event.rc=false; } else { this._prevKey=now; }'
        : 'if(event.value && event.value.length>12){ event.rc=false; }';
      const apTxt = makeSimpleAppearance(doc, 110, 20, 'q 0.98 0.98 0.99 rg 0 0 110 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 110 20 re S Q');
      const f = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Numéro de badge') });
      doc.docChildren.push(f.ref);
      const fld = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('NumeroBadge'),
        TU: utf16Hex('Numéro de badge personnel'),
        Rect: [410, 680, 520, 700],
        F: 4,
        AP: { N: apTxt },
        AA: { K: { Type: name('Action'), S: name('JavaScript'), JS: lit(ksJs) } },
      }, { pageIdx: 1, structParentElem: f });
      doc.extraCatalogEntries.AcroForm = { Fields: [fld.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '29-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Keystroke script (/AA /K) enforces a minimum 800 ms pause between consecutive keystrokes, rejecting faster typing'
            : 'Same Keystroke script enforces only a maximum length of 12 characters with no timing rule',
          page: 2,
          where: 'Page 2 Widget NumeroBadge /AA /K /JS',
          why: isFail
            ? 'The keystroke script rejects keys pressed less than 800 ms apart, requiring specific rhythmic keystroke timing.'
            : 'The keystroke script checks only field length and accepts keystrokes at any speed.',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: /AA /K script uses new Date() only to stamp YYYY-MM-DD into another field
    {
      const seed = '29-001-extra';
      const doc = new UADocument({
        title: 'Anmeldeformular Kurse Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindekanzlei Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const ksJs = 'var d=this.getField("Eingabedatum"); if(d){ d.value=util.printd("yyyy-mm-dd", new Date()); }';
      const apTxt = makeSimpleAppearance(doc, 110, 20, 'q 0.98 0.98 0.99 rg 0 0 110 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 110 20 re S Q');
      const f1 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Kursnummer') });
      doc.docChildren.push(f1.ref);
      const k = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('Kursnummer'),
        TU: utf16Hex('Kursnummer eingeben'),
        Rect: [410, 680, 520, 700],
        F: 4,
        AP: { N: apTxt },
        AA: { K: { Type: name('Action'), S: name('JavaScript'), JS: lit(ksJs) } },
      }, { pageIdx: 1, structParentElem: f1 });
      const f2 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Eingabedatum') });
      doc.docChildren.push(f2.ref);
      const dFld = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('Eingabedatum'),
        TU: utf16Hex('Automatisch gesetztes Eingabedatum'),
        Rect: [280, 680, 390, 700],
        F: 4,
        AP: { N: apTxt },
      }, { pageIdx: 1, structParentElem: f2 });
      doc.extraCatalogEntries.AcroForm = { Fields: [k.ref, dFld.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '29-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Keystroke script (/AA /K) uses new Date() solely to populate a calendar-date field with zero timing restriction on keystrokes',
          page: 2,
          where: 'Page 2 Widget Kursnummer /AA /K /JS',
          why: 'Using new Date() inside a keystroke handler to record today\u2019s calendar date imposes no timing requirement on keystrokes.',
          evidenceNeeded: 'script',
          samePixels: null,
        }),
      });
    }
  }

  return results;
}
