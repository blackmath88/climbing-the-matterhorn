import {
  PDFDoc,
  palette,
  ref,
  hex2,
  hex4,
  getBundledFont,
  encodeBundledType0,
  embedType0,
  embedSimpleTrueType,
  embedType3,
  assembleTaggedPDF,
  headerOps,
} from '../lib/pdf-writer.mjs'

// Helper: standard Type 3 glyphs for simple rectangular/geometric characters (A, B, C, =, +, x, y)
function makeType3Glyphs(chars) {
  const map = new Map()
  for (const [code, name, width] of chars) {
    // Simple crisp geometric bar glyph, valid Type 3 CharProc
    const draw = `${width} 0 d0\n60 0 80 650 re f\n60 300 420 80 re f\n400 0 80 650 re f`
    map.set(code, { name, width, draw })
  }
  return map
}

// ============================================================================
// 10-001: Character code without a route to Unicode (UA1:7.2-2)
// ============================================================================

function case10_001_tounicodeGap(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Dornbach', 'Abfuhrplan Sommer', bold, usedB)
  const line1 = encodeBundledType0('Die Gruengutabfuhr erfolgt ab Mai jeden Donnerstag.', reg, usedR)
  const line2 = encodeBundledType0('Bitte stellen Sie die Behaelter bis 07:00 Uhr bereit.', reg, usedR)

  // Drop mapping for 'g' (U+0067) from ToUnicode in the bad twin
  const gGid = reg.glyphForUnicode(0x0067)
  const toUnicodeEntries = [...usedR.entries()].filter(([gid]) => !(fail && gid === gGid))

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'DRNBCH+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'DRNBCH+NoticeLab-Regular',
    usedMap: usedR,
    toUnicodeEntries,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Dornbach | Abfuhrplan Sommer',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${line1}> Tj ET` },
        { id: 'p2', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 658 Tm <${line2}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fr.toUnicodeObj, path: `Page[1]/Resources/Font/FR/ToUnicode (missing code <${hex4(gGid)}>)` },
    pairDeltaObjects: [fr.toUnicodeObj],
  }
}

function case10_001_formXObjectType3(fail) {
  // 2-page PDF; page 2 paints a Form XObject using a Type 3 font whose custom glyph /k_mark
  // is omitted from the ToUnicode CMap in the bad twin.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Clairefont', 'Horaire du bassin', bold, usedB)
  const p1Text = encodeBundledType0('Le bassin communal ouvre des le premier juin.', reg, usedR)
  const p2Text = encodeBundledType0('Tarif de la carte de saison indique ci-dessous.', reg, usedR)

  const t3Glyphs = makeType3Glyphs([
    [0x41, 'k_alpha', 600],
    [0x42, 'k_beta', 600],
  ])
  const toUni = fail ? [[0x41, 0x0041]] : [[0x41, 0x0041], [0x42, 0x0042]]
  const t3 = embedType3(pdf, { name: 'ClaireT3', glyphs: t3Glyphs, baseEncoding: null, toUnicodeEntries: toUni })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 200 40] /Resources << /Font << /FT3 ${ref(t3.fontObj)} >> >>`,
    `BT /FT3 14 Tf ${palette.ink} rg 1 0 0 1 10 12 Tm <4142> Tj ET\n`,
  )

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'CLRFNT+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'CLRFNT+NoticeLab-Regular', usedMap: usedR })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Clairefont | Horaire du bassin',
    lang: 'fr-CH',
    pagesSpec: [
      {
        fontRes: { FB: fb.fontObj, FR: fr.fontObj },
        blocks: [
          { id: 'mast', role: 'P', ops: hdr.mastOps },
          { id: 'title', role: 'H1', ops: hdr.titleOps },
          { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1Text}> Tj ET` },
        ],
      },
      {
        fontRes: { FR: fr.fontObj },
        xobjectRes: { Fm1: formObj },
        blocks: [
          { id: 'p2', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 760 Tm <${p2Text}> Tj ET` },
          { id: 'p3', role: 'P', ops: 'q 1 0 0 1 48 700 cm /Fm1 Do Q' },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: t3.toUnicodeObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT3/ToUnicode (missing code <42>)' },
    pairDeltaObjects: [t3.toUnicodeObj],
  }
}

function case10_001_controlWinAnsiNoToUnicode() {
  // Hard control: non-symbolic TrueType font with WinAnsiEncoding and NO ToUnicode entry.
  // Naive checkers that require ToUnicode on every font falsely flag this; Unicode maps cleanly via WinAnsiEncoding.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Werkhof Buchenau', 'Schalterzeiten Herbst', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BCHNAU+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'BCHNAU+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    toUnicodeEntries: null,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Werkhof Buchenau | Schalterzeiten Herbst',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Der Schalter ist von Montag bis Freitag geoeffnet.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT (WinAnsiEncoding without ToUnicode)' },
    pairDeltaObjects: [],
  }
}

function case10_001_inapplicableNoText() {
  // Boundary case: pure vector figure with Alt text and zero text-showing operators.
  const pdf = new PDFDoc()
  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Dornbach | Lageplan Werkhof',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: {},
      blocks: [
        {
          id: 'fig1',
          role: 'Figure',
          alt: 'Simple site sketch showing the municipal depot entrance on the north side.',
          ops: `${palette.accent} rg 100 500 240 140 re f\n${palette.wash} rg 120 520 200 100 re f`,
        },
      ],
    }],
  })
  return {
    bytes: res.bytes,
    where: { object: res.pageObjs[0], path: 'Page[1]/Contents (no text-showing operators)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 17-003: Character code without a route to Unicode inside a Formula (UA1:7.7-2)
// ============================================================================

function case17_003_formulaToUnicodeGap(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedBody = new Map()
  const usedMath = new Map()

  const hdr = headerOps('FB', 'Bauamt Lindenfeld', 'Gebuehrenberechnung', bold, usedB)
  const intro = encodeBundledType0('Die Anschlussgebuehr richtet sich nach folgender Formel:', reg, usedBody)
  const formula = encodeBundledType0('G = A + B', reg, usedMath)

  const plusGid = reg.glyphForUnicode(0x002b)
  const mathToUni = [...usedMath.entries()].filter(([gid]) => !(fail && gid === plusGid))

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'LNDFXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'LNDFXX+NoticeLab-Regular', usedMap: usedBody })
  const fm = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'LNDMXX+NoticeLab-Regular',
    usedMap: usedMath,
    toUnicodeEntries: mathToUni,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Bauamt Lindenfeld | Gebuehrenberechnung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj, FM: fm.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'intro', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${intro}> Tj ET` },
        {
          id: 'eq1',
          role: 'Formula',
          alt: 'G equals A plus B',
          ops: `BT /FM 15 Tf ${palette.accent} rg 1 0 0 1 72 640 Tm <${formula}> Tj ET`,
        },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fm.toUnicodeObj, path: `Page[1]/Resources/Font/FM/ToUnicode (Formula element; missing code <${hex4(plusGid)}>)` },
    pairDeltaObjects: [fm.toUnicodeObj],
  }
}

