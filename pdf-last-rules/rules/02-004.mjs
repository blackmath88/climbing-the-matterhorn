// UA1:7.1-4: ISO 32000-1 §14.8.4 standard types cannot be remapped.
// Check every source of a name-to-name RoleMap entry, used or unused.
// Abstains if the role map cannot be read.
import { name, standard, ref } from '../lib/pdf.mjs';
export default function (pdf, flag) {
  const map = pdf.roleMap(), r = pdf.root?.['/RoleMap'];
  for (const s of Object.keys(map).sort()) {
    const to = pdf.val(map[s]);
    if (standard.has(s) && name(to))
      flag(ref(r) ? r : pdf.rawRoot, null, 'Standard structure type ' + s + ' mapped to ' + to);
  }
}
