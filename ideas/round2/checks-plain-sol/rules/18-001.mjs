import {hit,markText,lower} from './helpers.mjs';
const pageOf=/^(?:page|seite|pagina)\s+(\d{1,4})\s*(?:of|von|sur|de|\/)\s*(\d{1,4})$/iu;
export default function rule(d){
  const out=[];
  for(const p of d.pages) for(const m of p.marks) {
    if(p.rotate||m.props?.['/Type']==='/Pagination'||m.events.length!==1)continue;
    const e=m.events[0], s=markText(m), parsed=pageOf.exec(s);
    if(e.kind!=='text'||!e.straight||e.clipped||!parsed||+parsed[1]!==p.n||+parsed[2]!==d.pages.length) continue;
    if(Math.min(e.y-p.box[1],p.box[3]-e.y)>=(p.box[3]-p.box[1])*.10) continue;
    if(d.pages.length===1 && (!m.artifact || m.props?.['/Type']!=='/Layout')) continue;
    const peers=d.pages.every(q=>q===p||q.marks.some(a=>{
      const v=pageOf.exec(markText(a)), x=a.events[0];
      return v&&+v[1]===q.n&&+v[2]===d.pages.length&&x&&Math.abs(x.x-q.box[0]-(e.x-p.box[0]))<12&&
        Math.abs(x.y-q.box[1]-(e.y-p.box[1]))<12;
    }));
    if(!peers)continue;
    out.push(hit(m.node??m,'The isolated folio “'+s+'” agrees with the physical page count and sits in the margin, but is not marked as a pagination artifact.'));
  }
  return out;
}
