// Review view model: pure functions from the domain (findings, suggestions) to what the review screen shows.
// No DOM here, so every rule below is unit-tested in tests/review-model.test.ts.
import { isApproved } from '../domain/decisions.ts'
import type { ChangeOp, Finding, FindingKind, Suggestion } from '../domain/model.ts'

// ---------- categories ----------

export type Category = 'document' | 'structure' | 'images' | 'appearance'
export const CATEGORIES: ReadonlyArray<{ id: Category; label: string }> = [
  { id: 'document', label: 'Dokumentangaben' },
  { id: 'structure', label: 'Struktur' },
  { id: 'images', label: 'Bilder' },
  { id: 'appearance', label: 'Darstellung' },
]
const CATEGORY_OF: Record<FindingKind, Category> = {
  'title-not-displayed': 'document', 'title-missing': 'document', 'language-missing': 'document', 'pdfua-identifier-missing': 'document',
  untagged: 'structure', 'heading-skip': 'structure', 'reading-order': 'structure', 'other-validator-rule': 'structure',
  'figure-alt-missing': 'images', 'scan-no-text': 'images',
  'low-contrast': 'appearance', 'font-not-embedded': 'appearance',
}
export const categoryOf = (f: Pick<Finding, 'kind'>): Category => CATEGORY_OF[f.kind]
export const categoryLabel = (c: Category): string => CATEGORIES.find(x => x.id === c)!.label

// ---------- review status ----------

/**
 * Where a finding stands in this review, from the suggestion's state only.
 * "accepted" means approved for writing, never "fixed": that needs the independent check after the build.
 */
export type ReviewStatus = 'open' | 'accepted' | 'rejected' | 'manual'
export function reviewStatus(f: Finding, s: Suggestion | undefined): ReviewStatus {
  if (!s) return 'manual'
  switch (s.state._tag) {
    case 'Proposed': return 'open'
    case 'Accepted': return isApproved(s) ? 'accepted' : 'open'
    case 'Rejected': return 'rejected'
    case 'NeedsClarification': return 'manual'
  }
}
export const STATUS_LABEL: Record<ReviewStatus, string> = { open: 'Offen', accepted: 'Übernommen', rejected: 'Abgelehnt', manual: 'Manuell prüfen' }

/** Status line for one finding: precise wording for the stale-approval and question cases. */
export function statusText(f: Finding, s: Suggestion | undefined, deferred: boolean): string {
  if (!s) return f.repairClass === 'advisory' ? 'Hinweis · manuell prüfen' : 'In der Quelle beheben'
  if (s.state._tag === 'Accepted' && !isApproved(s)) return 'Geändert · erneut bestätigen'
  if (s.state._tag === 'NeedsClarification') return 'Rückfrage offen'
  if (deferred && reviewStatus(f, s) === 'open') return 'Zurückgestellt'
  return STATUS_LABEL[reviewStatus(f, s)]
}

export type Tally = Record<ReviewStatus, number>
export function tally(items: ReadonlyArray<{ f: Finding; s: Suggestion | undefined }>): Tally {
  const t: Tally = { open: 0, accepted: 0, rejected: 0, manual: 0 }
  for (const { f, s } of items) t[reviewStatus(f, s)]++
  return t
}

// ---------- filter, search, navigation ----------

export type Filter = 'all' | 'open' | 'done' | 'manual'
export const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Alle' }, { id: 'open', label: 'Offen' }, { id: 'done', label: 'Erledigt' }, { id: 'manual', label: 'Manuell' },
]
/** «Offen» lists decisions still to make; deferred ones stay under «Alle», matching the «offen» count. */
export function matches(f: Finding, s: Suggestion | undefined, filter: Filter, query: string, deferred = false): boolean {
  const st = reviewStatus(f, s)
  if (filter === 'open' && (st !== 'open' || deferred)) return false
  if (filter === 'done' && st !== 'accepted' && st !== 'rejected') return false
  if (filter === 'manual' && st !== 'manual') return false
  const q = query.trim().toLocaleLowerCase('de-CH')
  if (!q) return true
  return [f.title, f.question, f.impact, categoryLabel(categoryOf(f)), ...f.validatorRules].some(x => x.toLocaleLowerCase('de-CH').includes(q))
}

/** Findings in display order: by category, then in the analysis order inside a category. */
export function ordered<T extends Finding>(findings: ReadonlyArray<T>): ReadonlyArray<T> {
  return CATEGORIES.flatMap(c => findings.filter(f => categoryOf(f) === c.id))
}

/** The next open, not deferred finding after the current one, wrapping around; null when nothing is open. */
export function nextOpen(list: ReadonlyArray<{ f: Finding; s: Suggestion | undefined }>, currentId: string | null, deferred: ReadonlySet<string>): string | null {
  const start = list.findIndex(x => x.f.id === currentId)
  for (let i = 1; i <= list.length; i++) {
    const x = list[(start + i + list.length) % list.length]!
    if (reviewStatus(x.f, x.s) === 'open' && !deferred.has(x.f.id)) return x.f.id
  }
  return null
}

