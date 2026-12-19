# PX04 checkpoint log

| Time (2026-12-19) | Checkpoint |
|---|---|
| 11:50 | Phase 0: PX03 `75ad8db` is the most advanced implementation (local = remote head, clean tree). Worktree `/home/nuc/projects/matterhorn-px04`, branch `feat/pdf-check-px04`. PX03 demo (8740/8742) untouched; PX04 preview on `127.0.0.1:8750` (unit `pdfcheck-px04`, own data dir). |
| 12:00 | Baseline screenshots in `baseline/` (light, dark, five widths, no horizontal overflow). Typecheck clean. |
| 12:05 | References: foldkit-ui-agent Glass 07 (`f5afa3c`) built and rendered locally (Lichtbild, Glaswerk). Photos from Glass 06, Unsplash License with source URLs, see `workbench/ui/photos/PHOTOS.md`. |
| 12:10 | `/tmp` quota hit by the reference install; moved references to `~/.cache/px04-refs`. No project data affected. |
| 12:40 | **Astra baseline: 76/100**, no P0. P1: impossible instruction when nothing is writable; no way to record a manual judgement; XMP preservation blind spots (language swap, title-subtree attributes, Unicode prefix). PX03 focus fixes independently PASS. XMP retest-3 items implemented and tested; residual parser risk. |
