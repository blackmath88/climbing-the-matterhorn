// Writes approved changes into a new file. The original is only read.
// Every change replaces exactly one object (catalog, info, metadata stream or one structure element)
// through qpdf's JSON update; page content, fonts, images, annotations and forms are not touched.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ChangeOp } from '../domain/model.ts'
import { gate } from './inspect.ts'
import { newXmp, setXmpTitle, XML_FORBIDDEN } from './xmp.ts'
import { dict, isRef, objKey, pdfName, qpdf, readJson, streamText, type Dict, type Json, type QpdfDoc } from './qpdf.ts'

export type AppliedChange = { op: ChangeOp; objects: ReadonlyArray<string>; before: string | null; after: string }
export type RepairResult = { applied: ReadonlyArray<AppliedChange>; skipped: ReadonlyArray<{ op: ChangeOp; reason: string }> }

const u = (s: string) => `u:${s}`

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
        if (XML_FORBIDDEN.test(value)) { skipped.push({ op, reason: 'Titel enthält unzulässige Steuerzeichen' }); break }
        const metaRef = catalog()['/Metadata']
        const xml = isRef(metaRef) ? streamText(doc, metaRef) : null
        if (isRef(metaRef) && xml === null) { skipped.push({ op, reason: 'XMP-Metadaten nicht lesbar: Titel nicht geändert' }); break }
        const edit = xml !== null ? setXmpTitle(xml, value) : { ok: true as const, xml: newXmp(value) }
        if (!edit.ok) { skipped.push({ op, reason: `${edit.reason}: Titel nicht geändert` }); break }
        const packet = edit.xml
        const touched: string[] = []
        const infoRef = doc.trailer['/Info']
        const oldInfo = isRef(infoRef) ? current(infoRef) : null
        if (isRef(infoRef)) { setValue(infoRef, { ...current(infoRef), '/Title': u(value) }); touched.push(infoRef) }
        else { const ref = `${++nextId} 0 R`; setValue(ref, { '/Title': u(value) }); updates['trailer'] = { value: { ...doc.trailer, '/Info': ref } } as unknown as Json; touched.push(ref, 'trailer') }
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
        if (XML_FORBIDDEN.test(op.value)) { skipped.push({ op, reason: 'Beschreibung enthält unzulässige Steuerzeichen' }); break }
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

