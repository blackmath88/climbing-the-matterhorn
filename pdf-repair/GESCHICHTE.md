# Wie die PDF-Reparatur entstand

Das Werkzeug ändert die unsichtbare Lesestruktur, nicht das Seitenbild. Ein Hinweis ist keine Freigabe. Die Originaldatei bleibt unverändert. Eine neue Datei entsteht erst, wenn jemand zustimmt und die Änderung geprüft werden kann. Die PDF/UA-Erklärung bleibt Sache der herausgebenden Stelle.

## Was im ersten Anlauf auf unbekannten Dokumenten geschah

Die Fehlerorte und die Wörter, die ein Mensch eingeben würde, waren vorgegeben. Die Zahlen messen die Reparatur, nicht das Finden. Ein späterer Lauf auf denselben Dateien ist keine neue Blindprüfung. Die Befunde zur Erkennung stehen in der [Testabdeckung](../docs/TEST-COVERAGE.md).

| Unbekannter Satz | Repariert wie vorgesehen | Verweigert, keine Ausgabe | Falsch oder beanstandet | Korrekte Dokumente mit Vorschlag |
|---|---:|---:|---:|---:|
| Erster Satz: 18 fehlerhafte und 18 korrekte, 82 Fehler | 5 von 82 | nicht separat ausgewiesen | 0 | 0 von 18 |
| Zweiter Satz: 14 fehlerhafte und 14 korrekte, 84 Fehler | 56 von 84 | 26 | 2 | 0 von 14 |
| Dritter Satz: 12 fehlerhafte und 12 korrekte, 72 Fehler | 44 von 72 | 28 | 0 | 0 von 12 |
| Vierter Satz: 10 fehlerhafte und 10 korrekte, 70 Fehler | 46 von 70 | 21 | 3 | 0 von 10 |

- **Erster Satz:** Eine frühe Zählung ergab 4 statt 5, weil ein Titel mit Sprachangabe statt einer Standardangabe nicht erkannt wurde.
- **Zweiter Satz:** Die zwei beanstandeten Ausgaben beschädigten nach Prüfung weder Bild noch Lesetext; einmal war eine Schmucklinie anders angeordnet, einmal störte ein anderer eingebauter Fehler den Vergleich. Die erste Zählung bleibt trotzdem 56/26/2.
- **Dritter Satz:** Auf Nachfrage gab es schwierigere Fälle, darunter verbundene Tabellenköpfe und unmarkierten Seiteninhalt.
- **Vierter Satz:** Zweimal blieb die Legende neben statt in der Abbildung, einmal verdrängte kurzer Textersatz eine längere Beschreibung. Kein sichtbares Bild änderte sich. Bei Sammelfreigabe waren 5 von 10 gleich wie einzeln, 2 wurden als ganze Auswahl ohne Ausgabe verweigert und 3 wichen ab.
- **Weitere Gegenprobe:** Bei der ersten Reparaturprüfung des schon veröffentlichten zweiten Kurztests ersetzte ein Pfeil einen ganzen Absatz im Lesetext. Ein Test verlangt jetzt, dass vorhandene Wörter im Ersatztext erhalten bleiben. Ein verdoppelter Listenpunkt und eine verschachtelte Notiz wurden ebenfalls korrigiert.

Die drei letzten Blindquoten waren damit rund 67, 61 und 66 Prozent. Auf bekannten Sätzen erreichten spätere Läufe 78 von 82, 81 von 84 und 68 von 72. Aus diesen Wiederholungen lässt sich keine Verbesserung auf neuen Dateien ableiten.

## Was wir ausprobierten

