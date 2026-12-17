// Passhöhe workbench UI. One state object, one render function, delegated events.
// Screens: Öffnen → Analyse → Prüfen → Ergebnis → Rückfragen.
import './styles.css'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { counts, describeOp, isApproved, compareVersions } from '../domain/decisions.ts'
import { opDigest, type ChangeOp, type Finding, type Question, type ReviewCase, type Suggestion, type Version } from '../domain/model.ts'
import type { Analysis, Stage } from '../engine/analyse.ts'
import type { BuildResult, BuildStage } from '../engine/build.ts'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

// ---------- state ----------

type Screen = 'open' | 'analyse' | 'review' | 'result' | 'iterate'
type Pane = 'list' | 'doc' | 'decide'
type State = {
  screen: Screen
  ai: { enabled: boolean; reason?: string; model?: string; endpoint?: string; remote?: boolean; sends?: string }
  recent: ReadonlyArray<{ id: string; title: string; versions: number; addedAt: string }>
  stages: ReadonlyArray<Stage>
  buildStages: ReadonlyArray<BuildStage>
  running: null | 'analyse' | 'build'
  runTitle: string
  c: ReviewCase | null
  analyses: Record<string, Analysis>
  selected: string | null
  page: number
  zoom: number
  compare: 'selected' | 'preview'
  editing: { id: string; value: string } | null
  rejecting: { id: string; reason: string } | null
  asking: { findingId: string; question: string; context: string } | null
  answering: { qid: string; by: string; kind: 'Confirm' | 'Correct' | 'Decline' | 'NewSource'; text: string } | null
  build: { id: string; result: BuildResult } | null
  error: string | null
  pane: Pane
  aiDraft: { findingId: string; text: string; origin: string } | null
}
const state: State = {
  screen: 'open', ai: { enabled: false }, recent: [], stages: [], buildStages: [], running: null, runTitle: '', c: null, analyses: {},
  selected: null, page: 0, zoom: 1, compare: 'selected', editing: null, rejecting: null, asking: null, answering: null,
  build: null, error: null, pane: 'doc', aiDraft: null,
}

const app = document.getElementById('app')!
const live = document.getElementById('live')!
const announce = (msg: string) => { live.textContent = ''; window.setTimeout(() => { live.textContent = msg }, 40) }
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// ---------- icons (stroke, 16px) ----------

const icon = (d: string, label = '') => `<svg class="i" viewBox="0 0 16 16" width="16" height="16" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><path d="${d}"/></svg>`
const I = {
  file: icon('M4 1.5h5l3 3v10H4zM9 1.5v3h3'),
  check: icon('M3 8.5l3 3 7-7'),
  alert: icon('M8 2l6.5 11.5h-13zM8 6.5v3.5M8 11.8v.4'),
  info: icon('M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8zM8 7v4.5M8 4.8v.4'),
  source: icon('M2.5 3h7l4 4v6.5h-11zM9.5 3v4h4M5 10h6'),
  person: icon('M8 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 14c.4-3 2.3-4.5 5-4.5s4.6 1.5 5 4.5'),
  arrowR: icon('M3 8h10M9 4l4 4-4 4'),
  arrowL: icon('M13 8H3M7 4L3 8l4 4'),
  lock: icon('M4 7.5h8v6.5H4zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5'),
  local: icon('M2 3.5h12v8H2zM5.5 14h5M8 11.5V14'),
  question: icon('M5.8 6a2.2 2.2 0 1 1 3 2c-.6.3-.8.8-.8 1.5M8 11.6v.4'),
  undo: icon('M5 4L2 7l3 3M2.5 7H10a3.5 3.5 0 0 1 0 7H7'),
  download: icon('M8 2v8.5M4.5 7.5L8 11l3.5-3.5M2.5 13.5h11'),
  dot: icon('M8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'),
  minus: icon('M3 8h10'),
  plus: icon('M3 8h10M8 3v10'),
}

// ---------- api ----------

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init)
  const body = await r.json().catch(() => ({ error: 'Antwort nicht lesbar' }))
  if (!r.ok) throw new Error((body as { error?: string }).error ?? `Fehler ${r.status}`)
  return body as T
}

/** Reads a streamed operation: stage events arrive as the server actually completes them. */
async function runStream(path: string, init: RequestInit, onEvent: (e: Record<string, unknown>) => void) {
  const r = await fetch(path, init)
  if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Fehler ${r.status}`)
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, nl); buf = buf.slice(nl + 1); if (line.trim()) onEvent(JSON.parse(line)) }
  }
}

// ---------- derived ----------

const latest = (): Version | null => state.c?.versions.at(-1) ?? null
const analysis = (): Analysis | null => { const v = latest(); return v ? state.analyses[v.sha256] ?? null : null }
const suggestionFor = (f: Finding): Suggestion | undefined => latest()?.suggestions.find(s => s.findingId === f.id)
const GROUPS: ReadonlyArray<{ cls: Finding['repairClass']; label: string; note: string }> = [
  { cls: 'safe-automatic', label: 'Sicher automatisch', note: 'Eindeutig und nachprüfbar' },
  { cls: 'human-approved', label: 'Ihre Entscheidung', note: 'Bedeutung bestätigen' },
  { cls: 'advisory', label: 'Hinweise', note: 'Prüfen, nichts wird verändert' },
  { cls: 'source-required', label: 'Quelle nötig', note: 'In der Quelldatei beheben' },
]
const orderedFindings = (): ReadonlyArray<Finding> => { const v = latest(); return v ? GROUPS.flatMap(g => v.findings.filter(f => f.repairClass === g.cls)) : [] }
const selectedFinding = (): Finding | null => orderedFindings().find(f => f.id === state.selected) ?? orderedFindings()[0] ?? null

function suggestionStatus(s: Suggestion | undefined, f: Finding): { text: string; tone: 'open' | 'ok' | 'no' | 'ask' | 'info' } {
  if (!s) return f.repairClass === 'advisory' ? { text: 'Hinweis', tone: 'info' } : { text: 'An die Quelle', tone: 'info' }
  switch (s.state._tag) {
    case 'Proposed': return { text: 'Entscheidung offen', tone: 'open' }
    case 'Accepted': return isApproved(s) ? { text: 'Übernommen', tone: 'ok' } : { text: 'Erneut bestätigen', tone: 'open' }
    case 'Rejected': return { text: 'Verworfen', tone: 'no' }
    case 'NeedsClarification': return { text: 'Rückfrage offen', tone: 'ask' }
  }
}
const toneIcon = { open: I.dot, ok: I.check, no: I.minus, ask: I.question, info: I.info }

// ---------- actions ----------

async function boot() {
  try {
    const [h, recent] = await Promise.all([api<{ ai: State['ai'] }>('/api/health'), api<State['recent']>('/api/cases')])
    state.ai = h.ai; state.recent = recent
  } catch { /* server not reachable: the open screen says so when a file is chosen */ }
  const id = new URLSearchParams(location.hash.slice(1)).get('fall')
  if (id) await openCase(id)
  render()
}

async function openCase(id: string) {
  try {
    const r = await api<{ case: ReviewCase; analyses: Record<string, Analysis> }>(`/api/cases/${id}`)
    state.c = r.case; state.analyses = r.analyses; state.screen = 'review'; state.selected = null; state.build = null
    const last = r.case.builds.at(-1)
    if (last && last.versionSha === r.case.versions.at(-1)!.sha256) {
      const ev = await fetch(`/api/cases/${id}/files/evidence/${last.id}`).then(x => x.json()).catch(() => null)
      if (ev) state.build = { id: last.id, result: ev }
    }
    location.hash = `fall=${id}`
  } catch (e) { state.error = (e as Error).message }
}

async function analyseFile(file: File | null, example = false, versionOf: string | null = null) {
  state.error = null; state.stages = []; state.running = 'analyse'; state.screen = 'analyse'
  state.runTitle = example ? 'Beispiel · Jahresbericht 2026 (synthetisch)' : file?.name ?? ''
  render(); focusMain()
  const path = versionOf ? `/api/cases/${versionOf}/versions?name=${encodeURIComponent(file!.name)}` : example ? '/api/example' : `/api/cases?name=${encodeURIComponent(file!.name)}`
  try {
    await runStream(path, { method: 'POST', ...(file ? { body: file } : {}) }, e => {
      if (e.type === 'stage') { state.stages = [...state.stages, e.stage as Stage]; announce(`${(e.stage as Stage).label}: ${(e.stage as Stage).status === 'done' ? 'erledigt' : (e.stage as Stage).status === 'failed' ? 'nicht möglich' : 'übersprungen'}`); render() }
      else if (e.type === 'case') { const c = e.case as ReviewCase; state.c = c; state.analyses = { ...state.analyses, [c.versions.at(-1)!.sha256]: e.analysis as Analysis }; location.hash = `fall=${c.id}` }
      else if (e.type === 'error') state.error = String(e.message)
    })
  } catch (e) { state.error = (e as Error).message }
  state.running = null; state.selected = null; state.build = null; state.page = 0
  render()
}

let pendingFocus: string | null = null
async function decide(s: Suggestion, decision: { _tag: string; [k: string]: unknown }, msg: string, focusAfter: string) {
  try {
    // The digest names exactly the change shown here; the server refuses if it changed meanwhile.
    state.c = await api<ReviewCase>(`/api/cases/${state.c!.id}/decisions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionSha: latest()!.sha256, suggestionId: s.id, decision, digest: opDigest(s.op) }) })
    state.editing = null; state.rejecting = null; state.error = null
    pendingFocus = focusAfter
    announce(msg)
  } catch (e) { state.error = (e as Error).message; pendingFocus = 'decide-h'; await refreshCase() }
  render()
}
async function refreshCase() {
  if (!state.c) return
  try { const r = await api<{ case: ReviewCase; analyses: Record<string, Analysis> }>(`/api/cases/${state.c.id}`); state.c = r.case; state.analyses = r.analyses } catch { /* keep the shown state; the error is displayed */ }
}

