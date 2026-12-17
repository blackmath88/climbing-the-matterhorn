# Adversarial fixtures

Synthetic PDFs from the independent review (Codex gates 1 and 2), built with the workbench's own test builder. Each reproduces one defect that is now covered by `tests/engine.test.ts`.

| File | Case |
|---|---|
| dup.pdf | Two identical headings «Details» that both skip a level: one decision must change one object |
| two.pdf | Two distinct heading skips: fixing one must not mark either as resolved by rule count alone |
| rights2.pdf | XMP with a non-standard RDF prefix and dc:rights: setting a title must keep dc:rights |
| weak.pdf | Weak title «untitled»: replacement text with `$&` must be written literally |
| tiled.pdf | No text, three image strips covering the page: must be blocked as a scan |
| sig.pdf | Unsigned signature field nested under a parent field: must be blocked as signed |
| single.pdf | StructTreeRoot /K as a single reference: headings must still be found |
| large-scan.pdf | One 6400 × 6400 image above the decoding budget: must block, not silently drop the image |
| localdc.pdf | Dublin Core namespace declared only on dc:rights: an added title must bind its own namespace |
| shift.pdf | Fixing one jump moves it elsewhere: the new jump must be reported and the copy stays a draft |
| inline.pdf | Same oversized scan stored as an inline image: must block |
