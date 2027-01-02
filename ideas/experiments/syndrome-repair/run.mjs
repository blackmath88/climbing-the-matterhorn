// One-command runner for Experiment 3 (CARD-03: Syndrome-Decoded Pixel-Sealed Repairer)
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ensureCorpus,
  buildSplit,
  createIsolatedBlindDir,
  scoreExperiment,
  printScoreReport,
} from '../shared/blind-harness.mjs'
import { repairPdfPath, canonicalStructure, TARGET_CONDITIONS } from './repairer.mjs'

const { corpusDir, key } = ensureCorpus()
const { entries } = buildSplit(key)
const blind = createIsolatedBlindDir(corpusDir, entries)

const predictionsByOpaqueId = new Map()
try {
  for (const e of entries) {
    const pdfPath = blind.opaquePaths.get(e.opaqueId)
    const res = repairPdfPath(pdfPath)
    predictionsByOpaqueId.set(e.opaqueId, res)
  }
} finally {
  blind.cleanup()
}

const report = scoreExperiment({
  name: 'Experiment 3 (CARD-03): Syndrome-Decoded Pixel-Sealed Structural PDF Repairer',
  targetConditions: TARGET_CONDITIONS,
  entries,
  predictionsByOpaqueId,
})
printScoreReport(report)

// Post-hoc evaluator verification of repaired bad twins against paired good twins
const goodByPair = new Map()
for (const f of key.files) {
  if (!f.control && f.expected === 'pass') goodByPair.set(f.pairId, f)
}

const targetSet = new Set(TARGET_CONDITIONS)
console.log('\n=== REPAIR VERIFICATION (120 dpi Pixel Identity + qpdf Syntax + Good-Twin Structure Match) ===')
for (const splitName of ['tuning', 'untouched']) {
  let attempted = 0, pixelOk = 0, qpdfOk = 0, structMatch = 0
  const perCond = {}
  for (const e of entries) {
    if (e.split !== splitName) continue
    const rec = e.record
    if (rec.expected !== 'fail' || !targetSet.has(rec.condition)) continue
    const pred = predictionsByOpaqueId.get(e.opaqueId)
    if (!perCond[rec.condition]) perCond[rec.condition] = { total: 0, repaired: 0, pixelOk: 0, qpdfOk: 0, structMatch: 0 }
    perCond[rec.condition].total++
    if (pred.verdict === 'fail' && pred.repairedBuffer) {
      attempted++
      perCond[rec.condition].repaired++
      if (pred.pixelIdentical) { pixelOk++; perCond[rec.condition].pixelOk++ }
      if (pred.qpdfOk) { qpdfOk++; perCond[rec.condition].qpdfOk++ }
      const goodFile = goodByPair.get(rec.pairId)
      const goodCanon = JSON.stringify(canonicalStructure(readFileSync(join(corpusDir, goodFile.file))))
      const repCanon = JSON.stringify(canonicalStructure(pred.repairedBuffer))
      if (goodCanon === repCanon) {
        structMatch++
        perCond[rec.condition].structMatch++
      }
    }
  }
  console.log(`\n[${splitName.toUpperCase()} HALF REPAIRS]`)
  console.log(`  Repaired: ${attempted} | 120 dpi pixel-identical: ${pixelOk}/${attempted} | qpdf valid: ${qpdfOk}/${attempted} | Exact good-twin structure match: ${structMatch}/${attempted}`)
  for (const c of Object.keys(perCond).sort()) {
    const p = perCond[c]
    console.log(`    ${c}: repaired ${p.repaired}/${p.total}, pixel-identical ${p.pixelOk}/${p.repaired}, qpdf ${p.qpdfOk}/${p.repaired}, exact structure match ${p.structMatch}/${p.repaired}`)
  }
}
