import {hit,one,has,siblings,across} from './helpers.mjs';
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    const e=one(n);
    if(!e||!e.exact||n.role!=='/P'||has(n,/^\/(?:Caption|Figure|Table|Link)$/)||
       !/^(?:figure|fig\.|abb\.|abbildung|tableau|table|tabelle)\s+\d{1,3}[a-z]?\s*[:.–—]\s*\p{L}.{5,100}$/iu.test(e.text.trim()))continue;
    const ss=siblings(n), i=ss.indexOf(n);
    const matched=[ss[i-1],ss[i+1]].filter(g=>{
      if(!g||!['/Figure','/Table'].includes(g.role)||g.page!==n.page||!g.box||!e.box)return false;
      const gap=e.box[1]>=g.box[3]?e.box[1]-g.box[3]:g.box[1]-e.box[3];
      return gap>=0&&gap<=Math.max(32,e.size*3)&&across(g.box,e.box)>Math.min(g.box[2]-g.box[0],e.box[2]-e.box[0])*.45;
    });
    if(matched.length!==1||matched[0].children.some(c=>c.role==='/Caption'))continue;
    out.push(hit(n,'This numbered figure or table label is directly adjacent to its matching sibling object, but is exposed as a paragraph rather than a caption.'));
  }
  return out;
}
