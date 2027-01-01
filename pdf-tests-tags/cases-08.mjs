import { deflateSync } from 'node:zlib'
import { composePDF, paintRect, paintRule } from './writer.mjs'

// Minimal 5x7 bitmap font (uppercase A-Z, digits 0-9, punctuation) for drawing crisp synthetic scan images
const GLYPHS = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
}

function drawScanBitmap(lines, width = 360, height = 160) {
  const pixels = Buffer.alloc(width * height, 246) // warm paper grey
  // Subtle deterministic scanner grain + border frame
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const hash = ((x * 73856093) ^ (y * 19349663)) & 7
      pixels[y * width + x] = 242 + hash
      if (x === 4 || x === width - 5 || y === 4 || y === height - 5) {
        pixels[y * width + x] = 170
      }
    }
  }
  const scale = 2
  for (let li = 0; li < lines.length; li++) {
    const str = lines[li].toUpperCase()
    const baseY = 24 + li * 34
    let curX = 20
    for (const ch of str) {
      const g = GLYPHS[ch] ?? GLYPHS[' ']
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (g[row][col] === '1') {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                const px = curX + col * scale + sx
                const py = baseY + row * scale + sy
                if (px >= 0 && px < width && py >= 0 && py < height) {
                  pixels[py * width + px] = 28
                }
              }
            }
          }
        }
      }
      curX += 6 * scale
    }
  }
  return { width, height, compressed: deflateSync(pixels) }
}

function addScanXObject(ctx, lines, width = 360, height = 160) {
  const img = drawScanBitmap(lines, width, height)
  const obj = ctx.pdf.addStream(
    `/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`,
    img.compressed,
  )
  return { obj }
}

