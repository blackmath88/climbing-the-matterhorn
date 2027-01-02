import { composePDF, paintRect, paintRule, ref } from './writer.mjs'

function masthead(ctx, place, title, mcidStart = 0) {
  const lines = [
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRect(48, 786, 27, 4, 'accent'),
    'Q',
    'EMC',
    `/Span << /MCID ${mcidStart} >> BDC`,
    'q',
    ctx.paintText(place, 84, 783, { font: 'B', size: 11, color: 'accent' }),
    'Q',
    'EMC',
    `/Span << /MCID ${mcidStart + 1} >> BDC`,
    'q',
    ctx.paintText(title, 48, 732, { font: 'B', size: 24 }),
    'Q',
    'EMC',
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRule(48, 709, 547),
    'Q',
    'EMC',
  ]
  return lines.join('\n')
}

export function cases01Part1() {
  const list = []

  // =========================================================================
  // 01-003: Content marked as Artifact is present inside tagged content
  // =========================================================================

  // Pair 1: Direct nested /Artifact BDC inside /Span << /MCID >> BDC
  for (const fail of [false, true]) {
    const id = fail ? '01-003-nested-bdc-fail' : '01-003-nested-bdc-pass'
    const res = composePDF({
      title: 'Gemeinde Birkenthal | Winterdienst',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Gemeinde Birkenthal', 'Winterdienst auf Nebenstrassen', 0)
            const bodyPass = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Der Werkhof räumt Nebenstrassen ab 6 Uhr.', 48, 668),
              'Q',
              'EMC',
              '/Artifact << /Type /Layout >> BDC',
              'q',
              paintRule(48, 650, 320),
              'Q',
              'EMC',
              '/Span << /MCID 3 >> BDC',
              'q',
              ctx.paintText('Bitte parken Sie Fahrzeuge über Nacht nicht am Strassenrand.', 48, 632),
              'Q',
              'EMC',
            ].join('\n')
            const bodyFail = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Der Werkhof räumt Nebenstrassen ab 6 Uhr.', 48, 668),
              '/Artifact << /Type /Layout >> BDC',
              paintRule(48, 650, 320),
              'EMC',
              ctx.paintText('Bitte parken Sie Fahrzeuge über Nacht nicht am Strassenrand.', 48, 632),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + (fail ? bodyFail : bodyPass) + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: fail ? [{ mcid: 2 }] : [{ mcid: 2 }, { mcid: 3 }] },
        },
      },
    })
    list.push({
      id,
      condition: '01-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-003-nested-bdc',
      mechanism: 'direct-nested-artifact-bdc-inside-mcid',
      where: {
        object: res.ctx.contentObjs[0],
        path: fail
          ? 'Page[1]/Contents[0]/MCID[2]/Artifact[0]'
          : 'Page[1]/Contents[0]/Artifact[2]',
      },
      why: fail
        ? 'An Artifact marked-content sequence drawing a divider rule is nested directly inside an open MCID 2 tagged sequence.'
        : 'The tagged paragraph closes before the decorative divider rule Artifact opens and resumes in MCID 3 afterwards.',
      readerImpact: fail
        ? 'Assistive technology receives conflicting signals about whether the nested divider belongs to real content or should be skipped.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Form XObject containing /Artifact BMC invoked via Do inside tagged BDC on page 2
  for (const fail of [false, true]) {
    const id = fail ? '01-003-form-xobject-fail' : '01-003-form-xobject-pass'
    let xobjNum = null
    const res = composePDF({
      title: 'Commune de Clairval | Collecte du verre',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Commune de Clairval', 'Collecte du verre et du papier', 0)
            const p1 = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Les bennes du secteur nord ouvrent chaque matin à 7 heures.', 48, 668),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + p1 + '\n'
          },
        },
        {
          xobjects: {
            StampBorder: ctx => {
              const stream = [
                '/Artifact BMC',
                'q',
                paintRule(48, 700, 360, 700, 'accent', 1.2),
                'Q',
                'EMC',
                '',
              ].join('\n')
              const obj = ctx.pdf.addStream(
                '/Type /XObject /Subtype /Form /BBox [40 690 370 710] /Resources << >>',
                stream,
              )
              xobjNum = obj
              return { obj }
            },
          },
          buildContent: ctx => {
            if (fail) {
              return [
                '/Span << /MCID 0 >> BDC',
                'q',
                ctx.paintText('Dépôt autorisé du lundi au samedi jusqu’à 20 heures.', 48, 724),
                '/StampBorder Do',
                'Q',
                'EMC',
                '',
              ].join('\n')
            }
            return [
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText('Dépôt autorisé du lundi au samedi jusqu’à 20 heures.', 48, 724),
              'Q',
              'EMC',
              '/StampBorder Do',
              '',
            ].join('\n')
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'p2'] },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: { role: 'P', page: 1, kids: [{ mcid: 0, page: 1 }] },
        },
      },
    })
    list.push({
      id,
      condition: '01-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-003-form-xobject',
      mechanism: 'artifact-inside-form-xobject-invoked-within-mcid',
      where: {
        object: fail ? xobjNum : res.ctx.contentObjs[1],
        path: fail
          ? 'Page[2]/Contents[0]/MCID[0]/Do(/StampBorder)/Artifact[0]'
          : 'Page[2]/Contents[0]/Do(/StampBorder)',
      },
      why: fail
        ? 'Page 2 invokes Form XObject /StampBorder inside open MCID 0, and that Form XObject wraps its decorative stroke in an Artifact sequence.'
        : 'Page 2 closes MCID 0 before invoking Form XObject /StampBorder, so the Artifact sequence inside the XObject is outside tagged content.',
      readerImpact: fail
        ? 'A PDF processor expanding the Form XObject encounters an Artifact nested inside a tagged paragraph.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 01-003: Interleaved sibling Artifact + nested non-Artifact BDC (/Span << /Lang >>) inside tagged BDC
  {
    const res = composePDF({
      title: 'Borough of Alderford | Footpath Closure',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Borough of Alderford', 'Temporary footpath diversion', 0)
            const body = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('The riverside path closes on Monday; see ', 48, 668),
              '/Span << /Lang (fr-CH) >> BDC',
              ctx.paintText('avis officiel', 278, 668, { font: 'B' }),
              'EMC',
              'Q',
              'EMC',
              '/Artifact << /Type /Pagination /Subtype /Footer >> BDC',
              'q',
              paintRule(48, 646, 360),
              'Q',
              'EMC',
              '/Span << /MCID 3 >> BDC',
              'q',
              ctx.paintText('Step-free access remains open via Mill Lane.', 48, 626),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + body + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }, { mcid: 3 }] },
        },
      },
    })
    list.push({
      id: '01-003-ctrl-nested-non-artifact-and-sibling',
      condition: '01-003',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'nested-lang-span-without-mcid-and-interleaved-sibling-artifact',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]/MCID[2]/Span[0]',
      },
      why: 'The nested BDC inside MCID 2 is a non-Artifact /Span carrying /Lang, and the Pagination Artifact sits as a sibling between MCID 2 and MCID 3.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 01-003: Document with zero Artifact sequences
  {
    const res = composePDF({
      title: 'Gemeinde Kieselbach | Brunnenprüfung',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            [
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText('Gemeinde Kieselbach', 48, 780, { font: 'B', size: 11, color: 'accent' }),
              'Q',
              'EMC',
              '/Span << /MCID 1 >> BDC',
              'q',
              ctx.paintText('Jährliche Prüfung der Dorfbrunnen', 48, 736, { font: 'B', size: 22 }),
              'Q',
              'EMC',
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Alle drei Dorfbrunnen führen einwandfreies Trinkwasser.', 48, 690),
              'Q',
              'EMC',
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
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '01-003-inapplicable-no-artifacts',
      condition: '01-003',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'document-contains-no-artifact-sequences',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]',
      },
      why: 'Every painted sequence on the page is tagged real content and no Artifact sequence exists anywhere in the document.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 01-004: Tagged content is present inside content marked as Artifact
  // =========================================================================

  // Pair 1: Direct nested /Span << /MCID >> BDC inside /Artifact BDC
  for (const fail of [false, true]) {
    const id = fail ? '01-004-direct-mcid-fail' : '01-004-direct-mcid-pass'
    const res = composePDF({
      title: 'Gemeinde Talwiese | Öffnungszeiten Schalter',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Gemeinde Talwiese', 'Öffnungszeiten am Schalter', 0)
            const bodyPass = [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              paintRect(48, 610, 499, 68, 'wash'),
              'Q',
              'EMC',
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Die Gemeindekanzlei ist donnerstags bis 18 Uhr geöffnet.', 64, 646),
              'Q',
              'EMC',
            ].join('\n')
            const bodyFail = [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              paintRect(48, 610, 499, 68, 'wash'),
              '/Span << /MCID 2 >> BDC',
              ctx.paintText('Die Gemeindekanzlei ist donnerstags bis 18 Uhr geöffnet.', 64, 646),
              'EMC',
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + (fail ? bodyFail : bodyPass) + '\n'
          },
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
      id,
      condition: '01-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-004-direct-mcid',
      mechanism: 'direct-mcid-bdc-inside-artifact-bdc',
      where: {
        object: res.ctx.contentObjs[0],
        path: fail
          ? 'Page[1]/Contents[0]/Artifact[2]/MCID[2]'
          : 'Page[1]/Contents[0]/MCID[2]',
      },
      why: fail
        ? 'The tagged paragraph sequence MCID 2 is opened inside an enclosing Layout Artifact sequence for the shaded callout box.'
        : 'The shaded callout box Artifact closes before the tagged paragraph sequence MCID 2 opens.',
      readerImpact: fail
        ? 'Assistive technology that skips Artifact containers may drop the tagged opening-hours sentence inside it.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Form XObject containing tagged /Span << /MCID >> (linked via MCR /Stm + /StructParents) invoked inside /Artifact BDC on page 2
  for (const fail of [false, true]) {
    const id = fail ? '01-004-xobject-in-artifact-fail' : '01-004-xobject-in-artifact-pass'
    let xobjNum = null
    let xobjPlaceholder = null
    const stmParentKey = 2
    const res = composePDF({
      title: 'Commune de Rochebleue | Marché hebdomadaire',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Commune de Rochebleue', 'Marché du jeudi matin', 0)
            const p1 = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Les stands s’installent sur la place de la Fontaine dès 7 heures.', 48, 668),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + p1 + '\n'
          },
        },
        {
          xobjects: {
            NoticeBox: ctx => {
              xobjPlaceholder = ctx.pdf.reserve()
              xobjNum = xobjPlaceholder
              ctx.custom.noticeBoxText = ctx.paintText(
                'Stationnement interdit sur la place dès 6 heures.',
                64,
                720,
              )
              return { obj: xobjPlaceholder }
            },
          },
          buildContent: ctx => {
            if (fail) {
              return [
                '/Artifact << /Type /Layout >> BDC',
                'q',
                paintRect(48, 696, 460, 48, 'wash'),
                '/NoticeBox Do',
                'Q',
                'EMC',
                '',
              ].join('\n')
            }
            return [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              paintRect(48, 696, 460, 48, 'wash'),
              'Q',
              'EMC',
              '/NoticeBox Do',
              '',
            ].join('\n')
          },
        },
      ],
      afterFonts: (ctx, fontEntries) => {
        const xStream = [
          '/Span << /MCID 0 >> BDC',
          'q',
          ctx.custom.noticeBoxText,
          'Q',
          'EMC',
          '',
        ].join('\n')
        ctx.pdf.stream(
          xobjPlaceholder,
          `/Type /XObject /Subtype /Form /BBox [40 690 520 750] /StructParents ${stmParentKey} /Resources << /Font << ${fontEntries.join(' ')} >> >>`,
          xStream,
        )
      },
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'p2'] },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: {
            role: 'P',
            page: 1,
            kids: [{ mcid: 0, page: 1, stmObj: () => xobjPlaceholder, stmParentKey }],
          },
        },
      },
    })
    list.push({
      id,
      condition: '01-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-004-xobject-in-artifact',
      mechanism: 'tagged-mcid-inside-form-xobject-invoked-within-artifact',
      where: {
        object: fail ? xobjNum : res.ctx.contentObjs[1],
        path: fail
          ? 'Page[2]/Contents[0]/Artifact[0]/Do(/NoticeBox)/MCID[0]'
          : 'Page[2]/Contents[0]/Do(/NoticeBox)/MCID[0]',
      },
      why: fail
        ? 'Page 2 invokes Form XObject /NoticeBox inside an open Layout Artifact, and that XObject contains tagged MCID 0.'
        : 'Page 2 closes the background Layout Artifact before invoking Form XObject /NoticeBox containing tagged MCID 0.',
      readerImpact: fail
        ? 'Processors that ignore content inside an Artifact skip the Form XObject and miss the parking restriction notice.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 01-004: Non-structural BMC/BDC without MCID nested inside an Artifact
  {
    const res = composePDF({
      title: 'Borough of Fernhollow | Library Hours',
      lang: 'en-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Borough of Fernhollow', 'Summer library schedule', 0)
            const body = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('The reading room opens Tuesday to Saturday from 9:00 to 17:00.', 48, 668),
              'Q',
              'EMC',
              '/Artifact << /Type /Pagination /Subtype /Footer >> BDC',
              'q',
              '/ReversedChars BMC',
              ctx.paintText('Page 1', 48, 60, { size: 10, color: 'muted' }),
              'EMC',
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + body + '\n'
          },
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
      id: '01-004-ctrl-bmc-without-mcid-in-artifact',
      condition: '01-004',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'non-structural-bmc-without-mcid-inside-artifact',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]/Artifact[2]/ReversedChars[0]',
      },
      why: 'The nested /ReversedChars BMC inside the Footer Artifact carries no MCID and is not linked to the structure tree, so it is not tagged content.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 01-004: Untagged PDF (no structure tree, /Marked false)
  {
    const res = composePDF({
      title: 'Gemeinde Moosbach | Aushang Entwurf',
      lang: 'de-CH',
      untagged: true,
      pdfua: false,
      markInfo: { marked: false },
      pages: [
        {
          buildContent: ctx =>
            [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              paintRect(48, 720, 499, 60, 'wash'),
              ctx.paintText('Entwurf ohne Strukturbaum.', 64, 744),
              'Q',
              'EMC',
              '',
            ].join('\n'),
        },
      ],
    })
    list.push({
      id: '01-004-inapplicable-untagged-document',
      condition: '01-004',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'untagged-pdf-without-structure-tree',
      where: {
        object: res.ctx.catalog,
        path: 'Catalog/MarkInfo/Marked',
      },
      why: 'The document has no structure tree and /Marked false, so no tagged content exists to be nested inside an Artifact.',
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
  // 01-005: Content is neither marked as Artifact nor tagged as real content
  // =========================================================================

  // Pair 1: Unmarked text-showing operator at top level of page content stream
  for (const fail of [false, true]) {
    const id = fail ? '01-005-unmarked-text-fail' : '01-005-unmarked-text-pass'
    const res = composePDF({
      title: 'Gemeinde Oberweid | Grüngutabfuhr',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Gemeinde Oberweid', 'Grüngutabfuhr im April', 0)
            const p1 = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Die erste Abfuhr findet am Mittwoch, 8. April statt.', 48, 668),
              'Q',
              'EMC',
            ].join('\n')
            const p2 = fail
              ? ['q', ctx.paintText('Äste bitte auf höchstens 1,5 Meter kürzen.', 48, 642), 'Q'].join('\n')
              : [
                  '/Span << /MCID 3 >> BDC',
                  'q',
                  ctx.paintText('Äste bitte auf höchstens 1,5 Meter kürzen.', 48, 642),
                  'Q',
                  'EMC',
                ].join('\n')
            return head + '\n' + p1 + '\n' + p2 + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: fail ? ['mast', 'h1', 'p1'] : ['mast', 'h1', 'p1', 'p2'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          ...(fail ? {} : { p2: { role: 'P', kids: [{ mcid: 3 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '01-005',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-005-unmarked-text',
      mechanism: 'unmarked-top-level-text-operator',
      where: {
        object: res.ctx.contentObjs[0],
        path: fail ? 'Page[1]/Contents[0]/Unmarked[0]' : 'Page[1]/Contents[0]/MCID[3]',
      },
      why: fail
        ? 'The second instruction line is painted with Tj outside any Artifact or tagged marked-content sequence.'
        : 'The second instruction line is enclosed in MCID 3 and linked to a P element in the structure tree.',
      readerImpact: fail
        ? 'Screen readers following the structure tree omit the branch-length instruction completely.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Unmarked vector path inside a Form XObject invoked outside BDC on page 2
  for (const fail of [false, true]) {
    const id = fail ? '01-005-unmarked-xobject-path-fail' : '01-005-unmarked-xobject-path-pass'
    let xobjNum = null
    const res = composePDF({
      title: 'Commune de Montvert | Eau potable',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx => {
            const head = masthead(ctx, 'Commune de Montvert', 'Contrôle du réseau d’eau', 0)
            const p1 = [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Une brève coupure aura lieu mardi entre 9 heures et 11 heures.', 48, 668),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + p1 + '\n'
          },
        },
        {
          xobjects: {
            BarGraphic: ctx => {
              const stream = fail
                ? ['q', paintRect(48, 680, 220, 6, 'accent'), 'Q', ''].join('\n')
                : [
                    '/Artifact << /Type /Layout >> BDC',
                    'q',
                    paintRect(48, 680, 220, 6, 'accent'),
                    'Q',
                    'EMC',
                    '',
                  ].join('\n')
              const obj = ctx.pdf.addStream(
                '/Type /XObject /Subtype /Form /BBox [40 675 280 692] /Resources << >>',
                stream,
              )
              xobjNum = obj
              return { obj }
            },
          },
          buildContent: ctx =>
            [
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText('Après remise en pression, laissez couler l’eau une minute.', 48, 720),
              'Q',
              'EMC',
              '/BarGraphic Do',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'p2'] },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: { role: 'P', page: 1, kids: [{ mcid: 0, page: 1 }] },
        },
      },
    })
    list.push({
      id,
      condition: '01-005',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-005-unmarked-xobject-path',
      mechanism: 'unmarked-path-inside-invoked-form-xobject',
      where: {
        object: xobjNum,
        path: fail
          ? 'Page[2]/Resources/XObject/BarGraphic/Unmarked[0]'
          : 'Page[2]/Resources/XObject/BarGraphic/Artifact[0]',
      },
      why: fail
        ? 'Form XObject /BarGraphic is invoked outside any marked-content sequence on page 2 and paints a rectangle without Artifact or tag marking.'
        : 'Form XObject /BarGraphic wraps its decorative rectangle inside a Layout Artifact sequence.',
      readerImpact: fail
        ? 'Automated processors cannot tell whether the unmarked graphic inside the XObject is decorative or missing from the tag tree.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 01-005: Non-painting graphics-state & endpath (n) ops outside BDC + unused Form XObject with unmarked path
  {
    let unusedXobj = null
    const res = composePDF({
      title: 'Borough of Wrenford | Park Bench Renewal',
      lang: 'en-CH',
      pages: [
        {
          xobjects: {
            UnusedDraft: ctx => {
              // Unmarked path inside an XObject that is NEVER invoked by Do
              const obj = ctx.pdf.addStream(
                '/Type /XObject /Subtype /Form /BBox [0 0 50 50] /Resources << >>',
                'q\n0 0 50 50 re f\nQ\n',
              )
              unusedXobj = obj
              return { obj }
            },
          },
          buildContent: ctx => {
            const head = masthead(ctx, 'Borough of Wrenford', 'Park bench renewal programme', 0)
            const body = [
              'q',
              '1 0 0 1 0 0 cm',
              '48 650 m 200 650 l n',
              'Q',
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Six timber benches along Oak Walk will be replaced next week.', 48, 668),
              'Q',
              'EMC',
            ].join('\n')
            return head + '\n' + body + '\n'
          },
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
      id: '01-005-ctrl-nonpainting-and-unused-xobject',
      condition: '01-005',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'nonpainting-operators-outside-bdc-and-uninvoked-xobject',
      where: {
        object: res.ctx.contentObjs[0],
        path: `Page[1]/Contents[0]/NonPaintingOps (unused XObject ${unusedXobj} 0 R)`,
      },
      why: 'Only non-painting graphics-state and endpath (n) operators appear outside marked content, and the unmarked Form XObject in Resources is never invoked.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 01-005: Page with an empty content stream (no content objects at all)
  {
    const res = composePDF({
      title: 'Gemeinde Steinau | Leere Einlage',
      lang: 'de-CH',
      pages: [
        {
          buildContent: () => '',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: [] },
        },
      },
    })
    list.push({
      id: '01-005-inapplicable-empty-content',
      condition: '01-005',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'empty-page-content-stream',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]',
      },
      why: 'The page content stream contains no painting operators at all, so there is no content object to be tagged or marked as Artifact.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  return list
}

export function cases01Part2() {
  const list = []

  // =========================================================================
  // 01-007: Suspects entry has a value of true
  // (Only one semantic mechanism exists in PDF: /MarkInfo /Suspects true.
  //  We vary the PDF representation context: direct vs indirect /MarkInfo.)
  // =========================================================================

  // Pair 1: Direct /MarkInfo << /Marked true /Suspects true >> in Catalog
  for (const fail of [false, true]) {
    const id = fail ? '01-007-direct-markinfo-fail' : '01-007-direct-markinfo-pass'
    const res = composePDF({
      title: 'Gemeinde Lindenhof | Strassenbeleuchtung',
      lang: 'de-CH',
      markInfo: { marked: true, suspects: fail, indirect: false },
      pages: [
        {
          buildContent: ctx =>
            masthead(ctx, 'Gemeinde Lindenhof', 'Wartung der Strassenbeleuchtung', 0) +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Am Freitagabend werden die Leuchten am Kirchweg geprüft.', 48, 668),
              'Q',
              'EMC',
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
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '01-007',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-007-direct-markinfo',
      mechanism: 'direct-markinfo-suspects-true-in-catalog',
      where: {
        object: res.ctx.catalog,
        path: 'Catalog/MarkInfo/Suspects',
      },
      why: fail
        ? 'The inline MarkInfo dictionary in the Catalog sets /Suspects true, flagging the document tagging as unreliable.'
        : 'The inline MarkInfo dictionary in the Catalog sets /Suspects false.',
      readerImpact: fail
        ? 'Assistive technology or validators treat the tag tree as suspect and may refuse to rely on its structure.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'metadata',
      bytes: res.bytes,
    })
  }

  // Pair 2: Indirect /MarkInfo N 0 R pointing to << /Marked true /Suspects true >>
  for (const fail of [false, true]) {
    const id = fail ? '01-007-indirect-markinfo-fail' : '01-007-indirect-markinfo-pass'
    const res = composePDF({
      title: 'Commune de Valserre | Salle communale',
      lang: 'fr-CH',
      markInfo: { marked: true, suspects: fail, indirect: true },
      pages: [
        {
          buildContent: ctx =>
            masthead(ctx, 'Commune de Valserre', 'Réservation de la salle communale', 0) +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Les demandes pour l’automne sont reçues jusqu’au 30 juin.', 48, 668),
              'Q',
              'EMC',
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
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '01-007',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '01-007-indirect-markinfo',
      mechanism: 'indirect-markinfo-object-with-suspects-true',
      where: {
        object: res.ctx.custom.markInfoObj,
        path: 'Catalog/MarkInfo(indirect)/Suspects',
      },
      why: fail
        ? 'The Catalog references an indirect MarkInfo dictionary object whose /Suspects entry is true.'
        : 'The Catalog references an indirect MarkInfo dictionary object whose /Suspects entry is false.',
      readerImpact: fail
        ? 'Consumers dereferencing MarkInfo see /Suspects true and cannot trust the document’s structure.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'metadata',
      bytes: res.bytes,
    })
  }

  // Hard control for 01-007: Real /MarkInfo has /Suspects false, plus an unreferenced PDF object containing /Suspects true
  {
    let decoyObj = null
    const res = composePDF({
      title: 'Borough of Greymoor | Recycling Depot',
      lang: 'en-CH',
      markInfo: { marked: true, suspects: false, userProperties: false, indirect: true },
      pages: [
        {
          buildContent: ctx =>
            masthead(ctx, 'Borough of Greymoor', 'Saturday recycling hours', 0) +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('The depot accepts cardboard and metal from 8:00 to 13:00.', 48, 668),
              'Q',
              'EMC',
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
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
      afterAll: ctx => {
        decoyObj = ctx.pdf.add('<< /Marked true /Suspects true >>')
      },
    })
    list.push({
      id: '01-007-ctrl-suspects-false-with-unused-decoy',
      condition: '01-007',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'suspects-false-in-markinfo-plus-unreferenced-decoy-object',
      where: {
        object: res.ctx.custom.markInfoObj,
        path: `Catalog/MarkInfo(indirect)/Suspects (unused decoy ${decoyObj} 0 R)`,
      },
      why: 'The Catalog’s actual indirect MarkInfo sets /Suspects false, while an unreferenced object elsewhere in the file contains /Suspects true.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'metadata',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 01-007: Untagged PDF with no /MarkInfo dictionary at all
  {
    const res = composePDF({
      title: 'Gemeinde Schilfsee | Kurznotiz',
      lang: 'de-CH',
      untagged: true,
      pdfua: false,
      markInfo: null,
      pages: [
        {
          buildContent: ctx =>
            ['q', ctx.paintText('Kurznotiz ohne MarkInfo-Wörterbuch.', 48, 720), 'Q', ''].join('\n'),
        },
      ],
    })
    list.push({
      id: '01-007-inapplicable-no-markinfo',
      condition: '01-007',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'catalog-has-no-markinfo-dictionary',
      where: {
        object: res.ctx.catalog,
        path: 'Catalog',
      },
      why: 'The Catalog contains no MarkInfo dictionary and therefore no Suspects entry to evaluate.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'metadata',
      bytes: res.bytes,
    })
  }

  return list
}
