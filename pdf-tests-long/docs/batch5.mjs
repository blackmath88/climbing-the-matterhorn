// Batch 5: Docs 15–18
// doc-15: Social Services Report 2026 (de-CH, inherited-gov-cms)
// doc-16: Climate Strategy 2035 (de-CH + fr-CH, objstm-inherited-hybrid, long ~12-14 pages)
// doc-17: French Energy Grant Form (fr-CH, office-writer)
// doc-18: Italian Municipal Tax Guide (it-CH + de-CH, objstm-indesign)

export function getBatch5Docs() {
  const doc15 = {
    documentId: 'doc-15',
    profile: 'inherited-gov-cms',
    language: 'de-CH',
    title: 'Sozialhilfereport und Integrationsbericht 2026 – Stadt Talbruck',
    shortTitle: 'Sozialhilfereport 2026',
    subtitle: 'Amt für Wohnen und Soziales · Fallzahlen, Arbeitsintegration, Jugendhilfe und Finanzierungsübersicht',
    authority: 'Stadt Talbruck · Amt für Wohnen und Soziales',
    docCode: 'SOZ-2026-15',
    accentColor: [0.36, 0.24, 0.44],
    crestAlt: 'Wappen der Stadt Talbruck in Pflaumenblau mit weisser Brücke und goldenem Stern',
    mistakes: [
      {
        id: 'm15-art',
        condition: '01-002',
        where: 'Im Kapitel Arbeitsintegration ist der zentrale Absatz zur Vermittlungsquote fälschlich als Artifact markiert.',
        why: 'Realer inhaltlicher Fliesstext wurde in einen Artifact-Block statt in ein Struktur-Tag gesetzt.',
        readerImpact: 'Screenreader lassen die Ergebnisse der beruflichen Integrationsprogramme aus.',
        acceptAlso: [],
      },
      {
        id: 'm15-uaid',
        condition: '06-002',
        where: 'Im XMP-Metadatenstrom fehlt der Eintrag pdfuaid:part.',
        why: 'Die XMP-Metadaten des Katalogs enthalten keine PDF/UA-Kennung.',
        readerImpact: 'Prüf- und Lesesoftware erkennt das Dokument nicht als PDF/UA-konform.',
        acceptAlso: [],
      },
      {
        id: 'm15-act',
        condition: '13-005',
        where: 'Das Balkendiagramm zu den Sozialhilfefällen nach Haushaltstyp verwendet ActualText statt Alt.',
        why: 'Ein Figure-Element mit beschreibendem Grafiktext trägt ActualText anstelle von Alt.',
        readerImpact: 'Assistive Technologien behandeln die Bildbeschreibung als wörtliche Zeichenfolge statt als Bildalternative.',
        acceptAlso: ['13-004'],
      },
      {
        id: 'm15-th',
        condition: '15-002',
        where: 'In der Kennzahlentabelle 2022–2026 ist die erste Spaltenüberschrift als TD statt als TH ausgezeichnet.',
        why: 'Die Spaltenkopfzeile in Spalte 1 trägt ein TD-Tag statt TH mit Scope Column.',
        readerImpact: 'Beim Navigieren in der ersten Tabellenspalte fehlt die Spaltenüberschrift.',
        acceptAlso: ['01-006'],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Inhaltsverzeichnis',
        items: [
          { title: '1. Entwicklung der Sozialhilfequote 2022–2026', targetId: 'd15-1' },
          { title: '2. Haushaltstypen und Unterstützungsdauer', targetId: 'd15-2' },
          { title: '3. Berufliche und soziale Integrationsprogramme', targetId: 'd15-3' },
          { title: '4. Jugendhilfe, Schuldenberatung und Prävention', targetId: 'd15-4' },
          { title: '5. Ausblick und Schwerpunkte 2027', targetId: 'd15-5' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd15-1', text: '1. Entwicklung der Sozialhilfequote 2022–2026' },
      {
        type: 'paragraph',
        text: 'Im Berichtsjahr 2026 erhielten in der Stadt Talbruck 454 Personen in 268 Dossiers wirtschaftliche Sozialhilfe nach den Richtlinien der Schweizerischen Konferenz für Sozialhilfe (SKOS). Die Sozialhilfequote betrug 2,4 Prozent und blieb damit gegenüber dem Vorjahr stabil.',
        footnote: {
          mark: '¹',
          text: 'Die Berechnung entspricht der Methodik des Bundesamtes für Statistik (Verhältnis der unterstützten Personen zur ständigen Wohnbevölkerung).',
        },
      },
      {
        type: 'table',
        mistakeId: 'm15-th',
        caption: 'Tabelle 1: Kernkennzahlen der Sozialhilfe Stadt Talbruck 2022 bis 2026',
        headers: ['Kennzahl', '2022', '2023', '2024', '2025', '2026'],
        colWidths: [0.35, 0.13, 0.13, 0.13, 0.13, 0.13],
        rightAlignCols: [1, 2, 3, 4, 5],
        hasRowHeaders: true,
        rows: [
          ['Unterstützte Dossiers', '284', '279', '272', '266', '268'],
          ['Unterstützte Personen', '488', '476', '462', '451', '454'],
          ['Sozialhilfequote (%)', '2,7%', '2,6%', '2,5%', '2,4%', '2,4%'],
          ['Nettoaufwand (TCHF)', '4’920', '4’810', '4’740', '4’690', '4’760'],
          ['Abgeschlossene Dossiers', '96', '104', '101', '98', '106'],
          ['Erfolgreiche Arbeitsintegration', '41', '46', '48', '49', '52'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd15-2', text: '2. Haushaltstypen und Unterstützungsdauer' },
      {
        type: 'paragraph',
        text: 'Über die Hälfte der unterstützten Dossiers entfällt auf Einpersonenhaushalte (54 Prozent), gefolgt von Alleinerziehenden mit minderjährigen Kindern (24 Prozent). Die mittlere Bezugsdauer sank dank rascher Erstberatung auf 14,8 Monate.',
      },
      {
        type: 'chart',
        chartType: 'bar',
        mistakeId: 'm15-act',
        height: 170,
        title: 'Unterstützte Dossiers 2026 nach Haushaltstyp (Anzahl)',
        unit: 'Dossiers',
        bars: [
          { label: '1 Person', value: 145, color: [0.36, 0.24, 0.44] },
          { label: 'Alleinerz.', value: 64, color: [0.22, 0.42, 0.56] },
          { label: 'Paare/Kind', value: 38, color: [0.24, 0.52, 0.38] },
          { label: 'Paare o.K.', value: 21, color: [0.58, 0.52, 0.62] },
        ],
        maxValue: 160,
        alt: 'Balkendiagramm der 268 Sozialhilfedossiers 2026 nach Haushaltstyp: Einpersonenhaushalte 145, Alleinerziehende 64, Paare mit Kindern 38 und Paare ohne Kinder 21 Dossiers.',
        caption: 'Abbildung 1: Verteilung der unterstützten Dossiers im Jahr 2026 nach Haushaltsform.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd15-3', text: '3. Berufliche und soziale Integrationsprogramme' },
      {
        type: 'paragraph',
        mistakeId: 'm15-art',
        text: 'Im Berichtsjahr nahmen 114 Klientinnen und Klienten an massgeschneiderten Sprachkursen, Bewerbungscoachings oder Einsatzprogrammen in lokalen Gewerbe- und Forstbetrieben teil. 52 Personen schlossen ihre Unterstützung dank einer nachhaltigen Anstellung im ersten Arbeitsmarkt erfolgreich ab.',
      },
      {
        type: 'twoColumns',
        leftTitle: 'Programm «Startklar» für junge Erwachsene',
        leftText: 'Junge Erwachsene zwischen 18 und 25 Jahren ohne Berufsabschluss erhalten ein intensives Mentoring sowie Unterstützung bei der Lehrstellensuche. 14 von 17 Teilnehmenden traten im August 2026 eine berufliche Grundbildung an.',
        rightTitle: 'Kooperation mit lokalem Gewerbe',
        rightText: 'Neunzehn Betriebe aus Talbruck und dem Bezirk Felsberg stellten Praktikums- und Schnupperplätze in Logistik, Gastronomie, Pflege und Unterhalt bereit und trugen wesentlich zur tiefen Langzeitquote bei.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd15-4', text: '4. Jugendhilfe, Schuldenberatung und Prävention' },
      {
        type: 'paragraph',
        text: 'Die kommunale Budget- und Schuldenberatung führte 186 vertrauliche Erstgespräche durch. Durch frühzeitige Sanierungspläne und Mietzinsbeiträge konnten in 34 Fällen drohende Wohnungskündigungen und ein Sozialhilfebezug abgewendet werden.',
      },
      {
        type: 'sideBox',
        icon: 'info',
        iconAlt: 'Informationssymbol Beratungsstelle',
        title: 'Niederschwellige Budgetberatung',
        text: 'Die Budget- und Schuldenberatung der Stadt Talbruck ist für alle Einwohnerinnen und Einwohner kostenlos und unterliegt der strengen Schweigepflicht. Terminvereinbarung im Stadthaus Süd oder online.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd15-5', text: '5. Ausblick und Schwerpunkte 2027' },
      {
        type: 'list',
        ordered: false,
        items: [
          'Ausbau der digitalen Selbstauskunft für Mietzinsbeiträge und individuelle Prämienverbilligung.',
          'Vertiefung der Zusammenarbeit zwischen Sozialdienst, RAV Felsberg und der Berufsbildungsstelle.',
          'Pilotprojekt «Nachbarschaftshilfe Oberfeld» zur Entlastung alleinerziehender Eltern.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Statistische Zeitreihen und Beratungsangebote sind im Sozialportal publiziert:',
        link: {
          label: 'https://stadt-talbruck.example/soziales/report-2026',
          uri: 'https://stadt-talbruck.example/soziales/report-2026',
          contents: 'Sozialhilfereport 2026 der Stadt Talbruck online öffnen',
        },
      },
    ],
  };

  // doc-16: Long Climate Strategy 2035 (~12 pages!)
  const doc16 = {
    documentId: 'doc-16',
    profile: 'objstm-inherited-hybrid',
    language: 'de-CH',
    title: 'Klimastrategie 2035 – Netto-Null-Absenkpfad der Stadt Talbruck',
    shortTitle: 'Klimastrategie 2035 – Stadt Talbruck',
    subtitle: 'Departement Bau, Verkehr und Umwelt · Massnahmenplan Energie, Mobilität, Gebäude und Klimaanpassung',
    authority: 'Stadt Talbruck · Umwelt- und Energieamt',
    docCode: 'KLIMA-2035-16',
    accentColor: [0.12, 0.44, 0.32],
    crestAlt: 'Wappen der Stadt Talbruck in Smaragdgrün mit weisser Brücke und goldenem Stern',
    bannerArtifactMistakeId: 'm16-art1',
    headerMistakePage: 8,
    headerMistakeId: 'm16-hdr1',
    mistakes: [
      {
        id: 'm16-art1',
        condition: '01-001',
        where: 'Auf Seite 1 ist die dekorative Hintergrundfläche des Titelbanners als P-Tag statt als Artifact ausgezeichnet.',
        why: 'Rein visuelle Layout-Elemente sind als realer Inhalt im Strukturbaum getaggt.',
        readerImpact: 'Screenreader melden ein inhaltsleeres Absatz-Element vor dem Dokumenttitel.',
        acceptAlso: [],
      },
      {
        id: 'm16-tbl',
        condition: '09-004',
        where: 'In der Massnahmen-Tabelle im Kapitel 5 fehlen in der ersten Datenzeile die umschliessenden TR-Tags.',
        why: 'Die Zellen liegen direkt unter TBody und verletzen ISO 32000-1 Tabelle 337.',
        readerImpact: 'Assistive Technologien können die erste Zeile nicht korrekt als Tabellenzeile erkennen.',
        acceptAlso: [],
      },
      {
        id: 'm16-cap',
        condition: '13-003',
        where: 'Die Bildunterschrift zum Liniendiagramm des CO2-Absenkpfads ist als P statt als Caption getaggt.',
        why: 'Die Abbildungslegende trägt kein Caption-Strukturelement.',
        readerImpact: 'Screenreader ordnen die Legende nicht semantisch als Beschriftung der Grafik zu.',
        acceptAlso: ['01-006'],
      },
      {
        id: 'm16-hskip',
        condition: '14-003',
        where: 'Im Kapitel 3 überspringt die Unterüberschrift «3.1 Fernwärme und Wärmepumpen» eine Gliederungsebene.',
        why: 'Auf H2 folgt unmittelbar H4 ohne dazwischenliegendes H3.',
        readerImpact: 'Beim Navigieren nach Überschriften entsteht eine irreführende Lücke in der Dokumenthierarchie.',
        acceptAlso: ['01-006'],
      },
      {
        id: 'm16-hdr1',
        condition: '18-001',
        where: 'Auf Seite 8 ist die laufende Seitenkopfzeile als realer Absatz P statt als Paginierungs-Artefakt getaggt.',
        why: 'Die wiederholte Kopfzeile erscheint im normalen Lesefluss des Strukturbaums.',
        readerImpact: 'Beim Vorlesen über den Seitenumbruch unterbricht der Dokumenttitel den laufenden Abschnitt.',
        acceptAlso: ['01-001'],
      },
      {
        id: 'm16-tounicode',
        condition: '31-028',
        char: 'ä',
        where: 'In der ToUnicode-CMap der Schrift NoticeLab-Regular verweist das Zeichen «ä» auf den Nullwert U+0000.',
        why: 'Ein Eintrag der ToUnicode-CMap besitzt den unzulässigen Unicode-Wert 0.',
        readerImpact: 'Wörter wie «Wärme», «Gebäude» oder «Massnahmenpläne» verlieren beim Vorlesen und Kopieren das «ä».',
        acceptAlso: ['10-001'],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Inhaltsverzeichnis Klimastrategie 2035',
        items: [
          { title: '1. Ausgangslage und Treibhausgasbilanz Talbruck', targetId: 'd16-1' },
          { title: '2. Netto-Null-Absenkpfad 2025–2040', targetId: 'd16-2' },
          { title: '3. Handlungsfeld Gebäude und Wärmeversorgung', targetId: 'd16-3' },
          { title: '4. Handlungsfeld Strom, Photovoltaik und Speicher', targetId: 'd16-4' },
          { title: '5. Handlungsfeld Mobilität und Logistik', targetId: 'd16-5' },
          { title: '6. Klimaanpassung, Schwammstadt und Hitzeminderung', targetId: 'd16-6' },
          { title: '7. Vorbildfunktion der Stadtverwaltung', targetId: 'd16-7' },
          { title: '8. Massnahmenkatalog, Finanzierung und Monitoring', targetId: 'd16-8' },
          { title: '9. Synthèse de la stratégie climatique (Français)', targetId: 'd16-9' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-1', text: '1. Ausgangslage und Treibhausgasbilanz Talbruck' },
      {
        type: 'paragraph',
        text: 'Die Stadt Talbruck verpflichtet sich, die direkten Treibhausgasemissionen auf dem Gemeindegebiet bis zum Jahr 2035 um mindestens 65 Prozent gegenüber 2020 zu senken und bis spätestens 2040 Netto-Null zu erreichen. Für die eigene Stadtverwaltung gilt das Netto-Null-Ziel bereits ab dem Jahr 2035.',
        footnote: {
          mark: '¹',
          text: 'Die Bilanzierung folgt dem Territorialprinzip nach dem Standard der Energiestadt Schweiz (Scope 1 und 2).',
        },
      },
      {
        type: 'chart',
        chartType: 'stacked',
        height: 84,
        title: 'Territoriale CO2-Emissionen Talbruck 2025 nach Sektoren (Total 74’200 t CO2eq)',
        segments: [
          { label: 'Gebäudewärme', value: 44, color: [0.12, 0.44, 0.32] },
          { label: 'Verkehr', value: 33, color: [0.18, 0.42, 0.56] },
          { label: 'Gewerbe/Ind.', value: 16, color: [0.50, 0.54, 0.60] },
          { label: 'Landw./Abfall', value: 7, color: [0.74, 0.58, 0.24] },
        ],
        alt: 'Gestapeltes Balkendiagramm der CO2-Emissionen 2025 in Talbruck: Gebäudewärme 44 Prozent, Verkehr 33 Prozent, Gewerbe und Industrie 16 Prozent sowie Landwirtschaft und Abfall 7 Prozent.',
        caption: 'Abbildung 1: Sektorale Aufteilung der direkten Treibhausgasemissionen auf dem Gebiet der Stadt Talbruck 2025.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-2', text: '2. Netto-Null-Absenkpfad 2025–2040' },
      {
        type: 'paragraph',
        text: 'Der verbindliche Absenkpfad sieht Zwischenziele alle fünf Jahre vor. Der grösste kurzfristige Hebel liegt im Ersatz fossiler Öl- und Gasheizungen durch das kommunale Fernwärmenetz sowie Wärmepumpen, gefolgt von der Elektrifizierung des Personen- und Lieferverkehrs.',
      },
      {
        type: 'chart',
        chartType: 'line',
        captionMistakeId: 'm16-cap',
        height: 175,
        title: 'CO2-Absenkpfad Stadt Talbruck 2020–2040 (in Tausend Tonnen CO2eq)',
        unit: 'kt CO2eq',
        labels: ['2020', '2025', '2030', '2035', '2040'],
        minValue: 0,
        maxValue: 90,
        series: [
          { name: 'Zielpfad Netto-Null', values: [84, 74, 48, 26, 6], color: [0.12, 0.44, 0.32] },
          { name: 'Referenz ohne Massnahmen', values: [84, 74, 68, 62, 57], color: [0.64, 0.26, 0.24] },
        ],
        alt: 'Liniendiagramm des CO2-Absenkpfads von 2020 bis 2040: Der Zielpfad sinkt von 84 kt im Jahr 2020 auf 26 kt im Jahr 2035 und 6 kt Restemissionen im Jahr 2040, während der Referenzpfad bei 57 kt verbleibt.',
        caption: 'Abbildung 2: Vergleich des kommunalen Netto-Null-Zielpfads mit der Referenzentwicklung ohne zusätzliche Massnahmen.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-3', text: '3. Handlungsfeld Gebäude und Wärmeversorgung' },
      {
        type: 'heading',
        level: 3,
        mistakeId: 'm16-hskip',
        text: '3.1 Fernwärme und Wärmepumpen',
      },
      {
        type: 'paragraph',
        text: 'Die kommunale Energieplanung teilt das Stadtgebiet in klare Wärmeversorgungszonen ein. In den dicht bebauten Quartieren Altstadt, Mühlbach, Lindenhof und Sonnenberg bauen die Werkbetriebe den Wärmeverbund aus regionalen Holzschnitzeln und Abwärme aus der Abwasserreinigungsanlage bis 2032 auf eine Anschlussleistung von 18 MW aus.',
      },
      {
        type: 'paragraph',
        text: 'In den locker bebauten Wohnzonen Oberfeld und Nordquartier unterstützt die Stadt den Ersatz fossiler Heizungen durch Erdsonden- oder leise Luft-Wasser-Wärmepumpen mit kostenlosen Erstberatungen und ergänzenden Förderbeiträgen.',
      },
      {
        type: 'sideBox',
        icon: 'building',
        iconAlt: 'Gebäudesymbol für Energieberatung',
        title: 'Kostenlose Impulsberatung «erneuerbar heizen»',
        text: 'Eigentümerschaften von Liegenschaften mit über zehnjährigen Öl- oder Gasheizungen erhalten über das Umweltamt eine kostenlose Vor-Ort-Beratung mit Wirtschaftlichkeitsvergleich.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-4', text: '4. Handlungsfeld Strom, Photovoltaik und Speicher' },
      {
        type: 'paragraph',
        text: 'Das Solarkataster der Stadt Talbruck weist ein wirtschaftlich nutzbares Dachflächenpotenzial von rund 42 GWh pro Jahr aus; davon sind Ende 2026 knapp 19 Prozent erschlossen. Bis 2035 soll die lokale Solarstromproduktion verdreifacht werden.',
      },
      {
        type: 'list',
        ordered: false,
        items: [
          'Vollständige Ausrüstung aller geeigneten städtischen Dächer (Schulen, Werkhof, Sporthallen) bis 2029.',
          'Vereinfachtes digitales Meldeverfahren für Dach- und Fassaden-Photovoltaikanlagen innert 15 Tagen.',
          'Förderung von Zusammenschlüssen zum Eigenverbrauch (ZEV) und lokalen Elektrizitätsgemeinschaften in Mehrfamilienhäusern.',
          'Aufbau von drei Quartier-Batteriespeichern zur Netzstabilisierung bei Mittagsspitzen.',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-5', text: '5. Handlungsfeld Mobilität und Logistik' },
      {
        type: 'paragraph',
        text: 'Im Verkehrssektor setzt die Stadt Talbruck auf die konsequente Kombination aus dichtem Elektrobus-Takt, sicheren Velorouten, flächendeckenden Ladeinfrastrukturen und einer emissionsfreien städtischen Fahrzeugflotte.',
      },
      {
        type: 'table',
        mistakeId: 'm16-tbl',
        caption: 'Tabelle 1: Schlüsselmassnahmen im Bereich Mobilität und Logistik 2027–2035',
        headers: ['Massnahme', 'Zielhorizont', 'CO2-Reduktion/Jahr', 'Zuständigkeit'],
        colWidths: [0.40, 0.16, 0.22, 0.22],
        rightAlignCols: [2],
        hasRowHeaders: true,
        rows: [
          ['Vollständige Elektrifizierung Stadtbus VBT', '2028', '1’450 t CO2eq', 'Verkehrsbetriebe'],
          ['Ausbau 4 Velohauptachsen & Velostation', '2031', '920 t CO2eq', 'Tiefbauamt'],
          ['80 öffentliche Schnell- und Quartierladepunkte', '2030', '2’100 t CO2eq', 'Werkbetriebe'],
          ['Umstellung Werkhof- und Sammelfahrzeuge', '2032', '640 t CO2eq', 'Werkbetriebe'],
          ['Mikro-Hub für emissionsfreie Innenstadtlogistik', '2029', '380 t CO2eq', 'Stadtplanung'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-6', text: '6. Klimaanpassung, Schwammstadt und Hitzeminderung' },
      {
        type: 'paragraph',
        text: 'Neben dem Klimaschutz bereitet sich Talbruck gezielt auf häufigere Hitzetage und Starkregenereignisse vor. Neue Strassen- und Platzsanierungen werden konsequent nach dem Schwammstadt-Prinzip geplant, sodass Regenwasser vor Ort versickert und Baumstandorte mit ausreichend Wurzelraum versorgt werden.',
      },
      {
        type: 'twoColumns',
        leftTitle: 'Hitzeminderung in Quartieren',
        leftText: 'Bis 2035 pflanzt das Stadtgrünamt 350 zusätzliche hitzeresistente Stadtbäume, entsiegelt 4’500 Quadratmeter öffentliche Park- und Pausenplatzflächen und errichtet acht neue Trinkbrunnen.',
        rightTitle: 'Starkregenschutz und Rückhalt',
        rightText: 'Rückhaltebecken am Mühlbach und begrünte Retentionsmulden im Quartier Oberfeld schützen Siedlungsgebiete vor Oberflächenabfluss bei Gewittern mit über 40 mm Niederschlag pro Stunde.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-7', text: '7. Vorbildfunktion der Stadtverwaltung' },
      {
        type: 'paragraph',
        text: 'Sämtliche 24 stadteigenen Liegenschaften werden bis 2033 fossilfrei beheizt und nach dem Standard Minergie-P-Eco saniert. Bei öffentlichen Beschaffungen gelten verbindliche Nachhaltigkeits- und Kreislaufwirtschaftskriterien mit einem Mindestgewicht von 10 Prozent.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd16-8', text: '8. Massnahmenkatalog, Finanzierung und Monitoring' },
      {
        type: 'paragraph',
        text: 'Der Stadtrat erstattet dem Gemeinderat alle zwei Jahre einen öffentlichen Klimamonitoring-Bericht mit aktualisierten Emissionsdaten, Projektfortschritten und Fördermittelabrechnung. Der kommunale Energiefonds wird für den Zeitraum 2027–2035 mit jährlich CHF 1,2 Mio. dotiert.',
        footnote: {
          mark: '²',
          text: 'Die Mittel des Energiefonds stammen aus der Konzessionsabgabe Strom sowie einem jährlichen Beitrag der Erfolgsrechnung.',
        },
      },

      { type: 'pageBreak' },
      { type: 'section' },
      { type: 'heading', level: 2, id: 'd16-9', lang: 'fr-CH', text: '9. Synthèse de la stratégie climatique (Français)' },
      {
        type: 'paragraph',
        lang: 'fr-CH',
        text: 'La Stratégie climatique 2035 engage la Ville de Talbruck à réduire de 65 pour cent ses émissions directes de gaz à effet de serre d’ici 2035 et à atteindre la neutralité carbone en 2040. Les axes prioritaires portent sur le réseau de chauffage à distance, le triplement de la production solaire, l’électrification des bus municipaux et la végétalisation des espaces publics.',
      },
      { type: 'section' },
      {
        type: 'paragraph',
        text: 'Die vollständigen Fachgrundlagen und das Solarkataster sind online einsehbar:',
        link: {
          label: 'https://stadt-talbruck.example/umwelt/klimastrategie-2035',
          uri: 'https://stadt-talbruck.example/umwelt/klimastrategie-2035',
          contents: 'Klimastrategie 2035 und Solarkataster der Stadt Talbruck öffnen',
        },
      },
    ],
  };

  const doc17 = {
    documentId: 'doc-17',
    profile: 'office-writer',
    language: 'fr-CH',
    title: 'Formulaire de demande de subvention énergétique – Ville de Talbruck',
    shortTitle: 'Subvention énergétique Talbruck',
    subtitle: 'Fonds communal de l’énergie · Remplacement de chauffage, isolation thermique et installations solaires',
    authority: 'Ville de Talbruck · Office de l’énergie',
    docCode: 'ENER-2026-17',
    accentColor: [0.16, 0.44, 0.36],
    crestAlt: 'Armoiries de la Ville de Talbruck en vert foncé avec pont blanc et étoile dorée',
    mistakes: [
      {
        id: 'm17-ddt',
        condition: '07-001',
        where: 'La clé DisplayDocTitle est absente du dictionnaire ViewerPreferences du catalogue.',
        why: 'Le document ne demande pas au lecteur PDF d’afficher le titre du document dans la barre de fenêtre.',
        readerImpact: 'Les utilisateurs voient un nom de fichier aléatoire au lieu du titre du formulaire.',
        acceptAlso: [],
      },
      {
        id: 'm17-tabs',
        condition: '28-008',
        where: 'Sur la page contenant les champs du propriétaire, l’entrée /Tabs est manquante.',
        why: 'Une page comportant des annotations de formulaire n’indique pas /Tabs /S.',
        readerImpact: 'La navigation au clavier entre les champs peut ne pas suivre l’ordre logique du document.',
        acceptAlso: [],
      },
      {
        id: 'm17-form',
        condition: '28-010',
        where: 'La case à cocher « Confirmation de dépôt avant travaux » n’est pas imbriquée dans une balise Form.',
        why: 'L’annotation Widget n’est liée à aucun élément structurel Form via OBJR.',
        readerImpact: 'La case obligatoire n’apparaît pas à sa place dans l’arbre de balises.',
        acceptAlso: ['28-001'],
      },
      {
        id: 'm17-link',
        condition: '28-012',
        where: 'Le lien vers le règlement du Fonds communal de l’énergie ne contient pas de description dans Contents.',
        why: 'L’annotation Link est dépourvue de l’entrée Contents.',
        readerImpact: 'Les lecteurs d’écran n’annoncent pas de texte alternatif décrivant la destination du lien.',
        acceptAlso: ['28-004'],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Contenu du dossier de demande',
        items: [
          { title: '1. Mesures subventionnées et montants 2026/27', targetId: 'd17-1' },
          { title: '2. Conditions d’octroi et pièces justificatives', targetId: 'd17-2' },
          { title: '3. Partie A : Coordonnées du propriétaire et du bâtiment', targetId: 'd17-3' },
          { title: '4. Partie B : Détails du projet énergétique et signature', targetId: 'd17-4' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd17-1', text: '1. Mesures subventionnées et montants 2026/27' },
      {
        type: 'paragraph',
        text: 'Le Fonds communal de l’énergie de la Ville de Talbruck complète les subventions du Programme Bâtiments du canton de Felsberg afin d’accélérer la sortie des énergies fossiles et l’amélioration thermique des bâtiments existants.',
        footnote: {
          mark: '¹',
          text: 'La demande doit impérativement être déposée et approuvée avant le début des travaux.',
        },
      },
      {
        type: 'table',
        caption: 'Tableau 1 : Barème des contributions communales par mesure (cumulables avec le canton)',
        headers: ['Mesure énergétique', 'Forfait de base', 'Complément', 'Plafond'],
        colWidths: [0.38, 0.20, 0.22, 0.20],
        rightAlignCols: [1, 3],
        hasRowHeaders: true,
        rows: [
          ['Raccordement au chauffage à distance', 'CHF 3’500', '+CHF 120 / kW', 'CHF 12’000'],
          ['Pompe à chaleur géothermique (sonde)', 'CHF 4’000', '+CHF 150 / kW', 'CHF 14’000'],
          ['Pompe à chaleur air-eau silencieuse', 'CHF 2’200', '+CHF 80 / kW', 'CHF 7’500'],
          ['Isolation complète toiture ou façade', 'CHF 1’500', '+CHF 25 / m²', 'CHF 10’000'],
          ['Installation photovoltaïque >= 10 kWc', 'CHF 1’200', '+CHF 150 / kWc', 'CHF 6’000'],
          ['Borne de recharge bidirectionnelle', 'CHF 800', 'Par point de charge', 'CHF 3’200'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd17-2', text: '2. Conditions d’octroi et pièces justificatives' },
      {
        type: 'list',
        ordered: true,
        numbering: 'Decimal',
        items: [
          'Le bâtiment doit être situé sur le territoire de la commune de Talbruck et construit avant 2010.',
          'Joindre le devis détaillé d’une entreprise qualifiée ainsi que le justificatif de demande cantonale.',
          'La promesse de subvention reste valable deux ans à compter de la décision de l’Office de l’énergie.',
          'Le versement intervient dans les 30 jours suivant la réception du procès-verbal de mise en service et des factures acquittées.',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd17-3', text: '3. Partie A : Coordonnées du propriétaire et du bâtiment' },
      {
        type: 'paragraph',
        text: 'Veuillez indiquer les coordonnées complètes du propriétaire ou de l’administration de PPE ainsi que le numéro de parcelle.',
      },
      {
        type: 'form',
        tabsMistakeId: 'm17-tabs',
        fields: [
          { type: 'text', name: 'prop_nom', label: 'Nom et prénom / PPE :', tooltip: 'Saisir le nom du propriétaire ou de la PPE' },
          { type: 'text', name: 'prop_adresse', label: 'Adresse du bâtiment :', tooltip: 'Rue et numéro du bâtiment concerné à Talbruck' },
          { type: 'text', name: 'prop_parcelle', label: 'Numéro de parcelle :', tooltip: 'Numéro cadastral de la parcelle au registre foncier' },
          { type: 'text', name: 'prop_email', label: 'Adresse e-mail :', tooltip: 'Adresse e-mail pour la décision de subvention' },
          { type: 'text', name: 'prop_iban', label: 'IBAN pour versement :', tooltip: 'Numéro IBAN suisse pour le paiement de la subvention' },
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd17-4', text: '4. Partie B : Détails du projet énergétique et signature' },
      {
        type: 'paragraph',
        text: 'Décrivez la mesure envisagée, la puissance installée et le montant estimé selon le devis joint.',
      },
      {
        type: 'form',
        fields: [
          { type: 'text', name: 'proj_mesure', label: 'Type de mesure :', tooltip: 'Indiquer le type de mesure, par exemple pompe à chaleur ou solaire' },
          { type: 'text', name: 'proj_devis', label: 'Montant du devis (CHF) :', tooltip: 'Coût total TTC selon le devis annexé' },
          { type: 'text', name: 'proj_debut', label: 'Date prévue des travaux :', tooltip: 'Mois et année prévus pour le début des travaux' },
          {
            type: 'checkbox',
            name: 'proj_avant',
            label: 'Travaux non débutés :',
            tooltip: 'Cocher pour confirmer que les travaux n’ont pas encore commencé',
            mistakeId: 'm17-form',
          },
        ],
      },
      {
        type: 'paragraph',
        text: 'Le règlement complet du Fonds communal de l’énergie est consultable en ligne :',
        link: {
          label: 'https://stadt-talbruck.example/energie/subventions-2026',
          uri: 'https://stadt-talbruck.example/energie/subventions-2026',
          contents: 'Ouvrir le règlement des subventions énergétiques de la Ville de Talbruck',
          mistakeId: 'm17-link',
        },
      },
    ],
  };

  const doc18 = {
    documentId: 'doc-18',
    profile: 'objstm-indesign',
    language: 'it-CH',
    title: 'Guida alle imposte comunali 2026/27 – Città di Talbruck',
    shortTitle: 'Guida imposte comunali 2026/27',
    subtitle: 'Ufficio imposte Talbruck · Moltiplicatore, scadenze, deduzioni e pagamenti rateali · Mit deutschem Glossar',
    authority: 'Città di Talbruck · Ufficio imposte',
    docCode: 'IMP-2026-18',
    accentColor: [0.22, 0.34, 0.50],
    crestAlt: 'Stemma della Città di Talbruck in blu acciaio con ponte bianco e stella dorata',
    mistakes: [
      {
        id: 'm18-untag',
        condition: '01-005',
        where: 'Nel capitolo sulle scadenze il paragrafo sugli interessi di ritardo non è né taggato né marcato come Artifact.',
        why: 'Gli operatori di testo si trovano fuori da qualsiasi blocco BDC/BMC nello stream di pagina.',
        readerImpact: 'Gli screen reader possono saltare completamente l’informazione sul tasso di interesse.',
        acceptAlso: [],
      },
      {
        id: 'm18-title',
        condition: '06-004',
        badTitle: 'Dokument1',
        where: 'Il campo dc:title nei metadati XMP riporta il segnaposto generico «Dokument1».',
        why: 'dc:title non identifica in modo chiaro la guida alle imposte comunali.',
        readerImpact: 'Nella barra della finestra e negli elenchi di ricerca il documento appare semplicemente come «Dokument1».',
        acceptAlso: [],
      },
      {
        id: 'm18-nolang',
        condition: '11-001',
        where: 'Nel catalogo del documento manca la chiave /Lang per la lingua principale.',
        why: 'La lingua naturale del contenuto di pagina non può essere determinata dal catalogo.',
        readerImpact: 'Le tecnologie assistive non attivano automaticamente la pronuncia italiana.',
        acceptAlso: ['11-006'],
      },
      {
        id: 'm18-list',
        condition: '16-003',
        where: 'L’elenco delle deduzioni fiscali principali è taggato come semplici paragrafi P invece di una lista L.',
        why: 'Gli elementi puntati non sono strutturati con L, LI, Lbl e LBody.',
        readerImpact: 'Lo screen reader non annuncia la presenza di un elenco né il numero di deduzioni.',
        acceptAlso: ['01-006'],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Sommario della guida fiscale',
        items: [
          { title: '1. Moltiplicatore comunale e imposta di culto 2026/27', targetId: 'd18-1' },
          { title: '2. Scadenze di pagamento, acconti e interessi', targetId: 'd18-2' },
          { title: '3. Principali deduzioni ammesse nella dichiarazione', targetId: 'd18-3' },
          { title: '4. Richiesta di proroga e pagamento rateale', targetId: 'd18-4' },
          { title: '5. Glossario tedesco-italiano dei termini fiscali', targetId: 'd18-5' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd18-1', text: '1. Moltiplicatore comunale e imposta di culto 2026/27' },
      {
        type: 'paragraph',
        text: 'Per gli anni fiscali 2026 e 2027 il Consiglio comunale della Città di Talbruck ha confermato il moltiplicatore dell’imposta comunale al 104 per cento dell’imposta statale semplice del Cantone di Felsberg. La stabilità fiscale permette di finanziare scuole, infrastrutture e servizi sociali senza aumentare il carico sui contribuenti.',
        footnote: {
          mark: '¹',
          text: 'Base legale: Legge tributaria del Cantone di Felsberg (LT 631.1) e decreto del Consiglio comunale del 17 settembre 2026.',
        },
      },
      {
        type: 'table',
        caption: 'Tabella 1: Confronto del carico fiscale stimato (imposta cantonale + comunale, senza culto, in CHF)',
        headers: ['Reddito imponibile', 'Persona sola', 'Coniugi senza figli', 'Famiglia (2 figli)'],
        colWidths: [0.31, 0.23, 0.23, 0.23],
        rightAlignCols: [1, 2, 3],
        hasRowHeaders: true,
        rows: [
          ['CHF 45’000', '4’120', '2’380', '1’140'],
          ['CHF 65’000', '7’450', '4’690', '2’890'],
          ['CHF 90’000', '12’280', '8’410', '6’120'],
          ['CHF 120’000', '18’640', '13’520', '10’840'],
          ['CHF 160’000', '27’890', '21’180', '18’050'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd18-2', text: '2. Scadenze di pagamento, acconti e interessi' },
      {
        type: 'paragraph',
        text: 'Le fatture provvisorie vengono inviate nel mese di febbraio in tre rate con scadenza al 31 maggio, 31 agosto e 30 novembre. Chi versa l’intero importo provvisorio entro il 30 aprile beneficia di un interesse rimunerativo dello 0,75 per cento.',
      },
      {
        type: 'paragraph',
        mistakeId: 'm18-untag',
        text: 'Per i pagamenti effettuati dopo la scadenza del 31 dicembre dell’anno fiscale viene applicato un interesse di ritardo del 4,0 per cento annuo, calcolato pro rata temporis fino al saldo definitivo.',
      },
      {
        type: 'sideBox',
        icon: 'calendar',
        iconAlt: 'Icona calendario fiscale',
        title: 'Termine ordinario di inoltro',
        text: 'La dichiarazione d’imposta 2026 deve essere inoltrata elettronicamente o in forma cartacea entro il 31 marzo 2027. La prima proroga fino al 30 settembre 2027 è gratuita tramite il portale online.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd18-3', text: '3. Principali deduzioni ammesse nella dichiarazione' },
      {
        type: 'paragraph',
        text: 'Nella compilazione della dichiarazione d’imposta verificate di inserire tutte le deduzioni documentate previste dalla legge cantonale:',
      },
      {
        type: 'list',
        ordered: false,
        mistakeId: 'm18-list',
        items: [
          'Spese professionali: abbonamento trasporti pubblici, pasti fuori casa fino a CHF 3’200 e formazione continua fino a CHF 12’000.',
          'Previdenza individuale vincolata (pilastro 3a): fino all’importo massimo federale annuo documentato dall’attestato bancario.',
          'Premi di cassa malati e assicurazioni sociali nei limiti dei forfait cantonali per adulti e figli.',
          'Costi di custodia di figli da parte di terzi (asili nido e mense scolastiche) fino a CHF 10’100 per figlio.',
          'Spese di manutenzione immobiliare e investimenti per il risparmio energetico debitamente fatturati.',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd18-4', text: '4. Richiesta di proroga e pagamento rateale' },
      {
        type: 'paragraph',
        text: 'Se una fattura fiscale definitiva non può essere saldata in un’unica soluzione, l’Ufficio imposte concede piani di pagamento mensili fino a dodici rate. In situazioni di grave disagio finanziario è possibile presentare una domanda motivata di condono fiscale.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd18-5', text: '5. Glossario tedesco-italiano dei termini fiscali' },
      {
        type: 'paragraph',
        text: 'Poiché alcuni moduli cantonali riportano le diciture ufficiali in tedesco, la seguente frase riassume la terminologia di riferimento:',
        inlineSpan: {
          lang: 'de-CH',
          text: 'Steuerfuss (moltiplicatore), Veranlagungsverfügung (decisione di tassazione), Fristerstreckung (proroga), Ratenzahlung (pagamento rateale).',
        },
      },
      {
        type: 'paragraph',
        text: 'Il calcolatore fiscale e il modulo per la proroga online sono disponibili sul portale della città:',
        link: {
          label: 'https://stadt-talbruck.example/finanzen/steuern-it',
          uri: 'https://stadt-talbruck.example/finanzen/steuern-it',
          contents: 'Aprire il portale fiscale della Città di Talbruck in italiano',
        },
      },
    ],
  };

  return [doc15, doc16, doc17, doc18];
}
