#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { batch1Cases } from './cases-batch1.mjs'
import { batch2Cases } from './cases-batch2.mjs'
import { batch3Cases } from './cases-batch3.mjs'
import { batch4Cases } from './cases-batch4.mjs'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const predictionIdFor = id => 'p-' + sha256('pdf-tests-rest/v1/' + id).slice(0, 16)

export function allCases() {
  return [
    ...batch1Cases(),
    ...batch2Cases(),
    ...batch3Cases(),
    ...batch4Cases(),
  ]
}

export function build(outdir, { samePixelsMap = null } = {}) {
  mkdirSync(outdir, { recursive: true })
  const entries = []
  const seenIds = new Set()
  for (const c of allCases()) {
    if (seenIds.has(c.id)) throw new Error('Duplicate case id: ' + c.id)
    seenIds.add(c.id)
    const file = c.id + '.pdf'
    writeFileSync(join(outdir, file), c.bytes)
    const hash = sha256(c.bytes)
    const samePixels =
      samePixelsMap && c.pairId ? Boolean(samePixelsMap[c.pairId]) : Boolean(c.samePixels ?? false)
    entries.push({
      id: c.id,
      file,
      predictionId: predictionIdFor(c.id),
      condition: c.condition,
      expected: c.expected,
      control: Boolean(c.control),
      pairId: c.pairId ?? null,
      mechanism: c.mechanism,
      where: c.where,
      why: c.why,
      readerImpact: c.readerImpact,
      samePixels,
      alsoTriggers: c.alsoTriggers ?? [],
      ambiguous: Boolean(c.ambiguous),
      ambiguityReason: c.ambiguityReason ?? null,
      repair: c.repair ?? null,
      sha256: hash,
    })
  }
  const key = {
    schemaVersion: 1,
    protocol: 'Matterhorn Protocol 1.1',
    scope: 'Per-condition expected outcomes for pdf-tests-rest; no conformance claim is made.',
    files: entries,
  }
  writeFileSync(join(outdir, 'key.json'), JSON.stringify(key, null, 2) + '\n')
  return entries
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const outdir = resolve(process.argv[2])
    const entries = build(outdir)
    console.log(`Wrote ${entries.length} PDFs and key.json to ${outdir}`)
  }
}
