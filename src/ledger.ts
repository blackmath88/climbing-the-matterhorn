import { Schema } from 'effect'

import conditions from '../data/conditions.json'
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
const Case = Schema.Struct({ fixture: Schema.String, expected: Schema.Literals(['pass', 'fail']), observed: Schema.Literals(['pass', 'fail']), evidence: Schema.String })
const Receipt = Schema.Struct({ condition: Schema.String, path: Schema.Literals(['automated', 'reviewer']), version: Schema.String, reviewer: Schema.String, cases: Schema.Array(Case) })
export function meters(inputs: readonly unknown[]) {
  const ids = new Set<string>()
  for (const input of inputs) {
    const r = Schema.decodeUnknownSync(Receipt)(input)
    const condition = conditions.find(c => c.id === r.condition)
    if (!condition || condition.assessment === 'none' || !r.version.trim() || !r.reviewer.trim())
      throw new Error('Expected a testable catalogue condition, check version and reviewer')
    if (new Set(r.cases.map(c => c.expected)).size !== 2 ||
        new Set(r.cases.map(c => c.fixture)).size !== r.cases.length ||
        r.cases.some(c => !c.fixture.trim() || !c.evidence.trim() || c.expected !== c.observed))
      throw new Error('Supply distinct applicable pass and fail controls with matching evidence')
    ids.add(r.condition)
  }
  return ids.size
}
