import { expect, test } from 'vitest'

import { checkOcrText, tokenize } from './ocrText'

test('tokenizes operands, strings, dictionaries and inline images', () => {
  const instructions = tokenize(
    '/P <</MCID 3>> BDC (a\\)b) Tj <414> Tj BI /W 1 ID \xff\xfe EI 3 Tr % note\n[(x) 2] TJ EMC',
  )
  expect(instructions.map(i => i.operator)).toEqual([
    'BDC',
    'Tj',
    'Tj',
    'BI',
    'ID',
    'Tr',
    'TJ',
    'EMC',
  ])
  expect(instructions[0]?.operands[1]).toEqual({
    tag: 'dict',
    entries: new Map([['MCID', { tag: 'number', value: 3 }]]),
  })
  expect(instructions[1]?.operands[0]).toEqual({ tag: 'string', bytes: 'a)b' })
  expect(instructions[2]?.operands[0]).toEqual({ tag: 'string', bytes: 'A@' })
})

const page = (data: string, image = false) => ({
  number: 1,
  streams: [{ owner: '5 0 R', data }],
  imageNames: new Set(image ? ['Im0'] : []),
})
const IMAGE = 'q /Im0 Do Q '
const outcome = (data: string, image: boolean, mcids: number[]) =>
  checkOcrText([page(data, image)], new Set(mcids)).outcome

test('08-002 outcomes', () => {
  expect(outcome('BT (a) Tj ET', true, [])).toBe('inapplicable')
  expect(outcome(`${IMAGE}/P <</MCID 0>> BDC 3 Tr (a) Tj EMC`, true, [0])).toBe(
    'pass',
  )
  expect(outcome(`${IMAGE}/P <</MCID 0>> BDC 3 Tr (a) Tj EMC`, true, [])).toBe(
    'fail',
  )
  expect(outcome(`${IMAGE}/Artifact BMC 3 Tr (a) Tj EMC`, true, [])).toBe(
    'fail',
  )
  expect(outcome('3 Tr (a) Tj', false, [])).toBe('cantTell')
  // Tr is restored by Q, so text after it is visible again.
  expect(outcome(`${IMAGE}q 3 Tr Q (a) Tj`, true, [])).toBe('inapplicable')
  // A name not among the page's image XObjects does not make it an image page.
  expect(outcome('/Fm0 Do 3 Tr (a) Tj', false, [])).toBe('cantTell')
  expect(
    checkOcrText([page(`${IMAGE}3 Tr (a) Tj`, true)], new Set()).evidence,
  ).toEqual([
    'page 1: obj:5 0 R at byte 22: invisible text outside tagged marked content',
  ])
})
