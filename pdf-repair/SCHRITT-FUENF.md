# Schritt fünf: Fehlerarten statt bekannte Dateien reparieren

<!-- breite-start -->
## Breitenprüfung: gepaarter Bestand (14:19 UTC)

Pro Art und Dokument wurde in diesem Lauf höchstens eine Pflanzung gewählt. Verglichen werden identische Fundstellen in beidseits vollständig geprüften Dokumenten; die später korrigierten Listenpflanzungen sind nur mit ihrem passenden Gegenstück enthalten. Der Ausgangsstand umfasst 25 Dokumente mit 527 Fällen, der Nachher-Stand 27 Dokumente mit 572 Fällen. Die gepaarte Tabelle enthält 25 von 44 Dokumenten (je Satz: 18 / 6 / 1) und 29 Arten. 0 Ausgangsfälle in diesen Dokumenten haben kein identisches Gegenstück. Getrennt erfasste Pflanzfehler: 0 vorher, 0 nachher.

Die drei Zahlen je Zelle bedeuten repariert / verweigert / falsch. Verweigerungen lassen die Datei unverändert. Die Tests schreiben die vollständigen Einzelfallgründe für beide Stände zusätzlich als JSON und Markdown.

| Art | Bedingung | Gepflanzt | Vorher | Nachher | Verweigerung vorher | Verweigerung nachher |
|---|---|---:|---:|---:|---|---|
| Zelle | 09-004 | 25 | 6 / 19 / 0 | 25 / 0 / 0 | 19 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. | Kein Fall |
| Tabellenzeile | 09-004 | 25 | 0 / 25 / 0 | 24 / 1 / 0 | 25 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. | 1 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. |
| Listenpunkt | 09-005 | 23 | 23 / 0 / 0 | 23 / 0 / 0 | Kein Fall | Kein Fall |
| Verzeichniseintrag | 09-006 | 19 | 1 / 18 / 0 | 19 / 0 / 0 | 18 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. | Kein Fall |
| Zeilenkopf | 15-001 | 22 | 0 / 22 / 0 | 22 / 0 / 0 | 21 × Diese Tabelle hat verbundene Zellen, besondere Zuordnungen oder keine einfache Form. Hier wird nichts geändert. <br> 1 × Die Zelle hat bereits eine Zuordnung oder mehrere Tabellenangaben. Diese bleiben unverändert. | Kein Fall |
| Spaltenkopf | 15-002 | 25 | 0 / 25 / 0 | 25 / 0 / 0 | 19 × Diese Tabelle hat verbundene Zellen, besondere Zuordnungen oder keine einfache Form. Hier wird nichts geändert. <br> 6 × Die Zelle hat bereits eine Zuordnung oder mehrere Tabellenangaben. Diese bleiben unverändert. | Kein Fall |
| Kopfbezug | 15-005 | 3 | 2 / 1 / 0 | 3 / 0 / 0 | 1 × Prüfen Sie im Ausgangsprogramm das Zellraster, die Kopfbereiche und die Kennungen. Diese Zuordnung ist nicht eindeutig. | Kein Fall |
| Link | 28-011 | 25 | 19 / 6 / 0 | 19 / 6 / 0 | 6 × Die passende Kennzeichnung und der Bildbereich sind nicht eindeutig. Kennzeichnen Sie den Linktext im Ausgangsprogramm getrennt vom umgebenden Text und exportieren Sie neu. | 6 × Die passende Kennzeichnung und der Bildbereich sind nicht eindeutig. Kennzeichnen Sie den Linktext im Ausgangsprogramm getrennt vom umgebenden Text und exportieren Sie neu. |
| Feld | 28-010 | 9 | 9 / 0 / 0 | 9 / 0 / 0 | Kein Fall | Kein Fall |
| Spaltenfolge | 09-001 | 10 | 10 / 0 / 0 | 10 / 0 / 0 | Kein Fall | Kein Fall |
| Ebene | 14-003 | 4 | 0 / 4 / 0 | 4 / 0 / 0 | 4 × Hier steht kein einfacher Absatz oder keine Überschrift mit einem Ebenensprung. Tabellenzellen, Dekoration und gemischte Inhalte bleiben unverändert. | Kein Fall |
| Rolle | 02-002 | 21 | 0 / 21 / 0 | 21 / 0 / 0 | 21 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. | Kein Fall |
| Legende | 13-003 | 4 | 2 / 2 / 0 | 4 / 0 / 0 | 2 × Zu diesem Absatz gibt es keine einzelne, direkt benachbarte Abbildung oder Tabelle mit passender Legende. | Kein Fall |
| BildImTitel | 09-002 | 4 | 0 / 4 / 0 | 4 / 0 / 0 | 4 × Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren. | Kein Fall |
| ListeAlsAbsatz | 09-005 | 23 | 0 / 23 / 0 | 23 / 0 / 0 | 23 × Listenkennzeichen und Text sind nicht eindeutig getrennt, oder die Stelle gehört keiner klaren Liste an. Die Seite bleibt unverändert. | Kein Fall |
| ZeichenImListentext | 01-006 | 23 | 0 / 23 / 0 | 23 / 0 / 0 | 23 × Prüfen Sie die Stelle im Ausgangsprogramm und exportieren Sie danach eine neue PDF mit Lesestruktur. | Kein Fall |
| Ungemarkiert | 01-005 | 25 | 6 / 19 / 0 | 7 / 18 / 0 | 19 × Das Original liefert keine sichere Eingabe für diesen Vorschlag. | 18 × Für diesen Text ist kein einzelner Platz zwischen sichtbaren Nachbarn nachgewiesen. |
| SchmuckImAbsatz | 01-003 | 21 | 21 / 0 / 0 | 21 / 0 / 0 | Kein Fall | Kein Fall |
| DoppelteKennung | 19-004 | 9 | 2 / 7 / 0 | 9 / 0 / 0 | 7 × Seite und Kennzeichnung lassen sich nicht eindeutig zuordnen oder die Stelle wird mehrfach verwendet. | Kein Fall |
| Dateititel | 06-004 | 25 | 25 / 0 / 0 | 25 / 0 / 0 | Kein Fall | Kein Fall |
| Herausgeber | 06-002 | 25 | 0 / 25 / 0 | 0 / 25 / 0 | 25 × Nur die herausgebende Stelle darf nach eigener Prüfung eine PDF/UA-Erklärung abgeben. | 25 × Nur die herausgebende Stelle darf nach eigener Prüfung eine PDF/UA-Erklärung abgeben. |
| Bildbeschreibung | 13-004 | 22 | 22 / 0 / 0 | 22 / 0 / 0 | Kein Fall | Kein Fall |
| Überschrift | 14-001 | 6 | 6 / 0 / 0 | 6 / 0 / 0 | Kein Fall | Kein Fall |
| Dokumentsprache | 11-006 | 25 | 25 / 0 / 0 | 25 / 0 / 0 | Kein Fall | Kein Fall |
| Textsprache | 11-001 | 8 | 0 / 8 / 0 | 0 / 8 / 0 | 8 × Für die Stelle ist bereits eine Sprache angegeben. | 8 × Für die Stelle ist bereits eine Sprache angegeben. |
| Notizkennung | 19-003 | 21 | 3 / 18 / 0 | 3 / 18 / 0 | 18 × Seite und Kennzeichnung lassen sich nicht eindeutig zuordnen oder die Stelle wird mehrfach verwendet. Prüfen Sie im Ausgangsprogramm die Zuordnung zwischen Verweis und Anmerkung und exportieren Sie neu. | 18 × Seite und Kennzeichnung lassen sich nicht eindeutig zuordnen oder die Stelle wird mehrfach verwendet. Prüfen Sie im Ausgangsprogramm die Zuordnung zwischen Verweis und Anmerkung und exportieren Sie neu. |
| Tastaturfolge | 28-008 | 25 | 25 / 0 / 0 | 25 / 0 / 0 | Kein Fall | Kein Fall |
| Kopfrichtung | 15-003 | 25 | 24 / 1 / 0 | 24 / 1 / 0 | 1 × Diese Tabelle hat verbundene Zellen, besondere Zuordnungen oder keine einfache Form. Hier wird nichts geändert. | 1 × Diese Tabelle hat verbundene Zellen, besondere Zuordnungen oder keine einfache Form. Hier wird nichts geändert. |
| Linkbeschreibung | 28-012 | 25 | 25 / 0 / 0 | 25 / 0 / 0 | Kein Fall | Kein Fall |
| **Summe** | | **527** | **256 / 271 / 0** | **450 / 77 / 0** | | |

