// Build public 08-002 controls from one pinned veraPDF-corpus file (CC BY 4.0):
//   npm run --silent fixtures:08-002 -- <output-dir>
// The source shows one glyph with rendering mode 3 (invisible) inside marked content that its
// structure tree references, and paints no image. Two variants make it an OCR-like page:
// both add a 1x1 image XObject painted by the page; one also drops the structure tree's
// references to the invisible text's MCIDs. PDFs stay outside Git; the receipt cites hashes.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { run } from './check-08-002.mjs'
import { qpdfJson } from './check-14-004.mjs'

export const SOURCE = {
  url: 'https://raw.githubusercontent.com/veraPDF/veraPDF-corpus/bb75f4f0073d9350dfd058c0162a367e6fadf25e/PDF_UA-1/7.21%20Fonts/7.21.3%20Composite%20fonts/7.21.3.3%20CMaps/7.21.3.3-t01-pass-a.pdf',
  sha256: '934aad4663e50b28a7b244921cb68ba0df7b7a9953351b7d6cb45397768b1b4b',
  name: 'verapdf-7.21.3.3-t01-pass-a.pdf',
}

export const VARIANTS = [
  {
    name: 'image-tagged.pdf',
    expected: 'pass',
    untag: false,
    why: 'a 1x1 image XObject painted on the page; invisible text still tagged',
  },
  {
    name: 'image-untagged.pdf',
    expected: 'fail',
    untag: true,
    why: 'a 1x1 image XObject painted on the page; structure tree no longer references the invisible text',
  },
]

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const b64 = text => Buffer.from(text, 'latin1').toString('base64')

const variant = (source, out, { untag }) => {
  const objects = qpdfJson(source, [
    '--json=2',
    '--json-key=qpdf',
    '--json-stream-data=inline',
    '--decode-level=generalized',
  ]).qpdf[1]
  const get = ref => objects[`obj:${ref}`]
  const catalog = get(objects.trailer.value['/Root']).value
  const pageRef = get(catalog['/Pages']).value['/Kids'][0]
  const page = get(pageRef).value
  const contentsRef = page['/Contents']
  const contents = get(contentsRef)?.stream
  if (typeof contentsRef !== 'string' || !contents?.data)
    throw new Error('expected one decoded content stream on page 1')
  const max = Math.max(
    ...Object.keys(objects)
      .flatMap(key => /^obj:(\d+) /.exec(key)?.[1] ?? [])
      .map(Number),
  )
  const image = `${max + 1} 0 R`
  // Inline copies of the page's resources and XObject dictionaries (they may be indirect).
  const direct = value =>
    (typeof value === 'string' ? get(value)?.value : value) ?? {}
  const resources = direct(page['/Resources'])
  const xobjects = direct(resources['/XObject'])
  const update = {
    [`obj:${image}`]: {
      stream: {
        dict: {
          '/Type': '/XObject',
          '/Subtype': '/Image',
          '/Width': 1,
          '/Height': 1,
          '/ColorSpace': '/DeviceGray',
          '/BitsPerComponent': 8,
        },
        data: b64('\xff'),
      },
    },
    [`obj:${pageRef}`]: {
      value: {
        ...page,
        '/Resources': {
          ...resources,
          '/XObject': { ...xobjects, '/ImOCR': image },
        },
      },
    },
    [`obj:${contentsRef}`]: {
      stream: {
        dict: Object.fromEntries(
          Object.entries(contents.dict).filter(
            ([key]) => !['/Filter', '/DecodeParms', '/Length'].includes(key),
          ),
        ),
        data: b64(
          `q 1 0 0 1 0 0 cm /ImOCR Do Q\n${Buffer.from(contents.data, 'base64').toString('latin1')}`,
        ),
      },
    },
  }
  if (untag) {
    // The MCIDs of the invisible text, as the check reports them on the unchanged source.
    const mcids = new Set(
      run(source)
        .evidence.flatMap(e => /MCID (\d+)/.exec(e)?.[1] ?? [])
        .map(Number),
    )
    for (const [key, object] of Object.entries(objects)) {
      const value = object.value
      if (
        !value ||
        typeof value !== 'object' ||
        !('/S' in value) ||
        !('/K' in value)
      )
        continue
      const kids = [].concat(value['/K'])
      const kept = kids.filter(
        kid => !(typeof kid === 'number' && mcids.has(kid)),
      )
      if (kept.length === kids.length) continue
      const { '/K': _dropped, ...rest } = value
      update[key] = {
        value: kept.length === 0 ? rest : { ...rest, '/K': kept },
      }
    }
  }
  const patch = `${out}.update.json`
  writeFileSync(patch, JSON.stringify({ qpdf: [{ jsonversion: 2 }, update] }))
  try {
    // No recompression or object streams: the output must not depend on qpdf's zlib build.
    execFileSync('qpdf', [
      '--deterministic-id',
      '--compress-streams=n',
      '--object-streams=disable',
      source,
      out,
      `--update-from-json=${patch}`,
    ])
  } finally {
    rmSync(patch)
  }
}

export const build = async dir => {
  mkdirSync(dir, { recursive: true })
  const bytes = Buffer.from(await (await fetch(SOURCE.url)).arrayBuffer())
  if (sha(bytes) !== SOURCE.sha256)
    throw new Error('Source bytes changed. Review the new version first.')
  const source = join(dir, SOURCE.name)
  writeFileSync(source, bytes)
  console.log(
    JSON.stringify({
      file: source,
      expected: 'pass',
      why: 'unchanged veraPDF source',
    }),
  )
  for (const v of VARIANTS) {
    const out = join(dir, v.name)
    variant(source, out, v)
    console.log(JSON.stringify({ file: out, expected: v.expected, why: v.why }))
  }
}

if (fileURLToPath(import.meta.url) === realpathSync(process.argv[1] ?? '.')) {
  await build(resolve(process.argv[2] ?? 'fixtures-08-002'))
}
