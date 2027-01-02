import { PdfDocument } from '../lib/pdf-writer.mjs';
import { LayoutEngine, loadStandardFonts } from '../lib/layout.mjs';

export const DOC07_META = {
  documentId: 'doc07',
  language: 'de-CH',
  correctFile: 'd2k9v5m1.pdf',
  flawedFile: 's7p3h8n4.pdf',
};

export function buildDoc07(isFlawed) {
  const title = 'Statuten des Sportvereins Kammhöhe — Fassung 2026';
  let footerFlawHit = null;

  const pdf = new PdfDocument({
    title,
    description: 'Verbindliche Vereinsstatuten des Sportvereins Kammhöhe mit nummerierten Artikeln gemäss Beschluss der Generalversammlung 2026.',
    creator: 'Sportverein Kammhöhe, Vorstand',
    lang: 'de-CH',
    seed: isFlawed ? 'doc07-v-b' : 'doc07-v-a',
    compressedObjects: true,
    parentTreeKids: true,
    useMcrDicts: true,
    suspects: isFlawed, // Mistake 1 (01-007): MarkInfo Suspects = true
    createDate: '2026-06-14T18:00:00Z',
  });

  const fonts = loadStandardFonts(pdf);
  const L = new LayoutEngine(pdf, fonts, {
    bodyFont: 'F4',
    boldFont: 'F5',
    italicFont: 'F6',
    monoFont: 'F7',
    accent: [148, 28, 38],
    accentLight: [248, 240, 240],
    textColor: [38, 42, 48],
    headerText: 'Sportverein Kammhöhe · Vereinsstatuten 2026',
    footerLeft: 'Sportverein Kammhöhe · Turnhallenweg 6 · 3684 Kammhöhe',
    pageWord: 'Seite',
    footerFlaw: isFlawed
      ? {
          pageIndex: 4, // Page 5 running footer lacks Pagination/Footer subtype (18-002)
          mode: 'noSubtype',
          onRecord: (hit) => { footerFlawHit = hit; },
        }
      : null,
  });

  const mistakes = [];

  if (isFlawed) {
    mistakes.push({
      condition: '01-007',
      page: 1,
      box: [0, 0, 595.28, 841.89],
      object: pdf.catalogNum,
      where: 'Catalog MarkInfo dictionary (/Suspects true)',
      why: 'The MarkInfo dictionary in the Catalog contains a Suspects entry with a value of true.',
      repair: 'Remove /Suspects true from the /MarkInfo dictionary (or set it to false).',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 1: Cover Banner & Section I (Art. 1–3)
  L.newPage({ skipHeader: true });
  L.drawBanner({
    title: 'Statuten des Sportvereins Kammhöhe',
    subtitle: 'Verein im Sinne von Art. 60 ff. des Schweizerischen Zivilgesetzbuches',
    metaLine: 'Genehmigt durch die ordentliche Generalversammlung vom 12. Juni 2026 · 3684 Kammhöhe',
    bandColor: [48, 52, 58],
    height: 92,
  });

  L.drawHeading('I. Name, Sitz und Zweck', { level: 2, underline: true });
  L.drawHeading('Art. 1 — Name und Sitz', { level: 3 });
  L.drawParagraph(
    'Unter dem Namen «Sportverein Kammhöhe» besteht ein politisch und konfessionell unabhängiger Verein mit Sitz in 3684 Kammhöhe. Der Verein besteht auf unbestimmte Dauer und ist im lokalen Vereinsregister eingetragen.'
  );
  L.drawHeading('Art. 2 — Vereinszweck', { level: 3 });
  L.drawParagraph(
    'Der Verein fördert den Breiten- und Jugendsport in den Abteilungen Leichtathletik, Geräteturnen, Volleyball und Orientierungslauf. Er pflegt den fairen sportlichen Austausch im Sinne des internationalen Grundsatzes Fair Play sowie die Kameradschaft zwischen den Generationen.',
    { inlineForeign: { phrase: 'Fair Play', lang: 'en-GB' } }
  );
  L.drawHeading('Art. 3 — Mittel und Gemeinnützigkeit', { level: 3 });
  L.drawParagraph(
    'Die finanziellen Mittel setzen sich aus Mitgliederbeiträgen, Erträgen aus Vereinsanlässen, freiwilligen Gönnerbeiträgen sowie Beiträgen der Gemeinde Kammhöhe zusammen. Der Verein verfolgt keinen Erwerbszweck.'
  );

  // PAGE 2: Section II Membership (Art. 4–7) & Fee Table
  L.newPage();
  L.drawHeading('II. Mitgliedschaft', { level: 2, underline: true });
  L.drawHeading('Art. 4 — Mitgliederkategorien', { level: 3 });
  L.drawParagraph(
    'Der Verein kennt Aktivmitglieder ab dem vollendeten 18. Altersjahr, Jugendmitglieder vom 7. bis zum 17. Altersjahr, Passivmitglieder ohne Trainingsberechtigung sowie Ehrenmitglieder, die auf Antrag des Vorstands durch die Generalversammlung ernannt werden.',
    { inlineRef: { marker: '1', asReference: true } }
  );

  L.drawTable({
    caption: 'Tabelle 1: Jährliche Mitgliederbeiträge und Stimmrechte nach Kategorie (ab Vereinsjahr 2026/2027).',
    colWidths: [155, 110, 110, 112],
    rows: [
      {
        isHeaderRow: true,
        cells: [
          { text: 'Kategorie', isHeader: true, scope: 'Column' },
          { text: 'Jahresbeitrag (CHF)', isHeader: true, scope: 'Column', align: 'right' },
          { text: 'Trainingsbetrieb', isHeader: true, scope: 'Column' },
          { text: 'Stimmrecht GV', isHeader: true, scope: 'Column' },
        ],
      },
      {
        cells: [
          { text: 'Aktivmitglieder (ab 18 J.)', isHeader: true, scope: 'Row' },
          { text: '140.00', align: 'right' },
          { text: 'Alle Abteilungen' },
          { text: 'Ja (1 Stimme)' },
        ],
      },
      {
        cells: [
          { text: 'Jugendmitglieder (7–17 J.)', isHeader: true, scope: 'Row' },
          { text: '75.00', align: 'right' },
          { text: 'Jugendriegen' },
          { text: 'Ab 16 Jahren' },
        ],
      },
      {
        cells: [
          { text: 'Passivmitglieder', isHeader: true, scope: 'Row' },
          { text: '45.00', align: 'right' },
          { text: 'Keiner' },
          { text: 'Beratend' },
        ],
      },
      {
        cells: [
          { text: 'Ehrenmitglieder', isHeader: true, scope: 'Row' },
          { text: '0.00', align: 'right' },
          { text: 'Alle Abteilungen' },
          { text: 'Ja (1 Stimme)' },
        ],
      },
    ],
  });

  L.drawHeading('Art. 5 — Aufnahme und Austritt', { level: 3 });
  L.drawParagraph(
    'Beitrittsgesuche sind schriftlich an den Vorstand zu richten, der über die provisorische Aufnahme entscheidet. Der Austritt kann jeweils auf Ende des Vereinsjahres (31. Mai) mit einer Kündigungsfrist von dreissig Tagen schriftlich erklärt werden.'
  );
  L.drawHeading('Art. 6 — Ausschluss', { level: 3 });
  L.drawParagraph(
    'Mitglieder, welche den Statuten schwerwiegend zuwiderhandeln oder trotz zweimaliger Mahnung den Jahresbeitrag nicht begleichen, können durch den Vorstand ausgeschlossen werden. Gegen den Entscheid steht innert zwanzig Tagen der Rekurs an die Generalversammlung offen.'
  );

  // PAGE 3: Section III Organisation (14-003 flaw: H4 directly after H2)
  L.newPage();
  L.drawHeading('III. Organisation und Organe des Vereins', { level: 2, underline: true });
  // Mistake 2 (14-003): Heading level skipped — H4 directly follows H2 instead of H3!
  const skipH = L.drawHeading('Art. 7 — Vereinsorgane', { level: isFlawed ? 4 : 3, fontSize: 11 });
  if (isFlawed) {
    mistakes.push({
      condition: '14-003',
      page: skipH.page,
      box: skipH.box.map((n) => Math.round(n * 100) / 100),
      object: skipH.objNum,
      where: 'Page 3, heading "Art. 7 — Vereinsorgane" immediately following H2 "III. Organisation und Organe des Vereins"',
      why: 'Numbered heading levels in descending sequence skip H3, jumping directly from H2 to H4.',
      repair: 'Change the structure element type of "Art. 7 — Vereinsorgane" from H4 to H3.',
      personSupplies: 'H3',
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }
  L.drawParagraph(
    'Die Organe des Sportvereins Kammhöhe sind die Generalversammlung als oberstes Organ, der Vorstand als geschäftsführendes Organ sowie die aus zwei Personen bestehende Revisionsstelle.'
  );

  L.drawHeading('Art. 8 — Ordentliche und ausserordentliche Generalversammlung', { level: 3 });
  L.drawParagraph(
    'Die ordentliche Generalversammlung findet alljährlich im Monat Juni statt. Die Einladung erfolgt mindestens dreissig Tage im Voraus schriftlich oder elektronisch unter Bekanntgabe der Traktandenliste. Ein Fünftel der stimmberechtigten Mitglieder kann jederzeit die Einberufung einer ausserordentlichen Versammlung verlangen.'
  );

  L.drawHeading('Art. 9 — Vorstand und Amtsdauer', { level: 3 });
  L.drawParagraph(
    'Der Vorstand besteht aus fünf bis sieben Mitgliedern (Präsidium, Vizepräsidium, Kassieramt, Aktuariat, Technische Leitung sowie bis zu zwei Beisitzenden). Die Amtsdauer beträgt zwei Jahre; Wiederwahl ist uneingeschränkt zulässig.'
  );

  // PAGE 4: General Assembly Statutory Agenda (16-001 flaw: ordered list missing ListNumbering)
  L.newPage();
  L.drawHeading('IV. Befugnisse der Generalversammlung und Finanzen', { level: 2, underline: true });
  L.drawHeading('Art. 10 — Ordentliche Traktanden', { level: 3 });
  L.drawParagraph(
    'Der ordentlichen Generalversammlung stehen zwingend die folgenden Geschäfte in nachstehender Reihenfolge zu:'
  );

  // Mistake 3 (16-001): Ordered list omits ListNumbering attribute!
  const agendaList = L.drawList(
    [
      'Genehmigung des Protokolls der letzten ordentlichen Generalversammlung.',
      'Abnahme der Jahresberichte des Präsidiums und der Technischen Leitung.',
      'Abnahme der Jahresrechnung, des Revisorenberichts sowie Erteilung der Décharge an den Vorstand.',
      'Genehmigung des Budgets und Festsetzung der Mitgliederbeiträge für das neue Vereinsjahr.',
      'Wahlen in den Vorstand, der Revisionsstelle sowie Behandlung fristgerecht eingereichter Anträge.',
    ],
    {
      ordered: true,
      listNumbering: 'Decimal',
      omitListNumbering: isFlawed,
    }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '16-001',
      page: agendaList.page,
      box: agendaList.box.map((n) => Math.round(n * 100) / 100),
      object: agendaList.objNum,
      where: 'Page 4, numbered 1–5 statutory agenda list under Art. 10',
      why: 'The ordered list lacks a ListNumbering attribute on its L structure element.',
      repair: 'Add a List attribute dictionary << /O /List /ListNumbering /Decimal >> to the L structure element.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  L.drawHeading('Art. 11 — Beschlussfassung und Mehrheiten', { level: 3 });
  L.drawParagraph(
    'Die Generalversammlung fasst ihre Beschlüsse mit dem einfachen Mehr der abgegebenen gültigen Stimmen. Bei Stimmengleichheit gibt das Präsidium den Stichentscheid. Für Statutenänderungen ist eine Zweidrittelmehrheit der anwesenden Stimmberechtigten erforderlich.',
    { inlineRef: { marker: '2', asReference: true } }
  );

  // PAGE 5: Liability, Dissolution, Footnotes with duplicate ID (19-004) + Footer missing subtype (18-002)
  L.newPage();
  if (isFlawed && footerFlawHit) {
    mistakes.push({
      condition: '18-002',
      page: footerFlawHit.page,
      box: footerFlawHit.box.map((n) => Math.round(n * 100) / 100),
      object: footerFlawHit.object,
      where: 'Page 5, running footer "Sportverein Kammhöhe · Turnhallenweg 6 · 3684 Kammhöhe / Seite 5"',
      why: 'The running footer is marked as a generic /Artifact BMC without the Pagination /Subtype /Footer classification.',
      repair: 'Replace /Artifact BMC with /Artifact << /Type /Pagination /Subtype /Footer >> BDC for the page 5 footer.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: [],
    });
  }

  L.drawHeading('V. Haftung, Datenschutz und Auflösung', { level: 2, underline: true });
  L.drawHeading('Art. 12 — Haftung des Vereins', { level: 3 });
  L.drawParagraph(
    'Für Verbindlichkeiten des Vereins haftet ausschliesslich das Vereinsvermögen. Eine persönliche Haftung der einzelnen Mitglieder sowie eine Nachschusspflicht sind vollständig ausgeschlossen.'
  );
  L.drawHeading('Art. 13 — Versicherung und Unfallschutz', { level: 3 });
  L.drawParagraph(
    'Jedes Mitglied ist für eine ausreichende Kranken- und Unfallversicherung selbst verantwortlich. Der Verein unterhält eine Vereinshaftpflichtversicherung für offizielle Trainings- und Wettkampfanlässe.'
  );
  L.drawHeading('Art. 14 — Auflösung des Vereins', { level: 3 });
  L.drawParagraph(
    'Die Auflösung des Sportvereins Kammhöhe kann nur an einer eigens zu diesem Zweck einberufenen ausserordentlichen Generalversammlung mit einer Dreiviertelmehrheit beschlossen werden. Ein nach Liquidation verbleibendes Vermögen wird der Gemeinde Kammhöhe zur Förderung des Jugendsports übergeben.'
  );

  L.drawDecorationBar({ height: 0.7, width: 130, color: [130, 134, 140], spaceBefore: 16, spaceAfter: 6 });
  L.drawFootnote(
    '1',
    'Familien mit zwei oder mehr Kindern in den Jugendriegen erhalten ab dem zweiten Kind eine Ermässigung von CHF 20.00 pro Jahr.',
    { id: isFlawed ? 'fn-kamm-dup' : 'fn-kamm-1' }
  );
  // Mistake 4 (19-004): Duplicate /ID on second Note element!
  const fn2 = L.drawFootnote(
    '2',
    'Anträge auf Statutenänderung müssen mindestens vierzig Tage vor der Generalversammlung schriftlich beim Vorstand eintreffen.',
    { id: isFlawed ? 'fn-kamm-dup' : 'fn-kamm-2' }
  );
  if (isFlawed) {
    mistakes.push({
      condition: '19-004',
      page: fn2.page,
      box: fn2.box.map((n) => Math.round(n * 100) / 100),
      object: fn2.objNum,
      where: 'Page 5, footnote 2 Note structure element sharing duplicate /ID "fn-kamm-dup"',
      why: 'Both Note structure elements on page 5 share the identical ID entry "fn-kamm-dup", making the ID non-unique.',
      repair: 'Assign distinct unique ID entries ("fn-kamm-1" and "fn-kamm-2") to the two Note elements and update StructTreeRoot /IDTree.',
      personSupplies: null,
      evidenceNeeded: 'file',
      acceptAlso: [],
    });
  }

  // PAGE 6: Board Contact Block wrongly tagged as Table (15-004 flaw: layout table!)
  L.newPage();
  L.drawHeading('VI. Übergangsbestimmungen und Kontaktstellen', { level: 2, underline: true });
  L.drawParagraph(
    'Diese Statuten ersetzen die Fassung vom 8. Juni 2018 und treten unmittelbar nach Genehmigung durch die Generalversammlung in Kraft. Für Anfragen stehen folgende Ansprechpersonen des Vorstands zur Verfügung:'
  );

  // Mistake 5 (15-004): Non-tabular 2-column visual address/contact layout tagged as <Table> in flawed version!
  // Pixels are 100% IDENTICAL between correct (<Div>/<P>) and flawed (<Table>/<TR>/<TD>)!
  const contactTop = L.y + 4;
  const contactPage = L.page.index + 1;
  const colW = (L.contentW - 20) / 2;
  const lx = L.marginL;
  const rx = L.marginL + colW + 20;
  const o = L.ops();
  const blocks = [
    { x: lx, y: L.y, lines: ['Präsidium: Martin Zbinden', 'Turnhallenweg 6, 3684 Kammhöhe', 'praesidium@sv-kammhoehe.example'] },
    { x: rx, y: L.y, lines: ['Kassieramt: Regula Frei', 'Sonnenrain 11, 3684 Kammhöhe', 'finanzen@sv-kammhoehe.example'] },
  ];

  // Subtle decorative background cards as Artifact (identical in both!)
  const cardH = 54;
  const cardBot = contactTop - cardH;
  o.push('/Artifact BMC', 'q', '0.97 0.96 0.96 rg');
  o.push(`${lx.toFixed(2)} ${cardBot.toFixed(2)} ${colW.toFixed(2)} ${cardH} re f`);
  o.push(`${rx.toFixed(2)} ${cardBot.toFixed(2)} ${colW.toFixed(2)} ${cardH} re f`);
  o.push('0.78 0.74 0.74 RG 0.6 w');
  o.push(`${lx.toFixed(2)} ${cardBot.toFixed(2)} ${colW.toFixed(2)} ${cardH} re S`);
  o.push(`${rx.toFixed(2)} ${cardBot.toFixed(2)} ${colW.toFixed(2)} ${cardH} re S`);
  o.push('Q', 'EMC');

  let contactObjNum = null;
  if (!isFlawed) {
    const divElem = pdf.createStructElem('Div');
    pdf.appendChild(pdf.structRoot, divElem);
    for (const b of blocks) {
      const pElem = pdf.createStructElem('P');
      pdf.appendChild(divElem, pElem);
      const mc = pdf.allocMcid(L.page, pElem);
      o.push(`/P << /MCID ${mc} >> BDC`);
      let cy = contactTop - 16;
      b.lines.forEach((ln, idx) => {
        L._emitTextOps(o, idx === 0 ? 'F5' : 'F4', 9.2, b.x + 10, cy, ln, idx === 0 ? [148, 28, 38] : [38, 42, 48]);
        cy -= 14;
      });
      o.push('EMC');
    }
    contactObjNum = divElem.num;
  } else {
    // Flawed (15-004): Contact cards wrongly tagged as a layout Table!
    const tblElem = pdf.createStructElem('Table');
    pdf.appendChild(pdf.structRoot, tblElem);
    const trElem = pdf.createStructElem('TR');
    pdf.appendChild(tblElem, trElem);
    for (const b of blocks) {
      const tdElem = pdf.createStructElem('TD');
      pdf.appendChild(trElem, tdElem);
      const mc = pdf.allocMcid(L.page, tdElem);
      o.push(`/TD << /MCID ${mc} >> BDC`);
      let cy = contactTop - 16;
      b.lines.forEach((ln, idx) => {
        L._emitTextOps(o, idx === 0 ? 'F5' : 'F4', 9.2, b.x + 10, cy, ln, idx === 0 ? [148, 28, 38] : [38, 42, 48]);
        cy -= 14;
      });
      o.push('EMC');
    }
    contactObjNum = tblElem.num;
    mistakes.push({
      condition: '15-004',
      page: contactPage,
      box: [lx, cardBot, rx + colW, contactTop].map((n) => Math.round(n * 100) / 100),
      object: contactObjNum,
      where: 'Page 6, side-by-side contact cards for Präsidium and Kassieramt',
      why: 'Two visual contact cards that are not organized as tabular row-and-column data are tagged as a Table with TR and TD elements.',
      repair: 'Replace the layout Table/TR/TD wrapper with a Div containing two P structure elements.',
      personSupplies: null,
      evidenceNeeded: 'picture and tags',
      acceptAlso: ['01-006'],
    });
  }
  L.y = cardBot - 16;

  // PAGE 7: Online Statutes Link (28-012 flaw: Link missing Contents) & Application Form
  L.newPage();
  L.drawHeading('VII. Beitrittserklärung und Vereinsportal', { level: 2, underline: true });
  L.drawParagraph(
    'Die jeweils gültigen Statuten, Trainingspläne und die Protokolle der Generalversammlung sind auf der Vereinswebsite abrufbar.'
  );

  // Mistake 6 (28-012): Link annotation omits /Contents alternate description!
  const clubLink = L.drawLinkLine({
    prefix: 'Vereinswebsite und Statutenarchiv:',
    linkText: 'https://sv-kammhoehe.example/statuten',
    uri: 'https://sv-kammhoehe.example/statuten',
    contents: 'Statutenarchiv und Trainingspläne des Sportvereins Kammhöhe öffnen',
    flawOmitContents: isFlawed,
  });
  if (isFlawed) {
    mistakes.push({
      condition: '28-012',
      page: clubLink.page,
      box: clubLink.box.map((n) => Math.round(n * 100) / 100),
      object: clubLink.objNum,
      where: 'Page 7, Link annotation for "https://sv-kammhoehe.example/statuten"',
      why: 'The Link annotation dictionary does not include an alternate description in its Contents entry.',
      repair: 'Add a descriptive /Contents entry to the Link annotation dictionary explaining the destination.',
      personSupplies: 'Statutenarchiv und Trainingspläne des Sportvereins Kammhöhe öffnen',
      evidenceNeeded: 'file',
      acceptAlso: ['28-004'],
    });
  }

  L.drawTextFieldRow({
    label: 'Vorname und Name:',
    fieldName: 'mitglied_name',
    tu: 'Vorname und Nachname der antragstellenden Person',
  });
  L.drawTextFieldRow({
    label: 'Gewünschte Abteilung:',
    fieldName: 'mitglied_abteilung',
    tu: 'Gewünschte Sportabteilung (Leichtathletik, Turnen, Volleyball oder OL)',
  });
  L.drawCheckboxRow({
    label: 'Ich anerkenne die Statuten des Sportvereins Kammhöhe vom 12. Juni 2026.',
    fieldName: 'statuten_ok',
    tu: 'Bestätigung der Anerkennung der Vereinsstatuten',
  });

  const buffer = pdf.finalize();
  return {
    buffer,
    pages: pdf.pages.length,
    mistakes: isFlawed ? mistakes : [],
  };
}
