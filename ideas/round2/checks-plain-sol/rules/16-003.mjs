import {hit,one,simple,textEvents,words,plain} from './helpers.mjs';
const introduction=/\b(?:steps|following items|checklist|schritte|checkliste|étapes|liste de contrôle)\b[^.!?]*:\s*$/iu;
export default function rule(d){
  const out=[];
  for(const p of d.nodes) {
    const s=p.children;
    for(let i=0;i<s.length-3;i++) {
      const n=s[i], lead=one(n);
      if(!lead||!introduction.test(lead.text))continue;
      const run=[];
      for(let j=i+1;j<s.length&&run.length<30;j++){
        const a=s[j];if(a.role!=='/P'||a.children.length||a.page!==n.page||
          a.marks.some(m=>m.events.some(e=>e.kind!=='text'||!e.text||!e.straight||e.clipped)))break;
        const [marker,item]=textEvents(a), token=marker?.text.match(/^\s*(\d{1,2})[.)]\s*$|^\s*([•▪◦])\s*$/u);
        if(!token||!item||words(item.text).length<3||Math.abs(marker.y-item.y)>3||item.x-marker.x<8||
           (token[1]&&+token[1]!==run.length+1)||
           (run.length&&Math.abs(marker.x-textEvents(run[0])[0].x)>3))break;
        run.push(a);
      }
      if(run.length>=3) out.push(hit(run[0],'An explicitly introduced step or item list has a consecutive run of separately painted labels and action bodies, but the items are only tagged as paragraphs.'));
    }
  }
  return out;
}
