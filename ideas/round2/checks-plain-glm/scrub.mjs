// scrub.mjs SRC_DIR DEST_DIR — copies the twin PDFs and removes generator
// traces that a check could illegitimately lean on:
//   1. /ID values on structure elements (e.g. IDs that start with "note"),
//   2. /Alt and /ActualText left on P elements whose content is pure
//      graphics (the "description left on a paragraph" of the 13-001 pairs),
//   3. /Author, /Producer, /Creator in the Info dictionary,
//   4. dc:creator in the XMP packet.
// The scrubbed copies are re-serialised with a fresh xref. Run score.mjs on
// the destination to show the checks do not depend on these traces.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { PdfDocument, name } from './reader.mjs'
import { buildModel } from './docmodel.mjs'

const src = process.argv[2], dest = process.argv[3]
if (!src || !dest) { console.error('usage: node scrub.mjs SRC_DIR DEST_DIR'); process.exit(64) }
mkdirSync(dest, { recursive: true })

for (const f of readdirSync(src).filter(x => x.toLowerCase().endsWith('.pdf')).sort()) {
  const buf = readFileSync(join(src, f))
  // find object numbers of graphics-only P elements that carry Alt/ActualText
  let targetObjs = new Set()
  try {
    const model = buildModel(buf)
    for (const el of model.elements) {
      if (el.effRole !== 'P' || !el.objNum) continue
      if (el.runs.length && el.runs.some(r => r.kind === 'text' && r.text.trim())) continue
      if (el.runs.some(r => r.kind === 'graphic' || r.kind === 'image')) targetObjs.add(el.objNum)
    }
  } catch { /* unreadable: copy through */ }

  const doc = new PdfDocument(buf)
  const out = []
  let offset = 0
  const chunks = [Buffer.from('%PDF-1.7\n', 'latin1')]
  offset = chunks[0].length
  const offsets = new Map()
  const nums = [...doc.objects.keys()].filter(n => doc.objects.get(n) && doc.objects.get(n).offset !== undefined).sort((a, b) => a - b)
  for (const n of nums) {
    const entry = doc.objects.get(n)
    const end = buf.indexOf('endobj', entry.offset)
    let body = buf.toString('latin1', entry.offset, end > 0 ? end : buf.length)
    body = body.replace(/^\s*\d+\s+\d+\s+obj\s*/, '')
    if (/\/StructElem/.test(body)) body = body.replace(/\s*\/ID\s*<[0-9A-Fa-f]+>/g, '')
    if (targetObjs.has(n)) body = body.replace(/\s*\/Alt\s*<[0-9A-Fa-f]+>/g, '').replace(/\s*\/ActualText\s*<[0-9A-Fa-f]+>/g, '')
    if (/\/Type\s*\/Info|\/Title/.test(body) && !/\/StructElem/.test(body)) {
      body = body.replace(/\s*\/(Author|Producer|Creator)\s*(\([^)]*\)|<[0-9A-Fa-f]+>)/g, '')
    }
    body = body.replace(/<dc:creator>[\s\S]*?<\/dc:creator>/g, '')
    const parts = [Buffer.from(`${n} 0 obj\n`), Buffer.from(body, 'latin1'), Buffer.from('\nendobj\n')]
    offsets.set(n, offset)
    chunks.push(...parts)
    offset += parts.reduce((a, b) => a + b.length, 0)
  }
  const size = Math.max(...nums) + 1
  let table = `xref\n0 ${size}\n0000000000 65535 f \n`
  for (let i = 1; i < size; i++) table += String(offsets.get(i) ?? 0).padStart(10, '0') + ' 00000 n \n'
  const rootRef = doc.trailer && doc.trailer.get(name('Root'))
  const infoRef = doc.trailer && doc.trailer.get(name('Info'))
  chunks.push(Buffer.from(table + `trailer\n<< /Size ${size} /Root ${rootRef ? rootRef.$ref + " 0 R" : "null"} /Info ${infoRef ? infoRef.$ref + " 0 R" : "null"} >>\nstartxref\n${offset}\n%%EOF\n`))
  writeFileSync(join(dest, f), Buffer.concat(chunks))
}
console.log(`scrubbed ${readdirSync(dest).length} files into ${dest}`)
