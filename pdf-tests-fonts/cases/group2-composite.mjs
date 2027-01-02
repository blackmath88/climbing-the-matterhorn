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

// Helper: build a CIDToGIDMap stream mapping CID -> GID (2 bytes big-endian per CID)
function buildCidToGidStream(maxCid, mapFn = cid => cid) {
  const buf = Buffer.alloc((maxCid + 1) * 2)
  for (let cid = 0; cid <= maxCid; cid++) {
    buf.writeUInt16BE(mapFn(cid) & 0xffff, cid * 2)
  }
  return buf
}

// ============================================================================
// 31-001: Type 0 non-Identity encoding: Registry in CIDSystemInfo disagree
// ============================================================================

function case31_001_embeddedCmapRegistry(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Waldhof', 'Mitteilung Strassenbau', bold, usedB)
  const line = encodeBundledType0('Die Hauptstrasse bleibt am Dienstag gesperrt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'WLDHXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'WLDHXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Waldhof-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: {
      registry: fail ? 'OtherReg' : 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
    },
    cidToGidMap: '/Identity',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Waldhof | Mitteilung Strassenbau',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Registry' },
    pairDeltaObjects: [fr.cidObj],
  }
}

function case31_001_indirectXObjectRegistry(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Rochefort', 'Avis de travaux', bold, usedB)
  const p1 = encodeBundledType0('Travaux prevus sur la place du village.', bold, usedB)
  const p2 = encodeBundledType0('Acces pieton maintenu en tout temps.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'RCHFXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'RCHFXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Rochefort-H',
      registry: fail ? 'AltRegistry' : 'NoticeLab',
      ordering: 'Latin',
      supplement: 1,
      wModeDict: 0,
      wModeStream: 0,
      indirectCidSys: true,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: {
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 1,
    },
    indirectCidSystemInfo: true,
    cidToGidMap: '/Identity',
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 400 30] /Resources << /Font << /FR ${ref(fr.fontObj)} >> >>`,
    `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <${p2}> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Rochefort | Avis de travaux',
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
    where: { object: fr.cmapCidSysObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FR/Encoding/CIDSystemInfo/Registry' },
    pairDeltaObjects: [fr.cmapCidSysObj, fr.cmapObj],
  }
}

function case31_001_controlIdentityH() {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Waldhof', 'Sitzungstermine', bold, usedB)
  const line = encodeBundledType0('Die naechste Sitzung findet am 14. Mai statt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'WLDHXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'WLDHXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: '/Identity-H',
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Custom', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Waldhof | Sitzungstermine',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Registry (exempt under /Identity-H)' },
    pairDeltaObjects: [],
  }
}

