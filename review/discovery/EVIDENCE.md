# Quellenkritik · Was lässt sich übertragen?

[Übersicht](README.md) · 17. Dezember 2026 · Öffentliche Dokumentation, GitHub, deutsch-, englisch- und finnischsprachige Suchanfragen. Keine Produktanmeldung oder Prüfung fremder Systeme. Suchergebnisse sind zeit- und indexabhängig.

## CMS und öffentliche Integrationen

Die Idee eines universellen Snippets trifft auf die Einbettung der Besucherfunktionen zu. Vier unterschiedliche Aufgaben sind auseinanderzuhalten.

| Aufgabe | Integration | Was die Redaktion trotzdem klären muss |
| --- | --- | --- |
| Feedback erhalten | Skript im Template, Kategorien aus dem CMS möglich | Seitenidentität, Sprache, Zuständigkeit, Einwilligung und Gestaltung |
| Nutzung verstehen | Analytics über Browsercode | Konfiguration, Datenumfang, Zustimmungsstatus bei Navigation |
| Website prüfen | Externer QA-Scan ohne Einbettung | Umfang, geschützte Bereiche und Verantwortliche |
| PDF ersetzen | Fixer übernimmt angelieferte Dateien | Version, Publikationsrecht, neue Datei im CMS und erneuter Fundstellencheck |

Die [technische Dokumentation](https://docs.askem.com/) zeigt Einstellungen und Ereignisse für die Browserseite. Dass ausschliesslich eine Integrationsart existiert oder keinerlei native Erweiterungen verfügbar sind, lässt sich daraus nicht ableiten. Ein CMS kann das Skript in einen eigenen Block oder eine Komponente kapseln.

**GitHub-Fundstellen mit festem Versionsstand**

- [Helsinki Design System](https://github.com/City-of-Helsinki/helsinki-design-system/blob/ed1a4cd2f414793937ab8b95977602b79978b081/site/src/components/AskemWidget.js) koppelt das echte Widget an die Statistikzustimmung, unterdrückt Anbieterschriften und setzt es bei Routenwechsel zurück. Auch ein ausgewählter Testhost kann das echte Widget nutzen. Andere Umgebungen erhalten eine Attrappe. Eine clientseitige Widget-Kennung belegt keinen Zugang zur Dokumentverarbeitung.
- Weitere Integrationsspuren finden sich im [Drupal-Block](https://github.com/City-of-Helsinki/drupal-helfi-platform-config/blob/761e11dec7284eb5f5245bf10fb342da6c682877/src/Plugin/Block/ReactAndShare.php), in [Helsinki Events](https://github.com/City-of-Helsinki/events-helsinki-monorepo/blob/b48a14ab45f6938af1cc6923f0825e5c6716068b/packages/components/src/components/askem/Askem.ts), bei [Opetushallitus](https://github.com/Opetushallitus/konfo-ui/blob/bbee42dad28ce477eebb0582c123a18d07bfa2a6/src/main/app/src/components/common/Askem.tsx) und im [WordPress-Theme von Mäntyharju](https://github.com/Metatavu/mantyharju-wp-theme/blob/c4a74c3c5492f6c63a054244f123968548e31320/src/components/generic/Askem.tsx). Diese Verweise belegen weder offizielle Hersteller-Plugins noch eine Publikationsschnittstelle.
- [Tracker Radar](https://github.com/duckduckgo/tracker-radar/blob/84a6cd74cf653b04ca65cf6096d28964eced18af/domains/US/askem.com.json) erfasst eine Domain. Daraus ergibt sich kein Befund über einen PDF-Upload.
- Suchbegriffe für [Code](https://github.com/search?q=%22askem%22+%22PDF+Fixer%22&type=code), [Issues](https://github.com/search?q=%22askem.com%2Fproduct%2Fpdf-fixer%22&type=issues) und Repositories umfassten AskemWidget, askem.com, Askem mit PDF Fixer sowie die Produkt-URL. Kein zuordenbares öffentliches Fixer-Projekt in den geprüften Treffern. Lizenzstatus und private Schnittstellen bleiben offen.

## Widersprüche und ungesicherte Schlüsse

- Die [Analytics-Anleitung](https://askem.com/sv/anvandarguide/sparar-webbanalys-cookies/) beschreibt Browserinformationen und einen serverseitigen Hash. Die [Datenschutzerklärung](https://askem.com/privacy-policy/) nennt zugleich eine für 30 Tage lokal gespeicherte Zufallskennung. Nach Version, Modul, Konfiguration, Zweck und Fristen fragen. Über Hash-Eingaben, Rotation, IP-Protokollierung und Einwilligung lässt sich keine allgemeine Aussage treffen. Die Redaktion bei Aalto kann Kommentare nachträglich anonymisieren. Die Reichweite automatischer Bereinigung separat prüfen.
- Marketingauftritt, eingebettetes Widget und Dokumentendienst haben unterschiedliche Vertrauensgrenzen. Hinweise zu Webflow, jQuery, Tag Manager, Fonts, Leadfeeder oder CDN-Anbietern beschreiben allenfalls die Website. Backend, Parser, Modelle und Hostingtopologie bleiben unbekannt. Ein übermittelter pauschaler Sicherheitswert sowie Aussagen zu Headern und Consent sind ohne reproduzierbaren Kontext keine belastbaren Produktbefunde.
- askem.eu, askme.it, askemo.nl, DARPA ASKEM und die MentionsAPI sind hier keine belegten Produktquellen. Daraus abgeleitete Aussagen über Kubernetes, Rancher, eine offene Kontakt-API oder ein Ereignis namens ask.completed entfallen.

## Foren und Bewertungen

[Reddit zu Monitoring](https://www.reddit.com/r/accessibility/comments/1n0dke4/best_accessibility_monitoring_tool_to_use/) und [Scanning](https://www.reddit.com/r/accessibility/comments/1o9b1lw/recommended_accessibility_scanning_services_that/) liefern Vergleichskontext. Gezielte Suchen nach PDF Fixer auf Reddit, WebAIM, PDF Association und Hacker News ergaben keinen nachvollziehbaren Test mit Original und Ausgabe. Die [G2-Bewertung von Januar 2024](https://www.g2.com/products/askem/reviews) beschreibt Feedback und Einrichtung. [Capterra](https://www.capterra.com/p/166061/React-Share/) behandelt Content Analytics.

PDF-spezifische Einträge existieren, darunter [iTechGuides](https://www.itechguides.com/products/askem-pdf-fixer/), [TechYorker](https://techyorker.com/products/askem-pdf-fixer/) und [MobilesTalk](https://mobilestalk.net/software/askem-pdf-fixer/review/). Aus dem gesichteten Material liess sich keine unabhängige Prüfung mit Dateien, Regelprotokoll und Screenreader-Aufgabe reproduzieren. Eine belastbare Referenz wäre eine Redaktion, die bereits einen Bestand publiziert und erneut geprüft hat.
