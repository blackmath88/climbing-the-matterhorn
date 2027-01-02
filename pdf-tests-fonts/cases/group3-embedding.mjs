import {
  PDFDoc,
  palette,
  ref,
  hex4,
  getBundledFont,
  encodeBundledType0,
  embedType0,
  embedSimpleTrueType,
  assembleTaggedPDF,
  headerOps,
} from '../lib/pdf-writer.mjs'
import { buildOriginalTTF, makeOrigLatinGlyphs } from '../lib/orig-ttf.mjs'

function buildCidToGidStream(maxCid, mapFn = cid => cid) {
  const buf = Buffer.alloc((maxCid + 1) * 2)
  for (let cid = 0; cid <= maxCid; cid++) {
    buf.writeUInt16BE(mapFn(cid) & 0xffff, cid * 2)
  }
  return buf
}

// ============================================================================
// 31-009: Font used by rendered text is not embedded (UA1:7.21.4.1-1)
// ============================================================================

function case31_009_unembeddedSimpleTrueType(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Moosbach', 'Abwassergebuehren 2027', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MSBCXX+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'MSBCXX+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    embedProgram: !fail,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Moosbach | Abwassergebuehren 2027',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Die Rechnung wird im Maerz versendet.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.fdObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor (missing /FontFile2)' },
    pairDeltaObjects: fail ? [ft.fdObj] : [ft.fdObj, ft.ffObj],
    allowObjectCountDiff: true,
  }
}

function case31_009_unembeddedType0XObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Clairval', 'Taxe de sejour', bold, usedB)
  const p1 = encodeBundledType0('Detail des tarifs en page suivante.', bold, usedB)
  const p2 = encodeBundledType0('Declaration trimestrielle au greffe communal.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'CLRVXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'CLRVXX+NoticeLab-Regular',
    usedMap: usedR,
    embedProgram: !fail,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 420 30] /Resources << /Font << /FR ${ref(fr.fontObj)} >> >>`,
    `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <${p2}> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Clairval | Taxe de sejour',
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
    where: { object: fr.fdObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FR/DescendantFonts[0]/FontDescriptor (missing /FontFile2)' },
    pairDeltaObjects: fail ? [fr.fdObj] : [fr.fdObj, fr.ffObj],
    allowObjectCountDiff: true,
  }
}

function case31_009_controlRenderMode3() {
  // Hard control: Unembedded simple TrueType font used ONLY with 3 Tr (invisible text).
  // Matterhorn 31-009 NOTE 2 explicitly exempts text rendering mode 3 from embedding!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Moosbach', 'Archivauszug', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MSBCXX+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'MSBCXX+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    embedProgram: false,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Moosbach | Archivauszug',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf 3 Tr 1 0 0 1 48 680 Tm (Unsichtbare Suchschicht im Modus 3.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: ft.fdObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor (unembedded but used only with 3 Tr)' },
    pairDeltaObjects: [],
  }
}

