#!/usr/bin/env node
// check.mjs FILE.pdf — one file in, one JSON answer out.
// Prints {"findings":[{"condition","object","page","why"}],"abstained":[{"condition","why"}]}.
// Reads exactly one file; never its name, a key, metadata hints or neighbours.
// An unreadable file produces a clear error object, never a silent pass.

import { readFileSync } from 'node:fs'
import { buildModel } from './docmodel.mjs'
import { runChecks } from './checks.mjs'

const file = process.argv[2]
if (!file || process.argv.includes('-h') || process.argv.includes('--help')) {
  console.error('usage: node check.mjs FILE.pdf')
  process.exit(64)
}
let bytes
try { bytes = readFileSync(file) } catch (e) {
  console.log(JSON.stringify({ error: `cannot read ${file}: ${e.message}`, findings: [], abstained: [{ condition: 'reader', why: `cannot read ${file}: ${e.message}` }] }))
  process.exit(2)
}
let result
try {
  const model = buildModel(bytes)
  if (!model.pages.length) throw new Error('no pages found in document')
  result = runChecks(model)
} catch (e) {
  console.log(JSON.stringify({ error: `${file} could not be read as a PDF: ${e.message}`, findings: [], abstained: [{ condition: 'reader', why: `${file} could not be read as a PDF: ${e.message}` }] }))
  process.exit(2)
}
console.log(JSON.stringify(result))