- **Prüfstand und Abbruch:** Der erste Stand reparierte 18 von 804 bekannten Dateien, verweigerte 318 und änderte keine der 468 korrekten Dateien. Eine leere erzwungene Änderung war bytegleich. Die 14 Belastungsfälle bestanden; einer prüfte 200 Seiten und in zwei Fällen wurde eine absichtlich fehlerhafte Ausgabe verworfen. Die Tastaturprobe prüfte Chrome und seinen Zugänglichkeitsbaum, keinen Screenreader.
- **Schritt zwei:** Beim Ausbau für Überschriften, Listen, Tabellenköpfe, Legenden, Notizen, Sprache und Beschreibungen waren es 62 Reparaturen, 19 Verweigerungen und 0 falsche Ergebnisse; 468 Kontrollen blieben unverändert, fünf verschlüsselte Dateien wurden abgelehnt und 250 lagen ausserhalb des Prüfumfangs. Auch 78 eingecheckte PDFs wurden ohne Freigabe nicht geschrieben. Zehn absichtlich falsche Hinweise wurden abgelehnt.
- **Einzelfreigabe und Zusammenspiel:** Acht Freigaben auf acht Seiten ergaben in drei Reihenfolgen denselben Dokumentgraphen und Lesebaum. Drei Beispiele für Beschreibungen einer Anmerkung, eines Felds und eines Links brauchten menschlichen Text; ihre Seitenobjekte blieben gleich. Eine schon auf der Seite als Schmuck markierte Stelle durfte aus dem Lesebaum fallen, eine unklare Stelle nicht. «Stimmt» im PDF Guide allein schrieb keine Datei. Der getrennte ältere Test für sieben Bedingungen bestätigte 18 Reparaturen ohne falsche Ausgabe.
- **Einträge, Kennzeichnungen, Schriften:** Ausgewählte veraPDF-Hinweise lieferten einen genaueren Ort für Beschreibung, Sprache, Notizkennung, Überschrift und Formularfeld. Die Prüfung deckte 11 Eintragsreparaturen, 18 Wege für Kennzeichnungen und 11 Zeichentabellen ab. Deren Zuordnungen entsprachen dem Zwilling. Ein Zeichen wird aus der eingebetteten Schrift gezeichnet; eine Symboltabelle allein beweist seinen Text nicht. Dynamische Formulare, nicht eindeutig belegte Änderungen und Eingriffe in die PDF/UA-Erklärung bleiben draussen.
- **Seitenmarkierungen:** Wir verglichen Seitenbefehle, alle Seitenbilder bei 144 dpi und die Zuordnung zu den Tags. Bei erlaubter Texttrennung mussten Zeichenfolge und Abstände gleich bleiben. Der Prüfstand rekonstruierte 1’265 geprüfte Seitenströme bytegleich, darunter 89 aus 78 eingecheckten PDFs; zwei absichtlich fehlerhafte Verschlüsselungswörterbücher waren nicht lesbar. 24 Gegenproben und 17 gezielte Reparaturen bestanden; die Zwillingsmatrix ergab 71 repariert, 10 verweigert, 0 falsch. Geteilte Ströme und nicht eindeutig zuordenbare Formaufrufe wurden verweigert.
- **Notizen, Verweise und Reihenfolge:** Eigene freie Kennungen, getrennte Linkmarken und zugeordnete Felder halfen; gemeinsame Fundstellen mussten auf einzelne Vorschläge eingegrenzt werden. Im ersten bekannten Langsatz waren 75 von 82 repariert, 7 verweigert und 0 falsch. Bei Sammelfreigabe waren in diesem Lauf 17 von 18 gleich wie einzeln, eine Auswahl wurde verweigert; nach Korrektur des Prüfstands waren 18 von 18 gleich.
- **Raster und Ausschnitte:** Verbundene Tabellenköpfe waren nur mit eindeutiger Zuordnung reparierbar; Spalten wurden als ganze, klar getrennte Bereiche verschoben. 7 von 7 gezielten Änderungen entsprachen dem Zwilling. Der bekannte zweite Langsatz ergab zu diesem Zeitpunkt 68 repariert, 16 verweigert, 0 falsch; 14 korrekte ohne Vorschlag; Sammelfreigabe in 13 von 14 gleich. Unter 610 Kontrollen fand keine der beiden neuen Dateiregeln einen Fehler; fünf konnten nicht geplant werden. Farbe ohne eindeutigen tagbezogenen Text blieb ein Fall für das Ausgangsprogramm.
- **Fehlerarten statt bekannter Dateien:** Für die gepaarte Breitenprüfung wurden in 25 von 44 bereits bekannten Dokumenten dieselben Fundstellen verglichen, verteilt auf 29 Arten. Die beste Abdeckung lag bei Tabellenköpfen (50/50), die schwächste bei Links und Feldern (28/34); ausgelagerte Elemente 91/92, Lesereihenfolge 10/10, Überschriften/Rollen/Legenden 29/29, verschachtelte Bilder und Listenzeichen 50/50. Im bekannten zweiten Langsatz ergab ein Zwischenlauf 80/84, 3 Verweigerungen und 1 falsche Ausgabe; erst die Wiederholung war 81/84, 3, 0. Der erste vollständige Lauf der neuen Gruppen im bekannten dritten Satz ergab 67/72, 5, 0 und 12 Kontrollen ohne Vorschlag. Das war kein neuer Blindtest.

## Was bleibt

Eindeutige, kleine Änderungen lassen sich nachweisen. Falsche Bildzuordnung oder verlorener Lesetext sind aber auch bei gleichem Seitenbild möglich. Ein neuer Versuch braucht neue Dokumente und muss falsche Änderungen neben Verweigerungen ausweisen. Tests: `npm run test:pdf`; der [Werkzeugablauf](README.md) und die [Korpusübersicht](../docs/REPO-MAP.md) erklären die Eingaben.
