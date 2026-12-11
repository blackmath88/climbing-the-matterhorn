import { expect, test } from 'vitest'

import sample from '../examples/bs-hr.json'
import { meters } from './ledger'
test('one meter per reviewed PDF including repeated reports', () => {
  expect(meters([sample, sample])).toBe(1)
  expect(meters([{ ...sample, outcome: 'inconclusive' }])).toBe(0)
})
test('rejects changed bytes and missing evidence', () => {
  expect(() => meters([{ ...sample, sha256: 'changed' }])).toThrow()
  expect(() => meters([{ ...sample, evidence: ' ' }])).toThrow()
})
test('every submitted ledger entry passes the report contract', () => {
  const reports = import.meta.glob('../reports/*.json', {
    eager: true,
    import: 'default',
  })
  expect(() => meters(Object.values(reports))).not.toThrow()
})