async function build() {
  const v = latest()!
  const approved = v.suggestions.filter(isApproved).map(s => `${s.id}|${opDigest(s.op)}`).sort()
  state.error = null; state.buildStages = []; state.running = 'build'; state.screen = 'result'; state.build = null
  render(); focusMain()
  try {
    await runStream(`/api/cases/${state.c!.id}/build`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionSha: v.sha256, approved }) }, e => {
      if (e.type === 'stage') { state.buildStages = [...state.buildStages, e.stage as BuildStage]; announce((e.stage as BuildStage).label); render() }
      else if (e.type === 'build') { state.c = e.case as ReviewCase; state.build = { id: String(e.build), result: e.result as BuildResult } }
      else if (e.type === 'error') state.error = String(e.message)
    })
  } catch (e) { state.error = (e as Error).message }
  state.running = null
  if (state.error) await refreshCase()
  render()
  const done = state.build as State['build']
  if (done) announce(resultSentence(done.result))
}

async function ask() {
  const a = state.asking!
  try {
    state.c = await api<ReviewCase>(`/api/cases/${state.c!.id}/questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionSha: latest()!.sha256, findingId: a.findingId, question: a.question, context: a.context }) })
    state.asking = null
    announce('Rückfrage erstellt')
  } catch (e) { state.error = (e as Error).message }
  render()
}

async function answer() {
  const a = state.answering!
  const body = { by: a.by, answer: a.kind === 'Confirm' ? { _tag: 'Confirm' } : a.kind === 'Correct' ? { _tag: 'Correct', value: a.text } : a.kind === 'Decline' ? { _tag: 'Decline', reason: a.text } : { _tag: 'NewSource', note: a.text } }
  try {
    state.c = await api<ReviewCase>(`/api/cases/${state.c!.id}/questions/${a.qid}/answer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    state.answering = null
    announce('Antwort erfasst. Die Entscheidung liegt wieder bei der Redaktion.')
  } catch (e) { state.error = (e as Error).message }
  render()
}

async function aiSuggest(f: Finding) {
  const s = suggestionFor(f)
  if (!s || s.op._tag !== 'SetAltText') return
  if (state.ai.remote && !window.confirm(`${state.ai.sends} werden an ${state.ai.endpoint} gesendet. Fortfahren?`)) return
  type Ai = { ok: boolean; text?: string; origin?: string; reason?: string }
  const r: Ai = await api<Ai>(`/api/cases/${state.c!.id}/suggest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionSha: latest()!.sha256, structRef: s.op.structRef }) }).catch((e): Ai => ({ ok: false, reason: (e as Error).message }))
  if (r.ok && r.text) { state.editing = { id: s.id, value: r.text }; state.aiDraft = { findingId: f.id, text: r.text, origin: r.origin ?? 'Modell' }; announce('Modellentwurf eingesetzt. Bitte prüfen und bearbeiten.') }
  else { state.error = r.reason ?? 'Kein Entwurf'; }
  render()
}

// ---------- rendering ----------

let lastFocusKey: string | null = null
function render() {
  const active = document.activeElement as HTMLElement | null
  lastFocusKey = active?.dataset.key ?? lastFocusKey
  app.innerHTML = header() + `<main id="main" tabindex="-1" class="screen-${state.screen}">${screen()}</main>`
  const had = !!active && active !== document.body
  const want = pendingFocus ?? lastFocusKey
  pendingFocus = null
  const el = want ? app.querySelector<HTMLElement>(`[data-key="${CSS.escape(want)}"]`) : null
  // Keep focus where the person was; if that control is gone, move to the decision heading or main.
  if (el && (had || want !== lastFocusKey)) el.focus({ preventScroll: true })
  else if (had && document.activeElement === document.body) (app.querySelector<HTMLElement>('[data-key="decide-h"]') ?? document.getElementById('main'))?.focus({ preventScroll: true })
  void paintPages()
}
const focusMain = () => window.setTimeout(() => document.getElementById('main')?.focus(), 0)

function header() {
  const v = latest()
  const steps: ReadonlyArray<[Screen, string]> = [['open', 'Öffnen'], ['analyse', 'Analyse'], ['review', 'Prüfen'], ['result', 'Ergebnis'], ['iterate', 'Rückfragen']]
  const enabled = (s: Screen) => s === 'open' || (!!state.c && !state.running) || s === state.screen
  return `<header class="top">
    <a class="brand" href="#" data-act="home" data-key="home"><svg viewBox="0 0 24 16" width="22" height="14" aria-hidden="true"><path d="M1 15 9 3l5 7 3-4 6 9z" fill="currentColor"/></svg>Passhöhe</a>
    <nav class="steps" aria-label="Arbeitsschritte"><ol>${steps.map(([s, label], i) => `<li><button type="button" data-act="go" data-screen="${s}" data-key="step-${s}" ${state.screen === s ? 'aria-current="step"' : ''} ${enabled(s) ? '' : 'disabled'}><span class="n">${i + 1}</span>${label}</button></li>`).join('')}</ol></nav>
    <p class="where">${I.local}<span>PDF lokal verarbeitet · ${!state.ai.enabled ? 'ohne KI' : state.ai.remote ? `KI entfernt: ${esc(state.ai.endpoint)}` : `KI lokal: ${esc(state.ai.model)}`}</span></p>
  </header>${v && state.screen !== 'open' ? docbar(v) : ''}`
}

function docbar(v: Version) {
  const c = counts(v)
  const blocked = v.state._tag === 'Blocked'
  return `<div class="docbar">
    <div class="doc-id">${I.file}<div><h1>${esc(v.fileName)}</h1><p class="mono">Fassung ${state.c!.versions.length} · SHA-256 ${v.sha256.slice(0, 12)} · ${(v.bytes / 1024).toFixed(0)} KB</p></div></div>
    ${blocked ? `<p class="tally">${I.lock} Gesperrt: keine Änderung möglich</p>` : tally(v, c)}
  </div>`
}

/** Open findings come from the last verified check of this version when there is one, otherwise from the analysis. */
function currentBuild(v: Version): { result: BuildResult; stale: boolean } | null {
  const b = state.build
  if (!b || b.result.original.sha256 !== v.sha256) return null
  const stale = state.c!.history.some(h => h.versionSha === v.sha256 && h.at > b.result.createdAt)
  return { result: b.result, stale }
}
function tally(v: Version, c: ReturnType<typeof counts>) {
  const b = currentBuild(v)
  const resolved = b ? b.result.findings.filter(f => f.state._tag === 'Resolved').length : 0
  const open = b ? b.result.findings.length - resolved : c.openFindings
  return `<p class="tally"><span><strong>${c.pendingDecisions}</strong> Entscheidungen offen</span><span><strong>${open}</strong> Befunde offen</span><span><strong>${c.approved}</strong> übernommen</span>${b ? `<span><strong>${resolved}</strong> nachweislich behoben${b.stale ? ' <em class="stale">(Prüfung veraltet: Entscheidungen seither geändert)</em>' : ''}</span>` : ''}</p>`
}

function screen(): string {
  switch (state.screen) {
    case 'open': return openScreen()
    case 'analyse': return analyseScreen()
    case 'review': return reviewScreen()
    case 'result': return resultScreen()
    case 'iterate': return iterateScreen()
  }
}

function errorBox() { return state.error ? `<p class="error" role="alert">${I.alert}${esc(state.error)}</p>` : '' }

// A · open
function openScreen() {
  return `<section class="open">
    <div class="open-head"><p class="kicker">PDF-Barrierefreiheit · Werkbank</p><h1>PDF prüfen</h1><p class="lead">Passhöhe findet Barrieren, schlägt nachvollziehbare Korrekturen vor und prüft jede Kopie unabhängig. Sie entscheiden, was sich ändert.</p></div>
    ${errorBox()}
    <div class="drop" data-drop>
      <div class="drop-mark" aria-hidden="true">${I.file}</div>
      <div><label class="btn primary big" for="file" data-key="file-label">PDF auswählen</label><input id="file" class="sr-only" type="file" accept="application/pdf,.pdf" data-key="file"><p class="muted">oder Datei hierher ziehen · bis 40 MB</p></div>
    </div>
    <dl class="facts">
      <div><dt>${I.local} Verarbeitung</dt><dd>Auf diesem Rechner. Die Datei verlässt das Gerät nicht.</dd></div>
      <div><dt>${I.person} Konto</dt><dd>Nicht nötig.</dd></div>
      <div><dt>${I.info} KI</dt><dd>${state.ai.enabled ? `Optional aktiv (${esc(state.ai.model)}), nur für Entwürfe` : 'Nicht nötig. Alle Prüfungen laufen regelbasiert.'}</dd></div>
    </dl>
    <div class="secondary">
      <button type="button" class="btn" data-act="example" data-key="example">Beispiel öffnen</button>
      <p class="muted">Synthetischer Jahresbericht mit Titel-, Sprach-, Überschriften-, Bild- und Kontrastbefunden. Frei erfunden.</p>
    </div>
    ${state.recent.length ? `<section class="recent" aria-labelledby="recent-h"><h2 id="recent-h" class="kicker">Zuletzt geprüft</h2><ul>${state.recent.map(r => `<li><button type="button" class="link" data-act="open-case" data-id="${r.id}" data-key="recent-${r.id}">${esc(r.title)}</button><span class="mono muted">${r.versions} Fassung${r.versions > 1 ? 'en' : ''} · ${esc(r.addedAt?.slice(0, 16).replace('T', ' '))}</span></li>`).join('')}</ul></section>` : ''}
  </section>`
}

// B · analyse
const STAGE_LABEL: Record<string, string> = { done: 'Erledigt', failed: 'Nicht möglich', skipped: 'Übersprungen' }
function stageList(list: ReadonlyArray<Stage | BuildStage>) {
  return `<ol class="stages">${list.map(s => `<li class="st-${s.status}"><span class="st-i">${s.status === 'done' ? I.check : s.status === 'failed' ? I.alert : I.minus}</span><div><strong>${esc(s.label)}</strong><span class="st-s">${STAGE_LABEL[s.status]}</span><p>${esc(s.detail)}</p></div></li>`).join('')}${state.running ? `<li class="st-run"><span class="st-i spin" aria-hidden="true"></span><div><strong>Läuft …</strong><p>Der nächste Schritt erscheint, sobald er abgeschlossen ist.</p></div></li>` : ''}</ol>`
}
function analyseScreen() {
  const v = latest()
  // While running: the stages as they arrive. Afterwards: the stages saved with the analysis.
  const list = state.running === 'analyse' ? state.stages : analysis()?.stages ?? state.stages
  const done = !state.running && v && list.length
  const blocked = v?.state._tag === 'Blocked' ? v.state : null
  return `<section class="analyse">
    <p class="kicker">Analyse</p><h1>${esc(state.running === 'analyse' ? state.runTitle : v?.fileName ?? state.runTitle)}</h1>
    ${errorBox()}${stageList(list)}
    ${done && blocked ? blockedPanel(blocked) : ''}
    ${done && !blocked ? `<div class="next"><p>${v.findings.length} Befunde, ${v.suggestions.length} Vorschläge.</p><button type="button" class="btn primary" data-act="go" data-screen="review" data-key="to-review">Befunde prüfen ${I.arrowR}</button></div>` : ''}
    ${!state.running && !v && state.error ? `<button type="button" class="btn" data-act="home" data-key="back-home">Andere Datei wählen</button>` : ''}
  </section>`
}
function blockedPanel(b: Extract<Version['state'], { _tag: 'Blocked' }>) {
  const label: Record<string, string> = { encrypted: 'Geschützt', signed: 'Signiert', malformed: 'Beschädigt', 'not-pdf': 'Kein PDF', scan: 'Scan', 'too-large': 'Zu gross', unsupported: 'Nicht unterstützt' }
  return `<section class="blocked" aria-labelledby="bl-h"><p class="kicker">${I.lock} ${esc(label[b.category])} · keine Kopie</p><h2 id="bl-h">Diese Datei wird nicht verändert.</h2><p>${esc(b.reason)}</p>
    <dl><div><dt>Zuständig</dt><dd>${esc(b.responsible)}</dd></div><div><dt>Nächster Schritt</dt><dd>${esc(b.nextAction)}</dd></div><div><dt>Original</dt><dd>Unverändert gespeichert</dd></div></dl>
    <div class="row"><button type="button" class="btn" data-act="go" data-screen="iterate" data-key="bl-iter">Neue Fassung hochladen</button><button type="button" class="btn quiet" data-act="home" data-key="bl-home">Andere Datei</button></div></section>`
}

// C · review
function reviewScreen() {
  const v = latest(), a = analysis()
  if (!v || !a) return `<p class="lead">Kein Dokument geöffnet.</p>`
  if (v.state._tag === 'Blocked') return `<div class="analyse">${blockedPanel(v.state)}</div>`
  const f = selectedFinding()
  const c = counts(v)
  return `<div class="panes-switch" role="group" aria-label="Ansicht wählen">${(['list', 'doc', 'decide'] as const).map(p => `<button type="button" data-act="pane" data-pane="${p}" data-key="pane-${p}" aria-pressed="${state.pane === p}">${{ list: 'Befunde', doc: 'Dokument', decide: 'Entscheidung' }[p]}</button>`).join('')}</div>
  <div class="workbench pane-${state.pane}">
    <nav class="findings" aria-label="Befunde">${GROUPS.map(g => {
      const items = v.findings.filter(x => x.repairClass === g.cls)
      if (!items.length) return ''
      return `<section><h2><span>${g.label}</span><small>${g.note}</small></h2><ul>${items.map(x => {
        const st = suggestionStatus(suggestionFor(x), x)
        return `<li><button type="button" class="finding ${x.id === f?.id ? 'is-current' : ''}" data-act="select" data-id="${esc(x.id)}" data-key="f-${esc(x.id)}" ${x.id === f?.id ? 'aria-current="true"' : ''}><span class="f-title">${esc(x.title)}</span><span class="f-meta tone-${st.tone}">${toneIcon[st.tone]}${st.text}${x.locator.page !== undefined ? ` · S. ${x.locator.page + 1}` : ''}</span></button></li>`
      }).join('')}</ul></section>`
    }).join('')}${v.findings.length === 0 ? '<p class="muted pad">Keine Befunde in den geprüften Bereichen. Das ist keine Konformitätsbestätigung.</p>' : ''}</nav>
    <section class="canvas" aria-label="Dokument und Vergleich">${f ? comparison(f, v, a) : ''}${pageViewer(a, f)}</section>
    <aside class="decide" aria-label="Entscheidung">${f ? decisionPanel(f, v) : ''}</aside>
  </div>
  <div class="actionbar"><p>${c.approved ? `${c.approved} übernommene Änderung${c.approved > 1 ? 'en' : ''} werden geschrieben. Alles andere bleibt unverändert.` : 'Noch keine Änderung übernommen.'}</p>
    <button type="button" class="btn primary" data-act="build" data-key="build" ${c.approved ? '' : 'disabled'}>Kopie erstellen und prüfen ${I.arrowR}</button></div>`
}

function selectedValue(s: Suggestion | undefined): ChangeOp | null { return s && isApproved(s) ? s.op : null }

function comparison(f: Finding, v: Version, a: Analysis): string {
  const s = suggestionFor(f)
  const chosen = selectedValue(s)
  const right = state.compare === 'preview' ? (s?.op ?? null) : chosen
  const rightLabel = state.compare === 'preview' ? 'Vorschau des Vorschlags (hypothetisch)' : 'Gewählte Fassung (wird geschrieben)'
  const toggle = s ? `<div class="seg" role="group" aria-label="Rechte Spalte"><button type="button" data-act="compare" data-mode="selected" data-key="cmp-sel" aria-pressed="${state.compare === 'selected'}">Gewählte Fassung</button><button type="button" data-act="compare" data-mode="preview" data-key="cmp-prev" aria-pressed="${state.compare === 'preview'}">Vorschau Vorschlag</button></div>` : ''
  const p = a.properties
  const two = (l: string, r: string) => `<div class="cmp-cols"><div><h3>Original</h3>${l}</div><div class="${state.compare === 'preview' ? 'is-preview' : ''}"><h3>${rightLabel}</h3>${r}</div></div>`
  const head = `<header class="cmp-head"><p class="kicker">Befund ${orderedFindings().indexOf(f) + 1} von ${v.findings.length}</p>${toggle}</header>`
  switch (f.kind) {
    case 'title-not-displayed':
    case 'title-missing': {
      const title = p?.infoTitle ?? p?.xmpTitle ?? null
      const rTitle = right?._tag === 'SetTitle' ? right.value : title
      const rShown = right ? (right._tag === 'SetTitle' || right._tag === 'SetDisplayDocTitle') : p?.displayDocTitle
      const tab = (shown: boolean | undefined, t: string | null) => `<div class="tabmock" aria-hidden="true"><span>${esc(shown && t ? t : v.fileName)}</span></div>`
      return `<div class="cmp">${head}${two(
        `${tab(p?.displayDocTitle, title)}<dl class="props"><dt>Titel</dt><dd>${esc(title ?? '— fehlt —')}</dd><dt>Im Tab</dt><dd>${p?.displayDocTitle ? 'Titel' : 'Dateiname'}</dd></dl>`,
        `${tab(rShown, rTitle)}<dl class="props"><dt>Titel</dt><dd class="${rTitle !== title ? 'diff' : ''}">${esc(rTitle ?? '— fehlt —')}</dd><dt>Im Tab</dt><dd class="${rShown !== p?.displayDocTitle ? 'diff' : ''}">${rShown ? 'Titel' : 'Dateiname'}</dd></dl>`)}</div>`
    }
    case 'language-missing': {
      const lang = right?._tag === 'SetLanguage' ? right.value : null
      return `<div class="cmp">${head}${two(`<dl class="props"><dt>Sprache</dt><dd>— fehlt —</dd><dt>Vorlesen</dt><dd>Systemsprache des Geräts</dd></dl>`, `<dl class="props"><dt>Sprache</dt><dd class="${lang ? 'diff' : ''}">${esc(lang ?? '— fehlt —')}</dd><dt>Vorlesen</dt><dd>${lang ? esc(langLabel(lang)) : 'Systemsprache des Geräts'}</dd></dl>`)}</div>`
    }
    case 'heading-skip': {
      const op = right?._tag === 'SetHeadingLevel' ? right : null
      const outline = (changed: boolean) => `<ol class="outline">${a.outline.map(h => {
        const level = changed && op && h.ref === op.structRef ? op.to : h.level
        return `<li style="--lvl:${level}" class="${h.ref === f.locator.structRef ? 'target' : ''}${changed && op && h.ref === op.structRef ? ' diff' : ''}"><span class="mono">H${level}</span>${esc(h.text)}</li>`
      }).join('')}</ol>`
      return `<div class="cmp">${head}${two(outline(false), outline(true))}</div>`
    }
    case 'figure-alt-missing': {
      const fig = a.figures.find(x => x.ref === f.locator.structRef)
      const alt = right?._tag === 'SetAltText' ? right.value : null
      return `<div class="cmp">${head}<div class="figure-row"><canvas class="crop" data-crop="${f.locator.page ?? 0}" data-box="${esc(JSON.stringify(f.locator.box ?? null))}" role="img" aria-label="Ausschnitt der Abbildung auf Seite ${(f.locator.page ?? 0) + 1}"></canvas>
        <dl class="props"><dt>Legende</dt><dd>${esc(fig?.caption ?? '—')}</dd><dt>Alternativtext jetzt</dt><dd>${esc(fig?.alt ?? '— fehlt —')}</dd><dt>${state.compare === 'preview' ? 'Vorschlag (hypothetisch)' : 'Gewählte Fassung'}</dt><dd class="${alt ? 'diff' : ''}">${esc(alt ?? '— unverändert —')}</dd></dl></div></div>`
    }
    case 'reading-order': {
      const regions = a.readingOrder.filter(r => r.page === f.locator.page)
      return `<div class="cmp">${head}<p class="note">Strukturvorschau: So liest ein Screenreader diese Seite, in der Reihenfolge der Tags. Die Nummern stehen auch auf der Seite unten.</p><ol class="linear">${regions.map(r => `<li><span class="mono">${r.n}</span>${esc(r.text.slice(0, 140))}</li>`).join('')}</ol></div>`
    }
    case 'low-contrast': {
      const sample = a.contrast.find(x => x.page === f.locator.page && f.locator.box && Math.abs(x.box.y - f.locator.box.y) < 1)
      if (!sample) return ''
      const hex = (c: readonly number[]) => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('')
      return `<div class="cmp">${head}<div class="figure-row"><canvas class="crop" data-crop="${sample.page}" data-box="${esc(JSON.stringify(sample.box))}" role="img" aria-label="Ausschnitt: ${esc(sample.text)}"></canvas>
        <dl class="props"><dt>Text</dt><dd><span class="swatch" style="background:${hex(sample.color)}"></span><span class="mono">${hex(sample.color)}</span></dd><dt>Hintergrund</dt><dd><span class="swatch" style="background:${hex(sample.background)}"></span><span class="mono">${hex(sample.background)}</span> · ${esc(sample.backgroundBasis)}</dd><dt>Kontrast</dt><dd><strong>${sample.ratio.toFixed(2)} : 1</strong> · empfohlen ${sample.required} : 1</dd>${sample.nearbyGraphic ? '<dt>Grafik</dt><dd>Eine Grafik in derselben Farbe wurde erkannt (z. B. ein Logo). Für Logos gilt keine Kontrastanforderung.</dd>' : ''}</dl></div>
        <p class="note">${I.info} Nur Hinweis. Passhöhe verändert keine Farben von Text, Logos oder Grafiken.</p></div>`
    }
    default:
      return `<div class="cmp">${head}<p class="note">${esc(f.impact)}</p>${f.validatorRules.length ? `<p class="mono muted">veraPDF-Regeln: ${f.validatorRules.join(', ')}</p>` : ''}</div>`
  }
}
const LANGS: Record<string, string> = { 'de-CH': 'Deutsch (Schweiz)', 'de-DE': 'Deutsch (Deutschland)', 'fr-CH': 'Französisch (Schweiz)', 'it-CH': 'Italienisch (Schweiz)', en: 'Englisch' }
const langLabel = (l: string) => LANGS[l] ?? l

function pageViewer(a: Analysis, f: Finding | null) {
  const v = latest()!
  const page = Math.min(state.page, Math.max(0, a.pages.length - 1))
  const size = a.pages[page]
  if (!size) return ''
  const regions = f?.kind === 'reading-order' ? a.readingOrder.filter(r => r.page === page) : []
  const box = f?.locator.page === page ? f?.locator.box : undefined
  const pct = (b: { x: number; y: number; w: number; h: number }) => `left:${(b.x / size.width) * 100}%;top:${(b.y / size.height) * 100}%;width:${(b.w / size.width) * 100}%;height:${(b.h / size.height) * 100}%`
  return `<div class="viewer">
    <div class="viewer-bar"><span class="kicker">Original · Seite ${page + 1} von ${a.pages.length}</span>
      <div class="row tight"><button type="button" class="icon-btn" data-act="page" data-d="-1" data-key="pg-prev" ${page === 0 ? 'disabled' : ''} aria-label="Vorherige Seite">${I.arrowL}</button><button type="button" class="icon-btn" data-act="page" data-d="1" data-key="pg-next" ${page >= a.pages.length - 1 ? 'disabled' : ''} aria-label="Nächste Seite">${I.arrowR}</button>
      <button type="button" class="icon-btn" data-act="zoom" data-d="-0.25" data-key="zoom-out" aria-label="Verkleinern">${I.minus}</button><span class="mono" aria-live="off">${Math.round(state.zoom * 100)} %</span><button type="button" class="icon-btn" data-act="zoom" data-d="0.25" data-key="zoom-in" aria-label="Vergrössern">${I.plus}</button></div></div>
    <div class="paper-wrap" tabindex="0" role="region" aria-label="Seitenansicht"><div class="paper" style="--w:${size.width};--h:${size.height};--z:${state.zoom}">
      <canvas data-page="${page}" data-src="/api/cases/${state.c!.id}/files/original/${v.sha256}" aria-hidden="true"></canvas>
      ${box ? `<div class="hl" style="${pct(box)}"></div>` : ''}
      ${regions.map(r => `<div class="region" style="${pct(r.box)}"><span>${r.n}</span></div>`).join('')}
    </div></div>
    <p class="sr-only">Die Seitenansicht ist eine visuelle Hilfe. Alle Angaben zum Befund stehen im Vergleich und in der Entscheidung.</p>
  </div>`
}

function decisionPanel(f: Finding, v: Version) {
  const s = suggestionFor(f)
  const st = suggestionStatus(s, f)
  const cls = GROUPS.find(g => g.cls === f.repairClass)!
  const asking = state.asking?.findingId === f.id
  const openQ = state.c!.questions.filter(q => q.findingId === f.id && q.versionSha === v.sha256)
  let body = ''
  if (s) {
    const editing = state.editing?.id === s.id
    const rejecting = state.rejecting?.id === s.id
    const value = opValue(s.op)
    const editable = s.op._tag !== 'SetDisplayDocTitle'
    const empty = s.op._tag !== 'SetDisplayDocTitle' && !value
    body = `<div class="proposal"><p class="kicker">${s.origin === 'person' ? 'Ihre Fassung' : s.origin === 'model' ? 'Modellentwurf' : 'Vorschlag'}</p><p class="value">${esc(describeOp(s.op))}</p><p class="origin">${I.info}${esc(s.originNote)}</p></div>
      ${editing ? editor(s) : ''}
      ${rejecting ? `<form class="inline-form" data-form="reject"><label for="reason">Begründung (für die Nachvollziehbarkeit)</label><input id="reason" data-key="reason" value="${esc(state.rejecting!.reason)}" placeholder="z. B. Titel noch nicht freigegeben"><div class="row"><button class="btn" type="submit" data-key="reject-save">Verwerfen</button><button class="btn quiet" type="button" data-act="cancel" data-key="reject-cancel">Abbrechen</button></div></form>` : ''}
      <p class="state tone-${st.tone}">${toneIcon[st.tone]}<span>${st.text}${s.state._tag === 'Rejected' ? `: ${esc(s.state.reason)}. Der Befund bleibt offen.` : ''}${s.state._tag === 'Accepted' && !isApproved(s) ? ': Der Vorschlag wurde nach der Freigabe geändert.' : ''}</span></p>
      ${editing || rejecting ? '' : `<div class="actions">${s.state._tag === 'Accepted' && isApproved(s)
        ? `<button type="button" class="btn" data-act="reopen" data-key="reopen">${I.undo} Zurücknehmen</button>${editable ? '<button type="button" class="btn quiet" data-act="edit" data-key="edit">Bearbeiten</button>' : ''}`
        : s.state._tag === 'Rejected' || s.state._tag === 'NeedsClarification'
          ? `<button type="button" class="btn" data-act="reopen" data-key="reopen">${I.undo} Wieder öffnen</button>`
          : `<button type="button" class="btn primary" data-act="accept" data-key="accept" ${empty ? 'disabled aria-describedby="empty-hint"' : ''}>${s.repairClass === 'safe-automatic' ? 'Änderung übernehmen' : 'Übernehmen'}</button>${editable ? '<button type="button" class="btn" data-act="edit" data-key="edit">Bearbeiten</button>' : ''}<button type="button" class="btn quiet" data-act="reject" data-key="reject">Verwerfen</button>${empty ? '<p id="empty-hint" class="muted small">Zuerst einen Wert eintragen.</p>' : ''}`}</div>`}`
  } else {
    body = `<p class="note">${f.repairClass === 'advisory' ? `${I.info} Hinweis. Passhöhe ändert hier nichts.` : `${I.source} Nicht im PDF reparierbar.`}</p>`
  }
  return `<div class="decide-inner">${errorBox()}
    <p class="kicker cls-${f.repairClass}">${esc(cls.label)}</p>
    <h2 tabindex="-1" data-key="decide-h">${esc(f.question)}</h2>
    <p>${esc(f.impact)}</p>
    <p class="next-step"><strong>Nächster Schritt</strong> ${esc(f.nextAction)}</p>
    ${body}
    ${asking ? askForm(f) : `<button type="button" class="btn link-btn" data-act="ask" data-key="ask">${I.person} Autorin oder Autor fragen</button>`}
    ${openQ.length ? `<p class="small">${I.question} ${openQ.filter(q => !q.answer).length} offene, ${openQ.filter(q => q.answer).length} beantwortete Rückfrage(n) · <button type="button" class="link" data-act="go" data-screen="iterate" data-key="to-q">ansehen</button></p>` : ''}
    ${f.validatorRules.length ? `<details><summary>Prüfgrundlage</summary><p class="mono small">veraPDF PDF/UA-1 · Regeln ${esc(f.validatorRules.join(', '))}</p><p class="small">Befund-ID <span class="mono">${esc(f.id)}</span></p></details>` : ''}
  </div>`
}
const opValue = (op: ChangeOp): string => op._tag === 'SetTitle' || op._tag === 'SetLanguage' || op._tag === 'SetAltText' ? op.value : op._tag === 'SetHeadingLevel' ? `H${op.to}` : ''

function editor(s: Suggestion) {
  const e = state.editing!
  const field = s.op._tag === 'SetLanguage'
    ? `<select id="edit" data-key="edit-field">${Object.entries(LANGS).map(([k, l]) => `<option value="${k}" ${k === e.value ? 'selected' : ''}>${l}</option>`).join('')}</select>`
    : s.op._tag === 'SetHeadingLevel'
      ? `<select id="edit" data-key="edit-field">${[1, 2, 3, 4, 5, 6].map(n => `<option value="H${n}" ${`H${n}` === e.value ? 'selected' : ''}>H${n}</option>`).join('')}</select>`
      : s.op._tag === 'SetAltText'
        ? `<textarea id="edit" rows="4" data-key="edit-field">${esc(e.value)}</textarea>`
        : `<input id="edit" data-key="edit-field" value="${esc(e.value)}">`
  const label = { SetTitle: 'Dokumenttitel', SetLanguage: 'Dokumentsprache', SetAltText: 'Alternativtext', SetHeadingLevel: 'Überschriftenebene', SetDisplayDocTitle: '' }[s.op._tag]
  const ai = s.op._tag === 'SetAltText' && state.ai.enabled ? `<button type="button" class="btn quiet" data-act="ai" data-key="ai" aria-describedby="ai-note">Entwurf vom Modell</button><p id="ai-note" class="muted small">Sendet ${esc(state.ai.sends)} an ${esc(state.ai.endpoint)}${state.ai.remote ? ' (externer Dienst)' : ' (lokal)'}. Kein PDF, keine Bilder.</p>` : ''
  return `<form class="inline-form" data-form="edit"><label for="edit">${label}</label>${field}<p class="muted small">Gespeichert als Ihre Fassung. Danach erneut übernehmen.</p><div class="row"><button class="btn primary" type="submit" data-key="edit-save">Speichern</button><button class="btn quiet" type="button" data-act="cancel" data-key="edit-cancel">Abbrechen</button>${ai}</div></form>`
}

function askForm(f: Finding) {
  const a = state.asking!
  return `<form class="inline-form" data-form="ask"><p class="kicker">Rückfrage an die Quelle</p><label for="q">Frage</label><textarea id="q" rows="2" data-key="q">${esc(a.question)}</textarea>
    <label for="ctx">Kontext für die antwortende Person</label><textarea id="ctx" rows="3" data-key="ctx">${esc(a.context)}</textarea>
    <p class="muted small">Seite ${(f.locator.page ?? 0) + 1} und die Erklärung «${esc(f.impact.slice(0, 80))}…» werden mitgegeben.</p>
    <div class="row"><button class="btn primary" type="submit" data-key="ask-save">Rückfrage erstellen</button><button class="btn quiet" type="button" data-act="cancel" data-key="ask-cancel">Abbrechen</button></div></form>`
}

// D · result
function resultSentence(r: BuildResult): string {
  const resolved = r.findings.filter(f => f.state._tag === 'Resolved').length
  const open = r.findings.filter(f => f.state._tag === 'Persisting' || f.state._tag === 'Detected').length
  const unverified = r.findings.filter(f => f.state._tag === 'Unverified' || f.state._tag === 'NotComparable').length
  return `${resolved} Verbesserung${resolved === 1 ? '' : 'en'} bestätigt · ${open} Barriere${open === 1 ? '' : 'n'} offen · ${unverified} ungeprüft`
}
function resultScreen() {
  if (state.running === 'build' || (!state.build && state.buildStages.length)) return `<section class="analyse"><p class="kicker">Kopie erstellen und prüfen</p><h1>${esc(latest()?.fileName)}</h1>${errorBox()}${stageList(state.buildStages)}${!state.running ? `<button type="button" class="btn" data-act="go" data-screen="review" data-key="back-review">${I.arrowL} Zurück zur Prüfung</button>` : ''}</section>`
  if (!state.build) return `<section class="analyse"><h1>Noch kein Ergebnis</h1>${errorBox()}<p class="lead">Übernehmen Sie mindestens eine Änderung und wählen Sie «Kopie erstellen und prüfen».</p><button type="button" class="btn" data-act="go" data-screen="review" data-key="back-review2">${I.arrowL} Zur Prüfung</button></section>`
  const r = state.build.result, b = state.build
  const v = 'error' in r.validation ? null : r.validation
  const verified = r.state._tag === 'VerifiedCopy'
  const resolved = r.findings.filter(f => f.state._tag === 'Resolved')
  const open = r.findings.filter(f => (f.state._tag === 'Persisting' || f.state._tag === 'Detected'))
  const unverified = r.findings.filter(f => f.state._tag === 'Unverified' || f.state._tag === 'NotComparable')
  const pending = latest()!.suggestions.filter(s => s.state._tag === 'Proposed' || s.state._tag === 'NeedsClarification')
  const source = r.findings.filter(f => f.repairClass === 'source-required' && f.state._tag !== 'Resolved')
  const fItem = (f: Finding) => `<li><strong>${esc(f.title)}</strong><span>${'evidence' in f.state ? esc(f.state.evidence) : 'reason' in f.state ? esc(f.state.reason) : ''}</span>${f.state._tag !== 'Resolved' ? `<em>${esc(f.nextAction)}</em>` : `<em class="mono">${esc('verifier' in f.state ? f.state.verifier : '')}</em>`}</li>`
  const block = (title: string, ic: string, items: string[], tone: string, empty: string) => `<section class="rblock tone-${tone}"><h2>${ic}${title}<span class="count">${items.length}</span></h2>${items.length ? `<ul>${items.join('')}</ul>` : `<p class="muted">${empty}</p>`}</section>`
  return `<section class="result">
    <div class="result-head"><p class="kicker">Ergebnis · ${new Date(r.createdAt).toLocaleString('de-CH')}</p>
      <h1>${verified ? 'Verifizierte Kopie erstellt' : r.copy ? 'Kopie nicht verifiziert' : 'Keine Kopie erstellt'}</h1>
      <p class="summary">${esc(resultSentence(r))}</p>
      ${!verified && r.state._tag === 'Draft' ? `<p class="error" role="alert">${I.alert}Nicht freigegeben: ${esc(r.state.reasons.join(' · '))}. Es wird keine verbesserte Datei angeboten.</p>` : ''}
      <p class="muted">Teilprüfung mit ${v ? `${esc(v.tool)} (${esc(v.profile)})` : 'ausgefallenem Prüfer, daher ohne unabhängigen Vergleich,'} und eigenen Erhaltungsprüfungen. ${v && !v.compliantAfter ? 'veraPDF meldet für die Kopie weiterhin Verstösse: Das Dokument erfüllt PDF/UA nicht vollständig.' : ''} Keine Aussage über gesetzliche Konformität.</p>
    </div>
    <div class="downloads">
      <a class="btn" href="/api/cases/${state.c!.id}/files/original/${r.original.sha256}" target="_blank" rel="noopener" data-key="dl-orig">${I.file} Original</a>
      ${verified ? `<a class="btn primary" href="/api/cases/${state.c!.id}/files/copy/${b.id}" data-act="downloaded" data-key="dl-copy">${I.download} Verbesserte Kopie</a>` : ''}
      <a class="btn" href="/api/cases/${state.c!.id}/files/report/${b.id}" target="_blank" rel="noopener" data-key="dl-report">${I.file} Bericht</a>
      <a class="btn" href="/api/cases/${state.c!.id}/files/evidence/${b.id}" data-key="dl-evidence">${I.download} Nachweis (JSON)</a>
    </div>
    <div class="rgrid">
      ${block('Bestätigte Verbesserungen', I.check, resolved.map(fItem), 'ok', 'Keine. Eine Zustimmung allein gilt nicht als Nachweis.')}
      ${block('Verbleibende Barrieren', I.alert, open.map(fItem), 'warn', 'Keine bekannten.')}
      ${v ? block('Verschlechterungen', I.alert, [...v.worse.map(d => `<li><strong>${esc(d.label)}</strong><span class="mono">Regel ${esc(d.rule)}: ${d.before} → ${d.after}</span><em>Ursache prüfen, Änderung zurücknehmen oder ergänzen</em></li>`), ...r.findings.filter(f => f.state._tag === 'New').map(fItem)], 'bad', 'Keine. veraPDF und die eigene Strukturanalyse melden nichts Neues.') : block('Verschlechterungen', I.alert, [], 'bad', 'Nicht vergleichbar: Die unabhängige Prüfung ist ausgefallen. Verschlechterungen sind nicht ausgeschlossen.')}
      ${block('Ungeprüft', I.info, unverified.map(fItem), 'info', 'Keine.')}
      ${block('Offene Entscheidungen', I.person, pending.map(s => `<li><strong>${esc(describeOp(s.op))}</strong><span>${s.state._tag === 'NeedsClarification' ? 'Rückfrage offen' : 'Nicht entschieden'}</span></li>`), 'open', 'Keine.')}
      ${block('In der Quelle beheben', I.source, source.map(f => `<li><strong>${esc(f.title)}</strong><em>${esc(f.nextAction)}</em></li>`), 'info', 'Nichts.')}
    </div>
    ${r.skipped.length ? `<p class="error" role="alert">${I.alert}Gewählt, aber nicht geschrieben: ${r.skipped.map(s => `${esc(describeOp(s.op))} (${esc(s.reason)})`).join(' · ')}</p>` : ''}
    ${v && v.unmasked.length ? `<p class="note">${I.info} Neu sichtbar: ${v.unmasked.map(d => esc(d.label)).join(', ')}. veraPDF prüft das erst, seit die Kopie XMP-Metadaten enthält. Der Mangel bestand schon im Original.</p>` : ''}
    <details class="evidence"><summary>Erhalt und Nachweis im Detail</summary>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Erhaltungsprüfungen"><table><caption class="sr-only">Erhaltungsprüfungen</caption><thead><tr><th scope="col">Prüfung</th><th scope="col">Ergebnis</th><th scope="col">Umfang</th></tr></thead><tbody>${r.preservation.map(p => `<tr><td>${esc(p.label)}</td><td class="tone-${p.status === 'passed' ? 'ok' : p.status === 'failed' ? 'bad' : 'info'}">${p.status === 'passed' ? 'Bestanden' : p.status === 'failed' ? 'Nicht bestanden' : 'Nicht geprüft'}</td><td>${esc(p.detail)}</td></tr>`).join('')}</tbody></table></div>
      <dl class="props"><dt>Original</dt><dd class="mono">${r.original.sha256} · unverändert: ${r.original.unchanged ? 'ja' : 'NEIN'}</dd><dt>Kopie</dt><dd class="mono">${esc(r.copy?.sha256 ?? '–')}</dd><dt>Geschrieben</dt><dd>${r.applied.map(a => esc(a.description)).join(' · ') || '–'}</dd><dt>Werkzeuge</dt><dd class="mono">${Object.values(r.tools).map(esc).join(' · ')}</dd></dl>
    </details>
    <p class="row"><button type="button" class="btn" data-act="go" data-screen="review" data-key="res-review">${I.arrowL} Entscheidungen ändern</button><button type="button" class="btn" data-act="go" data-screen="iterate" data-key="res-iter">Rückfragen und neue Fassung ${I.arrowR}</button></p>
    <p id="handed" class="muted"></p>
  </section>`
}

// E · iterate
function iterateScreen() {
  const c = state.c!
  const qs = c.questions
  const versions = c.versions
  const prev = versions.at(-2), cur = versions.at(-1)!
  const diff = prev ? compareVersions(prev.findings, cur.findings) : null
  const qItem = (q: Question) => {
    const v = versions.findIndex(x => x.sha256 === q.versionSha) + 1
    const f = versions.find(x => x.sha256 === q.versionSha)?.findings.find(x => x.id === q.findingId)
    const answering = state.answering?.qid === q.id
    return `<li class="question"><p class="kicker">Fassung ${v}${q.page !== undefined ? ` · Seite ${q.page + 1}` : ''} · ${esc(f?.title ?? q.findingId)}</p><h3>${esc(q.question)}</h3>${q.context ? `<p>${esc(q.context)}</p>` : ''}<p class="muted small">${esc(q.explanation)}</p>
      ${q.answer ? `<p class="state tone-ok">${I.check}<span>Beantwortet von ${esc(q.answer.by)}: ${esc(answerText(q.answer.answer))}</span></p>` : answering ? answerForm() : `<button type="button" class="btn" data-act="answer" data-id="${q.id}" data-key="ans-${q.id}">Antwort erfassen</button>`}</li>`
  }
  return `<section class="iterate">
    <div class="it-col"><p class="kicker">Rückfragen an die Quelle</p><h1>Fragen und Antworten</h1>${errorBox()}
      ${qs.length ? `<ul class="questions">${qs.map(qItem).join('')}</ul>` : '<p class="muted">Noch keine Rückfrage. Sie erstellen sie bei einem Befund mit «Autorin oder Autor fragen».</p>'}
      <p class="row"><a class="btn quiet" href="/api/cases/${c.id}/export" data-key="export">${I.download} Fall exportieren (JSON)</a></p>
    </div>
    <div class="it-col"><p class="kicker">Neue Fassung</p><h2>Überarbeitete Quelle erneut prüfen</h2>
      <p>Die neue Datei wird vollständig neu analysiert. Frühere Entscheidungen werden nicht übernommen. Sie bleiben im Verlauf sichtbar.</p>
      <label class="btn" for="version-file" data-key="version-label">Neue Fassung hochladen</label><input id="version-file" class="sr-only" type="file" accept="application/pdf,.pdf" data-key="version-file">
      ${diff ? `<section class="vdiff"><h3>Fassung ${versions.length - 1} → ${versions.length}</h3><p class="muted small">Vergleich der eigenen Analyse (Befund-ID). «Nicht mehr gefunden» ist kein Nachweis einer Reparatur.</p>
        <dl><div><dt>Nicht mehr gefunden</dt><dd>${diff.notFoundAgain.map(f => esc(f.title)).join('<br>') || '–'}</dd></div><div><dt>Weiterhin vorhanden</dt><dd>${diff.persisting.map(f => esc(f.title)).join('<br>') || '–'}</dd></div><div><dt>Neu</dt><dd>${diff.added.map(f => esc(f.title)).join('<br>') || '–'}</dd></div></dl></section>` : ''}
      <h3>Verlauf</h3><ol class="history">${[...c.history].reverse().slice(0, 30).map(h => `<li><span class="mono">${esc(new Date(h.at).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }))} · F${versions.findIndex(v => v.sha256 === h.versionSha) + 1}</span>${h.event === 'NewVersion' ? '' : `${esc(eventLabel(h.event))}: `}${esc(h.detail)}</li>`).join('') || '<li class="muted">Noch nichts entschieden.</li>'}</ol>
    </div>
  </section>`
}
const answerText = (a: Question['answer'] extends infer T ? T extends { answer: infer A } ? A : never : never) =>
  a._tag === 'Confirm' ? 'Vorschlag bestätigt' : a._tag === 'Correct' ? `Korrektur «${a.value}»` : a._tag === 'Decline' ? `Abgelehnt: ${a.reason}` : `Neue Quelle: ${a.note}`
const eventLabel = (e: string) => ({ Accept: 'Übernommen', Reject: 'Verworfen', Edit: 'Bearbeitet', AskAuthor: 'Rückfrage', Reopen: 'Wieder geöffnet', NewVersion: 'Neue Fassung', Answer: 'Antwort' } as Record<string, string>)[e] ?? e
function answerForm() {
  const a = state.answering!
  return `<form class="inline-form" data-form="answer"><label for="by">Antwort von</label><input id="by" data-key="by" value="${esc(a.by)}" placeholder="Name oder Rolle">
    <fieldset><legend>Antwort</legend>${([['Confirm', 'Vorschlag bestätigen'], ['Correct', 'Korrigieren'], ['Decline', 'Begründet ablehnen'], ['NewSource', 'Neue Quelle folgt']] as const).map(([k, l]) => `<label class="radio"><input type="radio" name="kind" value="${k}" data-key="kind-${k}" ${a.kind === k ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
    ${a.kind !== 'Confirm' ? `<label for="atext">${a.kind === 'Correct' ? 'Korrigierter Wert' : a.kind === 'Decline' ? 'Begründung' : 'Notiz'}</label><input id="atext" data-key="atext" value="${esc(a.text)}">` : ''}
    <p class="muted small">Die Antwort ist kein Freigabeentscheid. Die Redaktion entscheidet danach.</p>
    <div class="row"><button class="btn primary" type="submit" data-key="ans-save">Antwort speichern</button><button class="btn quiet" type="button" data-act="cancel" data-key="ans-cancel">Abbrechen</button></div></form>`
}

// ---------- canvases ----------

const docs = new Map<string, Promise<pdfjs.PDFDocumentProxy>>()
const loadDoc = (src: string) => { if (!docs.has(src)) docs.set(src, pdfjs.getDocument({ url: src, isEvalSupported: false }).promise); return docs.get(src)! }
let paintToken = 0
async function paintPages() {
  const token = ++paintToken
  const v = latest()
  if (!v || !state.c) return
  const src = `/api/cases/${state.c.id}/files/original/${v.sha256}`
  const canvases = [...app.querySelectorAll<HTMLCanvasElement>('canvas[data-page], canvas[data-crop]')]
  if (!canvases.length) return
  try {
    const doc = await loadDoc(src)
    for (const cv of canvases) {
      if (token !== paintToken) return
      const crop = cv.dataset.crop !== undefined
      const page = await doc.getPage(Number(crop ? cv.dataset.crop : cv.dataset.page) + 1)
      const base = page.getViewport({ scale: 1 })
      const dpr = window.devicePixelRatio || 1
      if (crop) {
        const box = JSON.parse(cv.dataset.box || 'null') as { x: number; y: number; w: number; h: number } | null
        if (!box) continue
        const scale = Math.min(3, 320 / Math.max(box.w + 24, 1)) * dpr
        const vp = page.getViewport({ scale })
        const full = document.createElement('canvas'); full.width = vp.width; full.height = vp.height
        await page.render({ canvasContext: full.getContext('2d')!, viewport: vp }).promise
        const pad = 12
        const sx = Math.max(0, (box.x - pad) * scale), sy = Math.max(0, (box.y - pad) * scale), sw = (box.w + pad * 2) * scale, sh = (box.h + pad * 2) * scale
        cv.width = sw; cv.height = sh; cv.style.width = `${sw / dpr}px`
        cv.getContext('2d')!.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh)
      } else {
        const cssWidth = cv.parentElement!.clientWidth
        const scale = (cssWidth / base.width) * dpr
        const vp = page.getViewport({ scale })
        cv.width = vp.width; cv.height = vp.height
        await page.render({ canvasContext: cv.getContext('2d')!, viewport: vp }).promise
      }
    }
  } catch { /* the page image is optional; every decision works without it */ }
}

// ---------- events ----------

app.addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
  if (!el) return
  const act = el.dataset.act!
  const f = selectedFinding()
  const s = f ? suggestionFor(f) : undefined
  if (act !== 'downloaded') e.preventDefault()
  switch (act) {
    case 'home': state.screen = 'open'; state.c = null; state.build = null; state.stages = []; state.buildStages = []; state.error = null; location.hash = ''; void api<State['recent']>('/api/cases').then(r => { state.recent = r; render() }); render(); focusMain(); break
    case 'go': state.screen = el.dataset.screen as Screen; state.error = null; render(); focusMain(); break
    case 'example': void analyseFile(null, true); break
    case 'open-case': void openCase(el.dataset.id!).then(render); break
    case 'select': state.error = null; state.selected = el.dataset.id!; state.editing = null; state.rejecting = null; state.asking = null; state.compare = 'selected'; { const fx = selectedFinding(); if (fx?.locator.page !== undefined) state.page = fx.locator.page } if (window.matchMedia('(max-width: 900px)').matches) { state.pane = 'decide'; pendingFocus = 'decide-h' } render(); break
    case 'pane': state.pane = el.dataset.pane as Pane; render(); break
    case 'compare': state.compare = el.dataset.mode as State['compare']; render(); announce(state.compare === 'preview' ? 'Rechte Spalte zeigt den Vorschlag als hypothetische Vorschau' : 'Rechte Spalte zeigt die gewählte Fassung'); break
    case 'page': state.page = Math.max(0, state.page + Number(el.dataset.d)); render(); break
    case 'zoom': state.zoom = Math.min(2.5, Math.max(0.5, state.zoom + Number(el.dataset.d))); render(); break
    case 'accept': if (s) void decide(s, { _tag: 'Accept' }, `${f!.title}: übernommen`, 'reopen'); break
    case 'reopen': if (s) void decide(s, { _tag: 'Reopen' }, `${f!.title}: wieder offen`, 'accept'); break
    case 'edit': if (s) { state.editing = { id: s.id, value: opValue(s.op) }; state.rejecting = null; render(); document.getElementById('edit')?.focus() } break
    case 'reject': if (s) { state.rejecting = { id: s.id, reason: '' }; state.editing = null; render(); document.getElementById('reason')?.focus() } break
    case 'ask': if (f) { state.asking = { findingId: f.id, question: f.question, context: '' }; render(); document.getElementById('q')?.focus() } break
    case 'answer': state.answering = { qid: el.dataset.id!, by: '', kind: 'Confirm', text: '' }; render(); document.getElementById('by')?.focus(); break
    case 'cancel': state.editing = null; state.rejecting = null; state.asking = null; state.answering = null; render(); break
    case 'build': void build(); break
    case 'ai': if (f) void aiSuggest(f); break
    case 'downloaded': { const h = document.getElementById('handed'); if (h) h.textContent = 'Stand: Kopie ausgegeben. Veröffentlichung und erneute Prüfung der veröffentlichten Fassung stehen aus.' } break
  }
})

app.addEventListener('submit', e => {
  e.preventDefault()
  const form = (e.target as HTMLFormElement).dataset.form
  const f = selectedFinding()
  const s = f ? suggestionFor(f) : undefined
  if (form === 'edit' && s) {
    const value = (document.getElementById('edit') as HTMLInputElement).value.trim()
    if (!value) { state.error = 'Bitte einen Wert eintragen'; render(); return }
    const op: ChangeOp = s.op._tag === 'SetHeadingLevel' ? { ...s.op, to: Number(value.slice(1)) } : s.op._tag === 'SetDisplayDocTitle' ? s.op : { ...s.op, value }
    void decide(s, { _tag: 'Edit', op }, `${f!.title}: als Ihre Fassung gespeichert. Bitte erneut übernehmen.`, 'accept')
  }
  if (form === 'reject' && s) void decide(s, { _tag: 'Reject', reason: (document.getElementById('reason') as HTMLInputElement).value.trim() || 'Ohne Begründung' }, `${f!.title}: verworfen. Der Befund bleibt offen.`, 'reopen')
  if (form === 'ask') { state.asking = { ...state.asking!, question: (document.getElementById('q') as HTMLTextAreaElement).value, context: (document.getElementById('ctx') as HTMLTextAreaElement).value }; void ask() }
  if (form === 'answer') {
    const a = state.answering!
    a.by = (document.getElementById('by') as HTMLInputElement).value.trim()
    a.text = (document.getElementById('atext') as HTMLInputElement | null)?.value.trim() ?? ''
    if (!a.by) { state.error = 'Bitte angeben, wer antwortet'; render(); return }
    void answer()
  }
})

app.addEventListener('change', e => {
  const t = e.target as HTMLInputElement
  if (t.id === 'file' && t.files?.[0]) void analyseFile(t.files[0])
  if (t.id === 'version-file' && t.files?.[0]) void analyseFile(t.files[0], false, state.c!.id)
  if (t.name === 'kind' && state.answering) { state.answering.by = (document.getElementById('by') as HTMLInputElement).value; state.answering.kind = t.value as NonNullable<State['answering']>['kind']; render(); document.querySelector<HTMLInputElement>(`[data-key="kind-${t.value}"]`)?.focus() }
})

app.addEventListener('dragover', e => { const d = (e.target as HTMLElement).closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over') } })
app.addEventListener('dragleave', e => (e.target as HTMLElement).closest('[data-drop]')?.classList.remove('over'))
app.addEventListener('drop', e => { const d = (e.target as HTMLElement).closest('[data-drop]'); if (!d) return; e.preventDefault(); const file = e.dataTransfer?.files[0]; if (file) void analyseFile(file) })

document.addEventListener('keydown', e => {
  if (state.screen !== 'review' || (e.target as HTMLElement).closest('input, textarea, select')) return
  if (e.key === 'j' || e.key === 'k') {
    const list = orderedFindings(), i = list.findIndex(x => x.id === selectedFinding()?.id)
    const next = list[Math.min(list.length - 1, Math.max(0, i + (e.key === 'j' ? 1 : -1)))]
    if (next) { state.selected = next.id; if (next.locator.page !== undefined) state.page = next.locator.page; render(); app.querySelector<HTMLElement>(`[data-key="f-${CSS.escape(next.id)}"]`)?.focus() }
  }
})
let resizeTimer = 0
window.addEventListener('resize', () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(() => void paintPages(), 150) })

void boot()
