# Lange Dokumente: was die Reparatur heute schafft

Stand 2. Januar 2027. 18 erfundene Dokumente mit zusammen 82 eingebauten Fehlern, dazu 18 korrekte Zwillinge. Die Fehler eines Dokuments werden nacheinander behoben. Ort und Eingabe stammen bei Sichtfragen vom korrekten Zwilling, so als hätte ein Mensch richtig geantwortet. Gemessen wird also die Reparatur, nicht das Finden.

- Repariert: **75 von 82**. Verweigert: 7. Falsch: 0.
- Korrekte Zwillinge: 18 von 18 ohne Vorschlag und unverändert.
- Alles auf einmal angekreuzt: bei 17 von 18 Dokumenten dasselbe Ergebnis wie nacheinander. Beim übrigen Dokument wurde die Auswahl mit Begründung abgelehnt.
- Diese Dokumente waren beim Bauen der Reparatur bekannt. Bei 14 **unbekannten** Dokumenten mit 84 Fehlern waren es im ersten Anlauf 56 repariert, 26 verweigert und 2 vom Test beanstandet, beide ohne Schaden. Mehr in [TEST-COVERAGE.md](../docs/TEST-COVERAGE.md).
- Diese 14 Dokumente sind jetzt bekannt, und es sind 81 von 84. Bei 12 neuen, wieder **unbekannten** Dokumenten mit 72 Fehlern waren es im ersten Anlauf 44 repariert, 28 verweigert und 0 falsch. Die zweite Zahl zählt: Das Werkzeug kennt die alten Tests besser als die Aufgabe.
- Mit dem Stand `780e3e2` sind es bei den 18 Dokumenten oben 78 von 82.
- Auch diese 12 sind jetzt bekannt, und es sind 68 von 72. Bei 10 neuen, **unbekannten** Dokumenten mit 70 Fehlern waren es im ersten Anlauf 46 repariert, 21 verweigert und **3 falsch**: zweimal steht eine Bildlegende neben statt in der Abbildung, einmal ersetzt ein kurzer Textersatz die längere Beschreibung. Auf unbekannten Dokumenten bleibt es also bei rund zwei Dritteln.

Nachstellen: `node pdf-repair/long-test.mjs --out ergebnis --set long --jobs 6`

## Was offen bleibt

| Dokument | Bedingung | Seite | Grund |
|---|---|---:|---|
| doc-02 | 04-001 | 2 | Welche Information die Farbe trägt, muss ein Mensch im Ausgangsprogramm ergänzen. |
| doc-04 | 01-005 | 4 | Der unmarkierte Bereich ist kein eigener Abschnitt der Seite. |
| doc-06 | 06-002 | 1 | Nur die herausgebende Stelle darf PDF/UA erklären. Das bleibt so. |
| doc-07 | 04-001 | 4 | Welche Information die Farbe trägt, muss ein Mensch im Ausgangsprogramm ergänzen. |
| doc-11 | 09-005 | 3 | Listenzeichen und Text stecken in einem Stück. |
| doc-15 | 06-002 | 1 | Nur die herausgebende Stelle darf PDF/UA erklären. Das bleibt so. |
| doc-18 | 01-005 | 3 | Der unmarkierte Bereich ist kein eigener Abschnitt der Seite. |

## Alle Fälle

