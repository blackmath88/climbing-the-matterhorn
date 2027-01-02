// Conditions 13-001, 13-002, 13-003, 13-005, 13-006, 13-008.
//
// 13-001/13-006 borrow from forensic image triage: what matters is not the
// pixels but the amount of distinct structure — a drawing with many strokes
// is a picture, a single filled band is decoration; and parts that only make
// sense as one shape (an arrow shaft plus its head) are one exhibit, not two.
//
// 13-002 borrows from exhibit handling in court evidence chains: when a
// compound exhibit is admitted, every component's meaning must be carried
// by the summary; a link alternative that repeats only the label drops the
// icon's asserted statement.
//
// 13-003 borrows from museum inventory practice: an item labeled "Fig. 3"
// is a caption in the catalogue, wherever it sits on the wall.
//
// 13-005/13-008 borrow from diplomatics (charter examination): a seal
// impression is described, while the engraved legend text on it is
// transcribed; substituting one for the other misrepresents the artefact.
import { captionPattern, boxSeparation, xOverlap, yOverlap, isShapeDescription, isDecorativeAlt, indicativeCue, contentWords, deaccent } from '../lib/lex.mjs'

const FIGURE_ONLY_ROLES = new Set(['P', 'Span', 'Div', 'Sect', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TOCI', 'LBody', 'L', 'LI'])

export const figureChecks = [
  {
    condition: '13-001',
    title: 'Meaningful graphics not tagged with a Figure tag',
    evidence: (doc) => {
      if (!doc.pages.some((p) => p.graphics.length)) return { ok: false, why: 'no vector or image graphics on any page' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if (!FIGURE_ONLY_ROLES.has(el.mappedRole ?? '')) continue
        if (!el.allGraphics.length) continue
        const hasAlt = !!(el.alt || el.actualText)
        if (!hasAlt) continue
        const gfx = el.allGraphics
        const areas = gfx.map((g) => Math.max(0, g.box[2] - g.box[0]) * Math.max(0, g.box[3] - g.box[1]))
        const substantial = gfx.length >= 2 || areas.some((a) => a >= 3000)
        if (!substantial) continue
        if (el.allRuns.length > 0 && gfx.length === 0) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `element ${el.mappedRole} carries a graphic of ${gfx.length} drawing part(s) (largest ${Math.round(Math.max(...areas))}pt²) and an explicit alternative, but no Figure role`,
        })
      }
      return findings
    },
  },
  {
    condition: '13-002',
    title: 'Link alternative omits the background cue',
    evidence: (doc) => {
      const links = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Link')
      if (!links.length) return { ok: false, why: 'no Link element' }
      if (!links.some((l) => l.alt != null && l.kids.some((k) => k.role === 'Figure' && k.alt))) return { ok: false, why: 'no link with an alternative and a nested figure carrying one' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const link of doc.elements) {
        if ((link.mappedRole ?? '') !== 'Link' || link.alt == null) continue
        const figs = link.kids.filter((k) => k.role === 'Figure' && k.alt && !isDecorativeAlt(k.alt))
        for (const fig of figs) {
          const cue = indicativeCue(fig.alt, 4)
          if (!cue || !cue.length) continue
          const linkWords = new Set(contentWords(link.alt, 4).map(deaccent))
          const cueNorm = cue.map((w) => deaccent(w))
          const covered = cueNorm.filter((w) => linkWords.has(w)).length
          if (covered / cueNorm.length < 0.5) {
            findings.push({
              object: link.obj, page: (link.pages[0] ?? 0) + 1,
              why: `the link alternative ${JSON.stringify(link.alt.slice(0, 60))} does not carry what the nested figure asserts (${JSON.stringify(fig.alt.slice(0, 70))})`,
            })
          }
        }
      }
      return findings
    },
  },
  {
    condition: '13-003',
    title: 'Caption not tagged with a Caption tag',
    evidence: (doc) => {
      const figures = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Figure')
      if (!figures.length) return { ok: false, why: 'no Figure element to anchor a caption' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const figures = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Figure')
      for (const el of doc.elements) {
        if ((el.mappedRole ?? '') === 'Caption') continue
        if (!el.runs.length) continue
        const text = el.ownText.trim()
        if (!captionPattern(text)) continue
        if (!el.boxes) continue
        for (const fig of figures) {
          if (!fig.boxes) continue
          if ((fig.pages[0] ?? 0) !== (el.pages[0] ?? 0)) continue
          const { dy } = boxSeparation(el.boxes, fig.boxes)
          if (dy > 45) continue
          if (xOverlap(el.boxes, fig.boxes) < Math.min(24, 0.25 * (fig.boxes[2] - fig.boxes[0]))) continue
          findings.push({
            object: el.obj, page: (el.pages[0] ?? 0) + 1,
            why: `the line ${JSON.stringify(text.slice(0, 60))} follows the "Figure N" caption convention and adjoins a Figure, but is tagged ${el.mappedRole} instead of Caption`,
          })
          break
        }
      }
      return findings
    },
  },
  {
    condition: '13-005',
    title: 'ActualText used where alternative text is appropriate',
    evidence: (doc) => {
      const figs = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Figure')
      if (!figs.length) return { ok: false, why: 'no Figure element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if ((el.mappedRole ?? '') !== 'Figure') continue
        if (el.actualText == null || el.alt != null) continue
        const hasTextRuns = el.allRuns.length > 0
        const graphicArea = el.allGraphics.reduce((a, g) => a + Math.max(0, g.box[2] - g.box[0]) * Math.max(0, g.box[3] - g.box[1]), 0)
        if (hasTextRuns && graphicArea < 3000) continue
        if (graphicArea < 500) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the Figure exposes only ActualText ${JSON.stringify((el.actualText ?? '').slice(0, 60))} with no /Alt; a spatial graphic is consumed as a description, not as literal replacement text`,
        })
      }
      return findings
    },
  },
  {
    condition: '13-006',
    title: 'Grouped graphics tagged as independent figures',
    evidence: (doc) => {
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const byParent = new Map()
      for (const el of doc.elements) {
        if (el.parent) byParent.set(el.parent, [...(byParent.get(el.parent) ?? []), el])
      }
      for (const [parent, kids] of byParent) {
        const figs = kids.filter((k) => (k.mappedRole ?? '') === 'Figure' && k.boxes && (k.alt || k.actualText))
        if (figs.length < 2) continue
        for (let i = 0; i < figs.length; i++) {
          for (let j = i + 1; j < figs.length; j++) {
            const a = figs[i], b = figs[j]
            const altA = a.alt ?? a.actualText, altB = b.alt ?? b.actualText
            if (!isShapeDescription(altA ?? '') || !isShapeDescription(altB ?? '')) continue
            if ((a.pages[0] ?? 0) !== (b.pages[0] ?? 0)) continue
            const { dx, dy } = boxSeparation(a.boxes, b.boxes)
            if (Math.max(dx, dy) > 12) continue
            findings.push({
              object: a.obj, page: (a.pages[0] ?? 0) + 1,
              why: `two touching figures describe only their parts (${JSON.stringify(altA.slice(0, 40))}, ${JSON.stringify(altB.slice(0, 40))}); strokes that form one shape should be one grouped Figure`,
            })
          }
        }
      }
      return findings
    },
  },
  {
    condition: '13-008',
    title: 'Outlined text figure without verbatim replacement text',
    evidence: (doc) => {
      const figs = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Figure' && e.allGraphics.length)
      if (!figs.length) return { ok: false, why: 'no graphic Figure element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if ((el.mappedRole ?? '') !== 'Figure') continue
        if (el.actualText != null) continue
        if (!el.allGraphics.length || el.allRuns.length > 0) continue
        const alt = el.alt
        if (!alt) continue
        const stencil = /(stencil|schablonenschrift|wortmarke|wordmark|outlined|kontur)/i.test(alt)
        const letterCount = /(ein|zwei|drei|vier|fünf|fuenf|sechs|one|two|three|four|five|six|\\d)[\\s-]*(buchstab|letter)/i.test(alt)
        if (!stencil && !letterCount) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the figure reproduces lettering whose carrier is described (${JSON.stringify(alt.slice(0, 70))}), but the lettering itself has no ActualText transcription`,
        })
      }
      return findings
    },
  },
]
