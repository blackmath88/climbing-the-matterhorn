import {createHash} from 'node:crypto'
import {mkdirSync, writeFileSync} from 'node:fs'
import {basename, join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {cases, conditions} from './cases.mjs'
import {pageSize, render} from './pdf.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const opaque = (prefix,s) => prefix + '-' + sha('notice-lab/v1/' + prefix + '/' + s).slice(0,16)
const lexical = (a,b) => a < b ? -1 : a > b ? 1 : 0
const json = (output, value) => writeFileSync(output, JSON.stringify(value,null,2) + '\n')
export function treeFor(doc, fail) {
  const nodes = structuredClone(doc.nodes)
  if (!fail) return {nodes}
  const d = doc.decision
  if (d.kind === 'swap') {
    const kids = nodes[d.parent].kids
    const [a,b] = d.nodes.map(id => kids.indexOf(id))
    if (a < 0 || b < 0 || a === b) throw Error('Swap needs distinct sibling nodes')
    ;[kids[a],kids[b]] = [kids[b],kids[a]]
  } else if (d.kind === 'role') {
    nodes[d.node].role = d.badRole
    if (d.dropScope) delete nodes[d.node].scope
  } else if (d.kind === 'flatten-list') {
    const k = nodes[d.parent].kids, at = k.indexOf(d.node)
    if (at < 0) throw Error('Detached list')
    const items = nodes[d.node].kids
    k.splice(at,1,...items)
    for (const item of items) {
      const wrappers = nodes[item].kids
      nodes[item] = {role:'P',kids:wrappers.flatMap(w => nodes[w].kids)}
      for (const w of wrappers) delete nodes[w]
    }
    delete nodes[d.node]
  } else if (d.kind === 'promote-artifact') {
    nodes[d.node] = {role:'P',kids:['@' + d.block]}
    const kids = nodes[d.parent].kids
    kids.splice(d.index ?? kids.length,0,d.node)
  } else if (d.kind === 'demote-content') {
    const kids = nodes[d.parent].kids, at = kids.indexOf(d.node)
    if (at < 0) throw Error('Detached demotion target')
    kids.splice(at,1)
    delete nodes[d.node]
  } else throw Error('Unknown decision: ' + d.kind)
  return {nodes}
}

export function reading(tree, start='document') {
  return start.startsWith('@') ? [start.slice(1)] :
    tree.nodes[start].kids.flatMap(id=>reading(tree,id))
}

function involvement(doc,good) {
  const d = doc.decision
  if (d.kind === 'swap') return {nodes:[d.parent,...d.nodes], blocks:d.nodes.flatMap(id=>reading(good,id))}
  if (d.kind === 'role' || d.kind === 'control')
    return {nodes:[d.node],blocks:d.blocks ?? reading(good,d.node)}
  if (d.kind === 'flatten-list') {
    const items = good.nodes[d.node].kids
    return {nodes:[d.parent,d.node,...items,...items.flatMap(id=>good.nodes[id].kids)], blocks:reading(good,d.node)}
  }
  return {nodes:[d.parent,d.node],blocks:[d.block]}
}

export function build(output) {
  mkdirSync(output,{recursive:true})
  const files = [], inputs = []
  for (const doc of cases()) {
    const good = treeFor(doc,false), d = doc.decision
    const slots = [...new Set([...Object.keys(good.nodes), ...(d.kind === 'promote-artifact' ? [d.node] : [])])]
    const intended = reading(good)
    const affected = involvement(doc,good)
    const byId = Object.fromEntries(doc.blocks.map(b=>[b.id,b]))
    const alias = b => opaque('b',doc.id + '/' + b)
    for (const fail of (doc.control ? [false] : [false,true])) {
      const tree = treeFor(doc,fail)
      const result = render(doc,tree,slots)
      const id = doc.id + (doc.control ? '' : fail ? '-bad' : '-good')
      const predictionId = opaque('p',id)
      const file = id + '.pdf'
      const actual = reading(tree)
      if (intended.some(i=>!byId[i].candidate)) throw Error('Intended content missing from geometry inventory: '+id)
      writeFileSync(join(output,file),result.bytes)
      files.push({id,file,predictionId,pairId:doc.control ? null : doc.id, condition:doc.condition,
        conditionText:conditions[doc.condition], expected:fail ? 'fail' : 'pass',
        control:doc.control, language:doc.lang, layout:doc.layout, pageSize,
        sha256:sha(result.bytes), decision:d,
        evidence:{
          elements:affected.nodes.flatMap(n=>result.containers[n] ? [result.containers[n]] : []),
          absentElements:affected.nodes.filter(n=>!result.containers[n]),
          markedContent:affected.blocks.map(b=>({blockId:b,predictionBlockId:alias(b),...result.links[b]})),
        },
        intendedReadingOrder:intended.map(i=>({blockId:i,predictionBlockId:alias(i),page:1,box:byId[i].box,
          text:byId[i].text,kind:byId[i].lines ? 'text' : 'graphic',actual:result.links[i]})),
        taggedReadingOrder:actual,
        predictionBlockIds:Object.fromEntries(doc.blocks.filter(b=>b.candidate).map(b=>[b.id,alias(b.id)])),
        screenReaderExperience:doc.experience[fail ? 'fail' : 'pass'],
        ambiguous:Boolean(doc.ambiguity), ambiguityReason:doc.ambiguity,
      })
      inputs.push({id:predictionId,pages:[{page:1,width:pageSize[0],height:pageSize[1]}],
        blocks:doc.blocks.filter(b=>b.candidate).map(b=>({id:alias(b.id),page:1,box:b.box}))
          .sort((a,b)=>a.page-b.page || a.box[0]-b.box[0] || a.box[1]-b.box[1] || lexical(a.id,b.id))})
    }
  }
  json(join(output,'key.json'),{schemaVersion:1,protocol:'Matterhorn Protocol 1.1',
    coordinates:'One-based page; [left,bottom,right,top] in PDF points, origin at lower left.',
    scope:'Expected is per condition, not a document-level conformance verdict.',files})
  json(join(output,'boxes.json'),{schemaVersion:1,files:inputs.sort((a,b)=>lexical(a.id,b.id))})
  return files
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ' + basename(process.argv[1]) + ' OUTDIR')
    process.exitCode = 2
  } else {
    const files = build(resolve(process.argv[2]))
    console.log('Wrote ' + files.length + ' PDFs, key.json and boxes.json.')
  }
}
