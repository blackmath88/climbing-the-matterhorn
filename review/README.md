# pdf-check · PDF-Prüfung

[**index.html**](index.html) über den Download-Button herunterladen und lokal öffnen. Keine Installation, keine Anmeldung. Die Beispieldaten sind frei erfunden. Das Beispiel ist unabhängig vom Forschungsstand und zählt keine Matterhorn-Bedingungen.

## Eine Minute zum Ausprobieren

1. Vergleiche die graue Zeile mit dem Logo. Der geringe Kontrast ist nur ein Hinweis. pdf-check färbt keinen Text, kein Logo und keine Grafik um. Ein dunklerer Ton gehört in die Quelldatei.
2. Wähle **Überschrift**. Das Bild bleibt gleich. Die Struktur wechselt von H3 auf H2. Verwirf die Änderung, wenn die Hierarchie ungeklärt ist.
3. Bearbeite den Alternativtext und übernimm ihn. Lade das Original, das PDF mit deiner Auswahl und das JSON-Protokoll herunter. Prüfe die Tags mit einem unabhängigen PDF-Werkzeug.
4. Öffne die Aufwandsschätzung. Ersetze die fiktiven Werte durch gemessene Zeiten und vollständige Kosten.

Das Beispiel erzeugt beide PDFs aus einer gemeinsamen Vorlage. Die drei Fundstellen sind vorgegeben. Der empfohlene Grauton wird nur angezeigt, der Überschriftenvorschlag folgt der bekannten Hierarchie und die Bildbeschreibung nutzt die Quelldaten. Die Vorschau zeichnet dieselbe Vorlage auf Canvas, ohne PDF-Renderer. Kein Import fremder PDFs, kein allgemeiner Scanner und keine Konformitätsbescheinigung. Offene oder verworfene Vorschläge bleiben im Export unverändert. Neuladen löscht die Auswahl.

## Optionaler Modellzugang

Python 3.11+ aus diesem Ordner starten. Beispiel für einen bereits laufenden lokalen Chat-Completions-Dienst, Modellnamen anpassen.

```sh
REVIEW_ENDPOINT=http://127.0.0.1:8000/v1/chat/completions REVIEW_MODEL=local python3 serve.py
```

Öffne http://127.0.0.1:8717/ und wähle Alternativtext. Für einen freigegebenen HTTPS-Dienst die vollständige Endpoint-URL und das Modell setzen. Bei Bedarf REVIEW_KEY über die Prozessumgebung aus einem Secret Store bereitstellen. Keine Schlüssel in HTML oder Git eintragen. Der lokale Einzelplatzserver sendet erst auf Klick eine fest definierte Aufgabenstellung mit sechs Beispielwerten. Kein PDF, keine eigenen Eingaben. Der Dienst kann Kosten verursachen. Ein neuer Entwurf ersetzt den Text und verlangt eine neue Entscheidung. Server mit Ctrl+C beenden.

Für einen internen Betrieb erst Modellzugang, Identität, Berechtigungen, Protokollierung und Netzgrenzen mit dem Betreiber klären. Der lokale Entwicklungsserver ist für eine Mehrbenutzerumgebung ungeeignet.

## Was ein Pilot messen sollte

Gleichartige Dokumente nach Komplexität paaren und zufällig auf die Verfahren verteilen. Unterschiedliche Personen prüfen beide Ergebnisse nach denselben Kriterien, einschliesslich Tastatur, Lesereihenfolge und Screenreader. Erfasst pro freigegebenem PDF die gesamte Arbeitszeit samt Korrekturschleifen sowie Fehlkorrekturen und ungelöste Barrieren. Abbrüche separat zählen und ihren Aufwand einrechnen. Bei schlechterer Qualität keinen Zeitgewinn als Erfolg verbuchen.

Jahresnutzen = Volumen × eingesparte Minuten / 60 × Stundensatz. Vom Nutzen gehen Einrichtung, Schulung, Betrieb und Modellkosten ab. ROI im ersten Jahr = Nettonutzen / Gesamtkosten. Beispielwerte sind weder Angebot noch Messresultat.

## Tests

In einer isolierten Python-Umgebung mit Node.js aus diesem Verzeichnis ausführen. Beide Tests verwenden ausschliesslich lokale Testdienste auf den Ports 8717 und 8718.

```sh
python -m pip install pypdf==6.21.4 pypdfium2==5.13.0 Pillow==13.0.0
python verify.py
# Optionaler Browsertest
python -m pip install playwright==1.62.0
python -m playwright install chromium
python test_review.py
```

MIT-Lizenz ausschliesslich für die Dateien in diesem Verzeichnis.
