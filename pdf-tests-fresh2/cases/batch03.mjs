// Batch 3: Conditions 28-018, 31-003, 31-016, 31-030, 03-002, 03-003, 05-001, 05-002
// (8 conditions x 5 files = 40 files)

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UADocument } from '../lib/doc.mjs';
import { name, lit, raw, hex, stream, pdfString, utf16Hex } from '../lib/pdf.mjs';
import { loadFont } from '../lib/ttf.mjs';
import {
  makeId,
  makeKeyEntry,
  addRichMunicipalReportDE,
  addRichConservatoryGuideFR,
  addRichFerryTariffIT,
  addRichLabReportEN,
} from '../lib/helpers.mjs';
import { makeMinimalWav } from './batch02.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '..', 'fonts');

// Build a tiny valid multi-frame GIF89a (8x8 pixels) with configurable frame delay (in 1/100 sec)
function makeAnimatedGif({ frames, delayCs }) {
  // Each frame is a color index 0 (black), 1 (white), 2 (soft blue), 3 (soft grey)
  const parts = [];
  // Header + Logical Screen Descriptor (8x8, Global Color Table of 4 colors)
  parts.push(Buffer.from('GIF89a', 'ascii'));
  parts.push(Buffer.from([
    8, 0, 8, 0, // width=8, height=8
    0x91,       // GCT flag=1, color res=1, sort=0, size=1 (4 colors)
    0, 0,       // bg=0, aspect=0
    // Global Color Table (4 * 3 bytes):
    0x00, 0x00, 0x00, // 0: black
    0xFF, 0xFF, 0xFF, // 1: white
    0xB8, 0xD0, 0xE8, // 2: soft blue
    0xD8, 0xE0, 0xE6, // 3: soft grey
  ]));
  // NETSCAPE2.0 looping extension (infinite loop)
  parts.push(Buffer.from([
    0x21, 0xFF, 0x0B,
    ...Buffer.from('NETSCAPE2.0', 'ascii'),
    0x03, 0x01, 0x00, 0x00, 0x00,
  ]));
  for (const colorIdx of frames) {
    // Graphic Control Extension
    parts.push(Buffer.from([
      0x21, 0xF9, 0x04,
      0x04, // disposal=1
      delayCs & 0xFF, (delayCs >> 8) & 0xFF,
      0x00, // transparent index unused
      0x00,
    ]));
    // Image Descriptor (8x8 at 0,0)
    parts.push(Buffer.from([0x2C, 0, 0, 0, 0, 8, 0, 8, 0, 0x00]));
    // LZW minimum code size = 2; emit uncompressed-style clear + 64 pixels + EOI
    // With minCodeSize=2: clear=4, EOI=5. Pack 3-bit codes (emit clear every 3 pixels so code size stays 3 bits).
    const bits = [];
    const pushBits = (val, n) => {
      for (let i = 0; i < n; i++) bits.push((val >> i) & 1);
    };
    pushBits(4, 3); // clear
    for (let p = 0; p < 64; p++) {
      pushBits(colorIdx & 3, 3);
      if ((p + 1) % 3 === 0 && p < 63) pushBits(4, 3);
    }
    pushBits(5, 3); // EOI
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8 && i + j < bits.length; j++) b |= bits[i + j] << j;
      bytes.push(b);
    }
    parts.push(Buffer.from([2, bytes.length, ...bytes, 0x00]));
  }
  parts.push(Buffer.from([0x3B])); // Trailer
  return Buffer.concat(parts);
}

// Build a Type 0 font with an embedded custom CMap (non-Identity-H) for 31-003 / 31-030
function buildCustomCMapType0Font(doc, {
  registry = 'Alder',
  ordering = 'Latin1',
  cmapSupplement = 2,
  cidSupplement = 2,
  text = 'OK',
  mapCode2121ToZero = false,
}) {
  const ttf = loadFont(path.join(FONTS_DIR, 'Caladea-Regular.ttf'));
  const m = ttf.descriptorMetrics;
  const usedGids = new Map(); // code -> { gid, cp }
  let nextCode = 0x2101;
  const encodedParts = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    const gid = ttf.gidFor(cp);
    let foundCode = null;
    for (const [c, info] of usedGids.entries()) {
      if (info.gid === gid) { foundCode = c; break; }
    }
    if (foundCode === null) {
      foundCode = nextCode++;
      usedGids.set(foundCode, { gid, cp });
    }
    encodedParts.push(foundCode.toString(16).toUpperCase().padStart(4, '0'));
  }

  // Optional extra code 0x2121 mapped to CID 0 (.notdef) or space GID
  const spaceGid = ttf.gidFor(0x20);
  if (mapCode2121ToZero !== null && mapCode2121ToZero !== undefined) {
    usedGids.set(0x2121, { gid: mapCode2121ToZero ? 0 : spaceGid, cp: 0x20 });
  }

  // Build embedded CMap stream mapping 2-byte codes -> CID (= GID)
  const cidCharLines = Array.from(usedGids.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([code, info]) => `<${code.toString(16).toUpperCase().padStart(4, '0')}> ${info.gid}`);

  const cmapName = `${registry}-${ordering}-H`;
  const cmapText = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    `/CIDSystemInfo << /Registry (${registry}) /Ordering (${ordering}) /Supplement ${cmapSupplement} >> def`,
    `/CMapName /${cmapName} def`,
    '/CMapType 1 def',
    '/WMode 0 def',
    '1 begincodespacerange',
    '<2100> <21FF>',
    'endcodespacerange',
    `${cidCharLines.length} begincidchar`,
    ...cidCharLines,
    'endcidchar',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');

  const cmapRef = doc.writer.add(stream({
    Type: name('CMap'),
    CMapName: name(cmapName),
    CIDSystemInfo: { Registry: lit(registry), Ordering: lit(ordering), Supplement: cmapSupplement },
    WMode: 0,
  }, cmapText, true));

  // Build ToUnicode CMap for the custom codes
  const bfLines = Array.from(usedGids.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([code, info]) => `<${code.toString(16).toUpperCase().padStart(4, '0')}> <${info.cp.toString(16).toUpperCase().padStart(4, '0')}>`);
  const toUniText = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Custom-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<2100> <21FF>',
    'endcodespacerange',
    `${bfLines.length} beginbfchar`,
    ...bfLines,
    'endbfchar',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
  const toUniRef = doc.writer.add(stream({}, toUniText, true));

  const fontFileRef = doc.writer.add(stream({ Length1: ttf.buffer.length }, ttf.buffer, true));
  const fdRef = doc.writer.add({
    Type: name('FontDescriptor'),
    FontName: name(ttf.psName),
    Flags: m.flags,
    FontBBox: m.bbox,
    ItalicAngle: m.italicAngle,
    Ascent: m.ascent,
    Descent: m.descent,
    CapHeight: m.capHeight,
    StemV: m.stemV,
    FontFile2: fontFileRef,
  });

  const gidMapForW = new Map();
  for (const { gid, cp } of usedGids.values()) gidMapForW.set(gid, cp);
  const wStr = ttf.buildWArray(gidMapForW);

  const cidFontRef = doc.writer.add({
    Type: name('Font'),
    Subtype: name('CIDFontType2'),
    BaseFont: name(ttf.psName),
    CIDSystemInfo: { Registry: lit(registry), Ordering: lit(ordering), Supplement: cidSupplement },
    FontDescriptor: fdRef,
    DW: ttf.glyphWidth(0),
    W: raw(wStr),
    CIDToGIDMap: name('Identity'),
  });

  const type0Ref = doc.writer.add({
    Type: name('Font'),
    Subtype: name('Type0'),
    BaseFont: name(`${ttf.psName}-${cmapName}`),
    Encoding: cmapRef,
    DescendantFonts: [cidFontRef],
    ToUnicode: toUniRef,
  });

  return { fontRef: type0Ref, encodedHex: `<${encodedParts.join('')}>` };
}

