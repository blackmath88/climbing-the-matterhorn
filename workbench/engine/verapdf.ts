// veraPDF as the independent validator. Original and copy are always validated in the same invocation.
import { execFile } from 'node:child_process'
import { resolve } from 'node:path'

export const VERAPDF = process.env.PASSHOEHE_VERAPDF ?? 'verapdf'
export const PROFILE = 'ua1'
export const PROFILE_LABEL = 'PDF/UA-1'

export type RuleResult = { failedChecks: number; description: string }
export type FileReport = { compliant: boolean; rules: ReadonlyMap<string, RuleResult> }
export type Validation = { tool: string; profile: string; reports: ReadonlyMap<string, FileReport> }

const run = (args: ReadonlyArray<string>, timeout: number) =>
  new Promise<{ code: number; stdout: string; stderr: string }>((ok, fail) => {
    execFile(VERAPDF, args, { timeout, maxBuffer: 128 * 1024 * 1024 }, (err, stdout, stderr) => {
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
  let parsed: { report: { jobs: Array<{ itemDetails: { name: string }; validationResult?: unknown; taskException?: unknown }> } }
  try { parsed = JSON.parse(r.stdout) } catch { throw new Error('veraPDF lieferte keinen lesbaren Bericht') }
  const reports = new Map<string, FileReport>()
  for (const job of parsed.report.jobs) {
    const name = resolve(job.itemDetails.name)
    if (reports.has(name)) throw new Error('veraPDF meldete eine Datei doppelt')
    const v = ([] as unknown[]).concat(job.validationResult ?? [])[0] as { compliant: boolean; profileName?: string; details: { ruleSummaries: Array<{ clause: string; testNumber: number; status: string; failedChecks: number; description: string }> } } | undefined
    if (!v) continue
    reports.set(name, {
      compliant: v.compliant,
      rules: new Map(v.details.ruleSummaries.filter(s => s.status === 'failed').map(s => [`${s.clause}-${s.testNumber}`, { failedChecks: s.failedChecks, description: s.description }])),
    })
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
