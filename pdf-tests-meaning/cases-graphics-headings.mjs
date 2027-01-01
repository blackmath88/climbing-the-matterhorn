import { makeBaseNotice, palette } from './pdf-writer.mjs'

export function graphicsAndHeadingsCases() {
  const cases = []

  // 13-004 Pair 1: Standard Figure without /Alt or /ActualText
  cases.push({
    id: '13-004-figure-no-alt',
    condition: '13-004',
    control: false,
    mechanism: 'Standard Figure structure element omits both /Alt and /ActualText',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Figure structure element supplies descriptive /Alt text for the vector diagram.',
    whyFail: 'The Figure structure element has neither /Alt nor /ActualText.',
    readerImpactPass: 'A screen reader reads the alternative text describing the recycling zone diagram.',
    readerImpactFail: 'A screen reader encounters an unlabelled graphic and cannot convey its meaning.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Kleeberg',
        title: 'Neuer Standort Sammelstelle',
        lang: 'de-CH',
        intro: ['Die Skizze zeigt die Zufahrt zur neuen Sammelstelle beim Werkhof.'],
        extraBlocks: [
          {
            id: 'map',
            draw: palette.wash + ' rg 48 540 180 80 re f ' + palette.accent + ' RG 1.5 w 48 540 180 80 re S 68 580 m 208 580 l S',
            box: [48, 540, 228, 620],
          },
        ],
        extraNodes: {
          fig: {
            role: 'Figure',
            kids: ['@map'],
            ...(fail ? {} : { alt: 'Skizze der Zufahrt über die Werkhofstrasse zum Wendekreis.' }),
          },
        },
        extraDocKids: ['fig'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.fig.object, path: res.containers.fig.path + '/Alt' }
    },
  })

  // 13-004 Pair 2: Role-mapped custom tag -> Figure with empty /Alt ()
  cases.push({
    id: '13-004-rolemap-empty-alt',
    condition: '13-004',
    control: false,
    mechanism: 'Custom tag MapGraphic role-mapped to /Figure carries an empty /Alt () string and no /ActualText',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The role-mapped MapGraphic element carries a non-empty /Alt description.',
    whyFail: 'The role-mapped MapGraphic element resolves to Figure but has only an empty /Alt () string.',
    readerImpactPass: 'Assistive technology announces the route description for the diagram.',
    readerImpactFail: 'Assistive technology receives an empty description for a meaningful diagram.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Val-Rouge',
        title: 'Plan de déviation cyclable',
        lang: 'fr-CH',
        intro: ['La piste cyclable est déviée par le chemin du Moulin durant les travaux.'],
        extraBlocks: [
          {
            id: 'route',
            draw: palette.accent + ' RG 2 w 48 560 m 120 560 l 120 600 l 210 600 l S',
            box: [48, 560, 210, 600],
          },
        ],
        extraNodes: {
          fig: {
            role: 'MapGraphic',
            kids: ['@route'],
            alt: fail ? '' : 'Schéma de la déviation cyclable par le chemin du Moulin.',
          },
        },
        extraDocKids: ['fig'],
      })
      return {
        ...base,
        roleMap: { MapGraphic: 'Figure' },
      }
    },
    where(res) {
      return { object: res.containers.fig.object, path: res.containers.fig.path + '/Alt' }
    },
  })

  // 13-004 Inapplicable boundary: Decorative graphic marked as Artifact
  cases.push({
    id: '13-004-inapplicable-artifact',
    condition: '13-004',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Decorative vector band is marked as Layout Artifact rather than Figure, so 13-004 does not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document contains no Figure structure elements; its only graphics are Layout artifacts.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Kleeberg',
        title: 'Mitteilung Gemeindekanzlei',
        lang: 'de-CH',
        intro: ['Die Kanzlei bleibt am Auffahrtsfreitag geschlossen.'],
      })
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/K[0]' }
    },
  })

  // 17-002 Pair 1: Standard Formula missing /Alt
  cases.push({
    id: '17-002-formula-no-alt',
    condition: '17-002',
    control: false,
    mechanism: 'Formula structure element omits /Alt completely',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Formula structure element carries an /Alt attribute spelling out the calculation.',
    whyFail: 'The Formula structure element has no /Alt attribute.',
    readerImpactPass: 'A screen reader speaks the fee calculation formula clearly.',
    readerImpactFail: 'A screen reader can only read raw glyphs without a spoken mathematical description.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Kleeberg',
        title: 'Berechnung Anschlussgebühr',
        lang: 'de-CH',
        intro: ['Die einmalige Anschlussgebühr richtet sich nach der Formel:'],
        extraBlocks: [
          { id: 'eq', lines: ['G = 120 + (F x 4.5)'], x: 48, y: 635, size: 14, lead: 20, font: 'B', color: 'accent' },
        ],
        extraNodes: {
          eqNode: {
            role: 'Formula',
            kids: ['@eq'],
            ...(fail ? {} : { alt: 'Gebühr G gleich 120 plus Fläche F mal 4 Komma 5 Franken.' }),
          },
        },
        extraDocKids: ['eqNode'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.eqNode.object, path: res.containers.eqNode.path + '/Alt' }
    },
  })

  // 17-002 Pair 2: Role-mapped Formula has /ActualText only (no /Alt)
  cases.push({
    id: '17-002-formula-actualtext-only',
    condition: '17-002',
    control: false,
    mechanism: 'Custom tag Equation role-mapped to /Formula supplies /ActualText but omits the required /Alt attribute',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The role-mapped Equation element carries the required /Alt attribute.',
    whyFail: 'The role-mapped Equation element resolves to Formula and carries only /ActualText without /Alt.',
    readerImpactPass: 'Assistive technology reads the spoken /Alt description of the formula.',
    readerImpactFail: 'Checkers and assistive tools expecting /Alt on Formula find no /Alt attribute.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Thornwick',
        title: 'Allotment water charge formula',
        lang: 'en-GB',
        intro: ['Annual water charges are calculated from plot area A in square metres:'],
        extraBlocks: [
          { id: 'eq', lines: ['C = 18 + 0.25 x A'], x: 48, y: 635, size: 14, lead: 20, font: 'B', color: 'accent' },
        ],
        extraNodes: {
          eqNode: {
            role: 'Equation',
            kids: ['@eq'],
            ...(fail
              ? { actual: 'C equals 18 plus 0.25 times A' }
              : { alt: 'Charge C equals 18 pounds plus 0.25 pounds times plot area A.' }),
          },
        },
        extraDocKids: ['eqNode'],
      })
      return {
        ...base,
        roleMap: { Equation: 'Formula' },
      }
    },
    where(res) {
      return { object: res.containers.eqNode.object, path: res.containers.eqNode.path + '/Alt' }
    },
  })

  // 17-002 Inapplicable boundary: Document with no Formula tags
  cases.push({
    id: '17-002-inapplicable-no-formula',
    condition: '17-002',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document contains no Formula structure elements, so 17-002 does not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document contains prose only and no Formula structure elements.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Borough of Thornwick',
        title: 'Library holiday closure',
        lang: 'en-GB',
        intro: ['The branch library is closed on Monday for stocktaking.'],
      })
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/K[0]' }
    },
  })

  // Hard control for 13-004 & 17-002: Figure using /ActualText (valid for 13-004) + role-mapped Formula with /Alt
  cases.push({
    id: 'control-13-17-figure-actualtext-formula-alt',
    condition: '13-004',
    control: true,
    expected: 'pass',
    mechanism: 'Figure legitimately uses /ActualText without /Alt (permitted by 13-004) alongside a role-mapped MathExpr -> Formula with /Alt',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Matterhorn 13-004 allows either /Alt or /ActualText on Figure, and the role-mapped Formula carries /Alt.',
    readerImpactPass: 'Screen readers pronounce both the graphic monogram via ActualText and the formula via Alt.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Kleeberg',
        title: 'Gebührenrechner Kurzform',
        lang: 'de-CH',
        intro: ['Das grafische Kürzel und die Berechnungsformel sind vollständig beschrieben.'],
        extraBlocks: [
          { id: 'logo', draw: palette.accent + ' rg 48 600 44 24 re f', box: [48, 600, 92, 624] },
          { id: 'eq', lines: ['T = n x 15'], x: 48, y: 560, size: 14, lead: 20, font: 'B', color: 'ink' },
        ],
        extraNodes: {
          fig: { role: 'Figure', kids: ['@logo'], actual: 'GK' },
          eqNode: { role: 'MathExpr', kids: ['@eq'], alt: 'Total T gleich Anzahl n mal 15 Franken.' },
        },
        extraDocKids: ['fig', 'eqNode'],
      })
      return {
        ...base,
        roleMap: { MathExpr: 'Formula' },
      }
    },
    where(res) {
      return { object: res.containers.fig.object, path: res.containers.fig.path + '/ActualText' }
    },
  })

  // 14-002 Pair 1: Numbered headings start with H2 instead of H1
  cases.push({
    id: '14-002-starts-with-h2',
    condition: '14-002',
    control: false,
    mechanism: 'First numbered heading in the document is tagged H2 rather than H1',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The document uses numbered headings and opens with H1 followed by H2.',
    whyFail: 'The document uses numbered headings, but the first heading tag is H2 instead of H1.',
    readerImpactPass: 'Screen reader heading navigation starts cleanly at level 1.',
    readerImpactFail: 'Screen reader users encounter a level-2 heading with no preceding level-1 document heading.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Auenwil',
        title: 'Baustelle Dorfplatz',
        lang: 'de-CH',
        intro: ['Ab Montag beginnen die Werkleitungsarbeiten am Dorfplatz.'],
        extraBlocks: [
          { id: 'sub', lines: ['Zufahrt für Anwohnende'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'sub-p', lines: ['Die Zufahrt bleibt über die Seitenstrasse jederzeit möglich.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          sub: { role: 'H2', kids: ['@sub'] },
          subP: { role: 'P', kids: ['@sub-p'] },
        },
        extraDocKids: ['sub', 'subP'],
      })
      base.nodes.title.role = fail ? 'H2' : 'H1'
      return base
    },
    where(res) {
      return { object: res.containers.title.object, path: res.containers.title.path + '/S' }
    },
  })

  // 14-002 Pair 2: First heading is a custom role mapped to H2 before an H1
  cases.push({
    id: '14-002-rolemap-starts-with-h2',
    condition: '14-002',
    control: false,
    mechanism: 'Custom tag LeadTitle role-mapped to /H2 appears as the first heading before an /H1 element',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'LeadTitle role-maps to H1 as the first heading, followed by a second H1.',
    whyFail: 'LeadTitle role-maps to H2 and precedes the first H1 in structure order.',
    readerImpactPass: 'Heading navigation starts at level 1.',
    readerImpactFail: 'Heading navigation begins at level 2 before any level-1 heading appears.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Mont-Clair',
        title: 'Travaux sur la place centrale',
        lang: 'fr-CH',
        intro: ['Le stationnement est temporairement transféré derrière la halle.'],
        extraBlocks: [
          { id: 'sub', lines: ['Accès riverains'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'sub-p', lines: ['Les accès privés restent dégagés en soirée.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          sub: { role: 'H1', kids: ['@sub'] },
          subP: { role: 'P', kids: ['@sub-p'] },
        },
        extraDocKids: ['sub', 'subP'],
      })
      base.nodes.title.role = 'LeadTitle'
      return {
        ...base,
        roleMap: { LeadTitle: fail ? 'H2' : 'H1' },
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/RoleMap/LeadTitle' }
    },
  })

  // 14-002 Inapplicable boundary: Unnumbered <H> headings only
  cases.push({
    id: '14-002-inapplicable-unnumbered-h',
    condition: '14-002',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Strongly structured document uses only unnumbered H headings inside nested sections, so numbered-heading start rule 14-002 does not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document uses unnumbered H headings rather than numbered H1-H6 headings.',
    readerImpactInapplicable: 'none directly',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Auenwil',
        title: 'Reglement Ortsarchiv',
        lang: 'de-CH',
        intro: ['Die Benutzung des Ortsarchivs steht allen Interessierten offen.'],
      })
      base.nodes.title.role = 'H'
      return base
    },
    where(res) {
      return { object: res.containers.title.object, path: res.containers.title.path + '/S' }
    },
  })

  // 14-003 Pair 1: Direct skip H1 -> H3
  cases.push({
    id: '14-003-h1-to-h3',
    condition: '14-003',
    control: false,
    mechanism: 'Heading level skips from H1 directly to H3 without an intervening H2',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Heading levels descend cleanly from H1 to H2.',
    whyFail: 'H3 follows directly after H1, skipping level 2.',
    readerImpactPass: 'Screen reader users hear a consistent outline hierarchy from level 1 to level 2.',
    readerImpactFail: 'Screen reader users encounter an unexpected jump from level 1 to level 3.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Auenwil',
        title: 'Hundesteuer 2027',
        lang: 'de-CH',
        intro: ['Die jährliche Hundesteuer wird im April in Rechnung gestellt.'],
        extraBlocks: [
          { id: 'h-sub', lines: ['Befreiungen'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'h-body', lines: ['Blindenführhunde sind vollständig von der Abgabe befreit.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          hSub: { role: fail ? 'H3' : 'H2', kids: ['@h-sub'] },
          hBody: { role: 'P', kids: ['@h-body'] },
        },
        extraDocKids: ['hSub', 'hBody'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.hSub.object, path: res.containers.hSub.path + '/S' }
    },
  })

  // 14-003 Pair 2: Multi-page nested skip (H1 -> H2 -> H3 on p.1, then H2 -> H4 on p.2)
  cases.push({
    id: '14-003-multipage-return-then-skip',
    condition: '14-003',
    control: false,
    mechanism: 'After reaching H3 on Page 1 and returning to H2 on Page 2, a nested Sect jumps directly from H2 to H4',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Page 2 steps cleanly from H2 down to H3 inside the second section.',
    whyFail: 'Page 2 returns to H2 and then skips level 3 by jumping directly to H4.',
    readerImpactPass: 'Heading outline remains coherent across both pages.',
    readerImpactFail: 'Heading navigation on Page 2 jumps from level 2 to level 4, obscuring the subsection depth.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Westmeadow',
        title: 'Community grants guide',
        lang: 'en-GB',
        intro: ['Local associations may apply once per calendar year.'],
        extraBlocks: [
          { id: 'p1h2', lines: ['Eligibility'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'p1h3', lines: ['Youth clubs'], x: 48, y: 600, size: 13, lead: 18, font: 'B', color: 'ink' },
          { id: 'p1b', lines: ['Clubs must be open to all residents under 18.'], x: 48, y: 576, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
      })
      const nodes = {
        ...base.nodes,
        s1: { role: 'Sect', kids: ['p1h2', 'p1h3', 'p1b'] },
        p1h2: { role: 'H2', kids: ['@p1h2'] },
        p1h3: { role: 'H3', kids: ['@p1h3'] },
        p1b: { role: 'P', kids: ['@p1b'] },
        s2: { role: 'Sect', kids: ['p2h2', 'p2sub', 'p2b'] },
        p2h2: { role: 'H2', kids: ['@p2h2'] },
        p2sub: { role: fail ? 'H4' : 'H3', kids: ['@p2sub'] },
        p2b: { role: 'P', kids: ['@p2b'] },
      }
      nodes.document.kids.push('s1', 's2')
      return {
        title: base.title,
        catalogLang: base.catalogLang,
        pages: [
          { blocks: base.blocks },
          {
            blocks: [
              { id: 'p2h2', lines: ['Deadlines'], x: 48, y: 740, size: 15, lead: 20, font: 'B', color: 'accent' },
              { id: 'p2sub', lines: ['Autumn round'], x: 48, y: 710, size: 13, lead: 18, font: 'B', color: 'ink' },
              { id: 'p2b', lines: ['Submit completed forms by 15 September.'], x: 48, y: 686, size: 12, lead: 17, font: 'R', color: 'ink' },
            ],
          },
        ],
        nodes,
      }
    },
    where(res) {
      return { object: res.containers.p2sub.object, path: res.containers.p2sub.path + '/S' }
    },
  })

  // 14-004 Pair 1: Roman numeral heading tag <HII> role-mapped to unnumbered /H instead of /H2
  cases.push({
    id: '14-004-roman-mapped-to-h',
    condition: '14-004',
    control: false,
    mechanism: 'Custom Roman-numeral heading tag HII is role-mapped to unnumbered /H instead of Arabic-numeral /H2',
    repair: 'structure',
    alsoTriggers: [
      { condition: '14-007', reason: 'Mapping HII to unnumbered /H in a document that also uses /H1 mixes unnumbered and numbered headings.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The custom tag HII is role-mapped to /H2, satisfying Matterhorn 14-004 Note 2.',
    whyFail: 'The custom numbered heading tag HII uses a Roman numeral and maps to unnumbered /H rather than an Arabic-numeral heading.',
    readerImpactPass: 'Assistive technology resolves HII to a level-2 heading.',
    readerImpactFail: 'Assistive technology loses the level-2 heading number because HII maps to unnumbered H.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Auenwil',
        title: 'Marktordnung Sommer',
        lang: 'de-CH',
        intro: ['Der Wochenmarkt findet jeden Donnerstag auf dem Kirchplatz statt.'],
        extraBlocks: [
          { id: 'sec', lines: ['Standgebühren'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'sec-p', lines: ['Pro Laufmeter werden sechs Franken erhoben.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          sec: { role: 'HII', kids: ['@sec'] },
          secP: { role: 'P', kids: ['@sec-p'] },
        },
        extraDocKids: ['sec', 'secP'],
      })
      return {
        ...base,
        roleMap: { HII: fail ? 'H' : 'H2' },
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/RoleMap/HII' }
    },
  })

  // 14-004 Pair 2: Custom Roman-numeral heading tag <Heading_II> role-mapped to /P
  cases.push({
    id: '14-004-roman-mapped-to-p',
    condition: '14-004',
    control: false,
    mechanism: 'Custom Roman-numeral heading tag Heading_II is role-mapped to /P instead of Arabic-numeral /H2',
    repair: 'structure',
    alsoTriggers: [
      { condition: '02-002', reason: 'Role-mapping a heading tag to /P is semantically inappropriate.' },
      { condition: '14-001', reason: 'A visual heading resolving to /P is no longer exposed as a heading.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Heading_II resolves through /RoleMap to the Arabic-numeral heading type /H2.',
    whyFail: 'Heading_II uses a Roman numeral and maps to /P rather than an Arabic-numeral heading type.',
    readerImpactPass: 'Screen readers expose the section title as a level-2 heading.',
    readerImpactFail: 'Screen readers announce the section title as an ordinary paragraph.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Val-Clair',
        title: 'Règlement du marché',
        lang: 'fr-CH',
        intro: ['Le marché hebdomadaire se tient le jeudi matin sur la place.'],
        extraBlocks: [
          { id: 'sec', lines: ['Emplacements'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'sec-p', lines: ['Les emplacements sont attribués à partir de 6 heures.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          sec: { role: 'Heading_II', kids: ['@sec'] },
          secP: { role: 'P', kids: ['@sec-p'] },
        },
        extraDocKids: ['sec', 'secP'],
      })
      return {
        ...base,
        roleMap: { Heading_II: fail ? 'P' : 'H2' },
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/RoleMap/Heading_II' }
    },
  })

  // Hard control for 14-002..14-004: Legal ascending jump (H4 -> H2) + HII mapped to /H2
  cases.push({
    id: 'control-14-ascending-and-rolemap-arabic',
    condition: '14-003',
    control: true,
    expected: 'pass',
    mechanism: 'Legal ascending heading jump from H4 back to H2 combined with custom HII role-mapped to /H2',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Only descending heading skips violate 14-003; jumping up from H4 to H2 and role-mapping HII to H2 are both valid.',
    readerImpactPass: 'Screen reader heading navigation accurately reflects the nested outline and new major section.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Auenwil',
        title: 'Strassenreglement Auszug',
        lang: 'de-CH',
        intro: ['Überblick über Zuständigkeiten und Unterhalt.'],
        extraBlocks: [
          { id: 'h2a', lines: ['1. Unterhalt'], x: 48, y: 635, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'h3a', lines: ['1.1 Winterdienst'], x: 48, y: 610, size: 13, lead: 18, font: 'B', color: 'ink' },
          { id: 'h4a', lines: ['1.1.1 Gehwege'], x: 48, y: 586, size: 12, lead: 17, font: 'B', color: 'ink' },
          { id: 'p4a', lines: ['Gehwege werden ab 6 Uhr geräumt.'], x: 48, y: 564, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'h2b', lines: ['2. Finanzierung'], x: 48, y: 530, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'p2b', lines: ['Die Kosten trägt die Gemeinde.'], x: 48, y: 504, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          h2a: { role: 'HII', kids: ['@h2a'] },
          h3a: { role: 'H3', kids: ['@h3a'] },
          h4a: { role: 'H4', kids: ['@h4a'] },
          p4a: { role: 'P', kids: ['@p4a'] },
          h2b: { role: 'H2', kids: ['@h2b'] },
          p2b: { role: 'P', kids: ['@p2b'] },
        },
        extraDocKids: ['h2a', 'h3a', 'h4a', 'p4a', 'h2b', 'p2b'],
      })
      return {
        ...base,
        roleMap: { HII: 'H2' },
      }
    },
    where(res) {
      return { object: res.containers.h2b.object, path: res.containers.h2b.path + '/S' }
    },
  })

  // 14-005 Pair 1: 7th-level heading tagged as H6 instead of H7 (with /H7 -> /H6 RoleMap)
  cases.push({
    id: '14-005-level7-as-h6',
    condition: '14-005',
    control: false,
    mechanism: 'Seventh-level outline heading is tagged as H6 instead of H7 (role-mapped to /H6)',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The 7th-level heading uses /H7 with a RoleMap entry mapping /H7 to /H6.',
    whyFail: 'The 7th-level heading repeats /H6 instead of using /H7.',
    readerImpactPass: 'PDF/UA-aware processors can distinguish the 7th heading level from level 6.',
    readerImpactFail: 'Assistive technology collapses the 7th-level sub-clause into level 6.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Felsental',
        title: 'Bauordnung Anhang',
        lang: 'de-CH',
        intro: ['Auszug aus der siebengliedrigen Gliederung der Zonenregeln.'],
        extraBlocks: [
          { id: 'h2', lines: ['1. Wohnzonen'], x: 48, y: 635, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'h3', lines: ['1.1 Kernzone'], x: 56, y: 610, size: 14, lead: 18, font: 'B', color: 'ink' },
          { id: 'h4', lines: ['1.1.1 Dachformen'], x: 64, y: 586, size: 13, lead: 18, font: 'B', color: 'ink' },
          { id: 'h5', lines: ['1.1.1.1 Satteldach'], x: 72, y: 562, size: 12, lead: 17, font: 'B', color: 'ink' },
          { id: 'h6', lines: ['1.1.1.1.1 Dachfenster'], x: 80, y: 538, size: 12, lead: 17, font: 'B', color: 'ink' },
          { id: 'h7', lines: ['1.1.1.1.1.1 Mindestabstand zum First'], x: 88, y: 514, size: 11, lead: 16, font: 'B', color: 'accent' },
          { id: 'p7', lines: ['Der Abstand zum First beträgt mindestens 60 Zentimeter.'], x: 88, y: 492, size: 11, lead: 16, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          h2: { role: 'H2', kids: ['@h2'] },
          h3: { role: 'H3', kids: ['@h3'] },
          h4: { role: 'H4', kids: ['@h4'] },
          h5: { role: 'H5', kids: ['@h5'] },
          h6: { role: 'H6', kids: ['@h6'] },
          h7: { role: fail ? 'H6' : 'H7', kids: ['@h7'] },
          p7: { role: 'P', kids: ['@p7'] },
        },
        extraDocKids: ['h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'p7'],
      })
      return {
        ...base,
        roleMap: fail ? undefined : { H7: 'H6' },
      }
    },
    where(res) {
      return { object: res.containers.h7.object, path: res.containers.h7.path + '/S' }
    },
  })

  // 14-005 Pair 2: 7th-level heading tagged as P instead of H7 (with /H7 -> /P RoleMap)
  cases.push({
    id: '14-005-level7-as-p',
    condition: '14-005',
    control: false,
    mechanism: 'Seventh-level tariff heading is tagged as P instead of H7 (role-mapped to /P)',
    repair: 'structure',
    alsoTriggers: [
      { condition: '14-001', reason: 'Tagging a visual 7th-level heading as /P also leaves a heading untagged.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The 7th-level heading is tagged as /H7 and role-mapped to /P per PDF/UA-1.',
    whyFail: 'The 7th-level heading is tagged directly as /P instead of /H7.',
    readerImpactPass: 'PDF/UA-aware readers recognize the 7th heading level.',
    readerImpactFail: 'Assistive technology treats the 7th-level heading as body prose.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Oakridge',
        title: 'Tariff schedule extract',
        lang: 'en-GB',
        intro: ['Seven-level hierarchy of municipal hall hire charges.'],
        extraBlocks: [
          { id: 'h2', lines: ['A. Civic halls'], x: 48, y: 635, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'h3', lines: ['A.1 Main hall'], x: 56, y: 610, size: 14, lead: 18, font: 'B', color: 'ink' },
          { id: 'h4', lines: ['A.1.1 Evening rates'], x: 64, y: 586, size: 13, lead: 18, font: 'B', color: 'ink' },
          { id: 'h5', lines: ['A.1.1.1 Weekdays'], x: 72, y: 562, size: 12, lead: 17, font: 'B', color: 'ink' },
          { id: 'h6', lines: ['A.1.1.1.1 Local charities'], x: 80, y: 538, size: 12, lead: 17, font: 'B', color: 'ink' },
          { id: 'h7', lines: ['A.1.1.1.1.1 Youth music rehearsals'], x: 88, y: 514, size: 11, lead: 16, font: 'B', color: 'accent' },
          { id: 'p7', lines: ['Discounted rate of 20 pounds per hour applies.'], x: 88, y: 492, size: 11, lead: 16, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          h2: { role: 'H2', kids: ['@h2'] },
          h3: { role: 'H3', kids: ['@h3'] },
          h4: { role: 'H4', kids: ['@h4'] },
          h5: { role: 'H5', kids: ['@h5'] },
          h6: { role: 'H6', kids: ['@h6'] },
          h7: { role: fail ? 'P' : 'H7', kids: ['@h7'] },
          p7: { role: 'P', kids: ['@p7'] },
        },
        extraDocKids: ['h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'p7'],
      })
      return {
        ...base,
        roleMap: fail ? undefined : { H7: 'P' },
      }
    },
    where(res) {
      return { object: res.containers.h7.object, path: res.containers.h7.path + '/S' }
    },
  })

  // 14-006 Pair 1: One Sect contains two direct <H> tags
  cases.push({
    id: '14-006-two-h-in-sect',
    condition: '14-006',
    control: false,
    mechanism: 'A single Sect node contains two direct H heading children',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Each H heading sits inside its own Sect node.',
    whyFail: 'Two direct H heading elements share the same parent Sect node.',
    readerImpactPass: 'Assistive technology infers distinct section levels from the nested Sect nodes.',
    readerImpactFail: 'Assistive technology cannot determine the hierarchical relationship between two H tags in the same node.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Felsental',
        title: 'Bibliotheksordnung',
        lang: 'de-CH',
        intro: ['Die Gemeindebibliothek steht allen Einwohnerinnen und Einwohnern offen.'],
        extraBlocks: [
          { id: 'ha', lines: ['Ausleihe'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'pa', lines: ['Bücher werden für vier Wochen ausgeliehen.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'hb', lines: ['Verlängerung'], x: 48, y: 570, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'pb', lines: ['Eine einmalige Verlängerung ist telefonisch möglich.'], x: 48, y: 544, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
      })
      base.nodes.title.role = 'H'
      if (fail) {
        base.nodes.sMain = { role: 'Sect', kids: ['ha', 'pa', 'hb', 'pb'] }
        base.nodes.ha = { role: 'H', kids: ['@ha'] }
        base.nodes.pa = { role: 'P', kids: ['@pa'] }
        base.nodes.hb = { role: 'H', kids: ['@hb'] }
        base.nodes.pb = { role: 'P', kids: ['@pb'] }
        base.nodes.document.kids.push('sMain')
      } else {
        base.nodes.sMain = { role: 'Sect', kids: ['ha', 'pa', 'sSub'] }
        base.nodes.ha = { role: 'H', kids: ['@ha'] }
        base.nodes.pa = { role: 'P', kids: ['@pa'] }
        base.nodes.sSub = { role: 'Sect', kids: ['hb', 'pb'] }
        base.nodes.hb = { role: 'H', kids: ['@hb'] }
        base.nodes.pb = { role: 'P', kids: ['@pb'] }
        base.nodes.document.kids.push('sMain')
      }
      return base
    },
    where(res) {
      return { object: res.containers.sMain.object, path: res.containers.sMain.path + '/K' }
    },
  })

  // 14-006 Pair 2: Document contains <H> and role-mapped <SubHead> -> /H as direct siblings
  cases.push({
    id: '14-006-rolemap-two-h',
    condition: '14-006',
    control: false,
    mechanism: 'Document node directly contains both H and a custom tag SubHead role-mapped to /H',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The custom SubHead element sits inside its own child Sect rather than directly under Document.',
    whyFail: 'Document directly contains both H and SubHead (role-mapped to /H), giving one node two H children.',
    readerImpactPass: 'The document title and subsection heading occupy separate hierarchy levels.',
    readerImpactFail: 'Both headings appear directly under Document without structural nesting.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Haut-Rive',
        title: 'Règlement de la bibliothèque',
        lang: 'fr-CH',
        intro: ['Le prêt est gratuit pour les habitants de la commune.'],
        extraBlocks: [
          { id: 'hb', lines: ['Durée du prêt'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'pb', lines: ['Les ouvrages sont prêtés pour une durée de quatre semaines.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
      })
      base.nodes.title.role = 'H'
      if (fail) {
        base.nodes.hb = { role: 'SubHead', kids: ['@hb'] }
        base.nodes.pb = { role: 'P', kids: ['@pb'] }
        base.nodes.document.kids.push('hb', 'pb')
      } else {
        base.nodes.s1 = { role: 'Sect', kids: ['hb', 'pb'] }
        base.nodes.hb = { role: 'SubHead', kids: ['@hb'] }
        base.nodes.pb = { role: 'P', kids: ['@pb'] }
        base.nodes.document.kids.push('s1')
      }
      return {
        ...base,
        roleMap: { SubHead: 'H' },
      }
    },
    where(res) {
      return { object: res.containers.document.object, path: res.containers.document.path + '/K' }
    },
  })

  // 14-006 Inapplicable boundary: Document using only numbered headings
  cases.push({
    id: '14-006-inapplicable-numbered-only',
    condition: '14-006',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document uses only numbered headings H1 and H2, so unnumbered H cardinality rule 14-006 does not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document contains no unnumbered H tags.',
    readerImpactInapplicable: 'none directly',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Felsental',
        title: 'Termine Gemeinderat',
        lang: 'de-CH',
        intro: ['Sitzungen finden jeweils am ersten Montag im Monat statt.'],
        extraBlocks: [
          { id: 'h2a', lines: ['Frühjahr'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'h2b', lines: ['Herbst'], x: 48, y: 590, size: 15, lead: 20, font: 'B', color: 'accent' },
        ],
        extraNodes: {
          h2a: { role: 'H2', kids: ['@h2a'] },
          h2b: { role: 'H2', kids: ['@h2b'] },
        },
        extraDocKids: ['h2a', 'h2b'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.document.object, path: res.containers.document.path + '/K' }
    },
  })

  // 14-007 Pair 1: Direct mix of H1 and H
  cases.push({
    id: '14-007-direct-mix',
    condition: '14-007',
    control: false,
    mechanism: 'Document mixes numbered H1 for the title with unnumbered H for a section heading',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The document consistently uses numbered headings (H1 and H2).',
    whyFail: 'The document uses both numbered H1 and unnumbered H headings.',
    readerImpactPass: 'Assistive technology uses a single consistent heading model throughout the document.',
    readerImpactFail: 'Mixing H and H1 creates conflicting heading-level models for assistive technology.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Talweid',
        title: 'Sammeltermin Altmetall',
        lang: 'de-CH',
        intro: ['Altmetall wird am Samstagvormittag beim Schulhaus angenommen.'],
        extraBlocks: [
          { id: 'sec', lines: ['Angenommene Materialien'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'sec-p', lines: ['Fahrräder, Pfannen, Bleche und saubere Metallrohre.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          s1: { role: 'Sect', kids: ['sec', 'secP'] },
          sec: { role: fail ? 'H' : 'H2', kids: ['@sec'] },
          secP: { role: 'P', kids: ['@sec-p'] },
        },
        extraDocKids: ['s1'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.sec.object, path: res.containers.sec.path + '/S' }
    },
  })

  // 14-007 Pair 2: Role-mapped H on Page 2 mixed with H1 on Page 1
  cases.push({
    id: '14-007-rolemap-multipage-mix',
    condition: '14-007',
    control: false,
    mechanism: 'Page 1 uses H1 while Page 2 uses a custom tag TopicHead role-mapped to /H',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'TopicHead role-maps to /H2, keeping the whole document in the numbered heading system.',
    whyFail: 'TopicHead role-maps to /H on Page 2 while Page 1 uses /H1, mixing heading systems.',
    readerImpactPass: 'Heading levels stay consistent across pages.',
    readerImpactFail: 'Page 2 introduces an unnumbered H heading into a numbered-heading document.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Larkfield',
        title: 'Park opening hours',
        lang: 'en-GB',
        intro: ['Gates open daily at 7:00 a.m. throughout the summer season.'],
      })
      base.nodes.s2 = { role: 'Sect', kids: ['p2h', 'p2p'] }
      base.nodes.p2h = { role: 'TopicHead', kids: ['@p2h'] }
      base.nodes.p2p = { role: 'P', kids: ['@p2p'] }
      base.nodes.document.kids.push('s2')
      return {
        title: base.title,
        catalogLang: base.catalogLang,
        roleMap: { TopicHead: fail ? 'H' : 'H2' },
        pages: [
          { blocks: base.blocks },
          {
            blocks: [
              { id: 'p2h', lines: ['Evening lock-up'], x: 48, y: 740, size: 15, lead: 20, font: 'B', color: 'accent' },
              { id: 'p2p', lines: ['Park wardens close the main gates at dusk.'], x: 48, y: 712, size: 12, lead: 17, font: 'R', color: 'ink' },
            ],
          },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.objects.root, path: 'StructTreeRoot/RoleMap/TopicHead' }
    },
  })

  // Hard control for 14-005..14-007: Strongly structured nested H headings across multiple Sect/Art nodes
  cases.push({
    id: 'control-14-nested-h-sections',
    condition: '14-006',
    control: true,
    expected: 'pass',
    mechanism: 'Multiple unnumbered H headings across nested Sect and Art nodes, with at most one H directly under each parent node',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Every H tag is the sole H direct child of its parent node (Document, Sect, or Art), which is valid strongly structured PDF/UA-1.',
    readerImpactPass: 'Assistive technology derives heading depth cleanly from the nesting of Sect and Art containers.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Talweid',
        title: 'Hausordnung Gemeindesaal',
        lang: 'de-CH',
        intro: ['Allgemeine Regeln für die Benützung des Gemeindesaals.'],
        extraBlocks: [
          { id: 'h2a', lines: ['Schlüsselübergabe'], x: 48, y: 630, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'p2a', lines: ['Schlüssel sind am Vortag abzuholen.'], x: 48, y: 604, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'h3a', lines: ['Rückgabe'], x: 48, y: 574, size: 13, lead: 18, font: 'B', color: 'ink' },
          { id: 'p3a', lines: ['Einwurf im Briefkasten der Kanzlei.'], x: 48, y: 550, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'h2b', lines: ['Reinigung'], x: 48, y: 516, size: 15, lead: 20, font: 'B', color: 'accent' },
          { id: 'p2b', lines: ['Der Saal ist besenrein zu hinterlassen.'], x: 48, y: 490, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
      })
      base.nodes.title.role = 'H'
      base.nodes.sA = { role: 'Sect', kids: ['h2a', 'p2a', 'aSub'] }
      base.nodes.h2a = { role: 'H', kids: ['@h2a'] }
      base.nodes.p2a = { role: 'P', kids: ['@p2a'] }
      base.nodes.aSub = { role: 'Art', kids: ['h3a', 'p3a'] }
      base.nodes.h3a = { role: 'H', kids: ['@h3a'] }
      base.nodes.p3a = { role: 'P', kids: ['@p3a'] }
      base.nodes.sB = { role: 'Sect', kids: ['h2b', 'p2b'] }
      base.nodes.h2b = { role: 'H', kids: ['@h2b'] }
      base.nodes.p2b = { role: 'P', kids: ['@p2b'] }
      base.nodes.document.kids.push('sA', 'sB')
      return base
    },
    where(res) {
      return { object: res.containers.sA.object, path: res.containers.sA.path + '/K' }
    },
  })

  return cases
}
