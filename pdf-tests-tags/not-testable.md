# Conditions Not Testable Honestly in a Static PDF

## 03-001 — One or more Actions lead to flickering (UA1:7.1-5, Page, Human)

### Why it cannot be proven in a static file
In ISO 32000-1, non-JavaScript PDF Actions (`/S /Hide`, `/S /SetOCGState`, `/S /GoTo`, `/S /Trans`, `/S /Named`, `/S /Launch`) have no timer, clock, or loop construct. A single action fires once per user trigger, and even chained `/Next` actions execute synchronously in one pass without a defined frame interval.

Whether executing a non-JavaScript action (or a sequence of page transitions or layer toggles) causes visible flickering above the photosensitive hazard threshold (greater than 3 flashes per second, or within the 2–55 Hz band referenced by ISO 14289-1 clause 7.1) depends on the specific PDF viewer's rendering engine, GPU/compositor refresh, and user interaction speed — not on any property provable from the static PDF file alone. JavaScript timer-driven flickering is separately covered by `03-003`, and embedded multimedia frame-rate flickering is separately covered by `03-002`.

### What evidence would be needed
To test `03-001` honestly requires:
1. A named conforming PDF viewer and version (e.g., Adobe Acrobat Reader on a specified OS and display refresh rate).
2. A screen recording captured at >=60 fps while triggering the page or annotation action(s).
3. Frame-by-frame luminance analysis (e.g., PEAT or WCAG 2.3.1 general-flash / red-flash threshold measurement) confirming >3 flashes per second across the affected screen area.

## Boundary note on 03-002, 05-001, 05-002, 05-003, and 29-001
Unlike `03-001`, these conditions *are* included in the test suite because the static file contains inspectable, provable evidence:
- **`03-002`**: The embedded `GIF89a` streams in the `Screen` annotations carry explicit frame delays (`10 cs` = 5 Hz black/white strobe; `12 cs` = 4.17 Hz saturated red/white flash) and color tables, though actual playback still depends on viewer media support (flagged `ambiguous: true` in `key.json`).
- **`03-003`, `05-003`, `29-001`**: The embedded JavaScript source strings explicitly contain `app.setInterval(..., 100/120)`, lone `app.beep(0)` calls, and `Date.now()` / `app.setTimeOut` keystroke timing checks.
- **`05-001`, `05-002`**: The presence or absence of a text transcript alongside the embedded `audio/wav` or `/Sound` annotation is directly inspectable in the document content and structure tree, though confirming that a transcript faithfully matches real spoken speech requires human listening.
