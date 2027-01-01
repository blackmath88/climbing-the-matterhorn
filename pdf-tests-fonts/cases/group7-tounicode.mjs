import {
  PDFDoc,
  palette,
  ref,
  arr,
  hex4,
  getBundledFont,
  encodeBundledType0,
  embedType0,
  embedSimpleTrueType,
  assembleTaggedPDF,
  headerOps,
} from '../lib/pdf-writer.mjs'
import { buildOriginalTTF, makeOrigLatinGlyphs } from '../lib/orig-ttf.mjs'
import { buildOriginalType1 } from '../lib/orig-type1.mjs'

// ============================================================================
// 31-027: Font dictionary omits ToUnicode and no permitted exemption applies
// ============================================================================

function case31_027_type0IdentityNoToUnicode(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Hochdorf', 'Steuertermin 2027', bold, usedB)
  const line = encodeBundledType0('Die Steuererklaerung ist bis 31. Maerz einzureichen.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HCHDRF+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'HCHDRF+NoticeLab-Regular',
    usedMap: usedR,
    toUnicodeEntries: fail ? null : undefined,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Hochdorf | Steuertermin 2027',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${line}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fr.fontObj, path: 'Page[1]/Resources/Font/FR (Type 0 Adobe-Identity-0 missing /ToUnicode)' },
    pairDeltaObjects: fail ? [fr.fontObj] : [fr.fontObj, fr.toUnicodeObj],
    allowObjectCountDiff: true,
  }
}

function case31_027_symbolicTrueTypeNoToUnicodeXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Morgesval', 'Indicateurs locaux', bold, usedB)
  const p1 = encodeBundledType0('Codes symboliques en page deux.', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigSymNoUni',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: ['3,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MRGSVL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'MRGSVL+OrigSymNoUni',
    flags: 4, // Symbolic TrueType -> NOT exempt from 31-027!
    encoding: null,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    toUnicodeEntries: fail ? null : [[65, 0x0041], [66, 0x0042], [67, 0x0043]],
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Morgesval | Indicateurs locaux',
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
    where: { object: ft.fontObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT (symbolic TrueType missing /ToUnicode)' },
    pairDeltaObjects: fail ? [ft.fontObj] : [ft.fontObj, ft.toUnicodeObj],
    allowObjectCountDiff: true,
  }
}

function case31_027_controlType1AglNoToUnicode() {
  // Hard control: Type 1 font with custom Encoding dictionary (not WinAnsi/MacRoman/MacExpert)
  // whose referenced glyph names (/A, /B, /C) are all in the Adobe Glyph List, and NO ToUnicode.
  // Exempt under the second bullet of Matterhorn 31-027!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Hochdorf', 'Wahlzettel Muster', bold, usedB)

  const glyphs = [
    { name: 'A', code: 1, width: 520 },
    { name: 'B', code: 2, width: 520 },
    { name: 'C', code: 3, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigT1Agl', glyphs })
  const ffObj = pdf.addStream(`/Length1 ${t1.length1} /Length2 ${t1.length2} /Length3 ${t1.length3}`, t1.bytes)
  const fdObj = pdf.add(
    `<< /Type /FontDescriptor /FontName /HCHDRF+OrigT1Agl /Flags 32 /FontBBox [0 -200 800 800]` +
      ` /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /FontFile ${ref(ffObj)} >>`,
  )
  const widthsObj = pdf.add('[520 520 520]')
  const encObj = pdf.add('<< /Type /Encoding /Differences [1 /A /B /C] >>')
  const f1Obj = pdf.add(
    `<< /Type /Font /Subtype /Type1 /BaseFont /HCHDRF+OrigT1Agl /FirstChar 1 /LastChar 3` +
      ` /Widths ${ref(widthsObj)} /FontDescriptor ${ref(fdObj)} /Encoding ${ref(encObj)} >>`,
  )
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HCHDRF+NoticeLab-Bold', usedMap: usedB })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Hochdorf | Wahlzettel Muster',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, F1: f1Obj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <010203> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: f1Obj, path: 'Page[1]/Resources/Font/F1 (Type 1 custom Differences with AGL names; no ToUnicode required)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-028: One or more Unicode values in ToUnicode CMap are zero (U+0000)
// ============================================================================

function case31_028_bfcharZero(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Seetal', 'Badereglement', bold, usedB)
  const line = encodeBundledType0('Das Strandbad oeffnet taeglich um neun Uhr.', reg, usedR)
  const sGid = reg.glyphForUnicode(0x0053) // 'S'
  const toUni = [...usedR.entries()].map(([g, u]) => [g, fail && g === sGid ? 0x0000 : u])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'SEETAL+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'SEETAL+NoticeLab-Regular',
    usedMap: usedR,
    toUnicodeEntries: toUni,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Seetal | Badereglement',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${line}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fr.toUnicodeObj, path: `Page[1]/Resources/Font/FR/ToUnicode (bfchar <${hex4(sGid)}> -> <0000>)` },
    pairDeltaObjects: [fr.toUnicodeObj],
  }
}

function case31_028_bfrangeZeroXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Lacleman', 'Reglement de plage', bold, usedB)
  const p1 = encodeBundledType0('Horaires en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigZeroRng', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const toUni = fail ? [[2, 0x0000], [3, 0x0042]] : [[2, 0x0041], [3, 0x0042]]

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'LCLMNN+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'LCLMNN+OrigZeroRng',
    usedMap: usedO,
    toUnicodeEntries: toUni,
    toUnicodeOpts: { useRange: true },
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Lacleman | Reglement de plage',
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
    where: { object: fo.toUnicodeObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/ToUnicode (bfrange maps <0002> -> <0000>)' },
    pairDeltaObjects: [fo.toUnicodeObj],
  }
}

// ============================================================================
// 31-029: One or more Unicode values in ToUnicode CMap are U+FEFF or U+FFFE
// ============================================================================

function case31_029_feffDirect(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Hofstetten', 'Gemeindeversammlung', bold, usedB)
  const line = encodeBundledType0('Die Versammlung beginnt um 20:00 Uhr im Gemeindesaal.', reg, usedR)
  const vGid = reg.glyphForUnicode(0x0056) // 'V'
  const toUni = [...usedR.entries()].map(([g, u]) => [g, fail && g === vGid ? 0xfeff : u])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HFSTTN+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'HFSTTN+NoticeLab-Regular',
    usedMap: usedR,
    toUnicodeEntries: toUni,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Hofstetten | Gemeindeversammlung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${line}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fr.toUnicodeObj, path: `Page[1]/Resources/Font/FR/ToUnicode (bfchar <${hex4(vGid)}> -> <FEFF>)` },
    pairDeltaObjects: [fr.toUnicodeObj],
  }
}

