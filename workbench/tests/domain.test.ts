import { describe, expect, it } from 'vitest'
import { approvedOps, compareVersions, counts, decide, freshSuggestions, isApproved } from '../domain/decisions.ts'
import { decodeCase, type Finding, type Suggestion } from '../domain/model.ts'

const at = '2026-12-17T10:00:00.000Z'
const finding = (id: string, repairClass: Finding['repairClass'] = 'human-approved'): Finding => ({
  id, kind: 'title-missing', repairClass, title: id, question: '?', impact: '', nextAction: '', locator: {}, validatorRules: ['7.1-8'], state: { _tag: 'Detected' },
})
const title: Suggestion = { id: 's:t', findingId: 't', repairClass: 'human-approved', origin: 'rule', originNote: '', op: { _tag: 'SetTitle', value: 'Jahresbericht' }, state: { _tag: 'Proposed' } }
const lang: Suggestion = { id: 's:l', findingId: 'l', repairClass: 'human-approved', origin: 'rule', originNote: '', op: { _tag: 'SetLanguage', value: 'de-CH' }, state: { _tag: 'Proposed' } }
const contrast: Suggestion = { id: 's:c', findingId: 'c', repairClass: 'advisory', origin: 'rule', originNote: '', op: { _tag: 'SetDisplayDocTitle' }, state: { _tag: 'Proposed' } }

describe('decisions', () => {
  it('rejecting everything approves nothing and resolves nothing', () => {
    const all = [title, lang].map(s => decide(s, { _tag: 'Reject', reason: 'nein' }, at))
    expect(approvedOps(all)).toEqual([])
    const c = counts({ findings: [finding('t'), finding('l')], suggestions: all })
    expect(c).toEqual({ pendingDecisions: 0, approved: 0, openFindings: 2, verifiedResolved: 0 })
  })

  it('accepting one writes only that change, and acceptance alone resolves no finding', () => {
    const all = [decide(title, { _tag: 'Accept' }, at), lang]
    expect(approvedOps(all)).toEqual([title.op])
    const c = counts({ findings: [finding('t'), finding('l')], suggestions: all })
    expect(c.approved).toBe(1)
    expect(c.pendingDecisions).toBe(1)
    expect(c.openFindings).toBe(2)
  })

  it('editing an accepted suggestion invalidates the approval', () => {
    const accepted = decide(title, { _tag: 'Accept' }, at)
    expect(isApproved(accepted)).toBe(true)
    const edited = decide(accepted, { _tag: 'Edit', op: { _tag: 'SetTitle', value: 'Jahresbericht 2026' } }, at)
    expect(isApproved(edited)).toBe(false)
    expect(edited.state._tag).toBe('Proposed')
    expect(edited.origin).toBe('person')
    expect(approvedOps([edited])).toEqual([])
  })

  it('an approval whose digest no longer matches the op is not an approval', () => {
    const accepted = decide(title, { _tag: 'Accept' }, at)
    const tampered: Suggestion = { ...accepted, op: { _tag: 'SetTitle', value: 'untergeschoben' } }
    expect(isApproved(tampered)).toBe(false)
    expect(counts({ findings: [], suggestions: [tampered] }).pendingDecisions).toBe(1)
  })

  it('advisory suggestions cannot be accepted into the output', () => {
    const tried = decide(contrast, { _tag: 'Accept' }, at)
    expect(tried.state._tag).toBe('Proposed')
    expect(approvedOps([tried])).toEqual([])
  })

  it('an edit cannot swap the kind of change', () => {
    const swapped = decide(title, { _tag: 'Edit', op: { _tag: 'SetLanguage', value: 'en' } }, at)
    expect(swapped).toBe(title)
  })

  it('a new version inherits no decision', () => {
    const decided = [decide(title, { _tag: 'Accept' }, at), decide(lang, { _tag: 'Reject', reason: 'x' }, at)]
    const next = freshSuggestions(decided)
    expect(next.every(s => s.state._tag === 'Proposed')).toBe(true)
    expect(approvedOps(next)).toEqual([])
  })

  it('version comparison never calls a finding repaired', () => {
    const d = compareVersions([finding('a'), finding('b')], [finding('b'), finding('c')])
    expect(d.notFoundAgain.map(f => f.id)).toEqual(['a'])
    expect(d.persisting.map(f => f.id)).toEqual(['b'])
    expect(d.added.map(f => f.id)).toEqual(['c'])
  })

  it('the case schema rejects unknown states', () => {
    const bad = { schema: 'passhoehe/case/v1', id: 'x', title: 'x', versions: [{ sha256: 'a', fileName: 'a', bytes: 1, addedAt: at, state: { _tag: 'Compliant' }, findings: [], suggestions: [] }], questions: [], history: [], builds: [] }
    expect(() => decodeCase(bad)).toThrow()
  })
})
