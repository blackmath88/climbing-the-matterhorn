// Experiment 3 (CARD-03): Syndrome-Decoded Pixel-Sealed Structural PDF Repairer
// Source field: Error-Correcting Codes & Forensic Chain of Custody
// Pure single-PDF blind diagnosis + transactional structural rewrite + 120 dpi pixel-hash seal.
// Zero AI. Zero access to keys, filenames, or sibling files.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isRef, refId } from '../shared/pdf-read.mjs'
import { inspectPdfBuffer } from '../shared/pdf-inspect.mjs'

export const TARGET_CONDITIONS = [
  '01-006', '09-001', '13-001', '15-001', '15-002', '16-003', '19-001',
]

function serializeVal(v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return '[' + v.map(serializeVal).join(' ') + ']'
  if (typeof v === 'object') {
    const parts = Object.entries(v).map(([k, val]) => k + ' ' + serializeVal(val))
    return '<< ' + parts.join(' ') + ' >>'
  }
  throw new Error('Cannot serialize PDF value: ' + typeof v)
}

export function serializePDF(objects, trailer) {
  const chunks = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')]
  let offset = chunks[0].length
  const entries = ['0000000000 65535 f \n']
  for (let i = 1; i < objects.length; i++) {
    const obj = objects[i]
    let bodyBuf
    if (obj && obj.stream) {
      const dict = { ...obj.value, '/Length': obj.stream.length }
      bodyBuf = Buffer.concat([
        Buffer.from(serializeVal(dict) + '\nstream\n', 'latin1'),
        obj.stream,
        Buffer.from('\nendstream', 'latin1'),
      ])
    } else {
      bodyBuf = Buffer.from(serializeVal(obj ? obj.value : null), 'latin1')
    }
    const header = Buffer.from(i + ' 0 obj\n', 'latin1')
    const footer = Buffer.from('\nendobj\n', 'latin1')
    entries.push(String(offset).padStart(10, '0') + ' 00000 n \n')
    chunks.push(header, bodyBuf, footer)
    offset += header.length + bodyBuf.length + footer.length
  }
  const newTrailer = { ...trailer, '/Size': entries.length }
  const tail = Buffer.from(
    'xref\n0 ' + entries.length + '\n' + entries.join('') +
    'trailer\n' + serializeVal(newTrailer) +
    '\nstartxref\n' + offset + '\n%%EOF\n',
    'latin1',
  )
  chunks.push(tail)
  return Buffer.concat(chunks)
}

export function renderPixelHash120dpi(pdfPath) {
  // Without an output name pdftoppm writes every page to stdout, so the seal covers all pages.
  const pages = execFileSync('pdftoppm', ['-r', '120', pdfPath], { stdio: 'pipe', maxBuffer: 1 << 30 })
  return createHash('sha256').update(pages).digest('hex')
}

export function verifyQpdfSyntax(pdfPath) {
  try {
    execFileSync('qpdf', ['--check', pdfPath], { stdio: 'pipe' })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err.stderr || err.message).slice(0, 300) }
  }
}

function getAttr(node, owner, key) {
  for (const a of node.attrs) {
    if (owner && a['/O'] !== owner) continue
    if (key in a) return a[key]
  }
  return null
}

function extractOrdinal(text) {
  const m = text.trim().match(/^(?:step|schritt|étape|etape|nr\.?|no\.?)?\s*(\d{1,2})[.):\s]/i)
  return m ? parseInt(m[1], 10) : null
}

function xOverlap(a, b) { return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) }
function yOverlap(a, b) { return Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) }
function widthOf(b) { return Math.max(1, b[2] - b[0]) }

