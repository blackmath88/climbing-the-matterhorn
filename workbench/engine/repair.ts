// Writes approved changes into a new file. The original is only read.
// Every change replaces exactly one object (catalog, info, metadata stream or one structure element)
// through qpdf's JSON update; page content, fonts, images, annotations and forms are not touched.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ChangeOp } from '../domain/model.ts'
import { gate } from './inspect.ts'
import { dict, isRef, objKey, pdfName, qpdf, readJson, streamText, type Dict, type Json, type QpdfDoc } from './qpdf.ts'

export type AppliedChange = { op: ChangeOp; objects: ReadonlyArray<string>; before: string | null; after: string }
export type RepairResult = { applied: ReadonlyArray<AppliedChange>; skipped: ReadonlyArray<{ op: ChangeOp; reason: string }> }

const u = (s: string) => `u:${s}`
const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function writeRepair(input: string, output: string, ops: ReadonlyArray<ChangeOp>): Promise<RepairResult> {
  const g = await gate(input)
  if (!g.ok) throw new Error(`Gesperrt: ${g.reason}`)
  const doc = await readJson(input, { streamData: true })
  const updates: Record<string, Json | { stream: { dict: Dict; data: string } }> = {}
  let nextId = doc.header.maxobjectid
  const applied: AppliedChange[] = []
  const skipped: Array<{ op: ChangeOp; reason: string }> = []

  const rootRef = doc.trailer['/Root']
  if (!isRef(rootRef)) throw new Error('Katalog nicht als Objekt gefunden')
  const current = (ref: string): Dict => {
    const pending = updates[objKey(ref)] as { value?: Dict } | undefined
    return pending?.value ?? (doc.objects[objKey(ref)]?.value as Dict | undefined) ?? {}
  }
  const setValue = (ref: string, value: Dict) => { updates[objKey(ref)] = { value } as unknown as Json }
  const catalog = () => current(rootRef)

  const setDisplayDocTitle = (): string[] => {
    const vp = catalog()['/ViewerPreferences']
    if (isRef(vp)) { setValue(vp, { ...current(vp), '/DisplayDocTitle': true }); return [vp] }
    setValue(rootRef, { ...catalog(), '/ViewerPreferences': { ...((vp as Dict | undefined) ?? {}), '/DisplayDocTitle': true } })
    return [rootRef]
  }

  for (const op of ops) {
    switch (op._tag) {
      case 'SetDisplayDocTitle': {
        const before = dict(doc, catalog()['/ViewerPreferences'])?.['/DisplayDocTitle'] === true
        applied.push({ op, objects: setDisplayDocTitle(), before: String(before), after: 'true' })
        break
      }
      case 'SetTitle': {
        const value = op.value.trim()
        if (!value) { skipped.push({ op, reason: 'Leerer Titel' }); break }
        const touched: string[] = []
        const infoRef = doc.trailer['/Info']
        const oldInfo = isRef(infoRef) ? current(infoRef) : null
        if (isRef(infoRef)) { setValue(infoRef, { ...current(infoRef), '/Title': u(value) }); touched.push(infoRef) }
        else { const ref = `${++nextId} 0 R`; setValue(ref, { '/Title': u(value) }); updates['trailer'] = { value: { ...doc.trailer, '/Info': ref } } as unknown as Json; touched.push(ref, 'trailer') }
        const metaRef = catalog()['/Metadata']
        const xml = isRef(metaRef) ? streamText(doc, metaRef) : null
        const packet = xml ? withXmpTitle(xml, value) : newXmp(value)
        const metaDict = { '/Type': '/Metadata', '/Subtype': '/XML' }
        if (isRef(metaRef)) { updates[objKey(metaRef)] = { stream: { dict: metaDict, data: Buffer.from(packet, 'utf8').toString('base64') } }; touched.push(metaRef) }
        else { const ref = `${++nextId} 0 R`; updates[objKey(ref)] = { stream: { dict: metaDict, data: Buffer.from(packet, 'utf8').toString('base64') } }; setValue(rootRef, { ...catalog(), '/Metadata': ref }); touched.push(ref, rootRef) }
        touched.push(...setDisplayDocTitle())
        applied.push({ op, objects: [...new Set(touched)], before: oldInfo && typeof oldInfo['/Title'] === 'string' ? String(oldInfo['/Title']).replace(/^u:/, '') : null, after: value })
        break
      }
      case 'SetLanguage': {
        if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(op.value)) { skipped.push({ op, reason: 'Keine gültige Sprachangabe (BCP 47)' }); break }
        const before = catalog()['/Lang']
        setValue(rootRef, { ...catalog(), '/Lang': u(op.value) })
        applied.push({ op, objects: [rootRef], before: typeof before === 'string' ? before.replace(/^u:/, '') : null, after: op.value })
        break
      }
      case 'SetAltText': {
        const elem = structElem(doc, op.structRef)
        if (!elem || pdfName(elem['/S']) === null) { skipped.push({ op, reason: 'Strukturelement nicht gefunden' }); break }
        if (!op.value.trim()) { skipped.push({ op, reason: 'Leere Beschreibung' }); break }
        setValue(op.structRef, { ...current(op.structRef), '/Alt': u(op.value.trim()) })
        applied.push({ op, objects: [op.structRef], before: null, after: op.value.trim() })
        break
      }
      case 'SetHeadingLevel': {
        const elem = structElem(doc, op.structRef)
        const role = pdfName(elem?.['/S'])
        if (role !== `H${op.from}`) { skipped.push({ op, reason: `Erwartet H${op.from}, gefunden ${role ?? 'nichts'}` }); break }
        if (op.to < 1 || op.to > 6) { skipped.push({ op, reason: 'Ungültige Ebene' }); break }
        setValue(op.structRef, { ...current(op.structRef), '/S': `/H${op.to}` })
        applied.push({ op, objects: [op.structRef], before: `H${op.from}`, after: `H${op.to}` })
        break
      }
    }
  }
  if (applied.length === 0) return { applied, skipped }

  const dir = await mkdtemp(join(tmpdir(), 'passhoehe-'))
  try {
    const update = join(dir, 'update.json')
    await writeFile(update, JSON.stringify({ qpdf: [{ jsonversion: 2, pushedinheritedpageresources: false, calledgetallpages: false, maxobjectid: nextId }, updates] }))
    // --decode-level=none keeps every existing stream byte-identical; --deterministic-id makes the output reproducible.
    const r = await qpdf([input, `--update-from-json=${update}`, '--decode-level=none', '--object-streams=preserve', '--deterministic-id', output])
    if (r.code !== 0) throw new Error(`qpdf konnte die Kopie nicht schreiben: ${r.stderr.slice(0, 300)}`)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  return { applied, skipped }
}

function structElem(doc: QpdfDoc, ref: string): Dict | null {
  const d = dict(doc, ref)
  return d && pdfName(d['/Type'] ?? '/StructElem') === 'StructElem' ? d : null
}

function withXmpTitle(xml: string, title: string): string {
  const li = `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escXml(title)}</rdf:li></rdf:Alt></dc:title>`
  if (/<dc:title>[\s\S]*?<\/dc:title>/.test(xml)) return xml.replace(/<dc:title>[\s\S]*?<\/dc:title>/, li)
  if (/<dc:title\s*\/>/.test(xml)) return xml.replace(/<dc:title\s*\/>/, li)
  const desc = `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">${li}</rdf:Description>`
  return xml.includes('</rdf:RDF>') ? xml.replace('</rdf:RDF>', `${desc}</rdf:RDF>`) : newXmp(title)
}
const newXmp = (title: string) =>
  `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escXml(title)}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`
