import {regular,scope} from './15-001.mjs';
import {hit,one,words} from './helpers.mjs';
export default function rule(d){
  const out=[];
  for(const t of d.nodes.filter(a=>a.role==='/Table')){
    const g=regular(t,d);if(!g)continue;
    const top=g[0], missing=top.filter(c=>c.role==='/TD');
    if(missing.length!==1||top.filter(c=>c.role==='/TH'&&scope(d,c,'/Column')).length!==top.length-1||
       !top.every(c=>one(c).bold&&words(one(c).text).length>=1&&words(one(c).text).length<=6&&!/\d/.test(one(c).text)))continue;
    const j=top.indexOf(missing[0]);
    if(j===0||!g.slice(1).every(row=>row[j].role==='/TD'&&!one(row[j]).bold&&/\d/u.test(one(row[j]).text)))continue;
    out.push(hit(missing[0],'A label in the explicit table head matches neighboring column headers and heads a column of values, but is tagged as a data cell.'));
  }
  return out;
}
