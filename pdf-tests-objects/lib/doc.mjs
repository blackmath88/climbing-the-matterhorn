// Multi-page tagged-PDF assembly for the objects corpus. Every visible mark lives inside a
// marked-content sequence; every structure element gets reciprocal /P and ParentTree links.
// Cases add pages, blocks, annotations and catalog features, then call finish().
import {Pdf, nm, str, raw, ref, sha256, withKeyAttr} from './core.mjs'
import {loadFont, embedFont} from './fonts.mjs'
import {makeHandler} from './security.mjs'

export const PAGE = [595, 842]
export const GRAY = {
  ink: '0.105 0.153 0.184', accent: '0.027 0.314 0.349', muted: '0.255 0.31 0.34',
  wash: '0.919 0.961 0.956', line: '0.72 0.81 0.81', green: '0.078 0.37 0.20',
  burgundy: '0.59 0.12 0.25', white: '1 1 1', night: '0.08 0.10 0.12',
}
const AUTHOR = 'Perplexity Computer'
const xml = s => s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]))

function xmpPacket(title) {
  return [
    '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<pdfuaid:part>1</pdfuaid:part>',
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + xml(title) + '</rdf:li></rdf:Alt></dc:title>',
    '<dc:creator><rdf:Seq><rdf:li>' + AUTHOR + '</rdf:li></rdf:Seq></dc:creator>',
    '</rdf:Description></rdf:RDF></x:xmpmeta>',
    '<?xpacket end="w"?>',
    '',
  ].join('\n')
}

export class Doc {
  constructor({id, lang = 'de-CH', title}) {
    this.id = id
    this.lang = lang
    this.title = title
    this.pdf = new Pdf()
    this.fonts = {R: loadFont('Regular', 'NOLREG'), B: loadFont('Bold', 'NOLBLD')}
    this.used = {R: new Map(), B: new Map()}
    this.pages = []
    this.nodes = new Map() // id -> {role,kids,...}
    this.annots = new Map() // id -> record
    this.blocks = new Map() // id -> {pageIdx, mcid, parentRef}
    this.catalogExtra = {}
    this.acroFormFields = []
    this.acroFormExtra = null
    this.names = {} // JavaScript, EmbeddedFiles
    this.threads = []
  }

  page() {
    const ctx = {idx: this.pages.length, sequences: [], annots: [], xobjects: new Map(), beads: []}
    this.pages.push(ctx)
    return ctx
  }

  node(id, role, kids, attrs = {}) {
    if (this.nodes.has(id)) throw Error('Duplicate structure node: ' + id)
    this.nodes.set(id, {role, kids, ...attrs})
    return id
  }

  // ---- painting ---------------------------------------------------------
  sequence(page, {spanRef = null, artifact = null}, paint) {
    if (spanRef) {
      const mcid = page.sequences.filter(s => s.mcid !== undefined).length
      if (this.blocks.has(spanRef)) throw Error('Repeated block: ' + spanRef)
      this.blocks.set(spanRef, {pageIdx: page.idx, mcid, blockId: spanRef})
      page.sequences.push({mcid, blockId: spanRef, paint})
      return {mcid, blockId: spanRef}
    }
    const props = artifact ? '/Artifact << /Type /' + artifact.type +
      (artifact.subtype ? ' /Subtype /' + artifact.subtype : '') + ' >> BDC' : null
    page.sequences.push({artifact: props, paint})
    return {}
  }

  text(page, blockId, lines, {x, y, size = 12, lead = 15, font = 'R', color = 'ink', tz, tc, tr,
    span = true, artifact = null} = {}) {
    const arr = Array.isArray(lines) ? lines : String(lines).split('\n')
    const paint = arr.map((l, i) => {
      let ops = 'BT /F' + font + ' ' + size + ' Tf ' + GRAY[color] + ' rg'
      if (tc !== undefined) ops += ' ' + tc + ' Tc'
      if (tz !== undefined) ops += ' ' + tz + ' Tz'
      if (tr !== undefined) ops += ' ' + tr + ' Tr'
      ops += ' 1 0 0 1 ' + x + ' ' + (y - i * lead) + ' Tm <' +
        this.fonts[font].encode(l, this.used[font]) + '> Tj ET'
      return ops
    }).join('\n')
    return this.sequence(page, {spanRef: span ? blockId : null, artifact}, paint)
  }

