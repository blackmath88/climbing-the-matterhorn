// Generator for the objects corpus. Usage: node pdf-tests-objects/generate.mjs OUTDIR
// Deterministic: two runs produce byte-identical files, keys and hashes. No network, Node >= 20.
import {mkdirSync, writeFileSync, readFileSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join, resolve, basename} from 'node:path'
import {pathToFileURL} from 'node:url'
import {make as annotations} from './cases/annotations.mjs'
import {make as mediaObjects} from './cases/media-objects.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = (output, value) => writeFileSync(output, JSON.stringify(value, null, 2) + '\n')

export function collectCases() {
  const files = [...annotations(), ...mediaObjects()]
  const seen = new Set()
  for (const f of files) {
    if (seen.has(f.fileId)) throw Error('Duplicate fileId: ' + f.fileId)
    seen.add(f.fileId)
    for (const k of ['condition', 'expected', 'mechanism', 'why', 'readerImpact', 'repair']) {
      if (!f[k]) throw Error(f.fileId + ' misses ' + k)
    }
    if (!['pass', 'fail', 'inapplicable'].includes(f.expected)) throw Error(f.fileId + ' bad expected')
  }
  return files
}

export function predictionIdOf(fileId) {
  return 'po-' + sha('pdf-tests-objects/v1/p/' + fileId).slice(0, 16)
}

function loadRasterManifest() {
  const p = new URL('./raster-verified.json', import.meta.url)
  if (!existsSync(p)) return {}
  const data = JSON.parse(readFileSync(p, 'utf8'))
  return data.pairs ?? {}
}

export function build(outdir) {
  mkdirSync(outdir, {recursive: true})
  const cases = collectCases()
  const built = new Map() // fileId -> {case, bytes, loc, sha}
  for (const c of cases) {
    const {bytes, loc} = c.build()
    const hex = sha(bytes)
    writeFileSync(join(outdir, c.fileId + '.pdf'), bytes)
    built.set(c.fileId, {c, bytes, loc, sha: hex})
  }
  const raster = loadRasterManifest()
  const entries = []
  for (const c of cases) {
    const b = built.get(c.fileId)
    // Pair-mate loc for pairDelta documentation; the fail member declares the delta.
    let deltaNote = null
    if (c.pairId) {
      const mates = cases.filter(x => x.pairId === c.pairId)
      const failMate = mates.find(x => x.expected === 'fail') ?? c
      const passMate = mates.find(x => x !== failMate) ?? c
      if (built.get(failMate.fileId) && built.get(passMate.fileId) && failMate.pairDelta) {
        deltaNote = failMate.pairDelta(built.get(failMate.fileId).loc, built.get(passMate.fileId).loc)
      }
    }
    const entry = {
      id: c.fileId,
      file: c.fileId + '.pdf',
      predictionId: predictionIdOf(c.fileId),
      condition: c.condition,
      expected: c.expected,
      control: Boolean(c.control),
      pairId: c.pairId ?? null,
      mechanism: c.mechanism,
      where: c.where(b.loc),
      why: c.why,
      readerImpact: c.readerImpact,
      samePixels: raster[c.fileId] === b.sha,
      alsoTriggers: c.alsoTriggers ?? [],
      ambiguous: Boolean(c.ambiguous),
      ambiguityReason: c.ambiguityReason ?? null,
      repair: c.repair,
      sha256: b.sha,
      ...(c.cryptoP !== undefined ? {cryptoP: c.cryptoP} : {}),
      ...(c.standIn ? {standIn: c.standIn} : {}),
      ...(c.boundary ? {boundary: c.boundary} : {}),
      pairDeltaNote: deltaNote,
      language: c.lang ?? 'de-CH',
    }
    entries.push(entry)
  }
  json(join(outdir, 'key.json'), {
    schemaVersion: 1,
    corpus: 'pdf-tests-objects',
    protocol: 'Matterhorn Protocol 1.1 (PDF Association)',
    scope: 'Each entry states the expected outcome for ONE failure condition. It is not a claim about the whole file.',
    coordinates: 'One-based pages; object numbers refer to the classical xref table of each file.',
    files: entries,
  })
  return {cases, built, entries}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const {entries} = build(resolve(process.argv[2]))
    console.log('Wrote ' + entries.length + ' PDFs and key.json.')
  }
}
