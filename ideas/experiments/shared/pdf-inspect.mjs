// Single-PDF inspector: text, geometry, annotations and structure tree of all pages.
// Zero access to keys, filenames, or sibling files.
//
// Pages are laid out as one continuous strip, each page below the one before it, so
// "above" and "below" stay true across pages. Marked-content numbers restart on every
// page, so nodes carry a document-wide number: key = page * 1e6 + MCID, and form
// XObjects get their own range. node.kidOf(key) returns the original /K entry.
import { parsePDF, pageList, streamBytes, isRef, refId, decodePdfString } from './pdf-read.mjs'
import { paint, makeFonts } from './pdf-content.mjs'
export { decodePdfString }

export const PAGE_KEY = 1e6
const STREAM_KEY = 1e12
const mcidKey = (page, stm, mcid) => (stm === null ? page * PAGE_KEY : STREAM_KEY + stm * PAGE_KEY) + mcid

function newBucket(type, properties, shiftY) {
  const b = { type, properties, lines: [], vectorOps: 0, imageOps: 0, vectorFillColor: null, vectorStrokeColor: null, textColor: null }
  let box = [Infinity, Infinity, -Infinity, -Infinity], chars = 0, bold = 0
  b.expand = (x, y) => { y += shiftY; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] }
  b.text = l => {
    if (!l.text) return
    b.lines.push({ text: l.text, x: l.x, y: l.y + shiftY, size: l.size, bold: l.bold, width: l.x2 - l.x })
    b.textColor = l.color ?? b.textColor
    for (const [x, y] of [[l.x, l.y], [l.x2, l.y2]]) { b.expand(x, y - l.size * 0.25); b.expand(x, y + l.size * 0.85) }
    const n = l.text.replace(/\s+/g, '').length
    chars += n; if (l.bold) bold += n
  }
  b.finish = seqIdx => {
    const sizes = b.lines.map(l => l.size)
    let text = ''
    b.lines.forEach((l, i) => {
      const p = b.lines[i - 1]
      // Pieces that touch on one line are one word, as Word and browsers write them.
      const touch = p && Math.abs(p.y - l.y) < 1 && Math.abs(l.x - p.x - p.width) < l.size * 0.12
      text += (i && !touch ? ' ' : '') + l.text
    })
    return Object.assign(b, { seqIdx, text: text.replace(/\s+/g, ' ').trim(), bbox: Number.isFinite(box[0]) ? box : null,
      boldRatio: chars ? bold / chars : 0, maxFontSize: Math.max(0, ...sizes), minFontSize: sizes.length ? Math.min(...sizes) : 0 })
  }
  return b
}

