import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {build} from './generate.mjs'
import {cases,conditions} from './cases.mjs'
import {waveTwoConditions} from './wave-two.mjs'
import {predict} from './baseline.mjs'
import {score} from './score.mjs'
import {reviewerSheet} from './reviewer-sheet.mjs'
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
const ps=s=>'<FEFF'+Buffer.from(s,'utf16le').swap16().toString('hex').toUpperCase()+'>'

test.after(()=>{rmSync(first,{recursive:true,force:true});rmSync(second,{recursive:true,force:true})})

test('all generated data are byte-identical across output directories; condition and language coverage',()=>{
  build(second)
  assert.deepEqual(readdirSync(first),readdirSync(second))
  for(const name of readdirSync(first))
    assert.deepEqual(readFileSync(join(first,name)),readFileSync(join(second,name)),name)
  for(const f of files) assert.equal(sha(readFileSync(join(first,f.file))),f.sha256)
  const original=files.filter(f=>!f.wave)
  assert.equal(original.length,58)
  assert.equal(original.filter(f=>f.control).length,4)
  for(const condition of Object.keys(conditions).filter(c=>!(c in waveTwoConditions))) {
    const cohort=files.filter(f=>f.condition===condition && f.expected==='fail')
    assert.equal(cohort.length,condition==='09-001'?6:3)
    assert.deepEqual(new Set(cohort.map(f=>f.language)),new Set(['de-CH','fr-CH','en-CH']))
    assert.equal(new Set(cohort.map(f=>f.layout)).size,cohort.length)
  }
  const allText=files.flatMap(f=>f.intendedReadingOrder.map(b=>b.text)).join(' ')
  for(const char of ['ä','ö','ü','ß','é','è','à','ç']) assert.ok(allText.includes(char),char)
})

test('pinned original bytes, exact second-wave coverage and independent layouts/languages',()=>{
  const hashes=readFileSync(new URL('./original.sha256',import.meta.url),'utf8').trim().split('\n')
  assert.equal(hashes.length,58)
  const originals=new Map(files.filter(f=>!f.wave).map(f=>[f.file,f.sha256]))
  for(const entry of hashes) {
    const [checksum,file]=entry.split('  ')
    assert.equal(originals.get(file),checksum,file)
    originals.delete(file)
  }
  assert.equal(originals.size,0)
  const wave=files.filter(f=>f.wave===2)
  assert.equal(wave.length,83)
  assert.equal(wave.filter(f=>f.control).length,7)
  const bins=new Set()
  for(const [condition,conditionText] of Object.entries(waveTwoConditions)) {
    const cohort=wave.filter(f=>f.condition===condition && f.expected==='fail')
    assert.equal(cohort.length,2,condition)
    assert.equal(new Set(cohort.map(f=>f.language)).size,2,condition)
    assert.equal(new Set(cohort.map(f=>f.layout)).size,2,condition)
    for (const f of cohort) {
      bins.add(f.language)
      assert.equal(f.conditionText,conditionText)
      assert.ok(f.alsoArguable.every(c=>c!==condition && c in conditions))
      const peer=wave.find(g=>g.pairId===f.pairId && g.expected==='pass')
      assert.deepEqual(peer.alsoArguable,f.alsoArguable)
      assert.equal(peer.ambiguityReason,f.ambiguityReason)
    }
  }
  assert.deepEqual([...bins].sort(),['de-CH','en-CH','fr-CH'])
  assert.deepEqual(JSON.parse(readFileSync(new URL('./key.json',import.meta.url),'utf8')),key)
  assert.deepEqual(JSON.parse(readFileSync(new URL('./boxes.json',import.meta.url),'utf8')),boxes)
})