| Gruppe | Nachher repariert | Quote |
|---|---:|---:|
| Platz ausserhalb der Gruppe | 91 von 92 | 98.9 % |
| Tabellenköpfe | 50 von 50 | 100.0 % |
| Links und Felder | 28 von 34 | 82.4 % |
| Lesereihenfolge | 10 von 10 | 100.0 % |
| Überschriften, Rollen und Legenden | 29 von 29 | 100.0 % |
| Verschachtelte Bilder und Listenzeichen | 50 von 50 | 100.0 % |

In der getrennten Prüfung wurden die Fundstellen in allen 44 korrekten PDF-Dateien untersucht. Alle **44 Kontrollen** sind ausgewertet; **0** hatten einen Vorschlag, eine Ausgabe oder eine Änderung. Die Nachprüfung kontrolliert die Originaldatei zusätzlich per Hash und versucht die Anwendung mit einer leeren Freigabeliste. Die Paarprüfungen der übrigen Dokumente waren bei diesem Messstand nicht vollständig abgeschlossen.
<!-- breite-end -->

## Prüfstand

Ausgangsstand: `6800e302084e9ea64a356df9d8c699639bcb1bc9`. Der erste Stand ändert keine Reparaturregel. Er untersucht die Struktur der korrekten PDFs, pflanzt je Variante eine einzelne Abweichung und übergibt dem normalen Reparaturplan nur die Stelle, nicht den ursprünglichen Objektgraphen. Die ursprüngliche Fassung liefert die ausdrückliche Auswahl und dient als unabhängige Vergleichsdatei.

