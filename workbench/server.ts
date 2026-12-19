// pdf-check local server. Loopback only, no telemetry, no external requests unless a model adapter is configured.
//   node workbench/server.ts        → http://127.0.0.1:8740
import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { chmod, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { decide, freshSuggestions, historyEntry, approvedOps, isApproved, type Decision } from './domain/decisions.ts'
import { ChangeOp, decodeCase, opDigest, type Question, type ReviewCase, type Version } from './domain/model.ts'
import { Schema } from 'effect'
import { analyse, type Analysis } from './engine/analyse.ts'
import { buildCopy } from './engine/build.ts'
import { MAX_BYTES } from './engine/inspect.ts'
import { reportHtml } from './engine/report.ts'
import { XML_FORBIDDEN } from './engine/xmp.ts'
import { aiStatus, suggestAltText } from './engine/model-adapter.ts'

const ROOT = import.meta.dirname
const DATA = process.env.PASSHOEHE_DATA ?? join(ROOT, '.data')
const UI = join(ROOT, 'dist')
const EXAMPLE = join(ROOT, 'fixtures/pdf/00-beispiel-jahresbericht.pdf')
const PORT = Number(process.env.PORT ?? 8740)
const HOST = '127.0.0.1'

// ---------- store ----------

const caseDir = (id: string) => join(DATA, 'cases', id)
const versionDir = (id: string, sha: string) => join(caseDir(id), 'versions', sha)
const buildDir = (id: string, build: string) => join(caseDir(id), 'builds', build)
const validId = (id: string) => /^[a-f0-9-]{36}$/.test(id)
const validSha = (s: string) => /^[a-f0-9]{64}$/.test(s)

async function loadCase(id: string): Promise<ReviewCase> {
  if (!validId(id)) throw new HttpError(404, 'Fall nicht gefunden')
  const file = join(caseDir(id), 'case.json')
  if (!existsSync(file)) throw new HttpError(404, 'Fall nicht gefunden')
  return decodeCase(JSON.parse(await readFile(file, 'utf8')))
}
const saveCase = (c: ReviewCase) => writeFile(join(caseDir(c.id), 'case.json'), JSON.stringify(c, null, 1))
const loadAnalysis = async (id: string, sha: string): Promise<Analysis> => JSON.parse(await readFile(join(versionDir(id, sha), 'analysis.json'), 'utf8'))

// One operation per case at a time.
const locks = new Map<string, Promise<unknown>>()
function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(id) ?? Promise.resolve()
  const next = prev.then(fn, fn)
  locks.set(id, next.catch(() => {}))
  return next
}

// PDF parsing, rendering and validation are heavy. One such job runs at a time across all cases.
let heavyChain: Promise<unknown> = Promise.resolve()
function heavy<T>(fn: () => Promise<T>): Promise<T> {
  const next = heavyChain.then(fn, fn)
  heavyChain = next.catch(() => {})
  return next
}

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

// ---------- http helpers ----------

const SECURITY = {
  'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin',
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
}
function json(res: ServerResponse, status: number, body: unknown) { res.writeHead(status, { ...SECURITY, 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)) }
function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((ok, fail) => {
    const parts: Buffer[] = []; let n = 0
    req.on('data', (c: Buffer) => { n += c.length; if (n > limit) { fail(new HttpError(413, 'Datei zu gross (höchstens 40 MB)')); req.destroy() } else parts.push(c) })
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', fail)
  })
}
const readJsonBody = async (req: IncomingMessage) => { try { return JSON.parse((await readBody(req, 256 * 1024)).toString('utf8')) as Record<string, unknown> } catch { throw new HttpError(400, 'Ungültige Anfrage') } }
function stream(res: ServerResponse) {
  res.writeHead(200, { ...SECURITY, 'content-type': 'application/x-ndjson; charset=utf-8' })
  return (event: unknown) => res.write(JSON.stringify(event) + '\n')
}
const cleanName = (s: string | null) => (s ?? 'dokument.pdf').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 120) || 'dokument.pdf'

// ---------- operations ----------

