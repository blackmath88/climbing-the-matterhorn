// Batch 4: Conditions 05-003, 08-001, 08-002, 12-001, 13-002, 13-007, 14-004, 14-005
// (8 conditions x 5 files = 40 files)

import { UADocument } from '../lib/doc.mjs';
import { name, lit, stream, pdfString, utf16Hex } from '../lib/pdf.mjs';
import { renderTextBitmapRGB } from '../lib/raster.mjs';
import {
  makeId,
  makeKeyEntry,
  addRichMunicipalReportDE,
  addRichConservatoryGuideFR,
  addRichFerryTariffIT,
  addRichLabReportEN,
} from '../lib/helpers.mjs';

function makeSimpleAppearance(doc, w, h, drawOps) {
  return doc.writer.add(stream({
    Type: name('XObject'),
    Subtype: name('Form'),
    BBox: [0, 0, w, h],
    Resources: {},
  }, drawOps));
}

function addRasterImageXObject(doc, lines, opts = {}) {
  const { width, height, rgb } = renderTextBitmapRGB(lines, opts);
  const imgRef = doc.writer.add(stream({
    Type: name('XObject'),
    Subtype: name('Image'),
    Width: width,
    Height: height,
    ColorSpace: name('DeviceRGB'),
    BitsPerComponent: 8,
  }, rgb, true));
  const imgName = `Im${imgRef.num}`;
  if (doc.useInheritedResources) doc.extraXObjects[imgName] = imgRef;
  else doc.page.xobjects[imgName] = imgRef;
  return { imgRef, imgName, width, height };
}

