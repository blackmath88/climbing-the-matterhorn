import {alt,actual,hit,paint,plain} from './helpers.mjs';
const exact=/\b(?:copy|transcribe|quote)\s+(?:the\s+)?(?:exact|literal)\s+(?:word|letters?|text)\b|\b(?:copiez|recopiez|transcrivez)\s+(?:le mot exact|les lettres exactes|le texte exact)\b|\b(?:exakten wortlaut|genauen schriftzug)\b/iu;
const lettering=/\b(?:letter(?:s|word)?|stencil|letters?|lettering|schriftzug|buchstaben|lettres?|pochoir)\b/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/Figure'||!n.box||n.children.length||n.marks.length!==1||actual(n)||n.marks[0].actual||!lettering.test(alt(n)))continue;
    const es=paint(n);
    if(es.length<10||es.length!==n.marks[0].events.length||!es.every(x=>x.kind==='path'&&/^f\*?$/.test(x.paint)&&!x.clipped))continue;
    if(!d.nodes.some(a=>a.page===n.page&&a.role==='/P'&&a.box&&a.box[1]>n.box[3]&&
      a.box[1]-n.box[3]<155&&exact.test(plain(a))))continue;
    out.push(hit(n,'The surrounding instructions require copying the exact word from this outlined-letter Figure, but no ActualText exposes the word.'));
  }
  return out;
}
