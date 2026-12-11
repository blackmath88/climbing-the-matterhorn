import { Effect } from 'effect'
import { execFileSync } from 'node:child_process'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
// Input is a local PDF. Fetching and source selection are separate from inspection.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const inspect = Effect.try(() => {
  const [id, file] = process.argv.slice(2)
  const tasks = JSON.parse(
    readFileSync(new URL('../data/challenges.json', import.meta.url), 'utf8'),
  )
  const task = tasks.find(t => t.id === id)
  if (!task || !file)
    throw new Error('Usage: npm run inspect -- <challenge-id> <local.pdf>')
  const bytes = readFileSync(file)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== task.sha256)
    throw new Error(
      'Source bytes changed. Review the new version before reporting.',
    )
  const options = {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C' },
    timeout: 15000,
  }
  const info = execFileSync('pdfinfo', [resolve(file)], options)
  const version = spawnSync('pdfinfo', ['-v'], options)
  if (version.status !== 0) throw new Error('Cannot determine pdfinfo version')
  const evidence = info.match(/^Tagged:\s*(yes|no)$/m)
  return {
    challenge: id,
    sha256,
    check: task.check,
    outcome: evidence
      ? evidence[1] === 'yes'
        ? 'pass'
        : 'finding'
      : 'inconclusive',
    evidence: evidence?.[0] ?? 'Tagged field unavailable',
    tool: version.stderr.split('\n')[0],
  }
})
console.log(JSON.stringify(await Effect.runPromise(inspect), null, 2))
