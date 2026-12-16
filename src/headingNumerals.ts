// 14-004: numbered heading tags do not use Arabic numerals.
// Port of accessibility-red-team quality/src/checks/structure/Headings.ts (checkHeadingNumerals).
// Deterministic: reads structure type names and the role map, never the look or text of a heading.

export type Numeral = 'arabic' | 'roman' | 'otherDigits'
export type HeadingName = { prefix: 'H' | 'Heading'; numeral: Numeral }
export type Element = {
  type: string
  roleChain: readonly string[]
  page?: number
  pointer: string
}
export type Outcome = 'pass' | 'fail' | 'inapplicable'
export type Result = { outcome: Outcome; evidence: string[] }

const ROMAN = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/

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
    return Number(rest) > 0 ? { prefix, numeral: 'arabic' } : undefined
  if (/^\p{Nd}+$/u.test(rest)) return { prefix, numeral: 'otherDigits' }
  if (
    !/^[IVX]+$/i.test(rest) ||
    (prefix === 'H' && rest !== rest.toUpperCase())
  )
    return undefined
  const sameCase = rest === rest.toUpperCase() || rest === rest.toLowerCase()
  return sameCase && ROMAN.test(rest.toUpperCase())
    ? { prefix, numeral: 'roman' }
    : undefined
}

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
