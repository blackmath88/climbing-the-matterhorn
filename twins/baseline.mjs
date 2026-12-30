import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const x=b=>b.box[0], right=b=>b.box[2], top=b=>b.box[3]
const yOrder=(a,b)=>top(b)-top(a) || x(a)-x(b) || (a.id<b.id?-1:a.id>b.id?1:0)
function columns(blocks,width) {
  // Find a persistent gutter near the page centre. A few full-width items
  // may cross it; their y positions split the column runs into bands.
  let best=null
  for(let gutter=width*.35;gutter<=width*.65;gutter+=3) {
    const left=blocks.filter(b=>right(b)<=gutter-6)
    const rightSide=blocks.filter(b=>x(b)>=gutter+6)
    if(left.length<2 || rightSide.length<2) continue
    const parallels=left.filter(a=>rightSide.some(b=>Math.abs(top(a)-top(b))<=24)).length
    if(parallels<2) continue
    const rank=[parallels,Math.min(left.length,rightSide.length),-Math.abs(gutter-width/2)]
    if(!best || rank.some((val,i)=>val>best.rank[i] && rank.slice(0,i).every((v,k)=>v===best.rank[k])))
      best={gutter,rank}
  }
  if(!best) return blocks.slice().sort(yOrder)
  const {gutter}=best
  const spans=blocks.filter(b=>x(b)<gutter+6 && right(b)>gutter-6).sort(yOrder)
  let pending=blocks.filter(b=>!spans.includes(b))
  const ordered=[]
  const band=nodes=>ordered.push(...nodes.filter(b=>x(b)<gutter).sort(yOrder),
    ...nodes.filter(b=>x(b)>=gutter).sort(yOrder))
  for(const span of spans) {
    band(pending.filter(b=>top(b)>top(span)))
    ordered.push(span)
    pending=pending.filter(b=>top(b)<=top(span))
  }
  band(pending)
  return ordered
}

export function predict(inventory) {
  if(inventory.schemaVersion!==1 || !Array.isArray(inventory.files)) throw Error('Expected geometry schema version 1')
  return {schemaVersion:1,files:inventory.files.map(f=>({
    id:f.id,
    order:f.pages.slice().sort((a,b)=>a.page-b.page)
      .flatMap(p=>columns(f.blocks.filter(b=>b.page===p.page),p.width).map(b=>b.id)),
  }))}
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length>3) {
    console.error('Usage: node twins/baseline.mjs [BOXES.json]')
    process.exitCode=2
  } else {
    const input=process.argv[2] ?? new URL('./boxes.json',import.meta.url)
    console.log(JSON.stringify(predict(JSON.parse(readFileSync(input,'utf8'))),null,2))
  }
}
