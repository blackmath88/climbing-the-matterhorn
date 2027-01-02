import {has,hit,one,plain,tidy} from './helpers.mjs';
const eq=/^([A-Za-zα-ωΑ-Ω])\s*=\s*(?=[A-Za-zα-ωΑ-Ω0-9., ()+\-*×÷/−·^]*$)(?=.*[+*×÷/−·^])([A-Za-zα-ωΑ-Ω0-9., ()+\-*×÷/−·^]+)$/u;
const def=String.raw`is(?:\s+the)?|denotes|means|represents|stands for|désigne|représente|est(?:\s+le|\s+la)?|bezeichnet|steht für|ist(?:\s+der|\s+die|\s+das)?`;
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    const e=one(n), match=e&&eq.exec(tidy(e.text));
    if(!match||!['/Span','/P','/Div'].includes(n.role)||has(n,/^\/(?:Formula|Code|Quote|BlockQuote|Table|TD|TH|Lbl)$/))continue;
    const variables=[...new Set([match[1],...match[2].matchAll(/\p{L}+/gu)].map(x=>typeof x==='string'?x:x[0]))];
    if(variables.length<2||variables.some(x=>x.length!==1)) continue;
    const context=d.nodes.filter(a=>a.page===n.page&&a!==n&&a.role==='/P'&&a.box&&
      a.box[1]>e.y&&a.box[1]-e.y<150).map(a=>plain(a)).join(' ');
    if(!variables.every(v=>new RegExp('(?:^|[^\\p{L}])'+v+'\\s+(?:'+def+')\\s','u').test(context)))continue;
    out.push(hit(n,'An isolated equation uses variables defined in nearby prose, but neither it nor its enclosing structure is tagged Formula.'));
  }
  return out;
}
