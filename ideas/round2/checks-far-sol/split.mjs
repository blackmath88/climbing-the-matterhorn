import {createHash} from 'node:crypto';
export const seed='matterhorn-paired-holdout-v1:2027-01-01';
const rank=x=>createHash('sha256').update(seed+'\0'+x).digest('hex');
const ordered=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0;
export function split(files) {
  const strata=new Map(), tuning=new Set(), remainder=[];
  for(const f of files) if(f.pairId) {
    if(!strata.has(f.condition)) strata.set(f.condition,new Set());
    strata.get(f.condition).add(f.pairId);
  }
  for(const ids of strata.values()) {
    const ranked=[...ids].map(id=>[rank(id),id]).sort(ordered);
    for(let i=0;i<Math.floor(ranked.length/2);i++) tuning.add(ranked[i][1]);
    if(ranked.length%2) remainder.push(ranked[Math.floor(ranked.length/2)]);
  }
  const nn=[...strata.values()].reduce((s,x)=>s+x.size,0);
  for(const [_,id] of remainder.sort(ordered)) if(tuning.size<Math.floor(nn/2)) tuning.add(id);
  return f=>!f.pairId?'controls':tuning.has(f.pairId)?'tuning':'holdout';
}
