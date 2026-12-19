// pdf-check UI. One state object, one render function, delegated events.
// Screens: Öffnen → Analyse → Prüfen → Ergebnis → Rückfragen. Review rules live in review-model.ts,
// interface primitives in primitives.ts; this file owns state, server calls and screen composition.
import './styles.css'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { counts, describeOp, isApproved, compareVersions } from '../domain/decisions.ts'
import { opDigest, type ChangeOp, type Finding, type Question, type ReviewCase, type Suggestion, type Version } from '../domain/model.ts'
import type { Analysis, Stage } from '../engine/analyse.ts'
import type { BuildResult, BuildStage } from '../engine/build.ts'
import { BrandMark, Button, Comparison, FindingRow, I, IconButton, Mark, Material, Notification, SegmentedControl, Sheet, StatusIndicator, Toolbar, esc } from './primitives.ts'
import { answerSignal, documentSignal, findingSignal, preservationSignal, reviewSignal, stageSignal, type Signal } from './signals.ts'
import {
  FILTERS, affected, byPlace, placeKey, placeLabel, summarySentence, categoryLabel, categoryOf, certainty, headingChain, matches, nextOpen, ordered, reviewStatus, skippedLevels,
  statusText, tally, visibleChange, type Filter, type ReviewStatus,
} from './review-model.ts'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

// ---------- preferences (local only) ----------

type Prefs = { theme: 'system' | 'light' | 'dark'; surfaces: 'glass' | 'solid'; shortcuts: boolean; list: boolean; inspector: boolean }
const PREFS_KEY = 'pdfcheck.prefs.v2'
// v2 starts with the list closed (document first); theme, surfaces, shortcuts and inspector carry over from v1.
const prefs: Prefs = { theme: 'system', surfaces: 'glass', shortcuts: true, list: false, inspector: true, ...(() => {
  try {
    const v2 = localStorage.getItem(PREFS_KEY)
    if (v2) return JSON.parse(v2) as Partial<Prefs>
    const { list: _drop, ...v1 } = JSON.parse(localStorage.getItem('pdfcheck.prefs.v1') ?? '{}') as Partial<Prefs>
    return v1
  } catch { return {} }
})() }
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* private mode: preferences last for this visit */ } applyPrefs() }
function applyPrefs() {
  const root = document.documentElement
  if (prefs.theme === 'system') delete root.dataset.theme; else root.dataset.theme = prefs.theme
  root.dataset.surfaces = prefs.surfaces
}
applyPrefs()

// ---------- state ----------

type Screen = 'open' | 'analyse' | 'review' | 'result' | 'iterate'
type SheetName = null | 'list' | 'inspector' | 'prefs'
type State = {
  screen: Screen
  ai: { enabled: boolean; reason?: string; model?: string; endpoint?: string; remote?: boolean; sends?: string }
  recent: ReadonlyArray<{ id: string; title: string; versions: number; addedAt: string }>
  stages: ReadonlyArray<Stage>
  buildStages: ReadonlyArray<BuildStage>
  running: null | 'analyse' | 'build'
  runTitle: string
  localPreview: string | null
  c: ReviewCase | null
  analyses: Record<string, Analysis>
  selected: string | null
  page: number
  zoom: number | 'fit'
  view: 'page' | 'structure'
  filter: Filter
  query: string
  deferred: Set<string>
  /** The reviewer's own judgement on a place without a proposal. Local note only: changes no state and verifies nothing. */
  noted: Map<string, 'ok' | 'issue'>
  editing: { id: string; value: string } | null
  rejecting: { id: string; reason: string } | null
  asking: { findingId: string; question: string; context: string } | null
  answering: { qid: string; by: string; kind: 'Confirm' | 'Correct' | 'Decline' | 'NewSource'; text: string } | null
  build: { id: string; result: BuildResult } | null
  error: string | null
  sheet: SheetName
  sheetReturn: string | null
  aiDraft: { findingId: string; text: string; origin: string } | null
}
const state: State = {
  screen: 'open', ai: { enabled: false }, recent: [], stages: [], buildStages: [], running: null, runTitle: '', localPreview: null, c: null, analyses: {},
  selected: null, page: 0, zoom: 'fit', view: 'page', filter: 'all', query: '', deferred: new Set(), noted: new Map(), editing: null, rejecting: null, asking: null, answering: null,
  build: null, error: null, sheet: null, sheetReturn: null, aiDraft: null,
}

const app = document.getElementById('app')!
const live = document.getElementById('live')!
const announce = (msg: string) => { live.textContent = ''; window.setTimeout(() => { live.textContent = msg }, 40) }
const narrowQuery = window.matchMedia('(max-width: 819px)')
const narrow = () => narrowQuery.matches
// Below 1100 px there is room for the page and one panel: list and explanation take turns, the last one opened wins.
const tightQuery = window.matchMedia('(max-width: 1099px)')
let tightPrefer: 'list' | 'inspector' = 'inspector'
const listShown = () => !narrow() && prefs.list && !(tightQuery.matches && prefs.inspector && tightPrefer === 'inspector')
const inspectorShown = () => !narrow() && prefs.inspector && !(tightQuery.matches && prefs.list && tightPrefer === 'list')
/** Show a panel and make it the one that stays when space is short. */
function showPanel(p: 'list' | 'inspector') { tightPrefer = p; if (!prefs[p]) { prefs[p] = true; savePrefs() } }
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
const items = () => ordered(latest()?.findings ?? []).map(f => ({ f, s: suggestionFor(f) }))
const orderedFindings = (): ReadonlyArray<Finding> => items().map(x => x.f)
const selectedFinding = (): Finding | null => orderedFindings().find(f => f.id === state.selected) ?? orderedFindings()[0] ?? null
const deferKey = () => `pdfcheck.deferred.${state.c?.id}.${latest()?.sha256}`
function loadDeferred() {
  try { state.deferred = new Set(JSON.parse(localStorage.getItem(deferKey()) ?? '[]') as string[]) } catch { state.deferred = new Set() }
  try { state.noted = new Map(JSON.parse(localStorage.getItem(`${deferKey()}.noted`) ?? '[]') as Array<[string, 'ok' | 'issue']>) } catch { state.noted = new Map() }
}
function saveNoted() { try { localStorage.setItem(`${deferKey()}.noted`, JSON.stringify([...state.noted])) } catch { /* visit only */ } }
const NOTE_LABEL = { ok: 'Ihre Notiz: in Ordnung', issue: 'Ihre Notiz: bleibt offen' } as const
/** Status line with the reviewer's note appended, so list, marker and inspector say the same thing. */
const statusLine = (f: Finding, s: Suggestion | undefined) => { const n = !s ? state.noted.get(f.id) : undefined; return statusText(f, s, state.deferred.has(f.id)) + (n ? ` · ${NOTE_LABEL[n]}` : '') }
function saveDeferred() { try { localStorage.setItem(deferKey(), JSON.stringify([...state.deferred])) } catch { /* visit only */ } }

const rowSignal = (f: Finding, s: Suggestion | undefined): Signal => !s && state.noted.has(f.id) ? 'checked' : reviewSignal(reviewStatus(f, s), state.deferred.has(f.id))

/** Open findings come from the last verified check of this version when there is one, otherwise from the analysis. */
function currentBuild(v: Version): { result: BuildResult; stale: boolean } | null {
  const b = state.build
  if (!b || b.result.original.sha256 !== v.sha256) return null
  const stale = state.c!.history.some(h => h.versionSha === v.sha256 && h.at > b.result.createdAt)
  return { result: b.result, stale }
}
const DOC_STATE: Record<Version['state']['_tag'], string> = {
  Original: 'Original unverändert',
  Draft: 'Entwurf, nicht freigegeben',
  VerifiedCopy: 'Kopie nachgeprüft',
  Blocked: 'Gesperrt, keine Kopie',
  PublishedRechecked: 'Veröffentlicht und nachgeprüft',
}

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
    state.c = r.case; state.analyses = r.analyses; state.screen = 'review'; state.selected = null; state.build = null; state.page = 0; state.view = 'page'
    loadDeferred()
    showFirstPlace()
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
  // The chosen file is shown at once from this computer's memory, before the server finishes.
  // Bytes go to PDF.js directly, so no blob URL and no change to the content security policy.
  if (state.localPreview) docs.delete(state.localPreview)
  state.localPreview = file ? `local:${Date.now()}` : null
  if (file && state.localPreview) docs.set(state.localPreview, file.arrayBuffer().then(b => pdfjs.getDocument({ data: new Uint8Array(b), isEvalSupported: false }).promise))
  render(); focusMain()
  const path = versionOf ? `/api/cases/${versionOf}/versions?name=${encodeURIComponent(file!.name)}` : example ? '/api/example' : `/api/cases?name=${encodeURIComponent(file!.name)}`
  try {
    await runStream(path, { method: 'POST', ...(file ? { body: file } : {}) }, e => {
      if (e.type === 'stage') { state.stages = [...state.stages, e.stage as Stage]; announce(`${(e.stage as Stage).label}: ${(e.stage as Stage).status === 'done' ? 'erledigt' : (e.stage as Stage).status === 'failed' ? 'nicht möglich' : 'übersprungen'}`); render() }
      else if (e.type === 'case') { const c = e.case as ReviewCase; state.c = c; state.analyses = { ...state.analyses, [c.versions.at(-1)!.sha256]: e.analysis as Analysis }; location.hash = `fall=${c.id}` }
      else if (e.type === 'error') state.error = String(e.message)
    })
  } catch (e) { state.error = (e as Error).message }
  state.running = null; state.selected = null; state.build = null; state.page = 0; state.view = 'page'; state.filter = 'all'; state.query = ''
  if (state.c) { loadDeferred(); showFirstPlace() }
  const v = latest()
  // Straight to the document: the first look is the page with its marked places, not a list of steps.
  // The steps stay one click away under «Analyse».
  if (v && !state.error && v.state._tag !== 'Blocked') { state.screen = 'review'; pendingFocus = 'sum-h'; window.scrollTo(0, 0) }
  render()
  // Focus lands on the summary sentence, which the screen reader reads; the announcement stays short.
  if (v && !state.error) announce(v.state._tag === 'Blocked' ? 'Analyse beendet. Die Datei kann nicht verändert werden.' : 'Analyse beendet.')
}

