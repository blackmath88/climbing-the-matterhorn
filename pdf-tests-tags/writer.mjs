import { readFileSync } from 'node:fs'
import { pageSize, palette, textBox } from '../twins/pdf.mjs'

export { pageSize, palette, textBox }

const AUTHOR = 'Gemeinde-Archiv'

export const hex = n => n.toString(16).padStart(4, '0').toUpperCase()
export const pdfString = s =>
  '<FEFF' + Array.from({ length: s.length }, (_, i) => hex(s.charCodeAt(i))).join('') + '>'
export const pdfAsciiString = s =>
  '(' + s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\r/g, '\\r').replace(/\n/g, '\\n') + ')'
export const xmlEsc = s =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]))
export const num = n => String(Number(n.toFixed(3)))
export const ref = n => `${n} 0 R`
export const arr = xs => `[${xs.join(' ')}]`

function loadFont(style, prefix) {
  const bytes = readFileSync(new URL(`../twins/NoticeLab-${style}.ttf`, import.meta.url))
  const u = i => bytes.readUInt16BE(i)
  const s = i => bytes.readInt16BE(i)
  const d = i => bytes.readUInt32BE(i)
  const tables = new Map(
    Array.from({ length: u(4) }, (_, i) => {
      const p = 12 + i * 16
      return [bytes.toString('ascii', p, p + 4), d(p + 8)]
    }),
  )
  const head = tables.get('head'),
    cmap = tables.get('cmap'),
    hhea = tables.get('hhea')
  const hmtx = tables.get('hmtx'),
    os2 = tables.get('OS/2'),
    post = tables.get('post')
  const glyf = tables.get('glyf'),
    loca = tables.get('loca')
  const scale = n => Math.round((n * 1000) / u(head + 18))
  const offsets = i => (s(head + 50) ? d(loca + i * 4) : u(loca + i * 2) * 2)
  const p = Array.from({ length: u(cmap + 2) }, (_, i) => cmap + d(cmap + 8 + i * 8)).find(
    q => u(q) === 4,
  )
  if (!p) throw Error('TrueType Unicode BMP cmap required')
  const segments = u(p + 6) / 2,
    end = p + 14,
    start = end + segments * 2 + 2
  const delta = start + segments * 2,
    range = delta + segments * 2
  const glyph = c => {
    for (let i = 0; i < segments; i++) {
      if (c < u(start + i * 2) || c > u(end + i * 2)) continue
      const a = range + i * 2,
        off = u(a)
      const index = off ? u(a + off + (c - u(start + i * 2)) * 2) : c
      return index ? (index + s(delta + i * 2)) & 65535 : 0
    }
    return 0
  }
  const width = gid => scale(u(hmtx + Math.min(gid, u(hhea + 34) - 1) * 4))
  const bounds = gid => {
    const a = offsets(gid),
      b = offsets(gid + 1)
    return a === b ? null : [2, 4, 6, 8].map(n => scale(s(glyf + a + n)))
  }
  const encode = (text, used) =>
    Array.from(text, ch => {
      const code = ch.codePointAt(0),
        gid = glyph(code)
      if (!gid || code > 65535) throw Error('Missing fixture glyph: ' + ch)
      if (used.has(gid) && used.get(gid) !== code)
        throw Error('Non-injective fixture glyph mapping: ' + ch)
      used.set(gid, code)
      return hex(gid)
    }).join('')
  return {
    bytes,
    glyph,
    width,
    bounds,
    encode,
    name: `${prefix}+NoticeLab-${style}`,
    ascent: scale(s(hhea + 4)),
    descent: scale(s(hhea + 6)),
    cap: u(os2) >= 2 ? scale(s(os2 + 88)) : bounds(glyph(72))[3],
    fontBox: [36, 38, 40, 42].map(i => scale(s(head + i))),
    italic: num(bytes.readInt32BE(post + 4) / 65536),
    stem: style === 'Bold' ? 120 : 80,
  }
}

export const fonts = {
  R: loadFont('Regular', 'NOLREG'),
  B: loadFont('Bold', 'NOLBLD'),
}

