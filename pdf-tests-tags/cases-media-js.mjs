import { composePDF, paintRect, paintRule, pdfAsciiString, pdfString, ref } from './writer.mjs'

function noticeHeader(ctx, place, title) {
  return [
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRect(48, 786, 27, 4, 'accent'),
    'Q',
    'EMC',
    '/Span << /MCID 0 >> BDC',
    'q',
    ctx.paintText(place, 84, 783, { font: 'B', size: 11, color: 'accent' }),
    'Q',
    'EMC',
    '/Span << /MCID 1 >> BDC',
    'q',
    ctx.paintText(title, 48, 732, { font: 'B', size: 22 }),
    'Q',
    'EMC',
    '/Artifact << /Type /Layout >> BDC',
    'q',
    paintRule(48, 709, 547),
    'Q',
    'EMC',
  ].join('\n')
}

// Valid minimal 8kHz 8-bit unsigned mono PCM WAV file (0.25s 440Hz tone)
function makeWavBytes() {
  const sampleRate = 8000
  const numSamples = 2000
  const data = Buffer.alloc(numSamples)
  for (let i = 0; i < numSamples; i++) {
    data[i] = Math.round(128 + 60 * Math.sin((2 * Math.PI * 440 * i) / sampleRate))
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + numSamples, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate, 28)
  header.writeUInt16LE(1, 32)
  header.writeUInt16LE(8, 34)
  header.write('data', 36)
  header.writeUInt32LE(numSamples, 40)
  return Buffer.concat([header, data])
}

// Raw 8-bit unsigned PCM samples for a PDF /Sound stream
function makePcmBytes() {
  const n = 1600
  const buf = Buffer.alloc(n)
  for (let i = 0; i < n; i++) {
    buf[i] = Math.round(128 + 50 * Math.sin((2 * Math.PI * 520 * i) / 8000))
  }
  return buf
}

// Valid minimal GIF89a 2-frame animation (2x2 pixels).
// mode='bw5hz': alternates pure white (#FFFFFF) and pure black (#000000) every 10cs (100ms = 5Hz full cycle, looping).
// mode='red4hz': alternates saturated red (#FF0000) and pure white (#FFFFFF) every 12cs (120ms = ~4.17Hz red flash, looping).
// mode='calm': two identical calm teal (#075059) frames, 100cs delay (0Hz luminance change).
function makeGifBytes(mode) {
  const header = Buffer.from('474946383961', 'hex')
  const lsd = Buffer.from([0x02, 0x00, 0x02, 0x00, 0x80, 0x00, 0x00])
  const gct =
    mode === 'bw5hz'
      ? Buffer.from([0xff, 0xff, 0xff, 0x00, 0x00, 0x00])
      : mode === 'red4hz'
        ? Buffer.from([0xff, 0x00, 0x00, 0xff, 0xff, 0xff])
        : Buffer.from([0x07, 0x50, 0x59, 0x07, 0x50, 0x59])
  const netscape = Buffer.from([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
  ])
  const delayCs = mode === 'bw5hz' ? 10 : mode === 'red4hz' ? 12 : 100
  const frame = colorIdx => {
    const gce = Buffer.from([0x21, 0xf9, 0x04, 0x04, delayCs & 0xff, (delayCs >> 8) & 0xff, 0x00, 0x00])
    const imgDesc = Buffer.from([0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x02, 0x00, 0x00])
    const codes = [4, colorIdx, colorIdx, colorIdx, colorIdx, 5]
    let bitBuf = 0,
      bitLen = 0
    const out = []
    for (const code of codes) {
      bitBuf |= code << bitLen
      bitLen += 3
      while (bitLen >= 8) {
        out.push(bitBuf & 0xff)
        bitBuf >>= 8
        bitLen -= 8
      }
    }
    if (bitLen > 0) out.push(bitBuf & 0xff)
    const lzw = Buffer.from([0x02, out.length, ...out, 0x00])
    return Buffer.concat([gce, imgDesc, lzw])
  }
  return Buffer.concat([header, lsd, gct, netscape, frame(0), frame(1), Buffer.from([0x3b])])
}

