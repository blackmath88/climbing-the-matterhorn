// 08-002: OCR-generated text is not tagged.
// Port of accessibility-red-team quality/src/checks/structure/OcrText.ts and the tokenizer in
// ContentStream.ts at 0b7a24cbfceb (branch factory/night-137-2026-12-07; not on main).
// OCR text is recognised only as text shown with rendering mode 3 (3 Tr, invisible) on a page that
// also paints an image XObject with Do: the usual OCR layer. Kept from upstream on purpose:
// MCIDs are matched against the whole document's structure tree (not per page); Form XObject
// content and inline images are not examined; the byte position is the first occurrence of the
// operator in the stream.

export type Operand =
  | { tag: 'number'; value: number }
  | { tag: 'name'; value: string }
  | { tag: 'string'; bytes: string }
  | { tag: 'array'; items: Operand[] }
  | { tag: 'dict'; entries: Map<string, Operand> }
  | { tag: 'other'; value: string }
export type Instruction = { operator: string; operands: Operand[] }

type Token =
  | Operand
  | { tag: 'open'; kind: '[' | '<<' }
  | { tag: 'close'; kind: ']' | '>>' }
  | { tag: 'operator'; value: string }

const WHITESPACE = new Set(['\0', '\t', '\n', '\f', '\r', ' '])
const DELIMITERS = new Set(['(', ')', '<', '>', '[', ']', '{', '}', '/', '%'])
const isRegular = (char: string | undefined) =>
  char !== undefined && !WHITESPACE.has(char) && !DELIMITERS.has(char)
const ESCAPES: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  b: '\b',
  f: '\f',
}

// `#xx` escapes of PDF name syntax resolved, one character per byte.
export const unescapeName = (syntax: string) =>
  syntax.replace(/#([0-9A-Fa-f]{2})/g, (_match, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  )

const readLiteralString = (
  source: string,
  start: number,
): { token: Token; end: number } => {
  let position = start
  let depth = 1
  let bytes = ''
  while (position < source.length) {
    const char = source[position] ?? ''
    if (char === '\\') {
      const next = source[position + 1] ?? ''
      const octal = /^[0-7]{1,3}/.exec(source.slice(position + 1, position + 4))
      if (octal !== null) {
        bytes += String.fromCharCode(Number.parseInt(octal[0], 8) & 0xff)
        position += 1 + octal[0].length
      } else if (next === '\r') {
        position += source[position + 2] === '\n' ? 3 : 2
      } else if (next === '\n') {
        position += 2
      } else {
        bytes += ESCAPES[next] ?? next
        position += 2
      }
    } else if (char === '(') {
      depth += 1
      bytes += char
      position += 1
    } else if (char === ')') {
      depth -= 1
      position += 1
      if (depth === 0) break
      bytes += char
    } else {
      bytes += char
      position += 1
    }
  }
  return { token: { tag: 'string', bytes }, end: position }
}

const readToken = (
  source: string,
  start: number,
): { token: Token; end: number } | undefined => {
  let position = start
  while (position < source.length) {
    const char = source[position]
    if (char !== undefined && WHITESPACE.has(char)) position += 1
    else if (char === '%') {
      while (
        position < source.length &&
        source[position] !== '\n' &&
        source[position] !== '\r'
      )
        position += 1
    } else break
  }
  const char = source[position]
  if (char === undefined) return undefined
  if (char === '(') return readLiteralString(source, position + 1)
  if (char === '<') {
    if (source[position + 1] === '<')
      return { token: { tag: 'open', kind: '<<' }, end: position + 2 }
    const close = source.indexOf('>', position + 1)
    const stop = close === -1 ? source.length : close
    const hex = source.slice(position + 1, stop).replace(/[^0-9A-Fa-f]/g, '')
    const padded = hex.length % 2 === 1 ? `${hex}0` : hex
    const bytes = (padded.match(/../g) ?? [])
      .map(pair => String.fromCharCode(Number.parseInt(pair, 16)))
      .join('')
    return { token: { tag: 'string', bytes }, end: stop + 1 }
  }
  if (char === '>')
    return source[position + 1] === '>'
      ? { token: { tag: 'close', kind: '>>' }, end: position + 2 }
      : { token: { tag: 'other', value: '>' }, end: position + 1 }
  if (char === '[')
    return { token: { tag: 'open', kind: '[' }, end: position + 1 }
  if (char === ']')
    return { token: { tag: 'close', kind: ']' }, end: position + 1 }
  if (char === '{' || char === '}' || char === ')')
    return { token: { tag: 'other', value: char }, end: position + 1 }
  let end = position + 1
  while (isRegular(source[end])) end += 1
  if (char === '/')
    return {
      token: {
        tag: 'name',
        value: unescapeName(source.slice(position + 1, end)),
      },
      end,
    }
  const word = source.slice(position, end)
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word))
    return { token: { tag: 'number', value: Number(word) }, end }
  return { token: { tag: 'operator', value: word }, end }
}

// Inline image data after ID: one whitespace byte, then up to whitespace + EI + delimiter.
const skipInlineImage = (source: string, afterId: number) => {
  const pattern = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g
  pattern.lastIndex = afterId + 1
  const match = pattern.exec(source)
  return match === null ? source.length : match.index + match[0].length
}

const pairs = (items: Operand[]) =>
  new Map(
    items.flatMap((item, index): [string, Operand][] => {
      const value = items[index + 1]
      return index % 2 === 0 && item.tag === 'name' && value !== undefined
        ? [[item.value, value]]
        : []
    }),
  )