export function buildBatch04() {
  const results = [];

  // =========================================================================
  // 05-003: JavaScript uses beep function without another means of notification.
  // Already used: beep on opening, beep on validation
  // =========================================================================
  {
    const pairA = makeId('05-003-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-003-A-${mode}`;
      const doc = new UADocument({
        title: 'Ausleihverlängerung Bibliothek Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindebibliothek Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const js = isFail
        ? 'app.beep(0);'
        : 'app.beep(0); var s=this.getField("Statusmeldung"); if(s) s.value="Verlängerung vorgemerkt."; app.alert("Verlängerung vorgemerkt.");';
      const apBtn = makeSimpleAppearance(doc, 96, 22, 'q 0.92 0.95 0.98 rg 0 0 96 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 96 22 re S Q');
      const apTxt = makeSimpleAppearance(doc, 140, 20, 'q 0.98 0.98 0.99 rg 0 0 140 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 140 20 re S Q');
      const f1 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Verlängerung bestätigen') });
      doc.docChildren.push(f1.ref);
      const btn = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Btn'),
        Ff: 65536,
        T: utf16Hex('Bestaetigen'),
        TU: utf16Hex('Ausleihverlängerung bestätigen'),
        Rect: [424, 680, 520, 702],
        F: 4,
        AP: { N: apBtn },
        A: { Type: name('Action'), S: name('JavaScript'), JS: lit(js) },
      }, { pageIdx: 1, structParentElem: f1 });
      const f2 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Statusmeldung') });
      doc.docChildren.push(f2.ref);
      const st = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('Statusmeldung'),
        TU: utf16Hex('Statusmeldung der Verlängerung'),
        Rect: [274, 681, 414, 701],
        F: 4,
        AP: { N: apTxt },
      }, { pageIdx: 1, structParentElem: f2 });
      doc.extraCatalogEntries.AcroForm = { Fields: [btn.ref, st.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Pushbutton MouseUp JavaScript calls app.beep(0) with no visual message, alert, or status-field update'
            : 'Same pushbutton JavaScript calls app.beep(0) together with a status-field update and app.alert()',
          page: 2,
          where: 'Page 2 Pushbutton Widget /A /JS',
          why: isFail
            ? 'The button script notifies the user solely with app.beep(0) and provides no non-audio notification.'
            : 'The button script pairs app.beep(0) with both a visible status field update and an alert dialog.',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('05-003-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-003-B-${mode}`;
      const doc = new UADocument({
        title: 'Inscription club sportif de Valclair 2026',
        lang: 'fr-CH',
        author: 'Club sportif de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const ksJs = isFail
        ? 'if(event.change && event.change.match(/[^0-9]/)){ event.rc=false; app.beep(0); }'
        : 'if(event.change && event.change.match(/[^0-9]/)){ event.rc=false; app.beep(0); var h=this.getField("AideCode"); if(h) h.value="Chiffres uniquement."; }';
      const apTxt = makeSimpleAppearance(doc, 110, 20, 'q 0.98 0.98 0.99 rg 0 0 110 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 110 20 re S Q');
      const f1 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Code postal') });
      doc.docChildren.push(f1.ref);
      const cp = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('CodePostal'),
        TU: utf16Hex('Code postal à quatre chiffres'),
        Rect: [410, 680, 520, 700],
        F: 4,
        AP: { N: apTxt },
        AA: { K: { Type: name('Action'), S: name('JavaScript'), JS: lit(ksJs) } },
      }, { pageIdx: 1, structParentElem: f1 });
      const f2 = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Message d\u2019aide code postal') });
      doc.docChildren.push(f2.ref);
      const aide = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('AideCode'),
        TU: utf16Hex('Message d\u2019aide pour le code postal'),
        Rect: [280, 680, 400, 700],
        F: 4,
        AP: { N: apTxt },
      }, { pageIdx: 1, structParentElem: f2 });
      doc.extraCatalogEntries.AcroForm = { Fields: [cp.ref, aide.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Text-field Keystroke (/AA /K) JavaScript rejects non-digits with app.beep(0) alone'
            : 'Same Keystroke JavaScript pairs app.beep(0) with a visible text message in the AideCode field',
          page: 2,
          where: 'Page 2 Widget CodePostal /AA /K /JS',
          why: isFail
            ? 'The keystroke handler signals rejected input using only app.beep(0) without any visual notification.'
            : 'The keystroke handler provides a visible text message in AideCode alongside app.beep(0).',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: document-level helper calling app.beep(0) + app.alert + status field
    {
      const seed = '05-003-extra';
      const doc = new UADocument({
        title: 'Alderbrook Permit Fee Calculator 2026',
        lang: 'en-GB',
        author: 'Alderbrook Planning Office',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const jsHelper = 'function notifyStatus(msg){ app.beep(0); var b=this.getField("StatusBanner"); if(b) b.value=msg; app.alert(msg, 3); }';
      const jsRef = doc.writer.add({ Type: name('Action'), S: name('JavaScript'), JS: lit(jsHelper) });
      doc.extraCatalogEntries.Names = { JavaScript: { Names: [lit('NotifyHelper'), jsRef] } };
      const apTxt = makeSimpleAppearance(doc, 130, 20, 'q 0.98 0.98 0.99 rg 0 0 130 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 130 20 re S Q');
      const f = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Fee calculation status banner') });
      doc.docChildren.push(f.ref);
      const fld = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('StatusBanner'),
        TU: utf16Hex('Status message for permit fee calculation'),
        Rect: [390, 680, 520, 700],
        F: 4,
        AP: { N: apTxt },
      }, { pageIdx: 1, structParentElem: f });
      doc.extraCatalogEntries.AcroForm = { Fields: [fld.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-003',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Document-level JavaScript helper calls app.beep(0) together with both StatusBanner text update and app.alert()',
          page: 2,
          where: 'Catalog /Names /JavaScript',
          why: 'Every invocation of app.beep(0) is paired with visual text and dialog notifications.',
          evidenceNeeded: 'script',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 08-001: OCR-generated text contains significant errors.
  // Already used: OCR changes a date, OCR drops digits
  // =========================================================================
  {
    const pairA = makeId('08-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `08-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Water Advisory Scan Archive 2026',
        lang: 'en-GB',
        author: 'Alderbrook Water Board',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Scanned Field Notice');
      doc.ensureSpace(60);
      const yTop = doc.cursorY;
      const scanLines = ['ADVISORY: DO NOT DRINK TAP WATER', 'WITHOUT BOILING FOR THREE MINUTES.'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 360;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;

      // Draw scanned image as Artifact background
      doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
      doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
      doc.page.ops.push('EMC');

      // Overlay invisible 3 Tr OCR text layer tagged as P
      const pOcr = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pOcr.ref);
      const ocrText = isFail
        ? 'ADVISORY: DO DRINK TAP WATER WITHOUT BOILING FOR THREE MINUTES.' // negation dropped!
        : 'ADVISORY: DO NOT DRINK TAP WATER WITHOUT BOILING FOR THREE MINUTES.';
      doc.beginMarked(pOcr, 'P');
      const enc = doc.encodeText('F1', ocrText);
      doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
      doc.endMarked();
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Scanned raster image says "DO NOT DRINK TAP WATER WITHOUT BOILING" while invisible 3 Tr OCR text drops "NOT" (opposite meaning)'
            : 'Invisible 3 Tr OCR text accurately matches the scanned raster image including "DO NOT DRINK"',
          page: 2,
          where: 'Page 2 scanned Image XObject vs invisible 3 Tr OCR text in StructElem /P',
          why: isFail
            ? 'The OCR text omits the word NOT from a drinking-water safety notice, reversing its meaning.'
            : 'The OCR text layer matches the scanned notice word for word.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('08-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `08-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Dosierhinweis Gemeindepraxis Tannwil 2026',
        lang: 'de-CH',
        author: 'Gesundheitsstelle Tannwil',
        footerPrefix: 'Seite',
        seed,
        useInheritedResources: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Gescanntes Dosiermerkblatt');
      doc.ensureSpace(60);
      const yTop = doc.cursorY;
      const scanLines = ['EINNAHME: 5 ML PRO TAG', 'NACH DER MAHLZEIT EINNEHMEN.'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 340;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;

      doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
      doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
      doc.page.ops.push('EMC');

      const pOcr = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pOcr.ref);
      const ocrText = isFail
        ? 'EINNAHME: 5 DL PRO TAG NACH DER MAHLZEIT EINNEHMEN.' // ML misread as DL (100x unit error!)
        : 'EINNAHME: 5 ML PRO TAG NACH DER MAHLZEIT EINNEHMEN.';
      doc.beginMarked(pOcr, 'P');
      const enc = doc.encodeText('F1', ocrText);
      doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
      doc.endMarked();
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Scanned dosage sheet reads "5 ML PRO TAG" while invisible 3 Tr OCR text misreads the unit as "5 DL PRO TAG" (100x error)'
            : 'Invisible 3 Tr OCR text accurately preserves the unit "5 ML PRO TAG"',
          page: 2,
          where: 'Page 2 scanned Image XObject vs invisible 3 Tr OCR text in StructElem /P',
          why: isFail
            ? 'The OCR text misrecognises the dosage unit ML as DL, creating a hundredfold measurement error.'
            : 'The OCR text faithfully reproduces the scanned dosage unit ML.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: accurate OCR over scanned plaque with unusual proper noun
    {
      const seed = '08-001-extra';
      const doc = new UADocument({
        title: 'Plaque historique scannée — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Archives de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.ensureSpace(60);
      const yTop = doc.cursorY;
      const scanLines = ['PONT DE VALCLAIR-SUR-LOUVE', 'CONSTRUIT EN 1884 PAR L. MERCIER'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 340;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;
      doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
      doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
      doc.page.ops.push('EMC');
      const pOcr = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pOcr.ref);
      doc.beginMarked(pOcr, 'P');
      const enc = doc.encodeText('F1', 'PONT DE VALCLAIR-SUR-LOUVE CONSTRUIT EN 1884 PAR L. MERCIER');
      doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
      doc.endMarked();
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Scanned raster plaque with invisible 3 Tr OCR text layer that accurately transcribes an uncommon hyphenated place name',
          page: 2,
          where: 'Page 2 scanned Image XObject and 3 Tr OCR text',
          why: 'Despite using an invisible OCR text layer over a raster scan, every character matches the image accurately.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 08-002: OCR-generated text is not tagged (See: 01-006)
  // Already used: OCR text outside the tree, OCR text as artifact
  // =========================================================================
  {
    const pairA = makeId('08-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `08-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Regolamento parcheggio scansionato — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Comune di Porto Chiaro',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.ensureSpace(64);
      const yTop = doc.cursorY;
      const scanLines = ['SOSTA CONSENTITA DALLE 08:00 ALLE 19:00', 'ESPORRE IL DISCO ORARIO SUL CRUSCOTTO.'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 360;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;
      const ocrText = 'SOSTA CONSENTITA DALLE 08:00 ALLE 19:00 ESPORRE IL DISCO ORARIO SUL CRUSCOTTO.';
      const enc = doc.encodeText('F1', ocrText);

      if (isFail) {
        // Both raster scan and invisible 3 Tr OCR text are lumped inside a generic <Figure> tag instead of <P>
        const fig = doc.createStructElem('Figure', doc.docElemRef, {
          Alt: utf16Hex('Avviso scansionato sul parcheggio'),
          A: { O: name('Layout'), BBox: [56, y0, 56 + drawW, y0 + drawH] },
        });
        doc.docChildren.push(fig.ref);
        doc.beginMarked(fig, 'Figure');
        doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
        doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
        doc.endMarked();
      } else {
        doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
        doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
        doc.page.ops.push('EMC');
        const pOcr = doc.createStructElem('P', doc.docElemRef);
        doc.docChildren.push(pOcr.ref);
        doc.beginMarked(pOcr, 'P');
        doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
        doc.endMarked();
      }
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Invisible 3 Tr OCR text is buried inside a generic <Figure> tag with a short Alt instead of being tagged as <P>'
            : 'Raster scan is marked Artifact and the invisible 3 Tr OCR text is properly tagged as <P>',
          page: 2,
          where: 'Page 2 StructElem /Figure vs /P wrapping 3 Tr OCR text',
          why: isFail
            ? 'The OCR-generated text is hidden inside a Figure tag with generic Alt rather than tagged as real text structure.'
            : 'The OCR-generated text is tagged as a P structure element while the scan bitmap is marked Artifact.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    const pairB = makeId('08-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `08-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Procès-verbal scanné — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Secrétariat de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.ensureSpace(64);
      const yTop = doc.cursorY;
      const scanLines = ['DECISION DU COMITE: BUDGET APPROUVE', 'A L UNANIMITE LE 12 OCTOBRE 2026.'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 360;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;
      const ocrText = 'DECISION DU COMITE: BUDGET APPROUVE A L UNANIMITE LE 12 OCTOBRE 2026.';
      const enc = doc.encodeText('F1', ocrText);

      doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
      doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
      doc.page.ops.push('EMC');

      if (isFail) {
        // OCR text placed inside <Private> (application-private container ignored by assistive technology)
        const priv = doc.createStructElem('Private', doc.docElemRef);
        doc.docChildren.push(priv.ref);
        doc.beginMarked(priv, 'Private');
        doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
        doc.endMarked();
      } else {
        const pOcr = doc.createStructElem('P', doc.docElemRef);
        doc.docChildren.push(pOcr.ref);
        doc.beginMarked(pOcr, 'P');
        doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 18).toFixed(2)} Tm ${enc} Tj 0 Tr ET`);
        doc.endMarked();
      }
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Invisible 3 Tr OCR text is placed inside a <Private> structure element (ignored by assistive technology) instead of <P>'
            : 'Invisible 3 Tr OCR text is tagged with a semantic <P> element',
          page: 2,
          where: 'Page 2 StructElem /Private vs /P wrapping 3 Tr OCR text',
          why: isFail
            ? 'The OCR-generated text is hidden inside a Private structure element rather than tagged as semantic text.'
            : 'The OCR-generated text is properly tagged inside a P structure element.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    // Extra suspicious-looking correct file: scanned raster Artifact + invisible 3 Tr OCR properly tagged as H3 + P
    {
      const seed = '08-002-extra';
      const doc = new UADocument({
        title: 'Archivurkunde gescannt — Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindearchiv Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.ensureSpace(64);
      const yTop = doc.cursorY;
      const scanLines = ['GRENZPROTOKOLL NORDWALD', 'BESTAETIGT AM 14 MAI 1908.'];
      const { imgName, width, height } = addRasterImageXObject(doc, scanLines, { scale: 2 });
      const drawW = 340;
      const drawH = Math.round((height / width) * drawW);
      const y0 = yTop - drawH;
      doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
      doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
      doc.page.ops.push('EMC');

      const h3 = doc.createStructElem('H3', doc.docElemRef);
      doc.docChildren.push(h3.ref);
      doc.beginMarked(h3, 'H3');
      doc.page.ops.push(`BT 3 Tr /F2 10 Tf 1 0 0 1 64 ${(y0 + 28).toFixed(2)} Tm ${doc.encodeText('F2', 'GRENZPROTOKOLL NORDWALD')} Tj 0 Tr ET`);
      doc.endMarked();

      const pOcr = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pOcr.ref);
      doc.beginMarked(pOcr, 'P');
      doc.page.ops.push(`BT 3 Tr /F1 9.5 Tf 1 0 0 1 64 ${(y0 + 12).toFixed(2)} Tm ${doc.encodeText('F1', 'BESTAETIGT AM 14 MAI 1908.')} Tj 0 Tr ET`);
      doc.endMarked();
      doc.cursorY = y0 - 14;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '08-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Scanned raster image marked Artifact with invisible 3 Tr OCR text split semantically into H3 and P elements',
          page: 2,
          where: 'Page 2 StructElem /H3 and /P over raster scan',
          why: 'All OCR-generated text over the raster scan is properly tagged with semantic H3 and P elements.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 12-001: Stretched characters are not represented appropriately.
  // Already used: dash from five hyphens, bracket from three pipes
  // =========================================================================
  {
    const pairA = makeId('12-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `12-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Prozessablauf Werkbetrieb Tannwil 2026',
        lang: 'de-CH',
        author: 'Werkbetrieb Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Meldeweg Störungen');
      doc.addParagraph([
        { text: 'Meldung Eingang ' },
        isFail
          ? { text: '------>' } // stretched arrow from six hyphens + > with NO ActualText
          : { text: '------>', tag: 'Span', actualText: '\u2192' },
        { text: ' Pikettdienst ' },
        isFail
          ? { text: '------>' }
          : { text: '------>', tag: 'Span', actualText: '\u2192' },
        { text: ' Einsatzrapport.' },
      ]);

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '12-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Flow arrows constructed from six hyphens and a greater-than sign (------>) with no ActualText replacement'
            : 'Same stretched arrow glyphs wrapped in Span with /ActualText set to the Unicode arrow (U+2192)',
          page: 2,
          where: 'Page 2 Section 4 StructElem /P',
          why: isFail
            ? 'The stretched ASCII arrows (------>) are tagged as raw punctuation without ActualText.'
            : 'Each stretched arrow is wrapped in a Span with ActualText providing the single Unicode arrow character.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('12-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `12-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Indice del catalogo — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Archivio Portuale',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Elenco allegati');
      doc.ensureSpace(22);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);

      const leftText = 'Allegato A: Mappa degli scali';
      const dots = '. . . . . . . . . . . . . . .';
      const rightText = 'Pag. 12';
      const xLeft = 56;
      const xDots = 210;
      const xRight = 350;

      if (isFail) {
        // Dot leader tagged as real P text without Artifact or ActualText
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10, xLeft, y - 10, leftText);
        doc.drawTextLine('F1', 10, xDots, y - 10, dots);
        doc.drawTextLine('F1', 10, xRight, y - 10, rightText);
        doc.endMarked();
      } else {
        // Close P before Artifact dot leader, then resume P (cleanly satisfies 01-003 too!)
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10, xLeft, y - 10, leftText);
        doc.endMarked();
        doc.page.ops.push('/Artifact << /Type /Layout >> BDC');
        doc.drawTextLine('F1', 10, xDots, y - 10, dots);
        doc.page.ops.push('EMC');
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10, xRight, y - 10, rightText);
        doc.endMarked();
      }
      doc.cursorY = y - 20;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '12-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Stretched dot leader of 15 spaced periods tagged as real text inside P without Artifact or ActualText'
            : 'Same stretched dot leader separated out as a Layout Artifact between tagged P runs',
          page: 2,
          where: 'Page 2 Section 4 StructElem /P dot leader',
          why: isFail
            ? 'The repeated spaced periods forming a visual leader are tagged as real text instead of an Artifact.'
            : 'The visual dot leader is marked as a Layout Artifact outside the tagged text runs.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: repeated ===> with ActualText + literal --- inside <Code>
    {
      const seed = '12-001-extra';
      const doc = new UADocument({
        title: 'Alderbrook Telemetry Format Specification 2026',
        lang: 'en-GB',
        author: 'Alderbrook Monitoring Office',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addParagraph([
        { text: 'Packet routing: Sensor ' },
        { text: '=====>', tag: 'Span', actualText: '\u21D2' },
        { text: ' Logger. Each YAML record begins with the literal header delimiter ' },
        { text: '---', tag: 'Code' },
        { text: ' as defined in the export format.' },
      ]);

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '12-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Stretched arrow =====> has /ActualText (U+21D2) and literal YAML delimiter "---" is tagged as Code',
          page: 2,
          where: 'Page 2 StructElem /Span (/ActualText) and /Code',
          why: 'The stretched arrow provides ActualText and the three hyphens inside Code are literal syntax, not a stretched character.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 13-002: Link with meaningful background missing alt describing both link and graphic.
  // Already used: hearing loop, step free, bicycle icon, warning triangle
  // =========================================================================
  {
    const pairA = makeId('13-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `13-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Servizi al terminal — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Società di Navigazione',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.ensureSpace(40);
      const y = doc.cursorY;
      const x0 = 56, y0 = y - 30, w = 130, h = 28;
      const desc = isFail
        ? 'Informazioni del terminal Porto Chiaro' // omits Wi-Fi icon meaning!
        : 'Icona Wi-Fi gratuito — apri le istruzioni di connessione del terminal Porto Chiaro';

      const linkElem = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex(desc) });
      doc.docChildren.push(linkElem.ref);
      doc.beginMarked(linkElem, 'Link');
      // Draw meaningful Wi-Fi concentric arcs icon + label inside link box
      doc.page.ops.push([
        `q 0.93 0.96 1 rg ${x0} ${y0} ${w} ${h} re f`,
        `0.15 0.38 0.68 RG 1.2 w ${x0} ${y0} ${w} ${h} re S`,
        // Wi-Fi dot + 2 arcs
        `0.12 0.36 0.66 rg ${x0 + 14} ${y0 + 7} 3 3 re f`,
        `0.12 0.36 0.66 RG 1.4 w ${x0 + 10} ${y0 + 13} m ${x0 + 15.5} ${y0 + 17} ${x0 + 21} ${y0 + 13} y S`,
        `${x0 + 7} ${y0 + 17} m ${x0 + 15.5} ${y0 + 23} ${x0 + 24} ${y0 + 17} y S Q`,
      ].join('\n'));
      doc.drawTextLine('F2', 9.5, x0 + 30, y0 + 10, 'Porto Chiaro', '0.1 0.25 0.5 rg');
      doc.endMarked();

      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [x0, y0, x0 + w, y0 + h],
        Contents: utf16Hex(desc),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('URI'), URI: lit('https://verbania-nord.example/wifi') },
      }, { pageIdx: 1, structParentElem: linkElem });
      doc.cursorY = y0 - 10;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Link with a Wi-Fi icon background has Alt/Contents naming only the terminal, omitting the Wi-Fi graphic meaning'
            : 'Same Wi-Fi icon link has Alt/Contents describing both the free Wi-Fi icon and the link destination',
          page: 2,
          where: 'Page 2 Link annotation /Contents and StructElem /Link /Alt',
          why: isFail
            ? 'The alternative text names only the terminal and omits the meaning conveyed by the Wi-Fi icon.'
            : 'The alternative text describes both the Wi-Fi icon and the destination of the link.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('13-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `13-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Sécurité des sentiers — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Parc régional de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.ensureSpace(40);
      const y = doc.cursorY;
      const x0 = 56, y0 = y - 30, w = 136, h = 28;
      const desc = isFail
        ? 'Croix blanche sur carré vert' // describes graphic only, omits link purpose!
        : 'Icône premiers secours — ouvrir la liste des numéros d\u2019urgence du parc';

      const linkElem = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex(desc) });
      doc.docChildren.push(linkElem.ref);
      doc.beginMarked(linkElem, 'Link');
      doc.page.ops.push([
        `q 0.92 0.97 0.93 rg ${x0} ${y0} ${w} ${h} re f`,
        `0.12 0.52 0.24 RG 1 w ${x0} ${y0} ${w} ${h} re S`,
        // Green first-aid square with white cross
        `0.12 0.55 0.25 rg ${x0 + 6} ${y0 + 5} 18 18 re f`,
        `1 1 1 rg ${x0 + 13} ${y0 + 8} 4 12 re f ${x0 + 9} ${y0 + 12} 12 4 re f Q`,
      ].join('\n'));
      doc.drawTextLine('F2', 9.5, x0 + 30, y0 + 10, 'Parc Valclair', '0.1 0.35 0.18 rg');
      doc.endMarked();

      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [x0, y0, x0 + w, y0 + h],
        Contents: utf16Hex(desc),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('URI'), URI: lit('https://valclair-parc.example/secours') },
      }, { pageIdx: 1, structParentElem: linkElem });
      doc.cursorY = y0 - 10;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Link with a First-Aid cross icon has Alt/Contents describing only the green cross appearance, omitting the link destination'
            : 'Same First-Aid icon link describes both the first-aid symbol and the emergency-numbers link purpose',
          page: 2,
          where: 'Page 2 Link annotation /Contents and StructElem /Link /Alt',
          why: isFail
            ? 'The alternative text describes only the visual cross and omits what the link opens.'
            : 'The alternative text explains both the first-aid icon and the emergency-numbers destination.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: text link on purely decorative coloured background marked Artifact
    {
      const seed = '13-002-extra';
      const doc = new UADocument({
        title: 'Hallenbad Öffnungszeiten Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Sportamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.ensureSpace(36);
      const y = doc.cursorY;
      const x0 = 56, y0 = y - 24, w = 180, h = 22;
      // Decorative shaded pill marked as Background Artifact (not meaningful!)
      doc.page.ops.push('/Artifact << /Type /Background >> BDC');
      doc.page.ops.push(`q 0.93 0.95 0.98 rg ${x0} ${y0} ${w} ${h} re f Q`);
      doc.page.ops.push('EMC');
      const linkElem = doc.createStructElem('Link', doc.docElemRef, {
        Alt: utf16Hex('Öffnungszeiten Hallenbad Tannwil anzeigen'),
      });
      doc.docChildren.push(linkElem.ref);
      doc.beginMarked(linkElem, 'Link');
      doc.drawTextLine('F2', 9.8, x0 + 10, y0 + 7, 'Öffnungszeiten Hallenbad', '0.1 0.3 0.65 rg');
      doc.endMarked();
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [x0, y0, x0 + w, y0 + h],
        Contents: utf16Hex('Öffnungszeiten Hallenbad Tannwil anzeigen'),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('URI'), URI: lit('https://tannwil.example/hallenbad') },
      }, { pageIdx: 1, structParentElem: linkElem });
      doc.cursorY = y0 - 10;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Text link placed over a purely decorative tinted rectangle marked as a Background Artifact',
          page: 2,
          where: 'Page 2 Link annotation over /Artifact << /Type /Background >>',
          why: 'The tinted rectangle is a decorative background artifact rather than a meaningful graphic, so describing the link alone is sufficient.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 13-007: A more accessible representation is not used.
  // Already used: fee table as picture, closure notice as picture
  // =========================================================================
  {
    const pairA = makeId('13-007-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `13-007-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Household Recycling Steps 2026',
        lang: 'en-GB',
        author: 'Alderbrook Waste Office',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Sorting Steps for Glass and Metal');
      if (isFail) {
        doc.ensureSpace(95);
        const yTop = doc.cursorY;
        const lines = [
          '1. RINSE JARS AND REMOVE METAL LIDS.',
          '2. SEPARATE GREEN, BROWN AND CLEAR GLASS.',
          '3. FLATTEN ALUMINIUM CANS BEFORE BINNING.',
          '4. PLACE CRATES AT CURBSIDE BY 07:00.',
        ];
        const { imgName, width, height } = addRasterImageXObject(doc, lines, { scale: 2 });
        const drawW = 400;
        const drawH = Math.round((height / width) * drawW);
        const y0 = yTop - drawH;
        const fig = doc.createStructElem('Figure', doc.docElemRef, {
          Alt: utf16Hex('Four numbered recycling steps: 1. Rinse jars and remove metal lids. 2. Separate green, brown and clear glass. 3. Flatten aluminium cans before binning. 4. Place crates at curbside by 07:00.'),
          A: { O: name('Layout'), BBox: [56, y0, 56 + drawW, y0 + drawH] },
        });
        doc.docChildren.push(fig.ref);
        doc.beginMarked(fig, 'Figure');
        doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
        doc.endMarked();
        doc.cursorY = y0 - 12;
      } else {
        doc.addList([
          'Rinse jars and remove metal lids.',
          'Separate green, brown and clear glass.',
          'Flatten aluminium cans before binning.',
          'Place crates at curbside by 07:00.',
        ], { ordered: true, numbering: 'Decimal' });
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Four-step numbered instruction list embedded as a raster Image XObject inside Figure instead of structured list text'
            : 'Same four-step instruction list represented as real selectable text in an ordered L/LI structure',
          page: 2,
          where: 'Page 2 Section 4 StructElem /Figure vs /L',
          why: isFail
            ? 'A numbered instruction list is rendered as a bitmap image instead of accessible structured text.'
            : 'The numbered instruction list is represented as real structured text in an ordered list.',
          evidenceNeeded: 'picture and tags',
          samePixels: false,
        }),
      });
    }

    const pairB = makeId('13-007-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `13-007-B-${mode}`;
      const doc = new UADocument({
        title: 'Tarifformel Energiegenossenschaft Tannwil 2026',
        lang: 'de-CH',
        author: 'Energiegenossenschaft Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Berechnung der Jahreskosten');
      if (isFail) {
        doc.ensureSpace(75);
        const yTop = doc.cursorY;
        const lines = ['K = P * T * 0.28 + 42.00', 'P: LEISTUNG IN KW, T: BETRIEBSSTUNDEN'];
        const { imgName, width, height } = addRasterImageXObject(doc, lines, { scale: 2 });
        const drawW = 360;
        const drawH = Math.round((height / width) * drawW);
        const y0 = yTop - drawH;
        const fig = doc.createStructElem('Figure', doc.docElemRef, {
          Alt: utf16Hex('Formel: K gleich P mal T mal 0,28 plus 42,00; P ist Leistung in kW, T sind Betriebsstunden'),
          A: { O: name('Layout'), BBox: [56, y0, 56 + drawW, y0 + drawH] },
        });
        doc.docChildren.push(fig.ref);
        doc.beginMarked(fig, 'Figure');
        doc.page.ops.push(`q ${drawW} 0 0 ${drawH} 56 ${y0.toFixed(2)} cm /${imgName} Do Q`);
        doc.endMarked();
        doc.cursorY = y0 - 12;
      } else {
        doc.ensureSpace(44);
        const y = doc.cursorY;
        const f = doc.createStructElem('Formula', doc.docElemRef, {
          Alt: utf16Hex('K gleich P mal T mal 0,28 plus 42,00'),
        });
        doc.docChildren.push(f.ref);
        doc.beginMarked(f, 'Formula');
        doc.drawTextLine('F3', 11, 56, y - 12, 'K = P \u00D7 T \u00D7 0,28 + 42,00');
        doc.endMarked();
        doc.cursorY = y - 22;
        doc.addParagraph('P: Leistung in kW, T: Betriebsstunden.');
      }

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Simple algebraic tariff formula and its legend rendered as a raster bitmap inside Figure instead of real Formula + P text'
            : 'Same tariff formula and legend represented as real Formula (with Alt) and P text',
          page: 2,
          where: 'Page 2 Section 4 StructElem /Figure vs /Formula and /P',
          why: isFail
            ? 'A straightforward formula and text legend are embedded as a bitmap picture instead of real text and Formula markup.'
            : 'The formula and legend use selectable text inside Formula and P elements.',
          evidenceNeeded: 'picture and tags',
          samePixels: false,
        }),
      });
    }

    // Extra suspicious-looking correct file: decorative emblem/crest Figure containing stylized monogram letters
    {
      const seed = '13-007-extra';
      const doc = new UADocument({
        title: 'Fête des vendanges de Valclair 2026',
        lang: 'fr-CH',
        author: 'Comité des vignerons de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addFigure({
        width: 110,
        height: 70,
        alt: 'Emblème héraldique du vignoble de Valclair composé d\u2019un écusson doré et du monogramme stylisé V C.',
        caption: 'Figure 2 : Emblème officiel des vignerons de Valclair.',
        draw: (w, h) => [
          `q 0.96 0.93 0.82 rg 10 6 ${w - 20} ${h - 12} re f`,
          `0.55 0.38 0.12 RG 2 w 10 6 ${w - 20} ${h - 12} re S`,
          `0.45 0.28 0.08 RG 2.2 w 28 48 m 42 18 l 56 48 l S`,
          `0.45 0.28 0.08 RG 2.2 w 84 46 m 68 46 l 68 20 l 84 20 l S Q`,
        ].join('\n'),
      });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '13-007',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Vector heraldic crest Figure containing stylized monogram letters V C with full Alt text (graphic emblem where Figure is appropriate)',
          page: 2,
          where: 'Page 2 StructElem /Figure (emblem)',
          why: 'A decorative heraldic emblem with a stylized monogram is legitimately represented as a Figure with Alt text.',
          evidenceNeeded: 'picture and tags',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 14-004: Numbered heading tags do not use Arabic numerals and are not role-mapped
  //         to heading types that do use Arabic numerals. (See: 01-006)
  // Already used: Roman numeral tags mapped to an unnumbered H
  // =========================================================================
  {
    const pairA = makeId('14-004-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `14-004-A-${mode}`;
      const doc = new UADocument({
        title: 'Gemeindeordnung Auszug Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeinderat Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      doc.roleMap = {
        HeadingTwo: isFail ? 'P' : 'H2',
        HeadingThree: isFail ? 'P' : 'H3',
      };
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading('HeadingTwo', '4. Zuständigkeiten des Gemeinderats', { size: 13.5, bookmark: false });
      doc.addHeading('HeadingThree', '4.1 Finanzkompetenzen', { size: 11.5, bookmark: false });
      doc.addParagraph('Der Gemeinderat entscheidet über einmalige Ausgaben bis CHF 50 000 im Rahmen des genehmigten Budgets.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Spelled-out English word heading tags (HeadingTwo, HeadingThree) role-mapped to P instead of Arabic-numeral H2/H3'
            : 'Same HeadingTwo and HeadingThree tags role-mapped to H2 and H3',
          page: 2,
          where: 'StructTreeRoot /RoleMap (/HeadingTwo, /HeadingThree)',
          why: isFail
            ? 'HeadingTwo and HeadingThree use spelled-out words and map to P rather than Arabic-numeral heading types H2 and H3.'
            : 'HeadingTwo and HeadingThree role-map to the Arabic-numeral heading types H2 and H3.',
          evidenceNeeded: 'file',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    const pairB = makeId('14-004-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `14-004-B-${mode}`;
      const doc = new UADocument({
        title: 'Statuto portuale — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Autorità Portuale',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      doc.roleMap = {
        HB: isFail ? 'Div' : 'H2',
        HC: isFail ? 'Div' : 'H3',
      };
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading('HB', '4. Norme di ormeggio', { size: 13.5, bookmark: false });
      doc.addHeading('HC', '4.1 Precedenza ai battelli di linea', { size: 11.5, bookmark: false });
      doc.addParagraph('Le unità private mantengono una distanza minima di trenta metri dai pontili durante le manovre di attracco.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Letter-numbered heading tags (HB, HC) role-mapped to Div instead of H2/H3'
            : 'Same letter-numbered heading tags (HB, HC) role-mapped to H2 and H3',
          page: 2,
          where: 'StructTreeRoot /RoleMap (/HB, /HC)',
          why: isFail
            ? 'The heading tags HB and HC use letters and map to Div instead of Arabic-numeral heading types.'
            : 'The custom heading tags HB and HC role-map to H2 and H3, which use Arabic numerals.',
          evidenceNeeded: 'file',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    // Extra suspicious-looking correct file: Roman-numeral custom tags TitreII/TitreIII role-mapped to H2/H3
    {
      const seed = '14-004-extra';
      const doc = new UADocument({
        title: 'Catalogue des collections — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      doc.roleMap = { TitreII: 'H2', TitreIII: 'H3' };
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addHeading('TitreII', '4. Herbier historique', { size: 13.5, bookmark: false });
      doc.addHeading('TitreIII', '4.1 Planches du XIXe siècle', { size: 11.5, bookmark: false });
      doc.addParagraph('Les 3 200 planches numérisées sont consultables sur rendez-vous au cabinet de botanique.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-004',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Roman-numeral custom heading tags (TitreII, TitreIII) properly role-mapped to Arabic-numeral H2 and H3 (explicitly allowed by 14-004 Note 2)',
          page: 2,
          where: 'StructTreeRoot /RoleMap (/TitreII -> /H2, /TitreIII -> /H3)',
          why: 'Per Matterhorn 14-004 Note 2, custom heading names with Roman numerals are valid when role-mapped to H2 and H3.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 14-005: Content representing a 7th level (or higher) heading does not use
  //         an <H7> (or higher) tag. (See: 01-006)
  // Already used: seventh level as H6, seventh level as P
  // =========================================================================
  {
    const pairA = makeId('14-005-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `14-005-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Building Code Technical Handbook 2026',
        lang: 'en-GB',
        author: 'Alderbrook Building Standards',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      if (!isFail) doc.roleMap = { H7: 'P' };
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.newPage();
      doc.addHeading(2, '2. Structural Fire Protection');
      doc.addHeading(3, '2.1 Compartment Walls');
      doc.addHeading(4, '2.1.1 Service Penetrations');
      doc.addHeading(5, '2.1.1.1 Pipe Collars');
      doc.addHeading(6, '2.1.1.1.1 Intumescent Seals');
      if (isFail) {
        // 7th-level heading tagged as Span inside Div instead of H7
        doc.ensureSpace(22);
        const y = doc.cursorY;
        const dv = doc.createStructElem('Div', doc.docElemRef);
        doc.docChildren.push(dv.ref);
        const sp = doc.createStructElem('Span', dv.ref);
        dv.children.push(sp.ref);
        doc.beginMarked(sp, 'Span');
        doc.drawTextLine('F2', 10.5, 56, y - 10.5, '2.1.1.1.1.1 Annual Seal Torque Check', '0.08 0.14 0.24 rg');
        doc.endMarked();
        doc.cursorY = y - 20;
      } else {
        doc.ensureSpace(22);
        const y = doc.cursorY;
        const h7 = doc.createStructElem('H7', doc.docElemRef);
        doc.docChildren.push(h7.ref);
        doc.beginMarked(h7, 'H7');
        doc.drawTextLine('F2', 10.5, 56, y - 10.5, '2.1.1.1.1.1 Annual Seal Torque Check', '0.08 0.14 0.24 rg');
        doc.endMarked();
        doc.cursorY = y - 20;
      }
      doc.addParagraph('Inspectors verify collar bolt torque annually and record any thermal deformation in the building log.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-005',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? '7th-level heading (2.1.1.1.1.1) tagged as Span inside Div instead of H7'
            : '7th-level heading tagged as H7 (role-mapped to P per Matterhorn 02-001 Note)',
          page: 3,
          where: 'Page 3 StructElem /Div /Span vs /H7',
          why: isFail
            ? 'The 7th-level heading is tagged as Span inside Div rather than H7.'
            : 'The 7th-level heading uses H7 with the required RoleMap entry to a standard type.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    const pairB = makeId('14-005-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `14-005-B-${mode}`;
      const doc = new UADocument({
        title: 'Schleusenwartung Spezifikation Tannwil 2026',
        lang: 'de-CH',
        author: 'Wasserbauamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
        useIndirectDicts: true,
      });
      doc.roleMap = isFail ? { H7: 'P' } : { H7: 'P', H8: 'P' };
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.newPage();
      doc.addHeading(2, '4. Schleusentore');
      doc.addHeading(3, '4.1 Antriebstechnik');
      doc.addHeading(4, '4.1.1 Hydraulikzylinder');
      doc.addHeading(5, '4.1.1.1 Kolbenstangen');
      doc.addHeading(6, '4.1.1.1.1 Dichtungspakete');
      doc.addHeading('H7', '4.1.1.1.1.1 Abstreifringe', { size: 10.5, bookmark: false });
      doc.addHeading(isFail ? 'H7' : 'H8', '4.1.1.1.1.1.1 Sichtprüfung Lippenprofil', { size: 10.2, bookmark: false });
      doc.addParagraph('Risse oder Verhärtungen am Lippenprofil erfordern den sofortigen Austausch vor der Sommersaison.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-005',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? '8th-level heading (4.1.1.1.1.1.1) reuses H7 instead of using H8'
            : '8th-level heading uses H8 (role-mapped to P per Matterhorn 02-001 Note)',
          page: 3,
          where: 'Page 3 8th-level heading StructElem /H7 vs /H8',
          why: isFail
            ? 'The 8th-level heading is tagged as H7 instead of H8, flattening the heading hierarchy.'
            : 'The 8th-level heading uses H8 with a valid RoleMap entry to P.',
          evidenceNeeded: 'picture and tags',
          samePixels: true,
          alsoTriggers: isFail ? ['01-006'] : [],
        }),
      });
    }

    // Extra suspicious-looking correct file: valid H7 role-mapped to P (per 02-001 Note)
    {
      const seed = '14-005-extra';
      const doc = new UADocument({
        title: 'Taxonomie d\u2019archives — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Archives de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
      });
      doc.roleMap = { H7: 'P' };
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.newPage();
      doc.addHeading(2, '3. Classement des fonds');
      doc.addHeading(3, '3.1 Fonds botanique');
      doc.addHeading(4, '3.1.1 Série alpine');
      doc.addHeading(5, '3.1.1.1 Sous-série gentianes');
      doc.addHeading(6, '3.1.1.1.1 Boîtes 1920\u20131940');
      doc.addHeading('H7', '3.1.1.1.1.1 Cahier de terrain 1934', { size: 10.5, bookmark: false });
      doc.addParagraph('Le cahier relié contient quarante-deux croquis à l\u2019encre de Chine en parfait état.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '14-005',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: '7th-level heading tagged as H7 with RoleMap H7 -> P (mandatory per Matterhorn 02-001 Note, which lazy checkers misread as P)',
          page: 3,
          where: 'Page 3 StructElem /H7 and StructTreeRoot /RoleMap /H7',
          why: 'H7 is the required tag for a 7th-level heading and must be role-mapped to a standard type such as P in RoleMap.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  return results;
}
