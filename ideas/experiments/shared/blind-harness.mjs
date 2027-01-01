// Blind evaluation harness with fixed-seed stratified 50/50 split (tuning vs untouched)
// and per-file isolated opaque directories so no experiment can see keys, filenames, or siblings.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
export const REPO_ROOT = resolve(__dirname, '../../..')
export const DEFAULT_SEED = 20270101

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rng) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function ensureCorpus(corpusDir = '/tmp/twins_out') {
  if (!existsSync(join(corpusDir, 'key.json'))) {
    execFileSync(process.execPath, [join(REPO_ROOT, 'twins/generate.mjs'), corpusDir], {
      cwd: REPO_ROOT,
      stdio: 'pipe',
    })
  }
  const key = JSON.parse(readFileSync(join(corpusDir, 'key.json'), 'utf8'))
  return { corpusDir, key }
}

export function buildSplit(key, seed = DEFAULT_SEED) {
  const rng = mulberry32(seed)
  const filesByPair = new Map()
  const controls = []
  for (const f of key.files) {
    if (f.control) {
      controls.push(f)
    } else {
      if (!filesByPair.has(f.pairId)) filesByPair.set(f.pairId, [])
      filesByPair.get(f.pairId).push(f)
    }
  }

  // Group pairIds by condition so every condition appears in both tuning and untouched halves
  const pairsByCond = new Map()
  for (const [pairId, pairFiles] of filesByPair.entries()) {
    const cond = pairFiles[0].condition
    if (!pairsByCond.has(cond)) pairsByCond.set(cond, [])
    pairsByCond.get(cond).push(pairId)
  }

  const tuningPairs = new Set()
  const untouchedPairs = new Set()
  const sortedConds = [...pairsByCond.keys()].sort()
  let oddToggle = 0
  for (const cond of sortedConds) {
    const pids = shuffle(pairsByCond.get(cond).sort(), rng)
    let nTune = Math.floor(pids.length / 2)
    if (pids.length % 2 === 1) {
      // Alternate giving the extra pair to tuning vs untouched to keep halves balanced
      nTune += (oddToggle++ % 2 === 0 ? 1 : 0)
    }
    pids.slice(0, nTune).forEach(p => tuningPairs.add(p))
    pids.slice(nTune).forEach(p => untouchedPairs.add(p))
  }

  const shuffledControls = shuffle(controls.sort((a, b) => a.id.localeCompare(b.id)), rng)
  const tuningControls = new Set(shuffledControls.slice(0, 5).map(c => c.id))

  const splitOf = f => {
    if (f.control) return tuningControls.has(f.id) ? 'tuning' : 'untouched'
    return tuningPairs.has(f.pairId) ? 'tuning' : 'untouched'
  }

  // Assign opaque shuffled IDs across all 141 files
  const shuffledFiles = shuffle([...key.files], rng)
  const entries = shuffledFiles.map((f, idx) => ({
    opaqueId: `doc-${String(idx + 1).padStart(3, '0')}`,
    split: splitOf(f),
    record: f,
  }))

  return { seed, entries, tuningPairs, untouchedPairs }
}

export function createIsolatedBlindDir(corpusDir, entries) {
  const root = mkdtempSync(join(tmpdir(), 'matterhorn-blind-'))
  const opaquePaths = new Map()
  for (const e of entries) {
    const docDir = join(root, e.opaqueId)
    mkdirSync(docDir, { recursive: true })
    const dest = join(docDir, 'input.pdf')
    cpSync(join(corpusDir, e.record.file), dest)
    opaquePaths.set(e.opaqueId, dest)
  }
  return {
    root,
    opaquePaths,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  }
}

