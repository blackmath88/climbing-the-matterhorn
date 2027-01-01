// Conditions 15-001, 15-002, 16-003, 01-006, 24-001, 17-001.
//
// 15-001/15-002 borrow from index-term verification in lexicography: the
// headword of an entry is set in bold to mark its function; a bold cell that
// every other cell in its line depends on for orientation is a header cell,
// whatever tag it carries.
//
// 16-003 borrows from street-numbering ordnance: consecutive house numbers
// imply a street (a list); a row of numbered panels without a street name is
// still a street. Printed 1./2./3. sequences are a list even in flat tags.
//
// 01-006 borrows from metrology: an instrument's declared unit must match
// the scale it is read against; a declared "disc" numbering attribute read
// against printed digits is a mislabeled unit.
//
// 24-001 borrows from customs declarations: a paper form field must declare
// its role and description; a Form without its PrintField declaration is an
// undeclared item.
//
// 17-001 borrows from mathematics typesetting conventions: an equation set
// with an equals sign between short operands is displayed mathematics and
// is classified by form, not by subject.
import { isArithmeticAssignment, listMarker } from '../lib/lex.mjs'

function rowsOf(table) {
  const out = []
  const walk = (el) => {
    for (const k of el.kids) {
      if (k.role === 'TR') out.push(k)
      if (k.role) walk(k)
    }
  }
  walk(table)
  return out.sort((a, b) => a.order - b.order)
}