  draw(page, blockId, paint, opts = {}) {
    return this.sequence(page, {spanRef: opts.span ? blockId : null, artifact: opts.artifact ?? null}, paint)
  }

  image(page, blockId, {x, y, w, h, width, height, pixels, gray = true, span = true, artifact = null}) {
    const xoName = 'Im' + page.xobjects.size
    const obj = this.pdf.addStream({
      Type: nm('XObject'), Subtype: nm('Image'), Width: width, Height: height,
      ColorSpace: nm(gray ? 'DeviceGray' : 'DeviceRGB'), BitsPerComponent: 8,
    }, Buffer.from(pixels))
    page.xobjects.set(xoName, obj)
    this.draw(page, blockId, 'q ' + w + ' 0 0 ' + h + ' ' + x + ' ' + y + ' cm /' + xoName + ' Do Q',
      {span, artifact})
    return obj
  }

  // Defines a Form XObject and (optionally) paints it on this page with Do.
  xobject(page, name, {bbox, paint, resources = '', attributes = {}, doAt = null}) {
    const obj = this.pdf.addStream({
      Type: nm('XObject'), Subtype: nm('Form'), BBox: bbox,
      Resources: resources ? raw(resources) : undefined,
      ...attributes,
    }, paint)
    page.xobjects.set(name, obj)
    if (doAt) {
      this.draw(page, name + '@' + page.idx, 'q ' + doAt.w + ' 0 0 ' + doAt.h + ' ' + doAt.x + ' ' + doAt.y +
        ' cm /' + name + ' Do Q', doAt.wrap ?? {})
    }
    return obj
  }

  // ---- annotations ------------------------------------------------------
  annot(page, id, spec) {
    // spec: {subtype, rect, contents?, ap?, action?, dest?, border?, flags?, extra?, widgetField?}
    const object = this.pdf.reserve()
    const rec = {id, pageIdx: page.idx, object, element: null, elementPath: null, ...spec}
    this.annots.set(id, rec)
    page.annots.push(rec)
    if (spec.widgetField) this.acroFormFields.push(object)
    return rec
  }

  appearance(bbox, paint, extraAttrs = {}) {
    return this.pdf.addStream({Type: nm('XObject'), Subtype: nm('Form'), BBox: bbox, Resources: raw('<< >>'), ...extraAttrs}, paint)
  }

  // ---- document features ------------------------------------------------
  javascript(name, code) {
    const obj = this.pdf.add({Type: nm('Action'), S: nm('JavaScript'), JS: str(code)})
    ;(this.names.JavaScript = this.names.JavaScript ?? []).push(name, obj)
    return obj
  }

  embeddedFile(specName, {f, uf, bytes, subtype = null, omitF = false, omitUF = false}) {
    const ef = this.pdf.addStream({
      Type: nm('EmbeddedFile'),
      ...(subtype ? {Subtype: nm(subtype)} : {}),
      Params: {Size: bytes.length, ModDate: raw('<44453A32303237303130313132303030305A303027303027>')},
    }, bytes)
    const spec = {Type: nm('Filespec')}
    if (!omitF) spec.F = str(f)
    if (!omitUF) spec.UF = str(uf)
    spec.EF = withKeyAttr({F: ref(ef)}, [['UF', ref(ef)]])
    const obj = this.pdf.add(spec)
    if (specName !== null) (this.names.EmbeddedFiles = this.names.EmbeddedFiles ?? []).push(specName, obj)
    return {specObj: obj, efObj: ef}
  }

  thread({title, beads}) {
    const tObj = this.pdf.reserve()
    const beadObjs = beads.map(() => this.pdf.reserve())
    const info = this.pdf.add({Title: str(title)})
    const thread = {info, tObj, beadObjs, beads, title}
    this.threads.push(thread)
    return thread
  }