// Splits a content stream (one character per byte) into instructions. Unbalanced brackets and
// stray tokens are dropped; a malformed stream yields fewer instructions, never an error.
export const tokenize = (source: string): Instruction[] => {
  const instructions: Instruction[] = []
  const stack: { kind: 'top' | '[' | '<<'; items: Operand[] }[] = [
    { kind: 'top', items: [] },
  ]
  let position = 0
  let next = readToken(source, position)
  while (next !== undefined) {
    const { token, end } = next
    position = end
    const top = stack[stack.length - 1] ?? { kind: 'top', items: [] }
    if (token.tag === 'open') stack.push({ kind: token.kind, items: [] })
    else if (token.tag === 'close') {
      if (stack.length > 1 && top.kind === (token.kind === ']' ? '[' : '<<')) {
        stack.pop()
        stack[stack.length - 1]?.items.push(
          top.kind === '['
            ? { tag: 'array', items: top.items }
            : { tag: 'dict', entries: pairs(top.items) },
        )
      }
    } else if (
      token.tag === 'operator' &&
      ['true', 'false', 'null'].includes(token.value)
    )
      top.items.push({ tag: 'other', value: token.value })
    else if (token.tag === 'operator') {
      if (stack.length === 1) {
        instructions.push({ operator: token.value, operands: top.items })
        stack[0] = { kind: 'top', items: [] }
        if (token.value === 'ID') position = skipInlineImage(source, position)
      } else {
        stack.length = 1
        stack[0] = { kind: 'top', items: [] }
      }
    } else top.items.push(token)
    next = readToken(source, position)
  }
  return instructions
}

const TEXT_OPERATORS = new Set(['Tj', 'TJ', "'", '"'])

type Mc = { mcid: number | undefined; isArtifact: boolean }
type Invisible = { owner: string; at: number; mcStack: Mc[] }

// Text shown while Tr is 3, with the marked-content stack at that point. Tr is saved by q and
// restored by Q; both reset per stream.
const findInvisibleText = (source: string, owner: string): Invisible[] => {
  const results: Invisible[] = []
  const mcStack: Mc[] = []
  const trStack: number[] = []
  let tr = 0
  for (const { operator, operands } of tokenize(source)) {
    if (operator === 'BMC' || operator === 'BDC') {
      const [tag, props] = operands
      const mcidValue =
        operator === 'BDC' && props?.tag === 'dict'
          ? props.entries.get('MCID')
          : undefined
      mcStack.push({
        isArtifact: tag?.tag === 'name' && tag.value === 'Artifact',
        mcid: mcidValue?.tag === 'number' ? mcidValue.value : undefined,
      })
    } else if (operator === 'EMC') mcStack.pop()
    else if (operator === 'Tr' && operands.length === 1) {
      const [value] = operands
      if (value?.tag === 'number') tr = value.value
    } else if (TEXT_OPERATORS.has(operator)) {
      if (tr === 3) {
        const index = source.indexOf(operator)
        results.push({
          owner,
          at: index === -1 ? 1 : index + 1,
          mcStack: [...mcStack],
        })
      }
    } else if (operator === 'q') trStack.push(tr)
    else if (operator === 'Q' && trStack.length > 0) tr = trStack.pop() ?? tr
  }
  return results
}

export type Page = {
  number: number
  // Decoded content streams of the page, in order: owner is the stream's object reference.
  streams: { owner: string; data: string }[]
  // Names in the page's XObject resources that refer to an image XObject.
  imageNames: ReadonlySet<string>
}
export type Outcome = 'pass' | 'fail' | 'cantTell' | 'inapplicable'
export type Result = { outcome: Outcome; evidence: string[] }

const paintsImage = (page: Page) =>
  page.streams.some(({ data }) =>
    tokenize(data).some(
      ({ operator, operands: [operand] }) =>
        operator === 'Do' &&
        operand?.tag === 'name' &&
        page.imageNames.has(operand.value),
    ),
  )

// mcids: every MCID the structure tree references, on any page.
export const checkOcrText = (
  pages: readonly Page[],
  mcids: ReadonlySet<number>,
): Result => {
  const found = pages.flatMap(page => {
    const image = paintsImage(page)
    return page.streams.flatMap(({ owner, data }) =>
      findInvisibleText(data, owner).map(hit => {
        const mcid = [...hit.mcStack]
          .reverse()
          .find(mc => !mc.isArtifact && mc.mcid !== undefined)?.mcid
        return {
          page: page.number,
          image,
          ...hit,
          mcid,
          tagged: mcid !== undefined && mcids.has(mcid),
        }
      }),
    )
  })
  if (found.length === 0)
    return {
      outcome: 'inapplicable',
      evidence: ['no text with rendering mode 3 (Tr=3) found'],
    }
  const show = (
    items: typeof found,
    text: (item: (typeof found)[number]) => string,
  ) =>
    items
      .slice(0, 20)
      .map(
        item =>
          `page ${item.page}: obj:${item.owner} at byte ${item.at}: ${text(item)}`,
      )
  const untaggedImage = found.filter(item => item.image && !item.tagged)
  if (untaggedImage.length > 0)
    return {
      outcome: 'fail',
      evidence: show(
        untaggedImage,
        () => 'invisible text outside tagged marked content',
      ),
    }
  const untaggedNoImage = found.filter(item => !item.image && !item.tagged)
  if (untaggedNoImage.length > 0)
    return {
      outcome: 'cantTell',
      evidence: show(
        untaggedNoImage,
        () => 'invisible text on page without image',
      ),
    }
  return {
    outcome: 'pass',
    evidence: show(
      found,
      item =>
        `invisible text inside tagged marked content with MCID ${item.mcid ?? 'N/A'}`,
    ),
  }
}
