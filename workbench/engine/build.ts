// Build a copy from approved changes and verify it independently.
// A finding is "resolved" only when veraPDF (same version, same profile, same run) no longer reports its rules,
// or, for changes without a veraPDF rule, when PDF.js reads the new value from the written file.
import { createHash } from 'node:crypto'
import { chmod, readFile } from 'node:fs/promises'
import type { ChangeOp, DocumentState, Finding, FindingState } from '../domain/model.ts'
import { describeOp } from '../domain/decisions.ts'
import type { Analysis } from './analyse.ts'
import { readContentBounded } from './content.ts'
import { flatten, structTree } from './inspect.ts'
import { preservation, type Check } from './preserve.ts'
import { dict, pdfName, pdfText, qpdfVersion, readJson } from './qpdf.ts'
import { writeRepair, type AppliedChange } from './repair.ts'
import { ruleLabel, validate } from './verapdf.ts'

export type BuildStage = { id: string; label: string; status: 'done' | 'failed' | 'skipped'; detail: string }
export type RuleDelta = { rule: string; label: string; before: number; after: number }
export type BuildResult = {
  schema: 'passhoehe/evidence/v1'
  createdAt: string
  original: { sha256: string; fileName: string; unchanged: boolean }
  copy: { sha256: string; bytes: number } | null
  state: DocumentState
  requested: ReadonlyArray<{ op: ChangeOp; description: string }>
  applied: ReadonlyArray<AppliedChange & { description: string }>
  skipped: ReadonlyArray<{ op: ChangeOp; reason: string }>
  preservation: ReadonlyArray<Check>
  validation: { tool: string; profile: string; compliantBefore: boolean; compliantAfter: boolean; fixed: ReadonlyArray<RuleDelta>; worse: ReadonlyArray<RuleDelta>; unmasked: ReadonlyArray<RuleDelta>; persisting: ReadonlyArray<RuleDelta> } | { error: string }
  findings: ReadonlyArray<Finding>
  regressions: ReadonlyArray<RuleDelta>
  notVerified: ReadonlyArray<string>
  tools: Record<string, string>
}

const UNMASKED_BY_XMP = new Set(['5-1'])
const sha256 = async (p: string) => createHash('sha256').update(await readFile(p)).digest('hex')

