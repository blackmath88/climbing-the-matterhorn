# Climbing the Matterhorn · Forschungsstand

16. Dezember 2026 · [Öffentlicher Stand c432a71](https://github.com/blackmath88/climbing-the-matterhorn/tree/c432a71704b792d6c5e7f014a20b3ea56bea3f6a) · [English overview](../README.md)

## Die Geschichte in einer Minute

Wie gut können wir eigentlich den Werkzeugen vertrauen, mit denen wir PDFs prüfen? Das Matterhorn-Protokoll beschreibt, woran ein PDF bei der Prüfung nach PDF/UA-1 scheitern kann. Wir untersuchen jede Bedingung einzeln.

Ein Programm kann feststellen, ob ein Bild eine Textalternative hat. Ob diese Beschreibung die entscheidende Aussage einer Grafik vermittelt, hängt vom Kontext ab. Könnte eine KI die Grafik mit der Beschreibung vergleichen, einen fehlenden Wert markieren und die Fundstelle zur Prüfung vorlegen?

Genau da setzen wir an. Bei 395 Basler PDFs haben wir zwei Prüfwerkzeuge verglichen. Die 583 Abweichungen liessen sich zu 88 Mustern gruppieren. Wenn die Werkzeuge widersprechen, brauchen wir Beispiele, bei denen wir die richtige Antwort unabhängig kennen.

Unser Ziel ist, für alle 137 Einträge offen zu zeigen, was Software verlässlich erkennt, wo KI helfen kann und welche Entscheidungen Menschen treffen müssen.

## Was wir zählen

Das [Matterhorn-Protokoll 1.1 der PDF Association](https://pdfa.org/wp-content/uploads/2021/04/Matterhorn-Protocol-1-1.pdf) ordnet die Bedingungen 31 Prüfpunkten zu. Die Einleitung auf Seite 6 nennt 136 Bedingungen und 47 menschliche Beurteilungen. Die einzelnen Tabellen ergeben beim Zählen der eindeutigen IDs **137 Einträge**, davon **48 mit H**. Unser [Katalog](../data/conditions.json) folgt den Tabellen. Die ID und die Zuordnung jeder Zeile wurden am 16. Dezember mit den Tabellen abgeglichen.

| Tabellenkennzeichnung | Einträge | Bedeutung für das Projekt |
| --- | ---: | --- |
| M | 87 | Laut Protokoll maschinell entscheidbar. Die Zuverlässigkeit der konkreten Implementierung müssen wir belegen. |
| H | 48 | Üblicherweise braucht es menschliches Urteil. Teilaufgaben lassen sich automatisieren. |
| Ohne eigenen Test | 2 | 23-001 und 27-001 bleiben dokumentiert. Sie bringen keine Punkte. |

**137** ist das Ziel für die vollständige Dokumentation. **135** ist die Obergrenze der aktuellen [Punktelogik](../src/ledger.ts). **132** belegte Prüfwege sind das Zwischenziel. Dafür brauchen wir selbst bei vollständiger Abdeckung der 87 M-Einträge noch 45 aus der H-Gruppe. Die Kennzeichnung im Protokoll und die Methode unseres Prüfwegs sind zwei verschiedene Angaben.

## Was öffentlich nachvollziehbar ist

| Bedingung | Beobachtung | Stand am Stichtag |
| --- | --- | --- |
| [14-004](../reports/14-004.json) | Schreibweise und Zuordnung nummerierter Überschriften | [#3](https://github.com/blackmath88/climbing-the-matterhorn/pull/3) integriert, 4 Testfälle |
| [14-005](../reports/14-005.json) | Überschriften ab Ebene sieben | [#4](https://github.com/blackmath88/climbing-the-matterhorn/pull/4) integriert, 4 Testfälle |
| [08-002](https://github.com/blackmath88/climbing-the-matterhorn/pull/5) | Zuordnung von OCR-Text zur Dokumentstruktur | 3 Testfälle, zur Prüfung offen, nicht gezählt |

Alle drei Einträge sind mit H gekennzeichnet. Die beiden integrierten Prüfungen nutzen feste Regeln ohne KI. Bei 14-004 kann Software beispielsweise einer Rollenzuordnung folgen. Ob ein selbst definiertes Element überhaupt als Überschrift gemeint ist, braucht laut Protokoll eine menschliche Beurteilung. Die Beispiele belegen den getesteten Ausschnitt. Beide Testreihen stammen von derselben Ausgangsdatei. Weitere unabhängige Dokumente sind wichtig.

**Zähler im öffentlichen Projekt** · 2 automatisierte Prüfwege und 0 durch menschliche Prüfung abgeschlossene Wege. Die [Nachweise](../reports/) enthalten erwartete und beobachtete Ergebnisse. Das Programm prüft ihre Form und Übereinstimmung. Die fachliche Unabhängigkeit der Beispiele müssen die Prüfenden beurteilen.

## Was die Agenten untersucht haben

Die folgenden Untersuchungen überschneiden sich. Ihre Zahlen lassen sich weder addieren noch als Barrierefreiheitsquote für Basel lesen. Die verlinkten Forschungsunterlagen im Schwesterprojekt können Zugriffsrechte erfordern.

| Untersuchung | Ergebnis | Was offen bleibt |
| --- | --- | --- |
| [Basel, 1’000 Dateien](BASELINE.md) | 103 Bedingungen waren Prüfungen zugeordnet. 26 lieferten eine Ausgabe, 11 mindestens einmal ein eindeutiges Ergebnis. | Ob die Entscheidung jeweils stimmte. |
| [Horn und veraPDF, 395 Dateien](https://github.com/blackmath88/accessibility-red-team/pull/178) | 583 Abweichungen in 88 Mustern. In separaten Testfällen lagen beide Werkzeuge bei 39 Bedingungen richtig. Bei 10 davon gab es zusätzlich starke Übereinstimmung in Basel. | Übereinstimmung kann einen gemeinsamen Fehler verdecken. Keine Bedingung erfüllte in diesem Versuch die strengere Schwelle von 22 geeigneten fehlerfrei beurteilten Fällen. |
| [Wiederholung mit 297 öffentlichen Testdateien](https://github.com/blackmath88/accessibility-red-team/issues/179) | 33 Kandidaten für eine unabhängige Prüfung. | Zuerst zehn Paare blind prüfen und Beispiele aus zweiter Quelle ergänzen. |
| [Prüfung der Qualitätskriterien](https://github.com/blackmath88/accessibility-red-team/issues/177) | 37 weitere Prüfhinweise mit möglichen Überschneidungen. Ein synthetisches Beispiel bestand die Qualitätskontrolle, obwohl es 176 von 200 Fehlern übersah. | Eine Mindestanforderung für die Erkennungsrate ergänzen. Die 12 % sind ein konstruiertes Gegenbeispiel, keine Messung im Betrieb. |

## Wie wir KI prüfen wollen

1. Eine Fachperson beurteilt unabhängig, welche Information eine Grafik im Kontext vermitteln muss. Wir halten Beispiele mit vollständiger und mit irreführender Beschreibung zurück.
2. Wir vergleichen feste Regeln, einen KI-Vorschlag und die fachliche Beurteilung anhand derselben Beispiele. Die KI nennt die Fundstelle, begründet die Abweichung oder lässt die Frage offen.
3. Wir zählen übersehene Fehler, Fehlalarme und offene Fälle getrennt. Bei Unklarheit entscheidet ein Mensch. Ein Verweis an die Fachperson allein erhält keinen Punkt.
4. Wir prüfen mit Nutzenden, ob die Aufgabe tatsächlich gelingt. Die technische Messung und diese Beobachtung beantworten unterschiedliche Fragen.

Dieser KI-Versuch ist ein Vorschlag. Die bisherigen Agenten haben Forschung und Softwareentwicklung unterstützt. Die zwei öffentlichen Nachweise enthalten keine KI-Entscheidung.

## Stand im Labor · 2. Januar 2027

Für 133 von 137 Bedingungen gibt es jetzt eigene Testdateien. Auf diesen Dateien werden 126 Bedingungen vollständig gefunden: 72 von veraPDF, 13 von eigenen Regeln und 41 von einem Modell, das die Seite und ihre Tags vergleicht. Bei sieben wurde ein Teil der Fehler verpasst, für vier ist keine ehrliche Testdatei möglich.

Regeln allein reichen nicht. Auf neuen Dateien fanden vier Regelprüfer zusammen 16 von 54 Fehlern, die Modelle mit Blick auf die Seite 53 von 54. In vier geheimen Prüfungen mit langen Dokumenten fanden Regeln und Blick auf die Seite zusammen 293 von 308 Fehlern. Die Reparatur behebt auf unbekannten Dokumenten rund zwei Drittel, in der letzten Prüfung waren 3 von 70 Reparaturen falsch. [Rückblick mit Sackgassen](RETROSPECTIVE.md). Alle Dateien sind erfunden. Der öffentliche Punktestand bleibt deshalb unverändert. [Ergebnisse und Grenzen, auf Englisch](TEST-COVERAGE.md)

## Weiterarbeiten

Zuerst die Qualitätskontrolle absichern, dann [#5](https://github.com/blackmath88/climbing-the-matterhorn/pull/5) unabhängig prüfen und die ersten zehn Kandidaten anhand der [Forschungsplanung](https://github.com/blackmath88/accessibility-red-team/issues/172) abgleichen. Bei jeder neuen Auswertung den Stand, die Quellversion und die getrennten Zähler aktualisieren. [Anleitung und Mitwirkung](../README.md#work-a-challenge)
