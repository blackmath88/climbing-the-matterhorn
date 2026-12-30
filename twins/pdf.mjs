import { readFileSync } from 'node:fs'

const author = 'Perplexity Computer'
const hex = n => n.toString(16).padStart(4, '0').toUpperCase()
const pdfString = s => '<FEFF' + Array.from({length: s.length}, (_, i) => hex(s.charCodeAt(i))).join('') + '>'
const xml = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'}[c]))
const num = n => String(Number(n.toFixed(3)))
const ref = n => n + ' 0 R'
const array = xs => '[' + xs.join(' ') + ']'

function loadFont(style, prefix) {
  const bytes = readFileSync(new URL('./NoticeLab-' + style + '.ttf', import.meta.url))
  const u = i => bytes.readUInt16BE(i)
  const s = i => bytes.readInt16BE(i)
  const d = i => bytes.readUInt32BE(i)
  const tables = new Map(Array.from({length: u(4)}, (_, i) => {
    const p = 12 + i * 16
    return [bytes.toString('ascii', p, p + 4), d(p + 8)]
  }))
  const head = tables.get('head'), cmap = tables.get('cmap'), hhea = tables.get('hhea')
  const hmtx = tables.get('hmtx'), os2 = tables.get('OS/2'), post = tables.get('post')
  const glyf = tables.get('glyf'), loca = tables.get('loca')
  const scale = n => Math.round(n * 1000 / u(head + 18))
  const offsets = i => s(head + 50) ? d(loca + i * 4) : u(loca + i * 2) * 2
  const p = Array.from({length: u(cmap + 2)}, (_, i) => cmap + d(cmap + 8 + i * 8))
    .find(q => u(q) === 4)
  if (!p) throw Error('TrueType Unicode BMP cmap required')
  const segments = u(p + 6) / 2, end = p + 14, start = end + segments * 2 + 2
  const delta = start + segments * 2, range = delta + segments * 2
  const glyph = c => {
    for (let i = 0; i < segments; i++) {
      if (c < u(start + i * 2) || c > u(end + i * 2)) continue
      const a = range + i * 2, off = u(a)
      const index = off ? u(a + off + (c - u(start + i * 2)) * 2) : c
      return index ? (index + s(delta + i * 2)) & 65535 : 0
    }
    return 0
  }
  const width = gid => scale(u(hmtx + Math.min(gid, u(hhea + 34) - 1) * 4))
  const bounds = gid => {
    const a = offsets(gid), b = offsets(gid + 1)
    return a === b ? null : [2, 4, 6, 8].map(n => scale(s(glyf + a + n)))
  }
  const encode = (text, used) => Array.from(text, ch => {
    const code = ch.codePointAt(0), gid = glyph(code)
    if (!gid || code > 65535) throw Error('Missing fixture glyph: ' + ch)
    if (used.has(gid) && used.get(gid) !== code) throw Error('Non-injective fixture glyph mapping: ' + ch)
    used.set(gid, code)
    return hex(gid)
  }).join('')
  return {
    bytes, glyph, width, bounds, encode, name: prefix + '+NoticeLab-' + style,
    ascent: scale(s(hhea + 4)), descent: scale(s(hhea + 6)),
    cap: u(os2) >= 2 ? scale(s(os2 + 88)) : bounds(glyph(72))[3],
    fontBox: [36,38,40,42].map(i => scale(s(head + i))),
    italic: num(bytes.readInt32BE(post + 4) / 65536), stem: style === 'Bold' ? 120 : 80,
  }
}
const fonts = {R: loadFont('Regular', 'NOLREG'), B: loadFont('Bold', 'NOLBLD')}
export const pageSize = [595, 842]
export const palette = {ink:'0.105 0.153 0.184', accent:'0.027 0.314 0.349', muted:'0.255 0.31 0.34',
                        wash:'0.919 0.961 0.956', line:'0.72 0.81 0.81',
                        green:'0.078 0.37 0.20', burgundy:'0.59 0.12 0.25'}

