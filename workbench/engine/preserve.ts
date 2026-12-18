// Preservation checks between an original and a written copy. Each check states what it compared.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ChangeOp } from '../domain/model.ts'
import { readContentBounded, type PageContent } from './content.ts'
import { flatten, properties, structTree } from './inspect.ts'
import { array, dict, isRef, objKey, pdfName, pdfText, readJson, streamText as streamTextOf, type QpdfDoc } from './qpdf.ts'
import { lostXmpFacts, parseXmp, xmpFacts } from './xmp.ts'

export type Check = { id: string; label: string; status: 'passed' | 'failed' | 'not-run'; detail: string }
export const RENDER_PAGE_LIMIT = 60
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')

export async function preservation(original: string, copy: string, ops: ReadonlyArray<ChangeOp>): Promise<ReadonlyArray<Check>> {
  const [a, b] = await Promise.all([readJson(original, { streamData: true }), readJson(copy, { streamData: true })])
  const checks: Check[] = []
  const push = (id: string, label: string, ok: boolean, detail: string) => checks.push({ id, label, status: ok ? 'passed' : 'failed', detail })

  push('pages', 'Seitenzahl gleich', a.pages.length === b.pages.length, `${a.pages.length} → ${b.pages.length} Seiten`)

  let missingStreams = 0
  const streamData = (d: QpdfDoc, r: string) => { const data = d.objects[objKey(r)]?.stream?.data; if (typeof data !== 'string') missingStreams++; return data ?? '' }
  const pageStreams = (d: QpdfDoc) => d.pages.map(p => {
    const page = dict(d, p.object) ?? {}
    const refs = array(d, page['/Contents'])
    if (refs.some(r => !isRef(r))) missingStreams++
    const contents = refs.filter(isRef).map(r => streamData(d, r))
    const xobj = dict(d, dict(d, page['/Resources'])?.['/XObject']) ?? {}
    const images = Object.values(xobj).filter(isRef).map(r => d.objects[objKey(r)]?.stream?.data ?? '')
    return sha(contents.join('|') + '#' + images.join('|'))
  })
  const sa = pageStreams(a), sb = pageStreams(b)
  const streamDiff = sa.map((h, i) => (h === sb[i] ? null : i + 1)).filter(x => x !== null)
  push('content-streams', 'Seiteninhalt und Bilder unverändert', streamDiff.length === 0 && sa.length === sb.length && missingStreams === 0, missingStreams ? `${missingStreams} Inhaltsströme nicht lesbar: Vergleich nicht möglich` : streamDiff.length ? `Abweichung auf Seite ${streamDiff.join(', ')}` : `Inhaltsströme und Bilddaten aller ${sa.length} Seiten byte-identisch (dekodiert)`)

  const annots = (d: QpdfDoc) => d.pages.map(p => array(d, dict(d, p.object)?.['/Annots']).map(x => {
    const an = dict(d, x) ?? {}
    const action = dict(d, an['/A'])
    return [pdfName(an['/Subtype']), JSON.stringify(an['/Rect'] ?? null), pdfText(action?.['/URI']) ?? '', JSON.stringify(an['/Dest'] ?? null)].join('|')
  }).join('\n'))
  const aa = annots(a), ab = annots(b)
  const annotCount = aa.reduce((s, x) => s + (x ? x.split('\n').length : 0), 0)
  push('annotations', 'Links und Anmerkungen unverändert', aa.join('#') === ab.join('#'), `${annotCount} Anmerkungen verglichen (Typ, Position, Ziel)`)

  const fields = (d: QpdfDoc) => array(d, dict(d, dict(d, d.trailer['/Root'])?.['/AcroForm'])?.['/Fields']).map(f => `${pdfText(dict(d, f)?.['/T'])}|${pdfName(dict(d, f)?.['/FT'])}`).join(',')
  push('forms', 'Formularfelder unverändert', fields(a) === fields(b), fields(a) ? `Felder: ${fields(a)}` : 'Keine Formularfelder')

  // Structure: everything identical except the edited elements, which must carry exactly the new value.
  const expectRole = new Map(ops.flatMap(o => (o._tag === 'SetHeadingLevel' ? [[o.structRef, `H${o.to}`] as const] : [])))
  const expectAlt = new Map(ops.flatMap(o => (o._tag === 'SetAltText' ? [[o.structRef, o.value.trim()] as const] : [])))
  const ta = structTree(a), tb = structTree(b)
  const na = ta ? flatten(ta) : [], nb = tb ? flatten(tb) : []
  const structIssues: string[] = []
  if (na.length !== nb.length) structIssues.push(`${na.length} → ${nb.length} Elemente`)
  na.forEach((n, i) => {
    const m = nb[i]
    if (!m) return
    const role = expectRole.get(n.ref) ?? n.role
    const alt = expectAlt.get(n.ref) ?? n.alt
    if (m.role !== role) structIssues.push(`${n.ref}: Rolle ${m.role} statt ${role}`)
    if ((m.alt ?? null) !== (alt ?? null)) structIssues.push(`${n.ref}: Alternativtext abweichend`)
    if (JSON.stringify(m.marks) !== JSON.stringify(n.marks)) structIssues.push(`${n.ref}: Inhaltszuordnung abweichend`)
  })
  push('structure', 'Strukturbaum nur wie gewählt verändert', structIssues.length === 0, structIssues.length ? structIssues.slice(0, 4).join(' · ') : ta ? `${na.length - 1} Elemente verglichen, ${expectRole.size + expectAlt.size} gewollte Änderungen` : 'Kein Strukturbaum vorhanden')

  // Document properties: only the chosen properties may differ.
  const pa = properties(a), pb = properties(b)
  const wanted = new Set(ops.map(o => o._tag))
  const propIssues: string[] = []
  if (!wanted.has('SetTitle') && (pa.infoTitle !== pb.infoTitle || pa.xmpTitle !== pb.xmpTitle)) propIssues.push('Titel verändert')
  if (!wanted.has('SetLanguage') && pa.lang !== pb.lang) propIssues.push('Sprache verändert')
  if (!wanted.has('SetDisplayDocTitle') && !wanted.has('SetTitle') && pa.displayDocTitle !== pb.displayDocTitle) propIssues.push('Fenstertitel verändert')
  if (pa.tagged !== pb.tagged || pa.marked !== pb.marked || pa.pdfuaPart !== pb.pdfuaPart) propIssues.push('Tag-Kennzeichnung oder PDF/UA-Kennung verändert')

  // Text per page, read with PDF.js.
  try {
    const [ca, cb] = await Promise.all([readFile(original), readFile(copy)].map(async p => readContentBounded(new Uint8Array(await p), 1000)))
    const text = (pages: ReadonlyArray<PageContent>) => pages.map(p => sha(p.runs.map(r => r.text).join('\n')))
    const textA = text(ca!), textB = text(cb!)
    push('text', 'Text jeder Seite unverändert', textA.join() === textB.join(), `${textA.length} Seiten mit PDF.js gelesen`)
  } catch (e) {
    checks.push({ id: 'text', label: 'Text jeder Seite unverändert', status: 'not-run', detail: `Nicht geprüft: ${(e as Error).message.slice(0, 120)}` })
  }

  // XMP: every property of the original must still be in the copy, except a title pdf-check was asked to set.
  const xmp = (d: QpdfDoc) => { const m = dict(d, d.trailer['/Root'])?.['/Metadata']; return isRef(m) ? streamTextOf(d, m) : null }
  const xa = xmp(a), xb = xmp(b)
  const lost = xa === null ? [] : xb === null ? ['XMP-Paket entfernt'] : lostXmpFacts(xa, xb, wanted.has('SetTitle'))
  const xbErrors = xb === null ? [] : parseXmp(xb).errors
  if (xbErrors.length) propIssues.push(`XMP der Kopie ungültig: ${xbErrors[0]}`)
  if (lost.length) propIssues.push(`XMP-Angaben verloren: ${lost.slice(0, 3).map(f => f.replace(/\{[^}]*\}/g, '')).join(', ')}`)
  push('properties', 'Nur gewählte Eigenschaften verändert', propIssues.length === 0, propIssues.length ? propIssues.join(' · ') : `Geändert: ${[...wanted].join(', ') || 'nichts'}${xa ? ` · ${xmpFacts(xa).length} XMP-Angaben erhalten` : ''}`)
  checks.push(await renderCompare(original, copy, a.pages.length))
  return checks
}

