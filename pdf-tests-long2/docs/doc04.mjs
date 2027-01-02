import { PdfDocument, rgbFill, rgbStroke } from '../lib/layout.mjs';
import { renderStandardHeaderFooter } from '../lib/graphics.mjs';

export const meta = {
  documentId: 'doc04',
  slug: 'lindenhof-hausordnung',
  language: 'de',
  title: 'Wohngenossenschaft Lindenhof — Haus- und Nutzungsordnung',
};

const FLAWS = {
  f_07_002: {
    condition: '07-002',
    where: 'Catalog ViewerPreferences dictionary',
    why: 'The ViewerPreferences dictionary sets DisplayDocTitle to false instead of true.',
    repair: 'Change DisplayDocTitle in ViewerPreferences from false to true.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_18_002: {
    condition: '18-002',
    where: 'Page 2, running header artifact',
    why: 'The running page header is marked as a Pagination artifact without Subtype Header.',
    repair: 'Add Subtype Header to the Pagination Artifact property dictionary on page 2.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: [],
  },
  f_19_001: {
    condition: '19-001',
    where: 'Page 2, Footnote 1 explaining municipal quiet-hours ordinance',
    why: 'The footnote text at the bottom of page 2 is tagged as P instead of Note.',
    repair: 'Change the structure element type from P to Note and assign a unique ID.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_19_002: {
    condition: '19-002',
    where: 'Page 3, inline superscript footnote marker "2" in § 7',
    why: 'The footnote reference marker is tagged as Span instead of Reference.',
    repair: 'Change the inline structure element type from Span to Reference.',
    personSupplies: null,
    evidenceNeeded: 'picture and tags',
    acceptAlso: ['01-006'],
  },
  f_19_003: {
    condition: '19-003',
    where: 'Page 4, Footnote 3 (Note element) on winter service delegation',
    why: 'The Note structure element does not have an ID entry.',
    repair: 'Add a unique ID entry (such as "fn-lindenhof-3") to the Note structure element.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
  f_19_004: {
    condition: '19-004',
    where: 'Page 5, Footnote 4 (Note element) on subletting consent',
    why: 'The Note structure element reuses the same ID ("fn-lindenhof-2") as Footnote 2 on page 3, making the ID non-unique.',
    repair: 'Assign a unique ID (such as "fn-lindenhof-4") to the Note structure element on page 5.',
    personSupplies: null,
    evidenceNeeded: 'file',
    acceptAlso: [],
  },
};

export function buildDoc04(fonts, mode) {
  const doc = new PdfDocument({
    documentId: meta.documentId,
    title: meta.title,
    author: 'Wohngenossenschaft Lindenhof, Verwaltung',
    language: 'de',
    mode,
    fonts,
    flaws: FLAWS,
    margins: { top: 68, bottom: 58, left: 56, right: 56 },
    writerOptions: {
      compressedObjects: false,
      multiStream: false,
      parentTreeKids: true,
      inheritedResources: true,
    },
    headerFooter: (d, page, total) =>
      renderStandardHeaderFooter(d, page, total, {
        leftTitle: 'Wohngenossenschaft Lindenhof — Haus- und Nutzungsordnung',
        rightLabel: 'Fassung vom 1. Januar 2027',
        footerLeft: 'Wohngenossenschaft Lindenhof · Lindenhofstrasse 22 · 4185 Brückental',
        pageWord: 'Seite',
        ofWord: 'von',
        accentColor: '#7A2431',
        flaw18002Key: 'f_18_002',
      }),
  });

  if (doc.hasFlaw('f_07_002')) {
    doc.metaOverrides.displayDocTitleFalse = true;
    doc._metaMistakes = [{ flawKey: 'f_07_002', target: 'catalog' }];
  }

  // --- PAGE 1: Title & General Provisions ---
  doc.addPage();
  doc.drawArtifact((ops) => {
    ops.push(`q 2.5 w ${rgbStroke('#7A2431')} 56 782 m 539.28 782 l S Q`);
    ops.push(`q 0.8 w ${rgbStroke('#2B2D30')} 56 704 m 539.28 704 l S Q`);
  });
  doc.cursorY = 774;
  doc.addParagraph('WOHNGENOSSENSCHAFT LINDENHOF · SIEDLUNGEN NORD UND SÜD', {
    font: 'sansBold',
    fontSize: 8.8,
    lineHeight: 12,
    color: '#7A2431',
    spaceAfter: 4,
  });
  doc.addHeading(1, 'Haus- und Nutzungsordnung (Fassung 2027)', {
    font: 'serifBold',
    fontSize: 20,
    lineHeight: 24,
    color: '#2B2D30',
    spaceBefore: 0,
    spaceAfter: 6,
  });
  doc.addParagraph('Beschlossen durch die Generalversammlung vom 19. November 2026 · Gültig ab 1. Januar 2027', {
    font: 'serifItalic',
    fontSize: 9.5,
    color: '#475569',
    spaceAfter: 20,
  });
  doc.cursorY = 686;

  doc.addHeading(2, '§ 1 Geltungsbereich und gegenseitige Rücksichtnahme', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Diese Haus- und Nutzungsordnung ist verbindlicher Bestandteil sämtlicher Mietverträge der Wohngenossenschaft Lindenhof für die Liegenschaften Lindenhofstrasse 18 bis 34 in Brückental. Sie gilt gleichermassen für Genossenschaftsmitglieder, Familienangehörige, Untermieterinnen und Gäste.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Das Zusammenleben in einer genossenschaftlichen Siedlung beruht auf Rücksichtnahme, Hilfsbereitschaft und dem sorgfältigen Umgang mit den gemeinsam finanzierten Anlagen. Jede Hauspartei achtet darauf, übermässige Geräusch-, Geruchs- und Lichteinwirkungen auf Nachbarwohnungen zu vermeiden.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 2 Sorgfaltspflicht in den Wohnungen', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Wohnungen, Balkone und Kellerabteile sind ausreichend zu lüften und im Winter so zu beheizen, dass weder Frostschäden noch Schimmelbildung entstehen. Werden Mängel an Wasserleitungen, Heizkörpern, Fenstern oder elektrischen Anschlüssen festgestellt, sind diese unverzüglich der Hauswartung zu melden.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 3 Treppenhäuser, Zugänge und Brandschutz', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Treppenhäuser, Podeste, Kellerkorridore und Hauseingänge dienen im Ereignisfall als gesetzliche Fluchtwege. Sie müssen aus feuerpolizeilichen Gründen jederzeit vollständig frei bleiben. Das Abstellen von Schuhen, Schuhschränken, Kartons, Kinderwagen oder Fahrrädern im Treppenhaus ist nicht zulässig.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Für Kinderwagen und Rollatoren stehen im Erdgeschoss jedes Hauseingangs abgeschlossene Nischen zur Verfügung. Fahrräder und Anhänger gehören ausschliesslich in den überdachten Velounterstand im Innenhof.',
    { font: 'serif', fontSize: 10.2 }
  );

  // --- PAGE 2: Quiet Hours & Footnote 1 (with 18-002 header flaw & 19-001 footnote tagged as P) ---
  doc.addPage();
  doc.addHeading(2, '§ 4 Ruhezeiten und Musizieren', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph([
    { text: 'In allen Wohnungen, auf Balkonen sowie im Innenhof sind die festgelegten Ruhezeiten einzuhalten, die sich am kommunalen Polizeireglement der Gemeinde Brückental orientieren' },
    { text: '1', ref: true, font: 'serifBold', color: '#7A2431' },
    { text: '. Während der Mittags- und Nachtruhe sowie an Sonn- und Feiertagen sind lärmintensive Haushaltsarbeiten wie Bohren, Hämmern oder Staubsaugen zu unterlassen.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addTable(
    [
      ['Zeitraum', 'Regelung für Werktag (Mo–Sa)', 'Regelung für Sonn- und Feiertage'],
      ['Nachtruhe', '22:00 bis 07:00 Uhr (Zimmerlautstärke)', '22:00 bis 08:00 Uhr (Zimmerlautstärke)'],
      ['Mittagsruhe', '12:00 bis 13:00 Uhr (keine Maschinen)', 'Ganztags keine lärmigen Arbeiten'],
      ['Musizieren', 'Max. 90 Minuten täglich (08:00–20:00 Uhr)', 'Nur gedämpft, 10:00–12:00 & 14:00–19:00 Uhr'],
      ['Handwerksarbeiten', '07:30 bis 12:00 und 13:00 bis 19:00 Uhr', 'Nicht gestattet (ausser Notfälle)'],
    ],
    {
      headerBg: '#7A2431',
      stripeBg: '#FAF5F6',
      colWidths: [110, 186, 187.28],
    }
  );

  doc.addHeading(2, '§ 5 Private Anlässe und Benachrichtigung', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Gelegentliche Familienfeiern oder gesellige Abende in der Wohnung sind mindestens drei Tage im Voraus durch einen kurzen Aushang am schwarzen Brett im Hauseingang anzukündigen. Ab 22:00 Uhr sind Fenster und Balkontüren zu schliessen, damit die Nachtruhe der übrigen Hausparteien gewahrt bleibt.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 6 Gemeinschaftsraum Lindenstube', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Der Gemeinschaftsraum im Parterre von Haus 24 steht allen Genossenschaftsmitgliedern gegen eine Reinigungspauschale von CHF 50.00 pro Anlass zur Verfügung. Reservationen erfolgen über das digitale Siedlungsbuch oder schriftlich bei der Verwaltung.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addDivider({ color: '#7A2431' });
  doc.addFootnote(
    'fn-lindenhof-1',
    '1',
    'Gemeinde Brückental, Polizeireglement über den Schutz vor Lärm und Immissionen, Art. 14–17 (in Kraft seit 1. Juli 2024).',
    { font: 'serif', flaw19001: 'f_19_001' }
  );

  // --- PAGE 3: Laundry & Footnote 2 (with 19-002 Reference tagged as Span) ---
  doc.addPage();
  doc.addHeading(2, '§ 7 Benutzung der Waschküchen und Trockenräume', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph([
    { text: 'Die Waschküchen stehen von Montag bis Samstag zwischen 07:00 und 21:00 Uhr nach dem ausgehängten Reservationsplan zur Verfügung. Jede Wohnung darf pro Kalenderwoche höchstens zwei halbtägige Waschblöcke im Voraus belegen' },
    { text: '2', ref: true, font: 'serifBold', color: '#7A2431', flawKey: 'f_19_002' },
    { text: '. Kurzfristig frei gebliebene Blöcke können ab 09:00 Uhr desselben Tages ohne Voranmeldung genutzt werden.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addList(
    [
      'Nach Beendigung des Waschgangs sind Flusensieb, Waschmittelschublade und Trommeldichtung sauber abzuwischen.',
      'Der Boden der Waschküche ist feucht aufzunehmen; der Hauptwasserhahn bleibt bei Betriebsschluss geschlossen.',
      'Trockenräume dürfen jeweils bis 18:00 Uhr des Folgetages belegt bleiben, damit nachfolgende Parteien Platz finden.',
      'Das Färben von Textilien in den Gemeinschaftsmaschinen ist aus Rücksicht auf nachfolgende Wäschen untersagt.',
    ],
    { ordered: false, font: 'serif', lblColor: '#7A2431' }
  );

  doc.addHeading(2, '§ 8 Abfallentsorgung und Wertstofftrennung', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Hauskehricht ist ausschliesslich in offiziellen gebührenpflichtigen Säcken der Gemeinde Brückental im Unterflurcontainer an der Lindenhofstrasse zu entsorgen. Glas, Metall, Papier, Karton und Grünabfälle werden getrennt in den bezeichneten Sammelstellen deponiert.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Sperrgut, Elektrogeräte, Batterien und Farben gehören nicht in den Siedlungscontainer; sie sind von der jeweiligen Partei selbstständig beim Werkhof Brückental abzugeben.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addDivider({ color: '#7A2431' });
  doc.addFootnote(
    'fn-lindenhof-2',
    '2',
    'Haushalte mit vier oder mehr Personen erhalten auf schriftlichen Antrag bei der Verwaltung einen dritten wöchentlichen Waschblock.',
    { font: 'serif' }
  );

  // --- PAGE 4: Balconies, Courtyards & Footnote 3 (with 19-003 Note missing /ID) ---
  doc.addPage();
  doc.addHeading(2, '§ 9 Balkone, Bepflanzung und Grillieren', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph(
    'Blumenkisten sind aus Sicherheitsgründen ausschliesslich an der Innenseite der Balkonbrüstung sicher zu befestigen. Beim Giessen ist darauf zu achten, dass kein Wasser auf darunterliegende Balkone oder Fassaden tropft.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Auf Balkonen sind elektrische Tischgrills sowie Gasgrills zulässig, sofern Rauchentwicklung vermieden wird. Holzkohlegrills dürfen ausschliesslich an der gemauerten Feuerstelle im Gemeinschaftsgarten verwendet werden.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 10 Winterdienst und Wegepflege', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph([
    { text: 'Die Schneeräumung auf den Hauptzugangswegen und der Tiefgaragenrampe erfolgt ab 06:30 Uhr durch den beauftragten externen Winterdienst' },
    { text: '3', ref: true, font: 'serifBold', color: '#7A2431' },
    { text: '. Bei unerwartetem Starkschneefall oder Blitzeis infolge von ' },
    { text: 'Force majeure', lang: 'fr', font: 'serifItalic' },
    { text: ' stehen bei jedem Hauseingang Streusplittkisten und Schneeschaufeln zur kurzfristigen Selbsthilfe bereit.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addHeading(2, '§ 11 Spielplatz und Grünanlagen', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Der Spielplatz im Innenhof steht allen Kindern der Siedlung offen. Spielgeräte sind sorgfältig zu behandeln und Sandspielzeug abends wieder in die Holztruhe einzuräumen. Das Befahren der Rasenflächen mit Motorfahrzeugen ist untersagt.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addDivider({ color: '#7A2431' });
  doc.addFootnote(
    'fn-lindenhof-3',
    '3',
    'Der Einsatzplan des Winterdienstes wird jeweils im Oktober am Anschlagbrett publiziert; Streusalz wird aus Umweltschutzgründen nur auf der Garagenrampe eingesetzt.',
    { font: 'serif', flaw19003: 'f_19_003' }
  );

  // --- PAGE 5: Pets, Subletting & Footnote 4 (with 19-004 duplicate Note /ID) ---
  doc.addPage();
  doc.addHeading(2, '§ 12 Haustierhaltung', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph(
    'Kleintiere wie Wellensittiche, Hamster oder Zierfische in handelsüblichen Behältern bedürfen keiner besonderen Bewilligung. Für die Haltung von Hunden und Katzen ist vorab die schriftliche Zustimmung der Genossenschaftsverwaltung einzuholen.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Hunde sind auf dem gesamten Siedlungsareal an der Leine zu führen. Tierhaltende sind verpflichtet, Verunreinigungen in Grünanlagen, auf Gehwegen und in Treppenhäusern umgehend selbst zu beseitigen.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 13 Untermiete und vorübergehende Abwesenheit', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph([
    { text: 'Eine gänzliche oder teilweise Untervermietung der Genossenschaftswohnung setzt die vorherige schriftliche Bewilligung des Vorstands voraus' },
    { text: '4', ref: true, font: 'serifBold', color: '#7A2431' },
    { text: '. Bei einer Abwesenheit von mehr als vier Wochen hinterlegt die Mietpartei Name und Telefonnummer einer Vertrauensperson mit Wohnungsschlüssel bei der Hauswartung, damit im Notfall rasch Zutritt gewährt werden kann.' },
  ], { font: 'serif', fontSize: 10.2 });

  doc.addHeading(2, '§ 14 Parkplätze und Tiefgarage', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Die Tiefgarage dient ausschliesslich dem Abstellen betriebssicherer Motorfahrzeuge auf den gemieteten Einstellplätzen. Das Lagern von Treibstoffen, Gasflaschen, Reifenstapeln oder Kartons neben Fahrzeugen ist aus feuerpolizeilichen Gründen verboten. Besucherparkplätze sind auf maximal 24 Stunden begrenzt.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addDivider({ color: '#7A2431' });
  doc.addFootnote(
    'fn-lindenhof-4',
    '4',
    'Gemäss Art. 262 OR und dem Vermietungsreglement der Wohngenossenschaft Lindenhof ist eine Untermiete mit Aufschlag auf den Nettomietzins ausgeschlossen.',
    { font: 'serif', flaw19004: 'f_19_004', duplicateId: 'fn-lindenhof-2' }
  );

  // --- PAGE 6: Energy, Keys & Repairs ---
  doc.addPage();
  doc.addHeading(2, '§ 15 Schlüsselverwaltung und Sicherheit', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph(
    'Die Haustüren der Liegenschaften sind zwischen 22:00 und 06:00 Uhr geschlossen zu halten. Kellertüren und der Zugang zur Tiefgarage bleiben ganztags verschlossen. Ein Schlüsselverlust ist der Verwaltung unverzüglich zu melden; das Nachmachen von Schlüsseln erfolgt ausschliesslich über die Genossenschaft.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 16 Energie- und Wassersparen', { font: 'serifBold', color: '#7A2431' });
  doc.addParagraph(
    'Seit der energetischen Sanierung im Jahr 2025 werden alle Häuser über eine Erdsonden-Wärmepumpe versorgt. Kurzes Stosslüften während fünf Minuten mit geschlossenen Thermostatventilen spart spürbar Heizenergie gegenüber dauerhaft gekippten Fenstern.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, '§ 17 Zuständigkeiten bei Unterhalt und Reparaturen', { font: 'serifBold', color: '#7A2431' });
  doc.addTable(
    [
      ['Art des Mangels', 'Zuständige Stelle', 'Reaktionszeit'],
      ['Rohrbruch, Heizungsausfall, Stromausfall', 'Pikettdienst Hauswartung (+41 61 555 30 99)', 'Sofort (24 h)'],
      ['Defekte Gemeinschaftsgeräte (Waschküche)', 'Hauswartung Lindenhof', 'Innert 2 Werktagen'],
      ['Kleiner Unterhalt in der Wohnung (Dichtungen)', 'Mietpartei (bis CHF 150.00 pro Fall)', 'Eigenverantwortlich'],
      ['Schadenmeldungen an Fassade oder Dach', 'Verwaltung Wohngenossenschaft', 'Innert 5 Werktagen'],
    ],
    {
      headerBg: '#7A2431',
      stripeBg: '#FAF5F6',
      colWidths: [195, 185, 103.28],
    }
  );

  // --- PAGE 7: Conflict Resolution & Contact Directory ---
  doc.addPage();
  doc.addHeading(2, '§ 18 Konfliktlösung und Schlussbestimmungen', { font: 'serifBold', color: '#7A2431', spaceBefore: 0 });
  doc.addParagraph(
    'Bei Meinungsverschiedenheiten unter Nachbarinnen und Nachbarn suchen die Beteiligten zunächst das direkte, respektvolle Gespräch. Kommt keine einvernehmliche Lösung zustande, vermittelt auf Wunsch die Siedlungskommission vertraulich und unentgeltlich.',
    { font: 'serif', fontSize: 10.2 }
  );
  doc.addParagraph(
    'Wiederholte schwerwiegende Verstösse gegen diese Haus- und Nutzungsordnung können nach schriftlicher Mahnung mietrechtliche Massnahmen durch den Vorstand nach sich ziehen. Änderungen dieser Ordnung bedürfen der Zustimmung der Generalversammlung.',
    { font: 'serif', fontSize: 10.2 }
  );

  doc.addHeading(2, 'Wichtige Kontakte der Siedlung Lindenhof', { font: 'serifBold', color: '#7A2431' });
  doc.addList(
    [
      'Verwaltung Wohngenossenschaft Lindenhof: Lindenhofstrasse 22, 4185 Brückental, Tel. +41 61 555 30 10 (Di & Do 08:30–11:30 Uhr)',
      'Hauswartung (Reto Bieri & Sandra Keller): Werkraum Haus 20, Tel. +41 61 555 30 20 (Mo–Fr 07:30–17:00 Uhr)',
      'Technischer Notfall-Pikettdienst ausserhalb der Bürozeiten: Tel. +41 61 555 30 99',
      'Siedlungskommission: siedlungskommission@wg-lindenhof.example',
    ],
    { ordered: false, font: 'serif', lblColor: '#7A2431' }
  );

  doc.addParagraph([
    { text: 'Die jeweils aktuelle Fassung der Hausordnung, das Waschplan-Reglement sowie die Formulare für die Reservation der Lindenstube stehen auf der ' },
    {
      text: 'Webseite der Wohngenossenschaft Lindenhof',
      link: {
        url: 'https://wg-lindenhof.example/dokumente',
        alt: 'Dokumentenportal der Wohngenossenschaft Lindenhof',
      },
    },
    { text: ' zum Herunterladen bereit.' },
  ], { font: 'serif', fontSize: 10.2 });

  return doc.finalize();
}
