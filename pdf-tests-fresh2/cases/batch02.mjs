// Batch 2: Conditions 09-007, 09-008, 17-002, 19-004, 28-002, 28-007, 28-014, 28-015
// (8 conditions x 5 files = 40 files)

import { UADocument } from '../lib/doc.mjs';
import { name, lit, stream, pdfString, utf16Hex } from '../lib/pdf.mjs';
import {
  makeId,
  makeKeyEntry,
  addRichMunicipalReportDE,
  addRichConservatoryGuideFR,
  addRichFerryTariffIT,
  addRichLabReportEN,
} from '../lib/helpers.mjs';

// Minimal valid 1-second silent PCM WAV (8kHz, 8-bit mono) for embedded audio clips
export function makeMinimalWav() {
  const sampleRate = 8000;
  const numSamples = 800; // 0.1s silence
  const buf = Buffer.alloc(44 + numSamples);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + numSamples, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(numSamples, 40);
  buf.fill(128, 44); // silence in unsigned 8-bit PCM
  return buf;
}

function makeSimpleAppearance(doc, w, h, drawOps) {
  return doc.writer.add(stream({
    Type: name('XObject'),
    Subtype: name('Form'),
    BBox: [0, 0, w, h],
    Resources: {},
  }, drawOps));
}