let pendingFocus: string | null = null
async function decide(s: Suggestion, decision: { _tag: string; [k: string]: unknown }, msg: string, focusAfter: string) {
  try {
    // The digest names exactly the change shown here; the server refuses if it changed meanwhile.
    state.c = await api<ReviewCase>(`/api/cases/${state.c!.id}/decisions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionSha: latest()!.sha256, suggestionId: s.id, decision, digest: opDigest(s.op) }) })
    state.editing = null; state.rejecting = null; state.error = null
    if (decision._tag !== 'Reopen') { state.deferred.delete(s.findingId); saveDeferred() }
    pendingFocus = focusAfter
    settleId = s.findingId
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
  state.error = null; state.buildStages = []; state.running = 'build'; state.screen = 'result'; state.build = null; state.sheet = null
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
  else { state.error = r.reason ?? 'Kein Entwurf' }
  render()
}

/** Opening a case shows the page of the first place, so its highlight is the first thing seen. */
function showFirstPlace() { const p = selectedFinding()?.locator.page; if (p !== undefined) { state.page = p; state.view = 'page' } }
function select(id: string, opts: { focus?: string; openSheet?: boolean } = {}) {
  state.error = null; state.selected = id; state.editing = null; state.rejecting = null; state.asking = null
  const f = selectedFinding()
  if (f?.locator.page !== undefined) { state.page = f.locator.page; state.view = 'page' } else state.view = 'structure'
  if (narrow() && opts.openSheet) { state.sheet = 'inspector'; state.sheetReturn ??= 'm-current'; pendingFocus = 'decide-h' }
  else if (opts.focus) pendingFocus = opts.focus
  scrollToHighlight = true
  render()
  if (f) announce(`${f.title}. ${statusLine(f, suggestionFor(f))}.`)
}
function step(d: 1 | -1) {
  const list = orderedFindings(), i = list.findIndex(x => x.id === selectedFinding()?.id)
  const next = list[Math.min(list.length - 1, Math.max(0, i + d))]
  // Focus follows to a control that exists: the list row when the list is open, else the inspector's own step button.
  if (!next || next.id === selectedFinding()?.id) return
  const ni = list.indexOf(next), atEdge = d > 0 ? ni >= list.length - 1 : ni <= 0
  const own = state.sheet === 'list' || listShown() ? `f-${next.id}` : null
  const button = narrow() ? (d > 0 ? 'm-next' : 'm-prev') : atEdge ? 'decide-h' : (d > 0 ? 'next-f' : 'prev-f')
  // Keyboard stepping with the explanation hidden brings it back, so focus always has a place to land.
  if (!own && !narrow() && !inspectorShown()) showPanel('inspector')
  select(next.id, { focus: own ?? (state.sheet === 'inspector' ? 'decide-h' : button) })
}
function goNextOpen() {
  const id = nextOpen(items(), selectedFinding()?.id ?? null, state.deferred)
  if (id && !narrow() && !inspectorShown()) showPanel('inspector')
  // On the phone the explanation opens as its sheet, also from inside the list sheet.
  if (id) select(id, { focus: 'decide-h', openSheet: narrow() })
  else {
    const v = latest(), canBuild = !!v && counts(v).approved > 0, deferred = items().some(x => reviewStatus(x.f, x.s) === 'open' && state.deferred.has(x.f.id))
    const anyProposal = items().some(x => x.s && reviewStatus(x.f, x.s) !== 'manual')
    announce(`Keine offenen Befunde mehr${deferred ? ' ausser zurückgestellten' : ''}. ${canBuild ? 'Sie können die Kopie erstellen.' : anyProposal ? 'Übernehmen Sie mindestens einen Vorschlag, um eine Kopie zu erstellen.' : 'Für dieses PDF gibt es keine Vorschläge zum Übernehmen. Die Stellen werden in der Quelle behoben; Rückfragen gehen an die Autorin oder den Autor.'}`)
    if (canBuild) {
      // The summary above the page offers the build once nothing is open; with deferred ones left, the list does.
      if (!deferred) { state.sheet = null; state.view = 'page' }
      else if (narrow()) { state.sheet = 'list'; state.sheetReturn = 'm-list' } else if (!listShown()) showPanel('list')
      pendingFocus = deferred ? 'build' : 'sum-build'; render()
    }
  }
}
function openSheet(name: Exclude<SheetName, null>, from: string) { state.sheet = name; state.sheetReturn = from; pendingFocus = name === 'inspector' ? 'decide-h' : `${name}-sheet-first`; render() }
function closeSheet() { const back = state.sheetReturn; state.sheet = null; state.sheetReturn = null; pendingFocus = back; render() }

// ---------- rendering ----------

let lastFocusKey: string | null = null
// Sheets animate in only when they open, not on every re-render (a replayed fade made the sheet flash on each decision).
let renderedSheet: SheetName = null, sheetEnter = false
// The finding whose decision just changed: its mark settles in once.
let settleId: string | null = null
let showAllRecent = false
let scrollToHighlight = false
function render() {
  const active = document.activeElement as HTMLElement | null
  lastFocusKey = active?.dataset.key ?? lastFocusKey
  const scrollers = [...app.querySelectorAll<HTMLElement>('[data-scroll]')].map(el => [el.dataset.scroll!, el.scrollTop, el.scrollLeft] as const)
  const sheetOpen = state.sheet !== null
  sheetEnter = sheetOpen && state.sheet !== renderedSheet
  renderedSheet = state.sheet
  // The backdrop reads the screen: photography is prominent when opening, subtle in review, deliberate at completion.
  document.body.dataset.screen = state.screen
  app.innerHTML = `${header()}<main id="main" tabindex="-1" class="screen screen-${state.screen}" ${sheetOpen ? 'inert' : ''}>${screen()}</main>${sheetOpen ? sheetLayer() : ''}`
  for (const [k, top, left] of scrollers) { const el = app.querySelector<HTMLElement>(`[data-scroll="${k}"]`); if (el) { el.scrollTop = top; el.scrollLeft = left } }
  travelThumbs()
  if (settleId) { for (const m of app.querySelectorAll(`[data-key="f-${CSS.escape(settleId)}"] .mark${selectedFinding()?.id === settleId ? ', .insp-head .status .mark' : ''}`)) m.classList.add('settle'); settleId = null }
  const db = app.querySelector<HTMLElement>('.sheet-inspector .decision-bar')
  if (db) app.querySelector<HTMLElement>('.sheet-body')?.style.setProperty('--db-h', `${db.offsetHeight + 36}px`)
  const had = !!active && active !== document.body
  const want = pendingFocus ?? lastFocusKey
  pendingFocus = null
  const el = want ? app.querySelector<HTMLElement>(`[data-key="${CSS.escape(want)}"]`) : null
  // Keep focus where the person was; if that control is gone, move to the decision heading or main.
  if (el && (had || want !== lastFocusKey)) el.focus({ preventScroll: !el.closest('.inspector, .sheet') })
  else if (had && document.activeElement === document.body) (app.querySelector<HTMLElement>('[data-key="decide-h"]') ?? document.getElementById('main'))?.focus({ preventScroll: true })
  void paintPages()
}
// Segmented thumbs: the markup always carries the new index; start from the old one so the thumb travels.
const thumbAt = new Map<string, string>()
function travelThumbs() {
  const moving: HTMLElement[] = []
  for (const el of app.querySelectorAll<HTMLElement>('[data-seg]')) {
    const key = el.dataset.seg!, next = el.style.getPropertyValue('--i'), prev = thumbAt.get(key)
    thumbAt.set(key, next)
    if (prev !== undefined && prev !== next) { el.style.setProperty('--i', prev); moving.push(el) }
  }
  if (!moving.length) return
  void app.offsetWidth
  for (const el of moving) el.style.setProperty('--i', thumbAt.get(el.dataset.seg!)!)
}
const focusMain = () => window.setTimeout(() => document.getElementById('main')?.focus(), 0)

function header() {
  const v = latest()
  const steps: ReadonlyArray<[Screen, string]> = [['analyse', 'Analyse'], ['review', 'Prüfen'], ['result', 'Ergebnis'], ['iterate', 'Rückfragen']]
  const enabled = (s: Screen) => (!!state.c && !state.running) || s === state.screen
  const inCase = !!v && state.screen !== 'open'
  const docText = v ? DOC_STATE[v.state._tag] : ''
  const open = v ? items().filter(x => reviewStatus(x.f, x.s) === 'open' && !state.deferred.has(x.f.id)).length : 0
  const parked = v ? items().filter(x => reviewStatus(x.f, x.s) === 'open' && state.deferred.has(x.f.id)).length : 0
  return `<header class="topbar" ${state.sheet ? 'inert' : ''}>${Material('bar', `
    <a class="brand" href="#" data-act="home" data-key="home">${BrandMark}<span class="brand-name">pdf-check</span></a>
    ${inCase ? `<div class="doc-title"><p class="doc-name" title="${esc(v.fileName)}">${esc(v.fileName)}</p><p class="doc-sub"><span class="num">Fassung ${state.c!.versions.length}</span> · <span class="num">${(v.bytes / 1024).toFixed(0)} KB</span> · <span class="doc-state" data-signal="${documentSignal(v.state._tag)}">${esc(docText)}</span></p></div>` : '<div class="doc-title"></div>'}
    ${inCase ? `<nav class="steps" aria-label="Arbeitsschritte"><ol style="--i:${Math.max(0, steps.findIndex(([s]) => s === state.screen))};--n:${steps.length}" data-seg="steps">${steps.map(([s, label]) => `<li><button type="button" data-act="go" data-screen="${s}" data-key="step-${s}" ${state.screen === s ? 'aria-current="step"' : ''} ${enabled(s) ? '' : 'disabled'}><span class="step-label">${label}</span>${s === 'review' && (open || parked) && v?.state._tag !== 'Blocked' ? `<span class="step-count"><span class="sr-only">, </span><span class="num">${open}</span><span class="step-word"> offen</span>${parked ? `<span class="step-parked"><span class="sr-only">, </span>${Mark('deferred')}<span class="num">${parked}</span><span class="sr-only"> zurückgestellt</span></span>` : ''}</span>` : ''}</button></li>`).join('')}</ol></nav>` : ''}
    <div class="bar-end">
      ${state.screen === 'review' && !narrow() && v?.state._tag !== 'Blocked' ? IconButton({ icon: 'sidebar', label: 'Befundliste', act: 'toggle-panel', key: 'tg-list', pressed: listShown(), data: { panel: 'list' } }) + IconButton({ icon: 'inspector', label: 'Erklärung und Entscheidung', act: 'toggle-panel', key: 'tg-inspector', pressed: inspectorShown(), data: { panel: 'inspector' } }) : ''}
      ${IconButton({ icon: 'gear', label: 'Darstellung und Tastenkürzel', act: 'prefs', key: 'prefs' })}
    </div>`, { class: 'topbar-inner' })}</header>`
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

function errorBox() { return state.error ? Notification({ tone: 'bad', text: state.error }) : '' }

// A · open
function openScreen() {
  const aiText = state.ai.enabled ? state.ai.remote ? `Optional, nur nach Ihrer Bestätigung: ${state.ai.sends} an ${state.ai.endpoint}.` : `Optional und lokal (${state.ai.model}).` : 'Aus. Alle Prüfungen laufen regelbasiert.'
  return `<div class="open">
    <section class="open-main" aria-labelledby="open-h">
      <h1 id="open-h">PDF prüfen</h1>
      <p class="lead">Barrieren im PDF finden, Vorschläge prüfen, selbst entscheiden. Das Original bleibt unverändert.</p>
      ${errorBox()}
      <div class="drop" data-drop>
        <div class="drop-sheet" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="drop-actions">
          <label class="btn btn-primary btn-large" for="file" data-key="file-label">${I.doc}<span>PDF auswählen</span></label><input id="file" class="sr-only" type="file" accept="application/pdf,.pdf" data-key="file">
          <button type="button" class="btn btn-secondary btn-large" data-act="example" data-key="example"><span>Beispiel öffnen</span></button>
        </div>
        <p class="drop-hint">oder PDF hierher ziehen · bis 40 MB</p>
      </div>
      <ul class="trust" aria-label="Datenschutz">
        <li>${I.local}<div><strong>Lokal</strong><span>PDF und Ergebnisse bleiben auf diesem Rechner.</span></div></li>
        <li>${I.noAccount}<div><strong>Ohne Konto</strong><span>Keine Anmeldung, keine Nutzungsdaten.</span></div></li>
        <li>${I.sparkle}<div><strong>KI</strong><span>${esc(aiText)}</span></div></li>
      </ul>
    </section>
    <div class="plate plate-summit open-plate" aria-hidden="true"></div>
    ${state.recent.length ? `<section class="recent" aria-labelledby="recent-h"><h2 id="recent-h">Zuletzt geprüft</h2><ul class="grouped">${state.recent.slice(0, showAllRecent ? state.recent.length : 3).map(r => `<li><button type="button" class="recent-row" data-act="open-case" data-id="${esc(r.id)}" data-key="recent-${esc(r.id)}">${I.doc}<span class="recent-text"><span class="recent-title">${esc(r.title)}</span><span class="recent-meta">${r.versions} Fassung${r.versions > 1 ? 'en' : ''} · ${esc(r.addedAt ? new Date(r.addedAt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }) : '')}</span></span>${I.chevronR}</button></li>`).join('')}</ul>${state.recent.length > 3 && !showAllRecent ? Button({ label: `Alle anzeigen (${state.recent.length})`, act: 'recent-all', key: 'recent-all', kind: 'plain' }) : ''}</section>` : ''}
  </div>`
}

// B · analyse
const STAGE_LABEL: Record<string, string> = { done: 'Erledigt', failed: 'Nicht möglich', skipped: 'Übersprungen' }
function stageList(list: ReadonlyArray<Stage | BuildStage>) {
  return `<ol class="stages">${list.map((s, i) => `<li class="st-${s.status}"><span class="st-i">${s.status === 'done' ? `<span class="st-n num" aria-hidden="true">${i + 1}</span>` : Mark(stageSignal(s.status))}</span><div><strong>${esc(s.label)}</strong><span class="st-s">${STAGE_LABEL[s.status]}</span><p>${esc(s.detail)}</p></div></li>`).join('')}${state.running ? `<li class="st-run"><span class="st-i"><span class="spin" aria-hidden="true"></span></span><div><strong>Nächster Schritt läuft</strong><p>Er erscheint hier, sobald er abgeschlossen ist.</p></div></li>` : ''}</ol>`
}
function analyseScreen() {
  const v = latest()
  // While running: the stages as they arrive. Afterwards: the stages saved with the analysis.
  const list = state.running === 'analyse' ? state.stages : analysis()?.stages ?? state.stages
  const done = !state.running && v && list.length
  const blocked = v?.state._tag === 'Blocked' ? v.state : null
  const previewSrc = state.running === 'analyse' ? state.localPreview : v && state.c ? `/api/cases/${state.c.id}/files/original/${v.sha256}` : null
  return `<div class="analyse">
    <div class="analyse-doc" aria-hidden="true">${previewSrc ? `<div class="paper paper-thumb"><canvas data-thumb="${esc(previewSrc)}"></canvas></div>` : '<div class="paper paper-thumb paper-empty"></div>'}</div>
    <section class="analyse-main" aria-labelledby="an-h">
      <p class="eyebrow">${state.running === 'analyse' ? 'Analyse läuft' : 'Analyse'}</p><h1 id="an-h">${esc(state.running === 'analyse' ? state.runTitle : v?.fileName ?? state.runTitle)}</h1>
      ${errorBox()}${stageList(list)}
      ${done && blocked ? blockedPanel(blocked) : ''}
      ${done && !blocked ? `<div class="analyse-next"><p><strong>${v.findings.length} Befunde</strong>, davon ${v.suggestions.length} mit Vorschlag.</p>${Button({ label: 'Befunde prüfen', act: 'go', key: 'to-review', kind: 'primary', trailing: 'arrowR', data: { screen: 'review' } })}</div>` : ''}
      ${!state.running && !v && state.error ? Button({ label: 'Andere Datei wählen', act: 'home', key: 'back-home' }) : ''}
    </section>
  </div>`
}
function blockedPanel(b: Extract<Version['state'], { _tag: 'Blocked' }>) {
  const label: Record<string, string> = { encrypted: 'Geschützt', signed: 'Signiert', malformed: 'Beschädigt', 'not-pdf': 'Kein PDF', scan: 'Scan', 'too-large': 'Zu gross', unsupported: 'Nicht unterstützt' }
  return `<section class="blocked" aria-labelledby="bl-h"><span class="blocked-icon" aria-hidden="true">${I.lock}</span><div class="blocked-body">${StatusIndicator('failed', `${label[b.category]} · keine Kopie`)}<h2 id="bl-h">Diese Datei wird nicht verändert.</h2><p>${esc(b.reason)}</p>
    <dl class="kv"><div><dt>Zuständig</dt><dd>${esc(b.responsible)}</dd></div><div><dt>Nächster Schritt</dt><dd>${esc(b.nextAction)}</dd></div><div><dt>Original</dt><dd>Unverändert gespeichert</dd></div></dl>
    <div class="row">${Button({ label: 'Neue Fassung hochladen', act: 'go', key: 'bl-iter', data: { screen: 'iterate' } })}${Button({ label: 'Andere Datei', act: 'home', key: 'bl-home', kind: 'plain' })}</div></div></section>`
}

// C · review
function reviewScreen() {
  const v = latest(), a = analysis()
  if (!v || !a) return `<div class="empty"><p class="lead">Kein Dokument geöffnet.</p>${Button({ label: 'PDF öffnen', act: 'home', key: 'empty-home', kind: 'primary' })}</div>`
  if (v.state._tag === 'Blocked') return `<div class="analyse"><section class="analyse-main">${blockedPanel(v.state)}</section></div>`
  const f = selectedFinding()
  const n = narrow()
  return `<div class="review ${listShown() ? 'has-list' : ''} ${inspectorShown() ? 'has-inspector' : ''}">
    ${listShown() ? `<nav class="findings-panel" aria-label="Befunde">${Material('panel', findingsList(v, f), { class: 'panel-inner' })}</nav>` : ''}
    <section class="stage" aria-label="Dokument">${documentViewport(a, f)}</section>
    ${inspectorShown() ? `<aside class="inspector" aria-label="Erklärung und Entscheidung">${Material('panel', f ? inspector(f, v, a) : '', { class: 'panel-inner' })}</aside>` : ''}
    ${n ? mobileBar(v, f) : ''}
  </div>`
}

/** One quiet line of counts, the only place the numbers appear. Zero categories are left out, except «offen». */
function progressTally(v: Version) {
  const t = tally(items())
  const c = counts(v)
  const deferred = items().filter(x => reviewStatus(x.f, x.s) === 'open' && state.deferred.has(x.f.id)).length
  const parts: ReadonlyArray<[Signal, number, string]> = [['open', t.open - deferred, 'offen'], ['deferred', deferred, 'zurückgestellt'], ['accepted', t.accepted, 'übernommen'], ['rejected', t.rejected, 'abgelehnt'], ['manual', t.manual, 'manuell']]
  return `<p class="tally">${parts.filter(([sig, n]) => n > 0 || sig === 'open').map(([sig, n, l]) => `<span class="tally-item" data-signal="${sig}">${Mark(sig)}<span><span class="num">${n}</span> ${l}</span></span>`).join('<span class="tally-sep" aria-hidden="true">·</span>')}<span class="sr-only">. ${Math.max(0, c.pendingDecisions - deferred)} Entscheidungen offen${deferred ? `, ${deferred} zurückgestellt` : ''}, ${c.openFindings} Befunde offen. Übernommen heisst noch nicht behoben: Das zeigt erst die Prüfung der Kopie.</span></p>`
}

function findingsList(v: Version, f: Finding | null) {
  const all = items()
  const shown = all.filter(x => matches(x.f, x.s, state.filter, state.query, state.deferred.has(x.f.id)))
  const b = currentBuild(v)
  const verdict = (id: string) => b && !b.stale ? b.result.findings.find(x => x.id === id)?.state._tag : undefined
  const groups = byPlace(shown).map(g => ({ id: placeKey(g.place), label: placeLabel(g.place), rows: g.rows }))
  return `<div class="list-head">
      <div class="search">${I.search}<label class="sr-only" for="q-find">Befunde durchsuchen</label><input id="q-find" type="search" data-key="q-find" placeholder="Suchen" value="${esc(state.query)}" autocomplete="off" aria-controls="finding-groups"></div>
      ${SegmentedControl({ label: 'Befunde filtern', act: 'filter', keyPrefix: 'flt', value: state.filter, options: FILTERS, cls: 'seg-small' })}
    </div>
    ${progressTally(v)}
    ${b?.stale ? `<p class="list-note">${Mark('unverified')}<span>Entscheidungen seit der letzten Kopie geändert. Ergebnisse gelten erst nach einer neuen Prüfung.</span></p>` : ''}
    <div class="list-body" id="finding-groups" data-scroll="list">
      <p class="sr-only" role="status">${shown.length} von ${all.length} Befunden angezeigt</p>
      ${groups.map(g => `<section class="group" aria-labelledby="g-${g.id}"><h2 id="g-${g.id}">${g.label}</h2><ul>${g.rows.map(x => {
        const vd = verdict(x.f.id)
        const extra = vd === 'Resolved' ? `${Mark('verified')}<span>in der Kopie behoben</span>` : vd === 'Persisting' ? `${Mark('warning')}<span>bleibt bestehen</span>` : ''
        return FindingRow({ id: x.f.id, title: x.f.title, status: statusLine(x.f, x.s), signal: rowSignal(x.f, x.s), extra, current: x.f.id === f?.id })
      }).join('')}</ul></section>`).join('')}
      ${!shown.length ? `<p class="list-empty">${all.length ? 'Keine Befunde für diese Auswahl.' : 'Keine Befunde in den geprüften Bereichen. Das ist keine Konformitätsbestätigung.'}</p>` : ''}
    </div>
    <div class="list-foot">${buildButton(v)}</div>`
}

function buildButton(v: Version) {
  const c = counts(v)
  const anyProposal = items().some(x => x.s && reviewStatus(x.f, x.s) !== 'manual')
  return `<p class="build-note" id="build-note">${c.approved ? `${c.approved} übernommene Änderung${c.approved > 1 ? 'en' : ''} werden in eine Kopie geschrieben und unabhängig geprüft.` : anyProposal ? 'Übernehmen Sie mindestens einen Vorschlag.' : 'Keine Vorschläge zum Übernehmen. Eine Kopie entsteht nur aus übernommenen Änderungen.'}</p>${Button({ label: 'Kopie erstellen und prüfen', act: 'build', key: 'build', kind: 'primary', disabled: !c.approved, describedby: 'build-note', trailing: 'arrowR' })}`
}

/** The counts behind the first-look sentence. */
function summaryCounts() {
  const all = items()
  const open = all.filter(x => reviewStatus(x.f, x.s) === 'open' && !state.deferred.has(x.f.id)).length
  const deferred = all.filter(x => reviewStatus(x.f, x.s) === 'open' && state.deferred.has(x.f.id)).length
  const manual = all.filter(x => reviewStatus(x.f, x.s) === 'manual' && !(!x.s && state.noted.has(x.f.id))).length
  // A proposal the reviewer can decide; one waiting on a question to the source counts as manual, not as a proposal.
  const proposals = all.filter(x => x.s && reviewStatus(x.f, x.s) !== 'manual').length
  const decided = all.filter(x => x.s && (reviewStatus(x.f, x.s) === 'accepted' || reviewStatus(x.f, x.s) === 'rejected')).length
  return { open, deferred, manual, proposals, decided, total: all.length }
}

/** First look: one sentence, how far along, the way to all places, and the build once everything is decided. */
function summaryBar(v: Version) {
  const c = summaryCounts()
  const ready = !c.open && !c.deferred && counts(v).approved > 0
  const n = narrow()
  const meter = c.proposals ? `<span class="sum-meter" aria-hidden="true"><span style="--p:${c.decided / c.proposals}"></span></span><span class="sum-frac num" aria-hidden="true">${c.decided}/${c.proposals}</span>` : ''
  const listBtn = n ? '' : `<button type="button" class="sum-list" data-act="toggle-panel" data-panel="list" data-key="sum-list" aria-pressed="${listShown()}">${I.list}<span>Alle Stellen</span><span class="num sum-n">${c.total}</span></button>`
  return `<div class="vp-summary">${Material('bar', `
    ${meter}
    <h2 class="sum-text" tabindex="-1" data-key="sum-h">${esc(summarySentence(c))}${c.proposals ? `<span class="sr-only"> ${c.decided} von ${c.proposals} Vorschlägen entschieden.</span>` : ''}</h2>
    ${ready ? Button({ label: 'Kopie erstellen', act: 'build', key: 'sum-build', kind: 'primary', trailing: 'arrowR' })
      : !c.open && c.deferred ? Button({ label: 'Zurückgestellte ansehen', act: 'first-deferred', key: 'sum-deferred', kind: 'secondary' })
      : !c.proposals && c.total ? Button({ label: 'Rückfragen an die Quelle', act: 'go', key: 'sum-iterate', kind: 'secondary', trailing: 'arrowR', data: { screen: 'iterate' } }) : ''}
    ${listBtn}`, { class: 'sum-inner' })}</div>`
}

// Document viewport: the PDF page with highlights, or the structure the page cannot show.
function documentViewport(a: Analysis, f: Finding | null) {
  const v = latest()!
  const page = Math.min(state.page, Math.max(0, a.pages.length - 1))
  const size = a.pages[page]
  const onPage = f?.locator.page === page
  const box = onPage ? f?.locator.box : undefined
  const regions = f?.kind === 'reading-order' ? a.readingOrder.filter(r => r.page === page) : []
  const pct = (b: { x: number; y: number; w: number; h: number }) => size ? `left:${(b.x / size.width) * 100}%;top:${(b.y / size.height) * 100}%;width:${(b.w / size.width) * 100}%;height:${(b.h / size.height) * 100}%` : ''
  const zoomLabel = state.zoom === 'fit' ? 'Breite' : `${Math.round(state.zoom * 100)} %`
  const nothingHere = state.view === 'page' && !orderedFindings().some(x => x.locator.page === page)
  const note = nothingHere && f?.locator.page !== undefined ? `<p class="vp-note" role="status">${I.info}<span>Auf Seite ${page + 1} gibt es keine markierten Stellen. Ausgewählt bleibt Stelle ${orderedFindings().indexOf(f) + 1} auf Seite ${f.locator.page + 1}.</span></p>`
    : !f || state.view !== 'page' ? '' : f.locator.page === undefined
    ? `<div class="vp-note">${I.tree}<span>${f.kind.startsWith('title') || f.kind === 'language-missing' || f.kind === 'pdfua-identifier-missing' ? 'Unsichtbar auf der Seite: Dokumentangaben.' : 'Betrifft das ganze Dokument.'}</span><button type="button" class="link" data-act="view" data-v="structure" data-key="note-structure">Struktur zeigen</button></div>`
    : !box && f.kind !== 'reading-order' ? `<p class="vp-note">${I.info}<span>Für diesen Befund ist keine genaue Position bekannt.</span></p>` : ''
  const toolbar = Material('bar', Toolbar('Ansicht', `
      ${SegmentedControl({ label: 'Ansicht', act: 'view', keyPrefix: 'view', value: state.view, options: [{ id: 'page', label: 'Seite', icon: 'page' }, { id: 'structure', label: 'Struktur', icon: 'tree' }], cls: 'seg-small' })}
      ${state.view === 'page' ? `<span class="tb-sep" aria-hidden="true"></span>
      ${IconButton({ icon: 'chevronL', label: 'Vorherige Seite', act: 'page', key: 'pg-prev', disabled: page === 0, data: { d: '-1' } })}
      <span class="tb-label">Seite ${page + 1} von ${a.pages.length}</span>
      ${IconButton({ icon: 'chevronR', label: 'Nächste Seite', act: 'page', key: 'pg-next', disabled: page >= a.pages.length - 1, data: { d: '1' } })}
      <span class="tb-sep tb-zoom-part" aria-hidden="true"></span>
      ${IconButton({ icon: 'minus', label: 'Verkleinern', act: 'zoom', key: 'zoom-out', data: { d: '-0.25' }, cls: 'tb-zoom-part' })}
      <button type="button" class="tb-zoom tb-zoom-part" data-act="fit" data-key="zoom-fit" aria-label="An Breite anpassen, aktuell ${zoomLabel}" aria-pressed="${state.zoom === 'fit'}">${zoomLabel}</button>
      ${IconButton({ icon: 'plus', label: 'Vergrössern', act: 'zoom', key: 'zoom-in', data: { d: '0.25' }, cls: 'tb-zoom-part' })}` : ''}`), { class: 'vp-toolbar' })
  const n = narrow()
  const top = (inner: string) => n ? inner : `<div class="vp-top">${inner}</div>`
  const sum = summaryBar(v)
  if (state.view === 'structure' || !size) return `<div class="viewport ${note ? 'has-note' : ''}">${n ? note : top(sum + note)}<div class="vp-scroll" data-scroll="structure">${n ? sum : ''}${structureView(a, f)}</div>${toolbar}</div>`
  // Every place on this page, in reading order. The selected one is the highlight; the others are quiet markers.
  const list = orderedFindings()
  const others = list.filter(x => x.locator.page === page && x.locator.box && x.id !== f?.id)
  const marker = (x: Finding) => {
    const sx = suggestionFor(x), sig = rowSignal(x, sx), no = list.indexOf(x) + 1
    return `<button type="button" class="mk" data-act="mark" data-id="${esc(x.id)}" data-key="mk-${esc(x.id)}" data-signal="${sig}" data-cat="${categoryOf(x)}" style="${pct(x.locator.box!)}" aria-label="Stelle ${no}: ${esc(x.title)}, ${esc(statusLine(x, sx))}"><span class="mk-badge num" aria-hidden="true">${no}</span></button>`
  }
  // One line on the page, tied to the highlight: number, what is wrong, and the proposal. Details stay in the inspector.
  const callout = () => {
    if (!box || !size || !f) return ''
    const s = suggestionFor(f), st = reviewStatus(f, s), sig = rowSignal(f, s)
    const val = s && st === 'open' ? opValue(s.op) : ''
    const above = box.y / size.height > 0.06
    const pos = above ? `bottom:calc(${(1 - box.y / size.height) * 100}% + 8px)` : `top:calc(${((box.y + box.h) / size.height) * 100}% + 8px)`
    return `<div class="callout ${above ? 'is-above' : 'is-below'}" data-act="callout" data-signal="${sig}" style="--x:${(box.x / size.width) * 100}%;--y:${(box.y / size.height) * 100}%;${pos}" aria-hidden="true"><span class="co-no num">${list.indexOf(f) + 1}</span><span class="co-title">${esc(f.title)}</span>${val ? `<span class="co-prop">→ ${esc(val.length > 40 ? val.slice(0, 38) + '…' : val)}</span>` : ''}${Mark(sig)}</div>`
  }
  const fitStyle = state.zoom === 'fit' ? '' : `width:${Math.round(size.width * (96 / 72) * state.zoom)}px;`
  const src = `/api/cases/${state.c!.id}/files/original/${v.sha256}`
  const rail = !n && a.pages.length > 1 ? `<nav class="pages" aria-label="Seiten">${a.pages.map((pg, i) => {
    const here = orderedFindings().filter(x => x.locator.page === i)
    const open = here.filter(x => { const sx = suggestionFor(x); return (reviewStatus(x, sx) === 'open' && !state.deferred.has(x.id)) || (!sx && !state.noted.has(x.id)) }).length
    return `<button type="button" class="pg ${i === page ? 'is-current' : ''}" data-act="page-go" data-p="${i}" data-key="pg-${i}" ${i === page ? 'aria-current="page"' : ''} aria-label="Seite ${i + 1}${here.length ? `, ${open} von ${here.length} Stellen offen` : ', keine Stellen'}"><span class="pg-sheet" style="aspect-ratio:${pg.width}/${pg.height}"><canvas data-pthumb="${i}" data-src="${esc(src)}" aria-hidden="true"></canvas></span><span class="pg-meta" aria-hidden="true"><span class="num">${i + 1}</span>${open ? `<span class="pg-open num">${open}</span>` : ''}</span></button>`
  }).join('')}</nav>` : ''
  return `<div class="viewport ${note ? 'has-note' : ''} ${rail ? 'has-rail' : ''}">${n ? note : top(sum + note)}${rail}
    <div class="vp-scroll" data-scroll="page" tabindex="0" role="region" aria-label="Seite ${page + 1}, visuelle Ansicht">
      ${n ? sum : ''}
      <div class="paper ${state.zoom === 'fit' ? 'is-fit' : ''} ${painted.has(`/api/cases/${state.c!.id}/files/original/${v.sha256}#${page + 1}`) ? 'painted' : ''}" style="aspect-ratio:${size.width}/${size.height};${fitStyle}">
        <canvas data-page="${page}" aria-hidden="true"></canvas>
        ${others.map(marker).join('')}
        ${box ? `<div class="hl" data-cat="${categoryOf(f!)}" style="${pct(box)}"></div>${callout()}` : ''}
        ${regions.map(r => `<div class="region" style="${pct(r.box)}"><span>${r.n}</span></div>`).join('')}
      </div>
      <p class="sr-only">${box ? `Ausgewählt: ${esc(f!.title)}.` : ''}${others.length ? ` ${others.length} weitere Stelle${others.length > 1 ? 'n' : ''} auf dieser Seite als Knöpfe.` : ''} Die Seitenansicht ist eine visuelle Hilfe. Alle Angaben stehen in der Erklärung.</p>
    </div>${toolbar}</div>`
}

/** What a screen reader gets from the document: properties, heading outline, reading order, figures. */
function structureView(a: Analysis, f: Finding | null) {
  const p = a.properties
  const v = latest()!
  const s = f ? suggestionFor(f) : undefined
  const focus = f ? (f.kind === 'heading-skip' ? 'outline' : f.kind === 'reading-order' ? 'order' : f.kind === 'figure-alt-missing' ? 'figures' : 'props') : ''
  const skipped = skippedLevels(a.outline)
  const page = Math.min(state.page, Math.max(0, a.pages.length - 1))
  const order = a.readingOrder.filter(r => r.page === page)
  const yesNo = (b: boolean | undefined) => b ? 'Ja' : 'Nein'
  const mark = (k: string) => (focus === k ? 'is-focus' : '')
  // The section for the selected finding says so in words, so it survives forced colours and needs no colour.
  const here = (k: string) => (focus === k ? `<span class="st-here">${Mark('open')}Betrifft diesen Befund</span>` : '')
  return `<div class="structure">
    <section class="st-sec ${mark('props')}" aria-labelledby="sv-props"><h2 id="sv-props">Dokumentangaben${here('props')}</h2><p class="st-hint">Unsichtbar auf der Seite. Hilfsmittel und PDF-Programme lesen diese Angaben.</p>
      <dl class="kv">
        <div><dt>Titel</dt><dd>${esc(p?.infoTitle ?? p?.xmpTitle ?? '— fehlt —')}</dd></div>
        <div><dt>Im Fenster angezeigt</dt><dd>${p?.displayDocTitle ? 'Titel' : 'Dateiname'}</dd></div>
        <div><dt>Sprache</dt><dd>${esc(p?.lang ?? '— fehlt —')}</dd></div>
        <div><dt>Getaggt</dt><dd>${yesNo(p?.tagged)}</dd></div>
        <div><dt>PDF/UA-Kennung</dt><dd>${esc(p?.pdfuaPart ? `Teil ${p.pdfuaPart}` : '— keine —')}</dd></div>
        <div><dt>Seiten</dt><dd>${a.pages.length}</dd></div>
      </dl></section>
    <section class="st-sec ${mark('outline')}" aria-labelledby="sv-outline"><h2 id="sv-outline">Überschriften${here('outline')}</h2><p class="st-hint">So gliedert ein Screenreader das Dokument.</p>
      ${a.outline.length ? `<ol class="tree">${a.outline.map(h => {
        const prop = s?.op._tag === 'SetHeadingLevel' && s.op.structRef === h.ref ? s.op.to : null
        return `<li style="--lvl:${h.level}" class="${h.ref === f?.locator.structRef ? 'is-target' : ''}"><span class="lvl">H${h.level}</span><span class="tree-text">${esc(h.text)}</span>${skipped.has(h.ref) ? StatusIndicator('warning', 'Ebene übersprungen', 'tree-flag') : ''}${prop ? `<span class="tree-prop">Vorschlag H${prop}</span>` : ''}</li>`
      }).join('')}</ol>` : '<p class="st-hint">Keine Überschriften getaggt.</p>'}</section>
    <section class="st-sec ${mark('order')}" aria-labelledby="sv-order"><h2 id="sv-order">Lesereihenfolge · Seite ${page + 1}${here('order')}</h2><p class="st-hint">In dieser Reihenfolge liest ein Screenreader die Seite vor.</p>
      ${order.length ? `<ol class="reading">${order.map(r => `<li><span class="lvl">${r.n}</span><span class="tree-text"><span class="role">${esc(r.role)}</span> ${esc(r.text.slice(0, 160))}</span></li>`).join('')}</ol>` : '<p class="st-hint">Keine getaggten Inhalte auf dieser Seite.</p>'}</section>
    <section class="st-sec ${mark('figures')}" aria-labelledby="sv-fig"><h2 id="sv-fig">Abbildungen${here('figures')}</h2>
      ${a.figures.length ? `<ul class="figs">${a.figures.map(x => `<li class="${x.ref === f?.locator.structRef ? 'is-target' : ''}"><span class="fig-page">${x.page !== null ? `S. ${x.page + 1}` : ''}</span><span>${x.alt ? `«${esc(x.alt)}»` : '<em>Kein Alternativtext</em>'}</span></li>`).join('')}</ul>` : '<p class="st-hint">Keine Abbildungen getaggt.</p>'}</section>
    <p class="st-foot">Fassung ${state.c!.versions.length} · SHA-256 <span class="mono">${v.sha256.slice(0, 12)}</span></p>
  </div>`
}

// Inspector: the six questions, then the decision.
function inspector(f: Finding, v: Version, a: Analysis) {
  const s = suggestionFor(f)
  const list = orderedFindings()
  const i = list.findIndex(x => x.id === f.id)
  const cert = certainty(f)
  const asking = state.asking?.findingId === f.id
  const openQ = state.c!.questions.filter(q => q.findingId === f.id && q.versionSha === v.sha256)
  return `<div class="insp-scroll" data-scroll="inspector">
      <header class="insp-head">
        <div class="insp-top"><p class="eyebrow">${esc(categoryLabel(categoryOf(f)))} · Stelle ${i + 1} von ${list.length}</p><div class="insp-nav">${IconButton({ icon: 'chevronU', label: 'Vorheriger Befund', act: 'step', key: 'prev-f', data: { d: '-1' }, disabled: i <= 0, shortcut: prefs.shortcuts ? 'K' : undefined })}${IconButton({ icon: 'chevronD', label: 'Nächster Befund', act: 'step', key: 'next-f', data: { d: '1' }, disabled: i >= list.length - 1, shortcut: prefs.shortcuts ? 'J' : undefined })}</div></div>
        <h2 tabindex="-1" data-key="decide-h">${esc(f.title)}</h2>
        ${StatusIndicator(rowSignal(f, s), statusLine(f, s))}
      </header>
      ${errorBox()}
      ${comparison(f, s, a)}
      <p class="effect">${s ? `${esc(visibleChange(s.op))} Nur die Kopie, das Original bleibt.` : esc(f.nextAction)}</p>
      ${asking ? askForm(f) : ''}
      ${openQ.length ? `<p class="insp-aside">${Mark('info')}<span>${openQ.filter(q => !q.answer).length} offene, ${openQ.filter(q => q.answer).length} beantwortete Rückfrage(n) · <button type="button" class="link" data-act="go" data-screen="iterate" data-key="to-q">ansehen</button></span></p>` : ''}
      <div class="disclosures">
        <details class="more"><summary>Warum ist das wichtig?</summary><div class="more-body"><p>${esc(f.impact)}</p><p><strong>Betroffen:</strong> ${esc(affected(f))}</p></div></details>
        <details class="more"><summary>Wie sicher ist das?</summary><div class="more-body"><p><span class="cert">${esc(cert.label)}</span></p><p>${esc(cert.text)}</p>${s?.originNote ? `<p>${esc(s.originNote)}</p>` : ''}${s ? `<p><strong>Nächster Schritt:</strong> ${esc(f.nextAction)}</p>` : ''}</div></details>
        ${f.validatorRules.length ? `<details class="more"><summary>Prüfgrundlage</summary><div class="more-body"><p class="mono">veraPDF PDF/UA-1 · Regeln ${esc(f.validatorRules.join(', '))}</p><p>Befund-ID <span class="mono">${esc(f.id)}</span>${f.locator.structRef ? ` · Strukturelement <span class="mono">${esc(f.locator.structRef)}</span>` : ''}</p></div></details>` : ''}
      </div>
    </div>
    ${decisionBar(f, s)}`
}

function comparison(f: Finding, s: Suggestion | undefined, a: Analysis): string {
  const p = a.properties
  const op = s?.op ?? null
  const afterLabel = s && isApproved(s) ? 'Übernommen' : s?.origin === 'person' ? 'Ihre Fassung' : 'Vorschlag'
  const kv = (rows: ReadonlyArray<[string, string, boolean?]>) => `<dl class="kv kv-tight">${rows.map(([k, val, diff]) => `<div><dt>${k}</dt><dd class="${diff ? 'proposed' : ''}">${val}</dd></div>`).join('')}</dl>`
  const frame = (inner: string, extra = '') => `<section class="compare" aria-label="Vergleich">${inner}${extra}</section>`
  switch (f.kind) {
    case 'title-not-displayed':
    case 'title-missing': {
      const title = p?.infoTitle ?? p?.xmpTitle ?? null
      const rTitle = op?._tag === 'SetTitle' ? op.value : title
      const rShown = op ? op._tag === 'SetDisplayDocTitle' || op._tag === 'SetTitle' || !!p?.displayDocTitle : !!p?.displayDocTitle
      const tab = (shown: boolean, t: string | null) => `<div class="tabmock" aria-hidden="true"><span class="tab-dots"><i></i><i></i><i></i></span><span class="tab-title">${esc(shown && t ? t : latest()!.fileName)}</span></div>`
      return frame(Comparison({
        before: `${tab(!!p?.displayDocTitle, title)}${kv([['Im Fenster', p?.displayDocTitle ? 'Titel' : 'Dateiname'], ['Titel', esc(title ?? '— fehlt —')]])}`,
        after: op ? `${tab(rShown, rTitle)}${kv([['Im Fenster', rShown ? 'Titel' : 'Dateiname', rShown !== !!p?.displayDocTitle], ['Titel', esc(rTitle ?? '— fehlt —'), rTitle !== title]])}` : '<p class="muted">Kein Vorschlag</p>',
        afterLabel,
      }))
    }
    case 'language-missing': {
      const lang = op?._tag === 'SetLanguage' ? op.value : null
      return frame(Comparison({ before: kv([['Sprache', '— fehlt —'], ['Vorlesestimme', 'Systemsprache des Geräts']]), after: kv([['Sprache', esc(lang ?? '— fehlt —'), !!lang], ['Vorlesestimme', lang ? esc(langLabel(lang)) : 'Systemsprache', !!lang]]), afterLabel }))
    }
    case 'heading-skip': {
      if (op?._tag !== 'SetHeadingLevel') return ''
      const ch = headingChain(a.outline, op)
      const target = a.outline.find(h => h.ref === op.structRef)
      const chain = (lvl: number, diff: boolean) => `<p class="chain">${ch.before !== null ? `<span class="lvl">H${ch.before}</span>${I.arrowR}` : ''}<span class="lvl ${diff ? 'proposed' : 'warn'}">H${lvl}</span></p>`
      const plain = ch.before !== null ? `Nach einer Überschrift der Ebene ${ch.before} folgt «${esc(target?.text ?? '')}» direkt auf Ebene ${ch.from}. ${ch.from - ch.before > 1 ? `Ebene ${ch.before + 1} fehlt dazwischen.` : ''} Vorschlag: Ebene ${ch.to}.` : `«${esc(target?.text ?? '')}»: Ebene ${ch.from}, Vorschlag Ebene ${ch.to}.`
      return frame(Comparison({ before: chain(ch.from, false), after: chain(ch.to, true), afterLabel, cls: 'cmp-compact' }), `<p class="cmp-caption">${plain} Screenreader springen mit solchen Ebenen durchs Dokument. Die Strukturansicht zeigt die ganze Gliederung.</p>`)
    }
    case 'figure-alt-missing': {
      const fig = a.figures.find(x => x.ref === f.locator.structRef)
      const alt = op?._tag === 'SetAltText' ? op.value : null
      return frame(`<figure class="crop-wrap"><canvas class="crop" data-crop="${f.locator.page ?? 0}" data-box="${esc(JSON.stringify(f.locator.box ?? null))}" role="img" aria-label="Ausschnitt der Abbildung auf Seite ${(f.locator.page ?? 0) + 1}"></canvas>${fig?.caption ? `<figcaption>Legende: ${esc(fig.caption)}</figcaption>` : ''}</figure>`
        + Comparison({ before: `<p class="quote">${fig?.alt ? `«${esc(fig.alt)}»` : '<em>Kein Alternativtext</em>'}</p>`, after: alt ? `<p class="quote proposed">«${esc(alt)}»</p>` : `<p class="quote"><em>${op ? 'Noch kein Text. Mit «Bearbeiten» eine kurze Beschreibung eintragen.' : 'Kein Vorschlag'}</em></p>`, afterLabel, cls: 'cmp-stack' }))
    }
    case 'reading-order': {
      const regions = a.readingOrder.filter(r => r.page === f.locator.page)
      return frame(`<p class="cmp-caption">So liest ein Screenreader diese Seite vor. Die Nummern stehen auch auf der Seite.</p><ol class="reading">${regions.map(r => `<li><span class="lvl">${r.n}</span><span class="tree-text">${esc(r.text.slice(0, 140))}</span></li>`).join('')}</ol>`)
    }
    case 'low-contrast': {
      const sample = a.contrast.find(x => x.page === f.locator.page && f.locator.box && Math.abs(x.box.y - f.locator.box.y) < 1)
      if (!sample) return ''
      const hex = (c: readonly number[]) => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('')
      return `<section class="compare cmp" aria-label="Messung"><figure class="crop-wrap"><canvas class="crop" data-crop="${sample.page}" data-box="${esc(JSON.stringify(sample.box))}" role="img" aria-label="Ausschnitt: ${esc(sample.text)}"></canvas></figure>
        ${kv([['Text', `<span class="swatch" style="background:${hex(sample.color)}"></span><span class="mono">${hex(sample.color)}</span>`], ['Hintergrund', `<span class="swatch" style="background:${hex(sample.background)}"></span><span class="mono">${hex(sample.background)}</span>`], ['Kontrast', `<strong>${sample.ratio.toFixed(2)} : 1</strong> · empfohlen ${sample.required} : 1`], ...(sample.nearbyGraphic ? [['Grafik', 'In derselben Farbe wurde eine Grafik erkannt, etwa ein Logo. Für Logos gilt keine Kontrastanforderung.'] as [string, string]] : [])])}
        <p class="note">${Mark('info')}<span>Nur Hinweis. pdf-check verändert keine Farben von Text, Logos oder Grafiken.</span></p></section>`
    }
    default:
      return ''
  }
}
const LANGS: Record<string, string> = { 'de-CH': 'Deutsch (Schweiz)', 'de-DE': 'Deutsch (Deutschland)', 'fr-CH': 'Französisch (Schweiz)', 'it-CH': 'Italienisch (Schweiz)', en: 'Englisch' }
const langLabel = (l: string) => LANGS[l] ?? l

function decisionBar(f: Finding, s: Suggestion | undefined) {
  const k = (x: string) => (prefs.shortcuts ? x : undefined)
  let main = ''
  const ask = state.asking?.findingId === f.id ? '' : Button({ label: 'Autorin oder Autor fragen', act: 'ask', key: 'ask', kind: 'plain', icon: 'person' })
  if (!s) {
    const n = state.noted.get(f.id)
    main = n
      ? `<p class="db-reason">${esc(NOTE_LABEL[n])}. Eine Notiz für Sie, nicht nachgeprüft.</p><div class="row">${Button({ label: 'Nächster offener Befund', act: 'next-open', key: 'next-open', kind: 'primary', trailing: 'arrowR', shortcut: k('N') })}${Button({ label: 'Notiz entfernen', act: 'unnote', key: 'unnote', icon: 'undo', shortcut: k('U') })}</div><div class="row row-quiet">${ask}</div>`
      : `<div class="row">${Button({ label: 'In Ordnung', act: 'note', key: 'note-ok', kind: 'secondary', data: { note: 'ok' } })}${Button({ label: 'Bleibt offen', act: 'note', key: 'note-issue', kind: 'secondary', data: { note: 'issue' } })}</div><div class="row row-quiet">${Button({ label: 'Nächster offener Befund', act: 'next-open', key: 'next-open', kind: 'plain', trailing: 'arrowR', shortcut: k('N') })}${ask}</div><p class="small muted">pdf-check ändert hier nichts. Ihre Einschätzung bleibt als Notiz auf diesem Rechner.</p>`
  }
  else if (state.editing?.id === s.id) main = editor(s)
  else if (state.rejecting?.id === s.id) main = `<form class="inline-form" data-form="reject"><label for="reason">Begründung (für die Nachvollziehbarkeit)</label><input id="reason" data-key="reason" value="${esc(state.rejecting!.reason)}" placeholder="z. B. Titel noch nicht freigegeben"><div class="row"><button class="btn btn-danger" type="submit" data-key="reject-save"><span>Ablehnen</span></button><button class="btn btn-plain" type="button" data-act="cancel" data-key="reject-cancel"><span>Abbrechen</span></button></div></form>`
  else if (s.state._tag === 'Accepted' && isApproved(s)) main = `<div class="row">${Button({ label: 'Nächster offener Befund', act: 'next-open', key: 'next-open', kind: 'primary', trailing: 'arrowR', shortcut: k('N') })}${Button({ label: 'Rückgängig', act: 'reopen', key: 'reopen', icon: 'undo', shortcut: k('U') })}${s.op._tag !== 'SetDisplayDocTitle' ? Button({ label: 'Bearbeiten', act: 'edit', key: 'edit', kind: 'plain', icon: 'pencil', shortcut: k('E') }) : ''}</div><div class="row row-quiet">${ask}</div>`
  else if (s.state._tag === 'Rejected' || s.state._tag === 'NeedsClarification') main = `${s.state._tag === 'Rejected' ? `<p class="db-reason">Abgelehnt: ${esc(s.state.reason)}. Der Befund bleibt offen.</p>` : ''}<div class="row">${Button({ label: 'Nächster offener Befund', act: 'next-open', key: 'next-open', kind: 'primary', trailing: 'arrowR', shortcut: k('N') })}${Button({ label: 'Rückgängig', act: 'reopen', key: 'reopen', icon: 'undo', shortcut: k('U') })}</div><div class="row row-quiet">${ask}</div>`
  else {
    const empty = s.op._tag !== 'SetDisplayDocTitle' && !opValue(s.op)
    const stale = s.state._tag === 'Accepted'
    main = `${stale ? '<p class="db-reason">Der Vorschlag wurde nach der Freigabe geändert. Bitte erneut übernehmen.</p>' : ''}<div class="row">${Button({ label: s.repairClass === 'safe-automatic' ? 'Änderung übernehmen' : 'Übernehmen', act: 'accept', key: 'accept', kind: 'primary', disabled: empty, describedby: empty ? 'empty-hint' : undefined, shortcut: k('A') })}
      ${s.op._tag !== 'SetDisplayDocTitle' ? Button({ label: 'Bearbeiten', act: 'edit', key: 'edit', icon: 'pencil', shortcut: k('E') }) : ''}
      </div><div class="row row-quiet">${Button({ label: 'Ablehnen', act: 'reject', key: 'reject', kind: 'plain', icon: 'x', shortcut: k('R') })}
      ${Button({ label: state.deferred.has(f.id) ? 'Nicht mehr zurückstellen' : 'Zurückstellen', act: 'defer', key: 'defer', kind: 'plain', icon: 'pause', shortcut: k('S') })}${ask}</div>
      ${empty ? '<p id="empty-hint" class="small muted">Zuerst einen Wert eintragen.</p>' : ''}`
  }
  return `<div class="decision-bar"><p class="db-question"><span class="sr-only">Frage an Sie: </span>${esc(f.question)}</p><div class="db-main">${main}</div></div>`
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
  const ai = s.op._tag === 'SetAltText' && state.ai.enabled ? `<button type="button" class="btn btn-plain" data-act="ai" data-key="ai" aria-describedby="ai-note">${I.sparkle}<span>Entwurf vom Modell</span></button><p id="ai-note" class="muted small">Sendet ${esc(state.ai.sends)} an ${esc(state.ai.endpoint)}${state.ai.remote ? ' (externer Dienst)' : ' (lokal)'}. Kein PDF, keine Bilder.</p>` : ''
  return `<form class="inline-form" data-form="edit"><label for="edit">${label}</label>${field}<p class="muted small">Wird als Ihre Fassung gespeichert. Eine frühere Freigabe verfällt; danach erneut übernehmen.</p><div class="row"><button class="btn btn-primary" type="submit" data-key="edit-save"><span>Speichern</span></button><button class="btn btn-plain" type="button" data-act="cancel" data-key="edit-cancel"><span>Abbrechen</span></button>${ai}</div></form>`
}

function askForm(f: Finding) {
  const a = state.asking!
  return `<form class="inline-form ask-form" data-form="ask"><p class="eyebrow">Rückfrage an die Quelle</p><label for="q">Frage</label><textarea id="q" rows="2" data-key="q">${esc(a.question)}</textarea>
    <label for="ctx">Kontext für die antwortende Person</label><textarea id="ctx" rows="3" data-key="ctx">${esc(a.context)}</textarea>
    <p class="muted small">Seite ${(f.locator.page ?? 0) + 1} und die Erklärung «${esc(f.impact.slice(0, 80))}…» werden mitgegeben.</p>
    <div class="row"><button class="btn btn-primary" type="submit" data-key="ask-save"><span>Rückfrage erstellen</span></button><button class="btn btn-plain" type="button" data-act="cancel" data-key="ask-cancel"><span>Abbrechen</span></button></div></form>`
}

// Mobile: full-width page, a floating bar for finding navigation, sheets for the list and the inspector.
function mobileBar(v: Version, f: Finding | null) {
  const s = f ? suggestionFor(f) : undefined
  const i = f ? orderedFindings().indexOf(f) + 1 : 0
  return `<nav class="mobile-bar" aria-label="Befundnavigation">${Material('bar', `
    ${IconButton({ icon: 'list', label: `Alle Befunde (${v.findings.length})`, act: 'sheet', key: 'm-list', data: { sheet: 'list' } })}
    ${IconButton({ icon: 'chevronL', label: 'Vorheriger Befund', act: 'step', key: 'm-prev', data: { d: '-1' } })}
    ${f ? `<button type="button" class="m-current" data-act="sheet" data-sheet="inspector" data-key="m-current" aria-label="Befund ${i} von ${v.findings.length}: ${esc(f.title)}, ${esc(statusLine(f, s))}. Erklärung öffnen"><span class="m-count" aria-hidden="true">${i} von ${v.findings.length}</span><span class="m-title" aria-hidden="true">${esc(f.title)}</span><span class="m-status" aria-hidden="true">${Mark(rowSignal(f, s))}</span></button>` : ''}
    ${IconButton({ icon: 'chevronR', label: 'Nächster Befund', act: 'step', key: 'm-next', data: { d: '1' } })}`, { class: 'mobile-bar-inner' })}</nav>`
}

function sheetLayer() {
  const v = latest()
  if (state.sheet === 'prefs') return prefsDialog()
  if (!v) return ''
  const f = selectedFinding()
  const a = analysis()
  if (state.sheet === 'list') return Sheet({ enter: sheetEnter, id: 'list-sheet', title: 'Befunde', closeKey: 'list-sheet-first', inner: `<div class="sheet-list">${findingsList(v, f)}</div>` })
  if (state.sheet === 'inspector' && f && a) return Sheet({ enter: sheetEnter, scrollKey: f.id, id: 'insp-sheet', title: 'Befund', closeKey: 'insp-sheet-first', inner: `<div class="sheet-inspector">${inspector(f, v, a)}</div>` })
  return ''
}

function prefsDialog() {
  return `<div class="sheet-scrim scrim-light${sheetEnter ? ' sheet-enter' : ''}" data-act="sheet-close" aria-hidden="true"></div>${Material('sheet', `
    <header class="sheet-head"><h2 id="prefs-h">Darstellung</h2>${IconButton({ icon: 'x', label: 'Schliessen', act: 'sheet-close', key: 'prefs-sheet-first' })}</header>
    <div class="sheet-body prefs">
      <p class="pref-label">Erscheinungsbild</p>${SegmentedControl({ label: 'Erscheinungsbild', act: 'pref-theme', keyPrefix: 'theme', value: prefs.theme, options: [{ id: 'system', label: 'System' }, { id: 'light', label: 'Hell' }, { id: 'dark', label: 'Dunkel' }], cls: 'seg-fill' })}
      <p class="pref-label">Flächen</p>${SegmentedControl({ label: 'Flächen', act: 'pref-surfaces', keyPrefix: 'surf', value: prefs.surfaces, options: [{ id: 'glass', label: 'Durchscheinend' }, { id: 'solid', label: 'Deckend' }], cls: 'seg-fill' })}
      <p class="small muted">Deckende Flächen erhöhen den Kontrast. Ist im System «Transparenz reduzieren» aktiv, sind sie immer deckend.</p>
      <p class="pref-label">Tastenkürzel</p>${SegmentedControl({ label: 'Tastenkürzel', act: 'pref-shortcuts', keyPrefix: 'sc', value: prefs.shortcuts ? 'on' : 'off', options: [{ id: 'on', label: 'Ein' }, { id: 'off', label: 'Aus' }], cls: 'seg-fill' })}
      ${prefs.shortcuts ? `<dl class="shortcuts">${([['J / K', 'Nächster / vorheriger Befund'], ['N', 'Nächster offener Befund'], ['A', 'Übernehmen'], ['E', 'Bearbeiten'], ['R', 'Ablehnen'], ['S', 'Zurückstellen'], ['U', 'Rückgängig'], ['F', 'An Breite anpassen'], ['+ / −', 'Zoom'], ['Esc', 'Dialog schliessen']] as const).map(([key, l]) => `<div><dt><kbd>${key}</kbd></dt><dd>${l}</dd></div>`).join('')}</dl><p class="small muted">Kürzel wirken nur in der Prüfansicht und nie in Eingabefeldern.</p>` : ''}
    </div>`, { id: 'prefs-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'prefs-h', class: `sheet prefs-sheet${sheetEnter ? ' sheet-enter' : ''}` })}`
}

// D · result
function resultSentence(r: BuildResult): string {
  const resolved = r.findings.filter(f => f.state._tag === 'Resolved').length
  const open = r.findings.filter(f => f.state._tag === 'Persisting' || f.state._tag === 'Detected').length
  const unverified = r.findings.filter(f => f.state._tag === 'Unverified' || f.state._tag === 'NotComparable').length
  return `${resolved} Verbesserung${resolved === 1 ? '' : 'en'} bestätigt · ${open} Barriere${open === 1 ? '' : 'n'} offen · ${unverified} ungeprüft`
}
function resultScreen() {
  if (state.running === 'build' || (!state.build && state.buildStages.length)) return `<div class="analyse"><div class="analyse-doc" aria-hidden="true"><div class="paper paper-thumb"><canvas data-thumb="/api/cases/${state.c!.id}/files/original/${latest()!.sha256}"></canvas></div></div><section class="analyse-main"><p class="eyebrow">Kopie erstellen und prüfen</p><h1>${esc(latest()?.fileName)}</h1>${errorBox()}${stageList(state.buildStages)}${!state.running ? Button({ label: 'Zurück zur Prüfung', act: 'go', key: 'back-review', icon: 'chevronL', data: { screen: 'review' } }) : ''}</section></div>`
  if (!state.build) return `<div class="empty"><h1>Noch kein Ergebnis</h1>${errorBox()}<p class="lead">Übernehmen Sie mindestens einen Vorschlag und wählen Sie «Kopie erstellen und prüfen».</p>${Button({ label: 'Zur Prüfung', act: 'go', key: 'back-review2', icon: 'chevronL', data: { screen: 'review' } })}</div>`
  const r = state.build.result, b = state.build
  const v = 'error' in r.validation ? null : r.validation
  const verified = r.state._tag === 'VerifiedCopy'
  // Decisions changed after this build: its evidence belongs to an earlier copy, not to the current selection.
  const stale = currentBuild(latest()!)?.stale ?? false
  const resolved = r.findings.filter(f => f.state._tag === 'Resolved')
  const open = r.findings.filter(f => f.state._tag === 'Persisting' || f.state._tag === 'Detected')
  const unverified = r.findings.filter(f => f.state._tag === 'Unverified' || f.state._tag === 'NotComparable')
  const pending = latest()!.suggestions.filter(s => s.state._tag === 'Proposed' || s.state._tag === 'NeedsClarification')
  const source = r.findings.filter(f => f.repairClass === 'source-required' && f.state._tag !== 'Resolved')
  // Each finding appears once: source-only barriers are listed under manual work, not twice.
  const openHere = open.filter(f => f.repairClass !== 'source-required')
  const reopen = (f: Finding | undefined) => f && latest()!.findings.some(x => x.id === f.id) ? `<button type="button" class="link small" data-act="reopen-finding" data-id="${esc(f.id)}" data-key="ro-${esc(f.id)}">Befund ansehen<span class="sr-only">: ${esc(f.title)}</span></button>` : ''
  const verifierOf = (f: Finding) => 'verifier' in f.state ? String(f.state.verifier) : ''
  // Name the most common verifier once in the group header; only differing ones stay on their card.
  const tallyV = new Map<string, number>(); for (const f of resolved) { const x = verifierOf(f); if (x) tallyV.set(x, (tallyV.get(x) ?? 0) + 1) }
  const shared = [...tallyV].sort((p, q) => q[1] - p[1])[0]?.[0] ?? ''
  const fItem = (f: Finding) => `<li><div class="r-text"><strong>${esc(f.title)}</strong><span>${'evidence' in f.state ? esc(f.state.evidence) : 'reason' in f.state ? esc(f.state.reason) : ''}</span>${f.state._tag !== 'Resolved' ? `<em>${esc(f.nextAction)}</em>` : verifierOf(f) && verifierOf(f) !== shared ? `<em class="mono">${esc(verifierOf(f))}</em>` : ''}</div>${reopen(f)}</li>`
  let n = 0
  const block = (title: string, sig: Signal, list: string[], empty: string, note = '') => { const id = `rb-${++n}`; // An empty group is never green or alarming: it was checked and nothing is in it, unless it could not be checked.
    const signal: Signal = (!list.length && sig !== 'unverified') || (stale && sig === 'verified') ? 'checked' : sig; return `<section class="rblock" data-signal="${signal}" ${!list.length && sig !== 'unverified' ? 'data-empty="true"' : ''} aria-labelledby="${id}"><h2 id="${id}">${Mark(signal)}<span>${title}</span><span class="count num">${list.length}</span></h2>${note && list.length && !stale ? `<p class="rblock-note mono">Nachgeprüft mit ${esc(note)}</p>` : ''}${list.length ? `<ul class="grouped">${list.join('')}</ul>` : `<p class="muted">${empty}</p>`}</section>` }
  const worse = v ? [...v.worse.map(d => `<li><div class="r-text"><strong>${esc(d.label)}</strong><span class="mono">Regel ${esc(d.rule)}: ${d.before} → ${d.after}</span><em>Ursache prüfen, Änderung zurücknehmen oder ergänzen</em></div></li>`), ...r.findings.filter(f => f.state._tag === 'New').map(fItem)] : []
  return `<div class="result">
    <div class="plate plate-lake result-plate" aria-hidden="true"></div>
    <header class="result-head">
      <div class="result-seal" data-signal="${verified ? 'checked' : 'warning'}" aria-hidden="true">${BrandMark}</div>
      <div><p class="eyebrow">${stale ? 'Frühere Prüfung' : 'Ergebnis'} · ${esc(new Date(r.createdAt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }))}</p>
      <h1>${verified && stale ? 'Frühere Kopie, nachgeprüft' : verified ? 'Kopie erstellt und nachgeprüft' : r.copy ? 'Kopie nicht verifiziert' : 'Keine Kopie erstellt'}</h1>
      <p class="summary">${esc(resultSentence(r))}</p></div>
    </header>
    ${stale ? Notification({ tone: 'bad', text: 'Ihre Entscheidungen haben sich nach dieser Prüfung geändert. Die Nachweise gelten nur für die frühere Kopie. Erstellen Sie eine neue Kopie, um die aktuelle Auswahl zu prüfen.' }) : ''}
    ${!verified && r.state._tag === 'Draft' ? Notification({ tone: 'bad', text: `Nicht freigegeben: ${r.state.reasons.join(' · ')}. Es wird keine verbesserte Datei angeboten.` }) : ''}
    ${r.skipped.length ? Notification({ tone: 'bad', text: `Gewählt, aber nicht geschrieben: ${r.skipped.map(s => `${describeOp(s.op)} (${s.reason})`).join(' · ')}` }) : ''}
    <p class="scope">Teilprüfung mit ${v ? `${esc(v.tool)} (${esc(v.profile)})` : 'ausgefallenem Prüfer, daher ohne unabhängigen Vergleich,'} und eigenen Erhaltungsprüfungen. ${v && !v.compliantAfter ? 'veraPDF meldet für die Kopie weiterhin Verstösse: Das Dokument erfüllt PDF/UA nicht vollständig.' : ''} Keine Aussage über gesetzliche Konformität.</p>
    ${Toolbar('Dateien', `${verified ? `<a class="btn btn-primary" href="/api/cases/${state.c!.id}/files/copy/${b.id}" data-act="downloaded" data-key="dl-copy">${I.download}<span>${stale ? 'Frühere Kopie' : resolved.length ? 'Verbesserte Kopie' : 'Nachgeprüfte Kopie'}</span></a>` : ''}
      <a class="btn btn-secondary" href="/api/cases/${state.c!.id}/files/report/${b.id}" target="_blank" rel="noopener" data-key="dl-report">${I.report}<span>Prüfbericht</span></a>
      <a class="btn btn-secondary" href="/api/cases/${state.c!.id}/files/evidence/${b.id}" data-key="dl-evidence">${I.json}<span>Nachweis (JSON)</span></a>
      <a class="btn btn-plain" href="/api/cases/${state.c!.id}/files/original/${r.original.sha256}" target="_blank" rel="noopener" data-key="dl-orig">${I.doc}<span>Original</span></a>`, 'downloads')}
    <p id="handed" class="muted small" role="status"></p>
    <div class="rgrid">
      ${/* groups with content first, in this order; checked-and-empty groups follow. A failed comparison is never empty: it stays up. */''}
      ${[
      v ? block('Verschlechterungen', 'failed', worse, 'Keine. veraPDF und die eigene Strukturanalyse melden nichts Neues.') : block('Verschlechterungen', 'unverified', [], 'Nicht vergleichbar: Die unabhängige Prüfung ist ausgefallen. Verschlechterungen sind nicht ausgeschlossen.'),
      block('Weiterhin offen', 'warning', openHere.map(fItem), 'Keine bekannten im geprüften Umfang.'),
      block('Manuell in der Quelle beheben', 'manual', source.map(f => `<li><div class="r-text"><strong>${esc(f.title)}</strong><span>${'evidence' in f.state ? esc(f.state.evidence) : ''}</span><em>${esc(f.nextAction)}</em></div>${reopen(f)}</li>`), 'Nichts.'),
      block('Nachweislich behoben', 'verified', resolved.map(fItem), 'Keine. Eine Zustimmung allein gilt nicht als Nachweis.', shared),
      block('Nicht geprüft', 'unverified', unverified.map(fItem), 'Keine.'),
      block('Offene Entscheidungen', 'open', pending.map(s => `<li><div class="r-text"><strong>${esc(describeOp(s.op))}</strong><span>${s.state._tag === 'NeedsClarification' ? 'Rückfrage offen' : state.deferred.has(s.findingId) ? 'Zurückgestellt' : 'Nicht entschieden'}</span></div>${reopen(latest()!.findings.find(f => f.id === s.findingId))}</li>`), 'Keine.')
      ].sort((x, y) => Number(x.includes('data-empty')) - Number(y.includes('data-empty'))).join('')}
    </div>
    ${v && v.unmasked.length ? Notification({ tone: 'info', text: `Neu sichtbar: ${v.unmasked.map(d => d.label).join(', ')}. veraPDF prüft das erst, seit die Kopie XMP-Metadaten enthält. Der Mangel bestand schon im Original.` }) : ''}
    <details class="evidence"><summary>Erhalt und Nachweis im Detail</summary>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Erhaltungsprüfungen"><table><caption class="sr-only">Erhaltungsprüfungen</caption><thead><tr><th scope="col">Prüfung</th><th scope="col">Ergebnis</th><th scope="col">Umfang</th></tr></thead><tbody>${r.preservation.map(p => `<tr><td>${esc(p.label)}</td><td>${StatusIndicator(stale && p.status === 'passed' ? 'checked' : preservationSignal(p.status), p.status === 'passed' ? 'Bestanden' : p.status === 'failed' ? 'Nicht bestanden' : 'Nicht geprüft')}</td><td>${esc(p.detail)}</td></tr>`).join('')}</tbody></table></div>
      <dl class="kv"><div><dt>Original</dt><dd class="mono">${r.original.sha256} · unverändert: ${r.original.unchanged ? 'ja' : 'NEIN'}</dd></div><div><dt>Kopie</dt><dd class="mono">${esc(r.copy?.sha256 ?? '–')}</dd></div><div><dt>Geschrieben</dt><dd>${r.applied.map(a => esc(a.description)).join(' · ') || '–'}</dd></div><div><dt>Werkzeuge</dt><dd class="mono">${Object.values(r.tools).map(esc).join(' · ')}</dd></div></dl>
    </details>
    <div class="row result-next">${Button({ label: 'Entscheidungen ändern', act: 'go', key: 'res-review', icon: 'chevronL', data: { screen: 'review' } })}${Button({ label: 'Rückfragen und neue Fassung', act: 'go', key: 'res-iter', trailing: 'arrowR', data: { screen: 'iterate' } })}</div>
  </div>`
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
    return `<li class="question"><p class="eyebrow">Fassung ${v}${q.page !== undefined ? ` · Seite ${q.page + 1}` : ''} · ${esc(f?.title ?? q.findingId)}</p><h3>${esc(q.question)}</h3>${q.context ? `<p>${esc(q.context)}</p>` : ''}<p class="muted small">${esc(q.explanation)}</p>
      ${q.answer ? `<p>${StatusIndicator(answerSignal(), `Beantwortet von ${q.answer.by}: ${answerText(q.answer.answer)}`)}</p>` : answering ? answerForm() : Button({ label: 'Antwort erfassen', act: 'answer', key: `ans-${q.id}`, data: { id: q.id } })}</li>`
  }
  return `<div class="iterate">
    <section class="it-col" aria-labelledby="it-h"><p class="eyebrow">Rückfragen an die Quelle</p><h1 id="it-h">Fragen und Antworten</h1>${errorBox()}
      ${qs.length ? `<ul class="questions">${qs.map(qItem).join('')}</ul>` : '<p class="muted">Noch keine Rückfrage. Sie erstellen sie bei einem Befund mit «Autorin oder Autor fragen».</p>'}
      <p class="row"><a class="btn btn-plain" href="/api/cases/${c.id}/export" data-key="export">${I.download}<span>Fall exportieren (JSON)</span></a></p>
    </section>
    <section class="it-col" aria-labelledby="it-v"><p class="eyebrow">Neue Fassung</p><h2 id="it-v">Überarbeitete Quelle erneut prüfen</h2>
      <p>Die neue Datei wird vollständig neu analysiert. Frühere Entscheidungen werden nicht übernommen. Sie bleiben im Verlauf sichtbar.</p>
      <label class="btn btn-secondary" for="version-file" data-key="version-label">${I.doc}<span>Neue Fassung hochladen</span></label><input id="version-file" class="sr-only" type="file" accept="application/pdf,.pdf" data-key="version-file">
      ${diff ? `<section class="vdiff"><h3>Fassung ${versions.length - 1} → ${versions.length}</h3><p class="muted small">Vergleich der eigenen Analyse (Befund-ID). «Nicht mehr gefunden» ist kein Nachweis einer Reparatur.</p>
        <dl class="kv"><div><dt>Nicht mehr gefunden</dt><dd>${diff.notFoundAgain.map(f => esc(f.title)).join('<br>') || '–'}</dd></div><div><dt>Weiterhin vorhanden</dt><dd>${diff.persisting.map(f => esc(f.title)).join('<br>') || '–'}</dd></div><div><dt>Neu</dt><dd>${diff.added.map(f => esc(f.title)).join('<br>') || '–'}</dd></div></dl></section>` : ''}
      <h3>Verlauf</h3><ol class="history">${[...c.history].reverse().slice(0, 30).map(h => `<li><span class="mono">${esc(new Date(h.at).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }))} · F${versions.findIndex(v => v.sha256 === h.versionSha) + 1}</span>${h.event === 'NewVersion' ? '' : `${esc(eventLabel(h.event))}: `}${esc(h.detail)}</li>`).join('') || '<li class="muted">Noch nichts entschieden.</li>'}</ol>
    </section>
  </div>`
}
const answerText = (a: Question['answer'] extends infer T ? T extends { answer: infer A } ? A : never : never) =>
  a._tag === 'Confirm' ? 'Vorschlag bestätigt' : a._tag === 'Correct' ? `Korrektur «${a.value}»` : a._tag === 'Decline' ? `Abgelehnt: ${a.reason}` : `Neue Quelle: ${a.note}`
const eventLabel = (e: string) => ({ Accept: 'Übernommen', Reject: 'Abgelehnt', Edit: 'Bearbeitet', AskAuthor: 'Rückfrage', Reopen: 'Wieder geöffnet', NewVersion: 'Neue Fassung', Answer: 'Antwort' } as Record<string, string>)[e] ?? e
function answerForm() {
  const a = state.answering!
  return `<form class="inline-form" data-form="answer"><label for="by">Antwort von</label><input id="by" data-key="by" value="${esc(a.by)}" placeholder="Name oder Rolle">
    <fieldset><legend>Antwort</legend>${([['Confirm', 'Vorschlag bestätigen'], ['Correct', 'Korrigieren'], ['Decline', 'Begründet ablehnen'], ['NewSource', 'Neue Quelle folgt']] as const).map(([k, l]) => `<label class="radio"><input type="radio" name="kind" value="${k}" data-key="kind-${k}" ${a.kind === k ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
    ${a.kind !== 'Confirm' ? `<label for="atext">${a.kind === 'Correct' ? 'Korrigierter Wert' : a.kind === 'Decline' ? 'Begründung' : 'Notiz'}</label><input id="atext" data-key="atext" value="${esc(a.text)}">` : ''}
    <p class="muted small">Die Antwort ist kein Freigabeentscheid. Die Redaktion entscheidet danach.</p>
    <div class="row"><button class="btn btn-primary" type="submit" data-key="ans-save"><span>Antwort speichern</span></button><button class="btn btn-plain" type="button" data-act="cancel" data-key="ans-cancel"><span>Abbrechen</span></button></div></form>`
}

// ---------- canvases ----------

const docs = new Map<string, Promise<pdfjs.PDFDocumentProxy>>()
const loadDoc = (src: string) => { if (!docs.has(src)) docs.set(src, pdfjs.getDocument({ url: src, isEvalSupported: false }).promise); return docs.get(src)! }
// Rendered pages are kept per page and pixel width, so a re-render after a decision does not flash.
const bitmaps = new Map<string, HTMLCanvasElement>()
/** Pages drawn at least once: markers wait for their page, so they never float over a blank sheet. */
const painted = new Set<string>()
let paintToken = 0
async function paintPages() {
  const token = ++paintToken
  const canvases = [...app.querySelectorAll<HTMLCanvasElement>('canvas[data-page], canvas[data-crop], canvas[data-thumb], canvas[data-pthumb]')]
  if (!canvases.length) return
  const v = latest()
  for (const cv of canvases) {
    if (token !== paintToken) return
    try {
      const src = cv.dataset.thumb ?? cv.dataset.src ?? (v && state.c ? `/api/cases/${state.c.id}/files/original/${v.sha256}` : null)
      if (!src) continue
      const doc = await loadDoc(src)
      const dpr = window.devicePixelRatio || 1
      const crop = cv.dataset.crop !== undefined
      const pageNo = cv.dataset.thumb !== undefined ? 1 : Number(crop ? cv.dataset.crop : cv.dataset.pthumb ?? cv.dataset.page) + 1
      const page = await doc.getPage(pageNo)
      const base = page.getViewport({ scale: 1 })
      if (crop) {
        const box = JSON.parse(cv.dataset.box || 'null') as { x: number; y: number; w: number; h: number } | null
        if (!box) continue
        const scale = Math.min(3, 300 / Math.max(box.w + 24, 1)) * dpr
        const vp = page.getViewport({ scale })
        const full = document.createElement('canvas'); full.width = vp.width; full.height = vp.height
        await page.render({ canvasContext: full.getContext('2d')!, viewport: vp }).promise
        const pad = 12
        const sx = Math.max(0, (box.x - pad) * scale), sy = Math.max(0, (box.y - pad) * scale), sw = (box.w + pad * 2) * scale, sh = (box.h + pad * 2) * scale
        cv.width = sw; cv.height = sh; cv.style.width = `min(100%, ${sw / dpr}px)`
        cv.getContext('2d')!.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh)
      } else {
        const cssWidth = cv.parentElement!.clientWidth
        if (!cssWidth) continue
        const key = `${src}#${pageNo}@${Math.round(cssWidth * dpr)}`
        let bmp = bitmaps.get(key)
        if (!bmp) {
          const vp = page.getViewport({ scale: (cssWidth / base.width) * dpr })
          bmp = document.createElement('canvas'); bmp.width = vp.width; bmp.height = vp.height
          await page.render({ canvasContext: bmp.getContext('2d')!, viewport: vp }).promise
          if (bitmaps.size > 24) bitmaps.delete(bitmaps.keys().next().value!)
          bitmaps.set(key, bmp)
        }
        cv.width = bmp.width; cv.height = bmp.height
        cv.getContext('2d')!.drawImage(bmp, 0, 0)
        if (cv.dataset.page !== undefined) { painted.add(`${src}#${pageNo}`); cv.closest('.paper')?.classList.add('painted') }
      }
    } catch { /* the page image is optional; every decision works without it */ }
  }
  if (scrollToHighlight && token === paintToken) {
    scrollToHighlight = false
    app.querySelector('.hl')?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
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
    case 'home': state.screen = 'open'; state.c = null; state.build = null; state.stages = []; state.buildStages = []; state.error = null; state.sheet = null; location.hash = ''; void api<State['recent']>('/api/cases').then(r => { state.recent = r; render() }); render(); focusMain(); break
    case 'go': state.screen = el.dataset.screen as Screen; state.error = null; state.sheet = null; render(); window.scrollTo(0, 0); focusMain(); break
    case 'example': void analyseFile(null, true); break
    case 'open-case': void openCase(el.dataset.id!).then(render); break
    case 'select': select(el.dataset.id!, { openSheet: true, focus: `f-${el.dataset.id}` }); break
    case 'note': if (f && !s) { state.noted.set(f.id, el.dataset.note as 'ok' | 'issue'); saveNoted(); settleId = f.id; announce(`${f.title}: ${NOTE_LABEL[el.dataset.note as 'ok' | 'issue']}`); pendingFocus = 'next-open'; render() } break
    case 'unnote': if (f) { state.noted.delete(f.id); saveNoted(); announce(`${f.title}: Notiz entfernt`); pendingFocus = 'note-ok'; render() } break
    case 'first-deferred': { const d = items().find(x => reviewStatus(x.f, x.s) === 'open' && state.deferred.has(x.f.id)); if (!narrow() && !inspectorShown()) showPanel('inspector'); if (d) select(d.f.id, { openSheet: true, focus: 'decide-h' }) } break
    case 'mark': if (!narrow() && !inspectorShown()) showPanel('inspector'); select(el.dataset.id!, { openSheet: true, focus: 'decide-h' }); break
    case 'callout': if (narrow()) openSheet('inspector', 'm-current'); else { if (!inspectorShown()) showPanel('inspector'); pendingFocus = 'decide-h'; render() } break
    case 'step': step(Number(el.dataset.d) as 1 | -1); break
    case 'next-open': goNextOpen(); break
    case 'filter': state.filter = el.dataset.v as Filter; render(); break
    case 'view': state.view = el.dataset.v as State['view']; render(); break
    case 'page': state.page = Math.max(0, state.page + Number(el.dataset.d)); render(); break
    case 'page-go': { state.page = Number(el.dataset.p); state.view = 'page'; const first = orderedFindings().find(x => x.locator.page === state.page); pendingFocus = `pg-${state.page}`; if (first) select(first.id, { focus: `pg-${state.page}` }); else render() } break
    case 'zoom': { const z = state.zoom === 'fit' ? 1 : state.zoom; state.zoom = Math.min(3, Math.max(0.5, z + Number(el.dataset.d))); render(); announce(`Zoom ${Math.round(state.zoom * 100)} Prozent`) } break
    case 'fit': state.zoom = 'fit'; render(); announce('An Breite angepasst'); break
    case 'toggle-panel': { const p = el.dataset.panel as 'list' | 'inspector'; const shown = p === 'list' ? listShown() : inspectorShown(); if (shown) { prefs[p] = false; savePrefs() } else showPanel(p); if (p === 'list' && prefs.list) pendingFocus = 'q-find'; render() } break
    case 'sheet': openSheet(el.dataset.sheet as 'list' | 'inspector', el.dataset.key!); break
    case 'sheet-close': closeSheet(); break
    case 'recent-all': showAllRecent = true; pendingFocus = state.recent[3] ? `recent-${state.recent[3].id}` : null; render(); break
    case 'prefs': openSheet('prefs', 'prefs'); break
    case 'pref-theme': prefs.theme = el.dataset.v as Prefs['theme']; savePrefs(); render(); break
    case 'pref-surfaces': prefs.surfaces = el.dataset.v as Prefs['surfaces']; savePrefs(); render(); break
    case 'pref-shortcuts': prefs.shortcuts = el.dataset.v === 'on'; savePrefs(); render(); break
    case 'accept': if (s) void decide(s, { _tag: 'Accept' }, `${f!.title}: übernommen. Noch nicht geprüft: Das zeigt die Kopie.`, 'reopen'); break
    case 'reopen': if (s) void decide(s, { _tag: 'Reopen' }, `${f!.title}: rückgängig gemacht, wieder offen`, 'accept'); break
    case 'defer': if (f) { if (state.deferred.has(f.id)) state.deferred.delete(f.id); else state.deferred.add(f.id); saveDeferred(); announce(state.deferred.has(f.id) ? `${f.title}: zurückgestellt` : `${f.title}: nicht mehr zurückgestellt`); pendingFocus = 'defer'; render() } break
    case 'edit': if (s) { state.editing = { id: s.id, value: opValue(s.op) }; state.rejecting = null; render(); document.getElementById('edit')?.focus() } break
    case 'reject': if (s) { state.rejecting = { id: s.id, reason: '' }; state.editing = null; render(); document.getElementById('reason')?.focus() } break
    case 'ask': if (f) { state.asking = { findingId: f.id, question: f.question, context: '' }; render(); document.getElementById('q')?.focus() } break
    case 'answer': state.answering = { qid: el.dataset.id!, by: '', kind: 'Confirm', text: '' }; render(); document.getElementById('by')?.focus(); break
    case 'cancel': state.editing = null; state.rejecting = null; state.asking = null; state.answering = null; pendingFocus = 'decide-h'; render(); break
    case 'build': void build(); break
    case 'ai': if (f) void aiSuggest(f); break
    case 'reopen-finding': state.screen = 'review'; select(el.dataset.id!, { openSheet: true, focus: 'decide-h' }); break
    case 'downloaded': { const h = document.getElementById('handed'); if (h) h.textContent = 'Kopie ausgegeben. Veröffentlichung und erneute Prüfung der veröffentlichten Fassung stehen aus.' } break
  }
})