export function inspectPdfBuffer(buf) {
  const parsed = parsePDF(buf)
  const { trailer, deref } = parsed
  const val = v => (isRef(v) ? deref(v).value : v)
  const catalog = val(trailer['/Root'])
  const warnings = []
  const pages = pageList(parsed), pageIndex = new Map(pages.map((p, i) => [p.id, i]))
  if (!pages.length) throw new Error('PDF has no pages')
  const fontOf = makeFonts(parsed)
  const mcidMap = new Map(), artifacts = [], annotationsByObjId = new Map(), buckets = []
  let shiftY = 0
  pages.forEach((page, pi) => {
    const [x0, y0, x1, y1] = page.mediaBox
    page.width = x1 - x0; page.height = y1 - y0
    if (pi) shiftY -= page.height + 100
    page.shiftY = shiftY
    const loose = newBucket('unmarked', {}, shiftY)
    const bucket = (kind, key, props, type) => {
      if (kind === 'unmarked') return loose
      if (kind === 'mcid') {
        const k = mcidKey(pi, key.stm, key.mcid)
        if (mcidMap.has(k)) return mcidMap.get(k)
        const b = newBucket(type, props, page.shiftY)
        b.page = pi; mcidMap.set(k, b); buckets.push(b)
        return b
      }
      const b = newBucket('Artifact', props, page.shiftY)
      b.page = pi; artifacts.push(b); buckets.push(b)
      return b
    }
    const streams = [val(page.dict['/Contents']) && isRef(page.dict['/Contents']) && !Array.isArray(val(page.dict['/Contents'])) ? page.dict['/Contents'] : val(page.dict['/Contents'])].flat().filter(isRef)
    const bytes = Buffer.concat(streams.flatMap(r => [streamBytes(deref(r)), Buffer.from('\n')]))
    paint(parsed, fontOf, bytes, page.resources, { bucket, warn: w => warnings.push(w) })
    for (const aref of val(page.dict['/Annots']) ?? []) {
      if (!isRef(aref)) continue
      const a = val(aref), rect = val(a['/Rect'])
      annotationsByObjId.set(refId(aref), {
        objId: refId(aref), page: pi, subtype: String(a['/Subtype'] || '').replace(/^\//, ''),
        rect: rect ? [rect[0], rect[1] + shiftY, rect[2], rect[3] + shiftY] : null,
        contents: decodePdfString(val(a['/Contents'])), structParent: a['/StructParent'],
      })
    }
  })
  buckets.forEach((b, i) => b.finish(i))
  const pageWidth = pages[0].width, pageHeight = pages[0].height

  // Parse StructTreeRoot & RoleMap
  const structRootRef = catalog['/StructTreeRoot']
  const structRoot = structRootRef ? deref(structRootRef).value : null
  const roleMapRaw = structRoot?.['/RoleMap']
    ? (isRef(structRoot['/RoleMap']) ? deref(structRoot['/RoleMap']).value : structRoot['/RoleMap'])
    : {}
  const roleMap = {}
  for (const [k, v] of Object.entries(roleMapRaw || {})) {
    roleMap[k.replace(/^\//, '')] = String(v).replace(/^\//, '')
  }

  const resolveRole = r => {
    let cur = r
    const seen = new Set()
    while (roleMap[cur] && !seen.has(cur)) {
      seen.add(cur)
      cur = roleMap[cur]
    }
    return cur
  }

  // Walk structure tree
  const nodes = []
  const nodeByObjId = new Map()
  const readingOrderItems = [] // leaves (MCIDs and OBJRs) in DFS structure order

  function parseAttrs(aVal) {
    if (!aVal) return []
    const arr = Array.isArray(aVal) ? aVal : [aVal]
    return arr.map(x => (isRef(x) ? deref(x).value : x)).filter(x => x && typeof x === 'object')
  }

  const docLang = decodePdfString(catalog['/Lang'])

  function walkStruct(refOrVal, parentNode, inheritedLang, inheritedPage) {
    if (!isRef(refOrVal) || nodeByObjId.has(refId(refOrVal))) return null
    const objId = refId(refOrVal)
    const dict = deref(refOrVal).value
    if (!dict || typeof dict !== 'object') return null
    if (dict['/Type'] === '/OBJR') {
      const objRef = dict['/Obj']
      const annotId = isRef(objRef) ? refId(objRef) : null
      const annot = annotId ? annotationsByObjId.get(annotId) : null
      readingOrderItems.push({
        kind: 'annot',
        objId: annotId,
        annot,
        node: parentNode,
        bbox: annot?.rect || null,
        text: annot?.contents || '',
      })
      return null
    }

    const rawRole = String(dict['/S'] || '').replace(/^\//, '')
    const role = resolveRole(rawRole)
    const ownLang = dict['/Lang'] ? decodePdfString(dict['/Lang']) : null
    const lang = ownLang || inheritedLang
    const pageOf = v => (isRef(v) ? pageIndex.get(refId(v)) : undefined)
    const page = pageOf(dict['/Pg']) ?? inheritedPage
    const rawKids = new Map()
    const node = {
      objId,
      rawRole,
      role,
      parent: parentNode,
      children: [],
      mcids: [],
      annotObjIds: [],
      attrs: parseAttrs(dict['/A']),
      alt: dict['/Alt'] ? decodePdfString(dict['/Alt']) : null,
      actualText: dict['/ActualText'] ? decodePdfString(dict['/ActualText']) : null,
      id: dict['/ID'] ? decodePdfString(dict['/ID']) : null,
      lang,
      ownLang,
      dict,
      page,
      kidOf: key => rawKids.get(key),
    }
    nodes.push(node)
    nodeByObjId.set(objId, node)

    const kVal = isRef(dict['/K']) && Array.isArray(val(dict['/K'])) ? val(dict['/K']) : dict['/K']
    const kids = Array.isArray(kVal) ? kVal : (kVal !== undefined ? [kVal] : [])
    for (const k of kids) {
      const mcr = isRef(k) ? val(k) : k
      if (typeof k === 'number' || mcr?.['/Type'] === '/MCR') {
        const key = typeof k === 'number' ? mcidKey(page ?? 0, null, k)
          : mcidKey(pageOf(mcr['/Pg']) ?? page ?? 0, isRef(mcr['/Stm']) ? refId(mcr['/Stm']) : null, mcr['/MCID'])
        node.mcids.push(key)
        rawKids.set(key, k)
        const mInfo = mcidMap.get(key)
        readingOrderItems.push({
          kind: 'mcid',
          mcid: key,
          node,
          bbox: mInfo?.bbox || null,
          text: mInfo?.text || '',
          info: mInfo || null,
        })
      } else if (isRef(k)) {
        const target = deref(k).value
        if (target && target['/Type'] === '/OBJR') {
          const aid = isRef(target['/Obj']) ? refId(target['/Obj']) : null
          if (aid) node.annotObjIds.push(aid)
          const annot = aid ? annotationsByObjId.get(aid) : null
          readingOrderItems.push({
            kind: 'annot',
            objId: aid,
            annot,
            node,
            bbox: annot?.rect || null,
            text: annot?.contents || '',
          })
        } else {
          const child = walkStruct(k, node, lang, page)
          if (child) node.children.push(child)
        }
      } else if (k && typeof k === 'object' && k['/Type'] === '/OBJR') {
        const aid = isRef(k['/Obj']) ? refId(k['/Obj']) : null
        if (aid) node.annotObjIds.push(aid)
        const annot = aid ? annotationsByObjId.get(aid) : null
        readingOrderItems.push({
          kind: 'annot',
          objId: aid,
          annot,
          node,
          bbox: annot?.rect || null,
          text: annot?.contents || '',
        })
      }
    }
    return node
  }

  let rootNode = null
  if (structRoot && structRoot['/K']) {
    for (const r of [isRef(structRoot['/K']) && Array.isArray(val(structRoot['/K'])) ? val(structRoot['/K']) : structRoot['/K']].flat()) {
      const n = walkStruct(r, null, docLang, undefined)
      rootNode ??= n
    }
  }

  // Helper to get aggregated text & bbox of any struct node
  const nodeMcidsDeep = node => {
    const out = [...node.mcids]
    for (const c of node.children) out.push(...nodeMcidsDeep(c))
    return out
  }
  const nodeText = node => {
    return nodeMcidsDeep(node)
      .map(m => mcidMap.get(m)?.text || '')
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
  const nodeBbox = node => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const m of nodeMcidsDeep(node)) {
      const b = mcidMap.get(m)?.bbox
      if (!b) continue
      if (b[0] < minX) minX = b[0]
      if (b[1] < minY) minY = b[1]
      if (b[2] > maxX) maxX = b[2]
      if (b[3] > maxY) maxY = b[3]
    }
    return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : null
  }

  // Parse XMP dc:title if present
  let xmpTitle = null
  if (catalog['/Metadata'] && isRef(catalog['/Metadata'])) {
    const xmpStr = streamBytes(deref(catalog['/Metadata']))?.toString('utf8') || ''
    const tm = xmpStr.match(/<dc:title>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/i)
    if (tm) xmpTitle = tm[1].trim()
  }

  return {
    parsed,
    pages,
    warnings,
    pageWidth,
    pageHeight,
    mcidMap,
    artifacts,
    annotationsByObjId,
    roleMap,
    docLang,
    xmpTitle,
    rootNode,
    nodes,
    nodeByObjId,
    readingOrderItems,
    nodeMcidsDeep,
    nodeText,
    nodeBbox,
  }
}
