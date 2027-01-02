import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts, rgb } from '../lib/layout.mjs';

export const DOC01_META = {
  documentId: 'doc01',
  language: 'de-CH',
  correctFile: 'm4k8q2v9.pdf',
  flawedFile: 't6n3w7r5.pdf',
};

export function buildDoc01(isFlawed) {
  const title = 'Hunderegistrierung und Heimtierhaltung — Leitfaden der Gemeinde Bergtal';
  const pdf = new PdfDocument({
    title,
    description: 'Offizieller Leitfaden der Gemeinde Bergtal zur Anmeldung, Kennzeichnung, Hundesteuer und Heimtierhaltung.',
    creator: 'Gemeinde Bergtal, Einwohnerdienste',
    lang: 'de-CH',
    seed: isFlawed ? 'doc01-v-b' : 'doc01-v-a',
    compressedObjects: true,
    useMcrDicts: true,
    unusedParentTreeKey: !isFlawed, // valid trap in correct version
    createDate: '2026-09-12T08:30:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F1',
    boldFont: 'F2',
    italicFont: 'F3',
    monoFont: 'F7',
    accent: [19, 102, 108],
    accentLight: [232, 244, 245],
    headerText: 'Gemeinde Bergtal · Leitfaden Hunderegistrierung',
    footerLeft: 'Abteilung Einwohnerdienste & Tierhaltung · 3912 Bergtal',
    pageWord: 'Seite',
  });

  const mistakes = [];

  // PAGE 1: Cover Banner, Introduction, Statutory Basis
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Hunderegistrierung und Heimtierhaltung',
    subtitle: 'Verbindlicher Leitfaden für Halterinnen und Halter in der Gemeinde Bergtal',
    metaLine: 'Ausgabe Herbst 2026 · Gültig ab 1. Januar 2027 · Abteilung Einwohnerdienste',
    height: 92,
  });

  L.drawHeading('1. Zweck und Geltungsbereich', { level: 2, underline: true });
  L.drawParagraph(
    'Dieser Leitfaden informiert alle Einwohnerinnen und Einwohner der Gemeinde Bergtal über die gesetzlichen Pflichten bei der Haltung von Hunden und weiteren Heimtieren. Wer im Gemeindegebiet einen Hund länger als drei Monate hält, muss das Tier innert vierzehn Tagen bei der kommunalen Tierstelle melden und in der kantonalen Datenbank erfassen lassen.'
  );
  L.drawParagraph(
    'Für Reisen ins europäische Ausland benötigen Halterinnen und Halter neben der nationalen Registrierung den mehrsprachigen EU-Heimtierausweis, der international oft als Pet Passport bezeichnet wird, sowie einen lückenlosen Nachweis der Tollwutimpfung.',
    { inlineForeign: { phrase: 'Pet Passport', lang: 'en-GB' } }
  );

  // Valid trap: bold line that is NOT a heading and could not be taken for one
  L.drawCalloutBox({
    title: 'Bitte bringen Sie den Impfausweis immer im Original mit.',
    body: 'Fotokopien oder Bildschirmfotos aus Mobiltelefonen genügen für die erstmalige Überprüfung der Mikrochipnummer am Schalter nicht. Bei einem Halterwechsel ist zusätzlich die schriftliche Abgabebestätigung der bisherigen Halterin oder des bisherigen Halters vorzulegen.',
    boldLeadIn: true,
  });

  L.drawHeading('2. Zuständige Stelle und Öffnungszeiten', { level: 2, underline: true });
  L.drawParagraph(
    'Die Abteilung Einwohnerdienste und Tierhaltung befindet sich im Gemeindehaus Bergtal an der Bahnhofstrasse 14, Erdgeschoss, Schalter 3. Persönliche Anmeldungen sind von Montag bis Freitag zwischen 08:00 und 11:45 Uhr sowie am Dienstagnachmittag von 13:30 bis 17:30 Uhr möglich. Telefonische Auskünfte erhalten Sie unter +41 31 555 24 10.'
  );
  L.drawParagraph(
    'Ausserhalb der regulären Schalterzeiten können vollständige Änderungsmeldungen, etwa bei Umzug innerhalb des Dorfes oder bei Wegzug in eine Nachbargemeinde, über das Online-Formular eingereicht oder in den blauen Gemeindebriefkasten beim Nordeingang eingeworfen werden.'
  );

  // PAGE 2: Registration Procedure, Checklist (09-005 flaw), Decorative bar (01-001 flaw)
  L.newPage();
  L.drawHeading('3. Ablauf der erstmaligen Anmeldung', { level: 2, underline: true });
  L.drawParagraph(
    'Bevor ein Welpe oder ein aus dem Ausland übernommener Hund bei der Gemeinde angemeldet werden kann, muss eine zugelassene Tierärztin oder ein zugelassener Tierarzt den Transponder einsetzen. Erst mit der fünfzehnstelligen Kennnummer lässt sich das kommunale Dossier eröffnen.'
  );

  // Mistake 1 (01-001): Decorative divider bar tagged as real content (<Figure>) in flawed version
  const deco = L.drawDecorationBar({
    height: 4,
    color: [19, 102, 108],
    spaceBefore: 4,
    spaceAfter: 10,
    taggedAsReal: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '01-001',
      page: deco.page,
      box: deco.box.map((n) => Math.round(n * 100) / 100),
      object: deco.objNum,
      where: 'Page 2, horizontal teal divider bar under section 3 introductory paragraph',
      why: 'A purely decorative colored rule is tagged as a Figure structure element instead of being marked as an Artifact.',
      repair: 'Remove the Figure tag from the decorative horizontal bar and wrap its drawing operators in an Artifact marked-content sequence.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Erforderliche Unterlagen für die Anmeldung', { level: 3 });
  // Mistake 2 (09-005): List mark and text combined in a single P directly inside LI in flawed version
  // In correct version, uses valid trap: bulletsInSameBT = true (Lbl and LBody inside same BT..ET)
  const checklist = L.drawList(
    [
      'Amtlicher Identitätsausweis oder Niederlassungsbewilligung der hauptverantwortlichen Halterperson.',
      'Original des Heimtierausweises mit eingeklebtem Strichcode der fünfzehnstelligen Transpondernummer.',
      'Nachweis einer privaten Haftpflichtversicherung mit einer Mindestdeckung von zwei Millionen Franken für Hundehaltung.',
      'Schriftlicher Kauf-, Übernahme- oder Schenkungsvertrag mit vollständiger Adresse der bisherigen Bezugsstelle.',
      'Bei Herdenschutz- und Diensthunden zusätzlich das anerkannte Einsatzattest der kantonalen Fachstelle.',
    ],
    {
      ordered: false,
      listNumbering: 'Disc',
      bulletsInSameBT: !isFlawed,
      flawCombineMarkAndText: isFlawed,
    }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '09-005',
      page: checklist.page,
      box: checklist.box.map((n) => Math.round(n * 100) / 100),
      object: checklist.objNum,
      where: 'Page 2, bulleted list of required registration documents under section 3',
      why: 'Each list item (LI) directly contains a P element combining the bullet mark and item text in one piece instead of separating them into Lbl and LBody elements as required by ISO 32000-1 Table 336.',
      repair: 'Replace each direct P child inside LI with an Lbl element for the bullet marker and an LBody element for the item text.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Fristen bei Mutationen und Todesfall', { level: 3 });
  L.drawParagraph(
    'Änderungen der Wohnadresse, die Weitergabe eines Hundes an eine neue Halterin oder den Tod des Tieres melden Sie bitte ebenfalls innert vierzehn Tagen. Erfolgt die Abmeldung vor dem 30. Juni eines laufenden Jahres, wird die bezahlte Jahresgebühr zur Hälfte zurückerstattet.'
  );
  L.drawParagraph(
    'Für französischsprachige Halterinnen und Halter aus dem Nachbarkanton steht der zweisprachige Impfnachweis auch unter der Bezeichnung Carnet de vaccination zur Verfügung und wird am Schalter ohne Übersetzung anerkannt.',
    { inlineForeign: { phrase: 'Carnet de vaccination', lang: 'fr-CH' } }
  );

  // PAGE 3: Two-Column FAQ (09-001 flaw) + Vector Microchip Diagram
  L.newPage();
  L.drawHeading('4. Häufige Fragen zur Hundehaltung im Alltag', { level: 2, underline: true });
  L.drawParagraph(
    'Die folgenden Antworten fassen die wichtigsten kommunalen Regeln für Spaziergänge, Leinenpflicht und die Mitbenutzung von landwirtschaftlichen Flurwegen im Gebiet Bergtal zusammen.'
  );

  // Mistake 3 (09-001): Two columns read in wrong order (right column before left column)
  const faq = L.drawTwoColumns({
    leftItems: [
      { type: 'h3', text: 'Wo gilt ganzjährige Leinenpflicht?' },
      { type: 'p', text: 'Im gesamten Dorfzentrum, auf Schul- und Sportanlagen, auf dem Friedhof sowie entlang der markierten Uferwege am Bergbach sind Hunde ausnahmslos an der kurzen Leine zu führen.' },
      { type: 'h3', text: 'Was gilt während der Brut- und Setzzeit?' },
      { type: 'p', text: 'Vom 1. April bis zum 31. Juli gilt in allen Wäldern und bis fünfzig Meter ab Waldrand eine strikte Leinenpflicht zum Schutz von Wildtieren und Bodenbrütern.' },
    ],
    rightItems: [
      { type: 'h3', text: 'Wie sind Hundekotbeutel zu entsorgen?' },
      { type: 'p', text: 'Die Gemeinde unterhält vierundzwanzig grüne Sammelkästen entlang der Spazierwege. Gefüllte Beutel gehören ausschliesslich in diese Behälter oder in den Hauskehricht, niemals in den Kompost.' },
      { type: 'h3', text: 'Brauchen Welpen einen Erziehungskurs?' },
      { type: 'p', text: 'Ersthundehaltende besuchen innert zwölf Monaten nach der Anmeldung einen praktischen Gruppenkurs mit mindestens sechs Lektionen bei einer anerkannten Hundeschule.' },
    ],
    flawOrder: isFlawed ? 'rightFirst' : null,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '09-001',
      page: faq.page,
      box: faq.box.map((n) => Math.round(n * 100) / 100),
      object: faq.objNum,
      where: 'Page 3, two-column FAQ block under section 4',
      why: 'The structure tree orders the entire right column of the two-column FAQ before the left column, contradicting the visual left-to-right column reading order.',
      repair: 'Reorder the child headings and paragraphs inside the two-column Sect element so all left-column entries precede all right-column entries.',
      personSupplies: 'Left column items first (Leinenpflicht, Brut- und Setzzeit), followed by right column items (Hundekotbeutel, Erziehungskurs).',
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  L.drawHeading('5. Kennzeichnung durch Mikrochip und Steuermarke', { level: 2, underline: true });
  // Custom vector diagram: Microchip placement & collar tag dimensions (unique to doc01)
  L.drawFigure({
    width: 460,
    height: 155,
    alt: 'Schematische Darstellung von Mikrochip-Implantation links am Hals (12 mm Glastransponder, 15-stellige ISO-Nummer) und runder Steuermarke aus Aluminium (Durchmesser 28 mm) mit eingravierter Kontrollnummer für das Halsband.',
    caption: 'Abbildung 1: Lage des 12-mm-Transponders auf der linken Halsseite und Masse der kommunalen Steuermarke.',
    drawFn: (o, { x, y, w, h }) => {
      o.push('q');
      // Card background
      o.push('0.96 0.98 0.98 rg');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      o.push('0.75 0.84 0.85 RG 0.8 w');
      o.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);

      // Left panel: Microchip capsule enlarged
      const lx = x + 22;
      const ly = y + 32;
      o.push(`${rgb(19, 102, 108)} RG 1.5 w`);
      o.push('0.88 0.95 0.96 rg');
      o.push(`${lx} ${ly + 36} 118 28 re B`);
      // Inner coil
      o.push(`${rgb(190, 118, 36)} RG 1.2 w`);
      for (let i = 0; i < 6; i++) {
        const cx = lx + 16 + i * 10;
        o.push(`${cx} ${ly + 41} m ${cx} ${ly + 59} l S`);
      }
      // Chip silicon block
      o.push(`${rgb(40, 52, 62)} rg`);
      o.push(`${lx + 84} ${ly + 43} 22 14 re f`);
      // Dimension line 12 mm
      o.push('0.35 0.42 0.48 RG 0.7 w');
      o.push(`${lx} ${ly + 22} m ${lx + 118} ${ly + 22} l S`);
      o.push(`${lx} ${ly + 18} m ${lx} ${ly + 26} l S`);
      o.push(`${lx + 118} ${ly + 18} m ${lx + 118} ${ly + 26} l S`);

      // Right panel: Collar tag (circle approximated with 4 Bezier curves)
      const cx = x + 315;
      const cy = y + 78;
      const r = 42;
      const k = r * 0.5523;
      o.push(`${rgb(19, 102, 108)} rg`);
      o.push(`${(cx + r).toFixed(2)} ${cy.toFixed(2)} m`);
      o.push(`${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c`);
      o.push(`${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c`);
      o.push(`${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c`);
      o.push(`${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c f`);
      // Inner ring
      o.push('1 1 1 RG 1.0 w');
      const r2 = 34;
      const k2 = r2 * 0.5523;
      o.push(`${(cx + r2).toFixed(2)} ${cy.toFixed(2)} m`);
      o.push(`${(cx + r2).toFixed(2)} ${(cy + k2).toFixed(2)} ${(cx + k2).toFixed(2)} ${(cy + r2).toFixed(2)} ${cx.toFixed(2)} ${(cy + r2).toFixed(2)} c`);
      o.push(`${(cx - k2).toFixed(2)} ${(cy + r2).toFixed(2)} ${(cx - r2).toFixed(2)} ${(cy + k2).toFixed(2)} ${(cx - r2).toFixed(2)} ${cy.toFixed(2)} c`);
      o.push(`${(cx - r2).toFixed(2)} ${(cy - k2).toFixed(2)} ${(cx - k2).toFixed(2)} ${(cy - r2).toFixed(2)} ${cx.toFixed(2)} ${(cy - r2).toFixed(2)} c`);
      o.push(`${(cx + k2).toFixed(2)} ${(cy - r2).toFixed(2)} ${(cx + r2).toFixed(2)} ${(cy - k2).toFixed(2)} ${(cx + r2).toFixed(2)} ${cy.toFixed(2)} c S`);

      // Text labels inside figure
      L._emitTextOps(o, 'F2', 9.2, lx, y + h - 22, 'ISO-Transponder (linke Halsseite)', [19, 102, 108]);
      L._emitTextOps(o, 'F1', 8.3, lx + 24, ly + 8, 'Länge: 12 mm · 15 Ziffern', [45, 55, 65]);
      L._emitTextOps(o, 'F2', 9.2, x + 255, y + h - 22, 'Steuermarke Bergtal (Ø 28 mm)', [19, 102, 108]);
      L._emitTextOps(o, 'F2', 9.0, cx - 22, cy + 5, 'BERGTAL', [255, 255, 255]);
      L._emitTextOps(o, 'F7', 8.5, cx - 21, cy - 10, 'BT-2027', [255, 255, 255]);
      L._emitTextOps(o, 'F1', 8.3, x + 260, y + 16, 'Aluminium eloxiert · am Halsband', [45, 55, 65]);
      o.push('Q');
    },
  });

  // PAGE 4: Fee Table with Merged Cells (15-002 flaw) + Unmarked Paragraph (01-005 flaw)
  L.newPage();
  L.drawHeading('6. Gebühren und Hundesteuer ab 2027', { level: 2, underline: true });
  L.drawParagraph(
    'Die kommunale Hundesteuer wird jeweils Ende März für das laufende Kalenderjahr in Rechnung gestellt. Sie deckt den Unterhalt der Robidog-Stationen, die Kontrolle der Registrierungen sowie die Beiträge an die kantonale Tierseuchenkasse.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  // Mistake 4 (15-002): Column header cell with ColSpan in merged-cell table tagged as TD instead of TH
  const feeTable = L.drawTable({
    caption: 'Tabelle 1: Jährliche Hundesteuer und einmalige Bearbeitungsgebühren der Gemeinde Bergtal (in CHF).',
    colWidths: [148, 86, 86, 84, 83],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Hundekategorie', isHeader: true, scope: 'Column', rowSpan: 2, id: 'h-cat' },
          { text: 'Hundesteuer pro Jahr (CHF)', isHeader: true, scope: 'Column', colSpan: 2, id: 'h-tax', align: 'center', flawTagAsTd: isFlawed },
          { text: 'Erstmeldung', isHeader: true, scope: 'Column', rowSpan: 2, id: 'h-reg', align: 'right' },
          { text: 'Ersatzmarke', isHeader: true, scope: 'Column', rowSpan: 2, id: 'h-tag', align: 'right' },
        ],
      },
      {
        isHeaderRow: true,
        cells: [
          { text: 'Ersthund', isHeader: true, scope: 'Column', id: 'h-t1', align: 'right' },
          { text: 'Jeder weitere', isHeader: true, scope: 'Column', id: 'h-t2', align: 'right' },
        ],
      },
      {
        cells: [
          { text: 'Begleit- und Familienhund', isHeader: true, scope: 'Row', id: 'r-fam' },
          { text: '120.00', align: 'right', headers: ['h-tax', 'h-t1', 'r-fam'] },
          { text: '160.00', align: 'right', headers: ['h-tax', 'h-t2', 'r-fam'] },
          { text: '30.00', align: 'right', headers: ['h-reg', 'r-fam'] },
          { text: '15.00', align: 'right', headers: ['h-tag', 'r-fam'] },
        ],
      },
      {
        cells: [
          { text: 'Landwirtschaftlicher Hofhund', isHeader: true, scope: 'Row', id: 'r-hof' },
          { text: '60.00', align: 'right', headers: ['h-tax', 'h-t1', 'r-hof'] },
          { text: '90.00', align: 'right', headers: ['h-tax', 'h-t2', 'r-hof'] },
          { text: '20.00', align: 'right', headers: ['h-reg', 'r-hof'] },
          { text: '15.00', align: 'right', headers: ['h-tag', 'r-hof'] },
        ],
      },
      {
        cells: [
          { text: 'Blindenführ- und Assistenzhund', isHeader: true, scope: 'Row', id: 'r-ass' },
          { text: '0.00', align: 'right', headers: ['h-tax', 'h-t1', 'r-ass'] },
          { text: '0.00', align: 'right', headers: ['h-tax', 'h-t2', 'r-ass'] },
          { text: '0.00', align: 'right', headers: ['h-reg', 'r-ass'] },
          { text: '0.00', align: 'right', headers: ['h-tag', 'r-ass'] },
        ],
      },
      {
        cells: [
          { text: 'Rettungs- und Lawinenhund', isHeader: true, scope: 'Row', id: 'r-ret' },
          { text: '0.00', align: 'right', headers: ['h-tax', 'h-t1', 'r-ret'] },
          { text: '60.00', align: 'right', headers: ['h-tax', 'h-t2', 'r-ret'] },
          { text: '0.00', align: 'right', headers: ['h-reg', 'r-ret'] },
          { text: '15.00', align: 'right', headers: ['h-tag', 'r-ret'] },
        ],
      },
    ],
  });
  if (isFlawed && feeTable.flawHits.length > 0) {
    const hit = feeTable.flawHits[0];
    mistakes.push({
      condition: '15-002',
      page: hit.page,
      box: hit.box.map((n) => Math.round(n * 100) / 100),
      object: hit.objNum,
      where: 'Page 4, Table 1 merged column header cell "Hundesteuer pro Jahr (CHF)"',
      why: 'The spanning column header cell in the table header row is tagged as TD instead of TH with Scope Column.',
      repair: 'Change the structure type of the merged header cell from TD to TH and add a Table attribute with Scope Column.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  L.drawHeading('Ermässigungen und Steuerbefreiung', { level: 3 });
  // Mistake 5 (01-005): Content neither marked as Artifact nor tagged as real content
  const unmarkedPara = L.drawParagraph(
    'Personen mit Anspruch auf Ergänzungsleistungen erhalten auf schriftliches Gesuch hin eine Reduktion von fünfzig Prozent auf die ordentliche Jahressteuer für den ersten Hund. Das Gesuch ist jeweils bis spätestens 20. Februar mit aktueller Verfügung einzureichen.',
    { unmarked: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '01-005',
      page: unmarkedPara.page,
      box: unmarkedPara.box.map((n) => Math.round(n * 100) / 100),
      object: unmarkedPara.objNum,
      where: 'Page 4, first paragraph under "Ermässigungen und Steuerbefreiung"',
      why: 'The text showing operators for this paragraph are neither wrapped in an Artifact marked-content sequence nor associated with a structure element.',
      repair: 'Wrap the paragraph text in a BDC marked-content sequence with an MCID and attach it to a P structure element in reading order.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  L.drawParagraph(
    'Für Hunde, die erst nach dem 1. Oktober eines Jahres neu in die Gemeinde Bergtal ziehen oder geboren werden, erhebt die Gemeindekasse für das laufende Jahr keine anteilige Hundesteuer; lediglich die einmalige Erstmeldegebühr bleibt geschuldet.'
  );

  // Footnote separator as Artifact
  L.drawDecorationBar({ height: 0.7, width: 140, color: [140, 150, 158], spaceBefore: 16, spaceAfter: 6 });

  // Mistake 6 (19-001): Footnote tagged as P instead of Note
  const fn1 = L.drawFootnote(
    '1',
    'Gemäss Gebührenreglement der Gemeinde Bergtal vom 18. November 2025, Artikel 9 Absatz 2. Die Tarife werden alle vier Jahre durch die Gemeindeversammlung überprüft.',
    { id: 'fn-bergtal-1', flawTagAsP: isFlawed }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '19-001',
      page: fn1.page,
      box: fn1.box.map((n) => Math.round(n * 100) / 100),
      object: fn1.objNum,
      where: 'Page 4, numbered footnote 1 at bottom of page',
      why: 'The footnote explaining the municipal fee regulation is tagged as P instead of Note with a unique ID.',
      repair: 'Change the structure element type of the footnote from P to Note and assign a unique ID entry.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }

  // PAGE 5: Other Pets, Hygiene
  L.newPage();
  L.drawHeading('7. Haltung weiterer Heimtiere im Wohngebiet', { level: 2, underline: true });
  L.drawParagraph(
    'Neben Hunden unterliegen auch Katzen, Kaninchen, Ziervögel und Kleinnager den eidgenössischen Tierschutzvorschriften. Sozial lebende Tiere wie Meerschweinchen, Wellensittiche oder Zwergkaninchen dürfen nicht einzeln gehalten werden und benötigen strukturierte Gehege mit Rückzugsmöglichkeiten.'
  );
  L.drawParagraph(
    'Für freilaufende Hauskatzen empfiehlt die Gemeinde Bergtal ausdrücklich die Kastration ab dem sechsten Lebensmonat sowie das Einsetzen eines Mikrochips. Fundtiere mit registriertem Chip können durch das regionale Tierheim Talblick meist noch am selben Tag ihren Besitzerinnen und Besitzern zurückgegeben werden.'
  );

  L.drawHeading('Meldepflicht für besondere Tierarten', { level: 3 });
  L.drawParagraph(
    'Die Haltung von exotischen Reptilien, grossen Papageienarten oder mehr als sechs ausgewachsenen Hühnern in der Wohnzone bedarf einer vorgängigen Abklärung beim Bau- und Umweltamt. Lärmintensive Tierhaltungen dürfen die Nachtruhe zwischen 22:00 und 07:00 Uhr nicht beeinträchtigen.'
  );

  L.drawHeading('Hinweise zur Nachbarschaft und Haftung', { level: 3 });
  L.drawParagraph(
    'Tierhaltende haften nach dem Obligationenrecht für Schäden, die ihr Tier an Personen, fremdem Eigentum oder landwirtschaftlichen Kulturen verursacht. Bei wiederholten Verstössen gegen die Leinenpflicht oder bei Beissvorfällen ist die Gemeinde verpflichtet, eine Meldung an das kantonale Veterinäramt weiterzuleiten.'
  );

  // PAGE 6: Online Links & Inquiry Form (28-008 flaw: page omits /Tabs /S)
  const p6 = L.newPage({ omitTabs: isFlawed });
  L.drawHeading('8. Online-Dienste und Rückmeldeformular', { level: 2, underline: true });
  L.drawParagraph(
    'Über das Gemeindeportal können Sie die Registrierungsdaten Ihres Hundes jederzeit einsehen, Adressänderungen übermitteln oder eine neue Steuermarke bestellen.'
  );

  const link1 = L.drawLinkLine({
    prefix: 'Online-Schalter Tierstelle:',
    linkText: 'https://bergtal.example/hunderegister',
    uri: 'https://bergtal.example/hunderegister',
    contents: 'Online-Schalter der Gemeinde Bergtal für Hunderegistrierung öffnen',
  });
  L.drawLinkLine({
    prefix: 'Merkblatt Tierheim Talblick:',
    linkText: 'https://tierheim-talblick.example/fundtiere',
    uri: 'https://tierheim-talblick.example/fundtiere',
    contents: 'Fundtiermeldungen beim regionalen Tierheim Talblick aufrufen',
  });

  L.drawHeading('Voranmeldung eines Hundes (ausfüllbares Formular)', { level: 3 });
  L.drawParagraph(
    'Füllen Sie die nachstehenden Felder direkt am Bildschirm aus und senden Sie das gespeicherte Dokument an tierstelle@bergtal.example oder geben Sie einen Ausdruck am Schalter ab.'
  );

  L.drawTextFieldRow({
    label: 'Vorname und Name Halterperson:',
    fieldName: 'halter_name',
    tu: 'Vorname und Nachname der hauptverantwortlichen Halterperson',
  });
  L.drawTextFieldRow({
    label: 'Wohnadresse in 3912 Bergtal:',
    fieldName: 'halter_adresse',
    tu: 'Strasse und Hausnummer in 3912 Bergtal',
  });
  L.drawTextFieldRow({
    label: 'Mikrochipnummer (15 Ziffern):',
    fieldName: 'chip_nummer',
    tu: 'Fünfzehnstellige ISO-Mikrochipnummer des Hundes',
  });
  L.drawCheckboxRow({
    label: 'Haftpflichtversicherung mit mindestens CHF 2 Mio. Deckung liegt vor.',
    fieldName: 'haftpflicht_ok',
    tu: 'Bestätigung über bestehende Privathaftpflichtversicherung',
    checked: false,
  });

  if (isFlawed) {
    mistakes.push({
      condition: '28-008',
      page: p6.index + 1,
      box: [54, 62, 541.28, 775.89],
      object: p6.num,
      where: 'Page 6 dictionary containing Link and Widget annotations',
      why: 'Page 6 contains interactive link and form-field annotations but omits the required Tabs entry.',
      repair: 'Add /Tabs /S to the Page dictionary for page 6 so annotation tab order follows document structure.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
