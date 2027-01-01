'use strict'
module.exports = ({lines, roots}) => {
  const owner=new Map(), parent=new Map()
  const visit=(node,up)=>{
    for(const i of node.direct) owner.set(i,node)
    if(up) parent.set(node,up)
    node.children.forEach(c=>visit(c,node))
  }
  roots.forEach(n=>visit(n,null))
  const bare=/^(?:\([1-9]\d?\)|\[[A-Z0-9]{1,3}\])$/
  const entry=/^(\([1-9]\d?\)|\[[A-Z0-9]{1,3}\])\s+\p{L}/u
  const occurrences=[], witnesses=[]
  for(const [i,l] of lines.entries()) {
    const symbol=l.text.trim()
    const anchor=owner.get(i), host=parent.get(anchor)
    if(!bare.test(symbol)||!host || host.role!=='P' ||
      !host.direct.some(j=>lines[j].x<l.x && Math.abs(lines[j].y-l.y)<=l.size &&
        /\p{L}{3}/u.test(lines[j].text))) continue
    // Exactly one literal token and one prose target on the page, or no claim.
    if(lines.filter(k=>k.text.trim()===symbol).length!==1) continue
    const matches=lines.flatMap((k,j)=>k.text.trim().match(entry)?.[1]===symbol?[j]:[])
    if(matches.length!==1) continue
    const j=matches[0], target=owner.get(j)
    if(!target||target===host) continue
    const isNote=symbol.startsWith('(')
    const witness={symbol,anchor:anchor.slot,target:target.slot,anchorRole:anchor.role,
      targetRoles:[target.role,parent.get(target)?.role??null],
      targetText:lines[j].text}
    witnesses.push(witness)
    if(isNote&&!witness.targetRoles.includes('Note')) occurrences.push({kind:'note-target-role',evidence:witness})
    if(!isNote&&anchor.role!=='Reference') occurrences.push({kind:'pointer-role',evidence:witness})
  }
  if(occurrences.length===1) return {verdict:'flag',...occurrences[0]}
  if(occurrences.length>1) return {verdict:'abstain',evidence:occurrences}
  return {verdict:witnesses.length?'consistent':'abstain',evidence:witnesses}
}
