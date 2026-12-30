import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from './generate.mjs'
import {cases,conditions} from './cases.mjs'
import {predict} from './baseline.mjs'
import {score} from './score.mjs'
import {parsePDF,markedSequences,isRef,refId} from './pdf-test-parser.mjs'

const sha=b=>createHash('sha256').update(b).digest('hex')
const R=n=>n+' 0 R'
const text=v=>Buffer.from(v.slice(5,-1),'hex').swap16().toString('utf16le')
const first=mkdtempSync(join(tmpdir(),'twins-test-'))
const second=mkdtempSync(join(tmpdir(),'twins-test-'))
const files=build(first)
const key=JSON.parse(readFileSync(join(first,'key.json'),'utf8'))
const boxes=JSON.parse(readFileSync(join(first,'boxes.json'),'utf8'))
const specs=new Map(cases().map(c=>[c.id,c]))
const readPDF=f=>parsePDF(readFileSync(join(first,f.file)))
const obj=(pdf,r)=>pdf.deref(r).value

test.after(()=>{rmSync(first,{recursive:true,force:true});rmSync(second,{recursive:true,force:true})})

test('all generated data are byte-identical across output directories; condition and language coverage',()=>{
  build(second)
  assert.deepEqual(readdirSync(first),readdirSync(second))
  for(const name of readdirSync(first))
    assert.deepEqual(readFileSync(join(first,name)),readFileSync(join(second,name)),name)
  for(const f of files) assert.equal(sha(readFileSync(join(first,f.file))),f.sha256)
  assert.equal(files.length,58)
  assert.equal(files.filter(f=>f.control).length,4)
  for(const condition of Object.keys(conditions)) {
    const cohort=files.filter(f=>f.condition===condition && f.expected==='fail')
    assert.equal(cohort.length,condition==='09-001'?6:3)
    assert.deepEqual(new Set(cohort.map(f=>f.language)),new Set(['de-CH','fr-CH','en-CH']))
    assert.equal(new Set(cohort.map(f=>f.layout)).size,cohort.length)
  }
  const allText=files.flatMap(f=>f.intendedReadingOrder.map(b=>b.text)).join(' ')
  for(const char of ['ä','ö','ü','ß','é','è','à','ç']) assert.ok(allText.includes(char),char)
})

function document(pdf) {
  const catalog=obj(pdf,pdf.trailer['/Root'])
  const pages=obj(pdf,catalog['/Pages'])
  const pageRef=pages['/Kids'][0], page=obj(pdf,pageRef)
  const rootRef=catalog['/StructTreeRoot'], root=obj(pdf,rootRef)
  const contents=pdf.deref(page['/Contents'])
  const sequences=markedSequences(contents.stream)
  const links=new Map(), locations=new Map(), order=[], visited=new Set()
  function walk(r,parent,path) {
    assert.ok(!visited.has(r),'Structure node visited twice: '+r)
    visited.add(r)
    const item=obj(pdf,r)
    assert.equal(item['/Type'],'/StructElem')
    assert.equal(item['/P'],parent)
    assert.equal(item['/Pg'],pageRef)
    const role=item['/S'].slice(1)
    locations.set(path,{object:refId(r),role})
    for(const [i,k] of item['/K'].entries()) {
      if(isRef(k)) walk(k,r,path+'/K['+i+']')
      else {
        assert.ok(Number.isInteger(k) && !links.has(k))
        order.push(k)
        links.set(k,{object:refId(r),path,role})
      }
    }
  }
  root['/K'].forEach((r,i)=>walk(r,rootRef,'StructTreeRoot/K['+i+']'))
  assert.equal(visited.size,pdf.objects.filter(o=>o?.value?.['/Type']==='/StructElem').length)
  return {catalog,pages,page,pageRef,root,contents,sequences,links,locations,order}
}

