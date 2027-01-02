// UA1:7.18.6.2-1: media clip data dictionaries require CT.
// Follow static rendition graphs and section /D chains to actual /MCD objects.
// Abstains on unresolved graphs; never executes actions or retrieves media.
import { nonnull } from '../lib/pdf.mjs';
import { mediaClips } from '../lib/media.mjs';
export default function(pdf,flag,abstain) {
  for (const c of mediaClips(pdf,abstain))
    if(!nonnull(pdf.get(c.n,'CT'))) flag(c.raw,c.page,'Media clip data dictionary has no /CT entry');
}
