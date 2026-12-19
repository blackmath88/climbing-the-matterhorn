# PX04 checkpoint log

| Time (2026-12-19) | Checkpoint |
|---|---|
| 11:50 | Phase 0: PX03 `75ad8db` is the most advanced implementation (local = remote head, clean tree). Worktree `/home/nuc/projects/matterhorn-px04`, branch `feat/pdf-check-px04`. PX03 demo (8740/8742) untouched; PX04 preview on `127.0.0.1:8750` (unit `pdfcheck-px04`, own data dir). |
| 12:00 | Baseline screenshots in `baseline/` (light, dark, five widths, no horizontal overflow). Typecheck clean. |
| 12:05 | References: foldkit-ui-agent Glass 07 (`f5afa3c`) built and rendered locally (Lichtbild, Glaswerk). Photos from Glass 06, Unsplash License with source URLs, see `workbench/ui/photos/PHOTOS.md`. |
| 12:10 | `/tmp` quota hit by the reference install; moved references to `~/.cache/px04-refs`. No project data affected. |
| 12:40 | **Astra baseline: 76/100**, no P0. P1: impossible instruction when nothing is writable; no way to record a manual judgement; XMP preservation blind spots (language swap, title-subtree attributes, Unicode prefix). PX03 focus fixes independently PASS. XMP retest-3 items implemented and tested; residual parser risk. |
| 13:00 | **Astra visual selection: C** (9/9/9/9/7), then B (7/9/7/10/9), then A (5/7/5/6/6). C merged as the only direction; A/B code removed. Commit `5f9a377` (studies), `0c01904` (implementation). |
| 13:45 | Journey 64/64; unit 79/79 and root 8/8; typecheck clean. |
| 14:05 | **Astra implementation review: REJECT, 84/100.** Visual 18, clarity 17, workflow 16, a11y 12, correctness 14, responsive 7. P1: 320 px touch layout widened to 376 px (toolbar zoom buttons, unclipped backdrop). P2: focus to `<main>` with both panels hidden on "Zurückgestellte ansehen"; build note still asked for approval without proposals; U did not remove a note; journey assertions too weak (first paint, page two, result group). Original hash preserved, approved operations matched, 8 preservation checks passed, no external requests. |
| 14:20 | Repairs: zoom hidden ≤400 px and backdrop clipped (320 touch = 320 px, journey check); deferred way back re-opens the inspector; honest build note; U removes a note; page with no places says so and names the selected place; journey waits for the drawn page, checks page-two selection and the confirmed-fixes group by heading. Journey **67/67**. |