function fontMapping(pdf,fontRef) {
  const font=obj(pdf,fontRef)
  assert.equal(font['/Subtype'],'/Type0')
  assert.equal(font['/Encoding'],'/Identity-H')
  assert.match(font['/BaseFont'],/^\/[A-Z]{6}\+NoticeLab-(Bold|Regular)$/)
  const desc=obj(pdf,font['/DescendantFonts'][0])
  assert.equal(desc['/Subtype'],'/CIDFontType2')
  assert.equal(desc['/CIDToGIDMap'],'/Identity')
  const descriptor=obj(pdf,desc['/FontDescriptor'])
  assert.equal(font['/BaseFont'],desc['/BaseFont'])
  assert.equal(font['/BaseFont'],descriptor['/FontName'])
  const sfnt=pdf.deref(descriptor['/FontFile2']).stream
  assert.equal(sfnt.readUInt32BE(0),65536)
  const toU=pdf.deref(font['/ToUnicode']).stream.toString('ascii')
  const pairs=[...toU.matchAll(/^<([0-9A-F]{4})> <([0-9A-F]{4})>$/gm)].slice(1)
  const map=new Map(pairs.map(([,gid,u])=>[gid,String.fromCharCode(parseInt(u,16))]))
  const widths=desc['/W']
  assert.equal(map.size*2,widths.length)
  assert.ok(pairs.every(([,g],i)=>parseInt(g,16)===widths[i*2] && widths[2*i+1][0]>0))
  return map
}

test('all xrefs, lengths, references, reciprocal structure links, font mappings and key locators resolve',()=>{
  for(const f of files) {
    const pdf=readPDF(f), spec=specs.get(f.pairId??f.id)
    const {catalog,pages,page,pageRef,root,sequences,links,locations,order}=document(pdf)
    assert.equal(catalog['/Type'],'/Catalog')
    assert.equal(catalog['/MarkInfo']['/Marked'],true)
    assert.equal(catalog['/ViewerPreferences']['/DisplayDocTitle'],true)
    assert.equal(text(catalog['/Lang']),f.language)
    assert.equal(text(obj(pdf,pdf.trailer['/Info'])['/Title']),spec.title)
    const metadata=pdf.deref(catalog['/Metadata'])
    assert.equal(metadata.value['/Subtype'],'/XML')
    const xmp=metadata.stream.toString()
    assert.ok(xmp.includes('<pdfuaid:part>1</pdfuaid:part>') && xmp.includes('xml:lang="x-default"'))
    assert.equal(pages['/Count'],1)
    assert.deepEqual(pages['/Kids'],[pageRef])
    assert.deepEqual(page['/MediaBox'],[0,0,...f.pageSize])
    assert.equal(page['/Tabs'],'/S')
    assert.equal(page['/StructParents'],0)
    assert.equal(root['/ParentTreeNextKey'],1)
    const [pageKey, parents]=obj(pdf,root['/ParentTree'])['/Nums']
    assert.equal(pageKey,0)
    assert.equal(parents.length,Math.max(...links.keys())+1)
    const fonts=Object.fromEntries(Object.entries(page['/Resources']['/Font']).map(([n,r])=>[n,fontMapping(pdf,r)]))
    for(const [i,s] of sequences.entries()) {
      if(s.type==='Span') {
        assert.deepEqual(s.properties,{'/MCID':i})
        assert.ok(links.has(i))
        assert.equal(parents[i],R(links.get(i).object))
      } else {
        assert.ok(['/Pagination','/Layout'].includes(s.properties['/Type']))
        if(s.properties['/Type']==='/Pagination') assert.equal(s.properties['/Subtype'],'/Footer')
        assert.ok(!links.has(i))
        assert.ok(parents[i]==null)
      }
      const painted=s.drawing.flatMap(l=>{
        const m=l.match(/^BT (\/F[RB]) .+ <([A-F0-9]+)> Tj ET$/)
        if(!m) return []
        assert.equal(m[2].length%4,0)
        return [m[2].match(/.{4}/g).map(g=>{
          const ch=fonts[m[1]].get(g)
          assert.ok(ch,'Unmapped painted glyph: '+g)
          return ch
        }).join('')]
      })
      assert.deepEqual(painted,spec.blocks[i].lines??[],f.id+': '+spec.blocks[i].id+' painted text')
    }
    assert.equal(sequences.length,spec.blocks.length)
    assert.deepEqual(order.map(i=>spec.blocks[i].id),f.taggedReadingOrder)
    for(const e of f.evidence.elements) assert.deepEqual(locations.get(e.path),{object:e.object,role:e.role})
    const locators=[...f.evidence.markedContent,...f.intendedReadingOrder.map(b=>({blockId:b.blockId,...b.actual}))]
    for(const locator of locators) {
      const {blockId,markedIndex,contentObject,mcid,role,object,path}=locator
      assert.equal(R(contentObject),page['/Contents'])
      assert.equal(spec.blocks[markedIndex].id,blockId)
      if(role==='Artifact') {
        assert.equal(mcid,null)
        assert.equal(object,null)
        assert.equal(sequences[markedIndex].type,'Artifact')
        assert.equal(sequences[markedIndex].properties['/Type'],'/'+locator.artifactType)
      } else {
        assert.equal(mcid,markedIndex)
        assert.deepEqual(links.get(mcid),{object,path,role})
      }
    }
    if(f.id.startsWith('09-001-footnote')) {
      const [id,r]=obj(pdf,root['/IDTree'])['/Names']
      assert.equal(obj(pdf,r)['/S'],'/Note')
      assert.equal(obj(pdf,r)['/ID'],id)
      assert.equal(text(id),'note-1')
    }
    for(const b of f.intendedReadingOrder) {
      assert.equal(b.page,1)
      assert.ok(b.box[0]>=0 && b.box[0]<b.box[2] && b.box[2]<=f.pageSize[0])
      assert.ok(b.box[1]>=0 && b.box[1]<b.box[3] && b.box[3]<=f.pageSize[1])
      assert.deepEqual(b.box,spec.blocks[b.actual.markedIndex].box)
    }
    assert.equal(Boolean(f.ambiguityReason),f.ambiguous)
  }
})

