# pdf-check · Vom PDF-Fund zur geprüften Kopie

[Discovery](README.md) · [Aktueller Umsetzungsplan](ROADMAP.md) · [Produktvergleich](ASKEM.md) · [UI-Quellen](UI.md) · [Versuchsprotokoll](PILOT.md)

17. Dezember 2026 · Konzept zur Diskussion. Alle Ansichten und Dialogtexte unten sind Entwürfe. Kein Auftrag zur Implementierung. Der bestehende Prototyp und der Forschungszähler bleiben unverändert.

## 1 · Was soll nach fünf Minuten klar sein?

Eine Redaktorin öffnet einen konkreten Befund. Sie versteht, was einer lesenden Person fehlt, entscheidet über einen Vorschlag und kann an der ausgegebenen Datei nachprüfen, was besser wurde. Bei einer ungeeigneten Datei weiss sie, wer als Nächstes handeln muss. Die Projektleitung erfährt, welche wiederkehrende Ursache sich im Quellsystem beheben lässt und wie viel Aufwand dabei entfällt.

**Vorschlag für die erste Erprobung**

 Einen Dokumentvergleich für zwei Einstiege entwerfen. In der eigenständigen Anwendung beginnt er mit einer lokalen Datei. Im Atlas beginnt er mit der ausgewählten Version und den bereits bekannten Fundstellen. Die Redaktion landet in derselben Ansicht. Ein eigener Website-Crawler, ein Analytics-Modul und ein zweites Projektmanagement gehören nicht zur ersten Erprobung.

## 2 · Welche Aussage hält einem Vergleich stand?

