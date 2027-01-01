// Experiment 2 (CARD-01): Harris-Matrix Partial-Order Reading-Order Verifier
// Source field: Archaeology & Stratigraphy (sparse precedence DAG + abstention on incomparable pairs)
// Pure single-PDF analysis. Zero AI. Zero access to keys, filenames, or sibling files.
import { readFileSync } from 'node:fs'
import { inspectPdfBuffer } from '../shared/pdf-inspect.mjs'

export const TARGET_CONDITIONS = ['09-001', '28-001']

function xOverlap(a, b) {
  return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
}
function yOverlap(a, b) {
  return Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
}
function widthOf(b) { return Math.max(1, b[2] - b[0]) }

function extractOrdinal(text) {
  const t = text.trim()
  const m = t.match(/^(?:step|schritt|étape|etape|nr\.?|no\.?)?\s*(\d{1,2})[.):\s]/i)
  return m ? parseInt(m[1], 10) : null
}

export function evaluateBuffer(buf) {
  const doc = inspectPdfBuffer(buf)

  // Map each structure node to its earliest DFS reading-order index
  const nodeFirstIdx = new Map()
  const annotItems = []
  const blockItems = []
  const seenLeafBlocks = new Set()

  for (let idx = 0; idx < doc.readingOrderItems.length; idx++) {
    const it = doc.readingOrderItems[idx]
    let cur = it.node
    while (cur) {
      if (!nodeFirstIdx.has(cur.objId)) nodeFirstIdx.set(cur.objId, idx)
      cur = cur.parent
    }
    if (it.kind === 'annot') {
      if (it.annot && it.annot.subtype !== 'Link' && it.annot.subtype !== 'Widget' && it.bbox) {
        annotItems.push({
          kind: 'annot',
          orderIdx: idx,
          subtype: it.annot.subtype,
          bbox: it.bbox,
          text: it.text || '',
        })
      }
      continue
    }
    const n = it.node
    if (!n || !it.bbox) continue
    let block = n
    while (
      block.parent &&
      !['Document', 'Part', 'Art', 'Sect', 'Div', 'BlockQuote', 'Note', 'Aside'].includes(block.parent.role)
    ) {
      if (['Table', 'L', 'Figure', 'Caption', 'Note', 'Form'].includes(block.parent.role)) {
        block = block.parent
      } else {
        break
      }
    }
    if (seenLeafBlocks.has(block.objId)) continue
    seenLeafBlocks.add(block.objId)
    const bbox = doc.nodeBbox(block)
    if (!bbox) continue
    blockItems.push({
      objId: block.objId,
      orderIdx: nodeFirstIdx.get(block.objId) ?? idx,
      role: block.role,
      parentObjId: block.parent?.objId ?? null,
      bbox,
      text: doc.nodeText(block),
    })
  }

  const violations = []
  let hasAmbiguousFloat = false

  // Check for ambiguous floating roles anywhere in the structure tree (Note, Caption)
  for (const n of doc.nodes) {
    if (n.role === 'Note' || n.role === 'Caption') hasAmbiguousFloat = true
  }

  const pageContentLeft = Math.min(...blockItems.map(b => b.bbox[0]), 48)
  const pageContentRight = Math.max(...blockItems.map(b => b.bbox[2]), 547)
  const contentWidth = Math.max(100, pageContentRight - pageContentLeft)

  // Inspect sibling lists at EVERY container level (Document, Sect, Div, etc.)
  for (const parent of doc.nodes) {
    if (!['Document', 'Part', 'Art', 'Sect', 'Div'].includes(parent.role)) continue
    const siblings = parent.children
      .map(c => ({
        node: c,
        objId: c.objId,
        role: c.role,
        orderIdx: nodeFirstIdx.get(c.objId) ?? Infinity,
        bbox: doc.nodeBbox(c),
        text: doc.nodeText(c),
      }))
      .filter(s => s.bbox && Number.isFinite(s.orderIdx))

    if (siblings.length < 2) continue

    // Rule 1: Explicit Ordinal Precedence (1 -> 2 -> 3 -> 4) among siblings
    const ordSibs = siblings
      .map(s => ({ s, ord: extractOrdinal(s.text) }))
      .filter(x => x.ord !== null && x.ord >= 1 && x.ord <= 12)
    const ordSet = new Set(ordSibs.map(x => x.ord))
    const hasOrdinalGroup = ordSet.has(1) && ordSet.has(2) && ordSibs.length >= 2
    const ordinalObjIds = new Set(hasOrdinalGroup ? ordSibs.map(x => x.s.objId) : [])

    if (hasOrdinalGroup) {
      const byOrd = new Map()
      for (const x of ordSibs) {
        if (!byOrd.has(x.ord)) byOrd.set(x.ord, x.s)
        else byOrd.set(x.ord, null)
      }
      const uniqueOrds = [...byOrd.entries()].filter(([, v]) => v !== null).sort((a, b) => a[0] - b[0])
      for (let i = 0; i + 1 < uniqueOrds.length; i++) {
        const [o1, s1] = uniqueOrds[i]
        const [o2, s2] = uniqueOrds[i + 1]
        if (o2 === o1 + 1 && s1.orderIdx > s2.orderIdx) {
          violations.push({
            condition: '09-001',
            detail: `Ordinal precedence violated: item ${o1} ("${s1.text.slice(0, 30)}") follows item ${o2} ("${s2.text.slice(0, 30)}")`,
          })
        }
      }
    }

    // Rule 2: Same-Column Vertical Stack, Full-Width Band, and Equal-Column Left-to-Right Precedence
    for (let i = 0; i < siblings.length; i++) {
      for (let j = i + 1; j < siblings.length; j++) {
        const a = siblings[i]
        const b = siblings[j]
        if (['Note', 'Caption', 'Figure'].includes(a.role) || ['Note', 'Caption', 'Figure'].includes(b.role)) continue
        if (ordinalObjIds.has(a.objId) && ordinalObjIds.has(b.objId)) continue

        // Vertical separation check (PDF Y increases upward)
        const [upper, lower] = a.bbox[1] > b.bbox[3] - 2 ? [a, b]
          : (b.bbox[1] > a.bbox[3] - 2 ? [b, a] : [null, null])

        if (upper) {
          const ov = xOverlap(upper.bbox, lower.bbox)
          const minW = Math.min(widthOf(upper.bbox), widthOf(lower.bbox))
          const sameColumn = ov >= minW * 0.65 && Math.abs(upper.bbox[0] - lower.bbox[0]) < 40
          const upperFull = widthOf(upper.bbox) >= contentWidth * 0.68 && upper.text.length > 0
          const lowerFull = widthOf(lower.bbox) >= contentWidth * 0.68 && lower.text.length > 0

          if (sameColumn || upperFull || lowerFull) {
            if (upper.orderIdx > lower.orderIdx) {
              violations.push({
                condition: '09-001',
                detail: `Vertical precedence violated (${sameColumn ? 'same-column' : 'full-width band'}): "${upper.text.slice(0, 30)}" (y=${Math.round(upper.bbox[1])}) tagged after "${lower.text.slice(0, 30)}" (y=${Math.round(lower.bbox[1])})`,
              })
            }
          }
        } else {
          // Side-by-side siblings (vertical overlap, horizontal separation)
          const xOv = xOverlap(a.bbox, b.bbox)
          const yOv = yOverlap(a.bbox, b.bbox)
          if (xOv === 0 && yOv > 10) {
            const wA = widthOf(a.bbox), wB = widthOf(b.bbox)
            const ratio = Math.min(wA, wB) / Math.max(wA, wB)
            if (ratio < 0.7) {
              // Asymmetric widths (main column + narrow sidebar) -> genuinely ambiguous
              hasAmbiguousFloat = true
            } else {
              // Balanced multi-column pair -> left column strictly precedes right column
              const [left, right] = a.bbox[0] < b.bbox[0] ? [a, b] : [b, a]
              if (left.orderIdx > right.orderIdx) {
                violations.push({
                  condition: '09-001',
                  detail: `Side-by-side column precedence violated: left column "${left.text.slice(0, 30)}" tagged after right column "${right.text.slice(0, 30)}"`,
                })
              }
            }
          }
        }
      }
    }
  }

  // Rule 3: Comment/Text Annotation Anchor Precedence (28-001)
  for (const ann of annotItems) {
    const annMidY = (ann.bbox[1] + ann.bbox[3]) / 2
    let anchor = null
    let bestDist = Infinity
    for (const b of blockItems) {
      const bMidY = (b.bbox[1] + b.bbox[3]) / 2
      const vOverlap = Math.min(ann.bbox[3], b.bbox[3]) - Math.max(ann.bbox[1], b.bbox[1])
      const dist = vOverlap >= -4 ? 0 : Math.abs(annMidY - bMidY)
      if (dist < bestDist) {
        bestDist = dist
        anchor = b
      }
    }
    if (!anchor || bestDist > 40) continue
    for (const b of blockItems) {
      if (b.objId === anchor.objId) continue
      if (b.bbox[3] < anchor.bbox[1] - 4 && b.orderIdx > anchor.orderIdx) {
        if (ann.orderIdx > b.orderIdx) {
          violations.push({
            condition: '28-001',
            detail: `Annotation ("${ann.text.slice(0, 25)}") anchored at y=${Math.round(anchor.bbox[1])} tagged after subsequent block "${b.text.slice(0, 25)}"`,
          })
          break
        }
      }
    }
  }

  if (violations.length > 0) {
    return {
      verdict: 'fail',
      conditions: [...new Set(violations.map(v => v.condition))],
      violations,
    }
  }
  if (hasAmbiguousFloat) {
    return {
      verdict: 'abstain',
      conditions: [],
      reason: 'Ambiguous floating region (sidebar, caption, or footnote) with no strict DAG violation',
    }
  }
  return { verdict: 'pass', conditions: [], violations: [] }
}

export function evaluatePdfPath(pdfPath) {
  return evaluateBuffer(readFileSync(pdfPath))
}
