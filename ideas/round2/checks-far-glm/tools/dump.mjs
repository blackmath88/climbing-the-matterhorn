// Debug: dump the analyzed model of a PDF.
// Usage: node tools/dump.mjs FILE.pdf [--runs] [--tree] [--gfx]
import { readFileSync } from 'node:fs'
import { analyze } from '../lib/analyze.mjs'

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const flags = new Set(process.argv.filter((a) => a.startsWith('--')))
const doc = analyze(readFileSync(file))

console.log('pages:', doc.pages.length, 'errors:', doc.errors.length ? doc.errors : 'none')
for (const p of doc.pages) {
  console.log(`page #${p.objNum} ${p.width}x${p.height} runs=${p.runs.length} gfx=${p.graphics.length} annots=${p.annots.length} structParents=${p.structParents}`)
  if (p.errors) console.log('  pageErrors:', p.errors)
  if (flags.has('--runs')) {
    for (const r of p.runs) {
      console.log(`  run y=${r.y.toFixed(1)} x=${r.x.toFixed(1)} sz=${r.size.toFixed(1)} bold=${r.bold} mcid=${r.mcid} art=${r.artifact}/${r.artifactType ?? ''} col=${r.color?.map((v) => v.toFixed(2))} "${(r.text ?? '?').slice(0, 60)}"`)
    }
  }
  if (flags.has('--gfx')) {
    for (const g of p.graphics) {
      console.log(`  gfx ${g.kind} box=${g.box.map((v) => v.toFixed(0))} mcid=${g.mcid} art=${g.artifact}`)
    }
  }
}
console.log('roleMap:', [...doc.roleMap])
console.log('catalog lang:', doc.catalog.lang, 'xmp title:', JSON.stringify(doc.xmp.title), 'info title:', JSON.stringify(doc.info.title), 'ua part:', doc.xmp.pdfuaPart)
console.log('elements:', doc.elements.length)
if (flags.has('--tree')) {
  const byParent = new Map()
  for (const e of doc.elements) { const k = e.parent?.obj ?? 0; byParent.set(k, [...(byParent.get(k) ?? []), e]) }
  const show = (el, d) => {
    const box = el.boxes ? el.boxes.map((v) => v.toFixed(0)).join(',') : '-'
    const kids = byParent.get(el.obj) ?? []
    const mcids = el.kids.filter((k) => k.kind === 'mcid').map((k) => k.mcid).join(',')
    const mcr = el.kids.filter((k) => k.kind === 'mcr').map((k) => `mcr@${k.pageRef}:${k.mcid}`).join(',')
    console.log('  '.repeat(d) + `${el.obj}/${el.role}->${el.mappedRole} box=[${box}] mcids=[${mcids}]${mcr ? ' ' + mcr : ''} lang=${el.lang ?? ''} alt=${el.alt ? JSON.stringify(el.alt.slice(0, 40)) : ''} actual=${el.actualText ? JSON.stringify(el.actualText.slice(0, 40)) : ''}`)
    console.log('  '.repeat(d) + `  text=${JSON.stringify((el.allText || '').slice(0, 90))}`)
    for (const k of el.annotations) console.log('  '.repeat(d) + `  annot ${k.subtype} rect=${k.rect} contents=${JSON.stringify(k.contents?.slice(0, 40))}`)
    for (const kid of kids) show(kid, d + 1)
  }
  for (const top of doc.topElements) show(top, 0)
  for (const e of doc.elements) if (e.parent == null && !doc.topElements.includes(e)) console.log('orphan-ish', e.obj, e.role)
}
