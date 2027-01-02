// Conditions 09-001, 09-002, 09-003, 02-002, 14-001, 15-004.
//
// 09-002 borrows from skeletal assembly in palaeontology: bones found far
// apart do not belong to the same animal; a child found far outside the
// envelope of its siblings is not part of that container.
//
// 09-003/02-002 borrow from cue collation in theatre prompt books: a standby
// cue in the margin must pair with the moment it calls in the script; an
// unpaired cue or an uncalled moment shows the stage manager misassigned
// the roles.
//
// 14-001 borrows from map-label hierarchy in cartography: labels in the same
// size/weight class as known place-name classes are read as members of that
// class; a line in full heading style that is not a heading is misclassified.
//
// 15-004 borrows from passenger-baggage reconciliation in aviation: every
// checked bag on the load sheet must match a boarded passenger; a "table"
// whose rows each hold a single prose entry is carrying no counterpart
// column, so nothing reconciles.
//
// 09-001 borrows from wayfinding research in architecture: people read
// ordered panels column by column; tagged order that puts a later panel in
// an earlier position, against strong numbered or geometric evidence, is
// broken. Only strong evidence is reported.
import { boxSeparation, yOverlap, xOverlap, isQuoteWrapped, hasQuoteGlyphs, endsSentence, elementStyle, sameColor } from '../lib/lex.mjs'

const QUOTE_ROLES = new Set(['BlockQuote', 'Quote', 'PullQuote'])
const HEAD_ROLES = /^H[1-6]$/

function lineHeightOf(el) {
  const runs = el.allRuns
  if (!runs.length) return 12
  const sizes = runs.map((r) => r.size).sort((a, b) => a - b)
  return sizes[Math.floor(sizes.length / 2)]
}

