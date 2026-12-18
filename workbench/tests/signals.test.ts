import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { answerSignal, documentSignal, findingSignal, preservationSignal, reviewSignal, SIGNALS, stageSignal } from '../ui/signals.ts'

describe('signal vocabulary: green means independently verified, nothing else', () => {
  it('accepted is a decision, not a verification', () => {
    expect(reviewSignal('accepted', false)).toBe('accepted')
    expect(SIGNALS.filter(s => s === 'verified')).toHaveLength(1)
  })
  it('a completed analysis or build stage is processed, not positive', () => {
    expect(stageSignal('done')).toBe('checked')
    expect(stageSignal('failed')).toBe('failed')
    expect(stageSignal('skipped')).toBe('rejected')
  })
  it('an answered question is information, not a verified finding', () => {
    expect(answerSignal()).not.toBe('verified')
  })
  it('remaining barriers stay visible after decisions and after the check', () => {
    expect(findingSignal('Persisting')).toBe('warning')
    expect(findingSignal('New')).toBe('failed')
    expect(findingSignal('Unverified')).toBe('unverified')
    expect(findingSignal('NotComparable')).toBe('unverified')
    expect(reviewSignal('rejected', false)).toBe('rejected')
    expect(reviewSignal('open', true)).toBe('deferred')
  })
  it('only evidence-backed outcomes receive the verified mark', () => {
    const verified = [
      ...(['Resolved', 'Persisting', 'New', 'Unverified', 'NotComparable', 'Detected'] as const).filter(s => findingSignal(s) === 'verified'),
      ...(['passed', 'failed', 'not-run'] as const).filter(s => preservationSignal(s) === 'verified'),
    ]
    expect(verified).toEqual(['Resolved', 'passed'])
    for (const st of ['open', 'accepted', 'rejected', 'manual'] as const) for (const d of [true, false]) expect(reviewSignal(st, d)).not.toBe('verified')
  })
  it('a verified copy with remaining violations is never shown as a compliant document', () => {
    for (const s of ['Original', 'Draft', 'VerifiedCopy', 'Blocked', 'PublishedRechecked'] as const) expect(documentSignal(s)).not.toBe('verified')
  })
  it('proposed changes are styled as proposals, never with the verified colour', () => {
    const css = readFileSync(join(import.meta.dirname, '../ui/styles.css'), 'utf8')
    for (const sel of ['.proposed', '.cmp-after', '.lvl.proposed', '.cert', '.tree-prop']) {
      const rules = css.split('}').filter(r => r.split('{')[0]!.split(',').some(x => x.trim() === sel))
      expect(rules.length, sel).toBeGreaterThan(0)
      for (const r of rules) expect(r, sel).not.toMatch(/--ok/)
    }
    expect(css.match(/var\(--ok\)/g)?.length).toBe(1) // only [data-signal="verified"] / .mark-verified
  })
})
