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

export function cases02() {
  const list = []

  // =========================================================================
  // 02-001: Non-standard tag's mapping does not terminate with a standard type
  // =========================================================================

  // Pair 1: Multi-hop dead end (/Callout -> /BoxNote, /BoxNote unmapped)
  for (const fail of [false, true]) {
    const id = fail ? '02-001-dead-end-chain-fail' : '02-001-dead-end-chain-pass'
    const res = composePDF({
      title: 'Gemeinde Dornfeld | Trinkwasseranalyse',
      lang: 'de-CH',
      roleMap: fail ? { Callout: 'BoxNote' } : { Callout: 'BoxNote', BoxNote: 'P' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Dornfeld', 'Ergebnisse der Wasserprüfung') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Die Wasserhärte liegt im Bereich von 16 französischen Graden.', 48, 668),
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
          p1: { role: 'Callout', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '02-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-001-dead-end-chain',
      mechanism: 'two-hop-rolemap-dead-end',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap/Callout',
      },
      why: fail
        ? 'Custom structure type /Callout maps to /BoxNote, which has no further RoleMap entry and is not a standard ISO 32000-1 type.'
        : 'Custom structure type /Callout maps through /BoxNote to the standard structure type /P.',
      readerImpact: fail
        ? 'Assistive technology encounters an unknown role /BoxNote and cannot determine how to present the paragraph.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: /H7 (above H6, non-standard in ISO 32000-1) unmapped in an indirect RoleMap
  for (const fail of [false, true]) {
    const id = fail ? '02-001-h7-indirect-rolemap-fail' : '02-001-h7-indirect-rolemap-pass'
    const res = composePDF({
      title: 'Commune de Sables-Clairs | Règlement portuaire',
      lang: 'fr-CH',
      roleMap: {
        entries: fail ? { NoticeLead: 'P' } : { NoticeLead: 'P', H7: 'H6' },
        indirect: true,
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Sables-Clairs', 'Amarrage au petit port') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Section A', 48, 668, { font: 'B', size: 15 }),
              'Q',
              'EMC',
              '/Span << /MCID 3 >> BDC',
              'q',
              ctx.paintText('Sous-section 1', 48, 644, { font: 'B', size: 14 }),
              'Q',
              'EMC',
              '/Span << /MCID 4 >> BDC',
              'q',
              ctx.paintText('Point 1.1', 48, 622, { font: 'B', size: 13 }),
              'Q',
              'EMC',
              '/Span << /MCID 5 >> BDC',
              'q',
              ctx.paintText('Alinéa a', 48, 602, { font: 'B', size: 12 }),
              'Q',
              'EMC',
              '/Span << /MCID 6 >> BDC',
              'q',
              ctx.paintText('Détail i', 48, 582, { font: 'B', size: 12 }),
              'Q',
              'EMC',
              '/Span << /MCID 7 >> BDC',
              'q',
              ctx.paintText('Note complémentaire', 48, 562, { font: 'B', size: 11 }),
              'Q',
              'EMC',
              '/Span << /MCID 8 >> BDC',
              'q',
              ctx.paintText('Les anneaux sont attribués chaque printemps par la capitainerie.', 48, 540),
              'Q',
              'EMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'p1'] },
          mast: { role: 'NoticeLead', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          h2: { role: 'H2', kids: [{ mcid: 2 }] },
          h3: { role: 'H3', kids: [{ mcid: 3 }] },
          h4: { role: 'H4', kids: [{ mcid: 4 }] },
          h5: { role: 'H5', kids: [{ mcid: 5 }] },
          h6: { role: 'H6', kids: [{ mcid: 6 }] },
          h7: { role: 'H7', kids: [{ mcid: 7 }] },
          p1: { role: 'P', kids: [{ mcid: 8 }] },
        },
      },
    })
    list.push({
      id,
      condition: '02-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-001-h7-indirect-rolemap',
      mechanism: 'unmapped-h7-with-indirect-rolemap',
      where: {
        object: res.nodePaths.h7.object,
        path: `${res.nodePaths.h7.path} (RoleMap ${res.ctx.custom.roleMapObj} 0 R)`,
      },
      why: fail
        ? 'The structure element uses /H7, which is not an ISO 32000-1 standard type, and the indirect RoleMap does not map /H7 to a standard type.'
        : 'The indirect RoleMap maps /H7 to the standard heading type /H6 as required by PDF/UA-1.',
      readerImpact: fail
        ? 'Processors relying on ISO 32000-1 standard types cannot resolve /H7 without a fallback role mapping.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 02-001: 3-hop custom chain + unused valid RoleMap entry via indirect RoleMap
  {
    const res = composePDF({
      title: 'Borough of Oakbridge | Market Stalls',
      lang: 'en-CH',
      roleMap: {
        entries: {
          NoticeLead: 'IntroBlock',
          IntroBlock: 'BodyCopy',
          BodyCopy: 'P',
          UnusedArchiveNote: 'Note',
        },
        indirect: true,
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Oakbridge', 'Autumn market stall permits') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Traders may renew seasonal stall permits from 1 September.', 48, 668),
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
          p1: { role: 'NoticeLead', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '02-001-ctrl-three-hop-chain',
      condition: '02-001',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'three-hop-rolemap-chain-ending-in-standard-type',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap(indirect)/NoticeLead',
      },
      why: 'The custom role /NoticeLead resolves through three hops (/NoticeLead -> /IntroBlock -> /BodyCopy -> /P) to a standard type, and the unused entry also terminates at /Note.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 02-001: Standard types only, no /RoleMap at all
  {
    const res = composePDF({
      title: 'Gemeinde Bachmatt | Veloständer',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Bachmatt', 'Neue Veloständer am Bahnhof') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Ab Montag stehen zwanzig überdachte Stellplätze bereit.', 48, 668),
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
      id: '02-001-inapplicable-standard-types-only',
      condition: '02-001',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'standard-structure-types-only-no-rolemap',
      where: {
        object: res.ctx.structRoot,
        path: 'StructTreeRoot',
      },
      why: 'All structure elements use standard ISO 32000-1 types directly and no RoleMap dictionary exists.',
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
  // 02-003: A circular mapping exists
  // =========================================================================

  // Pair 1: 2-node cycle on a used custom tag (/LeadA <-> /LeadB)
  for (const fail of [false, true]) {
    const id = fail ? '02-003-two-node-cycle-fail' : '02-003-two-node-cycle-pass'
    const res = composePDF({
      title: 'Gemeinde Waldau | Holzverkauf',
      lang: 'de-CH',
      roleMap: fail ? { LeadA: 'LeadB', LeadB: 'LeadA' } : { LeadA: 'LeadB', LeadB: 'P' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Waldau', 'Brennholzverkauf der Bürgergemeinde') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Bestellungen für Buchenholz nimmt der Förster ab Oktober entgegen.', 48, 668),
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
          p1: { role: 'LeadA', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '02-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-003-two-node-cycle',
      mechanism: 'two-node-cycle-on-used-custom-tag',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap/LeadA',
      },
      why: fail
        ? 'The RoleMap maps /LeadA to /LeadB and /LeadB back to /LeadA, forming a two-step cycle on a used element.'
        : 'The RoleMap maps /LeadA to /LeadB and /LeadB to /P, terminating cleanly without a cycle.',
      readerImpact: fail
        ? 'Role resolution loops indefinitely or aborts without determining a standard role for the paragraph.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: fail
        ? [
            {
              condition: '02-001',
              reason: 'A circular mapping chain never terminates at a standard ISO 32000-1 structure type.',
            },
          ]
        : [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: 3-node cycle on UNUSED tags inside an indirect /RoleMap
  for (const fail of [false, true]) {
    const id = fail ? '02-003-unused-three-node-cycle-fail' : '02-003-unused-three-node-cycle-pass'
    const res = composePDF({
      title: 'Commune de Pré-Neuf | Horaires d’été',
      lang: 'fr-CH',
      roleMap: {
        entries: fail
          ? { AlphaRole: 'BetaRole', BetaRole: 'GammaRole', GammaRole: 'AlphaRole' }
          : { AlphaRole: 'BetaRole', BetaRole: 'GammaRole', GammaRole: 'P' },
        indirect: true,
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Pré-Neuf', 'Horaires d’été de la piscine') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Le bassin extérieur ouvre tous les jours de 9 heures à 20 heures.', 48, 668),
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
      condition: '02-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-003-unused-three-node-cycle',
      mechanism: 'three-node-cycle-of-unused-tags-in-indirect-rolemap',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap(indirect)/AlphaRole',
      },
      why: fail
        ? 'An indirect RoleMap contains a three-step cycle (/AlphaRole -> /BetaRole -> /GammaRole -> /AlphaRole); Checkpoint 02 applies even to unused entries.'
        : 'The unused three-step chain in the indirect RoleMap terminates at standard type /P.',
      readerImpact: fail
        ? 'Processors validating or pre-resolving the RoleMap encounter a non-terminating cycle.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: fail
        ? [
            {
              condition: '02-001',
              reason: 'The circular entries in RoleMap never terminate at a standard structure type.',
            },
          ]
        : [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 02-003: Diamond DAG (/LeftNote -> /SharedBody, /RightNote -> /SharedBody, /SharedBody -> /P)
  {
    const res = composePDF({
      title: 'Borough of Thornhill | Bridge Inspection',
      lang: 'en-CH',
      roleMap: {
        LeftNote: 'SharedBody',
        RightNote: 'SharedBody',
        SharedBody: 'P',
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Thornhill', 'Footbridge annual inspection') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Engineers will inspect the north span on Wednesday morning.', 48, 668),
              'Q',
              'EMC',
              '/Span << /MCID 3 >> BDC',
              'q',
              ctx.paintText('Pedestrians may use the south crossing throughout the work.', 48, 644),
              'Q',
              'EMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'p2'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'LeftNote', kids: [{ mcid: 2 }] },
          p2: { role: 'RightNote', kids: [{ mcid: 3 }] },
        },
      },
    })
    list.push({
      id: '02-003-ctrl-diamond-dag',
      condition: '02-003',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'diamond-dag-converging-rolemap-not-a-cycle',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap/SharedBody',
      },
      why: 'Both /LeftNote and /RightNote map to /SharedBody which maps to /P, forming an acyclic converging graph rather than a cycle.',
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
  // 02-004: One or more standard types are remapped
  // =========================================================================

  // Pair 1: Standard type /P remapped to /Span in inline RoleMap
  for (const fail of [false, true]) {
    const id = fail ? '02-004-standard-p-remapped-fail' : '02-004-standard-p-remapped-pass'
    const res = composePDF({
      title: 'Gemeinde Sonnenberg | Altpapiersammlung',
      lang: 'de-CH',
      roleMap: fail ? { P: 'Span', NoticeBody: 'P' } : { NoticeBody: 'P' },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Sonnenberg', 'Altpapiersammlung im Mai') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Bitte bündeln Sie Zeitungen mit Schnur und stellen Sie sie bis 8 Uhr bereit.', 48, 668),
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
          p1: { role: 'NoticeBody', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '02-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-004-standard-p-remapped',
      mechanism: 'standard-type-p-remapped-inline',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: fail ? 'StructTreeRoot/RoleMap/P' : 'StructTreeRoot/RoleMap/NoticeBody',
      },
      why: fail
        ? 'The standard ISO 32000-1 structure type /P appears as a key in RoleMap, remapping it to /Span.'
        : 'RoleMap maps only the custom type /NoticeBody to /P and leaves all standard types unmapped.',
      readerImpact: fail
        ? 'Remapping a standard type alters the built-in PDF structure vocabulary and causes inconsistent interpretation across readers.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Pair 2: Unused standard type /Art remapped to /Sect inside an indirect RoleMap
  for (const fail of [false, true]) {
    const id = fail ? '02-004-unused-standard-indirect-fail' : '02-004-unused-standard-indirect-pass'
    const res = composePDF({
      title: 'Commune de Riveclaire | Éclairage public',
      lang: 'fr-CH',
      roleMap: {
        entries: fail ? { Art: 'Sect', LeadLine: 'P' } : { LeadLine: 'P' },
        indirect: true,
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Riveclaire', 'Extinction nocturne partielle') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Les lampadaires des chemins ruraux s’éteignent entre minuit et 5 heures.', 48, 668),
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
          mast: { role: 'LeadLine', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '02-004',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '02-004-unused-standard-indirect',
      mechanism: 'unused-standard-type-remapped-in-indirect-rolemap',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: fail
          ? 'StructTreeRoot/RoleMap(indirect)/Art'
          : 'StructTreeRoot/RoleMap(indirect)/LeadLine',
      },
      why: fail
        ? 'The indirect RoleMap remaps the standard structure type /Art to /Sect even though /Art is unused in the structure tree.'
        : 'The indirect RoleMap contains only the custom type /LeadLine mapped to /P.',
      readerImpact: fail
        ? 'Standard vocabulary entries in RoleMap violate PDF/UA-1 regardless of whether they are currently instantiated.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Hard control for 02-004: Case-sensitive custom names (/h1 -> /H1, /Paragraph -> /P)
  {
    const res = composePDF({
      title: 'Borough of Meadowbank | Bus Shelter',
      lang: 'en-CH',
      roleMap: {
        h1: 'H1',
        Paragraph: 'P',
      },
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Meadowbank', 'New shelter at Station Road') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Route 14 stops twenty metres east of the junction during installation.', 48, 668),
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
          mast: { role: 'Paragraph', kids: [{ mcid: 0 }] },
          h1: { role: 'h1', kids: [{ mcid: 1 }] },
          p1: { role: 'Paragraph', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '02-004-ctrl-case-sensitive-custom-names',
      condition: '02-004',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'case-sensitive-custom-names-resembling-standard-types',
      where: {
        object: res.ctx.custom.roleMapObj,
        path: 'StructTreeRoot/RoleMap/h1',
      },
      why: 'PDF names are case-sensitive, so /h1 and /Paragraph are non-standard custom names legally mapped to standard /H1 and /P.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 02-004: No RoleMap dictionary
  {
    const res = composePDF({
      title: 'Gemeinde Eichenried | Bibliothek',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Eichenried', 'Rückgabebox der Bibliothek') +
            '\n' +
            [
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText('Medien können rund um die Uhr am Nordeingang eingeworfen werden.', 48, 668),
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
      id: '02-004-inapplicable-no-rolemap',
      condition: '02-004',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'struct-tree-root-has-no-rolemap',
      where: {
        object: res.ctx.structRoot,
        path: 'StructTreeRoot',
      },
      why: 'StructTreeRoot contains no RoleMap dictionary, so no standard structure type can be remapped.',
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
