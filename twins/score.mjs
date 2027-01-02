import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const sorted=s=>[...s].sort()
const metric=(n,d)=>d?Number((n/d).toFixed(4)):null
function confusion() {
  return {tp:0,fp:0,fn:0,tn:0,abstainPass:0,abstainFail:0}
}
function tally(t,expected,decision) {
  if(decision==='abstain') t[expected?'abstainFail':'abstainPass']++
  else t[expected?(decision==='fail'?'tp':'fn'):(decision==='fail'?'fp':'tn')]++
}
function metrics(t) {
  return {...t, precision:metric(t.tp,t.tp+t.fp), recall:metric(t.tp,t.tp+t.fn+t.abstainFail),
    specificity:metric(t.tn,t.tn+t.fp+t.abstainPass),
    balancedAccuracy:t.tp+t.fn+t.abstainFail && t.tn+t.fp+t.abstainPass ?
      Number(((t.tp/(t.tp+t.fn+t.abstainFail)+t.tn/(t.tn+t.fp+t.abstainPass))/2).toFixed(4)):null}
}
function inversions(observed,hypothesis) {
  const rank=new Map(hypothesis.map((b,i)=>[b,i]))
  const result=new Set()
  for(let i=0;i<observed.length;i++) {
    const a=observed[i]
    if(!rank.has(a)) continue
    for(let j=i+1;j<observed.length;j++) {
      const b=observed[j]
      if(rank.has(b) && rank.get(a)>rank.get(b)) result.add(sorted([a,b]).join('|'))
    }
  }
  return result
}
function readPredictions(predictions) {
  if(predictions.schemaVersion!==1 || !Array.isArray(predictions.files))
    throw Error('Expected predictions {schemaVersion:1,files:[...]}')
  const m=new Map()
  for(const p of predictions.files) {
    if(!p || typeof p.id!=='string' || m.has(p.id)) throw Error('Invalid or duplicate prediction file id: '+p?.id)
    if(p.order!==undefined && (!Array.isArray(p.order) || !p.order.every(x=>typeof x==='string')))
      throw Error('Invalid order array: '+p.id)
    if(p.verdict!==undefined && !['pass','fail','abstain'].includes(p.verdict))
      throw Error('Invalid verdict: '+p.id)
    m.set(p.id,p)
  }
  return m
}

export function score(key,predictions) {
  const entries=readPredictions(predictions)
  const classification=confusion(),swapCalls=confusion(),geometryCalls=confusion(),unambiguous=confusion()
  const inversionTotals={found:0,falseAlarms:0,missed:0}
  const plantedSwaps={complete:0,partial:0,missed:0,noOrderEvidence:0}
  const swapFalseAlarms={goodTwins:0,controls:0}
  const unmatchedTotals={unknown:0,missing:0,duplicate:0,visibleNonContent:0,filesWithOrder:0}
  const files=key.files.map(f=>{
    const p=entries.get(f.predictionId)
    entries.delete(f.predictionId)
    const tagged=f.taggedReadingOrder.map(b=>f.predictionBlockIds[b])
    const intended=f.intendedReadingOrder.map(b=>b.predictionBlockId)
    const wanted=inversions(tagged,intended)
    const readingCase=f.condition==='09-001'
    const hasOrder=p?.order!==undefined
    const verdict=p?.verdict ?? 'abstain'
    const actualBad=f.expected==='fail'
    const missing=[], unknown=[], repeated=[], visibleNonContent=[]
    let order=[], observedChanges=new Set(), derived='abstain'
    if(hasOrder) {
      const known=new Set(Object.values(f.predictionBlockIds)), seen=new Set(), content=new Set(intended)
      for(const b of p.order) {
        if(seen.has(b)) {repeated.push(b);continue}
        seen.add(b)
        if(!known.has(b)) unknown.push(b)
        else if(!content.has(b)) visibleNonContent.push(b)
        else order.push(b)
      }
      missing.push(...intended.filter(b=>!seen.has(b)))
      observedChanges=inversions(tagged,order)
      if(observedChanges.size) derived='fail'
      else if(!missing.length) derived='pass'
      for(const [k,v] of Object.entries({unknown, missing, duplicate:repeated, visibleNonContent}))
        unmatchedTotals[k]+=v.length
      unmatchedTotals.filesWithOrder++
    }
    tally(classification,actualBad,verdict)
    if(!f.ambiguous) tally(unambiguous,actualBad,verdict)
    const found=sorted([...observedChanges].filter(b=>wanted.has(b)))
    const missed=sorted([...wanted].filter(b=>!observedChanges.has(b)))
    const extra=sorted([...observedChanges].filter(b=>!wanted.has(b)))
    if(readingCase) {
      // Geometry-only compare is a hybrid audit: predictions supply desired
      // visual order, but observed order comes from the tag tree in the key.
      tally(geometryCalls,actualBad,derived)
      const call=p?.verdict ?? derived
      tally(swapCalls,actualBad,call)
      if(!actualBad && call==='fail') swapFalseAlarms[f.control?'controls':'goodTwins']++
      if(actualBad) {
        const category=!hasOrder?'noOrderEvidence':!found.length?'missed':missed.length?'partial':'complete'
        plantedSwaps[category]++
      }
      inversionTotals.found+=found.length
      inversionTotals.falseAlarms+=extra.length
      inversionTotals.missed+=missed.length
    }
    const blockName=Object.fromEntries(Object.entries(f.predictionBlockIds).map(([k,v])=>[v,k]))
    const names=seq=>seq.map(s=>s.split('|').map(b=>blockName[b]).join(' ↔ '))
    return {id:f.id,predictionId:f.predictionId,condition:f.condition,expected:f.expected,
      ambiguous:f.ambiguous,verdict,
      unmatched:hasOrder?{unknown,missing:names(missing),duplicate:repeated,visibleNonContent:names(visibleNonContent)}:null,
      readingOrder:readingCase?{derivedVerdict:derived,found:names(found),falseAlarms:names(extra),missed:names(missed)}:null}
  })
  return {schemaVersion:1,documentVerdicts:metrics(classification),unambiguousDocumentVerdicts:metrics(unambiguous),
    readingOrder:{fileCalls:metrics(swapCalls),geometryVsTagsOnly:metrics(geometryCalls),
      swapFalseAlarms,plantedSwaps,
      blockPairInversions:inversionTotals},
    unmatchedBlocks:unmatchedTotals,unknownDocumentIds:sorted(entries.keys()),files}
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length<3 || process.argv.length>4) {
    console.error('Usage: node twins/score.mjs PREDICTIONS.json [KEY.json]')
    process.exitCode=2
  } else {
    const key=JSON.parse(readFileSync(process.argv[3] ?? new URL('./key.json',import.meta.url),'utf8'))
    const p=process.argv[2]==='--all-bad' ?
      {schemaVersion:1,files:key.files.map(f=>({id:f.predictionId,verdict:'fail'}))} :
      JSON.parse(readFileSync(process.argv[2],'utf8'))
    console.log(JSON.stringify(score(key,p),null,2))
  }
}
