// Batch 2: Matterhorn Protocol 1.1 conditions 28-009, 20-001, 20-002, 20-003, 21-001.
import {
  PdfDoc,
  appendSecondPage,
  makeNotice,
  makeRef,
  pdfLiteral,
  pdfUtf16Hex,
} from './pdf-edit.mjs'

function makeBasePage2({ lang, place, title, bodyLines, extraSetup }) {
  const n = makeNotice({ lang, place, title })
  if (bodyLines) n.add(n.para('p2-body', bodyLines, 48, 660))
  if (extraSetup) extraSetup(n)
  return n.renderBase().bytes
}

export function batch2Cases() {
  const list = []

  // =========================================================================
  // 28-009: Page containing an annotation has Tabs entry with value other than S (UA1:7.18.3-1)
  // =========================================================================

  // Pair 1: Single page with Link annotation, /Tabs /S vs /Tabs /R
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Riedmatt',
        title: 'Anmeldung Musikschule',
      })
      n.add(n.para('intro', ['Die Einschreibung für das Herbstsemester läuft bis 30. Mai.'], 48, 660))
      const lt = n.t('lt', 'Zu den Fristen springen', 48, 620, { color: 'accent', font: 'B' })
      const la = n.annot('la', {
        subtype: 'Link',
        rect: [46, 615, 215, 637],
        target: 530,
        contents: 'Sprung zu den Anmeldefristen auf dieser Seite',
      })
      n.add(n.tag('l1', 'Link', [lt, la]))
      n.add(n.head('fh', 'Anmeldefristen', 48, 525))
      n.add(n.para('fp', ['Nachmeldungen werden ab August berücksichtigt.'], 48, 495))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const p1 = doc.pageIds()[0]
      doc.get(p1).value['/Tabs'] = fail ? '/R' : '/S'
      return { bytes: doc.serialize(), where: { object: p1, path: 'Pages/Kids[0]/Tabs' } }
    }
    const pairId = '28-009-tabs-row-order'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '28-009',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Single page with Link annotation using /Tabs /R (row order) instead of /S',
        where: res.where,
        why: fail
          ? 'The page sets /Tabs to /R instead of /S despite containing a Link annotation.'
          : 'The page sets /Tabs to /S so keyboard navigation follows structure order.',
        readerImpact: fail
          ? 'Keyboard tabbing follows visual row geometry rather than the logical tag tree.'
          : 'Keyboard tabbing follows the logical structure order.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Two-page doc, page 2 has Text annotation and indirect /Tabs resolving to /C vs /S
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'en-GB',
        place: 'Bramwell Harbour Trust',
        title: 'Mooring Permits',
      })
      n1.add(n1.para('p1', ['Annual permits are renewed each February at the harbour office.'], 48, 660))
      const lt = n1.t('lt1', 'Office hours below', 48, 620, { color: 'accent', font: 'B' })
      const la = n1.annot('la1', {
        subtype: 'Link',
        rect: [46, 615, 185, 637],
        target: 530,
        contents: 'Jump to harbour office hours',
      })
      n1.add(n1.tag('l1', 'Link', [lt, la]))
      n1.add(n1.para('hrs', ['Office open weekdays 08:30 to 16:00.'], 48, 520))
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)

      const buf2 = makeBasePage2({
        lang: 'en-GB',
        place: 'Bramwell Harbour Trust',
        title: 'Inspection Notes',
        bodyLines: ['A seasonal safety note is attached on this page.'],
        extraSetup: n2 => {
          const ta = n2.annot('ta2', {
            subtype: 'Text',
            rect: [48, 600, 64, 616],
            contents: 'Pontoon gate code changes on 1 April.',
          })
          n2.add(n2.tag('an2', 'Annot', [ta]))
        },
      })
      const { page2Id } = appendSecondPage(doc, buf2)
      const tabsObj = doc.add(fail ? '/C' : '/S')
      doc.get(page2Id).value['/Tabs'] = makeRef(tabsObj)
      return { bytes: doc.serialize(), where: { object: page2Id, path: 'Pages/Kids[1]/Tabs' } }
    }
    const pairId = '28-009-page2-indirect-tabs-column'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '28-009',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Page 2 with Text annotation where indirect /Tabs reference resolves to /C instead of /S',
        where: res.where,
        why: fail
          ? 'Page 2 resolves its indirect /Tabs reference to /C rather than /S.'
          : 'Page 2 resolves its indirect /Tabs reference to /S.',
        readerImpact: fail
          ? 'Keyboard tabbing on page 2 follows column geometry instead of structure order.'
          : 'Keyboard tabbing on both pages follows structure order.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 28-009: Page with NO annotations carrying /Tabs /R
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Bramwell Harbour Trust',
      title: 'Tide Board Notice',
    })
    n.add(n.para('p1', ['High water times are posted outside the boathouse every morning.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const p1 = doc.pageIds()[0]
    doc.get(p1).value['/Tabs'] = '/R'
    list.push({
      id: 'control-28-009-no-annots-tabs-row',
      pairId: null,
      condition: '28-009',
      expected: 'pass',
      control: true,
      mechanism: 'Page with zero annotations carrying /Tabs /R',
      where: { object: p1, path: 'Pages/Kids[0]/Tabs' },
      why: 'Condition 28-009 applies only to pages containing annotations, so /Tabs /R on an annotation-free page does not violate it.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 28-009: Page without annotations and without /Tabs
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Gemeinde Riedmatt',
      title: 'Brunnenwasser Hinweis',
    })
    n.add(n.para('p1', ['Alle öffentlichen Dorfbrunnen führen geprüftes Trinkwasser.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const p1 = doc.pageIds()[0]
    delete doc.get(p1).value['/Tabs']
    list.push({
      id: '28-009-inapplicable-no-annots',
      pairId: null,
      condition: '28-009',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Page with no annotations and no /Tabs entry',
      where: { object: p1, path: 'Pages/Kids[0]' },
      why: 'The page contains no annotations, so 28-009 does not apply.',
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
  // 20-001: Name missing or empty in an Optional Content Config in Configs (UA1:7.10-1)
  // =========================================================================

  // Pair 1: Second config in /Configs omits /Name
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Lindenford Transit',
        title: 'Night Bus Routes',
      })
      n.add(n.para('p1', ['Routes N1 and N2 operate on Friday and Saturday nights until 03:00.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg1 = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Route Lines') })
      const ocg2 = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Stop Labels') })
      const cfg0 = { '/Name': pdfLiteral('Full Map'), '/ON': [makeRef(ocg1), makeRef(ocg2)] }
      const cfg1 = fail
        ? { '/ON': [makeRef(ocg1)], '/OFF': [makeRef(ocg2)] }
        : { '/Name': pdfLiteral('Lines Only'), '/ON': [makeRef(ocg1)], '/OFF': [makeRef(ocg2)] }
      const ocpId = doc.add({
        '/OCGs': [makeRef(ocg1), makeRef(ocg2)],
        '/D': { '/Name': pdfLiteral('Default View'), '/Order': [makeRef(ocg1), makeRef(ocg2)], '/ON': [makeRef(ocg1), makeRef(ocg2)] },
        '/Configs': [cfg0, cfg1],
      })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: ocpId, path: 'Catalog/OCProperties/Configs[1]/Name' } }
    }
    const pairId = '20-001-configs-missing-name'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Second Optional Content Configuration Dictionary in /Configs omits /Name',
        where: res.where,
        why: fail
          ? 'The second configuration dictionary in OCProperties/Configs lacks a /Name entry.'
          : 'Every configuration dictionary in OCProperties/Configs provides a non-empty /Name.',
        readerImpact: fail
          ? 'Users cannot identify the unnamed optional-content view in a layer switcher.'
          : 'Each optional-content view has a readable label in viewer layer controls.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Indirect config dict in /Configs with indirect UTF-16BE BOM-only empty string <FEFF> vs non-empty UTF-16BE
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'fr-CH',
        place: 'Service des Parcs de Lancy-Nord',
        title: 'Plan des sentiers',
      })
      n.add(n.para('p1', ['Les pistes cyclables et sentiers pédestres sont balisés en vert.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Sentiers') })
      const nameObj = doc.add(fail ? '<FEFF>' : pdfUtf16Hex('Vue simplifiée'))
      const cfgId = doc.add({ '/Name': makeRef(nameObj), '/ON': [makeRef(ocg)] })
      const ocpId = doc.add({
        '/OCGs': [makeRef(ocg)],
        '/D': { '/Name': pdfLiteral('Vue complète'), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] },
        '/Configs': [makeRef(cfgId)],
      })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: cfgId, path: 'Catalog/OCProperties/Configs[0]/Name' } }
    }
    const pairId = '20-001-configs-indirect-empty-utf16'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Indirect configuration dictionary in /Configs with indirect /Name set to UTF-16BE BOM-only <FEFF> (empty text)',
        where: res.where,
        why: fail
          ? 'The indirect configuration dictionary in /Configs resolves /Name to <FEFF>, a BOM-only UTF-16BE string whose text value is empty.'
          : 'The indirect configuration dictionary in /Configs resolves /Name to a non-empty UTF-16BE text string.',
        readerImpact: fail
          ? 'The alternate layer view appears blank in accessibility and layer selection menus.'
          : 'The alternate layer view displays its Unicode label.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Inapplicable for 20-001: OCProperties present with named /D, no /Configs array
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Lindenford Transit',
      title: 'Station Accessibility Map',
    })
    n.add(n.para('p1', ['Step-free lifts connect both platforms to the main concourse.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Lift Icons') })
    const ocpId = doc.add({
      '/OCGs': [makeRef(ocg)],
      '/D': { '/Name': pdfLiteral('Default View'), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] },
    })
    doc.catalog()['/OCProperties'] = makeRef(ocpId)
    list.push({
      id: '20-001-inapplicable-no-configs',
      pairId: null,
      condition: '20-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Document with OCProperties and named /D but no /Configs array',
      where: { object: ocpId, path: 'Catalog/OCProperties' },
      why: 'OCProperties has no /Configs entry, so 20-001 does not apply.',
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
  // 20-002: Name missing or empty in default OC Config D (UA1:7.10-1)
  // =========================================================================

  // Pair 1: Inline /D dictionary omits /Name
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Bauamt Oberfeld',
        title: 'Zonenplan Auszug',
      })
      n.add(n.para('p1', ['Die öffentliche Auflage dauert dreissig Tage ab Publikationsdatum.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Parzellengrenzen') })
      const dDict = fail
        ? { '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] }
        : { '/Name': pdfLiteral('Standardansicht'), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] }
      const ocpId = doc.add({ '/OCGs': [makeRef(ocg)], '/D': dDict })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: ocpId, path: 'Catalog/OCProperties/D/Name' } }
    }
    const pairId = '20-002-default-missing-name'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Inline default Optional Content Configuration Dictionary /D omits /Name',
        where: res.where,
        why: fail
          ? 'The default optional content configuration /D omits the required /Name entry.'
          : 'The default optional content configuration /D provides a non-empty /Name.',
        readerImpact: fail
          ? 'The default layer configuration has no name for users inspecting document layers.'
          : 'The default layer configuration is clearly named.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Indirect /D dictionary with empty string /Name ()
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Oakridge Planning Office',
        title: 'Tree Preservation Zones',
      })
      n.add(n.para('p1', ['Protected canopies are marked within the central conservation boundary.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Canopy Layer') })
      const dId = doc.add({
        '/Name': fail ? '()' : pdfLiteral('Conservation Default'),
        '/Order': [makeRef(ocg)],
        '/ON': [makeRef(ocg)],
      })
      const ocpId = doc.add({ '/OCGs': [makeRef(ocg)], '/D': makeRef(dId) })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: dId, path: 'Catalog/OCProperties/D/Name' } }
    }
    const pairId = '20-002-default-indirect-empty-name'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-002',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Indirect default configuration /D with empty string /Name ()',
        where: res.where,
        why: fail
          ? 'The indirect default configuration /D has an empty string for /Name.'
          : 'The indirect default configuration /D has a non-empty /Name.',
        readerImpact: fail
          ? 'Assistive tools and viewer menus show an empty label for the default layer view.'
          : 'The default layer view presents a clear name.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 20-002: indirect /D with indirect /Name + unreferenced orphan OC-like dict without /Name
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Oakridge Planning Office',
      title: 'Footpath Maintenance Schedule',
    })
    n.add(n.para('p1', ['Gravel resurfacing on the river path begins on 14 May.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Surface Overlay') })
    const nameRef = doc.add(pdfLiteral('Default Path View'))
    const dId = doc.add({ '/Name': makeRef(nameRef), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] })
    const ocpId = doc.add({ '/OCGs': [makeRef(ocg)], '/D': makeRef(dId) })
    doc.catalog()['/OCProperties'] = makeRef(ocpId)
    // Unreferenced orphan dictionary resembling an OC config without /Name
    doc.add({ '/Order': [makeRef(ocg)], '/BaseState': '/ON' })
    list.push({
      id: 'control-20-002-indirect-d-and-orphan-config',
      pairId: null,
      condition: '20-002',
      expected: 'pass',
      control: true,
      mechanism: 'Valid indirect /D with indirect /Name plus an unreferenced orphan config-like dictionary without /Name',
      where: { object: dId, path: 'Catalog/OCProperties/D/Name' },
      why: 'The live /D dictionary resolves its indirect /Name, while the unnamed dictionary is unreachable from Catalog.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 20-002: no OCProperties
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Oakridge Planning Office',
      title: 'Notice of Road Closure',
    })
    n.add(n.para('p1', ['Mill Lane will be closed for drainage work on 19 June.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '20-002-inapplicable-no-ocproperties',
      pairId: null,
      condition: '20-002',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document with no /OCProperties entry in Catalog',
      where: { object: doc.catalogId(), path: 'Catalog' },
      why: 'No Optional Content properties exist in the document, so 20-002 does not apply.',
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
  // 20-003: An AS entry appears in an Optional Content Configuration Dictionary (UA1:7.10-2)
  // =========================================================================

  // Pair 1: /AS entry present in default configuration /D
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Stadtwerke Grünau',
        title: 'Zählerablesung Herbst',
      })
      n.add(n.para('p1', ['Die Ablesung erfolgt zwischen dem 5. und 18. Oktober.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Druckhinweis') })
      const dDict = {
        '/Name': pdfLiteral('Standardansicht'),
        '/Order': [makeRef(ocg)],
        '/ON': [makeRef(ocg)],
        ...(fail ? { '/AS': [{ '/Event': '/Print', '/OCGs': [makeRef(ocg)], '/Category': ['/Print'] }] } : {}),
      }
      const ocpId = doc.add({ '/OCGs': [makeRef(ocg)], '/D': dDict })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: ocpId, path: 'Catalog/OCProperties/D/AS' } }
    }
    const pairId = '20-003-default-config-as'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-003',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Forbidden /AS usage application array inside default configuration /OCProperties/D',
        where: res.where,
        why: fail
          ? 'The default optional content configuration /D contains a forbidden /AS entry.'
          : 'The default optional content configuration /D contains no /AS entry.',
        readerImpact: fail
          ? 'Automatic visibility rules can hide or reveal layers unexpectedly between viewing and printing.'
          : 'Layer visibility remains under explicit user control.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Indirect /AS array inside a secondary configuration in /Configs[0]
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'fr-CH',
        place: 'Commune de Verney',
        title: 'Carte des abris cyclables',
      })
      n.add(n.para('p1', ['Douze nouveaux arceaux sont installés près de la gare.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const ocg = doc.add({ '/Type': '/OCG', '/Name': pdfLiteral('Arceaux') })
      const asRef = fail
        ? doc.add([{ '/Event': '/View', '/OCGs': [makeRef(ocg)], '/Category': ['/Zoom'] }])
        : null
      const cfgId = doc.add({
        '/Name': pdfLiteral('Vue détaillée'),
        '/ON': [makeRef(ocg)],
        ...(fail ? { '/AS': makeRef(asRef) } : {}),
      })
      const ocpId = doc.add({
        '/OCGs': [makeRef(ocg)],
        '/D': { '/Name': pdfLiteral('Vue par défaut'), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] },
        '/Configs': [makeRef(cfgId)],
      })
      doc.catalog()['/OCProperties'] = makeRef(ocpId)
      return { bytes: doc.serialize(), where: { object: cfgId, path: 'Catalog/OCProperties/Configs[0]/AS' } }
    }
    const pairId = '20-003-configs-indirect-as'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '20-003',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Indirect /AS array inside secondary configuration dictionary in /Configs[0]',
        where: res.where,
        why: fail
          ? 'The secondary configuration in /Configs contains an indirect /AS entry forbidden by PDF/UA-1.'
          : 'Neither /D nor /Configs contains an /AS entry.',
        readerImpact: fail
          ? 'Zoom-triggered visibility changes can conceal content from low-vision users who magnify the page.'
          : 'Magnifying the page does not automatically toggle optional content.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 20-003: OCG carries legal /Usage dictionary, but no /AS exists in any config
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Lindenford Transit',
      title: 'Cycle Rack Locations',
    })
    n.add(n.para('p1', ['Covered racks are located at the east and south entrances.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const ocg = doc.add({
      '/Type': '/OCG',
      '/Name': pdfLiteral('Rack Markers'),
      '/Usage': { '/Print': { '/PrintState': '/ON' }, '/View': { '/ViewState': '/ON' } },
    })
    const ocpId = doc.add({
      '/OCGs': [makeRef(ocg)],
      '/D': { '/Name': pdfLiteral('Standard View'), '/Order': [makeRef(ocg)], '/ON': [makeRef(ocg)] },
    })
    doc.catalog()['/OCProperties'] = makeRef(ocpId)
    list.push({
      id: 'control-20-003-ocg-usage-without-as',
      pairId: null,
      condition: '20-003',
      expected: 'pass',
      control: true,
      mechanism: 'OCG carries a /Usage dictionary while /D has no /AS entry',
      where: { object: ocpId, path: 'Catalog/OCProperties/D' },
      why: 'Only /AS in an Optional Content Configuration Dictionary is forbidden; /Usage on an OCG alone does not trigger 20-003.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 20-003: no OCProperties
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Stadtwerke Grünau',
      title: 'Störungsnummer',
    })
    n.add(n.para('p1', ['Bei Stromausfall erreichen Sie den Pikettdienst rund um die Uhr.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '20-003-inapplicable-no-ocproperties',
      pairId: null,
      condition: '20-003',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document with no /OCProperties entry',
      where: { object: doc.catalogId(), path: 'Catalog' },
      why: 'No optional content configurations exist, so 20-003 does not apply.',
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
  // 21-001: File specification dictionary for an embedded file does not contain F and UF (UA1:7.11-1)
  // =========================================================================

  // Pair 1: Embedded file in /Catalog/Names/EmbeddedFiles missing /UF (has /F only)
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Fenwick Parish Office',
        title: 'Bus Timetable Attachment',
      })
      n.add(n.para('p1', ['A plain-text copy of the summer bus timetable is embedded in this file.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const payload = Buffer.from('Route 14: 07:15, 08:15, 09:15\n', 'utf8')
      const efStream = doc.add(
        { '/Type': '/EmbeddedFile', '/Subtype': '/text#2Fplain', '/Params': { '/Size': payload.length } },
        payload
      )
      const fsDict = {
        '/Type': '/Filespec',
        '/F': pdfLiteral('timetable.txt'),
        ...(fail ? {} : { '/UF': pdfUtf16Hex('timetable.txt') }),
        '/Desc': pdfLiteral('Summer bus timetable in plain text'),
        '/EF': { '/F': makeRef(efStream), ...(fail ? {} : { '/UF': makeRef(efStream) }) },
      }
      const fsId = doc.add(fsDict)
      const efTree = doc.add({ '/Names': [pdfLiteral('timetable.txt'), makeRef(fsId)] })
      doc.catalog()['/Names'] = { '/EmbeddedFiles': makeRef(efTree) }
      return { bytes: doc.serialize(), where: { object: fsId, path: 'Catalog/Names/EmbeddedFiles/Names[1]/UF' } }
    }
    const pairId = '21-001-embedded-missing-uf'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '21-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Document-level embedded file in /Names/EmbeddedFiles omits /UF while retaining /F',
        where: res.where,
        why: fail
          ? 'The embedded file specification dictionary provides /F but omits the required /UF entry.'
          : 'The embedded file specification dictionary provides both /F and /UF entries.',
        readerImpact: fail
          ? 'Assistive technology and viewers relying on Unicode file names cannot read /UF for the attachment.'
          : 'Both ASCII and Unicode file names are available for the embedded attachment.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Nested /Kids name tree under /Names/EmbeddedFiles where Filespec has /UF only and omits /F
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Kandersteg-Tal',
        title: 'Abfuhrkalender Anhang',
      })
      n.add(n.para('p1', ['Der Jahreskalender liegt als eingebettete Textdatei bei.'], 48, 660))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const payload = Buffer.from('Papier: 12. Mai\nKarton: 26. Mai\n', 'utf8')
      const efStream = doc.add(
        { '/Type': '/EmbeddedFile', '/Subtype': '/text#2Fplain', '/Params': { '/Size': payload.length } },
        payload
      )
      const fsDict = {
        '/Type': '/Filespec',
        ...(fail ? {} : { '/F': pdfLiteral('abfuhr.txt') }),
        '/UF': pdfUtf16Hex('abfuhr.txt'),
        '/Desc': pdfLiteral('Abfuhrkalender als Textdatei'),
        '/EF': { ...(fail ? {} : { '/F': makeRef(efStream) }), '/UF': makeRef(efStream) },
      }
      const fsId = doc.add(fsDict)
      const leafId = doc.add({
        '/Limits': [pdfLiteral('abfuhr.txt'), pdfLiteral('abfuhr.txt')],
        '/Names': [pdfLiteral('abfuhr.txt'), makeRef(fsId)],
      })
      const efRootId = doc.add({ '/Kids': [makeRef(leafId)] })
      doc.catalog()['/Names'] = { '/EmbeddedFiles': makeRef(efRootId) }
      return { bytes: doc.serialize(), where: { object: fsId, path: 'Catalog/Names/EmbeddedFiles/Kids[0]/Names[1]/F' } }
    }
    const pairId = '21-001-kids-tree-missing-f'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '21-001',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Embedded file inside a /Kids sub-node of /Names/EmbeddedFiles omits /F while retaining /UF',
        where: res.where,
        why: fail
          ? 'The embedded file specification inside the /Kids name tree has /UF but omits /F.'
          : 'The embedded file specification inside the /Kids name tree contains both /F and /UF.',
        readerImpact: fail
          ? 'Readers that fall back to the /F entry cannot resolve the attachment name.'
          : 'Both /F and /UF file names resolve cleanly through the name tree.',
        samePixels: true,
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'metadata' : null,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 21-001: Indirect /F and /UF strings and indirect /EF dict on embedded file
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Fenwick Parish Office',
      title: 'Meeting Minutes Attachment',
    })
    n.add(n.para('p1', ['Approved minutes are attached using indirect file-specification entries.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const payload = Buffer.from('Item 1: Parish notice board repaired.\n', 'utf8')
    const efStream = doc.add(
      { '/Type': '/EmbeddedFile', '/Subtype': '/text#2Fplain', '/Params': { '/Size': payload.length } },
      payload
    )
    const fStr = doc.add(pdfLiteral('minutes.txt'))
    const ufStr = doc.add(pdfUtf16Hex('minutes.txt'))
    const efDict = doc.add({ '/F': makeRef(efStream), '/UF': makeRef(efStream) })
    const fsId = doc.add({
      '/Type': '/Filespec',
      '/F': makeRef(fStr),
      '/UF': makeRef(ufStr),
      '/Desc': pdfLiteral('Approved parish meeting minutes'),
      '/EF': makeRef(efDict),
    })
    const efTree = doc.add({ '/Names': [pdfLiteral('minutes.txt'), makeRef(fsId)] })
    doc.catalog()['/Names'] = { '/EmbeddedFiles': makeRef(efTree) }
    list.push({
      id: 'control-21-001-indirect-f-uf-strings',
      pairId: null,
      condition: '21-001',
      expected: 'pass',
      control: true,
      mechanism: 'Embedded file specification with indirect /F, indirect /UF, and indirect /EF dictionary',
      where: { object: fsId, path: 'Catalog/Names/EmbeddedFiles/Names[1]' },
      why: 'Both /F and /UF are present and valid even though stored as indirect string objects.',
      readerImpact: 'none directly',
      samePixels: false,
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable for 21-001: document with no embedded files
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Fenwick Parish Office',
      title: 'Post Box Collection Times',
    })
    n.add(n.para('p1', ['Final weekday collection at the green post box is 16:30.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '21-001-inapplicable-no-embedded-files',
      pairId: null,
      condition: '21-001',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no embedded files',
      where: { object: doc.catalogId(), path: 'Catalog' },
      why: 'No embedded files are present in the document, so 21-001 does not apply.',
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