export const structureChecks = [
  {
    condition: '09-002',
    title: 'Structure elements nested in a semantically inappropriate manner',
    evidence: (doc) => {
      const containers = doc.elements.filter((e) => QUOTE_ROLES.has(e.mappedRole ?? '') || e.mappedRole === 'Note')
      const withKids = containers.filter((e) => e.kids.filter((k) => k.role).length >= 2)
      if (!withKids.length) return { ok: false, why: 'no BlockQuote/Note container with two or more child elements' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        const isQuote = QUOTE_ROLES.has(el.mappedRole ?? '')
        const isNote = el.mappedRole === 'Note'
        if (!isQuote && !isNote) continue
        const childElems = el.kids.filter((k) => k.role)
        if (childElems.length < 2) continue
        for (const child of childElems) {
          if (!child.boxes || !child.allRuns.length) continue
          const others = childElems.filter((k) => k !== child && k.boxes && k.allRuns.length)
          if (!others.length) continue
          const union = [
            Math.min(...others.map((k) => k.boxes[0])), Math.min(...others.map((k) => k.boxes[1])),
            Math.max(...others.map((k) => k.boxes[2])), Math.max(...others.map((k) => k.boxes[3])),
          ]
          const { dx, dy } = boxSeparation(child.boxes, union)
          const threshold = Math.max(36, 2.2 * lineHeightOf(child))
          if (dy >= threshold || (dy >= 20 && dx >= threshold)) {
            findings.push({
              object: child.obj, page: (child.pages[0] ?? 0) + 1,
              why: `child ${child.mappedRole} ${JSON.stringify((child.allText || '').slice(0, 50))} sits ${Math.round(Math.max(dy, dx))}pt outside the envelope of the other children of its ${el.mappedRole} parent, so the nesting does not match the layout`,
            })
          }
        }
      }
      return findings
    },
  },
  {
    condition: '09-003',
    title: 'Structure type not semantically appropriate (after role mapping)',
    evidence: (doc) => {
      const quoteBlocks = doc.elements.filter((e) => e.runs.length && isQuoteWrapped(e.ownText))
      if (!quoteBlocks.length) return { ok: false, why: 'no complete quotation among the text elements' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const quoteBlocks = doc.elements.filter((e) => e.runs.length && isQuoteWrapped(e.ownText))
      const blockQuotes = doc.elements.filter((e) => (e.mappedRole ?? '') === 'BlockQuote')
      const unquotedQuotes = blockQuotes.filter((e) => e.runs.length && !hasQuoteGlyphs(e.ownText))
      for (const q of quoteBlocks) {
        if (QUOTE_ROLES.has(q.mappedRole ?? '')) continue
        if (unquotedQuotes.length === 0) continue // no pairing evidence of misassignment
        findings.push({
          object: q.obj, page: (q.pages[0] ?? 0) + 1,
          why: `a complete quotation ${JSON.stringify(q.allText.slice(0, 60))} is tagged ${q.mappedRole} while the document has a BlockQuote holding unquoted text, so the quote and the container role are swapped`,
        })
      }
      for (const b of unquotedQuotes) {
        if (!quoteBlocks.length) continue
        findings.push({
          object: b.obj, page: (b.pages[0] ?? 0) + 1,
          why: `a BlockQuote holds no quotation marks at all (${JSON.stringify(b.allText.slice(0, 60))}) while the document carries a real quotation elsewhere, so the block-quote role is misplaced`,
        })
      }
      // Rule C: a quotation under a heading that names it a citation or
      // extract, sitting in a plain paragraph role
      const namedHeadings = doc.elements.filter((e) => /^H[1-6]$/.test(e.mappedRole ?? '') && /(citation|extrait|extract|excerpt|quotation|quote|zitat|auszug|ausschnitt|quelle|source)/i.test(e.ownText ?? ''))
      for (const q of quoteBlocks) {
        if (QUOTE_ROLES.has(q.mappedRole ?? '')) continue
        let anc = q.parent
        while (anc) { if (QUOTE_ROLES.has(anc.mappedRole ?? '')) break; anc = anc.parent }
        if (anc) continue // the quotation already lives inside a block quote
        const heading = namedHeadings
          .filter((h) => (h.pages[0] ?? -1) === (q.pages[0] ?? -2) && h.order < q.order)
          .sort((a, b) => b.order - a.order)[0]
        if (!heading) continue
        // no other content element between heading and quotation except the
        // heading's own subtree: the quotation is what the heading names
        const between = quoteBlocks.filter((e) => e !== q && e.order > heading.order && e.order < q.order)
        if (between.length) continue
        if (unquotedQuotes.length) continue // already reported as a pair swap
        findings.push({
          object: q.obj, page: (q.pages[0] ?? 0) + 1,
          why: `a complete quotation ${JSON.stringify(q.ownText.slice(0, 60))} sits under the heading ${JSON.stringify((heading.ownText || '').trim())} but is tagged ${q.mappedRole} instead of a block quotation`,
        })
      }
      return findings
    },
  },
  {
    condition: '02-002',
    title: 'Mapping of a non-standard type is semantically inappropriate',
    evidence: (doc) => {
      if (!doc.roleMap.size) return { ok: false, why: 'no RoleMap in the structure root' }
      const quoteBlocks = doc.elements.filter((e) => e.runs.length && isQuoteWrapped(e.ownText))
      if (!quoteBlocks.length) return { ok: false, why: 'no quotation block to test the mapping against' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const customQuote = doc.elements.filter((e) => doc.roleMap.has(e.role) && e.runs.length && isQuoteWrapped(e.ownText))
      for (const q of customQuote) {
        const target = doc.roleMap.get(q.role)
        if (!QUOTE_ROLES.has(target ?? '')) {
          findings.push({
            object: q.obj, page: (q.pages[0] ?? 0) + 1,
            why: `custom type ${q.role} maps to ${target}, but the element is a complete quotation ${JSON.stringify(q.ownText.slice(0, 50))}, so the mapping is inappropriate`,
          })
        }
      }
      // custom types mapping to BlockQuote while holding clearly unquoted text,
      // when a genuine quotation exists in the document
      const realQuote = doc.elements.some((e) => e.runs.length && isQuoteWrapped(e.ownText) && (e.mappedRole === 'BlockQuote'))
      if (realQuote) {
        for (const e of doc.elements) {
          if (!doc.roleMap.has(e.role)) continue
          if ((doc.roleMap.get(e.role) ?? '') !== 'BlockQuote') continue
          if (!e.runs.length || hasQuoteGlyphs(e.ownText)) continue
          findings.push({
            object: e.obj, page: (e.pages[0] ?? 0) + 1,
            why: `custom type ${e.role} maps to BlockQuote but its text is no quotation (${JSON.stringify(e.ownText.slice(0, 50))})`,
          })
        }
      }
      return findings
    },
  },
  {
    condition: '14-001',
    title: 'Headings are not tagged',
    evidence: (doc) => {
      const headings = doc.elements.filter((e) => HEAD_ROLES.test(e.mappedRole ?? ''))
      if (!headings.length) return { ok: false, why: 'no tagged heading to learn the heading style from' }
      const paras = doc.elements.filter((e) => (e.mappedRole ?? '') === 'P' && e.allRuns.length)
      if (!paras.length) return { ok: false, why: 'no paragraphs to examine' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      // style clusters of existing headings: bold + size bucket + colour
      const headings = doc.elements.filter((e) => HEAD_ROLES.test(e.mappedRole ?? '')).map((e) => ({ el: e, style: elementStyle(e) })).filter((h) => h.style)
      const clusters = []
      for (const h of headings) {
        const c = clusters.find((k) => k.bold === h.style.bold && Math.abs(k.size - h.style.size) / k.size <= 0.15 && sameColor(k.color, h.style.color, 0.09))
        if (c) c.count++
        else clusters.push({ ...h.style, count: 1 })
      }
      // reading order of leaf-ish text elements
      const order = doc.elements.filter((e) => e.allRuns.length).sort((a, b) => a.order - b.order)
      for (let i = 0; i < order.length; i++) {
        const p = order[i]
        if ((p.mappedRole ?? '') !== 'P') continue
        const text = p.ownText.trim()
        if (!text || text.length > 64) continue
        if (/[.:!?…]["»”’)]?$/.test(text)) continue
        if (p.alt || p.actualText) continue
        if (text.split(/\s+/).length > 10) continue
        const style = elementStyle({ ...p, allRuns: p.runs })
        if (!style) continue
        const cluster = clusters.find((k) => k.bold === style.bold && Math.abs(k.size - style.size) / k.size <= 0.15 && sameColor(k.color, style.color, 0.09))
        if (!cluster) continue
        // must be followed by body text of a different (regular or smaller) style
        const next = order.slice(i + 1, i + 4).find((e) => e.allRuns.length)
        if (!next) continue
        const nextStyle = elementStyle(next)
        if (!nextStyle) continue
        const nextIsBody = !nextStyle.bold || nextStyle.size <= cluster.size * 0.85
        if (!nextIsBody) continue
        findings.push({
          object: p.obj, page: (p.pages[0] ?? 0) + 1,
          why: `paragraph ${JSON.stringify(text.slice(0, 50))} matches the document's heading style (bold ${style.bold}, ${Math.round(style.size)}pt, colour ${style.color.map((v) => v.toFixed(2))}) and is followed by body text, but is not tagged as a heading`,
        })
      }
      return findings
    },
  },
  {
    condition: '15-004',
    title: 'Content is tagged as a table but is not tabular',
    evidence: (doc) => {
      const tables = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Table')
      if (!tables.length) return { ok: false, why: 'no Table element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const table of doc.elements) {
        if ((table.mappedRole ?? '') !== 'Table') continue
        const rows = table.kids.filter((k) => k.role === 'TR')
        if (rows.length < 2) continue
        const rowCells = rows.map((r) => r.kids.filter((k) => k.role === 'TD' || k.role === 'TH'))
        if (rowCells.some((cells) => cells.length >= 2)) continue // real columns exist
        const cellElems = rowCells.flat().map((k) => k)
        const texts = cellElems.map((c) => (c.allText || '').trim())
        if (texts.some((t) => !t)) continue
        const proseLike = texts.filter((t) => endsSentence(t) && t.length >= 35)
        if (proseLike.length < Math.max(2, texts.length - 1)) continue
        findings.push({
          object: table.obj, page: (table.pages[0] ?? 0) + 1,
          why: `this Table has one cell per row and every cell holds full prose sentences (${texts.map((t) => JSON.stringify(t.slice(0, 24))).slice(0, 3).join(', ')}), so the tabular model does not fit the content`,
        })
      }
      return findings
    },
  },
  {
    condition: '09-001',
    title: 'Tags are not in logical reading order',
    evidence: (doc) => {
      const content = doc.elements.filter((e) => e.allRuns.length && e.boxes)
      if (content.length < 3) return { ok: false, why: 'too few content elements to compare orders' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const byParent = new Map()
      for (const el of doc.elements) {
        if (el.parent) byParent.set(el.parent, [...(byParent.get(el.parent) ?? []), el])
      }
      for (const [parent, kids] of byParent) {
        const inTree = kids.filter((k) => k.allRuns.length).sort((a, b) => a.order - b.order)
        // (a) printed step numbers must not go backwards in tagged order
        const numbered = inTree
          .map((el) => ({ el, m: /^\s*(\d{1,2})[.)]\s/.exec((el.allText || '').trim()) }))
          .filter((k) => k.m)
        for (let i = 1; i < numbered.length; i++) {
          const a = parseInt(numbered[i - 1].m[1], 10), b = parseInt(numbered[i].m[1], 10)
          if (b < a) {
            findings.push({
              object: numbered[i].el.obj, page: (numbered[i].el.pages[0] ?? 0) + 1,
              why: `tagged order presents "${numbered[i].m[0].trim()}" (step ${b}) before step ${a}, inverting the printed numbering`,
            })
          }
        }
        // (b) side-by-side blocks: the right-hand block must not be read first
        const boxed = inTree.filter((k) => k.boxes)
        for (let i = 0; i < boxed.length; i++) {
          for (let j = i + 1; j < boxed.length; j++) {
            const a = boxed[i], b = boxed[j]
            const ba = a.boxes, bb = b.boxes
            if ((a.pages[0] ?? 0) !== (b.pages[0] ?? 0)) continue
            const page = doc.pages[a.pages[0] ?? 0]
            const w = page?.width ?? 595
            const aRight = ba[0] >= w / 2 - 6, aLeft = ba[2] <= w / 2 + 6
            const bLeft = bb[2] <= w / 2 + 6
            if (!aRight || !bLeft) continue
            const overlap = yOverlap(ba, bb)
            const minH = Math.min(ba[3] - ba[1], bb[3] - bb[1])
            if (overlap < Math.max(12, 0.5 * minH)) continue
            if (ba[0] - bb[2] < 8) continue
            const aText = (a.allText || '').trim(), bText = (b.allText || '').trim()
            if (!aText || !bText) continue
            findings.push({
              object: b.obj, page: (b.pages[0] ?? 0) + 1,
              why: `the right-hand block ${JSON.stringify(aText.slice(0, 30))} is read before the left-hand block ${JSON.stringify(bText.slice(0, 30))} although they sit side by side`,
            })
          }
        }
      }
      const seen = new Set()
      return findings.filter((f) => {
        const key = f.object + '|' + f.why.slice(0, 40)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    },
  },
]
