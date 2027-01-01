import {hit,paint,textEvents} from './helpers.mjs';
export default function rule(d){
  if(d.hasInteractiveForm)return [];
  return d.nodes.flatMap(n=>{
    const a=paint(n), ts=textEvents(n);
    if(n.role!=='/Form'||n.objects.length||n.children.length||d.attributes(n).some(x=>x['/O']==='/PrintField')||
      a.length!==1||!a[0].box||a[0].paint!=='S'||![4,5].includes(a[0].points?.length)||ts.length!==1||!ts[0].text||
      ts[0].clipped||a[0].clipped)return [];
    const [x,y,r,t]=a[0].box, label=ts[0];
    if(r-x<6||t-y<6||r-x>28||t-y>28||label.x<r||label.x-r>24||label.y<y-3||label.y>t+3)return [];
    return [hit(n,'The Form contains a printed field outline and a visible label, has no interactive widget, and has no PrintField attribute.')];
  });
}
