# Not twinnable

None of the nineteen requested conditions was excluded. Each has two pixel-identical pairs. The fixtures test a specific, observable form of each condition, not every way it can arise.

- **04-001**: The pairs keep the printed color legend and the paint unchanged. Only the text replacement that associates one status with its item changes. They do not test whether a sighted user can distinguish the colors.
- **06-004**: The title change targets `dc:title` in XMP, not the page heading or the Info dictionary title. The persisted page pixels are the comparison surface; a PDF viewer may independently display a different title.
- **13-002 and 13-005**: These pairs compare the purpose and placement of text alternatives, not synthesized speech. An assistive-technology implementation can expose the same information through another path.
- **18-001**: The tested distinction is Pagination versus Layout artifact classification. Promoting a footer into real content would duplicate the first wave’s artifact-vs-content mechanism.
- **28-001**: The tested order is the position of a comment annotation’s object reference relative to its printed anchor and the next step. The annotation’s visible icon, appearance stream, popup text, page annotation array and painted text order stay fixed. This does not claim that a particular PDF viewer exposes that structure order.

Debatable examples are flagged with `ambiguous` and an `ambiguityReason` in the key; related condition labels go in `alsoArguable`. Neither is shown to reviewers.
