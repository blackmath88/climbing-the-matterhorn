import {has,hit,one,paint,plain,words} from './helpers.mjs';
const called=/\b(?:eingezeichnet\p{L}*|abgebildet\p{L}*)\s+(?:umweg|weg|route)|\b(?:route|detour|path)\s+(?:shown|drawn|pictured)|\b(?:tracé|trajet|itinéraire)\s+(?:indiqué|dessiné|représenté)/iu;
const key=/\b(?:arrow|pfeil|flèche)\s*:\s*[^.:]{3,30}[.;]\s*(?:cross|kreuz|croix)\s*:/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/P'||!n.box||n.children.length||n.marks.length!==1||has(n,/^\/(?:Figure|Formula|Form|Table|Caption|Link)$/))continue;
    const es=paint(n);
    if(es.length<4||es.length!==n.marks[0].events.length||
       !es.every(x=>x.kind==='path'&&!x.clipped)||n.box[2]-n.box[0]<65||n.box[3]-n.box[1]<25)continue;
    const same=d.nodes.filter(a=>a.page===n.page&&a.role==='/P'&&a.box);
    if(!same.some(a=>a.box[1]>n.box[3]&&a.box[1]-n.box[3]<160&&called.test(plain(a))))continue;
    if(!same.some(a=>a.box[3]<n.box[1]&&n.box[1]-a.box[3]<145&&key.test(plain(a))))continue;
    if(same.some(a=>a!==n&&paint(a).length&&a.box[3]>=n.box[1]&&a.box[1]<=n.box[3]))continue;
    out.push(hit(n,'A nearby instruction refers to the drawn route and a key explains the arrow and cross in this graphic, but the vector drawing is tagged as a paragraph.'));
  }
  return out;
}