async function addVersion(c: ReviewCase | null, bytes: Buffer, fileName: string, emit: (e: unknown) => void): Promise<ReviewCase> {
  const sha = createHash('sha256').update(bytes).digest('hex')
  const id = c?.id ?? randomUUID()
  if (c?.versions.some(v => v.sha256 === sha)) throw new HttpError(409, 'Diese Fassung ist bereits im Fall enthalten')
  const dir = versionDir(id, sha)
  await mkdir(dir, { recursive: true })
  const original = join(dir, 'original.pdf')
  if (!existsSync(original)) { await writeFile(original, bytes); await chmod(original, 0o444) }
  const a = await analyse(original, fileName, stage => emit({ type: 'stage', stage }))
  await writeFile(join(dir, 'analysis.json'), JSON.stringify(a))
  const now = new Date().toISOString()
  const version: Version = { sha256: sha, fileName, bytes: bytes.length, addedAt: now, state: a.state, findings: a.findings, suggestions: freshSuggestions(a.suggestions) }
  const next: ReviewCase = c
    ? { ...c, versions: [...c.versions, version], history: [...c.history, { at: now, versionSha: sha, suggestionId: '', findingId: '', event: 'NewVersion', detail: `Neue Fassung ${fileName}. Frühere Entscheidungen werden nicht übernommen.` }] }
    : { schema: 'passhoehe/case/v1', id, title: fileName, versions: [version], questions: [], history: [], builds: [] }
  await mkdir(caseDir(id), { recursive: true })
  await saveCase(next)
  return next
}

function updateVersion(c: ReviewCase, sha: string, fn: (v: Version) => Version): ReviewCase {
  if (!c.versions.some(v => v.sha256 === sha)) throw new HttpError(404, 'Fassung nicht gefunden')
  return { ...c, versions: c.versions.map(v => (v.sha256 === sha ? fn(v) : v)) }
}

const DecisionInput = Schema.Union([
  Schema.TaggedStruct('Accept', {}),
  Schema.TaggedStruct('Reject', { reason: Schema.String }),
  Schema.TaggedStruct('Edit', { op: ChangeOp }),
  Schema.TaggedStruct('Reopen', {}),
])

async function applyDecision(id: string, body: Record<string, unknown>) {
  const c = await loadCase(id)
  const sha = String(body.versionSha), sid = String(body.suggestionId)
  const decision = Schema.decodeUnknownSync(DecisionInput)(body.decision) as Decision
  const version = c.versions.find(v => v.sha256 === sha)
  const s = version?.suggestions.find(x => x.id === sid)
  if (!version || !s) throw new HttpError(404, 'Vorschlag nicht gefunden')
  if (sha !== c.versions.at(-1)!.sha256) throw new HttpError(409, 'Entscheidungen sind nur für die neueste Fassung möglich')
  if (decision._tag === 'Edit' && 'value' in decision.op && XML_FORBIDDEN.test(String(decision.op.value))) throw new HttpError(400, 'Der Text enthält unzulässige Steuerzeichen')
  if (version.suggestions.filter(x => x.id === sid).length !== 1) throw new HttpError(409, 'Vorschlag nicht eindeutig')
  // An approval names exactly the change the person saw. A change edited meanwhile in another window is not approved.
  if (decision._tag === 'Accept' && body.digest !== opDigest(s.op)) throw new HttpError(409, 'Der Vorschlag wurde inzwischen geändert. Bitte neu laden und erneut prüfen.')
  const now = new Date().toISOString()
  const next = updateVersion(c, sha, v => ({ ...v, suggestions: v.suggestions.map(x => (x.id === sid ? decide(x, decision, now) : x)) }))
  const withHistory = { ...next, history: [...next.history, historyEntry(version, s, decision, now)] }
  await saveCase(withHistory)
  return withHistory
}

async function askAuthor(id: string, body: Record<string, unknown>) {
  const c = await loadCase(id)
  const sha = String(body.versionSha), findingId = String(body.findingId)
  const version = c.versions.find(v => v.sha256 === sha)
  const finding = version?.findings.find(f => f.id === findingId)
  if (!version || !finding) throw new HttpError(404, 'Befund nicht gefunden')
  const now = new Date().toISOString()
  const q: Question = {
    id: randomUUID(), versionSha: sha, findingId, askedAt: now,
    ...(finding.locator.page !== undefined ? { page: finding.locator.page } : {}),
    question: String(body.question ?? finding.question).slice(0, 600),
    context: String(body.context ?? '').slice(0, 1200),
    explanation: String(body.explanation ?? finding.impact).slice(0, 1200),
  }
  const s = version.suggestions.find(x => x.findingId === findingId)
  let next: ReviewCase = { ...c, questions: [...c.questions, q] }
  if (s) {
    const d: Decision = { _tag: 'AskAuthor', questionId: q.id }
    next = updateVersion(next, sha, v => ({ ...v, suggestions: v.suggestions.map(x => (x.id === s.id ? decide(x, d, now) : x)) }))
    next = { ...next, history: [...next.history, historyEntry(version, s, d, now)] }
  } else next = { ...next, history: [...next.history, { at: now, versionSha: sha, suggestionId: '', findingId, event: 'AskAuthor', detail: q.question }] }
  await saveCase(next)
  return next
}

