import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { allCases } from './cases.mjs'
import { renderDocument } from './pdf-writer.mjs'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const opaqueId = id => 'p-' + sha256('pdf-tests-meaning/v1/' + id).slice(0, 16)

export function buildAll(outDir) {
  mkdirSync(outDir, { recursive: true })
  const entries = []

  for (const c of allCases()) {
    const isPair = !c.control && c.expected === undefined
    const variants = isPair
      ? [
          { fail: false, suffix: '-pass', expected: 'pass' },
          { fail: true, suffix: '-fail', expected: 'fail' },
        ]
      : [{ fail: c.expected === 'fail', suffix: '', expected: c.expected }]

    for (const v of variants) {
      const spec = c.build(v.fail)
      const res = renderDocument(spec)
      const id = c.id + v.suffix
      const file = id + '.pdf'
      writeFileSync(join(outDir, file), res.bytes)

      const where = typeof c.where === 'function' ? c.where(res, v.fail) : c.where
      const why = v.expected === 'fail'
        ? c.whyFail
        : v.expected === 'inapplicable'
          ? c.whyInapplicable
          : c.whyPass
      const readerImpact = v.expected === 'fail'
        ? c.readerImpactFail
        : v.expected === 'inapplicable'
          ? (c.readerImpactInapplicable ?? 'none directly')
          : c.readerImpactPass

      entries.push({
        id,
        file,
        predictionId: opaqueId(id),
        condition: c.condition,
        expected: v.expected,
        control: Boolean(c.control),
        pairId: isPair ? c.id : null,
        mechanism: c.mechanism,
        where,
        why,
        readerImpact,
        samePixels: isPair ? (c.samePixels ?? true) : false,
        alsoTriggers: v.expected === 'fail' ? (c.alsoTriggers ?? []) : [],
        ambiguous: Boolean(c.ambiguous),
        ambiguityReason: c.ambiguityReason ?? null,
        repair: c.repair,
        sha256: sha256(res.bytes),
      })
    }
  }

  const key = {
    schemaVersion: 1,
    protocol: 'Matterhorn Protocol 1.1',
    scope: 'Expected is condition-level only; no conformance claim is made for any file.',
    files: entries,
  }
  writeFileSync(join(outDir, 'key.json'), JSON.stringify(key, null, 2) + '\n')
  return entries
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const entries = buildAll(resolve(process.argv[2]))
    console.log('Wrote ' + entries.length + ' PDFs and key.json.')
  }
}
