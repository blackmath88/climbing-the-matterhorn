#!/usr/bin/env node
/**
 * score.mjs
 *
 * Verifies answers/ against answers.sha256, opens key.json and .blind-map.json,
 * and scores all 141 blind verdicts per Matterhorn condition (sure/unsure apart),
 * listing every false alarm on a correct file and reporting the 13 no-rule
 * conditions separately.
 */

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const OUT_DIR = resolve('/home/user/workspace/pdf-eyes')
const ANSWERS_DIR = join(OUT_DIR, 'answers')
const SHA_FILE = join(OUT_DIR, 'answers.sha256')
const MAP_FILE = join(OUT_DIR, '.blind-map.json')
const KEY_FILE = resolve('/home/user/workspace/raw-twins/key.json')

const NO_RULE_CONDITIONS = [
  '01-001',
  '01-002',
  '04-001',
  '06-004',
  '09-002',
  '09-003',
  '11-007',
  '13-002',
  '13-003',
  '13-006',
  '14-001',
  '17-001',
  '18-001',
]

function computeAnswersSha256() {
  const files = readdirSync(ANSWERS_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
  const h = createHash('sha256')
  for (const f of files) {
    h.update(f + '\n')
    h.update(readFileSync(join(ANSWERS_DIR, f)))
  }
  return { count: files.length, digest: h.digest('hex') }
}

function main() {
  const recordedLine = readFileSync(SHA_FILE, 'utf8').trim()
  const recordedHash = recordedLine.split(/\s+/)[0]
  const { count, digest } = computeAnswersSha256()
  if (digest !== recordedHash) {
    throw new Error(`SHA-256 mismatch! Recorded=${recordedHash}, Actual=${digest}`)
  }

  const blindMap = JSON.parse(readFileSync(MAP_FILE, 'utf8'))
  const key = JSON.parse(readFileSync(KEY_FILE, 'utf8'))
  const keyById = new Map(key.files.map(f => [f.id, f]))

  const byCondition = new Map()
  const alarms = []
  const misses = []
  const cantTells = []
  const details = []

  const totals = {
    files: 0,
    expectedFail: 0,
    expectedPass: 0,
    controls: 0,
    findsSure: 0,
    findsUnsure: 0,
    misses: 0,
    alarmsSure: 0,
    alarmsUnsure: 0,
    cantTellFail: 0,
    cantTellPass: 0,
    correctClean: 0,
  }

  for (const entry of blindMap.files) {
    const ans = JSON.parse(readFileSync(join(ANSWERS_DIR, entry.fileId + '.json'), 'utf8'))
    const k = keyById.get(entry.origId)
    if (!k) throw new Error(`Missing key entry for ${entry.origId}`)

    const cond = k.condition
    if (!byCondition.has(cond)) {
      byCondition.set(cond, {
        condition: cond,
        conditionText: k.conditionText,
        expectedFail: 0,
        expectedPass: 0,
        controls: 0,
        findsSure: 0,
        findsUnsure: 0,
        misses: 0,
        alarmsSure: 0,
        alarmsUnsure: 0,
        cantTellFail: 0,
        cantTellPass: 0,
        correctClean: 0,
      })
    }
    const c = byCondition.get(cond)

    totals.files++
    if (k.control) {
      totals.controls++
      c.controls++
    }

    let outcome = ''
    if (k.expected === 'fail') {
      totals.expectedFail++
      c.expectedFail++
      if (ans.verdict === 'wrong') {
        if (ans.confidence === 'unsure') {
          totals.findsUnsure++
          c.findsUnsure++
          outcome = 'find-unsure'
        } else {
          totals.findsSure++
          c.findsSure++
          outcome = 'find-sure'
        }
      } else if (ans.verdict === "can't tell") {
        totals.cantTellFail++
        c.cantTellFail++
        outcome = 'cant-tell-fail'
        cantTells.push({ fileId: entry.fileId, origId: entry.origId, condition: cond, expected: k.expected, ans })
      } else {
        totals.misses++
        c.misses++
        outcome = 'miss'
        misses.push({
          fileId: entry.fileId,
          origId: entry.origId,
          picId: entry.picId,
          condition: cond,
          conditionText: k.conditionText,
          decision: k.decision,
          screenReaderExperience: k.screenReaderExperience,
        })
      }
    } else {
      totals.expectedPass++
      c.expectedPass++
      if (ans.verdict === 'wrong') {
        if (ans.confidence === 'unsure') {
          totals.alarmsUnsure++
          c.alarmsUnsure++
          outcome = 'alarm-unsure'
        } else {
          totals.alarmsSure++
          c.alarmsSure++
          outcome = 'alarm-sure'
        }
        alarms.push({
          fileId: entry.fileId,
          origId: entry.origId,
          picId: entry.picId,
          condition: cond,
          conditionText: k.conditionText,
          control: Boolean(k.control),
          confidence: ans.confidence,
          blindCondition: ans.condition,
          place: ans.place,
          reason: ans.reason,
          screenReaderExperience: k.screenReaderExperience,
        })
      } else if (ans.verdict === "can't tell") {
        totals.cantTellPass++
        c.cantTellPass++
        outcome = 'cant-tell-pass'
        cantTells.push({ fileId: entry.fileId, origId: entry.origId, condition: cond, expected: k.expected, ans })
      } else {
        totals.correctClean++
        c.correctClean++
        outcome = 'correct-clean'
      }
    }

    details.push({
      fileId: entry.fileId,
      picId: entry.picId,
      origId: entry.origId,
      condition: cond,
      expected: k.expected,
      control: Boolean(k.control),
      verdict: ans.verdict,
      confidence: ans.confidence,
      blindCondition: ans.condition,
      place: ans.place,
      reason: ans.reason,
      outcome,
    })
  }

  const conditionsList = [...byCondition.values()].sort((a, b) => a.condition.localeCompare(b.condition))
  const noRuleSet = new Set(NO_RULE_CONDITIONS)
  const noRuleRows = conditionsList.filter(c => noRuleSet.has(c.condition))
  const noRuleTotals = noRuleRows.reduce(
    (acc, r) => {
      acc.expectedFail += r.expectedFail
      acc.expectedPass += r.expectedPass
      acc.controls += r.controls
      acc.findsSure += r.findsSure
      acc.findsUnsure += r.findsUnsure
      acc.misses += r.misses
      acc.alarmsSure += r.alarmsSure
      acc.alarmsUnsure += r.alarmsUnsure
      acc.cantTellFail += r.cantTellFail
      acc.cantTellPass += r.cantTellPass
      return acc
    },
    {
      expectedFail: 0,
      expectedPass: 0,
      controls: 0,
      findsSure: 0,
      findsUnsure: 0,
      misses: 0,
      alarmsSure: 0,
      alarmsUnsure: 0,
      cantTellFail: 0,
      cantTellPass: 0,
    }
  )

  const report = {
    sha256Verified: true,
    answersCount: count,
    answersSha256: digest,
    totals,
    noRuleConditions: NO_RULE_CONDITIONS,
    noRuleTotals,
    noRuleRows,
    byCondition: conditionsList,
    alarms,
    misses,
    cantTells,
    details,
  }

  writeFileSync(join(OUT_DIR, 'scores.json'), JSON.stringify(report, null, 2) + '\n', 'utf8')

  // Generate Markdown summary
  const md = []
  md.push('# PDF Eyes: Blind Scoring Report')
  md.push('')
  md.push(`- **SHA-256 verified:** \`${digest}\` (${count} files in \`answers/\`, matches \`answers.sha256\`)`)
  md.push(
    `- **Overall finds (on ${totals.expectedFail} failing files):** ${totals.findsSure + totals.findsUnsure}/${totals.expectedFail} (${totals.findsSure} sure, ${totals.findsUnsure} unsure), ${totals.misses} misses, ${totals.cantTellFail} can't tell`
  )
  md.push(
    `- **Overall alarms (on ${totals.expectedPass} passing files, incl. ${totals.controls} controls):** ${totals.alarmsSure + totals.alarmsUnsure}/${totals.expectedPass} (${totals.alarmsSure} sure, ${totals.alarmsUnsure} unsure), ${totals.cantTellPass} can't tell`
  )
  md.push('')
  md.push('## No-Rule Conditions (13 Conditions No Rule Finds Today)')
  md.push('')
  md.push(
    `Combined: **${noRuleTotals.findsSure + noRuleTotals.findsUnsure}/${noRuleTotals.expectedFail} finds** (${noRuleTotals.findsSure} sure, ${noRuleTotals.findsUnsure} unsure), **${noRuleTotals.misses} misses**, **${noRuleTotals.alarmsSure + noRuleTotals.alarmsUnsure}/${noRuleTotals.expectedPass} alarms** (${noRuleTotals.alarmsSure} sure, ${noRuleTotals.alarmsUnsure} unsure), **${noRuleTotals.cantTellFail + noRuleTotals.cantTellPass} can't tell**.`
  )
  md.push('')
  md.push('| Condition | Fail | Pass | Finds (sure) | Finds (unsure) | Misses | Alarms (sure) | Alarms (unsure) | Can\'t tell | Description |')
  md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
  for (const r of noRuleRows) {
    md.push(
      `| ${r.condition} | ${r.expectedFail} | ${r.expectedPass} | ${r.findsSure} | ${r.findsUnsure} | ${r.misses} | ${r.alarmsSure} | ${r.alarmsUnsure} | ${r.cantTellFail + r.cantTellPass} | ${r.conditionText} |`
    )
  }
  md.push('')
  md.push('## All Conditions')
  md.push('')
  md.push('| Condition | Fail | Pass (Ctrl) | Finds (sure) | Finds (unsure) | Misses | Alarms (sure) | Alarms (unsure) | Can\'t tell | Description |')
  md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
  for (const r of conditionsList) {
    md.push(
      `| ${r.condition} | ${r.expectedFail} | ${r.expectedPass} (${r.controls}) | ${r.findsSure} | ${r.findsUnsure} | ${r.misses} | ${r.alarmsSure} | ${r.alarmsUnsure} | ${r.cantTellFail + r.cantTellPass} | ${r.conditionText} |`
    )
  }
  md.push('')
  md.push('## Every Alarm on a Correct File')
  md.push('')
  if (alarms.length === 0) {
    md.push('None.')
  } else {
    for (const a of alarms) {
      md.push(
        `- **${a.fileId}** (\`${a.origId}\`, condition \`${a.condition}\`, ${a.control ? 'control' : 'pass'}, confidence: \`${a.confidence}\`): flagged \`${a.blindCondition}\` at ${a.place}. Reason given: "${a.reason}"`
      )
    }
  }
  md.push('')
  md.push('## Every Miss on a Failing File')
  md.push('')
  if (misses.length === 0) {
    md.push('None.')
  } else {
    for (const m of misses) {
      md.push(
        `- **${m.fileId}** (\`${m.origId}\`, condition \`${m.condition}\`): ${m.conditionText} — decision kind: \`${m.decision?.kind}\`. Experience: ${m.screenReaderExperience}`
      )
    }
  }
  md.push('')
  writeFileSync(join(OUT_DIR, 'scores.md'), md.join('\n'), 'utf8')

  console.log(md.join('\n'))
}

main()