test('each twin has identical paint and exactly the declared decision delta in parsed objects',()=>{
  for(const good of files.filter(f=>f.pairId && f.expected==='pass')) {
    const bad=files.find(f=>f.pairId===good.pairId && f.expected==='fail')
    const a=readPDF(good), b=readPDF(bad)
    const da=document(a), db=document(b)
    assert.deepEqual(a.trailer,b.trailer)
    assert.deepEqual(da.sequences.map(s=>s.drawing),db.sequences.map(s=>s.drawing),good.id)
    // Apply an independently checked patch to the parsed good PDF. Compare
    // EVERY object (including binary streams) against the parsed bad PDF.
    const d=good.decision
    const evidence=Object.fromEntries(good.evidence.elements.map(e=>[e.node,e]))
    const el=n=>a.objects[evidence[n].object].value
    if(d.kind==='swap') {
      const parent=el(d.parent)
      const [i,j]=d.nodes.map(n=>parent['/K'].indexOf(R(evidence[n].object)))
      assert.ok(i>=0 && j>=0 && i!==j)
      ;[parent['/K'][i],parent['/K'][j]]=[parent['/K'][j],parent['/K'][i]]
      assert.notDeepEqual(da.order,db.order)
    } else if(d.kind==='role') {
      const target=el(d.node)
      const wanted={'14-001':'/H2','13-001':'/Figure','15-001':'/TH','15-002':'/TH'}[good.condition]
      assert.equal(target['/S'],wanted)
      assert.equal(d.badRole,wanted==='/TH'?'TD':'P')
      if(wanted==='/Figure') assert.ok(text(target['/Alt']).length>20)
      target['/S']='/'+d.badRole
      if(wanted==='/TH') {
        assert.deepEqual(target['/A'],{'/O':'/Table','/Scope':good.condition==='15-001'?'/Row':'/Column'})
        delete target['/A']
      }
      assert.deepEqual(da.order,db.order)
    } else if(d.kind==='flatten-list') {
      assert.equal(good.condition,'16-003')
      const parent=el(d.parent), list=el(d.node)
      assert.equal(list['/S'],'/L')
      assert.deepEqual(list['/A'],{'/O':'/List','/ListNumbering':good.language==='de-CH'?'/Decimal':'/Disc'})
      const listRef=R(evidence[d.node].object)
      const at=parent['/K'].indexOf(listRef), items=list['/K']
      assert.ok(at>=0)
      const mapping=obj(a,da.root['/ParentTree'])['/Nums'][1]
      parent['/K'].splice(at,1,...items)
      for(const r of items) {
        const item=obj(a,r)
        assert.equal(item['/S'],'/LI')
        assert.deepEqual(item['/K'].map(w=>obj(a,w)['/S']),['/Lbl','/LBody'])
        const content=item['/K'].flatMap(w=>{
          const kids=obj(a,w)['/K']
          for(const k of kids) {assert.equal(mapping[k],w);mapping[k]=r}
          a.deref(w).value=null
          return kids
        })
        item['/K']=content
        item['/S']='/P'
        item['/P']=R(evidence[d.parent].object)
      }
      a.deref(listRef).value=null
      assert.deepEqual(da.order,db.order)
    } else {
      const [locA]=good.evidence.markedContent, [locB]=bad.evidence.markedContent
      const i=locA.markedIndex
      const parent=el(d.parent), parentRef=R(evidence[d.parent].object)
      const seqA=da.sequences[i], seqB=db.sequences[i]
      assert.equal(i,locB.markedIndex)
      const m=obj(a,da.root['/ParentTree'])['/Nums'][1]
      const encodeMark=s=>s.type==='Span'?'/Span << /MCID '+i+' >> BDC':
        '/Artifact << /Type /'+(s.properties['/Type']==='/Pagination'?'Pagination /Subtype /Footer':'Layout')+' >> BDC'
      if(d.kind==='promote-artifact') {
        assert.equal(good.condition,'01-001')
        assert.equal(seqA.type,'Artifact')
        assert.deepEqual(seqB.properties,{'/MCID':i})
        const r=R(locB.object)
        assert.equal(a.deref(r).value,null)
        a.deref(r).value={'/Type':'/StructElem','/S':'/P','/P':parentRef,'/Pg':da.pageRef,'/K':[i]}
        parent['/K'].splice(d.index??parent['/K'].length,0,r)
        assert.ok(m[i]==null)
        m[i]=r
      } else {
        assert.equal(d.kind,'demote-content')
        assert.equal(good.condition,'01-002')
        assert.equal(seqB.type,'Artifact')
        const r=R(locA.object), at=parent['/K'].indexOf(r)
        assert.ok(at>=0)
        assert.deepEqual(obj(a,r)['/K'],[i])
        parent['/K'].splice(at,1)
        a.deref(r).value=null
        assert.equal(m[i],r)
        m[i]=null
        while(m.at(-1)===null)m.pop()
      }
      // Rebuild just the one marked-content wrapper at its indexed position.
      da.contents.stream=Buffer.from(da.sequences.map((s,k)=>
        (k===i?encodeMark(seqB):s.type==='Span'?'/Span << /MCID '+k+' >> BDC':
          '/Artifact << /Type '+s.properties['/Type']+
            (s.properties['/Type']==='/Pagination'?' /Subtype /Footer':'')+' >> BDC')+
        '\n'+s.drawing.join('\n')+'\nEMC\n').join(''))
      da.contents.value['/Length']=da.contents.stream.length
    }
    assert.deepEqual(a.objects,b.objects,good.id+' contains a change outside the allowed decision delta')
  }
})