function case31_029_fffeXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Valcourt', 'Assemblee communale', bold, usedB)
  const p1 = encodeBundledType0('Ordre du jour en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigFffe', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const toUni = fail ? [[2, 0x0041], [3, 0xfffe]] : [[2, 0x0041], [3, 0x0042]]

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'VLCRTT+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'VLCRTT+OrigFffe',
    usedMap: usedO,
    toUnicodeEntries: toUni,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Valcourt | Assemblee communale',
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
    where: { object: fo.toUnicodeObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/ToUnicode (bfchar <0003> -> <FFFE>)' },
    pairDeltaObjects: [fo.toUnicodeObj],
  }
}

function case31_029_controlBomInStringsOnly() {
  // Hard control: UTF-16BE BOM <FEFF...> appears legitimately in Info /Title, XMP xpacket, and /Alt,
  // while ToUnicode maps only ordinary Unicode scalars (no U+FEFF or U+FFFE in ToUnicode).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Hofstetten', 'Protokoll Einsicht', bold, usedB)
  const line = encodeBundledType0('Das Protokoll liegt ab Montag auf der Kanzlei auf.', reg, usedR)
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HFSTTN+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'HFSTTN+NoticeLab-Regular', usedMap: usedR })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Hofstetten | Protokoll Einsicht',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${line}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: fr.toUnicodeObj, path: 'Page[1]/Resources/Font/FR/ToUnicode (clean ToUnicode; FEFF appears only in UTF-16BE metadata strings)' },
    pairDeltaObjects: [],
  }
}