function case31_001_inapplicableSimpleFont() {
  const pdf = new PDFDoc()
  const reg = getBundledFont('R')
  const ft = embedSimpleTrueType(pdf, {
    fontMeta: reg,
    baseFont: 'WLDHXX+NoticeLab-Regular',
    flags: 32,
    encoding: '/WinAnsiEncoding',
  })
  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Waldhof | Kurzmeldung',
    lang: 'de-CH',
    pagesSpec: [{
      fontRes: { FT: ft.fontObj },
      blocks: [
        { id: 'h1', role: 'H1', ops: `BT /FT 20 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm (Kurzmeldung) Tj ET` },
        { id: 'p1', role: 'P', ops: `BT /FT 12 Tf ${palette.ink} rg 1 0 0 1 48 700 Tm (Das Gemeindehaus bleibt am Freitag geschlossen.) Tj ET` },
      ],
    }],
  })
  return {
    bytes: res.bytes,
    where: { object: ft.fontObj, path: 'Page[1]/Resources/Font/FT (simple TrueType font; no Type 0 font present)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-002: Type 0 non-Identity encoding: Ordering in CIDSystemInfo disagree
// ============================================================================

function case31_002_cidfontOrdering(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Tannenberg', 'Wasserzaehler Ablesung', bold, usedB)
  const line = encodeBundledType0('Die Ablesung erfolgt zwischen dem 3. und 10. Juni.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'TNNBXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'TNNBXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Tannenberg-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: {
      registry: 'NoticeLab',
      ordering: fail ? 'LatinAlt' : 'Latin',
      supplement: 0,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Tannenberg | Wasserzaehler Ablesung',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Ordering' },
    pairDeltaObjects: [fr.cidObj],
  }
}

function case31_002_inheritedResourcesOrdering(fail) {
  // Different mechanism & context: /Resources inherited from /Pages dictionary, indirect CIDSystemInfo on CMap
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Valmont', 'Collecte du papier', bold, usedB)
  const line = encodeBundledType0('Ficeler les paquets de papier avant huit heures.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'VLMTXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'VLMTXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Valmont-H',
      registry: 'NoticeLab',
      ordering: fail ? 'Nordic' : 'Latin',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      indirectCidSys: true,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Latin', supplement: 0 },
    indirectCidSystemInfo: true,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Valmont | Collecte du papier',
    lang: 'fr-CH',
    inheritedFontRes: { FB: fb.fontObj, FR: fr.fontObj },
    pagesSpec: [{
      inheritResources: true,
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
    where: { object: fr.cmapCidSysObj, path: 'Pages/Resources/Font/FR/Encoding/CIDSystemInfo/Ordering (inherited resources)' },
    pairDeltaObjects: [fr.cmapCidSysObj, fr.cmapObj],
  }
}

// ============================================================================
// 31-003: CIDFont Supplement < CMap Supplement (non-Identity encoding)
// ============================================================================

function case31_003_supplementLower(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Oberried', 'Winterdienst Hinweis', bold, usedB)
  const line = encodeBundledType0('Bitte keine Fahrzeuge an engen Kurven abstellen.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'OBRDXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'OBRDXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Oberried-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 2,
      wModeDict: 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: {
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: fail ? 1 : 2,
    },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Oberried | Winterdienst Hinweis',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Supplement' },
    pairDeltaObjects: [fr.cidObj],
  }
}

function case31_003_xobjectIndirectSupplement(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Amt fuer Forst Wiesental', 'Holzschlag Sperrung', bold, usedB)
  const p1 = encodeBundledType0('Der Waldweg bleibt bis Freitagabend gesperrt.', bold, usedB)
  const p2 = encodeBundledType0('Umleitung ueber den suedlichen Flurweg signalisiert.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'WSTLXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'WSTLXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Wiesental-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 3,
      wModeDict: 0,
      wModeStream: 0,
      indirectCidSys: true,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: {
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: fail ? 0 : 4,
    },
    indirectCidSystemInfo: true,
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 420 30] /Resources << /Font << /FR ${ref(fr.fontObj)} >> >>`,
    `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <${p2}> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Amt fuer Forst Wiesental | Holzschlag Sperrung',
    lang: 'de-CH',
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
    where: { object: fr.cidSysObj, path: 'Page[2]/Resources/XObject/Fm1/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Supplement' },
    pairDeltaObjects: [fr.cidSysObj],
  }
}

function case31_003_controlHigherSupplement() {
  // Hard control: CIDFont Supplement (5) is STRICTLY GREATER than CMap Supplement (2).
  // Valid per Matterhorn 31-003 (only CIDFont < CMap fails); naive equality checks falsely flag this.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Oberried', 'Bibliothek Oeffnungszeiten', bold, usedB)
  const line = encodeBundledType0('Die Bibliothek ist mittwochs bis 19:00 Uhr offen.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'OBRDXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'OBRDXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'OberriedLib-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 2,
      wModeDict: 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Latin', supplement: 5 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Oberried | Bibliothek Oeffnungszeiten',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDSystemInfo/Supplement (5 >= 2 is valid)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-004: CIDFontType2 CIDToGIDMap is neither a stream nor /Identity
// ============================================================================

function case31_004_wrongName(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Seefeld', 'Hafenordnung Sommer', bold, usedB)
  const line = encodeBundledType0('Die Steganlage wird ab April freigegeben.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'SFLDXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'SFLDXX+NoticeLab-Regular',
    usedMap: usedR,
    cidToGidMap: fail ? '/DirectMap' : '/Identity',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Seefeld | Hafenordnung Sommer',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDToGIDMap' },
    pairDeltaObjects: [fr.cidObj],
  }
}

function case31_004_indirectArray(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Riveclaire', 'Reglement du port', bold, usedB)
  const p1 = encodeBundledType0('Voir les consignes en page deux.', bold, usedB)
  const p2 = encodeBundledType0('Amarrage autorise aux emplacements numerotes.', reg, usedR)

  const maxCid = Math.max(...usedR.keys())
  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'RVCLXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'RVCLXX+NoticeLab-Regular',
    usedMap: usedR,
    cidToGidMap: fail ? '[0 1 2]' : buildCidToGidStream(maxCid),
    indirectCidToGidMap: true,
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Riveclaire | Reglement du port',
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
        fontRes: { FR: fr.fontObj },
        blocks: [
          { id: 'p2', role: 'P', ops: `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm <${p2}> Tj ET` },
        ],
      },
    ],
  })

  return {
    bytes: res.bytes,
    samePixels: false,
    where: { object: fr.cidToGidObj, path: 'Page[2]/Resources/Font/FR/DescendantFonts[0]/CIDToGIDMap (indirect non-stream array)' },
    pairDeltaObjects: [fr.cidToGidObj],
  }
}

