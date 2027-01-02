import {hit,heading,plain,quoted,one,siblings,simple,textEvents} from './helpers.mjs';
const cite=/\b(?:extract|excerpt|quotation|auszug|zitat|extrait|citation)\b/iu;
const action=/^(?:what to do\b|instructions?\b|your next steps?\b|que faire\b|was (?:sie )?tun\b)/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    if(n.role!=='/BlockQuote'||!simple(n)||quoted(plain(n))) continue;
    const ss=siblings(n), i=ss.indexOf(n), lead=ss[i-1];
    const body=textEvents(n)[0];
    if(!heading(lead)||!one(lead)||!action.test(plain(lead))||n.page!==lead.page||
       Math.abs(body.x-one(lead).x)>4||one(lead).y<=body.y) continue;
    if(!ss.some((p,j)=>p!==n&&p.rawRole===n.rawRole&&p.page===n.page&&quoted(plain(p))&&
      heading(ss[j-1])&&cite.test(plain(ss[j-1])))) continue;
    if(!/^(?:hand|bring|take|return|call|send|show|give|contact|submit|apportez|présentez|geben|bringen)\b/iu.test(plain(n))) continue;
    out.push(hit(n,'An unquoted instruction under an explicit action heading is tagged as a block quotation; the separately headed extract is visibly quoted.'));
  }
  return out;
}
