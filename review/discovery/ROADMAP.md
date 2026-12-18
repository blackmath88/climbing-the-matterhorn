# pdf-check · Vom Beispiel zur einsatzfähigen PDF-Prüfung

[Discovery](README.md) · [Bedienkonzept](CONCEPT.md) · [Abnahmeszenarien](PILOT.md) · 17. Dezember 2026

**Entscheidung für den nächsten Schritt.** Eine Redaktorin soll eine eigene PDF öffnen, an einer echten Datei eine eng begrenzte Verbesserung nachvollziehen und eine offene Fachfrage an die für den Inhalt verantwortliche Person zurückgeben können. Die Antwort oder eine neue Quelldatei führt zur erneuten Prüfung. Farbe bleibt unverändert. Der vorliegende Plan umfasst keine Implementierung.

## 1 · Befund am Prototyp

Geprüfter Stand [5f43ac0](https://github.com/blackmath88/climbing-the-matterhorn/tree/5f43ac06109825a29d6487d088ba21cbc90b44ab/review) in PR #9. Grundlage waren Quelltext und Tests. Der erneute Lauf von [verify.py](../verify.py) mit [verify.cjs](../verify.cjs) bestand für das Beispiel und den lokalen Modell-Dummy. [test_review.py](../test_review.py) konnte wegen fehlendem Chromium nicht starten. Die Layoutbeobachtungen stammen aus HTML und CSS. Sichtprüfung, Tastatur- und Screenreader-Abnahme stehen aus.

| Stelle | Heute | Auswirkung und Priorität |
| --- | --- | --- |
| [index.html](../index.html), page und pdf | Zwei Canvas-Flächen und das PDF entstehen aus derselben festen Diagrammvorlage. Drei Befunde sind vorgegeben. | P0. Das Beispiel als Testfall behalten. Eine eigene Datei tatsächlich analysieren und das Ergebnis aus den erzeugten PDF-Bytes darstellen. |
| render und accepted | Die aktive Änderung wird in der Vorschau immer erzwungen. Nach «Verwerfen» bleibt sie rechts sichtbar. Die Exportauswahl kann anders aussehen. | P0. Rechts standardmässig die gewählte Fassung zeigen. Eine hypothetische Änderung ausschliesslich in einem expliziten Vorschau-Modus zeigen. |
| states und progress | «Verworfen» reduziert die offenen Entscheidungen. Alle drei verwerfen ergibt null offene Entscheidungen bei unveränderter Datei. | P0. «Entscheidungen ausstehend» und «Barrieren noch vorhanden» unabhängig zählen. Nur eine Nachprüfung darf einen Befund als behoben ausweisen. |
| Kontrast und Testdaten | Ein neuer Grauton wird berechnet und der Test erwartet veränderte Pixel. | P0. Diese Produktanforderung entfällt. Prüfhinweis mit Kontext, kein Umfärben. Beim Umbau auch Tests, Anleitung und Demo-Text angleichen. |
| Navigation und Layout | Eine horizontale Taste je Befund, zwei vollständige Seiten, rechts Erklärung und Aktionen. Unter 620 Pixeln folgen beide Seiten und die Entscheidung untereinander. | P1. Lange Listen und kleine Bildschirme brauchen einen fokussierten Ausschnitt und den Entscheid im selben Sichtbereich. |
| Export und Protokoll | PDF und JSON entstehen direkt aus der Auswahl. Kein nachgelagerter Prüflauf in der UI, kein dauerhafter Fall. | P0. Auswahl, tatsächlich ausgeführte Änderung und nachgewiesenes Ergebnis separat speichern. |
| [serve.py](../serve.py) | Der lokale Adapter sendet sechs konstante Monatswerte. | P2. Als Testadapter belassen. Bevor echte Inhalte fliessen, Ausschnitt, Empfänger, Berechtigung und Freigabe klären. |
| Aufwandsschätzung | Fiktive Kosten und ROI stehen im Dokumentenwerkzeug. | P1. Aus der Prüfansicht entfernen. Im Pilot ausschliesslich mit nachvollziehbaren Messwerten arbeiten. |

## 2 · Vergleichsmassstab

[Askem PDF Fixer](https://askem.com/product/pdf-fixer/) zeigt öffentlich Dateiauswahl, Fortschritt, Ergebniszahlen und Download. Der Anbieter beschreibt Struktur-, Lesefolge-, Bild- und Metadatenbearbeitung, Nachprüfung pro Datei und grosse Chargen. Die angemeldete Oberfläche und die Qualität der Resultate sind ungeprüft. [QA](https://askem.com/product/quality-assurance/) ist ein separater Vergleich für die Website-Überwachung.

| Aufgabe | Unser Ziel | Beleg vor einer Zusage |
| --- | --- | --- |
| Datei bis Download | Ein klarer Einstieg, tatsächlicher Fortschritt, verständliche Resultate und abrufbare Kopie | Eine unbekannte Datei ohne Unterstützung durchspielen und die Kopie extern öffnen |
| Automatische Verbesserung | Zuerst nur eindeutig bestimmbare technische Änderungen | Enges Regelprofil, erneute Dateiprüfung und dokumentierter Erhalt des Inhalts |
| Bedeutung klären | Überschriften, Bildaussage, Tabellen und Reihenfolge mit Autorinnen und Autoren entscheiden | Korrekte Ausgabe oder sichtbare Weitergabe an die Quelle. Eine Weitergabe zählt nicht als Reparatur. |
| Kontrast | Bewusst nur Fundstelle und nachvollziehbare Messung, soweit möglich | Weder Text noch Logos ändern. Bei unklarem Hintergrund oder Logokontext als Prüffrage kennzeichnen. |
| Chargen | Später Dateien einzeln wiederaufnehmen, Fehler isolieren und zuordnen | Gemessene Kapazität auf eigenem Bestand. Keine Übernahme fremder Mengenzusagen. |
| Publikation | Bestehende Redaktion nutzt ihre eigenen Rechte | Nachweis der ausgelieferten Version über beide Fundstellen und erneute Prüfung |

## 3 · UI für die nächste Designrunde

**Öffnen.** Ein Titel «PDF prüfen», eine grosse Dateiauswahl, sekundär «Beispiel ansehen». Direkt an der Auswahl steht, wo die Datei verarbeitet wird. Der Atlas-Einstieg überspringt die Auswahl und übernimmt genau die freigegebene Version.

**Prüfen.** Eine schmale Statuszeile zeigt tatsächlich gestartete und beendete Schritte. «Datei gelesen», «Befunde ermittelt», «Kopie erstellt» und «Kopie nachgeprüft» stehen in dieser Reihenfolge. Erstellen und Nachprüfen beginnen erst nach der Auswahl. Bei Fehlern den betroffenen Schritt und die nächste mögliche Aktion nennen. Keine erfundene Prozentanzeige.

**Entscheiden.** Zuerst die noch zu beantwortende Frage. Links eine filterbare Liste nach Seite und Zuständigkeit, mittig der relevante Ausschnitt, rechts die Entscheidung. Für Metadaten und Gliederung stehen bisheriger und geplanter Wert direkt untereinander. Die volle Doppelseite ist eine optionale Ansicht mit synchronem Zoom. Bei schmalen Fenstern wird genau ein Ausschnitt mit Umschalter angezeigt. Eine ruhige weisse Papierfläche, feine graue Trennlinien, eine Akzentfarbe für die Auswahl. Status immer in Worten. Pro Zustand eine primäre Aktion.

| Beispiel | Sichtbarer Unterschied | Nächste Aktion |
| --- | --- | --- |
| «Welcher Titel soll im Tab erscheinen?» | Dateiname und bereits bestätigter Dokumenttitel | «Titelanzeige übernehmen» |
| «Gehört dieser Abschnitt zum Hauptkapitel?» | Gliederung vor und nach dem Vorschlag | «Autorin oder Autor fragen» |
| «Was ist die Kernaussage dieser Grafik?» | Grafik und editierbarer Text mit Herkunft | «Beschreibung bestätigen» oder «Zurück an die Quelle» |
| «Ist dies ein Logo oder ein Hinweis?» | Ausschnitt, Messgrundlage und Unsicherheit | «Kontext klären». Keine Farbpalette und keine Korrekturtaste. |

**Ergebnis.** Beispiel «1 Änderung bestätigt · 2 Barrieren offen · 1 Prüfung ausstehend». Hinter jeder Zahl steht eine Liste der konkreten Fälle. «Geprüfte Kopie herunterladen» nur bei erfüllten Ausgabekriterien. Bei Teilverbesserung Restarbeit vor dem Download anzeigen. Bei Sperre statt Download einen nächsten Schritt anbieten. Keine automatische Publikationsfreigabe.

**Zugänglichkeit.** Auswahl und Fokus bleiben beim Wechsel erhalten. Bedienung vollständig mit Tastatur, beschriftete Steuerelemente, verständliche Statusmeldungen, textliche Alternative zum Canvas. Bei 320 CSS-Pixeln, 200 % und 400 % Zoom dürfen Bedienelemente weder verschwinden noch den Inhalt verdecken. Ein Screenreader muss bisherigen Wert, Vorschlag und tatsächlich gewählte Fassung getrennt wiedergeben können.

## 4 · Reihenfolge der Arbeit

| Paket | Ergebnis | Freigabekriterium |
| --- | --- | --- |
| A · Zustände und Layout | Neues Interaktionsmodell mit der bestehenden Testvorlage. Kontrast nur als Hinweis. | Alle Vorschläge verwerfen. Die Auswahl ist unverändert, keine Barriere ist fälschlich behoben. Desktop und Mobilansicht mit Tastatur abnehmen. |
| B · Erste echte Datei | Import, Seitenansicht und Befunde. Eine sichere Änderung, beispielsweise Anzeige eines bereits bestätigten Titels. Dazu eine signierte oder ungeeignete Datei. | Ausgabedatei unabhängig öffnen, Änderung erneut prüfen. Der gesperrte Fall erzeugt keine Austauschdatei. |
| C · Rückfrage und Wiedervorlage | Offene Fachfrage mit Kontext, Antwort und erneuter Prüfung. Zunächst als lokales Aufgabenblatt und wieder aufnehmbarer Fall. | Eine andere Person kann die Frage beantworten. Eine neue Version übernimmt keine alte Zustimmung ungeprüft. |
| D · Fachliche Tiefe | Bestehende Tags und Bildbeschreibungen prüfen, passende Vorschläge einzeln bearbeiten. Komplexe Änderungen bleiben bei der Quelle. | Für jede tatsächlich schreibbare Operation ein positiver, ein abgelehnter und ein mehrdeutiger Fall. Screenreader-Aufgabe am Ergebnis bestehen. |
| E · Mehrere Dateien und Atlas | Warteschlange mit stabiler Zuordnung, Unterbrechung, Wiederaufnahme und Export. | Eine defekte Datei stoppt den Rest nicht. Zwei Links auf dieselbe Version erhalten eine gemeinsame Entscheidung. |
| F · CMS und Betrieb | Zunächst kontrollierte Übergabe an die Redaktion. Später optional Drupal-/blökkli-Aktion und interner Modellbetrieb. | Nur nach Bestätigung der Schnittstellen, Zuständigkeiten und Rücknahme im Testsystem. Eine zwischenzeitlich geänderte Datei wird nie überschrieben. |

**Erster vorführbarer Umfang ist A bis C.** B kann parallel zum Layout vorbereitet werden, sobald die Zustände feststehen. D bis F sind eigene Entscheidungen. Vor der Wahl einer UI-Technik das Interaktionsmodell mit echten Dokumenten prüfen. Für einen späteren Foldkit-Port die Dokumentlogik unabhängig von der Darstellung halten.

## 5 · Wer darf was entscheiden?

Hochladende liefern eine Version. Die fachlich verantwortliche Person bestätigt die Bedeutung. Die Redaktion entscheidet über die Publikation. Eine Person kann mehrere Rollen haben. Der Upload allein weist keine davon nach.

Die Rückfrage enthält betroffene Fassung, Seite, Ausschnitt, konkrete Frage, Begründung und Antwortmöglichkeiten. Bei unklarer Verantwortung geht sie an die zuständige Redaktion. Eine Antwort kann einen Vorschlag bestätigen, korrigieren, begründet ablehnen oder eine neue Quelle liefern. Eine geänderte Quelldatei wird neu geprüft und mit dem alten Befund verglichen. Eine veraltete Modellantwort darf zwischenzeitliche Entscheidungen nicht überschreiben.

Die Oberfläche führt drei unabhängige Zustände pro Version.

- **Vorschlag** – offen, angenommen, verworfen oder zur Klärung zurückgegeben.
- **Befund** – vorhanden, nachweislich behoben, neu, nicht vergleichbar oder ungeprüft.
- **Datei** – Original, Entwurf, geprüfte Kopie, gesperrt oder veröffentlicht und nachgeprüft.

## 6 · Erhalt und unabhängige Abnahme

Das Original bleibt unverändert. Für die erste reine Metadatenänderung gleiche Seitenzahl, gleichen Text und identische Darstellung aller Seiten unter denselben Renderbedingungen verlangen. Links, Formulare und vorhandene Struktur vergleichen oder bei fehlender Prüfmöglichkeit den unterstützten Umfang einschränken. Signierte, geschützte oder unlesbare Eingaben vor jedem Schreibversuch aussortieren. Eine Stichprobe bleibt als solche kenntlich.

Eingabe und Kopie unter gleichem Prüfprofil und gleicher Werkzeugversion vergleichen. Neue Fehler, fehlende Vergleichbarkeit oder ein ausgefallener Prüfer verhindern die Kennzeichnung als geprüfte Verbesserung. Das Protokoll enthält Eingabe- und Ausgabeprüfsummen, Regel, Entscheidung, ausgeführte Änderung, tatsächliches Ergebnis und offene Arbeit. Die [Matterhorn-Ergebnisse](../../docs/STATUS.md) erklären die Reichweite einzelner Prüfungen. Sie liefern keine pauschale Dokumentfreigabe.

**Wiederverwendung:** Die bestehende Bestandsanalyse, Metadatenplanung und Nachprüfung fachlich wiederverwenden. Vor einer Übernahme in die öffentliche App Lizenz und Verfügbarkeit klären. Der erste Test muss ohne interne Dienste, Kundendaten oder Schlüssel reproduzierbar bleiben. Modellunterstützung nur nach gezielter Freigabe. Die App braucht keine Schreibrechte im CMS.

## 7 · Woran wir den Vergleich entscheiden

Zuerst die [sechs Kontrollfälle](PILOT.md), danach zehn bisher ungesehene Dokumente mit denselben Aufgaben für den bisherigen Weg, pdf-check und bei autorisiertem Zugang Askem. Reihenfolge wechseln, Ausgaben ohne Produktnamen bewerten. Für die UI festhalten, ob eine Redaktion ohne Hilfe den ersten Befund findet, eine Ablehnung rückgängig macht, eine Rückfrage übergibt und korrekt erklärt, was im Download enthalten ist.

Je Dokument Personenminuten, Übergaben, Wartezeit, erfolgreiche Leseraufgabe, Fehlkorrekturen, Restarbeit und Kosten festhalten. Gesperrte Fälle und abgebrochene Versuche gehören in den Nenner. Ein korrekt erkannter Ausnahmefall ist ein Erfolg der Erkennung und bleibt für die Reparaturquote offen. Null unbeabsichtigte Änderungen und null fälschlich freigegebene Dateien sind Mindestbedingungen der Testserie.

Über den Ausbau entscheiden wir anhand der Zeit je nutzbarer Veröffentlichung bei vergleichbarer Qualität. Für einen Anspruch auf Gleichwertigkeit müssen die betreffenden Funktionen im direkten Test bestehen. Bis dahin sprechen wir von nachgewiesenen Einzelfunktionen.