export async function buildCopy(originalPath: string, copyPath: string, analysis: Analysis, ops: ReadonlyArray<ChangeOp>, onStage: (s: BuildStage) => void = () => {}): Promise<BuildResult> {
  const stage = (id: string, label: string, status: BuildStage['status'], detail: string) => onStage({ id, label, status, detail })
  const createdAt = new Date().toISOString()
  const tools: Record<string, string> = { qpdf: await qpdfVersion(), pdfjs: 'pdfjs-dist 4.10.38', renderer: 'Poppler pdftoppm' }
  if (analysis.state._tag === 'Blocked') throw new Error(`Gesperrt: ${analysis.state.reason}`)
  const before = await sha256(originalPath)
  if (before !== analysis.sha256) throw new Error('Die gespeicherte Originaldatei passt nicht zur Analyse')
  const base = { schema: 'passhoehe/evidence/v1' as const, createdAt, requested: ops.map(op => ({ op, description: describeOp(op) })), tools }
  const notVerified = ['Lesefolge mit Screenreader', 'Bedeutung der Texte und Bildbeschreibungen', 'Veröffentlichte Fassung',
    'Anmerkungen nur nach Typ, Position und Ziel verglichen', 'Formularfelder nur nach Name und Typ der obersten Ebene verglichen', 'Darstellung höchstens der ersten 60 Seiten verglichen']

  const repair = await writeRepair(originalPath, copyPath, ops)
  if (repair.applied.length === 0) {
    stage('write', 'Kopie schreiben', 'skipped', 'Keine übernommene Änderung. Es entsteht keine Kopie.')
    return { ...base, original: { sha256: before, fileName: analysis.fileName, unchanged: true }, copy: null, state: { _tag: 'Original' }, applied: [], skipped: repair.skipped, preservation: [], validation: { error: 'Keine Kopie' }, findings: analysis.findings, regressions: [], notVerified }
  }
  await chmod(copyPath, 0o444)
  const copySha = await sha256(copyPath)
  const unchanged = (await sha256(originalPath)) === before
  stage('write', 'Kopie schreiben', 'done', `${repair.applied.length} Änderungen · SHA-256 ${copySha.slice(0, 12)}${repair.skipped.length ? ` · ${repair.skipped.length} übersprungen` : ''}`)

  const checks = await preservation(originalPath, copyPath, repair.applied.map(a => a.op))
  const preserved = checks.every(c => c.status === 'passed')
  stage('preserve', 'Erhalt prüfen', preserved ? 'done' : 'failed', `${checks.filter(c => c.status === 'passed').length} von ${checks.length} Prüfungen bestanden`)

  let validation: BuildResult['validation']
  try {
    const v = await validate([originalPath, copyPath])
    const [ra, rb] = [v.reports.get((await import('node:path')).resolve(originalPath))!, v.reports.get((await import('node:path')).resolve(copyPath))!]
    const rules = new Set([...ra.rules.keys(), ...rb.rules.keys()])
    const deltas = [...rules].map(rule => ({ rule, label: ruleLabel(rule, (ra.rules.get(rule) ?? rb.rules.get(rule))!.description), before: ra.rules.get(rule)?.failedChecks ?? 0, after: rb.rules.get(rule)?.failedChecks ?? 0 }))
      .sort((x, y) => x.rule.localeCompare(y.rule, 'en', { numeric: true }))
    // veraPDF evaluates the PDF/UA identifier only once an XMP packet exists. Adding XMP reveals that rule; it does not break it.
    const revealed = (d: RuleDelta) => d.before === 0 && UNMASKED_BY_XMP.has(d.rule) && !analysis.properties?.hasXmp
    validation = { tool: v.tool, profile: v.profile, compliantBefore: ra.compliant, compliantAfter: rb.compliant, fixed: deltas.filter(d => d.before > 0 && d.after === 0), worse: deltas.filter(d => d.after > d.before && !revealed(d)), unmasked: deltas.filter(revealed), persisting: deltas.filter(d => d.before > 0 && d.after > 0 && d.after <= d.before) }
    stage('validate', 'Original und Kopie mit veraPDF prüfen', 'done', `${v.tool} · ${v.profile} · ${validation.fixed.length} Regeln behoben · ${validation.worse.length} verschlechtert`)
  } catch (e) {
    validation = { error: (e as Error).message }
    stage('validate', 'Original und Kopie mit veraPDF prüfen', 'failed', (e as Error).message)
  }

  // Independent read-back with PDF.js for changes the validator cannot confirm on its own.
  const readBack = await crossCheck(originalPath, copyPath, repair.applied.map(a => a.op))
  stage('crosscheck', 'Änderungen mit PDF.js gegenlesen', readBack.every(r => r.ok) ? 'done' : 'failed', readBack.map(r => `${r.label}: ${r.ok ? 'bestätigt' : 'nicht gefunden'}`).join(' · ') || 'Nichts gegenzulesen')

  const outlines = await headingSkips(originalPath, copyPath)
  const findings: Finding[] = analysis.findings.map(f => ({ ...f, state: f.kind === 'heading-skip' ? headingState(f, outlines, validation) : findingState(f, analysis.findings, validation, readBack, repair.applied.map(a => a.op)) }))
  // Heading jumps the copy has and the original did not are new barriers.
  if (outlines) for (const n of outlines.added) findings.push({
    id: `heading-skip:neu-${n.position}`, kind: 'heading-skip', repairClass: 'human-approved', title: `Neuer Überschriftensprung in der Kopie: H${n.prev} → H${n.level}`,
    question: 'Passt die Ebene dieser Überschrift noch?', impact: 'Die Änderung hat an anderer Stelle eine Ebene übersprungen.', nextAction: 'Entscheidung zurücknehmen oder weitere Ebene anpassen',
    locator: {}, validatorRules: ['7.4.2-1'], state: { _tag: 'New', verifier: 'Eigene Strukturanalyse der Kopie', evidence: `Position ${n.position}: H${n.prev} gefolgt von H${n.level}` },
  })
  const regressions = 'error' in validation ? [] : validation.worse
  const reasons = [
    ...(!preserved ? ['Eine Erhaltungsprüfung ist nicht bestanden'] : []),
    ...('error' in validation ? [`Unabhängige Prüfung fehlt: ${validation.error}`] : []),
    ...(regressions.length ? [`${regressions.length} Regel(n) verschlechtert`] : []),
    ...(readBack.some(r => !r.ok) ? ['Eine Änderung liess sich im Ergebnis nicht gegenlesen'] : []),
    ...(repair.skipped.length ? [`${repair.skipped.length} gewählte Änderung(en) nicht geschrieben: ${repair.skipped.map(s => s.reason).join('; ')}`] : []),
    ...(findings.some(f => f.state._tag === 'New') ? [`${findings.filter(f => f.state._tag === 'New').length} neue Befunde in der Kopie`] : []),
    ...(!unchanged ? ['Original wurde verändert'] : []),
  ]
  const state: DocumentState = reasons.length === 0 && !('error' in validation)
    ? { _tag: 'VerifiedCopy', fromSha: before, validator: `${validation.tool} · ${validation.profile}` }
    : { _tag: 'Draft', fromSha: before, reasons }
  return {
    ...base, original: { sha256: before, fileName: analysis.fileName, unchanged }, copy: { sha256: copySha, bytes: (await readFile(copyPath)).length }, state,
    applied: repair.applied.map(a => ({ ...a, description: describeOp(a.op) })), skipped: repair.skipped, preservation: checks, validation, findings, regressions, notVerified,
  }
}

