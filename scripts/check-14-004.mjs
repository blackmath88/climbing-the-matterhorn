// Run the 14-004 heading-numerals check on local PDFs: npm run --silent check:14-004 -- <file.pdf>...
// Reads the structure tree and role map with `qpdf --json=2`; prints one JSON line per file.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkHeadingNumerals } from '../src/headingNumerals.ts'

const options = {
  encoding: 'utf8',
  env: { ...process.env, LC_ALL: 'C' },
  maxBuffer: 1 << 28,
  timeout: 60000,
}
// qpdf's JSON for a file. Exit code 3 means qpdf succeeded with warnings (a damaged but readable
// file), which upstream accepts too; any other non-zero code is an error.
export const qpdfJson = (file, args) => {
  const result = spawnSync('qpdf', [...args, '--', resolve(file)], options)
  if (result.status !== 0 && result.status !== 3)
    throw new Error(`qpdf failed on ${file}: ${result.stderr || result.error}`)
  return JSON.parse(result.stdout)
}
export const qpdfVersion = () =>
  execFileSync('qpdf', ['--version'], options).split('\n')[0]

// Standard structure types of ISO 32000-1 14.8.4: a role chain stops at the first one.
const STANDARD_TYPES = new Set(
  'Document Part Art Sect Div BlockQuote Caption TOC TOCI Index NonStruct Private P H H1 H2 H3 H4 H5 H6 L LI Lbl LBody Table TR TH TD THead TBody TFoot Span Quote Note Reference BibEntry Code Link Annot Ruby RB RT RP Warichu WT WP Figure Formula Form'.split(
    ' ',
  ),
)
// Elements deeper than this are not read; a real tree is far shallower.
const MAX_DEPTH = 256

const name = value =>
  typeof value === 'string' && value.startsWith('/')
    ? value.slice(1)
    : undefined
const isRef = value =>
  typeof value === 'string' && / 0 R$|^\d+ \d+ R$/.test(value)

export const readElements = file => {
  const json = qpdfJson(file, ['--json=2'])
  const objects = json.qpdf[1]
  const get = value => (isRef(value) ? objects[`obj:${value}`]?.value : value)
  const catalog = get(objects.trailer.value['/Root'])
  const root = get(catalog?.['/StructTreeRoot'])
  if (!root) return undefined
  const roleMap = new Map(
    Object.entries(get(root['/RoleMap']) ?? {}).flatMap(([k, v]) =>
      name(v) ? [[k.slice(1), name(v)]] : [],
    ),
  )
  const chainOf = type => {
    const chain = []
    const seen = new Set([type])
    for (let current = type; !STANDARD_TYPES.has(current);) {
      const next = roleMap.get(current)
      if (!next || seen.has(next)) break
      chain.push(next)
      seen.add(next)
      current = next
    }
    return chain
  }
  const pages = new Map(json.pages.map(p => [p.object, p.pageposfrom1]))
  const elements = []
  const visited = new Set()
  const walk = (node, path, page, depth) => {
    if (depth > MAX_DEPTH) return
    const resolved = get(node) // an indirect /K array is read through; a single ref stays a kid
    const kids = Array.isArray(resolved) ? resolved : [].concat(node ?? [])
    kids.forEach((kid, index) => {
      if (isRef(kid)) {
        if (visited.has(kid)) return
        visited.add(kid)
      }
      const dict = get(kid)
      if (
        !dict ||
        typeof dict !== 'object' ||
        Array.isArray(dict) ||
        !name(dict['/S'])
      )
        return
      const type = name(dict['/S'])
      const pg = dict['/Pg'] ?? page
      const here = `${path}/K[${index}]`
      elements.push({
        type,
        roleChain: chainOf(type),
        page: pages.get(pg),
        pointer: `/${type}${isRef(kid) ? ` ${kid}` : ''} at ${here}`,
      })
      walk(dict['/K'], here, pg, depth + 1)
    })
  }
  walk(root['/K'], 'StructTreeRoot', undefined, 0)
  return elements
}

export const run = file => ({
  file,
  sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
  check: 'climbing:14-004:heading-numerals',
  ...checkHeadingNumerals(readElements(file)),
})

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  const files = process.argv.slice(2)
  if (files.length === 0)
    throw new Error('Usage: npm run --silent check:14-004 -- <file.pdf>...')
  const tool = qpdfVersion()
  for (const file of files) console.log(JSON.stringify({ ...run(file), tool }))
}