app.addEventListener('input', e => {
  const t = e.target as HTMLInputElement
  if (t.id === 'q-find') { state.query = t.value; pendingFocus = 'q-find'; const pos = t.selectionStart; render(); const n = app.querySelector<HTMLInputElement>('#q-find'); if (n && pos !== null) n.setSelectionRange(pos, pos) }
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
  if (form === 'reject' && s) void decide(s, { _tag: 'Reject', reason: (document.getElementById('reason') as HTMLInputElement).value.trim() || 'Ohne Begründung' }, `${f!.title}: abgelehnt. Der Befund bleibt offen.`, 'reopen')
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
  if (e.key === 'Escape' && state.sheet) { e.preventDefault(); closeSheet(); return }
  // Keep Tab inside an open sheet: the content behind it is inert.
  if (e.key === 'Tab' && state.sheet) {
    const sheet = app.querySelector<HTMLElement>('.sheet'); if (!sheet) return
    const f = [...sheet.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea, summary, [tabindex="0"]')]
    if (!f.length) return
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1)!.focus() } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0]!.focus() }
    return
  }
  // Single-key shortcuts: review screen only, switchable off, never in fields or with modifiers.
  if (!prefs.shortcuts || state.screen !== 'review' || state.sheet === 'prefs' || e.ctrlKey || e.metaKey || e.altKey) return
  if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return
  const f = selectedFinding(), s = f ? suggestionFor(f) : undefined
  const press = (key: string) => { const b = app.querySelector<HTMLButtonElement>(`[data-key="${key}"]:not([disabled])`); if (b) { e.preventDefault(); b.click() } }
  switch (e.key.toLowerCase()) {
    case 'j': e.preventDefault(); step(1); break
    case 'k': e.preventDefault(); step(-1); break
    case 'n': e.preventDefault(); goNextOpen(); break
    case 'a': if (s) press('accept'); break
    case 'e': if (s) press('edit'); break
    case 'r': if (s) press('reject'); break
    case 's': if (f) press('defer'); break
    case 'u': if (s) press('reopen'); else if (f && state.noted.has(f.id)) press('unnote'); break
    case 'f': e.preventDefault(); state.zoom = 'fit'; render(); break
    case '+': press('zoom-in'); break
    case '-': press('zoom-out'); break
  }
})
let resizeTimer = 0
let wasTight = tightQuery.matches
let wasNarrow = narrow()
window.addEventListener('resize', () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(() => { const nowNarrow = narrow(), nowTight = tightQuery.matches; const changed = nowNarrow !== wasNarrow || nowTight !== wasTight; if (nowNarrow !== wasNarrow && !nowNarrow) state.sheet = null; wasNarrow = nowNarrow; wasTight = nowTight; if (changed) render(); else void paintPages() }, 150) })

void boot()
