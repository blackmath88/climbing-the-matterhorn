// pdf-check domain model. Three independent dimensions per document version:
//   Suggestion (what a person decided) · Finding (what verification established) · Document (what file exists).
// Runs in the browser and in Node. No I/O here.
import { Schema } from 'effect'

// ---------- classification ----------

export const RepairClass = Schema.Literals(['safe-automatic', 'human-approved', 'advisory', 'source-required'])
export type RepairClass = typeof RepairClass.Type

export const FindingKind = Schema.Literals([
  'title-not-displayed', 'title-missing', 'language-missing', 'untagged', 'heading-skip', 'figure-alt-missing',
  'reading-order', 'low-contrast', 'scan-no-text', 'font-not-embedded', 'pdfua-identifier-missing', 'other-validator-rule',
])
export type FindingKind = typeof FindingKind.Type

export const Box = Schema.Struct({ x: Schema.Number, y: Schema.Number, w: Schema.Number, h: Schema.Number })
export type Box = typeof Box.Type

export const Locator = Schema.Struct({
  page: Schema.optional(Schema.Number),
  box: Schema.optional(Box),
  structRef: Schema.optional(Schema.String),
})
export type Locator = typeof Locator.Type

// ---------- changes ----------

export const ChangeOp = Schema.TaggedUnion({
  SetDisplayDocTitle: {},
  SetTitle: { value: Schema.String },
  SetLanguage: { value: Schema.String },
  SetAltText: { structRef: Schema.String, value: Schema.String },
  SetHeadingLevel: { structRef: Schema.String, from: Schema.Number, to: Schema.Number },
})
export type ChangeOp = typeof ChangeOp.Type

/** Stable fingerprint of a change; an approval is bound to exactly this value. */
export const opDigest = (op: ChangeOp): string => JSON.stringify(Object.entries(op).sort(([a], [b]) => a.localeCompare(b)))

// ---------- suggestion ----------

export const SuggestionState = Schema.TaggedUnion({
  Proposed: {},
  Accepted: { at: Schema.String, digest: Schema.String },
  Rejected: { at: Schema.String, reason: Schema.String },
  NeedsClarification: { at: Schema.String, questionId: Schema.String },
})
export type SuggestionState = typeof SuggestionState.Type

export const Origin = Schema.Literals(['rule', 'model', 'person'])
export type Origin = typeof Origin.Type

export const Suggestion = Schema.Struct({
  id: Schema.String,
  findingId: Schema.String,
  repairClass: RepairClass,
  origin: Origin,
  originNote: Schema.String,
  op: ChangeOp,
  state: SuggestionState,
})
export type Suggestion = typeof Suggestion.Type

// ---------- finding ----------

export const FindingState = Schema.TaggedUnion({
  Detected: {},
  Resolved: { verifier: Schema.String, evidence: Schema.String },
  Persisting: { verifier: Schema.String, evidence: Schema.String },
  New: { verifier: Schema.String, evidence: Schema.String },
  Unverified: { reason: Schema.String },
  NotComparable: { reason: Schema.String },
})
export type FindingState = typeof FindingState.Type

export const Finding = Schema.Struct({
  id: Schema.String,
  kind: FindingKind,
  repairClass: RepairClass,
  title: Schema.String,
  question: Schema.String,
  impact: Schema.String,
  nextAction: Schema.String,
  locator: Locator,
  validatorRules: Schema.Array(Schema.String),
  state: FindingState,
})
export type Finding = typeof Finding.Type

// ---------- document ----------

export const BlockCategory = Schema.Literals(['encrypted', 'signed', 'malformed', 'not-pdf', 'scan', 'too-large', 'unsupported'])
export type BlockCategory = typeof BlockCategory.Type

export const DocumentState = Schema.TaggedUnion({
  Original: {},
  Draft: { fromSha: Schema.String, reasons: Schema.Array(Schema.String) },
  VerifiedCopy: { fromSha: Schema.String, validator: Schema.String },
  Blocked: { category: BlockCategory, reason: Schema.String, responsible: Schema.String, nextAction: Schema.String },
  PublishedRechecked: { url: Schema.String, at: Schema.String },
})
export type DocumentState = typeof DocumentState.Type

// ---------- review case ----------

export const Answer = Schema.TaggedUnion({
  Confirm: {},
  Correct: { value: Schema.String },
  Decline: { reason: Schema.String },
  NewSource: { note: Schema.String },
})
export type Answer = typeof Answer.Type

export const Question = Schema.Struct({
  id: Schema.String,
  versionSha: Schema.String,
  findingId: Schema.String,
  page: Schema.optional(Schema.Number),
  context: Schema.String,
  question: Schema.String,
  explanation: Schema.String,
  askedAt: Schema.String,
  answer: Schema.optional(Schema.Struct({ by: Schema.String, at: Schema.String, answer: Answer })),
})
export type Question = typeof Question.Type

export const HistoryEntry = Schema.Struct({
  at: Schema.String,
  versionSha: Schema.String,
  suggestionId: Schema.String,
  findingId: Schema.String,
  event: Schema.String,
  detail: Schema.String,
})
export type HistoryEntry = typeof HistoryEntry.Type

export const Version = Schema.Struct({
  sha256: Schema.String,
  fileName: Schema.String,
  bytes: Schema.Number,
  addedAt: Schema.String,
  state: DocumentState,
  findings: Schema.Array(Finding),
  suggestions: Schema.Array(Suggestion),
})
export type Version = typeof Version.Type

export const Build = Schema.Struct({
  id: Schema.String,
  versionSha: Schema.String,
  createdAt: Schema.String,
  copySha: Schema.optional(Schema.String),
  state: DocumentState,
})
export type Build = typeof Build.Type

export const ReviewCase = Schema.Struct({
  schema: Schema.Literal('passhoehe/case/v1'),
  id: Schema.String,
  title: Schema.String,
  versions: Schema.Array(Version),
  questions: Schema.Array(Question),
  history: Schema.Array(HistoryEntry),
  builds: Schema.Array(Build),
})
export type ReviewCase = typeof ReviewCase.Type

export const decodeCase = Schema.decodeUnknownSync(ReviewCase)