function case31_009_controlUnusedFont() {
  // Hard control: Unembedded simple TrueType font declared in Page /Resources/Font (/FU)
  // that is NEVER referenced by any Tf or text-showing operator!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()
  const hdr = headerOps('FB', 'Gemeinde Moosbach', 'Sitzungsprotokoll', bold, usedB)
  const body = encodeBundledType0('Das Protokoll wurde am Montag genehmigt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MSBCXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'MSBCXX+NoticeLab-Regular', usedMap: usedR })
  const fu = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'UNUSED+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    embedProgram: false,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Moosbach | Sitzungsprotokoll',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj, FU: fu.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${body}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: fu.fdObj, path: 'Page[1]/Resources/Font/FU/FontDescriptor (unembedded font never used by any text)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-011: Embedded font program missing glyphs referenced by rendered text
// ============================================================================

function case31_011_cidOutOfRange(fail) {
  // NoticeLab-Regular has 215 glyphs (GID 0..214). Bad twin references CID 0x0190 (400),
  // mapped in ToUnicode to U+0041 ('A') so 10-001 does not fire, while CIDToGIDMap /Identity
  // resolves CID 400 -> GID 400 which is outside the embedded font program!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Bergheim', 'Kehrsatzung', bold, usedB)
  const prefix = encodeBundledType0('Zone ', reg, usedR)
  const aGid = reg.glyphForUnicode(0x0041)
  const targetCid = fail ? 0x0190 : aGid
  usedR.set(targetCid, 0x0041)
  const widthsOverride = new Map([[0x0190, reg.width(0)]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRGHXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'BRGHXX+NoticeLab-Regular',
    usedMap: usedR,
    widthsOverride,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Bergheim | Kehrsatzung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${prefix}${hex4(targetCid)}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: fr.ffObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/FontDescriptor/FontFile2 (GID 400 >= numGlyphs 215)' },
    pairDeltaObjects: [fr.cidObj, fr.toUnicodeObj, res.pageObjs[0] + 1], // content stream also changes code
    allowContentDelta: true,
  }
}

function case31_011_cidToGidMapOutOfRange(fail) {
  // Different mechanism & context: original TTF (12 glyphs) inside a Form XObject on page 2;
  // binary CIDToGIDMap stream maps CID 2 to GID 50 (>= 12) in fail vs GID 2 in pass!
  // Content stream bytes stay IDENTICAL between pass and fail!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Verbois', 'Plan des zones', bold, usedB)
  const p1 = encodeBundledType0('Code de zone affiche en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigZone', glyphs: makeOrigLatinGlyphs(' ABCDE') })
  const usedO = new Map([[1, 0x0020], [2, 0x0041], [3, 0x0042]])
  const mapBuf = buildCidToGidStream(3, cid => (fail && cid === 2 ? 50 : cid))

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'VRBSXX+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'VRBSXX+OrigZone',
    usedMap: usedO,
    cidToGidMap: mapBuf,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Verbois | Plan des zones',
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
    where: { object: fo.cidToGidObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/DescendantFonts[0]/CIDToGIDMap (CID 2 -> GID 50 >= numGlyphs 7)' },
    pairDeltaObjects: [fo.cidToGidObj],
  }
}

// ============================================================================
// 31-030: Text showing operator references the .notdef glyph (UA1:7.21.8-1)
// ============================================================================

function case31_030_type0DirectGidZero(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Lindau', 'Bekanntmachung', bold, usedB)
  const pre = encodeBundledType0('Hinweis ', reg, usedR)
  const qGid = reg.glyphForUnicode(0x003f)
  const code = fail ? 0x0000 : qGid
  usedR.set(code, 0x003f)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'LNDUXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, { fontMeta: reg, baseFont: 'LNDUXX+NoticeLab-Regular', usedMap: usedR })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Lindau | Bekanntmachung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FR: fr.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <${pre}${hex4(code)}> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: fr.fontObj, path: 'Page[1]/Contents (character code <0000> maps to .notdef GID 0)' },
    pairDeltaObjects: [fr.cidObj, fr.toUnicodeObj],
    allowContentDelta: true,
  }
}

function case31_030_cidToGidMapToZero(fail) {
  // Different mechanism & context: non-zero CID (<0002>) inside a Form XObject on page 2,
  // mapped via binary CIDToGIDMap stream to GID 0 (.notdef) in fail vs GID 2 in pass!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Sornay', 'Bulletin municipal', bold, usedB)
  const p1 = encodeBundledType0('Code de secteur en page deux.', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigNotdef', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const mapBuf = buildCidToGidStream(3, cid => (fail && cid === 2 ? 0 : cid))
  // Keep widths matching actual GID 0 vs GID 2 so 31-016 does not fire!
  const widthsOverride = new Map([[2, fail ? orig.width(0) : orig.width(2)]])

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'SRNYXX+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'SRNYXX+OrigNotdef',
    usedMap: usedO,
    cidToGidMap: mapBuf,
    widthsOverride,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FO ${ref(fo.fontObj)} >> >>`,
    `BT /FO 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <00020003> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Sornay | Bulletin municipal',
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
    where: { object: fo.cidToGidObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FO/DescendantFonts[0]/CIDToGIDMap (CID 2 -> GID 0 .notdef)' },
    pairDeltaObjects: [fo.cidToGidObj, fo.cidObj],
  }
}

function case31_030_controlUnusedNotdefMapping() {
  // Hard control: CIDToGIDMap maps unused CID 1 to GID 0 (.notdef), but content stream only paints CID 2 and 3.
  // Naive checkers that scan CIDToGIDMap for 0 entries without checking used character codes falsely flag this!
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Lindau', 'Schalterhinweis', bold, usedB)

  const orig = buildOriginalTTF({ familyName: 'OrigSafe', glyphs: makeOrigLatinGlyphs(' ABC') })
  const usedO = new Map([[2, 0x0041], [3, 0x0042]])
  const mapBuf = buildCidToGidStream(3, cid => (cid === 1 ? 0 : cid))

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'LNDUXX+NoticeLab-Bold', usedMap: usedB })
  const fo = embedType0(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'LNDUXX+OrigSafe',
    usedMap: usedO,
    cidToGidMap: mapBuf,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Lindau | Schalterhinweis',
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
    where: { object: fo.cidToGidObj, path: 'Page[1]/Resources/Font/FO/DescendantFonts[0]/CIDToGIDMap (unused CID 1 -> GID 0)' },
    pairDeltaObjects: [],
  }
}

