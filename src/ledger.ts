import { Schema } from 'effect'

import challenges from '../data/challenges.json'

export const goal = 137
export { challenges }
export const Report = Schema.Struct({
  challenge: Schema.String,
  sha256: Schema.String,
  check: Schema.String,
  outcome: Schema.Literals(['finding', 'pass', 'inconclusive']),
  evidence: Schema.String,
  tool: Schema.String,
})
export function validateReport(input: unknown) {
  const report = Schema.decodeUnknownSync(Report)(input)
  const task = challenges.find(item => item.id === report.challenge)
  if (!task || report.sha256 !== task.sha256 || report.check !== task.check)
    throw new Error('Report must match the pinned document and check')
  if (!report.evidence.trim() || !report.tool.trim())
    throw new Error('Include evidence and the tool version')
  return report
}
export function meters(inputs: readonly unknown[]) {
  const reports = inputs.map(validateReport)
  return new Set(
    reports.filter(r => r.outcome !== 'inconclusive').map(r => r.sha256),
  ).size
}
