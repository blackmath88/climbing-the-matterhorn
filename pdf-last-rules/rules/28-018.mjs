// UA1:7.18.8-2: PrinterMark appearance content must be marked as Artifact.
// Inspect painting under the marked-content stack in normal, rollover and down appearances.
// Abstains where an appearance cannot be parsed; no painting means no unmarked appearance content.
import { dict, nonnull } from '../lib/pdf.mjs';
import { annotations } from '../lib/annotations.mjs';
import { unmarkedPaint } from '../lib/content.mjs';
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
          const op=unmarkedPaint(pdf.stream(r));
          if(op) flag(pdf.id(r)?r:a.raw,a.page,'PrinterMark appearance '+label+' paints with '+op+' outside Artifact marked content');
        } catch(e) {abstain(e.message);}
      }
    }
  }
}
