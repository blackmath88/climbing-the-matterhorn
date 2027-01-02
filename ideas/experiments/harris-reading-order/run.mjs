// One-command runner for Experiment 2 (CARD-01: Harris-Matrix Partial-Order Verifier)
import { runBlindExperiment, printScoreReport } from '../shared/blind-harness.mjs'
import { evaluatePdfPath, TARGET_CONDITIONS } from './detector.mjs'

const { report } = runBlindExperiment({
  name: 'Experiment 2 (CARD-01): Harris-Matrix Partial-Order Reading-Order Verifier',
  targetConditions: TARGET_CONDITIONS,
  evaluatePdfPath,
})
printScoreReport(report)
