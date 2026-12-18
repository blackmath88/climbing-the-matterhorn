# pdf-check · Discovery für die eigenständige PDF-App

Stand 17. Dezember 2026 · Nur Recherche und Versuchsplanung. Die [bestehende Demo](../README.md) bleibt unverändert. Keine Umsetzung, Freischaltung oder Tests an Fremdsystemen beauftragt.

**Wie viel Arbeit kostet es, eine Barriere vom ersten Fund bis zur nachweislich nutzbaren, veröffentlichten Datei zu beheben?** Die Antwort entscheidet, ob sich ein weiteres Werkzeug lohnt.

| Entscheid | Lektüre |
| --- | --- |
| Was muss sich am Prototyp als Nächstes ändern? | [Prioritäten, UI und Abnahme](ROADMAP.md) |
| Wie zeigen wir an einer echten Datei, was funktioniert? | [Produktkonzept, Oberfläche und Fünf-Minuten-Demo](CONCEPT.md) |
| Wie sieht der Ablauf aus und wo finde ich die Ansichten? | [UI, Funktionen und Linkverzeichnis](UI.md) |
| Was kann Askem öffentlich belegen? | [Produkt und technische Schnittstellen](ASKEM.md) |
| Was sagen Dritte, und wo widersprechen sich Quellen? | [Quellenkritik, GitHub und Foren](EVIDENCE.md) |
| Wie prüfen wir die Qualität und den wirtschaftlichen Nutzen? | [Demoablauf, Testfälle und Kosten](PILOT.md) |

## Arbeitshypothesen

1. **Übergaben kosten Zeit.** Ein Dateiname reicht nicht zur Zuordnung, wenn mehrere Seiten auf dieselbe Datei zeigen oder sich der Inhalt unter einer URL ändert. Die entscheidende Frage ist, wer welche Version geprüft und wieder veröffentlicht hat.
2. **Ein Vergleich muss auch unsichtbare Änderungen zeigen.** Für Kontrast zählt der sichtbare Ausschnitt, für Überschriften der Strukturbaum, für eine Grafik die Aussage, für Lesereihenfolge die tatsächlich durchlaufene Sequenz. Eine Freigabe sollte die Konsequenz der Entscheidung zeigen.
3. **Die App kann offen sein.** Wert entsteht durch Auswahl und Priorisierung des Bestands, Integration, fachliche Prüfung, bessere Vorlagen, Schulung und erneute Kontrolle. Der Eigenbau verliert seinen Grund, wenn ein bestehender Dienst diese Aufgaben bei vergleichbarer Qualität und geringerem Gesamtaufwand schon abdeckt.
4. **Betriebsvarianten getrennt beurteilen.** Lokale Regeln, optionaler eigener Modellzugang (BYOK) und interner Modellbetrieb sind drei verschiedene Datenwege. Ein eigener Schlüssel bestimmt weder Speicherort noch Löschfrist. [KDKP](https://dcc-bs.github.io/documentation/infrastructure/) ist eine mögliche Betriebsumgebung. Zugang, Modelle, Schnittstellen, Protokollierung und Freigaben sind ungeklärt.

## Was den Entscheid ändern würde

Wenn die QA-Warteschlange bereits eine verlässliche Rückmeldung aus dem CMS erhält, konzentriert sich der Vergleich auf die Ausnahmebearbeitung. Falls das grösste Problem in wiederkehrenden Exportfehlern liegt, zuerst die Quellvorlagen untersuchen. Wenn eine Aufgabe mit assistiver Technik scheitert, bleibt der Fall offen, auch bei positivem Prüfergebnis.

Diese Notizen dokumentieren keine Matterhorn-Testresultate. Es wurden weder Kundendokumente noch Korrespondenz übernommen.
