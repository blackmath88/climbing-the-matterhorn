// Analysis pipeline: gate → properties → structure → content → validator → findings and suggestions.
// Deterministic. Model support is optional and lives elsewhere.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Box, ChangeOp, DocumentState, Finding, FindingKind, RepairClass, Suggestion } from '../domain/model.ts'
import { MAX_IMAGE_PIXELS, readContentBounded, type PageContent, type Rgb, type TextRun } from './content.ts'
import { flatten, gate, MAX_PAGES, properties, structTree, type Properties, type StructNode } from './inspect.ts'
import { guessLanguage } from './language.ts'
import { array, dict, isRef, pdfName, readJson, streamText, type QpdfDoc } from './qpdf.ts'
import { ruleLabel, validate, type FileReport } from './verapdf.ts'

export type StageId = 'read' | 'metadata' | 'structure' | 'content' | 'validator' | 'recommendations'
export type Stage = { id: StageId; label: string; status: 'done' | 'skipped' | 'failed'; detail: string }
export type StageListener = (stage: Stage) => void

export type OutlineEntry = { ref: string; level: number; text: string; page: number | null; box: Box | null }
export type Region = { n: number; ref: string; role: string; text: string; page: number; box: Box }
export type FigureInfo = { ref: string; page: number | null; box: Box | null; alt: string | null; caption: string | null }
export type ContrastSample = { page: number; box: Box; text: string; color: Rgb; background: Rgb; backgroundBasis: string; ratio: number; required: number; nearbyGraphic: boolean }

export type Analysis = {
  schema: 'passhoehe/analysis/v1'
  sha256: string
  fileName: string
  bytes: number
  stages: ReadonlyArray<Stage>
  state: DocumentState
  properties: Properties | null
  pages: ReadonlyArray<{ index: number; width: number; height: number }>
  outline: ReadonlyArray<OutlineEntry>
  figures: ReadonlyArray<FigureInfo>
  readingOrder: ReadonlyArray<Region>
  contrast: ReadonlyArray<ContrastSample>
  validator: { tool: string; profile: string; compliant: boolean; failedRules: ReadonlyArray<{ rule: string; label: string; failedChecks: number }> } | { error: string } | null
  findings: ReadonlyArray<Finding>
  suggestions: ReadonlyArray<Suggestion>
}

const short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 10)

