// Signal vocabulary: the only place where domain states become visual status marks.
// Rule: the green verified mark means exactly one thing, a specific positive outcome that an
// independent check has confirmed. Decided, processed, accepted or answered are not verified.
// Pure functions, unit-tested in tests/signals.test.ts.
import type { FindingState, Version } from '../domain/model.ts'
import type { ReviewStatus } from './review-model.ts'

export type Signal =
  | 'verified'   // independently verified positive outcome: filled green circle with check
  | 'checked'    // processed, done, answered: neutral hollow circle
  | 'accepted'   // decision taken to write this change: neutral square with selection mark
  | 'deferred'   // put aside by the reviewer: pause bars
  | 'rejected'   // declined: horizontal dash
  | 'open'       // decision outstanding: accent ring with centre dot
  | 'manual'     // needs manual work in the source or a human judgement: purple diamond
  | 'warning'    // barrier remains: amber triangle outline
  | 'failed'     // failure or regression: red filled triangle
  | 'unverified' // could not be checked: dashed neutral circle
  | 'info'       // neutral information: circle with i

export const SIGNALS: ReadonlyArray<Signal> = ['verified', 'checked', 'accepted', 'deferred', 'rejected', 'open', 'manual', 'warning', 'failed', 'unverified', 'info']

/** Review decision → mark. Accepted is a decision, never a verification. */
export function reviewSignal(status: ReviewStatus, deferred: boolean): Signal {
  switch (status) {
    case 'open': return deferred ? 'deferred' : 'open'
    case 'accepted': return 'accepted'
    case 'rejected': return 'rejected'
    case 'manual': return 'manual' // advisory hints and source work both need a person; the text says which
  }
}

/** Finding state after the independent check of the copy. Only Resolved carries evidence of a fix. */
export function findingSignal(state: FindingState['_tag']): Signal {
  switch (state) {
    case 'Resolved': return 'verified'
    case 'Persisting': return 'warning'
    case 'New': return 'failed'
    case 'Unverified':
    case 'NotComparable': return 'unverified'
    case 'Detected': return 'open'
  }
}

/** An analysis or build stage that ran is processed, not a positive result. */
export function stageSignal(status: 'done' | 'failed' | 'skipped'): Signal {
  return status === 'done' ? 'checked' : status === 'failed' ? 'failed' : 'rejected'
}

/** One preservation check: a passed check is a specific, evidence-backed positive result. */
export function preservationSignal(status: 'passed' | 'failed' | 'not-run' | string): Signal {
  return status === 'passed' ? 'verified' : status === 'failed' ? 'failed' : 'unverified'
}

/**
 * The document as a whole. A verified copy has its written changes confirmed; it is not an accessible
 * document while barriers remain, so it never gets the green mark.
 */
export function documentSignal(state: Version['state']['_tag']): Signal {
  switch (state) {
    case 'Original': return 'info'
    case 'Draft': return 'warning'
    case 'VerifiedCopy': return 'checked'
    case 'Blocked': return 'failed'
    case 'PublishedRechecked': return 'checked'
  }
}

/** A question answered by the source is information for the editor, not a verified finding. */
export const answerSignal = (): Signal => 'checked'
