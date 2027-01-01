// UA1:7.7-1: a Formula structure element requires its own /Alt text string.
// Resolve role mapping and object references; /ActualText and /A do not substitute.
// Does not judge the adequacy of the alternative (including an empty text string).
import { string } from '../lib/pdf.mjs';
export default function (pdf, flag) {
  for (const e of pdf.elements()) if (e.role === '/Formula' && !string(pdf.get(e.n,'Alt')))
    flag(e.raw,pdf.pageOf(e.pRef),'Formula has no /Alt text string on the structure element');
}
