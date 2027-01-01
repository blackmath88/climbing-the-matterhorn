import {hit,one} from './helpers.mjs';
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/L'||n.children.length<3||!n.children.every(c=>c.role==='/LI'))continue;
    const a=d.attributes(n).filter(x=>x['/O']==='/List'&&x['/ListNumbering']);
    if(a.length!==1||!['/Disc','/Circle','/Square'].includes(a[0]['/ListNumbering']))continue;
    if(!n.children.every((c,i)=>{
      const labels=c.children.filter(z=>z.role==='/Lbl'), b=c.children.find(z=>z.role==='/LBody');
      const e=labels.length===1&&one(labels[0]), m=e&&/^\s*(\d+)[.)]\s*$/.exec(e.text);
      return m&&+m[1]===i+1&&b;
    }))continue;
    out.push(hit(n,'The ListNumbering attribute declares bullets, but the list labels form a consecutive decimal sequence.'));
  }
  return out;
}