  acroForm(extra) { this.acroFormExtra = extra ?? {} }

  // Record an extra named object number in loc['named'] so cases and tests can find it.
  noteLoc(name, objectNumber) { ;(this.locNamed = this.locNamed ?? {})[name] = objectNumber }

  // ---- finish -----------------------------------------------------------
  finish({security = null, tabs = null, extraCatalog = {}, pagesExtra = {}, parentExtra = []} = {}) {
    const pdf = this.pdf
    const metadata = pdf.reserve()
    const root = pdf.reserve()
    const parentTree = pdf.reserve()
    const info = pdf.reserve()
    const catalog = pdf.reserve()
    const pagesNode = pdf.reserve()
    const slots = new Map([...this.nodes.keys()].map(id => [id, pdf.reserve()]))
    const pageRefs = this.pages.map(() => pdf.reserve())
    const contentRefs = this.pages.map(() => pdf.reserve())

    // threads first: bead dictionaries need pageRefs; pages need bead refs.
    const threadRefs = []
    for (const t of this.threads) {
      t.beads.forEach((b, i) => {
        pdf.put(t.beadObjs[i], {
          Type: nm('Bead'), T: ref(t.tObj),
          N: ref(t.beadObjs[(i + 1) % t.beadObjs.length]),
          V: ref(t.beadObjs[(i - 1 + t.beadObjs.length) % t.beadObjs.length]),
          P: ref(pageRefs[b.pageIdx]), R: b.rect,
        })
        this.pages[b.pageIdx].beads.push(t.beadObjs[i])
      })
      pdf.put(t.tObj, {Type: nm('Thread'), F: ref(t.beadObjs[0]), I: ref(t.info)})
      threadRefs.push(ref(t.tObj))
    }
    if (this.threads.length) this.catalogExtra.Threads = threadRefs.length === 1 ? threadRefs[0] : threadRefs

    // structure walk
    const containers = new Map()
    const walk = (id, parentRef, path) => {
      const n = this.nodes.get(id)
      if (!n || containers.has(id)) throw Error('Invalid or repeated structure node: ' + id)
      containers.set(id, {node: id, ref: slots.get(id), path, role: n.role})
      const kids = n.kids.map((k, i) => {
        const p = path + '/K[' + i + ']'
        if (typeof k === 'string' && k.startsWith('@')) {
          const blk = this.blocks.get(k.slice(1))
          if (!blk) throw Error('Unpainted block in structure: ' + k)
          blk.parentRef = slots.get(id)
          return blk.mcid
        }
        if (typeof k === 'string' && k.startsWith('!')) {
          const rec = this.annots.get(k.slice(1))
          if (!rec || rec.element) throw Error('Invalid or repeated annotation kid: ' + k)
          rec.element = slots.get(id)
          rec.elementPath = p
          return {Type: nm('OBJR'), Pg: ref(pageRefs[rec.pageIdx]), Obj: ref(rec.object)}
        }
        walk(k, slots.get(id), p)
        return ref(slots.get(k))
      })
      const dict = {Type: nm('StructElem'), S: nm(n.role), P: ref(parentRef), K: kids}
      if (n.alt !== undefined) dict.Alt = str(n.alt)
      if (n.actualText !== undefined) dict.ActualText = str(n.actualText)
      if (n.langNode !== undefined) dict.Lang = str(n.langNode)
      if (n.idKey !== undefined) dict.ID = str(n.idKey)
      if (n.scope) dict.A = {O: nm('Table'), Scope: nm(n.scope)}
      if (n.pageIdx !== undefined) dict.Pg = ref(pageRefs[n.pageIdx])
      pdf.put(slots.get(id), dict)
    }
    walk('document', root, 'StructTreeRoot/K[0]')
    if (containers.size !== this.nodes.size) {
      const orphans = [...this.nodes.keys()].filter(k => !containers.has(k))
      throw Error('Orphan structure nodes: ' + orphans.join(', '))
    }

    // assign StructParent keys: pages take 0..P-1, tree-referenced annotations continue.
    let nextKey = this.pages.length
    for (const rec of this.annots.values()) {
      if (rec.element) rec.structParentKey = nextKey++
    }

    // content streams
    for (const pg of this.pages) {
      const parts = pg.sequences.map(s => {
        if (s.mcid !== undefined) return '/Span << /MCID ' + s.mcid + ' >> BDC\n' + s.paint + '\nEMC'
        if (s.artifact) return s.artifact + '\n' + s.paint + '\nEMC'
        return s.paint
      })
      pdf.stream(contentRefs[pg.idx], {}, parts.join('\n') + '\n')
    }

    // fonts, embedded once, shared by every page
    const fontRes = {}
    for (const style of ['R', 'B']) {
      if (this.used[style].size) fontRes['F' + style] = ref(embedFont(pdf, this.fonts[style], this.used[style]))
    }

    // pages
    for (const pg of this.pages) {
      const resources = {}
      if (Object.keys(fontRes).length) resources.Font = fontRes
      if (pg.xobjects.size) resources.XObject = Object.fromEntries([...pg.xobjects].map(([n, o]) => [n, ref(o)]))
      const dict = {
        Type: nm('Page'), Parent: ref(pagesNode), MediaBox: [0, 0, ...PAGE],
        Resources: resources, Contents: ref(contentRefs[pg.idx]),
        StructParents: pg.idx,
      }
      // PDF/UA-1 7.18.3: a page with annotations needs /Tabs /S. Cases may override it.
      const tabValue = tabs ? tabs[pg.idx] : pg.annots.length ? nm('S') : undefined
      if (tabValue !== undefined && tabValue !== null) dict.Tabs = tabValue
      if (pg.annots.length) dict.Annots = pg.annots.map(a => ref(a.object))
      if (pg.beads.length) dict.B = pg.beads.map(b => ref(b))
      pdf.put(pageRefs[pg.idx], dict)
    }

    // annotation dictionaries (after keys assigned)
    for (const rec of this.annots.values()) {
      const spec = rec
      const dict = {...(spec.pre ?? {})}
      dict.Type = nm('Annot')
      dict.Subtype = nm(spec.subtype)
      dict.Rect = spec.rect
      dict.P = ref(pageRefs[rec.pageIdx])
      dict.F = spec.flags ?? 4
      if (spec.contents !== undefined) dict.Contents = str(spec.contents)
      if (spec.nmName !== undefined) dict.NM = str(spec.nmName)
      if (spec.iconName !== undefined) dict.Name = nm(spec.iconName)
      if (spec.ap) dict.AP = {N: ref(spec.ap)}
      if (spec.action !== undefined) dict.A = spec.action
      if (spec.dest !== undefined) dict.Dest = spec.dest
      if (spec.destPage !== undefined) dict.Dest = [ref(pageRefs[spec.destPage]), nm('XYZ'), null, spec.destY ?? null, null]
      if (spec.border !== undefined) dict.Border = spec.border
      if (rec.structParentKey !== undefined) dict.StructParent = rec.structParentKey
      if (spec.extra) Object.assign(dict, spec.extra)
      pdf.put(rec.object, dict)
    }

    // AcroForm (acroFormFields holds widget object numbers directly)
    if (this.acroFormFields.length || this.acroFormExtra) {
      const af = {Fields: this.acroFormFields.map(ref)}
      if (this.acroFormExtra) Object.assign(af, this.acroFormExtra)
      const afObj = pdf.add(af)
      this.catalogExtra.AcroForm = ref(afObj)
      this.locExtra = {...(this.locExtra ?? {}), AcroForm: afObj}
    }

    // name trees
    const namesDict = {}
    for (const [kind, entries] of Object.entries(this.names)) {
      const flat = []
      for (let i = 0; i < entries.length; i += 2) flat.push(str(entries[i]), ref(entries[i + 1]))
      namesDict[kind] = pdf.add({Names: flat})
    }
    if (Object.keys(namesDict).length) this.catalogExtra.Names = namesDict

    // parent tree: [key [parents...] ...] for pages, then annotation keys.
    const nums = []
    for (const pg of this.pages) {
      const arr = []
      const byMcid = new Map([...this.blocks.values()].filter(b => b.pageIdx === pg.idx).map(b => [b.mcid, b]))
      const count = pg.sequences.filter(s => s.mcid !== undefined).length
      for (let m = 0; m < count; m++) {
        const blk = byMcid.get(m)
        arr.push(blk && blk.parentRef ? ref(blk.parentRef) : null)
      }
      nums.push(pg.idx, arr)
    }
    for (const rec of this.annots.values()) {
      if (rec.structParentKey !== undefined) nums.push(rec.structParentKey, rec.element ? ref(rec.element) : null)
    }
    for (const pe of parentExtra) { // e.g. an appearance XObject whose content is (mis)tagged
      nums.push(pe.key, pe.node ? [ref(slots.get(pe.node))] : pe.refs)
      nextKey = Math.max(nextKey, pe.key + 1)
    }
    pdf.put(parentTree, {Nums: nums})
    pdf.put(root, {Type: nm('StructTreeRoot'), K: [ref(slots.get('document'))], ParentTree: ref(parentTree), ParentTreeNextKey: nextKey})

    // metadata, info, catalog
    pdf.stream(metadata, {Type: nm('Metadata'), Subtype: nm('XML')}, xmpPacket(this.title))
    pdf.put(info, {Title: str(this.title), Author: str(AUTHOR)})
    pdf.put(catalog, {
      Type: nm('Catalog'), Pages: ref(pagesNode), StructTreeRoot: ref(root),
      MarkInfo: {Marked: true}, Lang: str(this.lang), ViewerPreferences: {DisplayDocTitle: true},
      Metadata: ref(metadata), ...this.catalogExtra, ...extraCatalog,
    })
    pdf.put(pagesNode, {Type: nm('Pages'), Count: this.pages.length, Kids: pageRefs.map(r => ref(r)), ...pagesExtra})

    this.loc = {
      named: this.locNamed ?? {},
      objects: {
        Catalog: catalog, Metadata: metadata, StructTreeRoot: root, ParentTree: parentTree,
        Info: info, Pages: pagesNode, ...(this.locExtra ?? {}),
      },
      pages: pageRefs, contents: contentRefs,
      nodeObjects: Object.fromEntries([...slots].map(([k, v]) => [k, v])),
      nodePaths: Object.fromEntries([...containers].map(([k, v]) => [k, v.path])),
      annotObjects: Object.fromEntries([...this.annots].map(([k, v]) => [k, v.object])),
      annotPaths: Object.fromEntries([...this.annots].map(([k, v]) => [k, v.elementPath])),
      annotations: Object.fromEntries([...this.annots].map(([k, v]) => [k, {
        object: v.object, structParent: v.structParentKey ?? null, page: v.pageIdx + 1,
        subtype: v.subtype, path: v.elementPath,
      }])),
    }

    // security (Encrypt dict written after everything; not encrypted itself)
    let sec = null
    const id0 = sha256('pdf-tests-objects/v1/id0/' + this.id).slice(0, 32)
    if (security) {
      const encObj = pdf.reserve()
      sec = makeHandler({p: security.p ?? -4, id0hex: id0, encryptMetadata: false, omitP: security.omitP ?? false})
      pdf.put(encObj, sec.dict)
      this.loc.objects.Encrypt = encObj
    }
    const bytes = pdf.finish({
      root: catalog, info, id0,
      security: sec ? {
        encryptObject: this.loc.objects.Encrypt,
        dict: sec.dict,
        encryptString: (n, b) => sec.encryptString(n, b),
        encryptStream: (n, b) => sec.encryptStream(n, b),
        metadataObjects: new Set([metadata]),
      } : null,
    })
    this.security = sec
    return {bytes, loc: this.loc, doc: this}
  }
}
