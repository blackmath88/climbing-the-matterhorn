import {alt,actual,hit,one,paint,across,lower} from './helpers.mjs';
const stepfree=/step[- ]free|without steps|sans (?:marches|escaliers)|stufenlos|ohne stufen|barrierefrei|wheelchair|fauteuil roulant|rollstuhl/iu;
export default function rule(d) {
  const out=[];
  for(const n of d.nodes) {
    if(n.role!=='/Link'||n.objects.filter(o=>o.dict['/Subtype']==='/Link').length!==1||
       n.marks.length!==1||n.children.length!==1||!alt(n)||actual(n)) continue;
    const f=n.children[0], e=n.marks[0].events;
    if(f.role!=='/Figure'||!stepfree.test(alt(f))||paint(f).length<2||e.length!==1||
       e[0].kind!=='text'||!e[0].text||!e[0].exact||!f.box||!e[0].box) continue;
    if(across(f.box,e[0].box)<(e[0].box[2]-e[0].box[0])*.95 ||
      e[0].y<f.box[1]||e[0].y>f.box[3]) continue;
    if(stepfree.test([alt(n),e[0].text,n.marks[0].actual].join(' '))) continue;
    if(!lower(alt(n)).includes(lower(e[0].text).replace(/[.!?]$/,''))) continue;
    out.push(hit(n,'The link alternative names the action but leaves out the step-free access cue described by the meaningful graphic behind the label.'));
  }
  return out;
}
