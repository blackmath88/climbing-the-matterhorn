#!/usr/bin/env node
// score.mjs DIR [KEY.json] — runs check.mjs's logic over every PDF in DIR and
// scores the results against the answer key. Files in DIR that the key does
// not mention are treated as correct files (any finding on them is an alarm).
// Twin pairs are split into a tuning half and a holdout half with a fixed
// seed (0x5e0fca5t → see SPLIT_SEED below); the split is printed.

import { readdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { buildModel } from './docmodel.mjs'
import { runChecks } from './checks.mjs'

const SPLIT_SEED = 0x5eed01

const dir = process.argv[2]
const keyPath = process.argv[3] || new URL('../twins/key.json', import.meta.url).pathname
if (!dir) { console.error('usage: node score.mjs DIR [KEY.json]'); process.exit(64) }

const key = JSON.parse(readFileSync(keyPath, 'utf8'))
const keyed = new Map(key.files.map(f => [f.file, f]))
const pairIds = [...new Set(key.files.filter(f => !f.control && f.pairId).map(f => f.pairId))].sort()
// deterministic seeded half: hash(pairId + seed) parity
const halfOf = pairId => Number(createHash('sha256').update(String(SPLIT_SEED) + pairId).digest()[0]) % 2
const tuning = new Set(pairIds.filter(p => halfOf(p) === 0))
const holdout = new Set(pairIds.filter(p => halfOf(p) === 1))

const files = readdirSync(dir).filter(f => f.toLowerCase().endsWith('.pdf')).sort()
const perFile = []
for (const f of files) {
  const k = keyed.get(f) || null
  let res
  try {
    const model = buildModel(readFileSync(join(dir, f)))
    if (!model.pages.length) throw new Error('no pages')
    res = runChecks(model)
  } catch (e) {
    perFile.push({ file: f, key: k, findings: [], abstained: [], error: e.message })
    continue
  }
  perFile.push({ file: f, key: k, findings: res.findings, abstained: res.abstained })
}

// ---- scoring
const conds = [...new Set(key.files.map(f => f.condition))]
const mk = () => ({ find: 0, alarm: 0, miss: 0, misattributed: 0, abstain: 0, alarms: [], finds: [] })
const buckets = { tuning: {}, holdout: {}, controls: {}, unkeyed: {} }
for (const c of conds) for (const b of Object.values(buckets)) b[c] = mk()

for (const r of perFile) {
  const k = r.key
  let bucket, condition = null, expected = 'pass', control = false
  if (k) {
    condition = k.condition
    expected = k.expected
    control = !!k.control
    bucket = control ? buckets.controls : (tuning.has(k.pairId) ? buckets.tuning : k.pairId ? buckets.holdout : buckets.controls)
  } else bucket = buckets.unkeyed
  if (r.error) { if (expected === 'fail' && condition) bucket[condition].miss++; continue }
  const foundConds = new Set(r.findings.map(x => x.condition))
  if (expected === 'fail' && condition) {
    if (foundConds.has(condition)) { bucket[condition].find++; bucket[condition].finds.push(r.file) }
    else bucket[condition].miss++
    for (const fc of foundConds) if (fc !== condition && bucket[fc]) bucket[fc].misattributed++
  } else {
    for (const fc of foundConds) {
      if (bucket[fc]) { bucket[fc].alarm++; bucket[fc].alarms.push(r.file) }
    }
  }
  // abstentions counted for the keyed condition only (a check abstaining on an
  // unrelated file is not informative)
  if (condition && bucket[condition]) {
    const ab = r.abstained.filter(a => a.condition === condition)
    if (ab.length && !foundConds.has(condition)) bucket[condition].abstain++
  }
}

const fmt = (bucket, label) => {
  console.log(`\n## ${label}`)
  const rows = []
  for (const c of conds) {
    const s = bucket[c]
    if (!s) continue
    if (s.find + s.alarm + s.miss + s.abstain + s.misattributed === 0) continue
    rows.push({ condition: c, finds: s.find, misses: s.miss, alarms: s.alarm, abstained: s.abstain, misattributed: s.misattributed, alarmFiles: s.alarms.slice(0, 3), findFiles: s.finds.slice(0, 3) })
  }
  console.table ? null : null
  for (const r of rows) {
    const flag = r.alarms > 0 ? '  <-- ALARMS' : ''
    console.log(`${r.condition}  finds ${r.finds}/${r.finds + r.misses}  alarms ${r.alarms}  abstained ${r.abstained}  misattributed ${r.misattributed}${flag}`)
    if (r.alarmFiles.length) console.log(`    alarms on: ${r.alarmFiles.join(', ')}`)
    if (r.findFiles.length) console.log(`    found in: ${r.findFiles.join(', ')}`)
  }
  return rows
}

console.log(`scored ${files.length} PDFs from ${dir} against ${keyPath}`)
console.log(`tuning pairs: ${tuning.size}, holdout pairs: ${holdout.size} (seed ${SPLIT_SEED})`)
const t = fmt(buckets.tuning, 'Tuning half of the twin pairs')
const h = fmt(buckets.holdout, 'Holdout half of the twin pairs (never tuned on)')
fmt(buckets.controls, 'Controls (correct files, counted in both halves)')
fmt(buckets.unkeyed, 'Files not in the key (expected correct; alarms here count)')

const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0)
console.log(`\nSummary: tuning finds ${sum(t, 'finds')}/${sum(t, 'finds') + sum(t, 'misses')}, alarms ${sum(t, 'alarms')}` +
  ` | holdout finds ${sum(h, 'finds')}/${sum(h, 'finds') + sum(h, 'misses')}, alarms ${sum(h, 'alarms')}`)
const errs = perFile.filter(r => r.error)
if (errs.length) { console.log('\nUnreadable files:'); for (const e of errs) console.log(' ', e.file, '—', e.error) }
