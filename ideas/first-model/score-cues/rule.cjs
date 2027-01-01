'use strict'
module.exports = ({lines, roots}) => {
  const runs=[], inverted=[]
  const first=n=>n.direct.length?lines[n.direct[0]]:n.children.length?first(n.children[0]):null
  const visit=parent=>{
    const groups=new Map()
    for(const n of parent.children){
      const start=first(n)
      const m=start?.text.match(/^\s*([1-9]\d?)\.\s+\p{L}/u)
      if(!m || !/^(?:Sect|P|H[1-9]\d*)$/.test(n.role)) continue
      const group=n.role+'@'+start.size
      if(!groups.has(group)) groups.set(group,[])
      groups.get(group).push({number:+m[1],slot:n.slot,x:start.x,y:start.y,text:start.text})
    }
    for(const entries of groups.values()){
      if(entries.length<2 || !entries.map(e=>e.number).sort((a,b)=>a-b).every((n,i)=>n===i+1)) continue
      runs.push(entries.map(e=>e.number))
      for(let i=0;i<entries.length;i++)
        for(let j=i+1;j<entries.length;j++)
          if(entries[i].number>entries[j].number) inverted.push({parent:parent.slot,earlier:entries[j],later:entries[i]})
    }
    parent.children.forEach(visit)
  }
  roots.forEach(visit)
  if(inverted.length) return {verdict:'flag',kind:'ordinal-inversion',evidence:inverted}
  return {verdict:runs.length?'consistent':'abstain',evidence:runs}
}