- **Fundstellen:** Fundstellen werden pro Dokument aus Tags, Beziehungen, Seitenmarkierungen und passenden Objekten gelesen. Die Auswahl bevorzugt andere Bauarten, dann andere Seiten und Positionen. Pro Art und Dokument sind höchstens drei Pflanzungen erlaubt.
- **Nachweis:** Ohne identische Pixel der Pflanzung zählt der Fall nicht. Nach einer Freigabe müssen Lesestruktur, Text, Attribute, Reihenfolge und Objektverweise dem korrekten Zwilling entsprechen. Der normale Reparaturweg prüft ebenfalls die Seitenbilder. veraPDF prüft die Ausgangsdatei, die Pflanzung und jede erstellte Reparatur.
- **Kontrolle:** Aus dem vollständigen lokalen Prüfbericht einer korrekten Datei darf kein editierbarer Vorschlag entstehen. Ohne Freigabe darf keine Datei geschrieben werden.
- **Werkzeuge:** OpenJDK 21.0.9 ([Microsoft Build of OpenJDK](https://aka.ms/download-jdk/microsoft-jdk-21.0.9-linux-x64.tar.gz)), [veraPDF Greenfield 1.28.2](https://software.verapdf.org/rel/1.28/verapdf-greenfield-1.28.2-installer.zip), Node 20.20.2 und [Node 24.24.0](https://nodejs.org/dist/latest-v24.x/), qpdf und Poppler. Es wird keine Übereinstimmung mit PDF/UA behauptet.
- **Schlüssel:** Die Generatoren liefen auf einer Wegwerfkopie. Der erste Schlüssel enthält keine PDF-Hashes. Der zweite stimmt mit dem erzeugten Schlüssel überein. Im dritten stimmen die Dateinamen, Stellen, Fehler und Sollantworten überein; alle 24 PDF-Hashes unterscheiden sich vom eingecheckten Schlüssel. Die Prüfung verwendet dessen Einträge und überprüft die tatsächlich erzeugten Dateien anhand des zusätzlich erzeugten Schlüssels.

Die Bedingungen folgen den Schlüsseln: ausgelagerte Zellen und Zeilen zählen unter 09-004, Listenpunkte unter 09-005 und Inhaltsverzeichniseinträge unter 09-006. Im verschachtelten Bildfall des dritten Satzes liegt gemäss PDF auch die Legende innerhalb der Überschrift; der Vergleich bezieht deshalb beide Elemente ein.

## Ausführen

```sh
node pdf-repair/wide-test.mjs \
  --long ERZEUGT_LONG --key pdf-tests-long/key.json \
  --long ERZEUGT_LONG2 --key pdf-tests-long2/key.json \
  --long ERZEUGT_LONG4 --key pdf-tests-long4/key.json \
  --out AUSGABE --jobs 2
```

`--only` begrenzt die Arten, `--documents` wählt Dokumentkennungen, `--limit` begrenzt die Zahl der Dokumente und `--cap` die Auswahl pro Art und Dokument (1 bis 3; Vorgabe 3). Die Ausgabe enthält eine Markdown-Tabelle und JSON mit allen Fällen und Gründen. Eine neue Tabelle wird nach jedem vollständig geprüften Dokument geschrieben. Unterbrochene Dokumente zählen nicht.

## Vorher

Die Baseline verwendet die unveränderten Reparaturregeln. Eine Pflanzung, die nicht erstellt oder nicht bildgleich nachgewiesen wurde, zählt weder als repariert noch als verweigert. Eine geschriebene Reparatur, die nicht zum Zwilling passt, zählt als falsch, auch wenn sie in einer Teilprüfung besteht.

Erster Teillauf auf einem Dokument des dritten Satzes. Eine korrekte Kontrolle ohne Vorschlag oder Ausgabe; keine gescheiterte Pflanzung. Die übrigen Arten und Dokumente sind hier noch nicht vertreten.

| Art | Bedingung | Gepflanzt | Repariert | Verweigert mit Grund | Falsch |
|---|---|---:|---:|---|---:|
| Zelle | 09-004 | 3 | 1 | 2: Platz nicht eindeutig | 0 |
| Link | 28-011 | 2 | 2 | 0 | 0 |
| Feld | 28-010 | 3 | 3 | 0 | 0 |
| Liste als Absatz | 09-005 | 3 | 0 | 3: Trennung oder Liste nicht nachgewiesen | 0 |
| Schmuck im Absatz | 01-003 | 2 | 0 | 1: Verschachtelung nicht eindeutig | 1 |
| Dateititel | 06-004 | 1 | 0 | 0 | 1 |
| **Summe** | | **14** | **6** | **6** | **2** |

Beide Abweichungen wurden bis zum ersten Unterschied im Objektgraphen verfolgt: Die indirekte Rollenzuordnung hatte nach qpdf eine andere Objektnummer. Die Zuordnung wird nun als referenzierter Objektgraph und nicht als Nummer verglichen. Im XMP-Titel werden ausserdem ausschliesslich unterschiedliche XML-Schreibweisen desselben Titeltexts als gleich behandelt. Die erste Tabelle bleibt als historisches Teilergebnis stehen.

Ein breiterer Lauf des ersten Prüfstands umfasste 29 Dokumente und 605 bildgleiche Pflanzungen in 29 Arten: 295 repariert, 290 verweigert, 20 falsch. Die 20 Ausgaben betrafen verlorene Absatzmarkierungen: Der damalige Prüfstand liess anstelle der nicht angebotenen ursprünglichen eigenen Kennzeichnung den Standardabsatz bestätigen. Dieser Ersatz entspricht dem Original nicht. Der neue Prüfstand verweigert die simulierte Freigabe, wenn die genaue Originalauswahl fehlt. Die beiden Läufe mit dem neuen Prüfstand werden getrennt ausgewiesen.

Der lange Prüflauf des Ausgangsstands reproduzierte für Satz 3 **44 von 72**, 28 Verweigerungen, 0 falsch und 12 unveränderte Kontrollen ohne Vorschlag.

Der erste vollständige Lauf mit den acht Reparaturgruppen für Satz 3 ergab **67 von 72**, 5 Verweigerungen, 0 falsch und 12 unveränderte Kontrollen ohne Vorschlag. Die fünf Verweigerungen betrafen ein Listenzeichen im Listentext, einen Listenabsatz, eine Abbildung mit Legende innerhalb einer Überschrift, die PDF/UA-Erklärung und einen nicht eindeutig belegten Farbbefund. Die ersten drei wurden in vollständigen Nachläufen der jeweils betroffenen Dokumente behoben. Mit diesen Nachläufen ergibt sich zusammen **70 von 72**, ohne falsche Ausgabe; das ist kein neuer vollständiger Lauf auf demselben Stand.

Die bestehenden Prüfprogramme für Seitennachweis, 24 defensive Gegenproben, Seitenintegration, Ersatztext, Einträge, Schriften, Tags, Anmerkungen und Raster beendeten ihren Lauf unter Node 24 erfolgreich. Der Stresstest bestand 14 von 14 Fällen. Der Sammellauf lief auf dem Stand vor den letzten gezielten Ergänzungen; diese wurden separat geprüft.

## Langsätze

| Satz | Vollständiger Lauf: repariert | Verweigert | Falsch | Kontrollen ohne Vorschlag oder Änderung | Mit getrennten Nachläufen |
|---|---:|---:|---:|---:|---|
| `pdf-tests-long/` | 77 von 82 | 5 | 0 | 18 von 18 | Keine Ersatzmessung |
| `pdf-tests-long2/` | 80 von 84 | 3 | 1 | 14 von 14 | 81 von 84, 3 Verweigerungen, 0 falsch |
| `pdf-tests-long4/` | 67 von 72 | 5 | 0 | 12 von 12 | 70 von 72, 2 Verweigerungen, 0 falsch |

Der zweite Satz zählte eine Ausgabe als falsch, weil veraPDF beim Formularfeld 28-010 nicht vollständig ausgeführt werden konnte. Der vollständige Einzel-Nachlauf des betroffenen Dokuments unter Node 24 bestand alle sechs Reparaturen einschliesslich dieser Feldreparatur und aller Nachweise. Ein weiterer Dokument-Nachlauf auf dem Schlussstand bestätigte sechs von sechs bereits bestandenen Fällen. Die Spalte mit Nachläufen ersetzt das Dokumentergebnis nur in der zusammengeführten Auswertung; sie löscht den früheren Befund nicht.

Im ersten Satz blieben zwei PDF/UA-Erklärungen, zwei nicht belegbare Farbinformationen und ein nicht eindeutig zuordenbarer unmarkierter Bereich unverändert. Im zweiten Satz blieben zwei PDF/UA-Erklärungen und eine Farbinformation verweigert; im dritten Satz sind es eine PDF/UA-Erklärung und eine Farbinformation. Die letzten Gegenproben zu Links, Feldern, Seitenmarkierungen und zum Inhaltsvergleich bestanden nach den gezielten Ergänzungen erneut.

## Nachher

### Platz ausserhalb der Zeile oder Gruppe

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Zelle | 6 | 1 | 6 | 0 | 0 |
| Tabellenzeile | 6 | 0 | 4 | 2 | 0 |
| Listenpunkt | 6 | 6 | 6 | 0 | 0 |
| **Summe** | **18** | **7** | **16** | **2** | **0** |

Der gepaarte Zwischenstand umfasst drei Dokumente des dritten Satzes. Die drei Kontrollen blieben ohne Vorschlag, Ausgabe oder Änderung. Die bestehenden Gegenproben für Listeneinträge, Inhaltsverzeichnisse und Tabellen prüfen auch Fälle, bei denen ähnlich aussehende Nachbarn gerade keine zulässige Position ergeben.

Die frühere Zuordnung setzte eine einfache Zeile oder eine Randposition bei der Nachbargruppe voraus. Jetzt schliesst der Seitenort unpassende Zeilen aus; das wieder aufgebaute Raster muss auch mit verbundenen Zellen vollständig sein. Bei Listen und Inhaltsverzeichnissen müssen Nummerierung oder Zeichen, Einzüge und die sichtbare Position zusammenpassen. Fehlt bei einer Tabellenzeile der Nachweis für eine bestimmte Nachbargruppe oder Spaltenlage, bleibt die Datei unverändert.

An der Grenze zwischen Kopf- und Datenbereich können zwei Plätze zum Raster passen. Eine weitere Prüfung trennt sie nur dann, wenn die Zellrollen und Kopfrichtungen im betreffenden Bereich einheitlich sind und genau eine der beiden Gruppen belegen.

### Tabellenköpfe bei verbundenen Zellen

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Zeilenkopf | 2 | 0 | 2 | 0 | 0 |
| Spaltenkopf | 2 | 0 | 2 | 0 | 0 |
| Kopfbezug | 2 | 0 | 2 | 0 | 0 |
| **Summe** | **6** | **0** | **6** | **0** | **0** |

Dies ist der gepaarte Bestätigungslauf auf einem Dokument des dritten Satzes; die korrekte Kontrolle blieb ohne Vorschlag, Ausgabe oder Änderung. Der frühere Pfad setzte eine einfache erste Kopfzeile voraus oder verlangte an jeder Kopfzelle eine ausdrückliche Richtung. Jetzt begrenzen `RowSpan` und `ColSpan` den Geltungsbereich. Eine vorhandene Richtung an der falsch getaggten Zelle bleibt bestehen. Fehlt sie, können eindeutige Kopfbezüge anderer Zellen die Richtung nachweisen. Beim fehlenden `Headers`-Eintrag bestimmen vergleichbare intakte Zellen die Auswahl und Reihenfolge der Kennungen. Widersprüchliche Bezüge, geteilte Kennungen und teilweise überlappende Bereiche ohne Nachweis bleiben unverändert.

### Links und Formularfelder

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Link | 5 | 3 | 4 | 1 | 0 |
| Feld | 3 | 1 | 3 | 0 | 0 |
| **Summe** | **8** | **4** | **7** | **1** | **0** |

Gepaarter Lauf auf zwei Dokumenten des dritten Satzes. Beide korrekten Kontrollen blieben ohne Vorschlag, Ausgabe oder Änderung. Unter den reparierten Links liegt einer mitten in einer gemeinsamen Markierung. Die Reparatur trennt dort nur bereits einzeln ausgeführte Textbefehle; sie zerlegt keine Zeichenfolge innerhalb eines einzigen Befehls.

Die frühere Reparatur brauchte fast immer eine eigene Markierung oder einen speziellen Nachbaraufbau. Jetzt werden Linkfläche und sichtbarer Wortlaut gegen die vorhandenen Linkangaben, die Besitzer der Markierungen und andere Linkflächen geprüft. Ein Feld braucht eine eindeutige Beschriftung seitlich oder oberhalb; andere Felder bleiben unberührt. Werte, Ziele und sichtbare Seitenbefehle ändern sich nicht. Fehlt der eindeutige Bezug oder liegt die Grenze mitten in einer einzelnen Textanweisung, wird nicht geschrieben.

Die Linkreparatur erhält ausserdem eigene Objekte des Verzeichnisses der Lesestruktur. Dadurch bleibt nach einem Link eine spätere Seitenmarkierung möglich. Der entsprechende vollständige Dokument-Nachlauf erfüllte sechs von sechs Reparaturen ohne falsche Ausgabe.

### Lesereihenfolge

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Spaltenfolge | 1 | 0 | 1 | 0 | 0 |
| Bildfolge | 1 | 0 | 1 | 0 | 0 |

Gepaarter Lauf mit zwei Dokumenten des dritten Satzes. Der Hinweis zeigte jeweils nur den verschobenen Teil. Zuvor hätten beide Vorschläge mehr als drei Teile zur Wahl gestellt; die simulierte Freigabe wurde deshalb verweigert. Jetzt reichen die direkten sichtbaren Nachbarn, wenn sie klar zwei oder drei Spalten bilden, oder wenn sich die Legenden geometrisch jeweils genau einer Abbildung zuordnen lassen. Die Legende bleibt bei ihrer Abbildung. Die Person ordnet die beschrifteten Teile ausdrücklich an; unklare Gruppen werden nicht verändert. Beide Kontrollen blieben ohne Vorschlag oder Änderung.

Der breitere gepaarte Lauf an fünf Dokumenten ergab 3 von 6 vorher und 6 von 6 nachher, beide Male ohne falsche Ausgabe.

Ein separater Teil des langen Prüflaufs unter Node 24.24.0 ergab 15 von 18 Reparaturen, 0 falsche Ausgaben und keine Vorschläge auf den drei korrekten Kontrollen. Das ist ein Zwischenstand, kein Gesamtergebnis für Satz 3.

### Überschriften, Rollen und Bildlegenden

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Überschriftenebene | 1 | 0 | 1 | 0 | 0 |
| Eigene Rolle | 2 | 0 | 2 | 0 | 0 |
| Bildlegende | 2 | 0 | 1 | 1 | 0 |
| **Summe** | **5** | **0** | **4** | **1** | **0** |

Gepaarter Lauf auf zwei Dokumenten des dritten Satzes. Beide Kontrollen blieben ohne Vorschlag oder Änderung. Eine zu tiefe Überschrift muss keine PDF/UA-Regel verletzen: Gleicher sichtbarer Überschriftenstil und benachbarte Ebenen können den Hinweis stützen. Die Person wählt die Ebene; die neue Folge darf keinen Sprung erzeugen. Eine gemeinsame Rollen-Zuordnung wird nur bei geprüftem Verwendungsbereich und ausdrücklicher Wahl geändert. Bei einem Hinweis auf eine einzelne lokale Stelle bleibt die frühere lokale Reparatur verfügbar. Eine Legende wird nur umgetaggt, wenn ihr sichtbarer Bereich genau zu einer benachbarten Abbildung passt. In einem Fall gab es zwei plausible Abbildungen; die Datei blieb unverändert.

Die Nachprüfung eigener Rollen schliesst auch einen Absatz mit intakten Link- oder Textteil-Kindern und eine klar zugeordnete Legende ein. Solche Kinder, ihre Verweise und ihre Seitenbefehle bleiben dabei unangetastet.

Der gesonderte Rollenlauf fand unter 44 korrekten Ausgangsdokumenten 30 geeignete Pflanzungen bei höchstens einer pro Dokument. Der Lauf und die erneute Prüfung seiner drei anfänglichen Verweigerungen ergaben zusammen 30 von 30 Wiederherstellungen, keine falsche Ausgabe und keine Vorschläge oder Änderungen auf den Kontrollen. Das ist nur das Ergebnis für diese eine Fehlerart.

### Verschachtelte Bilder und Listenzeichen

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Bild in Überschrift | 2 | 0 | 2 | 0 | 0 |
| Listenpunkt als Absatz | 4 | 0 | 4 | 0 | 0 |
| Zeichen im Listentext | 4 | 0 | 4 | 0 | 0 |
| **Summe** | **10** | **0** | **10** | **0** | **0** |

Gepaarter Lauf auf zwei Dokumenten des dritten Satzes, mit zwei unveränderten Kontrollen ohne Vorschlag. Bei Bildern dient eine eindeutig passende Legende oder eine belegte Nachbarposition als Ziel ausserhalb der Überschrift. Bei Listen belegen die übrigen Punkte dasselbe Zeichen oder die fortlaufende Nummerierung. Eine bereits getrennte Zeichenmarkierung erhält ihren eigenen Eintrag. Wo Zeichen und Text im selben markierten Stück stehen, wird nur an einer geprüften Befehls- oder Zeichengrenze getrennt; die Zeichen selbst werden nicht neu gesetzt.

Ein langes Testpaar enthält nicht nur die Abbildung, sondern auch ihre Legende unter derselben Überschrift; der korrekte Zwilling hat beide als Nachbarn ausserhalb der Überschrift. Der Pfad verschiebt beide als Paar, wenn Reihenfolge, Seitengrenzen und benachbarte Strukturelemente genau einen Platz belegen. Listen werden auch ohne vorausgehenden Berichtshinweis vorgeschlagen, aber nur bei der nachweisbar fehlerhaften Kindstruktur, einem passenden Zeichen aus derselben Liste und einer beweisbaren Trennstelle. Ohne Freigabe wird nichts geschrieben.

Der erweiterte Bildlauf auf drei Dokumenten ergab sieben Reparaturen, eine Verweigerung und keine falsche Ausgabe bei acht Pflanzungen. Bei der Listenpflanzung muss der Seitenbezug vom vorherigen Listentext übernommen werden, wenn er sonst beim Zusammenziehen verloren ginge. Die drei separat erneut gepflanzten Fälle ergaben beim Ausgangsstand drei Verweigerungen und mit der Reparatur drei richtige Ausgaben.

### Fehlende Markierung und Schmuck innerhalb eines Absatzes

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Ungemarkierter Text | 6 | 2 | 4 | 2 | 0 |
| Schmuck im Absatz | 6 | 6 | 6 | 0 | 0 |
| **Summe** | **12** | **8** | **10** | **2** | **0** |

Gepaarter Lauf auf drei Dokumenten. Die alte Markierungssuche verlangte eine durchgehend eindeutige Beziehung zwischen sichtbaren Seitenobjekten und Seitenbefehlen und konnte nur einen Standardabsatz einsetzen. Jetzt wird für reinen Text die Folge separat decodierter Textbefehle mit der sichtbaren Folge abgeglichen. Der Seitenort muss einen einzelnen Platz ergeben; bei eigenen definierten Absatzkennzeichnungen braucht es eine ausdrückliche Auswahl. Die Reparatur von Schmuck erkennt ausser der kurzen Markierungsnummer auch den vollständig geprüften MCR-Verweis im Absatz. Formobjekte, nicht decodierbare Texte oder mehrere gleich plausible Lesestellen bleiben ohne Änderung.

### Kennungen, Druckfelder, Titel und Bildtext

| Art | Gepflanzt | Vorher repariert | Nachher repariert | Nachher verweigert | Nachher falsch |
|---|---:|---:|---:|---:|---:|
| Doppelte Kennung | 2 | 0 | 2 | 0 | 0 |
| Druckfeld | 2 | 0 | 2 | 0 | 0 |
| Dateititel | 8 | 8 | 8 | 0 | 0 |
| Bildtext | 2 | 0 | 1 | 1 | 0 |
| Erklärung der herausgebenden Stelle | 4 | 0 | 0 | 4 | 0 |
| **Summe** | **18** | **8** | **13** | **5** | **0** |

Gepaarter Lauf auf vier Dokumenten; keine der Kontrollen hatte einen Vorschlag, eine Ausgabe oder eine Änderung. Beide Fälle mit doppelter Kennung (zweite Anmerkung oder Tabellenkopf mit derselben Kennung) wurden anhand des Originals richtig aufgelöst. Das ID-Verzeichnis muss vollständig zu den vorhandenen Elementen und zum bezeichneten Eintrag passen. Andere gültige Kennungen bleiben bestehen. Mehrdeutige externe Verweise, mehrere Konflikte oder nicht belegbare Namen bleiben unberührt. Ein sichtbarer Schreibbereich erhält Druckfeldangaben nur bei nachweisbar passender Beschriftung und einem intakten Vergleichsfeld derselben Bauart. Die Person gibt die Beschreibung ein. Eine Titelangabe in Form eines Dateinamens wird nur nach Eingabe des echten Titels ersetzt.

Bei Bildtext dürfen typografische Abstände und Schmuckpunkte abweichen. Jedes sichtbare Wort und jede Zahl müssen erhalten bleiben, auch Wiederholungen. Eine andere Reihenfolge braucht eine bereits vorhandene, wortgleiche Abschrift als Beleg. Eine weitere Pflanzung blieb verweigert, weil der Originaltext ohne diesen Beleg nicht zur decodierten Reihenfolge passte. Die PDF/UA-Erklärung bleibt ausschliesslich Sache der herausgebenden Stelle (06-002).