test('blind inventory exposes only geometry and gives paired PDFs the same input up to file ID',()=>{
  assert.equal(boxes.files.length,files.length)
  assert.equal(new Set(boxes.files.map(f=>f.id)).size,files.length)
  const index=new Map(boxes.files.map(f=>[f.id,f]))
  for(const f of boxes.files) {
    assert.match(f.id,/^p-[0-9a-f]{16}$/)
    assert.deepEqual(Object.keys(f).sort(),['blocks','id','pages'])
    assert.equal(new Set(f.blocks.map(b=>b.id)).size,f.blocks.length)
    for(const [i,b] of f.blocks.entries()) {
      assert.match(b.id,/^b-[0-9a-f]{16}$/)
      assert.deepEqual(Object.keys(b).sort(),['box','id','page'])
      for(const c of f.blocks.slice(i+1)) {
        const [l,bottom,r,t]=b.box, [ll,bb,rr,tt]=c.box
        assert.ok(Math.min(r,rr)-Math.max(l,ll)<.2 || Math.min(t,tt)-Math.max(bottom,bb)<.2,
          'Visible blocks overlap: '+f.id+' '+b.id+' '+c.id)
      }
    }
  }
  for(const f of files.filter(f=>f.pairId && f.expected==='pass')) {
    const other=files.find(b=>b.pairId===f.pairId && b.expected==='fail')
    assert.deepEqual(index.get(f.predictionId).blocks,index.get(other.predictionId).blocks)
  }
})

