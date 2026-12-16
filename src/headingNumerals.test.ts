import { expect, test } from 'vitest'

import {
  checkHeadingNumerals,
  checkSeventhLevel,
  parseHeadingName,
} from './headingNumerals'

test('recognises numbered heading names', () => {
  expect(parseHeadingName('H3')?.numeral).toBe('arabic')
  expect(parseHeadingName('Heading_7')?.numeral).toBe('arabic')
  expect(parseHeadingName('HII')?.numeral).toBe('roman')
  expect(parseHeadingName('heading-iv')?.numeral).toBe('roman')
  expect(parseHeadingName('H٣')?.numeral).toBe('otherDigits')
  for (const name of ['H', 'H0', 'Hi', 'HD', 'HeadingSeven', 'P', 'Title'])
    expect(parseHeadingName(name)).toBeUndefined()
})

const element = (type: string, roleChain: string[] = []) => ({
  type,
  roleChain,
  page: 1,
  pointer: `/${type}`,
})

test('fails a non-Arabic heading tag only when no Arabic heading is on its role chain', () => {
  expect(
    checkHeadingNumerals([element('H1'), element('HII', ['H'])]).outcome,
  ).toBe('fail')
  expect(checkHeadingNumerals([element('Heading_I', ['P'])]).outcome).toBe(
    'fail',
  )
  expect(checkHeadingNumerals([element('HII', ['H2'])]).outcome).toBe('pass')
  expect(checkHeadingNumerals([element('Title', ['H1'])]).outcome).toBe('pass')
  expect(checkHeadingNumerals([element('P')]).outcome).toBe('inapplicable')
  expect(checkHeadingNumerals(undefined).outcome).toBe('inapplicable')
  expect(checkHeadingNumerals([element('HII', ['H'])]).evidence).toEqual([
    'page 1: /HII; role chain /HII -> /H',
  ])
})

test('reads heading levels', () => {
  expect(parseHeadingName('H7')?.level).toBe(7)
  expect(parseHeadingName('Heading_VIII')?.level).toBe(8)
  expect(parseHeadingName('HIV')?.level).toBe(4)
  expect(parseHeadingName('H٣')?.level).toBeUndefined()
})

test('14-005: deeper levels need an H-numbered type of level 7 or more on the chain', () => {
  const outcome = (...elements: ReturnType<typeof element>[]) =>
    checkSeventhLevel(elements).outcome
  expect(outcome(element('H1'), element('H3'))).toBe('inapplicable')
  expect(outcome(element('H6'))).toBe('cantTell')
  expect(outcome(element('H7'))).toBe('pass')
  expect(outcome(element('H7', ['H6']))).toBe('pass')
  expect(outcome(element('HVII', ['H6']))).toBe('pass')
  expect(outcome(element('Heading7', ['H6']))).toBe('fail')
  expect(outcome(element('H7'), element('Heading_VIII', ['P']))).toBe('fail')
  expect(checkSeventhLevel(undefined).outcome).toBe('inapplicable')
})
