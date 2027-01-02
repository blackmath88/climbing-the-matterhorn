import { pageSize, palette, loadBundledFontMeta } from './twins-bridge.mjs'

export { pageSize, palette }

export const AUTHOR = 'Civic Print Workshop'
export const hex4 = n => n.toString(16).padStart(4, '0').toUpperCase()
export const hex2 = n => n.toString(16).padStart(2, '0').toUpperCase()
export const pdfString = s =>
  '<FEFF' + Array.from({ length: s.length }, (_, i) => hex4(s.charCodeAt(i))).join('') + '>'
export const xmlEscape = s =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]))
export const ref = n => `${n} 0 R`
export const arr = xs => '[' + xs.join(' ') + ']'

const bundledCache = {
  R: loadBundledFontMeta('Regular'),
  B: loadBundledFontMeta('Bold'),
}
export const getBundledFont = (style = 'R') => bundledCache[style]

export class PDFDoc {
  constructor() {
    this.objects = [null]
  }
  reserve() {
    return this.objects.push(null) - 1
  }
  put(n, body) {
    if (this.objects[n] !== null) throw new Error(`Double PDF object assignment: ${n}`)
    this.objects[n] = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1')
    return n
  }
  add(body) {
    return this.put(this.reserve(), body)
  }
  stream(n, attrs, body) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1')
    const attrStr = attrs ? attrs + ' ' : ''
    const header = Buffer.from(`<< ${attrStr}/Length ${buf.length} >>\nstream\n`, 'latin1')
    return this.put(n, Buffer.concat([header, buf, Buffer.from('\nendstream', 'latin1')]))
  }
  addStream(attrs, body) {
    return this.stream(this.reserve(), attrs, body)
  }
  finish(root, info) {
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < this.objects.length; i++) {
      const body = this.objects[i] ?? Buffer.from('null', 'latin1')
      const parts = [Buffer.from(`${i} 0 obj\n`, 'latin1'), body, Buffer.from('\nendobj\n', 'latin1')]
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      chunks.push(...parts)
      offset += parts[0].length + parts[1].length + parts[2].length
    }
    const trailer =
      `xref\n0 ${entries.length}\n${entries.join('')}` +
      `trailer\n<< /Size ${entries.length} /Root ${ref(root)} /Info ${ref(info)} >>\n` +
      `startxref\n${offset}\n%%EOF\n`
    chunks.push(Buffer.from(trailer, 'latin1'))
    return Buffer.concat(chunks)
  }
}

export function buildToUnicodeCMap(entries, { cmapName = 'FontLab-UCS', codeBytes = 2, useRange = false } = {}) {
  const padHex = codeBytes === 1 ? hex2 : hex4
  const maxCode = codeBytes === 1 ? 'FF' : 'FFFF'
  const minCode = codeBytes === 1 ? '00' : '0000'
  const lines = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    `/CMapName /${cmapName} def`,
    '/CMapType 2 def',
    '1 begincodespacerange',
    `<${minCode}> <${maxCode}>`,
    'endcodespacerange',
  ]
  const sorted = [...entries].sort((a, b) => a[0] - b[0])
  if (useRange && sorted.length > 0) {
    // Group into contiguous ranges where dst increments by 1
    const ranges = []
    for (const [src, dst] of sorted) {
      if (typeof dst !== 'number') {
        ranges.push({ start: src, end: src, dst })
        continue
      }
      const prev = ranges[ranges.length - 1]
      if (prev && typeof prev.dst === 'number' && src === prev.end + 1 && dst === prev.dst + (src - prev.start)) {
        prev.end = src
      } else {
        ranges.push({ start: src, end: src, dst })
      }
    }
    for (let i = 0; i < ranges.length; i += 100) {
      const grp = ranges.slice(i, i + 100)
      lines.push(`${grp.length} beginbfrange`)
      for (const r of grp) {
        const dstHex = typeof r.dst === 'string' ? r.dst : hex4(r.dst)
        lines.push(`<${padHex(r.start)}> <${padHex(r.end)}> <${dstHex}>`)
      }
      lines.push('endbfrange')
    }
  } else {
    for (let i = 0; i < sorted.length; i += 100) {
      const grp = sorted.slice(i, i + 100)
      lines.push(`${grp.length} beginbfchar`)
      for (const [src, dst] of grp) {
        const dstHex = typeof dst === 'string' ? dst : hex4(dst)
        lines.push(`<${padHex(src)}> <${dstHex}>`)
      }
      lines.push('endbfchar')
    }
  }
  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', '')
  return lines.join('\n')
}

