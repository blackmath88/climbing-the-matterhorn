// Experiment 1 (CARD-02): Accounting-Forensics Cross-Field Invariant Auditor
// Pure single-PDF analysis. Zero AI. Zero access to keys, filenames, or sibling files.
import { readFileSync } from 'node:fs'
import { inspectPdfBuffer } from '../shared/pdf-inspect.mjs'

export const TARGET_CONDITIONS = [
  '01-006', '02-002', '13-001', '13-005', '13-008',
  '15-001', '15-002', '15-004', '16-003', '19-001', '24-001',
]

function getAttr(node, owner, key) {
  for (const a of node.attrs) {
    if (owner && a['/O'] !== owner) continue
    if (key in a) return a[key]
  }
  return null
}

export function evaluateBuffer(buf) {
  const doc = inspectPdfBuffer(buf)
  const findings = []
  const abstentions = []

  // 1. RoleMap Semantic Contradiction (02-002)
  for (const [custom, target] of Object.entries(doc.roleMap)) {
    const lc = custom.toLowerCase()
    if (/(quote|cite|citation|blockquote)/.test(lc) && target !== 'BlockQuote' && target !== 'Quote') {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /${target} contradicts quote/citation semantics` })
    } else if (/(footnote|endnote|\bnote\b)/.test(lc) && target !== 'Note') {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /${target} contradicts note semantics` })
    } else if (/(caption|legende)/.test(lc) && target !== 'Caption') {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /${target} contradicts caption semantics` })
    } else if (/(heading|headline|sectiontitle)/.test(lc) && !/^H[1-6]?$/.test(target)) {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /${target} contradicts heading semantics` })
    } else if (/(callout|sidebar|admonition|notice|warning|box)/.test(lc) && target === 'BlockQuote') {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /${target} maps non-quote box to BlockQuote` })
    } else if (target === 'Code' && !/(code|script|cmd|command|json|xml|sql|snippet|mono|verbatim)/.test(lc)) {
      findings.push({ condition: '02-002', detail: `RoleMap /${custom} -> /Code maps non-code custom role to Code` })
    }
  }

  // 2. List-Attribute vs Label-Glyph Invariant (01-006)
  for (const node of doc.nodes) {
    if (node.role !== 'L') continue
    const listNum = String(getAttr(node, '/List', '/ListNumbering') || '').replace(/^\//, '')
    const lblTexts = []
    for (const li of node.children) {
      if (li.role !== 'LI') continue
      const lbl = li.children.find(c => c.role === 'Lbl')
      if (lbl) lblTexts.push(doc.nodeText(lbl))
    }
    if (lblTexts.length >= 2) {
      const decimalCount = lblTexts.filter(t => /^\d+[.)]?$/.test(t.trim())).length
      const bulletCount = lblTexts.filter(t => /^[•\-–—*▪◦●]$/.test(t.trim())).length
      const unorderedAttrs = new Set(['Disc', 'Circle', 'Square', 'None', ''])
      const orderedAttrs = new Set(['Decimal', 'UpperRoman', 'LowerRoman', 'UpperAlpha', 'LowerAlpha'])
      if (decimalCount >= 2 && unorderedAttrs.has(listNum)) {
        findings.push({ condition: '01-006', detail: `<L> has ListNumbering=/${listNum || 'missing'} but decimal labels [${lblTexts.join(', ')}]` })
      } else if (bulletCount >= 2 && orderedAttrs.has(listNum)) {
        findings.push({ condition: '01-006', detail: `<L> has ListNumbering=/${listNum} but bullet labels [${lblTexts.join(', ')}]` })
      }
    }
  }

  // 3. Untagged-List Sibling Invariant (16-003)
  const bulletRe = /^([•\-–—*▪◦●])\s+\S/
  const numRe = /^(\d+)[.)]\s+\S/
  for (const parent of doc.nodes) {
    if (parent.role === 'L' || parent.role === 'LI') continue
    let runBullet = 0
    let runNums = []
    let runLeft = null
    for (const child of parent.children) {
      if (child.role === 'P') {
        const txt = doc.nodeText(child)
        if (bulletRe.test(txt)) {
          runBullet++
          runNums = []
          if (runBullet >= 2) {
            findings.push({ condition: '16-003', detail: `Consecutive bullet-prefixed <P> siblings under <${parent.role}>` })
            break
          }
          continue
        }
        const nm = txt.match(numRe)
        if (nm) {
          const val = parseInt(nm[1], 10)
          // List items share a left edge. Numbered fields spread over a form do not.
          const left = doc.nodeBbox(child)?.[0] ?? 0
          const aligned = runLeft === null || Math.abs(left - runLeft) < 20
          runLeft = left
          if (runNums.length === 0 || (aligned && val === runNums[runNums.length - 1] + 1)) {
            runNums.push(val)
          } else {
            runNums = [val]
          }
          runBullet = 0
          if (runNums.length >= 2) {
            findings.push({ condition: '16-003', detail: `Consecutive numbered <P> siblings (${runNums.join(', ')}) under <${parent.role}>` })
            break
          }
          continue
        }
      }
      runBullet = 0
      runNums = []
    }
  }

  // 4. Table Header & Layout-Table Invariants (15-001, 15-002, 15-004)
  for (const tbl of doc.nodes) {
    if (tbl.role !== 'Table') continue
    const rows = []
    const collectRows = n => {
      for (const c of n.children) {
        if (c.role === 'TR') rows.push(c)
        else if (c.role === 'THead' || c.role === 'TBody' || c.role === 'TFoot') collectRows(c)
      }
    }
    collectRows(tbl)
    if (rows.length === 0) continue

    const grid = rows.map(r => r.children.filter(c => c.role === 'TH' || c.role === 'TD'))
    const cellBold = cell => {
      const ms = doc.nodeMcidsDeep(cell)
      if (ms.length === 0) return 0
      const ratios = ms.map(m => doc.mcidMap.get(m)?.boldRatio ?? 0)
      return ratios.reduce((a, b) => a + b, 0) / ratios.length
    }

    const allCells = grid.flat()
    const totalTH = allCells.filter(c => c.role === 'TH').length
    const cellTexts = allCells.map(c => doc.nodeText(c))
    const avgWords = cellTexts.reduce((a, t) => a + (t ? t.split(/\s+/).length : 0), 0) / Math.max(1, cellTexts.length)
    const sentenceCells = cellTexts.filter(t => t.split(/\s+/).length >= 8 && /[.!?]$/.test(t)).length
    const numericCells = cellTexts.filter(t => /\d/.test(t)).length

    // 15-004: prose imposed into a table (e.g., 1-column stack of full sentences, or headerless prose table)
    const maxCols = Math.max(...grid.map(r => r.length), 0)
    if (
      (maxCols === 1 && sentenceCells >= 2) ||
      (totalTH === 0 && (sentenceCells >= 2 || avgWords >= 10) && numericCells / Math.max(1, allCells.length) < 0.5)
    ) {
      findings.push({ condition: '15-004', detail: `<Table> (${grid.length}x${maxCols}) holds narrative prose (${sentenceCells} sentences, avg ${avgWords.toFixed(1)} words)` })
    }

    // 15-002: Column headers in row 0
    if (grid.length >= 2 && grid[0].length >= 2) {
      const row0 = grid[0]
      const bodyCells = grid.slice(1).flat()
      const row0TH = row0.filter(c => c.role === 'TH').length
      const row0TD = row0.filter(c => c.role === 'TD')
      const bodyAvgBold = bodyCells.reduce((a, c) => a + cellBold(c), 0) / Math.max(1, bodyCells.length)
      for (const td of row0TD) {
        const b = cellBold(td)
        if (row0TH >= 1 && (b >= 0.8 || bodyAvgBold < 0.5)) {
          findings.push({ condition: '15-002', detail: `Row-0 cell "${doc.nodeText(td)}" tagged <TD> alongside ${row0TH} <TH> column headers` })
        }
      }
    }

    // 15-001: Row headers in col 0 (rows 1+)
    if (grid.length >= 3) {
      const dataRows = grid.slice(1).filter(r => r.length >= 2)
      const col0 = dataRows.map(r => r[0])
      const col0TH = col0.filter(c => c.role === 'TH').length
      const col0TD = col0.filter(c => c.role === 'TD')
      const otherCells = dataRows.flatMap(r => r.slice(1))
      const otherAvgBold = otherCells.reduce((a, c) => a + cellBold(c), 0) / Math.max(1, otherCells.length)
      for (const td of col0TD) {
        const b = cellBold(td)
        if (col0TH >= 1 && (b >= 0.8 || otherAvgBold < 0.5)) {
          findings.push({ condition: '15-001', detail: `Col-0 cell "${doc.nodeText(td)}" tagged <TD> alongside ${col0TH} <TH> row headers` })
        }
      }
    }
  }

  // 5. Non-Figure Graphic Invariant (13-001)
  for (const node of doc.nodes) {
    if (node.role === 'Figure' || node.role === 'Formula' || node.role === 'Link' || node.role === 'Document' || node.role === 'Sect' || node.role === 'Div') continue
    if (node.mcids.length === 0) continue
    const infos = node.mcids.map(m => doc.mcidMap.get(m)).filter(Boolean)
    const totalText = infos.map(i => i.text).join('').trim()
    const totalVec = infos.reduce((a, i) => a + i.vectorOps, 0)
    if (totalText.length === 0 && totalVec >= 2 && node.alt) {
      findings.push({ condition: '13-001', detail: `<${node.role}> wraps vector graphic (${totalVec} ops, no text) with /Alt instead of <Figure>` })
    }
  }

  // 6. Figure ActualText vs Alt Channel Invariants (13-005, 13-008)
  for (const node of doc.nodes) {
    if (node.role !== 'Figure') continue
    const infos = doc.nodeMcidsDeep(node).map(m => doc.mcidMap.get(m)).filter(Boolean)
    const totalText = infos.map(i => i.text).join('').trim()
    const totalVec = infos.reduce((a, i) => a + i.vectorOps, 0)
    if (node.actualText && !node.alt) {
      const words = node.actualText.trim().split(/\s+/)
      if (words.length >= 4) {
        findings.push({ condition: '13-005', detail: `<Figure> uses /ActualText for multi-word description ("${node.actualText.slice(0, 40)}") instead of /Alt` })
      }
    }
    if (!node.actualText && node.alt && totalText.length === 0 && totalVec >= 4) {
      const altLower = node.alt.toLowerCase()
      const looksLikeOutlinedText =
        /\b(outlined|lettering|letters|letter|stencil|wordmark|acronym|initials|monogram|inscription|text reading|reads|buchstaben|lettres|schriftzug)\b/.test(altLower) ||
        (/^[A-Z0-9\-–\s]{2,18}$/.test(node.alt.trim()) && node.alt.trim().length <= 18)
      if (looksLikeOutlinedText) {
        findings.push({ condition: '13-008', detail: `<Figure> appears to be outlined text ("${node.alt}") using /Alt without /ActualText` })
      }
    }
  }

  // 7. Orphaned Note-ID Container Invariant (19-001)
  for (const node of doc.nodes) {
    if (node.role === 'Note') continue
    if (node.id && /^(n\d+|note|fn|footnote|endnote|anm)/i.test(node.id)) {
      findings.push({ condition: '19-001', detail: `<${node.role}> carries note-style /ID "${node.id}" instead of <Note>` })
    }
  }

  // 8. Non-Interactive Form Missing PrintField Invariant (24-001)
  for (const node of doc.nodes) {
    if (node.role !== 'Form') continue
    const hasPrintField = node.attrs.some(a => a['/O'] === '/PrintField')
    const hasWidget = node.annotObjIds.some(aid => doc.annotationsByObjId.get(aid)?.subtype === 'Widget')
    if (!hasPrintField && !hasWidget) {
      findings.push({ condition: '24-001', detail: `<Form> has neither interactive Widget annotation nor /PrintField attribute` })
    }
  }

  if (findings.length > 0) {
    return {
      verdict: 'fail',
      conditions: [...new Set(findings.map(f => f.condition))],
      findings,
      abstentions,
    }
  }
  if (abstentions.length > 0) {
    return { verdict: 'abstain', conditions: [], findings, abstentions }
  }
  return { verdict: 'pass', conditions: [], findings, abstentions }
}

export function evaluatePdfPath(pdfPath) {
  return evaluateBuffer(readFileSync(pdfPath))
}
