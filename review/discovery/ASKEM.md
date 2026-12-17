# Askem · Produkt und technische Schnittstellen

[Übersicht](README.md) · 17. Dezember 2026 · Bezugspunkt ist askem.com. Die folgenden Aussagen beschreiben öffentlich dokumentiertes Verhalten. Eine angemeldete Sitzung oder eine Messung am Produkt fand nicht statt.

## Welche Daten gelangen wohin?

| Bereich | Öffentlich beschriebener Ablauf | Offene Frage |
| --- | --- | --- |
| [Quality Assurance](https://askem.com/product/quality-assurance/) | Externer Scan von Websites und verlinkten PDFs. Webprüfung nach WCAG 2.1 und 2.2 AA, dazu Links und Lesbarkeit. Mehrere Domains je Konto. | Wie vollständig ist das Inventar bei Duplikaten, Weiterleitungen und Dateien hinter Formularen? Welche Mengen sind tariflich enthalten? |
| [PDF Fixer](https://askem.com/product/pdf-fixer/) | Die Organisation liefert Dateien. Askem verarbeitet sie, gibt Ergebnisse und überarbeitete Dateien zurück. Die Organisation publiziert. | Wie bleiben Dokument-ID, Fundstellen, Freigabe und neue Version verbunden? |
| [Web Analytics](https://askem.com/product/web-analytics/) | Browserintegration für Seitenaufrufe, Klick- und Scrollverteilung sowie Wege durch die Website. Anbieter beschreibt EU-Betrieb und cookielose Messung. | Welche Kennungen entstehen in welcher Konfiguration? Siehe [Quellenabgleich](EVIDENCE.md). |
| [Feedback](https://askem.com/website-feedback-widget/) | Reaktionen und Freitext über eingebettete Schaltflächen. Anbieter nennt 10–25 Reaktionen je 1'000 Aufrufe sowie automatische Entfernung personenbezogener Angaben. | Wann erfolgt die Bereinigung, wer sieht Rohdaten und wie werden übersehene Angaben behandelt? |

## Vom Fund bis zur Nachprüfung

**1 · Erkennen.** Laut [QA-Handbuch](https://askem.com/user-guide/what-is-quality-assurance/) erfasst der Dienst URL, Titel, Anzahl und Art der Befunde, Regelbezug, Stelle sowie erste und letzte Beobachtung. Das [Produktupdate](https://www.linkedin.com/posts/theaskem_askem-august-product-updates-activity-7368328524966903809-fAc-) beschreibt PDF-Filter und Analysedatum für defekte Links. Ob diese Funktionen auch für sämtliche Barrierefreiheitsbefunde und Exporte gelten, bleibt offen.

**2 · Auslösen.** [Regulär am Wochenende, manuell erneut ausführbar](https://askem.com/user-guide/how-often-does-the-analysis-run/). Das beantwortet die Frage nach einer manuellen Wiederholung. Offen bleiben Einzeldateiprüfung, Ereignisse aus einem CMS, Meldungen bei Rückfällen und Ergebnislatenz. [Geschützte Inhalte auf Anfrage](https://askem.com/user-guide/is-it-possible-to-scan-content-behind-login/) erfordern eine separate Klärung von Identität, Leserechten und Entzug.

**3 · Korrigieren.** Die [Fixer-Produktseite mit FAQ](https://askem.com/product/pdf-fixer/) nennt bis 500 Seiten beim Einzelupload und bis 200'000 Dokumente pro Charge. Sie zeigt Dateiauswahl, Fortschritt, Befundzähler und Download. Beschrieben sind Struktur für Titel, Listen und Tabellen, Lesefolge, Bildalternativen, Sprache, Dokumenttitel und bisher unmarkierte Inhalte. Die Screenshots beantworten weder die Frage nach editierbaren Einzelvorschlägen noch nach Rücknahme, Versionsvergleich oder geschützten Logo-Bereichen. Farbkorrektur als Prüffrage führen.

**4 · Grenzen.** Reine Bildscans werden laut FAQ zur weiteren Bearbeitung ausgesondert. Eine integrierte OCR für diesen Ablauf ist nicht belegt. Mehrdeutige Tabellen und Grafiken, fachlich anspruchsvolle Beschreibungen und bedingte Formulare können menschliche Bearbeitung verlangen. Nachfragen, ob Betroffene das konkrete Element, die Ursache und einen nächsten Schritt sehen oder nur einen Dateistatus.

**5 · Validieren.** Der Anbieter nennt PDF/UA-1 und anwendbare WCAG-2.1-AA-Kriterien sowie ein Ergebnis je Datei. Angaben zu PDF/UA-2 und WCAG 2.2 sind für den jeweiligen Prüfstand zu konkretisieren. Die beworbene Erfolgsquote von über 90 Prozent ist ohne Korpus, Nenner, Ausschlüsse, Prüfer und manuelle Gegenprobe keine belastbare Planungsgrösse. Pro Regel zwischen bestanden, fehlgeschlagen, ungeprüft, nicht anwendbar und menschlich zu beurteilen unterscheiden.

**6 · Veröffentlichen.** Die FAQ weist Bereitstellung und Veröffentlichung dem Kunden zu. Ein direkter Übergang von QA zum Fixer und zurück ins CMS bleibt unbestätigt. Selbst bei manuellem Publizieren könnte ein Manifest die Zuordnung lösen. Vor einer eigenen Integration ein Beispiel für Stapelimport, Fehlerliste, Wiederholung einzelner Jobs und Rückexport erfragen.

## Einbettung und API

Die [Integrationsdokumentation](https://docs.askem.com/) zeigt Skripteinbindung, Kategorien, konfigurierbare Zustimmung zur Analytik und Aktualisierung bei clientseitiger Navigation. Das erlaubt die Einbettung in verschiedene CMS. Die Konfiguration eines Feedback-Widgets sagt nichts über Schreibrechte auf veröffentlichte PDF-Dateien aus. Auch ein CMS mit diesem Skript muss separat klären, wie eine Redaktion korrigierte Dateien austauscht.

In den geprüften Quellen fand sich keine öffentliche Spezifikation für programmatische PDF-Aufträge, SDK, CLI, CI-Anbindung oder MCP. Partnerzugang, verwaltete Verarbeitung, Dateitransfer und Webhooks bleiben offen. Vor einer Architekturentscheidung nach unterstützten Wegen, Authentisierung, Statusabfrage, Wiederholbarkeit und einem Beispielergebnis fragen.

## Kosten und Betrieb

[Öffentliche Einstiegspreise](https://askem.com/pricing/) je Monat in EUR sind 199 für QA, 75 für Analytics und 199 für Feedback. Die QA-Zeile nennt PDF-Scans. Die Kosten der Reparatur, enthaltene Kontingente, Einrichtung, Mindestlaufzeit, Fehlversuche und Support separat anfragen. Angaben zu 599/999 EUR, kostenlosem Plan und direktem Kauf sind hier nicht verifiziert.

Für PDF Fixer beschreibt Askem Verarbeitung und Speicherung in der EU und bietet Angaben zu Auftragsverarbeitung und Unterauftragnehmern an. [Allgemeine Bedingungen, Abschnitt 10.5](https://askem.com/terms-of-service/) behandeln Daten nach Vertragsende und Sicherungskopien. Eine verbindliche Löschfrist je Auftrag für Original, Ergebnis, temporäre Ableitungen, Modellprotokolle und Backups bleibt offen. EU-Hosting ist keine Zusage für Betrieb im eigenen Netz.
