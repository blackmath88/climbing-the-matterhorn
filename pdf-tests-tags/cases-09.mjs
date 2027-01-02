import { composePDF, paintRect, paintRule } from './writer.mjs'

function noticeHeader(ctx, place, title) {
  return [
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRect(48, 786, 27, 4, 'accent'),
    'Q',
    'EMC',
    '/Span << /MCID 0 >> BDC',
    'q',
    ctx.paintText(place, 84, 783, { font: 'B', size: 11, color: 'accent' }),
    'Q',
    'EMC',
    '/Span << /MCID 1 >> BDC',
    'q',
    ctx.paintText(title, 48, 732, { font: 'B', size: 24 }),
    'Q',
    'EMC',
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRule(48, 709, 547),
    'Q',
    'EMC',
  ].join('\n')
}

export function cases09() {
  const list = []

  // =========================================================================
  // 09-004: Table-related structure element violates ISO 32000-1 Table 337
  // =========================================================================

  // Pair 1: TD placed directly inside Table without an enclosing TR
  for (const fail of [false, true]) {
    const id = fail ? '09-004-td-direct-in-table-fail' : '09-004-td-direct-in-table-pass'
    const res = composePDF({
      title: 'Gemeinde Silberbach | Gebührenordnung',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Silberbach', 'Parkgebühren am Dorfplatz') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Dauer', 56, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Tarif', 220, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('1 Stunde', 56, 642) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('CHF 1.50', 220, 642) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'tbl'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              tbl: { role: 'Table', kids: ['tr0', 'td0', 'td1'] },
              tr0: { role: 'TR', kids: ['th0', 'th1'] },
              th0: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 2 }] },
              th1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 3 }] },
              td0: { role: 'TD', kids: [{ mcid: 4 }] },
              td1: { role: 'TD', kids: [{ mcid: 5 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'tbl'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              tbl: { role: 'Table', kids: ['tr0', 'tr1'] },
              tr0: { role: 'TR', kids: ['th0', 'th1'] },
              th0: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 2 }] },
              th1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 3 }] },
              tr1: { role: 'TR', kids: ['td0', 'td1'] },
              td0: { role: 'TD', kids: [{ mcid: 4 }] },
              td1: { role: 'TD', kids: [{ mcid: 5 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-004-td-direct-in-table',
      mechanism: 'td-direct-child-of-table-without-tr',
      where: {
        object: res.nodePaths.td0.object,
        path: res.nodePaths.td0.path,
      },
      why: fail
        ? 'Two TD data cells are placed directly under Table without an enclosing TR row element.'
        : 'Both TD data cells are properly enclosed inside a TR row element under Table.',
      readerImpact: fail
        ? 'Screen readers cannot map the orphaned data cells to a row or associate them with column headers.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Custom tag /RowItem role-mapped to /TR placed directly under Document (outside Table)
  for (const fail of [false, true]) {
    const id = fail ? '09-004-rolemapped-tr-outside-table-fail' : '09-004-rolemapped-tr-outside-table-pass'
    const res = composePDF({
      title: 'Commune de Hautbois | Tarifs déchèterie',
      lang: 'fr-CH',
      roleMap: { RowItem: 'TR' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Hautbois', 'Tarifs des déchets encombrants') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Catégorie', 56, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Prix', 240, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('Bois traité', 56, 642) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('CHF 0.30 / kg', 240, 642) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'tbl', 'orphanRow'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              tbl: { role: 'Table', kids: ['tr0'] },
              tr0: { role: 'RowItem', kids: ['th0', 'th1'] },
              th0: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 2 }] },
              th1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 3 }] },
              orphanRow: { role: 'RowItem', kids: ['td0', 'td1'] },
              td0: { role: 'TD', kids: [{ mcid: 4 }] },
              td1: { role: 'TD', kids: [{ mcid: 5 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'tbl'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              tbl: { role: 'Table', kids: ['tr0', 'orphanRow'] },
              tr0: { role: 'RowItem', kids: ['th0', 'th1'] },
              th0: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 2 }] },
              th1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 3 }] },
              orphanRow: { role: 'RowItem', kids: ['td0', 'td1'] },
              td0: { role: 'TD', kids: [{ mcid: 4 }] },
              td1: { role: 'TD', kids: [{ mcid: 5 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-004-rolemapped-tr-outside-table',
      mechanism: 'role-mapped-tr-placed-outside-table',
      where: {
        object: res.nodePaths.orphanRow.object,
        path: res.nodePaths.orphanRow.path,
      },
      why: fail
        ? 'Element /RowItem (role-mapped to standard /TR) is placed directly under Document outside any Table or row-group container.'
        : 'Element /RowItem (role-mapped to /TR) is placed inside Table as a valid table row.',
      readerImpact: fail
        ? 'A table row outside a Table breaks row-and-column navigation for screen readers.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 09-004: Table with Caption, THead, TBody, TFoot, and a legal nested Table inside a TD
  {
    const res = composePDF({
      title: 'Borough of Rivermill | Hall Hire Fees',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Rivermill', 'Community hall hire rates') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Table 1: Seasonal room fees', 48, 676, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Room', 56, 650, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('Breakdown', 200, 650, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('Main Hall', 56, 624) + '\nQ\nEMC',
              '/Span << /MCID 6 >> BDC\nq\n' + ctx.paintText('Slot', 200, 624, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 7 >> BDC\nq\n' + ctx.paintText('Fee', 300, 624, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 8 >> BDC\nq\n' + ctx.paintText('Half day', 200, 602) + '\nQ\nEMC',
              '/Span << /MCID 9 >> BDC\nq\n' + ctx.paintText('CHF 120', 300, 602) + '\nQ\nEMC',
              '/Span << /MCID 10 >> BDC\nq\n' + ctx.paintText('Deposit', 56, 574) + '\nQ\nEMC',
              '/Span << /MCID 11 >> BDC\nq\n' + ctx.paintText('CHF 50 refundable', 200, 574) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'tbl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          tbl: { role: 'Table', kids: ['cap', 'thead', 'tbody', 'tfoot'] },
          cap: { role: 'Caption', kids: [{ mcid: 2 }] },
          thead: { role: 'THead', kids: ['trH'] },
          trH: { role: 'TR', kids: ['th1', 'th2'] },
          th1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 3 }] },
          th2: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 4 }] },
          tbody: { role: 'TBody', kids: ['trB'] },
          trB: { role: 'TR', kids: ['tdRoom', 'tdInner'] },
          tdRoom: { role: 'TD', kids: [{ mcid: 5 }] },
          tdInner: { role: 'TD', kids: ['innerTbl'] },
          innerTbl: { role: 'Table', kids: ['inTr0', 'inTr1'] },
          inTr0: { role: 'TR', kids: ['inTh0', 'inTh1'] },
          inTh0: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 6 }] },
          inTh1: { role: 'TH', attr: '<< /O /Table /Scope /Column >>', kids: [{ mcid: 7 }] },
          inTr1: { role: 'TR', kids: ['inTd0', 'inTd1'] },
          inTd0: { role: 'TD', kids: [{ mcid: 8 }] },
          inTd1: { role: 'TD', kids: [{ mcid: 9 }] },
          tfoot: { role: 'TFoot', kids: ['trF'] },
          trF: { role: 'TR', kids: ['tdF1', 'tdF2'] },
          tdF1: { role: 'TD', kids: [{ mcid: 10 }] },
          tdF2: { role: 'TD', kids: [{ mcid: 11 }] },
        },
      },
    })
    list.push({
      id: '09-004-ctrl-caption-groups-nested-table',
      condition: '09-004',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'table-with-caption-thead-tbody-tfoot-and-nested-table-in-td',
      where: {
        object: res.nodePaths.tbl.object,
        path: res.nodePaths.tbl.path,
      },
      why: 'The Table legally combines Caption, THead, TBody, TFoot, and a valid nested Table inside a TD cell per ISO 32000-1 Table 337.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 09-004: Document with no table elements
  {
    const res = composePDF({
      title: 'Gemeinde Kleefeld | Dorffest',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Kleefeld', 'Einladung zum Dorffest') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Das Fest beginnt am Samstag um 14 Uhr auf dem Schulplatz.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '09-004-inapplicable-no-tables',
      condition: '09-004',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'document-contains-no-table-elements',
      where: {
        object: res.nodePaths.doc.object,
        path: res.nodePaths.doc.path,
      },
      why: 'The structure tree contains no Table, TR, TH, TD, THead, TBody, or TFoot elements.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 09-005: List-related structure element violates ISO 32000-1 Table 336
  // =========================================================================

  // Pair 1: P placed directly inside L without an enclosing LI/LBody
  for (const fail of [false, true]) {
    const id = fail ? '09-005-p-direct-in-l-fail' : '09-005-p-direct-in-l-pass'
    const res = composePDF({
      title: 'Gemeinde Ahorntal | Checkliste Umzug',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Ahorntal', 'Unterlagen für die Anmeldung') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('1.', 48, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Heimatschein oder Niederlassungsausweis', 72, 668) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('2.', 48, 644, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('Kopie des Mietvertrags', 72, 644) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'list'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              list: { role: 'L', attr: '<< /O /List /ListNumbering /Decimal >>', kids: ['li1', 'p2'] },
              li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
              lbl1: { role: 'Lbl', kids: [{ mcid: 2 }] },
              lb1: { role: 'LBody', kids: [{ mcid: 3 }] },
              p2: { role: 'P', kids: [{ mcid: 4 }, { mcid: 5 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'list'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              list: { role: 'L', attr: '<< /O /List /ListNumbering /Decimal >>', kids: ['li1', 'li2'] },
              li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
              lbl1: { role: 'Lbl', kids: [{ mcid: 2 }] },
              lb1: { role: 'LBody', kids: [{ mcid: 3 }] },
              li2: { role: 'LI', kids: ['lbl2', 'lb2'] },
              lbl2: { role: 'Lbl', kids: [{ mcid: 4 }] },
              lb2: { role: 'LBody', kids: [{ mcid: 5 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-005',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-005-p-direct-in-l',
      mechanism: 'p-direct-child-of-list-without-li',
      where: {
        object: fail ? res.nodePaths.p2.object : res.nodePaths.li2.object,
        path: fail ? res.nodePaths.p2.path : res.nodePaths.li2.path,
      },
      why: fail
        ? 'A P element is placed directly as a child of L instead of inside an LI and LBody structure.'
        : 'Both items inside L are wrapped in LI elements with Lbl and LBody children.',
      readerImpact: fail
        ? 'Assistive technology miscounts the list items and may fail to announce the second entry as part of the list.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Custom tag /BulletItem role-mapped to /LI placed directly under Sect (outside L)
  for (const fail of [false, true]) {
    const id = fail ? '09-005-rolemapped-li-outside-l-fail' : '09-005-rolemapped-li-outside-l-pass'
    const res = composePDF({
      title: 'Commune de Charmille | Pièces à fournir',
      lang: 'fr-CH',
      roleMap: { BulletItem: 'LI' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Charmille', 'Carte journalière communale') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('-', 48, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Présenter une pièce d’identité valable au guichet.', 64, 668) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'sect'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              sect: { role: 'Sect', kids: ['item1'] },
              item1: { role: 'BulletItem', kids: ['lbl1', 'lb1'] },
              lbl1: { role: 'Lbl', kids: [{ mcid: 2 }] },
              lb1: { role: 'LBody', kids: [{ mcid: 3 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'sect'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              sect: { role: 'Sect', kids: ['list'] },
              list: { role: 'L', attr: '<< /O /List /ListNumbering /Disc >>', kids: ['item1'] },
              item1: { role: 'BulletItem', kids: ['lbl1', 'lb1'] },
              lbl1: { role: 'Lbl', kids: [{ mcid: 2 }] },
              lb1: { role: 'LBody', kids: [{ mcid: 3 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-005',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-005-rolemapped-li-outside-l',
      mechanism: 'role-mapped-li-placed-outside-list',
      where: {
        object: res.nodePaths.item1.object,
        path: res.nodePaths.item1.path,
      },
      why: fail
        ? 'Element /BulletItem (role-mapped to /LI) appears directly under Sect without an enclosing L container.'
        : 'Element /BulletItem (role-mapped to /LI) is properly nested inside an L list element.',
      readerImpact: fail
        ? 'Screen readers encounter an orphaned list item without list boundaries or item count.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 09-005: L with optional Caption and nested L inside LBody
  {
    const res = composePDF({
      title: 'Borough of Willowbrook | Waste Separation',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Willowbrook', 'Accepted kerbside materials') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Materials collected weekly', 48, 676, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('1.', 48, 650, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('Paper and board:', 72, 650) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('a)', 88, 628) + '\nQ\nEMC',
              '/Span << /MCID 6 >> BDC\nq\n' + ctx.paintText('Newspapers and magazines', 110, 628) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'outerL'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          outerL: { role: 'L', attr: '<< /O /List /ListNumbering /Decimal >>', kids: ['cap', 'li1'] },
          cap: { role: 'Caption', kids: [{ mcid: 2 }] },
          li1: { role: 'LI', kids: ['lbl1', 'lb1'] },
          lbl1: { role: 'Lbl', kids: [{ mcid: 3 }] },
          lb1: { role: 'LBody', kids: ['p1', 'innerL'] },
          p1: { role: 'P', kids: [{ mcid: 4 }] },
          innerL: { role: 'L', attr: '<< /O /List /ListNumbering /LowerAlpha >>', kids: ['subLi'] },
          subLi: { role: 'LI', kids: ['subLbl', 'subLb'] },
          subLbl: { role: 'Lbl', kids: [{ mcid: 5 }] },
          subLb: { role: 'LBody', kids: [{ mcid: 6 }] },
        },
      },
    })
    list.push({
      id: '09-005-ctrl-caption-and-nested-list',
      condition: '09-005',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'list-with-caption-and-nested-list-in-lbody',
      where: {
        object: res.nodePaths.outerL.object,
        path: res.nodePaths.outerL.path,
      },
      why: 'The outer L legally begins with an optional Caption and places a nested sub-list L inside LBody per ISO 32000-1 Table 336.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 09-006: TOC-related structure element violates ISO 32000-1 Table 333
  // =========================================================================

  // Pair 1: TOCI placed directly under Document (outside TOC)
  for (const fail of [false, true]) {
    const id = fail ? '09-006-toci-outside-toc-fail' : '09-006-toci-outside-toc-pass'
    const res = composePDF({
      title: 'Gemeinde Felsental | Jahresbericht Inhalt',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Felsental', 'Inhaltsübersicht') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('1. Finanzen', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('2. Bauwesen', 48, 644) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'toci1', 'toci2'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              toci1: { role: 'TOCI', kids: [{ mcid: 2 }] },
              toci2: { role: 'TOCI', kids: [{ mcid: 3 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'toc'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              toc: { role: 'TOC', kids: ['toci1', 'toci2'] },
              toci1: { role: 'TOCI', kids: [{ mcid: 2 }] },
              toci2: { role: 'TOCI', kids: [{ mcid: 3 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-006',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-006-toci-outside-toc',
      mechanism: 'toci-placed-outside-toc-parent',
      where: {
        object: res.nodePaths.toci1.object,
        path: res.nodePaths.toci1.path,
      },
      why: fail
        ? 'TOCI entries are placed directly under Document without an enclosing TOC container.'
        : 'Both TOCI entries are enclosed inside a TOC element.',
      readerImpact: fail
        ? 'Assistive technology does not recognise the orphaned TOCI entries as members of a table of contents.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Custom tag /TocPara role-mapped to /P placed directly inside TOC (instead of inside TOCI)
  for (const fail of [false, true]) {
    const id = fail ? '09-006-p-direct-in-toc-fail' : '09-006-p-direct-in-toc-pass'
    const res = composePDF({
      title: 'Commune de Valdor | Sommaire',
      lang: 'fr-CH',
      roleMap: { TocPara: 'P' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valdor', 'Sommaire du bulletin') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Vie associative', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Travaux routiers', 48, 644) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'toc'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              toc: { role: 'TOC', kids: ['toci1', 'p2'] },
              toci1: { role: 'TOCI', kids: [{ mcid: 2 }] },
              p2: { role: 'TocPara', kids: [{ mcid: 3 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'toc'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              toc: { role: 'TOC', kids: ['toci1', 'toci2'] },
              toci1: { role: 'TOCI', kids: [{ mcid: 2 }] },
              toci2: { role: 'TOCI', kids: ['p2'] },
              p2: { role: 'TocPara', kids: [{ mcid: 3 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-006',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-006-p-direct-in-toc',
      mechanism: 'role-mapped-p-direct-child-of-toc',
      where: {
        object: res.nodePaths.p2.object,
        path: res.nodePaths.p2.path,
      },
      why: fail
        ? 'Element /TocPara (role-mapped to /P) is a direct child of TOC rather than being enclosed in a TOCI element.'
        : 'Element /TocPara (role-mapped to /P) is properly nested inside a TOCI child of TOC.',
      readerImpact: fail
        ? 'The second contents entry is not structured as a TOCI item within the table of contents.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 09-006: TOC containing nested TOC inside TOCI plus Lbl and Reference
  {
    const res = composePDF({
      title: 'Borough of Larkspur | Annual Plan Index',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Larkspur', 'Contents of the annual plan') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('1.', 48, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Parks and footpaths', 70, 668) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('1.1', 68, 644) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('Tree planting', 96, 644) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'toc'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          toc: { role: 'TOC', kids: ['toci1'] },
          toci1: { role: 'TOCI', kids: ['lbl1', 'ref1', 'subToc'] },
          lbl1: { role: 'Lbl', kids: [{ mcid: 2 }] },
          ref1: { role: 'Reference', kids: [{ mcid: 3 }] },
          subToc: { role: 'TOC', kids: ['subToci'] },
          subToci: { role: 'TOCI', kids: ['lbl2', 'ref2'] },
          lbl2: { role: 'Lbl', kids: [{ mcid: 4 }] },
          ref2: { role: 'Reference', kids: [{ mcid: 5 }] },
        },
      },
    })
    list.push({
      id: '09-006-ctrl-nested-toc-in-toci',
      condition: '09-006',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'nested-toc-inside-toci-with-lbl-and-reference',
      where: {
        object: res.nodePaths.subToc.object,
        path: res.nodePaths.subToc.path,
      },
      why: 'ISO 32000-1 Table 333 explicitly permits TOCI to contain Lbl, Reference, and nested TOC sub-trees.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 09-007: Ruby-related structure element violates ISO 32000-1 Table 338
  // =========================================================================

  // Pair 1: Ruby containing only RT (missing required RB base text)
  for (const fail of [false, true]) {
    const id = fail ? '09-007-ruby-missing-rb-fail' : '09-007-ruby-missing-rb-pass'
    const res = composePDF({
      title: 'Gemeinde Klingenthal | Aussprachehinweis',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Klingenthal', 'Ortsnamen richtig aussprechen') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Der Weiler ', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Chur', 112, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('kuur', 114, 682, { size: 8, color: 'muted' }) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText(' liegt am Bergweg.', 142, 668) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, { mcid: 3 }, 'ruby', { mcid: 5 }] },
              ruby: { role: 'Ruby', kids: ['rt'] },
              rt: { role: 'RT', kids: [{ mcid: 4 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, 'ruby', { mcid: 5 }] },
              ruby: { role: 'Ruby', kids: ['rb', 'rt'] },
              rb: { role: 'RB', kids: [{ mcid: 3 }] },
              rt: { role: 'RT', kids: [{ mcid: 4 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-007',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-007-ruby-missing-rb',
      mechanism: 'ruby-contains-rt-without-rb',
      where: {
        object: res.nodePaths.ruby.object,
        path: res.nodePaths.ruby.path,
      },
      why: fail
        ? 'The Ruby element contains only an RT child and omits the required RB base-text element.'
        : 'The Ruby element contains the valid two-element sequence RB followed by RT.',
      readerImpact: fail
        ? 'Assistive technology cannot tell which base word the phonetic gloss belongs to.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Custom tag /GlossText role-mapped to /RT placed directly under P (outside Ruby)
  for (const fail of [false, true]) {
    const id = fail ? '09-007-rt-outside-ruby-fail' : '09-007-rt-outside-ruby-pass'
    const res = composePDF({
      title: 'Commune de Valclair | Prononciation',
      lang: 'fr-CH',
      roleMap: { GlossText: 'RT' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valclair', 'Guide de prononciation locale') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Hameau ', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Bex', 98, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('bé', 102, 682, { size: 8, color: 'muted' }) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, { mcid: 3 }, 'rt'] },
              rt: { role: 'GlossText', kids: [{ mcid: 4 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, 'ruby'] },
              ruby: { role: 'Ruby', kids: ['rb', 'rt'] },
              rb: { role: 'RB', kids: [{ mcid: 3 }] },
              rt: { role: 'GlossText', kids: [{ mcid: 4 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-007',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-007-rt-outside-ruby',
      mechanism: 'role-mapped-rt-placed-outside-ruby',
      where: {
        object: res.nodePaths.rt.object,
        path: res.nodePaths.rt.path,
      },
      why: fail
        ? 'Element /GlossText (role-mapped to /RT) is placed directly inside P instead of inside a Ruby assembly.'
        : 'Element /GlossText (role-mapped to /RT) is properly placed inside Ruby after RB.',
      readerImpact: fail
        ? 'An orphaned RT annotation outside Ruby has no base text pairing in the structure tree.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 09-007: Valid 4-element Ruby assembly (RB, RP, RT, RP)
  {
    const res = composePDF({
      title: 'Borough of Highmoor | Place Name Guide',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Highmoor', 'Pronunciation of local wards') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Ward ', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('Alnwick', 82, 668, { font: 'B' }) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('(', 130, 668) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText('an-ik', 135, 668, { size: 10, color: 'muted' }) + '\nQ\nEMC',
              '/Span << /MCID 6 >> BDC\nq\n' + ctx.paintText(')', 160, 668) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }, 'ruby'] },
          ruby: { role: 'Ruby', kids: ['rb', 'rp1', 'rt', 'rp2'] },
          rb: { role: 'RB', kids: [{ mcid: 3 }] },
          rp1: { role: 'RP', kids: [{ mcid: 4 }] },
          rt: { role: 'RT', kids: [{ mcid: 5 }] },
          rp2: { role: 'RP', kids: [{ mcid: 6 }] },
        },
      },
    })
    list.push({
      id: '09-007-ctrl-ruby-four-element-rp',
      condition: '09-007',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'valid-four-element-ruby-rb-rp-rt-rp',
      where: {
        object: res.nodePaths.ruby.object,
        path: res.nodePaths.ruby.path,
      },
      why: 'The Ruby assembly uses the valid ISO 32000-1 four-element subsequence RB, RP, RT, RP.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 09-008: Warichu-related structure element violates ISO 32000-1 Table 338
  // =========================================================================

  // Pair 1: Warichu missing closing WP (contains only WP and WT)
  for (const fail of [false, true]) {
    const id = fail ? '09-008-warichu-missing-wp-fail' : '09-008-warichu-missing-wp-pass'
    const res = composePDF({
      title: 'Gemeinde Neuhof | Randbemerkung',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Neuhof', 'Hinweis zur Gebührenbefreiung') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Vereine sind befreit ', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('(', 166, 668) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('gemäss Art. 4', 171, 668, { size: 9, color: 'muted' }) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText(')', 230, 668) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, 'war', { mcid: 5 }] },
              war: { role: 'Warichu', kids: ['wp1', 'wt'] },
              wp1: { role: 'WP', kids: [{ mcid: 3 }] },
              wt: { role: 'WT', kids: [{ mcid: 4 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, 'war'] },
              war: { role: 'Warichu', kids: ['wp1', 'wt', 'wp2'] },
              wp1: { role: 'WP', kids: [{ mcid: 3 }] },
              wt: { role: 'WT', kids: [{ mcid: 4 }] },
              wp2: { role: 'WP', kids: [{ mcid: 5 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-008',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-008-warichu-missing-wp',
      mechanism: 'warichu-missing-closing-wp',
      where: {
        object: res.nodePaths.war.object,
        path: res.nodePaths.war.path,
      },
      why: fail
        ? 'The Warichu element contains only WP and WT, omitting the closing WP element required by the WP-WT-WP grammar.'
        : 'The Warichu element contains the complete three-element sequence WP, WT, WP.',
      readerImpact: fail
        ? 'Processors expecting a balanced Warichu assembly cannot delimit the inline comment cleanly.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Custom tag /InlineComment role-mapped to /WT placed directly inside P (outside Warichu)
  for (const fail of [false, true]) {
    const id = fail ? '09-008-wt-outside-warichu-fail' : '09-008-wt-outside-warichu-pass'
    const res = composePDF({
      title: 'Commune de Bellerive | Note incidente',
      lang: 'fr-CH',
      roleMap: { InlineComment: 'WT' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Bellerive', 'Accès au sentier du lac') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC\nq\n' + ctx.paintText('Ouvert dès juin ', 48, 668) + '\nQ\nEMC',
              '/Span << /MCID 3 >> BDC\nq\n' + ctx.paintText('(', 138, 668) + '\nQ\nEMC',
              '/Span << /MCID 4 >> BDC\nq\n' + ctx.paintText('sauf crue', 143, 668, { size: 9, color: 'muted' }) + '\nQ\nEMC',
              '/Span << /MCID 5 >> BDC\nq\n' + ctx.paintText(')', 185, 668) + '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, { mcid: 3 }, 'wt', { mcid: 5 }] },
              wt: { role: 'InlineComment', kids: [{ mcid: 4 }] },
            }
          : {
              doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
              mast: { role: 'P', kids: [{ mcid: 0 }] },
              h1: { role: 'H1', kids: [{ mcid: 1 }] },
              p1: { role: 'P', kids: [{ mcid: 2 }, 'war'] },
              war: { role: 'Warichu', kids: ['wp1', 'wt', 'wp2'] },
              wp1: { role: 'WP', kids: [{ mcid: 3 }] },
              wt: { role: 'InlineComment', kids: [{ mcid: 4 }] },
              wp2: { role: 'WP', kids: [{ mcid: 5 }] },
            },
      },
    })
    list.push({
      id,
      condition: '09-008',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '09-008-wt-outside-warichu',
      mechanism: 'role-mapped-wt-placed-outside-warichu',
      where: {
        object: res.nodePaths.wt.object,
        path: res.nodePaths.wt.path,
      },
      why: fail
        ? 'Element /InlineComment (role-mapped to /WT) appears directly inside P without an enclosing Warichu parent.'
        : 'Element /InlineComment (role-mapped to /WT) is enclosed inside Warichu between opening and closing WP elements.',
      readerImpact: fail
        ? 'An orphaned WT element outside Warichu violates inline-comment nesting and confuses structure consumers.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 09-008: Document with no Warichu elements
  {
    const res = composePDF({
      title: 'Gemeinde Bergwies | Spielplatz',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Bergwies', 'Erneuerung des Spielplatzes') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Die neue Schaukel wird ab Donnerstag freigegeben.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '09-008-inapplicable-no-warichu',
      condition: '09-008',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'document-contains-no-warichu-elements',
      where: {
        object: res.nodePaths.doc.object,
        path: res.nodePaths.doc.path,
      },
      why: 'The structure tree contains no Warichu, WT, or WP elements.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  return list
}
