import { buildXmpPacket, makeBaseNotice, palette } from './pdf-writer.mjs'

export function languageCases() {
  const cases = []

  // 11-001 Pair 1: Empty /Lang () on one paragraph StructElem overriding Catalog /Lang
  cases.push({
    id: '11-001-empty-elem-lang',
    condition: '11-001',
    control: false,
    mechanism: 'Paragraph structure element sets empty /Lang () overriding Catalog /Lang to unknown',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The second paragraph inherits or declares de-CH so its natural language is determinable.',
    whyFail: 'The second paragraph sets /Lang to an empty string, which PDF defines as an unknown language.',
    readerImpactPass: 'A screen reader applies German pronunciation rules to the entire notice.',
    readerImpactFail: 'A screen reader loses the language context on the second paragraph and must guess pronunciation.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Eichenried',
        title: 'Wasserzähler ablesen',
        lang: 'de-CH',
        intro: ['Die jährliche Ablesung der Wasserzähler beginnt am 12. Oktober.'],
        extraBlocks: [
          {
            id: 'p2',
            lines: ['Bitte melden Sie den Zählerstand bis Ende Monat per Karte oder Schalter.'],
            x: 48, y: 635, size: 12, lead: 17, font: 'R', color: 'ink',
          },
        ],
        extraNodes: {
          p2: { role: 'P', kids: ['@p2'], lang: fail ? '' : 'de-CH' },
        },
        extraDocKids: ['p2'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.p2.object, path: res.containers.p2.path + '/Lang' }
    },
  })

  // 11-001 Pair 2: Text inside Form XObject on Page 2 has no /Lang when Catalog omits /Lang
  cases.push({
    id: '11-001-xobject-no-lang',
    condition: '11-001',
    control: false,
    mechanism: 'Multi-page document omits Catalog /Lang; Page 1 elements set /Lang, but tagged text inside a Page 2 Form XObject has no /Lang',
    repair: 'structure',
    alsoTriggers: [
      { condition: '11-006', reason: 'Validators that require Catalog /Lang rather than XMP xml:lang for document metadata may also flag 11-006.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The structure element wrapping text inside the Page 2 Form XObject declares /Lang de-CH.',
    whyFail: 'Catalog omits /Lang and the structure element for text inside the Page 2 Form XObject omits /Lang.',
    readerImpactPass: 'Screen readers know the language of the notice box rendered through the Form XObject.',
    readerImpactFail: 'Screen readers cannot determine the language of the text painted inside the Page 2 Form XObject.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Eichenried',
        title: 'Sammelstelle für Altglas',
        lang: 'de-CH',
        intro: ['Die Sammelstelle beim Bahnhof ist werktags von 7 bis 20 Uhr zugänglich.'],
      })
      base.nodes.mast.lang = 'de-CH'
      base.nodes.title.lang = 'de-CH'
      base.nodes.intro.lang = 'de-CH'
      base.nodes.p2 = { role: 'P', kids: ['@p2note'], ...(fail ? {} : { lang: 'de-CH' }) }
      base.nodes.document.kids.push('p2')
      return {
        title: base.title,
        catalogLang: null,
        xmpXml: buildXmpPacket({
          titleLangs: [['de-CH', base.title]],
          dcLanguage: 'de-CH',
        }),
        pages: [
          { blocks: base.blocks },
          {
            blocks: [],
            xobjects: {
              FmNotice: {
                tagged: true,
                bbox: [48, 660, 547, 760],
                place: 'q\n/FmNotice Do\nQ',
                blocks: [
                  {
                    id: 'p2note',
                    lines: ['An Sonn- und Feiertagen bleibt die Einwurfzone geschlossen.'],
                    x: 60, y: 710, size: 12, lead: 17, font: 'R', color: 'ink',
                  },
                ],
              },
            },
          },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.containers.p2.object, path: res.containers.p2.path + '/Lang' }
    },
  })

  // 11-002 Pair 1: Figure /Alt with empty /Lang () on Figure StructElem
  cases.push({
    id: '11-002-figure-alt-empty-lang',
    condition: '11-002',
    control: false,
    mechanism: 'Figure element with /Alt text sets /Lang () overriding Catalog /Lang to unknown',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Figure element declares /Lang de-CH for its /Alt alternative text.',
    whyFail: 'The Figure element sets /Lang to an empty string, making the language of its /Alt text undetermined.',
    readerImpactPass: 'A screen reader announces the figure description in German.',
    readerImpactFail: 'A screen reader cannot determine which language to use when speaking the figure description.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Buchmatt',
        title: 'Neuer Spielplatz Süd',
        lang: 'de-CH',
        intro: ['Der Spielplatz beim Schulhaus Süd wird am Samstag eröffnet.'],
        extraBlocks: [
          {
            id: 'diagram',
            draw: palette.accent + ' RG 1.5 w 48 560 120 60 re S 68 580 m 148 580 l S',
            box: [48, 560, 168, 620],
          },
        ],
        extraNodes: {
          fig: {
            role: 'Figure',
            kids: ['@diagram'],
            alt: 'Lageplan des Spielplatzes mit Schaukel und Sandkasten.',
            lang: fail ? '' : 'de-CH',
          },
        },
        extraDocKids: ['fig'],
      })
      return base
    },
    where(res) {
      return { object: res.containers.fig.object, path: res.containers.fig.path + '/Lang' }
    },
  })

  // 11-002 Pair 2: Span with /E expansion text and /ActualText has no /Lang when Catalog omits /Lang
  cases.push({
    id: '11-002-expansion-e-no-lang',
    condition: '11-002',
    control: false,
    mechanism: 'Span carrying /E expansion text inherits no /Lang when Catalog omits /Lang and siblings declare /Lang individually',
    repair: 'structure',
    alsoTriggers: [
      { condition: '11-006', reason: 'Validators requiring Catalog /Lang for metadata may also report 11-006.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Span with /E expansion text carries an explicit /Lang attribute.',
    whyFail: 'Neither Catalog nor any ancestor nor the Span itself declares /Lang for the /E expansion text.',
    readerImpactPass: 'Assistive technology pronounces the expanded abbreviation in German.',
    readerImpactFail: 'Assistive technology lacks language information for the /E expansion text.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Buchmatt',
        title: 'Fahrplanwechsel im Dezember',
        lang: 'de-CH',
        intro: ['Der neue Ortsbus fährt ab dem 13. Dezember im Viertelstundentakt.'],
        extraBlocks: [
          { id: 'abbr', lines: ['ÖV'], x: 48, y: 635, size: 12, lead: 17, font: 'B', color: 'accent' },
          { id: 'abbr-rest', lines: ['Anschlüsse an den Bahnhof sind durchgehend abgestimmt.'], x: 74, y: 635, size: 12, lead: 17, font: 'R', color: 'ink' },
        ],
        extraNodes: {
          p2: { role: 'P', kids: ['abbrSpan', 'restSpan'] },
          abbrSpan: { role: 'Span', kids: ['@abbr'], e: 'Öffentlicher Verkehr', ...(fail ? {} : { lang: 'de-CH' }) },
          restSpan: { role: 'Span', kids: ['@abbr-rest'], lang: 'de-CH' },
        },
        extraDocKids: ['p2'],
      })
      base.nodes.mast.lang = 'de-CH'
      base.nodes.title.lang = 'de-CH'
      base.nodes.intro.lang = 'de-CH'
      return {
        ...base,
        catalogLang: null,
        xmpXml: buildXmpPacket({ titleLangs: [['de-CH', base.title]], dcLanguage: 'de-CH' }),
      }
    },
    where(res) {
      return { object: res.containers.abbrSpan.object, path: res.containers.abbrSpan.path + '/Lang' }
    },
  })

  // 11-003 Pair 1: Document with Outlines omits Catalog /Lang
  cases.push({
    id: '11-003-outlines-no-catalog-lang',
    condition: '11-003',
    control: false,
    mechanism: 'Document with /Outlines bookmarks omits Catalog /Lang while all structure elements declare /Lang',
    repair: 'metadata',
    alsoTriggers: [
      { condition: '11-006', reason: 'Without Catalog /Lang, validators that require Catalog /Lang for metadata may also report 11-006.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Catalog /Lang is set to de-CH, supplying the natural language for all outline bookmark titles.',
    whyFail: 'Catalog omits /Lang, leaving outline bookmark titles without a determinable natural language.',
    readerImpactPass: 'Screen readers announce bookmark titles in German.',
    readerImpactFail: 'Screen readers cannot determine the language of the document bookmarks.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Hofacker',
        title: 'Jahresbericht Werkhof',
        lang: 'de-CH',
        intro: ['Dieser Kurzbericht fasst die Arbeiten des Werkhofs im laufenden Jahr zusammen.'],
      })
      base.nodes.document.lang = 'de-CH'
      return {
        ...base,
        catalogLang: fail ? null : 'de-CH',
        xmpXml: buildXmpPacket({ titleLangs: [['de-CH', base.title]], dcLanguage: 'de-CH' }),
        outlines: [
          { title: 'Jahresbericht Werkhof', pageIndex: 0, y: 760 },
          { title: 'Zusammenfassung', pageIndex: 0, y: 680 },
        ],
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Lang' }
    },
  })

  // 11-003 Pair 2: Multi-page document with Outlines sets indirect Catalog /Lang to empty string ()
  cases.push({
    id: '11-003-outlines-empty-catalog-lang',
    condition: '11-003',
    control: false,
    mechanism: 'Two-page document with /Outlines bookmarks sets indirect Catalog /Lang to an empty string while Document element declares /Lang',
    repair: 'metadata',
    alsoTriggers: [
      { condition: '11-006', reason: 'An empty Catalog /Lang also leaves document metadata language undetermined unless XMP language overrides it.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Indirect Catalog /Lang resolves to fr-CH so outline titles across both pages have a valid declared language.',
    whyFail: 'Indirect Catalog /Lang resolves to an empty string, marking the language of outline titles as unknown.',
    readerImpactPass: 'Screen readers pronounce bookmark titles in French.',
    readerImpactFail: 'Screen readers receive an unknown language signal for bookmark titles.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Val-Clair',
        title: 'Rapport annuel voirie',
        lang: 'fr-CH',
        intro: ['Ce document résume les travaux d’entretien menés cette année.'],
      })
      base.nodes.document.lang = 'fr-CH'
      base.nodes.p2 = { role: 'P', kids: ['@p2body'] }
      base.nodes.document.kids.push('p2')
      return {
        title: base.title,
        catalogLang: fail ? '' : 'fr-CH',
        indirectCatalogLang: true,
        xmpXml: buildXmpPacket({ titleLangs: [['fr-CH', base.title]], dcLanguage: 'fr-CH' }),
        pages: [
          { blocks: base.blocks },
          {
            blocks: [
              { id: 'p2body', lines: ['Les réparations des trottoirs se poursuivent au printemps.'], x: 48, y: 740, size: 12, lead: 17, font: 'R', color: 'ink' },
            ],
          },
        ],
        outlines: [
          { title: 'Rapport annuel voirie', pageIndex: 0, y: 760 },
          { title: 'Travaux de printemps', pageIndex: 1, y: 760 },
        ],
        nodes: base.nodes,
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Lang' }
    },
  })

  // 11-003 Inapplicable boundary: Document with no Outlines
  cases.push({
    id: '11-003-inapplicable-no-outlines',
    condition: '11-003',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document contains no /Outlines dictionary, so outline language checks do not apply',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document has no /Outlines dictionary or bookmark entries.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Hofacker',
        title: 'Kurze Mitteilung Schalterzeiten',
        lang: 'de-CH',
        intro: ['Der Gemeindeschalter schliesst am Freitag um 16 Uhr.'],
      })
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Outlines' }
    },
  })

  // 11-004 Pair 1: Link annotation /Contents inside Link StructElem with /Lang ()
  cases.push({
    id: '11-004-link-contents-empty-lang',
    condition: '11-004',
    control: false,
    mechanism: 'Link structure element wrapping a Link annotation with /Contents sets /Lang () overriding Catalog /Lang',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Link structure element declares /Lang de-CH for its annotation /Contents description.',
    whyFail: 'The Link structure element sets /Lang to an empty string, leaving the annotation /Contents language unknown.',
    readerImpactPass: 'A screen reader announces the link description in German.',
    readerImpactFail: 'A screen reader cannot determine the language of the link annotation description.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Tannberg',
        title: 'Anmeldung Tageskarte',
        lang: 'de-CH',
        intro: ['Tageskarten können telefonisch oder direkt am Schalter reserviert werden.'],
        extraBlocks: [
          { id: 'link-txt', lines: ['Zu den Gebühren springen'], x: 48, y: 635, size: 12, lead: 17, font: 'B', color: 'accent' },
        ],
        extraNodes: {
          linkP: { role: 'P', kids: ['linkEl'] },
          linkEl: { role: 'Link', kids: ['@link-txt', '!jump'], lang: fail ? '' : 'de-CH' },
        },
        extraDocKids: ['linkP'],
      })
      return {
        ...base,
        annotations: {
          jump: {
            subtype: 'Link',
            rect: [48, 630, 210, 648],
            contents: 'Springt zur Übersicht der Tageskartengebühren',
            targetY: 750,
          },
        },
      }
    },
    where(res) {
      return { object: res.containers.linkEl.object, path: res.containers.linkEl.path + '/Lang' }
    },
  })

  // 11-004 Pair 2: Text annotation /Contents inside Annot element with no inherited /Lang
  cases.push({
    id: '11-004-text-annot-no-lang',
    condition: '11-004',
    control: false,
    mechanism: 'Text annotation with /Contents sits in an Annot structure element with no /Lang in a document omitting Catalog /Lang',
    repair: 'structure',
    alsoTriggers: [
      { condition: '11-006', reason: 'Validators requiring Catalog /Lang for metadata may also report 11-006.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Annot structure element explicitly declares /Lang fr-CH for the comment annotation /Contents.',
    whyFail: 'Neither Catalog nor the Annot structure element declares /Lang for the comment annotation /Contents.',
    readerImpactPass: 'A screen reader announces the comment annotation text in French.',
    readerImpactFail: 'A screen reader has no language information for the comment annotation text.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Pré-Neuf',
        title: 'Réservation de la salle communale',
        lang: 'fr-CH',
        intro: ['Les clés se retirent le vendredi matin au secrétariat communal.'],
        extraNodes: {
          noteAnnot: { role: 'Annot', kids: ['!comment1'], ...(fail ? {} : { lang: 'fr-CH' }) },
        },
        extraDocKids: ['noteAnnot'],
      })
      base.nodes.mast.lang = 'fr-CH'
      base.nodes.title.lang = 'fr-CH'
      base.nodes.intro.lang = 'fr-CH'
      return {
        ...base,
        catalogLang: null,
        xmpXml: buildXmpPacket({ titleLangs: [['fr-CH', base.title]], dcLanguage: 'fr-CH' }),
        annotations: {
          comment1: {
            subtype: 'Text',
            rect: [48, 630, 64, 646],
            contents: 'Pensez à rapporter le formulaire signé lors du retrait des clés.',
          },
        },
      }
    },
    where(res) {
      return { object: res.containers.noteAnnot.object, path: res.containers.noteAnnot.path + '/Lang' }
    },
  })

  // 11-004 Inapplicable boundary: Document with no annotations
  cases.push({
    id: '11-004-inapplicable-no-annots',
    condition: '11-004',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document contains no annotations, so annotation /Contents language checks do not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document has no annotations on any page.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Tannberg',
        title: 'Sommerpause Gemeinderat',
        lang: 'de-CH',
        intro: ['Während der Sommerferien finden keine ordentlichen Sitzungen statt.'],
      })
    },
    where(res) {
      return { object: res.objects.pageObjs[0], path: 'Pages/Kids[0]/Annots' }
    },
  })

  // 11-005 Pair 1: Widget /TU inside Form element with /Lang ()
  cases.push({
    id: '11-005-widget-tu-empty-lang',
    condition: '11-005',
    control: false,
    mechanism: 'Form structure element wrapping a Widget annotation with /TU sets /Lang () overriding Catalog /Lang',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Form structure element declares /Lang de-CH for the form field /TU tooltip.',
    whyFail: 'The Form structure element sets /Lang to an empty string, leaving the /TU tooltip language unknown.',
    readerImpactPass: 'A screen reader speaks the form field tooltip in German.',
    readerImpactFail: 'A screen reader cannot determine which language to use for the form field tooltip.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Birkenhof',
        title: 'Rückmeldung Strassenbeleuchtung',
        lang: 'de-CH',
        intro: ['Melden Sie defekte Strassenlampen direkt mit dem folgenden Feld.'],
        extraBlocks: [
          { id: 'lbl', lines: ['Standort der Lampe:'], x: 48, y: 635, size: 12, lead: 17, font: 'B', color: 'ink' },
        ],
        extraNodes: {
          lblP: { role: 'P', kids: ['@lbl'] },
          formEl: { role: 'Form', kids: ['!lampField'], lang: fail ? '' : 'de-CH' },
        },
        extraDocKids: ['lblP', 'formEl'],
      })
      return {
        ...base,
        annotations: {
          lampField: {
            subtype: 'Widget',
            ft: 'Tx',
            fieldName: 'lamp_location',
            rect: [48, 600, 320, 622],
            tu: 'Strasse und Hausnummer der defekten Lampe',
          },
        },
      }
    },
    where(res) {
      return { object: res.containers.formEl.object, path: res.containers.formEl.path + '/Lang' }
    },
  })

  // 11-005 Pair 2: Widget /TU inside Form element with no /Lang when Catalog omits /Lang
  cases.push({
    id: '11-005-widget-tu-no-lang',
    condition: '11-005',
    control: false,
    mechanism: 'Form structure element wrapping a Widget with /TU has no /Lang in a document omitting Catalog /Lang',
    repair: 'structure',
    alsoTriggers: [
      { condition: '11-006', reason: 'Validators requiring Catalog /Lang for metadata may also report 11-006.' },
    ],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'The Form structure element explicitly sets /Lang en-GB for the field /TU tooltip.',
    whyFail: 'Neither Catalog nor the Form structure element specifies /Lang for the field /TU tooltip.',
    readerImpactPass: 'A screen reader speaks the form field prompt in English.',
    readerImpactFail: 'A screen reader has no declared language for the form field prompt.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Borough of Larkfield',
        title: 'Allotment waiting list request',
        lang: 'en-GB',
        intro: ['Enter your preferred plot site below to join the annual waiting list.'],
        extraBlocks: [
          { id: 'lbl', lines: ['Preferred site:'], x: 48, y: 635, size: 12, lead: 17, font: 'B', color: 'ink' },
        ],
        extraNodes: {
          lblP: { role: 'P', kids: ['@lbl'], lang: 'en-GB' },
          formEl: { role: 'Form', kids: ['!siteField'], ...(fail ? {} : { lang: 'en-GB' }) },
        },
        extraDocKids: ['lblP', 'formEl'],
      })
      base.nodes.mast.lang = 'en-GB'
      base.nodes.title.lang = 'en-GB'
      base.nodes.intro.lang = 'en-GB'
      return {
        ...base,
        catalogLang: null,
        xmpXml: buildXmpPacket({ titleLangs: [['en-GB', base.title]], dcLanguage: 'en-GB' }),
        annotations: {
          siteField: {
            subtype: 'Widget',
            ft: 'Tx',
            fieldName: 'preferred_site',
            rect: [48, 600, 320, 622],
            tu: 'Name of your preferred allotment site',
          },
        },
      }
    },
    where(res) {
      return { object: res.containers.formEl.object, path: res.containers.formEl.path + '/Lang' }
    },
  })

  // 11-005 Inapplicable boundary: Document with no form fields
  cases.push({
    id: '11-005-inapplicable-no-forms',
    condition: '11-005',
    control: false,
    expected: 'inapplicable',
    mechanism: 'Document has no AcroForm or Widget annotations, so form-field /TU language checks do not apply',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyInapplicable: 'The document contains no interactive form fields.',
    readerImpactInapplicable: 'none directly',
    build() {
      return makeBaseNotice({
        place: 'Gemeinde Birkenhof',
        title: 'Öffnungszeiten Schwimmbad',
        lang: 'de-CH',
        intro: ['Das Freibad ist bei gutem Wetter täglich von 9 bis 20 Uhr geöffnet.'],
      })
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/AcroForm' }
    },
  })

  // 11-006 Pair 1: Catalog omits /Lang and XMP dc:title uses only x-default
  cases.push({
    id: '11-006-no-catalog-lang',
    condition: '11-006',
    control: false,
    mechanism: 'Catalog omits /Lang while XMP dc:title carries only x-default and body elements set /Lang individually',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Catalog /Lang is set to de-CH, supplying the natural language for document metadata.',
    whyFail: 'Catalog omits /Lang and XMP dc:title uses only xml:lang="x-default", so metadata language cannot be determined.',
    readerImpactPass: 'Assistive technology can pronounce the document title using German rules.',
    readerImpactFail: 'Assistive technology cannot determine the natural language of the document title and metadata.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Gemeinde Riedenberg',
        title: 'Abstimmungsergebnisse im Überblick',
        lang: 'de-CH',
        intro: ['Die amtlichen Ergebnisse hängen ab Sonntagabend im Schaukasten aus.'],
      })
      base.nodes.document.lang = 'de-CH'
      return {
        ...base,
        catalogLang: fail ? null : 'de-CH',
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Lang' }
    },
  })

  // 11-006 Pair 2: Catalog sets /Lang to empty string () with x-default XMP
  cases.push({
    id: '11-006-empty-catalog-lang',
    condition: '11-006',
    control: false,
    mechanism: 'Catalog /Lang is an empty string () while XMP dc:title uses x-default and Document structure element sets /Lang',
    repair: 'metadata',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Catalog /Lang is set to fr-CH for document metadata.',
    whyFail: 'Catalog /Lang is an empty string (), explicitly marking document metadata language as unknown.',
    readerImpactPass: 'Assistive technology pronounces document metadata in French.',
    readerImpactFail: 'Assistive technology receives an unknown language marker for document metadata.',
    build(fail) {
      const base = makeBaseNotice({
        place: 'Commune de Haut-Rive',
        title: 'Calendrier des collectes',
        lang: 'fr-CH',
        intro: ['Le calendrier annuel est distribué dans toutes les boîtes aux lettres.'],
      })
      base.nodes.document.lang = 'fr-CH'
      return {
        ...base,
        catalogLang: fail ? '' : 'fr-CH',
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Lang' }
    },
  })

  // Hard control 1 for Checkpoint 11: Indirect UTF-16BE Catalog /Lang + nested overrides + marked-content /Lang
  cases.push({
    id: 'control-11-indirect-hex-and-mc-lang',
    condition: '11-001',
    control: true,
    expected: 'pass',
    mechanism: 'Indirect UTF-16BE hex /Lang on Catalog, indirect /Lang on nested Sect, and /Lang on marked-content sequence',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: false,
    ambiguityReason: null,
    whyPass: 'Catalog /Lang resolves through an indirect UTF-16BE hex string, and nested elements/marked-content sequences carry valid /Lang values.',
    readerImpactPass: 'Screen readers switch cleanly between German, French, and English passages.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Riedenberg',
        title: 'Mehrsprachige Information',
        lang: 'de-CH',
        intro: ['Die Gemeindeverwaltung informiert in mehreren Sprachen.'],
        extraBlocks: [
          { id: 'fr-p', lines: ['Le guichet accueille aussi le public en français.'], x: 48, y: 635, size: 12, lead: 17, font: 'R', color: 'ink' },
          { id: 'en-p', lines: ['Visitor passes are issued at reception.'], x: 48, y: 605, size: 12, lead: 17, font: 'R', color: 'ink', mcLang: 'en-GB' },
        ],
        extraNodes: {
          sectFr: { role: 'Sect', kids: ['frP'], lang: 'fr-CH', indirectLang: true },
          frP: { role: 'P', kids: ['@fr-p'] },
          enP: { role: 'P', kids: ['@en-p'] },
        },
        extraDocKids: ['sectFr', 'enP'],
      })
      return {
        ...base,
        indirectCatalogLang: true,
        catalogLangHex: true,
      }
    },
    where(res) {
      return { object: res.objects.catalog, path: 'Catalog/Lang' }
    },
  })

  // Hard control 2 for Checkpoint 11: No Catalog /Lang, but Document element + XMP xml:lang + dc:language cover all text & metadata
  cases.push({
    id: 'control-11-doc-element-lang-without-catalog',
    condition: '11-001',
    control: true,
    expected: 'pass',
    mechanism: 'Catalog omits /Lang, while Document structure element sets /Lang de-CH and XMP carries explicit xml:lang="de-CH" and dc:language',
    repair: 'structure',
    alsoTriggers: [],
    ambiguous: true,
    ambiguityReason: 'ISO 32000-1 allows structure-level /Lang inheritance for page content and XMP xml:lang for metadata, though some strict PDF/UA-1 checkers also demand Catalog /Lang.',
    whyPass: 'Every text run inherits /Lang de-CH from the root Document structure element and XMP metadata declares de-CH explicitly.',
    readerImpactPass: 'Screen readers inherit de-CH from the Document structure element for all page content.',
    build() {
      const base = makeBaseNotice({
        place: 'Gemeinde Riedenberg',
        title: 'Öffnungszeiten Werkhof',
        lang: 'de-CH',
        intro: ['Der Werkhof nimmt Sperrgut jeweils am Mittwochvormittag entgegen.'],
      })
      base.nodes.document.lang = 'de-CH'
      return {
        ...base,
        catalogLang: null,
        xmpXml: buildXmpPacket({ titleLangs: [['de-CH', base.title]], dcLanguage: 'de-CH' }),
      }
    },
    where(res) {
      return { object: res.containers.document.object, path: res.containers.document.path + '/Lang' }
    },
  })

  return cases
}