export async function analyse(path: string, fileName: string, onStage: StageListener = () => {}, opts: { validator?: boolean } = {}): Promise<Analysis> {
  const bytes = await readFile(path)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const stages: Stage[] = []
  const stage = (s: Stage) => { stages.push(s); onStage(s) }
  const base = { schema: 'passhoehe/analysis/v1' as const, sha256, fileName, bytes: bytes.length, properties: null, pages: [], outline: [], figures: [], readingOrder: [], contrast: [], validator: null, findings: [], suggestions: [] }

  // 1 · read and gate
  const g = await gate(path)
  if (!g.ok) {
    stage({ id: 'read', label: 'Dokument lesen', status: 'failed', detail: g.reason })
    for (const [id, label] of REMAINING_STAGES) stage({ id, label, status: 'skipped', detail: 'Nicht ausgeführt: die Datei wird nicht verändert.' })
    return { ...base, stages, state: { _tag: 'Blocked', category: g.category, reason: g.reason, responsible: g.responsible, nextAction: g.nextAction } }
  }
  const doc = await readJson(path, { streamData: true })
  stage({ id: 'read', label: 'Dokument lesen', status: 'done', detail: `${doc.pages.length} Seiten · ${(bytes.length / 1024).toFixed(0)} KB · SHA-256 ${sha256.slice(0, 12)}` })

  // 2 · metadata
  const props = properties(doc)
  stage({ id: 'metadata', label: 'Metadaten prüfen', status: 'done', detail: `Titel ${props.infoTitle ? 'vorhanden' : 'fehlt'} · Sprache ${props.lang ?? 'fehlt'} · Fenstertitel ${props.displayDocTitle ? 'ja' : 'nein'}` })

  // 3 · structure
  const tree = structTree(doc)
  const nodes = tree ? flatten(tree) : []
  stage({ id: 'structure', label: 'Struktur prüfen', status: 'done', detail: tree ? `${nodes.length - 1} Strukturelemente` : 'Keine Tags: Das Dokument hat keinen Strukturbaum.' })

  // Images counted from the file itself, independent of PDF.js, so an image PDF.js skips cannot hide a scan.
  const images = Object.values(doc.objects).flatMap(o => {
    const d = o.stream?.dict as Record<string, unknown> | undefined
    return d && d['/Subtype'] === '/Image' ? [Number(d['/Width'] ?? 0) * Number(d['/Height'] ?? 0)] : []
  })
  // Inline images (BI … ID … EI) live inside content streams, not as objects.
  for (const p of doc.pages) for (const c of array(doc, dict(doc, p.object)?.['/Contents'])) {
    const text = isRef(c) ? streamText(doc, c) : null
    if (text) for (const m of text.matchAll(/\bBI\b([\s\S]{0,400}?)\bID\b/g)) {
      const w = Number(/\/(?:W|Width)\s+(\d+)/.exec(m[1]!)?.[1] ?? 0), h = Number(/\/(?:H|Height)\s+(\d+)/.exec(m[1]!)?.[1] ?? 0)
      images.push(w * h || 1)
    }
  }
  if (images.some(px => px > MAX_IMAGE_PIXELS)) {
    const reason = `Ein Bild ist grösser als ${MAX_IMAGE_PIXELS / 1e6} Megapixel und wird nicht dekodiert. Ohne vollständige Analyse wird keine Kopie erstellt.`
    stage({ id: 'content', label: 'Seiteninhalt lesen', status: 'failed', detail: reason })
    for (const [id, label] of REMAINING_STAGES.slice(3)) stage({ id, label, status: 'skipped', detail: 'Nicht ausgeführt: die Datei wird nicht verändert.' })
    return { ...base, stages, properties: props, state: { _tag: 'Blocked', category: 'unsupported', reason, responsible: 'Herausgebende Stelle', nextAction: 'Datei mit kleineren Bildern oder mit Textebene aus der Quelle anfordern' } }
  }

  // 4 · content
  let content: ReadonlyArray<PageContent>
  try { content = await readContentBounded(new Uint8Array(bytes), MAX_PAGES) } catch (e) {
    const reason = `Der Seiteninhalt liess sich nicht sicher lesen: ${(e as Error).message.slice(0, 160)}`
    stage({ id: 'content', label: 'Seiteninhalt lesen', status: 'failed', detail: reason })
    for (const [id, label] of REMAINING_STAGES.slice(3)) stage({ id, label, status: 'skipped', detail: 'Nicht ausgeführt: die Datei wird nicht verändert.' })
    return { ...base, stages, properties: props, state: { _tag: 'Blocked', category: 'unsupported', reason, responsible: 'Herausgebende Stelle', nextAction: 'Datei neu aus der Quelle exportieren oder aufteilen' } }
  }
  const totalChars = content.reduce((s, p) => s + p.textChars, 0)
  stage({ id: 'content', label: 'Seiteninhalt lesen', status: 'done', detail: `${totalChars} Zeichen Text · ${content.reduce((s, p) => s + p.graphics.filter(x => x.kind === 'image').length, 0)} Bilder` })

  const pages = content.map(p => ({ index: p.index, width: p.width, height: p.height }))
  const scanPages = content.filter(p => p.textChars < 5 && imageCoverage(p) > 0.5)
  // No text at all: whatever the page shows, it cannot be read. Blocked even if no image could be measured.
  const imageOnly = totalChars < 5
  if (content.length > 0 && (scanPages.length === content.length || imageOnly)) {
    const reason = images.length || scanPages.length ? 'Scan ohne Textebene. Hilfstechnologien finden keinen Text. Ein Titel oder Tags ändern daran nichts.' : 'Kein lesbarer Text gefunden. Was die Seiten zeigen, erreicht Hilfstechnologien nicht. Ein Titel oder Tags ändern daran nichts.'
    for (const [id, label] of REMAINING_STAGES.slice(3)) stage({ id, label, status: 'skipped', detail: 'Nicht ausgeführt: zuerst wird eine Fassung mit Text benötigt.' })
    const f = finding('scan-no-text', 'scan', 'source-required', 'Scan ohne Textebene', 'Gibt es eine Fassung mit echtem Text?', 'Ein Screenreader liest nichts vor. Suche und Vergrösserung funktionieren nicht.', 'Original mit Textebene anfordern oder Texterkennung durch eine Fachstelle', { page: 0 }, [])
    return { ...base, stages, properties: props, pages, findings: [f], state: { _tag: 'Blocked', category: 'scan', reason, responsible: 'Quelle oder Fachstelle für Texterkennung', nextAction: 'Original mit Textebene anfordern' } }
  }

  // 5 · validator
  let validator: Analysis['validator'] = null
  let report: FileReport | null = null
  if (opts.validator !== false) {
    try {
      const v = await validate([path])
      report = [...v.reports.values()][0]!
      validator = { tool: v.tool, profile: v.profile, compliant: report.compliant, failedRules: [...report.rules].map(([rule, r]) => ({ rule, label: ruleLabel(rule, r.description), failedChecks: r.failedChecks })) }
      stage({ id: 'validator', label: 'Barrierefreiheit prüfen (veraPDF)', status: 'done', detail: `${v.tool} · ${v.profile} · ${report.rules.size} Regeln nicht erfüllt` })
    } catch (e) {
      validator = { error: (e as Error).message }
      stage({ id: 'validator', label: 'Barrierefreiheit prüfen (veraPDF)', status: 'failed', detail: `${(e as Error).message}. Befunde stammen nur aus der eigenen Analyse.` })
    }
  } else stage({ id: 'validator', label: 'Barrierefreiheit prüfen (veraPDF)', status: 'skipped', detail: 'Ausgeschaltet' })

  // 6 · findings
  const r = recommend(doc, props, tree, content, report)
  stage({ id: 'recommendations', label: 'Empfehlungen vorbereiten', status: 'done', detail: `${r.findings.length} Befunde · ${r.suggestions.length} Vorschläge` })
  return { ...base, stages, state: { _tag: 'Original' }, properties: props, pages, outline: r.outline, figures: r.figures, readingOrder: r.readingOrder, contrast: r.contrast, validator, findings: r.findings, suggestions: r.suggestions }
}