export function scoreExperiment({ name, targetConditions, entries, predictionsByOpaqueId }) {
  const targetSet = new Set(targetConditions)

  const initBucket = () => ({
    targetBadTotal: 0,
    defectsFound: 0,
    defectsMissed: 0,
    defectsAbstained: 0,
    correctTotal: 0,
    falseAlarms: 0,
    correctAbstained: 0,
    goodTwinFalseAlarms: 0,
    controlFalseAlarms: 0,
    byCondition: {},
  })

  const splits = { tuning: initBucket(), untouched: initBucket() }

  for (const e of entries) {
    const s = splits[e.split]
    const pred = predictionsByOpaqueId.get(e.opaqueId) || { verdict: 'abstain', conditions: [] }
    const rec = e.record
    const cond = rec.condition
    const isTargetBad = rec.expected === 'fail' && targetSet.has(cond)
    const isCorrect = rec.expected === 'pass'

    if (isTargetBad) {
      s.targetBadTotal++
      if (!s.byCondition[cond]) {
        s.byCondition[cond] = { badTotal: 0, found: 0, missed: 0, badAbstain: 0, goodTotal: 0, fp: 0, goodAbstain: 0 }
      }
      const bc = s.byCondition[cond]
      bc.badTotal++
      if (pred.verdict === 'fail') {
        s.defectsFound++
        bc.found++
      } else if (pred.verdict === 'abstain') {
        s.defectsAbstained++
        bc.badAbstain++
      } else {
        s.defectsMissed++
        bc.missed++
      }
    }

    if (isCorrect) {
      s.correctTotal++
      if (targetSet.has(cond) && !rec.control) {
        if (!s.byCondition[cond]) {
          s.byCondition[cond] = { badTotal: 0, found: 0, missed: 0, badAbstain: 0, goodTotal: 0, fp: 0, goodAbstain: 0 }
        }
        s.byCondition[cond].goodTotal++
      }
      if (pred.verdict === 'fail') {
        s.falseAlarms++
        if (rec.control) s.controlFalseAlarms++
        else s.goodTwinFalseAlarms++
        if (targetSet.has(cond) && !rec.control) s.byCondition[cond].fp++
      } else if (pred.verdict === 'abstain') {
        s.correctAbstained++
        if (targetSet.has(cond) && !rec.control) s.byCondition[cond].goodAbstain++
      }
    }
  }

  return { name, targetConditions, splits }
}

export function printScoreReport(report) {
  console.log(`\n=== ${report.name} ===`)
  console.log(`Target conditions: ${report.targetConditions.join(', ')}`)
  for (const splitName of ['tuning', 'untouched']) {
    const s = report.splits[splitName]
    console.log(`\n[${splitName.toUpperCase()} HALF]`)
    console.log(
      `  Target defects found: ${s.defectsFound}/${s.targetBadTotal} ` +
      `(missed: ${s.defectsMissed}, abstained: ${s.defectsAbstained})`
    )
    console.log(
      `  False alarms on ALL correct files: ${s.falseAlarms}/${s.correctTotal} ` +
      `(good twins: ${s.goodTwinFalseAlarms}, controls: ${s.controlFalseAlarms}, correct abstentions: ${s.correctAbstained})`
    )
    console.log('  By target condition:')
    for (const cond of Object.keys(s.byCondition).sort()) {
      const bc = s.byCondition[cond]
      console.log(
        `    ${cond}: found ${bc.found}/${bc.badTotal}, missed ${bc.missed}, bad-abstain ${bc.badAbstain} | ` +
        `paired-good FP ${bc.fp}/${bc.goodTotal}, good-abstain ${bc.goodAbstain}`
      )
    }
  }
}

export function runBlindExperiment({ name, targetConditions, evaluatePdfPath, seed = DEFAULT_SEED }) {
  const { corpusDir, key } = ensureCorpus()
  const { entries } = buildSplit(key, seed)
  const blind = createIsolatedBlindDir(corpusDir, entries)
  const predictionsByOpaqueId = new Map()
  try {
    for (const e of entries) {
      const pdfPath = blind.opaquePaths.get(e.opaqueId)
      const pred = evaluatePdfPath(pdfPath)
      predictionsByOpaqueId.set(e.opaqueId, pred)
    }
  } finally {
    blind.cleanup()
  }
  const report = scoreExperiment({ name, targetConditions, entries, predictionsByOpaqueId })
  return { report, entries, predictionsByOpaqueId }
}
