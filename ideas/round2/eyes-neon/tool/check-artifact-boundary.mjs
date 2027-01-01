#!/usr/bin/env node
/**
 * tool/check-artifact-boundary.mjs
 *
 * Turns one tiny visual model question into a deterministic PDF accessibility
 * checker for Matterhorn conditions 01-001, 01-002, and 18-001.
 *
 * Model's only job (provided as an input JSON file):
 *   For each candidate text block on a page picture, answer one question:
 *   "Is this text block real_content, decoration, or pagination?"
 *
 * Everything else is deterministic code:
 *   1. Parse the PDF's content stream, ToUnicode CMaps, and StructTreeRoot.
 *   2. Determine each text block's actual PDF tagging state:
 *        - tagged (with its structure role)
 *        - artifact (with its /Type and optional /Subtype)
 *   3. Compare the PDF's tagging state against the model's visual class:
 *        - model="decoration"|"pagination" && pdf=tagged           -> 01-001
 *        - model="real_content"            && pdf=artifact         -> 01-002
 *        - model="pagination"              && pdf=artifact(!=Pagination) -> 18-001
 *
 * Usage:
 *   node tool/check-artifact-boundary.mjs [path/to/saved-model-answers.json]
 */

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')

function parseObjects(buf) {
  const text = buf.toString('latin1')
  const objs = new Map()
  const re = /(\d+)\s+0\s+obj\r?\n([\s\S]*?)\r?\nendobj/g
  let m
  while ((m = re.exec(text)) !== null) {
    const num = Number(m[1])
    const body = m[2]
    const sIdx = body.indexOf('\nstream\n')
    if (sIdx !== -1) {
      const eIdx = body.lastIndexOf('\nendstream')
      objs.set(num, {
        dict: body.slice(0, sIdx),
        stream: body.slice(sIdx + 8, eIdx === -1 ? body.length : eIdx),
      })
    } else {
      objs.set(num, { dict: body, stream: null })
    }
  }
  const rootMatch = text.match(/\/Root\s+(\d+)\s+0\s+R/)
  return { objs, rootNum: rootMatch ? Number(rootMatch[1]) : null }
}

function findKey(dict, key) {
  const re = new RegExp(`\\/${key}\\s+(\\d+\\s+0\\s+R|\\/[^\\s/<>\\[\\]()]+|<<[\\s\\S]*?>>|\\[[\\s\\S]*?\\])`)
  const m = dict.match(re)
  return m ? m[1] : null
}

function parseRef(val) {
  if (!val) return null
  const m = val.trim().match(/^(\d+)\s+0\s+R$/)
  return m ? Number(m[1]) : null
}

function parseToUnicode(stream) {
  const map = new Map()
  const bfRe = /beginbfchar\s*([\s\S]*?)endbfchar/g
  let m
  while ((m = bfRe.exec(stream)) !== null) {
    const lRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let lm
    while ((lm = lRe.exec(m[1])) !== null) {
      const code = lm[1].toUpperCase()
      const uni = lm[2].toUpperCase()
      let ch = ''
      for (let i = 0; i + 3 < uni.length; i += 4) {
        ch += String.fromCharCode(parseInt(uni.slice(i, i + 4), 16))
      }
      map.set(code, ch)
    }
  }
  return map
}

function extractTextBlocksFromPdf(pdfPath) {
  const buf = readFileSync(pdfPath)
  const { objs, rootNum } = parseObjects(buf)
  const catalog = objs.get(rootNum)
  const pagesRef = parseRef(findKey(catalog.dict, 'Pages'))
  const pageKids = findKey(objs.get(pagesRef).dict, 'Kids')
  const pageRef = Number(pageKids.match(/(\d+)\s+0\s+R/)[1])
  const pageObj = objs.get(pageRef)

  // Parse font ToUnicode maps
  const fontMaps = new Map()
  const fontRe = /\/([A-Za-z0-9_+-]+)\s+(\d+)\s+0\s+R/g
  const resMatch = pageObj.dict.match(/\/Font\s+<<([\s\S]*?)>>/)
  if (resMatch) {
    let fm
    while ((fm = fontRe.exec(resMatch[1])) !== null) {
      const fontObj = objs.get(Number(fm[2]))
      const toUniRef = parseRef(findKey(fontObj.dict, 'ToUnicode'))
      if (toUniRef && objs.get(toUniRef)?.stream) {
        fontMaps.set(fm[1], parseToUnicode(objs.get(toUniRef).stream))
      }
    }
  }

  // Map MCID -> structure role by walking StructElem objects
  const mcidToRole = new Map()
  for (const [, obj] of objs) {
    if (!obj.dict.includes('/Type /StructElem')) continue
    const roleMatch = obj.dict.match(/\/S\s+\/([^\s/<>\[\]()]+)/)
    const kMatch = obj.dict.match(/\/K\s+\[([\s\S]*?)\]/)
    if (!roleMatch || !kMatch) continue
    const role = roleMatch[1]
    const tokens = kMatch[1].replace(/\d+\s+0\s+R/g, '').match(/\b\d+\b/g) || []
    for (const tok of tokens) {
      mcidToRole.set(Number(tok), role)
    }
  }

  // Parse content stream marked-content blocks
  const contentsRef = parseRef(findKey(pageObj.dict, 'Contents'))
  const stream = objs.get(contentsRef)?.stream || ''
  const blocks = []
  const blockRe = /\/(Span|Artifact)\s+(<<[\s\S]*?>>)\s+BDC([\s\S]*?)EMC/g
  let m
  while ((m = blockRe.exec(stream)) !== null) {
    const kind = m[1]
    const props = m[2]
    const body = m[3]

    const lines = []
    let currentFont = null
    const opRe = /\/([A-Za-z0-9_+-]+)\s+[\d.]+\s+Tf|<([0-9A-Fa-f]+)>\s+Tj/g
    let om
    while ((om = opRe.exec(body)) !== null) {
      if (om[1]) currentFont = om[1]
      else if (om[2]) {
        const hex = om[2].toUpperCase()
        const cmap = fontMaps.get(currentFont)
        let str = ''
        for (let i = 0; i + 3 < hex.length; i += 4) {
          str += cmap?.get(hex.slice(i, i + 4)) ?? '?'
        }
        lines.push(str)
      }
    }
    if (lines.length === 0) continue

    const text = lines.join(' ').replace(/\s+/g, ' ').trim()
    if (kind === 'Span') {
      const mcidMatch = props.match(/\/MCID\s+(\d+)/)
      const mcid = mcidMatch ? Number(mcidMatch[1]) : null
      blocks.push({
        text,
        pdfState: 'tagged',
        role: mcidToRole.get(mcid) || 'Unknown',
        artifactType: null,
        artifactSubtype: null,
      })
    } else {
      const typeMatch = props.match(/\/Type\s+\/([^\s/<>\[\]()]+)/)
      const subMatch = props.match(/\/Subtype\s+\/([^\s/<>\[\]()]+)/)
      blocks.push({
        text,
        pdfState: 'artifact',
        role: null,
        artifactType: typeMatch ? typeMatch[1] : 'Unknown',
        artifactSubtype: subMatch ? subMatch[1] : null,
      })
    }
  }
  return blocks
}