export function group3Cases() {
  return [
    {
      pairId: '31-009-unembedded-truetype',
      condition: '31-009',
      mechanism: 'Simple TrueType font used for visible text omits FontFile2 in its FontDescriptor',
      build: case31_009_unembeddedSimpleTrueType,
      whyPass: 'The simple TrueType font embeds its font program via /FontFile2.',
      whyFail: 'The simple TrueType font used for visible body text omits /FontFile2.',
      readerImpactPass: 'Every reader renders the exact embedded glyph outlines.',
      readerImpactFail: 'Viewers must substitute a local system font, risking layout and glyph drift.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-009-unembedded-type0-xobject',
      condition: '31-009',
      mechanism: 'Type 0 composite font inside a page-2 Form XObject omits FontFile2 in its CIDFont FontDescriptor',
      build: case31_009_unembeddedType0XObject,
      whyPass: 'The Form XObject Type 0 font embeds its TrueType program in /FontFile2.',
      whyFail: 'The Form XObject Type 0 font used for visible text omits /FontFile2.',
      readerImpactPass: 'Form XObject text renders identically across viewers.',
      readerImpactFail: 'Checkers that inspect only page-level font dictionaries miss the unembedded Form XObject font.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-009-render-mode-3',
      condition: '31-009',
      expected: 'pass',
      control: true,
      mechanism: 'Unembedded simple TrueType font used exclusively in invisible text rendering mode (3 Tr)',
      build: case31_009_controlRenderMode3,
      why: 'Matterhorn 31-009 NOTE 2 exempts text rendered with mode 3 (invisible text) from font embedding.',
      readerImpact: 'Invisible text layers remain searchable and readable by assistive technology without visual rendering.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
    },
    {
      id: 'control-31-009-unused-unembedded-font',
      condition: '31-009',
      expected: 'pass',
      control: true,
      mechanism: 'Unembedded simple TrueType font declared in /Resources/Font (/FU) that is never referenced by any text operator',
      build: case31_009_controlUnusedFont,
      why: 'Matterhorn 31-009 applies only to fonts used by text intended to be rendered; an unused resource font does not fail.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-011-cid-out-of-range',
      condition: '31-011',
      mechanism: 'Type 0 font with /Identity CIDToGIDMap paints CID 400 exceeding embedded font numGlyphs (215)',
      build: case31_011_cidOutOfRange,
      whyPass: 'Every character code painted in the content stream resolves to an existing glyph index in NoticeLab-Regular.',
      whyFail: 'Character code <0190> resolves to glyph index 400, which does not exist in the 215-glyph embedded font program.',
      readerImpactPass: 'Every referenced glyph is present in the embedded font program.',
      readerImpactFail: 'Viewers cannot render the missing glyph index and fall back to .notdef or blank space.',
      alsoTriggers: [
        { condition: '31-030', reason: 'In TrueType rendering, an out-of-range glyph index falls back to glyph 0 (.notdef), which some validators also report under 31-030.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-011-cidtogidmap-out-of-range',
      condition: '31-011',
      mechanism: 'Page-2 Form XObject Type 0 font maps CID 2 via binary CIDToGIDMap stream to GID 50 (>= numGlyphs 7)',
      build: case31_011_cidToGidMapOutOfRange,
      whyPass: 'The binary CIDToGIDMap stream maps CID 2 to existing glyph index 2 in the embedded OrigZone font.',
      whyFail: 'The binary CIDToGIDMap stream maps CID 2 to glyph index 50, outside the 7-glyph OrigZone font program.',
      readerImpactPass: 'Every painted CID maps to a real glyph inside the embedded font program.',
      readerImpactFail: 'The Form XObject glyph lookup overshoots the embedded font glyph table.',
      alsoTriggers: [
        { condition: '31-030', reason: 'An out-of-range GID in CIDToGIDMap falls back to .notdef in many rasterizers.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-030-direct-gid-zero',
      condition: '31-030',
      mechanism: 'Content stream paints character code <0000> directly referencing .notdef (GID 0) in a Type 0 font',
      build: case31_030_type0DirectGidZero,
      whyPass: 'Every character code in the text-showing operator maps to a real glyph rather than .notdef.',
      whyFail: 'The text-showing operator paints <0000>, which maps directly to the .notdef glyph (GID 0).',
      readerImpactPass: 'Visible glyphs render without fallback boxes.',
      readerImpactFail: 'Readers display a .notdef box or blank glyph instead of the intended character.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
    },
    {
      pairId: '31-030-cidtogidmap-to-zero',
      condition: '31-030',
      mechanism: 'Non-zero CID <0002> inside a page-2 Form XObject is mapped to GID 0 (.notdef) by the binary CIDToGIDMap stream',
      build: case31_030_cidToGidMapToZero,
      whyPass: 'The binary CIDToGIDMap stream maps painted CID 2 to real glyph index 2.',
      whyFail: 'The binary CIDToGIDMap stream maps painted CID 2 to glyph index 0 (.notdef).',
      readerImpactPass: 'Non-zero CIDs resolve to valid outlines in the embedded font.',
      readerImpactFail: 'Even though the content stream uses a non-zero code, the viewer renders .notdef.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-030-unused-notdef-mapping',
      condition: '31-030',
      expected: 'pass',
      control: true,
      mechanism: 'CIDToGIDMap stream maps an unused CID (1) to GID 0, while no text-showing operator references CID 1',
      build: case31_030_controlUnusedNotdefMapping,
      why: 'Only characters actually used in text-showing operators fail 31-030 when referencing .notdef.',
      readerImpact: 'No .notdef glyph is ever painted or referenced by document text.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