type ReadBack = { op: ChangeOp; label: string; ok: boolean }

async function crossCheck(originalPath: string, copyPath: string, ops: ReadonlyArray<ChangeOp>): Promise<ReadonlyArray<ReadBack>> {
  const bytes = new Uint8Array(await readFile(copyPath))
  const pages = await readContentBounded(bytes.slice(), 1000)
  const nodes: Array<{ role?: string; alt?: string }> = []
  const walk = (n: unknown) => { if (!n || typeof n !== 'object') return; const o = n as { role?: string; alt?: string; children?: unknown[] }; if (o.role) nodes.push(o); o.children?.forEach(walk) }
  pages.forEach(p => walk(p.pdfjsStruct))
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await getDocument({ data: bytes.slice(), verbosity: 0, isEvalSupported: false }).promise
  const meta = await doc.getMetadata().catch(() => null)
  const prefs = (await doc.getViewerPreferences().catch(() => null)) as { DisplayDocTitle?: boolean } | null
  await doc.destroy()
  // The exact structure element, read back from the written file. qpdf renumbers objects when writing,
  // so original references are mapped by position in the structure tree.
  const [qa, q] = await Promise.all([readJson(originalPath), readJson(copyPath)])
  const ta = structTree(qa), tb = structTree(q)
  const na = ta ? flatten(ta) : [], nb = tb ? flatten(tb) : []
  const toCopy = new Map(na.length === nb.length ? na.map((n, i) => [n.ref, nb[i]!.ref] as const) : [])
  const elem = (ref: string) => { const r = toCopy.get(ref); return r ? dict(q, r) : null }
  const info = (meta?.info ?? {}) as { Title?: string; Language?: string }
  return ops.map(op => {
    switch (op._tag) {
      case 'SetDisplayDocTitle': return { op, label: 'Fenstertitel (PDF.js)', ok: prefs?.DisplayDocTitle === true }
      case 'SetTitle': return { op, label: 'Titel (PDF.js)', ok: info.Title === op.value.trim() && prefs?.DisplayDocTitle === true }
      case 'SetLanguage': return { op, label: 'Sprache (PDF.js)', ok: info.Language === op.value }
      case 'SetAltText': return { op, label: 'Alternativtext (qpdf am Element, PDF.js im Baum)', ok: pdfText(elem(op.structRef)?.['/Alt']) === op.value.trim() && nodes.some(n => n.role === 'Figure' && n.alt === op.value.trim()) }
      case 'SetHeadingLevel': return { op, label: `Überschrift H${op.to} (qpdf am Element, PDF.js im Baum)`, ok: pdfName(elem(op.structRef)?.['/S']) === `H${op.to}` && nodes.some(n => n.role === `H${op.to}`) }
    }
  })
}

type Skip = { position: number; level: number; prev: number; text: string }
type Outlines = { before: ReadonlyMap<string, number>; skipsBefore: ReadonlySet<number>; skipsAfter: ReadonlySet<number>; added: ReadonlyArray<Skip> } | null

/** Heading jumps of original and copy by position in the structure tree (qpdf renumbers objects, positions stay). */
async function headingSkips(originalPath: string, copyPath: string): Promise<Outlines> {
  const [a, b] = await Promise.all([readJson(originalPath), readJson(copyPath)])
  const ta = structTree(a), tb = structTree(b)
  if (!ta || !tb) return null
  const na = flatten(ta), nb = flatten(tb)
  if (na.length !== nb.length) return null
  const skips = (nodes: typeof na): Skip[] => {
    const out: Skip[] = []
    let prev = 0
    nodes.forEach((n, i) => {
      const m = /^H([1-6])$/.exec(n.standardRole)
      if (!m) return
      const level = Number(m[1])
      if (level > prev + 1) out.push({ position: i, level, prev, text: n.ref })
      prev = level
    })
    return out
  }
  const sa = skips(na), sb = skips(nb)
  const before = new Set(sa.map(x => x.position))
  return { before: new Map(na.map((n, i) => [n.ref, i] as const)), skipsBefore: before, skipsAfter: new Set(sb.map(x => x.position)), added: sb.filter(x => !before.has(x.position)) }
}

