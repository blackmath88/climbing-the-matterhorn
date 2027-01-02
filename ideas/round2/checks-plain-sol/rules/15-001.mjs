import {hit,one,lower,words} from './helpers.mjs';
function grid(t) {
  const head=t.children.filter(x=>x.role==='/THead'), body=t.children.filter(x=>x.role==='/TBody');
  if(head.length!==1||body.length!==1||head[0].children.length!==1||body[0].children.length<3)return null;
  const rows=[...head[0].children,...body[0].children], width=rows[0].children.length;
  if(width<3||rows.some(r=>r.role!=='/TR'||r.children.length!==width||r.page!==rows[0].page||
     r.children.some(c=>!one(c)||!/^(?:\/TH|\/TD)$/.test(c.role??''))))return null;
  return rows.map(r=>r.children);
}
export function regular(t,d){
  const g=grid(t);
  if(!g||g.flat().some(c=>d.attributes(c).some(a=>a['/O']==='/Table'&&
    ((a['/RowSpan']??1)!==1||(a['/ColSpan']??1)!==1||a['/Headers']!==undefined)))) return null;
  if(g.some(row=>row.some((cell,j)=>Math.abs(one(cell).x-one(g[0][j]).x)>6||
    Math.abs(one(cell).y-one(row[0]).y)>3)))return null;
  return g;
}
export const scope=(d,n,k)=>d.attributes(n).some(a=>a['/O']==='/Table'&&a['/Scope']===k);
const distinctLabels=xs=>new Set(xs.map(x=>lower(one(x).text))).size===xs.length;
export default function rule(d){
  const out=[];
  for(const t of d.nodes.filter(a=>a.role==='/Table')){
    const g=regular(t,d);
    if(!g||!g[0].every(c=>c.role==='/TH'&&scope(d,c,'/Column')))continue;
    const left=g.slice(1).map(r=>r[0]), missing=left.filter(c=>c.role==='/TD');
    if(missing.length!==1||left.filter(c=>c.role==='/TH'&&scope(d,c,'/Row')).length!==left.length-1||
      !distinctLabels(left)||!left.every(c=>one(c).bold&&words(one(c).text).length>=1&&words(one(c).text).length<=6&&
      !/^(?:total|subtotal|summe|gesamt|sous-total)\b/iu.test(one(c).text)))continue;
    if(!g.slice(1).every(row=>row.slice(1).every(c=>c.role==='/TD'&&!one(c).bold&&/\d/u.test(one(c).text)))) continue;
    out.push(hit(missing[0],'The first cell uniquely labels its numeric row and matches the neighboring scoped row headers, but is tagged as a data cell.'));
  }
  return out;
}
