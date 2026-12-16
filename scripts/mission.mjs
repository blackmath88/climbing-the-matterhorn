import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

export const repo = 'blackmath88/climbing-the-matterhorn'
export const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url), 'utf8'))
export const tasks = read('data/challenges.json')
export const catalogue = read('data/conditions.json')
export const digest = data => createHash('sha256').update(data).digest('hex')

function requireThat(ok, reason) {
  if (!ok) throw new Error(reason)
}
function fields(obj, keys) {
  requireThat(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).sort().join('|') === keys.split(' ').sort().join('|') &&
    Object.keys(obj).length === keys.split(' ').length, 'unexpected-fields')
}
function text(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 4096
}

export function observation(x) {
  fields(x, 'challenge sha256 check outcome evidence tool')
  const task = tasks.find(t => t.id === x.challenge)
  requireThat(task && task.sha256 === x.sha256 && task.check === x.check, 'unknown-mission-or-version')
  const signals = {pass:'Tagged: yes', finding:'Tagged: no', inconclusive:'Tagged field unavailable'}
  requireThat(Object.hasOwn(signals,x.outcome) && text(x.evidence) &&
    x.evidence.trim().replace(/\s+/g,' ') === signals[x.outcome], 'inconsistent-evidence')
  requireThat(text(x.tool) && /^pdfinfo version [0-9][0-9.]*$/.test(x.tool), 'unknown-tool')
  return task
}

export function receipt(r) {
  fields(r, 'condition path version reviewer cases')
  const c = catalogue.find(x => x.id === r.condition)
  requireThat(c && c.assessment !== 'none', 'unknown-or-exempt')
  requireThat(['automated','reviewer'].includes(r.path) && text(r.version) && text(r.reviewer),'missing-provenance')
  requireThat(Array.isArray(r.cases) && r.cases.length >= 2, 'missing-controls')
  for (const x of r.cases) {
    fields(x, 'fixture expected observed evidence')
    requireThat(text(x.fixture) && text(x.evidence) && ['pass','fail'].includes(x.expected) &&
      x.expected === x.observed, 'invalid-control')
  }
  requireThat(new Set(r.cases.map(x=>x.expected)).size === 2 &&
    new Set(r.cases.map(x=>x.fixture.trim())).size === r.cases.length, 'duplicate-or-unbalanced-controls')
  return c
}

export function merged() {
  return readdirSync(new URL('../reports/',import.meta.url)).filter(f=>f.endsWith('.json')).sort().map(f=>{
    requireThat(/^\d{2}-\d{3}\.json$/.test(f),'unexpected-file')
    const x=read('reports/'+f)
    receipt(x)
    requireThat(f === x.condition+'.json','condition-file-mismatch')
    return {condition:x.condition, path:x.path, controls:x.cases.length}
  })
}

export function assess(file, x, known, reproduce) {
  if (file.startsWith('reports/')) {
    const c=receipt(x)
    requireThat(file === 'reports/'+c.id+'.json','condition-file-mismatch')
    return {status:known.some(r=>r.condition===c.id)?'existing-condition':'needs-independent-review',
      condition:c.id, controls:x.cases.length}
  }
  const task=observation(x)
  requireThat(file==='issue' || file==='observations/'+task.id+'.json','mission-file-mismatch')
  const local = reproduce(task)
  if (!local || x.outcome==='inconclusive') return {status:'needs-replay',challenge:task.id}
  observation(local)
  requireThat(local.challenge===task.id && local.outcome===x.outcome, 'replay-disagreement')
  return {status:'reproduced',challenge:task.id,outcome:local.outcome,sha256:task.sha256,tool:local.tool}
}
