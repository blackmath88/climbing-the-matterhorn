import { describe, expect, it } from 'vitest'
import { opDigest, type ChangeOp, type Finding, type Suggestion } from '../domain/model.ts'
import { categoryOf, headingChain, matches, nextOpen, ordered, reviewStatus, skippedLevels, statusText, tally, visibleChange } from '../ui/review-model.ts'

const finding = (id: string, kind: Finding['kind'], repairClass: Finding['repairClass'], title = id): Finding =>
  ({ id, kind, repairClass, title, question: `Frage ${id}`, impact: 'Wirkung', nextAction: 'Weiter', locator: {}, validatorRules: ['7.1-1'], state: { _tag: 'Detected' } }) as unknown as Finding
const op: ChangeOp = { _tag: 'SetLanguage', value: 'de-CH' }
const sugg = (findingId: string, state: Suggestion['state'], o: ChangeOp = op): Suggestion =>
  ({ id: `s-${findingId}`, findingId, op: o, repairClass: 'safe-automatic', origin: 'rule', originNote: '', state }) as unknown as Suggestion

describe('review model', () => {
  it('maps suggestion states to review status without claiming a fix', () => {
    const f = finding('a', 'language-missing', 'safe-automatic')
    expect(reviewStatus(f, sugg('a', { _tag: 'Proposed' }))).toBe('open')
    expect(reviewStatus(f, sugg('a', { _tag: 'Accepted', digest: opDigest(op) } as Suggestion['state']))).toBe('accepted')
    expect(reviewStatus(f, sugg('a', { _tag: 'Rejected', reason: 'x' } as Suggestion['state']))).toBe('rejected')
    expect(reviewStatus(f, undefined)).toBe('manual')
  })

  it('treats an approval whose operation changed afterwards as open again', () => {
    const f = finding('a', 'language-missing', 'safe-automatic')
    const stale = sugg('a', { _tag: 'Accepted', digest: opDigest({ _tag: 'SetLanguage', value: 'fr-CH' }) } as Suggestion['state'])
    expect(reviewStatus(f, stale)).toBe('open')
    expect(statusText(f, stale, false)).toBe('Geändert · erneut bestätigen')
  })

  it('counts each finding once and keeps deferred findings open', () => {
    const items = [
      { f: finding('a', 'language-missing', 'safe-automatic'), s: sugg('a', { _tag: 'Proposed' }) },
      { f: finding('b', 'low-contrast', 'advisory'), s: undefined },
      { f: finding('c', 'title-missing', 'human-approved'), s: sugg('c', { _tag: 'Rejected', reason: 'x' } as Suggestion['state']) },
    ]
    expect(tally(items)).toEqual({ open: 1, accepted: 0, rejected: 1, manual: 1 })
    expect(statusText(items[0]!.f, items[0]!.s, true)).toBe('Zurückgestellt')
  })

  it('filters by status and searches title, explanation and rule ids', () => {
    const f = finding('a', 'heading-skip', 'human-approved', 'Überschrift springt von H1 auf H3')
    const s = sugg('a', { _tag: 'Proposed' })
    expect(matches(f, s, 'open', '')).toBe(true)
    expect(matches(f, s, 'open', '', true)).toBe(false)
    expect(matches(f, s, 'done', '')).toBe(false)
    expect(matches(f, s, 'all', 'überschrift')).toBe(true)
    expect(matches(f, s, 'all', 'struktur')).toBe(true)
    expect(matches(f, s, 'all', '7.1-1')).toBe(true)
    expect(matches(f, s, 'all', 'kontrast')).toBe(false)
  })

  it('orders by category and finds the next open finding, skipping deferred ones', () => {
    const list = ordered([finding('img', 'figure-alt-missing', 'human-approved'), finding('lang', 'language-missing', 'safe-automatic'), finding('h', 'heading-skip', 'human-approved')])
    expect(list.map(f => categoryOf(f))).toEqual(['document', 'structure', 'images'])
    const items = list.map(f => ({ f, s: sugg(f.id, { _tag: 'Proposed' }) }))
    expect(nextOpen(items, 'lang', new Set())).toBe('h')
    expect(nextOpen(items, 'lang', new Set(['h']))).toBe('img')
    expect(nextOpen(items.map(x => ({ ...x, s: undefined })), 'lang', new Set())).toBeNull()
  })

  it('describes heading chains and skipped levels from the real outline', () => {
    const outline = [{ ref: '1', level: 1 }, { ref: '2', level: 3 }, { ref: '3', level: 2 }]
    expect(headingChain(outline, { _tag: 'SetHeadingLevel', structRef: '2', from: 3, to: 2 })).toEqual({ before: 1, from: 3, to: 2 })
    expect([...skippedLevels(outline)]).toEqual(['2'])
  })

  it('says every writable operation leaves the page appearance unchanged', () => {
    for (const o of [op, { _tag: 'SetAltText', structRef: '1', value: 'x' }, { _tag: 'SetHeadingLevel', structRef: '1', from: 3, to: 2 }] as ChangeOp[]) expect(visibleChange(o)).toMatch(/Aussehen des PDF bleibt unverändert/)
    expect(visibleChange({ _tag: 'SetTitle', value: 'x' })).toMatch(/Seiten sehen gleich aus/)
  })
})