const AnswerInput = Schema.Struct({
  by: Schema.String,
  answer: Schema.Union([Schema.TaggedStruct('Confirm', {}), Schema.TaggedStruct('Correct', { value: Schema.String }), Schema.TaggedStruct('Decline', { reason: Schema.String }), Schema.TaggedStruct('NewSource', { note: Schema.String })]),
})

async function answerQuestion(id: string, qid: string, body: Record<string, unknown>) {
  const c = await loadCase(id)
  const q = c.questions.find(x => x.id === qid)
  if (!q) throw new HttpError(404, 'Rückfrage nicht gefunden')
  if (q.answer) throw new HttpError(409, 'Rückfrage ist bereits beantwortet')
  const input = Schema.decodeUnknownSync(AnswerInput)(body)
  const now = new Date().toISOString()
  let next: ReviewCase = { ...c, questions: c.questions.map(x => (x.id === qid ? { ...x, answer: { by: input.by.slice(0, 120) || 'unbekannt', at: now, answer: input.answer } } : x)) }
  // An answer informs the next decision; it never approves a change by itself.
  const latest = next.versions.at(-1)!
  const s = latest.sha256 === q.versionSha ? latest.suggestions.find(x => x.findingId === q.findingId) : undefined
  if (s) {
    const a = input.answer
    const decision: Decision | null = a._tag === 'Correct' ? { _tag: 'Edit', op: withValue(s.op, a.value) } : a._tag === 'Decline' ? { _tag: 'Reject', reason: `Autorin/Autor: ${a.reason}` } : { _tag: 'Reopen' }
    if (decision) {
      next = updateVersion(next, latest.sha256, v => ({ ...v, suggestions: v.suggestions.map(x => (x.id === s.id ? { ...decide(x, decision, now), ...(a._tag === 'Correct' ? { originNote: `Antwort von ${input.by}` } : {}) } : x)) }))
      next = { ...next, history: [...next.history, historyEntry(latest, s, decision, now)] }
    }
  }
  next = { ...next, history: [...next.history, { at: now, versionSha: q.versionSha, suggestionId: s?.id ?? '', findingId: q.findingId, event: 'Answer', detail: `${input.by}: ${({ Confirm: 'Vorschlag bestätigt', Correct: 'Korrektur', Decline: 'Begründet abgelehnt', NewSource: 'Neue Quelle folgt' } as const)[input.answer._tag]}` }] }
  await saveCase(next)
  return next
}

const withValue = (op: ChangeOp, value: string): ChangeOp => {
  switch (op._tag) {
    case 'SetTitle': case 'SetLanguage': case 'SetAltText': return { ...op, value }
    case 'SetHeadingLevel': { const to = Number(value.replace(/\D/g, '')); return to >= 1 && to <= 6 ? { ...op, to } : op }
    case 'SetDisplayDocTitle': return op
  }
}

const approvalSet = (v: Version) => v.suggestions.filter(isApproved).map(s => `${s.id}|${opDigest(s.op)}`).sort()

async function checkBuildRequest(id: string, body: Record<string, unknown>) {
  const c = await loadCase(id)
  const version = c.versions.at(-1)!
  if (version.state._tag === 'Blocked') throw new HttpError(409, 'Diese Fassung ist gesperrt. Es wird keine Kopie erstellt.')
  if (body.versionSha !== version.sha256) throw new HttpError(409, 'Eine neuere Fassung liegt vor. Bitte neu laden.')
  const reviewed = Array.isArray(body.approved) ? body.approved.map(String).sort() : null
  if (!reviewed || JSON.stringify(reviewed) !== JSON.stringify(approvalSet(version))) throw new HttpError(409, 'Die Freigaben haben sich inzwischen geändert. Bitte neu laden und erneut prüfen.')
  if (reviewed.length === 0) throw new HttpError(409, 'Keine übernommene Änderung')
}

