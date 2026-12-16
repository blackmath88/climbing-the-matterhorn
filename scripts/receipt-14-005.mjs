// Rebuild reports/14-005.json from public inputs only:
//   REVIEWER=<github-login> npm run --silent receipt:14-005 -- <scratch-dir outside Git>
// Builds the controls (fixtures-14-005.mjs, from the 14-004 source file), runs the check (check-14-005.mjs) and writes the receipt
// from what the check observed. Stops if any observed outcome differs from the declared one.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { qpdfVersion, run } from './check-14-005.mjs'
import { SOURCE } from './fixtures-14-004.mjs'

const [dir] = process.argv.slice(2)
const reviewer = process.env.REVIEWER?.trim()
if (!dir || !reviewer)
  throw new Error(
    'Usage: REVIEWER=<login> npm run --silent receipt:14-005 -- <scratch-dir>',
  )
const built = execFileSync(
  'node',
  [
    fileURLToPath(new URL('fixtures-14-005.mjs', import.meta.url)),
    resolve(dir),
  ],
  { encoding: 'utf8' },
)
  .trim()
  .split('\n')
  .map(line => JSON.parse(line))
const source = `veraPDF-corpus bb75f4f0 ${decodeURIComponent(SOURCE.url.split('/bb75f4f0073d9350dfd058c0162a367e6fadf25e/')[1])} (CC BY 4.0)`
const cases = built.map(({ file, expected, why }) => {
  const result = run(file)
  if (result.outcome !== expected)
    throw new Error(
      `${basename(file)}: expected ${expected}, observed ${result.outcome}`,
    )
  const fixture =
    basename(file) === SOURCE.name
      ? source
      : `${why}; derived from ${SOURCE.name} by fixtures-14-005.mjs`
  return {
    fixture: `${fixture}, sha256 ${result.sha256}`,
    expected,
    observed: result.outcome,
    evidence: result.evidence.slice(0, 2).join('; '),
  }
})
const receipt = {
  condition: '14-005',
  path: 'automated',
  version: `climbing:14-005:seventh-level-heading (scripts/check-14-005.mjs), ${qpdfVersion()}`,
  reviewer,
  cases,
}
writeFileSync(
  new URL('../reports/14-005.json', import.meta.url),
  `${JSON.stringify(receipt, null, 2)}\n`,
)
console.log(`${cases.length} cases, all observed == expected`)
