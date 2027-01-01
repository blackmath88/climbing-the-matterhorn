'use strict'
module.exports = ({lines, roots}) => {
  const observations=[]
  const inspect=n=>{
    if(n.role==='L' && n.children.length>=2 && n.children.every(item=>item.role==='LI')){
      const labels=n.children.map(item=>{
        const label=item.children.filter(c=>c.role==='Lbl')
        return label.length===1 && label[0].direct.length===1 ? lines[label[0].direct[0]].text.trim() : null
      })
      if(labels.every((label,i)=>label===(i+1)+'.')){
        observations.push({slot:n.slot,labels,declared:n.numbering})
      }
    }
    n.children.forEach(inspect)
  }
  roots.forEach(inspect)
  const conflicts=observations.filter(o=>o.declared==='Disc')
  if(conflicts.length===1){
    const {slot}=conflicts[0]
    return {verdict:'flag',kind:'decimal-vs-disc',evidence:conflicts[0],patch:{slot,from:'Disc',to:'Decimal'}}
  }
  if(conflicts.length===0 && observations.length && observations.every(o=>o.declared==='Decimal'))
    return {verdict:'consistent',evidence:observations}
  return {verdict:'abstain',evidence:observations}
}
