// score.mjs DIR [KEY.json] — run check.mjs logic over every PDF in DIR and
// score the findings against the twin key (matched by file hash, never by
// name). Without a key it prints a per-file finding summary instead.
// Reports finds, alarms and abstentions per condition, overall and split by
// a fixed-seed half of the twin pairs (tuning half vs held-out half).
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { checkBytes } from './check.mjs'

const sha256 = (b) => createHash('sha256').update(b).digest('hex')
const HALF_SEED = 'checks/half/v1'

function isTuningHalf(pairId) {
  return sha256(HALF_SEED + pairId)[0] < '8' // hex digit < 8: first bit is 0
}

function listPdfs(dir) {
  return readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.pdf')).sort()
}

function loadKey(keyPath) {
  if (!keyPath) return null
  const key = JSON.parse(readFileSync(keyPath, 'utf8'))
  const byHash = new Map()
  for (const f of key.files) byHash.set(f.sha256, f)
  return { key, byHash }
}

function runDir(dir) {
  const results = []
  for (const file of listPdfs(dir)) {
    const bytes = readFileSync(join(dir, file))
    const res = checkBytes(bytes)
    results.push({ file, sha256: sha256(bytes), res })
  }
  return results
}

export function score(results, byHash) {
  const conds = new Map()
  const get = (c) => {
    let e = conds.get(c)
    if (!e) {
      e = { tuning: { finds: 0, misses: 0, alarms: 0, abstains: 0, missFiles: [], alarmFiles: [] }, held: { finds: 0, misses: 0, alarms: 0, abstains: 0, missFiles: [], alarmFiles: [] }, cross: [] }
      conds.set(c, e)
    }
    return e
  }
  const unmatched = []
  let matched = 0
  for (const r of results) {
    const kf = byHash.get(r.sha256)
    if (!kf) { unmatched.push(r); continue }
    matched++
    const half = isTuningHalf(kf.pairId) ? 'tuning' : 'held'
    const findings = r.res.findings ?? []
    const abstained = r.res.abstained ?? []
    const cond = kf.condition
    const c = get(cond)
    const bucket = c[half]
    if (kf.expected === 'fail') {
      const hit = findings.some((f) => f.condition === cond)
      if (hit) bucket.finds++
      else { bucket.misses++; bucket.missFiles.push(r.file) }
    } else {
      const alarm = findings.find((f) => f.condition === cond)
      if (alarm) { bucket.alarms++; bucket.alarmFiles.push(r.file) }
    }
    if (abstained.some((a) => a.condition === cond)) bucket.abstains++
    // cross-findings: planted condition differs or file is bad for another reason
    for (const f of findings) {
      if (f.condition === cond && kf.expected === 'fail') continue
      if (f.condition === cond && kf.expected === 'pass') continue // counted as alarm above
      const fc = get(f.condition)
      if (kf.expected === 'pass') {
        // any finding on any correct file is an alarm for that condition
        const bucket = fc[half]
        bucket.alarms++
        bucket.alarmFiles.push(r.file)
      } else {
        fc.cross.push({ file: r.file, condition: f.condition, expected: kf.expected, planted: cond, why: f.why })
      }
    }
  }
  return { matched, conds, unmatched }
}

const isMain = process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href
if (isMain) {
  if (process.argv.length < 3 || process.argv.length > 4) {
    console.error('Usage: node score.mjs DIR [KEY.json]')
    process.exit(2)
  }
  const dir = process.argv[2]
  const { key, byHash } = loadKey(process.argv[3]) ?? {}
  const results = runDir(dir)
  if (!key) {
    for (const r of results) {
      const conds = (r.res.findings ?? []).map((f) => f.condition + (f.error ? '!' : ''))
      console.log(r.file.padEnd(46), r.res.error ? 'ERROR: ' + r.res.error : conds.length ? conds.join(', ') : 'clean')
    }
    process.exit(0)
  }
  const { matched, conds, unmatched } = score(results, byHash)
  const rows = []
  for (const f of key.files) if (!rows.some((r) => r.condition === f.condition)) rows.push({ condition: f.condition, text: f.conditionText, pairs: new Set() })
  for (const f of key.files) rows.find((r) => r.condition === f.condition).pairs.add(f.pairId)
  let totalT = { f: 0, m: 0, a: 0, s: 0 }, totalH = { f: 0, m: 0, a: 0, s: 0 }
  console.log('condition | pairs | tuning find/miss/alarm/abstain | held find/miss/alarm/abstain')
  for (const row of rows) {
    const c = conds.get(row.condition) ?? { tuning: {}, held: {}, cross: [] }
    const t = c.tuning, h = c.held
    totalT.f += t.finds ?? 0; totalT.m += t.misses ?? 0; totalT.a += t.alarms ?? 0; totalT.s += t.abstains ?? 0
    totalH.f += h.finds ?? 0; totalH.m += h.misses ?? 0; totalH.a += h.alarms ?? 0; totalH.s += h.abstains ?? 0
    console.log(`${row.condition} (${[...row.pairs].length}) | ${t.finds ?? 0}/${t.misses ?? 0}/${t.alarms ?? 0}/${t.abstains ?? 0} | ${h.finds ?? 0}/${h.misses ?? 0}/${h.alarms ?? 0}/${h.abstains ?? 0}`)
    if (t.missFiles?.length) console.log('   tuning misses:', t.missFiles.join(', '))
    if (h.missFiles?.length) console.log('   held misses:', h.missFiles.join(', '))
    if (t.alarmFiles?.length || h.alarmFiles?.length) console.log('   ALARMS:', [...(t.alarmFiles ?? []), ...(h.alarmFiles ?? [])].join(', '))
  }
  console.log(`TOTAL bad files: tuning ${totalT.f}/${totalT.f + totalT.m} found, held ${totalH.f}/${totalH.f + totalH.m} found`)
  console.log(`ALARMS on correct files: tuning ${totalT.a}, held ${totalH.a}`)
  console.log(`matched ${matched} files, unmatched ${unmatched.length}`)
  if (unmatched.length && unmatched.some((u) => u.res.error)) {
    console.log('errors:')
    for (const u of unmatched) if (u.res.error) console.log(' ', u.file, u.res.error)
  }
  const cross = []
  for (const c of conds.values()) cross.push(...c.cross)
  if (cross.length) {
    console.log('cross-findings (other condition on a planted file):')
    for (const x of cross.slice(0, 30)) console.log(' ', x.file, '→', x.condition, '(file tests', x.planted + ')')
  }
}
