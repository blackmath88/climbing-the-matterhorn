// Run the 14-005 seventh-level heading check on local PDFs: npm run --silent check:14-005 -- <file.pdf>...
// Same structure-tree reader as 14-004 (qpdf --json=2); prints one JSON line per file.
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { checkSeventhLevel } from '../src/headingNumerals.ts'
import { qpdfVersion, readElements } from './check-14-004.mjs'

export { qpdfVersion }

export const run = file => ({
  file,
  sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
  check: 'climbing:14-005:seventh-level-heading',
  ...checkSeventhLevel(readElements(file)),
})

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  const files = process.argv.slice(2)
  if (files.length === 0)
    throw new Error('Usage: npm run --silent check:14-005 -- <file.pdf>...')
  const tool = qpdfVersion()
  for (const file of files) console.log(JSON.stringify({ ...run(file), tool }))
}