function case31_004_controlStreamMap() {
  // Hard control: valid binary CIDToGIDMap stream (not the name /Identity).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Seefeld', 'Bootsplaetze 2027', bold, usedB)
  const line = encodeBundledType0('Anmeldungen nimmt die Gemeindekanzlei entgegen.', reg, usedR)
  const maxCid = Math.max(...usedR.keys())

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'SFLDXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'SFLDXX+NoticeLab-Regular',
    usedMap: usedR,
    cidToGidMap: buildCidToGidStream(maxCid),
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Seefeld | Bootsplaetze 2027',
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
    where: { object: fr.cidToGidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0]/CIDToGIDMap (valid binary stream)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-005: Type 2 CIDFont does not contain a CIDToGIDMap entry
// ============================================================================

function case31_005_missingDirect(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Birkental', 'Feuerwehr Uebungsplan', bold, usedB)
  const line = encodeBundledType0('Die Hauptuebung findet am 20. Oktober statt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRKTXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'BRKTXX+NoticeLab-Regular',
    usedMap: usedR,
    cidToGidMap: fail ? null : '/Identity',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Birkental | Feuerwehr Uebungsplan',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/Font/FR/DescendantFonts[0] (missing /CIDToGIDMap)' },
    pairDeltaObjects: [fr.cidObj],
  }
}

