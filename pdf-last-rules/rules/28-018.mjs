// UA1:7.18.8-2: PrinterMark appearance content must be marked as Artifact.
// Inspect painting under the marked-content stack in normal, rollover and down appearances.
// Abstains where an appearance cannot be parsed; no painting means no unmarked appearance content.
import { dict, nonnull } from '../lib/pdf.mjs';
import { pdfName } from '../lib/font-use.mjs';
import { annotations } from '../lib/annotations.mjs';
import { unmarkedPaint } from '../lib/content.mjs';
// A form drawn outside Artifact is fine when everything it paints is marked inside.
function unmarked(pdf,r,inherited,seen=[]) {
  const d=pdf.val(r);
  if(seen.includes(d)) throw Error('Circular form XObject in PrinterMark appearance');
  const res=pdf.val(d['/Resources'])??inherited;
  return unmarkedPaint(pdf.stream(r),n=>{
    const x=pdf.get(res,'XObject')?.[pdfName(n)];
    if(pdf.get(x,'Subtype')!=='/Form') return undefined;
    return unmarked(pdf,x,res,[...seen,d]);
  });
}
export default function(pdf,flag,abstain) {
  for(const a of annotations(pdf,abstain,s=>s==='/PrinterMark')) {
    const ap=pdf.get(a.n,'AP');
    if(nonnull(ap)&&!dict(ap)) {abstain('Invalid PrinterMark appearance dictionary');continue;}
    for (const k of ['/N','/R','/D']) {
      const raw=ap?.[k];
      if(!nonnull(pdf.val(raw))) continue;
      const states=pdf.isStream(raw)?[[k,raw]]:Object.entries(pdf.val(raw));
      for (const [label,r] of states) {
        try {
          const op=unmarked(pdf,r);
          if(op) flag(pdf.id(r)?r:a.raw,a.page,'PrinterMark appearance '+label+' paints with '+op+' outside Artifact marked content');
        } catch(e) {abstain(e.message);}
      }
    }
  }
}