export function buildEmbeddedCMapStream({
  cmapName = 'Custom-H',
  registry = 'NoticeLab',
  ordering = 'Latin',
  supplement = 0,
  wModeStream = 0,
  cidRanges = [[0x0001, 0x00ff, 1]],
  useCMapStreamLine = null,
} = {}) {
  const lines = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    ...(useCMapStreamLine ? [useCMapStreamLine] : []),
    `/CIDSystemInfo << /Registry (${registry}) /Ordering (${ordering}) /Supplement ${supplement} >> def`,
    `/CMapName /${cmapName} def`,
    '/CMapType 1 def',
    `/WMode ${wModeStream} def`,
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    `${cidRanges.length} begincidrange`,
    ...cidRanges.map(([s, e, cid]) => `<${hex4(s)}> <${hex4(e)}> ${cid}`),
    'endcidrange',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
    '',
  ]
  return lines.join('\n')
}

// Encode ASCII/Latin string with bundled NoticeLab font into 2-byte GID hex codes
export function encodeBundledType0(text, fontMeta, usedMap) {
  let out = ''
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    const gid = fontMeta.glyphForUnicode(cp)
    if (!gid) throw new Error(`Missing glyph in NoticeLab-${fontMeta.style}: ${ch}`)
    usedMap.set(gid, cp)
    out += hex4(gid)
  }
  return out
}

