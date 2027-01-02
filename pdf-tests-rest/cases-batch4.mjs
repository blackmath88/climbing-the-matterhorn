// Batch 4: Matterhorn Protocol 1.1 human-judgment conditions 12-001, 13-007, 22-001.
import {
  PdfDoc,
  appendSecondPage,
  makeNotice,
  makeRef,
  palette,
  pdfLiteral,
  pdfUtf16Hex,
  refId,
} from './pdf-edit.mjs'

function makeBasePage2({ lang, place, title, bodyLines }) {
  const n = makeNotice({ lang, place, title })
  if (bodyLines) n.add(n.para('p2-body', bodyLines, 48, 660))
  return n.renderBase().bytes
}

// Minimal 5x7 uppercase/digit bitmap font for rendering legible rasterized text/tables in 13-007 bad twins.
const GLYPH5X7 = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 18, 18, 12],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '8': [14, 17, 17, 14, 17, 17, 14],
  ':': [0, 4, 0, 0, 0, 4, 0],
}

function makeRasterCanvas(width, height, bg = [245, 249, 249]) {
  const buf = Buffer.alloc(width * height * 3)
  const setPx = (x, y, rgb) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const off = (y * width + x) * 3
    buf[off] = rgb[0]
    buf[off + 1] = rgb[1]
    buf[off + 2] = rgb[2]
  }
  const fillRect = (x0, y0, w, h, rgb) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) setPx(x, y, rgb)
  }
  const drawText = (text, x0, y0, rgb, scale = 1) => {
    let cx = x0
    for (const ch of text.toUpperCase()) {
      const rows = GLYPH5X7[ch] || GLYPH5X7[' ']
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if ((rows[r] >> (4 - c)) & 1) fillRect(cx + c * scale, y0 + r * scale, scale, scale, rgb)
        }
      }
      cx += 6 * scale
    }
  }
  fillRect(0, 0, width, height, bg)
  return { buf, width, height, fillRect, drawText }
}

function addRgbImageFromCanvas(doc, canvas) {
  return doc.add(
    {
      '/Type': '/XObject',
      '/Subtype': '/Image',
      '/Width': canvas.width,
      '/Height': canvas.height,
      '/ColorSpace': '/DeviceRGB',
      '/BitsPerComponent': 8,
    },
    canvas.buf
  )
}

function addThread(doc, title, beadSpecs) {
  // beadSpecs: Array<{ pageId, rect }>
  const threadId = doc.add({ '/Type': '/Thread', '/I': { '/Title': pdfUtf16Hex(title) } })
  const beadIds = beadSpecs.map(() => doc.add({}))
  doc.get(threadId).value['/F'] = makeRef(beadIds[0])
  for (let i = 0; i < beadSpecs.length; i++) {
    const prev = beadIds[(i - 1 + beadIds.length) % beadIds.length]
    const next = beadIds[(i + 1) % beadIds.length]
    doc.set(beadIds[i], {
      '/Type': '/Bead',
      '/T': makeRef(threadId),
      '/N': makeRef(next),
      '/V': makeRef(prev),
      '/P': makeRef(beadSpecs[i].pageId),
      '/R': beadSpecs[i].rect,
    })
  }
  return { threadId, beadIds }
}

