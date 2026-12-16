// Build public 14-004 controls from one pinned veraPDF-corpus file (CC BY 4.0):
//   npm run --silent fixtures:14-004 -- <output-dir>
// Downloads the source, verifies its SHA-256, and writes three structure-only variants with qpdf.
// PDFs stay outside Git (see AGENTS.md); the receipt cites them by hash.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SOURCE = {
  url: 'https://raw.githubusercontent.com/veraPDF/veraPDF-corpus/bb75f4f0073d9350dfd058c0162a367e6fadf25e/PDF_UA-1/7.4%20Headings/7.4.2%20Numbered%20headings/7.4.2-t01-pass-a.pdf',
  sha256: '9a1aac50a3e4a7add225665db9fcafbdc74dc5d8ec70884ce214fabdde306f10',
  name: 'verapdf-7.4.2-t01-pass-a.pdf',
}

// Each variant renames one /H1–/H6 element and, when mapTo is set, adds one role-map entry; content streams are untouched.
export const VARIANTS = [
  {
    name: 'roman-to-H.pdf',
    expected: 'fail',
    level: 2,
    rename: 'HII',
    mapTo: 'H',
    why: '/H2 renamed /HII, role-mapped to the unnumbered /H',
  },
  {
    name: 'roman-to-H2.pdf',
    expected: 'pass',
    level: 2,
    rename: 'HII',
    mapTo: 'H2',
    why: '/H2 renamed /HII, role-mapped to /H2 (allowed)',
  },
  {
    name: 'heading-roman-to-P.pdf',
    expected: 'fail',
    level: 1,
    rename: 'Heading_I',
    mapTo: 'P',
    why: '/H1 renamed /Heading_I, role-mapped to /P',
  },
]

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const qpdf = args =>
  execFileSync('qpdf', args, { encoding: 'utf8', maxBuffer: 1 << 28 })

// mapTo undefined: rename only, no role-map entry.
export const variant = (source, out, { level, rename, mapTo }) => {
  const objects = JSON.parse(qpdf(['--json=2', '--json-key=qpdf', source]))
    .qpdf[1]
  const get = ref => objects[`obj:${ref}`]?.value
  const catalog = get(objects.trailer.value['/Root'])
  const rootRef = catalog['/StructTreeRoot']
  const root = get(rootRef)
  if (typeof root['/RoleMap'] === 'string')
    throw new Error('indirect /RoleMap not supported')
  const roleMap = root['/RoleMap'] ?? {}
  const [ref, element] =
    Object.entries(objects).find(
      ([, o]) => o.value?.['/S'] === `/H${level}` && !(`/H${level}` in roleMap),
    ) ?? []
  if (!ref) throw new Error(`no unmapped /H${level} element`)
  const update = {
    qpdf: [
      { jsonversion: 2 },
      {
        [ref]: { value: { ...element.value, '/S': `/${rename}` } },
        ...(mapTo === undefined
          ? {}
          : {
              [`obj:${rootRef}`]: {
                value: {
                  ...root,
                  '/RoleMap': { ...roleMap, [`/${rename}`]: `/${mapTo}` },
                },
              },
            }),
      },
    ],
  }
  const patch = `${out}.update.json`
  writeFileSync(patch, JSON.stringify(update))
  try {
    qpdf(['--deterministic-id', source, out, `--update-from-json=${patch}`])
  } finally {
    rmSync(patch)
  }
}

// Download and verify the source, then write each variant; one JSON line per file on stdout.
// withSource: also list the unchanged source as a pass control.
export const build = async (dir, variants, withSource) => {
  mkdirSync(dir, { recursive: true })
  const bytes = Buffer.from(await (await fetch(SOURCE.url)).arrayBuffer())
  if (sha(bytes) !== SOURCE.sha256)
    throw new Error('Source bytes changed. Review the new version first.')
  const source = join(dir, SOURCE.name)
  writeFileSync(source, bytes)
  if (withSource)
    console.log(
      JSON.stringify({
        file: source,
        expected: 'pass',
        why: 'unchanged veraPDF source',
        sha256: SOURCE.sha256,
      }),
    )
  for (const v of variants) {
    const out = join(dir, v.name)
    variant(source, out, v)
    console.log(JSON.stringify({ file: out, expected: v.expected, why: v.why }))
  }
}

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  await build(resolve(process.argv[2] ?? 'fixtures-14-004'), VARIANTS, true)
}
