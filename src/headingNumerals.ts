// 14-004: numbered heading tags do not use Arabic numerals.
// Port of accessibility-red-team quality/src/checks/structure/Headings.ts (checkHeadingNumerals).
// Deterministic: reads structure type names and the role map, never the look or text of a heading.

export type Numeral = 'arabic' | 'roman' | 'otherDigits'
export type HeadingName = {
  prefix: 'H' | 'Heading'
  numeral: Numeral
  // The level the numeral stands for; undefined for digits of other scripts.
  level: number | undefined
}
export type Element = {
  type: string
  roleChain: readonly string[]
  page?: number
  pointer: string
}
export type Outcome = 'pass' | 'fail' | 'cantTell' | 'inapplicable'
export type Result = { outcome: Outcome; evidence: string[] }

const ROMAN = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/
const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
}
const romanValue = (numeral: string) => {
  const values = [...numeral.toUpperCase()].map(char => ROMAN_VALUES[char] ?? 0)
  return values.reduce(
    (sum, value, i) => sum + (value < (values[i + 1] ?? 0) ? -value : value),
    0,
  )
}

// H followed by a numeral (H3, HIV, H٣), or Heading with an optional separator and a numeral
// (Heading7, heading_IV). Roman numerals use I, V and X only, and after H only in capitals, so Hi
// or HD are not headings. Spelled-out numbers (HeadingSeven) are not recognised.
export const parseHeadingName = (type: string): HeadingName | undefined => {
  const long = /^heading[ _.-]?(.+)$/iu.exec(type)
  const short = /^H(.+)$/u.exec(type)
  const prefix = long ? 'Heading' : 'H'
  const rest = (long ?? short)?.[1] ?? ''
  if (rest === '') return undefined
  if (/^[0-9]+$/.test(rest))
    return Number(rest) > 0
      ? { prefix, numeral: 'arabic', level: Number(rest) }
      : undefined
  if (/^\p{Nd}+$/u.test(rest))
    return { prefix, numeral: 'otherDigits', level: undefined }
  if (
    !/^[IVX]+$/i.test(rest) ||
    (prefix === 'H' && rest !== rest.toUpperCase())
  )
    return undefined
  const sameCase = rest === rest.toUpperCase() || rest === rest.toLowerCase()
  return sameCase && ROMAN.test(rest.toUpperCase())
    ? { prefix, numeral: 'roman', level: romanValue(rest) }
    : undefined
}

const chainOf = (element: Element) => [element.type, ...element.roleChain]
const named = (element: Element) =>
  chainOf(element).flatMap(type => parseHeadingName(type) ?? [])
const describe = (element: Element) =>
  `${element.page === undefined ? '' : `page ${element.page}: `}${element.pointer}`

// An element fails when the first numbered heading type on its chain (own type, then role map)
// uses another numeral and no type on the chain is a numbered heading with Arabic numerals.
export const checkHeadingNumerals = (
  elements: readonly Element[] | undefined,
): Result => {
  if (!elements)
    return { outcome: 'inapplicable', evidence: ['no structure tree'] }
  const items = elements.flatMap(element => {
    const chain = [element.type, ...element.roleChain]
    const named = chain.flatMap(type => parseHeadingName(type) ?? [])
    if (named.length === 0) return []
    const ok = named.some(name => name.numeral === 'arabic')
    const where = element.page === undefined ? '' : `page ${element.page}: `
    return [
      {
        ok,
        evidence: `${where}${element.pointer}; role chain ${chain.map(t => `/${t}`).join(' -> ')}`,
      },
    ]
  })
  if (items.length === 0)
    return { outcome: 'inapplicable', evidence: ['no numbered heading tag'] }
  const failed = items.filter(item => !item.ok)
  const shown = (failed.length > 0 ? failed : items)
    .slice(0, 20)
    .map(item => item.evidence)
  return { outcome: failed.length > 0 ? 'fail' : 'pass', evidence: shown }
}

// 14-005: content representing a seventh or deeper heading level does not use an H7 (or deeper)
// tag. Port of checkSeventhLevel. An element's level is that of the first numbered heading type on
// its chain. No level 6 or deeper: inapplicable. Level 6 but nothing deeper: cantTell (content
// after an H6 may be a deeper level that only its look shows). Level 7+: passes only when an
// H-prefixed type of level 7 or more is on its chain (/Heading7 mapped to /H6 fails).
export const checkSeventhLevel = (
  elements: readonly Element[] | undefined,
): Result => {
  if (!elements)
    return { outcome: 'inapplicable', evidence: ['no structure tree'] }
  const levelled = elements.flatMap(element => {
    const level = named(element).find(n => n.level !== undefined)?.level
    return level === undefined ? [] : [{ element, level }]
  })
  const sixth = levelled.filter(entry => entry.level >= 6)
  if (sixth.length === 0)
    return {
      outcome: 'inapplicable',
      evidence: ['no heading at level 6 or deeper'],
    }
  const deeper = levelled.filter(entry => entry.level >= 7)
  if (deeper.length === 0)
    return {
      outcome: 'cantTell',
      evidence: [
        `sixth heading level present but no deeper heading tag (first: ${describe(sixth[0]!.element)})`,
      ],
    }
  const items = deeper.map(({ element, level }) => ({
    ok: named(element).some(
      n => n.prefix === 'H' && n.level !== undefined && n.level >= 7,
    ),
    evidence: `${describe(element)}; heading level ${level}; role chain ${chainOf(
      element,
    )
      .map(t => `/${t}`)
      .join(' -> ')}`,
  }))
  const failed = items.filter(item => !item.ok)
  const shown = (failed.length > 0 ? failed : items)
    .slice(0, 20)
    .map(item => item.evidence)
  return { outcome: failed.length > 0 ? 'fail' : 'pass', evidence: shown }
}