function case17_003_formulaXObjectRange(fail) {
  // Different mechanism & context: Formula painted via a Form XObject on page 2,
  // using a beginbfrange ToUnicode CMap whose range ends one code short of the final glyph.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedBody = new Map()
  const usedMath = new Map()

  const hdr = headerOps('FB', 'Service des Eaux Montclair', 'Calcul du debit', bold, usedB)
  const p1 = encodeBundledType0('Voir la formule de calcul en page suivante.', reg, usedBody)
  const formula = encodeBundledType0('Q = v * s', reg, usedMath)

  const sortedMath = [...usedMath.entries()].sort((a, b) => a[0] - b[0])
  const lastEntry = sortedMath[sortedMath.length - 1]
  const toUniEntries = fail ? sortedMath.slice(0, -1) : sortedMath

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MNTCXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'MNTCXX+NoticeLab-Regular', usedMap: usedBody })
  const fm = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'MNTMXX+NoticeLab-Regular',
    usedMap: usedMath,
    toUnicodeEntries: toUniEntries,
    toUnicodeOpts: { useRange: true },
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 260 36] /Resources << /Font << /FM ${ref(fm.fontObj)} >> >>`,
    `BT /FM 15 Tf ${palette.accent} rg 1 0 0 1 8 10 Tm <${formula}> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Service des Eaux Montclair | Calcul du debit',
    lang: 'fr-CH',
    pagesSpec: [
      {
        fontRes: { FB: fb.fontObj, FR: fr.fontObj },
        blocks: [
          { id: 'mast', role: 'P', ops: hdr.mastOps },
          { id: 'title', role: 'H1', ops: hdr.titleOps },
          { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1}> Tj ET` },
        ],
      },
      {
        fontRes: {},
        xobjectRes: { FmEq: formObj },
        blocks: [
          {
            id: 'eq2',
            role: 'Formula',
            alt: 'Q equals v times s',
            ops: 'q 1 0 0 1 48 740 cm /FmEq Do Q',
          },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fm.toUnicodeObj, path: `Page[2]/Resources/XObject/FmEq/Resources/Font/FM/ToUnicode (Formula element; bfrange stops before <${hex4(lastEntry[0])}>)` },
    pairDeltaObjects: [fm.toUnicodeObj],
  }
}

function case17_003_inapplicableNoFormula() {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()
  const hdr = headerOps('FB', 'Gemeinde Dornbach', 'Markttage im Herbst', bold, usedB)
  const p1 = encodeBundledType0('Der Wochenmarkt findet jeden Samstag auf dem Dorfplatz statt.', reg, usedR)
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'DRNBXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'DRNBXX+NoticeLab-Regular', usedMap: usedR })
  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Dornbach | Markttage im Herbst',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1}> Tj ET` },
      ],
    }],
  })
  return {
    bytes: res.bytes,
    where: { object: res.structRoot, path: 'StructTreeRoot (no Formula element present)' },
    pairDeltaObjects: [],
  }
}