export function buildBatch02() {
  const results = [];
  const wavBuf = makeMinimalWav();

  // =========================================================================
  // 09-007: Ruby-related structure element does not conform to Table 338
  // Already used: RT outside Ruby, Ruby without RB
  // =========================================================================
  {
    const pairA = makeId('09-007-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `09-007-A-${mode}`;
      const doc = new UADocument({
        title: 'Ortsnamenverzeichnis Bezirk Tannwil 2026',
        lang: 'de-CH',
        author: 'Kanzlei Bezirk Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Aussprachehinweis Flurname');
      // Build a P with a Ruby element: RB + RP + RT + (missing closing RP in fail vs RP in pass)
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const pElem = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pElem.ref);

      const ruby = doc.createStructElem('Ruby', pElem.ref);
      pElem.children.push(ruby.ref);

      const rb = doc.createStructElem('RB', ruby.ref);
      ruby.children.push(rb.ref);
      doc.beginMarked(rb, 'RB');
      doc.drawTextLine('F1', 10.2, 56, y - 10.2, 'Flurname Chüeweid ');
      doc.endMarked();

      const rp1 = doc.createStructElem('RP', ruby.ref);
      ruby.children.push(rp1.ref);
      doc.beginMarked(rp1, 'RP');
      doc.drawTextLine('F1', 10.2, 148, y - 10.2, '(');
      doc.endMarked();

      const rt = doc.createStructElem('RT', ruby.ref);
      ruby.children.push(rt.ref);
      doc.beginMarked(rt, 'RT');
      doc.drawTextLine('F1', 10.2, 152, y - 10.2, 'Chüä-waid');
      doc.endMarked();

      if (isFail) {
        // Closing parenthesis placed in P instead of a second RP inside Ruby -> Ruby has RB, RP, RT only
        doc.beginMarked(pElem, 'P');
        doc.drawTextLine('F1', 10.2, 202, y - 10.2, ')');
        doc.drawTextLine('F1', 10.2, 206, y - 10.2, ' liegt im Nordsektor.');
        doc.endMarked();
      } else {
        const rp2 = doc.createStructElem('RP', ruby.ref);
        ruby.children.push(rp2.ref);
        doc.beginMarked(rp2, 'RP');
        doc.drawTextLine('F1', 10.2, 202, y - 10.2, ')');
        doc.endMarked();
        doc.beginMarked(pElem, 'P');
        doc.drawTextLine('F1', 10.2, 206, y - 10.2, ' liegt im Nordsektor.');
        doc.endMarked();
      }
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Ruby contains RB, opening RP, and RT, but omits the closing RP required by Table 338'
            : 'Ruby contains the complete four-element sequence RB, RP, RT, RP',
          page: 2,
          where: 'Page 2 StructElem /Ruby /K',
          why: isFail
            ? 'The Ruby element includes an opening RP before RT without a matching closing RP, violating ISO 32000-1 Table 338.'
            : 'The Ruby element follows the valid RB, RP, RT, RP sequence defined in ISO 32000-1 Table 338.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('09-007-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `09-007-B-${mode}`;
      const doc = new UADocument({
        title: 'Nomenclature botanique du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const pElem = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(pElem.ref);
      const ruby = doc.createStructElem('Ruby', pElem.ref);
      pElem.children.push(ruby.ref);

      const rb1 = doc.createStructElem('RB', ruby.ref);
      ruby.children.push(rb1.ref);
      doc.beginMarked(rb1, 'RB');
      doc.drawTextLine('F1', 10.2, 56, y - 10.2, 'Saxifraga ');
      doc.endMarked();

      if (isFail) {
        const rb2 = doc.createStructElem('RB', ruby.ref);
        ruby.children.push(rb2.ref);
        doc.beginMarked(rb2, 'RB');
        doc.drawTextLine('F1', 10.2, 104, y - 10.2, 'oppositifolia ');
        doc.endMarked();
      } else {
        doc.beginMarked(rb1, 'RB');
        doc.drawTextLine('F1', 10.2, 104, y - 10.2, 'oppositifolia ');
        doc.endMarked();
      }

      const rt = doc.createStructElem('RT', ruby.ref);
      ruby.children.push(rt.ref);
      doc.beginMarked(rt, 'RT');
      doc.drawTextLine('F1', 10.2, 168, y - 10.2, '[sak-si-fra-ga]');
      doc.endMarked();
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Ruby contains two RB elements before RT (RB, RB, RT)'
            : 'Ruby contains a single RB element holding both text runs followed by RT',
          page: 2,
          where: 'Page 2 StructElem /Ruby /K',
          why: isFail
            ? 'The Ruby element contains two RB children instead of the single RB required by ISO 32000-1 Table 338.'
            : 'The Ruby element contains exactly one RB child and one RT child as required by Table 338.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: role-mapped Ruby family
    {
      const seed = '09-007-extra';
      const doc = new UADocument({
        title: 'Alderbrook Rail Line Pronunciation Guide 2026',
        lang: 'en-GB',
        author: 'Alderbrook Transport Board',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
      });
      doc.roleMap = {
        GlossGroup: 'Ruby',
        BaseName: 'RB',
        GlossOpen: 'RP',
        GlossText: 'RT',
        GlossClose: 'RP',
      };
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);
      const g = doc.createStructElem('GlossGroup', p.ref);
      p.children.push(g.ref);
      const b = doc.createStructElem('BaseName', g.ref); g.children.push(b.ref);
      doc.beginMarked(b, 'BaseName'); doc.drawTextLine('F1', 10.2, 56, y - 10.2, 'Cairnloch '); doc.endMarked();
      const o = doc.createStructElem('GlossOpen', g.ref); g.children.push(o.ref);
      doc.beginMarked(o, 'GlossOpen'); doc.drawTextLine('F1', 10.2, 108, y - 10.2, '('); doc.endMarked();
      const t = doc.createStructElem('GlossText', g.ref); g.children.push(t.ref);
      doc.beginMarked(t, 'GlossText'); doc.drawTextLine('F1', 10.2, 112, y - 10.2, 'KAIRN-lok'); doc.endMarked();
      const c = doc.createStructElem('GlossClose', g.ref); g.children.push(c.ref);
      doc.beginMarked(c, 'GlossClose'); doc.drawTextLine('F1', 10.2, 166, y - 10.2, ')'); doc.endMarked();
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-007',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Valid four-child Ruby structure expressed entirely through custom RoleMap tags (GlossGroup, BaseName, GlossOpen, GlossText, GlossClose)',
          page: 2,
          where: 'Page 2 StructElem /GlossGroup and /RoleMap',
          why: 'After resolving RoleMap, GlossGroup maps to Ruby with valid children RB, RP, RT, and RP.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 09-008: Warichu-related structure element does not conform to Table 338
  // Already used: WT outside Warichu, missing closing WP
  // =========================================================================
  {
    const pairA = makeId('09-008-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `09-008-A-${mode}`;
      const doc = new UADocument({
        title: 'Catalogo archivio civico — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Archivio Civico',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
        useNumberTreeKids: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);

      doc.beginMarked(p, 'P');
      doc.drawTextLine('F1', 10.2, 56, y - 10.2, 'Registro storico ');
      doc.endMarked();

      if (isFail) {
        // WP placed directly under P outside any Warichu
        const wp = doc.createStructElem('WP', p.ref);
        p.children.push(wp.ref);
        doc.beginMarked(wp, 'WP');
        doc.drawTextLine('F1', 10.2, 134, y - 10.2, '(');
        doc.endMarked();
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10.2, 138, y - 10.2, 'serie 1912');
        doc.endMarked();
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10.2, 186, y - 10.2, ')');
        doc.drawTextLine('F1', 10.2, 190, y - 10.2, ' disponibile in sala.');
        doc.endMarked();
      } else {
        const w = doc.createStructElem('Warichu', p.ref);
        p.children.push(w.ref);
        const wp1 = doc.createStructElem('WP', w.ref); w.children.push(wp1.ref);
        doc.beginMarked(wp1, 'WP'); doc.drawTextLine('F1', 10.2, 134, y - 10.2, '('); doc.endMarked();
        const wt = doc.createStructElem('WT', w.ref); w.children.push(wt.ref);
        doc.beginMarked(wt, 'WT'); doc.drawTextLine('F1', 10.2, 138, y - 10.2, 'serie 1912'); doc.endMarked();
        const wp2 = doc.createStructElem('WP', w.ref); w.children.push(wp2.ref);
        doc.beginMarked(wp2, 'WP'); doc.drawTextLine('F1', 10.2, 186, y - 10.2, ')'); doc.endMarked();
        doc.beginMarked(p, 'P');
        doc.drawTextLine('F1', 10.2, 190, y - 10.2, ' disponibile in sala.');
        doc.endMarked();
      }
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-008',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'WP structure element placed directly under P outside any Warichu element'
            : 'Same parenthetical annotation wrapped in valid Warichu sequence WP, WT, WP',
          page: 2,
          where: 'Page 2 StructElem /P /K',
          why: isFail
            ? 'A WP element appears directly inside P without an enclosing Warichu parent, violating Table 338.'
            : 'The WP and WT elements appear in the required WP, WT, WP order inside a Warichu parent.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('09-008-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `09-008-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Heritage Walking Notes 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civic Trust',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);
      const w = doc.createStructElem('Warichu', p.ref);
      p.children.push(w.ref);

      const wp1 = doc.createStructElem('WP', w.ref); w.children.push(wp1.ref);
      doc.beginMarked(wp1, 'WP'); doc.drawTextLine('F1', 10.2, 56, y - 10.2, '('); doc.endMarked();

      const wt1 = doc.createStructElem('WT', w.ref); w.children.push(wt1.ref);
      doc.beginMarked(wt1, 'WT'); doc.drawTextLine('F1', 10.2, 60, y - 10.2, 'north path, '); doc.endMarked();

      if (isFail) {
        const wt2 = doc.createStructElem('WT', w.ref); w.children.push(wt2.ref);
        doc.beginMarked(wt2, 'WT'); doc.drawTextLine('F1', 10.2, 114, y - 10.2, 'steep grade'); doc.endMarked();
      } else {
        doc.beginMarked(wt1, 'WT'); doc.drawTextLine('F1', 10.2, 114, y - 10.2, 'steep grade'); doc.endMarked();
      }

      const wp2 = doc.createStructElem('WP', w.ref); w.children.push(wp2.ref);
      doc.beginMarked(wp2, 'WP'); doc.drawTextLine('F1', 10.2, 168, y - 10.2, ')'); doc.endMarked();
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-008',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Warichu contains two WT children (WP, WT, WT, WP) instead of a single WT'
            : 'Warichu contains a single WT child holding both runs (WP, WT, WP)',
          page: 2,
          where: 'Page 2 StructElem /Warichu /K',
          why: isFail
            ? 'The Warichu element contains two WT children, violating the three-element WP, WT, WP grammar in Table 338.'
            : 'The Warichu element contains exactly WP, WT, and WP in sequence.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: role-mapped Warichu nested inside Span with /Lang
    {
      const seed = '09-008-extra';
      const doc = new UADocument({
        title: 'Konzertnotizen Kammerorchester Tannwil 2026',
        lang: 'de-CH',
        author: 'Kammerorchester Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
      });
      doc.roleMap = { Einschub: 'Warichu' };
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);
      const sp = doc.createStructElem('Span', p.ref, { Lang: pdfString('fr') });
      p.children.push(sp.ref);
      const w = doc.createStructElem('Einschub', sp.ref);
      sp.children.push(w.ref);
      const wp1 = doc.createStructElem('WP', w.ref); w.children.push(wp1.ref);
      doc.beginMarked(wp1, 'WP'); doc.drawTextLine('F1', 10.2, 56, y - 10.2, '('); doc.endMarked();
      const wt = doc.createStructElem('WT', w.ref); w.children.push(wt.ref);
      doc.beginMarked(wt, 'WT'); doc.drawTextLine('F1', 10.2, 60, y - 10.2, 'édition originale'); doc.endMarked();
      const wp2 = doc.createStructElem('WP', w.ref); w.children.push(wp2.ref);
      doc.beginMarked(wp2, 'WP'); doc.drawTextLine('F1', 10.2, 138, y - 10.2, ')'); doc.endMarked();
      doc.cursorY = y - 22;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '09-008',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Valid Warichu (via RoleMap Einschub -> Warichu) nested inside a foreign-language Span inside P',
          page: 2,
          where: 'Page 2 StructElem /Span /Einschub',
          why: 'Einschub role-maps to Warichu and contains the valid WP, WT, WP sequence inside a Span.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 17-002: <Formula> tag is missing an Alt attribute.
  // Already used: ActualText only, no Alt at all
  // =========================================================================
  {
    const pairA = makeId('17-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `17-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Abflussberechnung Werkbetrieb Tannwil 2026',
        lang: 'de-CH',
        author: 'Bauamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Hydraulische Grundformel');
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const formula = doc.createStructElem('Formula', doc.docElemRef, {
        Alt: isFail ? lit('') : utf16Hex('Durchfluss Q gleich Querschnittsfläche A mal Fliessgeschwindigkeit v'),
      });
      doc.docChildren.push(formula.ref);
      doc.beginMarked(formula, 'Formula');
      doc.drawTextLine('F3', 11.5, 56, y - 12, 'Q = A \u00D7 v');
      doc.endMarked();
      doc.cursorY = y - 24;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '17-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Formula structure element has an empty Alt string /Alt ()'
            : 'Formula structure element has a descriptive Alt text string',
          page: 2,
          where: 'Page 2 StructElem /Formula /Alt',
          why: isFail
            ? 'The Formula tag carries an empty Alt string, leaving the mathematical expression without alternative text.'
            : 'The Formula tag carries a non-empty Alt description of the equation.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('17-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `17-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Estimation solaire du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Service énergie Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      doc.roleMap = { Equation: 'Formula' };
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 3 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const eqExtra = isFail
        ? { E: utf16Hex('Énergie annuelle égale puissance crête fois rendement') }
        : { Alt: utf16Hex('Énergie annuelle E égale puissance crête P multipliée par le rendement r') };
      const eq = doc.createStructElem('Equation', doc.docElemRef, eqExtra);
      doc.docChildren.push(eq.ref);
      doc.beginMarked(eq, 'Equation');
      doc.drawTextLine('F3', 11.5, 56, y - 12, 'E = P \u00D7 r');
      doc.endMarked();
      doc.cursorY = y - 24;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '17-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Role-mapped custom tag Equation -> Formula carries /E (expansion text) instead of /Alt'
            : 'Role-mapped custom tag Equation -> Formula carries /Alt',
          page: 3,
          where: 'Page 3 StructElem /Equation (RoleMap -> /Formula)',
          why: isFail
            ? 'The Equation element role-maps to Formula and supplies /E instead of the required /Alt attribute.'
            : 'The Equation element role-maps to Formula and supplies the required /Alt attribute.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: Formula inside TD with Alt + nested Span with ActualText
    {
      const seed = '17-002-extra';
      const doc = new UADocument({
        title: 'Scheda tecnica carichi — Navigazione Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Ufficio Tecnico Portuale',
        footerPrefix: 'Pagina',
        seed,
        useInheritedResources: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.ensureSpace(26);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);
      const f = doc.createStructElem('Formula', p.ref, {
        Alt: utf16Hex('Carico massimo C uguale massa m moltiplicata per 9,81'),
      });
      p.children.push(f.ref);
      const sp = doc.createStructElem('Span', f.ref, { ActualText: utf16Hex('C = m * 9.81') });
      f.children.push(sp.ref);
      doc.beginMarked(sp, 'Span');
      doc.drawTextLine('F3', 11, 56, y - 12, 'C = m \u00D7 9,81');
      doc.endMarked();
      doc.cursorY = y - 24;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '17-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Formula with Alt on the Formula parent and a nested Span carrying ActualText (no Alt on the leaf Span)',
          page: 2,
          where: 'Page 2 StructElem /Formula /Alt',
          why: 'The Alt attribute is present on the Formula element itself, satisfying 17-002 even though the text sits inside a child Span.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 19-004: ID entry of the <Note> tag is non-unique.
  // Already used: same ID on two pages, same ID as a Sect
  // =========================================================================
  {
    const pairA = makeId('19-004-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `19-004-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Dredging Environmental Review 2026',
        lang: 'en-GB',
        author: 'Alderbrook Basin Board',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
        useNumberTreeKids: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addNote('fn-alder-1', '1) Turbidity measured in nephelometric turbidity units (NTU) after 30 minutes settling.');
      doc.addNote(
        isFail ? 'fn-alder-1' : 'fn-alder-2',
        '2) Composite sediment cores analysed according to regional laboratory standard R-402.'
      );
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '19-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Two Note elements on the same page share the identical /ID (fn-alder-1)'
            : 'Two Note elements on the same page have distinct IDs (fn-alder-1 and fn-alder-2)',
          page: 2,
          where: 'Page 2 second StructElem /Note /ID',
          why: isFail
            ? 'Both Note elements on page 2 declare the same ID value fn-alder-1, making the Note ID non-unique.'
            : 'Each Note element declares a distinct ID value in the document structure tree.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('19-004-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `19-004-B-${mode}`;
      const doc = new UADocument({
        title: 'Statistikauszug Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Statistikstelle Tannwil',
        footerPrefix: 'Seite',
        seed,
        useInheritedResources: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addTable(
        [{ text: 'Kennzahl', id: 'hdr-ref-1' }, { text: 'Wert 2026', id: 'hdr-ref-2' }],
        [
          [{ text: 'Einwohnerzahl', headers: ['hdr-ref-1'] }, { text: '6 420', headers: ['hdr-ref-2'] }],
          [{ text: 'Haushalte', headers: ['hdr-ref-1'] }, { text: '2 815', headers: ['hdr-ref-2'] }],
        ]
      );
      doc.addNote(
        isFail ? 'hdr-ref-1' : 'note-ref-1',
        '1) Stichtag der Erhebung ist der 31. Dezember 2026 gemäss Einwohnerregister.'
      );
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '19-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Note element reuses the exact /ID (hdr-ref-1) already assigned to a TH table header cell'
            : 'Note element uses a unique /ID (note-ref-1) distinct from TH cell IDs',
          page: 2,
          where: 'Page 2 StructElem /Note /ID vs StructElem /TH /ID',
          why: isFail
            ? 'The Note element shares its ID hdr-ref-1 with a TH structure element, violating ID uniqueness.'
            : 'The Note element ID note-ref-1 does not collide with any table header ID.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: case-differing Note IDs (Note-A vs note-a)
    {
      const seed = '19-004-extra';
      const doc = new UADocument({
        title: 'Commentaire budgétaire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Trésorerie de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 3 });
      doc.addNote('Note-A', '1) Montants exprimés en francs suisses hors taxe sur la valeur ajoutée.');
      doc.addNote('note-a', '2) Les dotations d\u2019entretien suivent le plan pluriannuel 2025\u20132028.');
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '19-004',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Two Note elements whose IDs differ only in ASCII letter case (Note-A and note-a)',
          page: 3,
          where: 'Page 3 StructElem /Note /ID and StructTreeRoot /IDTree',
          why: 'PDF byte strings in /ID and /IDTree are case-sensitive, so Note-A and note-a are distinct unique identifiers.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-002: Annotation (other than Widget, Link, PrinterMark) not a direct
  //         child of an <Annot> structure element.
  // Already used: not in the tree, OBJR under P
  // =========================================================================
  {
    const pairA = makeId('28-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Consultazione piano regolatore — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Ufficio Pianificazione',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Nota di revisione sullo scalo di Porto Chiaro'),
      });
      doc.docChildren.push(annotElem.ref);

      let parentForObjr = annotElem;
      if (isFail) {
        // Place OBJR inside a Span inside Annot -> NOT a direct child of Annot
        const innerSpan = doc.createStructElem('Span', annotElem.ref);
        annotElem.children.push(innerSpan.ref);
        parentForObjr = innerSpan;
      }

      const apRef = makeSimpleAppearance(doc, 16, 16, 'q 0.98 0.88 0.35 rg 0 0 16 16 re f 0.4 0.32 0.08 RG 1 w 0 0 16 16 re S Q');
      doc.addAnnotation({
        Subtype: name('Text'),
        Rect: [500, 700, 516, 716],
        Contents: utf16Hex('Verificare gli orari festivi per lo scalo di Porto Chiaro.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: parentForObjr });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Text annotation OBJR nested inside Span under Annot (Annot -> Span -> OBJR), not a direct child of Annot'
            : 'Text annotation OBJR placed as a direct child of Annot (Annot -> OBJR)',
          page: 2,
          where: 'Page 2 StructElem /Annot /K',
          why: isFail
            ? 'The Text annotation OBJR is wrapped in an intermediate Span instead of being a direct child of the Annot element.'
            : 'The Text annotation OBJR is a direct child of the Annot structure element.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Archive Conservation Log 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civic Archive',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      doc.roleMap = {
        CalloutNote: isFail ? 'Div' : 'Annot',
      };
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const callout = doc.createStructElem('CalloutNote', doc.docElemRef, {
        Alt: utf16Hex('Archivist stamp: verified October 2026'),
      });
      doc.docChildren.push(callout.ref);

      const apRef = makeSimpleAppearance(doc, 90, 20, 'q 0.94 0.96 0.99 rg 0 0 90 20 re f 0.25 0.4 0.6 RG 0.8 w 0 0 90 20 re S Q');
      doc.addAnnotation({
        Subtype: name('Square'),
        Rect: [430, 680, 520, 700],
        Contents: utf16Hex('Conservation review marker for Station B2 table.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: callout });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Square annotation OBJR is a child of custom tag CalloutNote role-mapped to Div instead of Annot'
            : 'Square annotation OBJR is a child of custom tag CalloutNote role-mapped to Annot',
          page: 2,
          where: 'StructTreeRoot /RoleMap /CalloutNote and Page 2 /Annots',
          why: isFail
            ? 'The Square annotation is enclosed by CalloutNote, which role-maps to Div rather than Annot.'
            : 'The Square annotation is a direct child of CalloutNote, which role-maps to Annot.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: untagged Popup + untagged Text outside CropBox (both exempt per Checkpoint 28)
    {
      const seed = '28-002-extra';
      const doc = new UADocument({
        title: 'Baubewilligung Checkliste Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Bauverwaltung Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Hinweis zur Baueingabe'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 16, 16, 'q 0.98 0.88 0.35 rg 0 0 16 16 re f 0.4 0.32 0.08 RG 1 w 0 0 16 16 re S Q');
      const mainAnnot = doc.addAnnotation({
        Subtype: name('Text'),
        Rect: [500, 700, 516, 716],
        Contents: utf16Hex('Frist für Nachreichungen beträgt 20 Tage.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      // Hidden Text annotation (F=2) — explicitly exempt from Checkpoint 28
      doc.addAnnotation({
        Subtype: name('Text'),
        Rect: [500, 660, 516, 676],
        Contents: utf16Hex('Interne Prüfnotiz, ausgeblendet.'),
        F: 2, // Hidden
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: null, setStructParent: false });

      // Second Text annotation completely outside CropBox — explicitly exempt from Checkpoint 28
      doc.addAnnotation({
        Subtype: name('Text'),
        Rect: [-80, -40, -20, -10],
        Contents: utf16Hex('Randnotiz ausserhalb des Druckbereichs.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: null, setStructParent: false });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Untagged Hidden Text annotation (F=2) plus untagged Text annotation placed outside the page CropBox (both explicitly exempt under Checkpoint 28)',
          page: 2,
          where: 'Page 2 /Annots',
          why: 'Hidden annotations and annotations whose rectangles lie outside the CropBox are exempt from Clause 7.18 and need not appear in the structure tree.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-007: An annotation of subtype TrapNet exists.
  // Already used: TrapNet visible, TrapNet hidden (disputed, avoid)
  // =========================================================================
  {
    const pairA = makeId('28-007-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-007-A-${mode}`;
      const doc = new UADocument({
        title: 'Brochure culturelle de Valclair — Bon à tirer 2026',
        lang: 'fr-CH',
        author: 'Office culturel de Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      if (isFail) {
        const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
          Alt: utf16Hex('Paramètres de recouvrement presse'),
        });
        doc.docChildren.push(annotElem.ref);
        doc.addAnnotation({
          Subtype: name('TrapNet'),
          Rect: [0, 0, 595.28, 841.89],
          Contents: utf16Hex('Paramètres de recouvrement presse'),
          F: 36, // Print (4) + NoView (32), NOT Hidden (2)
          LastModified: lit('D:20261115100000Z'),
        }, { pageIdx: 1, structParentElem: annotElem });
      }
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'TrapNet annotation on page 2 with NoView+Print flags (F=36, not Hidden) inside CropBox, tagged under Annot'
            : 'Identical document without any TrapNet annotation',
          page: 2,
          where: 'Page 2 /Annots /Subtype /TrapNet',
          why: isFail
            ? 'A non-hidden TrapNet annotation inside the CropBox exists on page 2, which PDF/UA-1 forbids.'
            : 'No TrapNet annotation is present anywhere in the document.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-007-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-007-B-${mode}`;
      const doc = new UADocument({
        title: 'Ausstellungskatalog Druckvorstufe Tannwil 2026',
        lang: 'de-CH',
        author: 'Kulturamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.newPage();
      doc.addHeading(2, '4. Druckvorstufe und Farbprofil');
      doc.addParagraph('Die Druckdaten für den Katalogbogen 3 wurden im CMYK-Farbraum geprüft und für den Offsetdruck freigegeben.');
      if (isFail) {
        const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
          Alt: utf16Hex('Überfüllungsparameter Bogen 3'),
        });
        doc.docChildren.push(annotElem.ref);
        doc.addAnnotation({
          Subtype: name('TrapNet'),
          Rect: [120, 120, 120, 120], // zero-area rect inside CropBox
          Contents: utf16Hex('Überfüllungsparameter Bogen 3'),
          F: 4, // Print
          LastModified: lit('D:20261115100000Z'),
        }, { pageIdx: 2, structParentElem: annotElem });
      }
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-007',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Zero-area TrapNet annotation ([120 120 120 120], inside CropBox, F=4) on page 3'
            : 'Identical document without any TrapNet annotation',
          page: 3,
          where: 'Page 3 /Annots /Subtype /TrapNet',
          why: isFail
            ? 'Page 3 contains a TrapNet annotation inside the CropBox, violating 28-007 even with a zero-area rectangle.'
            : 'No TrapNet annotation is present in the document.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: Info dictionary /Trapped /False (no TrapNet annotation)
    // plus a PrinterMark annotation marked as Artifact
    {
      const seed = '28-007-extra';
      const doc = new UADocument({
        title: 'Specifiche di prestampa — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Tipografia Civica',
        footerPrefix: 'Pagina',
        seed,
        useInheritedResources: true,
        hooks: {
          beforeFinalize: (d) => {
            d.writer.infoRef = d.writer.add({
              Title: utf16Hex(d.title),
              Trapped: name('False'),
            });
          },
        },
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const pmAp = makeSimpleAppearance(doc, 20, 20, '/Artifact << /Type /Pagination >> BDC\nq 0 0 0 RG 0.5 w 0 10 m 20 10 l 10 0 m 10 20 l S Q\nEMC');
      doc.addAnnotation({
        Subtype: name('PrinterMark'),
        Rect: [12, 810, 32, 830],
        Contents: utf16Hex('Registro di stampa'),
        F: 68, // Print + ReadOnly
        AP: { N: pmAp },
      }, { pageIdx: 0, structParentElem: null, setStructParent: false });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-007',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Document carries /Trapped /False in Info dictionary and a valid PrinterMark annotation, but no TrapNet annotation',
          page: 1,
          where: 'Trailer /Info /Trapped and Page 1 /Annots',
          why: 'Setting /Trapped /False in Info and including a properly marked PrinterMark annotation does not create a TrapNet annotation.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-014: CT entry is missing from the media clip data dictionary.
  // Already used: entry missing, entry missing in a nested rendition
  // =========================================================================
  {
    const pairA = makeId('28-014-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-014-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Ornithology Station Acoustic Log 2026',
        lang: 'en-GB',
        author: 'Alderbrook Field Station',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('alderbrook-dawn.wav'),
        UF: utf16Hex('alderbrook-dawn.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdDict = {
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Dawn chorus field clip'),
        D: fsRef,
        Alt: [lit('en-GB'), utf16Hex('Audio recording of morning reed warblers at Station A1')],
        P: { TF: lit('TEMPACCESS') },
      };
      if (!isFail) mcdDict.CT = lit('audio/wav');
      const mcdRef = doc.writer.add(mcdDict);
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Station A1 Audio'),
        C: mcdRef,
      });

      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Audio clip of dawn chorus at Station A1 (transcript provided in section 2)'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Station A1 Audio'),
        Contents: utf16Hex('Dawn chorus recording at Station A1; full notes in body text.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      // Attach Rendition action via /AA /PV (Additional Actions, Page Visible) instead of /A
      scr.dict.AA = {
        PV: {
          Type: name('Action'),
          S: name('Rendition'),
          OP: 0,
          AN: scr.ref,
          R: rendRef,
        },
      };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-014',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Screen annotation invokes a Media Rendition via /AA /PV whose Media Clip Data dictionary omits /CT'
            : 'Same /AA /PV Media Clip Data dictionary includes /CT (audio/wav)',
          page: 2,
          where: 'Page 2 Screen /AA /PV /R /C /CT',
          why: isFail
            ? 'The Media Clip Data dictionary referenced from /AA /PV is missing its required /CT MIME-type entry.'
            : 'The Media Clip Data dictionary referenced from /AA /PV provides /CT (audio/wav).',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-014-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-014-B-${mode}`;
      const doc = new UADocument({
        title: 'Lärmmessbericht Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Umweltstelle Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('tannwil-pegel.wav'),
        UF: utf16Hex('tannwil-pegel.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const innerMcd = {
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Pegelmessung Hauptstrasse'),
        D: fsRef,
        Alt: [lit('de-CH'), utf16Hex('Messaufnahme Strassenlärm Hauptstrasse, Wert 52 dB')],
        P: { TF: lit('TEMPACCESS') },
      };
      if (!isFail) innerMcd.CT = lit('audio/wav');
      const innerMcdRef = doc.writer.add(innerMcd);
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Messaufnahme'),
        C: innerMcdRef,
      });

      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Audiomessaufnahme Hauptstrasse, Pegel 52 dB'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Messaufnahme'),
        Contents: utf16Hex('Messaufnahme Hauptstrasse; Messwerte siehe Tabelle.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      // Trigger the Rendition from a Link annotation (/S /Rendition targeting the Screen annotation)
      const linkElem = doc.createStructElem('Link', doc.docElemRef, {
        Alt: utf16Hex('Messaufnahme Hauptstrasse abspielen'),
      });
      doc.docChildren.push(linkElem.ref);
      doc.ensureSpace(20);
      const ly = doc.cursorY;
      doc.beginMarked(linkElem, 'Link');
      doc.drawTextLine('F1', 10, 56, ly - 10, 'Messaufnahme Hauptstrasse abspielen (Audio)', '0.1 0.3 0.65 rg');
      doc.endMarked();
      doc.cursorY = ly - 18;
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [56, ly - 13, 270, ly],
        Contents: utf16Hex('Messaufnahme Hauptstrasse abspielen'),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef },
      }, { pageIdx: 1, structParentElem: linkElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-014',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Link annotation triggers a Rendition action targeting a Screen annotation whose Media Clip Data omits /CT'
            : 'Link annotation triggers the same Rendition action with /CT (audio/wav) present in Media Clip Data',
          page: 2,
          where: 'Page 2 Link /A (/Rendition) /R /C /CT',
          why: isFail
            ? 'The Media Clip Data dictionary invoked by the Link Rendition action lacks its required /CT entry.'
            : 'The Media Clip Data dictionary invoked by the Link Rendition action specifies /CT (audio/wav).',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: indirect /CT string object on MCD
    {
      const seed = '28-014-extra';
      const doc = new UADocument({
        title: 'Stations audioguide du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('valclair-accueil.wav'),
        UF: utf16Hex('valclair-accueil.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const ctIndirectRef = doc.writer.add(lit('audio/wav'));
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Accueil serre'),
        D: fsRef,
        CT: ctIndirectRef,
        Alt: [lit('fr-CH'), utf16Hex('Message de bienvenue de la serre tempérée')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Accueil'),
        C: mcdRef,
      });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Station audio accueil de la serre tempérée'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Accueil serre'),
        Contents: utf16Hex('Message de bienvenue; texte complet en section 1.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-014',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Media Clip Data dictionary supplies /CT as an indirect string object reference rather than a direct string',
          page: 2,
          where: 'Page 2 Screen /A /R /C /CT',
          why: 'The /CT entry is present and resolves to the MIME type audio/wav via an indirect string object.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 28-015: Alt entry is missing from the media clip data dictionary.
  // Already used: entry missing, entry missing in a nested rendition
  // =========================================================================
  {
    const pairA = makeId('28-015-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-015-A-${mode}`;
      const doc = new UADocument({
        title: 'Percorso sonoro rivierasco — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Ente Turistico Rivierasco',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
        useNumberTreeKids: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('porto-chiaro.wav'),
        UF: utf16Hex('porto-chiaro.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdDict = {
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Suono del molo'),
        D: fsRef,
        CT: lit('audio/wav'),
        P: { TF: lit('TEMPACCESS') },
      };
      if (!isFail) {
        mcdDict.Alt = [lit('it-CH'), utf16Hex('Registrazione ambientale del molo di Porto Chiaro')];
      }
      const mcdRef = doc.writer.add(mcdDict);
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Molo Porto Chiaro'),
        C: mcdRef,
      });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Registrazione ambientale del molo di Porto Chiaro'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Molo Porto Chiaro'),
        Contents: utf16Hex('Registrazione del molo; descrizione nel testo principale.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.AA = {
        PO: { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef },
      };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-015',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Screen annotation invokes a Media Rendition via /AA /PO whose Media Clip Data dictionary omits /Alt'
            : 'Same /AA /PO Media Clip Data dictionary includes a valid /Alt multi-language text array',
          page: 2,
          where: 'Page 2 Screen /AA /PO /R /C /Alt',
          why: isFail
            ? 'The Media Clip Data dictionary referenced from /AA /PO lacks its required /Alt entry.'
            : 'The Media Clip Data dictionary referenced from /AA /PO includes a valid /Alt entry.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-015-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-015-B-${mode}`;
      const doc = new UADocument({
        title: 'Inventaire des archives sonores de Valclair 2026',
        lang: 'fr-CH',
        author: 'Archives régionales de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('archive-valclair.wav'),
        UF: utf16Hex('archive-valclair.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const innerMcd = {
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Extrait archive'),
        D: fsRef,
        CT: lit('audio/wav'),
        P: { TF: lit('TEMPACCESS') },
      };
      if (!isFail) {
        innerMcd.Alt = [lit('fr-CH'), utf16Hex('Extrait sonore des archives régionales de Valclair')];
      }
      const innerMcdRef = doc.writer.add(innerMcd);
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Archive sonore'),
        C: innerMcdRef,
      });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Extrait sonore des archives régionales de Valclair'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Archive sonore'),
        Contents: utf16Hex('Extrait sonore; transcription dans le texte.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      // Trigger Rendition from a Link annotation
      const linkElem = doc.createStructElem('Link', doc.docElemRef, {
        Alt: utf16Hex('Écouter l\u2019extrait sonore des archives de Valclair'),
      });
      doc.docChildren.push(linkElem.ref);
      doc.ensureSpace(20);
      const ly = doc.cursorY;
      doc.beginMarked(linkElem, 'Link');
      doc.drawTextLine('F1', 10, 56, ly - 10, 'Écouter l\u2019extrait sonore des archives (Audio)', '0.1 0.3 0.65 rg');
      doc.endMarked();
      doc.cursorY = ly - 18;
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [56, ly - 13, 270, ly],
        Contents: utf16Hex('Écouter l\u2019extrait sonore des archives de Valclair'),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef },
      }, { pageIdx: 1, structParentElem: linkElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-015',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Link annotation triggers a Rendition action targeting a Screen annotation whose Media Clip Data omits /Alt'
            : 'Link annotation triggers the same Rendition action with /Alt present in Media Clip Data',
          page: 2,
          where: 'Page 2 Link /A (/Rendition) /R /C /Alt',
          why: isFail
            ? 'The Media Clip Data dictionary invoked by the Link Rendition action omits its required /Alt entry.'
            : 'The Media Clip Data dictionary invoked by the Link Rendition action provides its required /Alt entry.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: indirect multi-language /Alt array with default fallback ()
    {
      const seed = '28-015-extra';
      const doc = new UADocument({
        title: 'Alderbrook Clock Tower Acoustic Survey 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civic Office',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('clock-chime.wav'),
        UF: utf16Hex('clock-chime.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const altArrayRef = doc.writer.add([
        lit('en-GB'), utf16Hex('Quarter-hour chime recording of the Alderbrook tower'),
        lit(''), utf16Hex('Clock tower chime recording'),
      ]);
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Clock chime'),
        D: fsRef,
        CT: lit('audio/wav'),
        Alt: altArrayRef,
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({
        Type: name('Rendition'),
        S: name('MR'),
        N: utf16Hex('Clock chime'),
        C: mcdRef,
      });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Clock tower chime recording'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 22, 'q 0.92 0.95 0.98 rg 0 0 80 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 80 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [440, 680, 520, 702],
        T: utf16Hex('Clock chime'),
        Contents: utf16Hex('Quarter-hour chime recording; notes in body.'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-015',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Media Clip Data /Alt is an indirect multi-language text array with an en-GB entry and an empty-language default fallback',
          page: 2,
          where: 'Page 2 Screen /A /R /C /Alt',
          why: 'An indirect multi-language text array with a default fallback satisfies ISO 32000-1 Table 274 and PDF/UA-1.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  return results;
}
