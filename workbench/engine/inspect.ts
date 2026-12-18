// Read-only inspection: safety gate, document properties and the structure tree.
import { readFile, stat } from 'node:fs/promises'
import type { BlockCategory } from '../domain/model.ts'
import { array, dict, isRef, pdfName, pdfText, qpdf, readJson, streamText, type Json, type QpdfDoc } from './qpdf.ts'

export const MAX_BYTES = 40 * 1024 * 1024
export const MAX_PAGES = 300

export type Gate =
  | { readonly ok: true; readonly warnings: ReadonlyArray<string> }
  | { readonly ok: false; readonly category: BlockCategory; readonly reason: string; readonly responsible: string; readonly nextAction: string; readonly detail: string }

const block = (category: BlockCategory, reason: string, responsible: string, nextAction: string, detail = ''): Gate =>
  ({ ok: false, category, reason, responsible, nextAction, detail })

/** Decide before any write attempt whether this file may be changed at all. */
export async function gate(path: string): Promise<Gate> {
  const size = (await stat(path)).size
  if (size > MAX_BYTES) return block('too-large', 'Die Datei ist grösser als 40 MB. pdf-check verändert sie nicht.', 'Redaktion', 'Datei in der Quelle verkleinern oder aufteilen')
  const head = (await readFile(path)).subarray(0, 1024).toString('latin1')
  if (!head.includes('%PDF-')) return block('not-pdf', 'Die Datei ist kein PDF.', 'Hochladende Person', 'Richtige Datei wählen')
  const enc = await qpdf(['--show-encryption', path])
  if (enc.code !== 0 && enc.code !== 3) return block('malformed', 'Die Datei lässt sich nicht als PDF lesen.', 'Herausgebende Stelle', 'Unbeschädigtes Original anfordern', enc.stderr.slice(0, 300))
  if (!/File is not encrypted/.test(enc.stdout.toString('utf8')))
    return block('encrypted', 'Die Datei ist verschlüsselt oder mit Berechtigungen geschützt. Eine veränderte Kopie würde diesen Schutz aufheben oder brechen.', 'Herausgebende Stelle', 'Ungeschütztes Original aus der Quelle anfordern')
  const check = await qpdf(['--check', path])
  if (check.code !== 0)
    return block('malformed', 'Die Datei ist beschädigt. qpdf musste sie reparieren, um sie zu lesen. Eine sichere Kopie ist so nicht möglich.', 'Herausgebende Stelle', 'Datei neu aus der Quelle exportieren', check.stderr.split('\n').filter(Boolean).slice(0, 3).join(' · '))
  const doc = await readJson(path)
  if (isSigned(doc)) return block('signed', 'Die Datei enthält eine Signatur oder Signaturfelder. Jede Änderung macht eine Signatur ungültig. pdf-check prüft Signaturen nicht.', 'Unterzeichnende Stelle', 'In der Quelle korrigieren und neu signieren')
  if (doc.pages.length > MAX_PAGES) return block('too-large', `Die Datei hat mehr als ${MAX_PAGES} Seiten. Der Prototyp prüft nur kleinere Dateien.`, 'Redaktion', 'Datei aufteilen oder später erneut prüfen')
  return { ok: true, warnings: [] }
}

function isSigned(doc: QpdfDoc): boolean {
  const root = dict(doc, doc.trailer['/Root'])
  if (!root) return false
  if (root['/Perms']) return true
  const acro = dict(doc, root['/AcroForm'])
  if (acro && (Number(acro['/SigFlags'] ?? 0) & 1)) return true
  // Signature fields may sit deep in the field tree and inherit /FT from a parent.
  const seen = new Set<string>()
  const hasSigField = (f: Json, inherited: string | null, depth: number): boolean => {
    if (depth > 32) return true
    if (isRef(f)) { if (seen.has(f)) return false; seen.add(f) }
    const d = dict(doc, f)
    if (!d) return false
    const ft = pdfName(d['/FT']) ?? inherited
    if (ft === 'Sig' || d['/V'] && pdfName(dict(doc, d['/V'])?.['/Type']) === 'Sig') return true
    return array(doc, d['/Kids']).some(k => hasSigField(k, ft, depth + 1))
  }
  if (acro && array(doc, acro['/Fields']).some(f => hasSigField(f, null, 0))) return true
  return Object.values(doc.objects).some(o => o.value && typeof o.value === 'object' && !Array.isArray(o.value) && pdfName((o.value as Record<string, Json>)['/Type']) === 'Sig')
}

// ---------- properties ----------

export type Properties = {
  infoTitle: string | null
  xmpTitle: string | null
  hasXmp: boolean
  lang: string | null
  displayDocTitle: boolean
  marked: boolean
  tagged: boolean
  pdfuaPart: string | null
  pageCount: number
}

