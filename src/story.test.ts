import { expect, test } from 'vitest'

import sample from '../examples/bs-hr.json'
import { meters, validateReport } from './ledger'
test('counts reviewed conditions once across fixtures', () => {
  const receipt = { condition: '28-016', path: 'automated', reviewer: 'test', version: '1', cases: [
    {fixture:'a', expected:'pass', observed:'pass', evidence:'positive control'},
    {fixture:'b', expected:'fail', observed:'fail', evidence:'negative control'}] }
  expect(meters([receipt, receipt])).toBe(1)
  expect(() => meters([{...receipt, cases:receipt.cases.slice(1)}])).toThrow()
  expect(() => meters([sample])).toThrow()
})
test('rejects changed bytes and missing evidence', () => {
  expect(() => validateReport({ ...sample, sha256: 'changed' })).toThrow()
  expect(() => validateReport({ ...sample, evidence: ' ' })).toThrow()
})
test('every submitted ledger entry passes the report contract', () => {
  const reports = import.meta.glob('../reports/*.json', {
    eager: true,
    import: 'default',
  })
  expect(() => meters(Object.values(reports))).not.toThrow()
})
