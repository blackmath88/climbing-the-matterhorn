// UA1:7.18.2-2: TrapNet annotations are prohibited.
// Inspect page annotations within the checkpoint 28 applicability note.
// Abstains if scope cannot be determined from the annotation or page geometry.
import { annotations } from '../lib/annotations.mjs';
export default function (pdf,flag,abstain) {
  for (const a of annotations(pdf,abstain,s=>s==='/TrapNet'))
    flag(a.raw,a.page,'In-scope TrapNet annotation is present');
}