async function runBuild(id: string, body: Record<string, unknown>, emit: (e: unknown) => void) {
  await checkBuildRequest(id, body)
  const c = await loadCase(id)
  const version = c.versions.at(-1)!
  // The build runs on exactly the version and approvals the person reviewed.
  if (body.versionSha !== version.sha256) throw new HttpError(409, 'Eine neuere Fassung liegt vor. Bitte neu laden.')
  const reviewed = Array.isArray(body.approved) ? body.approved.map(String).sort() : null
  if (!reviewed || JSON.stringify(reviewed) !== JSON.stringify(approvalSet(version))) throw new HttpError(409, 'Die Freigaben haben sich inzwischen geändert. Bitte neu laden und erneut prüfen.')
  if (version.state._tag === 'Blocked') throw new HttpError(409, 'Diese Fassung ist gesperrt. Es wird keine Kopie erstellt.')
  const ops = approvedOps(version.suggestions)
  if (ops.length === 0) throw new HttpError(409, 'Keine übernommene Änderung')
  const analysis = await loadAnalysis(id, version.sha256)
  const build = randomUUID()
  const dir = buildDir(id, build)
  await mkdir(dir, { recursive: true })
  const result = await buildCopy(join(versionDir(id, version.sha256), 'original.pdf'), join(dir, 'copy.pdf'), analysis, ops, stage => emit({ type: 'stage', stage }))
  const next: ReviewCase = { ...c, builds: [...c.builds, { id: build, versionSha: version.sha256, createdAt: result.createdAt, ...(result.copy ? { copySha: result.copy.sha256 } : {}), state: result.state }] }
  await writeFile(join(dir, 'evidence.json'), JSON.stringify(result, null, 1))
  await writeFile(join(dir, 'report.html'), reportHtml(result, next))
  await saveCase(next)
  return { case: next, build, result }
}