export function properties(doc: QpdfDoc): Properties {
  const root = dict(doc, doc.trailer['/Root']) ?? {}
  const info = dict(doc, doc.trailer['/Info'])
  const vp = dict(doc, root['/ViewerPreferences'])
  const metaRef = root['/Metadata']
  const xmp = isRef(metaRef) ? streamText(doc, metaRef) : null
  return {
    infoTitle: pdfText(info?.['/Title'])?.trim() || null,
    xmpTitle: xmp ? xmpTitle(xmp) : null,
    hasXmp: !!xmp,
    lang: pdfText(root['/Lang'])?.trim() || null,
    displayDocTitle: vp?.['/DisplayDocTitle'] === true,
    marked: dict(doc, root['/MarkInfo'])?.['/Marked'] === true,
    tagged: !!root['/StructTreeRoot'],
    pdfuaPart: xmp?.match(/pdfuaid:part>\s*(\d)/)?.[1] ?? xmp?.match(/pdfuaid:part="(\d)"/)?.[1] ?? null,
    pageCount: doc.pages.length,
  }
}

export function xmpTitle(xmp: string): string | null {
  const m = xmp.match(/<dc:title>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/)
  return m ? decodeXml(m[1]!).trim() || null : null
}
const decodeXml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

// ---------- structure tree ----------

export type StructNode = {
  ref: string
  role: string
  standardRole: string
  alt: string | null
  actualText: string | null
  marks: ReadonlyArray<{ page: number; mcid: number }>
  children: ReadonlyArray<StructNode>
}

const STANDARD = new Set(['Document', 'Part', 'Art', 'Sect', 'Div', 'BlockQuote', 'Caption', 'TOC', 'TOCI', 'Index', 'NonStruct', 'Private', 'P', 'H', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'L', 'LI', 'Lbl', 'LBody', 'Table', 'TR', 'TH', 'TD', 'THead', 'TBody', 'TFoot', 'Span', 'Quote', 'Note', 'Reference', 'BibEntry', 'Code', 'Link', 'Annot', 'Ruby', 'Warichu', 'Figure', 'Formula', 'Form'])
const MAX_NODES = 20_000

export function structTree(doc: QpdfDoc): StructNode | null {
  const root = dict(doc, doc.trailer['/Root'])
  const treeRoot = dict(doc, root?.['/StructTreeRoot'])
  if (!treeRoot) return null
  const roleMap = dict(doc, treeRoot['/RoleMap']) ?? {}
  const pageIndex = new Map(doc.pages.map((p, i) => [p.object, i]))
  const seen = new Set<string>()
  const resolve = (role: string): string => {
    let r = role
    for (let i = 0; i < 8 && !STANDARD.has(r); i++) {
      const next = pdfName(roleMap['/' + r])
      if (!next) break
      r = next
    }
    return r
  }
  const walk = (ref: string, inheritedPage: number | null): StructNode | null => {
    if (seen.has(ref) || seen.size > MAX_NODES) return null
    seen.add(ref)
    const d = dict(doc, ref)
    if (!d) return null
    const role = pdfName(d['/S']) ?? 'Unknown'
    const pg = d['/Pg']
    const page = isRef(pg) ? pageIndex.get(pg) ?? inheritedPage : inheritedPage
    const marks: Array<{ page: number; mcid: number }> = []
    const children: StructNode[] = []
    for (const k of array(doc, d['/K'])) {
      if (typeof k === 'number') { if (page !== null) marks.push({ page, mcid: k }); continue }
      if (isRef(k)) {
        const kd = dict(doc, k)
        const type = pdfName(kd?.['/Type'])
        if (type === 'MCR') { const kp = isRef(kd?.['/Pg']) ? pageIndex.get(kd!['/Pg'] as string) ?? page : page; if (kp !== null && typeof kd?.['/MCID'] === 'number') marks.push({ page: kp, mcid: kd['/MCID'] as number }); continue }
        if (type === 'OBJR') continue
        const child = walk(k, page)
        if (child) children.push(child)
        continue
      }
      if (k && typeof k === 'object' && !Array.isArray(k) && typeof (k as Record<string, Json>)['/MCID'] === 'number') {
        const kd = k as Record<string, Json>
        const kp = isRef(kd['/Pg']) ? pageIndex.get(kd['/Pg'] as string) ?? page : page
        if (kp !== null) marks.push({ page: kp, mcid: kd['/MCID'] as number })
      }
    }
    return { ref, role, standardRole: resolve(role), alt: pdfText(d['/Alt']), actualText: pdfText(d['/ActualText']), marks, children }
  }
  const kids = array(doc, treeRoot['/K']).filter(isRef).map(k => walk(k, null)).filter((n): n is StructNode => !!n)
  return { ref: 'root', role: 'StructTreeRoot', standardRole: 'StructTreeRoot', alt: null, actualText: null, marks: [], children: kids }
}

export const flatten = (n: StructNode): ReadonlyArray<StructNode> => [n, ...n.children.flatMap(flatten)]
