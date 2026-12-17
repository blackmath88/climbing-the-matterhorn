// API behaviour against a real server process on a private port and data directory.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { spawn, type ChildProcess } from 'node:child_process'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { opDigest, type ReviewCase } from '../domain/model.ts'
import { isApproved } from '../domain/decisions.ts'

const ROOT = join(import.meta.dirname, '..')
const DATA = join(ROOT, '.data/test-server')
const PORT = 8761
const BASE = `http://127.0.0.1:${PORT}`
let server: ChildProcess

async function stream(path: string, body?: Uint8Array | object): Promise<Array<Record<string, unknown>>> {
  const init = body instanceof Uint8Array ? { body: body as unknown as BodyInit } : body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}
  const r = await fetch(BASE + path, { method: 'POST', ...init })
  return (await r.text()).trim().split('\n').map(l => JSON.parse(l))
}
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
const latest = (c: ReviewCase) => c.versions.at(-1)!
const reviewed = (c: ReviewCase) => ({ versionSha: latest(c).sha256, approved: latest(c).suggestions.filter(isApproved).map(s => `${s.id}|${opDigest(s.op)}`).sort() })
const decide = async (c: ReviewCase, suggestionId: string, decision: unknown, digest = opDigest(latest(c).suggestions.find(s => s.id === suggestionId)!.op)) => {
  const r = await post(`/api/cases/${c.id}/decisions`, { versionSha: latest(c).sha256, suggestionId, decision, digest })
  return { status: r.status, body: await r.json() }
}