function case31_005_missingInFormXObject(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Birkental', 'Sirenenprobe Hinweis', bold, usedB)
  const line = encodeBundledType0('Der Test findet wie gewohnt am ersten Mittwoch statt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRKTXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'BRKTXX+NoticeLab-Regular',
    usedMap: usedR,
    cidToGidMap: fail ? null : '/Identity',
  })

  const formObj = pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 420 30] /Resources << /Font << /FR ${ref(fr.fontObj)} >> >>`,
    `BT /FR 12 Tf ${palette.ink} rg 1 0 0 1 0 10 Tm <${line}> Tj ET\n`,
  )

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Birkental | Sirenenprobe Hinweis',
    lang: 'de-CH',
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
    where: { object: fr.cidObj, path: 'Page[1]/Resources/XObject/Fm1/Resources/Font/FR/DescendantFonts[0] (missing /CIDToGIDMap)' },
    pairDeltaObjects: [fr.cidObj],
  }
}

// ============================================================================
// 31-006: CMap neither predefined (Table 118) nor embedded
// ============================================================================

function case31_006_unembeddedCustomName(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Erlenbach', 'Fundbuero Meldung', bold, usedB)
  const line = encodeBundledType0('Abgegebene Schluessel koennen am Schalter abgeholt werden.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ERLBXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'ERLBXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: fail ? '/Erlenbach-Custom-H' : '/Identity-H',
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Erlenbach | Fundbuero Meldung',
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
    samePixels: false,
    where: { object: fr.fontObj, path: 'Page[1]/Resources/Font/FR/Encoding (unlisted non-embedded CMap name)' },
    pairDeltaObjects: [fr.fontObj],
  }
}

function case31_006_indirectUnembeddedName(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Hautbois', 'Objets trouves', bold, usedB)
  const line = encodeBundledType0('Les objets trouves sont conserves trente jours.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'HTBSXX+NoticeLab-Bold', usedMap: usedB })
  const encNameObj = pdf.add(fail ? '/Hautbois-Private-H' : '/Identity-H')
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'HTBSXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: ref(encNameObj),
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Hautbois | Objets trouves',
    lang: 'fr-CH',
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
    samePixels: false,
    where: { object: encNameObj, path: 'Page[1]/Resources/Font/FR/Encoding (indirect unlisted CMap name)' },
    pairDeltaObjects: [encNameObj],
  }
}

function case31_006_controlEmbeddedCustomCmap() {
  // Hard control: custom non-Table-118 CMap name, but properly EMBEDDED as a CMap stream.
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Erlenbach', 'Kulturkalender', bold, usedB)
  const line = encodeBundledType0('Das Herbstkonzert beginnt um 19:30 Uhr.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'ERLBXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'ERLBXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'AlpineCustom-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Latin', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Erlenbach | Kulturkalender',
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
    where: { object: fr.cmapObj, path: 'Page[1]/Resources/Font/FR/Encoding (custom name embedded as stream)' },
    pairDeltaObjects: [],
  }
}

// ============================================================================
// 31-007: WMode in CMap dictionary != WMode in CMap stream
// ============================================================================

function case31_007_explicitMismatch(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Klingen', 'Sperrzeiten Parkplatz', bold, usedB)
  const line = encodeBundledType0('Der Nordparkplatz wird am Montag gereinigt.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'KLNGXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'KLNGXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Klingen-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
      wModeDict: fail ? 1 : 0,
      wModeStream: 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Latin', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Klingen | Sperrzeiten Parkplatz',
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
    where: { object: fr.cmapObj, path: 'Page[1]/Resources/Font/FR/Encoding/WMode (dict=1 vs stream=0)' },
    pairDeltaObjects: [fr.cmapObj],
  }
}

function case31_007_defaultDictVsStreamOne(fail) {
  // Different mechanism: /WMode omitted from CMap dictionary (defaults to 0 per ISO 32000-1 Table 120)
  // while stream declares /WMode 1 def in fail (vs /WMode 0 def in pass).
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Prevert', 'Nettoyage de printemps', bold, usedB)
  const line = encodeBundledType0('Le balayage mecanique aura lieu jeudi matin.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'PRVTXX+NoticeLab-Bold', usedMap: usedB })
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'PRVTXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Prevert-H',
      registry: 'NoticeLab',
      ordering: 'Latin',
      supplement: 0,
      wModeDict: undefined, // omitted -> defaults to 0
      wModeStream: fail ? 1 : 0,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'NoticeLab', ordering: 'Latin', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Prevert | Nettoyage de printemps',
    lang: 'fr-CH',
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
    samePixels: false,
    where: { object: fr.cmapObj, path: 'Page[1]/Resources/Font/FR/Encoding (omitted dict WMode=0 vs stream WMode=1)' },
    pairDeltaObjects: [fr.cmapObj],
  }
}

// ============================================================================
// 31-008: CMap UseCMap references a CMap not listed in ISO 32000-1 Table 118
// ============================================================================

function case31_008_unlistedUseCMapName(fail) {
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Gemeinde Brunnenfeld', 'Schulferien 2027', bold, usedB)
  const line = encodeBundledType0('Die Fruehlingsferien dauern zwei Wochen.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'BRNFXX+NoticeLab-Bold', usedMap: usedB })
  const baseName = fail ? '/Brunnen-Base-H' : '/Identity-H'
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'BRNFXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Brunnen-Ext-H',
      registry: 'Adobe',
      ordering: 'Identity',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      useCMapDict: baseName,
      useCMapStreamLine: `${baseName} usecmap`,
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'Adobe', ordering: 'Identity', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Gemeinde Brunnenfeld | Schulferien 2027',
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
    where: { object: fr.cmapObj, path: 'Page[1]/Resources/Font/FR/Encoding/UseCMap' },
    pairDeltaObjects: [fr.cmapObj],
  }
}

function case31_008_useCMapEmbeddedStream(fail) {
  // Different mechanism: UseCMap points to an embedded custom CMap stream (not in Table 118) vs /Identity-H
  const pdf = new PDFDoc()
  const bold = getBundledFont('B')
  const reg = getBundledFont('R')
  const usedB = new Map()
  const usedR = new Map()

  const hdr = headerOps('FB', 'Commune de Fontalba', 'Calendrier scolaire', bold, usedB)
  const line = encodeBundledType0('La rentree est fixee au lundi seize aout.', reg, usedR)

  const fb = embedType0(pdf, { fontMeta: bold, baseFont: 'FNTLXX+NoticeLab-Bold', usedMap: usedB })
  const baseCmapObj = pdf.addStream(
    '/Type /CMap /CMapName /Fontalba-Base-H /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /WMode 0',
    [
      '/CIDInit /ProcSet findresource begin',
      '12 dict begin',
      'begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> def',
      '/CMapName /Fontalba-Base-H def',
      '/CMapType 1 def',
      '/WMode 0 def',
      '1 begincodespacerange',
      '<0000> <FFFF>',
      'endcodespacerange',
      '1 begincidrange',
      '<0001> <00FF> 1',
      'endcidrange',
      'endcmap',
      'CMapName currentdict /CMap defineresource pop',
      'end',
      'end',
      '',
    ].join('\n'),
  )
  const fr = embedType0(pdf, {
    fontMeta: reg,
    baseFont: 'FNTLXX+NoticeLab-Regular',
    usedMap: usedR,
    encoding: {
      cmapName: 'Fontalba-Child-H',
      registry: 'Adobe',
      ordering: 'Identity',
      supplement: 0,
      wModeDict: 0,
      wModeStream: 0,
      useCMapDict: fail ? ref(baseCmapObj) : '/Identity-H',
      useCMapStreamLine: fail ? '/Fontalba-Base-H usecmap' : '/Identity-H usecmap',
      cidRanges: [[0x0001, 0x00ff, 1]],
    },
    cidSystemInfo: { registry: 'Adobe', ordering: 'Identity', supplement: 0 },
  })

  const res = assembleTaggedPDF(pdf, {
    title: 'Commune de Fontalba | Calendrier scolaire',
    lang: 'fr-CH',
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
    where: { object: fr.cmapObj, path: 'Page[1]/Resources/Font/FR/Encoding/UseCMap (indirect embedded custom CMap stream)' },
    pairDeltaObjects: [fr.cmapObj],
  }
}

export function group2Cases() {
  return [
    {
      pairId: '31-001-embedded-cmap-registry',
      condition: '31-001',
      mechanism: 'Type 0 font with embedded custom CMap where CIDFont CIDSystemInfo Registry differs from CMap Registry',
      build: case31_001_embeddedCmapRegistry,
      whyPass: 'Both the embedded CMap and descendant CIDFont declare NoticeLab as their CIDSystemInfo Registry.',
      whyFail: 'The descendant CIDFont declares Registry OtherReg while its embedded CMap declares NoticeLab.',
      readerImpactPass: 'PDF processors resolve character-collection compatibility between CMap and CIDFont cleanly.',
      readerImpactFail: 'Strict processors reject the mismatched character collection or misinterpret CIDs.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-001-indirect-xobject-registry',
      condition: '31-001',
      mechanism: 'Indirect CIDSystemInfo dictionaries on a page-2 Form XObject Type 0 font where CMap Registry differs',
      build: case31_001_indirectXObjectRegistry,
      whyPass: 'Indirect CIDSystemInfo dictionaries on both CMap and CIDFont inside the Form XObject share Registry NoticeLab.',
      whyFail: 'The indirect CMap CIDSystemInfo inside the page-2 Form XObject declares Registry AltRegistry instead of NoticeLab.',
      readerImpactPass: 'Embedded Form XObject text resolves its character collection consistently.',
      readerImpactFail: 'The Form XObject composite font has conflicting Registry values between CMap and CIDFont.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-001-identity-h-custom-registry',
      condition: '31-001',
      expected: 'pass',
      control: true,
      mechanism: 'Type 0 font with /Identity-H encoding and a custom CIDFont Registry (exempt by protocol)',
      build: case31_001_controlIdentityH,
      why: 'Matterhorn 31-001 applies only to Type 0 encodings other than Identity-H and Identity-V.',
      readerImpact: 'Identity-H maps character codes directly to CIDs regardless of the CIDFont Registry string.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'inapplicable-31-001-simple-font',
      condition: '31-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Document using only a simple TrueType font with no Type 0 composite fonts',
      build: case31_001_inapplicableSimpleFont,
      why: 'No Type 0 composite font exists in the document, so CIDSystemInfo Registry agreement does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-002-cidfont-ordering',
      condition: '31-002',
      mechanism: 'Type 0 font with embedded CMap where CIDFont CIDSystemInfo Ordering differs from CMap Ordering',
      build: case31_002_cidfontOrdering,
      whyPass: 'Both CMap and CIDFont declare Ordering Latin.',
      whyFail: 'The descendant CIDFont declares Ordering LatinAlt while its embedded CMap declares Latin.',
      readerImpactPass: 'Character collection ordering matches between CMap and CIDFont.',
      readerImpactFail: 'Mismatched Ordering strings break character-collection compatibility.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-002-inherited-resources-ordering',
      condition: '31-002',
      mechanism: 'Type 0 font declared in inherited /Pages /Resources with indirect CMap CIDSystemInfo Ordering mismatch',
      build: case31_002_inheritedResourcesOrdering,
      whyPass: 'The inherited Type 0 font resolves matching indirect Ordering Latin on CMap and CIDFont.',
      whyFail: 'The indirect CMap CIDSystemInfo in inherited /Pages /Resources declares Ordering Nordic while CIDFont declares Latin.',
      readerImpactPass: 'Inherited font resources resolve consistent character-collection ordering.',
      readerImpactFail: 'Checkers that miss inherited /Pages /Resources fail to spot the Ordering conflict.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-003-supplement-lower',
      condition: '31-003',
      mechanism: 'Type 0 font with embedded CMap where CIDFont Supplement (1) is less than CMap Supplement (2)',
      build: case31_003_supplementLower,
      whyPass: 'CIDFont Supplement (2) is equal to CMap Supplement (2).',
      whyFail: 'CIDFont Supplement (1) is lower than CMap Supplement (2).',
      readerImpactPass: 'The CIDFont covers at least the character collection supplement required by the CMap.',
      readerImpactFail: 'The CMap may reference CIDs introduced in a newer supplement than the CIDFont supports.',
      alsoTriggers: [],
      ambiguous: true,
      ambiguityReason: 'ISO 14289-1:2014 clause 7.21.3.1 wrote the Supplement inequality backwards (CIDFont <= CMap), whereas Matterhorn Protocol 1.1 (31-003) specifies CIDFont < CMap as the failure condition. This key follows Matterhorn 1.1; veraPDF 1.30.4 follows ISO 14289-1:2014.',
      repair: 'font',
    },
    {
      pairId: '31-003-xobject-indirect-supplement',
      condition: '31-003',
      mechanism: 'Page-2 Form XObject Type 0 font with indirect CIDSystemInfo where CIDFont Supplement (0) < CMap Supplement (3)',
      build: case31_003_xobjectIndirectSupplement,
      whyPass: 'CIDFont indirect Supplement (4) is greater than CMap indirect Supplement (3), which is permitted.',
      whyFail: 'CIDFont indirect Supplement (0) is less than CMap indirect Supplement (3).',
      readerImpactPass: 'A newer CIDFont supplement safely satisfies an older CMap supplement.',
      readerImpactFail: 'The Form XObject CMap expects supplement 3 while the CIDFont only provides supplement 0.',
      alsoTriggers: [],
      ambiguous: true,
      ambiguityReason: 'ISO 14289-1:2014 clause 7.21.3.1 specifies CIDFont <= CMap while Matterhorn 1.1 (31-003) specifies CIDFont >= CMap. This key follows Matterhorn 1.1.',
      repair: 'font',
    },
    {
      id: 'control-31-003-higher-cidfont-supplement',
      condition: '31-003',
      expected: 'pass',
      control: true,
      mechanism: 'CIDFont Supplement (5) strictly greater than CMap Supplement (2)',
      build: case31_003_controlHigherSupplement,
      why: 'Only a CIDFont Supplement strictly less than the CMap Supplement fails 31-003; a higher CIDFont Supplement is valid.',
      readerImpact: 'Backward-compatible CIDFont supplements render all CIDs defined by earlier CMaps.',
      alsoTriggers: [],
      ambiguous: true,
      ambiguityReason: 'Valid under Matterhorn 1.1 (31-003) and PostScript/PDF semantics, but rejected by veraPDF 1.30.4 due to the literal ISO 14289-1:2014 clause 7.21.3.1 wording.',
      repair: 'font',
    },
    {
      pairId: '31-004-wrong-name',
      condition: '31-004',
      mechanism: 'CIDFontType2 dictionary sets CIDToGIDMap to a Name (/DirectMap) other than /Identity',
      build: case31_004_wrongName,
      whyPass: 'CIDToGIDMap is set to the permitted name /Identity.',
      whyFail: 'CIDToGIDMap is set to /DirectMap, which is neither a stream nor /Identity.',
      readerImpactPass: 'CIDs map directly to TrueType glyph indices.',
      readerImpactFail: 'Readers cannot reliably map CIDs to TrueType glyph indices with an unrecognized name.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-004-indirect-array',
      condition: '31-004',
      mechanism: 'Page-2 CIDFontType2 sets indirect CIDToGIDMap to an array object instead of a stream',
      build: case31_004_indirectArray,
      whyPass: 'The indirect CIDToGIDMap object is a valid binary stream mapping CIDs to glyph indices.',
      whyFail: 'The indirect CIDToGIDMap object is an array [0 1 2], neither a stream nor /Identity.',
      readerImpactPass: 'The binary CIDToGIDMap stream translates each CID to its TrueType glyph index.',
      readerImpactFail: 'Glyph lookup fails because an array is not a valid CIDToGIDMap representation.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-004-binary-stream',
      condition: '31-004',
      expected: 'pass',
      control: true,
      mechanism: 'CIDFontType2 uses a valid binary CIDToGIDMap stream rather than /Identity',
      build: case31_004_controlStreamMap,
      why: 'Both a stream and /Identity are explicitly allowed as CIDToGIDMap values.',
      readerImpact: 'The binary stream provides an explicit CID-to-GID table for every used glyph.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-005-missing-direct',
      condition: '31-005',
      mechanism: 'CIDFontType2 dictionary on page 1 omits the CIDToGIDMap entry completely',
      build: case31_005_missingDirect,
      whyPass: 'The CIDFontType2 dictionary explicitly includes /CIDToGIDMap /Identity.',
      whyFail: 'The CIDFontType2 dictionary omits /CIDToGIDMap entirely.',
      readerImpactPass: 'CID-to-GID mapping is unambiguously declared.',
      readerImpactFail: 'Processors must guess a default CID-to-GID mapping, violating PDF/UA-1.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-005-missing-in-xobject',
      condition: '31-005',
      mechanism: 'CIDFontType2 dictionary referenced inside a Form XObject omits CIDToGIDMap',
      build: case31_005_missingInFormXObject,
      whyPass: 'The Form XObject CIDFontType2 dictionary includes /CIDToGIDMap /Identity.',
      whyFail: 'The Form XObject CIDFontType2 dictionary omits /CIDToGIDMap.',
      readerImpactPass: 'Form XObject text has an explicit CID-to-GID mapping.',
      readerImpactFail: 'Checkers that skip Form XObject font resources miss the absent CIDToGIDMap entry.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-006-unembedded-name',
      condition: '31-006',
      mechanism: 'Type 0 Encoding uses an unlisted CMap name (/Erlenbach-Custom-H) without embedding a CMap stream',
      build: case31_006_unembeddedCustomName,
      whyPass: 'Type 0 Encoding uses the predefined ISO 32000-1 Table 118 CMap /Identity-H.',
      whyFail: 'Type 0 Encoding names /Erlenbach-Custom-H, which is neither in Table 118 nor embedded.',
      readerImpactPass: 'Any compliant PDF reader recognizes /Identity-H without external resources.',
      readerImpactFail: 'Readers cannot decode character codes without the missing external CMap definition.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-006-indirect-unembedded-name',
      condition: '31-006',
      mechanism: 'Type 0 Encoding is an indirect reference to an unlisted CMap name (/Hautbois-Private-H)',
      build: case31_006_indirectUnembeddedName,
      whyPass: 'The indirect Encoding object resolves to the predefined CMap name /Identity-H.',
      whyFail: 'The indirect Encoding object resolves to /Hautbois-Private-H, neither predefined nor embedded.',
      readerImpactPass: 'Dereferencing the indirect Encoding yields a standard predefined CMap.',
      readerImpactFail: 'Lazy checkers that fail to dereference indirect Encoding names miss the non-standard CMap.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      id: 'control-31-006-embedded-custom-cmap',
      condition: '31-006',
      expected: 'pass',
      control: true,
      mechanism: 'Type 0 Encoding uses a custom non-Table-118 CMap name that is embedded as a CMap stream',
      build: case31_006_controlEmbeddedCustomCmap,
      why: 'Custom CMap names are permitted whenever the CMap program is embedded in the PDF.',
      readerImpact: 'The embedded CMap stream supplies the complete code-to-CID mapping.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-007-explicit-wmode-mismatch',
      condition: '31-007',
      mechanism: 'Embedded CMap dictionary declares /WMode 1 while the CMap stream declares /WMode 0 def',
      build: case31_007_explicitMismatch,
      whyPass: 'Both the CMap dictionary and the CMap stream declare WMode 0.',
      whyFail: 'The CMap dictionary declares /WMode 1 while the embedded CMap stream declares /WMode 0 def.',
      readerImpactPass: 'Horizontal writing mode is declared consistently in dictionary and stream.',
      readerImpactFail: 'Conflicting writing modes can cause readers to lay out or extract text with wrong orientation.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-007-default-dict-wmode',
      condition: '31-007',
      mechanism: 'Embedded CMap dictionary omits /WMode (defaulting to 0) while CMap stream declares /WMode 1 def',
      build: case31_007_defaultDictVsStreamOne,
      whyPass: 'The omitted dictionary /WMode (default 0) agrees with /WMode 0 def in the CMap stream.',
      whyFail: 'The omitted dictionary /WMode defaults to 0, contradicting /WMode 1 def in the CMap stream.',
      readerImpactPass: 'Default horizontal writing mode matches the embedded CMap stream.',
      readerImpactFail: 'Checkers that ignore omitted dictionary /WMode miss the mismatch against stream /WMode 1.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-008-unlisted-usecmap-name',
      condition: '31-008',
      mechanism: 'Embedded CMap specifies /UseCMap /Brunnen-Base-H (a name not in ISO 32000-1 Table 118)',
      build: case31_008_unlistedUseCMapName,
      whyPass: 'The embedded CMap references /Identity-H via /UseCMap, which is listed in ISO 32000-1 Table 118.',
      whyFail: 'The embedded CMap references /Brunnen-Base-H via /UseCMap, which is not listed in Table 118.',
      readerImpactPass: 'The base CMap is guaranteed to be known to every compliant PDF processor.',
      readerImpactFail: 'Readers cannot resolve inherited mappings from an unlisted external CMap.',
      alsoTriggers: [
        { condition: '31-006', reason: 'An unlisted external CMap name referenced via UseCMap is also neither listed in Table 118 nor embedded.' },
      ],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
    {
      pairId: '31-008-usecmap-embedded-stream',
      condition: '31-008',
      mechanism: 'Embedded CMap sets /UseCMap to an indirect embedded custom CMap stream not listed in Table 118',
      build: case31_008_useCMapEmbeddedStream,
      whyPass: 'The embedded CMap references predefined /Identity-H via /UseCMap.',
      whyFail: 'The embedded CMap references a custom embedded CMap stream via /UseCMap instead of a Table 118 CMap.',
      readerImpactPass: 'Base CMap resolution relies solely on a standard Table 118 CMap.',
      readerImpactFail: 'PDF/UA-1 restricts UseCMap targets to the predefined Table 118 list.',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'font',
    },
  ]
}
