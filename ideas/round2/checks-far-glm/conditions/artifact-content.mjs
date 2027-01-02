// Conditions 01-001, 01-002, 18-001: content/artifact boundary decisions.
//
// Shared idea (borrowed from bird-song monitoring in bioacoustics): separate
// biological signals from abiotic noise by STRUCTURE, not by meaning. Page
// furniture (folios, running heads, ornaments) is text with no message
// structure: digit-only strings, series labels with a page number, repeated
// identical glyphs. A sentence (capital letter, full stop, real words) has
// message structure and must never live inside an artifact.
import { looksLikeFurniture, looksLikeOrnament, endsSentence, marginBand } from '../lib/lex.mjs'

export const artifactContentChecks = [
  {
    condition: '01-001',
    title: 'Artifact is tagged as real content',
    evidence: (doc) => {
      if (!doc.elements.length) return { ok: false, why: 'no structure tree' }
      if (!doc.elements.some((e) => e.allRuns.length)) return { ok: false, why: 'no tagged text runs' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if (!el.runs.length) continue
        const text = el.ownText
        if (el.alt || el.actualText) continue // carries an explicit alternative; not bare decoration
        if (looksLikeOrnament(text)) {
          findings.push({ object: el.obj, page: (el.pages[0] ?? 0) + 1,
            why: `element ${el.mappedRole} contains only the repeated ornament glyph sequence ${JSON.stringify(text.trim())}, which carries no sentence structure` })
          continue
        }
        if (looksLikeFurniture(text)) {
          const pageIdx = el.pages[0] ?? 0
          const page = doc.pages[pageIdx]
          const box = el.boxes
          if (box && page && marginBand(page, box)) {
            findings.push({ object: el.obj, page: pageIdx + 1,
              why: `page furniture (${JSON.stringify(text.trim())}) sits in the ${marginBand(page, box)} margin band but is tagged as content ${el.mappedRole}` })
          }
        }
      }
      return findings
    },
  },
  {
    condition: '01-002',
    title: 'Real content is marked as artifact',
    evidence: (doc) => {
      const runs = doc.pages.flatMap((p) => p.runs)
      const artRuns = runs.filter((r) => r.artifact && r.text != null && r.text.trim())
      if (!artRuns.length) return { ok: false, why: 'no text inside artifacts' }
      return { ok: true }
    },
    run: (doc) => {
      // group artifact runs into text blocks by marked-content region
      const groups = new Map()
      doc.pages.forEach((page, pIdx) => {
        for (const r of page.runs) {
          if (!r.artifact || r.text == null) continue
          const gkey = r.markId ?? { page, y: r.y, x: r.x }
          const g = groups.get(gkey) ?? { page: pIdx, runs: [] }
          g.runs.push(r)
          groups.set(gkey, g)
        }
      })
      const findings = []
      for (const g of groups.values()) {
        const text = g.runs.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim()
        if (looksLikeFurniture(text) || looksLikeOrnament(text)) continue
        const letters = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length
        if (letters < 12) continue
        if (!endsSentence(text)) continue
        const page = doc.pages[g.page]
        const box = [Math.min(...g.runs.map((r) => r.box[0])), Math.min(...g.runs.map((r) => r.box[1])),
          Math.max(...g.runs.map((r) => r.box[2])), Math.max(...g.runs.map((r) => r.box[3]))]
        findings.push({ object: null, page: g.page + 1,
          why: `an artifact region hides the full sentence ${JSON.stringify(text.slice(0, 70))} (${letters} letters, sentence structure) at (${box.map((v) => v.toFixed(0)).join(', ')})` })
      }
      return findings
    },
  },
  {
    condition: '18-001',
    title: 'Headers and footers are not marked as pagination artifacts',
    evidence: (doc) => {
      const artRuns = doc.pages.flatMap((p) => p.runs).filter((r) => r.artifact && r.text != null && r.text.trim())
      if (!artRuns.length) return { ok: false, why: 'no text inside artifacts' }
      if (!doc.pages.some((p) => p.runs.length)) return { ok: false, why: 'no text on pages' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const groups = new Map()
      doc.pages.forEach((page, pIdx) => {
        for (const r of page.runs) {
          if (!r.artifact || r.text == null) continue
          const gkey = r.markId ?? { page, y: r.y, x: r.x }
          const g = groups.get(gkey) ?? { page: pIdx, runs: [] }
          g.runs.push(r)
          groups.set(gkey, g)
        }
      })
      for (const g of groups.values()) {
        const text = g.runs.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim()
        if (!looksLikeFurniture(text)) continue
        const page = doc.pages[g.page]
        const box = [Math.min(...g.runs.map((r) => r.box[0])), Math.min(...g.runs.map((r) => r.box[1])),
          Math.max(...g.runs.map((r) => r.box[2])), Math.max(...g.runs.map((r) => r.box[3]))]
        const band = marginBand(page, box)
        if (!band) continue
        const type = g.runs[0].artifactType
        if (type === 'Pagination') continue
        findings.push({ object: null, page: g.page + 1,
          why: `page furniture ${JSON.stringify(text)} in the ${band} margin band is an artifact of type ${type ?? 'unclassified'}, not a pagination artifact` })
      }
      return findings
    },
  },
]
