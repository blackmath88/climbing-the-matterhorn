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
  buildToUnicodeCMap,
  assembleTaggedPDF,
  headerOps,
} from '../lib/pdf-writer.mjs'
import { buildOriginalTTF, makeOrigLatinGlyphs } from '../lib/orig-ttf.mjs'
import { buildOriginalType1 } from '../lib/orig-type1.mjs'

function embedType1(pdf, {
  fontName = 'ORIGT1+OrigTypeOne',
  t1,
  firstChar = 32,
  lastChar = 90,
  widths,
  encoding = '/WinAnsiEncoding',
  charSet = null, // string e.g. '/space/A/B' or null to omit
  indirectCharSet = false,
  toUnicodeEntries = null,
} = {}) {
  const ffObj = pdf.addStream(`/Length1 ${t1.length1} /Length2 ${t1.length2} /Length3 ${t1.length3}`, t1.bytes)
  let charSetObj = null
  let charSetEntry = ''
  if (charSet !== null) {
    if (indirectCharSet) {
      charSetObj = pdf.add(`(${charSet})`)
      charSetEntry = `/CharSet ${ref(charSetObj)}`
    } else {
      charSetEntry = `/CharSet (${charSet})`
    }
  }
  const fdObj = pdf.add(
    `<< /Type /FontDescriptor /FontName /${fontName} /Flags 32 /FontBBox [0 -200 800 800]` +
      ` /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /FontFile ${ref(ffObj)}` +
      (charSetEntry ? ' ' + charSetEntry : '') +
      ' >>',
  )
  const widthsObj = pdf.add(arr(widths))
  let toUniObj = null
  if (toUnicodeEntries) {
    toUniObj = pdf.addStream('', buildToUnicodeCMap(toUnicodeEntries, { codeBytes: 1 }))
  }
  const fontObj = pdf.add(
    `<< /Type /Font /Subtype /Type1 /BaseFont /${fontName} /FirstChar ${firstChar} /LastChar ${lastChar}` +
      ` /Widths ${ref(widthsObj)} /FontDescriptor ${ref(fdObj)} /Encoding ${encoding}` +
      (toUniObj ? ` /ToUnicode ${ref(toUniObj)}` : '') +
      ' >>',
  )
  return { fontObj, fdObj, ffObj, widthsObj, charSetObj, toUniObj }
}

function makeSimpleT1Widths(glyphs, firstChar, lastChar) {
  const byCode = new Map(glyphs.map(g => [g.code, g.width]))
  return Array.from({ length: lastChar - firstChar + 1 }, (_, i) => byCode.get(firstChar + i) ?? 500)
}

// ============================================================================
// 31-012: Type 1 CharSet omits a glyph present in the embedded font program
// ============================================================================

