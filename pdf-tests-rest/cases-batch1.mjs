// Batch 1: Matterhorn Protocol 1.1 conditions 19-003, 19-004, 28-008.
import {
  PdfDoc,
  appendSecondPage,
  makeNotice,
  makeRef,
  pdfAsciiHex,
  pdfLiteral,
  rebuildIdTree,
} from './pdf-edit.mjs'

function makeBasePage2({ lang, place, title, bodyLines, extraSetup, roleMap = null }) {
  const n = makeNotice({ lang, place, title, roleMap })
  if (bodyLines) n.add(n.para('p2-body', bodyLines, 48, 660))
  if (extraSetup) extraSetup(n)
  return n.renderBase().bytes
}

export function batch1Cases() {
  const list = []

  // =========================================================================
  // 19-003: ID entry of the <Note> tag is not present (UA1:7.9-2)
  // =========================================================================

  // Pair 1: Direct standard /Note element missing /ID
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Talbach',
        title: 'Parkordnung im Dorfkern',
      })
      n.add(n.para('intro', ['Für Kurzzeitparkplätze gilt eine maximale Dauer von 90 Minuten [1].'], 48, 660))
      n.add(
        n.tag(
          'note1',
          'Note',
          n.t('note1-txt', '[1] Ausgenommen sind Fahrzeuge mit gültiger Anwohnerkarte.', 48, 590, { size: 11 }),
          { noteId: 'talbach-note-1' }
        )
      )
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const notes = doc.findStructElems(e => e['/S'] === '/Note')
      const target = notes[0]
      if (fail) {
        delete target.elem['/ID']
        rebuildIdTree(doc)
      }
      return {
        bytes: doc.serialize(),
        where: { object: target.id, path: `${target.path}/ID` },
      }
    }
    const pairId = '19-003-direct-note-id'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '19-003',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Direct standard /Note structure element on page 1 with /ID present vs omitted',
        where: res.where,
        why: fail
          ? 'The Note structure element omits the required /ID entry.'
          : 'The Note structure element carries a unique /ID entry registered in the IDTree.',
        readerImpact: fail
          ? 'Assistive technology cannot reliably link references to this footnote by its note identifier.'
          : 'Assistive technology can associate references with the footnote via its unique identifier.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Role-mapped /Footnote -> /Note on page 2, with indirect /ID in pass twin
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'fr-CH',
        place: 'Commune de Valmont',
        title: 'Collecte des déchets verts',
      })
      n1.add(n1.para('p1-intro', ['La tournée de printemps débute le premier lundi du mois.'], 48, 660))
      n1.add(n1.para('p1-next', ['Les exceptions tarifaires figurent sur la page suivante.'], 48, 625))
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)

      const buf2 = makeBasePage2({
        lang: 'fr-CH',
        place: 'Commune de Valmont',
        title: 'Exceptions tarifaires',
        roleMap: { Footnote: 'Note' },
        bodyLines: ['Les branchages liés en fagots sont repris sans supplément [1].'],
        extraSetup: n2 => {
          n2.add(
            n2.tag(
              'fn2',
              'Footnote',
              n2.t('fn2-txt', '[1] Longueur maximale de 150 cm par fagot.', 48, 590, { size: 11 }),
              { noteId: 'valmont-fn-1' }
            )
          )
        },
      })
      appendSecondPage(doc, buf2)

      const fn = doc.findStructElems(e => e['/S'] === '/Footnote')[0]
      if (fail) {
        delete fn.elem['/ID']
        rebuildIdTree(doc)
      } else {
        // Store /ID as an indirect string object to test indirect dereferencing
        const idObj = doc.add(pdfLiteral('valmont-fn-1'))
        fn.elem['/ID'] = makeRef(idObj)
        rebuildIdTree(doc)
      }
      return {
        bytes: doc.serialize(),
        where: { object: fn.id, path: `${fn.path}/ID` },
      }
    }
    const pairId = '19-003-rolemap-page2-indirect'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '19-003',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Custom /Footnote role-mapped to /Note on page 2, with indirect /ID in pass vs omitted in fail',
        where: res.where,
        why: fail
          ? 'The page-2 Footnote element maps to Note via RoleMap yet omits the required /ID entry.'
          : 'The page-2 Footnote element maps to Note via RoleMap and supplies its /ID through an indirect string object.',
        readerImpact: fail
          ? 'A screen reader following RoleMap sees a Note without an identifier to anchor references.'
          : 'Assistive technology resolves the indirect identifier on the role-mapped Note.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 19-003: indirect /ID on a nested Note + custom /StickyNote mapped to /Div (not /Note) without /ID
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Alderbrook Parish Council',
      title: 'Allotment Water Access',
      roleMap: { StickyNote: 'Div' },
    })
    n.add(n.para('intro', ['Standpipes are switched on from April through October [1].'], 48, 660))
    n.add(
      n.tag('sec1', 'Sect', [
        n.tag(
          'n1',
          'Note',
          n.t('n1-txt', '[1] Frost shutoff may occur earlier after overnight freezes.', 48, 595, { size: 11 }),
          { noteId: 'alder-1' }
        ),
        n.tag(
          'sticky',
          'StickyNote',
          n.t('sticky-txt', 'Reminder: close each tap firmly after filling watering cans.', 48, 550, { size: 11 })
        ),
      ])
    )
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const noteEl = doc.findStructElems(e => e['/S'] === '/Note')[0]
    const idObj = doc.add(pdfLiteral('alder-1'))
    noteEl.elem['/ID'] = makeRef(idObj)
    rebuildIdTree(doc)
    list.push({
      id: 'control-19-003-indirect-id-and-stickynote-div',
      pairId: null,
      condition: '19-003',
      expected: 'pass',
      control: true,
      mechanism: 'Valid nested /Note with indirect /ID alongside custom /StickyNote role-mapped to /Div without /ID',
      where: { object: noteEl.id, path: `${noteEl.path}/ID` },
      why: 'The actual Note has a valid indirect /ID while StickyNote maps to Div and therefore does not require a Note /ID.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable boundary for 19-003: document with no Note elements
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Alderbrook Parish Council',
      title: 'Village Hall Hours',
    })
    n.add(n.para('body', ['The reading room is open Tuesday to Friday from 09:00 to 17:00.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '19-003-inapplicable-no-notes',
      pairId: null,
      condition: '19-003',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no Note elements and no roles mapped to Note',
      where: { object: doc.structTreeRootId(), path: 'StructTreeRoot' },
      why: 'The document contains no Note structure elements, so 19-003 does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // =========================================================================
  // 19-004: ID entry of the <Note> tag is non-unique (UA1:7.9-2)
  // =========================================================================

  // Pair 1: Standard /Note sharing /ID with a preceding /Sect element on page 1
  // (ISO 32000-1 Table 323 requires /ID to be unique across ALL structure elements, not only among Note elements.)
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'de-CH',
        place: 'Gemeinde Buchrain-Ost',
        title: 'Gebühren für Hallenmiete',
      })
      n.add(
        n.tag('sec1', 'Sect', [
          n.para('intro', ['Vereine zahlen den Grundtarif [1], auswärtige Gruppen den Volltarif.'], 48, 660),
        ])
      )
      n.add(
        n.tag('n1', 'Note', n.t('n1-txt', '[1] Gilt für registrierte Ortsvereine.', 48, 595, { size: 11 }), {
          noteId: 'gebuehr-1',
        })
      )
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const sect = doc.findStructElems(e => e['/S'] === '/Sect')[0]
      const note = doc.findStructElems(e => e['/S'] === '/Note')[0]
      sect.elem['/ID'] = pdfLiteral('gebuehr-sec-1')
      note.elem['/ID'] = pdfLiteral(fail ? 'gebuehr-sec-1' : 'gebuehr-note-1')
      rebuildIdTree(doc)
      return {
        bytes: doc.serialize(),
        where: { object: note.id, path: `${note.path}/ID` },
      }
    }
    const pairId = '19-004-note-collides-with-sect-id'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '19-004',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Standard /Note element whose /ID collides with a non-Note /Sect element on page 1',
        where: res.where,
        why: fail
          ? 'The Note element reuses the exact /ID byte string already assigned to a Sect element, making its ID non-unique in the structure tree.'
          : 'The Note element and the Sect element carry distinct /ID byte strings.',
        readerImpact: fail
          ? 'References targeting the shared structure ID become ambiguous between the section and the footnote.'
          : 'Both the section and the footnote have unambiguous identifiers.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Cross-page collision between literal string (ref-01) on page 1 and hex string <7265662D3031> on page 2 role-mapped /Endnote -> /Note
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'en-GB',
        place: 'Northmere Water Board',
        title: 'Seasonal Meter Checks',
      })
      n1.add(n1.para('p1', ['Outdoor meters are inspected between March and May [1].'], 48, 660))
      n1.add(
        n1.tag('n1', 'Note', n1.t('n1-txt', '[1] Access gates should remain unlocked on check days.', 48, 595, { size: 11 }), {
          noteId: 'ref-01',
        })
      )
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)

      const buf2 = makeBasePage2({
        lang: 'en-GB',
        place: 'Northmere Water Board',
        title: 'Billing Adjustments',
        roleMap: { Endnote: 'Note' },
        bodyLines: ['Estimated readings are reconciled on the next quarterly statement [2].'],
        extraSetup: n2 => {
          n2.add(
            n2.tag(
              'n2',
              'Endnote',
              n2.t('n2-txt', '[2] Customers may submit a photo reading within ten days.', 48, 595, { size: 11 }),
              { noteId: 'ref-02' }
            )
          )
        },
      })
      appendSecondPage(doc, buf2)

      const note1 = doc.findStructElems(e => e['/S'] === '/Note')[0]
      const endnote = doc.findStructElems(e => e['/S'] === '/Endnote')[0]
      note1.elem['/ID'] = pdfLiteral('ref-01')
      // Hex string encoding the exact same ASCII bytes 'ref-01' vs 'ref-02'
      endnote.elem['/ID'] = pdfAsciiHex(fail ? 'ref-01' : 'ref-02')
      rebuildIdTree(doc)
      return {
        bytes: doc.serialize(),
        where: { object: endnote.id, path: `${endnote.path}/ID` },
      }
    }
    const pairId = '19-004-cross-page-hex-collision'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '19-004',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Cross-page duplicate /ID where page 1 uses literal string and page 2 role-mapped /Endnote uses matching hex string',
        where: res.where,
        why: fail
          ? 'The page-2 Endnote hex /ID decodes to the same byte sequence as the page-1 Note literal /ID.'
          : 'The page-2 Endnote hex /ID decodes to a distinct byte sequence from the page-1 Note /ID.',
        readerImpact: fail
          ? 'A compliant PDF reader decodes both identifiers to the same key, colliding the two notes.'
          : 'Both notes remain uniquely addressable across pages despite different string syntax.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 19-004: case-distinct byte strings (Note-1) vs (note-1)
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Northmere Water Board',
      title: 'Pipe Insulation Guidance',
    })
    n.add(n.para('intro', ['Refer to Note-1 and note-1 below for frost protection details.'], 48, 660))
    n.add(
      n.tag('n1', 'Note', n.t('n1-txt', 'Note-1: Lagging should be at least 19 mm thick.', 48, 595, { size: 11 }), {
        noteId: 'Note-1',
      })
    )
    n.add(
      n.tag('n2', 'Note', n.t('n2-txt', 'note-1: Outdoor taps require an internal stop valve.', 48, 560, { size: 11 }), {
        noteId: 'note-1',
      })
    )
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const notes = doc.findStructElems(e => e['/S'] === '/Note')
    notes[0].elem['/ID'] = pdfLiteral('Note-1')
    notes[1].elem['/ID'] = pdfLiteral('note-1')
    rebuildIdTree(doc)
    list.push({
      id: 'control-19-004-case-sensitive-ids',
      pairId: null,
      condition: '19-004',
      expected: 'pass',
      control: true,
      mechanism: 'Two /Note elements whose /ID byte strings differ only in ASCII letter case',
      where: { object: notes[1].id, path: `${notes[1].path}/ID` },
      why: 'PDF structure /ID values are byte strings, so (Note-1) and (note-1) are distinct identifiers.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable boundary for 19-004: no Note elements
  {
    const n = makeNotice({
      lang: 'de-CH',
      place: 'Gemeinde Buchrain-Ost',
      title: 'Öffnungszeiten Werkhof',
    })
    n.add(n.para('body', ['Der Werkhof ist mittwochs und samstags geöffnet.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    list.push({
      id: '19-004-inapplicable-no-notes',
      pairId: null,
      condition: '19-004',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Tagged document containing no Note elements',
      where: { object: doc.structTreeRootId(), path: 'StructTreeRoot' },
      why: 'No Note elements exist in the document, so 19-004 does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // =========================================================================
  // 28-008: A page containing an annotation does not contain a Tabs entry (UA1:7.18.3-1)
  // =========================================================================

  // Pair 1: Single page with Link annotation, /Tabs /S present vs omitted
  {
    const build = fail => {
      const n = makeNotice({
        lang: 'en-GB',
        place: 'Kestrel Bay Library',
        title: 'Reading Room Booking',
      })
      n.add(n.para('intro', ['Quiet study desks can be reserved one week in advance.'], 48, 660))
      const linkText = n.t('jump-txt', 'Jump to booking rules below', 48, 615, { color: 'accent', font: 'B' })
      const linkAnnot = n.annot('jump-link', {
        subtype: 'Link',
        rect: [46, 610, 235, 632],
        target: 540,
        contents: 'Jump to booking rules on this page',
      })
      n.add(n.tag('jump', 'Link', [linkText, linkAnnot]))
      n.add(n.head('rules-h', 'Booking rules', 48, 530))
      n.add(n.para('rules-p', ['Reservations lapse fifteen minutes after the booked start time.'], 48, 500))
      const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
      const pageId = doc.pageIds()[0]
      if (fail) {
        delete doc.get(pageId).value['/Tabs']
      }
      return {
        bytes: doc.serialize(),
        where: { object: pageId, path: 'Pages/Kids[0]/Tabs' },
      }
    }
    const pairId = '28-008-link-missing-tabs'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '28-008',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Single page with a Link annotation where Page dictionary /Tabs is present vs omitted',
        where: res.where,
        why: fail
          ? 'The page contains a Link annotation but omits the required /Tabs entry.'
          : 'The page containing a Link annotation declares /Tabs /S.',
        readerImpact: fail
          ? 'Keyboard users tabbing through the page may traverse annotations in an unpredictable order.'
          : 'Keyboard tabbing follows the document structure order on the page.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Pair 2: Two-page doc; Page 1 has Link + /Tabs /S; /Pages has non-inheritable decoy /Tabs /S; Page 2 has Text annot inside <Annot> and omits /Tabs
  {
    const build = fail => {
      const n1 = makeNotice({
        lang: 'fr-CH',
        place: 'Mairie de Sornex',
        title: 'Inscription au marché local',
      })
      n1.add(n1.para('p1-intro', ['Les emplacements saisonniers sont attribués par tirage.'], 48, 660))
      const lt = n1.t('p1-link-t', 'Voir les conditions en bas de page', 48, 620, { color: 'accent', font: 'B' })
      const la = n1.annot('p1-link', {
        subtype: 'Link',
        rect: [46, 615, 275, 637],
        target: 520,
        contents: 'Aller aux conditions générales sur cette page',
      })
      n1.add(n1.tag('p1-l', 'Link', [lt, la]))
      n1.add(n1.para('p1-cond', ['Les stands doivent être libérés avant 14h00.'], 48, 510))
      const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)

      const buf2 = makeBasePage2({
        lang: 'fr-CH',
        place: 'Mairie de Sornex',
        title: 'Notes du secrétariat',
        bodyLines: ['Un avis complémentaire est joint en commentaire ci-dessous.'],
        extraSetup: n2 => {
          const ta = n2.annot('p2-comment', {
            subtype: 'Text',
            rect: [48, 600, 64, 616],
            contents: 'Remise des clés dès 06h30 à la loge.',
          })
          n2.add(n2.tag('p2-annot', 'Annot', [ta]))
        },
      })
      const { page2Id } = appendSecondPage(doc, buf2)
      // Place a non-inheritable /Tabs /S decoy on the /Pages parent node in both twins
      doc.pages()['/Tabs'] = '/S'
      if (fail) {
        delete doc.get(page2Id).value['/Tabs']
      }
      return {
        bytes: doc.serialize(),
        where: { object: page2Id, path: 'Pages/Kids[1]/Tabs' },
      }
    }
    const pairId = '28-008-page2-text-annot-decoy-parent'
    for (const fail of [false, true]) {
      const res = build(fail)
      list.push({
        id: `${pairId}-${fail ? 'bad' : 'good'}`,
        pairId,
        condition: '28-008',
        expected: fail ? 'fail' : 'pass',
        control: false,
        mechanism: 'Two-page PDF with Text annotation on page 2 omitting /Tabs while /Pages carries a non-inheritable /Tabs /S decoy',
        where: res.where,
        why: fail
          ? 'Page 2 contains a Text annotation and omits /Tabs, which cannot be inherited from /Pages.'
          : 'Page 2 explicitly sets /Tabs /S on its own Page dictionary.',
        readerImpact: fail
          ? 'Keyboard navigation on page 2 is not constrained to structure order despite page 1 being configured.'
          : 'Both pages enforce structure-based keyboard tabbing.',
        alsoTriggers: [],
        ambiguous: false,
        ambiguityReason: null,
        repair: fail ? 'structure' : null,
        samePixels: true,
        bytes: res.bytes,
      })
    }
  }

  // Hard control for 28-008: Page 1 has empty /Annots [] and no /Tabs; Page 2 has Link annot and indirect /Tabs -> /S
  {
    const n1 = makeNotice({
      lang: 'en-GB',
      place: 'Kestrel Bay Library',
      title: 'Archive Access Schedule',
    })
    n1.add(n1.para('p1', ['Page one carries no annotations despite having an empty Annots array.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n1.renderBase().bytes)
    const p1Id = doc.pageIds()[0]
    delete doc.get(p1Id).value['/Tabs']
    doc.get(p1Id).value['/Annots'] = []

    const buf2 = makeBasePage2({
      lang: 'en-GB',
      place: 'Kestrel Bay Library',
      title: 'Archive Contact',
      bodyLines: ['Use the internal link below to jump to opening times.'],
      extraSetup: n2 => {
        const lt = n2.t('p2-lt', 'Opening times', 48, 610, { color: 'accent', font: 'B' })
        const la = n2.annot('p2-la', {
          subtype: 'Link',
          rect: [46, 605, 160, 627],
          target: 530,
          contents: 'Jump to archive opening times',
        })
        n2.add(n2.tag('p2-l', 'Link', [lt, la]))
        n2.add(n2.para('p2-hours', ['Open Thursdays 10:00 to 16:00.'], 48, 520))
      },
    })
    const { page2Id } = appendSecondPage(doc, buf2)
    const tabsRef = doc.add('/S')
    doc.get(page2Id).value['/Tabs'] = makeRef(tabsRef)

    list.push({
      id: 'control-28-008-empty-annots-and-indirect-tabs',
      pairId: null,
      condition: '28-008',
      expected: 'pass',
      control: true,
      mechanism: 'Page 1 has empty /Annots [] without /Tabs; Page 2 has Link annotation with indirect /Tabs reference to /S',
      where: { object: page2Id, path: 'Pages/Kids[1]/Tabs' },
      why: 'Page 1 contains zero annotations so /Tabs is not required, and page 2 resolves its indirect /Tabs reference to /S.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  // Inapplicable boundary for 28-008: page without annotations and without /Tabs
  {
    const n = makeNotice({
      lang: 'en-GB',
      place: 'Kestrel Bay Library',
      title: 'Quiet Zone Policy',
    })
    n.add(n.para('body', ['Mobile phones must remain silent throughout the upper gallery.'], 48, 660))
    const doc = PdfDoc.fromBuffer(n.renderBase().bytes)
    const p1Id = doc.pageIds()[0]
    delete doc.get(p1Id).value['/Tabs']
    list.push({
      id: '28-008-inapplicable-no-annots',
      pairId: null,
      condition: '28-008',
      expected: 'inapplicable',
      control: false,
      mechanism: 'Single-page document with no annotations and no /Tabs entry',
      where: { object: p1Id, path: 'Pages/Kids[0]' },
      why: 'The page contains no annotations, so the /Tabs requirement in 28-008 does not apply.',
      readerImpact: 'none directly',
      alsoTriggers: [],
      ambiguous: false,
      ambiguityReason: null,
      repair: null,
      bytes: doc.serialize(),
    })
  }

  return list
}
