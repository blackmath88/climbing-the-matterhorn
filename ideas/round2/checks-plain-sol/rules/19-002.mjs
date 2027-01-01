import {has,hit,one,plain,simple,textEvents} from './helpers.mjs';
import {marker,term} from './19-001.mjs';
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    const e=one(n), host=n.parent;
    if(n.role!=='/Span'||host?.role!=='/P'||!e||!marker(e.text)||has(n,/^\/(?:Reference|Link|Formula|Code|Lbl|Table)$/))continue;
    if(!textEvents(host).some(x=>x.exact&&x.size>e.size&&e.y-x.y>=2&&
      e.y-x.y<15&&e.x>=x.box[2]-3&&e.x-x.box[2]<42))continue;
    const terms=d.nodes.filter(a=>{
      if(a.page!==n.page||a.role!=='/P'||!simple(a)||term(plain(a))!==e.text.trim())return false;
      const t=textEvents(a)[0];
      return e.y-t.y>75&&(has(a,/^\/Note$/)||/\b(?:section|article|rules|source|reglement|règlement|abschnitt|quelle)\b/iu.test(plain(a)));
    });
    if(terms.length!==1)continue;
    out.push(hit(n,'This raised citation marker matches a separate note or source entry and is exposed as a generic Span rather than a Reference.'));
  }
  return out;
}