export class PDFBuilder {
  objects = [null]
  reserve() {
    return this.objects.push(null) - 1
  }
  put(n, body) {
    if (this.objects[n] !== null) throw Error('Double PDF object assignment: ' + n)
    this.objects[n] = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1')
    return n
  }
  add(body) {
    return this.put(this.reserve(), body)
  }
  stream(n, attrs, body) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1')
    const attrStr = attrs ? attrs.trim() + ' ' : ''
    return this.put(
      n,
      Buffer.concat([
        Buffer.from(`<< ${attrStr}/Length ${buf.length} >>\nstream\n`, 'latin1'),
        buf,
        Buffer.from('\nendstream', 'latin1'),
      ]),
    )
  }
  addStream(attrs, body) {
    return this.stream(this.reserve(), attrs, body)
  }
  finish(root, info) {
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < this.objects.length; i++) {
      const parts = [
        Buffer.from(`${i} 0 obj\n`, 'latin1'),
        this.objects[i] ?? Buffer.from('null', 'latin1'),
        Buffer.from('\nendobj\n', 'latin1'),
      ]
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      chunks.push(...parts)
      offset += parts.reduce((a, b) => a + b.length, 0)
    }
    chunks.push(
      Buffer.from(
        `xref\n0 ${entries.length}\n${entries.join('')}trailer\n<< /Size ${entries.length} /Root ${ref(root)} /Info ${ref(info)} >>\nstartxref\n${offset}\n%%EOF\n`,
        'latin1',
      ),
    )
    return Buffer.concat(chunks)
  }
}