function normalize(s) {
  return s.replace(/\s+/g, ' ').trim()
}

function checkFile(pdfPath, classifications) {
  const blocks = extractTextBlocksFromPdf(pdfPath)
  const findings = []

  for (const item of classifications) {
    const target = normalize(item.text)
    const match = blocks.find(b => normalize(b.text) === target)
    if (!match) {
      findings.push({
        condition: 'UNMATCHED',
        text: item.text,
        modelClass: item.class,
        message: 'Text block from model answer was not found in the PDF content stream.',
      })
      continue
    }

    if ((item.class === 'decoration' || item.class === 'pagination') && match.pdfState === 'tagged') {
      findings.push({
        condition: '01-001',
        text: match.text,
        modelClass: item.class,
        pdfState: `tagged:<${match.role}>`,
        message: `Visual ${item.class} is tagged as real content (<${match.role}>).`,
      })
    } else if (item.class === 'real_content' && match.pdfState === 'artifact') {
      findings.push({
        condition: '01-002',
        text: match.text,
        modelClass: item.class,
        pdfState: `artifact:${match.artifactType}`,
        message: `Real content is marked as a /${match.artifactType} artifact instead of being tagged.`,
      })
    } else if (
      item.class === 'pagination' &&
      match.pdfState === 'artifact' &&
      match.artifactType !== 'Pagination'
    ) {
      findings.push({
        condition: '18-001',
        text: match.text,
        modelClass: item.class,
        pdfState: `artifact:${match.artifactType}`,
        message: `Running header/footer is marked as a /${match.artifactType} artifact instead of /Pagination.`,
      })
    }
  }
  return { blocksChecked: classifications.length, findings }
}

function main() {
  const inputArg = process.argv[2] || join(HERE, 'saved-model-answers.json')
  const inputPath = resolve(inputArg)
  const saved = JSON.parse(readFileSync(inputPath, 'utf8'))

  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'blind/manifest.json'), 'utf8'))
  const byPic = new Map()
  for (const f of manifest.files) {
    if (!byPic.has(f.picId)) byPic.set(f.picId, [])
    byPic.get(f.picId).push(f.fileId)
  }

  let totalFiles = 0
  let totalFindings = 0
  const results = []

  for (const entry of saved.pictures) {
    const fileIds = byPic.get(entry.picId) || []
    for (const fileId of fileIds) {
      totalFiles++
      const pdfPath = resolve(ROOT, 'blind/pdfs', `${fileId}.pdf`)
      const res = checkFile(pdfPath, entry.blocks)
      totalFindings += res.findings.length
      results.push({ fileId, picId: entry.picId, ...res })
    }
  }

  console.log(`Checked ${totalFiles} PDFs from ${saved.pictures.length} picture answer sets (${totalFindings} findings):`)
  console.log('')
  for (const r of results) {
    if (r.findings.length === 0) {
      console.log(`  PASS  ${r.fileId} (${r.picId}) — all ${r.blocksChecked} candidate block(s) match PDF tagging`)
    } else {
      for (const f of r.findings) {
        console.log(`  FAIL  ${r.fileId} (${r.picId}) [${f.condition}] ${f.message} Text=${JSON.stringify(f.text)}`)
      }
    }
  }
}

function join(...parts) {
  return resolve(...parts)
}

main()