function makeSimpleAppearance(doc, w, h, drawOps, resources = {}) {
  return doc.writer.add(stream({
    Type: name('XObject'),
    Subtype: name('Form'),
    BBox: [0, 0, w, h],
    Resources: resources,
  }, drawOps));
}

export function buildBatch03() {
  const results = [];
  const wavBuf = makeMinimalWav();

  // =========================================================================
  // 28-018: Appearance stream of a PrinterMark annotation is not marked as Artifact.
  // Already used: tagged appearance, unmarked appearance
  // =========================================================================
  {
    const pairA = makeId('28-018-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-018-A-${mode}`;
      const doc = new UADocument({
        title: 'Druckfreigabe Mitteilungsblatt Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindekanzlei Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const apOps = isFail
        ? [
            '/Artifact << /Type /Pagination >> BDC',
            'q 0 0 0 RG 0.5 w 0 12 m 24 12 l 12 0 m 12 24 l S Q',
            'EMC',
            // Second registration bar left outside Artifact!
            'q 0.1 0.4 0.7 rg 2 2 8 3 re f Q',
          ].join('\n')
        : [
            '/Artifact << /Type /Pagination >> BDC',
            'q 0 0 0 RG 0.5 w 0 12 m 24 12 l 12 0 m 12 24 l S Q',
            'q 0.1 0.4 0.7 rg 2 2 8 3 re f Q',
            'EMC',
          ].join('\n');
      const apRef = makeSimpleAppearance(doc, 24, 24, apOps);
      doc.addAnnotation({
        Subtype: name('PrinterMark'),
        Rect: [14, 804, 38, 828],
        Contents: utf16Hex('Passermarke und Farbbalken'),
        F: 68, // Print + ReadOnly
        AP: { N: apRef },
      }, { pageIdx: 0, structParentElem: null, setStructParent: false });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-018',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'PrinterMark /AP /N marks the crosshair as Artifact but leaves a second colour-bar path outside the Artifact sequence'
            : 'PrinterMark /AP /N encloses both the crosshair and colour-bar path inside /Artifact BDC ... EMC',
          page: 1,
          where: 'Page 1 PrinterMark /AP /N stream',
          why: isFail
            ? 'Part of the PrinterMark appearance stream draws graphics outside the Artifact marked-content sequence.'
            : 'All drawing operators in the PrinterMark appearance stream are enclosed in an Artifact sequence.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('28-018-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `28-018-B-${mode}`;
      const doc = new UADocument({
        title: 'Épreuve d\u2019exposition — Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const innerOps = isFail
        ? '/PrintReg BMC\nq 0 0 0 RG 0.6 w 2 10 m 18 10 l 10 2 m 10 18 l S Q\nEMC'
        : '/Artifact << /Type /Pagination >> BDC\nq 0 0 0 RG 0.6 w 2 10 m 18 10 l 10 2 m 10 18 l S Q\nEMC';
      const innerFm = makeSimpleAppearance(doc, 20, 20, innerOps);
      const outerAp = makeSimpleAppearance(doc, 20, 20, 'q /FmMark Do Q', { XObject: { FmMark: innerFm } });
      doc.addAnnotation({
        Subtype: name('PrinterMark'),
        Rect: [560, 804, 580, 824],
        Contents: utf16Hex('Repère de coupe'),
        F: 68,
        AP: { N: outerAp },
      }, { pageIdx: 1, structParentElem: null, setStructParent: false });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-018',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'PrinterMark /AP /N invokes a nested Form XObject whose paths are wrapped in a custom non-Artifact tag /PrintReg BMC'
            : 'PrinterMark /AP /N invokes a nested Form XObject whose paths are wrapped in /Artifact BDC ... EMC',
          page: 2,
          where: 'Page 2 PrinterMark /AP /N -> /FmMark Form XObject',
          why: isFail
            ? 'The nested Form XObject in the PrinterMark appearance uses /PrintReg instead of /Artifact.'
            : 'The nested Form XObject in the PrinterMark appearance marks all graphics as /Artifact.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: bare /Artifact BMC (no property dict) + unmarked PrinterMark outside CropBox
    {
      const seed = '28-018-extra';
      const doc = new UADocument({
        title: 'Calibrazione di stampa — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Stamperia Civica',
        footerPrefix: 'Pagina',
        seed,
        useInheritedResources: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const apValid = makeSimpleAppearance(doc, 20, 20, '/Artifact BMC\nq 0 0 0 RG 0.5 w 0 10 m 20 10 l S Q\nEMC');
      doc.addAnnotation({
        Subtype: name('PrinterMark'),
        Rect: [12, 804, 32, 824],
        Contents: utf16Hex('Segno di taglio'),
        F: 68,
        AP: { N: apValid },
      }, { pageIdx: 0, structParentElem: null, setStructParent: false });

      const apOutside = makeSimpleAppearance(doc, 20, 20, 'q 0 0 0 RG 0.5 w 0 10 m 20 10 l S Q');
      doc.addAnnotation({
        Subtype: name('PrinterMark'),
        Rect: [-30, -30, -10, -10], // outside CropBox -> exempt under Checkpoint 28
        Contents: utf16Hex('Segno esterno'),
        F: 68,
        AP: { N: apOutside },
      }, { pageIdx: 0, structParentElem: null, setStructParent: false });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '28-018',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'In-bounds PrinterMark uses bare /Artifact BMC (no property dict), plus a second unmarked PrinterMark placed outside CropBox',
          page: 1,
          where: 'Page 1 /Annots PrinterMark /AP /N',
          why: 'Bare /Artifact BMC is valid for the visible PrinterMark, and the second PrinterMark lies outside the CropBox where Checkpoint 28 does not apply.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 31-003: Type 0 font (non-Identity-H/V) CIDFont Supplement < CMap Supplement
  // Already used: lower Supplement in page font, same in a form XObject
  // =========================================================================
  {
    const pairA = makeId('31-003-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-003-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Regional Rail Service Bulletin 2026',
        lang: 'en-GB',
        author: 'Alderbrook Rail Authority',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const { fontRef, encodedHex } = buildCustomCMapType0Font(doc, {
        registry: 'Alder',
        ordering: 'Stamp',
        cmapSupplement: 3,
        cidSupplement: isFail ? 1 : 3,
        text: 'FILED',
      });
      const apOps = [
        'q 0.94 0.96 0.99 rg 0 0 70 20 re f 0.2 0.35 0.55 RG 0.8 w 0 0 70 20 re S Q',
        `BT 0.1 0.2 0.4 rg /FC 10 Tf 1 0 0 1 16 6 Tm ${encodedHex} Tj ET`,
      ].join('\n');
      const apRef = makeSimpleAppearance(doc, 70, 20, apOps, { Font: { FC: fontRef } });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Filing stamp reading FILED'),
      });
      doc.docChildren.push(annotElem.ref);
      doc.addAnnotation({
        Subtype: name('Stamp'),
        Rect: [450, 680, 520, 700],
        Contents: utf16Hex('FILED'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Stamp annotation /AP /N uses a Type 0 font with embedded CMap Supplement 3 while its CIDFont Supplement is 1'
            : 'Same Stamp annotation /AP /N Type 0 font with CIDFont Supplement 3 matching CMap Supplement 3',
          page: 2,
          where: 'Page 2 Stamp /AP /N /Resources /Font /FC DescendantFonts[0] /CIDSystemInfo /Supplement',
          why: isFail
            ? 'In the Stamp appearance font, the CIDFont Supplement (1) is less than the CMap Supplement (3).'
            : 'In the Stamp appearance font, the CIDFont Supplement (3) is equal to the CMap Supplement (3).',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('31-003-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-003-B-${mode}`;
      const doc = new UADocument({
        title: 'Grundbuchauszug Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Grundbuchamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const { fontRef, encodedHex } = buildCustomCMapType0Font(doc, {
        registry: 'Tannwil',
        ordering: 'Form',
        cmapSupplement: 4,
        cidSupplement: isFail ? 2 : 4,
        text: 'REF-42',
      });
      const apOps = [
        'q 0.98 0.98 0.99 rg 0 0 110 20 re f 0.45 0.5 0.55 RG 0.6 w 0 0 110 20 re S Q',
        `BT 0.1 0.1 0.15 rg /FW 10 Tf 1 0 0 1 8 6 Tm ${encodedHex} Tj ET`,
      ].join('\n');
      const apRef = makeSimpleAppearance(doc, 110, 20, apOps, { Font: { FW: fontRef } });
      const formElem = doc.createStructElem('Form', doc.docElemRef, {
        Alt: utf16Hex('Aktenzeichen Eingabefeld'),
      });
      doc.docChildren.push(formElem.ref);
      const wid = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('Aktenzeichen'),
        TU: utf16Hex('Aktenzeichen der Parzelle'),
        V: utf16Hex('REF-42'),
        DA: lit('/FW 10 Tf 0 g'),
        Rect: [410, 680, 520, 700],
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: formElem });
      doc.extraCatalogEntries.AcroForm = {
        Fields: [wid.ref],
        DR: { Font: { FW: fontRef } },
        DA: lit('/FW 10 Tf 0 g'),
      };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Widget form-field /AP /N (and AcroForm /DR) uses a Type 0 font with CMap Supplement 4 and CIDFont Supplement 2'
            : 'Same Widget form-field Type 0 font with CIDFont Supplement 4 matching CMap Supplement 4',
          page: 2,
          where: 'Page 2 Widget /AP /N /Resources /Font /FW DescendantFonts[0] /CIDSystemInfo /Supplement',
          why: isFail
            ? 'The Widget appearance Type 0 font has CIDFont Supplement 2, which is lower than its CMap Supplement 4.'
            : 'The Widget appearance Type 0 font has CIDFont Supplement 4, matching its CMap Supplement 4.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: Identity-H Type 0 font with custom Registry/Ordering/Supplement 0
    // (explicitly exempt under 31-003: "with encoding other than Identity-H and Identity-V")
    {
      const seed = '31-003-extra';
      const doc = new UADocument({
        title: 'Index des graines du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
        hooks: {
          mutateFont: (fontKey, type0Dict, { cidFontDict }) => {
            if (fontKey !== 'F2') return;
            cidFontDict.CIDSystemInfo = {
              Registry: lit('Valclair'),
              Ordering: lit('Index'),
              Supplement: 0,
            };
          },
        },
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-003',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Type 0 font using /Encoding /Identity-H with non-Adobe CIDSystemInfo (Registry Valclair, Ordering Index, Supplement 0), explicitly exempt under 31-003',
          page: 1,
          where: 'Font /F2 DescendantFonts[0] /CIDSystemInfo',
          why: 'Condition 31-003 applies only to Type 0 fonts with encoding other than Identity-H and Identity-V, so any CIDSystemInfo values are permitted for Identity-H.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 31-016: Glyph width in font dict and embedded font program differ by > 1/1000
  // Already used: one wrong /W entry, one wrong /Widths entry
  // =========================================================================
  {
    const pairA = makeId('31-016-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-016-A-${mode}`;
      const doc = new UADocument({
        title: 'Brückenprüfbericht Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Tiefbauamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
        hooks: {
          mutateFont: (fontKey, type0Dict, { cidFontDict, ttf }) => {
            if (fontKey !== 'F2') return;
            // Pick a glyph used ONLY at the end of a heading (or omit one GID from /W so it uses /DW)
            const targetGid = ttf.gidFor('§'.codePointAt(0));
            const trueW = ttf.glyphWidth(targetGid);
            // Rebuild /W excluding targetGid so targetGid falls back to /DW!
            const filtered = new Map(doc.fonts.F2.used);
            filtered.delete(targetGid);
            cidFontDict.W = raw(ttf.buildWArray(filtered));
            cidFontDict.DW = isFail ? trueW + 180 : trueW;
          },
        },
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      // Use '§' as the sole last character of a heading so /DW advance has zero visual shift!
      doc.addHeading(2, '4. Rechtsgrundlage §');
      doc.addParagraph('Die periodische Hauptprüfung erfolgt alle fünf Jahre nach kantonaler Richtlinie.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-016',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Used glyph (§) omitted from CIDFont /W so it inherits /DW, which differs from the embedded TTF width by +180/1000'
            : 'Same glyph (§) omitted from /W and inherits /DW set to its exact embedded TTF width',
          page: 2,
          where: 'Font /F2 DescendantFonts[0] /DW',
          why: isFail
            ? 'The used glyph inherits /DW, which differs from its embedded font program width by 180/1000 units.'
            : 'The used glyph inherits /DW, which matches its exact embedded font program width.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('31-016-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-016-B-${mode}`;
      const doc = new UADocument({
        title: 'Orario autobus alpini — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Trasporti Regionali',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
        useIndirectDicts: true,
        hooks: {
          mutateFont: (fontKey, type0Dict, { cidFontDict, ttf }) => {
            if (fontKey !== 'F2') return;
            // Express the /W entry for '§' using the 3-element range form: c_first c_last w
            const targetGid = ttf.gidFor('§'.codePointAt(0));
            const trueW = ttf.glyphWidth(targetGid);
            const filtered = new Map(doc.fonts.F2.used);
            filtered.delete(targetGid);
            const baseW = ttf.buildWArray(filtered).slice(1, -1); // strip [ ]
            const rangeW = isFail ? trueW + 45 : trueW;
            cidFontDict.W = raw(`[${baseW} ${targetGid} ${targetGid} ${rangeW}]`);
          },
        },
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Normativa tariffaria §');
      doc.addParagraph('Le coincidenze con gli autobus regionali sono garantite presso lo scalo di Porto Chiaro.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-016',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'CIDFont /W uses the three-element range syntax (c_first c_last w) with width off by +45/1000 from the embedded TTF'
            : 'CIDFont /W uses the same three-element range syntax with the exact embedded TTF width',
          page: 2,
          where: 'Font /F2 DescendantFonts[0] /W (range entry)',
          why: isFail
            ? 'The /W range entry specifies a width that differs from the embedded font program by 45/1000 units.'
            : 'The /W range entry matches the embedded font program width exactly.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: /W entries differing by exactly +1/1000 (within tolerance!)
    {
      const seed = '31-016-extra';
      const doc = new UADocument({
        title: 'Alderbrook Public Library Fee Schedule 2026',
        lang: 'en-GB',
        author: 'Alderbrook Library Service',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
        hooks: {
          mutateFont: (fontKey, type0Dict, { cidFontDict, ttf }) => {
            if (fontKey !== 'F1') return;
            const overrides = new Map();
            for (const gid of doc.fonts.F1.used.keys()) {
              overrides.set(gid, ttf.glyphWidth(gid) + 1); // exactly 1/1000 tolerance
            }
            cidFontDict.W = raw(ttf.buildWArray(doc.fonts.F1.used, overrides));
          },
        },
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-016',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'All /W entries in Font /F1 differ from the embedded TTF widths by exactly +1/1000 unit (at the permitted boundary, not > 1)',
          page: 1,
          where: 'Font /F1 DescendantFonts[0] /W',
          why: 'Matterhorn 31-016 fails only when widths differ by more than 1/1000 unit, so a 1/1000 difference is compliant.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 31-030: Characters used in text showing operators reference .notdef glyph
  // Already used: code 0000, CID mapped to glyph 0
  // =========================================================================
  {
    const pairA = makeId('31-030-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-030-A-${mode}`;
      const doc = new UADocument({
        title: 'Bulletin agricole de Valclair 2026',
        lang: 'fr-CH',
        author: 'Coopérative agricole de Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const { fontRef, encodedHex } = buildCustomCMapType0Font(doc, {
        registry: 'Valclair',
        ordering: 'Agro',
        cmapSupplement: 1,
        cidSupplement: 1,
        text: 'LOT',
        mapCode2121ToZero: isFail, // in fail, code <2121> maps via CMap to CID 0 (.notdef); in pass, to space
      });
      // Use TJ array operator with invisible render mode 3 Tr on the trailing <2121> so pixels stay identical!
      const apOps = [
        'q 0.94 0.97 0.95 rg 0 0 76 20 re f 0.25 0.48 0.35 RG 0.8 w 0 0 76 20 re S Q',
        `BT 0.1 0.28 0.18 rg /FA 10 Tf 1 0 0 1 16 6 Tm [${encodedHex}] TJ 3 Tr [<2121>] TJ ET`,
      ].join('\n');
      const apRef = makeSimpleAppearance(doc, 76, 20, apOps, { Font: { FA: fontRef } });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Tampon de contrôle LOT'),
      });
      doc.docChildren.push(annotElem.ref);
      doc.addAnnotation({
        Subtype: name('Stamp'),
        Rect: [444, 680, 520, 700],
        Contents: utf16Hex('LOT'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-030',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Embedded custom CMap maps non-zero code <2121> to CID 0 (.notdef) shown via TJ inside a Stamp appearance stream'
            : 'Same custom CMap maps <2121> to the space glyph GID instead of 0',
          page: 2,
          where: 'Page 2 Stamp /AP /N TJ operator and Font /FA CMap <2121>',
          why: isFail
            ? 'The TJ operator displays character code <2121>, which the custom CMap maps to CID 0 (.notdef).'
            : 'The custom CMap maps <2121> to the valid space glyph rather than .notdef.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('31-030-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `31-030-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Civic Archive Inventory 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civic Archive',
        footerPrefix: 'Page',
        seed,
        useWinAnsiFont: true,
        useMCR: true,
        hooks: {
          mutateFont: (fontKey, fontDict, { writer }) => {
            if (fontKey !== 'F1') return;
            // Add ToUnicode mapping <81> -> U+0020 so 10-001 passes cleanly
            const toUni = [
              '/CIDInit /ProcSet findresource begin',
              '12 dict begin',
              'begincmap',
              '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
              '/CMapName /WinAnsi-Ext-UCS def',
              '/CMapType 2 def',
              '1 begincodespacerange',
              '<00> <FF>',
              'endcodespacerange',
              '1 beginbfchar',
              '<81> <0020>',
              'endbfchar',
              'endcmap',
              'CMapName currentdict /CMap defineresource pop',
              'end',
              'end',
            ].join('\n');
            fontDict.ToUnicode = writer.add(stream({}, toUni, true));
          },
        },
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      // Show unassigned WinAnsi byte <81> (resolves to .notdef) vs <20> (space) in invisible 3 Tr inside a tagged P
      doc.ensureSpace(20);
      const y = doc.cursorY;
      const p = doc.createStructElem('P', doc.docElemRef);
      doc.docChildren.push(p.ref);
      doc.beginMarked(p, 'P');
      const okEnc = doc.encodeText('F1', 'Archive shelf reference: North Wing Box 14.');
      const tailByte = isFail ? '<81>' : '<20>';
      doc.page.ops.push(`BT 0.1 0.1 0.12 rg /F1 10.2 Tf 1 0 0 1 56 ${(y - 10.2).toFixed(2)} Tm ${okEnc} Tj ${tailByte} Tj ET`);
      doc.endMarked();
      doc.cursorY = y - 18;

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-030',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Simple WinAnsi TrueType font displays unassigned byte <81> (resolving to .notdef) in a visible 0 Tr Tj operator'
            : 'Same simple WinAnsi TrueType font displays assigned space byte <20> in visible 0 Tr',
          page: 2,
          where: 'Page 2 content stream Font /F1 Tj <81>',
          why: isFail
            ? 'Byte 0x81 is unassigned in WinAnsiEncoding and therefore references the .notdef glyph in visible text.'
            : 'Byte 0x20 maps to the valid space glyph in WinAnsiEncoding.',
          evidenceNeeded: 'file',
          samePixels: false,
        }),
      });
    }

    // Extra suspicious-looking correct file: literal text ".notdef" + /W entry for GID 0, never referenced in Tj
    {
      const seed = '31-030-extra';
      const doc = new UADocument({
        title: 'Schriftmusterbuch Druckerei Tannwil 2026',
        lang: 'de-CH',
        author: 'Gemeindedruckerei Tannwil',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addParagraph('Technischer Hinweis: Im Schriftenhandbuch wird der Ersatzplatzhalter als ".notdef" bezeichnet, ohne im Fliesstext jemals aufgerufen zu werden.');

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '31-030',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Document discusses the literal string ".notdef" in prose and defines GID 0 in /W, but no text operator references glyph 0',
          page: 2,
          where: 'Page 2 content stream and Font /F1 /W',
          why: 'Every text-showing operator references only valid non-zero glyphs; mentioning ".notdef" as ASCII text is compliant.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 03-002: One or more multimedia objects contain flickering content.
  // Already used: 5 Hz strobe, 4 Hz red flash
  // =========================================================================
  {
    const pairA = makeId('03-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `03-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Harbour Beacon Signal Manual 2026',
        lang: 'en-GB',
        author: 'Alderbrook Harbour Authority',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      // Small embedded GIF: fail = 8.3 Hz black/white alternation (6 cs per frame); pass = 0.25 Hz slow gentle transition (200 cs)
      const gifBuf = isFail
        ? makeAnimatedGif({ frames: [0, 1, 0, 1, 0, 1], delayCs: 6 })
        : makeAnimatedGif({ frames: [2, 3], delayCs: 200 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('image#2Fgif') }, gifBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('beacon-preview.gif'),
        UF: utf16Hex('beacon-preview.gif'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Beacon signal animation'),
        D: fsRef,
        CT: lit('image/gif'),
        Alt: [lit('en-GB'), utf16Hex('Animated preview of harbour beacon light sequence')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Beacon'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Animated beacon signal preview (click to play)'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 90, 24, 'q 0.92 0.95 0.98 rg 0 0 90 24 re f 0.2 0.4 0.6 RG 0.8 w 0 0 90 24 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [430, 680, 520, 704],
        T: utf16Hex('Beacon signal'),
        Contents: utf16Hex('Harbour beacon signal animation preview'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Screen annotation embeds an animated GIF alternating black and white every 60 ms (~8.3 Hz luminance flash)'
            : 'Same Screen annotation embeds a slow 2-frame pastel GIF changing every 2000 ms (0.25 Hz, no flicker)',
          page: 2,
          where: 'Page 2 Screen /A /R /C /D /EF /F (embedded GIF)',
          why: isFail
            ? 'The embedded animated GIF flashes between full black and full white at 8.3 Hz, inside the prohibited 2 to 55 Hz range.'
            : 'The embedded animated GIF transitions gently at 0.25 Hz, well below the 2 Hz flicker threshold.',
          evidenceNeeded: 'sound or film',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('03-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `03-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Sicherheitsmerkblatt Alpentunnel Tannwil 2026',
        lang: 'de-CH',
        author: 'Strassenamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const svgText = isFail
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#FFFF00"><animate attributeName="fill" values="#FFFF00;#000000;#FFFF00" dur="0.1s" repeatCount="indefinite"/></rect></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#2B5B84"/></svg>';
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('image#2Fsvg+xml') }, svgText, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('tunnel-signal.svg'),
        UF: utf16Hex('tunnel-signal.svg'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Tunnelsignal Grafik'),
        D: fsRef,
        CT: lit('image/svg+xml'),
        Alt: [lit('de-CH'), utf16Hex('Grafik des Tunnelsignals am Nordportal')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Tunnelsignal'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Tunnelsignal Grafik am Nordportal'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 90, 24, 'q 0.92 0.95 0.98 rg 0 0 90 24 re f 0.2 0.4 0.6 RG 0.8 w 0 0 90 24 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [430, 680, 520, 704],
        T: utf16Hex('Tunnelsignal'),
        Contents: utf16Hex('Tunnelsignal Grafik am Nordportal'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Screen annotation embeds an animated SVG using SMIL <animate> with 0.1 s yellow/black cycle (10 Hz flash)'
            : 'Same Screen annotation embeds a static non-animated SVG of the tunnel sign',
          page: 2,
          where: 'Page 2 Screen /A /R /C /D /EF /F (embedded SVG)',
          why: isFail
            ? 'The embedded SVG animation flashes yellow and black at 10 Hz, creating flickering multimedia content.'
            : 'The embedded SVG is static and produces no flickering.',
          evidenceNeeded: 'sound or film',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: slow 4-frame animated GIF (0.33 Hz)
    {
      const seed = '03-002-extra';
      const doc = new UADocument({
        title: 'Guide météo-radar de Valclair 2026',
        lang: 'fr-CH',
        author: 'Observatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      const gifBuf = makeAnimatedGif({ frames: [2, 3, 2, 3], delayCs: 150 }); // 1.5s per frame = 0.33 Hz
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('image#2Fgif') }, gifBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('radar-sequence.gif'),
        UF: utf16Hex('radar-sequence.gif'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Séquence radar lente'),
        D: fsRef,
        CT: lit('image/gif'),
        Alt: [lit('fr-CH'), utf16Hex('Séquence radar lente à quatre images espacées de 1,5 seconde')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Radar'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Séquence radar lente'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 90, 24, 'q 0.92 0.95 0.98 rg 0 0 90 24 re f 0.2 0.4 0.6 RG 0.8 w 0 0 90 24 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [430, 680, 520, 704],
        T: utf16Hex('Radar'),
        Contents: utf16Hex('Séquence radar lente'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Embedded 4-frame animated GIF with 1500 ms per frame (0.33 Hz) and low-contrast pastel tones',
          page: 2,
          where: 'Page 2 Screen /A /R /C /D /EF /F (embedded GIF)',
          why: 'Although the embedded GIF has multiple frames, its 0.33 Hz cadence is well below the 2 Hz flicker threshold.',
          evidenceNeeded: 'sound or film',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 03-003: One or more JavaScript actions lead to flickering.
  // Already used: setInterval colour strobe, blink on focus
  // =========================================================================
  {
    const pairA = makeId('03-003-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `03-003-A-${mode}`;
      const doc = new UADocument({
        title: 'Modulo abbonamento parcheggio — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Polizia Comunale',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      const jsCode = isFail
        ? 'function pulseNotice(){ var f=this.getField("Avviso"); if(!f) return; f.display=(f.display===display.visible)?display.hidden:display.visible; app.setTimeOut("pulseNotice()", 120); } pulseNotice();'
        : 'function showNotice(){ var f=this.getField("Avviso"); if(f) f.display=display.visible; } showNotice();';

      const formElem = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Mostra avviso tariffario') });
      doc.docChildren.push(formElem.ref);
      const apRef = makeSimpleAppearance(doc, 96, 22, 'q 0.92 0.95 0.98 rg 0 0 96 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 96 22 re S Q');
      const btn = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Btn'),
        Ff: 65536, // Pushbutton
        T: utf16Hex('Avviso'),
        TU: utf16Hex('Mostra avviso tariffario'),
        Rect: [424, 680, 520, 702],
        F: 4,
        AP: { N: apRef },
        A: { Type: name('Action'), S: name('JavaScript'), JS: lit(jsCode) },
      }, { pageIdx: 1, structParentElem: formElem });
      doc.extraCatalogEntries.AcroForm = { Fields: [btn.ref] };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Button JavaScript uses recursive app.setTimeOut every 120 ms (~4.2 Hz) to toggle field display between visible and hidden'
            : 'Same button JavaScript sets field display to visible once without any timer loop',
          page: 2,
          where: 'Page 2 Widget /A /JS',
          why: isFail
            ? 'The recursive app.setTimeOut script toggles field visibility at roughly 4.2 Hz, causing flickering.'
            : 'The script displays the field once without repeating timer-driven visibility toggles.',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('03-003-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `03-003-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Emergency Contact Registration 2026',
        lang: 'en-GB',
        author: 'Alderbrook Civil Protection',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
        hooks: {
          mutatePage: (pg, pageDict) => {
            if (pg.index === 1) {
              const js = isFail
                ? 'var layers=this.getOCGs(); if(layers&&layers.length){ app.setInterval("var l=this.getOCGs()[0]; l.state=!l.state;", 90); }'
                : 'var layers=this.getOCGs(); if(layers&&layers.length){ layers[0].state=true; }';
              pageDict.AA = { O: { Type: name('Action'), S: name('JavaScript'), JS: lit(js) } };
            }
          },
        },
      });
      // Add valid OCProperties with named default config (passes 20-001/20-002/20-003)
      const ocgRef = doc.writer.add({ Type: name('OCG'), Name: utf16Hex('Alert Banner Layer') });
      doc.extraCatalogEntries.OCProperties = {
        OCGs: [ocgRef],
        D: { Name: utf16Hex('Default View'), BaseState: name('ON') },
      };
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Page 2 /AA /O JavaScript toggles an Optional Content Group (OCG) layer state every 90 ms (~5.5 Hz)'
            : 'Page 2 /AA /O JavaScript sets the OCG layer state to ON once without a timer',
          page: 2,
          where: 'Page 2 /AA /O /JS',
          why: isFail
            ? 'The Page Open script repeatedly toggles an OCG layer every 90 ms, causing 5.5 Hz flickering.'
            : 'The Page Open script enables the OCG layer once without any flashing interval.',
          evidenceNeeded: 'script',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: app.setInterval every 5000 ms (0.2 Hz) updating a clock string, no flash
    {
      const seed = '03-003-extra';
      const doc = new UADocument({
        title: 'Hallenbelegung Anmeldung Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Sportamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const jsSafe = 'function refreshTime(){ var f=this.getField("Zeitstempel"); if(f) f.value=util.printd("HH:MM", new Date()); } app.setInterval("refreshTime()", 5000);';
      const formElem = doc.createStructElem('Form', doc.docElemRef, { Alt: utf16Hex('Zeitstempel Anzeige') });
      doc.docChildren.push(formElem.ref);
      const apRef = makeSimpleAppearance(doc, 80, 20, 'q 0.96 0.97 0.98 rg 0 0 80 20 re f 0.5 0.55 0.6 RG 0.6 w 0 0 80 20 re S Q');
      const fld = doc.addAnnotation({
        Subtype: name('Widget'),
        FT: name('Tx'),
        T: utf16Hex('Zeitstempel'),
        TU: utf16Hex('Aktuelle Uhrzeit der Anmeldung'),
        Rect: [440, 680, 520, 700],
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: formElem });
      doc.extraCatalogEntries.AcroForm = { Fields: [fld.ref] };
      const jsRef = doc.writer.add({ Type: name('Action'), S: name('JavaScript'), JS: lit(jsSafe) });
      doc.extraCatalogEntries.Names = { JavaScript: { Names: [lit('ClockInit'), jsRef] } };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '03-003',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Document-level JavaScript uses app.setInterval at 5000 ms (0.2 Hz) to update a plain HH:MM text field without flashing',
          page: 2,
          where: 'Catalog /Names /JavaScript',
          why: 'Using app.setInterval at a 5-second cadence to refresh an HH:MM string does not cause flickering.',
          evidenceNeeded: 'script',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 05-001: Media annotation present, but audio content not available in another form.
  // Already used: screen audio and sound annotation without transcript
  // =========================================================================
  {
    const pairA = makeId('05-001-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-001-A-${mode}`;
      const doc = new UADocument({
        title: 'Visite guidée du Conservatoire de Valclair 2026',
        lang: 'fr-CH',
        author: 'Conservatoire de Valclair',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
      });
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 2 });
      doc.addHeading(2, '3. Commentaire audio de la salle 3');
      if (isFail) {
        doc.addParagraph('Enregistrement audio : commentaire de la conservatrice sur la collection des gentianes (durée 1 min 40 s).');
      } else {
        doc.addParagraph('Enregistrement audio : commentaire de la conservatrice sur la collection des gentianes (durée 1 min 40 s). Transcription intégrale : « Les gentianes acaules de la terrasse nord ont été semées en 2019 à partir de graines récoltées à 1 950 mètres ; elles fleurissent de mai à juin sans arrosage artificiel. »');
      }
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('salle3-gentianes.wav'),
        UF: utf16Hex('salle3-gentianes.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Commentaire salle 3'),
        D: fsRef,
        CT: lit('audio/wav'),
        Alt: [lit('fr-CH'), utf16Hex('Commentaire audio de la conservatrice sur la salle 3')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Salle 3'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Commentaire audio de la salle 3'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 86, 22, 'q 0.92 0.95 0.98 rg 0 0 86 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 86 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [434, 680, 520, 702],
        T: utf16Hex('Commentaire salle 3'),
        Contents: utf16Hex('Commentaire audio sur la collection des gentianes'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Screen audio annotation is accompanied only by a brief topic label and duration, without a transcript of the spoken commentary'
            : 'Same Screen audio annotation is accompanied by the full verbatim transcript of the spoken commentary',
          page: 2,
          where: 'Page 2 Screen annotation and Section 3 body text',
          why: isFail
            ? 'The document labels the Screen audio clip by topic only and does not provide the spoken audio content in another form.'
            : 'The document provides a full verbatim transcript of the Screen audio commentary in the body text.',
          evidenceNeeded: 'sound or film',
          samePixels: false,
        }),
      });
    }

    const pairB = makeId('05-001-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-001-B-${mode}`;
      const doc = new UADocument({
        title: 'Moorlehrpfad Broschüre Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Naturschutzstelle Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
        useIndirectDicts: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addHeading(2, '4. Radiobeitrag Hochmoor');
      if (isFail) {
        doc.addParagraph('Hörbeitrag aus dem Lokalradio (aufrufbar über den Link unten): Gespräch mit dem Moorschutzbeauftragten über den Wasserhaushalt (1 min 15 s).');
      } else {
        doc.addParagraph('Hörbeitrag aus dem Lokalradio (aufrufbar über den Link unten): Gespräch mit dem Moorschutzbeauftragten über den Wasserhaushalt (1 min 15 s). Vollständiger Wortlaut: «Das Hochmoor speichert rund 90 000 Kubikmeter Regenwasser; zwischen April und Juli bleiben die Holzstege wegen der Bodenbrüter geschlossen.»');
      }
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('audio#2Fwav') }, wavBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('hochmoor-radiobeitrag.wav'),
        UF: utf16Hex('hochmoor-radiobeitrag.wav'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Radiobeitrag Hochmoor'),
        D: fsRef,
        CT: lit('audio/wav'),
        Alt: [lit('de-CH'), utf16Hex('Radiobeitrag zum Hochmoor Tannwil')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Hochmoor'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Radiobeitrag zum Hochmoor Tannwil'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 86, 22, 'q 0.92 0.95 0.98 rg 0 0 86 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 86 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [434, 680, 520, 702],
        T: utf16Hex('Hochmoor'),
        Contents: utf16Hex('Radiobeitrag zum Hochmoor Tannwil'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      // Trigger the audio rendition via a Link annotation targeting the Screen annotation
      const linkEl = doc.createStructElem('Link', doc.docElemRef, { Alt: utf16Hex('Radiobeitrag Hochmoor abspielen') });
      doc.docChildren.push(linkEl.ref);
      doc.ensureSpace(20);
      const ly = doc.cursorY;
      doc.beginMarked(linkEl, 'Link');
      doc.drawTextLine('F1', 10, 56, ly - 10, 'Radiobeitrag Hochmoor abspielen (WAV)', '0.1 0.3 0.65 rg');
      doc.endMarked();
      doc.cursorY = ly - 18;
      doc.addAnnotation({
        Subtype: name('Link'),
        Rect: [56, ly - 13, 250, ly],
        Contents: utf16Hex('Radiobeitrag Hochmoor abspielen'),
        Border: [0, 0, 0],
        F: 4,
        A: { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef },
      }, { pageIdx: 1, structParentElem: linkEl });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-001',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Link-triggered Screen audio rendition (WAV radio interview) gives only an interview topic summary without a transcript'
            : 'Same Link-triggered Screen audio rendition includes the complete spoken transcript in Section 4',
          page: 2,
          where: 'Page 2 Link /A (/Rendition) -> Screen annotation and Section 4 body text',
          why: isFail
            ? 'The document summarises only the topic of the Link-triggered audio rendition and omits the spoken transcript.'
            : 'The document provides the complete spoken transcript of the Link-triggered audio rendition.',
          evidenceNeeded: 'sound or film',
          samePixels: false,
        }),
      });
    }

    // Extra suspicious-looking correct file: visual-only silent GIF Screen annotation (no audio content)
    {
      const seed = '05-001-extra';
      const doc = new UADocument({
        title: 'Alderbrook Ferry Lifejacket Visual Card 2026',
        lang: 'en-GB',
        author: 'Alderbrook Ferry Operations',
        footerPrefix: 'Page',
        seed,
        useInheritedResources: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      const gifBuf = makeAnimatedGif({ frames: [2, 3], delayCs: 200 });
      const efRef = doc.writer.add(stream({ Type: name('EmbeddedFile'), Subtype: name('image#2Fgif') }, gifBuf, true));
      const fsRef = doc.writer.add({
        Type: name('Filespec'),
        F: lit('lifejacket-steps.gif'),
        UF: utf16Hex('lifejacket-steps.gif'),
        EF: { F: efRef, UF: efRef },
      });
      const mcdRef = doc.writer.add({
        Type: name('MediaClip'),
        S: name('MCD'),
        N: utf16Hex('Silent diagram animation'),
        D: fsRef,
        CT: lit('image/gif'),
        Alt: [lit('en-GB'), utf16Hex('Silent two-step animated diagram showing lifejacket buckle fastening')],
        P: { TF: lit('TEMPACCESS') },
      });
      const rendRef = doc.writer.add({ Type: name('Rendition'), S: name('MR'), N: utf16Hex('Diagram'), C: mcdRef });
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Silent two-step animated diagram showing lifejacket buckle fastening'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 86, 22, 'q 0.92 0.95 0.98 rg 0 0 86 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 86 22 re S Q');
      const scr = doc.addAnnotation({
        Subtype: name('Screen'),
        Rect: [434, 680, 520, 702],
        T: utf16Hex('Lifejacket diagram'),
        Contents: utf16Hex('Silent two-step diagram of lifejacket buckle fastening'),
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });
      scr.dict.A = { Type: name('Action'), S: name('Rendition'), OP: 0, AN: scr.ref, R: rendRef };

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-001',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Screen media annotation embeds a silent image/gif animation with no audio track at all',
          page: 2,
          where: 'Page 2 Screen /A /R /C /CT (image/gif)',
          why: 'The Screen annotation contains only silent visual animation with no audio content, so no audio transcript is required.',
          evidenceNeeded: 'sound or film',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 05-002: Audio annotation present, but content not available in another form.
  // Already used: screen audio and sound annotation without transcript
  // =========================================================================
  {
    const pairA = makeId('05-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Scheda dialettale — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Centro Culturale Rivierasco',
        footerPrefix: 'Pagina',
        seed,
        useObjectStreams: true,
        useInheritedResources: true,
      });
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Saluto locale dei barcaioli');
      if (isFail) {
        doc.addParagraph('Clicca sull\u2019icona sonora a lato per ascoltare il saluto tradizionale dei barcaioli di Porto Chiaro.');
      } else {
        doc.addParagraph('Saluto tradizionale dei barcaioli di Porto Chiaro (versione scritta dell\u2019audio a lato): «Bùn dì e bon vent» [bun di e bon vent], ovvero «Buongiorno e buon vento».');
      }
      const soundStreamRef = doc.writer.add(stream({
        Type: name('Sound'),
        R: 8000,
        C: 1,
        B: 8,
        E: name('Unsigned'),
      }, Buffer.alloc(800, 128), true));
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Registrazione vocale del saluto tradizionale'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 22, 22, 'q 0.92 0.95 0.98 rg 0 0 22 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 22 22 re S Q');
      doc.addAnnotation({
        Subtype: name('Sound'),
        Rect: [498, 680, 520, 702],
        Contents: utf16Hex('Ascolta il saluto tradizionale dei barcaioli'),
        Sound: soundStreamRef,
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Sound annotation carries a spoken dialect greeting whose Contents says only "listen to greeting" with no written equivalent on the page'
            : 'Same Sound annotation accompanied by the full written dialect phrase, phonetic form, and translation',
          page: 2,
          where: 'Page 2 Sound annotation and Section 4 body text',
          why: isFail
            ? 'The Sound annotation is only introduced with a prompt to listen and lacks any written equivalent of the spoken greeting.'
            : 'The page provides the complete written and phonetic equivalent of the Sound annotation.',
          evidenceNeeded: 'sound or film',
          samePixels: false,
        }),
      });
    }

    const pairB = makeId('05-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `05-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook Parish Council Summary Minutes 2026',
        lang: 'en-GB',
        author: 'Alderbrook Parish Clerk',
        footerPrefix: 'Page',
        seed,
        useNumberTreeKids: true,
      });
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addHeading(2, '4. Recorded Chair Announcements');
      if (isFail) {
        doc.addParagraph('Summary of Item 1 from the attached voice note: the autumn footpath grant of GBP 14,500 was approved unanimously. For the budget amendment under Item 2, please play the attached voice recording.');
      } else {
        doc.addParagraph('Full text of the attached voice note: Item 1 — the autumn footpath grant of GBP 14,500 was approved unanimously. Item 2 — the drainage reserve amendment increases the winter contingency fund by GBP 3,200, effective 1 November 2026.');
      }
      const soundStreamRef = doc.writer.add(stream({
        Type: name('Sound'),
        R: 8000,
        C: 1,
        B: 8,
        E: name('Unsigned'),
      }, Buffer.alloc(800, 128), true));
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Chair voice recording covering Items 1 and 2'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 22, 22, 'q 0.92 0.95 0.98 rg 0 0 22 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 22 22 re S Q');
      doc.addAnnotation({
        Subtype: name('Sound'),
        Rect: [498, 680, 520, 702],
        Contents: utf16Hex('Chair voice recording for Items 1 and 2'),
        Sound: soundStreamRef,
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Partial transcript: body text transcribes Item 1 of the Sound annotation but directs listeners to play the audio for Item 2'
            : 'Complete transcript: body text transcribes both Item 1 and Item 2 of the Sound annotation',
          page: 2,
          where: 'Page 2 Sound annotation and Section 4 body text',
          why: isFail
            ? 'The written summary omits Item 2 from the Sound annotation and tells readers to play the recording instead.'
            : 'Both spoken items in the Sound annotation are fully available in written form on the page.',
          evidenceNeeded: 'sound or film',
          samePixels: false,
        }),
      });
    }

    // Extra suspicious-looking correct file: Sound annotation with full text equivalent in BlockQuote (no "Transcript" label)
    {
      const seed = '05-002-extra';
      const doc = new UADocument({
        title: 'Merkblatt Hochwassersirene Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Zivilschutz Tannwil',
        footerPrefix: 'Seite',
        seed,
        useMCR: true,
      });
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      const bq = doc.createStructElem('BlockQuote', doc.docElemRef);
      doc.docChildren.push(bq.ref);
      doc.addParagraph(
        'Wortlaut der Durchsage im nebenstehenden Tonsignal: «Achtung, allgemeiner Probealarm der Gemeinde Tannwil. Es besteht keine Gefahr.»',
        { parent: bq }
      );
      const soundStreamRef = doc.writer.add(stream({
        Type: name('Sound'),
        R: 8000,
        C: 1,
        B: 8,
        E: name('Unsigned'),
      }, Buffer.alloc(800, 128), true));
      const annotElem = doc.createStructElem('Annot', doc.docElemRef, {
        Alt: utf16Hex('Tonsignal Durchsage Probealarm Gemeinde Tannwil'),
      });
      doc.docChildren.push(annotElem.ref);
      const apRef = makeSimpleAppearance(doc, 22, 22, 'q 0.92 0.95 0.98 rg 0 0 22 22 re f 0.2 0.4 0.6 RG 0.8 w 0 0 22 22 re S Q');
      doc.addAnnotation({
        Subtype: name('Sound'),
        Rect: [498, 680, 520, 702],
        Contents: utf16Hex('Durchsage Probealarm: Achtung, allgemeiner Probealarm der Gemeinde Tannwil. Es besteht keine Gefahr.'),
        Sound: soundStreamRef,
        F: 4,
        AP: { N: apRef },
      }, { pageIdx: 1, structParentElem: annotElem });

      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '05-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Sound annotation whose complete spoken announcement is provided inside a BlockQuote and in /Contents without using the word "Transcript"',
          page: 2,
          where: 'Page 2 Sound annotation and BlockQuote',
          why: 'The full spoken content of the Sound annotation is available in text form even without a heading labelled Transcript.',
          evidenceNeeded: 'sound or film',
          samePixels: null,
        }),
      });
    }
  }

  return results;
}