// ---------- explanation ----------

/** Who is affected, in plain German. Generic per kind: it explains the barrier type, not this document. */
const AFFECTED: Record<FindingKind, string> = {
  'title-not-displayed': 'Menschen mit Screenreader hören beim Öffnen den Dateinamen statt eines verständlichen Titels.',
  'title-missing': 'Menschen mit Screenreader hören beim Öffnen nur den Dateinamen. Auch in Suchergebnissen fehlt ein Titel.',
  'language-missing': 'Screenreader wählen die falsche Aussprache, etwa eine englische Stimme für deutschen Text.',
  'pdfua-identifier-missing': 'Prüfwerkzeuge erkennen nicht, dass das Dokument barrierefrei sein soll.',
  untagged: 'Screenreader erkennen keine Überschriften, Listen oder Tabellen. Alles wird zu Fliesstext.',
  'heading-skip': 'Menschen mit Screenreader springen über Überschriften durch das Dokument und vermuten eine fehlende Ebene.',
  'reading-order': 'Screenreader und Vergrösserungssoftware lesen die Inhalte in einer unerwarteten Reihenfolge vor.',
  'other-validator-rule': 'Je nach Regel Menschen mit Screenreader oder anderen Hilfsmitteln. Die Regel steht in der Prüfgrundlage.',
  'figure-alt-missing': 'Wer die Abbildung nicht sehen kann, erfährt nichts über ihren Inhalt.',
  'scan-no-text': 'Der Text ist nur ein Bild. Screenreader, Suche und Vergrösserung finden keinen Text.',
  'low-contrast': 'Menschen mit Sehbehinderung und alle, die bei hellem Licht lesen, erkennen den Text schlecht.',
  'font-not-embedded': 'Auf anderen Geräten kann Text falsch angezeigt oder falsch vorgelesen werden.',
}
export const affected = (f: Pick<Finding, 'kind'>): string => AFFECTED[f.kind]

/** What a correction changes on screen. Every operation pdf-check can write is invisible on the page. */
export function visibleChange(op: ChangeOp): string {
  switch (op._tag) {
    case 'SetTitle':
    case 'SetDisplayDocTitle': return 'Die Seiten sehen gleich aus. Nur der Fenstertitel ändert sich.'
    case 'SetLanguage': return 'Das Aussehen des PDF bleibt unverändert. Nur die Vorlesesprache ändert sich.'
    case 'SetAltText': return 'Das Aussehen des PDF bleibt unverändert. Den Text lesen nur Hilfsmittel vor.'
    case 'SetHeadingLevel': return 'Das Aussehen des PDF bleibt unverändert. Nur die Gliederung für Hilfsmittel ändert sich.'
  }
}

export type Certainty = { label: string; text: string; tone: 'high' | 'medium' | 'info' }
export function certainty(f: Pick<Finding, 'repairClass'>): Certainty {
  switch (f.repairClass) {
    case 'safe-automatic': return { label: 'Eindeutig', text: 'Technisch eindeutig. Nach dem Schreiben prüft veraPDF die Kopie unabhängig.', tone: 'high' }
    case 'human-approved': return { label: 'Ihre Entscheidung', text: 'Die Technik ist eindeutig, die Bedeutung nicht. Bitte inhaltlich bestätigen.', tone: 'medium' }
    case 'advisory': return { label: 'Hinweis', text: 'Automatisch gemessen. pdf-check ändert hier nichts. Bitte selbst beurteilen.', tone: 'info' }
    case 'source-required': return { label: 'Quelle nötig', text: 'Lässt sich im PDF nicht sicher reparieren. Beheben Sie es in der Quelldatei.', tone: 'info' }
  }
}

/** Heading levels around a skip: the level before the target, the target now, and the target as proposed. */
export function headingChain(outline: ReadonlyArray<{ ref: string; level: number }>, op: Extract<ChangeOp, { _tag: 'SetHeadingLevel' }>): { before: number | null; from: number; to: number } {
  const i = outline.findIndex(h => h.ref === op.structRef)
  return { before: i > 0 ? outline[i - 1]!.level : null, from: op.from, to: op.to }
}

/** Heading level problems in an outline: a heading deeper than its predecessor by more than one. */
export function skippedLevels(outline: ReadonlyArray<{ ref: string; level: number }>): ReadonlySet<string> {
  const out = new Set<string>()
  outline.forEach((h, i) => { const prev = i > 0 ? outline[i - 1]!.level : 0; if (h.level > prev + 1) out.add(h.ref) })
  return out
}