// Diagnose structural syndromes and compute minimal transactional patches on a single PDF buffer
export function repairBuffer(buf) {
  const doc = inspectPdfBuffer(buf)
  const { objects, trailer, deref } = doc.parsed
  const patches = []
  const conditions = new Set()

  // MCID -> structure element backlinks live in the ParentTree, one array per page
  // (or per form XObject), which may be split into /Kids.
  const val = v => (isRef(v) ? deref(v).value : v)
  const catalog = val(trailer['/Root'])
  const structRoot = val(catalog['/StructTreeRoot'])
  const backlinks = new Map()
  const readNums = n => {
    const d = val(n)
    if (!d) return
    const nums = val(d['/Nums']) ?? []
    for (let i = 0; i + 1 < nums.length; i += 2) backlinks.set(nums[i], val(nums[i + 1]))
    for (const k of val(d['/Kids']) ?? []) readNums(k)
  }
  if (structRoot) readNums(structRoot['/ParentTree'])
  const relink = (node, key, ref) => {
    const k = node.kidOf(key), mcr = val(k)
    const owner = mcr?.['/Stm'] ? val(mcr['/Stm']) : doc.pages[mcr?.['/Pg'] ? doc.pages.findIndex(p => p.ref === mcr['/Pg']) : node.page ?? 0]?.dict
    const parents = backlinks.get(owner?.['/StructParents'])
    if (Array.isArray(parents)) parents[typeof k === 'number' ? k : mcr['/MCID']] = ref
  }

  const addObj = dict => {
    const id = objects.length
    objects.push({ value: dict })
    return `${id} 0 R`
  }

  // Syndrome 1: 01-006 (ListNumbering attribute mismatch vs <Lbl> glyphs)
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
      const decCount = lblTexts.filter(t => /^\d+[.)]?$/.test(t.trim())).length
      const bulCount = lblTexts.filter(t => /^[•\-–—*▪◦●]$/.test(t.trim())).length
      if (decCount >= 2 && ['Disc', 'Circle', 'Square', 'None', ''].includes(listNum)) {
        node.dict['/A'] = { '/O': '/List', '/ListNumbering': '/Decimal' }
        conditions.add('01-006')
        patches.push(`Obj ${node.objId} <L>: /ListNumbering /${listNum || 'missing'} -> /Decimal`)
      } else if (bulCount >= 2 && ['Decimal', 'UpperRoman', 'LowerRoman', 'UpperAlpha', 'LowerAlpha'].includes(listNum)) {
        node.dict['/A'] = { '/O': '/List', '/ListNumbering': '/Disc' }
        conditions.add('01-006')
        patches.push(`Obj ${node.objId} <L>: /ListNumbering /${listNum} -> /Disc`)
      }
    }
  }

  // Syndrome 2: 15-001 & 15-002 (Table row/col header cells tagged <TD> instead of <TH> + /Scope)
  for (const tbl of doc.nodes) {
    if (tbl.role !== 'Table') continue
    const rows = []
    const collectRows = n => {
      for (const c of n.children) {
        if (c.role === 'TR') rows.push(c)
        else if (['THead', 'TBody', 'TFoot'].includes(c.role)) collectRows(c)
      }
    }
    collectRows(tbl)
    const grid = rows.map(r => r.children.filter(c => c.role === 'TH' || c.role === 'TD'))
    const cellBold = cell => {
      const ms = doc.nodeMcidsDeep(cell)
      if (!ms.length) return 0
      return ms.reduce((a, m) => a + (doc.mcidMap.get(m)?.boldRatio ?? 0), 0) / ms.length
    }

    // Column headers (row 0)
    if (grid.length >= 2 && grid[0].length >= 2) {
      const row0 = grid[0]
      const row0TH = row0.filter(c => c.role === 'TH').length
      const bodyAvgBold = grid.slice(1).flat().reduce((a, c) => a + cellBold(c), 0) / Math.max(1, grid.slice(1).flat().length)
      for (const td of row0.filter(c => c.role === 'TD')) {
        if (row0TH >= 1 && (cellBold(td) >= 0.8 || bodyAvgBold < 0.5)) {
          td.dict['/S'] = '/TH'
          td.dict['/A'] = { '/O': '/Table', '/Scope': '/Column' }
          conditions.add('15-002')
          patches.push(`Obj ${td.objId}: <TD> -> <TH> with /Scope /Column`)
        }
      }
    }

    // Row headers (col 0, rows 1+)
    if (grid.length >= 3) {
      const dataRows = grid.slice(1).filter(r => r.length >= 2)
      const col0 = dataRows.map(r => r[0])
      const col0TH = col0.filter(c => c.role === 'TH').length
      const otherAvgBold = dataRows.flatMap(r => r.slice(1)).reduce((a, c) => a + cellBold(c), 0) / Math.max(1, dataRows.flatMap(r => r.slice(1)).length)
      for (const td of col0.filter(c => c.role === 'TD')) {
        if (col0TH >= 1 && (cellBold(td) >= 0.8 || otherAvgBold < 0.5)) {
          td.dict['/S'] = '/TH'
          td.dict['/A'] = { '/O': '/Table', '/Scope': '/Row' }
          conditions.add('15-001')
          patches.push(`Obj ${td.objId}: <TD> -> <TH> with /Scope /Row`)
        }
      }
    }
  }

  // Syndrome 3: 16-003 (Consecutive bullet/numbered <P> siblings -> full <L><LI><Lbl><LBody> tree)
  const bulletRe = /^([•\-–—*▪◦●])\s+\S/
  const numRe = /^(\d+)[.)]\s+\S/
  for (const parent of doc.nodes) {
    if (parent.role === 'L' || parent.role === 'LI') continue
    if (!Array.isArray(parent.dict['/K'])) continue
    const kArr = parent.dict['/K']
    // Find runs of consecutive <P> children with uniform list markers
    let i = 0
    while (i < kArr.length) {
      const ref0 = kArr[i]
      const n0 = isRef(ref0) ? doc.nodeByObjId.get(refId(ref0)) : null
      if (!n0 || n0.role !== 'P') { i++; continue }
      const t0 = doc.nodeText(n0)
      let mode = null
      let expectedNum = null
      if (bulletRe.test(t0)) mode = 'Disc'
      else if (numRe.test(t0)) { mode = 'Decimal'; expectedNum = parseInt(t0.match(numRe)[1], 10) }
      if (!mode) { i++; continue }

      const run = [i]
      let j = i + 1
      while (j < kArr.length) {
        const rj = kArr[j]
        const nj = isRef(rj) ? doc.nodeByObjId.get(refId(rj)) : null
        if (!nj || nj.role !== 'P') break
        const tj = doc.nodeText(nj)
        // List items share a left edge. Numbered fields spread over a form do not.
        if (Math.abs((doc.nodeBbox(nj)?.[0] ?? 0) - (doc.nodeBbox(n0)?.[0] ?? 0)) >= 20) break
        if (mode === 'Disc' && bulletRe.test(tj)) {
          run.push(j); j++
        } else if (mode === 'Decimal' && numRe.test(tj) && parseInt(tj.match(numRe)[1], 10) === expectedNum + run.length) {
          run.push(j); j++
        } else break
      }

      if (run.length >= 2) {
        const lRef = addObj({
          '/Type': '/StructElem',
          '/S': '/L',
          '/P': `${parent.objId} 0 R`,
          '/A': { '/O': '/List', '/ListNumbering': '/' + mode },
          '/K': [],
        })
        const lObj = objects[refId(lRef)].value
        for (const idx of run) {
          const pNode = doc.nodeByObjId.get(refId(kArr[idx]))
          const liRef = addObj({
            '/Type': '/StructElem',
            '/S': '/LI',
            '/P': lRef,
            '/K': [],
          })
          const liObj = objects[refId(liRef)].value
          const ms = pNode.mcids
          const pg = pNode.page === undefined ? {} : { '/Pg': doc.pages[pNode.page].ref }
          if (ms.length >= 2) {
            // Separate label MCID and body MCID(s)
            const lblRef = addObj({
              '/Type': '/StructElem', '/S': '/Lbl', '/P': liRef, ...pg, '/K': pNode.kidOf(ms[0]),
            })
            const bodyRef = addObj({
              '/Type': '/StructElem', '/S': '/LBody', '/P': liRef, ...pg,
              '/K': ms.length === 2 ? pNode.kidOf(ms[1]) : ms.slice(1).map(m => pNode.kidOf(m)),
            })
            liObj['/K'] = [lblRef, bodyRef]
            relink(pNode, ms[0], lblRef)
            for (const bm of ms.slice(1)) relink(pNode, bm, bodyRef)
          } else if (ms.length === 1) {
            const bodyRef = addObj({
              '/Type': '/StructElem', '/S': '/LBody', '/P': liRef, ...pg, '/K': pNode.kidOf(ms[0]),
            })
            liObj['/K'] = [bodyRef]
            relink(pNode, ms[0], bodyRef)
          }
          lObj['/K'].push(liRef)
        }
        // Splice the run of <P> refs out and insert the new <L> ref
        kArr.splice(run[0], run.length, lRef)
        conditions.add('16-003')
        patches.push(`Parent obj ${parent.objId}: wrapped ${run.length} <P> siblings into <L> (/ListNumbering /${mode}) with <LI>/<Lbl>/<LBody>`)
        i = run[0] + 1
      } else {
        i = j
      }
    }
  }

  // Syndrome 4: 13-001 (<P> wrapping pure vector paths + /Alt -> <Figure>)
  for (const node of doc.nodes) {
    if (['Figure', 'Formula', 'Link', 'Document', 'Sect', 'Div'].includes(node.role)) continue
    if (node.mcids.length === 0) continue
    const infos = node.mcids.map(m => doc.mcidMap.get(m)).filter(Boolean)
    const totalText = infos.map(i => i.text).join('').trim()
    const totalVec = infos.reduce((a, i) => a + i.vectorOps, 0)
    if (totalText.length === 0 && totalVec >= 2 && node.alt) {
      node.dict['/S'] = '/Figure'
      conditions.add('13-001')
      patches.push(`Obj ${node.objId}: <${node.role}> -> <Figure> (pure vector graphic with /Alt)`)
    }
  }

  // Syndrome 5: 19-001 (<Div> carrying a note-style /ID -> <Note>)
  for (const node of doc.nodes) {
    if (node.role === 'Note') continue
    if (node.id && /^(n\d+|note|fn|footnote|endnote|anm)/i.test(node.id)) {
      node.dict['/S'] = '/Note'
      conditions.add('19-001')
      patches.push(`Obj ${node.objId}: <${node.role}> (ID=${node.id}) -> <Note>`)
    }
  }

  // Syndrome 6: 09-001 (Unambiguous sibling reading-order swap -> minimal /K reorder)
  // Uses the same sparse Harris-Matrix DAG rules from CARD-01
  const nodeFirstIdx = new Map()
  for (let idx = 0; idx < doc.readingOrderItems.length; idx++) {
    let cur = doc.readingOrderItems[idx].node
    while (cur) {
      if (!nodeFirstIdx.has(cur.objId)) nodeFirstIdx.set(cur.objId, idx)
      cur = cur.parent
    }
  }
  const allBboxes = doc.nodes.map(n => doc.nodeBbox(n)).filter(Boolean)
  const contentWidth = Math.max(100, Math.max(...allBboxes.map(b => b[2]), 547) - Math.min(...allBboxes.map(b => b[0]), 48))

  let hasAmbiguousFloat = doc.nodes.some(n => n.role === 'Note' || n.role === 'Caption')

  for (const parent of doc.nodes) {
    if (!['Document', 'Part', 'Art', 'Sect', 'Div'].includes(parent.role)) continue
    if (!Array.isArray(parent.dict['/K'])) continue
    const kArr = parent.dict['/K']
    const refIndices = []
    for (let idx = 0; idx < kArr.length; idx++) {
      if (!isRef(kArr[idx])) continue
      const child = doc.nodeByObjId.get(refId(kArr[idx]))
      if (!child) continue
      const bbox = doc.nodeBbox(child)
      if (!bbox) continue
      refIndices.push({ kIdx: idx, node: child, bbox, text: doc.nodeText(child) })
    }
    if (refIndices.length < 2) continue

    // Check explicit ordinal group first
    const ordSibs = refIndices.map(s => ({ s, ord: extractOrdinal(s.text) })).filter(x => x.ord !== null && x.ord >= 1 && x.ord <= 12)
    const ordSet = new Set(ordSibs.map(x => x.ord))
    const hasOrd = ordSet.has(1) && ordSet.has(2) && ordSibs.length >= 2
    const ordIds = new Set(hasOrd ? ordSibs.map(x => x.s.node.objId) : [])

    // Find violated pairs among sibling refs and apply minimal swap
    const swaps = []
    if (hasOrd) {
      const byOrd = new Map()
      for (const x of ordSibs) byOrd.set(x.ord, byOrd.has(x.ord) ? null : x.s)
      const unique = [...byOrd.entries()].filter(([, v]) => v !== null).sort((a, b) => a[0] - b[0])
      for (let i = 0; i + 1 < unique.length; i++) {
        const [o1, s1] = unique[i], [o2, s2] = unique[i + 1]
        if (o2 === o1 + 1 && s1.kIdx > s2.kIdx) {
          swaps.push([s2.kIdx, s1.kIdx, `ordinal ${o1} before ${o2}`])
        }
      }
    }

    for (let i = 0; i < refIndices.length; i++) {
      for (let j = i + 1; j < refIndices.length; j++) {
        const a = refIndices[i], b = refIndices[j]
        if (['Note', 'Caption', 'Figure'].includes(a.node.role) || ['Note', 'Caption', 'Figure'].includes(b.node.role)) continue
        if (ordIds.has(a.node.objId) && ordIds.has(b.node.objId)) continue

        const [upper, lower] = a.bbox[1] > b.bbox[3] - 2 ? [a, b]
          : (b.bbox[1] > a.bbox[3] - 2 ? [b, a] : [null, null])
        if (upper) {
          const ov = xOverlap(upper.bbox, lower.bbox)
          const minW = Math.min(widthOf(upper.bbox), widthOf(lower.bbox))
          const sameCol = ov >= minW * 0.65 && Math.abs(upper.bbox[0] - lower.bbox[0]) < 40
          const fullBand = (widthOf(upper.bbox) >= contentWidth * 0.68 && upper.text.length > 0) ||
                           (widthOf(lower.bbox) >= contentWidth * 0.68 && lower.text.length > 0)
          if ((sameCol || fullBand) && upper.kIdx > lower.kIdx) {
            swaps.push([lower.kIdx, upper.kIdx, sameCol ? 'same-column vertical' : 'full-width band'])
          }
        } else {
          const xOv = xOverlap(a.bbox, b.bbox), yOv = yOverlap(a.bbox, b.bbox)
          if (xOv === 0 && yOv > 10) {
            const ratio = Math.min(widthOf(a.bbox), widthOf(b.bbox)) / Math.max(widthOf(a.bbox), widthOf(b.bbox))
            if (ratio < 0.7) hasAmbiguousFloat = true
            else {
              const [left, right] = a.bbox[0] < b.bbox[0] ? [a, b] : [b, a]
              if (left.kIdx > right.kIdx) {
                swaps.push([right.kIdx, left.kIdx, 'balanced left-to-right columns'])
              }
            }
          }
        }
      }
    }

    if (swaps.length > 0) {
      // Apply the first unambiguous swap
      const [idxA, idxB, reason] = swaps[0]
      const tmp = kArr[idxA]
      kArr[idxA] = kArr[idxB]
      kArr[idxB] = tmp
      conditions.add('09-001')
      patches.push(`Parent obj ${parent.objId}: swapped /K[${idxA}] <-> /K[${idxB}] (${reason})`)
    }
  }

  if (patches.length === 0) {
    return {
      verdict: hasAmbiguousFloat ? 'abstain' : 'pass',
      conditions: [],
      patches: [],
      repairedBuffer: null,
    }
  }

  const repairedBuffer = serializePDF(objects, trailer)
  return {
    verdict: 'fail',
    conditions: [...conditions],
    patches,
    repairedBuffer,
  }
}

