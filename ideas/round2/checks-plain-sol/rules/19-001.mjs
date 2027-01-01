import {has,hit,one,plain,simple,textEvents} from './helpers.mjs';
export const marker=s=>/^(?:\(\d{1,2}\)|\[(?:[A-Z]|\d{1,2})\])$/u.test(s.trim());
export function term(s) {return /^(\(\d{1,2}\)|\[(?:[A-Z]|\d{1,2})\])\s+\p{L}.{10,}$/u.exec(s)?.[1];}
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/P'||!simple(n)||has(n,/^\/(?:Note|Table|L|Figure)$/))continue;
    const label=term(plain(n)), es=textEvents(n), e=es[0], p=d.pages[e.page-1];
    if(!label||p.rotate||e.y-p.box[1]>(p.box[3]-p.box[1])*.19)continue;
    const calls=d.nodes.filter(a=>{
      const t=one(a), host=a.parent;
      return a.role==='/Reference'&&t?.text.trim()===label&&host?.role==='/P'&&
        a.page===n.page&&t.y-e.y>75&&textEvents(host).some(h=>h.exact&&h.size>t.size&&
          t.y-h.y>=2&&t.y-h.y<=14&&Math.abs(t.x-h.box[2])<36);
    });
    if(calls.length!==1)continue;
    if(!p.marks.some(m=>m.artifact&&m.events.some(a=>a.paint==='S'&&a.box&&a.box[1]>=e.y+5&&
      a.box[1]<=e.y+45&&a.box[3]-a.box[1]<2&&a.box[2]-a.box[0]>=45&&Math.abs(a.box[0]-e.x)<30)))continue;
    out.push(hit(n,'A matching raised Reference points to this separated bottom-of-page note, but the note text has no enclosing Note tag.'));
  }
  return out;
}
