import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { allCaseSpecs } from './cases/index.mjs'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const opaqueId = id => 'pf-' + sha256('pdf-tests-fonts/v1/' + id).slice(0, 16)

export function generate(outDir) {
  mkdirSync(outDir, { recursive: true })
  const entries = []

  for (const spec of allCaseSpecs()) {
    if (spec.pairId) {
      for (const fail of [false, true]) {
        const built = spec.build(fail)
        const id = `${spec.pairId}-${fail ? 'fail' : 'pass'}`
        const file = `${id}.pdf`
        writeFileSync(join(outDir, file), built.bytes)
        entries.push({
          id,
          file,
          predictionId: opaqueId(id),
          condition: spec.condition,
          expected: fail ? 'fail' : 'pass',
          control: false,
          pairId: spec.pairId,
          mechanism: spec.mechanism,
          where: built.where,
          why: fail ? spec.whyFail : spec.whyPass,
          readerImpact: fail ? spec.readerImpactFail : spec.readerImpactPass,
          samePixels: built.samePixels ?? false,
          alsoTriggers: fail ? (spec.alsoTriggers ?? []) : [],
          ambiguous: Boolean(spec.ambiguous),
          ambiguityReason: spec.ambiguityReason ?? null,
          repair: spec.repair,
          sha256: sha256(built.bytes),
        })
      }
    } else {
      const built = spec.build()
      const id = spec.id
      const file = `${id}.pdf`
      writeFileSync(join(outDir, file), built.bytes)
      entries.push({
        id,
        file,
        predictionId: opaqueId(id),
        condition: spec.condition,
        expected: spec.expected,
        control: Boolean(spec.control),
        pairId: null,
        mechanism: spec.mechanism,
        where: built.where,
        why: spec.why,
        readerImpact: spec.readerImpact,
        samePixels: false,
        alsoTriggers: spec.alsoTriggers ?? [],
        ambiguous: Boolean(spec.ambiguous),
        ambiguityReason: spec.ambiguityReason ?? null,
        repair: spec.repair,
        sha256: sha256(built.bytes),
      })
    }
  }

  const key = {
    schemaVersion: 1,
    protocol: 'Matterhorn Protocol 1.1',
    scope: 'Condition-level expected outcomes for font and character-mapping tests; no conformance claims.',
    files: entries,
  }
  writeFileSync(join(outDir, 'key.json'), JSON.stringify(key, null, 2) + '\n')
  return key
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const key = generate(resolve(process.argv[2]))
    console.log(`Wrote ${key.files.length} PDFs and key.json.`)
  }
}