const REMAINING_STAGES: ReadonlyArray<readonly [StageId, string]> = [
  ['metadata', 'Metadaten prüfen'], ['structure', 'Struktur prüfen'], ['content', 'Seiteninhalt lesen'],
  ['validator', 'Barrierefreiheit prüfen (veraPDF)'], ['recommendations', 'Empfehlungen vorbereiten'],
]

/** Finding ids must be unique within one analysis: two identical headings get distinct ids, so one decision changes one object. */
let idsInUse = new Map<string, number>()
function finding(kind: FindingKind, key: string, repairClass: RepairClass, title: string, question: string, impact: string, nextAction: string, locator: Finding['locator'], validatorRules: ReadonlyArray<string>): Finding {
  const base = `${kind}:${key}`
  const n = (idsInUse.get(base) ?? 0) + 1
  idsInUse.set(base, n)
  return { id: n === 1 ? base : `${base}~${n}`, kind, repairClass, title, question, impact, nextAction, locator, validatorRules: [...validatorRules], state: { _tag: 'Detected' } }
}
const suggestion = (f: Finding, op: ChangeOp, origin: Suggestion['origin'], originNote: string): Suggestion =>
  ({ id: `s:${f.id}`, findingId: f.id, repairClass: f.repairClass, origin, originNote, op, state: { _tag: 'Proposed' } })