// Embed a Type 0 CIDFontType2 font with full customizability for font-condition testing.
export function embedType0(pdf, {
  fontMeta = getBundledFont('R'),
  fontBytes = null,
  baseFont = 'FNTLAB+NoticeLab-Regular',
  usedMap, // Map<codeOrCid, unicode>
  encoding = '/Identity-H', // string name, or { stream, cmapName, registry, ordering, supplement, wModeDict, wModeStream, useCMapDict, indirectCidSys, indirectWMode }
  cidSystemInfo = { registry: 'Adobe', ordering: 'Identity', supplement: 0 },
  indirectCidSystemInfo = false,
  cidToGidMap = '/Identity', // '/Identity' | Buffer | string (literal PDF value) | null (omit)
  indirectCidToGidMap = false,
  cidSet = null, // Buffer | null
  embedProgram = true,
  flags = 32,
  widthsOverride = null, // Map<cid, width> or null
  dw = 1000,
  toUnicodeEntries = undefined, // array of [code, unicode] | null (omit) | undefined (derive from usedMap)
  toUnicodeOpts = {},
  indirectToUnicode = true,
  extraFontEntries = '',
  extraCidEntries = '',
  extraFdEntries = '',
} = {}) {
  const bytes = fontBytes ?? fontMeta.bytes
  let ffObj = null
  if (embedProgram) {
    ffObj = pdf.addStream(`/Length1 ${bytes.length}`, bytes)
  }
  let cidSetObj = null
  if (cidSet) {
    cidSetObj = pdf.addStream('', cidSet)
  }
  const fdParts = [
    '/Type /FontDescriptor',
    `/FontName /${baseFont}`,
    `/Flags ${flags}`,
    `/FontBBox ${arr(fontMeta.fontBBox)}`,
    `/ItalicAngle ${fontMeta.italicAngle}`,
    `/Ascent ${fontMeta.ascent}`,
    `/Descent ${fontMeta.descent}`,
    `/CapHeight ${fontMeta.capHeight}`,
    `/StemV ${fontMeta.stemV}`,
    ...(ffObj ? [`/FontFile2 ${ref(ffObj)}`] : []),
    ...(cidSetObj ? [`/CIDSet ${ref(cidSetObj)}`] : []),
    ...(extraFdEntries ? [extraFdEntries] : []),
  ]
  const fdObj = pdf.add(`<< ${fdParts.join(' ')} >>`)

  const cidSysDictStr = `<< /Registry (${cidSystemInfo.registry}) /Ordering (${cidSystemInfo.ordering}) /Supplement ${cidSystemInfo.supplement} >>`
  let cidSysObj = null
  let cidSysVal = cidSysDictStr
  if (indirectCidSystemInfo) {
    cidSysObj = pdf.add(cidSysDictStr)
    cidSysVal = ref(cidSysObj)
  }

  let cidToGidObj = null
  let cidToGidEntry = ''
  if (cidToGidMap !== null) {
    if (Buffer.isBuffer(cidToGidMap)) {
      cidToGidObj = pdf.addStream('', cidToGidMap)
      cidToGidEntry = `/CIDToGIDMap ${ref(cidToGidObj)}`
    } else if (indirectCidToGidMap) {
      cidToGidObj = pdf.add(cidToGidMap)
      cidToGidEntry = `/CIDToGIDMap ${ref(cidToGidObj)}`
    } else {
      cidToGidEntry = `/CIDToGIDMap ${cidToGidMap}`
    }
  }

  const usedEntries = [...usedMap.entries()].sort((a, b) => a[0] - b[0])
  const wItems = usedEntries.flatMap(([cid]) => {
    const w = widthsOverride && widthsOverride.has(cid) ? widthsOverride.get(cid) : fontMeta.width(cid)
    return [cid, arr([w])]
  })

  const cidParts = [
    '/Type /Font',
    '/Subtype /CIDFontType2',
    `/BaseFont /${baseFont}`,
    `/CIDSystemInfo ${cidSysVal}`,
    `/FontDescriptor ${ref(fdObj)}`,
    ...(cidToGidEntry ? [cidToGidEntry] : []),
    `/DW ${dw}`,
    `/W ${arr(wItems)}`,
    ...(extraCidEntries ? [extraCidEntries] : []),
  ]
  const cidObj = pdf.add(`<< ${cidParts.join(' ')} >>`)

  let cmapObj = null
  let cmapCidSysObj = null
  let wModeObj = null
  let encodingVal = encoding
  if (typeof encoding === 'object' && encoding !== null) {
    const cSysStr = `<< /Registry (${encoding.registry}) /Ordering (${encoding.ordering}) /Supplement ${encoding.supplement} >>`
    let cSysVal = cSysStr
    if (encoding.indirectCidSys) {
      cmapCidSysObj = pdf.add(cSysStr)
      cSysVal = ref(cmapCidSysObj)
    }
    let wModeVal = encoding.wModeDict !== undefined ? String(encoding.wModeDict) : '0'
    if (encoding.indirectWMode && encoding.wModeDict !== undefined) {
      wModeObj = pdf.add(String(encoding.wModeDict))
      wModeVal = ref(wModeObj)
    }
    const cmapAttrs = [
      '/Type /CMap',
      `/CMapName /${encoding.cmapName}`,
      `/CIDSystemInfo ${cSysVal}`,
      ...(encoding.wModeDict !== undefined ? [`/WMode ${wModeVal}`] : []),
      ...(encoding.useCMapDict ? [`/UseCMap ${encoding.useCMapDict}`] : []),
    ].join(' ')
    const streamBody = encoding.stream ?? buildEmbeddedCMapStream({
      cmapName: encoding.cmapName,
      registry: encoding.registry,
      ordering: encoding.ordering,
      supplement: encoding.supplement,
      wModeStream: encoding.wModeStream ?? 0,
      cidRanges: encoding.cidRanges ?? [[0x0001, 0x00ff, 1]],
      useCMapStreamLine: encoding.useCMapStreamLine ?? null,
    })
    cmapObj = pdf.addStream(cmapAttrs, streamBody)
    encodingVal = ref(cmapObj)
  }

  let toUnicodeObj = null
  if (toUnicodeEntries !== null) {
    const entries = toUnicodeEntries === undefined ? usedEntries : toUnicodeEntries
    const cmapStr = typeof entries === 'string'
      ? entries
      : buildToUnicodeCMap(entries, { codeBytes: 2, ...toUnicodeOpts })
    toUnicodeObj = pdf.addStream('', cmapStr)
  }

  const fontParts = [
    '/Type /Font',
    '/Subtype /Type0',
    `/BaseFont /${baseFont}`,
    `/Encoding ${encodingVal}`,
    `/DescendantFonts [${ref(cidObj)}]`,
    ...(toUnicodeObj ? [`/ToUnicode ${ref(toUnicodeObj)}`] : []),
    ...(extraFontEntries ? [extraFontEntries] : []),
  ]
  const fontObj = pdf.add(`<< ${fontParts.join(' ')} >>`)

  return { fontObj, cidObj, fdObj, ffObj, toUnicodeObj, cmapObj, cidSysObj, cmapCidSysObj, wModeObj, cidToGidObj, cidSetObj }
}

