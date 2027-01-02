import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { fmtNum } from '../lib/pdf-writer.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc01',
  slug: 'birkental-herbstlager',
  language: 'de',
  title: 'Kreisschule Birkental — Anmeldung zum Herbstlager 2027',
};

const FLAWS = {
  f_14_001: {
    condition: '14-001',
    where: 'Page 2, section heading "Packliste für das Lagerhaus"',
    why: 'The visual section heading is tagged as P instead of H2, breaking heading navigation for assistive technology.',
    repair: 'Change the structure element type from P to H2.',
    personSupplies: 'Heading level H2',
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006', '09-003'],
  },
  f_16_003: {
    condition: '16-003',
    where: 'Page 2, bulleted packing list under "Kleidung und Schuhe"',
    why: 'The visual bulleted list items are tagged as separate P elements instead of a structured L/LI/Lbl/LBody list.',
    repair: 'Wrap the list items in an L structure element with LI, Lbl and LBody children.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_18_001: {
    condition: '18-001',
    where: 'Page 2, top running header bar',
    why: 'The repeated running page header is tagged as real P content instead of being marked as a pagination Header artifact.',
    repair: 'Remove the P tag from the running header and mark it as an Artifact with Type Pagination and Subtype Header.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-001'],
  },
  f_15_003: {
    condition: '15-003',
    where: 'Page 3, daily camp schedule table, column header "Programm"',
    why: 'In a table without Headers/ID associations, the TH cell lacks a Scope attribute.',
    repair: 'Add a Table attribute dictionary with Scope Column to the TH structure element.',
    personSupplies: 'Column',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_005: {
    condition: '28-005',
    where: 'Page 5, medical form text field "Allergien und Medikamente"',
    why: 'The interactive form widget has neither a TU entry nor an Alt description on its enclosing Form element.',
    repair: 'Add a descriptive TU entry to the widget annotation dictionary.',
    personSupplies: 'Allergien und Medikamente des Kindes',
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_28_012: {
    condition: '28-012',
    where: 'Page 6, website link to schule-birkental.example/herbstlager',
    why: 'The Link annotation dictionary omits a Contents alternate description.',
    repair: 'Add a Contents entry to the Link annotation describing the link destination.',
    personSupplies: 'Lagerinformationen der Kreisschule Birkental',
    evidenceNeeded: 'file',
    acceptAlso: ['28-004'],
  },
};

export function buildDoc01(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Kreisschule Birkental, Schulleitung',
    language: 'de',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 54, right: 54 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      parentTreeKids: false,
      inheritedResources: false,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Kreisschule Birkental — Herbstlager 2027',
        rightLabel: 'Elterninformation & Anmeldung',
        footerLeft: 'Schulsekretariat Birkental, Lindenweg 14, 3492 Birkental',
        pageWord: 'Seite',
        ofWord: 'von',
        accentColor: '#1F5A3D',
        flaw18001Key: 'f_18_001',
      }),
  });

  // --- PAGE 1: Official School Letterhead & Introduction ---
  doc.addPage();
  // Letterhead background rectangles (Artifact) + real tagged letterhead text
  doc.drawArtifact((ops) => {
    ops.push(`q ${rgbFill('#1F5A3D')} 54 748 487.28 42 re f Q`);
    ops.push(`q ${rgbFill('#F4F1EA')} 54 714 487.28 34 re f Q`);
  });
  doc.cursorY = 782;
  doc.addParagraph('KREISSCHULE BIRKENTAL', {
    font: 'sansBold',
    fontSize: 13,
    lineHeight: 15,
    color: '#FFFFFF',
    x: 66,
    width: 460,
    spaceAfter: 1,
  });
  doc.addParagraph('Primarstufe und Sekundarstufe I · Lindenweg 14 · 3492 Birkental', {
    font: 'sans',
    fontSize: 8.5,
    lineHeight: 11,
    color: '#DCEEE5',
    x: 66,
    width: 460,
    spaceAfter: 12,
  });
  doc.addParagraph('Sekretariat: +41 31 555 21 40 · sekretariat@schule-birkental.example · Datum: 14. Juni 2027', {
    font: 'sans',
    fontSize: 8.5,
    lineHeight: 12,
    color: '#334155',
    x: 66,
    width: 460,
    spaceAfter: 18,
  });
  doc.cursorY = 696;

  doc.addHeading(1, 'Anmeldung zum Herbstlager 2027 im Berghaus Tannalp', {
    color: '#1F5A3D',
    fontSize: 17.5,
    spaceBefore: 0,
    spaceAfter: 10,
  });

  doc.addParagraph(
    'Liebe Eltern und Erziehungsberechtigte, vom Montag, 4. Oktober 2027, bis Freitag, 8. Oktober 2027, führt die Kreisschule Birkental das diesjährige Herbstlager für alle Schülerinnen und Schüler der 5. und 6. Klassen durch. Wir freuen uns sehr, fünf erlebnisreiche Tage im neu renovierten Berghaus Tannalp ob Schattenwil zu verbringen.',
    { fontSize: 10, spaceAfter: 8 }
  );

  doc.addParagraph(
    'Im Mittelpunkt stehen gemeinsame Wanderungen durch das Hochtal, handwerkliche Werkstätten mit lokalem Holz, naturkundliche Beobachtungen am Bergbach sowie abendliche Gemeinschaftsspiele. Das gesamte Lager wird von sechs ausgebildeten Lehrpersonen der Kreisschule Birkental sowie zwei erfahrenen Küchenfachkräften begleitet.',
    { fontSize: 10, spaceAfter: 10 }
  );

  doc.addHeading(2, 'Eckdaten auf einen Blick', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });

  doc.addTable(
    [
      ['Rubrik', 'Angaben zum Lagerbetrieb'],
      ['Reisedaten', 'Montag, 4. Oktober 2027, 08:15 Uhr bis Freitag, 8. Oktober 2027, 16:30 Uhr'],
      ['Besammlung und Rückkehr', 'Pausenplatz Schulhaus Nord, Lindenweg 14, 3492 Birkental (Extrabus)'],
      ['Unterkunft', 'Berghaus Tannalp, Alpstrasse 8, 3894 Schattenwil (1 480 m ü. M.)'],
      ['Lagerleitung', 'Miriam Kästner (Klassenlehrerin 6a) und Lukas Haldimann (Fachlehrer Sport)'],
      ['Elternbeitrag', 'CHF 140.00 pro Kind (inkl. Reise, Vollpension und Werkmaterial; Ermässigung möglich)'],
      ['Anmeldefrist', 'Freitag, 20. August 2027 (ausgefülltes Formular auf Seite 5 abgeben)'],
    ],
    {
      headerBg: '#1F5A3D',
      stripeBg: '#F4F1EA',
      colWidths: [150, 337.28],
    }
  );

  doc.addHeading(2, 'Verpflegung und Gemeinschaftsküche', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph([
    { text: 'Unser Küchenteam kocht täglich frisch mit regionalem Gemüse, Vollkornprodukten und saisonalen Früchten. Am Mittwochabend bereiten die Kinder gemeinsam ein herbstliches Drei-Gänge-Menü vor und wünschen sich an der langen Tafel gegenseitig ' },
    { text: 'Bon appétit', lang: 'fr', font: 'sansItalic' },
    { text: '. Vegetarische Menüs sowie ärztlich begründete Unverträglichkeiten berücksichtigen wir selbstverständlich ohne Aufpreis, sofern sie im Gesundheitsformular rechtzeitig gemeldet werden.' },
  ]);

  doc.addParagraph(
    'Bitte geben Sie Ihrem Kind für die Hinfahrt am Montagmorgen ein eigenes Mittagessen im Rucksack sowie eine wiederbefüllbare Trinkflasche mit mindestens 0,75 Liter Fassungsvermögen mit. Süssigkeiten und stark gezuckerte Getränke bleiben zu Hause, damit alle Kinder am gemeinsamen Zwischenverpflegungsbuffet teilnehmen.',
    { spaceAfter: 10 }
  );

  // --- PAGE 2: Packing List (with 18-001 header flaw, 14-001 heading flaw, 16-003 list flaw) ---
  doc.addPage();

  doc.addHeading(2, 'Packliste für das Lagerhaus', {
    color: '#1F5A3D',
    accentBarColor: '#1F5A3D',
    flaw14001: 'f_14_001',
  });

  doc.addParagraph(
    'Auf 1 480 Metern über Meer wechseln die Temperaturen im Oktober rasch. Bitte beschriften Sie sämtliche Kleidungsstücke und Ausrüstungsgegenstände gut lesbar mit dem Namen Ihres Kindes. Gepäckstücke werden im Reisebus verstaut; für die erste Wanderung benötigt jedes Kind einen separaten Tagesrucksack.',
    { spaceAfter: 8 }
  );

  doc.addHeading(3, 'Kleidung und Schuhe', { color: '#1F5A3D' });
  doc.addList(
    [
      'Gut eingelaufene, wasserabweisende Wanderschuhe mit griffigem Profil',
      'Hausschuhe mit heller Sohle für die Aufenthaltsräume im Berghaus',
      'Regenjacke mit Kapuze und wetterfeste Überhose für feuchte Bergtage',
      'Zwei warme Pullover oder Fleecejacken nach dem Zwiebelprinzip',
      'Fünf Garnituren Unterwäsche, fünf Paar Wandersocken sowie zwei lange Hosen',
      'Mütze, leichte Handschuhe und ein wärmendes Halstuch für den Abend',
      'Bequeme Schlafkleidung und Sportbekleidung für Hallenspiele bei Schlechtwetter',
    ],
    {
      ordered: false,
      lblColor: '#1F5A3D',
      flaw16003: 'f_16_003',
    }
  );

  doc.addHeading(3, 'Übernachtung, Hygiene und Persönliches', { color: '#1F5A3D' });
  doc.addList(
    [
      'Schlafsack (Komfortbereich bis 5 Grad) und ein sauberes Fixleintuch (90 × 200 cm)',
      'Kulturbeutel mit Zahnbürste, Zahnpasta, Seife, Kamm und Sonnenschutzcreme',
      'Zwei Frottiertücher (ein kleines für das Gesicht, ein grosses zum Duschen)',
      'Taschenlampe oder Stirnlampe mit frischen Ersatzbatterien',
      'Stoffbeutel für getragene Wäsche sowie ein kleines Schreibheft mit Bleistift',
      'Kopie des Impfausweises und der Krankenversicherungskarte im verschlossenen Umschlag',
    ],
    {
      ordered: false,
      lblColor: '#1F5A3D',
    }
  );

  doc.addDivider({ color: '#1F5A3D' });

  doc.addHeading(2, 'Elektronische Geräte und Taschengeld', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Das Herbstlager fördert den direkten Austausch unter den Kindern. Mobiltelefone, Smartwatches und tragbare Spielkonsolen bleiben daher während der gesamten Woche zu Hause. Für Erinnerungsfotos steht pro Zimmergruppe eine einfache schuleigene Digitalkamera bereit, deren Bilder nach dem Lager auf dem geschützten Elternportal geteilt werden.',
    { spaceAfter: 8 }
  );
  doc.addParagraph(
    'Ein kleines Taschengeld von höchstens CHF 15.00 genügt vollständig für Postkarten oder einen kleinen Souvenir-Einkauf im Dorfladen Schattenwil am Donnerstag. Grössere Geldbeträge werden von der Lagerleitung nicht verwahrt.',
    { spaceAfter: 8 }
  );

  // --- PAGE 3: Weekly Schedule & Educational Goals (with 15-003 table TH scope flaw) ---
  doc.addPage();

  doc.addHeading(2, 'Wochenprogramm und Tagesablauf', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Das Wochenprogramm verbindet Bewegung in der Natur mit ruhigen Lernphasen. Bei anhaltendem Regen oder Schneefall stehen im Berghaus eine grosse Holzwerkstatt, ein Spielsaal sowie eine kleine Bibliothek zur Verfügung. Änderungen aus Sicherheitsgründen bleiben der Lagerleitung vorbehalten.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      [
        { text: 'Tag', header: true, scope: 'Column' },
        { text: 'Vormittag (08:30–12:00)', header: true, scope: 'Column' },
        { text: 'Programm', header: true, scope: 'Column', flawKey: 'f_15_003' },
        { text: 'Abend (19:30–21:00)', header: true, scope: 'Column' },
      ],
      [
        { text: 'Montag', header: true, scope: 'Row', bg: '#F4F1EA' },
        'Anreise mit Extrabus, Zimmerbezug und Hausrundgang',
        'Orientierungslauf rund um die Tannalp mit Kartenkunde',
        'Kennenlernspiele und Wahl der Ämtligruppen',
      ],
      [
        { text: 'Dienstag', header: true, scope: 'Row', bg: '#FFFFFF' },
        'Tageswanderung zum Moossee (Aufstieg 310 Höhenmeter)',
        'Gewässeruntersuchung am Bergbach mit Becherlupen',
        'Lagerfeuer mit Stockbrot und Sternenbeobachtung',
      ],
      [
        { text: 'Mittwoch', header: true, scope: 'Row', bg: '#F4F1EA' },
        'Holzwerkstatt: Bau von Nistkästen und Klanghölzern',
        'Vorbereitung des gemeinsamen Herbstmenüs in Gruppen',
        'Festliches Abendessen und Quizrunde der Klassen',
      ],
      [
        { text: 'Donnerstag', header: true, scope: 'Row', bg: '#FFFFFF' },
        'Besuch der Alpkäserei Obermatte mit Führung',
        'Geländespiel im Waldstück und freies Basteln',
        'Bunter Schlussabend mit kurzen Theaterbeiträgen',
      ],
      [
        { text: 'Freitag', header: true, scope: 'Row', bg: '#F4F1EA' },
        'Packen, Zimmerreinigung und Hausabgabe an den Wart',
        'Abschlussrunde im Tal und Rückfahrt nach Birkental',
        'Ankunft um 16:30 Uhr beim Schulhaus Nord',
      ],
    ],
    {
      headerBg: '#1F5A3D',
      stripeBg: '#F8FAF8',
      colWidths: [72, 138, 148, 129.28],
    }
  );

  doc.addHeading(2, 'Regelmässige Tagesstruktur', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addList(
    [
      '07:30 Uhr: Tagwache, Lüften der Zimmer und Morgentoilette',
      '08:00 Uhr: Gemeinsames Frühstück und Zubereitung der Zwischenverpflegung',
      '12:15 Uhr: Mittagessen im Speisesaal oder Picknick unterwegs',
      '13:30 Uhr: Mittagsruhe zum Lesen, Tagebuchschreiben oder Ausruhen',
      '18:15 Uhr: Warmes Abendessen und Erledigung der Küchendienste',
      '21:15 Uhr: Rückzug in die Zimmer; ab 21:45 Uhr gilt im gesamten Haus Nachtruhe',
    ],
    { ordered: true, numbering: 'Decimal', lblColor: '#1F5A3D' }
  );

  // --- PAGE 4: Safety, Health & Financial Support ---
  doc.addPage();

  doc.addHeading(2, 'Sicherheit, Gesundheit und Notfallkonzept', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph([
    { text: 'Die Sicherheit der Kinder hat in allen Programmteilen höchste Priorität. Auf jeder Wanderung tragen die Begleitpersonen ein vollständig ausgestattetes ' },
    { text: 'First Aid Kit', lang: 'en', font: 'sansItalic' },
    { text: ', ein Funkgerät für Abschnitte ohne Mobilfunkempfang sowie aktuelle Notfalllisten aller Teilnehmenden mit sich. Zwei Lehrpersonen verfügen über das gültige Nothilfe- und Bergwanderleiter-Zertifikat.' },
  ]);

  doc.addParagraph(
    'Sollte Ihr Kind während der Lagerwoche Fieber entwickeln, sich verletzen oder starkes Heimweh verspüren, nehmen wir umgehend telefonisch Kontakt mit der angegebenen Notfallperson auf. Die Hausarztpraxis Schattenwil liegt zwölf Fahrminuten vom Berghaus entfernt und ist über unseren Aufenthalt vorab informiert.',
    { spaceAfter: 8 }
  );

  doc.addHeading(2, 'Zeckenprophylaxe und Sonnenschutz', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Da wir uns täglich im Wald und auf Bergwiesen bewegen, erinnern wir die Kinder abends an eine sorgfältige Selbstkontrolle auf Zecken. Falls Sie eine Entfernung durch die Lagerleitung ausdrücklich gestatten möchten, kreuzen Sie bitte das entsprechende Feld auf dem Anmeldeformular an. Bei unklaren Hautreaktionen wird stets ärztlicher Rat eingeholt.',
    { spaceAfter: 10 }
  );

  doc.addHeading(2, 'Lagerbeitrag und Unterstützungsgesuche', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Der Elternbeitrag von CHF 140.00 deckt einen Teil der Verpflegungs- und Unterkunftskosten; die Gemeinde Birkental übernimmt die gesamten Transport- und Mietkosten des Berghauses. Familien mit mehreren teilnehmenden Kindern erhalten ab dem zweiten Kind automatisch einen Rabatt von CHF 40.00.',
    { spaceAfter: 8 }
  );

  doc.addTable(
    [
      ['Kategorie', 'Beitrag pro Kind', 'Zahlungsfrist'],
      ['Regulärer Elternbeitrag (1. Kind)', 'CHF 140.00', '15. September 2027'],
      ['Geschwistertarif (ab 2. Kind)', 'CHF 100.00', '15. September 2027'],
      ['Reduzierter Tarif mit Kulturausweis', 'CHF 60.00', '15. September 2027'],
      ['Vollständige Kostenübernahme (Härtefallfonds)', 'CHF 0.00', 'Nach vertraulicher Rücksprache'],
    ],
    {
      headerBg: '#1F5A3D',
      stripeBg: '#F4F1EA',
      colWidths: [240, 115, 132.28],
    }
  );

  doc.addParagraph(
    'Kein Kind soll aus finanziellen Gründen auf das Herbstlager verzichten müssen. Vertrauliche Gesuche um Beitragsermässigung richten Sie bitte formlos bis am 25. August 2027 direkt an die Schulleitung Birkental.',
    { spaceAfter: 8 }
  );

  // --- PAGE 5: Interactive Registration & Medical Form (with 28-005 missing TU flaw) ---
  doc.addPage();

  doc.addHeading(2, 'Verbindliche Anmeldung und Gesundheitsangaben', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Bitte füllen Sie die folgenden Felder digital aus oder geben Sie den Ausdruck unterschrieben bis spätestens Freitag, 20. August 2027, bei der Klassenlehrperson Ihres Kindes ab. Alle medizinischen Angaben werden vertraulich behandelt und nach Abschluss des Lagers vernichtet.',
    { spaceAfter: 10 }
  );

  doc.addFormField('Vorname und Nachname des Kindes', 'kind_name', {
    tu: 'Vorname und Nachname des teilnehmenden Kindes',
  });
  doc.addFormField('Klasse und Geburtsdatum (TT.MM.JJJJ)', 'kind_klasse_geb', {
    tu: 'Klasse und Geburtsdatum des Kindes im Format Tag Monat Jahr',
  });
  doc.addFormField('Notfalltelefon der Erziehungsberechtigten (tagsüber und abends erreichbar)', 'notfall_tel', {
    tu: 'Telefonnummer für Notfälle während der Lagerwoche',
  });
  doc.addFormField('Krankenkasse und Versichertennummer', 'krankenkasse_nr', {
    tu: 'Name der Krankenkasse und persönliche Versichertennummer',
  });
  doc.addFormField('Allergien und Medikamente (bitte Dosierung angeben)', 'allergien_medis', {
    tu: 'Allergien und Medikamente des Kindes',
    fieldHeight: 34,
    flaw28005: 'f_28_005',
  });
  doc.addFormField('Besondere Hinweise zu Ernährung oder Schwimmfähigkeit', 'ernaehrung_hinweis', {
    tu: 'Hinweise zu vegetarischer Ernährung, Unverträglichkeiten oder Schwimmfähigkeit',
    fieldHeight: 28,
  });

  doc.addHeading(3, 'Einverständniserklärungen', { color: '#1F5A3D', spaceBefore: 6 });
  doc.addFormField('Ich bestätige, dass mein Kind am Herbstlager 2027 teilnimmt und die Lagerregeln einhält.', 'einverstaendnis_teilnahme', {
    fieldType: 'checkbox',
    tu: 'Bestätigung der verbindlichen Teilnahme am Herbstlager 2027',
  });
  doc.addFormField('Die Lagerleitung darf im Bedarfsfall eine Zecke fachgerecht entfernen und dokumentieren.', 'einverstaendnis_zecke', {
    fieldType: 'checkbox',
    tu: 'Erlaubnis zur Entfernung von Zecken durch die Lagerleitung',
  });
  doc.addFormField('Lagerfotos meines Kindes dürfen im geschützten Elternbereich der Schule veröffentlicht werden.', 'einverstaendnis_fotos', {
    fieldType: 'checkbox',
    tu: 'Zustimmung zur Veröffentlichung von Lagerfotos im geschützten Elternbereich',
  });

  // --- PAGE 6: Camp Rules, Packing Checklist Reminder & Contacts (with 28-012 link missing /Contents) ---
  doc.addPage();

  doc.addHeading(2, 'Lagerregeln für ein respektvolles Miteinander', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Besprechen Sie die folgenden Grundregeln bitte vor der Abreise gemeinsam mit Ihrem Kind. Sie sorgen dafür, dass sich alle Kinder im Berghaus wohl und sicher fühlen:',
    { spaceAfter: 6 }
  );
  doc.addList(
    [
      'Niemand verlässt das Lagergelände ohne ausdrückliche Abmeldung bei einer Lehrperson.',
      'In den Schlafräumen herrscht ab 21:45 Uhr Ruhe, damit alle ausreichend Schlaf finden.',
      'Alle helfen zuverlässig in ihrer zugeteilten Ämtligruppe beim Tischdecken, Abwaschen und Aufräumen.',
      'Wir begegnen Mitschülerinnen, Mitschülern, dem Hauspersonal und der Natur mit Respekt.',
      'Bei schwerwiegenden Regelverstössen behält sich die Lagerleitung vor, die Eltern zur vorzeitigen Abholung aufzufordern.',
    ],
    { ordered: true, numbering: 'Decimal', lblColor: '#1F5A3D' }
  );

  doc.addHeading(2, 'Postadresse und Erreichbarkeit während des Lagers', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph(
    'Kinder freuen sich sehr über handgeschriebene Briefe oder Postkarten. Bitte schicken Sie Post frühzeitig ab, damit sie noch vor Donnerstag im Berghaus eintrifft. Pakete mit Lebensmitteln bitten wir zu vermeiden.',
    { spaceAfter: 8 }
  );

  doc.addParagraph(
    'Postadresse: Vorname Nachname des Kindes, Herbstlager Kreisschule Birkental, Berghaus Tannalp, Alpstrasse 8, 3894 Schattenwil.\nLagertelefon (nur für dringende Mitteilungen, 18:00–19:30 Uhr): +41 31 555 88 12.',
    {
      bgColor: '#F4F1EA',
      borderColor: '#1F5A3D',
      pad: 10,
      spaceAfter: 12,
    }
  );

  doc.addHeading(2, 'Weiterführende Informationen und Kontakt', { color: '#1F5A3D', accentBarColor: '#1F5A3D' });
  doc.addParagraph([
    { text: 'Aktuelle Mitteilungen zur Abfahrtszeit, den Wetterbericht für Schattenwil sowie das vollständige Schutzkonzept finden Sie jederzeit auf der ' },
    {
      text: 'Lagerseite der Kreisschule Birkental',
      link: {
        url: 'https://schule-birkental.example/herbstlager',
        alt: 'Lagerinformationen der Kreisschule Birkental',
      },
      flawKey: 'f_28_012',
    },
    { text: '. Bei offenen Fragen zur Anmeldung steht Ihnen das Schulsekretariat von Montag bis Freitag zwischen 08:00 und 11:30 Uhr gerne zur Verfügung.' },
  ]);

  doc.addParagraph(
    'Wir danken Ihnen herzlich für Ihr Vertrauen und freuen uns auf eine unvergessliche Herbstwoche auf der Tannalp.\n\nFreundliche Grüsse\nMiriam Kästner und Lukas Haldimann\nLagerleitung Herbstlager 2027, Kreisschule Birkental',
    { spaceAfter: 8 }
  );

  return doc.finalize();
}
