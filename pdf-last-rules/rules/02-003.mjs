// UA1:7.1-3: no directed cycle may exist in the role map, even if unused.
// Follow every name-to-name edge (including illegal standard-type edges).
// Abstains for an unreadable role map; ill-typed values cannot close a name cycle.
import { name, ref } from '../lib/pdf.mjs';
export default function (pdf, flag) {
  const map = pdf.roleMap(), done = new Set();
  for (const start of Object.keys(map).sort()) {
    const path = new Map();
    let s = start;
    while (name(s) && Object.hasOwn(map,s) && !done.has(s)) {
      if (path.has(s)) {
        const r=pdf.root?.['/RoleMap'];
        flag(ref(r)?r:pdf.rawRoot, null, 'Circular role mapping: ' + [...[...path.keys()].slice(path.get(s)),s].join(' → '));
        break;
      }
      path.set(s,path.size);
      s = pdf.val(map[s]);
    }
    for (const n of path.keys()) done.add(n);
  }
}
