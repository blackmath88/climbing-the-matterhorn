import {accessibleExtra,hit,one,lower,tidy} from './helpers.mjs';
const colors='red|green|blue|yellow|orange|purple|maroon|burgundy|rouge|vert|bleu|jaune|violet|bordeaux|rot|grün|blau|gelb|violett';
const legend=new RegExp('^('+colors+')\\s*[:=]\\s*([^.!?]{3,48})[.;]\\s*('+colors+')\\s*[:=]\\s*([^.!?]{3,48})[.!]?$','iu');
function hue(c) {
  if(c?.[0]!=='rg') return null;
  const [,r,g,b]=c;
  if(g>r*1.35 && g>b*1.35) return /^(?:green|vert|grün)$/;
  if(r>g*1.55 && r>b*1.45) return b>g*1.3 ? /^(?:maroon|burgundy|bordeaux)$/ : /^(?:red|rouge|rot)$/;
  if(b>r*1.4 && b>g*1.3) return /^(?:blue|bleu|blau)$/;
  return null;
}
export default function rule(d) {
  const out=[];
  for(const n of d.nodes) {
    const e=one(n), m=e&&legend.exec(tidy(e.text));
    if(!m || lower(m[1])===lower(m[3]) || lower(m[2])===lower(m[4])) continue;
    const items=d.nodes.flatMap(a=>{
      const t=one(a), h=t&&hue(t.color);
      if(!h || a.page!==n.page || t.y>=e.y || e.y-t.y>190 || !t.bold || /[:=]/.test(t.text)) return [];
      const slot=h.test(lower(m[1]))?1:h.test(lower(m[3]))?3:0;
      return slot?[{a,t,slot}]:[];
    });
    if(items.length!==2 || items[0].slot===items[1].slot ||
       Math.abs(items[0].t.y-items[1].t.y)>4 || Math.abs(items[0].t.x-items[1].t.x)<65) continue;
    const supported=items.map(({a,slot})=>{
      const re=new RegExp('(?:^|[^\\p{L}])'+lower(m[slot])+'(?:$|[^\\p{L}])','u');
      return lower(accessibleExtra(a)).includes(lower(m[slot+1])) || re.test(lower(accessibleExtra(a)));
    });
    if(supported.filter(Boolean).length!==1) continue;
    const missing=items[supported.indexOf(false)], status=lower(m[missing.slot+1]);
    // Nearby status prose could already be an equivalent, so do not claim omission.
    if(d.marks.some(mark=>mark.page===n.page && mark.node!==n && mark.node!==missing.a &&
      mark.events.some(x=>x.text&&Math.abs((x.y??0)-missing.t.y)<70&&Math.abs((x.x??0)-missing.t.x)<100&&lower(x.text).includes(status)))) continue;
    out.push(hit(missing.a,'The visible legend assigns “'+m[missing.slot+1]+'” to this item’s color; the corresponding accessible item gives neither the status nor its color name.'));
  }
  return out;
}
