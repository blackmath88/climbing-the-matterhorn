import {hit,one,plain,words} from './helpers.mjs';
const lead=/\b(?:steps|fill (?:this|in|out)|instructions?|schritte|ausfüllen|étapes|remplissez)\b/iu;
export default function rule(d){
  const out=[];
  for(const p of d.nodes) {
    const ss=p.children;
    for(let i=0;i<ss.length;i++){
      const n=ss[i];if(n.role!=='/P'||!lead.test(plain(n)))continue;
      const run=[];
      for(let j=i+1;j<ss.length;j++){
        const a=ss[j],e=one(a),m=e&&/^\s*(\d{1,2})[.)]\s+\p{L}/u.exec(e.text);
        if(a.role!=='/P'||a.page!==n.page||!m||words(e.text).length<3)break;
        run.push([+m[1],a,e]);
      }
      if(run.length<3||new Set(run.map(x=>x[0])).size!==run.length||
        !run.every(x=>x[0]>=1&&x[0]<=run.length)||
        !run.every(x=>x[2].bold===run[0][2].bold&&x[2].size===run[0][2].size))continue;
      const misplaced=run.find(([j],k)=>j!==k+1);
      if(misplaced)out.push(hit(misplaced[1],'The tag order breaks an explicitly introduced and complete printed numeric sequence: '+run.map(x=>x[0]).join(', ')+'.'));
    }
  }
  return out;
}