// Blind single-file transactional repair with 120 dpi pixel-identity seal and qpdf syntax check
export function repairPdfPath(pdfPath, outputPath = null) {
  const origBuf = readFileSync(pdfPath)
  const result = repairBuffer(origBuf)
  if (result.verdict !== 'fail' || !result.repairedBuffer) {
    return { ...result, pixelIdentical: null, qpdfOk: null }
  }

  const workDir = mkdtempSync(join(tmpdir(), 'repair-tx-'))
  try {
    const out = outputPath || join(workDir, 'repaired.pdf')
    writeFileSync(out, result.repairedBuffer)
    const beforeHash = renderPixelHash120dpi(pdfPath)
    const afterHash = renderPixelHash120dpi(out)
    const pixelIdentical = beforeHash === afterHash
    const qpdf = verifyQpdfSyntax(out)
    if (!pixelIdentical || !qpdf.ok) {
      // Automatic rollback if surface seal or syntax invariant breaks
      return {
        verdict: 'abstain',
        conditions: result.conditions,
        patches: result.patches,
        rolledBack: true,
        pixelIdentical,
        qpdfOk: qpdf.ok,
        beforeHash,
        afterHash,
        repairedBuffer: null,
      }
    }
    return {
      ...result,
      rolledBack: false,
      pixelIdentical,
      qpdfOk: true,
      beforeHash,
      afterHash,
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

// Canonical structural fingerprint used ONLY by the evaluator (outside the blind repairer)
// to verify whether the repaired bad twin's structure matches the paired good twin.
export function canonicalStructure(buf) {
  const doc = inspectPdfBuffer(buf)
  function walk(node) {
    const attrSummary = {}
    for (const a of node.attrs) {
      if (a['/O'] === '/Table' && a['/Scope']) attrSummary.Scope = String(a['/Scope']).replace(/^\//, '')
      if (a['/O'] === '/List' && a['/ListNumbering']) attrSummary.ListNumbering = String(a['/ListNumbering']).replace(/^\//, '')
    }
    return {
      role: node.role,
      attrs: attrSummary,
      mcids: node.mcids,
      children: node.children.map(walk),
    }
  }
  return doc.rootNode ? walk(doc.rootNode) : null
}
