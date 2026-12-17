// veraPDF as the independent validator. Original and copy are always validated in the same invocation.
import { execFile } from 'node:child_process'
import { resolve } from 'node:path'

const verapdfBin = () => process.env.PASSHOEHE_VERAPDF ?? 'verapdf'
export const PROFILE = 'ua1'
export const PROFILE_LABEL = 'PDF/UA-1'

export type RuleResult = { failedChecks: number; description: string }
export type FileReport = { compliant: boolean; rules: ReadonlyMap<string, RuleResult> }
export type Validation = { tool: string; profile: string; reports: ReadonlyMap<string, FileReport> }

const run = (args: ReadonlyArray<string>, timeout: number) =>
  new Promise<{ code: number; stdout: string; stderr: string }>((ok, fail) => {
    execFile(verapdfBin(), args, { timeout, maxBuffer: 128 * 1024 * 1024 }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: unknown }).code === 'number' ? (err as { code: number }).code : err ? -1 : 0
      if (err && code === -1) return fail(new Error(`veraPDF nicht verfügbar: ${err.message.slice(0, 160)}`))
      ok({ code, stdout, stderr })
    })
  })

export async function validate(paths: ReadonlyArray<string>): Promise<Validation> {
  if (process.env.PASSHOEHE_SIMULATE_VALIDATOR_FAILURE === '1') throw new Error('veraPDF-Ausfall simuliert (PASSHOEHE_SIMULATE_VALIDATOR_FAILURE)')
  const tool = (await run(['--version'], 30_000)).stdout.split('\n')[0]!.trim()
  if (!/^veraPDF/.test(tool)) throw new Error('veraPDF meldet keine Version')
  // veraPDF exits non-zero for non-compliant files; the JSON report is still complete.
  const r = await run(['-f', PROFILE, '--format', 'json', ...paths], 10 * 60_000)
  type Summary = { clause: string; testNumber: number; status: string; failedChecks: number; description: string }
  type Result = { compliant: boolean; jobEndStatus?: string; profileName?: string; details?: { passedRules: number; passedChecks: number; failedRules: number; failedChecks: number; ruleSummaries: Summary[] } }
  type Job = { itemDetails?: { name?: string }; validationResult?: Result | Result[]; taskException?: unknown }
  let parsed: { report?: { jobs?: Job[]; batchSummary?: { veraExceptions?: number; outOfMemory?: number; failedParsingJobs?: number; failedEncryptedJobs?: number; validationSummary?: { totalJobCount?: number; successfulJobCount?: number; failedJobCount?: number } } } }
  try { parsed = JSON.parse(r.stdout) } catch { throw new Error('veraPDF lieferte keinen lesbaren Bericht') }
  const batch = parsed.report?.batchSummary
  if (!parsed.report?.jobs || !batch) throw new Error('veraPDF-Bericht unvollständig')
  if (batch.veraExceptions || batch.outOfMemory || batch.failedParsingJobs || batch.failedEncryptedJobs) throw new Error('veraPDF meldet einen Abbruch oder Lesefehler')
  // The batch must account for exactly the requested files, each as a successful validation job.
  const vs = batch.validationSummary
  if (r.code !== 0 && r.code !== 1) throw new Error(`veraPDF beendete sich mit Code ${r.code}`)
  if (parsed.report.jobs.length !== paths.length || !vs || vs.totalJobCount !== paths.length || vs.successfulJobCount !== paths.length || vs.failedJobCount !== 0)
    throw new Error('veraPDF hat nicht alle Dateien erfolgreich geprüft')
  const reports = new Map<string, FileReport>()
  // Only a complete, normally finished job with the requested profile and self-consistent counts counts as a result.
  for (const job of parsed.report.jobs) {
    const name = resolve(String(job.itemDetails?.name ?? ''))
    if (reports.has(name)) throw new Error('veraPDF meldete eine Datei doppelt')
    if (job.taskException) throw new Error(`veraPDF-Ausnahme für ${name.split('/').pop()}`)
    const results = ([] as Result[]).concat(job.validationResult ?? [])
    if (results.length !== 1) throw new Error(`veraPDF lieferte ${results.length} Ergebnisse für ${name.split('/').pop()}`)
    const v = results[0]!
    if (v.jobEndStatus !== 'normal') throw new Error(`veraPDF-Prüfung nicht normal beendet (${v.jobEndStatus ?? 'ohne Status'})`)
    if (!String(v.profileName ?? '').startsWith(PROFILE_LABEL + ' ')) throw new Error(`veraPDF prüfte mit anderem Profil: ${v.profileName ?? 'unbekannt'}`)
    const d = v.details
    if (!d || !Array.isArray(d.ruleSummaries)) throw new Error('veraPDF-Ergebnis ohne Regelliste')
    const count = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0
    if (![d.passedRules, d.failedRules, d.passedChecks, d.failedChecks].every(count) || !d.ruleSummaries.every(x => count(x.failedChecks)) || typeof v.compliant !== 'boolean')
      throw new Error('veraPDF-Ergebnis mit fehlenden oder ungültigen Zählern')
    const failed = d.ruleSummaries.filter(x => x.status === 'failed')
    const checks = failed.reduce((n, x) => n + x.failedChecks, 0)
    if (failed.length !== d.failedRules || checks !== d.failedChecks || v.compliant !== (d.failedRules === 0)) throw new Error('veraPDF-Ergebnis in sich widersprüchlich')
    if (d.passedRules + d.failedRules === 0 || d.passedChecks + d.failedChecks === 0) throw new Error('veraPDF hat keine Regel geprüft')
    reports.set(name, { compliant: v.compliant, rules: new Map(failed.map(x => [`${x.clause}-${x.testNumber}`, { failedChecks: x.failedChecks, description: x.description }])) })
  }
  for (const p of paths) if (!reports.has(resolve(p))) throw new Error(`veraPDF lieferte kein Ergebnis für ${p.split('/').pop()}`)
  return { tool, profile: PROFILE_LABEL, reports }
}

export const RULE_LABELS: Record<string, string> = {
  '5-1': 'PDF/UA-Kennung fehlt',
  '6.2-1': 'Dokument ist nicht als getaggt markiert',
  '7.1-3': 'Inhalt weder getaggt noch als Artefakt markiert',
  '7.1-8': 'XMP-Metadaten fehlen',
  '7.1-9': 'Dokumenttitel fehlt in den Metadaten',
  '7.1-10': 'Titel wird nicht als Fenstertitel angezeigt',
  '7.1-11': 'Strukturbaum fehlt',
  '7.2-22': 'Sprache für Alternativtext nicht bestimmbar',
  '7.2-33': 'Sprache der Metadaten nicht bestimmbar',
  '7.2-34': 'Sprache des Seiteninhalts nicht bestimmbar',
  '7.3-1': 'Abbildung ohne Alternativtext',
  '7.4.2-1': 'Überschriftenebenen springen',
  '7.21.4.1-1': 'Schrift nicht eingebettet',
}
export const ruleLabel = (rule: string, description = '') => RULE_LABELS[rule] ?? (description ? description.slice(0, 140) : `Regel ${rule}`)
