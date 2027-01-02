import {actual,alt,hit,paint,lower,words} from './helpers.mjs';
const relation=/\b(?:upper|lower|above|below|left|right|branch|route|obere|untere|rechts|links|abzweigung|oberhalb|dessus|dessous|gauche|droite|branche)\b/iu;
const motion=/\b(?:leads|runs|ends|continues|turns|führt|endet|verläuft|biegt|continue|mène|monte|descend|aboutit)\b/iu;
export default function rule(d){
  return d.nodes.flatMap(n=>{
    const a=actual(n), es=paint(n);
    if(n.role!=='/Figure'||!a||alt(n)||n.children.length||es.length<2||n.marks.some(m=>m.actual)||
       es.length!==n.marks.flatMap(m=>m.events).length||words(a).length<9||
       !relation.test(a)||!motion.test(a)||!es.every(x=>x.paint==='S'&&!x.clipped))return [];
    return [hit(n,'ActualText replaces this path-only graphic with prose describing its spatial relationships, rather than providing a literal text transcription; that prose belongs in Alt.')];
  });
}
