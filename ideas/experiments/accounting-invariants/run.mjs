// One-command runner for Experiment 1 (CARD-02: Accounting-Forensics Invariants)
import { runBlindExperiment, printScoreReport } from '../shared/blind-harness.mjs'
import { evaluatePdfPath, TARGET_CONDITIONS } from './detector.mjs'

const { report } = runBlindExperiment({
  name: 'Experiment 1 (CARD-02): Accounting-Forensics Cross-Field Invariant Auditor',
  targetConditions: TARGET_CONDITIONS,
  evaluatePdfPath,
})
printScoreReport(report)