export function textBox(lines, x, y, {size, lead, font}) {
  const f = fonts[font]
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity
  for (const [i, line] of lines.entries()) {
    let advance = x
    const baseline = y - i * lead
    for (const ch of line) {
      const gid = f.glyph(ch.codePointAt(0))
      if (!gid) throw Error('Missing fixture glyph: ' + ch)
      const b = f.bounds(gid)
      if (b) {
        left = Math.min(left, advance + b[0] * size / 1000)
        bottom = Math.min(bottom, baseline + b[1] * size / 1000)
        right = Math.max(right, advance + b[2] * size / 1000)
        top = Math.max(top, baseline + b[3] * size / 1000)
      }
      advance += f.width(gid) * size / 1000
    }
  }
  if (!Number.isFinite(left)) throw Error('Empty fixture text block')
  return [left,bottom,right,top].map(n => Number(num(n)))
}

class PDF {
  objects = [null]
  reserve() { return this.objects.push(null) - 1 }
  put(n, body) {
    if (this.objects[n] !== null) throw Error('Double PDF object assignment: ' + n)
    this.objects[n] = Buffer.isBuffer(body) ? body : Buffer.from(body)
    return n
  }
  add(body) { return this.put(this.reserve(), body) }
  stream(n, attrs, body) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body)
    return this.put(n, Buffer.concat([Buffer.from('<< ' + attrs + ' /Length ' + buf.length + ' >>\nstream\n'),
      buf, Buffer.from('\nendstream')]))
  }
  finish(root, info) {
    const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
    let offset = chunks[0].length
    const entries = ['0000000000 65535 f \n']
    for (let i = 1; i < this.objects.length; i++) {
      const parts = [Buffer.from(i + ' 0 obj\n'), this.objects[i] ?? Buffer.from('null'), Buffer.from('\nendobj\n')]
      entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
      chunks.push(...parts)
      offset += parts.reduce((a, b) => a + b.length, 0)
    }
    chunks.push(Buffer.from('xref\n0 ' + entries.length + '\n' + entries.join('') +
      'trailer\n<< /Size ' + entries.length + ' /Root ' + ref(root) + ' /Info ' + ref(info) +
      ' >>\nstartxref\n' + offset + '\n%%EOF\n'))
    return Buffer.concat(chunks)
  }
}

function embed(pdf, font, used) {
  const ff = pdf.stream(pdf.reserve(), '/Length1 ' + font.bytes.length, font.bytes)
  const name = '/' + font.name
  const fd = pdf.add('<< /Type /FontDescriptor /FontName ' + name + ' /Flags 32 /FontBBox ' +
    array(font.fontBox) + ' /ItalicAngle ' + font.italic + ' /Ascent ' + font.ascent + ' /Descent ' +
    font.descent + ' /CapHeight ' + font.cap + ' /StemV ' + font.stem + ' /FontFile2 ' + ref(ff) + ' >>')
  const entries = [...used].sort((a,b) => a[0] - b[0])
  const cid = pdf.add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont ' + name +
    ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + ref(fd) +
    ' /CIDToGIDMap /Identity /DW 1000 /W ' + array(entries.flatMap(([g]) => [g, array([font.width(g)])])) + ' >>')
  const cmap = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /NoticeLab-UCS def', '/CMapType 2 def',
    '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange']
  for (let i = 0; i < entries.length; i += 100) {
    const group = entries.slice(i, i + 100)
    cmap.push(group.length + ' beginbfchar', ...group.map(([g,u]) => '<' + hex(g) + '> <' + hex(u) + '>'), 'endbfchar')
  }
  cmap.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end', '')
  const toUnicode = pdf.stream(pdf.reserve(), '', cmap.join('\n'))
  return pdf.add('<< /Type /Font /Subtype /Type0 /BaseFont ' + name +
    ' /Encoding /Identity-H /DescendantFonts [' + ref(cid) + '] /ToUnicode ' + ref(toUnicode) + ' >>')
}

