// Conditions 19-001, 19-002, 28-001.
//
// 19-001/19-002 borrow from plate-number verification in museum inventories:
// a caption key in the text must match the numbered exhibit it points to,
// and that exhibit must be registered under the right category (note vs.
// division, reference vs. plain span).
//
// 28-001 borrows from chain-of-custody timestamps in forensic logging: a
// log entry must appear at the moment of its anchor event; an annotation
// recorded after a later printed step is out of order.
import { leadingKey, isOnlyKey, boxSeparation, xOverlap } from '../lib/lex.mjs'

function keyRefs(doc) {
  // elements whose entire text is a bracketed/parenthesised key, plus keys
  // that lead an element (note bodies, source entries)
  const only = []
  const lead = []
  for (const el of doc.elements) {
    const t = (el.allText || '').trim()
    if (!t) continue
    if (isOnlyKey(t)) only.push(el)
    const k = leadingKey(t)
    if (k) lead.push({ el, key: k.key, kind: k.kind })
  }
  return { only, lead }
}

export const noteChecks = [
  {
    condition: '19-001',
    title: 'Footnotes or endnotes are not tagged as Note',
    evidence: (doc) => {
      const refs = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Reference')
      if (!refs.length) return { ok: false, why: 'no Reference element carrying a note key' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const underNoteOrRef = (el) => {
        let anc = el
        while (anc) {
          if (anc.mappedRole === 'Note' || anc.mappedRole === 'Reference') return true
          anc = anc.parent
        }
        return false
      }
      const refKeys = new Set()
      for (const el of doc.elements) {
        if ((el.mappedRole ?? '') !== 'Reference' || !el.runs.length) continue
        const k = leadingKey(el.ownText.trim())
        if (k && k.kind === 'paren') refKeys.add(k.key)
      }
      if (!refKeys.size) return findings
      for (const el of doc.elements) {
        if (!el.runs.length) continue
        if (underNoteOrRef(el)) continue
        const t = el.ownText.trim()
        const k = leadingKey(t)
        if (!k || k.kind !== 'paren' || !refKeys.has(k.key)) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the element begins with the note key (${k.key}) matching a Reference marker elsewhere, but is tagged ${el.mappedRole} instead of Note`,
        })
      }
      return findings
    },
  },
  {
    condition: '19-002',
    title: 'References are not tagged as Reference',
    evidence: (doc) => {
      const keys = keyRefs(doc)
      if (!keys.lead.length) return { ok: false, why: 'no bracketed or parenthesised key anywhere' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const { lead } = keyRefs(doc)
      // source entries: elements whose text begins with a key
      const entryKeys = new Map()
      for (const { el, key } of lead) entryKeys.set(key, (entryKeys.get(key) ?? 0) + 1)
      const underNoteOrRef = (el) => {
        let anc = el
        while (anc) {
          if (anc.mappedRole === 'Note' || anc.mappedRole === 'Reference') return true
          anc = anc.parent
        }
        return false
      }
      for (const el of doc.elements) {
        if (!el.runs.length) continue
        if (underNoteOrRef(el)) continue
        const t = el.ownText.trim()
        if (!isOnlyKey(t)) continue
        if ((el.mappedRole ?? '') === 'Reference') continue
        const k = leadingKey(t)
        if (!k) continue
        // there must be a second occurrence (the source entry) to pair with
        if ((entryKeys.get(k.key) ?? 0) < 2) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the marker (${k.key}) points at a matching source entry elsewhere in the document, but is tagged ${el.mappedRole} instead of Reference`,
        })
      }
      return findings
    },
  },
  {
    condition: '28-001',
    title: 'Annotation not in reading order',
    evidence: (doc) => {
      const annEls = doc.elements.filter((e) => e.annotations.length)
      if (!annEls.length) return { ok: false, why: 'no annotation linked into the structure tree' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        for (const a of el.annotations) {
          if (a.subtype === 'Link' || a.subtype === 'Widget') continue
          if (!a.rect) continue
          const rect = a.rect
          const pageIdx = a.page ?? el.pages[0] ?? 0
          const iconCenter = (rect[0] + rect[2]) / 2
          const samePage = doc.elements.filter((e) => e !== el && e.allRuns.length && e.boxes && (e.pages ?? []).includes(pageIdx) && e.order < el.order)
          for (const other of samePage) {
            const ob = other.boxes
            // the other block sits clearly below the annotation icon...
            if (ob[3] > rect[1] - 30) continue
            // ...roughly in its horizontal region...
            const iconLeft = rect[0] - 120, iconRight = rect[2] + 120
            if (Math.min(iconRight, ob[2]) - Math.max(iconLeft, ob[0]) <= 8) continue
            // ...and is read EARLIER than the annotation
            const gap = rect[1] - ob[3]
            findings.push({
              object: el.obj, page: pageIdx + 1,
              why: `the comment annotation (icon at y≈${Math.round(rect[1])}) is read after the block ${JSON.stringify((other.allText || '').trim().slice(0, 40))}, which lies ${Math.round(gap)}pt below the icon`,
            })
            break
          }
        }
      }
      return findings
    },
  },
]