// Screen annotation + Rendition + MediaClip (with /Alt [(lang) (text)] and /OP 0 /AN)
function addScreenAnnot(ctx, pageIdx, structParentKey, { rect, contents, altLang, altText, mime, filename, mediaBytes, structElemId }) {
  const annotObj = ctx.pdf.reserve()
  const efStream = ctx.pdf.addStream(`/Type /EmbeddedFile /Subtype /${mime.replace('/', '#2F')}`, mediaBytes)
  const fileSpec = ctx.pdf.add(
    `<< /Type /Filespec /F ${pdfAsciiString(filename)} /UF ${pdfString(filename)} /EF << /F ${ref(efStream)} >> >>`,
  )
  // MediaClip /Alt MUST be an array of (language, text) string pairs.
  const mediaClip = ctx.pdf.add(
    `<< /Type /MediaClip /S /MCD /CT ${pdfAsciiString(mime)} /D ${ref(fileSpec)} /Alt [${pdfAsciiString(altLang)} ${pdfString(altText)}] >>`,
  )
  const rendition = ctx.pdf.add(`<< /Type /Rendition /S /MR /C ${ref(mediaClip)} >>`)
  // Rendition action with /OP MUST also include /AN pointing to the Screen annotation.
  const action = ctx.pdf.add(
    `<< /Type /Action /S /Rendition /OP 0 /AN ${ref(annotObj)} /R ${ref(rendition)} >>`,
  )
  const w = rect[2] - rect[0]
  const h = rect[3] - rect[1]
  const ap = ctx.pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 ${w} ${h}] /Resources << >>`,
    `q\n0.919 0.961 0.956 rg 0 0 ${w} ${h} re f\n0.027 0.314 0.349 RG 1 w 1 1 ${w - 2} ${h - 2} re S\nQ\n`,
  )
  ctx.pdf.put(
    annotObj,
    `<< /Type /Annot /Subtype /Screen /Rect [${rect.join(' ')}] /P ${ref(ctx.pageObjs[pageIdx])} /F 4 /StructParent ${structParentKey} /Contents ${pdfString(contents)} /T ${pdfString(contents)} /AP << /N ${ref(ap)} >> /A ${ref(action)} >>`,
  )
  return { obj: annotObj, structElemId, mediaClipObj: mediaClip, actionObj: action, efStreamObj: efStream }
}

// Sound annotation
function addSoundAnnot(ctx, pageIdx, structParentKey, { rect, contents, pcmBytes, structElemId, rate = 8000, encoding = 'Unsigned' }) {
  const soundObj = ctx.pdf.addStream(`/Type /Sound /R ${rate} /C 1 /B 8 /E /${encoding}`, pcmBytes)
  const w = rect[2] - rect[0]
  const h = rect[3] - rect[1]
  const ap = ctx.pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 ${w} ${h}] /Resources << >>`,
    `q\n0.919 0.961 0.956 rg 0 0 ${w} ${h} re f\n0.027 0.314 0.349 RG 1 w 1 1 ${w - 2} ${h - 2} re S\nQ\n`,
  )
  const annotObj = ctx.pdf.add(
    `<< /Type /Annot /Subtype /Sound /Rect [${rect.join(' ')}] /P ${ref(ctx.pageObjs[pageIdx])} /F 4 /StructParent ${structParentKey} /Contents ${pdfString(contents)} /Sound ${ref(soundObj)} /AP << /N ${ref(ap)} >> >>`,
  )
  return { obj: annotObj, structElemId, soundObj }
}

// Text Widget annotation (always sits directly inside its own Form StructElem)
function addTextWidget(ctx, pageIdx, structParentKey, { rect, fieldName, tu, aaDict = '', aDict = '', structElemId }) {
  const w = rect[2] - rect[0]
  const h = rect[3] - rect[1]
  const ap = ctx.pdf.addStream(
    `/Type /XObject /Subtype /Form /BBox [0 0 ${w} ${h}] /Resources << >>`,
    `q\n0.919 0.961 0.956 rg 0 0 ${w} ${h} re f\n0.027 0.314 0.349 RG 1 w 0.5 0.5 ${w - 1} ${h - 1} re S\nQ\n`,
  )
  const parts = [
    '/Type /Annot',
    '/Subtype /Widget',
    '/FT /Tx',
    `/T ${pdfString(fieldName)}`,
    `/TU ${pdfString(tu)}`,
    `/Rect [${rect.join(' ')}]`,
    `/P ${ref(ctx.pageObjs[pageIdx])}`,
    '/F 4',
    `/StructParent ${structParentKey}`,
    `/AP << /N ${ref(ap)} >>`,
    '/DA (/Helv 11 Tf 0 g)',
  ]
  if (aaDict) parts.push(`/AA ${aaDict}`)
  if (aDict) parts.push(`/A ${aDict}`)
  const annotObj = ctx.pdf.add(`<< ${parts.join(' ')} >>`)
  if (!ctx.custom.acroFields) ctx.custom.acroFields = []
  ctx.custom.acroFields.push(annotObj)
  return { obj: annotObj, structElemId }
}

function acroFormExtra(ctx) {
  if (!ctx.custom.acroFields?.length) return ''
  return `/AcroForm << /Fields [${ctx.custom.acroFields.map(ref).join(' ')}] >>`
}

