# PDF-Reparatur: Schritt 4A

Arbeitsstand zu `c534191d06598c8df6dd8cf51cc0012d1d79965f`. Die Versuche prüfen die Reparatur einzelner Stellen, nicht die Barrierefreiheit oder die Übereinstimmung mit PDF/UA.

## Fälle

| Dokument | Bedingung, Seite | Ursache laut Datei und Schlüssel | Änderung und Ergebnis |
|---|---|---|---|
| doc04 | 19-001, 2 | Der falsch gekennzeichnete Absatz hat auch keine ID. Ein hochgestellter Verweis auf derselben Seite hat dieselbe Nummer. | Repariert: `Note` mit freier ID. |
| doc11 | 19-001, 2 | Wie doc04: Absatz und fehlende ID, mit passendem Verweis. | Repariert: `Note` mit freier ID. |
| doc04 | 19-002, 3 | Die hochgestellte Zahl steht in einem eigenen `Span`, ohne Klammern. | Repariert: nur den passenden Textteil als `Reference` gekennzeichnet. |
| doc13 | 19-002, 3 | Gleiche Ursache; ein anderer Textteil im Absatz hat keine Verweisfunktion. | Repariert: nur den passenden Textteil als `Reference` gekennzeichnet. |
| doc04 | 19-003, 4 | Der `Note` fehlt die ID. Andere IDs sind separat doppelt vergeben; es gibt keinen `IDTree`. | Repariert: neue freie ID. Die alten IDs und Verweise bleiben unverändert. |
| doc05 | 28-011, 8 | Der Linktext mitten im Absatz hat eine eigene Seitenmarkierung. Der Anmerkungsschlüssel zeigt auf den Absatz; die OBJR fehlt. | Repariert: die passende Markierung und die OBJR in `Link` zusammengefasst. Beide Einträge im Elternverzeichnis angepasst. |
| doc14 | 28-011, 10 | Anders als ein einzelner mehrzeiliger Link: Die Datei hat zwei Link-Anmerkungen mit je eigener Fläche und Kennung, aber beide zeigen auf denselben Absatz. Der Schlüssel nennt nur die erste. | Repariert: beide getrennt gekennzeichnet, wie im Zwilling. |
| doc08, doc13 | 28-010, 5 und 6 | Die Felder besitzen je eine OBJR, aber die Kennzeichnung ist `P`. | In beiden Fällen repariert, wie im Zwilling, über den vorhandenen Weg. Neu: Bei gemischtem Absatz mit nachweisbarer Beschriftung wandert nur die OBJR in ein eigenes `Form`. |
| doc08 | 28-001, 5 | Das Feld steht am Ende seines Elternteils statt nach seiner sichtbaren Beschriftung. Die Feldbeschreibung und die sichtbare Beschriftung sind verschieden formuliert. | Repariert wie im Zwilling. Die Leseposition muss ausdrücklich gewählt werden. Seitenposition, Feldwert und Objektverweis bleiben gleich. |
| doc03 | 09-005, 5 | Listenzeichen und Textteil stehen getrennt und direkt unter der Liste, ohne gemeinsamen Listenpunkt. | Repariert wie im Zwilling: ein `LI` umfasst die beiden bestehenden Kennzeichnungen. Kein Eingriff in die Markierungen. |
| doc14 | 09-005, 7 | Gleicher Aufbau mit anderer Liste und anderem Inhalt. | Repariert wie im Zwilling. |
| doc06 | 09-006, 1 | Der Eintrag ist ein Absatz mit Titel und separater Seitenzahl, wie die benachbarten Einträge. | Repariert wie im Zwilling: direkt als `TOCI` gekennzeichnet, ohne zusätzlichen Absatz. |
| doc07 | 02-001, 1 | Die unbenutzte Rollenzuordnung endet bei einem unbekannten Typ. Die ursprüngliche Prüfstrecke meldete den Eintrag nicht. | Repariert wie im Zwilling: der Plan findet die unbenutzte Zuordnung aus der Datei und bietet an, nur diese zu entfernen. |
| doc05 | 06-003, 1 | Mehrere RDF-Beschreibungen; nur eine enthält die Dublin-Core-Dokumentangaben. Dort fehlt der Titel. | Repariert wie im Zwilling: der bestehende Dokumenttitel wurde übernommen. Ohne brauchbare Vorgabe muss der Titel eingegeben werden. |
| doc02, doc13 | 06-002, 1 | Die PDF/UA-Angabe fehlt. | Bleibt ausserhalb der Reparatur. Nur die herausgebende Stelle darf sie setzen. |

