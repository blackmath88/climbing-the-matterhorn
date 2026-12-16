// Run the 08-002 OCR-text check on local PDFs: npm run --silent check:08-002 -- <file.pdf>...
// Reads objects and decoded streams with qpdf (--json-stream-data=inline --decode-level=generalized,
// as upstream); prints one JSON line per file.
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkOcrText, unescapeName } from '../src/ocrText.ts'
import { qpdfJson, qpdfVersion } from './check-14-004.mjs'

export { qpdfVersion }

const MAX_DEPTH = 256
const isRef = value => typeof value === 'string' && /^\d+ \d+ R$/.test(value)
const isDict = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const readDocument = file => {
  const json = qpdfJson(file, [
    '--json=2',
    '--json-key=qpdf',
    '--json-stream-data=inline',
    '--decode-level=generalized',
  ])
  const objects = json.qpdf[1]
  // A stream resolves to its dictionary, as upstream's graph does.
  const resolveValue = (value, depth = 0) => {
    if (!isRef(value) || depth > 32) return value
    const object = objects[`obj:${value}`]
    if (!object) return null
    return 'value' in object
      ? resolveValue(object.value, depth + 1)
      : object.stream.dict
  }
  const stream = value =>
    isRef(value) ? objects[`obj:${value}`]?.stream : undefined
  const filtered = dict => {
    const filter = dict['/Filter']
    return filter != null && !(Array.isArray(filter) && filter.length === 0)
  }
  // Decoded data, one character per byte; undefined when qpdf left a filter on it.
  const dataOf = value => {
    const s = stream(value)
    return s?.data === undefined || filtered(s.dict)
      ? undefined
      : Buffer.from(s.data, 'base64').toString('latin1')
  }
  const dictOf = value => {
    const v = resolveValue(value)
    return isDict(v) ? v : {}
  }
  const catalog = dictOf(objects.trailer?.value?.['/Root'])

  // Pages in document order with inherited resources.
  const pages = []
  const walkPages = (node, inherited, seen) => {
    if (!isRef(node) || seen.has(node)) return
    const dict = dictOf(node)
    const own = resolveValue(dict['/Resources'])
    const resources = isDict(own) ? own : inherited
    const kids = resolveValue(dict['/Kids'])
    if (Array.isArray(kids)) {
      const next = new Set(seen).add(node)
      for (const kid of kids) walkPages(kid, resources, next)
    } else pages.push({ ref: node, dict, resources })
  }
  walkPages(catalog['/Pages'], {}, new Set())

  // Content streams as upstream reads them: a single stream reference, else nothing. (Upstream's
  // array branch tests resolved items for references, which a resolved stream never is, so a
  // /Contents array is not read. Kept for parity; see the PR.)
  const contentRefs = page => {
    const contents = page.dict['/Contents']
    if (isRef(contents) && stream(contents)) return [contents]
    return []
  }
  const imageNames = page => {
    const xobjects = dictOf(page.resources['/XObject'])
    return new Set(
      Object.entries(xobjects).flatMap(([key, value]) => {
        const s = stream(value)
        const subtype = s ? resolveValue(s.dict['/Subtype']) : undefined
        const name = key.startsWith('n:/')
          ? unescapeName(key.slice(3))
          : key.slice(1)
        return subtype === '/Image' ? [name] : []
      }),
    )
  }

  // Every MCID the structure tree references: integer kids and /Type /MCR kids, any page.
  // Mirrors upstream readStructTree: root kids must be elements (/S); OBJR kids are skipped;
  // elements deeper than MAX_DEPTH are not read.
  const mcids = new Set()
  const root = dictOf(catalog['/StructTreeRoot'])
  const visited = new Set()
  const seeOnce = ref => {
    if (!isRef(ref)) return true
    if (visited.has(ref)) return false
    visited.add(ref)
    return true
  }
  const readElement = (dict, depth) => {
    const k = resolveValue(dict['/K'])
    const kids = Array.isArray(k) ? k : k == null ? [] : [dict['/K']]
    for (const kid of kids) {
      const value = resolveValue(kid)
      if (typeof value === 'number') mcids.add(value)
      else if (isDict(value)) {
        const type = resolveValue(value['/Type'])
        if (type === '/MCR') {
          const mcid = resolveValue(value['/MCID'])
          if (typeof mcid === 'number') mcids.add(mcid)
        } else if (
          type !== '/OBJR' &&
          value['/S'] !== undefined &&
          depth < MAX_DEPTH &&
          seeOnce(kid)
        )
          readElement(value, depth + 1)
      }
    }
  }
  const rootK = resolveValue(root['/K'])
  const rootKids = Array.isArray(rootK)
    ? rootK
    : isDict(rootK)
      ? [root['/K']]
      : []
  for (const kid of rootKids) {
    const value = resolveValue(kid)
    if (isDict(value) && value['/S'] !== undefined && seeOnce(kid))
      readElement(value, 0)
  }

  return {
    pages: pages.map((page, index) => ({
      number: index + 1,
      streams: contentRefs(page).flatMap(owner => {
        const data = dataOf(owner)
        return data === undefined ? [] : [{ owner, data }]
      }),
      imageNames: imageNames(page),
    })),
    mcids,
  }
}

export const run = file => {
  const { pages, mcids } = readDocument(file)
  return {
    file,
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
    check: 'climbing:08-002:ocr-text-tagged',
    ...checkOcrText(pages, mcids),
  }
}

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  const files = process.argv.slice(2)
  if (files.length === 0)
    throw new Error('Usage: npm run --silent check:08-002 -- <file.pdf>...')
  const tool = qpdfVersion()
  for (const file of files) console.log(JSON.stringify({ ...run(file), tool }))
}