// Embed a simple TrueType font (/Subtype /TrueType)
export function embedSimpleTrueType(pdf, {
  fontMeta = getBundledFont('R'),
  fontBytes = null,
  baseFont = 'FNTLAB+NoticeLab-Regular',
  flags = 32, // 32 = non-symbolic, 4 = symbolic
  encoding = '/WinAnsiEncoding', // string, object { baseEncoding, differences, indirect }, or null (omit)
  firstChar = 32,
  lastChar = 126,
  widths = null, // array of numbers length (lastChar - firstChar + 1)
  embedProgram = true,
  toUnicodeEntries = null, // null = omit, or array of [byteCode, unicode]
  toUnicodeOpts = {},
  extraFontEntries = '',
} = {}) {
  const bytes = fontBytes ?? fontMeta.bytes
  let ffObj = null
  if (embedProgram) {
    ffObj = pdf.addStream(`/Length1 ${bytes.length}`, bytes)
  }
  const fdParts = [
    '/Type /FontDescriptor',
    `/FontName /${baseFont}`,
    `/Flags ${flags}`,
    `/FontBBox ${arr(fontMeta.fontBBox)}`,
    `/ItalicAngle ${fontMeta.italicAngle}`,
    `/Ascent ${fontMeta.ascent}`,
    `/Descent ${fontMeta.descent}`,
    `/CapHeight ${fontMeta.capHeight}`,
    `/StemV ${fontMeta.stemV}`,
    ...(ffObj ? [`/FontFile2 ${ref(ffObj)}`] : []),
  ]
  const fdObj = pdf.add(`<< ${fdParts.join(' ')} >>`)

  const wArr = widths ?? Array.from({ length: lastChar - firstChar + 1 }, (_, i) => {
    const gid = fontMeta.glyphForUnicode(firstChar + i)
    return gid ? fontMeta.width(gid) : fontMeta.width(0)
  })
  const widthsObj = pdf.add(arr(wArr))

  let encObj = null
  let encEntry = ''
  if (encoding !== null) {
    if (typeof encoding === 'string') {
      encEntry = `/Encoding ${encoding}`
    } else {
      const parts = ['/Type /Encoding']
      if (encoding.baseEncoding) parts.push(`/BaseEncoding ${encoding.baseEncoding}`)
      if (encoding.differences) parts.push(`/Differences ${arr(encoding.differences)}`)
      const dictStr = `<< ${parts.join(' ')} >>`
      if (encoding.indirect !== false) {
        encObj = pdf.add(dictStr)
        encEntry = `/Encoding ${ref(encObj)}`
      } else {
        encEntry = `/Encoding ${dictStr}`
      }
    }
  }

  let toUnicodeObj = null
  if (toUnicodeEntries !== null) {
    const cmapStr = typeof toUnicodeEntries === 'string'
      ? toUnicodeEntries
      : buildToUnicodeCMap(toUnicodeEntries, { codeBytes: 1, ...toUnicodeOpts })
    toUnicodeObj = pdf.addStream('', cmapStr)
  }

  const fontParts = [
    '/Type /Font',
    '/Subtype /TrueType',
    `/BaseFont /${baseFont}`,
    `/FirstChar ${firstChar}`,
    `/LastChar ${lastChar}`,
    `/Widths ${ref(widthsObj)}`,
    `/FontDescriptor ${ref(fdObj)}`,
    ...(encEntry ? [encEntry] : []),
    ...(toUnicodeObj ? [`/ToUnicode ${ref(toUnicodeObj)}`] : []),
    ...(extraFontEntries ? [extraFontEntries] : []),
  ]
  const fontObj = pdf.add(`<< ${fontParts.join(' ')} >>`)
  return { fontObj, fdObj, ffObj, widthsObj, encObj, toUnicodeObj }
}

