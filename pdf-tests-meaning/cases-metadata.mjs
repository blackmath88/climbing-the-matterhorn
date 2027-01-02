import { buildXmpPacket, makeBaseNotice } from './pdf-writer.mjs'

export function metadataCases() {
  const cases = []

  // 06-001 Pair 1: Catalog omits /Metadata completely (only /Info dict present)
  cases.push({
    id: '06-001-no-metadata',
    condition: '06-001',
    control: false,
    expectedFail: true,
    mechanism: 'Catalog omits /Metadata entry while legacy /Info dictionary remains present',
    repair: 'metadata',
    alsoTriggers: [
      { condition: '06-002', reason: 'Without a Catalog XMP metadata stream, no PDF/UA identifier can be present in it.' },
      { condition: '06-003', reason: 'Without a Catalog XMP metadata stream, no dc:title entry can be present in it.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog dictionary references an XMP metadata stream containing pdfuaid:part and dc:title.',
    whyFail: 'The Catalog dictionary has no /Metadata entry, leaving only the legacy Info dictionary.',
    readerImpactPass: 'Assistive technology and viewers can read standardized XMP document metadata.',
    readerImpactFail: 'Viewers and assistive tools cannot read XMP metadata such as the PDF/UA identifier or dc:title.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Bärnbach',
        title: 'Brunnenreinigung im Mai',
        lang: 'de-CH',
        intro: [
          'Am Montag, 11. Mai werden alle Dorfbrunnen gereinigt.',
          'Während der Arbeiten ist das Wasser kurzzeitig abgestellt.',
        ],
      })
      return {
        ...base,
        omitCatalogMetadata: fail,
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Metadata' }
    },
  })

  // 06-001 Pair 2: Unreferenced XMP and Page-level XMP exist, but Catalog omits /Metadata
  cases.push({
    id: '06-001-unreferenced-xmp',
    condition: '06-001',
    control: false,
    expectedFail: true,
    mechanism: 'Valid XMP streams exist unreferenced and on Page 1, but Catalog omits /Metadata',
    repair: 'metadata',
    alsoTriggers: [
      { condition: '06-002', reason: 'Catalog has no XMP metadata stream carrying the PDF/UA identifier.' },
      { condition: '06-003', reason: 'Catalog has no XMP metadata stream carrying dc:title.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog dictionary references its own XMP metadata stream in addition to page-level metadata.',
    whyFail: 'An XMP stream appears unreferenced and on Page 1, but the Catalog dictionary itself omits /Metadata.',
    readerImpactPass: 'Document-level XMP metadata is reachable from the Catalog.',
    readerImpactFail: 'Document-level XMP metadata is missing from the Catalog even though XML packets exist elsewhere in the file.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Mont-Verrerie',
        title: 'Collecte des branchages',
        lang: 'fr-CH',
        intro: [
          'Les fagots doivent être déposés au bord de la route avant 7 heures.',
          'La longueur maximale des branches est fixée à un mètre cinquante.',
        ],
      })
      const decoyXml = buildXmpPacket({ title: base.title, creator: 'Commune de Mont-Verrerie' })
      return {
        ...base,
        pages: [{ blocks: base.blocks, metadataXml: decoyXml }],
        decoyObjects: [{ attrs: '/Type /Metadata /Subtype /XML', stream: decoyXml }],
        omitCatalogMetadata: fail,
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Metadata' }
    },
  })

  // 06-002 Pair 1: Catalog XMP omits pdfuaid:part completely
  cases.push({
    id: '06-002-omitted-pdfuaid',
    condition: '06-002',
    control: false,
    expectedFail: true,
    mechanism: 'Catalog XMP metadata stream carries dc:title but omits the pdfuaid namespace and part property',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog XMP stream declares pdfuaid:part equal to 1 in the PDF/UA identification namespace.',
    whyFail: 'The Catalog XMP stream omits the PDF/UA identification namespace and pdfuaid:part property.',
    readerImpactPass: 'none directly',
    readerImpactFail: 'none directly',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Lindhalde',
        title: 'Öffnungszeiten Bibliothek',
        lang: 'de-CH',
        intro: [
          'Die Gemeindebibliothek ist neu auch am Donnerstagabend bis 20 Uhr offen.',
          'Rückgaben sind jederzeit über den Einwurf beim Haupteingang möglich.',
        ],
      })
      return {
        ...base,
        xmpXml: buildXmpPacket({ title: base.title, omitPdfua: fail }),
      }
    },
    where(res) {
      return { object: res.objects.metadata, path: 'Catalog/Metadata/xmp:pdfuaid:part' }
    },
  })

  // 06-002 Pair 2: Catalog XMP has pdfuaid:part=1 under wrong namespace URI
  cases.push({
    id: '06-002-wrong-namespace',
    condition: '06-002',
    control: false,
    expectedFail: true,
    mechanism: 'Catalog XMP contains a pdfuaid:part element bound to an invalid namespace URI',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The pdfuaid:part property is bound to the required http://www.aiim.org/pdfua/ns/id/ namespace URI.',
    whyFail: 'The pdfuaid:part element uses a non-standard namespace URI instead of http://www.aiim.org/pdfua/ns/id/.',
    readerImpactPass: 'none directly',
    readerImpactFail: 'none directly',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Briarford',
        title: 'Footpath repair schedule',
        lang: 'en-GB',
        intro: [
          'Surface repairs along Mill Lane take place from Tuesday to Thursday.',
          'Pedestrian access to the primary school remains open throughout.',
        ],
      })
      return {
        ...base,
        xmpXml: buildXmpPacket({
          title: base.title,
          pdfuaNs: fail ? 'http://www.aiim.org/pdfua/ns/wrong/' : 'http://www.aiim.org/pdfua/ns/id/',
        }),
      }
    },
    where(res) {
      return { object: res.objects.metadata, path: 'Catalog/Metadata/xmp:pdfuaid:part' }
    },
  })

  // 06-003 Pair 1: Catalog XMP omits dc:title while Info dictionary retains /Title
  cases.push({
    id: '06-003-info-only-title',
    condition: '06-003',
    control: false,
    expectedFail: true,
    mechanism: 'Catalog XMP omits dc:title while legacy Info dictionary still carries /Title',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog XMP metadata stream contains a populated dc:title entry.',
    whyFail: 'The Catalog XMP metadata stream omits dc:title even though the Info dictionary has /Title.',
    readerImpactPass: 'Assistive technology and viewers can announce the document title from XMP metadata.',
    readerImpactFail: 'Tools relying on XMP metadata have no dc:title to announce for the document.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Kieselwang',
        title: 'Anmeldung Musikschule',
        lang: 'de-CH',
        intro: [
          'Die Einschreibung für das Herbstsemester endet am 30. Juni.',
          'Schnupperlektionen können direkt bei den Lehrpersonen vereinbart werden.',
        ],
      })
      return {
        ...base,
        xmpXml: buildXmpPacket({ title: base.title, omitTitle: fail }),
      }
    },
    where(res) {
      return { object: res.objects.metadata, path: 'Catalog/Metadata/xmp:dc:title' }
    },
  })

  // 06-003 Pair 2: Page-level XMP has dc:title, but Catalog XMP omits dc:title
  cases.push({
    id: '06-003-page-xmp-title-only',
    condition: '06-003',
    control: false,
    expectedFail: true,
    mechanism: 'Page 1 metadata stream carries dc:title, but Catalog XMP metadata stream omits dc:title',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog XMP metadata stream itself contains dc:title.',
    whyFail: 'Only Page 1 carries dc:title in its XMP stream while the Catalog XMP stream omits dc:title.',
    readerImpactPass: 'Document viewers obtain the title from the Catalog XMP stream.',
    readerImpactFail: 'Viewers checking Catalog XMP find no document title despite a page-level XMP stream.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Clairval',
        title: 'Horaire de la déchèterie',
        lang: 'fr-CH',
        intro: [
          'La déchèterie communale est ouverte les mercredis et samedis matin.',
          'Les appareils électriques sont repris sans frais au poste central.',
        ],
      })
      const pageXml = buildXmpPacket({ title: base.title, omitPdfua: true })
      return {
        ...base,
        pages: [{ blocks: base.blocks, metadataXml: pageXml }],
        xmpXml: buildXmpPacket({ title: base.title, omitTitle: fail }),
      }
    },
    where(res) {
      return { object: res.objects.metadata, path: 'Catalog/Metadata/xmp:dc:title' }
    },
  })

  // Hard control for 06-001..06-003: RDF attribute syntax, custom prefix, multi-lang dc:title, indirect /Length
  cases.push({
    id: 'control-06-xmp-attribute-syntax',
    condition: '06-002',
    control: true,
    expected: 'pass',
    mechanism: 'Valid XMP using RDF attribute syntax, custom namespace prefix ua:part="1", multi-lang dc:title, and indirect /Length',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The XMP packet uses legal RDF attribute syntax with custom prefix ua bound to the PDF/UA namespace and indirect stream length.',
    readerImpactPass: 'Standard XMP parsers extract both the PDF/UA identifier and the localized document title cleanly.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Felsental',
        title: 'Winterdienst im Quartier',
        lang: 'de-CH',
        intro: [
          'Bei starkem Schneefall werden die Hauptstrassen ab 5 Uhr geräumt.',
          'Bitte parkieren Sie Fahrzeuge nicht auf öffentlichen Ausweichflächen.',
        ],
      })
      return {
        ...base,
        indirectMetadataLength: true,
        xmpXml: buildXmpPacket({
          pdfuaPrefix: 'ua',
          attributeSyntax: true,
          titleLangs: [
            ['x-default', base.title],
            ['de-CH', base.title],
            ['fr-CH', 'Commune de Felsental | Service hivernal'],
          ],
        }),
      }
    },
    where(res) {
      return { object: res.objects.metadata, path: 'Catalog/Metadata' }
    },
  })

  // 07-001 Pair 1: Catalog omits /ViewerPreferences dictionary completely
  cases.push({
    id: '07-001-no-viewer-prefs',
    condition: '07-001',
    control: false,
    mechanism: 'Catalog omits the /ViewerPreferences dictionary completely',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Catalog dictionary includes /ViewerPreferences with /DisplayDocTitle set to true.',
    whyFail: 'The Catalog dictionary omits /ViewerPreferences altogether, so /DisplayDocTitle is missing.',
    readerImpactPass: 'PDF viewers display the document title in the window title bar rather than the filename.',
    readerImpactFail: 'PDF viewers fall back to showing the raw filename in the window title bar.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Talweid',
        title: 'Grüngutabfuhr im Herbst',
        lang: 'de-CH',
        intro: [
          'Ab Oktober erfolgt die Grüngutabfuhr im Zweiwochenrhythmus.',
          'Bitte stellen Sie die Behälter jeweils bis 7 Uhr bereit.',
        ],
      })
      return {
        ...base,
        omitViewerPreferences: fail,
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/ViewerPreferences' }
    },
  })

  // 07-001 Pair 2: Indirect /ViewerPreferences dict has other keys but omits /DisplayDocTitle
  cases.push({
    id: '07-001-vp-without-key',
    condition: '07-001',
    control: false,
    mechanism: 'Indirect /ViewerPreferences dictionary contains /FitWindow and /CenterWindow but omits /DisplayDocTitle',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The indirect /ViewerPreferences dictionary explicitly sets /DisplayDocTitle to true alongside other preferences.',
    whyFail: 'The indirect /ViewerPreferences dictionary exists with other flags but omits /DisplayDocTitle.',
    readerImpactPass: 'Viewers display the document title in the window title bar.',
    readerImpactFail: 'Viewers are not instructed to display the document title instead of the filename.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Roc-Vert',
        title: 'Inscription aux cours de natation',
        lang: 'fr-CH',
        intro: [
          'Les inscriptions pour les cours de printemps ouvrent le premier mars.',
          'Les places sont attribuées selon l’ordre de réception des demandes.',
        ],
      })
      return {
        ...base,
        indirectViewerPreferences: true,
        viewerPreferences: fail
          ? { FitWindow: true, CenterWindow: true }
          : { FitWindow: true, CenterWindow: true, DisplayDocTitle: true },
      }
    },
    where(res) {
      return { object: res.objects.viewerPreferences, path: 'Catalog/ViewerPreferences/DisplayDocTitle' }
    },
  })

  // 07-002 Pair 1: Inline /ViewerPreferences with /DisplayDocTitle false
  cases.push({
    id: '07-002-inline-false',
    condition: '07-002',
    control: false,
    mechanism: 'Inline /ViewerPreferences dictionary explicitly sets /DisplayDocTitle to false',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The inline /ViewerPreferences dictionary sets /DisplayDocTitle to true.',
    whyFail: 'The inline /ViewerPreferences dictionary sets /DisplayDocTitle to false.',
    readerImpactPass: 'Viewers show the human-readable document title in the title bar.',
    readerImpactFail: 'Viewers are explicitly instructed to display the filename instead of the document title.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Moorbach',
        title: 'Sanierung Turnhalle Nord',
        lang: 'de-CH',
        intro: [
          'Die Turnhalle Nord bleibt während der Sommerferien geschlossen.',
          'Vereine erhalten Ersatzzeiten in der Mehrzweckhalle.',
        ],
      })
      return {
        ...base,
        viewerPreferences: { DisplayDocTitle: !fail },
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/ViewerPreferences/DisplayDocTitle' }
    },
  })

  // 07-002 Pair 2: Indirect /ViewerPreferences with indirect boolean /DisplayDocTitle false
  cases.push({
    id: '07-002-indirect-false',
    condition: '07-002',
    control: false,
    mechanism: 'Indirect /ViewerPreferences references an indirect boolean object for /DisplayDocTitle',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The indirect /DisplayDocTitle boolean object evaluates to true.',
    whyFail: 'The indirect /DisplayDocTitle boolean object evaluates to false.',
    readerImpactPass: 'Viewers resolve the indirect preference and display the document title.',
    readerImpactFail: 'Viewers resolve the indirect preference to false and show the filename.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Aldermere',
        title: 'Market square resurfacing',
        lang: 'en-GB',
        intro: [
          'The Saturday market moves to Station Yard during paving works.',
          'Stallholders may unload from 6:00 a.m. via the north gate.',
        ],
      })
      return {
        ...base,
        indirectViewerPreferences: true,
        indirectDisplayDocTitle: true,
        viewerPreferences: { DisplayDocTitle: !fail },
      }
    },
    where(res) {
      return { object: res.objects.viewerPreferences, path: 'Catalog/ViewerPreferences/DisplayDocTitle' }
    },
  })

  // Hard control for 07-001..07-002: Indirect true + unreferenced decoy with false
  cases.push({
    id: 'control-07-indirect-vp-with-decoy',
    condition: '07-002',
    control: true,
    expected: 'pass',
    mechanism: 'Indirect /ViewerPreferences and indirect /DisplayDocTitle true alongside an unreferenced decoy object containing /DisplayDocTitle false',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Catalog/ViewerPreferences resolves through indirect references to /DisplayDocTitle true; the false entry sits in an unreferenced object.',
    readerImpactPass: 'Viewers follow Catalog/ViewerPreferences and display the document title.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Steinau',
        title: 'Schulwegkontrolle im Herbst',
        lang: 'de-CH',
        intro: [
          'Zum Schulbeginn gelten bei allen Fussgängerstreifen verstärkte Kontrollen.',
          'Bitte beachten Sie die markierten Halteverbote beim Schulhaus.',
        ],
      })
      return {
        ...base,
        indirectViewerPreferences: true,
        indirectDisplayDocTitle: true,
        viewerPreferences: { DisplayDocTitle: true },
        decoyObjects: [{ body: '<< /DisplayDocTitle false /HideToolbar true >>' }],
      }
    },
    where(res) {
      return { object: res.objects.viewerPreferences, path: 'Catalog/ViewerPreferences/DisplayDocTitle' }
    },
  })

  return cases
}
