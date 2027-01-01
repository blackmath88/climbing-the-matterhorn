import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cases01Part1, cases01Part2 } from './cases-01.mjs'
import { cases02 } from './cases-02.mjs'
import { cases08 } from './cases-08.mjs'
import { cases09 } from './cases-09.mjs'
import { casesMediaJs } from './cases-media-js.mjs'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const opaqueId = id => 'pt-' + sha256('pdf-tests-tags/v1/' + id).slice(0, 16)

export function collectCases() {
  return [...cases01Part1(), ...cases01Part2(), ...cases02(), ...cases09(), ...cases08(), ...casesMediaJs()]
}

export function build(outDir) {
  mkdirSync(outDir, { recursive: true })
  const items = collectCases()
  const seen = new Set()
  const keyEntries = []

  for (const item of items) {
    if (seen.has(item.id)) throw Error('Duplicate case id: ' + item.id)
    seen.add(item.id)
    const file = `${item.id}.pdf`
    writeFileSync(join(outDir, file), item.bytes)
    keyEntries.push({
      id: item.id,
      file,
      predictionId: opaqueId(item.id),
      condition: item.condition,
      expected: item.expected,
      control: Boolean(item.control),
      pairId: item.pairId ?? null,
      mechanism: item.mechanism,
      where: item.where,
      why: item.why,
      readerImpact: item.readerImpact,
      samePixels: Boolean(item.samePixels),
      alsoTriggers: item.alsoTriggers ?? [],
      ambiguous: Boolean(item.ambiguous),
      ambiguityReason: item.ambiguityReason ?? null,
      repair: item.repair,
      sha256: sha256(item.bytes),
    })
  }

  const key = {
    schemaVersion: 1,
    protocol: 'Matterhorn Protocol 1.1',
    scope: 'Expected verdicts are per named condition, not document-level conformance claims.',
    files: keyEntries,
  }
  const keyText = JSON.stringify(key, null, 2) + '\n'
  writeFileSync(join(outDir, 'key.json'), keyText)
  writeFileSync(new URL('./key.json', import.meta.url), keyText)
  return keyEntries
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const entries = build(resolve(process.argv[2]))
    console.log(`Wrote ${entries.length} PDFs and key.json to ${resolve(process.argv[2])}.`)
  }
}
