// check.mjs FILE.pdf — one PDF in, one JSON answer out.
// Never reads a key, a file name, a neighbouring file, or metadata beyond
// the file's own content. No AI model, no network, no external services.
import { readFileSync } from 'node:fs'
import { analyze } from './lib/analyze.mjs'
import { artifactContentChecks } from './conditions/artifact-content.mjs'
import { meaningChecks } from './conditions/meaning.mjs'
import { structureChecks } from './conditions/structure.mjs'
import { figureChecks } from './conditions/figures.mjs'
import { tableListChecks } from './conditions/tables-lists.mjs'
import { noteChecks } from './conditions/notes.mjs'

export const ALL_CHECKS = [
  ...artifactContentChecks,
  ...meaningChecks,
  ...structureChecks,
  ...figureChecks,
  ...tableListChecks,
  ...noteChecks,
]

export function runChecks(doc) {
  const findings = []
  const abstained = []
  for (const check of ALL_CHECKS) {
    try {
      const ev = check.evidence(doc)
      if (!ev.ok) {
        abstained.push({ condition: check.condition, why: ev.why })
        continue
      }
      for (const f of check.run(doc) ?? []) {
        findings.push({
          condition: check.condition,
          object: f.object ?? null,
          page: f.page ?? 1,
          why: f.why,
        })
      }
    } catch (e) {
      abstained.push({ condition: check.condition, why: 'check could not run: ' + (e?.message ?? String(e)) })
    }
  }
  return { findings, abstained }
}

export function checkBytes(bytes) {
  let doc
  try {
    doc = analyze(bytes)
  } catch (e) {
    return { error: 'unreadable PDF: ' + (e?.message ?? String(e)) }
  }
  const fatal = doc.pages.every((p) => p.errors?.length)
  if (fatal) return { error: 'unreadable PDF: ' + doc.pages[0].errors[0] }
  const { findings, abstained } = runChecks(doc)
  const out = { findings, abstained }
  if (doc.errors.length) out.notes = doc.errors.slice(0, 5)
  return out
}

const isMain = process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href
if (isMain) {
  if (process.argv.length !== 3) {
    console.error('Usage: node check.mjs FILE.pdf')
    process.exit(2)
  }
  let bytes
  try {
    bytes = readFileSync(process.argv[2])
  } catch (e) {
    console.log(JSON.stringify({ error: 'cannot read file: ' + e.message }))
    process.exit(3)
  }
  const result = checkBytes(bytes)
  console.log(JSON.stringify(result, null, 2))
  if (result.error) process.exit(3)
}