beforeAll(async () => {
  await rm(DATA, { recursive: true, force: true })
  server = spawn(process.execPath, [join(ROOT, 'server.ts')], { env: { ...process.env, PORT: String(PORT), PASSHOEHE_DATA: DATA, PASSHOEHE_AI_ENDPOINT: '' }, stdio: 'pipe' })
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${BASE}/api/health`)).ok) return } catch { /* starting */ } await new Promise(r => setTimeout(r, 100)) }
  throw new Error('server did not start')
})
afterAll(async () => { server?.kill(); await rm(DATA, { recursive: true, force: true }) })

describe('server', () => {
  let c: ReviewCase

  it('reports AI as off without configuration', async () => {
    const h = await (await fetch(`${BASE}/api/health`)).json()
    expect(h.ai.enabled).toBe(false)
  })

  it('streams real stages and creates a case', async () => {
    const events = await stream('/api/example')
    const stages = events.filter(e => e.type === 'stage')
    expect(stages.map(e => (e.stage as { id: string }).id)).toEqual(['read', 'metadata', 'structure', 'content', 'validator', 'recommendations'])
    c = events.find(e => e.type === 'case')!.case as ReviewCase
    expect(latest(c).suggestions.every(s => s.state._tag === 'Proposed')).toBe(true)
  })

  it('refuses a build when nothing is approved', async () => {
    const events = await stream(`/api/cases/${c.id}/build`, reviewed(c))
    expect(events.at(-1)).toMatchObject({ type: 'error' })
  })

  it('refuses an approval of a change the client did not see', async () => {
    const s = latest(c).suggestions.find(x => x.op._tag === 'SetAltText')!
    const shown = opDigest(s.op)
    c = (await decide(c, s.id, { _tag: 'Edit', op: { ...s.op, value: 'In einem anderen Fenster geändert' } })).body as ReviewCase
    const r = await decide(c, s.id, { _tag: 'Accept' }, shown)
    expect(r.status).toBe(409)
    const stillOpen = (await (await fetch(`${BASE}/api/cases/${c.id}`)).json()).case as ReviewCase
    expect(latest(stillOpen).suggestions.find(x => x.id === s.id)!.state._tag).toBe('Proposed')
  })

  it('refuses a build whose reviewed approvals differ from the stored ones', async () => {
    const s = latest(c).suggestions.find(x => x.op._tag === 'SetLanguage')!
    const before = reviewed(c)
    c = (await decide(c, s.id, { _tag: 'Accept' })).body as ReviewCase
    const events = await stream(`/api/cases/${c.id}/build`, before)
    expect(events.at(-1)).toMatchObject({ type: 'error' })
    c = (await decide(c, s.id, { _tag: 'Reopen' })).body as ReviewCase
  })

  it('refuses reads for a foreign Host header', async () => {
    const { request } = await import('node:http')
    const status = await new Promise<number>(ok => request({ host: '127.0.0.1', port: PORT, path: '/api/cases', headers: { host: `rebind.example:${PORT}` } }, r => { r.resume(); ok(r.statusCode ?? 0) }).end())
    expect(status).toBe(403)
  })

  it('rejects cross-origin writes', async () => {
    const s = latest(c).suggestions[0]!
    const r = await post(`/api/cases/${c.id}/decisions`, { versionSha: latest(c).sha256, suggestionId: s.id, decision: { _tag: 'Accept' } }, { origin: 'https://evil.example' })
    expect(r.status).toBe(403)
  })

  it('rejects an Accept smuggled with a different op', async () => {
    const s = latest(c).suggestions.find(x => x.op._tag === 'SetTitle' || x.op._tag === 'SetLanguage')!
    const r = await decide(c, s.id, { _tag: 'Accept', op: { _tag: 'SetLanguage', value: 'en' } })
    expect(r.status).toBe(200)
    const after = (r.body as ReviewCase).versions[0]!.suggestions.find(x => x.id === s.id)!
    expect(after.op).toEqual(s.op)
    c = (await decide(r.body as ReviewCase, s.id, { _tag: 'Reopen' })).body as ReviewCase
  })

  it('a question answer never approves a change', async () => {
    const s = latest(c).suggestions.find(x => x.op._tag === 'SetAltText')!
    let r = await post(`/api/cases/${c.id}/questions`, { versionSha: latest(c).sha256, findingId: s.findingId })
    c = await r.json()
    const q = c.questions.at(-1)!
    expect(latest(c).suggestions.find(x => x.id === s.id)!.state._tag).toBe('NeedsClarification')
    r = await post(`/api/cases/${c.id}/questions/${q.id}/answer`, { by: 'Redaktion', answer: { _tag: 'Correct', value: 'Balkendiagramm der Anfragen pro Monat' } })
    c = await r.json()
    const after = latest(c).suggestions.find(x => x.id === s.id)!
    expect(after.state._tag).toBe('Proposed')
    expect(after.op._tag === 'SetAltText' && after.op.value).toBe('Balkendiagramm der Anfragen pro Monat')
  })

  it('builds only the approved change and gates the copy download on verification', async () => {
    const s = latest(c).suggestions.find(x => x.op._tag === 'SetDisplayDocTitle')!
    c = (await decide(c, s.id, { _tag: 'Accept' })).body as ReviewCase
    const events = await stream(`/api/cases/${c.id}/build`, reviewed(c))
    const done = events.find(e => e.type === 'build')!
    const result = done.result as { applied: Array<{ op: { _tag: string } }>; state: { _tag: string } }
    expect(result.applied.map(a => a.op._tag)).toEqual(['SetDisplayDocTitle'])
    const build = String(done.build)
    const copy = await fetch(`${BASE}/api/cases/${c.id}/files/copy/${build}`)
    expect(copy.status).toBe(result.state._tag === 'VerifiedCopy' ? 200 : 409)
    const original = await fetch(`${BASE}/api/cases/${c.id}/files/original/${latest(c).sha256}`)
    const bytes = new Uint8Array(await original.arrayBuffer())
    expect(Buffer.from(bytes).equals(await readFile(join(ROOT, 'fixtures/pdf/00-beispiel-jahresbericht.pdf')))).toBe(true)
  })

  it('a new version inherits no decision and old versions are read-only', async () => {
    const oldSha = latest(c).sha256
    const oldSuggestion = latest(c).suggestions[0]!
    const events = await stream(`/api/cases/${c.id}/versions?name=neu.pdf`, await readFile(join(ROOT, 'fixtures/pdf/02-metadaten-fehlen.pdf')))
    c = events.find(e => e.type === 'case')!.case as ReviewCase
    expect(c.versions.length).toBe(2)
    expect(latest(c).suggestions.every(s => s.state._tag === 'Proposed')).toBe(true)
    const r = await post(`/api/cases/${c.id}/decisions`, { versionSha: oldSha, suggestionId: oldSuggestion.id, decision: { _tag: 'Accept' } })
    expect(r.status).toBe(409)
  })

  it('blocked uploads keep the original and offer no build', async () => {
    const events = await stream('/api/cases?name=geschuetzt.pdf', await readFile(join(ROOT, 'fixtures/pdf/09a-geschuetzt.pdf')))
    const b = events.find(e => e.type === 'case')!.case as ReviewCase
    expect(latest(b).state._tag).toBe('Blocked')
    const build = await stream(`/api/cases/${b.id}/build`, reviewed(b))
    expect(build.at(-1)).toMatchObject({ type: 'error' })
  })
})
