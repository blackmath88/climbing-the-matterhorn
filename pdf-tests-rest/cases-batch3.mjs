// Batch 3: Matterhorn Protocol 1.1 conditions 25-001, 26-001, 26-002, 30-001, 30-002.
import { deflateSync } from 'node:zlib'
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
import { encryptPdfDoc } from './pdf-crypto.mjs'

function makeBasePage2({ lang, place, title, bodyLines }) {
  const n = makeNotice({ lang, place, title })
  if (bodyLines) n.add(n.para('p2-body', bodyLines, 48, 660))
  return n.renderBase().bytes
}

function addGraphicFormXObject(doc, drawCmd, bbox = [0, 0, 80, 24], extraDict = {}) {
  const stream = Buffer.from(`q\n${drawCmd}\nQ\n`, 'latin1')
  return doc.add(
    {
      '/Type': '/XObject',
      '/Subtype': '/Form',
      '/BBox': bbox,
      '/Resources': {},
      ...extraDict,
    },
    stream
  )
}

function addTaggedFormXObject(doc, pageId, drawCmd, bbox = [0, 0, 80, 24], altText = 'Coloured status emblem') {
  const root = doc.structTreeRoot()
  const pt = doc.get(root['/ParentTree']).value
  const spKey = root['/ParentTreeNextKey']
  root['/ParentTreeNextKey'] = spKey + 1

  const formStream = Buffer.from(`/Span << /MCID 0 >> BDC\nq\n${drawCmd}\nQ\nEMC\n`, 'latin1')
  const formId = doc.add(
    {
      '/Type': '/XObject',
      '/Subtype': '/Form',
      '/BBox': bbox,
      '/Resources': {},
      '/StructParents': spKey,
    },
    formStream
  )

  const docElemId = refId(root['/K'][0])
  const figId = doc.add({
    '/Type': '/StructElem',
    '/S': '/Figure',
    '/P': makeRef(docElemId),
    '/Pg': makeRef(pageId),
    '/Alt': pdfUtf16Hex(altText),
    '/K': [{ '/Type': '/MCR', '/Pg': makeRef(pageId), '/Stm': makeRef(formId), '/MCID': 0 }],
  })
  doc.get(docElemId).value['/K'].push(makeRef(figId))
  pt['/Nums'].push(spKey, [makeRef(figId)])
  return { formId, figId }
}

function appendPageStream(doc, pageId, cmd, xobjects = {}) {
  const page = doc.get(pageId).value
  if (Object.keys(xobjects).length) {
    page['/Resources']['/XObject'] = { ...(page['/Resources']['/XObject'] || {}), ...xobjects }
  }
  const contentsObj = doc.get(page['/Contents'])
  contentsObj.stream = Buffer.concat([contentsObj.stream, Buffer.from(cmd + '\n', 'latin1')])
}