export const tableListChecks = [
  {
    condition: '15-002',
    title: 'Column header cell not tagged as a header',
    evidence: (doc) => {
      const tables = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Table')
      if (!tables.length) return { ok: false, why: 'no Table element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const table of doc.elements.filter((e) => (e.mappedRole ?? '') === 'Table')) {
        const rows = rowsOf(table)
        if (rows.length < 2) continue
        const headRow = rows[0]
        const cells = headRow.kids.filter((k) => k.role === 'TD' || k.role === 'TH')
        if (cells.length < 2) continue
        const thCells = cells.filter((c) => c.role === 'TH')
        if (!thCells.length) continue // no header row here to demote from
        const rowHasRowScope = cells.some((c) => c.scope === 'Row')
        if (rowHasRowScope) continue // a row-header row, not a column header row
        const body = rows.slice(1)
        for (const c of cells) {
          if (c.role !== 'TD' || !c.allRuns.length || !c.allRuns.every((r) => r.bold)) continue
          if ((c.allText || '').length > 40) continue
          // the cells below in the same column position must be regular data
          const idx = cells.indexOf(c)
          const below = body.map((r) => r.kids.filter((k) => k.role === 'TD' || k.role === 'TH')[idx]).filter(Boolean)
          if (!below.length) continue
          if (below.some((b) => b.allRuns.length && b.allRuns.every((r) => r.bold))) continue
          findings.push({
            object: c.obj, page: (c.pages[0] ?? 0) + 1,
            why: `in the table's header row, ${JSON.stringify((c.allText || '').trim())} is set in bold beside TH cells while the cells below it are regular data, but it is tagged TD instead of TH`,
          })
        }
      }
      return findings
    },
  },
  {
    condition: '15-001',
    title: 'Row header cell not tagged as a header',
    evidence: (doc) => {
      const tables = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Table')
      if (!tables.length) return { ok: false, why: 'no Table element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const table of doc.elements.filter((e) => (e.mappedRole ?? '') === 'Table')) {
        const rows = rowsOf(table)
        if (rows.length < 2) continue
        const cellsOf = (r) => r.kids.filter((k) => k.role === 'TD' || k.role === 'TH')
        const firstCol = rows.map((r) => cellsOf(r)[0]).filter(Boolean)
        // corroboration: another row leads with a TH in the same column position
        const anyTh = firstCol.some((c) => c.role === 'TH')
        const anyThInTable = rows.some((r) => cellsOf(r).some((c) => c.role === 'TH'))
        if (!anyTh && !anyThInTable) continue
        for (const row of rows) {
          const cells = cellsOf(row)
          if (cells.length < 2) continue
          const first = cells[0]
          if (!first.allRuns.length || !first.allRuns.every((r) => r.bold)) continue
          if (!cells.slice(1).some((c) => c.allRuns.length && !c.allRuns.every((r) => r.bold))) continue
          if (first.role === 'TH') continue
          if ((first.allText || '').length > 40) continue
          // when no sibling row leads with a TH, require two such demoted rows
          if (!anyTh) {
            const demoted = rows.filter((r) => {
              const c = cellsOf(r)
              return c.length >= 2 && c[0].role === 'TD' && c[0].allRuns.length && c[0].allRuns.every((x) => x.bold)
            })
            if (demoted.length < 2) continue
          }
          findings.push({
            object: first.obj, page: (first.pages[0] ?? 0) + 1,
            why: `the leading cell of its row, ${JSON.stringify((first.allText || '').trim())}, is set in bold against regular data cells, but it is tagged TD instead of TH with a Row scope`,
          })
        }
      }
      return findings
    },
  },
  {
    condition: '16-003',
    title: 'Content is a list but is not tagged as a list',
    evidence: (doc) => {
      if (!doc.elements.some((e) => e.allRuns.length)) return { ok: false, why: 'no tagged text' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const byParent = new Map()
      for (const el of doc.elements) {
        if (el.parent) byParent.set(el.parent, [...(byParent.get(el.parent) ?? []), el])
      }
      for (const [parent, kids] of byParent) {
        // skip anything already under list structure
        let anc = parent
        let inList = false
        while (anc) { if (anc.mappedRole === 'L' || anc.mappedRole === 'LI') inList = true; anc = anc.parent }
        if (inList) continue
        const seq = kids.filter((k) => k.allRuns.length).sort((a, b) => a.order - b.order)
        const markers = seq.map((k) => ({ el: k, m: listMarker((k.ownText || k.allText || '').trim()) }))
        // runs of 3+ consecutive decimal markers among siblings
        const hasListAncestor = (el) => {
          let anc = el
          while (anc) {
            if (anc.mappedRole === 'L' || anc.mappedRole === 'LI') return true
            anc = anc.parent
          }
          return false
        }
        const hasListDescendant = (el) => {
          const walk = (e) => {
            for (const k of e.kids) {
              if (k.role === 'L' || k.role === 'LI') return true
              if (k.role && walk(k)) return true
            }
            return false
          }
          return walk(el)
        }
        let i = 0
        while (i < markers.length) {
          if (markers[i].m?.type !== 'decimal') { i++; continue }
          let j = i
          while (j + 1 < markers.length && markers[j + 1].m?.type === 'decimal' && markers[j + 1].m.n === markers[j].m.n + 1) j++
          if (j - i + 1 >= 3) {
            const items = markers.slice(i, j + 1).map((x) => x.el)
            // a printed list sits in one column with a steady rhythm
            const starts = items.map((e) => e.allRuns[0]?.x).filter((x) => x != null)
            if (starts.length === items.length) {
              const spread = Math.max(...starts) - Math.min(...starts)
              if (spread > 18) { i = j + 1; continue }
            }
            const ys = items.map((e) => e.allRuns[0]?.y).filter((y) => y != null)
            if (ys.length === items.length && ys.length >= 3) {
              const gaps = ys.slice(1).map((y, k) => Math.abs(ys[k] - y))
              const minGap = Math.min(...gaps), maxGap = Math.max(...gaps)
              if (maxGap > minGap * 2.4 + 8) { i = j + 1; continue }
            }
            const underList = items.some(hasListAncestor) || items.some(hasListDescendant) || kids.some((k) => k.mappedRole === 'L' || k.mappedRole === 'LI')
            if (!underList) {
              findings.push({
                object: items[0].obj, page: (items[0].pages[0] ?? 0) + 1,
                why: `${items.length} sibling paragraphs run as a printed step list (${items.map((e) => JSON.stringify((e.ownText || '').trim().slice(0, 12))).slice(0, 3).join(', ')}), but no L/LI structure exists`,
              })
            }
          }
          i = j + 1
        }
        // three or more identical bullet markers
        const bulletSeq = markers.filter((x) => x.m?.type === 'disc')
        if (bulletSeq.length >= 3 && bulletSeq.every((x) => (x.el.mappedRole ?? '') !== 'LBody') && !kids.some((k) => k.mappedRole === 'L' || k.mappedRole === 'LI') && !bulletSeq.some((x) => hasListDescendant(x.el))) {
          let contiguous = true
          for (let i = 1; i < bulletSeq.length; i++) {
            if (seq.indexOf(bulletSeq[i].el) !== seq.indexOf(bulletSeq[i - 1].el) + 1) contiguous = false
          }
          if (contiguous) {
            findings.push({
              object: bulletSeq[0].el.obj, page: (bulletSeq[0].el.pages[0] ?? 0) + 1,
              why: `${bulletSeq.length} sibling paragraphs begin with the same printed bullet, but no L/LI structure exists`,
            })
          }
        }
      }
      return findings
    },
  },
  {
    condition: '01-006',
    title: 'List numbering attribute contradicts the printed markers',
    evidence: (doc) => {
      const lists = doc.elements.filter((e) => (e.mappedRole ?? '') === 'L' && e.listNumbering)
      if (!lists.length) return { ok: false, why: 'no L element with a ListNumbering attribute' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const list of doc.elements) {
        if ((list.mappedRole ?? '') !== 'L' || !list.listNumbering) continue
        const items = list.kids.filter((k) => k.role === 'LI')
        const labels = items.map((li) => li.kids.filter((k) => k.role === 'Lbl')).flat()
        const texts = labels.map((l) => (l.allText || '').trim())
        if (!texts.length) continue
        const printed = texts.map((t) => listMarker(t + ' ')).filter(Boolean)
        const printedKind = printed.length && printed.every((m) => m.type === printed[0].type) ? printed[0].type : null
        if (!printedKind) continue
        const attrKind = list.listNumbering === 'Decimal' || list.listNumbering === 'LowerRoman' || list.listNumbering === 'UpperRoman' || list.listNumbering === 'LowerAlpha' || list.listNumbering === 'UpperAlpha' ? 'decimal' : 'disc'
        if (printedKind !== attrKind) {
          findings.push({
            object: list.obj, page: (list.pages[0] ?? 0) + 1,
            why: `the list declares /ListNumbering ${list.listNumbering} but the printed markers are ${texts.map((t) => JSON.stringify(t)).slice(0, 3).join(', ')}`,
          })
        }
      }
      return findings
    },
  },
  {
    condition: '24-001',
    title: 'Paper form field without PrintField attributes',
    evidence: (doc) => {
      const forms = doc.elements.filter((e) => (e.mappedRole ?? '') === 'Form')
      if (!forms.length) return { ok: false, why: 'no Form element' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if ((el.mappedRole ?? '') !== 'Form') continue
        if (el.printFieldRole || el.printFieldDesc) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the Form element ${JSON.stringify((el.allText || '').trim().slice(0, 40))} carries no PrintField dictionary (/O /PrintField with /Role and /Desc)`,
        })
      }
      return findings
    },
  },
  {
    condition: '17-001',
    title: 'Mathematical expression not tagged with a Formula tag',
    evidence: (doc) => {
      if (!doc.elements.some((e) => e.allRuns.length && e.decoded)) return { ok: false, why: 'no decodable tagged text' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if (!el.runs.length || !el.decoded) continue
        const text = el.ownText
        if (!isArithmeticAssignment(text)) continue
        if ((el.mappedRole ?? '') === 'Formula') continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `the element text is the displayed equation ${JSON.stringify(text.trim())} between short operands, but it is tagged ${el.mappedRole} instead of Formula`,
        })
      }
      return findings
    },
  },
]