async function renderCompare(a: string, b: string, pages: number): Promise<Check> {
  const label = 'Darstellung pixelgleich'
  const dir = await mkdtemp(join(tmpdir(), 'pdf-check-render-'))
  try {
    const last = Math.min(pages, RENDER_PAGE_LIMIT)
    const render = (file: string, prefix: string) => new Promise<void>((ok, fail) =>
      execFile('pdftoppm', ['-scale-to', '900', '-gray', '-f', '1', '-l', String(last), file, join(dir, prefix)], { timeout: 120_000 }, err => (err ? fail(err) : ok())))
    await Promise.all([render(a, 'a'), render(b, 'b')])
    const files = (await readdir(dir)).sort()
    const fa = files.filter(f => f.startsWith('a')), fb = files.filter(f => f.startsWith('b'))
    const diffs: number[] = []
    for (let i = 0; i < fa.length; i++) if (sha(await readFile(join(dir, fa[i]!))) !== sha(await readFile(join(dir, fb[i] ?? 'missing')).catch(() => Buffer.alloc(0)))) diffs.push(i + 1)
    const scope = last < pages ? `Seiten 1–${last} von ${pages} (Stichprobe)` : `alle ${pages} Seiten`
    return { id: 'render', label, status: diffs.length === 0 && fa.length === fb.length ? 'passed' : 'failed', detail: diffs.length ? `Abweichung auf Seite ${diffs.join(', ')}` : `${scope} mit Poppler pdftoppm verglichen (längste Seite 900 px, Graustufen)` }
  } catch (e) {
    return { id: 'render', label, status: 'not-run', detail: `Nicht geprüft: ${(e as Error).message.slice(0, 120)}` }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