export function batch3Cases() {
  const list = []

  // =========================================================================
  // 25-001: File contains the dynamicRender element with value "required" (UA1:7.15-1)
  // =========================================================================

  // Pair 1: Single-stream /AcroForm/XFA with <dynamicRender>required</dynamicRender> vs forbidden
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Moorgate Registry',
        title: 'Permit Renewal Form',
      })
      n.add(n.para('p1', ['Submit completed renewal requests to the central counter before 15 May.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const mode = fail ? 'required' : 'forbidden'
      const xfaXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/">',
        '<config xmlns="http://www.xfa.org/schema/xci/3.0/">',
        `<acrobat><acrobat7><dynamicRender>${mode}</dynamicRender></acrobat7></acrobat>`,
        '</config>',
        '<template xmlns="http://www.xfa.org/schema/xfa-template/3.0/"><subform name="form1"/></template>',
        '</xdp:xdp>',
      ].join('\n')
      const xfaId = doc.add({}, Buffer.from(xfaXml, 'utf8'))
      const acroId = doc.add({ '/Fields': [], '/XFA': makeRef(xfaId) })
      doc.catalog()['/AcroForm'] = makeRef(acroId)
      return { bytes: doc.serialize(), where: { object: xfaId, path: 'Catalog/AcroForm/XFA' } }
    }
    const pairId = '25-001-xfa-single-stream'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '25-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Single XML stream in /AcroForm/XFA with dynamicRender set to required vs forbidden',
        where: res.where,
        why: fail
          ? 'The XFA config packet sets dynamicRender to required, making it a forbidden dynamic XFA form.'
          : 'The XFA config packet sets dynamicRender to forbidden (static XFA).',
        readerImpact: fail
          ? 'Dynamic XFA forms regenerate layout at runtime and cannot be read reliably by standard PDF/UA assistive technology.'
          : 'Static PDF content remains accessible to standard PDF/UA readers.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'source-only' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Multi-packet /AcroForm/XFA array with FlateDecode-compressed config packet
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Dornbach',
        title: 'Antrag Hundesteuer',
      })
      n.add(n.para('p1', ['Die jährliche Meldung erfolgt schriftlich beim Steueramt.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const mode = fail ? 'required' : 'forbidden'
      const preamble = doc.add({}, Buffer.from('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/">', 'utf8'))
      const configXml = `<config xmlns="http://www.xfa.org/schema/xci/3.0/"><acrobat><acrobat7><dynamicRender>${mode}</dynamicRender></acrobat7></acrobat></config>`
      const configId = doc.add({ '/Filter': '/FlateDecode' }, deflateSync(Buffer.from(configXml, 'utf8')))
      const postamble = doc.add({}, Buffer.from('</xdp:xdp>', 'utf8'))
      const acroId = doc.add({
        '/Fields': [],
        '/XFA': [
          pdfLiteral('preamble'),
          makeRef(preamble),
          pdfLiteral('config'),
          makeRef(configId),
          pdfLiteral('postamble'),
          makeRef(postamble),
        ],
      })
      doc.catalog()['/AcroForm'] = makeRef(acroId)
      return { bytes: doc.serialize(), where: { object: configId, path: 'Catalog/AcroForm/XFA[3]' } }
    }
    const pairId = '25-001-xfa-array-flate'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '25-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Multi-packet /AcroForm/XFA array with FlateDecode-compressed config stream containing dynamicRender',
        where: res.where,
        why: fail
          ? 'The Flate-compressed config packet in the XFA array sets dynamicRender to required.'
          : 'The Flate-compressed config packet in the XFA array sets dynamicRender to forbidden.',
        readerImpact: fail
          ? 'Dynamic XFA prevents static PDF/UA tag traversal in assistive technology.'
          : 'Static PDF/UA structure remains intact.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'source-only' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 25-001: static XFA with XML comment mentioning dynamicRender required + body text
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Moorgate Registry',
      title: 'Form Technical Notes',
    })
    n.add(n.para('p1', ['Legacy dynamicRender required templates are retired in favour of static forms.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const xfaXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/">',
      '<config xmlns="http://www.xfa.org/schema/xci/3.0/">',
      '<!-- Previous value was <dynamicRender>required</dynamicRender> -->',
      '<acrobat><acrobat7><dynamicRender>forbidden</dynamicRender></acrobat7></acrobat>',
      '</config>',
      '</xdp:xdp>',
    ].join('\n')
    const xfaId = doc.add({}, Buffer.from(xfaXml, 'utf8'))
    const acroId = doc.add({ '/Fields': [], '/XFA': makeRef(xfaId) })
    doc.catalog()['/AcroForm'] = makeRef(acroId)
    list.push({
      id: 'control-25-001-xfa-comment-and-body-mention',
      pairId: null,
      condition: '25-001',
      expected: 'pass',
      control: true,
      mechanism: 'Static XFA with dynamicRender=forbidden alongside an XML comment and page text mentioning dynamicRender required',
      where: { object: xfaId, path: 'Catalog/AcroForm/XFA' },
      why: 'The actual dynamicRender element value is forbidden; the substring required appears only in an XML comment and prose.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 25-001: document without XFA
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Moorgate Registry',
      title: 'Counter Opening Hours',
    })
    n.add(n.para('p1', ['The registry desk is open Monday to Thursday from 09:00 to 16:00.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '25-001-inapplicable-no-xfa',
      pairId: null,
      condition: '25-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged PDF with no /AcroForm and no XFA packets',
      where: { object: doc.catalogId(), path: 'Catalog' },
      why: 'No XFA stream is present in the document, so 25-001 does not apply.',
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
  // 26-001: Encrypted file does not contain a P entry in its encryption dictionary (UA1:7.16-1)
  // Note: ISO 32000-1 Table 20 requires /P in Standard security dictionaries, so omitting /P
  // intentionally produces an encryption dictionary that strict decryptors reject without repair.
  // =========================================================================

  // Pair 1: Standard RC4-128 (V=2, R=3) with empty user password, /P present (-4) vs omitted
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Cairnwell Waterworks',
        title: 'Reservoir Inspection Summary',
      })
      n.add(n.para('p1', ['Quarterly turbidity readings remain within normal operating thresholds.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const encId = encryptPdfDoc(doc, { P: -4, omitP: fail, R: 3, idSeed: '26-001-v2' })
      return { bytes: doc.serialize(), where: { object: encId, path: 'Trailer/Encrypt/P' } }
    }
    const pairId = '26-001-rc4-128-missing-p'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '26-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Standard RC4-128 (V=2, R=3) encrypted PDF with empty user password where /P is omitted from /Encrypt',
        where: res.where,
        why: fail
          ? 'The Standard V=2 encryption dictionary omits the required /P permissions entry (strict decryptors reject decryption because /P is required by ISO 32000-1 Table 20).'
          : 'The Standard V=2 encryption dictionary includes /P -4 with bit 10 enabled.',
        readerImpact: fail
          ? 'Readers cannot verify accessibility extraction permission and strict decryptors fail to open the file.'
          : 'Assistive technology can open and extract accessible text with the empty user password.',
        samePixels: false,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Standard RC4-40 (V=1, R=2) with empty user password, /P present (-4) vs omitted
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'fr-CH',
        place: 'Service des Eaux de Montclair',
        title: 'Relevé des compteurs',
      })
      n.add(n.para('p1', ['Les relevés annuels sont transmis par courrier au mois de juin.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const encId = encryptPdfDoc(doc, { P: -4, omitP: fail, R: 2, idSeed: '26-001-v1' })
      return { bytes: doc.serialize(), where: { object: encId, path: 'Trailer/Encrypt/P' } }
    }
    const pairId = '26-001-rc4-40-missing-p'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '26-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Standard RC4-40 (V=1, R=2) encrypted PDF with empty user password where /P is omitted from /Encrypt',
        where: res.where,
        why: fail
          ? 'The Standard V=1 encryption dictionary omits /P, leaving permissions undefined and breaking strict decryption.'
          : 'The Standard V=1 encryption dictionary includes /P -4 with accessibility permission enabled.',
        readerImpact: fail
          ? 'Permissions are missing and strict PDF readers refuse to decrypt the file.'
          : 'The file opens cleanly with an empty user password and permits accessible extraction.',
        samePixels: false,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Inapplicable for 26-001: unencrypted PDF
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Cairnwell Waterworks',
      title: 'Public Hydrant Map Notice',
    })
    n.add(n.para('p1', ['Unencrypted public notices do not require an encryption dictionary.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '26-001-inapplicable-unencrypted',
      pairId: null,
      condition: '26-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Unencrypted tagged PDF with no /Encrypt entry in trailer',
      where: { object: doc.catalogId(), path: 'Trailer' },
      why: 'The file is not encrypted, so 26-001 does not apply.',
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
  // 26-002: Encrypted file has P entry but 10th bit position is false (UA1:7.16-1)
  // =========================================================================

  // Pair 1: All other permissions ON, ONLY bit 10 cleared (-516 vs -4)
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Steinbach-West',
        title: 'Reglement Bibliothek',
      })
      n.add(n.para('p1', ['Die Ausleihfrist für Bücher beträgt vier Wochen ab Ausgabedatum.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const encId = encryptPdfDoc(doc, { P: fail ? -516 : -4, R: 3, idSeed: '26-002-only-bit10' })
      return { bytes: doc.serialize(), where: { object: encId, path: 'Trailer/Encrypt/P' } }
    }
    const pairId = '26-002-only-bit10-cleared'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '26-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'RC4-128 encrypted PDF with print/copy/modify enabled and ONLY bit 10 cleared (/P -516 vs -4)',
        where: res.where,
        why: fail
          ? 'The /P permissions value (-516) clears bit 10 (accessibility extraction) while leaving copy and print bits set.'
          : 'The /P permissions value (-4) sets bit 10 so assistive technology may extract content.',
        readerImpact: fail
          ? 'Screen readers obeying PDF permissions are blocked from extracting text for accessibility.'
          : 'Screen readers are permitted to extract text and structure for accessibility.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Indirect /P integer object with restricted permissions (-3904 bit 10 off vs -3392 bit 10 on)
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Greystone Civic Archive',
        title: 'Reading Room Regulations',
      })
      n.add(n.para('p1', ['Pencils only are permitted at manuscript desks; ink pens must be checked at reception.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      // -3904 (0xFFFFF0C0): all user permissions off including bit 10
      // -3392 (0xFFFFF2C0): all user permissions off EXCEPT bit 10 (accessibility) ON
      const encId = encryptPdfDoc(doc, { P: fail ? -3904 : -3392, indirectP: true, R: 3, idSeed: '26-002-indirect-p' })
      return { bytes: doc.serialize(), where: { object: encId, path: 'Trailer/Encrypt/P' } }
    }
    const pairId = '26-002-indirect-p-restricted'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '26-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'RC4-128 encrypted PDF with indirect /P integer object (-3904 bit 10 off vs -3392 bit 10 only)',
        where: res.where,
        why: fail
          ? 'The indirect /P value (-3904) has bit 10 cleared, disallowing accessibility content extraction.'
          : 'The indirect /P value (-3392) disables printing and copying while keeping bit 10 enabled for accessibility.',
        readerImpact: fail
          ? 'Assistive technology is denied permission to extract document content.'
          : 'Assistive technology retains extraction permission even under strict document restrictions.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 26-002: Encrypted PDF with print/copy/modify ALL disabled, ONLY bit 10 ON (-3392)
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Greystone Civic Archive',
      title: 'Restricted Circulation Bulletin',
    })
    n.add(n.para('p1', ['Copying and printing are disabled, while accessibility extraction remains permitted.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const encId = encryptPdfDoc(doc, { P: -3392, R: 3, idSeed: 'control-26-002' })
    list.push({
      id: 'control-26-002-only-bit10-enabled',
      pairId: null,
      condition: '26-002',
      expected: 'pass',
      control: true,
      mechanism: 'Encrypted PDF with print, modify, and copy bits all false and ONLY bit 10 true (/P -3392)',
      where: { object: encId, path: 'Trailer/Encrypt/P' },
      why: 'Bit 10 (0x200) is set in /P = -3392; PDF/UA-1 does not require general copy or print permissions.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 26-002: unencrypted PDF
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Gemeinde Steinbach-West',
      title: 'Veranstaltungskalender',
    })
    n.add(n.para('p1', ['Der Dorfmärit findet am ersten Samstag im September statt.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '26-002-inapplicable-unencrypted',
      pairId: null,
      condition: '26-002',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Unencrypted tagged PDF with no /Encrypt dictionary',
      where: { object: doc.catalogId(), path: 'Trailer' },
      why: 'The file is not encrypted, so 26-002 does not apply.',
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
  // 30-001: A reference XObject is present (UA1:7.20-1)
  // =========================================================================

  // Pair 1: Page-level Form XObject with inline /Ref dictionary
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Harbourview Works',
        title: 'Pier Maintenance Sign',
      })
      n.add(n.para('p1', ['The emblem below marks the east jetty access point.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      const extra = fail
        ? {
            '/Ref': {
              '/F': { '/Type': '/Filespec', '/F': pdfLiteral('external-map.pdf'), '/UF': pdfUtf16Hex('external-map.pdf') },
              '/Page': 0,
            },
          }
        : {}
      const fmId = addGraphicFormXObject(doc, `${palette.accent} rg 0 0 80 24 re f`, [0, 0, 80, 24], extra)
      appendPageStream(doc, p1, `/Artifact << /Type /Layout >> BDC\nq\n1 0 0 1 48 590 cm\n/Fm1 Do\nQ\nEMC`, {
        '/Fm1': makeRef(fmId),
      })
      return { bytes: doc.serialize(), where: { object: fmId, path: 'Pages/Kids[0]/Resources/XObject/Fm1/Ref' } }
    }
    const pairId = '30-001-direct-ref-xobject'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '30-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Page-level Form XObject carrying an inline /Ref external reference dictionary',
        where: res.where,
        why: fail
          ? 'The Form XObject carries a /Ref dictionary, making it a Reference XObject forbidden by PDF/UA-1.'
          : 'The Form XObject is self-contained with no /Ref entry.',
        readerImpact: fail
          ? 'External referenced PDF content may be missing or untagged when opened by assistive technology.'
          : 'All graphic content is self-contained inside the document.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'content' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Nested Form XObject inside an outer Form XObject with indirect /Ref dictionary
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'fr-CH',
        place: 'Service Technique de Rive-Clair',
        title: 'Signalisation du chantier',
      })
      n.add(n.para('p1', ['Une déviation piétonne reste en place jusqu’au vendredi soir.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      let refDictId = null
      if (fail) {
        refDictId = doc.add({
          '/F': { '/Type': '/Filespec', '/F': pdfLiteral('plan-annexe.pdf'), '/UF': pdfUtf16Hex('plan-annexe.pdf') },
          '/Page': 0,
        })
      }
      const innerId = addGraphicFormXObject(
        doc,
        `${palette.green} rg 0 0 60 18 re f`,
        [0, 0, 60, 18],
        fail ? { '/Ref': makeRef(refDictId) } : {}
      )
      const outerId = doc.add(
        {
          '/Type': '/XObject',
          '/Subtype': '/Form',
          '/BBox': [0, 0, 80, 24],
          '/Resources': { '/XObject': { '/FmInner': makeRef(innerId) } },
        },
        Buffer.from('q\n1 0 0 1 10 3 cm\n/FmInner Do\nQ\n', 'latin1')
      )
      appendPageStream(doc, p1, `/Artifact << /Type /Layout >> BDC\nq\n1 0 0 1 48 590 cm\n/FmOuter Do\nQ\nEMC`, {
        '/FmOuter': makeRef(outerId),
      })
      return {
        bytes: doc.serialize(),
        where: { object: innerId, path: 'Pages/Kids[0]/Resources/XObject/FmOuter/Resources/XObject/FmInner/Ref' },
      }
    }
    const pairId = '30-001-nested-form-indirect-ref'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '30-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Nested Form XObject inside an outer Form XObject carrying an indirect /Ref dictionary',
        where: res.where,
        why: fail
          ? 'The nested inner Form XObject carries an indirect /Ref entry, making it a forbidden Reference XObject.'
          : 'Neither the outer nor the inner Form XObject carries a /Ref entry.',
        readerImpact: fail
          ? 'Content imported from an external PDF via nested Reference XObject cannot be relied upon by assistive tools.'
          : 'Nested form graphics remain fully self-contained.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'content' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 30-001: Nested Form XObjects with NO /Ref, plus an unreferenced orphan Form XObject with /Ref
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Harbourview Works',
      title: 'Jetty Lighting Update',
    })
    n.add(n.para('p1', ['Solar deck markers along the north pier are active from dusk to dawn.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const p1 = doc.pageIds()[0]
    const innerId = addGraphicFormXObject(doc, `${palette.accent} rg 0 0 40 16 re f`, [0, 0, 40, 16])
    const outerId = doc.add(
      {
        '/Type': '/XObject',
        '/Subtype': '/Form',
        '/BBox': [0, 0, 60, 20],
        '/Resources': { '/XObject': { '/Inner': makeRef(innerId) } },
      },
      Buffer.from('q\n1 0 0 1 10 2 cm\n/Inner Do\nQ\n', 'latin1')
    )
    appendPageStream(doc, p1, `/Artifact << /Type /Layout >> BDC\nq\n1 0 0 1 48 590 cm\n/Outer Do\nQ\nEMC`, {
      '/Outer': makeRef(outerId),
    })
    // Unreferenced orphan Form XObject with /Ref (never referenced from any page, resource, or stream)
    addGraphicFormXObject(doc, '0 0 10 10 re f', [0, 0, 10, 10], {
      '/Ref': {
        '/F': { '/Type': '/Filespec', '/F': pdfLiteral('unused.pdf'), '/UF': pdfUtf16Hex('unused.pdf') },
        '/Page': 0,
      },
    })
    list.push({
      id: 'control-30-001-nested-form-and-orphan-ref',
      pairId: null,
      condition: '30-001',
      expected: 'pass',
      control: true,
      mechanism: 'Reachable nested Form XObjects without /Ref plus an unreferenced orphan Form XObject carrying /Ref',
      where: { object: outerId, path: 'Pages/Kids[0]/Resources/XObject/Outer' },
      why: 'No reachable Form XObject carries a /Ref entry; the object with /Ref is unreachable from any page or resource.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 30-001: document with no XObjects
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Harbourview Works',
      title: 'Slipway Schedule',
    })
    n.add(n.para('p1', ['The public slipway is open daily from 06:00 to 21:00.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '30-001-inapplicable-no-xobjects',
      pairId: null,
      condition: '30-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no XObjects',
      where: { object: doc.pageIds()[0], path: 'Pages/Kids[0]/Resources' },
      why: 'No XObjects are present in the document, so 30-001 does not apply.',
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
  // 30-002: Form XObject contains MCIDs and is referenced more than once (UA1:7.20-2)
  // =========================================================================

  // Pair 1: Form XObject with MCID invoked twice on page 1 vs two distinct Form XObjects
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Verkehrsamt Brückental',
        title: 'Zonenmarkierung Zentrum',
      })
      n.add(n.para('p1', ['Die beiden blauen Balken kennzeichnen die Begegnungszone.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      const { formId: fm1 } = addTaggedFormXObject(
        doc,
        p1,
        `${palette.accent} rg 0 0 80 18 re f`,
        [0, 0, 80, 18],
        'Blauer Markierungsbalken Nord'
      )
      if (fail) {
        // Invoke the exact same MCID-bearing Form XObject twice on page 1
        appendPageStream(
          doc,
          p1,
          `q\n1 0 0 1 48 595 cm\n/Fm1 Do\nQ\nq\n1 0 0 1 160 595 cm\n/Fm1 Do\nQ`,
          { '/Fm1': makeRef(fm1) }
        )
      } else {
        const { formId: fm2 } = addTaggedFormXObject(
          doc,
          p1,
          `${palette.accent} rg 0 0 80 18 re f`,
          [0, 0, 80, 18],
          'Blauer Markierungsbalken Süd'
        )
        appendPageStream(
          doc,
          p1,
          `q\n1 0 0 1 48 595 cm\n/Fm1 Do\nQ\nq\n1 0 0 1 160 595 cm\n/Fm2 Do\nQ`,
          { '/Fm1': makeRef(fm1), '/Fm2': makeRef(fm2) }
        )
      }
      return { bytes: doc.serialize(), where: { object: fm1, path: 'Pages/Kids[0]/Resources/XObject/Fm1' } }
    }
    const pairId = '30-002-same-page-double-do'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '30-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Form XObject containing an MCID painted twice with /Fm1 Do in the same page stream',
        where: res.where,
        why: fail
          ? 'The Form XObject contains an MCID marked-content sequence and is invoked twice on page 1.'
          : 'Each Form XObject containing an MCID is invoked exactly once.',
        readerImpact: fail
          ? 'Reusing a structured Form XObject creates ambiguous structure-to-content mapping for assistive technology.'
          : 'Each structured Form XObject maps unambiguously to its own Figure element.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'content' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Cross-page reuse of a single MCID-bearing Form XObject (page 1 and page 2)
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'en-GB',
        place: 'Elmwood Civic Centre',
        title: 'Fire Assembly Badges',
      })
      n1.add(n1.para('p1', ['Green assembly badges mark the north courtyard muster point.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      const buf2 = makeBasePage2({
        lang: 'en-GB',
        place: 'Elmwood Civic Centre',
        title: 'South Wing Assembly',
        bodyLines: ['The same green assembly badge appears on the south wing notice.'],
      })
      const { page2Id: p2 } = appendSecondPage(doc, buf2)

      const { formId: fm1 } = addTaggedFormXObject(
        doc,
        p1,
        `${palette.green} rg 0 0 70 18 re f`,
        [0, 0, 70, 18],
        'Green fire assembly badge'
      )
      appendPageStream(doc, p1, `q\n1 0 0 1 48 595 cm\n/FmBadge Do\nQ`, { '/FmBadge': makeRef(fm1) })

      if (fail) {
        // Reuse the exact same MCID-bearing Form XObject on page 2
        appendPageStream(doc, p2, `q\n1 0 0 1 48 595 cm\n/FmBadge Do\nQ`, { '/FmBadge': makeRef(fm1) })
      } else {
        const { formId: fm2 } = addTaggedFormXObject(
          doc,
          p2,
          `${palette.green} rg 0 0 70 18 re f`,
          [0, 0, 70, 18],
          'Green fire assembly badge on page 2'
        )
        appendPageStream(doc, p2, `q\n1 0 0 1 48 595 cm\n/FmBadge Do\nQ`, { '/FmBadge': makeRef(fm2) })
      }
      return { bytes: doc.serialize(), where: { object: fm1, path: 'Pages/Kids[1]/Resources/XObject/FmBadge' } }
    }
    const pairId = '30-002-cross-page-mcid-reuse'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '30-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'MCID-bearing Form XObject referenced once on page 1 and a second time on page 2',
        where: res.where,
        why: fail
          ? 'The Form XObject contains an MCID and is invoked across both page 1 and page 2.'
          : 'Page 1 and page 2 each invoke their own distinct MCID-bearing Form XObject once.',
        readerImpact: fail
          ? 'Cross-page reuse of an MCID-bearing XObject breaks unique page-to-structure ownership.'
          : 'Each page owns its own tagged Form XObject unambiguously.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'content' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 30-002: Artifact-only Form XObject (NO MCIDs) reused 3 times across 2 pages
  {
    const n1 = makeNotice({
      lang: 'en-GB',
      place: 'Elmwood Civic Centre',
      title: 'Repeating Divider Bar',
    })
    n1.add(n1.para('p1', ['Decorative divider bars without MCIDs may be reused freely.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)
    const p1 = doc.pageIds()[0]
    const buf2 = makeBasePage2({
      lang: 'en-GB',
      place: 'Elmwood Civic Centre',
      title: 'Continued Schedule',
      bodyLines: ['The same decorative bar repeats cleanly on page 2.'],
    })
    const { page2Id: p2 } = appendSecondPage(doc, buf2)

    const artFm = doc.add(
      {
        '/Type': '/XObject',
        '/Subtype': '/Form',
        '/BBox': [0, 0, 120, 4],
        '/Resources': {},
      },
      Buffer.from(`/Artifact << /Type /Layout >> BDC\nq\n${palette.line} rg 0 0 120 4 re f\nQ\nEMC\n`, 'latin1')
    )
    appendPageStream(doc, p1, `q\n1 0 0 1 48 615 cm\n/FmBar Do\nQ\nq\n1 0 0 1 48 585 cm\n/FmBar Do\nQ`, {
      '/FmBar': makeRef(artFm),
    })
    appendPageStream(doc, p2, `q\n1 0 0 1 48 615 cm\n/FmBar Do\nQ`, { '/FmBar': makeRef(artFm) })
    list.push({
      id: 'control-30-002-reused-artifact-form-no-mcid',
      pairId: null,
      condition: '30-002',
      expected: 'pass',
      control: true,
      mechanism: 'Artifact-only Form XObject with zero MCIDs invoked three times across two pages',
      where: { object: artFm, path: 'Pages/Kids[0]/Resources/XObject/FmBar' },
      why: 'The reused Form XObject contains only an Artifact wrapper and no MCIDs, so multiple invocations are permitted.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 30-002: document with no Form XObjects
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Verkehrsamt Brückental',
      title: 'Halteverbot Marktplatz',
    })
    n.add(n.para('p1', ['Am Donnerstagvormittag ist der Marktplatz für Lieferfahrzeuge gesperrt.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '30-002-inapplicable-no-form-xobjects',
      pairId: null,
      condition: '30-002',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no Form XObjects',
      where: { object: doc.pageIds()[0], path: 'Pages/Kids[0]/Resources' },
      why: 'No Form XObjects exist in the document, so 30-002 does not apply.',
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
