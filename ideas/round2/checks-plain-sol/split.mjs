import {createHash} from 'node:crypto';
export const seed='matterhorn-checks/2027-01-01/v1';
const hash=s=>createHash('sha256').update(seed+'\0'+s).digest('hex');
export function split(files) {
  const pairs=new Map(), buckets=new Map(), labels=new Map();
  for(const f of files) {
    if(f.control) {labels.set(f.file,'controls');continue;}
    if(!f.pairId || !f.condition) throw Error('key entry missing pairId or condition');
    if(!pairs.has(f.pairId)) pairs.set(f.pairId,[]);
    pairs.get(f.pairId).push(f);
  }
  for(const [id,p] of pairs) {
    if(p.length!==2 || p[0].condition!==p[1].condition ||
       !p.some(f=>f.expected==='pass') || !p.some(f=>f.expected==='fail')) throw Error('invalid pair '+id);
    const c=p[0].condition;
    if(!buckets.has(c)) buckets.set(c,[]);
    buckets.get(c).push(id);
  }
  const cmp=(a,b)=>a<b?-1:a>b?1:0, extras=[], tune=new Set();
  for(const ids of buckets.values()) {
    ids.sort((a,b)=>cmp(hash('pair/'+a),hash('pair/'+b)));
    ids.slice(0,Math.floor(ids.length/2)).forEach(x=>tune.add(x));
    if(ids.length%2) extras.push(ids[Math.floor(ids.length/2)]);
  }
  extras.sort((a,b)=>cmp(hash('odd/'+a),hash('odd/'+b)));
  extras.slice(0,Math.ceil(pairs.size/2)-tune.size).forEach(x=>tune.add(x));
  for(const [id,p] of pairs) for(const f of p) labels.set(f.file,tune.has(id)?'tuning':'heldOut');
  return labels;
}
