import {hit,heading,one,plain,quoted,simple,siblings,textEvents} from './helpers.mjs';
const source=/\b(?:extract|excerpt|quotation|auszug|zitat|extrait|citation)\b/iu;
const law=/\b(?:permit|regulation|order|rules?|bylaws?|reglement|règlement|verordnung|satzung|arrêté|article)\b/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/Code'||n.rawRole==='/Code'||!simple(n)||!quoted(plain(n)))continue;
    const ss=siblings(n),prev=ss[ss.indexOf(n)-1], lead=one(prev), body=textEvents(n)[0];
    if(!lead||!heading(prev)||prev.page!==n.page||!source.test(lead.text)||!law.test(lead.text)||
      Math.abs(lead.x-body.x)>4||lead.y<=body.y)continue;
    if(/[{}<>;=]/.test(plain(n)))continue;
    out.push(hit(n,'The custom tag maps a quoted natural-language excerpt from an identified legal or administrative text to Code.'));
  }
  return out;
}