export function casesMediaJs() {
  const list = []
  const wav = makeWavBytes()
  const pcm = makePcmBytes()
  const strobeGif = makeGifBytes('bw5hz')
  const redFlashGif = makeGifBytes('red4hz')
  const calmGif = makeGifBytes('calm')

  // =========================================================================
  // 03-002: One or more multimedia objects contain flickering content
  // =========================================================================

  // Pair 1: Screen annotation embedding a 5Hz black/white strobing GIF vs calm static GIF
  for (const fail of [false, true]) {
    const id = fail ? '03-002-strobe-gif-screen-fail' : '03-002-strobe-gif-screen-pass'
    let annotInfo = null
    const res = composePDF({
      title: 'Gemeinde Kronberg | Baustellenhinweis',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              annotInfo = addScreenAnnot(ctx, pi, key, {
                rect: [48, 560, 180, 620],
                contents: 'Baustellen-Hinweisgrafik',
                altLang: 'de-CH',
                altText: 'Hinweisgrafik zur einspurigen Baustelle an der Dorfstrasse',
                mime: 'image/gif',
                filename: 'hinweis.gif',
                mediaBytes: fail ? strobeGif : calmGif,
                structElemId: 'annotEl',
              })
              return annotInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Kronberg', 'Baustelle Dorfstrasse') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Die Dorfstrasse ist ab Montag für drei Tage einspurig befahrbar.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'annotEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          annotEl: {
            role: 'Annot',
            alt: 'Hinweisgrafik zur einspurigen Baustelle an der Dorfstrasse',
            kids: [{ objr: () => annotInfo.obj }],
          },
        },
      },
    })
    list.push({
      id,
      condition: '03-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '03-002-strobe-gif-screen',
      mechanism: 'screen-annotation-embedded-5hz-strobe-gif',
      where: {
        object: annotInfo.efStreamObj,
        path: 'Page[1]/Annots[0]/A/R/C/D/EF/F',
      },
      why: fail
        ? 'The Screen annotation embeds a looping GIF89a animation alternating pure white and pure black every 100 ms (5 full flashes per second).'
        : 'The Screen annotation embeds a calm GIF89a with identical teal frames and zero luminance alternation.',
      readerImpact: fail
        ? 'Viewers that play the embedded animation expose photosensitive readers to a 5 Hz full-contrast strobe.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: true,
      ambiguityReason:
        'Confirming actual rendered flicker requires decoding the embedded GIF stream or recording playback in a viewer that plays image/gif renditions.',
      repair: 'source-only',
      bytes: res.bytes,
    })
  }

  // Pair 2: Page 2 Screen annotation with 5Hz strobing GIF vs calm static GIF
  for (const fail of [false, true]) {
    const id = fail ? '03-002-page2-strobe-gif-fail' : '03-002-page2-strobe-gif-pass'
    let annotInfo = null
    const res = composePDF({
      title: 'Commune de Valserre | Alerte météo',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valserre', 'Bulletin de vigilance') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Consultez la carte animée sur la page suivante.', 48, 668) +
            '\nQ\nEMC\n',
        },
        {
          annots: [
            (ctx, pi, key) => {
              annotInfo = addScreenAnnot(ctx, pi, key, {
                rect: [48, 580, 200, 640],
                contents: 'Animation météo',
                altLang: 'fr-CH',
                altText: 'Indicateur visuel de vigilance sur le secteur est',
                mime: 'image/gif',
                filename: 'vigilance.gif',
                mediaBytes: fail ? redFlashGif : calmGif,
                structElemId: 'annotEl',
              })
              return annotInfo
            },
          ],
          buildContent: ctx =>
            '/Span << /MCID 0 >> BDC\nq\n' +
            ctx.paintText('Secteur est : niveau de vigilance modéré.', 48, 700) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'p2', 'annotEl'] },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: { role: 'P', page: 1, kids: [{ mcid: 0, page: 1 }] },
          annotEl: {
            role: 'Annot',
            page: 1,
            alt: 'Indicateur visuel de vigilance sur le secteur est',
            kids: [{ objr: () => annotInfo.obj, page: 1 }],
          },
        },
      },
    })
    list.push({
      id,
      condition: '03-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '03-002-page2-strobe-gif',
      mechanism: 'page-two-screen-annotation-4hz-saturated-red-flash-gif',
      where: {
        object: annotInfo.efStreamObj,
        path: 'Page[2]/Annots[0]/A/R/C/D/EF/F',
      },
      why: fail
        ? 'The Screen annotation on page 2 embeds a looping 4.17 Hz saturated red-and-white flashing GIF.'
        : 'The Screen annotation on page 2 embeds a static non-flashing GIF.',
      readerImpact: fail
        ? 'Playing the page 2 media clip produces rapid high-contrast flashing.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: true,
      ambiguityReason:
        'A static PDF reader must inspect the embedded GIF frame delays and palette to prove flicker; viewer playback support varies.',
      repair: 'source-only',
      bytes: res.bytes,
    })
  }

  // =========================================================================
  // 03-003: One or more JavaScript actions lead to flickering
  // =========================================================================

  // Pair 1: Document-level JavaScript calling app.setInterval(..., 100) to strobe widget fillColor
  for (const fail of [false, true]) {
    const id = fail ? '03-003-js-interval-strobe-fail' : '03-003-js-interval-strobe-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'var on=false; app.setInterval("var f=this.getField(\'banner\'); on=!on; f.fillColor=on?color.white:color.black;", 100);'
      : 'var f=this.getField("banner"); if (f) { f.fillColor = color.ltGray; }'
    const res = composePDF({
      title: 'Gemeinde Buchrain | Hinweisbanner',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 320, 628],
                fieldName: 'banner',
                tu: 'Statusmeldung der Gemeinde',
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Buchrain', 'Aktuelle Betriebsmeldung') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Der Werkhof ist heute regulär erreichbar.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => {
        jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
        return `${acroFormExtra(ctx)} /OpenAction ${ref(jsObj)}`
      },
    })
    list.push({
      id,
      condition: '03-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '03-003-js-interval-strobe',
      mechanism: 'open-action-js-setinterval-100ms-color-strobe',
      where: {
        object: jsObj,
        path: 'Catalog/OpenAction/JS',
      },
      why: fail
        ? 'The OpenAction JavaScript schedules a 100 ms app.setInterval loop that toggles the banner field between white and black (5 full flashes/s).'
        : 'The OpenAction JavaScript sets a single static fillColor on the banner field without any timer or flashing.',
      readerImpact: fail
        ? 'JavaScript-enabled PDF viewers flash the banner field at 5 Hz on document open.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Widget /AA /Fo (on-focus) JavaScript toggling display.visible / display.hidden at 120 ms
  for (const fail of [false, true]) {
    const id = fail ? '03-003-js-widget-blink-fail' : '03-003-js-widget-blink-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'var v=true; app.setInterval("var f=this.getField(\'hinweis\'); v=!v; f.display=v?display.visible:display.hidden;", 120);'
      : 'var f=this.getField("hinweis"); if (f) { f.value = "Bereit"; }'
    const res = composePDF({
      title: 'Commune de Clairmont | Formulaire rapide',
      lang: 'fr-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 320, 628],
                fieldName: 'hinweis',
                tu: 'Champ de statut',
                aaDict: `<< /Fo ${ref(jsObj)} >>`,
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Clairmont', 'Demande de carte de stationnement') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Saisissez votre numéro de secteur ci-dessous.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id,
      condition: '03-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '03-003-js-widget-blink',
      mechanism: 'widget-focus-js-setinterval-120ms-visibility-blink',
      where: {
        object: jsObj,
        path: 'Page[1]/Annots[0]/AA/Fo/JS',
      },
      why: fail
        ? 'The widget on-focus JavaScript starts a 120 ms app.setInterval loop toggling the field between visible and hidden (~4.2 flashes/s).'
        : 'The widget on-focus JavaScript sets a static text value once with no timer or blinking.',
      readerImpact: fail
        ? 'Focusing the field triggers rapid visibility blinking in JavaScript-capable viewers.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 03-003: app.setInterval at 60000ms (once per minute, 0.016Hz - not flickering!)
  {
    let wInfo = null
    let jsObj = null
    const jsCode = 'app.setInterval("var f=this.getField(\'clock\'); if(f){f.value=util.printd(\'HH:MM\',new Date());}", 60000);'
    const res = composePDF({
      title: 'Borough of Elmwood | Desk Status',
      lang: 'en-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 260, 628],
                fieldName: 'clock',
                tu: 'Current local time display',
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Elmwood', 'Counter service status') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('The counter clock refreshes once per minute.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => {
        jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
        return `${acroFormExtra(ctx)} /OpenAction ${ref(jsObj)}`
      },
    })
    list.push({
      id: '03-003-ctrl-js-one-minute-clock',
      condition: '03-003',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'js-setinterval-60000ms-slow-clock-refresh',
      where: {
        object: jsObj,
        path: 'Catalog/OpenAction/JS',
      },
      why: 'The JavaScript uses app.setInterval with a 60000 ms (1 minute) period to refresh a clock text value, which is far below any flicker rate.',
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
  // 05-001: Media annotation present, but audio content not available in another form
  // =========================================================================

  // Pair 1: Screen annotation with embedded WAV audio; fail omits transcript, pass includes verbatim transcript
  for (const fail of [false, true]) {
    const id = fail ? '05-001-screen-audio-no-transcript-fail' : '05-001-screen-audio-no-transcript-pass'
    let annotInfo = null
    const res = composePDF({
      title: 'Gemeinde Erlachau | Sprachdurchsage',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              annotInfo = addScreenAnnot(ctx, pi, key, {
                rect: [48, 590, 220, 624],
                contents: 'Audio-Durchsage zum Winterdienst',
                altLang: 'de-CH',
                altText: 'Audio-Durchsage zum Winterdienst',
                mime: 'audio/wav',
                filename: 'durchsage.wav',
                mediaBytes: wav,
                structElemId: 'annotEl',
              })
              return annotInfo
            },
          ],
          buildContent: ctx => {
            const head = noticeHeader(ctx, 'Gemeinde Erlachau', 'Durchsage des Werkhofs')
            const p1 =
              '/Span << /MCID 2 >> BDC\nq\n' +
              ctx.paintText('Spielen Sie die folgende Sprachdurchsage für die aktuellen Zeiten ab.', 48, 668) +
              '\nQ\nEMC'
            const transcript = fail
              ? ''
              : '\n/Span << /MCID 3 >> BDC\nq\n' +
                ctx.paintText(
                  'Transkript der Durchsage: Die Schneeräumung beginnt am Samstag um 5:30 Uhr an der Hauptstrasse.',
                  48,
                  552,
                ) +
                '\nQ\nEMC'
            return head + '\n' + p1 + transcript + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: fail ? ['mast', 'h1', 'p1', 'annotEl'] : ['mast', 'h1', 'p1', 'annotEl', 'p2'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          annotEl: {
            role: 'Annot',
            alt: 'Audio-Durchsage zum Winterdienst',
            kids: [{ objr: () => annotInfo.obj }],
          },
          ...(fail ? {} : { p2: { role: 'P', kids: [{ mcid: 3 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '05-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-001-screen-audio-no-transcript',
      mechanism: 'screen-audio-media-clip-without-transcript',
      where: {
        object: annotInfo.obj,
        path: 'Page[1]/Annots[0]',
      },
      why: fail
        ? 'The Screen annotation plays an audio/wav media clip with no transcript or text equivalent anywhere in the document.'
        : 'The Screen annotation playing the audio/wav media clip is accompanied by a tagged verbatim transcript paragraph.',
      readerImpact: fail
        ? 'Deaf or hard-of-hearing readers and users without audio output cannot access the spoken schedule announcement.'
        : 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Page 2 Screen annotation with audio/wav; fail omits transcript, pass includes French transcript
  for (const fail of [false, true]) {
    const id = fail ? '05-001-page2-screen-audio-fail' : '05-001-page2-screen-audio-pass'
    let annotInfo = null
    const res = composePDF({
      title: 'Commune de Valmont | Message vocal',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valmont', 'Information aux habitants') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Le message vocal du syndic figure sur la page 2.', 48, 668) +
            '\nQ\nEMC\n',
        },
        {
          annots: [
            (ctx, pi, key) => {
              annotInfo = addScreenAnnot(ctx, pi, key, {
                rect: [48, 620, 220, 654],
                contents: 'Message vocal du syndic',
                altLang: 'fr-CH',
                altText: 'Message vocal du syndic',
                mime: 'audio/wav',
                filename: 'message.wav',
                mediaBytes: wav,
                structElemId: 'annotEl',
              })
              return annotInfo
            },
          ],
          buildContent: ctx => {
            const p2 =
              '/Span << /MCID 0 >> BDC\nq\n' +
              ctx.paintText('Écoutez l’enregistrement ci-dessous.', 48, 700) +
              '\nQ\nEMC'
            const tr = fail
              ? ''
              : '\n/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Transcription : La séance publique est reportée au jeudi 19 juin à 19 heures.', 48, 580) +
                '\nQ\nEMC'
            return p2 + tr + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: {
            role: 'Document',
            kids: fail ? ['mast', 'h1', 'p1', 'p2', 'annotEl'] : ['mast', 'h1', 'p1', 'p2', 'annotEl', 'p3'],
          },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: { role: 'P', page: 1, kids: [{ mcid: 0, page: 1 }] },
          annotEl: {
            role: 'Annot',
            page: 1,
            alt: 'Message vocal du syndic',
            kids: [{ objr: () => annotInfo.obj, page: 1 }],
          },
          ...(fail ? {} : { p3: { role: 'P', page: 1, kids: [{ mcid: 1, page: 1 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '05-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-001-page2-screen-audio',
      mechanism: 'page-two-screen-audio-without-transcript',
      where: {
        object: annotInfo.obj,
        path: 'Page[2]/Annots[0]',
      },
      why: fail
        ? 'Page 2 contains a Screen annotation with an audio/wav clip and provides no text transcription.'
        : 'Page 2 pairs the Screen audio annotation with a complete tagged transcription of the message.',
      readerImpact: fail
        ? 'Users who cannot play or hear audio miss the rescheduled public meeting date.'
        : 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 05-001: Screen annotation containing SILENT image/gif (no audio content at all)
  {
    let annotInfo = null
    const res = composePDF({
      title: 'Borough of Northvale | Route Diagram',
      lang: 'en-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              annotInfo = addScreenAnnot(ctx, pi, key, {
                rect: [48, 580, 200, 630],
                contents: 'Silent shuttle route diagram',
                altLang: 'en-CH',
                altText: 'Static diagram showing the shuttle stop at Station Square',
                mime: 'image/gif',
                filename: 'route.gif',
                mediaBytes: calmGif,
                structElemId: 'annotEl',
              })
              return annotInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Northvale', 'Shuttle bus boarding point') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('The shuttle departs from bay 2 at Station Square every 20 minutes.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'annotEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          annotEl: {
            role: 'Annot',
            alt: 'Static diagram showing the shuttle stop at Station Square',
            kids: [{ objr: () => annotInfo.obj }],
          },
        },
      },
    })
    list.push({
      id: '05-001-ctrl-screen-silent-image-only',
      condition: '05-001',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'screen-annotation-with-silent-image-no-audio',
      where: {
        object: annotInfo.mediaClipObj,
        path: 'Page[1]/Annots[0]/A/R/C/CT',
      },
      why: 'The Screen annotation’s MediaClip has MIME type image/gif with no audio track, so no audio transcript is required.',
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
  // 05-002: Audio annotation present, but content not available in another form
  // =========================================================================

  // Pair 1: Sound annotation on page 1; fail has no transcript, pass includes verbatim transcript
  for (const fail of [false, true]) {
    const id = fail ? '05-002-sound-annot-no-transcript-fail' : '05-002-sound-annot-no-transcript-pass'
    let sInfo = null
    const res = composePDF({
      title: 'Gemeinde Rotbach | Tonnotiz',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              sInfo = addSoundAnnot(ctx, pi, key, {
                rect: [48, 600, 96, 636],
                contents: 'Tonnotiz zur Öffnungszeit',
                pcmBytes: pcm,
                structElemId: 'annotEl',
              })
              return sInfo
            },
          ],
          buildContent: ctx => {
            const head = noticeHeader(ctx, 'Gemeinde Rotbach', 'Mitteilung der Verwaltung')
            const p1 =
              '/Span << /MCID 2 >> BDC\nq\n' +
              ctx.paintText('Hören Sie die beigefügte Tonnotiz zur geänderten Schalterzeit.', 48, 668) +
              '\nQ\nEMC'
            const tr = fail
              ? ''
              : '\n/Span << /MCID 3 >> BDC\nq\n' +
                ctx.paintText('Transkript: Am Freitag bleibt der Schalter ab 14 Uhr geschlossen.', 48, 560) +
                '\nQ\nEMC'
            return head + '\n' + p1 + tr + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: fail ? ['mast', 'h1', 'p1', 'annotEl'] : ['mast', 'h1', 'p1', 'annotEl', 'p2'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          annotEl: {
            role: 'Annot',
            alt: 'Tonnotiz zur Öffnungszeit',
            kids: [{ objr: () => sInfo.obj }],
          },
          ...(fail ? {} : { p2: { role: 'P', kids: [{ mcid: 3 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '05-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-002-sound-annot-no-transcript',
      mechanism: 'sound-annotation-without-text-transcript',
      where: {
        object: sInfo.obj,
        path: 'Page[1]/Annots[0]',
      },
      why: fail
        ? 'A Sound annotation carries spoken counter-hours information with no transcript or text equivalent in the document.'
        : 'The Sound annotation is accompanied by a tagged transcript giving the exact Friday closing time.',
      readerImpact: fail
        ? 'Readers who cannot listen to the Sound annotation miss the early Friday closing time.'
        : 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Page 2 Sound annotation without vs with French transcript
  for (const fail of [false, true]) {
    const id = fail ? '05-002-page2-sound-annot-fail' : '05-002-page2-sound-annot-pass'
    let sInfo = null
    const res = composePDF({
      title: 'Commune de Valvert | Note sonore',
      lang: 'fr-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valvert', 'Permanence téléphonique') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Voir la note sonore en page 2.', 48, 668) +
            '\nQ\nEMC\n',
        },
        {
          annots: [
            (ctx, pi, key) => {
              sInfo = addSoundAnnot(ctx, pi, key, {
                rect: [48, 620, 96, 656],
                contents: 'Note sonore permanence',
                pcmBytes: pcm,
                rate: 11025,
                encoding: 'Signed',
                structElemId: 'annotEl',
              })
              return sInfo
            },
          ],
          buildContent: ctx => {
            const p2 =
              '/Span << /MCID 0 >> BDC\nq\n' +
              ctx.paintText('Note sonore relative au numéro d’urgence eau.', 48, 700) +
              '\nQ\nEMC'
            const tr = fail
              ? ''
              : '\n/Span << /MCID 1 >> BDC\nq\n' +
                ctx.paintText('Transcription : En cas de fuite, composez le 00 41 00 000 00 00.', 48, 580) +
                '\nQ\nEMC'
            return p2 + tr + '\n'
          },
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: {
            role: 'Document',
            kids: fail ? ['mast', 'h1', 'p1', 'p2', 'annotEl'] : ['mast', 'h1', 'p1', 'p2', 'annotEl', 'p3'],
          },
          mast: { role: 'P', page: 0, kids: [{ mcid: 0, page: 0 }] },
          h1: { role: 'H1', page: 0, kids: [{ mcid: 1, page: 0 }] },
          p1: { role: 'P', page: 0, kids: [{ mcid: 2, page: 0 }] },
          p2: { role: 'P', page: 1, kids: [{ mcid: 0, page: 1 }] },
          annotEl: {
            role: 'Annot',
            page: 1,
            alt: 'Note sonore permanence',
            kids: [{ objr: () => sInfo.obj, page: 1 }],
          },
          ...(fail ? {} : { p3: { role: 'P', page: 1, kids: [{ mcid: 1, page: 1 }] } }),
        },
      },
    })
    list.push({
      id,
      condition: '05-002',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-002-page2-sound-annot',
      mechanism: 'page-two-sound-annotation-without-transcript',
      where: {
        object: sInfo.obj,
        path: 'Page[2]/Annots[0]',
      },
      why: fail
        ? 'Page 2 contains a Sound annotation for the emergency water hotline with no text transcription.'
        : 'Page 2 pairs the Sound annotation with a tagged transcription of the emergency number.',
      readerImpact: fail
        ? 'Users who cannot play the Sound annotation have no access to the emergency contact number.'
        : 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 05-002: Document with no Sound annotations
  {
    const res = composePDF({
      title: 'Gemeinde Moosfeld | Textmitteilung',
      lang: 'de-CH',
      pages: [
        {
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Moosfeld', 'Öffnungszeiten Werkhof') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Der Werkhof ist mittwochs von 14 bis 17 Uhr geöffnet.', 48, 668) +
            '\nQ\nEMC\n',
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
      id: '05-002-inapplicable-no-sound-annot',
      condition: '05-002',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'document-contains-no-sound-annotations',
      where: {
        object: res.ctx.pageObjs[0],
        path: 'Page[1]',
      },
      why: 'The document contains no Sound annotations at all.',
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
  // 05-003: JavaScript uses beep function but does not provide another means of notification
  // =========================================================================

  // Pair 1: Widget /AA /V (validate) script calls app.beep(0) alone vs app.beep(0) + app.alert(...)
  for (const fail of [false, true]) {
    const id = fail ? '05-003-js-validate-beep-only-fail' : '05-003-js-validate-beep-only-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'if (!/^\\d{4}$/.test(event.value)) { app.beep(0); event.rc = false; }'
      : 'if (!/^\\d{4}$/.test(event.value)) { app.beep(0); app.alert("Bitte vierstellige Postleitzahl eingeben."); event.rc = false; }'
    const res = composePDF({
      title: 'Gemeinde Talbach | Adressformular',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 200, 628],
                fieldName: 'plz',
                tu: 'Vierstellige Postleitzahl',
                aaDict: `<< /V ${ref(jsObj)} >>`,
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Talbach', 'Adressänderung melden') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Geben Sie Ihre vierstellige Postleitzahl ein.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id,
      condition: '05-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-003-js-validate-beep-only',
      mechanism: 'widget-validate-js-calls-app-beep-without-visual-alert',
      where: {
        object: jsObj,
        path: 'Page[1]/Annots[0]/AA/V/JS',
      },
      why: fail
        ? 'The field validation script calls app.beep(0) on invalid input without displaying any visual or text notification.'
        : 'The field validation script pairs app.beep(0) with an app.alert text message explaining the error.',
      readerImpact: fail
        ? 'Users who cannot hear system beeps receive no explanation of why their postal code was rejected.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Document /OpenAction JavaScript calls app.beep(0) alone vs app.beep(0) + status field text
  for (const fail of [false, true]) {
    const id = fail ? '05-003-js-openaction-beep-only-fail' : '05-003-js-openaction-beep-only-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'app.beep(0);'
      : 'app.beep(0); var f=this.getField("status"); if (f) { f.value = "Formular geladen - bitte Frist beachten."; }'
    const res = composePDF({
      title: 'Commune de Montclair | Formulaire en ligne',
      lang: 'fr-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 360, 628],
                fieldName: 'status',
                tu: 'Message d’état du formulaire',
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Montclair', 'Inscription au cours d’eau') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Vérifiez l’état du formulaire avant l’envoi.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => {
        jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
        return `${acroFormExtra(ctx)} /OpenAction ${ref(jsObj)}`
      },
    })
    list.push({
      id,
      condition: '05-003',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '05-003-js-openaction-beep-only',
      mechanism: 'openaction-js-calls-app-beep-without-other-notification',
      where: {
        object: jsObj,
        path: 'Catalog/OpenAction/JS',
      },
      why: fail
        ? 'The OpenAction JavaScript invokes app.beep(0) with no visual or textual notification.'
        : 'The OpenAction JavaScript pairs app.beep(0) with a visible text update in the status form field.',
      readerImpact: fail
        ? 'A sound-only notification on document open is completely missed by deaf users or muted devices.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 05-003: Comment mentions app.beep(0) but code never invokes it
  {
    let wInfo = null
    let jsObj = null
    const jsCode = '// Policy: avoid app.beep(0) without text.\nvar f=this.getField("ref"); if(f && !f.value){f.value="OK";}'
    const res = composePDF({
      title: 'Borough of Ashfield | Permit Reference',
      lang: 'en-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 260, 628],
                fieldName: 'ref',
                tu: 'Permit reference number',
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Ashfield', 'Garden waste permit check') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Enter your permit reference below.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => {
        jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
        return `${acroFormExtra(ctx)} /OpenAction ${ref(jsObj)}`
      },
    })
    list.push({
      id: '05-003-ctrl-js-comment-only-beep',
      condition: '05-003',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'js-comment-mentions-app-beep-without-calling-it',
      where: {
        object: jsObj,
        path: 'Catalog/OpenAction/JS',
      },
      why: 'The text "app.beep(0)" appears only inside a JavaScript line comment and is never executed.',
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
  // 29-001: A script requires specific timing for individual keystrokes
  // =========================================================================

  // Pair 1: Widget /AA /K (Keystroke) rejects input if inter-keystroke gap > 300ms
  for (const fail of [false, true]) {
    const id = fail ? '29-001-interkey-timeout-fail' : '29-001-interkey-timeout-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'var now=Date.now(); if (this.lastKey && (now - this.lastKey) > 300) { event.rc = false; } this.lastKey = now;'
      : 'if (!/^\\d*$/.test(event.change)) { event.rc = false; }'
    const res = composePDF({
      title: 'Gemeinde Burgfeld | Zugangscode',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 220, 628],
                fieldName: 'code',
                tu: 'Zugangscode für die Buchung',
                aaDict: `<< /K ${ref(jsObj)} >>`,
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Burgfeld', 'Buchung der Turnhalle') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Tragen Sie Ihren numerischen Buchungscode ein.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id,
      condition: '29-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '29-001-interkey-timeout',
      mechanism: 'keystroke-script-enforces-300ms-interkey-interval',
      where: {
        object: jsObj,
        path: 'Page[1]/Annots[0]/AA/K/JS',
      },
      why: fail
        ? 'The Keystroke (/K) script measures elapsed time with Date.now() and rejects any keystroke arriving more than 300 ms after the previous one.'
        : 'The Keystroke (/K) script validates only that typed characters are digits, with no timing requirement.',
      readerImpact: fail
        ? 'Users with motor impairments, switch input, or assistive typing tools cannot enter the booking code within 300 ms per key.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Pair 2: Widget /AA /K starts a 2000ms app.setTimeOut that clears the field mid-typing
  for (const fail of [false, true]) {
    const id = fail ? '29-001-keystroke-lockout-timer-fail' : '29-001-keystroke-lockout-timer-pass'
    let wInfo = null
    let jsObj = null
    const jsCode = fail
      ? 'if (!this.kTimer) { this.kTimer = app.setTimeOut("this.getField(\'pin\').value=\'\'; this.kTimer=null;", 2000); }'
      : 'if (event.change.length > 8) { event.rc = false; }'
    const res = composePDF({
      title: 'Commune de Valdor | Code d’accès',
      lang: 'fr-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 220, 628],
                fieldName: 'pin',
                tu: 'Code d’accès personnel',
                aaDict: `<< /K ${ref(jsObj)} >>`,
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Commune de Valdor', 'Accès au local à vélos') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Entrez votre code personnel ci-dessous.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id,
      condition: '29-001',
      expected: fail ? 'fail' : 'pass',
      control: false,
      pairId: '29-001-keystroke-lockout-timer',
      mechanism: 'keystroke-script-clears-field-via-2000ms-settimeout',
      where: {
        object: jsObj,
        path: 'Page[1]/Annots[0]/AA/K/JS',
      },
      why: fail
        ? 'The Keystroke (/K) script arms a 2000 ms app.setTimeOut on the first keystroke that clears the field unless typing finishes within two seconds.'
        : 'The Keystroke (/K) script checks only maximum chunk length and imposes no time limit on typing.',
      readerImpact: fail
        ? 'Slow typists or assistive-device users lose their typed code every two seconds before completing entry.'
        : 'none directly',
      samePixels: true,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Hard control for 29-001: Keystroke script references Date() for current year formatting, NOT keystroke timing
  {
    let wInfo = null
    let jsObj = null
    const jsCode = 'var y = new Date().getFullYear(); if (event.change && !/^[0-9-]$/.test(event.change)) { event.rc = false; }'
    const res = composePDF({
      title: 'Borough of Briarwood | Year Field',
      lang: 'en-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              jsObj = ctx.pdf.add(`<< /Type /Action /S /JavaScript /JS ${pdfAsciiString(jsCode)} >>`)
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 220, 628],
                fieldName: 'yr',
                tu: 'Application year',
                aaDict: `<< /K ${ref(jsObj)} >>`,
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Borough of Briarwood', 'Allotment renewal form') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Enter the renewal year using digits only.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id: '29-001-ctrl-keystroke-uses-date-without-timing',
      condition: '29-001',
      expected: 'pass',
      control: true,
      pairId: null,
      mechanism: 'keystroke-script-uses-date-object-without-timing-constraint',
      where: {
        object: jsObj,
        path: 'Page[1]/Annots[0]/AA/K/JS',
      },
      why: 'The Keystroke script instantiates Date to read the calendar year and filters characters, without measuring or restricting keystroke speed.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: 'content',
      bytes: res.bytes,
    })
  }

  // Inapplicable boundary for 29-001: Form field with zero scripts anywhere in the document
  {
    let wInfo = null
    const res = composePDF({
      title: 'Gemeinde Seehof | Statisches Feld',
      lang: 'de-CH',
      pages: [
        {
          annots: [
            (ctx, pi, key) => {
              wInfo = addTextWidget(ctx, pi, key, {
                rect: [48, 600, 260, 628],
                fieldName: 'name',
                tu: 'Familienname',
                structElemId: 'formEl',
              })
              return wInfo
            },
          ],
          buildContent: ctx =>
            noticeHeader(ctx, 'Gemeinde Seehof', 'Anmeldung Newsletter') +
            '\n' +
            '/Span << /MCID 2 >> BDC\nq\n' +
            ctx.paintText('Tragen Sie Ihren Familiennamen ein.', 48, 668) +
            '\nQ\nEMC\n',
        },
      ],
      structTree: {
        rootKids: ['doc'],
        nodes: {
          doc: { role: 'Document', kids: ['mast', 'h1', 'p1', 'formEl'] },
          mast: { role: 'P', kids: [{ mcid: 0 }] },
          h1: { role: 'H1', kids: [{ mcid: 1 }] },
          p1: { role: 'P', kids: [{ mcid: 2 }] },
          formEl: { role: 'Form', kids: [{ objr: () => wInfo.obj }] },
        },
      },
      extraCatalog: ctx => acroFormExtra(ctx),
    })
    list.push({
      id: '29-001-inapplicable-no-scripts',
      condition: '29-001',
      expected: 'inapplicable',
      control: false,
      pairId: null,
      mechanism: 'form-document-contains-no-javascript',
      where: {
        object: wInfo.obj,
        path: 'Page[1]/Annots[0]',
      },
      why: 'The document contains a plain form widget and no JavaScript actions anywhere.',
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
