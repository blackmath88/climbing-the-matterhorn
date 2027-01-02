# Prüfnachweis: Schritt zwei

Grundlage: [Repository, Stand d0f618ba4bb09651a2b30c056b3bef5ec09c8e94](https://github.com/blackmath88/climbing-the-matterhorn/tree/d0f618ba4bb09651a2b30c056b3bef5ec09c8e94). Nur die Kopie von `pdf-repair/` wurde geändert. Die sieben öffentlichen Korpora wurden in einer Wegwerfkopie erzeugt; die privaten langen Dokumente standen nicht zur Verfügung.

Im Gesamtlauf sind 81 Fehlerdateien den neuen Bedingungen zugeordnet: 62 repariert, 19 verweigert, 0 falsch. 250 weitere Fehlerdateien liegen ausserhalb der neuen Bedingungen. 468 passende Kontroll- und Vergleichsdateien blieben unangetastet, fünf verschlüsselte Vergleichsdateien wurden ohne Ausgabe abgelehnt. Zusätzlich wurden 78 im Repository eingecheckte PDFs ohne Freigabe geprüft; auch hier gab es keine Ausgabe. Die Zusatzdateien gehören nicht zur Zwillingsquote.

## Überschriften

Der Lauf in `step2-results.json` nennt alle 804 Korpusdateien. Sieben passende Überschriften-Fehlerdateien wurden repariert, keine falsch. Für 468 korrekte, Kontroll- oder nicht betroffene Dateien gab es mit leerem Bericht keinen Vorschlag und mit leerer Freigabe keine Ausgabe; fünf weitere wurden abgelehnt, weil sie verschlüsselt sind. Die zehn absichtlich falschen Hinweise wurden verweigert, darunter eine Tabellenzelle und ein bereits als Dekoration markierter Inhalt.

Die Testhinweise und die simulierte menschliche Antwort stammen aus dem Vergleich mit dem korrekten Zwilling. Das misst die Reparatur nach einem vorliegenden Hinweis, nicht die Erkennung unbekannter Fehler durch PDF Guide. Nach der Freigabe vergleicht der Test die gesamte gelesene Baumstruktur pro Datei.

Tastaturprobe in Sandbox-Chromium: Beim Öffnen war nichts ausgewählt. Tab erreichte den Sprunglink und das erste Optionsfeld; Leertaste setzte «übernehmen». Tab erreichte die Ebenenwahl; mit der Ziffer 2 änderte sich «Nachher» sofort. Tab und Eingabe lösten den lokalen Download aus; die Seite meldete eine gespeicherte Entscheidung. Kein Webformular. `step2-stress.json` enthält die 14 bestandenen Bestandstests.

## Listen

Drei Dateien lieferten nach Freigabe den Baum des korrekten Zwillings. Bei zwei Dateien stecken Zeichen und Text im selben markierten Stück. Der Plan verweigert dort statt einen blossen Textkörper ohne eigenes Listenzeichen zu erzeugen. Das Seitenbild und die Reihenfolge der Textstücke bleiben bei einer ausgeführten Reparatur gleich.

## Tabellenköpfe

Zwölf Dateien lieferten den Baum des korrekten Zwillings: fünf mit Zeilenköpfen, fünf mit Spaltenköpfen und zwei mit fehlender Richtung. Die Tests decken mehrere Zellen derselben Tabelle, indirekte Tabellenattribute und die Erhaltung eines Layoutattributs ab. Der Plan erlaubt nur einzelne Kopfzellen in einfachen Tabellen, nicht die Umdeutung einer ganzen Tabelle, und überschreibt keine gemeinsam genutzten Attributobjekte.

## Legenden, Anmerkungen und Kennungen

Vierzehn Dateien lieferten den Baum des korrekten Zwillings. Bei zwei weiteren fehlt der noch nicht als Anmerkung gekennzeichneten Stelle auch eine eigene Kennung; dieser kombinierte Umbau wird verweigert. Bei fehlenden und doppelten Kennungen prüft der Test das Verzeichnis und stellt sicher, dass eigene Kennzeichnungen wie `/Footnote` und `/Endnote` erhalten bleiben.

`step2-eight-pages.json` belegt acht zusammen genehmigte Reparaturen in einem neu erzeugten Dokument. Drei Reihenfolgen der Freigaben ergaben denselben Dokumentgraphen und jeweils den Lesebaum des unabhängig erzeugten korrekten Exemplars. Der Nachweis prüfte jeweils alle acht Seiten. `step2-legacy.json` enthält den erneuten Lauf für die sieben bisherigen Bedingungen: 18 Reparaturen, 0 falsche Ergebnisse.

## Sprache

Sechzehn Fehlerdateien sind mit Sprachcodes aus dem jeweiligen Zwilling geprüft. Der Vergleich umfasst die Sprache an den Elementen, die Standardsprache und die XMP-Sprachangabe. Eine bestätigte Passage ändert die Standardsprache nicht. Nur bei einem eindeutig gleichen, einzelnen XMP-Eintrag zur falschen Standardsprache wird dieser ebenfalls korrigiert; sonst bricht dieser Fall ab.

## Beschreibungen

Zwei Abbildungen wurden nach Texteingabe wie ihre Zwillinge repariert. Bei vier PDFs mit Anmerkungen oder Feldern konnte der Leser markierte Inhalte nicht eindeutig zuordnen; der Plan verweigert dort. In beiden Link-Fällen gibt es schon einen Text. Was fehlt, ist die Link-Kennzeichnung, nicht der Text. Der Plan verweigert eine Beschreibungsänderung. `step2-descriptions.json` belegt drei zusätzliche, getrennt erfundene Prüfungen für eine Anmerkung, ein Feld und einen Link mit sauberer Lesestruktur: Bildmarkierung und Freigabe mit menschlichem Text, gleicher Lesebaum wie der Zwilling, unveränderte Seitenobjekte.

## Schmuck und wiederholte Seitenangaben

Alle neun Korpusdateien werden verweigert. Sie erfordern eine Änderung am Seiteninhalt, sonst wäre der Inhalt weder lesbar noch als Schmuck markiert, oder er wäre weiterhin als falsche Art von Schmuck markiert. Die engere erlaubte Änderung ist in `step2-decoration.json` belegt: Die Seite markiert die Stelle bereits als Schmuck, aber im Lesebaum steht noch ein Eintrag. Erst nach Freigabe wird dieser zusätzliche Eintrag entfernt. Der Lesebaum entspricht dann dem Zwilling, und die Seitenobjekte bleiben gleich. Ohne Freigabe entsteht keine Ausgabe.

## Lesereihenfolge

Der Plan zeigt die ursprüngliche nummerierte Folge und daneben die bearbeitbare Folge. Nur direkte Nachbarn auf derselben Seite können verschoben werden. Die Anwendung verweigert eine unveränderte Folge, doppelte oder fremde Einträge und neue Sprünge bei Überschriften. Alle acht Fehlerdateien entsprechen nach der Reparatur ihren Zwillingen.

In Sandbox-Chromium war die Seite beim Öffnen nicht vorausgewählt. Mit Tab und Leertaste wurde «übernehmen» gewählt. «Nach unten» und «Nach oben» verschoben mit Eingabe tatsächlich die Einträge; der Fokus blieb beim verschobenen Eintrag. Die Seite meldete dessen Position. Leertaste verschob nochmals nach unten; Tab und Eingabe speicherten die lokale JSON-Datei. Diese konkrete Datei wurde mit `apply.mjs` verarbeitet: Die Folge 2, 1 ergab den vollständigen Lesebaum des korrekten Tabellenlegenden-Zwillings. Geprüft wurde die Tastaturbedienung im Browser, nicht die tatsächliche Ausgabe eines Screenreaders.

## Übergabe zwischen den Werkzeugen

`step2-guide-interop.json` dokumentiert einen echten, lokal erzeugten PDF-Guide-Bericht zur Tabellen- oder Bildlegende. «Stimmt nicht» blendete den Hinweis aus; «stimmt» führte allein zu keiner Ausgabe. Erst die getrennte Reparaturfreigabe schrieb eine PDF, deren Lesebaum dem Zwilling entspricht.