export function group7Cases() {
  return [
    {
      pairId: '31-027-type0-identity-no-tounicode',
      condition: '31-027',
      mechanism: 'Type 0 Adobe-Identity-0 font omits /ToUnicode without qualifying for any 31-027 exemption',
      build: case31_027_type0IdentityNoToUnicode,
      whyPass: 'The Type 0 Adobe-Identity-0 font supplies a complete /ToUnicode CMap.',
      whyFail: 'The Type 0 Adobe-Identity-0 font omits /ToUnicode and is not one of the four Adobe CJK collections.',
      readerImpactPass: 'Assistive technology decodes every glyph via the /ToUnicode CMap.',
      readerImpactFail: 'Without /ToUnicode, character codes in an Adobe-Identity-0 font cannot be mapped to Unicode.',
      alsoTriggers: [
        { condition: '10-001', reason: 'Omitting /ToUnicode on a non-exempt Adobe-Identity-0 Type 0 font leaves its character codes unmappable to Unicode.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-027-symbolic-tt-no-tounicode-xobject',
      condition: '31-027',
      mechanism: 'Page-2 Form XObject symbolic TrueType font omits /ToUnicode (symbolic TrueType is not exempt)',
      build: case31_027_symbolicTrueTypeNoToUnicodeXObject,
      whyPass: 'The Form XObject symbolic TrueType font supplies a /ToUnicode CMap.',
      whyFail: 'The Form XObject symbolic TrueType font omits /ToUnicode and does not qualify for the non-symbolic TrueType exemption.',
      readerImpactPass: 'Symbolic glyphs inside the Form XObject map cleanly to Unicode.',
      readerImpactFail: 'Symbolic TrueType codes without /ToUnicode cannot be extracted as Unicode text.',
      alsoTriggers: [
        { condition: '10-001', reason: 'Without /ToUnicode, character codes in a symbolic TrueType font have no Unicode route.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-027-type1-agl-no-tounicode',
      condition: '31-027',
      expected: 'pass',
      control: true,
      mechanism: 'Type 1 font with custom Differences encoding using only Adobe Glyph List names and no /ToUnicode',
      build: case31_027_controlType1AglNoToUnicode,
      why: 'Matterhorn 31-027 exempts Type 1 fonts whose referenced glyph names all appear in the Adobe Glyph List.',
      readerImpact: 'Screen readers derive Unicode values directly from the Adobe Glyph List names /A, /B, /C.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-028-bfchar-zero',
      condition: '31-028',
      mechanism: 'Type 0 ToUnicode beginbfchar maps a used glyph code to U+0000',
      build: case31_028_bfcharZero,
      whyPass: 'Every beginbfchar entry in the ToUnicode CMap maps to a non-zero Unicode scalar value.',
      whyFail: 'The ToUnicode beginbfchar entry for capital S maps to <0000> (U+0000).',
      readerImpactPass: 'Text extraction produces valid Unicode characters with no NUL bytes.',
      readerImpactFail: 'Mapping a visible character to U+0000 injects a NUL character that truncates or corrupts extracted text.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-028-bfrange-zero-xobject',
      condition: '31-028',
      mechanism: 'Page-2 Form XObject Type 0 ToUnicode beginbfrange maps a used code to U+0000',
      build: case31_028_bfrangeZeroXObject,
      whyPass: 'All beginbfrange targets in the Form XObject ToUnicode CMap are valid non-zero Unicode values.',
      whyFail: 'A beginbfrange entry inside the Form XObject ToUnicode CMap maps code <0002> to <0000>.',
      readerImpactPass: 'Form XObject text decodes cleanly without NUL values.',
      readerImpactFail: 'Checkers that inspect only beginbfchar or skip Form XObjects miss the U+0000 bfrange target.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-029-feff-direct',
      condition: '31-029',
      mechanism: 'Type 0 ToUnicode beginbfchar maps a used glyph code to U+FEFF (byte-order mark)',
      build: case31_029_feffDirect,
      whyPass: 'The ToUnicode CMap maps capital V to <0056> with no byte-order mark targets.',
      whyFail: 'The ToUnicode CMap maps capital V to <FEFF> (U+FEFF).',
      readerImpactPass: 'Extracted text contains no spurious byte-order mark characters.',
      readerImpactFail: 'Mapping a character to U+FEFF injects a forbidden byte-order mark into extracted text.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-029-fffe-xobject',
      condition: '31-029',
      mechanism: 'Page-2 Form XObject Type 0 ToUnicode beginbfchar maps a glyph code to U+FFFE (reversed BOM)',
      build: case31_029_fffeXObject,
      whyPass: 'The Form XObject ToUnicode CMap maps code <0003> to <0042> (B).',
      whyFail: 'The Form XObject ToUnicode CMap maps code <0003> to <FFFE> (U+FFFE).',
      readerImpactPass: 'Form XObject text extracts as valid Unicode letters.',
      readerImpactFail: 'Mapping a glyph to the non-character U+FFFE corrupts Unicode text extraction.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-029-bom-in-strings-only',
      condition: '31-029',
      expected: 'pass',
      control: true,
      mechanism: 'Valid UTF-16BE <FEFF...> BOM prefixes in Info and XMP metadata while ToUnicode contains no FEFF/FFFE',
      build: case31_029_controlBomInStringsOnly,
      why: 'UTF-16BE byte-order marks are required in PDF Unicode strings and XMP headers; 31-029 forbids U+FEFF/U+FFFE only inside ToUnicode CMaps.',
      readerImpact: 'Metadata and body text both decode cleanly.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