// ---------- routes ----------

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', `http://${HOST}`)
  const p = url.pathname
  // Every request, reads included, must name this loopback server: protects against DNS rebinding.
  if (req.headers.host !== `${HOST}:${PORT}` && req.headers.host !== `localhost:${PORT}`) throw new HttpError(403, 'Unbekannter Host')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.origin
    if (origin && origin !== `http://${HOST}:${PORT}` && origin !== `http://localhost:${PORT}`) throw new HttpError(403, 'Fremde Herkunft')
  }

  if (p === '/api/health') return json(res, 200, { ai: aiStatus(), dataDir: 'lokal', version: 'pdf-check-workbench/0.1' })
  if (p === '/api/cases' && req.method === 'GET') {
    const ids = existsSync(join(DATA, 'cases')) ? await readdir(join(DATA, 'cases')) : []
    const list = (await Promise.all(ids.filter(validId).map(id => loadCase(id).catch(() => null)))).filter((c): c is ReviewCase => !!c)
    return json(res, 200, list.map(c => ({ id: c.id, title: c.title, versions: c.versions.length, addedAt: c.versions.at(-1)?.addedAt })).sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt))))
  }
  if ((p === '/api/cases' || p === '/api/example') && req.method === 'POST') {
    const bytes = p === '/api/example' ? await readFile(EXAMPLE) : await readBody(req, MAX_BYTES + 1)
    if (bytes.length === 0) throw new HttpError(400, 'Leere Datei')
    const name = p === '/api/example' ? 'Beispiel · Jahresbericht 2026 (synthetisch).pdf' : cleanName(url.searchParams.get('name'))
    const emit = stream(res)
    try { const c = await heavy(() => addVersion(null, bytes, name, emit)); emit({ type: 'case', case: c, analysis: await loadAnalysis(c.id, c.versions[0]!.sha256) }) }
    catch (e) { emit({ type: 'error', message: (e as Error).message }) }
    return res.end()
  }
  const m = p.match(/^\/api\/cases\/([a-f0-9-]{36})(?:\/(.*))?$/)
  if (m) {
    const id = m[1]!, rest = m[2] ?? ''
    if (!rest && req.method === 'GET') {
      const c = await loadCase(id)
      const analyses = Object.fromEntries(await Promise.all(c.versions.map(async v => [v.sha256, await loadAnalysis(id, v.sha256)] as const)))
      return json(res, 200, { case: c, analyses })
    }
    if (rest === 'versions' && req.method === 'POST') {
      const bytes = await readBody(req, MAX_BYTES + 1)
      const emit = stream(res)
      try {
        const c = await withLock(id, () => heavy(async () => addVersion(await loadCase(id), bytes, cleanName(url.searchParams.get('name')), emit)))
        emit({ type: 'case', case: c, analysis: await loadAnalysis(id, c.versions.at(-1)!.sha256) })
      } catch (e) { emit({ type: 'error', message: (e as Error).message }) }
      return res.end()
    }
    if (rest === 'decisions' && req.method === 'POST') { const body = await readJsonBody(req); return json(res, 200, await withLock(id, () => applyDecision(id, body))) }
    if (rest === 'questions' && req.method === 'POST') { const body = await readJsonBody(req); return json(res, 200, await withLock(id, () => askAuthor(id, body))) }
    const qa = rest.match(/^questions\/([a-f0-9-]{36})\/answer$/)
    if (qa && req.method === 'POST') { const body = await readJsonBody(req); return json(res, 200, await withLock(id, () => answerQuestion(id, qa[1]!, body))) }
    if (rest === 'build' && req.method === 'POST') {
      const body = await readJsonBody(req)
      // Conflicts are answered as 409 before the progress stream opens; the check repeats under the lock.
      await withLock(id, () => checkBuildRequest(id, body))
      const emit = stream(res)
      try { const r = await withLock(id, () => heavy(() => runBuild(id, body, emit))); emit({ type: 'build', ...r }) }
      catch (e) { emit({ type: 'error', message: (e as Error).message }) }
      return res.end()
    }
    if (rest === 'suggest' && req.method === 'POST') {
      const body = await readJsonBody(req)
      const c = await loadCase(id)
      const v = c.versions.find(x => x.sha256 === body.versionSha)
      const a = v ? await loadAnalysis(id, v.sha256) : null
      const fig = a?.figures.find(f => f.ref === body.structRef)
      if (!fig) throw new HttpError(404, 'Abbildung nicht gefunden')
      return json(res, 200, await suggestAltText({ caption: fig.caption, nearbyText: a!.outline.map(o => o.text).join(' · ') }))
    }
    if (rest === 'export' && req.method === 'GET') {
      const c = await loadCase(id)
      res.writeHead(200, { ...SECURITY, 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="pdf-check-fall-${id.slice(0, 8)}.json"` })
      return res.end(JSON.stringify(c, null, 1))
    }
    const file = rest.match(/^files\/(original|copy|report|evidence)\/([a-f0-9-]{36}|[a-f0-9]{64})$/)
    if (file && req.method === 'GET') {
      const [, kind, key] = file as unknown as [string, string, string]
      const c = await loadCase(id)
      if (kind === 'original') {
        if (!validSha(key) || !c.versions.some(v => v.sha256 === key)) throw new HttpError(404, 'Fassung nicht gefunden')
        const data = await readFile(join(versionDir(id, key), 'original.pdf'))
        res.writeHead(200, { ...SECURITY, 'content-type': 'application/pdf', 'content-disposition': `inline; filename="original-${key.slice(0, 8)}.pdf"` })
        return res.end(data)
      }
      const b = c.builds.find(x => x.id === key)
      if (!b) throw new HttpError(404, 'Ergebnis nicht gefunden')
      if (kind === 'copy') {
        if (b.state._tag !== 'VerifiedCopy') throw new HttpError(409, 'Keine verifizierte Kopie: Download nicht freigegeben')
        const data = await readFile(join(buildDir(id, key), 'copy.pdf'))
        if (createHash('sha256').update(data).digest('hex') !== b.copySha) throw new HttpError(409, 'Kopie seit der Prüfung verändert')
        res.writeHead(200, { ...SECURITY, 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="verbessert-${b.copySha!.slice(0, 8)}.pdf"` })
        return res.end(data)
      }
      const name = kind === 'report' ? 'report.html' : 'evidence.json'
      const data = await readFile(join(buildDir(id, key), name))
      res.writeHead(200, { ...SECURITY, 'content-type': kind === 'report' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8', ...(kind === 'evidence' ? { 'content-disposition': `attachment; filename="nachweis-${key.slice(0, 8)}.json"` } : {}) })
      return res.end(data)
    }
  }
  if (p.startsWith('/api/')) throw new HttpError(404, 'Unbekannte Anfrage')

  // Static UI
  const rel = p === '/' ? 'index.html' : decodeURIComponent(p.slice(1))
  const target = resolve(UI, rel)
  const file = target.startsWith(UI + '/') && existsSync(target) ? target : join(UI, 'index.html')
  if (!existsSync(file)) return json(res, 503, { error: 'Oberfläche nicht gebaut: npm run workbench:build' })
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp' }
  res.writeHead(200, { ...SECURITY, 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(await readFile(file))
}

createServer((req, res) => {
  handle(req, res).catch((e: unknown) => {
    const status = e instanceof HttpError ? e.status : (e as { name?: string }).name === 'SchemaError' ? 400 : 500
    if (!res.headersSent) json(res, status, { error: status === 500 ? `Interner Fehler: ${String((e as Error).message).slice(0, 160)}` : (e as Error).message })
    else res.end()
  })
}).listen(PORT, HOST, () => console.log(`pdf-check: http://${HOST}:${PORT}  (Daten: ${DATA})`))
