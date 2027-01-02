import { makeBaseNotice, palette } from './pdf-writer.mjs'

export function tablesListsArtifactsCases() {
  const cases = []

  // 15-003 Pair 1: Column TH omits /Scope in simple table without Headers/ID
  cases.push({
    id: '15-003-col-th-no-scope',
    condition: '15-003',
    control: false,
    mechanism: 'Column header TH cell omits /Scope attribute in a table that does not use Headers/ID associations',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Every TH cell in the table carries an explicit /Scope attribute.',
    whyFail: 'The second column TH cell has no /Scope attribute and the table does not use Headers/ID.',
    readerImpactPass: 'Screen readers announce the column header when moving across data cells.',
    readerImpactFail: 'Screen readers may fail to associate the second column header with cells below it.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Eichenried',
        title: 'Gebühren Hundekurse',
        lang: 'de-CH',
        intro: ['Übersicht der Kursgebühren für das laufende Jahr.'],
        extraBlocks: [
          { id: 'c00', lines: ['Kurs'], x: 56, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c01', lines: ['Dauer'], x: 236, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c02', lines: ['Gebühr'], x: 396, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c10', lines: ['Welpenkurs'], x: 56, y: 580, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c11', lines: ['4 Abende'], x: 236, y: 580, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c12', lines: ['CHF 80'], x: 396, y: 580, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c20', lines: ['Grundkurs'], x: 56, y: 552, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c21', lines: ['6 Abende'], x: 236, y: 552, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c22', lines: ['CHF 120'], x: 396, y: 552, size: 12, lead: 16, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          tbl: { role: 'Table', kids: ['thead', 'tbody'] },
          thead: { role: 'THead', kids: ['r0'] },
          tbody: { role: 'TBody', kids: ['r1', 'r2'] },
          r0: { role: 'TR', kids: ['th0', 'th1', 'th2'] },
          th0: { role: 'TH', kids: ['@c00'], scope: 'Column', indirectAttrs: true },
          th1: { role: 'TH', kids: ['@c01'], ...(fail ? {} : { scope: 'Column', indirectAttrs: true }) },
          th2: { role: 'TH', kids: ['@c02'], scope: 'Column', indirectAttrs: true },
          r1: { role: 'TR', kids: ['td10', 'td11', 'td12'] },
          td10: { role: 'TD', kids: ['@c10'] },
          td11: { role: 'TD', kids: ['@c11'] },
          td12: { role: 'TD', kids: ['@c12'] },
          r2: { role: 'TR', kids: ['td20', 'td21', 'td22'] },
          td20: { role: 'TD', kids: ['@c20'] },
          td21: { role: 'TD', kids: ['@c21'] },
          td22: { role: 'TD', kids: ['@c22'] },
        },
        extraDocKids: ['tbl'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.th1.object, path: res.containers.th1.path + '/A' }
    },
  })

  // 15-003 Pair 2: Row TH has /A with /Layout dict only (omitting /Table /Scope /Row)
  cases.push({
    id: '15-003-row-th-layout-attr-only',
    condition: '15-003',
    control: false,
    mechanism: 'Row header TH carries a /Layout attribute dictionary in /A but omits /Table /Scope /Row',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The row header TH carries an array of attribute objects in /A including /O /Table /Scope /Row.',
    whyFail: 'The row header TH has an /A entry containing only /O /Layout and no /Scope attribute.',
    readerImpactPass: 'Screen readers identify the row label for each fee cell.',
    readerImpactFail: 'Assistive technology sees an /A dictionary on the row TH but no Scope declaration.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Val-Clair',
        title: 'Tarifs de location des salles',
        lang: 'fr-CH',
        intro: ['Tarifs journaliers en francs suisses selon la salle.'],
        extraBlocks: [
          { id: 'c00', lines: ['Salle'], x: 56, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c01', lines: ['Habitants'], x: 236, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c02', lines: ['Externes'], x: 396, y: 610, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c10', lines: ['Petite salle'], x: 56, y: 580, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c11', lines: ['CHF 120'], x: 236, y: 580, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c12', lines: ['CHF 220'], x: 396, y: 580, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c20', lines: ['Grande salle'], x: 56, y: 552, size: 12, lead: 16, font: 'B', color: 'ink' },
          { id: 'c21', lines: ['CHF 250'], x: 236, y: 552, size: 12, lead: 16, font: 'R', color: 'ink' },
          { id: 'c22', lines: ['CHF 450'], x: 396, y: 552, size: 12, lead: 16, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          tbl: { role: 'Table', kids: ['thead', 'tbody'] },
          thead: { role: 'THead', kids: ['r0'] },
          tbody: { role: 'TBody', kids: ['r1', 'r2'] },
          r0: { role: 'TR', kids: ['th0', 'th1', 'th2'] },
          th0: { role: 'TH', kids: ['@c00'], scope: 'Column' },
          th1: { role: 'TH', kids: ['@c01'], scope: 'Column' },
          th2: { role: 'TH', kids: ['@c02'], scope: 'Column' },
          r1: { role: 'TR', kids: ['rth1', 'td11', 'td12'] },
          rth1: {
            role: 'TH',
            kids: ['@c10'],
            attrs: fail
              ? { O: 'Layout', TextAlign: '/Start' }
              : [{ O: 'Layout', TextAlign: '/Start' }, { O: 'Table', Scope: '/Row' }],
          },
          td11: { role: 'TD', kids: ['@c11'] },
          td12: { role: 'TD', kids: ['@c12'] },
          r2: { role: 'TR', kids: ['rth2', 'td21', 'td22'] },
          rth2: { role: 'TH', kids: ['@c20'], scope: 'Row' },
          td21: { role: 'TD', kids: ['@c21'] },
          td22: { role: 'TD', kids: ['@c22'] },
        },
        extraDocKids: ['tbl'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.rth1.object, path: res.containers.rth1.path + '/A' }
    },
  })

  // 15-003 Inapplicable boundary: Document with no Table elements
  cases.push({
    id: '15-003-inapplicable-no-table',
    condition: '15-003',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document contains no tables, so TH Scope rule 15-003 does not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document has no Table or TH structure elements.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Eichenried',
        title: 'Kurzinfo Waldbrandgefahr',
        lang: 'de-CH',
        intro: ['Ab sofort gilt im ganzen Gemeindegebiet Feuerverbot im Wald.'],
      })
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/K[0]' }
    },
  })

  // 15-005 Pair 1: Multi-level ColSpan + RowSpan table without Headers/ID associations
  cases.push({
    id: '15-005-multilevel-colspan-ambiguous',
    condition: '15-005',
    control: false,
    mechanism: 'Multi-level column headers with ColSpan=2 and RowSpan=2 rely only on Scope without Headers/ID attributes',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Every multi-level header carries a unique /ID and every data cell lists its exact column-group, sub-column, and row header IDs in /Headers.',
    whyFail: 'The two-tier ColSpan header table omits /ID and /Headers, leaving stacked column-header associations ambiguous for data cells.',
    readerImpactPass: 'Screen readers announce both the season group header and day sub-header for every opening time.',
    readerImpactFail: 'Screen readers cannot reliably pair each opening time with both its season group and day sub-header.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Moorbach',
        title: 'Öffnungszeiten Hallenbad',
        lang: 'de-CH',
        intro: ['Öffnungszeiten nach Saison und Wochentag.'],
        extraBlocks: [
          { id: 'h-area', lines: ['Bereich'], x: 52, y: 612, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'h-sum', lines: ['Sommer'], x: 180, y: 622, size: 11, lead: 15, font: 'B', color: 'accent' },
          { id: 'h-win', lines: ['Winter'], x: 380, y: 622, size: 11, lead: 15, font: 'B', color: 'accent' },
          { id: 'h-sw', lines: ['Werktag'], x: 160, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'h-ss', lines: ['Samstag'], x: 260, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'h-ww', lines: ['Werktag'], x: 360, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'h-ws', lines: ['Samstag'], x: 460, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'r1-lbl', lines: ['Schwimmhalle'], x: 52, y: 568, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'r1-c1', lines: ['14:00'], x: 160, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r1-c2', lines: ['10:00'], x: 260, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r1-c3', lines: ['13:00'], x: 360, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r1-c4', lines: ['09:00'], x: 460, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r2-lbl', lines: ['Sauna'], x: 52, y: 542, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'r2-c1', lines: ['15:00'], x: 160, y: 542, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r2-c2', lines: ['11:00'], x: 260, y: 542, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r2-c3', lines: ['14:00'], x: 360, y: 542, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r2-c4', lines: ['10:00'], x: 460, y: 542, size: 11, lead: 15, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          tbl: { role: 'Table', kids: ['thead', 'tbody'] },
          thead: { role: 'THead', kids: ['tr0', 'tr1'] },
          tbody: { role: 'TBody', kids: ['tr2', 'tr3'] },
          tr0: { role: 'TR', kids: ['thArea', 'thSum', 'thWin'] },
          thArea: { role: 'TH', kids: ['@h-area'], scope: 'Column', rowSpan: 2, ...(fail ? {} : { id: 'h-area' }) },
          thSum: { role: 'TH', kids: ['@h-sum'], scope: 'Column', colSpan: 2, ...(fail ? {} : { id: 'h-sum' }) },
          thWin: { role: 'TH', kids: ['@h-win'], scope: 'Column', colSpan: 2, ...(fail ? {} : { id: 'h-win' }) },
          tr1: { role: 'TR', kids: ['thSW', 'thSS', 'thWW', 'thWS'] },
          thSW: { role: 'TH', kids: ['@h-sw'], scope: 'Column', ...(fail ? {} : { id: 'h-sw', headers: ['h-sum'] }) },
          thSS: { role: 'TH', kids: ['@h-ss'], scope: 'Column', ...(fail ? {} : { id: 'h-ss', headers: ['h-sum'] }) },
          thWW: { role: 'TH', kids: ['@h-ww'], scope: 'Column', ...(fail ? {} : { id: 'h-ww', headers: ['h-win'] }) },
          thWS: { role: 'TH', kids: ['@h-ws'], scope: 'Column', ...(fail ? {} : { id: 'h-ws', headers: ['h-win'] }) },
          tr2: { role: 'TR', kids: ['thR1', 'td11', 'td12', 'td13', 'td14'] },
          thR1: { role: 'TH', kids: ['@r1-lbl'], scope: 'Row', ...(fail ? {} : { id: 'h-r1', headers: ['h-area'] }) },
          td11: { role: 'TD', kids: ['@r1-c1'], ...(fail ? {} : { headers: ['h-r1', 'h-sum', 'h-sw'] }) },
          td12: { role: 'TD', kids: ['@r1-c2'], ...(fail ? {} : { headers: ['h-r1', 'h-sum', 'h-ss'] }) },
          td13: { role: 'TD', kids: ['@r1-c3'], ...(fail ? {} : { headers: ['h-r1', 'h-win', 'h-ww'] }) },
          td14: { role: 'TD', kids: ['@r1-c4'], ...(fail ? {} : { headers: ['h-r1', 'h-win', 'h-ws'] }) },
          tr3: { role: 'TR', kids: ['thR2', 'td21', 'td22', 'td23', 'td24'] },
          thR2: { role: 'TH', kids: ['@r2-lbl'], scope: 'Row', ...(fail ? {} : { id: 'h-r2', headers: ['h-area'] }) },
          td21: { role: 'TD', kids: ['@r2-c1'], ...(fail ? {} : { headers: ['h-r2', 'h-sum', 'h-sw'] }) },
          td22: { role: 'TD', kids: ['@r2-c2'], ...(fail ? {} : { headers: ['h-r2', 'h-sum', 'h-ss'] }) },
          td23: { role: 'TD', kids: ['@r2-c3'], ...(fail ? {} : { headers: ['h-r2', 'h-win', 'h-ww'] }) },
          td24: { role: 'TD', kids: ['@r2-c4'], ...(fail ? {} : { headers: ['h-r2', 'h-win', 'h-ws'] }) },
        },
        extraDocKids: ['tbl'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.td11.object, path: res.containers.td11.path + '/A' }
    },
  })

  // 15-005 Pair 2: RowSpan Headers/ID table where a TD references an unresolved/missing header ID
  cases.push({
    id: '15-005-rowspan-broken-header-id',
    condition: '15-005',
    control: false,
    mechanism: 'RowSpan Headers/ID table has a data cell whose /Headers array references a non-existent header ID',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'All /Headers entries on every TD resolve to valid TH element IDs in the table.',
    whyFail: 'Cell td21 references a non-existent header ID (h-unknown) in /Headers, leaving its row-group header unresolved.',
    readerImpactPass: 'Screen readers announce both district and collection day for each pickup time.',
    readerImpactFail: 'Screen readers cannot resolve the district header for the affected cell.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Aldermere',
        title: 'Refuse collection rounds',
        lang: 'en-GB',
        intro: ['Collection start times by district and day band.'],
        extraBlocks: [
          { id: 'hc0', lines: ['District'], x: 52, y: 612, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'hc1', lines: ['Days'], x: 180, y: 612, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'hc2', lines: ['Start time'], x: 320, y: 612, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'gn', lines: ['North'], x: 52, y: 576, size: 11, lead: 15, font: 'B', color: 'accent' },
          { id: 'd1', lines: ['Mon-Wed'], x: 180, y: 584, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'v1', lines: ['07:00'], x: 320, y: 584, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'd2', lines: ['Thu-Fri'], x: 180, y: 558, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'v2', lines: ['07:30'], x: 320, y: 558, size: 11, lead: 15, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          tbl: { role: 'Table', kids: ['thead', 'tbody'] },
          thead: { role: 'THead', kids: ['tr0'] },
          tbody: { role: 'TBody', kids: ['tr1', 'tr2'] },
          tr0: { role: 'TR', kids: ['thC0', 'thC1', 'thC2'] },
          thC0: { role: 'TH', kids: ['@hc0'], id: 'h-dist' },
          thC1: { role: 'TH', kids: ['@hc1'], id: 'h-days' },
          thC2: { role: 'TH', kids: ['@hc2'], id: 'h-time' },
          tr1: { role: 'TR', kids: ['thNorth', 'thD1', 'td11'] },
          thNorth: { role: 'TH', kids: ['@gn'], id: 'h-north', rowSpan: 2, headers: ['h-dist'] },
          thD1: { role: 'TH', kids: ['@d1'], id: 'h-d1', headers: ['h-days', 'h-north'] },
          td11: { role: 'TD', kids: ['@v1'], headers: ['h-north', 'h-d1', 'h-time'] },
          tr2: { role: 'TR', kids: ['thD2', 'td21'] },
          thD2: { role: 'TH', kids: ['@d2'], id: 'h-d2', headers: ['h-days', 'h-north'] },
          td21: { role: 'TD', kids: ['@v2'], headers: fail ? ['h-unknown', 'h-d2', 'h-time'] : ['h-north', 'h-d2', 'h-time'] },
        },
        extraDocKids: ['tbl'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.td21.object, path: res.containers.td21.path + '/A/Headers' }
    },
  })

  // Hard control for 15-003 & 15-005: Complex ColSpan+RowSpan table organized purely with Headers/ID and NO Scope
  cases.push({
    id: 'control-15-headers-id-without-scope',
    condition: '15-003',
    control: true,
    expected: 'pass',
    mechanism: 'Multi-level ColSpan and RowSpan table organized entirely with /Headers and /ID (registered in /IDTree) and no /Scope on any TH',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Matterhorn 15-003 exempts TH cells from requiring /Scope when the table is organized with /Headers attributes and /IDs.',
    readerImpactPass: 'Assistive technology resolves every cell header unambiguously through explicit /Headers ID references.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Moorbach',
        title: 'Belegungsplan Sportanlage',
        lang: 'de-CH',
        intro: ['Belegung nach Anlage und Halbjahr (Zuordnung über Headers/ID).'],
        extraBlocks: [
          { id: 'c00', lines: ['Anlage'], x: 52, y: 612, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'c01', lines: ['Halbjahr'], x: 180, y: 622, size: 11, lead: 15, font: 'B', color: 'accent' },
          { id: 'c11', lines: ['Frühling'], x: 180, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'c12', lines: ['Herbst'], x: 310, y: 598, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'r10', lines: ['Rasenplatz'], x: 52, y: 568, size: 11, lead: 15, font: 'B', color: 'ink' },
          { id: 'r11', lines: ['Verein A'], x: 180, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
          { id: 'r12', lines: ['Verein B'], x: 310, y: 568, size: 11, lead: 15, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          tbl: { role: 'Table', kids: ['thead', 'tbody'] },
          thead: { role: 'THead', kids: ['tr0', 'tr1'] },
          tbody: { role: 'TBody', kids: ['tr2'] },
          tr0: { role: 'TR', kids: ['th0', 'thGroup'] },
          th0: { role: 'TH', kids: ['@c00'], id: 'h-anl', rowSpan: 2 },
          thGroup: { role: 'TH', kids: ['@c01'], id: 'h-semi', colSpan: 2 },
          tr1: { role: 'TR', kids: ['thS1', 'thS2'] },
          thS1: { role: 'TH', kids: ['@c11'], id: 'h-fr', headers: ['h-semi'] },
          thS2: { role: 'TH', kids: ['@c12'], id: 'h-he', headers: ['h-semi'] },
          tr2: { role: 'TR', kids: ['thR1', 'td1', 'td2'] },
          thR1: { role: 'TH', kids: ['@r10'], id: 'h-rasen', headers: ['h-anl'] },
          td1: { role: 'TD', kids: ['@r11'], headers: ['h-rasen', 'h-semi', 'h-fr'] },
          td2: { role: 'TD', kids: ['@r12'], headers: ['h-rasen', 'h-semi', 'h-he'] },
        },
        extraDocKids: ['tbl'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.th0.object, path: res.containers.th0.path + '/ID' }
    },
  })

  // 16-001 Pair 1: Ordered decimal list omits /ListNumbering attribute completely
  cases.push({
    id: '16-001-ordered-list-no-attr',
    condition: '16-001',
    control: false,
    mechanism: 'Ordered list tagged with L/LI/Lbl/LBody omits the /ListNumbering attribute completely',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The ordered list declares /O /List /ListNumbering /Decimal on its L element.',
    whyFail: 'The ordered list has numbered labels (1., 2., 3.) but carries no /ListNumbering attribute on L.',
    readerImpactPass: 'Assistive technology recognizes the list as an ordered decimal sequence.',
    readerImpactFail: 'Assistive technology cannot determine from structure attributes that the list is ordered.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Steinau',
        title: 'Vorgehen bei Fundgegenständen',
        lang: 'de-CH',
        intro: ['Bitte gehen Sie in drei Schritten vor:'],
        extraBlocks: [
          { id: 'l1', lines: ['1.'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Fundgegenstand innerhalb von fünf Tagen bei der Kanzlei melden.'], x: 74, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['2.'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Fundort und Datum auf der Empfangsbestätigung eintragen.'], x: 74, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l3', lines: ['3.'], x: 52, y: 584, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b3', lines: ['Quittung für allfällige Rückfragen aufbewahren.'], x: 74, y: 584, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2', 'li3'], ...(fail ? {} : { numbering: 'Decimal' }) },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
          li3: { role: 'LI', kids: ['lbl3', 'lb3'] },
          lbl3: { role: 'Lbl', kids: ['@l3'] },
          lb3: { role: 'LBody', kids: ['@b3'] },
        },
        extraDocKids: ['list'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.list.object, path: res.containers.list.path + '/A' }
    },
  })

  // 16-001 Pair 2: Nested ordered sub-list omits /ListNumbering while outer list has /Decimal
  cases.push({
    id: '16-001-nested-sublist-no-attr',
    condition: '16-001',
    control: false,
    mechanism: 'Outer ordered list has /ListNumbering /Decimal, but nested ordered sub-list (a., b.) omits /ListNumbering',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Both the outer decimal list and the nested lower-alpha sub-list declare /ListNumbering.',
    whyFail: 'The nested ordered sub-list omits /ListNumbering even though the outer list carries /Decimal.',
    readerImpactPass: 'Assistive technology recognizes both the top-level and nested ordered numbering schemes.',
    readerImpactFail: 'Assistive technology lacks ordering metadata for the nested sub-list.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Roc-Vert',
        title: 'Demande de permis de fouille',
        lang: 'fr-CH',
        intro: ['Étapes à suivre pour déposer un dossier complet :'],
        extraBlocks: [
          { id: 'l1', lines: ['1.'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Préparer les pièces jointes :'], x: 74, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'sl1', lines: ['a)'], x: 78, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'sb1', lines: ['Plan de situation à l’échelle 1:500.'], x: 98, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'sl2', lines: ['b)'], x: 78, y: 584, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'sb2', lines: ['Calendrier prévisionnel des travaux.'], x: 98, y: 584, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['2.'], x: 52, y: 556, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Déposer le dossier au greffe dix jours avant le début.'], x: 74, y: 556, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2'], numbering: 'Decimal' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1', 'subList'] },
          subList: { role: 'L', kids: ['sli1', 'sli2'], ...(fail ? {} : { numbering: 'LowerAlpha', indirectAttrs: true }) },
          sli1: { role: 'LI', kids: ['slbl1', 'slb1'] },
          slbl1: { role: 'Lbl', kids: ['@sl1'] },
          slb1: { role: 'LBody', kids: ['@sb1'] },
          sli2: { role: 'LI', kids: ['slbl2', 'slb2'] },
          slbl2: { role: 'Lbl', kids: ['@sl2'] },
          slb2: { role: 'LBody', kids: ['@sb2'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
        },
        extraDocKids: ['list'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.subList.object, path: res.containers.subList.path + '/A' }
    },
  })

  // 16-001 Inapplicable boundary: Unordered bulleted list
  cases.push({
    id: '16-001-inapplicable-unordered-list',
    condition: '16-001',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Unordered bulleted list does not fall under ordered-list numbering requirement 16-001',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The list is unordered (bulleted items), so 16-001 for ordered lists does not apply.',
    readerImpactInapplicable: 'none directly',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Steinau',
        title: 'Mitbringen zur Anmeldung',
        lang: 'de-CH',
        intro: ['Folgende Unterlagen sind nicht an eine Reihenfolge gebunden:'],
        extraBlocks: [
          { id: 'l1', lines: ['-'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Identitätskarte oder Reisepass'], x: 68, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['-'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Mietvertrag oder Wohnsitzbestätigung'], x: 68, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2'], numbering: 'Disc' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
        },
        extraDocKids: ['list'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.list.object, path: res.containers.list.path + '/A' }
    },
  })

  // 16-002 Pair 1: Ordered decimal list carries /ListNumbering /Disc
  cases.push({
    id: '16-002-ordered-list-disc',
    condition: '16-002',
    control: false,
    mechanism: 'Ordered list (1., 2., 3.) sets /ListNumbering to /Disc instead of one of the five ordered values',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The ordered list uses /ListNumbering /Decimal, one of the five permitted ordered values.',
    whyFail: 'The ordered list uses /ListNumbering /Disc, which is an unordered bullet value.',
    readerImpactPass: 'Assistive technology announces the list as a numbered sequence.',
    readerImpactFail: 'Assistive technology misreports the ordered steps as an unordered bulleted list.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Steinau',
        title: 'Anmeldung Wahlhelfer',
        lang: 'de-CH',
        intro: ['Ablauf der Registrierung:'],
        extraBlocks: [
          { id: 'l1', lines: ['1.'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Meldekarte vollständig ausfüllen.'], x: 74, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['2.'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Einsatztermine nach Priorität ankreuzen.'], x: 74, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2'], numbering: fail ? 'Disc' : 'Decimal' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
        },
        extraDocKids: ['list'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.list.object, path: res.containers.list.path + '/A/ListNumbering' }
    },
  })

  // 16-002 Pair 2: Ordered Roman-numeral list carries /ListNumbering /None via /ClassMap
  cases.push({
    id: '16-002-roman-list-none-classmap',
    condition: '16-002',
    control: false,
    mechanism: 'Ordered Upper-Roman list (I., II., III.) inherits /ListNumbering /None via /ClassMap instead of /UpperRoman',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The ClassMap entry sets /ListNumbering /UpperRoman for the Roman-numeral ordered list.',
    whyFail: 'The ClassMap entry sets /ListNumbering /None for an ordered Upper-Roman list.',
    readerImpactPass: 'Assistive technology recognizes the Roman-numeral agenda order.',
    readerImpactFail: 'Assistive technology treats the ordered Roman-numeral list as having no numbering scheme.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Thornwick',
        title: 'Parish meeting agenda',
        lang: 'en-GB',
        intro: ['Items are taken strictly in the following order:'],
        extraBlocks: [
          { id: 'l1', lines: ['I.'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Approval of previous minutes.'], x: 78, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['II.'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Annual footpath maintenance report.'], x: 78, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l3', lines: ['III.'], x: 52, y: 584, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b3', lines: ['Allocation of community hall funds.'], x: 78, y: 584, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2', 'li3'], className: 'AgendaList' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
          li3: { role: 'LI', kids: ['lbl3', 'lb3'] },
          lbl3: { role: 'Lbl', kids: ['@l3'] },
          lb3: { role: 'LBody', kids: ['@b3'] },
        },
        extraDocKids: ['list'],
      })
      return {
        ...base,
        classMap: {
          AgendaList: { O: 'List', ListNumbering: fail ? '/None' : '/UpperRoman' },
        },
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/ClassMap/AgendaList/ListNumbering' }
    },
  })

  // 16-002 Inapplicable boundary: Unordered list with /Square
  cases.push({
    id: '16-002-inapplicable-unordered-square',
    condition: '16-002',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Unordered list with /ListNumbering /Square is outside ordered-list rule 16-002',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The list is unordered and validly uses /Square, so 16-002 for ordered lists does not apply.',
    readerImpactInapplicable: 'none directly',
    build() {
      const base = makeBaseNotice({
        place: 'Borough of Thornwick',
        title: 'Park facilities',
        lang: 'en-GB',
        intro: ['Facilities available at the recreation ground:'],
        extraBlocks: [
          { id: 'l1', lines: ['-'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Public drinking fountain'], x: 68, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['-'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Covered bicycle stands'], x: 68, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2'], numbering: 'Square' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
        },
        extraDocKids: ['list'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.list.object, path: res.containers.list.path + '/A/ListNumbering' }
    },
  })

  // Hard control for 16-001 & 16-002: Ordered list getting /ListNumbering /UpperAlpha solely via /ClassMap
  cases.push({
    id: 'control-16-classmap-listnumbering',
    condition: '16-001',
    control: true,
    expected: 'pass',
    mechanism: 'Ordered list (A., B.) carries no direct /A dictionary and instead resolves /ListNumbering /UpperAlpha via /C and /ClassMap',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'ISO 32000-1 permits structure attributes such as /ListNumbering to be supplied via /C referencing StructTreeRoot/ClassMap.',
    readerImpactPass: 'Assistive technology resolves the UpperAlpha list numbering through ClassMap.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Steinau',
        title: 'Reihenfolge Bauabnahme',
        lang: 'de-CH',
        intro: ['Die Abnahmen erfolgen in festgelegter Reihenfolge:'],
        extraBlocks: [
          { id: 'l1', lines: ['A.'], x: 52, y: 632, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b1', lines: ['Rohbauprüfung durch das Bauamt.'], x: 74, y: 632, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'l2', lines: ['B.'], x: 52, y: 608, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'b2', lines: ['Schlussabnahme vor Bezug.'], x: 74, y: 608, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          list: { role: 'L', kids: ['li1', 'li2'], className: 'AlphaList' },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: ['@l1'] },
          lb1: { role: 'LBody', kids: ['@b1'] },
          li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
          lbl2: { role: 'Lbl', kids: ['@l2'] },
          lb2: { role: 'LBody', kids: ['@b2'] },
        },
        extraDocKids: ['list'],
      })
      return {
        ...base,
        classMap: {
          AlphaList: { O: 'List', ListNumbering: '/UpperAlpha' },
        },
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/ClassMap/AlphaList/ListNumbering' }
    },
  })

  // 18-002 Pair 1: Running page header & footer marked /Type /Pagination without /Subtype /Header or /Footer
  cases.push({
    id: '18-002-pagination-no-subtype',
    condition: '18-002',
    control: false,
    mechanism: 'Running header and footer on a two-page notice are marked /Artifact << /Type /Pagination >> without /Subtype /Header or /Footer',
    repair: 'content',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Running headers carry /Subtype /Header and running footers carry /Subtype /Footer inside /Type /Pagination artifacts.',
    whyFail: 'The Pagination artifacts for running headers and footers omit /Subtype /Header and /Subtype /Footer.',
    readerImpactPass: 'Assistive technology can distinguish page headers and footers and announce them on demand.',
    readerImpactFail: 'Assistive technology cannot tell whether the pagination artifact is a running header, footer, or other pagination element.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Bärnbach',
        title: 'Baugesuch Hauptstrasse 14',
        lang: 'de-CH',
        intro: ['Die Baupläne liegen während dreissig Tagen öffentlich auf.'],
      })
      base.nodes.p2 = { role: 'P', kids: ['@p2body'] }
      base.nodes.document.kids.push('p2')
      return {
        title: base.title,
        catalogLang: base.catalogLang,
        pages: [
          {
            blocks: [
              { id: 'hdr1', lines: ['Gemeinde Bärnbach - Baugesuch'], x: 48, y: 816, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: fail ? null : 'Header' },
              ...base.blocks,
              { id: 'ftr1', lines: ['Seite 1 von 2'], x: 48, y: 36, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: fail ? null : 'Footer' },
            ],
          },
          {
            blocks: [
              { id: 'hdr2', lines: ['Gemeinde Bärnbach - Baugesuch'], x: 48, y: 816, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: fail ? null : 'Header' },
              { id: 'p2body', lines: ['Einsprachen sind schriftlich und begründet an den Gemeinderat zu richten.'], x: 48, y: 740, size: 12, lead: 17, font: 'R', color: 'ink' },
              { id: 'ftr2', lines: ['Seite 2 von 2'], x: 48, y: 36, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: fail ? null : 'Footer' },
            ],
          },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.objects.contentObjs[0], path: 'Pages/Kids[0]/Contents/Artifact[0]/Subtype' }
    },
  })

  // 18-002 Pair 2: Running footer inside a Form XObject omits /Subtype /Footer
  cases.push({
    id: '18-002-xobject-footer-no-subtype',
    condition: '18-002',
    control: false,
    mechanism: 'Running footer painted inside a Form XObject is marked /Artifact << /Type /Pagination >> without /Subtype /Footer',
    repair: 'content',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Form XObject running footer carries /Type /Pagination /Subtype /Footer.',
    whyFail: 'The Form XObject running footer carries /Type /Pagination but omits /Subtype /Footer.',
    readerImpactPass: 'Processors inspecting Form XObjects identify the running footer accurately.',
    readerImpactFail: 'Processors inspecting Form XObjects see an unclassified pagination artifact instead of a footer.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Clairval',
        title: 'Enquête publique route du Lac',
        lang: 'fr-CH',
        intro: ['Le dossier peut être consulté au bureau technique pendant trente jours.'],
      })
      return {
        title: base.title,
        catalogLang: base.catalogLang,
        pages: [
          {
            blocks: base.blocks,
            xobjects: {
              FmFooter: {
                tagged: false,
                bbox: [48, 24, 547, 52],
                place: 'q\n/FmFooter Do\nQ',
                blocks: [
                  {
                    id: 'xftr',
                    lines: ['Commune de Clairval - Page 1'],
                    x: 48, y: 36, size: 9, lead: 12, font: 'R', color: 'muted',
                    artifact: 'Pagination',
                    artifactSubtype: fail ? null : 'Footer',
                  },
                ],
              },
            },
          },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.xobjects.FmFooter.object, path: 'Pages/Kids[0]/Resources/XObject/FmFooter/Artifact[0]/Subtype' }
    },
  })

  // 18-002 Inapplicable boundary: Single-page notice with no running header or footer
  cases.push({
    id: '18-002-inapplicable-no-hf',
    condition: '18-002',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document has only decorative Layout artifacts and no page header or footer artifacts, so 18-002 does not apply',
    repair: 'content',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document has no running page headers or footers.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Bärnbach',
        title: 'Kurzmitteilung Fundbüro',
        lang: 'de-CH',
        intro: ['Ein Schlüsselbund wurde beim Bahnhof gefunden und kann abgeholt werden.'],
      })
    },
    where(res) {
      return { object: res.objects.contentObjs[0], path: 'Pages/Kids[0]/Contents' }
    },
  })

  // Hard control for 18-002: Pagination Watermark + Layout divider alongside properly subtyped Header and Footer
  cases.push({
    id: 'control-18-watermark-and-typed-hf',
    condition: '18-002',
    control: true,
    expected: 'pass',
    mechanism: 'Page carries /Type /Pagination /Subtype /Watermark and /Type /Layout artifacts alongside properly subtyped Header and Footer artifacts',
    repair: 'content',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Header and Footer pagination artifacts carry their required subtypes, while the Watermark and Layout artifacts legally use their own types.',
    readerImpactPass: 'Assistive technology skips the decorative watermark and layout rules while recognizing the header and footer.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Bärnbach',
        title: 'Entwurf Parkplatzreglement',
        lang: 'de-CH',
        intro: ['Dieser Entwurf dient der öffentlichen Vernehmlassung.'],
      })
      return {
        title: base.title,
        catalogLang: base.catalogLang,
        pages: [
          {
            blocks: [
              { id: 'hdr', lines: ['Gemeinde Bärnbach - Entwurf'], x: 48, y: 816, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: 'Header' },
              { id: 'wm', lines: ['ENTWURF'], x: 220, y: 420, size: 36, lead: 40, font: 'B', color: 'wash', artifact: 'Pagination', artifactSubtype: 'Watermark' },
              ...base.blocks,
              { id: 'ftr', lines: ['Seite 1'], x: 48, y: 36, size: 9, lead: 12, font: 'R', color: 'muted', artifact: 'Pagination', artifactSubtype: 'Footer' },
            ],
          },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.objects.contentObjs[0], path: 'Pages/Kids[0]/Contents/Artifact[0]/Subtype' }
    },
  })

  return cases
}