Askem beschreibt [QA](https://askem.com/product/quality-assurance/) und [PDF Fixer](https://askem.com/product/pdf-fixer/) öffentlich. Das sind Anbieterangaben. Die Bedienung der angemeldeten Anwendung und die Ausgabequalität wurden nicht unabhängig geprüft. Unsere Spalten trennen vorhandene Bausteine, isolierte Beispiele und offene Nachweise. Die Übersicht bezieht sich bei Askem auf den PDF-Ablauf, nicht auf das gesamte SaaS-Angebot.

| Aufgabe | Askem laut öffentlichen Quellen | Unser Stand | Aussage erst nach folgendem Nachweis |
| --- | --- | --- | --- |
| Dateien finden | Website-Scan, PDF-Prüfung, manuelle Wiederholung | Im Forschungsprojekt existieren Inventar, Versionsbezug, Befunde und Atlas. Die eigenständige Demo enthält eine Vorlage. | Dieselbe Datei über zwei Seiten finden, beide Quellen erhalten, Version einmal prüfen. Wiederholung mit geänderter Datei zeigen. |
| Eigene Datei einlesen | Upload und Stapelverarbeitung | Die [Demo](../README.md) erzeugt Ausgangsdatei und Auswahl selbst. | Eine unbekannte zugelassene PDF öffnen, unverändert sichern und die Fundstelle aus dem tatsächlichen Inhalt ableiten. |
| Titel und Sprache berichtigen | Metadatenkorrektur | Begrenzte Metadatenkorrektur mit separater Nachprüfung im Forschungsprojekt vorhanden. Die Demo ist noch nicht damit verbunden. | Original und ausgegebene Datei unabhängig lesen, Regelvergleich und Erhalt des Inhalts zeigen. |
| Überschriften und Reihenfolge | Struktur und Lesefolge werden bearbeitet | Die Vorlage zeigt H3 zu H2. Zwei publizierte Matterhorn-Prüfungen betreffen andere Überschriftenmuster. | Einen echten fehlplatzierten Titel erkennen, fachlich einordnen und in der Kopie per Überschriftennavigation erreichen. Lesereihenfolge separat prüfen. |
| Bildbeschreibung | Automatische Vorschläge, Ausnahmen bei Fachwissen | Ein editierbarer Entwurf aus bekannten Diagrammdaten und optionaler Modellaufruf für dieses Beispiel. | Eine unbekannte Abbildung verstehen, Werte und Aussage mit der Quelle abgleichen, Text in der Kopie auslesen und mit Screenreader prüfen. |
| Kontrast und Markenschutz | Kontraständerungen sind eine Prüffrage aus der Vorrecherche. Der öffentliche Fixer-Ablauf belegt den genauen Umfang nicht. | Die alte Vorlage berechnet einen Grauton. Im Zielbild entfällt jede Farbänderung. | Bei einem fremden Dokument Zielobjekt, Hintergrund und Nutzung prüfen. Mehrfach verwendete Ressourcen, Logo und übrige Seiten im Bildvergleich kontrollieren. |
| Tabellen, Listen, Formulare, Scans | Automatische Strukturkorrekturen und dokumentierte Ausnahmen | Keine allgemeine Reparatur dieser Klassen im Standalone-Beispiel belegt. | [Fälle einzeln abnehmen](PILOT.md). Bei Unsicherheit die richtige Folgeaufgabe ausgeben. |
| Nachweis und Export | Validierung pro Dokument und Download | PDF- und JSON-Export im Beispiel. Regelvergleich im separaten Forschungsablauf. | Das Protokoll aus einer erneuten Prüfung der exportierten Bytes erzeugen. Neue und ungeprüfte Befunde sichtbar lassen. |
| Menge, Publikation, Betrieb | Grosse Chargen beworben, Veröffentlichung beim Kunden. Anbindung zwischen QA und Fixer offen. | Bestandsanalyse und Einzelreparatur haben unterschiedliche Reichweiten. Durchsatz, KDKP-Betrieb und CMS-Rückmeldung sind offen. | Laufzeit, Ausnahmen, Wiederaufnahme, Kosten und erneute Prüfung der publizierten Version messen. |

**Grenze der Aussage:** Heute lässt sich eine Arbeitsweise demonstrieren. Für eine belastbare Aussage über funktionale Gleichwertigkeit brauchen beide Produkte denselben unbekannten Testbestand und dieselben Abnahmekriterien. Die Mengengrenze eines Anbieters ist kein Qualitätsmass.

## 3 · Wie die Forschung die Oberfläche verbessert

Die [öffentliche Auswertung](../../docs/STATUS.md) dokumentiert bei 395 Dateien 583 Abweichungen in 88 Mustern zwischen zwei Prüfwerkzeugen. Eine Abweichung benennt zunächst einen Untersuchungsfall. Daraus folgt eine konkrete Designentscheidung. Bei widersprüchlichen Ergebnissen steht am Befund «Prüfungen widersprechen sich». Die Detailansicht zeigt beide Aussagen, Prüfumfang und fehlende Entscheidung.

- [14-004](../../reports/14-004.json) und [14-005](../../reports/14-005.json) sind eng begrenzte Prüfbeispiele. Aus ihnen folgt keine automatische Entscheidung, welche Bedeutung eine Überschrift hat. Ein Sprung von H1 zu H3 in der Demo illustriert eine andere Frage.
- Der [Katalog mit 137 Bedingungen](../../data/conditions.json) gehört in die technische Nachweisansicht. Er ist kein Prozentbalken für ein einzelnes Dokument. Die [frühere Stichprobe](../../docs/BASELINE.md) unterscheidet zugeordnete Regeln, beobachtete Ergebnisse und tatsächliche Entscheidungen.
- In der Redaktion zählt zuerst die Aufgabe. «Kann ich über die Überschriften direkt zu den Gebühren springen?» steht vor dem Regelcode. Eine bestandene technische Prüfung und eine gescheiterte Aufgabe dürfen nebeneinander sichtbar bleiben.
- Ein wiederkehrendes Muster erzeugt eine Frage an die Quellenverantwortlichen. Erst nach Prüfung einer zweiten Ausgabe derselben Vorlage wird die Ursache als bestätigt markiert. Eine blosse Ähnlichkeit von Dateinamen oder Erstellungssoftware reicht nicht.

## 4 · Drei Ansichten, eine durchgehende Auswahl

### A · Datei wählen

**Eigenständig:** Titel «Welches PDF möchten Sie prüfen?», Dateiauswahl und sekundär «Beispiel ansehen». Vor der Auswahl muss sichtbar sein, wo verarbeitet wird. «Lokal» ist nur zulässig, wenn auch Dateianalyse, Vorschau und Protokoll tatsächlich lokal bleiben. Für den Erstkontakt keine Schlüsselabfrage.

**Aus dem Atlas:** Bestehende Filter für Werkzeug, Befund und Quelle weiterverwenden. Die Zeile nennt Dokumenttitel, letzte Prüfung, offene Aufgabe und nächste Aktion. Ein Klick öffnet direkt B. Zurück oder Escape stellt Filter, Scrollposition und Fokus wieder her. Eine Fundstelle weist auf einen Link hin. Ob diese Redaktion das Original bearbeiten darf, bleibt separat festzuhalten.

### B · Änderung prüfen

Beispielansicht für einen fiktiven Bericht. Die Tabelle beschreibt die räumliche Anordnung auf einem grossen Bildschirm.

| Befunde · 1 von 3 | Original | Vorschlag |
| --- | --- | --- |
| **Dokumenttitel** · offen | Tab-Titel «bericht_final_v7» | Tab-Titel «Jahresbericht 2026» |
| Überschrift · prüfen | Gleiche Seite, gleicher Ausschnitt | Gleiche Seite, gleicher Ausschnitt |
| Diagramm · Fachfrage | Bisheriger Titel aus den Dateieigenschaften | Vorschlag aus der Titelseite, editierbar |
| Nachweis aufklappen | Was ändert sich beim Lesen? | Beim Wechseln zwischen offenen PDFs lässt sich der Bericht am Titel erkennen. |

**Kopfzeile:** Zurück, Dateiname, geprüfte Version und Verarbeitungsort. Darunter eine kurze Frage, etwa «Welcher Titel soll im PDF-Tab erscheinen?» Der Herkunftshinweis erklärt, ob eine Regel, ein Modell oder eine Person den Vorschlag erzeugt hat.

**Aktionsleiste:** «Übernehmen» als einzige gefüllte Aktion. Daneben «Bearbeiten», «Verwerfen» und «Offen lassen». Jede Änderung bleibt bis zur Ausgabe rückgängig zu machen. Eine nachträgliche Bearbeitung hebt die frühere Zustimmung auf. Verwerfen beendet den Vorschlag und lässt einen weiterhin bestehenden Befund offen. Am Ende lautet die Aktion «Kopie erstellen und prüfen».

**Darstellung je nach Befund**

| Befund | Zeigen | Redaktion entscheidet |
| --- | --- | --- |
| Titel und Sprache | Vorherige und neue Dokumenteigenschaft, Titelanzeige, Ausschnitt der Quelle | Ist der Titel aussagekräftig? Stimmt die Hauptsprache? |
| Überschrift | Ausschnitt und zwei kurze Gliederungen, z. B. H1 → H3 gegenüber H1 → H2 | Ist das wirklich ein Unterkapitel? |
| Lesefolge | Nummerierte Bereiche und fortlaufender Text in Lesereihenfolge | Wo gehört die Randnotiz hin? |
| Bild | Grafik einmal gross, bisherige Beschreibung und editierbarer Vorschlag | Ist die Kernaussage richtig? Ist die Abbildung dekorativ? |
| Textkontrast | Ausschnitt, Messgrundlage und betroffene Textstelle ohne Farbänderung | Handelt es sich um einen Hinweis oder einen Teil des Logos? |
| Formular oder Scan | Konkretes Hindernis und benötigtes Ausgangsmaterial | Wer kann die Quelldatei oder eine fachliche Entscheidung liefern? |

Bei unsichtbaren Änderungen hat die semantische Gegenüberstellung Vorrang. Zwei identische Miniaturseiten allein helfen hier kaum. Eine simulierte Lesereihenfolge trägt die Bezeichnung «Strukturvorschau». Die tatsächliche Bedienung mit assistiver Technik wird am Ergebnis getestet.

### C · Kopie und Restarbeit

Beispieltext nach der erneuten Prüfung einer Kopie

> **Dokumenttitel korrigiert.** Die Grafik braucht noch eine fachliche Beschreibung. Die Lesefolge wurde nicht geprüft.

Ein kompakter Vergleich zeigt behobene, fortbestehende, neue und ungeprüfte Punkte. Bei abweichenden Prüfprofilen erscheint «Nicht vergleichbar». Die Detailansicht enthält Versionen, Zeit, Dateiprüfsummen, Prüfer, Regelbezug und Umfang der Inhaltskontrolle. Ein Vergleich weniger Seiten wird ausdrücklich als Stichprobe bezeichnet.

«Geprüfte Kopie herunterladen» erscheint nur, wenn die betreffende Kopie existiert und die vereinbarten Exportkontrollen bestanden hat. Eine teilweise verbesserte Kopie trägt ihren offenen Arbeitsstand. Eine Freigabe zur Veröffentlichung ist eine eigene Entscheidung. Bei neuer Regression, unklarer Identität, Signatur oder defekter Datei wird kein Austausch angeboten. Die Alternative lautet je nach Fall «Original anfordern», «Quelle anpassen» oder «Fachprüfung zuweisen».

Nach dem Download lautet der Stand «Kopie ausgegeben». Erst wenn eine erneute Prüfung der veröffentlichten Version und der relevanten Aufgabe vorliegt, darf «Veröffentlichung geprüft» erscheinen.

## 5 · Visuelle Sprache und Zugänglichkeit

- **Arbeitsfläche:** helles neutrales Grau, weisses Papier, fast schwarze Schrift. Ein feines Raster trennt die Bereiche. Farbe markiert die ausgewählte Kante, die Fundstelle und die Hauptaktion. Keine flächigen Ampelfarben über dem Dokument, weil sie einen Kontrastvergleich verfälschen.
- **Proportionen als Entwurf:** Ab etwa 1'120 Pixeln eine Befundspalte von rund 240 Pixeln und zwei gleich breite Dokumentflächen. Darunter ein gemeinsam genutzter Ausschnitt mit Umschaltung «Original / Vorschlag». Auf dem Smartphone zuerst Frage und Unterschied, dann Dokumentausschnitt und Entscheidung. Der Wechsel behält Seite, Zoom und Fokus.
- **Typografie:** sachliche Sans-Serif, Fliesstext ab 16 Pixeln. Monospace für technische Werte in den Details. Zustände immer mit Text und Symbol. Kein dekoratives Diagramm vor der ersten Entscheidung.
- **Bedienung:** Die Liste ist per Tastatur erreichbar. Schalter brauchen sichtbare Beschriftungen, einen klaren Fokus und eine programmatisch erkennbare Auswahl. Ein Statusbereich meldet das Ergebnis, ohne den Fokus zu verschieben. Keine Funktion verlangt Ziehen, Hover oder einen Schieberegler.
- **Erprobung:** Ganze Aufgabe bei 320 CSS-Pixeln, starker Vergrösserung, ausschliesslich per Tastatur und mit Screenreader durchspielen. Die Entscheidung muss auch bei ausgeblendeter visueller Vorschau möglich sein. Technische Details und Hinweise dürfen die Aktion bei Vergrösserung nicht verdecken.

## 6 · Fünf Minuten für eine glaubwürdige Vorführung

| Zeit | Handlung | Beleg und Grenze |
| --- | --- | --- |
| 0:00–0:40 | Im vorhandenen Atlas eine wiederkehrende Dokumentfamilie, einen Befund und eine freigegebene Version auswählen. | Echte Fundstelle und Versionsbezug. Fehlt die Verbindung zur Einzelansicht, den Wechsel zum separaten Nachweis offen benennen. |
| 0:40–1:50 | An einem für die Vorführung zugelassenen Original und seiner geprüften Kopie die Titelanzeige vor und nach der Reparatur öffnen. | Tatsächliche Metadaten und unabhängiger Prüflauf. Vor dem Termin zulässiges Dateipaar und Ergebnis sichern. Ohne Paar nur das Beispiel zeigen. |
| 1:50–3:00 | Sichtbar in «Beispiel» wechseln. Kontrast als offene Frage besprechen. Keine Farbkorrektur übernehmen. Danach Überschrift oder Alternativtext bearbeiten und eine Änderung verwerfen. | Interaktion der [synthetischen Vorlage](../README.md). Die gespeicherte Auswahl in einem unabhängigen Werkzeug öffnen. |
| 3:00–3:40 | Eine blockierte Datei auswählen, etwa einen Scan ohne Textebene. | Falls die Ausnahmebehandlung noch fehlt, als Ablaufentwurf erläutern. Erwartet werden konkreter Grund, zuständige Rolle und nächste Aktion. |
| 3:40–4:25 | Zeigen, was nach dem Export noch aussteht. | Lokale Kopie, publizierte Version und erneut geprüfte Fundstelle getrennt halten. Kein vorgetäuschter CMS-Schreibzugriff. |
| 4:25–5:00 | Zur Dokumentfamilie zurückkehren. «Was würde sich ändern, wenn wir die nächste Ausgabe gleich aus einer korrigierten Vorlage erzeugen?» | Pilotfrage mit Aufwand und Qualität pro veröffentlichter Ausgabe. Keine ungeprüfte Einsparung hochrechnen. |

**Was heute vorführbar ist:** Bestandserkundung im bestehenden Bericht und die isolierten Beispielentscheidungen sind getrennte Vorführungen. Metadatenpaare müssen für die Vorführung ausgewählt und geprüft werden. Eine durchgängige Live-Vorführung ist erst nach dem folgenden Nachweis sinnvoll.

## 7 · Reihenfolge der Nachweise

| Stufe | Erforderliche Evidenz | Entscheidung |
| --- | --- | --- |
| 1 · Eine echte Kopie, eine begründete Sperre | Ein zugelassenes, unsigniertes Original mit begrenzter Titelkorrektur. Ein ungeeigneter Fall. Original bleibt unverändert. Ausgabe neu einlesen, Inhaltserhalt und vergleichbare Regeln prüfen. | Kann eine unbeteiligte Redaktion beide Ergebnisse erklären und die richtige Folgehandlung wählen? |
| 2 · Die drei sichtbaren Produktversprechen | Je ein unbekanntes Beispiel für Textkontrast, Überschriften und Alternativtext mit fachlicher Soll-Antwort. Kontrast ausschliesslich melden. Bei den übrigen Vorschlägen Akzeptieren, Ändern und Verwerfen am exportierten Ergebnis nachweisen. | Nur die einzeln bestandenen Funktionen als verfügbar ausweisen. |
| 3 · Vergleich im Arbeitsalltag | [Sechs Kontrollfälle](PILOT.md), danach 10–20 repräsentative Versionen als vorgeschlagene Erprobung. Gleiche Eingaben und Qualitätsmassstäbe für bisheriges Verfahren, Askem bei verfügbarem Zugang und eigene Lösung. | Prüfen, ob weniger Personenzeit bei mindestens gleich guter Aufgabenerfüllung und vergleichbarer Abschlussquote anfällt. Keine statistische Hochrechnung aus der kleinen Stichprobe. |
| 4 · Veröffentlichung und Wiederholung | Zwei Seiten, eine Datei, Quellenwechsel während der Bearbeitung, bestätigte Veröffentlichung und erneuter Scan. Zweite Ausgabe aus verbesserter Vorlage prüfen. | Erst hier lassen sich Aussagen über den vollständigen Prozess und Vermeidung wiederkehrender Fehler treffen. |

**Wann den Eigenbau begrenzen?** Wenn ein vorhandener Dienst die Dateien zuverlässig korrigiert und einen verwertbaren Nachweis liefert, kann der Schwerpunkt auf Vergleich, Ausnahmebearbeitung, Quellenverantwortung und Publikation liegen. Vor einer neuen Reparaturfunktion prüfen, ob ein vorhandener Prozess denselben Effekt günstiger erzielt.

## 8 · Was die Teile austauschen müssten

Das eigenständige Werkzeug soll mit einer Datei verständlich bleiben. Der Atlas ergänzt Kontext. Für eine spätere Anbindung reicht als erster Entwurf eine dokumentierte Übergabe. Ein direkter Zugriff auf das CMS ist dafür nicht erforderlich.

| Übergabe | Minimale Information | Vertrauensgrenze |
| --- | --- | --- |
| Atlas an Prüfung | Freigegebene Dateiversion, erlaubte Fundstellen, Befund und Prüfprofil | Nur freigegebene Felder übernehmen. Ein öffentlicher Verweis berechtigt nicht zum Abruf privater Originale. |
| Prüfung an Vorschlag | Betroffenes Objekt, vorheriger Wert, vorgeschlagener Wert, Herkunft und Unsicherheit | PDF-Inhalt und Modellantwort sind Daten. Sie lösen keine Aktionen oder Freigaben aus. |
| Entscheidung an Export | Gewählte Änderung mit Versionsbezug, Rolle und Zeitpunkt | Eine neue Dateiversion oder ein nachträglich geänderter Vorschlag braucht eine erneute Entscheidung. |
| Export an Atlas | Prüfsumme der Kopie, Regelvergleich, offene Aufgaben, Umfang der Prüfung | Nur Ergebnisse derselben Fassung übernehmen. Keine Schlüssel, internen URLs oder unfreigegebenen Textauszüge in Empfängerprotokollen. |
| Publikation an Nachprüfung | Tatsächlich ausgelieferte Fassung, Fundstellen, Zeitpunkt und Aufgabenergebnis | Publikationsrechte bleiben bei der zuständigen Redaktion. Ein Download ist kein Publikationsnachweis. |

**Betriebsfrage:** Lokale Regeln sind die erste Vergleichsbasis. Optionaler Modellbetrieb darf nur ausgewählte Inhalte an einen vorher benannten Dienst senden. Ein eigener API-Schlüssel sagt nichts über den Verarbeitungsort aus. Eine mögliche [interne Umgebung](https://dcc-bs.github.io/documentation/infrastructure/) braucht einen separat bestätigten Datenweg, Zugriff, Löschfristen und Betriebsverantwortung. Die öffentliche Demo braucht keine internen Verbindungen.

## 9 · Was die Projektleitung zu entscheiden hat

Für jeden Dokumenttyp die gesamte Arbeitszeit einschliesslich Fehlversuchen, Fachprüfung, Übergaben und erneuter Kontrolle erfassen. Wartezeit, Menge, Abschlussquote, Qualitätsverluste und Kosten separat ausweisen. Grundlage ist das [Messblatt](PILOT.md). Der Wirtschaftlichkeitsvergleich gehört in die Projektansicht und bleibt während der Einzelentscheidung ausgeblendet.

Drei Alternativen zu gleichen Bedingungen vergleichen. Erstens den bisherigen Ablauf verbessern. Zweitens einen Reparaturdienst mit eigener Qualitätssicherung einsetzen. Drittens ausgewählte Korrekturen intern betreiben. Die Vorlagenkorrektur wird in jeder Alternative mitbetrachtet. Entscheidungsgrundlage sind **Kosten und Personenminuten je nachweislich nutzbarer Veröffentlichung** sowie der Anteil der Fehler, die in der nächsten Ausgabe erneut auftreten.