// Embed a minimal valid Type 3 font
export function embedType3(pdf, {
  name = 'NoticeT3',
  glyphs, // Map<code, { name, width, draw }> e.g. code 65 -> { name: 'A', width: 600, draw: '600 0 d0 50 0 500 700 re f' }
  baseEncoding = '/WinAnsiEncoding',
  toUnicodeEntries = null,
  toUnicodeOpts = {},
} = {}) {
  const codes = [...glyphs.keys()].sort((a, b) => a - b)
  const firstChar = codes[0]
  const lastChar = codes[codes.length - 1]
  const charProcPairs = []
  const diffs = []
  for (const c of codes) {
    const g = glyphs.get(c)
    const procObj = pdf.addStream('', g.draw)
    charProcPairs.push(`/${g.name} ${ref(procObj)}`)
    diffs.push(c, `/${g.name}`)
  }
  const charProcsObj = pdf.add(`<< ${charProcPairs.join(' ')} >>`)
  const encParts = ['/Type /Encoding']
  if (baseEncoding) encParts.push(`/BaseEncoding ${baseEncoding}`)
  encParts.push(`/Differences ${arr(diffs)}`)
  const encObj = pdf.add(`<< ${encParts.join(' ')} >>`)

  const wArr = []
  for (let c = firstChar; c <= lastChar; c++) {
    wArr.push(glyphs.has(c) ? glyphs.get(c).width : 0)
  }
  const widthsObj = pdf.add(arr(wArr))

  let toUnicodeObj = null
  if (toUnicodeEntries !== null) {
    const cmapStr = typeof toUnicodeEntries === 'string'
      ? toUnicodeEntries
      : buildToUnicodeCMap(toUnicodeEntries, { codeBytes: 1, ...toUnicodeOpts })
    toUnicodeObj = pdf.addStream('', cmapStr)
  }

  const fontParts = [
    '/Type /Font',
    '/Subtype /Type3',
    `/Name /${name}`,
    '/FontBBox [0 0 700 700]',
    '/FontMatrix [0.001 0 0 0.001 0 0]',
    `/CharProcs ${ref(charProcsObj)}`,
    `/Encoding ${ref(encObj)}`,
    `/FirstChar ${firstChar}`,
    `/LastChar ${lastChar}`,
    `/Widths ${ref(widthsObj)}`,
    ...(toUnicodeObj ? [`/ToUnicode ${ref(toUnicodeObj)}`] : []),
  ]
  const fontObj = pdf.add(`<< ${fontParts.join(' ')} >>`)
  return { fontObj, charProcsObj, encObj, widthsObj, toUnicodeObj }
}

