// Build public 14-005 controls from the same pinned veraPDF-corpus file as 14-004:
//   npm run --silent fixtures:14-005 -- <output-dir>
// The source has headings H1–H3 only (14-005 inapplicable), so every control is a variant that
// renames its /H3 to a seventh- or eighth-level type. Content streams are untouched.
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from './fixtures-14-004.mjs'

export const VARIANTS = [
  {
    name: 'h7.pdf',
    expected: 'pass',
    level: 3,
    rename: 'H7',
    why: '/H3 renamed /H7, no role mapping',
  },
  {
    name: 'h7-to-H6.pdf',
    expected: 'pass',
    level: 3,
    rename: 'H7',
    mapTo: 'H6',
    why: '/H3 renamed /H7, role-mapped to /H6 (allowed)',
  },
  {
    name: 'heading7-to-H6.pdf',
    expected: 'fail',
    level: 3,
    rename: 'Heading7',
    mapTo: 'H6',
    why: '/H3 renamed /Heading7, role-mapped to /H6',
  },
  {
    name: 'heading-viii-to-P.pdf',
    expected: 'fail',
    level: 3,
    rename: 'Heading_VIII',
    mapTo: 'P',
    why: '/H3 renamed /Heading_VIII, role-mapped to /P',
  },
]

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  await build(resolve(process.argv[2] ?? 'fixtures-14-005'), VARIANTS, false)
}
