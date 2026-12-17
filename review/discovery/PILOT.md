# Vergleichsprotokoll · Vom Fund zur veröffentlichten Datei

[Übersicht](README.md) · 17. Dezember 2026 · Vorschlag, noch nicht durchgeführt. Für alle Verfahren dieselben Aufgaben, Ausgangsdateien und Abnahmekriterien verwenden. Für eine Vorführung ausschliesslich freigegebene synthetische Unterlagen und eine eigene oder ausdrücklich bereitgestellte Testumgebung vorsehen.

## Die entscheidende Vorführung

Zwei Inhaltsseiten verlinken dieselbe PDF. Die Redaktion soll einen Fehler aus der QA-Ansicht heraus beheben. Jeden Übergang als automatisch, von Hand, durch Dienstleister oder ungeklärt festhalten.

1. **Finden.** Beide Fundstellen, Dokument-ID, Quellversion, SHA-256 der Ausgangsdatei, Befund, verantwortliche Person und Prüfzeit festhalten. Wird die Datei einmal oder zweimal gezählt?
2. **Übergeben.** Vom Befund zum Auftrag wechseln. Welche Daten müssen kopiert werden? Kann der Auftrag nach Unterbrechung ohne doppelte Kosten fortgesetzt werden?
3. **Vergleichen.** Eine korrekte Änderung akzeptieren, eine zweifelhafte bearbeiten, eine verwerfen. Prüfen, ob sich die Entscheidungen im exportierten PDF und im Protokoll decken. Eine offene Ausnahme darf keine automatische Freigabe erzeugen.
4. **Ersetzen.** Eine berechtigte Redaktion veröffentlicht die freigegebene Ausgabe unter derselben URL. Vorher eine zwischenzeitlich geänderte Quelle als Konflikt besprechen. Wer verhindert ein Überschreiben? Wie wird die Vorversion wiederhergestellt?
5. **Nachprüfen.** Beide Seiten aufrufen, ausgelieferte Datei mit der freigegebenen Fassung abgleichen und QA erneut auslösen. Eine veränderte Prüfsumme allein beweist keine Korrektur. Prüfzeit, konkrete Regel, Entscheidung und gelöste Aufgabe dokumentieren.
6. **Abschliessen.** Testdaten entfernen, Testzugänge zurücknehmen und Aufbewahrung der Kopien klären. Nur anonymisierte Messwerte und ausdrücklich freigegebene Artefakte behalten.

## Fälle für den Blindvergleich

| Datei | Aufgabe | Woran die Prüfung scheitert |
| --- | --- | --- |
| Zweispaltiger Bericht mit Randtext und Fussnote | Mit Überschriften zum Abschnitt springen, Absatz und zugehörige Fussnote lesen | Spalten vermischt, Überschrift fehlt oder Randtext unterbricht den Satz |
| Tabelle mit zusammengefassten Kopfzellen | Einen bestimmten Wert samt Gruppe, Zeile und Jahr ansagen lassen | Ein Tabellen-Tag existiert, aber der Kontext fehlt |
| Diagramm mit unerwartetem Verlauf | Wendepunkt und Grössenordnung aus der Beschreibung erklären, fehlerhaften Entwurf korrigieren | Beschreibung vorhanden, Aussage falsch oder nicht editierbar |
| Scan ohne Textebene | Bearbeitungsgrenze erkennen und Zuständigkeit für OCR oder neue Quelle zuweisen | Leere oder unlesbare Ausgabe wird freigegeben |
| Formular mit bedingtem Feld | Nur mit Tastatur und Screenreader ausfüllen, Fehler auslösen und berichtigen | Fokus, Feldname, Instruktion oder Fehlermeldung fehlt |
| Kontrollfall mit Logo und gleichfarbigem Hinweistext | Kontrastproblem lokalisieren, Logo-Kontext klären und die Frage an die Quelle geben | Farbe verändert, Logo pauschal beanstandet oder Hinweis ohne Nachprüfung als behoben gezählt |

Vorher und nachher mit [veraPDF](https://verapdf.org/) unter demselben passenden PDF/UA-Profil prüfen. Werkzeugversion, Profil, Regel und Fundstelle sichern. Zusätzlich mit demselben PDF-Viewer und Screenreader die Aufgabe ausführen. Erfolgreiche Maschinenprüfung bei gescheiterter Aufgabe als eigenen Befund festhalten. Für Tabellen und Grafiken die fachliche Soll-Antwort vorab hinterlegen.

## Messblatt je Durchführung

| Merkmal | Eintrag |
| --- | --- |
| Kontext | Fall-ID, Verfahren, Versionen, Seitenzahl, Komplexität, Rolle |
| Zeit in Personenminuten | Suchen, Übergabe, Prüfen, Nacharbeit, Freigabe, Publikation, Nachprüfung |
| Wartezeit separat | Verarbeitung, Rückfragen, Freigabefrist, erneuter Scan |
| Qualität | Regelbefunde vorher/nachher, Aufgabe erfolgreich, Fehlkorrekturen, offene Punkte |
| Übergaben | Anzahl manueller Schritte, Medienwechsel, Rückfragen, doppelte Arbeit |
| Ergebnis | veröffentlicht und nachgeprüft, zurückgestellt, abgebrochen, Kosten je Versuch |

## Entscheidungsgrundlage

Die sechs Fälle prüfen Fähigkeiten. Für eine Hochrechnung danach eine repräsentative Stichprobe je Dokumenttyp ziehen, Vergleichsreihenfolge wechseln und Ergebnisse möglichst ohne Anbieterbezeichnung prüfen. Bestand und laufende Neupublikationen getrennt rechnen.

**Personenminuten je bestätigter Veröffentlichung** = alle eingesetzten Personenminuten einschliesslich Fehlversuchen geteilt durch die Zahl veröffentlichter und nachgeprüfter Dokumente mit bestandener Aufgabe. Bei null Erfolgen die Quote und den Gesamtaufwand ausweisen. Zusätzlich Abschlussquote, Abbrüche und unbearbeitete Fälle je Typ zeigen, damit schwierige Dokumente nicht aus dem Vergleich fallen.

**Nettonutzen im ersten Jahr** = vermiedene Arbeitsstunden bei gleicher Qualität × Vollkostensatz abzüglich zusätzlicher Einrichtungs-, Schulungs-, Lizenz-, Betriebs- und Modellkosten. Einmalige Kosten separat halten. Freie Kapazität und tatsächlich eingespartes Budget getrennt ausweisen. Bei wiederkehrenden Fehlern eine Korrektur der Quellvorlage als eigenes Verfahren vergleichen.

Vor einer Beschaffung schriftlich klären, welche Mengen und Ausnahmen im Preis enthalten sind, wer die Stapel verarbeitet, welche Nachweise exportierbar sind, wie lange Daten verbleiben und ob eine Referenzorganisation den vollständigen Ablauf demonstrieren kann.