export function batch4Cases() {
  const list = []

  // =========================================================================
  // 12-001: Stretched characters are not represented appropriately (UA1:7.2-4, Human)
  // =========================================================================

  // Pair 1: Tall stretched left bracket built from stacked vertical bar glyphs, with vs without /ActualText "["
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Hawthorn Rates Office',
        title: 'Grouped Zone Tariffs',
      })
      n.add(n.para('intro', ['The grouped bracket below joins two residential tariff lines:'], 48, 660))
      // Stacked '|' pieces visually forming a tall stretched bracket
      const bracketBlock = n.t('bracket', ['|', '|', '|'], 54, 610, { font: 'B', size: 16, lead: 14, color: 'accent' })
      n.add(
        n.tag('grp', 'P', [
          n.tag('span-br', 'Span', bracketBlock, fail ? {} : { actual: '[' }),
          n.t('grp-txt', ['Zone A: CHF 12 per month', 'Zone B: CHF 18 per month'], 72, 608, { size: 12, lead: 18 }),
        ])
      )
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const span = doc.findStructElems(e => e['/S'] === '/Span')[0]
      return {
        bytes: doc.serialize(),
        where: { object: span.id, path: `${span.path}/ActualText` },
      }
    }
    const pairId = '12-001-stacked-bracket-actualtext'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '12-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Tall stretched bracket composed of three stacked pipe glyphs with /ActualText "[" vs omitted',
        where: res.where,
        why: fail
          ? 'The stacked glyph pieces forming one stretched bracket omit /ActualText and expose three separate vertical-bar characters.'
          : 'The Span wrapping the stacked bracket pieces provides /ActualText "[" so it is represented as one bracket character.',
        readerImpact: fail
          ? 'A screen reader reads three vertical-bar characters instead of a single opening bracket.'
          : 'A screen reader receives the single semantic bracket character.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Horizontally stretched dash built from repeated hyphen glyphs (-----), with vs without /ActualText "—"
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Erlental',
        title: 'Schalterzeiten Sommer',
      })
      n.add(n.para('intro', ['Die Gemeindekanzlei bleibt über den Mittag geschlossen.'], 48, 660))
      const dashBlock = n.t('dash', '-----', 132, 620, { font: 'B', size: 12, color: 'accent' })
      n.add(
        n.tag('range-p', 'P', [
          n.t('r-left', 'Montag', 48, 620),
          n.tag('span-dash', 'Span', dashBlock, fail ? {} : { actual: '\u2014' }),
          n.t('r-right', 'Donnerstag: 08:30 bis 11:30', 175, 620),
        ])
      )
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const span = doc.findStructElems(e => e['/S'] === '/Span')[0]
      return {
        bytes: doc.serialize(),
        where: { object: span.id, path: `${span.path}/ActualText` },
      }
    }
    const pairId = '12-001-stretched-dash-actualtext'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '12-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Horizontally stretched range dash drawn with five hyphen glyphs with /ActualText em-dash vs omitted',
        where: res.where,
        why: fail
          ? 'Five repeated hyphen glyphs are used to draw one stretched dash without an /ActualText replacement.'
          : 'The repeated hyphen glyphs are wrapped in a Span with /ActualText set to a single em dash.',
        readerImpact: fail
          ? 'Assistive technology reads five repeated hyphens rather than a single range dash.'
          : 'Assistive technology reads one clean dash between Monday and Thursday.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 12-001: Literal repeated characters that are NOT a stretched character
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Hawthorn Rates Office',
      title: 'Reference Code Format',
    })
    n.add(n.para('p1', ['Enter three literal zeros (000) when no parcel sub-number is assigned.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: 'control-12-001-literal-repeated-digits',
      pairId: null,
      condition: '12-001',
      expected: 'pass',
      control: true,
      mechanism: 'Three repeated zero characters (000) representing a literal code rather than a stretched glyph',
      where: { object: doc.findStructElems(e => e['/S'] === '/P')[1].id, path: 'StructTreeRoot/K[0]/K[2]' },
      why: 'The repeated digits 000 are three distinct literal characters, not a stretched character requiring /ActualText.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 12-001: ordinary prose without stretched characters
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Gemeinde Erlental',
      title: 'Sammelstelle Altglas',
    })
    n.add(n.para('p1', ['Bitte werfen Sie Altglas werktags zwischen 07:00 und 20:00 ein.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '12-001-inapplicable-no-stretched-chars',
      pairId: null,
      condition: '12-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Plain prose document containing no stretched characters',
      where: { object: doc.structTreeRootId(), path: 'StructTreeRoot' },
      why: 'No stretched characters appear in the document, so 12-001 does not apply.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // =========================================================================
  // 13-007: A more accessible representation is not used (UA1:7.3-6, Human)
  // =========================================================================

  // Pair 1: Structured fee table (<Table> with <TH>/<TD> and live text) vs same table represented only as a <Figure> image with /Alt
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Bramwell Recreation Board',
        title: 'Pool Admission Fees',
      })
      n.add(n.para('intro', ['Standard single-entry admission rates for the summer season:'], 48, 660))
      if (!fail) {
        n.add(
          n.tag('tbl', 'Table', [
            n.tag('r1', 'TR', [
              n.tag('h1', 'TH', n.t('c11', 'Category', 56, 615, { font: 'B' }), { scope: 'Column' }),
              n.tag('h2', 'TH', n.t('c12', 'Fee', 220, 615, { font: 'B' }), { scope: 'Column' }),
            ]),
            n.tag('r2', 'TR', [
              n.tag('d1', 'TD', n.t('c21', 'Adult', 56, 590)),
              n.tag('d2', 'TD', n.t('c22', 'CHF 8', 220, 590)),
            ]),
            n.tag('r3', 'TR', [
              n.tag('d3', 'TD', n.t('c31', 'Youth', 56, 565)),
              n.tag('d4', 'TD', n.t('c32', 'CHF 5', 220, 565)),
            ]),
          ])
        )
        const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
        const tbl = doc.findStructElems(e => e['/S'] === '/Table')[0]
        return { bytes: doc.serialize(), where: { object: tbl.id, path: tbl.path } }
      } else {
        // Render a legible raster bitmap image of the fee table inside a Figure instead of a real Table + live text
        const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
        const p1 = doc.pageIds()[0]
        const canvas = makeRasterCanvas(200, 72, [242, 248, 247])
        canvas.fillRect(0, 0, 200, 24, [7, 80, 89])
        canvas.fillRect(0, 24, 200, 1, [160, 185, 185])
        canvas.fillRect(0, 48, 200, 1, [160, 185, 185])
        canvas.fillRect(115, 0, 1, 72, [160, 185, 185])
        canvas.drawText('CATEGORY', 8, 8, [255, 255, 255], 1)
        canvas.drawText('FEE', 124, 8, [255, 255, 255], 1)
        canvas.drawText('ADULT', 8, 32, [27, 39, 47], 1)
        canvas.drawText('CHF 8', 124, 32, [27, 39, 47], 1)
        canvas.drawText('YOUTH', 8, 56, [27, 39, 47], 1)
        canvas.drawText('CHF 5', 124, 56, [27, 39, 47], 1)
        const imgId = addRgbImageFromCanvas(doc, canvas)
        const page = doc.get(p1).value
        page['/Resources']['/XObject'] = { '/ImTable': makeRef(imgId) }
        const root = doc.structTreeRoot()
        const docElemId = refId(root['/K'][0])
        const pt = doc.get(root['/ParentTree']).value
        const pageParents = pt['/Nums'][1]
        const newMcid = pageParents.length
        const figId = doc.add({
          '/Type': '/StructElem',
          '/S': '/Figure',
          '/P': makeRef(docElemId),
          '/Pg': makeRef(p1),
          '/Alt': pdfUtf16Hex('Table of admission fees: Category Adult Fee CHF 8; Category Youth Fee CHF 5.'),
          '/K': [newMcid],
        })
        doc.get(docElemId).value['/K'].push(makeRef(figId))
        pageParents.push(makeRef(figId))
        const contentsObj = doc.get(page['/Contents'])
        contentsObj.stream = Buffer.concat([
          contentsObj.stream,
          Buffer.from(`/Span << /MCID ${newMcid} >> BDC\nq\n240 0 0 86 48 548 cm\n/ImTable Do\nQ\nEMC\n`, 'latin1'),
        ])
        return {
          bytes: doc.serialize(),
          where: { object: figId, path: `StructTreeRoot/K[0]/K[${doc.get(docElemId).value['/K'].length - 1}]` },
        }
      }
    }
    const pairId = '13-007-table-as-figure-vs-table'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '13-007',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Fee table represented as a single Figure graphic with /Alt instead of a real Table with TH/TD and live text',
        where: res.where,
        why: fail
          ? 'Tabular fee data is flattened into a Figure with /Alt rather than using a real Table structure with live text.'
          : 'Tabular fee data uses a real Table with scoped TH headers, TD cells, and live selectable text.',
        readerImpact: fail
          ? 'Screen reader users cannot navigate cell by cell or hear row and column headers announced.'
          : 'Screen reader users can navigate the table by row and column with header announcements.',
        samePixels: false,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'source-only' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Textual notice banner as raster Image XObject inside <Figure> vs live tagged <H2>/<P> text
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'fr-CH',
        place: 'Bibliothèque de Préverenges-Nord',
        title: 'Fermeture exceptionnelle',
      })
      n.add(n.para('intro', ['Veuillez noter l’horaire spécial ci-dessous :'], 48, 660))
      if (!fail) {
        n.add(n.head('h-closed', 'Fermé le lundi 14 juillet', 48, 610))
        n.add(n.para('p-closed', ['La boîte de retour extérieure reste accessible en tout temps.'], 48, 580))
        const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
        const h2 = doc.findStructElems(e => e['/S'] === '/H2')[0]
        return { bytes: doc.serialize(), where: { object: h2.id, path: h2.path } }
      } else {
        const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
        const p1 = doc.pageIds()[0]
        const canvas = makeRasterCanvas(220, 44, [234, 245, 244])
        canvas.fillRect(0, 0, 220, 18, [7, 80, 89])
        canvas.drawText('FERME LUNDI 14 JUILLET', 8, 5, [255, 255, 255], 1)
        canvas.drawText('BOITE DE RETOUR OUVERTE', 8, 27, [27, 39, 47], 1)
        const imgId = addRgbImageFromCanvas(doc, canvas)
        const page = doc.get(p1).value
        page['/Resources']['/XObject'] = { '/ImNotice': makeRef(imgId) }
        const root = doc.structTreeRoot()
        const docElemId = refId(root['/K'][0])
        const pt = doc.get(root['/ParentTree']).value
        const pageParents = pt['/Nums'][1]
        const newMcid = pageParents.length
        const figId = doc.add({
          '/Type': '/StructElem',
          '/S': '/Figure',
          '/P': makeRef(docElemId),
          '/Pg': makeRef(p1),
          '/Alt': pdfUtf16Hex('Fermé le lundi 14 juillet. La boîte de retour extérieure reste accessible en tout temps.'),
          '/K': [newMcid],
        })
        doc.get(docElemId).value['/K'].push(makeRef(figId))
        pageParents.push(makeRef(figId))
        const contentsObj = doc.get(page['/Contents'])
        contentsObj.stream = Buffer.concat([
          contentsObj.stream,
          Buffer.from(`/Span << /MCID ${newMcid} >> BDC\nq\n260 0 0 64 48 560 cm\n/ImNotice Do\nQ\nEMC\n`, 'latin1'),
        ])
        return { bytes: doc.serialize(), where: { object: figId, path: `StructTreeRoot/K[0]/K[${doc.get(docElemId).value['/K'].length - 1}]` } }
      }
    }
    const pairId = '13-007-raster-banner-vs-live-text'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '13-007',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Textual closure announcement embedded as a raster Image XObject Figure instead of live H2 and P text',
        where: res.where,
        why: fail
          ? 'An ordinary textual closure announcement is delivered as a raster image Figure with /Alt rather than live tagged text.'
          : 'The closure announcement uses live tagged H2 and P text that reflows, magnifies sharply, and is searchable.',
        readerImpact: fail
          ? 'Low-vision users cannot reflow or select the banner text, and screen readers lose heading navigation.'
          : 'Users can magnify, search, select, and jump directly to the heading.',
        samePixels: false,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'source-only' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 13-007: Genuine spatial schematic diagram properly tagged as <Figure> with /Alt
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Bramwell Recreation Board',
      title: 'Park Loop Direction',
    })
    n.add(n.para('intro', ['The diagram shows the clockwise one-way loop around the pond.'], 48, 660))
    const mapDraw = [
      `${palette.wash} rg 48 520 180 100 re f`,
      `${palette.accent} RG 2 w 78 540 120 60 re S`,
      `${palette.burgundy} rg 138 600 m 148 594 l 148 606 l f`,
    ].join('\n')
    const figBlock = n.p('pond-map', mapDraw, [48, 520, 228, 620], {
      text: 'Clockwise one-way loop schematic around the central pond',
      candidate: true,
    })
    n.add(n.tag('map-fig', 'Figure', figBlock, { alt: 'Schematic showing a clockwise one-way walking loop around the rectangular pond.' }))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const fig = doc.findStructElems(e => e['/S'] === '/Figure')[0]
    list.push({
      id: 'control-13-007-genuine-spatial-diagram',
      pairId: null,
      condition: '13-007',
      expected: 'pass',
      control: true,
      mechanism: 'Genuine spatial loop schematic diagram tagged as Figure with descriptive /Alt text',
      where: { object: fig.id, path: fig.path },
      why: 'A spatial walking-loop schematic legitimately requires a Figure representation paired with /Alt text.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 13-007: text-only document with no Figure elements
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Bramwell Recreation Board',
      title: 'Tennis Court Keys',
    })
    n.add(n.para('p1', ['Court keys may be collected from the pavilion desk against a refundable deposit.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '13-007-inapplicable-no-figures',
      pairId: null,
      condition: '13-007',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Pure text document with no Figure graphics',
      where: { object: doc.structTreeRootId(), path: 'StructTreeRoot' },
      why: 'No Figure graphics exist in the document, so 13-007 does not apply.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // =========================================================================
  // 22-001: Article threads do not reflect logical reading order (UA1:7.12-1, Human)
  // =========================================================================

  // Pair 1: Single-page two-column notice; article thread beads visit Step 1 -> Step 2 (good) vs Step 2 -> Step 1 (bad)
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Wiesenthal',
        title: 'Anmeldung Sperrgut',
      })
      n.add(n.para('intro', ['Befolgen Sie die beiden nummerierten Schritte in der angegebenen Reihenfolge.'], 48, 660))
      n.tag('col1', 'Sect', [
        n.head('c1-h', '1. Termin buchen', 48, 600),
        n.para('c1-p', ['Melden Sie den Abholwunsch', 'bis Dienstag telefonisch an.'], 48, 570),
      ])
      n.tag('col2', 'Sect', [
        n.head('c2-h', '2. Gut bereitstellen', 310, 600),
        n.para('c2-p', ['Stellen Sie das Sperrgut am', 'Abholtag bis 07:00 bereit.'], 310, 570),
      ])
      n.add('col1', 'col2')
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      const leftRect = [44, 535, 270, 620]
      const rightRect = [306, 535, 540, 620]
      const beads = fail
        ? [
            { pageId: p1, rect: rightRect },
            { pageId: p1, rect: leftRect },
          ]
        : [
            { pageId: p1, rect: leftRect },
            { pageId: p1, rect: rightRect },
          ]
      const { threadId } = addThread(doc, 'Ablauf Sperrgut', beads)
      doc.catalog()['/Threads'] = [makeRef(threadId)]
      return { bytes: doc.serialize(), where: { object: threadId, path: 'Catalog/Threads[0]/F' } }
    }
    const pairId = '22-001-two-column-bead-swap'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '22-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Two-column single-page article thread starting at column 2 (Step 2) before column 1 (Step 1)',
        where: res.where,
        why: fail
          ? 'The article thread visits Step 2 in the right column before Step 1 in the left column, contradicting logical reading order.'
          : 'The article thread visits Step 1 in the left column followed by Step 2 in the right column.',
        readerImpact: fail
          ? 'Readers following the article thread encounter step 2 before learning how to book the pickup.'
          : 'Readers following the article thread progress through step 1 then step 2 in logical order.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Multi-page article thread jumping Page 1 Sec 1 -> Page 2 Sec 3 -> Page 1 Sec 2 (bad) vs 1 -> 2 -> 3 (good)
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'en-GB',
        place: 'Stourbridge Civic Office',
        title: 'Market Stall Allocation',
      })
      n1.add(n1.head('s1-h', '1. Eligibility', 48, 650))
      n1.add(n1.para('s1-p', ['Local growers and craft makers may apply for Saturday stalls.'], 48, 620))
      n1.add(n1.head('s2-h', '2. Pitch Fees', 48, 550))
      n1.add(n1.para('s2-p', ['Standard pitch fees are settled at the market office by Friday noon.'], 48, 520))
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)
      const p1 = doc.pageIds()[0]

      const buf2 = makeBasePage2({
        lang: 'en-GB',
        place: 'Stourbridge Civic Office',
        title: '3. Setup and Teardown',
        bodyLines: ['Vehicles must clear the square by 08:00 and may return after 16:30.'],
      })
      const { page2Id: p2 } = appendSecondPage(doc, buf2)

      const b1 = { pageId: p1, rect: [44, 600, 540, 670] }
      const b2 = { pageId: p1, rect: [44, 500, 540, 570] }
      const b3 = { pageId: p2, rect: [44, 635, 540, 755] }
      const beads = fail ? [b1, b3, b2] : [b1, b2, b3]
      const { threadId } = addThread(doc, 'Market Allocation Guide', beads)
      doc.catalog()['/Threads'] = [makeRef(threadId)]
      return { bytes: doc.serialize(), where: { object: threadId, path: 'Catalog/Threads[0]/F/N' } }
    }
    const pairId = '22-001-multipage-thread-jump'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '22-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Two-page article thread jumping from Page 1 Section 1 to Page 2 Section 3 before returning to Page 1 Section 2',
        where: res.where,
        why: fail
          ? 'The article thread skips Section 2 on page 1, jumps to Section 3 on page 2, then returns to Section 2.'
          : 'The article thread follows Section 1, Section 2 on page 1, and then Section 3 on page 2.',
        readerImpact: fail
          ? 'Readers stepping through article beads bounce between pages out of numbered order.'
          : 'Readers progress smoothly from section 1 through section 3 across pages.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 22-001: Two separate valid article threads on one page (main body + sidebar)
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Stourbridge Civic Office',
      title: 'Town Hall Open Day',
    })
    n.tag('main', 'Sect', [
      n.head('m-h', 'Guided Tours', 48, 650),
      n.para('m-p', ['Tours depart every half hour from the main foyer.', 'No advance ticket is needed.'], 48, 620),
    ])
    n.tag('side', 'Sect', [
      n.head('s-h', 'Accessibility Desk', 340, 650),
      n.para('s-p', ['Step-free lift access is', 'available at the west door.'], 340, 620),
    ])
    n.add('main', 'side')
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const p1 = doc.pageIds()[0]
    const { threadId: t1 } = addThread(doc, 'Guided Tours', [{ pageId: p1, rect: [44, 585, 310, 670] }])
    const { threadId: t2 } = addThread(doc, 'Accessibility Desk', [{ pageId: p1, rect: [336, 585, 545, 670] }])
    doc.catalog()['/Threads'] = [makeRef(t1), makeRef(t2)]
    list.push({
      id: 'control-22-001-two-independent-valid-threads',
      pairId: null,
      condition: '22-001',
      expected: 'pass',
      control: true,
      mechanism: 'Two separate article threads (main notice and sidebar) each in exact logical reading order',
      where: { object: t1, path: 'Catalog/Threads' },
      why: 'Multiple independent article threads are valid when each thread reflects its own logical reading order.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 22-001: document without /Threads
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Gemeinde Wiesenthal',
      title: 'Feiertagsregelung',
    })
    n.add(n.para('p1', ['Am Auffahrtstag bleiben alle Gemeindeschalter geschlossen.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '22-001-inapplicable-no-threads',
      pairId: null,
      condition: '22-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no /Threads entry in Catalog',
      where: { object: doc.catalogId(), path: 'Catalog' },
      why: 'No article threads exist in the document, so 22-001 does not apply.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  return list
}
