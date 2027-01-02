// External QA: qpdf --check on every file; pdftoppm pixel-compare of every pair.
// Usage: node pdf-tests-objects/tests/external-qa.mjs OUTDIR [--write-manifest]
// Requires qpdf and pdftoppm on PATH. Writes/updates pdf-tests-objects/raster-verified.json,
// which generate.mjs reads to set the samePixels flag.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

const out = process.argv[2]
const writeManifest = process.argv.includes('--write-manifest')
if (!out) { console.error('usage: external-qa.mjs OUTDIR [--write-manifest]'); process.exit(2) }
const key = JSON.parse(readFileSync(join(out, 'key.json'), 'utf8'))

const tool = (name, flag = '--version') => { try { execFileSync(name, [flag], {stdio: 'pipe'}); return true } catch { return false } }
const hasQpdf = tool('qpdf'), hasPdftoppm = tool('pdftoppm', '-v')
console.log('tools:', {qpdf: hasQpdf, pdftoppm: hasPdftoppm})

const report = []
if (hasQpdf) {
  for (const e of key.files) {
    const f = join(out, e.file)
    let code = 0, detail = ''
    try {
      detail = execFileSync('qpdf', ['--check', '--password=', f], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']})
    } catch (err) {
      code = err.status ?? 1
      detail = String(err.stdout ?? '') + String(err.stderr ?? '')
    }
    const harmless = /No syntax or stream encoding errors found|errors that qpdf cannot detect/
    const warnings = detail.split('\n').filter(l => (/warning|error/i.test(l)) && !harmless.test(l))
    report.push({file: e.file, qpdf: code === 0 ? 'ok' : 'exit ' + code, warnings: warnings.slice(0, 3)})
  }
}

// raster comparison of pairs
const pixels = new Map()
if (hasPdftoppm) {
  const dir = mkdtempSync(join(tmpdir(), 'pfo-raster-'))
  for (const e of key.files) {
    try {
      execFileSync('pdftoppm', ['-r', '50', '-gray', join(out, e.file), join(dir, e.id)], {stdio: 'pipe'})
      const produced = readdirSync(dir).filter(n => n.startsWith(e.id + '-'))
      if (produced.length !== 1) throw Error('unexpected page count: ' + produced.length)
      // decrypt encrypted files first
    } catch (err) {
      if (e.cryptoP !== undefined) {
        const dec = join(dir, e.id + '-dec.pdf')
        execFileSync('qpdf', ['--decrypt', '--password=', join(out, e.file), dec], {stdio: 'pipe'})
        execFileSync('pdftoppm', ['-r', '50', '-gray', dec, join(dir, e.id)], {stdio: 'pipe'})
      } else throw err
    }
    const produced = readdirSync(dir).filter(n => n.startsWith(e.id + '-') && n.endsWith('.pgm'))
    const digest = createHash('sha256')
    for (const p of produced.sort()) digest.update(readFileSync(join(dir, p)))
    pixels.set(e.id, digest.digest('hex'))
    for (const p of produced) rmSync(join(dir, p))
  }
  rmSync(dir, {recursive: true, force: true})
}

const pairs = new Map()
for (const e of key.files) if (e.pairId) (pairs.get(e.pairId) ?? pairs.set(e.pairId, []).get(e.pairId)).push(e)
const manifest = {pairs: {}, generatedBy: 'external-qa.mjs with pdftoppm -r 50 -gray'}
for (const [pairId, members] of pairs) {
  const [a, b] = members
  if (!pixels.has(a.id) || !pixels.has(b.id)) continue
  const equal = pixels.get(a.id) === pixels.get(b.id)
  console.log('pair', pairId, a.id + ' ~ ' + b.id, equal ? 'IDENTICAL pixels' : 'pixels differ')
  if (equal && writeManifest) {
    manifest.pairs[a.id] = a.sha256
    manifest.pairs[b.id] = b.sha256
  }
}
if (writeManifest) {
  const target = new URL('../raster-verified.json', import.meta.url)
  writeFileSync(target, JSON.stringify(manifest, null, 2) + '\n')
  console.log('manifest written:', Object.keys(manifest.pairs).length / 2, 'pixel-identical pairs')
}

let bad = 0
for (const r of report) {
  const flag = r.qpdf === 'ok' ? '  ' : '!!'
  if (r.qpdf !== 'ok') bad++
  if (r.warnings.length || r.qpdf !== 'ok') console.log(flag, r.file, r.qpdf, r.warnings.join(' | '))
}
console.log('qpdf:', report.length - bad + '/' + report.length, 'clean')
process.exit(bad ? 1 : 0)
