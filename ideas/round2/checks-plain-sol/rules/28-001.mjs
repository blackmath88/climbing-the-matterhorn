import {hit,one,pdfString,siblings} from './helpers.mjs';
export default function rule(d){
  const out=[];
  for(const n of d.nodes){
    if(n.role!=='/Annot'||n.objects.length!==1||n.marks.length||n.children.length)continue;
    const a=n.objects[0].dict, box=a['/Rect'], text=pdfString(a['/Contents']);
    if(a['/Subtype']!=='/Text'||!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite))continue;
    const m=/^(?:for step|pour l’étape|zu schritt)\s+(\d{1,2})\s*:/iu.exec(text);
    if(!m)continue;
    const ss=siblings(n), id=ss.indexOf(n), s=+m[1], candidates=[];
    for(let i=0;i<ss.length;i++){
      const c=ss[i], e=one(c), index=e&&/^(\d{1,2})[.)]\s+\p{L}/u.exec(e.text);
      if(c.role==='/P'&&c.page===n.page&&index)candidates.push({i,e,num:+index[1]});
    }
    const before=candidates.filter(c=>c.num===s), after=candidates.filter(c=>c.num===s+1);
    if(before.length!==1||after.length!==1)continue;
    const [b]=before,[next]=after, cy=(box[1]+box[3])/2;
    if(!(next.i===b.i+1&&id>next.i&&Math.abs(cy-b.e.y)<=b.e.size&&
       Math.abs(cy-next.e.y)>3*b.e.size&&Math.abs(b.e.x-next.e.x)<5))continue;
    out.push(hit(n,'The comment explicitly names step '+s+' and aligns with it on the page, but the tag order places the comment after the next step.'));
  }
  return out;
}
