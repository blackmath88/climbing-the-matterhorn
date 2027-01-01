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

// ============================================================================
// 31-017: Non-symbolic TrueType font has no non-symbolic cmap ((3,1) or (1,0))
// ============================================================================

function case31_017_onlySymbolCmap(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Auenwald', 'Parkkarten Ausgabe', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigNonSymA',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? ['3,0'] : ['3,1'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'AUNWLD+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'AUNWLD+OrigNonSymA',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Auenwald | Parkkarten Ausgabe',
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
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 (cmap has only (3,0), no (3,1) or (1,0))' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_017_emptyCmapXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Courval', 'Cartes de stationnement', bold, usedB)
  const p1 = encodeBundledType0('Zones affichees en page deux.', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigNonSymB',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? [] : ['1,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'CRVLAA+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'CRVLAA+OrigNonSymB',
    flags: 32,
    encoding: '/MacRomanEncoding',
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Courval | Cartes de stationnement',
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
    where: { object: ft.ffObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FT/FontDescriptor/FontFile2 (cmap has 0 subtables)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_017_controlMacRomanCmapOnly() {
  // Hard control: non-symbolic TrueType with ONLY (1,0) Mac Roman cmap (no (3,1) cmap) and /MacRomanEncoding.
  // Valid per 31-017 (and 31-023 does not apply because there is no /Differences array).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Auenwald', 'Schalterzeiten', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigMacOnly',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: ['1,0'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'AUNWLD+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'AUNWLD+OrigMacOnly',
    flags: 32,
    encoding: '/MacRomanEncoding',
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Auenwald | Schalterzeiten',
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
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 ((1,0) non-symbolic cmap only; valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-018: Rendered glyph cannot be looked up by any non-symbolic cmap
// ============================================================================

function case31_018_missingIn31Cmap(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Haselberg', 'Abfallkalender', bold, usedB)

  const glyphs = makeOrigLatinGlyphs(' ABC')
  if (fail) {
    // Glyph 'C' remains in glyf/hmtx, but is omitted from the (3,1) cmap!
    glyphs[4] = { ...glyphs[4], unicode: undefined }
  }
  const orig = buildOriginalTTF({ familyName: 'OrigLookupA', glyphs, cmaps: ['3,1'] })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HSLBRG+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'HSLBRG+OrigLookupA',
    flags: 32,
    encoding: '/WinAnsiEncoding',
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Haselberg | Abfallkalender',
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
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 ((3,1) cmap omits U+0043 C)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_018_missingIn10CmapPage2(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Fribourgval', 'Secteurs de collecte', bold, usedB)
  const p1 = encodeBundledType0('Codes des secteurs en page deux.', bold, usedB)

  const glyphs = makeOrigLatinGlyphs(' ABC')
  if (fail) {
    glyphs[3] = { ...glyphs[3], unicode: undefined, macCode: undefined }
  }
  const orig = buildOriginalTTF({ familyName: 'OrigLookupB', glyphs, cmaps: ['1,0'] })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'FRBGVL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'FRBGVL+OrigLookupB',
    flags: 32,
    encoding: '/MacRomanEncoding',
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Fribourgval | Secteurs de collecte',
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
    samePixels: false,
    where: { object: ft.ffObj, path: 'Page[2]/Resources/Font/FT/FontDescriptor/FontFile2 ((1,0) cmap omits 0x42 B)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

// ============================================================================
// 31-019: Non-symbolic TrueType font dictionary omits Encoding entry
// ============================================================================

function case31_019_missingEncodingDirect(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Kestenholz', 'Buerostunden', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'KSTNHL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'KSTNHL+NoticeLab-Regular',
    flags: 32,
    encoding: fail ? null : '/WinAnsiEncoding',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Kestenholz | Buerostunden',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Montag bis Freitag von 08:00 bis 12:00 Uhr.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT (missing /Encoding entry)' },
    pairDeltaObjects: [ft.fontObj],
  }
}

function case31_019_missingEncodingXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Montreuxval', 'Heures de guichet', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'MNTXVL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'MNTXVL+NoticeLab-Regular',
    flags: 32,
    encoding: fail ? null : '/MacRomanEncoding',
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 360 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (Guichet ouvert du lundi au vendredi.) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Montreuxval | Heures de guichet',
    lang: 'fr-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj },
      xobjectRes: { Fm1: formObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: 'q 1 0 0 1 48 670 cm /Fm1 Do Q' },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/XObject/Fm1/Resources/Font/FT (missing /Encoding entry)' },
    pairDeltaObjects: [ft.fontObj],
  }
}

// ============================================================================
// 31-020: Non-symbolic TrueType Encoding dictionary omits BaseEncoding
// ============================================================================

function case31_020_indirectMissingBase(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Tiefenbach', 'Meldepflicht Hunde', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'TFNBCH+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'TFNBCH+NoticeLab-Regular',
    flags: 32,
    encoding: {
      baseEncoding: fail ? null : '/WinAnsiEncoding',
      differences: [65, '/A'],
      indirect: true,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Tiefenbach | Meldepflicht Hunde',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Anmeldung bis Ende April bei der Kanzlei.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.encObj, path: 'Page[1]/Resources/Font/FT/Encoding (indirect dict missing /BaseEncoding)' },
    pairDeltaObjects: [ft.encObj],
  }
}

function case31_020_inlineMissingBasePage2(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Valserre', 'Registre canin', bold, usedB)
  const p1 = encodeBundledType0('Details sur la page suivante.', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'VLSRRE+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'VLSRRE+NoticeLab-Regular',
    flags: 32,
    encoding: {
      baseEncoding: fail ? null : '/MacRomanEncoding',
      differences: [66, '/B'],
      indirect: false,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Valserre | Registre canin',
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
          { id: 'p2', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm (Bureau communal ouvert le mardi.) Tj ET` },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.fontObj, path: 'Page[2]/Resources/Font/FT/Encoding (inline dict missing /BaseEncoding)' },
    pairDeltaObjects: [ft.fontObj],
  }
}

// ============================================================================
// 31-021: Non-symbolic TrueType Encoding or BaseEncoding neither MacRoman nor WinAnsi
// ============================================================================

function case31_021_directStandardEncoding(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Oberhofen', 'Bauverwaltung Info', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'OBRHFN+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'OBRHFN+NoticeLab-Regular',
    flags: 32,
    encoding: fail ? '/StandardEncoding' : '/WinAnsiEncoding',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Oberhofen | Bauverwaltung Info',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Aktuelle Baugesuche liegen im Gemeindehaus auf.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT/Encoding (/StandardEncoding)' },
    pairDeltaObjects: [ft.fontObj],
  }
}

function case31_021_baseEncodingMacExpert(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Nyonval', 'Enquete publique', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'NYNVLL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'NYNVLL+NoticeLab-Regular',
    flags: 32,
    encoding: {
      baseEncoding: fail ? '/MacExpertEncoding' : '/MacRomanEncoding',
      differences: [65, '/A', 66, '/B'],
      indirect: true,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Nyonval | Enquete publique',
    lang: 'fr-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (AB) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.encObj, path: 'Page[1]/Resources/Font/FT/Encoding/BaseEncoding (/MacExpertEncoding)' },
    pairDeltaObjects: [ft.encObj],
  }
}

function case31_021_controlMacRoman() {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Oberhofen', 'Sitzungsplan', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'OBRHFN+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'OBRHFN+NoticeLab-Regular',
    flags: 32,
    encoding: '/MacRomanEncoding',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Oberhofen | Sitzungsplan',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm (Sitzungen finden jeweils dienstags statt.) Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT/Encoding (/MacRomanEncoding; valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-022: Non-symbolic TrueType Differences contains glyph name not in AGL
// ============================================================================

function case31_022_nonAglDirect(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Rothenfluh', 'Veranstaltungen', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'RTHNFL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'RTHNFL+NoticeLab-Regular',
    flags: 32,
    encoding: {
      baseEncoding: '/WinAnsiEncoding',
      differences: [65, fail ? '/customLetterA' : '/A'],
      indirect: true,
    },
    // Include ToUnicode so 10-001 does not fire as a secondary error
    toUnicodeEntries: [[65, 0x0041], [66, 0x0042], [67, 0x0043]],
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Rothenfluh | Veranstaltungen',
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
    where: { object: ft.encObj, path: 'Page[1]/Resources/Font/FT/Encoding/Differences (/customLetterA not in AGL)' },
    pairDeltaObjects: [ft.encObj],
  }
}

function case31_022_nonAglXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Sierreval', 'Manifestations', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'SRRVLL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'SRRVLL+NoticeLab-Regular',
    flags: 32,
    encoding: {
      baseEncoding: '/WinAnsiEncoding',
      differences: [66, fail ? '/glyph_beta_01' : '/B'],
      indirect: true,
    },
    toUnicodeEntries: [[65, 0x0041], [66, 0x0042], [67, 0x0043]],
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Sierreval | Manifestations',
    lang: 'fr-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj },
      xobjectRes: { Fm1: formObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: 'q 1 0 0 1 48 670 cm /Fm1 Do Q' },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: ft.encObj, path: 'Page[1]/Resources/XObject/Fm1/Resources/Font/FT/Encoding/Differences (/glyph_beta_01 not in AGL)' },
    pairDeltaObjects: [ft.encObj],
  }
}

function case31_022_controlAglEuro() {
  // Hard control: /Differences contains /Euro (valid Adobe Glyph List name) and /A.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Rothenfluh', 'Gebuehrenliste', bold, usedB)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'RTHNFL+NoticeLab-Bold', usedMap: usedB })
  const euroGid = reg.glyphForUnicode(0x20ac)
  const wArr = Array.from({ length: 128 - 32 + 1 }, (_, i) => {
    const code = 32 + i
    if (code === 128) return reg.width(euroGid)
    const g = reg.glyphForUnicode(code)
    return g ? reg.width(g) : reg.width(0)
  })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'RTHNFL+NoticeLab-Regular',
    flags: 32,
    firstChar: 32,
    lastChar: 128,
    widths: wArr,
    encoding: {
      baseEncoding: '/WinAnsiEncoding',
      differences: [128, '/Euro'],
      indirect: true,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Rothenfluh | Gebuehrenliste',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj, FT: ft.fontObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 680 Tm <31302080> Tj ET` },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    where: { object: ft.encObj, path: 'Page[1]/Resources/Font/FT/Encoding/Differences (/Euro is in AGL; valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-023: Non-symbolic TrueType has Differences array but no (3,1) cmap
// ============================================================================

function case31_023_differencesNo31Cmap(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Gemeinde Eschenbach', 'Forstamt Mitteilung', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigDiffNo31A',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? ['1,0'] : ['1,0', '3,1'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ESCHBC+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'ESCHBC+OrigDiffNo31A',
    flags: 32,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    encoding: {
      baseEncoding: '/WinAnsiEncoding',
      differences: [65, '/A'],
      indirect: true,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Eschenbach | Forstamt Mitteilung',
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
    where: { object: ft.ffObj, path: 'Page[1]/Resources/Font/FT/FontDescriptor/FontFile2 (Differences present, only (1,0) cmap, no (3,1))' },
    pairDeltaObjects: [ft.ffObj],
  }
}

function case31_023_differencesNo31XObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const usedB = new Map()
  const hdr = headerOps('FB', 'Commune de Grandval', 'Avis forestier', bold, usedB)

  const orig = buildOriginalTTF({
    familyName: 'OrigDiffNo31B',
    glyphs: makeOrigLatinGlyphs(' ABC'),
    cmaps: fail ? ['1,0'] : ['3,1'],
  })
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'GRNDVL+NoticeLab-Bold', usedMap: usedB })
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: orig,
    fontBytes: orig.bytes,
    baseFont: 'GRNDVL+OrigDiffNo31B',
    flags: 32,
    firstChar: 65,
    lastChar: 67,
    widths: [520, 520, 520],
    encoding: {
      baseEncoding: '/MacRomanEncoding',
      differences: [66, '/B'],
      indirect: true,
    },
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 180 30] /Resources << /Font << /FT ${ref(ft.fontObj)} >> >>`,
    `BT /FT 14 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm (ABC) Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Grandval | Avis forestier',
    lang: 'fr-CH',
    pagesSpec: [{
      fontRes: { FB: fb.fontObj },
      xobjectRes: { Fm1: formObj },
      blocks: [
        { id: 'mast', role: 'P', ops: hdr.mastOps },
        { id: 'title', role: 'H1', ops: hdr.titleOps },
        { id: 'p1', role: 'P', ops: 'q 1 0 0 1 48 670 cm /Fm1 Do Q' },
      ],
    }],
  })

  return {
    bytes: res.bytes,
    samePixels: true,
    where: { object: ft.ffObj, path: 'Page[1]/Resources/XObject/Fm1/Resources/Font/FT/FontDescriptor/FontFile2 (Differences present, no (3,1) cmap)' },
    pairDeltaObjects: [ft.ffObj],
  }
}

export function group5Cases() {
  return [
    {
      pairId: '31-017-only-symbol-cmap',
      condition: '31-017',
      mechanism: 'Non-symbolic TrueType font contains only a (3,0) Microsoft Symbol cmap subtable',
      build: case31_017_onlySymbolCmap,
      whyPass: 'The non-symbolic TrueType font contains a (3,1) Microsoft Unicode cmap subtable.',
      whyFail: 'The non-symbolic TrueType font contains only a (3,0) symbol cmap and no non-symbolic cmap.',
      readerImpactPass: 'Readers look up WinAnsi character codes cleanly via the (3,1) cmap.',
      readerImpactFail: 'Standard non-symbolic TrueType lookup finds no usable cmap subtable.',
      alsoTriggers: [
        { condition: '31-018', reason: 'With no non-symbolic cmap present, rendered glyphs also cannot be looked up via a non-symbolic cmap.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-017-empty-cmap-xobject',
      condition: '31-017',
      mechanism: 'Page-2 Form XObject non-symbolic TrueType font contains a cmap table with zero subtables',
      build: case31_017_emptyCmapXObject,
      whyPass: 'The Form XObject non-symbolic TrueType font includes a (1,0) Mac Roman cmap subtable.',
      whyFail: 'The Form XObject non-symbolic TrueType font has an empty cmap table with no non-symbolic subtable.',
      readerImpactPass: 'MacRoman character codes resolve cleanly through the (1,0) cmap.',
      readerImpactFail: 'Glyph lookup fails inside the page-2 Form XObject because no non-symbolic cmap exists.',
      alsoTriggers: [
        { condition: '31-018', reason: 'An empty cmap cannot look up any rendered glyph.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-017-mac-roman-cmap-only',
      condition: '31-017',
      expected: 'pass',
      control: true,
      mechanism: 'Non-symbolic TrueType font with only a (1,0) Mac Roman cmap subtable and MacRomanEncoding (no Differences)',
      build: case31_017_controlMacRomanCmapOnly,
      why: 'A (1,0) Mac Roman cmap is a valid non-symbolic cmap when no Differences array is present.',
      readerImpact: 'MacRomanEncoding resolves directly through the (1,0) cmap.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-018-missing-in-3-1-cmap',
      condition: '31-018',
      mechanism: 'Non-symbolic TrueType (3,1) cmap omits Unicode entry for rendered glyph C',
      build: case31_018_missingIn31Cmap,
      whyPass: 'All three rendered glyphs (A, B, C) are present in the embedded (3,1) cmap subtable.',
      whyFail: 'Rendered glyph C (U+0043) is omitted from the embedded (3,1) cmap subtable.',
      readerImpactPass: 'Every rendered character resolves to its glyph outline.',
      readerImpactFail: 'The letter C cannot be looked up in the (3,1) cmap and renders as .notdef.',
      alsoTriggers: [
        { condition: '31-030', reason: 'A failed cmap lookup falls back to glyph 0 (.notdef) during rendering.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-018-missing-in-1-0-cmap-page2',
      condition: '31-018',
      mechanism: 'Page-2 non-symbolic TrueType (1,0) cmap omits MacRoman code 0x42 for rendered glyph B',
      build: case31_018_missingIn10CmapPage2,
      whyPass: 'All rendered characters on page 2 resolve through the embedded (1,0) Mac Roman cmap.',
      whyFail: 'Code 0x42 (B) is omitted from the embedded (1,0) Mac Roman cmap on page 2.',
      readerImpactPass: 'Page-2 glyphs resolve cleanly via the (1,0) cmap.',
      readerImpactFail: 'Glyph B fails lookup in the (1,0) cmap and falls back to .notdef.',
      alsoTriggers: [
        { condition: '31-030', reason: 'A failed cmap lookup falls back to glyph 0 (.notdef) during rendering.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-019-missing-encoding-direct',
      condition: '31-019',
      mechanism: 'Non-symbolic TrueType font dictionary on page 1 omits the Encoding entry',
      build: case31_019_missingEncodingDirect,
      whyPass: 'The non-symbolic TrueType font dictionary declares /Encoding /WinAnsiEncoding.',
      whyFail: 'The non-symbolic TrueType font dictionary omits /Encoding altogether.',
      readerImpactPass: 'Character codes are unambiguously interpreted under WinAnsiEncoding.',
      readerImpactFail: 'Without /Encoding, non-symbolic TrueType character interpretation is undefined in PDF/UA-1.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-019-missing-encoding-xobject',
      condition: '31-019',
      mechanism: 'Non-symbolic TrueType font dictionary inside a Form XObject omits the Encoding entry',
      build: case31_019_missingEncodingXObject,
      whyPass: 'The Form XObject non-symbolic TrueType font declares /Encoding /MacRomanEncoding.',
      whyFail: 'The Form XObject non-symbolic TrueType font omits /Encoding.',
      readerImpactPass: 'Form XObject text has a declared standard encoding.',
      readerImpactFail: 'Checkers that ignore Form XObject font dictionaries miss the absent /Encoding.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-020-indirect-missing-baseencoding',
      condition: '31-020',
      mechanism: 'Non-symbolic TrueType indirect Encoding dictionary contains Differences but omits BaseEncoding',
      build: case31_020_indirectMissingBase,
      whyPass: 'The indirect Encoding dictionary explicitly declares /BaseEncoding /WinAnsiEncoding.',
      whyFail: 'The indirect Encoding dictionary omits /BaseEncoding.',
      readerImpactPass: 'Every code not listed in Differences inherits a well-defined WinAnsi base.',
      readerImpactFail: 'Omitting /BaseEncoding leaves base character mapping unspecified for non-symbolic TrueType.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-020-inline-missing-baseencoding-page2',
      condition: '31-020',
      mechanism: 'Page-2 non-symbolic TrueType uses an inline Encoding dictionary omitting BaseEncoding',
      build: case31_020_inlineMissingBasePage2,
      whyPass: 'The inline Encoding dictionary on page 2 declares /BaseEncoding /MacRomanEncoding.',
      whyFail: 'The inline Encoding dictionary on page 2 omits /BaseEncoding.',
      readerImpactPass: 'Inline Encoding dictionary has an explicit MacRoman base.',
      readerImpactFail: 'Checkers that expect only indirect Encoding objects miss the missing /BaseEncoding.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-021-standard-encoding',
      condition: '31-021',
      mechanism: 'Non-symbolic TrueType font sets /Encoding to /StandardEncoding instead of MacRomanEncoding or WinAnsiEncoding',
      build: case31_021_directStandardEncoding,
      whyPass: 'The non-symbolic TrueType font uses /Encoding /WinAnsiEncoding.',
      whyFail: 'The non-symbolic TrueType font uses /Encoding /StandardEncoding, which is forbidden for non-symbolic TrueType.',
      readerImpactPass: 'WinAnsiEncoding is explicitly permitted for non-symbolic TrueType fonts.',
      readerImpactFail: 'StandardEncoding is not allowed for non-symbolic TrueType in PDF/UA-1.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-021-baseencoding-macexpert',
      condition: '31-021',
      mechanism: 'Non-symbolic TrueType indirect Encoding dictionary sets /BaseEncoding to /MacExpertEncoding',
      build: case31_021_baseEncodingMacExpert,
      whyPass: 'The indirect Encoding dictionary sets /BaseEncoding /MacRomanEncoding.',
      whyFail: 'The indirect Encoding dictionary sets /BaseEncoding /MacExpertEncoding, which is not allowed.',
      readerImpactPass: 'MacRomanEncoding is permitted as BaseEncoding for non-symbolic TrueType.',
      readerImpactFail: 'MacExpertEncoding violates the MacRoman/WinAnsi restriction on non-symbolic TrueType.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-021-macroman-encoding',
      condition: '31-021',
      expected: 'pass',
      control: true,
      mechanism: 'Non-symbolic TrueType font using /Encoding /MacRomanEncoding',
      build: case31_021_controlMacRoman,
      why: 'MacRomanEncoding is explicitly permitted alongside WinAnsiEncoding for non-symbolic TrueType fonts.',
      readerImpact: 'Standard MacRoman character codes map reliably to Unicode.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-022-non-agl-direct',
      condition: '31-022',
      mechanism: 'Non-symbolic TrueType Encoding Differences contains non-AGL glyph name /customLetterA',
      build: case31_022_nonAglDirect,
      whyPass: 'Differences maps code 65 to /A, which is listed in the Adobe Glyph List.',
      whyFail: 'Differences maps code 65 to /customLetterA, which is not in the Adobe Glyph List.',
      readerImpactPass: 'Glyph name /A resolves unambiguously through the Adobe Glyph List.',
      readerImpactFail: 'Processors cannot map non-AGL glyph name /customLetterA through the Adobe Glyph List.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-022-non-agl-xobject',
      condition: '31-022',
      mechanism: 'Form XObject non-symbolic TrueType Encoding Differences contains non-AGL glyph name /glyph_beta_01',
      build: case31_022_nonAglXObject,
      whyPass: 'The Form XObject font Differences maps code 66 to /B, a valid Adobe Glyph List name.',
      whyFail: 'The Form XObject font Differences maps code 66 to /glyph_beta_01, which is not in the Adobe Glyph List.',
      readerImpactPass: 'AGL glyph name resolves cleanly inside the Form XObject.',
      readerImpactFail: 'Non-AGL glyph name inside the Form XObject fails Adobe Glyph List lookup.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-022-agl-euro',
      condition: '31-022',
      expected: 'pass',
      control: true,
      mechanism: 'Non-symbolic TrueType Differences maps code 128 to /Euro (valid non-ASCII Adobe Glyph List name)',
      build: case31_022_controlAglEuro,
      why: '/Euro is a valid Adobe Glyph List name mapping to U+20AC.',
      readerImpact: 'The Euro currency symbol decodes accurately to U+20AC.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-023-differences-no-3-1-cmap',
      condition: '31-023',
      mechanism: 'Non-symbolic TrueType font with Differences array embeds only a (1,0) cmap and omits (3,1)',
      build: case31_023_differencesNo31Cmap,
      whyPass: 'The embedded TrueType font includes a (3,1) Microsoft Unicode cmap alongside (1,0) to support Differences.',
      whyFail: 'The font has a Differences array, but its embedded TrueType program contains only (1,0) and no (3,1) cmap.',
      readerImpactPass: 'Differences glyph names resolve through the (3,1) Microsoft Unicode cmap.',
      readerImpactFail: 'Without a (3,1) cmap, Differences glyph names cannot be resolved reliably via Unicode.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-023-differences-no-3-1-xobject',
      condition: '31-023',
      mechanism: 'Form XObject non-symbolic TrueType font with Differences array embeds only (1,0) cmap and no (3,1)',
      build: case31_023_differencesNo31XObject,
      whyPass: 'The Form XObject font includes a (3,1) Microsoft Unicode cmap for its Differences array.',
      whyFail: 'The Form XObject font has a Differences array but lacks a (3,1) Microsoft Unicode cmap.',
      readerImpactPass: 'Form XObject Differences lookup succeeds via the (3,1) cmap.',
      readerImpactFail: 'Checkers that skip Form XObject fonts miss the absent (3,1) cmap.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
