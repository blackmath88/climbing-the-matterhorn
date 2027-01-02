// UA1:7.18.6.2-1: media clip data dictionaries require Alt.
// A section's Alt does not replace Alt on its underlying /MCD dictionary.
// Abstains on unresolved graphs; does not decide the quality of alternative text.
import { nonnull } from '../lib/pdf.mjs';
import { mediaClips } from '../lib/media.mjs';
export default function(pdf,flag,abstain) {
  for (const c of mediaClips(pdf,abstain))
    if(!nonnull(pdf.get(c.n,'Alt'))) flag(c.raw,c.page,'Media clip data dictionary has no /Alt entry');
}
