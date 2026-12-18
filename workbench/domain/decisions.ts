// Pure transitions over the review model. A decision never changes a finding; only verification does.
import { opDigest, type ChangeOp, type Finding, type FindingState, type HistoryEntry, type Suggestion, type Version } from './model.ts'

export type Decision =
  | { readonly _tag: 'Accept' }
  | { readonly _tag: 'Reject'; readonly reason: string }
  | { readonly _tag: 'Edit'; readonly op: ChangeOp }
  | { readonly _tag: 'AskAuthor'; readonly questionId: string }
  | { readonly _tag: 'Reopen' }

export const isApproved = (s: Suggestion): boolean => s.state._tag === 'Accepted' && s.state.digest === opDigest(s.op)

/** Advisory and source-required suggestions cannot be approved into the output. */
export const isWritable = (s: Suggestion): boolean => s.repairClass === 'safe-automatic' || s.repairClass === 'human-approved'

export function decide(s: Suggestion, d: Decision, at: string): Suggestion {
  switch (d._tag) {
    case 'Accept':
      return isWritable(s) ? { ...s, state: { _tag: 'Accepted', at, digest: opDigest(s.op) } } : s
    case 'Reject':
      return { ...s, state: { _tag: 'Rejected', at, reason: d.reason } }
    case 'Edit':
      // An edit is a new proposal by a person. Any earlier approval no longer applies.
      return d.op._tag === s.op._tag ? { ...s, op: d.op, origin: 'person', originNote: 'Von Ihnen bearbeitet', state: { _tag: 'Proposed' } } : s
    case 'AskAuthor':
      return { ...s, state: { _tag: 'NeedsClarification', at, questionId: d.questionId } }
    case 'Reopen':
      return { ...s, state: { _tag: 'Proposed' } }
  }
}

export const historyEntry = (version: Version, s: Suggestion, d: Decision, at: string): HistoryEntry => ({
  at, versionSha: version.sha256, suggestionId: s.id, findingId: s.findingId, event: d._tag,
  detail: d._tag === 'Reject' ? d.reason : d._tag === 'Edit' ? describeOp(d.op) : d._tag === 'AskAuthor' ? d.questionId : describeOp(s.op),
})

export const approvedOps = (suggestions: ReadonlyArray<Suggestion>): ReadonlyArray<ChangeOp> =>
  suggestions.filter(s => isApproved(s) && isWritable(s)).map(s => s.op)

export type Counts = { readonly pendingDecisions: number; readonly approved: number; readonly openFindings: number; readonly verifiedResolved: number }

/** Decisions and barriers are counted independently: rejecting everything leaves every finding open. */
export function counts(v: Pick<Version, 'findings' | 'suggestions'>): Counts {
  return {
    pendingDecisions: v.suggestions.filter(s => s.state._tag === 'Proposed' || (s.state._tag === 'Accepted' && !isApproved(s))).length,
    approved: v.suggestions.filter(isApproved).length,
    openFindings: v.findings.filter(f => f.state._tag !== 'Resolved').length,
    verifiedResolved: v.findings.filter(f => f.state._tag === 'Resolved').length,
  }
}

export function describeOp(op: ChangeOp): string {
  switch (op._tag) {
    case 'SetDisplayDocTitle': return 'Dokumenttitel als Fenstertitel anzeigen'
    case 'SetTitle': return `Dokumenttitel «${op.value}»`
    case 'SetLanguage': return `Dokumentsprache ${op.value}`
    case 'SetAltText': return `Alternativtext «${op.value}»`
    case 'SetHeadingLevel': return `Überschrift H${op.from} → H${op.to}`
  }
}

/**
 * Compare the findings of two analysed versions by fingerprint. This is pdf-check’s own analysis,
 * so the result says "persisting" or "not found again", never "verified fixed".
 */
export function compareVersions(previous: ReadonlyArray<Finding>, next: ReadonlyArray<Finding>) {
  const before = new Map(previous.map(f => [f.id, f]))
  const after = new Map(next.map(f => [f.id, f]))
  return {
    persisting: next.filter(f => before.has(f.id)),
    added: next.filter(f => !before.has(f.id)),
    notFoundAgain: previous.filter(f => !after.has(f.id)),
  }
}

/** A new version starts with fresh suggestions. Earlier decisions stay in history, never inherited. */
export const freshSuggestions = (suggestions: ReadonlyArray<Suggestion>): ReadonlyArray<Suggestion> =>
  suggestions.map(s => ({ ...s, state: { _tag: 'Proposed' } }))

export const withState = (f: Finding, state: FindingState): Finding => ({ ...f, state })