export function cases08() {
  const list = []

  // =========================================================================
  // 08-001: OCR-generated text contains significant errors
  // =========================================================================

  // Pair 1: Corrupted date & time digits in invisible 3 Tr OCR text over scan image
  for (const fail of [false, true]) {
    const id = fail ? '08-001-ocr-digit-corruption-fail' : '08-001-ocr-digit-corruption-pass'
    const res = composePDF({
      title: 'Gemeinde Buchwald | Abfuhrtermin Scan',
      lang: 'de-CH',
      pages: [
        {
          xobjects: {
            Scan1: ctx =>
              addScanXObject(ctx, ['GEMEINDE BUCHWALD', 'ABFUHR AM 18. MAI', 'AB 07:00 UHR']),
          },
          buildContent: ctx =>
            [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              '460 0 0 205 64 560 cm',
              '/Scan1 Do',
              'Q',
              'EMC',
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText(fail ? 'Gerneinde Buchwaid' : 'Gemeinde Buchwald', 88, 718, {
                size: 14,
                font: 'B',
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '/Span << /MCID 1 >> BDC',
              'q',
              ctx.paintText(fail ? 'Abtuhr arn l8. Mal' : 'Abfuhr am 18. Mai', 88, 672, {
                size: 14,
                font: 'B',
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText(fail ? 'ab 0l:00 Ulr' : 'ab 07:00 Uhr', 88, 626, {
                size: 14,
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['h1', 'p1', 'p2'] },
          h1: { role: 'H1', kids: [{ mcid: 0 }] },
          p1: { role: 'P', kids: [{ mcid: 1 }] },
          p2: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id,
      condition: '08-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '08-001-ocr-digit-corruption',
      mechanism: 'ocr-invisible-text-corrupts-date-and-time-over-scan',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]/MCID[1]',
      },
      why: fail
        ? 'The invisible OCR text layer (3 Tr) corrupts "18. Mai" to "l8. Mal" and "07:00 Uhr" to "0l:00 Ulr" relative to the scanned notice image.'
        : 'The invisible OCR text layer (3 Tr) accurately reproduces every word, date, and time visible in the scanned notice image.',
      readerImpact: fail
        ? 'Screen-reader users hear garbled words and a wrong date and pickup time while sighted readers see the correct scan.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Page 2 scanned insert where OCR drops the deadline date and garbles counter letter
  for (const fail of [false, true]) {
    const id = fail ? '08-001-ocr-page2-dropped-date-fail' : '08-001-ocr-page2-dropped-date-pass'
    const res = composePDF({
      title: 'Commune de Valmont | Avis scanné',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx =>
            [
              '/Span << /MCID 0 >> BDC\nq\n' +
                ctx.paintText('Commune de Valmont - Annexe scannée en page 2', 48, 740, { font: 'B', size: 16 }) +
                '\nQ\nEMC',
              '/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Voir le formulaire d’inscription reproduit sur la page suivante.', 48, 700) +
                '\nQ\nEMC',
              '',
            ].join('\n'),
        },
        {
          xobjects: {
            Scan2: ctx =>
              addScanXObject(ctx, ['DELAI: 24. JUIN', 'GUICHET B', 'TARIF: CHF 15']),
          },
          buildContent: ctx =>
            [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              '460 0 0 205 64 560 cm',
              '/Scan2 Do',
              'Q',
              'EMC',
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText(fail ? 'Delai: .. Juln' : 'Delai: 24. Juin', 88, 718, {
                size: 14,
                font: 'B',
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '/Span << /MCID 1 >> BDC',
              'q',
              ctx.paintText(fail ? 'Gulchet 8' : 'Guichet B', 88, 672, {
                size: 14,
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '/Span << /MCID 2 >> BDC',
              'q',
              ctx.paintText(fail ? 'Tarlt: CHF l5' : 'Tarif: CHF 15', 88, 626, {
                size: 14,
                renderMode: 3,
              }),
              'Q',
              'EMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['h1', 'p1', 'p2a', 'p2b', 'p2c'] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 0, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p2a: { role: 'H2', page: 1, kids: [{ mcid: 0, page: 1 }] },
          p2b: { role: 'P', page: 1, kids: [{ mcid: 1, page: 1 }] },
          p2c: { role: 'P', page: 1, kids: [{ mcid: 2, page: 1 }] },
        },
      },
    })
    list.push({
      id,
      condition: '08-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '08-001-ocr-page2-dropped-date',
      mechanism: 'ocr-drops-deadline-digits-on-page-two-scan',
      where: {
        object: res.ctx.contentObjs[1],
        path: 'Page[2]/Contents[0]/MCID[0]',
      },
      why: fail
        ? 'On page 2, the invisible OCR layer drops the deadline day "24" and confuses "Guichet B" with "Gulchet 8".'
        : 'On page 2, the invisible OCR layer matches the scanned deadline, counter letter, and fee.',
      readerImpact: fail
        ? 'Screen-reader users lose the deadline day entirely and are sent to a non-existent counter 8.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 08-001: Clean invisible 3 Tr OCR text matching scan accurately
  {
    const res = composePDF({
      title: 'Borough of Millbrook | Scanned Notice',
      lang: 'en-CH',
      pages: [
        {
          xobjects: {
            ScanCtrl: ctx => addScanXObject(ctx, ['BRIDGE CLOSED', 'MONDAY 08:00', 'USE NORTH PATH']),
          },
          buildContent: ctx =>
            [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              '460 0 0 205 64 560 cm',
              '/ScanCtrl Do',
              'Q',
              'EMC',
              '/Span << /MCID 0 >> BDC\nq\n' +
                ctx.paintText('Bridge closed', 88, 718, { size: 14, font: 'B', renderMode: 3 }) +
                '\nQ\nEMC',
              '/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Monday 08:00', 88, 672, { size: 14, renderMode: 3 }) +
                '\nQ\nEMC',
              '/Span << /MCID 2 >> BDC\nq\n' +
                ctx.paintText('Use north path', 88, 626, { size: 14, renderMode: 3 }) +
                '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['h1', 'p1', 'p2'] },
          h1: { role: 'H1', kids: [{ mcid: 0 }] },
          p1: { role: 'P', kids: [{ mcid: 1 }] },
          p2: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '08-001-ctrl-accurate-invisible-ocr',
      condition: '08-001',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'accurate-invisible-3-tr-ocr-text-over-artifact-scan',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]/MCID[0]',
      },
      why: 'Although the page uses invisible 3 Tr text over a raster scan, the recognised text accurately matches the visible image and is properly tagged.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 08-002: OCR-generated text is not tagged
  // =========================================================================

  // Pair 1: Invisible 3 Tr OCR text sits unmarked outside BDC/EMC
  for (const fail of [false, true]) {
    const id = fail ? '08-002-unmarked-ocr-text-fail' : '08-002-unmarked-ocr-text-pass'
    const res = composePDF({
      title: 'Gemeinde Wiesental | Wasserunterbruch Scan',
      lang: 'de-CH',
      pages: [
        {
          xobjects: {
            ScanW: ctx => addScanXObject(ctx, ['WASSER ABGESTELLT', 'DIENSTAG 09:00', 'BIS 11:30 UHR']),
          },
          buildContent: ctx => {
            const img = [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              '460 0 0 205 64 560 cm',
              '/ScanW Do',
              'Q',
              'EMC',
            ].join('\n')
            const ocrPass = [
              '/Span << /MCID 0 >> BDC\nq\n' +
                ctx.paintText('Wasser abgestellt', 88, 718, { size: 14, font: 'B', renderMode: 3 }) +
                '\nQ\nEMC',
              '/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Dienstag 09:00 bis 11:30 Uhr', 88, 672, { size: 14, renderMode: 3 }) +
                '\nQ\nEMC',
            ].join('\n')
            const ocrFail = [
              '/Span << /MCID 0 >> BDC\nq\n' +
                ctx.paintText('Wasser abgestellt', 88, 718, { size: 14, font: 'B', renderMode: 3 }) +
                '\nQ\nEMC',
              'q',
              ctx.paintText('Dienstag 09:00 bis 11:30 Uhr', 88, 672, { size: 14, renderMode: 3 }),
              'Q',
            ].join('\n')
            return img + '\n' + (fail ? ocrFail : ocrPass) + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: fail ? ['h1'] : ['h1', 'p1'] },
          h1: { role: 'H1', kids: [{ mcid: 0 }] },
          ...(fail ? {} : { p1: { role: 'P', kids: [{ mcid: 1 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '08-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '08-002-unmarked-ocr-text',
      mechanism: 'invisible-ocr-text-left-unmarked-outside-structure-tree',
      where: {
        object: res.ctx.contentObjs[0],
        path: fail ? 'Page[1]/Contents[0]/Unmarked[0]' : 'Page[1]/Contents[0]/MCID[1]',
      },
      why: fail
        ? 'The invisible OCR text giving the outage hours is painted outside any marked-content sequence and absent from the structure tree.'
        : 'Both lines of invisible OCR text are tagged as H1 and P in the structure tree.',
      readerImpact: fail
        ? 'The document is searchable for the outage time, yet screen readers reading the tag tree skip the hours completely.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: fail
        ? [
            {
              condition: '01-005',
              reason: 'Unmarked invisible OCR text is neither marked as Artifact nor tagged as real content.',
            },
          ]
        : [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Invisible 3 Tr OCR text buried inside an Artifact while scan image is tagged as generic Figure
  for (const fail of [false, true]) {
    const id = fail ? '08-002-ocr-wrapped-as-artifact-fail' : '08-002-ocr-wrapped-as-artifact-pass'
    const res = composePDF({
      title: 'Gemeinde Rebberg | Parkverbot Scan',
      lang: 'de-CH',
      pages: [
        {
          xobjects: {
            ScanP: ctx => addScanXObject(ctx, ['PARKVERBOT', 'AB MONTAG 06:00', 'DORFGASSE']),
          },
          buildContent: ctx => {
            if (fail) {
              return [
                '/Span << /MCID 0 >> BDC',
                'q',
                '460 0 0 205 64 560 cm',
                '/ScanP Do',
                'Q',
                'EMC',
                '/Artifact << /Type /Layout >> BDC',
                'q',
                ctx.paintText('Parkverbot ab Montag 06:00 Dorfgasse', 88, 700, { size: 14, renderMode: 3 }),
                'Q',
                'EMC',
                '',
              ].join('\n')
            }
            return [
              '/Artifact << /Type /Layout >> BDC',
              'q',
              '460 0 0 205 64 560 cm',
              '/ScanP Do',
              'Q',
              'EMC',
              '/Span << /MCID 0 >> BDC',
              'q',
              ctx.paintText('Parkverbot ab Montag 06:00 Dorfgasse', 88, 700, { size: 14, renderMode: 3 }),
              'Q',
              'EMC',
              '',
            ].join('\n')
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: fail
          ? {
              doc: { role: 'Document', kids: ['fig'] },
              fig: { role: 'Figure', alt: 'Gescanntes Blatt 1', kids: [{ mcid: 0 }] },
            }
          : {
              doc: { role: 'Document', kids: ['p1'] },
              p1: { role: 'P', kids: [{ mcid: 0 }] },
            },
      },
    })
    list.push({
      id,
      condition: '08-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '08-002-ocr-wrapped-as-artifact',
      mechanism: 'ocr-text-marked-as-artifact-while-scan-tagged-as-figure',
      where: {
        object: res.ctx.contentObjs[0],
        path: fail ? 'Page[1]/Contents[0]/Artifact[0]' : 'Page[1]/Contents[0]/MCID[0]',
      },
      why: fail
        ? 'The OCR-generated text is hidden inside a Layout Artifact while the scan image is tagged as a generic Figure, leaving the recognised text untagged.'
        : 'The scan image is marked as a Layout Artifact and the OCR-generated text is tagged as P real content.',
      readerImpact: fail
        ? 'Screen-reader users hear only a generic Figure label instead of the recognised parking restriction text.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: fail
        ? [
            {
              condition: '01-002',
              reason: 'Real OCR-generated text content has been marked as an Artifact.',
            },
          ]
        : [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 08-002: Born-digital notice with no scan or OCR text
  {
    const res = composePDF({
      title: 'Gemeinde Tannenau | Sitzungstermin',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            [
              '/Artifact << /Type /Layout >> BDC\nq\n' + paintRect(48, 786, 27, 4, 'accent') + '\nQ\nEMC',
              '/Span << /MCID 0 >> BDC\nq\n' +
                ctx.paintText('Gemeinde Tannenau', 84, 783, { font: 'B', size: 11, color: 'accent' }) +
                '\nQ\nEMC',
              '/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Einladung zur Gemeindeversammlung', 48, 732, { font: 'B', size: 22 }) +
                '\nQ\nEMC',
              '/Artifact << /Type /Layout >> BDC\nq\n' + paintRule(48, 709, 547) + '\nQ\nEMC',
              '/Span << /MCID 2 >> BDC\nq\n' +
                ctx.paintText('Die Versammlung findet am 12. November im Gemeindesaal statt.', 48, 668) +
                '\nQ\nEMC',
              '',
            ].join('\n'),
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
        },
      },
    })
    list.push({
      id: '08-002-inapplicable-born-digital',
      condition: '08-002',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'born-digital-pdf-without-ocr-layer',
      where: {
        object: res.ctx.contentObjs[0],
        path: 'Page[1]/Contents[0]',
      },
      why: 'The document is born-digital with visible 0 Tr text and contains no scanned page image or OCR layer.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  return list
}