export function embedFont(pdf, font, used) {
  const ff = pdf.addStream(`/Length1 ${font.bytes.length}`, font.bytes)
  const name = '/' + font.name
  const fd = pdf.add(
    `<< /Type /FontDescriptor /FontName ${name} /Flags 32 /FontBBox ${arr(font.fontBox)} /ItalicAngle ${font.italic} /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.cap} /StemV ${font.stem} /FontFile2 ${ref(ff)} >>`,
  )
  const entries = [...used].sort((a, b) => a[0] - b[0])
  // CIDSystemInfo values MUST be strings, never names.
  const cid = pdf.add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont ${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${ref(fd)} /CIDToGIDMap /Identity /DW 1000 /W ${arr(entries.flatMap(([g]) => [g, arr([font.width(g)])]))} >>`,
  )
  const cmap = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /NoticeLab-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
  ]
  for (let i = 0; i < entries.length; i += 100) {
    const group = entries.slice(i, i + 100)
    cmap.push(
      `${group.length} beginbfchar`,
      ...group.map(([g, u]) => `<${hex(g)}> <${hex(u)}>`),
      'endbfchar',
    )
  }
  cmap.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', '')
  const toUnicode = pdf.addStream('', cmap.join('\n'))
  return pdf.add(
    `<< /Type /Font /Subtype /Type0 /BaseFont ${name} /Encoding /Identity-H /DescendantFonts [${ref(cid)}] /ToUnicode ${ref(toUnicode)} >>`,
  )
}

export function paintText(lines, x, y, { font = 'R', size = 12, lead = 17, color = 'ink', renderMode = null } = {}, used) {
  const arrLines = Array.isArray(lines) ? lines : [lines]
  return arrLines
    .map((l, i) => {
      const tr = renderMode !== null ? ` ${renderMode} Tr` : ''
      const rg = renderMode === 3 ? '' : ` ${palette[color] ?? color} rg`
      return `BT /F${font} ${size} Tf${tr}${rg} 1 0 0 1 ${num(x)} ${num(y - i * lead)} Tm <${fonts[font].encode(l, used[font])}> Tj ET`
    })
    .join('\n')
}

export function paintRect(x, y, w, h, color = 'wash') {
  return `${palette[color] ?? color} rg ${num(x)} ${num(y)} ${num(w)} ${num(h)} re f`
}

export function paintRule(x, y, x2, y2 = y, color = 'line', width = 0.75) {
  return `${palette[color] ?? color} RG ${num(width)} w ${num(x)} ${num(y)} m ${num(x2)} ${num(y2)} l S`
}

export function buildXmp(title, { pdfua = true, author = AUTHOR } = {}) {
  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    `<rdf:Description rdf:about=""${pdfua ? ' xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/"' : ''} xmlns:dc="http://purl.org/dc/elements/1.1/">`,
    ...(pdfua ? ['<pdfuaid:part>1</pdfuaid:part>'] : []),
    `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title>`,
    `<dc:creator><rdf:Seq><rdf:li>${xmlEsc(author)}</rdf:li></rdf:Seq></dc:creator>`,
    '</rdf:Description>',
    '</rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
    '',
  ].join('\n')
}

/**
 * High-level flexible PDF composer.
 *
 * spec = {
 *   title: string,
 *   lang: string,
 *   pdfua?: boolean (default true),
 *   untagged?: boolean (default false),
 *   markInfo?: { marked?: boolean, suspects?: boolean, indirect?: boolean },
 *   roleMap?: Record<string, string> | { entries: Record<string, string>, indirect?: boolean },
 *   pages: Array<{
 *     size?: [number, number],
 *     buildContent: (ctx) => string, // returns content stream string
 *     xobjects?: Record<string, (ctx) => { obj: number }>,
 *     properties?: Record<string, string>,
 *     annots?: Array<(ctx) => { obj: number, structParentKey?: number, structElemId?: string }>,
 *     aa?: string,
 *     extraPageDict?: string,
 *   }>,
 *   structTree?: {
 *     rootKids: string[],
 *     nodes: Record<string, {
 *       role: string,
 *       page?: number, // 0-based page index, default 0
 *       kids: Array<string | { mcid: number, page?: number, stmObj?: number } | { objr: number, page?: number }>,
 *       alt?: string,
 *       actual?: string,
 *       lang?: string,
 *       attr?: string,
 *       id?: string,
 *     }>,
 *   },
 *   extraCatalog?: (ctx) => string,
 *   afterAll?: (ctx) => void,
 * }
 */
export function composePDF(spec) {
  const pdf = new PDFBuilder()
  const catalog = pdf.reserve()
  const pagesObj = pdf.reserve()
  const metadata = pdf.reserve()
  const info = pdf.reserve()
  const used = { R: new Map(), B: new Map() }

  const pageObjs = spec.pages.map(() => pdf.reserve())
  const contentObjs = spec.pages.map(() => pdf.reserve())

  const tagged = !spec.untagged && Boolean(spec.structTree)
  const structRoot = tagged ? pdf.reserve() : null
  const parentTree = tagged ? pdf.reserve() : null

  const tagObjs = Object.create(null)
  if (tagged) {
    for (const id of Object.keys(spec.structTree.nodes)) {
      tagObjs[id] = pdf.reserve()
    }
  }

  const ctx = {
    pdf,
    used,
    catalog,
    pagesObj,
    pageObjs,
    contentObjs,
    structRoot,
    parentTree,
    tagObjs,
    metadata,
    info,
    custom: Object.create(null),
    paintText: (lines, x, y, opts) => paintText(lines, x, y, opts, used),
    paintRect,
    paintRule,
  }

  // First pass: build XObjects, page contents, and annotations per page
  const pageResources = []
  const pageAnnots = []
  const annotParentEntries = [] // [key, elemObj]
  const parentTreeByPage = spec.pages.map(() => [])
  let nextParentKey = spec.pages.length // 0..pages.length-1 reserved for pages

  for (let pi = 0; pi < spec.pages.length; pi++) {
    const pSpec = spec.pages[pi]
    const xobjMap = {}
    if (pSpec.xobjects) {
      for (const [name, fn] of Object.entries(pSpec.xobjects)) {
        const res = fn(ctx, pi)
        xobjMap[name] = res.obj
        ctx.custom[`p${pi}_xobj_${name}`] = res.obj
      }
    }
    const propMap = {}
    if (pSpec.properties) {
      for (const [name, dictStr] of Object.entries(pSpec.properties)) {
        propMap[name] = dictStr
      }
    }
    const streamStr = pSpec.buildContent(ctx, pi)
    pdf.stream(contentObjs[pi], '', streamStr)

    const annots = []
    if (pSpec.annots) {
      for (const fn of pSpec.annots) {
        const key = nextParentKey++
        const aRes = fn(ctx, pi, key)
        annots.push(aRes.obj)
        if (aRes.structElemId && tagged) {
          annotParentEntries.push([key, tagObjs[aRes.structElemId]])
        }
      }
    }
    pageAnnots.push(annots)
    pageResources.push({ xobjMap, propMap })
  }

  // Embed only fonts actually used across all pages & XObjects
  const fontEntries = Object.entries(fonts)
    .filter(([k]) => used[k].size > 0)
    .map(([k, f]) => `/F${k} ${ref(embedFont(pdf, f, used[k]))}`)

  // Populate any deferred XObjects that needed fonts (optional callback)
  if (spec.afterFonts) spec.afterFonts(ctx, fontEntries)

  // Emit pages
  for (let pi = 0; pi < spec.pages.length; pi++) {
    const pSpec = spec.pages[pi]
    const size = pSpec.size ?? pageSize
    const { xobjMap, propMap } = pageResources[pi]
    const resParts = []
    if (fontEntries.length) resParts.push(`/Font << ${fontEntries.join(' ')} >>`)
    const xKeys = Object.keys(xobjMap)
    if (xKeys.length) {
      resParts.push(`/XObject << ${xKeys.map(k => `/${k} ${ref(xobjMap[k])}`).join(' ')} >>`)
    }
    const pKeys = Object.keys(propMap)
    if (pKeys.length) {
      resParts.push(`/Properties << ${pKeys.map(k => `/${k} ${propMap[k]}`).join(' ')} >>`)
    }
    const annots = pageAnnots[pi]
    const parts = [
      '/Type /Page',
      `/Parent ${ref(pagesObj)}`,
      `/MediaBox [0 0 ${size.join(' ')}]`,
      `/Resources << ${resParts.join(' ')} >>`,
      `/Contents ${ref(contentObjs[pi])}`,
    ]
    if (tagged) {
      parts.push(`/StructParents ${pi}`)
    }
    // Always set /Tabs /S on pages with annotations (and on tagged pages in general)
    if (annots.length || tagged) {
      parts.push('/Tabs /S')
    }
    if (annots.length) {
      parts.push(`/Annots ${arr(annots.map(ref))}`)
    }
    if (pSpec.aa) {
      parts.push(`/AA ${pSpec.aa}`)
    }
    if (pSpec.extraPageDict) {
      parts.push(pSpec.extraPageDict)
    }
    pdf.put(pageObjs[pi], `<< ${parts.join(' ')} >>`)
  }

  pdf.put(pagesObj, `<< /Type /Pages /Count ${pageObjs.length} /Kids ${arr(pageObjs.map(ref))} >>`)

  // Emit structure tree
  const nodePaths = Object.create(null)
  if (tagged) {
    const namedElements = []
    const walk = (id, parentObj, path) => {
      const n = spec.structTree.nodes[id]
      if (!n) throw Error('Missing struct node: ' + id)
      nodePaths[id] = { object: tagObjs[id], path }
      const pgIndex = n.page ?? 0
      const kids = n.kids.map((k, idx) => {
        const kp = `${path}/K[${idx}]`
        if (typeof k === 'string') {
          walk(k, tagObjs[id], kp)
          return ref(tagObjs[k])
        }
        if ('mcid' in k) {
          const kpIdx = k.page ?? pgIndex
          const resolvedStm = typeof k.stmObj === 'function' ? k.stmObj() : k.stmObj
          if (!resolvedStm) {
            parentTreeByPage[kpIdx][k.mcid] = ref(tagObjs[id])
            if (kpIdx === pgIndex) return String(k.mcid)
            return `<< /Type /MCR /Pg ${ref(pageObjs[kpIdx])} /MCID ${k.mcid} >>`
          }
          if (k.stmParentKey !== undefined) {
            // Form XObject with its own StructParents
            if (!ctx.custom.stmParents) ctx.custom.stmParents = new Map()
            if (!ctx.custom.stmParents.has(k.stmParentKey)) ctx.custom.stmParents.set(k.stmParentKey, [])
            ctx.custom.stmParents.get(k.stmParentKey)[k.mcid] = ref(tagObjs[id])
          } else {
            parentTreeByPage[kpIdx][k.mcid] = ref(tagObjs[id])
          }
          return `<< /Type /MCR /Pg ${ref(pageObjs[kpIdx])} /Stm ${ref(resolvedStm)} /MCID ${k.mcid} >>`
        }
        if ('objr' in k) {
          const kpIdx = k.page ?? pgIndex
          const resolvedObj = typeof k.objr === 'function' ? k.objr() : k.objr
          return `<< /Type /OBJR /Pg ${ref(pageObjs[kpIdx])} /Obj ${ref(resolvedObj)} >>`
        }
        throw Error('Unknown struct kid: ' + JSON.stringify(k))
      })
      if (n.id) namedElements.push([pdfString(n.id), ref(tagObjs[id])])
      const parts = [
        '/Type /StructElem',
        `/S /${n.role}`,
        `/P ${ref(parentObj)}`,
        `/Pg ${ref(pageObjs[pgIndex])}`,
        `/K ${arr(kids)}`,
      ]
      if (n.attr) parts.push(`/A ${n.attr}`)
      if (n.alt) parts.push(`/Alt ${pdfString(n.alt)}`)
      if (n.actual) parts.push(`/ActualText ${pdfString(n.actual)}`)
      if (n.lang) parts.push(`/Lang ${pdfString(n.lang)}`)
      if (n.id) parts.push(`/ID ${pdfString(n.id)}`)
      pdf.put(tagObjs[id], `<< ${parts.join(' ')} >>`)
    }

    const rootK = spec.structTree.rootKids.map((id, i) => {
      walk(id, structRoot, `StructTreeRoot/K[${i}]`)
      return ref(tagObjs[id])
    })

    // ParentTree /Nums
    const nums = []
    for (let pi = 0; pi < spec.pages.length; pi++) {
      const entries = parentTreeByPage[pi]
      nums.push(`${pi} ${arr(Array.from(entries, el => el ?? 'null'))}`)
    }
    if (ctx.custom.stmParents) {
      for (const [k, entries] of [...ctx.custom.stmParents.entries()].sort((a, b) => a[0] - b[0])) {
        nums.push(`${k} ${arr(Array.from(entries, el => el ?? 'null'))}`)
      }
    }
    for (const [k, elObj] of annotParentEntries.sort((a, b) => a[0] - b[0])) {
      nums.push(`${k} ${ref(elObj)}`)
    }
    const maxKey = Math.max(
      nextParentKey,
      ...(ctx.custom.stmParents ? [...ctx.custom.stmParents.keys()].map(k => k + 1) : [0]),
    )
    pdf.put(parentTree, `<< /Nums [${nums.join(' ')}] >>`)

    const rootParts = [
      '/Type /StructTreeRoot',
      `/K ${arr(rootK)}`,
      `/ParentTree ${ref(parentTree)}`,
      `/ParentTreeNextKey ${maxKey}`,
    ]
    if (namedElements.length) {
      namedElements.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      const idTreeObj = pdf.add(`<< /Names ${arr(namedElements.flat())} >>`)
      rootParts.push(`/IDTree ${ref(idTreeObj)}`)
    }
    if (spec.roleMap) {
      const isObj = 'entries' in spec.roleMap
      const entries = isObj ? spec.roleMap.entries : spec.roleMap
      const rmStr = `<< ${Object.entries(entries).map(([k, v]) => `/${k} /${v}`).join(' ')} >>`
      if (isObj && spec.roleMap.indirect) {
        const rmObj = pdf.add(rmStr)
        ctx.custom.roleMapObj = rmObj
        rootParts.push(`/RoleMap ${ref(rmObj)}`)
      } else {
        ctx.custom.roleMapObj = structRoot
        rootParts.push(`/RoleMap ${rmStr}`)
      }
    }
    pdf.put(structRoot, `<< ${rootParts.join(' ')} >>`)
  }

  // MarkInfo
  let markInfoPart = ''
  if (spec.markInfo !== null) {
    const mi = spec.markInfo ?? (tagged ? { marked: true } : { marked: false })
    const miParts = []
    if (mi.marked !== undefined) miParts.push(`/Marked ${mi.marked}`)
    if (mi.suspects !== undefined) miParts.push(`/Suspects ${mi.suspects}`)
    if (mi.userProperties !== undefined) miParts.push(`/UserProperties ${mi.userProperties}`)
    const miDict = `<< ${miParts.join(' ')} >>`
    if (mi.indirect) {
      const miObj = pdf.add(miDict)
      ctx.custom.markInfoObj = miObj
      markInfoPart = `/MarkInfo ${ref(miObj)}`
    } else {
      ctx.custom.markInfoObj = catalog
      markInfoPart = `/MarkInfo ${miDict}`
    }
  }

  const extraCat = spec.extraCatalog ? spec.extraCatalog(ctx) : ''
  const catParts = ['/Type /Catalog', `/Pages ${ref(pagesObj)}`]
  if (tagged) catParts.push(`/StructTreeRoot ${ref(structRoot)}`)
  if (markInfoPart) catParts.push(markInfoPart)
  if (spec.lang) catParts.push(`/Lang ${pdfString(spec.lang)}`)
  catParts.push('/ViewerPreferences << /DisplayDocTitle true >>')
  catParts.push(`/Metadata ${ref(metadata)}`)
  if (extraCat) catParts.push(extraCat)
  pdf.put(catalog, `<< ${catParts.join(' ')} >>`)

  pdf.put(info, `<< /Title ${pdfString(spec.title)} /Author ${pdfString(AUTHOR)} >>`)
  pdf.stream(
    metadata,
    '/Type /Metadata /Subtype /XML',
    buildXmp(spec.title, { pdfua: spec.pdfua ?? tagged }),
  )

  if (spec.afterAll) spec.afterAll(ctx)

  return {
    bytes: pdf.finish(catalog, info),
    ctx,
    nodePaths,
  }
}
