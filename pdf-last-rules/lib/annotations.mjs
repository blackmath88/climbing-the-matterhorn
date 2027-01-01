import { dict, nonnull } from './pdf.mjs';
function rect(pdf,r) {
  const a=pdf.val(r);
  if (!Array.isArray(a)||a.length!==4) return null;
  const [x,y,X,Y]=a.map(v=>pdf.val(v));
  if (![x,y,X,Y].every(Number.isFinite)) return null;
  return [Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y)];
}
export function* annotations(pdf,abstain,which) {
  for (const p of pdf.pages()) {
    const a=pdf.get(p.n,'Annots');
    if (!nonnull(a)) continue;
    if (!Array.isArray(a)) {abstain('Page /Annots is not an array'); continue;}
    for (const raw of a) {
      const n=pdf.val(raw);
      if (!dict(n)) {abstain('Page /Annots contains an unresolved annotation'); continue;}
      const subtype=pdf.get(n,'Subtype'); 
      if (subtype === '/Popup' || !which(subtype)) continue;
      const f=pdf.get(n,'F');
      if (Number.isInteger(f) && (f&2)) continue;
      if (nonnull(f) && !Number.isInteger(f)) {abstain('Invalid annotation flags'); continue;}
      const r=rect(pdf,n['/Rect']), media=rect(pdf,p.inherited['/MediaBox']);
      const crop=rect(pdf,p.inherited['/CropBox']??p.inherited['/MediaBox']);
      if (!r || !crop || !media) {abstain('Cannot determine annotation rectangle or effective CropBox'); continue;}
      const x=Math.max(media[0],crop[0]), y=Math.max(media[1],crop[1]);
      const X=Math.min(media[2],crop[2]), Y=Math.min(media[3],crop[3]);
      if (x>X||y>Y||r[2]<x||r[3]<y||r[0]>X||r[1]>Y) continue;
      yield {raw,n,page:p.page,subtype};
    }
  }
}
