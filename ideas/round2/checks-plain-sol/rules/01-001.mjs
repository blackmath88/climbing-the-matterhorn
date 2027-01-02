import {hit,one,has,markText} from './helpers.mjs';
export default function rule(d) {
  const out=[];
  for(const n of d.nodes) {
    const e=one(n);
    if(!e||n.role!=='/P'||has(n,/^\/(?:L|LI|Lbl|Table|Figure|Formula|Code|Caption)$/)||
      !/^(?:[•·∙⋅]\s*){3,5}$/u.test(e.text.trim())) continue;
    const p=d.pages[e.page-1], x=(e.box[0]+e.box[2])/2;
    if(Math.abs(x-(p.box[0]+p.box[2])/2)>(p.box[2]-p.box[0])*.12) continue;
    const rules=p.marks.filter(m=>m.artifact&&!markText(m)).flatMap(m=>m.events)
      .filter(s=>s.kind==='path'&&s.paint==='S'&&s.box&&Math.abs(s.box[1]-e.y)<e.size&&s.box[3]-s.box[1]<2&&s.box[2]-s.box[0]>e.size*4);
    if(!rules.some(s=>s.box[2]<=e.box[0]&&e.box[0]-s.box[2]<e.size*5)||
       !rules.some(s=>s.box[0]>=e.box[2]&&s.box[0]-e.box[2]<e.size*5)) continue;
    out.push(hit(n,'A centered run of ornamental dots completes a horizontal divider but is exposed as a content paragraph.'));
  }
  return out;
}