function case31_012_missingUsedGlyph(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Steinbach', 'Zonenplan Auskunft', bold, usedB)

  const glyphs = [
    { name: 'space', code: 32, width: 280, empty: true },
    { name: 'A', code: 65, width: 520 },
    { name: 'B', code: 66, width: 520 },
    { name: 'C', code: 67, width: 520 },
    { name: 'D', code: 68, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigSteinOne', glyphs })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'STNBCH+NoticeLab-Bold', usedMap: usedB })
  const f1 = embedType1(pdf, {
    fontName: 'STNBCH+OrigSteinOne',
    t1,
    firstChar: 32,
    lastChar: 68,
    widths: makeSimpleT1Widths(glyphs, 32, 68),
    charSet: fail ? '/space/A/B/C' : '/space/A/B/C/D',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Steinbach | Zonenplan Auskunft',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, F1: f1.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (A B C D) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: f1.fdObj, path: 'Page[1]/Resources/Font/F1/FontDescriptor/CharSet (missing /D)' },
    pairDeltaObjects: [f1.fdObj],
  }
}

function case31_012_missingUnusedInXObject(fail) {
  // Different mechanism & context: glyph /E is present in the Type 1 font program (inside a page-2 Form XObject)
  // even though /E is NOT painted in the content stream; CharSet still must list every glyph in the font program!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Belmont', 'Secteurs de vote', bold, usedB)
  const p1 = encodeBundledType0('Codes des bureaux en page suivante.', bold, usedB)

  const glyphs = [
    { name: 'space', code: 32, width: 280, empty: true },
    { name: 'A', code: 65, width: 520 },
    { name: 'B', code: 66, width: 520 },
    { name: 'E', code: 69, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigBelmont', glyphs })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BLMNTT+NoticeLab-Bold', usedMap: usedB })
  const f1 = embedType1(pdf, {
    fontName: 'BLMNTT+OrigBelmont',
    t1,
    firstChar: 32,
    lastChar: 69,
    widths: makeSimpleT1Widths(glyphs, 32, 69),
    charSet: fail ? '/space/A/B' : '/space/A/B/E',
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /F1 ${ref(f1.fontObj)} >> >>`,
    `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (A B) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Belmont | Secteurs de vote',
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
    where: { object: f1.fdObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/F1/FontDescriptor/CharSet (missing unused /E)' },
    pairDeltaObjects: [f1.fdObj],
  }
}

function case31_012_controlNoCharSet() {
  // Hard control: embedded Type 1 font without a /CharSet entry (permitted; 31-012/31-013 only apply when CharSet is present).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Steinbach', 'Wahlkreis Uebersicht', bold, usedB)

  const glyphs = [
    { name: 'space', code: 32, width: 280, empty: true },
    { name: 'A', code: 65, width: 520 },
    { name: 'B', code: 66, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigNoCS', glyphs })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'STNBCH+NoticeLab-Bold', usedMap: usedB })
  const f1 = embedType1(pdf, {
    fontName: 'STNBCH+OrigNoCS',
    t1,
    firstChar: 32,
    lastChar: 66,
    widths: makeSimpleT1Widths(glyphs, 32, 66),
    charSet: null,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Steinbach | Wahlkreis Uebersicht',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, F1: f1.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (A B) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: f1.fdObj, path: 'Page[1]/Resources/Font/F1/FontDescriptor (no /CharSet entry; valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-013: Type 1 CharSet lists a glyph not present in the embedded font program
// ============================================================================

function case31_013_extraGlyphDirect(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Kanderau', 'Hallenbelegung', bold, usedB)

  const glyphs = [
    { name: 'space', code: 32, width: 280, empty: true },
    { name: 'A', code: 65, width: 520 },
    { name: 'B', code: 66, width: 520 },
    { name: 'C', code: 67, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigKander', glyphs })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'KNDRAU+NoticeLab-Bold', usedMap: usedB })
  const f1 = embedType1(pdf, {
    fontName: 'KNDRAU+OrigKander',
    t1,
    firstChar: 32,
    lastChar: 67,
    widths: makeSimpleT1Widths(glyphs, 32, 67),
    charSet: fail ? '/space/A/B/C/Z' : '/space/A/B/C',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Kanderau | Hallenbelegung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, F1: f1.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (A B C) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: f1.fdObj, path: 'Page[1]/Resources/Font/F1/FontDescriptor/CharSet (extra absent /Z)' },
    pairDeltaObjects: [f1.fdObj],
  }
}

function case31_013_extraGlyphIndirectPage2(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Lancyval', 'Salles communales', bold, usedB)
  const p1 = encodeBundledType0('Liste des salles en page deux.', bold, usedB)

  const glyphs = [
    { name: 'space', code: 32, width: 280, empty: true },
    { name: 'A', code: 65, width: 520 },
    { name: 'B', code: 66, width: 520 },
  ]
  const t1 = buildOriginalType1({ fontName: 'OrigLancy', glyphs })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'LNCYVL+NoticeLab-Bold', usedMap: usedB })
  const f1 = embedType1(pdf, {
    fontName: 'LNCYVL+OrigLancy',
    t1,
    firstChar: 32,
    lastChar: 66,
    widths: makeSimpleT1Widths(glyphs, 32, 66),
    charSet: fail ? '/space/A/B/Q' : '/space/A/B',
    indirectCharSet: true,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Lancyval | Salles communales',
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
        fontRes: { F1: f1.fontObj },
        blocks: [
          { id: 'p2', role: 'P', ops: `BT /F1 14 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm (A B) Tj ET` },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: f1.charSetObj, path: 'Page[2]/Resources/Font/F1/FontDescriptor/CharSet (indirect string with absent /Q)' },
    pairDeltaObjects: [f1.charSetObj],
  }
}

// ============================================================================
// 31-014: CIDSet stream omits a glyph present in the embedded CID font program
// ============================================================================

function case31_014_cidsetMissingBit(fail) {
  // Original TTF has 5 glyphs (CIDs 0..4): .notdef, space, A, B, C.
  // Complete CIDSet bitmask = 0b11111000 = 0xF8. Fail omits CID 4 -> 0xF0.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Eschenau', 'Baugesuche Liste', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigCidA', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042], [4, 0x0043]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ESCHAU+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'ESCHAU+OrigCidA',
    usedMap: usedO,
    cidSet: Buffer.from([fail ? 0xf0 : 0xf8]),
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Eschenau | Baugesuche Liste',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FO: fo.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <000200030004> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fo.cidSetObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/FontDescriptor/CIDSet (bit 4 cleared)' },
    pairDeltaObjects: [fo.cidSetObj],
  }
}

function case31_014_cidsetTruncatedXObject(fail) {
  // 10 glyphs (CIDs 0..9) -> requires 2 bytes [0xFF, 0xC0]. Fail truncates CIDSet to 1 byte [0xFF].
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Chavanne', 'Permis de construire', bold, usedB)
  const p1 = encodeBundledType0('References en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigCidB', glyphs: makeOrigLatinGlyphs(' ABCDEFGH') }) // 10 glyphs (0..9)
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'CHVNNE+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'CHVNNE+OrigCidB',
    usedMap: usedO,
    cidSet: fail ? Buffer.from([0xff]) : Buffer.from([0xff, 0xc0]),
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Chavanne | Permis de construire',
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
    where: { object: fo.cidSetObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/DescendantFonts[0]/FontDescriptor/CIDSet (truncated to 1 byte)' },
    pairDeltaObjects: [fo.cidSetObj],
  }
}

function case31_014_controlNoCidSet() {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Eschenau', 'Termine Gemeinderat', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigNoCidSet', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ESCHAU+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'ESCHAU+OrigNoCidSet',
    usedMap: usedO,
    cidSet: null,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Eschenau | Termine Gemeinderat',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FO: fo.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <00020003> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: fo.fdObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/FontDescriptor (no /CIDSet entry; valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-015: CIDSet stream lists a glyph not present in the embedded CID font
// ============================================================================

function case31_015_cidsetExtraBit(fail) {
  // 5 glyphs (CIDs 0..4) -> valid 0xF8; fail sets bit 5 -> 0xFC.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Maienfeld', 'Wasserqualitaet', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigCidC', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MFLDSS+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'MFLDSS+OrigCidC',
    usedMap: usedO,
    cidSet: Buffer.from([fail ? 0xfc : 0xf8]),
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Maienfeld | Wasserqualitaet',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FO: fo.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <00020003> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: fo.cidSetObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/FontDescriptor/CIDSet (bit 5 set for 5-glyph font)' },
    pairDeltaObjects: [fo.cidSetObj],
  }
}

function case31_015_cidsetExtraByteXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Rosieres', 'Qualite de eau', bold, usedB)
  const p1 = encodeBundledType0('Resultat analyse en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigCidD', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'RSRSSS+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'RSRSSS+OrigCidD',
    usedMap: usedO,
    cidSet: fail ? Buffer.from([0xf8, 0x80]) : Buffer.from([0xf8]),
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Rosieres | Qualite de eau',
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
    where: { object: fo.cidSetObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/DescendantFonts[0]/FontDescriptor/CIDSet (trailing byte sets CID 8)' },
    pairDeltaObjects: [fo.cidSetObj],
  }
}

// ============================================================================
// 31-016: Widths in font dictionary and font program differ by > 1/1000 unit
// ============================================================================

function case31_016_type0ToleranceBoundary(fail) {
  // Original TTF upem=1000, glyph 'A' (GID 2) has hmtx width = 520.
  // Pass: /W gives 520.9 (diff 0.9 <= 1, just inside tolerance).
  // Fail: /W gives 521.1 (diff 1.1 > 1, just outside tolerance).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Buchsberg', 'Gebuehrenordnung', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigWidthA', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const widthsOverride = new Map([[2, fail ? 521.1 : 520.9]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BCHBRG+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'BCHBRG+OrigWidthA',
    usedMap: usedO,
    widthsOverride,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Buchsberg | Gebuehrenordnung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FO: fo.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <00020003> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: fo.cidObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/W (CID 2 width 521.1 vs hmtx 520)' },
    pairDeltaObjects: [fo.cidObj],
  }
}

function case31_016_simpleTrueTypeXObject(fail) {
  // Different mechanism & context: Simple TrueType /Widths array inside a page-2 Form XObject.
  // Glyph 'B' (code 66) has hmtx width 520. Pass: 519 (diff 1.0, exact boundary). Fail: 518 (diff 2.0 > 1).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Merval', 'Tarifs communaux', bold, usedB)
  const p1 = encodeBundledType0('Categories tarifaires en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigWidthB', glyphs: makeOrigLatinGlyphs(' ABC') })
  const firstChar = 65, lastChar = 67
  const widths = [520, fail ? 518 : 519, 520]

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MRVLAA+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'MRVLAA+OrigWidthB',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    firstChar,
    lastChar,
    widths,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Merval | Tarifs communaux',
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
    where: { object: ft.widthsObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT/Widths (code 66 width 518 vs hmtx 520)' },
    pairDeltaObjects: [ft.widthsObj],
  }
}

function case31_016_controlExactBoundaryOne() {
  // Hard control: difference is EXACTLY 1/1000 unit (521 vs 520). Matterhorn 31-016 fails only when > 1/1000.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Buchsberg', 'Marktordnung', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigWidthC', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const widthsOverride = new Map([[2, 521]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BCHBRG+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'BCHBRG+OrigWidthC',
    usedMap: usedO,
    widthsOverride,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Buchsberg | Marktordnung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FO: fo.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <00020003> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: fo.cidObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/W (exact 1/1000 difference: 521 vs 520)' },
    pairDeltaObjects: [],
  }
}

export function group4Cases() {
  return [
    {
      pairId: '31-012-charset-missing-used',
      condition: '31-012',
      mechanism: 'Type 1 FontDescriptor CharSet string omits a glyph (/D) present in the embedded Type 1 font program',
      build: case31_012_missingUsedGlyph,
      whyPass: 'CharSet lists every non-.notdef glyph present in the embedded Type 1 font program.',
      whyFail: 'CharSet omits /D even though /D is present in the embedded Type 1 font program.',
      readerImpactPass: 'Font subset metadata accurately reflects all glyphs in the Type 1 font.',
      readerImpactFail: 'Tools relying on CharSet believe /D is absent from the embedded Type 1 subset.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-012-charset-missing-unused-xobject',
      condition: '31-012',
      mechanism: 'Page-2 Form XObject Type 1 CharSet omits an unused glyph (/E) that is still present in the font program',
      build: case31_012_missingUnusedInXObject,
      whyPass: 'CharSet lists /E alongside /space, /A, and /B, matching all glyphs in the Type 1 font program.',
      whyFail: 'CharSet omits /E, which is present in the embedded Type 1 font program even though unpainted.',
      readerImpactPass: 'CharSet matches the complete glyph inventory of the embedded font program.',
      readerImpactFail: 'Checkers that compare CharSet only against painted text miss the omitted font-program glyph.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-012-no-charset',
      condition: '31-012',
      expected: 'pass',
      control: true,
      mechanism: 'Embedded Type 1 font whose FontDescriptor omits the optional CharSet entry completely',
      build: case31_012_controlNoCharSet,
      why: 'CharSet is optional in PDF/UA-1; 31-012 and 31-013 apply only when a CharSet string is present.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-013-charset-extra-direct',
      condition: '31-013',
      mechanism: 'Type 1 FontDescriptor CharSet string lists /Z, which is absent from the embedded Type 1 font program',
      build: case31_013_extraGlyphDirect,
      whyPass: 'Every glyph name in CharSet exists in the embedded Type 1 font program.',
      whyFail: 'CharSet lists /Z, which does not exist in the embedded Type 1 font program.',
      readerImpactPass: 'CharSet contains no phantom glyph names.',
      readerImpactFail: 'Downstream subset-merging tools may assume /Z exists in the embedded font when it does not.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-013-charset-extra-indirect-page2',
      condition: '31-013',
      mechanism: 'Page-2 Type 1 FontDescriptor uses an indirect CharSet string listing absent glyph /Q',
      build: case31_013_extraGlyphIndirectPage2,
      whyPass: 'The indirect CharSet string lists only glyphs present in the page-2 Type 1 font program.',
      whyFail: 'The indirect CharSet string lists /Q, which is absent from the embedded Type 1 font program.',
      readerImpactPass: 'Indirect CharSet accurately matches the embedded glyph set.',
      readerImpactFail: 'Checkers that ignore indirect CharSet objects miss the phantom /Q entry.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-014-cidset-missing-bit',
      condition: '31-014',
      mechanism: 'CIDFontType2 CIDSet bitmask clears bit 4 even though CID 4 is present in the embedded font program',
      build: case31_014_cidsetMissingBit,
      whyPass: 'CIDSet bitmask 0xF8 sets bits 0 through 4, covering all five glyphs in the embedded font program.',
      whyFail: 'CIDSet bitmask 0xF0 clears bit 4 even though CID 4 is present in the embedded font program.',
      readerImpactPass: 'CIDSet accurately reflects every glyph in the embedded CID font.',
      readerImpactFail: 'Tools relying on CIDSet treat CID 4 as missing from the embedded subset.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-014-cidset-truncated-xobject',
      condition: '31-014',
      mechanism: 'Page-2 Form XObject CIDFontType2 truncates CIDSet to 1 byte for a 10-glyph font program',
      build: case31_014_cidsetTruncatedXObject,
      whyPass: 'Two-byte CIDSet [0xFF, 0xC0] covers all 10 glyphs (CIDs 0..9) in the embedded font program.',
      whyFail: 'One-byte CIDSet [0xFF] omits CIDs 8 and 9 that are present in the embedded font program.',
      readerImpactPass: 'Multi-byte CIDSet bitmask covers all glyphs in the Form XObject font.',
      readerImpactFail: 'Short CIDSet streams leave higher CIDs undeclared in subset metadata.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-014-no-cidset',
      condition: '31-014',
      expected: 'pass',
      control: true,
      mechanism: 'Embedded CIDFontType2 whose FontDescriptor omits the optional CIDSet stream completely',
      build: case31_014_controlNoCidSet,
      why: 'CIDSet is optional in PDF/UA-1; 31-014 and 31-015 apply only when a CIDSet stream is present.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-015-cidset-extra-bit',
      condition: '31-015',
      mechanism: 'CIDFontType2 CIDSet bitmask sets bit 5 for a 5-glyph (CIDs 0..4) embedded font program',
      build: case31_015_cidsetExtraBit,
      whyPass: 'CIDSet bitmask 0xF8 sets only bits 0..4 matching the five glyphs in the font program.',
      whyFail: 'CIDSet bitmask 0xFC sets bit 5 even though CID 5 is not present in the embedded font program.',
      readerImpactPass: 'CIDSet declares no non-existent CIDs.',
      readerImpactFail: 'Subset-processing tools are misled into believing CID 5 exists in the embedded font.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-015-cidset-extra-byte-xobject',
      condition: '31-015',
      mechanism: 'Page-2 Form XObject CIDFontType2 CIDSet includes a trailing byte setting absent CID 8',
      build: case31_015_cidsetExtraByteXObject,
      whyPass: 'Single-byte CIDSet [0xF8] lists only the five existing glyphs (CIDs 0..4).',
      whyFail: 'Two-byte CIDSet [0xF8, 0x80] sets CID 8, which does not exist in the five-glyph font program.',
      readerImpactPass: 'Form XObject CIDSet lists only existing glyphs.',
      readerImpactFail: 'Checkers that stop reading CIDSet at numGlyphs bytes miss extra bits in trailing bytes.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-016-type0-tolerance-boundary',
      condition: '31-016',
      mechanism: 'Type 0 CIDFont /W entry differs from hmtx width (520) by 0.9 (pass) vs 1.1 (fail) units',
      build: case31_016_type0ToleranceBoundary,
      whyPass: 'Declared width 520.9 differs from embedded hmtx width 520 by 0.9/1000, inside the 1/1000 tolerance.',
      whyFail: 'Declared width 521.1 differs from embedded hmtx width 520 by 1.1/1000, exceeding the 1/1000 tolerance.',
      readerImpactPass: 'Text selection and word-boundary detection align with the rendered glyph advance.',
      readerImpactFail: 'Mismatched dictionary widths can shift text selection boxes and word-break detection.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-016-simple-tt-widths-xobject',
      condition: '31-016',
      mechanism: 'Page-2 Form XObject simple TrueType /Widths entry differs from hmtx width (520) by -1 (pass) vs -2 (fail)',
      build: case31_016_simpleTrueTypeXObject,
      whyPass: 'Declared width 519 differs from embedded hmtx width 520 by exactly 1/1000, within tolerance.',
      whyFail: 'Declared width 518 differs from embedded hmtx width 520 by 2/1000, exceeding tolerance.',
      readerImpactPass: 'Simple TrueType advance widths agree with the font program within tolerance.',
      readerImpactFail: 'Undersized dictionary width causes text-extraction spacing errors inside the Form XObject.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-016-exact-tolerance-one',
      condition: '31-016',
      expected: 'pass',
      control: true,
      mechanism: 'Type 0 /W entry differs from hmtx width by exactly 1/1000 unit (521 vs 520)',
      build: case31_016_controlExactBoundaryOne,
      why: 'Matterhorn 31-016 fails only when the difference is strictly greater than 1/1000 unit; an exact difference of 1 is valid.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