// High-level tagged PDF/UA-1 document assembler supporting 1+ pages, Form XObjects, and custom fonts.
// `pagesSpec`: array of {
//   blocks: [{ mcid, role, alt, actualText, lang, streamOps }], // streamOps is raw PDF operators inside BDC..EMC
//   fontRes: { F1: fontObj, ... },
//   xobjectRes?: { Fm1: xobjObj, ... },
//   inheritResources?: boolean,
// }
export function assembleTaggedPDF(pdf, {
  title,
  lang = 'en-US',
  pagesSpec,
  inheritedFontRes = null,
  roleMap = null,
  extraRootEntries = '',
} = {}) {
  const catalog = pdf.reserve()
  const pagesObj = pdf.reserve()
  const metadata = pdf.reserve()
  const structRoot = pdf.reserve()
  const parentTree = pdf.reserve()
  const info = pdf.reserve()
  const docElem = pdf.reserve()

  const pageObjs = pagesSpec.map(() => pdf.reserve())
  const docKids = []
  const parentTreeNums = []
  const structElems = []

  for (let pIdx = 0; pIdx < pagesSpec.length; pIdx++) {
    const pSpec = pagesSpec[pIdx]
    const pageObj = pageObjs[pIdx]
    const contentChunks = []
    const pageParents = []

    for (let bIdx = 0; bIdx < pSpec.blocks.length; bIdx++) {
      const blk = pSpec.blocks[bIdx]
      if (blk.artifact) {
        const sub = blk.artifactSubtype ? ` /Subtype /${blk.artifactSubtype}` : ''
        contentChunks.push(`/Artifact << /Type /${blk.artifact}${sub} >> BDC\nq\n${blk.ops}\nQ\nEMC`)
        continue
      }
      const mcid = blk.mcid ?? pageParents.length
      const elemObj = pdf.reserve()
      docKids.push(ref(elemObj))
      pageParents[mcid] = ref(elemObj)

      const kVal = blk.xobjectKids ? arr(blk.xobjectKids) : String(mcid)
      const elemParts = [
        '/Type /StructElem',
        `/S /${blk.role}`,
        `/P ${ref(docElem)}`,
        `/Pg ${ref(pageObj)}`,
        `/K ${kVal}`,
        ...(blk.alt ? [`/Alt ${pdfString(blk.alt)}`] : []),
        ...(blk.actualText ? [`/ActualText ${pdfString(blk.actualText)}`] : []),
        ...(blk.lang ? [`/Lang ${pdfString(blk.lang)}`] : []),
      ]
      pdf.put(elemObj, `<< ${elemParts.join(' ')} >>`)
      structElems.push({ id: blk.id, object: elemObj, role: blk.role, page: pIdx + 1, mcid })

      const bdcTag = blk.bdcTag ?? 'Span'
      const bdcProps = blk.bdcActualText
        ? `<< /MCID ${mcid} /ActualText ${pdfString(blk.bdcActualText)} >>`
        : `<< /MCID ${mcid} >>`
      contentChunks.push(`/${bdcTag} ${bdcProps} BDC\nq\n${blk.ops}\nQ\nEMC`)
    }

    const contentObj = pdf.addStream('', contentChunks.join('\n') + '\n')
    const resParts = []
    if (pSpec.fontRes && Object.keys(pSpec.fontRes).length > 0) {
      const entries = Object.entries(pSpec.fontRes).map(([k, v]) => `/${k} ${ref(v)}`).join(' ')
      resParts.push(`/Font << ${entries} >>`)
    }
    if (pSpec.xobjectRes && Object.keys(pSpec.xobjectRes).length > 0) {
      const entries = Object.entries(pSpec.xobjectRes).map(([k, v]) => `/${k} ${ref(v)}`).join(' ')
      resParts.push(`/XObject << ${entries} >>`)
    }
    const resEntry = pSpec.inheritResources ? '' : ` /Resources << ${resParts.join(' ')} >>`

    pdf.put(
      pageObj,
      `<< /Type /Page /Parent ${ref(pagesObj)} /MediaBox [0 0 ${pageSize.join(' ')}]${resEntry}` +
        ` /Contents ${ref(contentObj)} /StructParents ${pIdx} /Tabs /S >>`,
    )
    parentTreeNums.push(`${pIdx} ${arr(pageParents.map(e => e ?? 'null'))}`)
  }

  let pagesResEntry = ''
  if (inheritedFontRes && Object.keys(inheritedFontRes).length > 0) {
    const entries = Object.entries(inheritedFontRes).map(([k, v]) => `/${k} ${ref(v)}`).join(' ')
    pagesResEntry = ` /Resources << /Font << ${entries} >> >>`
  }
  pdf.put(
    pagesObj,
    `<< /Type /Pages /Count ${pageObjs.length} /Kids ${arr(pageObjs.map(ref))}${pagesResEntry} >>`,
  )
  pdf.put(
    docElem,
    `<< /Type /StructElem /S /Document /P ${ref(structRoot)} /K ${arr(docKids)} >>`,
  )
  pdf.put(parentTree, `<< /Nums [${parentTreeNums.join(' ')}] >>`)
  const roleMapEntry = roleMap
    ? ' /RoleMap << ' + Object.entries(roleMap).map(([k, v]) => `/${k} /${v}`).join(' ') + ' >>'
    : ''
  pdf.put(
    structRoot,
    `<< /Type /StructTreeRoot /K [${ref(docElem)}] /ParentTree ${ref(parentTree)} /ParentTreeNextKey ${pagesSpec.length}${roleMapEntry} >>`,
  )
  pdf.put(
    catalog,
    `<< /Type /Catalog /Pages ${ref(pagesObj)} /StructTreeRoot ${ref(structRoot)} /MarkInfo << /Marked true >> /Lang ${pdfString(lang)} /ViewerPreferences << /DisplayDocTitle true >> /Metadata ${ref(metadata)}${extraRootEntries} >>`,
  )
  pdf.put(info, `<< /Title ${pdfString(title)} /Author ${pdfString(AUTHOR)} >>`)
  pdf.stream(
    metadata,
    '/Type /Metadata /Subtype /XML',
    [
      '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '<rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
      '<pdfuaid:part>1</pdfuaid:part>',
      `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li></rdf:Alt></dc:title>`,
      `<dc:creator><rdf:Seq><rdf:li>${AUTHOR}</rdf:li></rdf:Seq></dc:creator>`,
      '</rdf:Description></rdf:RDF></x:xmpmeta>',
      '<?xpacket end="w"?>',
      '',
    ].join('\n'),
  )

  return {
    bytes: pdf.finish(catalog, info),
    catalog,
    pagesObj,
    pageObjs,
    structRoot,
    structElems,
    metadata,
  }
}

// Helper to draw a standard municipal notice header block using bundled NoticeLab-Bold
export function headerOps(fontName, place, title, fontMeta, usedMap) {
  const placeHex = encodeBundledType0(place, fontMeta, usedMap)
  const titleHex = encodeBundledType0(title, fontMeta, usedMap)
  return {
    mastOps: `BT /${fontName} 11 Tf ${palette.accent} rg 1 0 0 1 48 783 Tm <${placeHex}> Tj ET`,
    titleOps: `BT /${fontName} 22 Tf ${palette.ink} rg 1 0 0 1 48 740 Tm <${titleHex}> Tj ET`,
  }
}
