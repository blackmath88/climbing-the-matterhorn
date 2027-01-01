import {
  PDFDoc,
  palette,
  ref,
  getBundledFont,
  encodeBundledType0,
  embedType0,
  embedSimpleTrueType,
  assembleTaggedPDF,
  headerOps,
} from '../lib/pdf-writer.mjs'
import { buildOriginalTTF, makeOrigLatinGlyphs } from '../lib/orig-ttf.mjs'

const SYM_TO_UNI = [[65, 0x0041], [66, 0x0042], [67, 0x0043]]

// ============================================================================
// 31-024: Encoding entry is present in a symbolic TrueType font dictionary
// ============================================================================

function case31_024_symbolicWithEncodingName(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Buchholz', 'Piktogramm Legende', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymA',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: ['3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BCHHLZ+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'BCHHLZ+OrigSymA',
    flags: 4, // Symbolic
    encoding: fail ? '/WinAnsiEncoding' : null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Buchholz | Piktogramm Legende',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (ABC) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT (/Encoding present on symbolic TrueType)' },
    pairDeltaObjects: [ft.fontObj],
  }
}

function case31_024_symbolicWithEncodingDictXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Charmeyval', 'Legende des signes', bold, usedB)
  const p1 = encodeBundledType0('Signes conventionnels en page deux.', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymB',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: ['3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'CHRMYV+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'CHRMYV+OrigSymB',
    flags: 4,
    encoding: fail ? { baseEncoding: '/WinAnsiEncoding', differences: [65, '/A'], indirect: true } : null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Charmeyval | Legende des signes',
    lang: 'fr-CH',
    pagesSpec: [
      {
        fontRes: { FB: fb.fontObj },
        blocks: [
          { id: 'mast', role: 'P', ops: hdr.mastOps },
          { id: 'title', role: 'H1', ops: hdr.titleOps },
          { id: 'p1', role: 'P', ops: `BT /FB 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1}> Tj ET` },
        ],
      },
      {
        fontRes: {},
        xobjectRes: { Fm1: formObj },
        blocks: [
          { id: 'p2', role: 'P', ops: 'q 1 0 0 1 48 740 cm /Fm1 Do Q' },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.fontObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT (/Encoding dict present on symbolic TrueType)' },
    pairDeltaObjects: fail ? [ft.fontObj, ft.encObj] : [ft.fontObj],
    allowObjectCountDiff: true,
  }
}

function case31_024_inapplicableNonSymbolic() {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Buchholz', 'Allgemeine Mitteilung', bold, usedB)
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BCHHLZ+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'BCHHLZ+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
  })
  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Buchholz | Allgemeine Mitteilung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Nur nicht-symbolische Schriften enthalten.) Tj ET` },
      ],
    }],
  })
  return {
    bytes: res.bytes,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT (non-symbolic TrueType; symbolic rules do not apply)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-025: Embedded symbolic TrueType font program contains no cmap
// ============================================================================

function case31_025_noCmapTable(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Kaltbrunn', 'Zeichenerklaerung', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymNoCmapA',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? null : ['3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'KLTBRN+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'KLTBRN+OrigSymNoCmapA',
    flags: 4,
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Kaltbrunn | Zeichenerklaerung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (ABC) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 (SFNT omits cmap table)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_025_emptyCmapTableXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Villarsval', 'Symboles du plan', bold, usedB)
  const p1 = encodeBundledType0('Symboles en page deux.', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymNoCmapB',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? [] : ['3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'VLLRSV+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'VLLRSV+OrigSymNoCmapB',
    flags: 4,
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Villarsval | Symboles du plan',
    lang: 'fr-CH',
    pagesSpec: [
      {
        fontRes: { FB: fb.fontObj },
        blocks: [
          { id: 'mast', role: 'P', ops: hdr.mastOps },
          { id: 'title', role: 'H1', ops: hdr.titleOps },
          { id: 'p1', role: 'P', ops: `BT /FB 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1}> Tj ET` },
        ],
      },
      {
        fontRes: {},
        xobjectRes: { Fm1: formObj },
        blocks: [
          { id: 'p2', role: 'P', ops: 'q 1 0 0 1 48 740 cm /Fm1 Do Q' },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.ffObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT/FontDescriptor/FontFile2 (cmap table has 0 subtables)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

// ============================================================================
// 31-026: Symbolic TrueType has >1 cmap subtables, none is (3,0) Symbol cmap
// ============================================================================

function case31_026_twoCmapsNoSymbol(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Bergdorf', 'Wanderweg Zeichen', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymMultiA',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? ['1,0', '3,1'] : ['1,0', '3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRGDRF+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'BRGDRF+OrigSymMultiA',
    flags: 4,
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Bergdorf | Wanderweg Zeichen',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (ABC) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 (2 cmaps (1,0)+(3,1), missing (3,0))' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_026_threeCmapsNoSymbolPage2(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Orbeval', 'Balisage sentiers', bold, usedB)
  const p1 = encodeBundledType0('Balises en page deux.', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymMultiB',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? ['0,3', '1,0', '3,1'] : ['0,3', '1,0', '3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ORBVLL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'ORBVLL+OrigSymMultiB',
    flags: 4,
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Orbeval | Balisage sentiers',
    lang: 'fr-CH',
    pagesSpec: [
      {
        fontRes: { FB: fb.fontObj },
        blocks: [
          { id: 'mast', role: 'P', ops: hdr.mastOps },
          { id: 'title', role: 'H1', ops: hdr.titleOps },
          { id: 'p1', role: 'P', ops: `BT /FB 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${p1}> Tj ET` },
        ],
      },
      {
        fontRes: { FT: ft.fontObj },
        blocks: [
          { id: 'p2', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm (ABC) Tj ET` },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.ffObj, path: 'Page[2]/Resources/Font/FT/FontDescriptor/FontFile2 (3 cmaps without (3,0))' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_026_controlSingleNonSymbolCmap() {
  // Hard control: symbolic TrueType with EXACTLY ONE cmap subtable ((1,0), NOT (3,0)).
  // Matterhorn 31-026 fails only when there is MORE THAN ONE cmap and none is (3,0)!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Bergdorf', 'Schilderuebersicht', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymOne',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: ['1,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRGDRF+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'BRGDRF+OrigSymOne',
    flags: 4,
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: SYM_TO_UNI,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Bergdorf | Schilderuebersicht',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (ABC) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 (single (1,0) cmap; valid)' },
    pairDeltaObjects: [],
  }
}