function document(pdf) {
  const catalog=obj(pdf,pdf.trailer['/Root'])
  const pages=obj(pdf,catalog['/Pages'])
  const pageRef=pages['/Kids'][0], page=obj(pdf,pageRef)
  const rootRef=catalog['/StructTreeRoot'], root=obj(pdf,rootRef)
  const contents=pdf.deref(page['/Contents'])
  const sequences=markedSequences(contents.stream)
  const links=new Map(), locations=new Map(), order=[], visited=new Set(), annotations=new Map()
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
      else if(k?.['/Type']==='/OBJR') {
        assert.equal(k['/Pg'],pageRef)
        const a=obj(pdf,k['/Obj'])
        assert.equal(a['/Type'],'/Annot')
        assert.equal(a['/P'],pageRef)
        assert.ok(!annotations.has(k['/Obj']))
        assert.ok(a['/Contents'])
        annotations.set(k['/Obj'],{object:refId(k['/Obj']),subtype:a['/Subtype'].slice(1),
          key:a['/StructParent'],element:refId(r),path:path+'/K['+i+']'})
      } else {
        assert.ok(Number.isInteger(k) && !links.has(k))
        order.push(k)
        links.set(k,{object:refId(r),path,role})
      }
    }
  }
  root['/K'].forEach((r,i)=>walk(r,rootRef,'StructTreeRoot/K['+i+']'))
  assert.equal(visited.size,pdf.objects.filter(o=>o?.value?.['/Type']==='/StructElem').length)
  return {catalog,pages,page,pageRef,root,contents,sequences,links,locations,order,annotations}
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
    const {catalog,pages,page,pageRef,root,sequences,links,locations,order,annotations}=document(pdf)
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
    assert.equal(root['/ParentTreeNextKey'],1+annotations.size)
    const [pageKey, parents,...annotParents]=obj(pdf,root['/ParentTree'])['/Nums']
    assert.equal(pageKey,0)
    assert.equal(annotParents.length,annotations.size*2)
    assert.equal((page['/Annots']??[]).length,annotations.size)
    assert.equal((f.evidence.annotations??[]).length,annotations.size)
    for(const annotation of f.evidence.annotations??[]) {
      const r=R(annotation.object), a=obj(pdf,r)
      assert.deepEqual(annotations.get(r),annotation)
      assert.ok(page['/Annots'].includes(r))
      assert.deepEqual(annotParents.slice((annotation.key-1)*2,annotation.key*2),[annotation.key,R(annotation.element)])
      assert.equal(a['/F'],4)
      if(a['/Subtype']==='/Link') assert.deepEqual(a['/Dest'].slice(0,2),[pageRef,'/XYZ'])
      else assert.ok(obj(pdf,a['/AP']['/N'])['/Subtype']==='/Form')
    }
    if(f.evidence.metadata) {
      assert.equal(R(f.evidence.metadata.object),catalog['/Metadata'])
      assert.ok(xmp.includes('<dc:title><rdf:Alt><rdf:li xml:lang="x-default">'))
    }
    if(f.evidence.roleMap) {
      assert.equal(R(f.evidence.roleMap.object),catalog['/StructTreeRoot'])
      assert.ok(root['/RoleMap']['/'+f.decision.custom])
    }
    assert.equal(parents.length,Math.max(...links.keys())+1)
    const fonts=Object.fromEntries(Object.entries(page['/Resources']['/Font']).map(([n,r])=>[n,fontMapping(pdf,r)]))
    for(const [i,s] of sequences.entries()) {
      if(s.type==='Span') {
        assert.deepEqual(s.properties,{'/MCID':i})
        assert.ok(links.has(i))
        assert.equal(parents[i],R(links.get(i).object))
      } else {
        assert.ok(['/Pagination','/Layout'].includes(s.properties['/Type']))
        if(s.properties['/Type']==='/Pagination')
          assert.equal(s.properties['/Subtype'],'/'+(spec.blocks[i].artifactSubtype??'Footer'))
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
    for(const node of f.evidence.absentElements) assert.ok(!f.evidence.elements.some(e=>e.node===node))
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
      if(good.condition==='28-001') {
        assert.deepEqual(da.order,db.order)
        assert.notDeepEqual([...da.annotations.values()],[...db.annotations.values()])
      } else assert.notDeepEqual(da.order,db.order)
    } else if(d.kind==='role') {
      const target=el(d.node)
      const wanted={'14-001':'/H2','13-001':'/Figure','15-001':'/TH','15-002':'/TH',
        '19-001':'/Note','13-003':'/Caption',
        '09-003':d.node==='action'?'/DeskInstruction':'/VerbatimExcerpt',
        '17-001':'/Formula','19-002':'/Reference'}[good.condition]
      assert.equal(target['/S'],wanted)
      assert.equal(d.badRole,({'/TH':'TD','/Note':'Div','/VerbatimExcerpt':'DeskInstruction','/DeskInstruction':'VerbatimExcerpt',
        '/Formula':'Span','/Reference':'Span'})[wanted]??'P')
      if(good.condition==='09-003') assert.deepEqual(da.root['/RoleMap'],
        {'/VerbatimExcerpt':'/BlockQuote','/DeskInstruction':'/P'})
      if(wanted==='/Note') {
        const [id,r]=obj(a,da.root['/IDTree'])['/Names']
        assert.equal(r,R(evidence[d.node].object))
        assert.equal(target['/ID'],id)
      }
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
    } else if(d.kind==='nest') {
      assert.equal(good.condition,'09-002')
      const parent=el(d.parent), wrapper=el(d.into), target=el(d.node)
      const r=R(evidence[d.node].object), wr=R(evidence[d.into].object)
      assert.equal(target['/S'],'/P')
      assert.ok(['/BlockQuote','/Note'].includes(wrapper['/S']))
      const i=parent['/K'].indexOf(r)
      assert.ok(i>0 && parent['/K'][i-1]===wr)
      parent['/K'].splice(i,1)
      wrapper['/K'].push(r)
      target['/P']=wr
      assert.deepEqual(da.order,db.order)
    } else if(d.kind==='mapping') {
      assert.equal(good.condition,'02-002')
      assert.equal(el(d.node)['/S'],'/'+d.custom)
      assert.equal(da.root['/RoleMap']['/'+d.custom],'/BlockQuote')
      assert.ok(['P','Code'].includes(d.badRole))
      da.root['/RoleMap']['/'+d.custom]='/'+d.badRole
    } else if(d.kind==='title') {
      assert.equal(good.condition,'06-004')
      const metadata=a.deref(da.catalog['/Metadata'])
      const xml=metadata.stream.toString()
      const tag='<dc:title><rdf:Alt><rdf:li xml:lang="x-default">'
      const finish='</rdf:li></rdf:Alt></dc:title>'
      assert.ok(xml.includes(tag+specs.get(good.pairId).title+finish))
      assert.ok(['Mitteilung','Untitled document'].includes(d.badTitle))
      metadata.stream=Buffer.from(xml.replace(/(<dc:title><rdf:Alt><rdf:li xml:lang="x-default">)[^<]*(<\/rdf:li><\/rdf:Alt><\/dc:title>)/,
        (_m,prefix,suffix)=>prefix+d.badTitle+suffix))
      metadata.value['/Length']=metadata.stream.length
    } else if(d.kind==='field') {
      const target=el(d.node)
      if(good.condition==='01-006') {
        assert.equal(target['/S'],'/L')
        assert.deepEqual(target['/A'],{'/O':'/List','/ListNumbering':'/Decimal'})
        target['/A']['/ListNumbering']='/Disc'
      } else if(good.condition==='04-001' || good.condition==='13-008') {
        assert.equal(target['/S'],good.condition==='04-001'?'/Span':'/Figure')
        assert.ok(text(target['/ActualText']).length>=2)
        delete target['/ActualText']
      } else if(good.condition==='11-007') {
        assert.equal(target['/S'],'/P')
        assert.notEqual(text(target['/Lang']),d.badValue)
        target['/Lang']=ps(d.badValue)
      } else if(good.condition==='13-002') {
        assert.equal(target['/S'],'/Link')
        assert.ok(text(target['/Alt']).startsWith(d.badValue))
        assert.ok(text(target['/Alt']).length>d.badValue.length)
        target['/Alt']=ps(d.badValue)
      } else {
        assert.equal(good.condition,'24-001')
        assert.equal(target['/S'],'/Form')
        assert.equal(target['/A']['/O'],'/PrintField')
        assert.ok(['/tv','/cb'].includes(target['/A']['/Role']))
        assert.ok(text(target['/A']['/Desc']).length>4)
        if(target['/A']['/Role']==='/cb') assert.equal(target['/A']['/checked'],'/off')
        delete target['/A']
      }
    } else if(d.kind==='subtree') {
      if(good.condition==='13-005') {
        const figure=el(d.node)
        assert.equal(figure['/S'],'/Figure')
        assert.ok(figure['/Alt'] && !figure['/ActualText'])
        figure['/ActualText']=figure['/Alt']
        delete figure['/Alt']
      } else if(good.condition==='13-006') {
        const figure=el('symbol')
        assert.equal(figure['/S'],'/Figure')
        assert.deepEqual(figure['/K'],['stem','head'].map(id=>R(evidence[id].object)))
        figure['/S']='/Div'
        delete figure['/Alt']
        for(const [id,loc] of good.evidence.markedContent.map(m=>[m.blockId,m])) {
          const part=el(id)
          assert.equal(part['/S'],'/Span')
          assert.deepEqual(part['/K'],[loc.mcid])
          const component=good.intendedReadingOrder.find(o=>o.blockId===id)
          part['/S']='/Figure'
          part['/Alt']=ps(component.text)
        }
      } else {
        assert.equal(good.condition,'15-004')
        const panel=el('panel')
        assert.equal(panel['/S'],'/Div')
        panel['/S']='/Table'
        for(const [i,r] of panel['/K'].entries()) {
          const row=obj(a,r)
          assert.equal(row['/S'],'/Div')
          assert.equal(row['/K'].length,1)
          const cell=obj(a,row['/K'][0])
          assert.equal(cell['/S'],'/P')
          row['/S']='/TR'
          cell['/S']=i?'/TD':'/TH'
          if(!i) cell['/A']={'/O':'/Table','/Scope':'/Column'}
        }
      }
      assert.deepEqual(da.order,db.order)
    } else if(d.kind==='artifact') {
      assert.equal(good.condition,'18-001')
      const [{markedIndex:i}]=good.evidence.markedContent
      const {properties}=da.sequences[i]
      assert.equal(properties['/Type'],'/Pagination')
      assert.ok(['/Header','/Footer'].includes(properties['/Subtype']))
      const before='/Artifact << /Type /Pagination /Subtype '+properties['/Subtype']+' >> BDC'
      const old=da.contents.stream.toString()
      assert.equal(old.split(before).length,2)
      da.contents.stream=Buffer.from(old.replace(before,'/Artifact << /Type /Layout >> BDC'))
      da.contents.value['/Length']=da.contents.stream.length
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
    assert.notDeepEqual(readPDF(good).objects,b.objects,good.id+' has no planted difference')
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
  assert.equal(allBad.documentVerdicts.fp,files.filter(f=>f.expected==='pass').length)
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

test('blind HTML is reproducible, embeds exactly the opaque PDFs, and exports answers the scorer accepts',async()=>{
  const sheet=reviewerSheet()
  assert.equal(sheet,reviewerSheet())
  const byId=new Map(files.map(f=>[f.predictionId,f]))
  const sections=[...sheet.matchAll(/<section id="row-\d+" data-id="(p-[0-9a-f]{16})"[^>]*>([\s\S]*?)<\/section>/g)]
  assert.equal(sections.length,files.length)
  assert.notDeepEqual(sections.map(s=>s[1]),files.map(f=>f.predictionId))
  const markup=sheet.replaceAll(/<template>[^<]+<\/template>/g,'')
  assert.doesNotMatch(markup,/\b\d\d-\d\d\d\b|\b(?:expected|ambiguityReason|alsoArguable|pairId|sha256)\b/)
  assert.doesNotMatch(markup,/(?:good|bad)\.pdf|<script\s+src|https?:\/\//i)
  for (const [,id,html] of sections) {
    const file=byId.get(id)
    assert.ok(file,id)
    byId.delete(id)
    const embedded=Buffer.from(html.match(/<template>([^<]+)<\/template>/)[1],'base64')
    assert.equal(sha(embedded),file.sha256)
    assert.match(html,/<summary>Tags in structure order<\/summary>/)
    assert.match(html,/<label class="question"/)
    assert.match(html,/<option value="">Not answered/)
    assert.ok(!html.includes(file.file))
    if(file.pairId) {
      const peer=files.find(g=>g.pairId===file.pairId && g.id!==file.id)
      const other=sections.find(s=>s[1]===peer.predictionId)[2]
      const question=body=>body.match(/<label class="question"[^>]*>([^<]+)<\/label>/)[1]
      assert.equal(question(html),question(other))
    }
  }
  assert.equal(byId.size,0)
  const rows=sections.map(([,id,body],i)=>{
    const choose={value:['yes','no','unsure',''][i]??'',addEventListener(){}}
    const button={addEventListener(_event,handler){this.click=handler}}
    return {dataset:{id},button,querySelector(q) {
      if(q==='select') return choose
      if(q==='button') return button
      if(q==='template') return {content:{textContent:body.match(/<template>([^<]+)<\/template>/)[1]}}
      throw Error('Unexpected selector '+q)
    }}
  })
  const downloads=[],blobs=new Map(),count={},
    button={addEventListener(_event,handler){this.click=handler}}
  runInNewContext(sheet.match(/<script>([\s\S]+)<\/script>/)[1],{
    setTimeout(){},Blob,atob,Uint8Array,
    URL:{createObjectURL(blob){const url='blob:'+blobs.size;blobs.set(url,blob);return url}},
    document:{
      querySelectorAll:()=>rows,getElementById:id=>id==='count'?count:button,body:{append(){}},
      createElement:()=>({click(){downloads.push([this.download,blobs.get(this.href)])},remove(){}}),
    },
  })
  button.click()
  rows[0].button.click()
  assert.equal(count.textContent,'3 of 141 answered.')
  const [answers,pdf]=downloads
  assert.equal(answers[0],'reviewer-answers.json')
  const response=JSON.parse(await answers[1].text())
  assert.deepEqual(response,{schemaVersion:1,files:['pass','fail','abstain'].map((verdict,i)=>({id:rows[i].dataset.id,verdict}))})
  assert.deepEqual(score(key,response).unknownDocumentIds,[])
  assert.equal(pdf[0],rows[0].dataset.id+'.pdf')
  assert.equal(sha(Buffer.from(await pdf[1].arrayBuffer())),files.find(f=>f.predictionId===rows[0].dataset.id).sha256)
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

test('optional external PDF/UA-1 profile check for every pass fixture', {skip:!process.env.TWINS_UA_QA},()=>{
  const pass=files.filter(f=>f.expected==='pass')
  const program=process.env.TWINS_VERAPDF||'verapdf'
  const xml=execFileSync(program,['-f','ua1','--format','xml',...pass.map(f=>join(first,f.file))],
    {encoding:'utf8',maxBuffer:24*1024*1024})
  const verdicts=[...xml.matchAll(/<validationReport\b[^>]*\bisCompliant="(true|false)"/g)].map(m=>m[1])
  assert.equal(verdicts.length,pass.length,'Expected an explicit machine result per pass fixture')
  assert.ok(verdicts.every(v=>v==='true'),'At least one pass fixture did not pass the installed PDF/UA-1 profile')
})