| Dokument | Bedingung | Seite | Ergebnis |
|---|---|---:|---|
| doc-01 | 14-003 | 2 | repariert |
| doc-01 | 15-003 | 3 | repariert |
| doc-01 | 18-001 | 5 | repariert |
| doc-01 | 19-002 | 4 | repariert |
| doc-02 | 04-001 | 2 | verweigert |
| doc-02 | 09-001 | 4 | repariert |
| doc-02 | 11-007 | 4 | repariert |
| doc-02 | 13-004 | 3 | repariert |
| doc-02 | 28-005 | 5 | repariert |
| doc-03 | 01-002 | 2 | repariert |
| doc-03 | 13-003 | 5 | repariert |
| doc-03 | 14-001 | 4 | repariert |
| doc-03 | 16-001 | 3 | repariert |
| doc-03 | 28-012 | 5 | repariert |
| doc-04 | 01-005 | 4 | verweigert |
| doc-04 | 11-007 | 5 | repariert |
| doc-04 | 15-002 | 3 | repariert |
| doc-04 | 19-001 | 2 | repariert |
| doc-04 | 28-011 | 5 | repariert |
| doc-05 | 01-006 | 2 | repariert |
| doc-05 | 07-001 | 1 | repariert |
| doc-05 | 15-001 | 4 | repariert |
| doc-05 | 18-002 | 5 | repariert |
| doc-05 | 31-028 | 1 | repariert |
| doc-06 | 06-002 | 1 | verweigert |
| doc-06 | 28-005 | 4 | repariert |
| doc-06 | 28-008 | 3 | repariert |
| doc-06 | 28-010 | 5 | repariert |
| doc-07 | 01-001 | 1 | repariert |
| doc-07 | 04-001 | 4 | verweigert |
| doc-07 | 13-001 | 5 | repariert |
| doc-07 | 16-003 | 4 | repariert |
| doc-07 | 18-002 | 4 | repariert |
| doc-08 | 06-004 | 1 | repariert |
| doc-08 | 09-001 | 4 | repariert |
| doc-08 | 13-004 | 4 | repariert |
| doc-08 | 15-003 | 10 | repariert |
| doc-08 | 19-003 | 5 | repariert |
| doc-08 | 31-029 | 1 | repariert |
| doc-09 | 02-001 | 4 | repariert |
| doc-09 | 09-004 | 6 | repariert |
| doc-09 | 14-002 | 1 | repariert |
| doc-09 | 19-004 | 3 | repariert |
| doc-10 | 01-003 | 2 | repariert |
| doc-10 | 13-005 | 4 | repariert |
| doc-10 | 14-007 | 5 | repariert |
| doc-10 | 28-002 | 3 | repariert |
| doc-11 | 02-002 | 4 | repariert |
| doc-11 | 07-002 | 1 | repariert |
| doc-11 | 09-005 | 3 | verweigert |
| doc-11 | 13-001 | 2 | repariert |
| doc-11 | 28-004 | 5 | repariert |
| doc-12 | 01-007 | 1 | repariert |
| doc-12 | 06-003 | 1 | repariert |
| doc-12 | 11-001 | 1 | repariert |
| doc-12 | 16-001 | 3 | repariert |
| doc-13 | 02-004 | 1 | repariert |
| doc-13 | 09-006 | 1 | repariert |
| doc-13 | 14-001 | 4 | repariert |
| doc-13 | 28-009 | 6 | repariert |
| doc-14 | 09-002 | 6 | repariert |
| doc-14 | 15-001 | 6 | repariert |
| doc-14 | 19-001 | 2 | repariert |
| doc-14 | 19-003 | 7 | repariert |
| doc-15 | 01-002 | 4 | repariert |
| doc-15 | 06-002 | 1 | verweigert |
| doc-15 | 13-005 | 3 | repariert |
| doc-15 | 15-002 | 2 | repariert |
| doc-16 | 01-001 | 1 | repariert |
| doc-16 | 09-004 | 6 | repariert |
| doc-16 | 13-003 | 3 | repariert |
| doc-16 | 14-003 | 4 | repariert |
| doc-16 | 18-001 | 8 | repariert |
| doc-16 | 31-028 | 1 | repariert |
| doc-17 | 07-001 | 1 | repariert |
| doc-17 | 28-008 | 4 | repariert |
| doc-17 | 28-010 | 5 | repariert |
| doc-17 | 28-012 | 5 | repariert |
| doc-18 | 01-005 | 3 | verweigert |
| doc-18 | 06-004 | 1 | repariert |
| doc-18 | 11-001 | 1 | repariert |
| doc-18 | 16-003 | 4 | repariert |