export function group6Cases() {
  return [
    {
      pairId: '31-024-symbolic-encoding-name',
      condition: '31-024',
      mechanism: 'Symbolic TrueType font dictionary includes /Encoding /WinAnsiEncoding',
      build: case31_024_symbolicWithEncodingName,
      whyPass: 'The symbolic TrueType font dictionary omits /Encoding as required.',
      whyFail: 'The symbolic TrueType font dictionary illegally includes /Encoding /WinAnsiEncoding.',
      readerImpactPass: 'Symbolic character codes resolve directly through the embedded (3,0) cmap.',
      readerImpactFail: 'Adding /Encoding to a symbolic TrueType font conflicts with PDF/UA-1 symbolic lookup rules.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-024-symbolic-encoding-dict-xobject',
      condition: '31-024',
      mechanism: 'Page-2 Form XObject symbolic TrueType font includes an indirect Encoding dictionary',
      build: case31_024_symbolicWithEncodingDictXObject,
      whyPass: 'The Form XObject symbolic TrueType font omits /Encoding.',
      whyFail: 'The Form XObject symbolic TrueType font includes an indirect /Encoding dictionary.',
      readerImpactPass: 'Symbolic glyphs inside the Form XObject use the embedded (3,0) cmap cleanly.',
      readerImpactFail: 'Checkers that skip Form XObject fonts or only flag Encoding names miss the forbidden dictionary.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'inapplicable-31-024-non-symbolic',
      condition: '31-024',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Document with only non-symbolic TrueType and Type 0 fonts (no symbolic TrueType font)',
      build: case31_024_inapplicableNonSymbolic,
      why: 'No symbolic TrueType font is present, so symbolic TrueType Encoding rules do not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-025-symbolic-missing-cmap',
      condition: '31-025',
      mechanism: 'Symbolic TrueType font program omits the SFNT cmap table altogether',
      build: case31_025_noCmapTable,
      whyPass: 'The embedded symbolic TrueType font includes a (3,0) cmap subtable.',
      whyFail: 'The embedded symbolic TrueType font program contains no cmap table at all.',
      readerImpactPass: 'Symbolic character codes resolve cleanly via the (3,0) cmap.',
      readerImpactFail: 'Without any cmap table, a PDF reader cannot map character codes to symbolic glyph outlines.',
      alsoTriggers: [
        { condition: '31-011', reason: 'Without a cmap table, glyphs cannot be resolved from the font program.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-025-symbolic-empty-cmap-xobject',
      condition: '31-025',
      mechanism: 'Page-2 Form XObject symbolic TrueType font has a cmap table header with zero subtables',
      build: case31_025_emptyCmapTableXObject,
      whyPass: 'The Form XObject symbolic TrueType font contains a (3,0) cmap subtable.',
      whyFail: 'The Form XObject symbolic TrueType font has a cmap table with zero encoding records.',
      readerImpactPass: 'Form XObject symbolic glyphs resolve through the (3,0) cmap.',
      readerImpactFail: 'Checkers that only test whether a cmap tag exists in the SFNT directory miss a 0-subtable cmap.',
      alsoTriggers: [
        { condition: '31-011', reason: 'An empty cmap table cannot resolve rendered glyphs.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-026-two-cmaps-no-symbol',
      condition: '31-026',
      mechanism: 'Symbolic TrueType font contains two cmap subtables ((1,0) and (3,1)) but no (3,0) Symbol cmap',
      build: case31_026_twoCmapsNoSymbol,
      whyPass: 'The two-cmap symbolic TrueType font includes a (3,0) Microsoft Symbol cmap.',
      whyFail: 'The symbolic TrueType font has two cmaps ((1,0) and (3,1)), neither of which is (3,0).',
      readerImpactPass: 'Readers unambiguously select the (3,0) Microsoft Symbol cmap.',
      readerImpactFail: 'With multiple cmaps and no (3,0) subtable, symbolic character code lookup is ambiguous.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-026-three-cmaps-no-symbol-page2',
      condition: '31-026',
      mechanism: 'Page-2 symbolic TrueType font contains three cmap subtables ((0,3), (1,0), (3,1)) and no (3,0)',
      build: case31_026_threeCmapsNoSymbolPage2,
      whyPass: 'The page-2 three-cmap symbolic TrueType font includes a (3,0) Microsoft Symbol cmap.',
      whyFail: 'The page-2 symbolic TrueType font has three cmaps ((0,3), (1,0), (3,1)) with no (3,0) subtable.',
      readerImpactPass: 'Page-2 symbolic font disambiguates multi-cmap lookup via (3,0).',
      readerImpactFail: 'Multiple non-symbol cmaps on a symbolic TrueType font violate PDF/UA-1.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-026-single-non-symbol-cmap',
      condition: '31-026',
      expected: 'pass',
      control: true,
      mechanism: 'Symbolic TrueType font containing exactly one cmap subtable ((1,0), not (3,0))',
      build: case31_026_controlSingleNonSymbolCmap,
      why: 'Matterhorn 31-026 requires a (3,0) cmap only when the symbolic TrueType font contains more than one cmap.',
      readerImpact: 'With a single cmap subtable, there is no ambiguity about which cmap to use.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