const WEAK_TITLE = /^(untitled|unbenannt|ohne titel|microsoft word|dokument\d*|document\d*)\b|\.(docx?|indd|pdf|xlsx?|pptx?)$|^[\w-]*_v?\d+$|^[a-z0-9_-]+$/i
export const titleWeakness = (t: string | null): string | null =>
  !t ? 'fehlt' : t.trim().length < 4 ? 'zu kurz' : WEAK_TITLE.test(t.trim()) ? 'sieht aus wie ein Dateiname' : null

function luminance(c: Rgb): number {
  const [r, g, b] = c.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
export const contrastRatio = (a: Rgb, b: Rgb) => { const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (l1! + 0.05) / (l2! + 0.05) }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const contains = (outer: Box, inner: Box) => outer.x <= inner.x && outer.y <= inner.y && outer.x + outer.w >= inner.x + inner.w && outer.y + outer.h >= inner.y + inner.h

function recommend(doc: QpdfDoc, props: Properties, tree: StructNode | null, content: ReadonlyArray<PageContent>, report: FileReport | null) {
  idsInUse = new Map()
  const findings: Finding[] = []
  const suggestions: Suggestion[] = []
  const failed = (rules: ReadonlyArray<string>) => rules.filter(r => !report || report.rules.has(r))
  const runFor = (page: number, mcid: number): TextRun | undefined => content[page]?.runs.find(r => r.mcid === mcid)
  const nodeText = (n: StructNode): string => [...n.marks.map(m => runFor(m.page, m.mcid)?.text ?? ''), ...n.children.map(nodeText)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  const nodeBox = (n: StructNode): { page: number | null; box: Box | null } => {
    const m = n.marks[0]
    if (!m) return n.children[0] ? nodeBox(n.children[0]) : { page: null, box: null }
    const run = runFor(m.page, m.mcid)
    const graphic = content[m.page]?.graphics.find(x => x.mcid === m.mcid)
    return { page: m.page, box: run?.box ?? graphic?.box ?? null }
  }
  const nodes = tree ? flatten(tree).slice(1) : []
  const allText = content.map(p => p.runs.map(r => r.text).join(' ')).join(' ')

  // Title
  const title = props.infoTitle ?? props.xmpTitle
  const weakness = titleWeakness(title)
  const h1 = nodes.find(n => n.standardRole === 'H1')
  if (weakness) {
    const candidate = (h1 ? nodeText(h1) : '') || [...(content[0]?.runs ?? [])].sort((a, b) => b.size - a.size)[0]?.text.split('\n')[0] || ''
    const f = finding('title-missing', 'document', 'human-approved', title ? 'Dokumenttitel ist nicht aussagekräftig' : 'Dokumenttitel fehlt',
      'Welcher Titel soll im PDF-Tab erscheinen?', 'Beim Wechseln zwischen offenen Dokumenten und in Suchergebnissen erscheint der Dateiname statt eines verständlichen Titels.',
      'Titel bestätigen oder eintragen', {}, failed(['7.1-8', '7.1-9', '7.1-10']))
    findings.push(f)
    suggestions.push(suggestion(f, { _tag: 'SetTitle', value: candidate }, 'rule', candidate ? (h1 ? 'Aus der ersten Hauptüberschrift (H1)' : 'Grösste Schrift auf Seite 1') : 'Kein Vorschlag möglich, bitte eintragen'))
  } else if (!props.displayDocTitle) {
    const consistent = !props.hasXmp || !props.xmpTitle || props.xmpTitle === props.infoTitle
    const f = finding('title-not-displayed', 'document', consistent ? 'safe-automatic' : 'human-approved', 'Titel wird nicht als Fenstertitel angezeigt',
      'Soll der vorhandene Titel im PDF-Tab erscheinen?', `Das Dokument hat den Titel «${title}», der Viewer zeigt aber den Dateinamen.`,
      consistent ? 'Titelanzeige übernehmen' : 'Abweichende Titel in Dokumentinfo und XMP zuerst klären', {}, failed(['7.1-10']))
    findings.push(f)
    suggestions.push(suggestion(f, { _tag: 'SetDisplayDocTitle' }, 'rule', consistent ? 'Sichere Änderung: Der Titel ist bereits im Dokument hinterlegt und in allen Metadaten gleich.' : 'Titel in Dokumentinfo und XMP weichen ab'))
  }

  // Language
  if (!props.lang) {
    const guess = guessLanguage(allText)
    const f = finding('language-missing', 'document', 'human-approved', 'Dokumentsprache fehlt', 'In welcher Sprache ist das Dokument verfasst?',
      'Ein Screenreader liest mit der Systemsprache vor. Deutsche Wörter klingen dann womöglich englisch.', 'Sprache bestätigen', {}, failed(['7.2-34', '7.2-33', '7.2-22']))
    findings.push(f)
    suggestions.push(suggestion(f, { _tag: 'SetLanguage', value: guess.lang ?? 'de-CH' }, 'rule', guess.lang ? `Erkannt aus dem Text (${guess.reason})` : `Keine sichere Erkennung (${guess.reason}). Vorschlag Deutsch, bitte prüfen.`))
  }

  // Tags
  if (!tree) {
    findings.push(finding('untagged', 'document', 'source-required', 'Dokument ohne Tags', 'Kann die Quelle mit Tags exportiert werden?',
      'Ohne Tags kennen Hilfstechnologien weder Überschriften noch Lesefolge, Listen oder Tabellen.', 'In der Quelle (z. B. Word) mit der Option «Barrierefreies PDF» neu exportieren', {}, failed(['7.1-11', '6.2-1', '7.1-3'])))
  }

  // Individual scanned pages inside an otherwise textual document
  for (const p of content) if (p.textChars < 5 && imageCoverage(p) > 0.5)
    findings.push(finding('scan-no-text', `page-${p.index}`, 'source-required', `Seite ${p.index + 1} ist ein Bild ohne Text`, 'Gibt es diese Seite mit echtem Text?',
      'Ein Screenreader liest auf dieser Seite nichts vor.', 'Seite mit Textebene aus der Quelle anfordern', { page: p.index }, []))

  // Headings
  const outline: OutlineEntry[] = nodes.filter(n => /^H[1-6]$/.test(n.standardRole)).map(n => ({ ref: n.ref, level: Number(n.standardRole[1]), text: nodeText(n), ...nodeBox(n) }))
  outline.forEach((h, i) => {
    const prev = i === 0 ? 0 : outline[i - 1]!.level
    if (h.level > prev + 1) {
      const to = prev + 1
      const node = nodes.find(n => n.ref === h.ref)!
      const custom = node.role !== node.standardRole
      const f = finding('heading-skip', short(h.text), custom ? 'source-required' : 'human-approved', `Überschrift springt von H${prev || '–'} auf H${h.level}`,
        `Ist «${h.text}» ein Unterkapitel der vorherigen Überschrift?`, 'Wer per Überschriften navigiert, vermutet eine fehlende Ebene und verliert die Orientierung.',
        custom ? 'Eigene Tag-Namen: in der Quelle korrigieren' : 'Ebene bestätigen oder Autorin bzw. Autor fragen', { ...(h.page !== null ? { page: h.page } : {}), ...(h.box ? { box: h.box } : {}), structRef: h.ref }, failed(['7.4.2-1']))
      findings.push(f)
      if (!custom) suggestions.push(suggestion(f, { _tag: 'SetHeadingLevel', structRef: h.ref, from: h.level, to }, 'rule', `Nächste zulässige Ebene nach H${prev || 1}`))
    }
  })

  // Figures
  const figures: FigureInfo[] = []
  nodes.forEach((n, i) => {
    if (n.standardRole !== 'Figure') return
    const loc = nodeBox(n)
    const next = nodes.slice(i + 1, i + 4).find(x => x.standardRole === 'Caption')
    const caption = next ? nodeText(next) : null
    figures.push({ ref: n.ref, ...loc, alt: n.alt ?? n.actualText, caption })
    if (n.alt || n.actualText) return
    const f = finding('figure-alt-missing', `${loc.page ?? 'x'}-${figures.length}`, 'human-approved', 'Abbildung ohne Alternativtext', 'Was ist die Kernaussage dieser Abbildung?',
      'Ein Screenreader überspringt die Abbildung oder sagt nur «Grafik». Die Information fehlt.', 'Beschreibung schreiben oder Abbildung als dekorativ an die Quelle zurückgeben',
      { ...(loc.page !== null ? { page: loc.page } : {}), ...(loc.box ? { box: loc.box } : {}), structRef: n.ref }, failed(['7.3-1']))
    findings.push(f)
    const fromCaption = caption ? caption.replace(/^(Abbildung|Abb\.|Grafik|Figure)\s*\d*\s*[:.]\s*/i, '').trim() : ''
    suggestions.push(suggestion(f, { _tag: 'SetAltText', structRef: n.ref, value: fromCaption }, 'rule', fromCaption ? 'Aus der Bildlegende übernommen. Die Legende beschreibt das Thema, nicht unbedingt die Aussage.' : 'Kein Vorschlag: bitte die Aussage der Abbildung beschreiben'))
  })

  // Reading order: structure order against a column-aware visual order.
  const readingOrder: Region[] = []
  const contentNodes = nodes.filter(n => n.marks.length > 0)
  contentNodes.forEach(n => {
    const loc = nodeBox(n)
    if (loc.page === null || !loc.box) return
    readingOrder.push({ n: readingOrder.length + 1, ref: n.ref, role: n.standardRole, text: n.standardRole === 'Figure' ? `[Abbildung] ${n.alt ?? ''}`.trim() : nodeText(n), page: loc.page, box: loc.box })
  })
  for (const p of content) {
    const regions = readingOrder.filter(r => r.page === p.index && r.role !== 'Figure')
    const mid = p.width / 2
    const left = regions.filter(r => r.box.x + r.box.w <= mid + 4), right = regions.filter(r => r.box.x >= mid - 4)
    const sideBySide = left.some(a => right.some(b => a.box.y < b.box.y + b.box.h && b.box.y < a.box.y + a.box.h))
    if (!sideBySide) continue
    const columnOrder = [...regions].sort((a, b) => {
      const ca = a.box.x >= mid - 4 ? 1 : a.box.x + a.box.w <= mid + 4 ? 0 : -1, cb = b.box.x >= mid - 4 ? 1 : b.box.x + b.box.w <= mid + 4 ? 0 : -1
      return ca === -1 || cb === -1 ? a.box.y - b.box.y : ca - cb || a.box.y - b.box.y
    })
    const differs = columnOrder.some((r, i) => r.ref !== regions[i]!.ref)
    if (differs) findings.push(finding('reading-order', `page-${p.index}`, 'advisory', 'Lesefolge weicht von der Spaltenanordnung ab',
      'In welcher Reihenfolge soll dieser Text gelesen werden?', 'Ein Screenreader liest in der Reihenfolge der Tags. Hier springt sie zwischen den Spalten hin und her.',
      'Autorin oder Autor fragen, in der Quelle Textrahmen verketten', { page: p.index }, []))
  }

  // Contrast: measurement against the page or a shape directly beneath the text. Advisory only, nothing is recoloured.
  const contrast: ContrastSample[] = []
  for (const p of content) for (const run of p.runs) {
    if (!run.color || !run.text.trim()) continue
    const under = p.graphics.filter(g => g.kind === 'shape' && g.color && contains(g.box, run.box))
    const image = p.graphics.some(g => g.kind === 'image' && overlaps(g.box, run.box))
    const background: Rgb = under.at(-1)?.color ?? [255, 255, 255]
    const ratio = contrastRatio(run.color, background)
    const large = run.size >= 18
    const required = large ? 3 : 4.5
    if (ratio >= required) continue
    const nearbyGraphic = p.graphics.some(g => g.kind === 'shape' && g.color && g.mcid !== run.mcid && contrastRatio(g.color, run.color!) < 1.05)
    const sample: ContrastSample = { page: p.index, box: run.box, text: run.text.split('\n')[0]!, color: run.color, background, backgroundBasis: image ? 'Bild unter dem Text: Messung unsicher' : under.length ? 'Fläche unter dem Text' : 'Seitenhintergrund (weiss)', ratio, required, nearbyGraphic }
    contrast.push(sample)
    findings.push(finding('low-contrast', `${p.index}-${short(sample.text)}`, 'advisory', `Geringer Kontrast ${ratio.toFixed(1)} : 1`, `Ist «${sample.text.slice(0, 60)}» ein Hinweis, der gut lesbar sein muss?`,
      `Gemessen ${ratio.toFixed(2)} : 1, empfohlen mindestens ${required} : 1. Menschen mit Sehbeeinträchtigung lesen den Text schwer.`,
      'In der Quelle eine dunklere Textfarbe wählen. pdf-check verändert keine Farben.', { page: p.index, box: run.box }, []))
  }

  // Fonts and validator rules without own analysis
  if (hasUnembeddedFonts(doc)) findings.push(finding('font-not-embedded', 'document', 'source-required', 'Schriften nicht eingebettet', 'Kann die Quelle mit eingebetteten Schriften exportiert werden?',
    'Die Darstellung hängt vom Gerät ab. Zeichen können falsch angezeigt oder vorgelesen werden.', 'In der Quelle beim Export «Schriften einbetten» wählen', {}, failed(['7.21.4.1-1'])))
  if (!props.pdfuaPart) findings.push(finding('pdfua-identifier-missing', 'document', 'advisory', 'Keine PDF/UA-Kennung', 'Erfüllt das Dokument PDF/UA vollständig?',
    'Die Kennung ist eine Konformitätserklärung. pdf-check setzt sie nicht, weil eine Teilprüfung keine Konformität belegt.', 'Erst nach vollständiger Prüfung in der Quelle setzen', {}, failed(['5-1'])))
  if (report) {
    const covered = new Set(findings.flatMap(f => f.validatorRules))
    // Every failing rule appears somewhere: either on an own finding or as its own entry.
    for (const [rule, r] of report.rules) if (!covered.has(rule))
      findings.push(finding('other-validator-rule', rule, 'source-required', ruleLabel(rule, r.description), 'Wer kann das in der Quelle beheben?', `veraPDF meldet ${r.failedChecks} Verstösse gegen Regel ${rule}.`, 'An die Quelle zurückgeben', {}, [rule]))
  }
  return { findings, suggestions, outline, figures, readingOrder, contrast }
}

function hasUnembeddedFonts(doc: QpdfDoc): boolean {
  return Object.values(doc.objects).some(o => {
    const v = o.value
    if (!v || typeof v !== 'object' || Array.isArray(v) || pdfName((v as Record<string, never>)['/Type']) !== 'Font') return false
    const d = v as Record<string, never>
    if (pdfName(d['/Subtype']) === 'Type0' || pdfName(d['/Subtype']) === 'Type3') return false
    const fd = dict(doc, d['/FontDescriptor'])
    return !fd || !(fd['/FontFile'] || fd['/FontFile2'] || fd['/FontFile3'])
  })
}

/** Share of the page covered by images, sampled on a grid so overlapping strips are not counted twice. */
function imageCoverage(p: PageContent): number {
  const imgs = p.graphics.filter(g => g.kind === 'image')
  if (!imgs.length) return 0
  const N = 40
  let hit = 0
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = ((i + 0.5) / N) * p.width, y = ((j + 0.5) / N) * p.height
    if (imgs.some(g => x >= g.box.x && x <= g.box.x + g.box.w && y >= g.box.y && y <= g.box.y + g.box.h)) hit++
  }
  return hit / (N * N)
}
