import {alt,dist,hit,paint,plain} from './helpers.mjs';
export default function rule(d) {
  const out=[];
  for(const n of d.nodes) {
    if(n.role!=='/Div' || n.children.length!==2 || n.marks.length || alt(n) ||
      !n.children.every(c=>c.role==='/Figure'&&c.children.length===0&&c.marks.length===1&&c.marks[0].events.length===1)) continue;
    let [a,b]=n.children.map(c=>paint(c)[0]);
    if(a?.points?.length===3) [a,b]=[b,a];
    if(a?.paint!=='S'||b?.paint!=='S'||a.points?.length!==2||b.points?.length!==3||
       a.clipped||b.clipped) continue;
    let [start,end]=a.points;
    const [arm,tip,other]=b.points;
    if(dist(start,tip)<dist(end,tip)) [start,end]=[end,start];
    const len=dist(start,end), wings=dist(arm,other), vx=(end[0]-start[0])/len,vy=(end[1]-start[1])/len;
    const rel=p=>[(p[0]-end[0])*vx+(p[1]-end[1])*vy, -(p[0]-end[0])*vy+(p[1]-end[1])*vx];
    const [along,offset]=rel(tip), [l1,s1]=rel(arm), [l2,s2]=rel(other);
    if(!(len>=15&&wings>=12&&along>=0&&along<len*.65&&Math.abs(offset)<wings*.08&&Math.abs(l1-l2)<wings*.12&&
      s1*s2<0&&Math.abs(s1+s2)<wings*.12&&l1<along&&l2<along&&Math.abs(l1)<wings*.4)) continue;
    const direction=/\b(?:follow|suivez|suivre|folgen)\b.{0,40}\b(?:arrow|flèche|pfeil)\b/iu;
    if(!d.nodes.some(p=>p.page===n.page&&direction.test(plain(p)))) continue;
    if(n.children.some(c=>/\b(?:arrow|flèche|pfeil|exit|sortie|ausgang)\b/iu.test(alt(c)))) continue;
    out.push(hit(n,'A single direction arrow cited by the surrounding instructions is split into shaft and arrowhead Figures, neither exposed as the complete symbol.'));
  }
  return out;
}
