# Conditions not testable in a static PDF

## 31-010 — Legal font embedding rights (UA1:7.21.4.1-2)

- **Matterhorn Protocol 1.1 classification**: Human (`H`). The protocol explicitly notes that while software can inspect technical permission flags inside an embedded font program, those flags may not match actual legal rights.
- **Why a static PDF cannot show this honestly**:
  - Whether a font program is legally embeddable for unlimited, universal rendering is a legal and contractual fact (a licence grant between the copyright holder and the document producer), not a purely syntactic property of the PDF bytes.
  - Inside an OpenType/TrueType font, the `OS/2` table `fsType` bitfield (for example `0x0002` Restricted License Embedding vs `0x0000` Installable Embedding) is only a technical indicator set by the font author. A font with `fsType = 0x0000` can still be subject to a restrictive commercial contract, and a font with `fsType = 0x0002` can be covered by a separate written embedding waiver from the foundry.
  - Constructing a synthetic `fail` fixture by setting `fsType = 0x0002` on our own original CC0 font program would be dishonest: our own CC0 font *is* legally embeddable for unlimited rendering regardless of what bits we write into `OS/2.fsType`, so labelling it `fail` for `31-010` would be a faked test. Conversely, embedding a third-party proprietary font whose licence forbids redistribution would violate the font's licence and this suite's rules.
- **What evidence would be needed**:
  - External provenance and licensing evidence for the exact embedded font version: the foundry licence agreement, written embedding/redistribution grant, or verifiable open-licence declaration (e.g. SIL OFL 1.1, Apache-2.0, CC0) matched to the embedded font's identity and copyright metadata, evaluated by a human reviewer.