// Each block owns a single marked-content sequence. The neutral /Span wrapper is
// not the structure role; structure types live in the StructElem dictionaries.
export function render(doc, tree, slots) {
  const pdf = new PDF()
  const [catalog, pages, page, contents, metadata, root, parentTree, info] =
    Array.from({length: 8}, () => pdf.reserve())
  const tags = Object.fromEntries(slots.map(id => [id, pdf.reserve()]))
  const annotationSpecs = Object.entries(doc.annotations??{})
  const annotations = Object.fromEntries(annotationSpecs.map(([id,a],i)=>[id,{
    object:pdf.reserve(),key:i+1,subtype:a.subtype,
  }]))
  const sources = Object.fromEntries(doc.blocks.map((b,i) => [b.id, i]))
  const used = {R: new Map(), B: new Map()}
  const links = Object.create(null), containers = Object.create(null)
  const parentEntries = []
  const namedElements = []
  function walk(id, parent, path) {
    const n = tree.nodes[id]
    if (!n || containers[id]) throw Error('Invalid or repeated structure node: ' + id)
    containers[id] = {node: id, object: tags[id], path, role:n.role}
    const kids = n.kids.map((k,i) => {
      const p = path + '/K[' + i + ']'
      if (k.startsWith('!')) {
        const a=annotations[k.slice(1)]
        if (!a || a.element) throw Error('Invalid or repeated annotation: '+k)
        a.element=tags[id]
        a.path=p
        return '<< /Type /OBJR /Pg '+ref(page)+' /Obj '+ref(a.object)+' >>'
      }
      if (k.startsWith('@')) {
        const block = k.slice(1), mcid = sources[block]
        if (mcid === undefined || links[block]) throw Error('Invalid or repeated tagged block: ' + block)
        links[block] = {...containers[id], mcid, markedIndex:mcid, contentObject:contents}
        parentEntries[mcid] = ref(tags[id])
        return mcid
      }
      walk(k, tags[id], p)
      return ref(tags[k])
    })
    const attr = n.scope ? ' /A << /O /Table /Scope /' + n.scope + ' >>' :
      n.numbering ? ' /A << /O /List /ListNumbering /' + n.numbering + ' >>' :
      n.printField ? ' /A << /O /PrintField /Role /' + n.printField.role +
        ' /Desc ' + pdfString(n.printField.desc) +
        (n.printField.checked ? ' /checked /' + n.printField.checked : '') + ' >>' : ''
    if(n.noteId) namedElements.push([pdfString(n.noteId),ref(tags[id])])
    pdf.put(tags[id], '<< /Type /StructElem /S /' + n.role + ' /P ' + ref(parent) + ' /Pg ' + ref(page) +
      ' /K ' + array(kids) + attr + (n.alt ? ' /Alt ' + pdfString(n.alt) : '') +
      (n.actual ? ' /ActualText ' + pdfString(n.actual) : '') +
      (n.lang ? ' /Lang ' + pdfString(n.lang) : '') +
      (n.noteId ? ' /ID ' + pdfString(n.noteId) : '') + ' >>')
  }
  walk('document', root, 'StructTreeRoot/K[0]')
  if (Object.keys(tree.nodes).length !== Object.keys(containers).length) throw Error('Orphan structure node')
  const drawing = doc.blocks.map((b,i) => {
    const linked = links[b.id]
    const type = tree.artifactOverride?.block===b.id ? tree.artifactOverride.type : b.artifact ?? 'Layout'
    const subtype = type === 'Pagination' ? b.artifactSubtype ?? 'Footer' : null
    if (!linked) links[b.id] = {node:null, object:null, path:null, role:'Artifact',
      mcid:null, markedIndex:i, contentObject:contents, artifactType:type}
    const mark = linked ? '/Span << /MCID ' + i + ' >> BDC' :
      '/Artifact << /Type /' + type + (subtype ? ' /Subtype /' + subtype : '') + ' >> BDC'
    const paint = b.lines ? b.lines.map((l,i) => 'BT /F' + b.font + ' ' + b.size + ' Tf ' +
      palette[b.color] + ' rg 1 0 0 1 ' + b.x + ' ' + (b.y - i * b.lead) + ' Tm <' +
      fonts[b.font].encode(l, used[b.font]) + '> Tj ET').join('\n') : b.draw
    return mark + '\nq\n' + paint + '\nQ\nEMC'
  }).join('\n') + '\n'
  pdf.stream(contents, '', drawing)
  const ff = Object.entries(fonts).filter(([id]) => used[id].size)
    .map(([id,f]) => '/F' + id + ' ' + ref(embed(pdf, f, used[id]))).join(' ')
  for (const [id,a] of annotationSpecs) {
    const item=annotations[id]
    if (!item.element) throw Error('Untagged annotation: '+id)
    const base='<< /Type /Annot /Subtype /'+a.subtype+' /Rect '+array(a.rect)+' /P '+ref(page)+
      ' /F 4 /StructParent '+item.key+' /Contents '+pdfString(a.contents)
    if (a.subtype==='Link') {
      pdf.put(item.object,base+' /Border [0 0 0] /Dest ['+ref(page)+' /XYZ null '+a.target+' null] >>')
    } else if (a.subtype==='Text') {
      const appearance=pdf.stream(pdf.reserve(), '/Type /XObject /Subtype /Form /BBox [0 0 16 16] /Resources << >>',
        'q\n0.027 0.314 0.349 RG 1 w 1 4 14 11 re S 4 11 m 12 11 l 4 8 m 10 8 l 5 4 m 5 1 l 9 4 l S\nQ\n')
      pdf.put(item.object,base+' /Name /Comment /AP << /N '+ref(appearance)+' >> >>')
    } else throw Error('Unsupported annotation: '+a.subtype)
  }
  const annotationValues=Object.values(annotations)
  pdf.put(page, '<< /Type /Page /Parent ' + ref(pages) + ' /MediaBox [0 0 ' + pageSize.join(' ') +
    '] /Resources << /Font << ' + ff + ' >> >> /Contents ' + ref(contents) +
    ' /StructParents 0 /Tabs /S' +
    (annotationValues.length ? ' /Annots '+array(annotationValues.map(a=>ref(a.object))) : '') + ' >>')
  pdf.put(pages, '<< /Type /Pages /Count 1 /Kids [' + ref(page) + '] >>')
  pdf.put(parentTree, '<< /Nums [0 ' + array(Array.from(parentEntries, el => el ?? 'null')) +
    annotationValues.map(a=>' '+a.key+' '+ref(a.element)).join('')+'] >>')
  namedElements.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)
  const idTree = namedElements.length ? ' /IDTree ' +
      ref(pdf.add('<< /Names ' + array(namedElements.flat()) + ' >>')) : ''
  pdf.put(root, '<< /Type /StructTreeRoot /K [' + ref(tags.document) + '] /ParentTree ' + ref(parentTree) +
    ' /ParentTreeNextKey '+(annotationValues.length+1) + idTree +
    (tree.roleMap ? ' /RoleMap << '+Object.entries(tree.roleMap).map(([k,v])=>'/'+k+' /'+v).join(' ')+' >>' : '')+' >>')
  pdf.put(catalog, '<< /Type /Catalog /Pages ' + ref(pages) + ' /StructTreeRoot ' + ref(root) +
    ' /MarkInfo << /Marked true >> /Lang ' + pdfString(doc.lang) +
    ' /ViewerPreferences << /DisplayDocTitle true >> /Metadata ' + ref(metadata) + ' >>')
  pdf.put(info, '<< /Title ' + pdfString(doc.title) + ' /Author ' + pdfString(author) + ' >>')
  pdf.stream(metadata, '/Type /Metadata /Subtype /XML', [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about="" xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<pdfuaid:part>1</pdfuaid:part>',
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + xml(tree.xmpTitle??doc.title) + '</rdf:li></rdf:Alt></dc:title>',
    '<dc:creator><rdf:Seq><rdf:li>' + author + '</rdf:li></rdf:Seq></dc:creator>',
    '</rdf:Description></rdf:RDF></x:xmpmeta>', '<?xpacket end="w"?>', '',
  ].join('\n'))
  return {bytes:pdf.finish(catalog,info), links, containers, annotations, root, metadata}
}
