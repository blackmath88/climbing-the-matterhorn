// UA1:7.18.1-2: each in-scope annotation needs an immediate Annot parent via OBJR.
// Skip checkpoint 28 exclusions and Widget, Link, PrinterMark; resolve Annot roles.
// Abstains on unreadable annotation geometry or structure.
import { annotations } from '../lib/annotations.mjs';
const exempt=new Set(['/Widget','/Link','/PrinterMark']);
export default function (pdf,flag,abstain) {
  const a=[...annotations(pdf,abstain,s=>!exempt.has(s))];
  if (!a.length) return;
  const parents=new Map();
  for (const e of pdf.elements()) for (const k of e.kids) {
    if (pdf.get(k,'Type')!=='/OBJR') continue;
    const obj=pdf.get(k,'Obj');
    if (!parents.has(obj)) parents.set(obj,new Set());
    parents.get(obj).add(e.role);
  }
  for (const {n,raw,page} of a) {
    const roles=parents.get(n);
    if (!roles?.has('/Annot'))
      flag(raw,page,'Annotation is not directly referenced by an Annot structure element');
  }
}
