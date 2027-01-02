// UA1:7.7-1: a Formula structure element requires its own /Alt text string.
// Resolve role mapping and object references; /ActualText and /A do not substitute.
// An empty or blank string is no alternative. Does not judge the wording otherwise.
import { string } from '../lib/pdf.mjs';
const alt=(pdf,e)=>{const v=pdf.get(e.n,'Alt');return string(v)?v:'';};
export default function (pdf, flag) {
  for (const e of pdf.elements()) if (e.role === '/Formula' && !/^(?:u:.*\S|b:.*[^0\s])/s.test(alt(pdf,e)))
    flag(e.raw,pdf.pageOf(e.pRef),'Formula has no /Alt text string on the structure element');
}
