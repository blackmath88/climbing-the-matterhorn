import {has,hit,simple,textEvents,words,plain} from './helpers.mjs';
const continuations=/^(?:bis dahin|danach|bis zum|until then|after that|for now|d’ici là|en attendant|jusque-là)\b/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/Table'||n.children.length<3||n.marks.length||!n.children.every(r=>r.role==='/TR'&&r.children.length===1))continue;
    const cells=n.children.map(r=>r.children[0]);
    if(cells[0].role!=='/TH'||!cells.slice(1).every(c=>c.role==='/TD')||
      !cells.every(c=>c.page===n.page&&simple(c)&&words(plain(c)).length>=6&&/[.!]$/.test(plain(c))))continue;
    const [a,b]=cells, x=textEvents(a)[0], y=textEvents(b)[0];
    if(Math.abs(x.y-y.y)>4||y.x-x.x<70||!continuations.test(plain(b)))continue;
    out.push(hit(n,'Successive single-cell “rows” are actually a sentence and its explicit continuation printed side by side, rather than a tabular set of values.'));
  }
  return out;
}
