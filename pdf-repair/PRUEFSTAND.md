# Prüfstand und Abbruch

Ausgangsstand: [climbing-the-matterhorn, 7c559023220dc70f85f010df41bd48bdc89f372f](https://github.com/blackmath88/climbing-the-matterhorn/tree/7c559023220dc70f85f010df41bd48bdc89f372f).

- **Zwillingsprüfung, Stand 3:** 18 reparierte Dateien, keine Abweichung in den verglichenen Lesestrukturen, keine Verweigerung in den ausgewählten Reparaturfällen. Der Bericht ist als `zwillingspruefung-stand-3.json` enthalten.
- **Grenzfälle:** 14 bestanden, einschliesslich einer Reparatur mit Nachweis auf 200 Seiten. Zwei absichtlich fehlerhafte Ausgaben wurden verworfen. Einzelheiten stehen in `grenzfaelle.json`.
- **Tastatur:** In Chrome als lokale Datei geöffnet. Keine Wahl war vorausgewählt. Tab, Eingabe, Leertaste und Pfeiltasten genügten zur Auswahl. Eine Eingabe ohne Text setzte den Fokus zurück ins benannte Textfeld. Danach entstand der lokale JSON-Download. Geprüft wurde auch der von Chrome gelieferte Zugänglichkeitsbaum, nicht die tatsächliche Ausgabe eines Screenreaders.
- **Alle 804 Dateien, nachgeholt am 2. Januar 2027:** 18 repariert, 318 Fehlerfälle ohne passende Reparatur, 0 falsch. Alle 468 korrekten Dateien blieben ohne Freigabe unverändert, eine erzwungene leere Änderung ergab immer eine bytegleiche Kopie.
- **Unbekannte lange Dokumente:** Auf 18 korrekten schlug das Werkzeug nichts vor. In 18 fehlerhaften mit 82 Fehlern reparierte es 5, keiner davon ging schief. Zuerst waren es 4: Titel mit einer Sprachangabe statt `x-default` erkannte es noch nicht. Das Werkzeug ist also vorsichtig, aber es kann noch wenig.
- **veraPDF** meldete nach den Reparaturen nichts Neues.

## Wichtig für eine Wiederholung

Starten Sie `test.mjs` im unveränderten Checkout nur mit `--corpus=PFAD`, wenn dort die sieben bereits erzeugten Testbestände liegen. Ohne diese Option startet das Skript die Generatoren des Repositorys. Der Generator in `pdf-tests-tags/` schreibt auch bei angegebenem Ausgabeordner seine eigene `key.json` neu. Dieser unerwartete Schreibzugriff ausserhalb von `pdf-repair/` führte zum Abbruch. Die Datei wurde auf den ursprünglichen Stand zurückgesetzt. `plan.mjs`, `apply.mjs` und `stress.mjs` starten diese Generatoren nicht.
