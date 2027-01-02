# Not testable in a static file

Entries land here when a failure condition cannot be shown honestly by a file alone:
either the defect would have to actually run or play to be observed, or the "defect"
exists only relative to something outside the file (a server, a human listener, a
real-time clock). Writing a file and pretending it proves such a defect counts as a
failed test, not a passed one — it goes here instead, with the reason and the evidence
that would be needed.

For conditions that are partly testable, the file shows the testable mechanism and the
entry in `key.json` says so (`standIn`, and usually `ambiguous: true`); only the part that
stays untestable is recorded here.

Current register: none closed yet. Wave-1 conditions (28-002, 28-004, 28-016) are fully
deterministic in the file. Open candidates as the waves land:

- 03-001/03-002/03-003 (flicker): the file can carry the mechanism (timed automatic
  alternation), but whether content flashes hard enough to fail is a human/recording
  judgement. Planned treatment: stand-in files below three changes per second, small
  area, flagged in the key; the residual untestability is noted here when the wave lands.
- 28-013 (server-side image map): the file can prove `IsMap true` and the absence of any
  in-file alternative, but cannot prove that no equivalent exists outside the file.
  Planned treatment: files show presence/absence of in-file alternatives; the external
  world stays unprovable.