test('scoring detects honest baseline misses, vacuous verdicts and unresolved blocks',()=>{
  const report=score(key,predict(boxes))
  const geometry=report.readingOrder.geometryVsTagsOnly
  for(const name of ['tp','fp','fn','tn']) assert.ok(geometry[name]>0,name)
  assert.deepEqual(report.readingOrder.plantedSwaps,{complete:3,partial:0,missed:3,noOrderEvidence:0})
  assert.deepEqual(report.readingOrder.swapFalseAlarms,{goodTwins:4,controls:1})
  assert.equal(report.files.find(f=>f.id==='09-001-paper-form-bad').readingOrder.derivedVerdict,'pass')
  assert.equal(report.files.find(f=>f.id==='control-priority-callouts').readingOrder.derivedVerdict,'fail')
  const allBad=score(key,{schemaVersion:1,files:files.map(f=>({id:f.predictionId,verdict:'fail'}))})
  assert.equal(allBad.documentVerdicts.fp,31)
  assert.equal(allBad.documentVerdicts.balancedAccuracy,.5)
  assert.equal(allBad.readingOrder.fileCalls.fp,7)
  assert.equal(allBad.readingOrder.plantedSwaps.noOrderEvidence,6)
  const row=files.find(f=>f.id==='09-001-columns-good')
  const id=row.intendedReadingOrder[0].predictionBlockId
  const sparse=score(key,{schemaVersion:1,files:[{id:row.predictionId,order:[id,id,'bad-block-id']}]})
  assert.equal(sparse.unmatchedBlocks.unknown,1)
  assert.equal(sparse.unmatchedBlocks.duplicate,1)
  assert.equal(sparse.unmatchedBlocks.missing,row.intendedReadingOrder.length-1)
  assert.equal(sparse.files.find(f=>f.id===row.id).readingOrder.derivedVerdict,'abstain')
  assert.throws(()=>score(key,{schemaVersion:1,files:[{id:row.predictionId},{id:row.predictionId}]}),/duplicate/)
  const oracle=score(key,{schemaVersion:1,files:files.map(f=>({id:f.predictionId,verdict:f.expected,
    order:f.intendedReadingOrder.map(b=>b.predictionBlockId)}))})
  assert.equal(oracle.documentVerdicts.balancedAccuracy,1)
  assert.equal(oracle.readingOrder.geometryVsTagsOnly.balancedAccuracy,1)
  assert.equal(oracle.readingOrder.blockPairInversions.missed,0)
})

test('external QA: qpdf opens all files and Poppler rasters match per pair', {skip:!process.env.TWINS_EXTERNAL_QA},()=>{
  const rasters=new Map()
  for(const f of files) {
    const path=join(first,f.file)
    const report=execFileSync('qpdf',['--check',path],{encoding:'utf8'})
    assert.match(report,/No syntax or stream encoding errors found/)
    const fonts=execFileSync('pdffonts',[path],{encoding:'utf8'})
    assert.ok(fonts.split('\n').slice(2).filter(Boolean).every(s=>/yes\s+yes\s+yes/.test(s)))
    const raster=execFileSync('pdftoppm',['-r','120','-singlefile',path],{maxBuffer:12*1024*1024})
    assert.equal(raster.subarray(0,2).toString(),'P6')
    if(f.pairId) {
      if(rasters.has(f.pairId)) assert.equal(sha(raster),rasters.get(f.pairId),f.id)
      else rasters.set(f.pairId,sha(raster))
    }
  }
})