export function group1Cases() {
  return [
    {
      pairId: '10-001-tounicode-gap',
      condition: '10-001',
      mechanism: 'Type 0 composite font ToUnicode CMap omits one used character code',
      build: case10_001_tounicodeGap,
      whyPass: 'Every character code painted in the content stream appears in the Type 0 font ToUnicode CMap.',
      whyFail: 'The Type 0 font ToUnicode CMap omits the glyph code for lowercase g, leaving it without a Unicode mapping.',
      readerImpactPass: 'Screen readers and text extractors decode every character in the notice accurately.',
      readerImpactFail: 'Assistive technology drops or garbles every occurrence of the letter g in the notice.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '10-001-xobject-type3',
      condition: '10-001',
      mechanism: 'Type 3 font with custom non-AGL glyph names inside a page-2 Form XObject omits one code from ToUnicode',
      build: case10_001_formXObjectType3,
      whyPass: 'Both custom Type 3 glyph codes painted inside the page-2 Form XObject are mapped in ToUnicode.',
      whyFail: 'Code 0x42 (/k_beta) in the Form XObject Type 3 font has neither an Adobe Glyph List name nor a ToUnicode entry.',
      readerImpactPass: 'Text inside the embedded form graphics decodes to its intended letters.',
      readerImpactFail: 'The second character inside the Form XObject cannot be extracted or spoken as Unicode text.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-10-001-winansi-no-tounicode',
      condition: '10-001',
      expected: 'pass',
      control: true,
      mechanism: 'Non-symbolic TrueType font using WinAnsiEncoding without a ToUnicode CMap',
      build: case10_001_controlWinAnsiNoToUnicode,
      why: 'WinAnsiEncoding provides a standard Unicode route for a non-symbolic TrueType font even when no ToUnicode stream is present.',
      readerImpact: 'Screen readers map every WinAnsi character code to Unicode without needing a ToUnicode CMap.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'inapplicable-10-001-no-text',
      condition: '10-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Document with only vector graphics in a tagged Figure and no text-showing operators',
      build: case10_001_inapplicableNoText,
      why: 'No character codes are painted anywhere in the document, so character-to-Unicode mapping does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
    },
    {
      pairId: '17-003-formula-tounicode-gap',
      condition: '17-003',
      mechanism: 'Formula element text uses a dedicated Type 0 font whose ToUnicode CMap omits the plus sign',
      build: case17_003_formulaToUnicodeGap,
      whyPass: 'Every glyph inside the Formula marked-content sequence maps to Unicode via its ToUnicode CMap.',
      whyFail: 'The glyph code for the plus sign inside the Formula marked-content sequence is omitted from the formula font ToUnicode CMap.',
      readerImpactPass: 'Assistive technology can extract the exact Unicode characters of the formula in addition to its Alt text.',
      readerImpactFail: 'Character extraction inside the Formula element loses the plus operator.',
      alsoTriggers: [
        { condition: '10-001', reason: 'Matterhorn 17-003 cross-references 10-001: an unmapped character code inside a Formula is also a document-level unmapped character code.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '17-003-formula-xobject-bfrange',
      condition: '17-003',
      mechanism: 'Formula element on page 2 paints a Form XObject whose font ToUnicode beginbfrange ends one code short',
      build: case17_003_formulaXObjectRange,
      whyPass: 'The beginbfrange entries in the Form XObject formula font cover every character code painted inside the Formula element.',
      whyFail: 'The beginbfrange table in the Form XObject formula font stops before the highest character code used inside the Formula element.',
      readerImpactPass: 'All formula symbols inside the Form XObject map cleanly to Unicode.',
      readerImpactFail: 'The unmapped symbol inside the page-2 Formula Form XObject cannot be converted to Unicode.',
      alsoTriggers: [
        { condition: '10-001', reason: 'Matterhorn 17-003 cross-references 10-001: an unmapped character code inside a Formula is also a document-level unmapped character code.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'inapplicable-17-003-no-formula',
      condition: '17-003',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged notice containing prose paragraphs and headings with no Formula structure element',
      build: case17_003_inapplicableNoFormula,
      why: 'The document contains no Formula structure element, so formula-specific Unicode mapping does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'structure',
    },
  ]
}