Der Auftrag nennt eine Schwelle von 9 aus 12. Die Liste enthält 13 einzeln benannte Reparaturfälle vor 06-002. Ergebnis dieser Fälle: 13 repariert, 0 falsch. Die beiden zusätzlich im Schlüssel gefundenen Fälle zu 28-010 sind separat aufgeführt. 06-002 zählt nicht als Reparatur.

## Nachweis und Grenzen

- **Seiten und Originale:** Jeder genehmigte Einzelfall durchläuft qpdf, den Vergleich der erwarteten Objektänderungen, den Vergleich der Seiten und veraPDF. Bei den neuen Wegen bleiben die Seitenströme unverändert; die Bilder wurden vor und nach der Reparatur pixelgenau bei 144 dpi verglichen. Ohne Freigabe wurde keine Ausgabedatei geschrieben.
- **Unabhängige Geometrie:** Zwei Kopien aus dem langen Korpus wurden umbenannt und auf der betroffenen Seite versetzt: der hochgestellte Verweis aus doc04 um (13, −7) PDF-Punkte, der Linktext und die Linkfläche aus doc05 um (−8, 17) PDF-Punkte. Beide Reparaturen funktionierten auch in diesen Kopien. Die kleinen eigenen Prüfdateien verwenden andere Texte und Anordnungen.
- **Enge Auslegung:** Ein Link wird nur neu gruppiert, wenn die Fläche ganze, eindeutig zugeordnete Textmarkierungen umfasst. Eine falsche Leseposition wird nur nach der ausdrücklichen Wahl des gezeigten Platzes geändert. Die benachbarten Fälle mit `TR`, `LI`, `TOCI` und `THead` betreffen nur die Verschachtelung bekannter Elemente, keine Deutung oder Neuberechnung einer Tabelle.
- **Gemeinsame Freigabe:** Eine veraPDF-Sammelmeldung zu doppelt vergebenen Notizkennungen bezeichnet keine einzelne Anmerkung. Der Plan nutzt für die Freigabe nur den konkreten Hinweis pro Anmerkung. Das verhindert, dass eine gesammelte Freigabe versehentlich beide Notizen erfasst.
- **Werkzeuge:** Java 21 (Eclipse Temurin), [veraPDF Greenfield 1.28.2](https://software.verapdf.org/rel/1.28), qpdf, Poppler und Node. Keine neuen npm-Abhängigkeiten; keine PDF/UA-Angabe ergänzt.

## Prüfläufe

| Prüfung | Beobachtung |
|---|---|
| `pdf-tests-long` | 75 von 82 repariert, 7 verweigert, 0 falsch. Die 18 korrekten Zwillinge ergaben keinen Reparaturvorschlag und blieben unverändert. |
| Alle Freigaben gemeinsam oder einzeln | Die Lesestruktur stimmt in 18 von 18 langen Dokumenten überein. |
| Eigene kleine Prüfdateien | 45 Varianten in fünf Gruppen auf Node 24.24.0 bestanden, einschliesslich unklarer Stellen, vorhandener korrekter Einträge und ausdrücklich nicht freigegebener Vorschläge. Die Gruppen wurden auch mit Node 20 ausgeführt. |
| Bestehende Seiten- und Angriffstests | Seitenprüfung und Dokumentprüfung bestanden. 24 Angriffsvarianten abgewehrt. Der bekannte Fall mit einem über Stromgrenzen geteilten Seitenbefehl blieb unverändert. Ein zusätzlicher Lauf mit den kurzen Negativkorpora verweigerte auch zwei absichtlich verschlüsselte Dateien. |
| Bestehende Einträge, Schriften, Kennzeichnungen und veraPDF-Anbindung | Alle vier Testprogramme mit Status 0 beendet. |
| Bestehender Stresstest | 14 bestanden, 0 fehlgeschlagen. |
| Korrekte oder nicht betroffene Kontrollen aus zehn Korpora | 610 Dateien: 605 lesbare Kontrollen ohne Reparaturvorschlag und ohne Ausgabe. Fünf verschlüsselte Kontrollen aus `pdf-tests-rest` wurden vor der Planung abgelehnt und nicht geändert. |

Die zehn Kontrollkorpora waren `twins`, `pdf-tests-fonts`, `pdf-tests-fresh`, `pdf-tests-fresh2`, `pdf-tests-long`, `pdf-tests-long2`, `pdf-tests-meaning`, `pdf-tests-objects`, `pdf-tests-rest` und `pdf-tests-tags`. Die Korpora wurden in Wegwerfkopien erzeugt. Die Prüfung umfasst die benannten Reparaturfälle und die hier aufgeführten Kontrollen, nicht den nächsten unveröffentlichten Versuch.