function headingState(f: Finding, o: Outlines, validation: BuildResult['validation']): FindingState {
  if ('error' in validation) return { _tag: 'NotComparable', reason: `veraPDF-Nachprüfung fehlt: ${validation.error}` }
  const pos = f.locator.structRef ? o?.before.get(f.locator.structRef) : undefined
  if (!o || pos === undefined) return { _tag: 'Unverified', reason: 'Struktur von Original und Kopie nicht vergleichbar' }
  const rule = [...validation.fixed, ...validation.persisting, ...validation.worse].find(d => d.rule === '7.4.2-1')
  const ruleText = rule ? `Regel 7.4.2-1: ${rule.before} → ${rule.after} Verstösse` : 'Regel 7.4.2-1 ohne Befund'
  if (o.skipsAfter.has(pos)) return { _tag: 'Persisting', verifier: 'Eigene Strukturanalyse der Kopie', evidence: `Sprung an dieser Stelle weiterhin vorhanden · ${ruleText}` }
  if (!rule || rule.after === 0) return { _tag: 'Resolved', verifier: `${validation.tool} · ${validation.profile} und eigene Strukturanalyse`, evidence: `Kein Sprung mehr an dieser Stelle · ${ruleText}` }
  return { _tag: 'Unverified', reason: `Kein Sprung mehr an dieser Stelle, aber veraPDF meldet weiterhin Verstösse (${ruleText}). Die Zuordnung ist nicht eindeutig.` }
}

function findingState(f: Finding, all: ReadonlyArray<Finding>, validation: BuildResult['validation'], readBack: ReadonlyArray<ReadBack>, ops: ReadonlyArray<ChangeOp>): FindingState {
  const touched = ops.some(op => opAddresses(op, f))
  if ('error' in validation) return f.validatorRules.length ? { _tag: 'NotComparable', reason: `veraPDF-Nachprüfung fehlt: ${validation.error}` } : { _tag: 'Unverified', reason: touched ? 'Ohne unabhängige Prüfung nicht bestätigt' : 'Keine Änderung vorgesehen' }
  const verifier = `${validation.tool} · ${validation.profile}`
  const rules = f.kind === 'pdfua-identifier-missing' ? ['5-1'] : f.validatorRules
  const still = rules.map(rule => [...validation.persisting, ...validation.worse, ...validation.unmasked].find(d => d.rule === rule)).filter(d => d !== undefined)
  const gone = rules.map(rule => validation.fixed.find(d => d.rule === rule)).filter(d => d !== undefined)
  const evidence = (ds: ReadonlyArray<RuleDelta>) => ds.map(d => `Regel ${d.rule}: ${d.before} → ${d.after} Verstösse`).join(' · ')
  // A rule shared by several findings only counts in total. A partial drop cannot be assigned to one occurrence.
  const shared = still.some(d => all.filter(x => x.id !== f.id && x.validatorRules.includes(d.rule)).length > 0)
  if (still.length && shared && still.some(d => d.after < d.before)) {
    const rb = touched ? readBack.find(r => opAddresses(r.op, f)) : undefined
    return { _tag: 'Unverified', reason: `${evidence(still)}. Die Regel betrifft mehrere Stellen; die Zuordnung zu dieser Stelle ist nicht eindeutig.${rb?.ok ? ` Änderung in der Kopie gelesen (${rb.label}).` : ''}` }
  }
  if (still.length) return { _tag: 'Persisting', verifier, evidence: evidence(still) }
  if (gone.length) return { _tag: 'Resolved', verifier, evidence: gone.map(d => `Regel ${d.rule}: ${d.before} → 0 Verstösse`).join(' · ') }
  if (touched) {
    const rb = readBack.find(r => opAddresses(r.op, f))
    return rb?.ok ? { _tag: 'Resolved', verifier: 'PDF.js-Gegenlesen (ohne veraPDF-Regel)', evidence: `${rb.label} in der Kopie gelesen` } : { _tag: 'Unverified', reason: 'Änderung im Ergebnis nicht gefunden' }
  }
  return f.repairClass === 'advisory' ? { _tag: 'Unverified', reason: 'Hinweis: nicht automatisch prüfbar, keine Änderung vorgenommen' } : { _tag: 'Persisting', verifier: 'Keine Änderung vorgenommen', evidence: 'Befund unverändert' }
}

const opAddresses = (op: ChangeOp, f: Finding): boolean =>
  (op._tag === 'SetDisplayDocTitle' && f.kind === 'title-not-displayed') || (op._tag === 'SetTitle' && f.kind === 'title-missing') ||
  (op._tag === 'SetLanguage' && f.kind === 'language-missing') || ((op._tag === 'SetAltText' || op._tag === 'SetHeadingLevel') && f.locator.structRef === op.structRef)
