// Strict reader for the subset of PDF 1.7 emitted here, not a general PDF repair parser.
import assert from 'node:assert/strict'

const refPattern=/^([1-9]\d*) 0 R$/
export const isRef=v=>typeof v==='string' && refPattern.test(v)
export const refId=v=>{
  assert.ok(isRef(v), 'Expected indirect reference: '+JSON.stringify(v))
  return Number(v.match(refPattern)[1])
}
const words=/<<|>>|\[|\]|<[^>]*>|\([^()]*\)|\/[^\s<>()\[\]\/]+|[^\s<>()\[\]\/]+/gy
function value(bytes) {
  const tokens=[]
  const s=bytes.toString('latin1')
  let i=0
  while(i<s.length) {
    if(/\s/.test(s[i])) {i++; continue}
    words.lastIndex=i
    const m=words.exec(s)
    assert.ok(m,'Unlexable PDF object: '+s.slice(i,i+50))
    tokens.push(m[0])
    i=words.lastIndex
  }
  let j=0
  const read=()=>{
    assert.ok(j<tokens.length,'Unexpected end of PDF object')
    const t=tokens[j++]
    if(t==='<<') {
      const dict={}
      while(tokens[j]!=='>>') {
        const k=tokens[j++]
        assert.ok(k?.startsWith('/') && !(k in dict),'Invalid or duplicate dictionary key: '+k)
        dict[k]=read()
      }
      j++; return dict
    }
    if(t==='[') {
      const a=[]
      while(tokens[j]!==']') a.push(read())
      j++; return a
    }
    if(/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)) {
      if(tokens[j]==='0' && tokens[j+1]==='R') {j+=2; return t+' 0 R'}
      return Number(t)
    }
    if(t==='true') return true
    if(t==='false') return false
    if(t==='null') return null
    assert.match(t,/^(\/|<|\()/)
    return t
  }
  const out=read()
  assert.equal(j,tokens.length,'Extra tokens in object')
  return out
}

export function parsePDF(buf) {
  assert.equal(buf.subarray(0,8).toString('ascii'),'%PDF-1.7')
  const tail=buf.toString('latin1',Math.max(0,buf.length-100))
  const m=tail.match(/\nstartxref\n(\d+)\n%%EOF\n$/)
  assert.ok(m,'Missing startxref/EOF')
  const xref=Number(m[1])
  const section=buf.toString('latin1',xref).match(/^xref\n0 (\d+)\n([\s\S]+?)trailer\n([\s\S]+?)\nstartxref\n/)
  assert.ok(section,'Broken xref pointer/table')
  const count=Number(section[1])
  const entries=section[2].split('\n').slice(0,-1)
  assert.equal(entries.length,count)
  assert.equal(entries[0],'0000000000 65535 f ')
  const offsets=entries.slice(1).map(l=>{
    assert.match(l,/^\d{10} 00000 n $/)
    return Number(l.slice(0,10))
  })
  const objects=[null]
  for(const [i,offset] of offsets.entries()) {
    const id=i+1, end=offsets[i+1]??xref
    assert.ok(offset<end)
    const header=id+' 0 obj\n', ending='\nendobj\n'
    assert.equal(buf.toString('latin1',offset,offset+header.length),header)
    assert.equal(buf.toString('latin1',end-ending.length,end),ending)
    const content=buf.subarray(offset+header.length,end-ending.length)
    const stream=content.indexOf('\nstream\n')
    if(stream===-1) objects.push({value:value(content)})
    else {
      const dict=value(content.subarray(0,stream))
      const limit=stream+8+dict['/Length']
      assert.equal(content.toString('latin1',limit),'\nendstream','Stream byte length does not match /Length')
      objects.push({value:dict,stream:content.subarray(stream+8,limit)})
    }
  }
  const trailer=value(Buffer.from(section[3],'latin1'))
  assert.equal(trailer['/Size'],count)
  const deref=r=>objects[refId(r)]
  function references(v) {
    if(isRef(v)) assert.ok(deref(v) && deref(v).value!==null,'Dangling or null ref '+v)
    else if(v && typeof v==='object') Object.values(v).forEach(references)
  }
  references(trailer)
  objects.slice(1).forEach(o=>references(o.value))
  return {objects,trailer,deref}
}

export function markedSequences(stream) {
  const lines=stream.toString('ascii').split('\n')
  assert.equal(lines.pop(),'')
  const sequences=[]
  let active=null
  for(const line of lines) {
    const mark=line.match(/^\/(Span|Artifact) (<< .+ >>) BDC$/)
    if(mark) {
      assert.equal(active,null,'Overlapping marked sequences')
      active={type:mark[1],properties:value(Buffer.from(mark[2])),drawing:[]}
    } else if(line==='EMC') {
      assert.ok(active,'Orphan EMC')
      assert.equal(active.drawing[0],'q')
      assert.equal(active.drawing.at(-1),'Q')
      assert.ok(active.drawing.length>2)
      sequences.push(active)
      active=null
    } else {
      assert.ok(active && !/\b(?:BMC|BDC|EMC)\b/.test(line),'Unmarked or unexpected operators: '+line)
      active.drawing.push(line)
    }
  }
  assert.equal(active,null,'Unclosed marked sequence')
  return sequences
}
