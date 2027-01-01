// Annotation conditions. Wave 1 covers 28-002, 28-004, 28-016; wave 2 adds 28-003, 28-005,
// 28-006, 28-007, 28-010, 28-011, 28-012, 28-013 (media-clip and printer-mark cases are in
// cases/media-objects.mjs).
// Contract per file: build() -> {bytes, loc}; check(T, entry) verifies the planted property in the
// parsed file itself; pairDelta declares the only objects allowed to differ inside a pair.
import {nm, ref, str, astr} from '../lib/core.mjs'
import {notice, commentIcon, pinIcon, squareIcon} from '../lib/notice.mjs'

function reviewNote(doc, page, {id = 'note', structure = 'annot', inTree = true, contents, subtype = 'Text',
  wrapperAlt, iconName = 'Comment'}) {
  const ap = commentIcon(doc)
  const rec = doc.annot(page, id, {
    subtype, rect: [432, 570, 448, 586], ap,
    contents, iconName, nmName: 'vermerk-1', border: [0, 0, 0],
  })
  if (inTree) {
    const role = structure === 'annot' ? 'Annot' : 'P'
    doc.node('tag-' + id, role, ['!' + id], wrapperAlt ? {alt: wrapperAlt} : {})
    doc.nodes.get('document').kids.push('tag-' + id)
  }
  return rec
}

function attachment(doc, page, {id, omitF = false, omitUF = false, f, uf, bytes}) {
  const {specObj} = doc.embeddedFile(null, {f, uf, bytes, omitF, omitUF})
  doc.noteLoc('FS-' + id, specObj)
  const ap = pinIcon(doc)
  doc.annot(page, id, {
    subtype: 'FileAttachment', rect: [420, 540, 432, 554], ap, iconName: 'PushPin',
    nmName: 'anlage-1',
    contents: 'Anlage mit den Öffnungszeiten des Wertstoffhofs.',
    extra: {FS: ref(specObj)},
  })
  doc.node('tag-' + id, 'Annot', ['!' + id], {alt: 'Anlage: Öffnungszeiten des Wertstoffhofs als Textdatei.'})
  doc.nodes.get('document').kids.push('tag-' + id)
  return specObj
}

// ---- wave 2 helpers ------------------------------------------------------
function textField(doc, page, {id, rect, tu, name = 'feld-1', wrapRole = 'Form', inTree = true, wrapperAlt}) {
  const [x0, y0, x1, y1] = rect
  const w = x1 - x0, h = y1 - y0
  const ap = doc.appearance([0, 0, w, h],
    '0.98 0.99 0.985 rg 0 0 ' + w + ' ' + h + ' re f\n0.027 0.314 0.349 RG 0.75 w 0.5 0.5 ' + (w - 1) + ' ' + (h - 1) + ' re S')
  const extra = {FT: nm('Tx'), T: str(name), V: str(''), DA: astr('/Helv 0 Tf 0 g'), MK: {}, BS: {W: 1, S: nm('S')}}
  if (tu !== undefined) extra.TU = str(tu)
  doc.annot(page, id, {subtype: 'Widget', rect, ap, nmName: id, extra, widgetField: true})
  if (inTree) {
    doc.node('tag-' + id, wrapRole, ['!' + id], wrapperAlt ? {alt: wrapperAlt} : {})
  }
  return 'tag-' + id
}

function checkBox(doc, page, {id, rect, tu, name = 'option-1', inTree = true}) {
  const [x0, y0, x1, y1] = rect
  const w = x1 - x0, h = y1 - y0
  const box = '0.98 0.99 0.985 rg 0 0 ' + w + ' ' + h + ' re f\n0.027 0.314 0.349 RG 0.75 w 0.5 0.5 ' + (w - 1) + ' ' + (h - 1) + ' re S'
  const tick = '0.027 0.314 0.349 RG 1.2 w 2 2 m ' + (w - 2) + ' ' + (h - 2) + ' l ' + (w - 2) + ' 2 m 2 ' + (h - 2) + ' l S'
  const on = doc.appearance([0, 0, w, h], box + '\n' + tick)
  const off = doc.appearance([0, 0, w, h], box)
  const extra = {FT: nm('Btn'), T: str(name), V: nm('Off'), AS: nm('Off'), AP: {N: {Ja: ref(on), Off: ref(off)}}}
  if (tu !== undefined) extra.TU = str(tu)
  doc.annot(page, id, {subtype: 'Widget', rect, nmName: id, extra, widgetField: true})
  if (inTree) doc.node('tag-' + id, 'Form', ['!' + id])
  return 'tag-' + id
}

function simpleLink(doc, page, {id, rect, contents, wrapRole = 'Link', inTree = true, uri = null, destY = null, isMap}) {
  const extra = {}
  if (uri) extra.A = {S: nm('URI'), URI: astr(uri), ...(isMap !== undefined ? {IsMap: isMap} : {})}
  if (isMap !== undefined && !uri) extra.A = {S: nm('URI'), URI: astr('https://beispiel.invalid/amtliche-karte'), IsMap: isMap}
  doc.annot(page, id, {
    subtype: 'Link', rect, nmName: id, border: [0, 0, 0], contents,
    ...(destY !== null ? {destPage: 0, destY} : {}),
    extra,
  })
  if (inTree) doc.node('tag-' + id, wrapRole, ['!' + id])
  return 'tag-' + id
}

// paints text as a link (underline), returns the text block id and its rect-ish y
function paintLinkText(doc, page, bid, text, x, y) {
  doc.text(page, bid, text, {x, y, size: 12, font: 'R', color: 'accent'})
}

export function make() {
  const files = []
  const push = f => { files.push(f); return f }

  // ---------------------------------------------------------------- 28-002
  // A1 fail: note under P instead of Annot.
  push({
    fileId: '28-002-a', condition: '28-002', expected: 'fail', pairId: '28-002', control: false,
    mechanism: 'objr-under-p',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-002-a', place: 'Gemeinde Finkmulde', heading: 'Sperrgutabfuhr im Mai',
        intro: 'Die Abfuhr findet am zweiten Dienstag des Monats statt.',
      })
      addPara('body-1', ['Anmeldungen nimmt der Bauhof bis Freitagmittag entgegen.', 'Eine Gebühr fällt für die erste Ladung nicht an.'])
      reviewNote(doc, page, {structure: 'p', contents: 'Prüfvermerk: Abfuhrtag auf 12. Mai verschoben.'})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: loc.annotPaths.note, detail: 'OBJR hangs inside a P structure element'}),
    why: 'A visible comment annotation sits in the structure tree, but its OBJR hangs inside a P element instead of an Annot element.',
    readerImpact: 'Tools that locate annotations through Annot elements skip the note or announce it as running text.',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-note'], note: 'wrapper role P <-> Annot'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'P', 'fail file: annotation wrapper role must be P')
    },
  })

  // A2 fail: note exists on the page but is never referenced from the structure tree.
  push({
    fileId: '28-002-b', condition: '28-002', expected: 'fail', pairId: '28-002b', control: false,
    mechanism: 'not-in-tree',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-002-b', place: 'Gemeinde Talbruck', heading: 'Sperrgutabfuhr im Juni',
        intro: 'Die Abfuhr findet am zweiten Dienstag des Monats statt.',
      })
      addPara('body-1', ['Anmeldungen nimmt der Bauhof bis Freitagmittag entgegen.', 'Eine Gebühr fällt für die erste Ladung nicht an.'])
      reviewNote(doc, page, {inTree: false, contents: 'Prüfvermerk: Abfuhrtag auf 9. Juni verschoben.'})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: 'page 1 /Annots', detail: 'annotation has no StructParent and no OBJR'}),
    why: 'A visible comment annotation is stored on the page but no structure element references it.',
    readerImpact: 'Screen readers never reach the note; the reviewer comment is invisible to assistive technology.',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.annotObjects.note, note: 'annotation subtype Text <-> Popup'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), null, 'fail file: annotation must not appear in the structure tree')
      T.assertEqual(T.getObj(entry.where.object).StructParent, undefined, 'fail file: unexpected StructParent key')
    },
  })

  // A3 pass: same notice as A1, wrapper role Annot.
  push({
    fileId: '28-002-c', condition: '28-002', expected: 'pass', pairId: '28-002', control: false,
    mechanism: 'objr-under-p',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-002-c', place: 'Gemeinde Finkmulde', heading: 'Sperrgutabfuhr im Mai',
        intro: 'Die Abfuhr findet am zweiten Dienstag des Monats statt.',
      })
      addPara('body-1', ['Anmeldungen nimmt der Bauhof bis Freitagmittag entgegen.', 'Eine Gebühr fällt für die erste Ladung nicht an.'])
      reviewNote(doc, page, {structure: 'annot', contents: 'Prüfvermerk: Abfuhrtag auf 12. Mai verschoben.'})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: loc.annotPaths.note, detail: 'OBJR inside an Annot structure element'}),
    why: 'The comment annotation is nested inside an Annot structure element, as required.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-note'], note: 'wrapper role P <-> Annot'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Annot', 'pass file: annotation wrapper role must be Annot')
    },
  })

  // A4 pass control: subtype Popup (named exception); looks like an annotation lost from the tree.
  push({
    fileId: '28-002-d', condition: '28-002', expected: 'pass', pairId: '28-002b', control: true,
    mechanism: 'not-in-tree-excluded-subtype',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-002-d', place: 'Gemeinde Talbruck', heading: 'Sperrgutabfuhr im Juni',
        intro: 'Die Abfuhr findet am zweiten Dienstag des Monats statt.',
      })
      addPara('body-1', ['Anmeldungen nimmt der Bauhof bis Freitagmittag entgegen.', 'Eine Gebühr fällt für die erste Ladung nicht an.'])
      reviewNote(doc, page, {inTree: false, subtype: 'Popup', contents: 'Prüfvermerk: Abfuhrtag auf 9. Juni verschoben.'})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: 'page 1 /Annots', detail: 'Popup annotation, legitimately outside the Annot element requirement'}),
    why: 'The condition excludes Popup annotations by name, so an untagged Popup does not violate it; a checker that flags it is over-eager.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: b.annotObjects.note, note: 'annotation subtype Text <-> Popup'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/Popup', 'control: expected Popup subtype')
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), null, 'control: Popup stays outside the tree by design')
    },
  })

  // ---------------------------------------------------------------- 28-004
  // B1 fail: Text annotation under Annot, no /Contents, wrapper without Alt.
  push({
    fileId: '28-004-a', condition: '28-004', expected: 'fail', pairId: '28-004', control: false,
    mechanism: 'description-absent',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-004-a', place: 'Gemeinde Himmelsleiter', heading: 'Grünabfallannahme im Herbst',
        intro: 'Der Werkhof nimmt Grünabfälle in loser Form entgegen.',
      })
      addPara('body-1', ['Gebündelte Äste bitte zur Kante legen.', 'Grössere Mengen melden Sie telefonisch an.'])
      reviewNote(doc, page, {structure: 'annot', contents: undefined})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: loc.annotObjects.note + ' 0 R /Contents (absent)', detail: 'no Contents; wrapper element has no Alt'}),
    why: 'The comment annotation has no Contents entry and the enclosing Annot element has no Alt fallback, so the note has no description at all.',
    readerImpact: 'Assistive technology announces an empty note: a feature is present but nothing is said about it.',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.note, note: 'Contents absent <-> present'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Contents, undefined, 'fail file: Contents must be absent')
      T.assertEqual(T.elemAlt(T, entry.where.object), undefined, 'fail file: wrapper Alt must be absent')
    },
  })

  // B2 fail: Square annotation with empty Contents string, no Alt.
  push({
    fileId: '28-004-b', condition: '28-004', expected: 'fail', pairId: '28-004b', control: false,
    mechanism: 'description-empty',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-004-b', place: 'Gemeinde Kieslaterne', heading: 'Baustelle Mühleweg',
        intro: 'Der Mühleweg wird für zwei Wochen halbseitig gesperrt.',
      })
      addPara('body-1', ['Eine Umleitung ist signalisiert.', 'Anliegerinnen und Anlieger erreichen ihr Grundstück zu Fuss.'])
      const ap = doc.appearance([0, 0, 10, 10], '0.59 0.12 0.25 RG 2 w 0 0 10 10 re S')
      doc.annot(page, 'frame', {
        subtype: 'Square', rect: [300, 560, 380, 620], ap, contents: '', nmName: 'rahmen-1',
        extra: {BS: {Type: nm('Border'), W: 2}, C: [0.59, 0.12, 0.25]},
      })
      doc.node('tag-frame', 'Annot', ['!frame'])
      doc.nodes.get('document').kids.push('tag-frame')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.frame, path: loc.annotObjects.frame + ' 0 R /Contents (empty string)', detail: 'wrapper element has no Alt'}),
    why: 'The Square annotation has a Contents key, but its value is the empty string — no description is actually provided.',
    readerImpact: 'The callout is announced without any explanation of what the frame marks.',
    repair: 'content',
    ambiguous: true,
    ambiguityReason: 'The condition’s literal wording fires only when the Contents key is absent; this file has the key with an empty value. It is a fail by the intent of PDF/UA-1 7.18.1 (an empty string is not a description), but letter-strict checkers may pass it.',
    pairDelta: (a, b) => ([{object: a.annotObjects.frame, note: 'empty Contents removed'}, {object: a.nodeObjects['tag-frame'], note: 'Alt added to the wrapper'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Contents, '', 'fail file: Contents must be the empty string')
      T.assertEqual(T.elemAlt(T, entry.where.object), undefined, 'fail file: wrapper Alt must be absent')
    },
  })

  // B3 pass (twin of B1): Contents present.
  push({
    fileId: '28-004-c', condition: '28-004', expected: 'pass', pairId: '28-004', control: false,
    mechanism: 'description-absent',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-004-c', place: 'Gemeinde Himmelsleiter', heading: 'Grünabfallannahme im Herbst',
        intro: 'Der Werkhof nimmt Grünabfälle in loser Form entgegen.',
      })
      addPara('body-1', ['Gebündelte Äste bitte zur Kante legen.', 'Grössere Mengen melden Sie telefonisch an.'])
      reviewNote(doc, page, {structure: 'annot', contents: 'Vermerk: Annahme auch am letzten Oktoberwochenende.'})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: loc.annotObjects.note + ' 0 R /Contents'}),
    why: 'The comment annotation provides a Contents description.',
    readerImpact: 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.note, note: 'Contents absent <-> present'}]),
    check(T, entry) {
      T.assert(typeof T.getObj(entry.where.object).Contents === 'string' && T.getObj(entry.where.object).Contents.length > 0,
        'pass file: Contents must be a non-empty string')
    },
  })

  // B4 pass (twin of B2): description via Alt on the Annot element; Contents absent.
  push({
    fileId: '28-004-d', condition: '28-004', expected: 'pass', pairId: '28-004b', control: false,
    mechanism: 'alt-only',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-004-d', place: 'Gemeinde Kieslaterne', heading: 'Baustelle Mühleweg',
        intro: 'Der Mühleweg wird für zwei Wochen halbseitig gesperrt.',
      })
      addPara('body-1', ['Eine Umleitung ist signalisiert.', 'Anliegerinnen und Anlieger erreichen ihr Grundstück zu Fuss.'])
      const ap = doc.appearance([0, 0, 10, 10], '0.59 0.12 0.25 RG 2 w 0 0 10 10 re S')
      doc.annot(page, 'frame', {
        subtype: 'Square', rect: [300, 560, 380, 620], ap, nmName: 'rahmen-1',
        extra: {BS: {Type: nm('Border'), W: 2}, C: [0.59, 0.12, 0.25]},
      })
      doc.node('tag-frame', 'Annot', ['!frame'], {alt: 'Rahmen: Bereich der halbseitigen Sperrung im Mühleweg.'})
      doc.nodes.get('document').kids.push('tag-frame')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.nodeObjects['tag-frame'], path: loc.nodePaths['tag-frame'] + ' /Alt'}),
    why: 'The Square annotation has no Contents, but the enclosing Annot element supplies the description as Alt — either route satisfies the rule.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.annotObjects.frame, note: 'empty Contents removed'}, {object: b.nodeObjects['tag-frame'], note: 'Alt added'}]),
    check(T, entry) {
      T.assert(typeof T.getObj(entry.where.object).Alt === 'string' && T.getObj(entry.where.object).Alt.length > 0,
        'pass file: wrapper element must carry a non-empty Alt')
      const hit = T.annotationEntries.find(a => a.subtype === '/Square')
      T.assertEqual(hit.dict.Contents, undefined, 'pass file: annotation must omit Contents')
    },
  })

  // B5 control: rect completely outside the crop box; wording of the condition spares it.
  push({
    fileId: '28-004-e', condition: '28-004', expected: 'pass', pairId: null, control: true,
    mechanism: 'outside-cropbox-excluded',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-004-e', place: 'Gemeinde Brumefeuille', heading: 'Abfuhrkalender Frühling',
        intro: 'Der Kalender gilt für die Monate März bis Mai.',
      })
      addPara('body-1', ['Änderungen werden im Amtsblatt bekannt gegeben.'])
      const ap = commentIcon(doc)
      doc.annot(page, 'note', {
        subtype: 'Text', rect: [640, 860, 656, 876], ap, iconName: 'Comment', nmName: 'vermerk-1',
        border: [0, 0, 0],
      })
      doc.node('tag-note', 'Annot', ['!note'])
      doc.nodes.get('document').kids.push('tag-note')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.note, path: loc.annotObjects.note + ' 0 R /Rect (lies outside the 595x842 crop box)'}),
    why: 'The note has neither Contents nor Alt, but its rectangle lies fully outside the crop box, and the condition only applies to annotations whose rectangle is inside; a checker that flags it did not read the condition carefully.',
    readerImpact: 'none directly',
    repair: 'content',
    check(T, entry) {
      const r = T.getObj(entry.where.object).Rect
      T.assert(r[0] > 595 || r[1] > 842, 'control: rect must lie outside the crop box')
      T.assertEqual(T.getObj(entry.where.object).Contents, undefined, 'control: no Contents by design')
    },
  })

  // ---------------------------------------------------------------- 28-016
  const ANLAGE = 'Wertstoffhof Talwiesen\n\nSommeröffnung: Mittwoch 14 bis 20 Uhr, Samstag 8 bis 12 Uhr.\nWinteröffnung: Mittwoch 14 bis 18 Uhr, Samstag 9 bis 11 Uhr.\nGeschlossen an gesetzlichen Feiertagen.\n'
  // C1 fail: file specification has F but no UF.
  push({
    fileId: '28-016-a', condition: '28-016', expected: 'fail', pairId: '28-016', control: false,
    mechanism: 'filespec-uf-missing',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-016-a', place: 'Gemeinde Talwiesen', heading: 'Öffnungszeiten des Wertstoffhofs',
        intro: 'Die aktuellen Öffnungszeiten liegen als Anlage bei.',
      })
      addPara('body-1', ['Bitte beachten Sie die geänderte Abendöffnung im Winter.', 'Sondertermine werden am Infobrett angeschrieben.'])
      attachment(doc, page, {id: 'anhang', f: 'ANLAGE1.TXT', uf: 'ANLAGE1.TXT', omitUF: true, bytes: ANLAGE})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.anhang, path: 'annotation /FS file specification', detail: 'file spec carries F only'}),
    why: 'The file specification of the attachment annotation lacks the UF file name.',
    readerImpact: 'Tools that rely on the Unicode file name cannot show or open the attachment reliably across platforms.',
    repair: 'content',
    alsoTriggers: [{condition: '21-001', reason: '7.11 requires both F and UF on every embedded file specification; the same dictionary is missing UF.'}],
    pairDelta: (a, b) => ([{object: a.named['FS-anhang'], note: 'UF added to the file specification'}]),
    check(T, entry) {
      const fs = T.deref(T.getObj(entry.where.object).FS)
      T.assert(fs.F !== undefined, 'fail file: F must be present')
      T.assertEqual(fs.UF, undefined, 'fail file: UF must be absent')
    },
  })

  // C2 fail: file specification has UF but no F (different omission, different notice).
  push({
    fileId: '28-016-b', condition: '28-016', expected: 'fail', pairId: '28-016b', control: false,
    mechanism: 'filespec-f-missing',
    lang: 'fr-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-016-b', lang: 'fr-CH', place: 'Commune de Vallon-Lune', heading: 'Horaires de la déchèterie',
        intro: 'Les horaires actuels figurent dans la pièce jointe.',
      })
      addPara('body-1', ['Merci de respecter la fermeture du soir.', 'Les samedis de pointe sont affichés au portail.'])
      const {specObj} = doc.embeddedFile(null, {f: 'ANNEXE1.TXT', uf: 'annexe horaires dechèterie.txt', bytes: ANLAGE, omitF: true})
      doc.noteLoc('FS-anhang', specObj)
      const ap = pinIcon(doc)
      doc.annot(page, 'anhang', {
        subtype: 'FileAttachment', rect: [420, 540, 432, 554], ap, iconName: 'PushPin',
        nmName: 'annexe-1', contents: 'Annexe contenant les horaires de la déchèterie.',
        extra: {FS: ref(specObj)},
      })
      doc.node('tag-anhang', 'Annot', ['!anhang'], {alt: 'Annexe : horaires de la déchèterie en fichier texte.'})
      doc.nodes.get('document').kids.push('tag-anhang')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.anhang, path: 'annotation /FS file specification', detail: 'file spec carries UF only'}),
    why: 'The file specification of the attachment annotation lacks the legacy F file name.',
    readerImpact: 'Strict readers that look only for F treat the attachment as unnamed.',
    repair: 'content',
    alsoTriggers: [{condition: '21-001', reason: '7.11 requires both F and UF on the same dictionary; here F is missing.'}],
    pairDelta: (a, b) => ([{object: a.named['FS-anhang'], note: 'F added to the file specification'}]),
    check(T, entry) {
      const fs = T.deref(T.getObj(entry.where.object).FS)
      T.assertEqual(fs.F, undefined, 'fail file: F must be absent')
      T.assert(fs.UF !== undefined, 'fail file: UF must be present')
    },
  })

  // C3 pass (twin of C1): both F and UF present.
  push({
    fileId: '28-016-c', condition: '28-016', expected: 'pass', pairId: '28-016', control: false,
    mechanism: 'filespec-uf-missing',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-016-c', place: 'Gemeinde Talwiesen', heading: 'Öffnungszeiten des Wertstoffhofs',
        intro: 'Die aktuellen Öffnungszeiten liegen als Anlage bei.',
      })
      addPara('body-1', ['Bitte beachten Sie die geänderte Abendöffnung im Winter.', 'Sondertermine werden am Infobrett angeschrieben.'])
      attachment(doc, page, {id: 'anhang', f: 'ANLAGE1.TXT', uf: 'ANLAGE1.TXT', bytes: ANLAGE})
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.anhang, path: 'annotation /FS file specification', detail: 'file spec carries F and UF'}),
    why: 'The attachment annotation’s file specification carries both the F and the UF name.',
    readerImpact: 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.named['FS-anhang'], note: 'UF added to the file specification'}]),
    check(T, entry) {
      const fs = T.deref(T.getObj(entry.where.object).FS)
      T.assert(fs.F !== undefined && fs.UF !== undefined, 'pass file: both F and UF must be present')
    },
  })

  // C4 pass (twin of C2): both F and UF, different values on purpose.
  push({
    fileId: '28-016-d', condition: '28-016', expected: 'pass', pairId: '28-016b', control: true,
    mechanism: 'filespec-both-differ',
    lang: 'fr-CH',
    build() {
      const {doc, page, addPara} = notice({
        id: '28-016-d', lang: 'fr-CH', place: 'Commune de Vallon-Lune', heading: 'Horaires de la déchèterie',
        intro: 'Les horaires actuels figurent dans la pièce jointe.',
      })
      addPara('body-1', ['Merci de respecter la fermeture du soir.', 'Les samedis de pointe sont affichés au portail.'])
      const {specObj} = doc.embeddedFile(null, {f: 'ANNEXE1.TXT', uf: 'annexe horaires dechèterie.txt', bytes: ANLAGE})
      doc.noteLoc('FS-anhang', specObj)
      const ap = pinIcon(doc)
      doc.annot(page, 'anhang', {
        subtype: 'FileAttachment', rect: [420, 540, 432, 554], ap, iconName: 'PushPin',
        nmName: 'annexe-1', contents: 'Annexe contenant les horaires de la déchèterie.',
        extra: {FS: ref(specObj)},
      })
      doc.node('tag-anhang', 'Annot', ['!anhang'], {alt: 'Annexe : horaires de la déchèterie en fichier texte.'})
      doc.nodes.get('document').kids.push('tag-anhang')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.anhang, path: 'annotation /FS file specification', detail: 'F (DOS-style) and UF (readable) differ on purpose'}),
    why: 'Both names are present even though they differ; the rule asks for both keys, not for equal values, so a checker must not flag the mismatch.',
    readerImpact: 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.named['FS-anhang'], note: 'F added to the file specification'}]),
    check(T, entry) {
      const fs = T.deref(T.getObj(entry.where.object).FS)
      T.assert(fs.F !== undefined && fs.UF !== undefined && fs.F !== fs.UF,
        'control: both names present and intentionally unequal')
    },
  })

  // ---------------------------------------------------------------- 28-003
  // An annotation that only paints decoration must be treated as an artifact, not as a
  // tagged annotation. Fails: a frame used as pure ornament; a highlight used as pure
  // emphasis. The twins use the annotation semantically (a reviewer's remark on content).
  const squareCase = (fileId, expected, place, heading, intro, body, rect, contents, alt, pairId, note) => push({
    fileId, condition: '28-003', expected, pairId, control: false,
    mechanism: 'decorative-frame', lang: 'de-CH', ambiguous: true,
    ambiguityReason: 'Whether an annotation is “used for visual formatting” is a content judgement; the file makes it as loud as possible (the annotation adds no authorial content, only display styling), but it still wants a human verdict.',
    build() {
      const {doc, page, addPara} = notice({id: fileId, place, heading, intro})
      addPara('body-1', body)
      const ap = squareIcon(doc)
      doc.annot(page, 'frame', {subtype: 'Square', rect, ap, contents, nmName: 'rahmen-1',
        extra: {BS: {Type: nm('Border'), W: 2}, C: [0.59, 0.12, 0.25]}})
      doc.node('tag-frame', 'Annot', ['!frame'], {alt})
      doc.nodes.get('document').kids.push('tag-frame')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.frame, path: loc.annotPaths.frame + ' (/Rect ' + JSON.stringify(rect) + ')'}),
    why: note, readerImpact: expected === 'fail'
      ? 'A reader hears a meaningless “frame” announcement in the notice flow; the decoration pretends to be information.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.frame, note: 'Contents/Rect change (styling-only frame becomes a targeted note)'}, {object: a.nodeObjects['tag-frame'], note: 'Alt updated on the wrapper'}]),
    check(T, entry) {
      T.assertDeepEqual(T.getObj(entry.where.object).Rect, rect, 'frame rect mismatch')
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Annot', 'frame must sit under Annot')
    },
  })
  squareCase('28-003-a', 'fail', 'Gemeinde Nebelkirchen', 'Festzug am Erntetag',
    'Der Festzug startet um 14 Uhr am Dorfplatz.',
    ['Die Strecke führt über die Kirchgasse zum Schulhaus.', 'Anmeldungen von Wagen nimmt das Festkomitee entgegen.'],
    [40, 700, 555, 800], 'Rahmen um den Kopf des Merkblatts', 'Rahmen um den Kopf des Merkblatts.',
    '28-003', 'The Square annotation exists only to draw a decorative frame around the masthead, yet it is tagged as an Annot with a Contents note — used for looks, not tagged by its decorative semantic function.')
  squareCase('28-003-c', 'pass', 'Gemeinde Nebelkirchen', 'Festzug am Erntetag',
    'Der Festzug startet um 14 Uhr am Dorfplatz.',
    ['Die Strecke führt über die Kirchgasse zum Schulhaus.', 'Anmeldungen von Wagen nimmt das Festkomitee entgegen.'],
    [44, 596, 306, 616], 'Änderung: Die Strecke endet jetzt am Schulhaus, nicht am Dorfplatz.', 'Änderungsvermerk: Strecke endet am Schulhaus.',
    '28-003', 'The Square annotation marks the section whose route changed and its Contents says why — the annotation is used semantically.')

  // 28-003 second mechanism: Highlight used as pure emphasis vs. used as a true review mark.
  const highlightCase = (fileId, expected, quad, rect, contents, alt, note) => push({
    fileId, condition: '28-003', expected, pairId: '28-003h', control: false,
    mechanism: 'decorative-highlight', lang: 'fr-CH', ambiguous: true,
    ambiguityReason: 'Emphasis versus review marking is a judgement call; the fail side paints styling only, the pass side anchors a real remark to content. Human verdict intended.',
    build() {
      const {doc, page, addPara} = notice({id: fileId, lang: 'fr-CH', place: 'Commune de Brumefeuille',
        heading: 'Fête du quartier Brévans', intro: 'La fête aura lieu le premier samedi de septembre.'})
      addPara('body-1', ['Les stands ouvrent à 10 h sur la place communale.', 'Inscriptions au secrétariat jusqu’au 15 août.'])
      doc.annot(page, 'souligne', {subtype: 'Highlight', rect, contents, nmName: 'marque-1',
        extra: {QuadPoints: quad, C: [0.95, 0.85, 0.2]}})
      doc.node('tag-souligne', 'Annot', ['!souligne'], {alt})
      doc.nodes.get('document').kids.push('tag-souligne')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.souligne, path: loc.annotPaths.souligne}),
    why: note, readerImpact: expected === 'fail'
      ? 'The screen reader meets a “highlight” that carries no information; the emphasis is visual only.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.souligne, note: 'Rect/QuadPoints/Contents change (emphasis becomes an anchored remark)'}, {object: a.nodeObjects['tag-souligne'], note: 'Alt updated on the wrapper'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/Highlight', 'expected Highlight subtype')
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Annot', 'highlight must sit under Annot')
    },
  })
  highlightCase('28-003-b', 'fail', [40, 716, 300, 716, 40, 744, 300, 744], [40, 716, 300, 744],
    'Titre en évidence', 'Surlignage décoratif du titre.',
    'The Highlight annotation covers the title purely to add a coloured emphasis stripe; it carries no remark.')
  highlightCase('28-003-d', 'pass', [44, 596, 216, 596, 44, 616, 216, 616], [44, 596, 216, 616],
    'Attention: la date limite a été avancée au 15 août (ancien: 31 août).', 'Remarque: date limite avancée au 15 août.',
    'The Highlight anchors an actual reviewer remark about the deadline change; this is its semantic function.')

  // ---------------------------------------------------------------- 28-005
  push({
    fileId: '28-005-a', condition: '28-005', expected: 'fail', pairId: '28-005', control: false,
    mechanism: 'tu-absent', lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: '28-005-a', place: 'Gemeinde Kirchmoos', heading: 'Anmeldung Hundehaltung'})
      addPara('body-1', ['Melden Sie die Haltung innert 10 Tagen an.', 'Name und Vorname der halterischen Person:'])
      textField(doc, page, {id: 'name', rect: [250, 566, 470, 584], tu: undefined, name: 'haltername'})
      doc.nodes.get('document').kids.push('tag-name')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.name, path: 'widget field /TU (absent); enclosing Form element has no /Alt'}),
    why: 'The text field has neither a TU accessible name nor an Alt description on its Form structure element.',
    readerImpact: 'The field is announced as an unnamed edit box; the purpose “Name und Vorname” is lost.',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.name, note: '/TU added'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).TU, undefined, 'fail: TU must be absent')
      T.assertEqual(T.elemAlt(T, entry.where.object), undefined, 'fail: Form element has no Alt')
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Form', 'widget must be inside Form')
    },
  })
  push({
    fileId: '28-005-c', condition: '28-005', expected: 'pass', pairId: '28-005', control: false,
    mechanism: 'tu-absent', lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: '28-005-c', place: 'Gemeinde Kirchmoos', heading: 'Anmeldung Hundehaltung'})
      addPara('body-1', ['Melden Sie die Haltung innert 10 Tagen an.', 'Name und Vorname der halterischen Person:'])
      textField(doc, page, {id: 'name', rect: [250, 566, 470, 584], tu: 'Name und Vorname der halterischen Person', name: 'haltername'})
      doc.nodes.get('document').kids.push('tag-name')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.name, path: 'widget field /TU'}),
    why: 'The text field provides its accessible name in TU.',
    readerImpact: 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.name, note: '/TU added'}]),
    check(T, entry) {
      T.assert(typeof T.getObj(entry.where.object).TU === 'string' && T.getObj(entry.where.object).TU.length > 0, 'pass: TU must be set')
    },
  })
  push({
    fileId: '28-005-b', condition: '28-005', expected: 'fail', pairId: '28-005b', control: false,
    mechanism: 'tu-empty', lang: 'de-CH',
    ambiguous: true,
    ambiguityReason: 'TU is present but empty; the condition’s letter asks for a TU key, while its sense requires a usable name. Treated as fail by intent; letter-strict checkers may pass it.',
    build() {
      const {doc, page, addPara} = notice({id: '28-005-b', place: 'Gemeinde Finkmulde', heading: 'Bewilligung Marktstand'})
      addPara('body-1', ['Für den Wochenmarkt gelten folgende Bedingungen.', 'Ich bestätige die Platzordnung:'])
      checkBox(doc, page, {id: 'ok', rect: [250, 565, 264, 579], tu: '', name: 'platzordnung'})
      doc.nodes.get('document').kids.push('tag-ok')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.ok, path: 'widget field /TU (empty string); enclosing Form element has no /Alt'}),
    why: 'The checkbox has a TU key, but it is the empty string — no accessible name is actually provided.',
    readerImpact: 'The checkbox announces with a blank name; the confirmation it guards is invisible.',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.ok, note: 'empty TU removed'}, {object: a.nodeObjects['tag-ok'], note: 'Alt added to the Form element'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).TU, '', 'fail: TU must be the empty string')
      T.assertEqual(T.elemAlt(T, entry.where.object), undefined, 'fail: Form element has no Alt')
    },
  })
  push({
    fileId: '28-005-d', condition: '28-005', expected: 'pass', pairId: '28-005b', control: false,
    mechanism: 'alt-only-field', lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: '28-005-d', place: 'Gemeinde Finkmulde', heading: 'Bewilligung Marktstand'})
      addPara('body-1', ['Für den Wochenmarkt gelten folgende Bedingungen.', 'Ich bestätige die Platzordnung:'])
      checkBox(doc, page, {id: 'ok', rect: [250, 565, 264, 579], tu: undefined, name: 'platzordnung'})
      doc.nodes.get('document').kids.push('tag-ok')
      doc.nodes.get('tag-ok').alt = 'Kontrollfeld: Ich bestätige die Platzordnung.'
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.nodeObjects['tag-ok'], path: loc.nodePaths['tag-ok'] + ' /Alt'}),
    why: 'The checkbox has no TU, but the enclosing Form element supplies the accessible name as Alt — either route satisfies the rule.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.annotObjects.ok, note: 'empty TU removed'}, {object: a.nodeObjects['tag-ok'], note: 'Alt added to the Form element'}]),
    check(T, entry) {
      T.assert(typeof T.getObj(entry.where.object).Alt === 'string' && T.getObj(entry.where.object).Alt.length > 0, 'pass: Form element must carry a non-empty Alt')
    },
  })
  push({
    fileId: '28-005-e', condition: '28-005', expected: 'inapplicable', pairId: null, control: false,
    mechanism: 'no-form-fields', lang: 'de-CH', boundary: 'document without any form fields',
    build() {
      const {doc, addPara} = notice({id: '28-005-e', place: 'Gemeinde Talbruck', heading: 'Radwege im Sommer'})
      addPara('body-1', ['Mehrere Feldwege werden instand gestellt.', 'Die Arbeiten dauern bis Ende August.'])
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: null, path: 'document contains no form fields'}),
    why: 'Without form fields the condition cannot fire; present as a boundary case for checkers that flag the absence of forms.',
    readerImpact: 'none directly',
    repair: 'source-only',
    check(T, entry) {
      T.assertEqual(T.root.AcroForm, undefined, 'boundary: no AcroForm expected')
    },
  })

  // ---------------------------------------------------------------- 28-006
  const vendorCase = (fileId, expected, {structure, contents, alt, pairId, mechanism, note, alsoTriggers}) => push({
    fileId, condition: '28-006', expected, pairId, control: false, mechanism, lang: 'de-CH',
    ambiguous: expected === 'pass',
    ambiguityReason: expected === 'pass'
      ? '28-006 is conditional: it fails only an undefined subtype that does not meet 7.18.1. A reading of PDF/UA-1 that forbids non-ISO subtypes outright would fail these files too; the corpus follows the conditional Matterhorn reading.'
      : null,
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Himmelsleiter', heading: 'Änderung der Abfuhrtermine'})
      addPara('body-1', ['Die Abfuhr im Quartier Mühle erfolgt neu am Mittwoch.'])
      const ap = commentIcon(doc)
      doc.annot(page, 'marker', {subtype: 'StickyNote', rect: [430, 585, 446, 601], ap, contents, nmName: 'mark-1', border: [0, 0, 0]})
      doc.node('tag-marker', structure === 'annot' ? 'Annot' : 'P', ['!marker'], alt ? {alt} : {})
      doc.nodes.get('document').kids.push('tag-marker')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.marker, path: loc.annotPaths.marker + ' (/Subtype /StickyNote)'}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'Software sees an annotation whose role and content it cannot resolve; depending on the reader it is called “annotation” without any role or text.'
      : 'none directly',
    repair: 'structure',
    alsoTriggers,
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-marker'], note: 'wrapper role P <-> Annot'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/StickyNote', 'expected vendor subtype')
      const role = T.parentRoleOfAnnot(T, entry.where.object)
      T.assertEqual(role, structure === 'annot' ? 'Annot' : 'P', 'wrapper role mismatch')
      if (mechanism === 'vendor-subtype-no-description' && expected === 'fail') {
        T.assertEqual(T.getObj(entry.where.object).Contents, undefined, 'fail: Contents must be absent')
        T.assertEqual(T.elemAlt(T, entry.where.object), undefined, 'fail: wrapper must have no Alt')
      }
    },
  })
  vendorCase('28-006-a', 'fail', {
    structure: 'p', contents: 'Neuer Termin gilt ab nächster Woche.', pairId: '28-006',
    mechanism: 'vendor-subtype-wrong-nesting',
    note: 'The annotation has a subtype that ISO 32000 does not define, and it is not nested in an Annot element, so it does not meet the 7.18.1 requirements.',
    alsoTriggers: [{condition: '28-002', reason: 'the missing Annot nesting is independently the same violation that 28-002 covers; declared rather than pretended away.'}],
  })
  vendorCase('28-006-c', 'pass', {
    structure: 'annot', contents: 'Neuer Termin gilt ab nächster Woche.', pairId: '28-006',
    mechanism: 'vendor-subtype-wrong-nesting',
    note: 'The undefined subtype is nested in an Annot element and described, satisfying the requirements of 7.18.1, so the conditional 28-006 failure does not apply.',
    alsoTriggers: [],
  })
  vendorCase('28-006-b', 'fail', {
    structure: 'annot', contents: undefined, pairId: '28-006b',
    mechanism: 'vendor-subtype-no-description',
    note: 'The undefined subtype is correctly nested, but it has neither a Contents description nor an Alt on its Annot element, so it still misses 7.18.1.',
    alsoTriggers: [{condition: '28-004', reason: 'the missing description is independently the 28-004 failure; the file ships both by construction.'}],
  })
  // d: twin of b with Alt on the wrapper.
  push({
    fileId: '28-006-d', condition: '28-006', expected: 'pass', pairId: '28-006b', control: false,
    mechanism: 'vendor-subtype-no-description', lang: 'de-CH',
    ambiguous: true,
    ambiguityReason: 'Same conditional reading as 28-006-c: the corpus passes files that meet 7.18.1 even though their subtype is vendor-defined.',
    build() {
      const {doc, page, addPara} = notice({id: '28-006-d', place: 'Gemeinde Himmelsleiter', heading: 'Änderung der Abfuhrtermine'})
      addPara('body-1', ['Die Abfuhr im Quartier Mühle erfolgt neu am Mittwoch.'])
      const ap = commentIcon(doc)
      doc.annot(page, 'marker', {subtype: 'StickyNote', rect: [430, 585, 446, 601], ap, nmName: 'mark-1', border: [0, 0, 0]})
      doc.node('tag-marker', 'Annot', ['!marker'], {alt: 'Hinweis des Amtes: neuer Abfuhrtermin mitteilen.'})
      doc.nodes.get('document').kids.push('tag-marker')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.nodeObjects['tag-marker'], path: loc.nodePaths['tag-marker'] + ' /Alt'}),
    why: 'The undefined subtype is nested in Annot and described through Alt on the enclosing element — 7.18.1 is met, so 28-006 does not fail.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-marker'], note: 'Alt added to the Annot element'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).S, '/Annot', 'wrapper element expected')
      T.assert(typeof T.getObj(entry.where.object).Alt === 'string' && T.getObj(entry.where.object).Alt.length > 0, 'pass: Alt required')
    },
  })

  // ---------------------------------------------------------------- 28-007
  const trap = (fileId, expected, {subtype, flags, pairId, control, note}) => push({
    fileId, condition: '28-007', expected, pairId, control, mechanism: flags === 6 ? 'trapnet-hidden' : 'trapnet-visible',
    lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Kieslaterne', heading: 'Drucksache Einwohnerjournal'})
      addPara('body-1', ['Das Journal erscheint vierzehntäglich.', 'Inserate nimmt das Gemeindeamt bis Donnerstag entgegen.'])
      const ap = doc.appearance([0, 0, 24, 24],
        '0.255 0.31 0.34 RG 0.5 w 0 0 m 24 24 l S 24 0 m 0 24 l S 12 2 m 22 12 l 12 22 l 2 12 l h S')
      doc.annot(page, 'netz', {
        subtype, rect: [500, 700, 524, 724], ap, flags, nmName: 'prepress-1',
        contents: 'Passermarke der Druckerei für den Falzplan.',
        extra: subtype === 'TrapNet' ? {Version: [1, 0], AnnotStates: [nm('Girod'), nm('Keller')]} : {Subj: nm('Einfügung')},
      })
      doc.node('tag-netz', 'Annot', ['!netz'])
      doc.nodes.get('document').kids.push('tag-netz')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.netz, path: loc.annotObjects.netz + ' 0 R /Subtype'}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'Prepress artefacts leak into the accessibility layer as unexplained annotations.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.netz, note: 'Subtype TrapNet <-> Caret (and its extra entries)'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/' + subtype, 'subtype mismatch')
      T.assertEqual(T.getObj(entry.where.object).F, flags, 'flags mismatch')
    },
  })
  trap('28-007-a', 'fail', {subtype: 'TrapNet', flags: 4, pairId: '28-007', control: false,
    note: 'A TrapNet annotation exists on the page; prepress trap data has no place in a document meant for readers.'})
  trap('28-007-c', 'pass', {subtype: 'Caret', flags: 4, pairId: '28-007', control: true,
    note: 'Same marks, same placement, same tree position — but the annotation is a Caret, not a TrapNet; only the subtype differs, so a checker must not pattern-match on appearance.'})
  trap('28-007-b', 'fail', {subtype: 'TrapNet', flags: 6, pairId: '28-007b', control: false,
    note: 'The TrapNet annotation is hidden (hidden bit set); it still exists in the file, and the condition is about existence, not visibility. Single mechanism, context varied.'})
  trap('28-007-d', 'pass', {subtype: 'Caret', flags: 6, pairId: '28-007b', control: false,
    note: 'Hidden Caret annotation in the same position; the hidden flag does not change the subtype, and Caret is a permitted annotation.'})

  // ---------------------------------------------------------------- 28-010
  push({
    fileId: '28-010-a', condition: '28-010', expected: 'fail', pairId: '28-010', control: false,
    mechanism: 'widget-under-p', lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: '28-010-a', place: 'Gemeinde Finkmulde', heading: 'Meldung Wasseranschluss'})
      addPara('body-1', ['Der Anschluss wird nach Eingang geprüft.', 'Strasse und Hausnummer:'])
      textField(doc, page, {id: 'adresse', rect: [180, 566, 470, 584], tu: 'Strasse und Hausnummer', name: 'adresse', wrapRole: 'P'})
      doc.nodes.get('document').kids.push('tag-adresse')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.adresse, path: loc.annotPaths.adresse, detail: 'OBJR sits inside a P element'}),
    why: 'The widget annotation is nested in an ordinary paragraph instead of a Form structure element.',
    readerImpact: 'Form navigation skips the field or announces it as part of running text.',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-adresse'], note: 'wrapper role P <-> Form'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'P', 'fail: widget must be under P here')
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/Widget', 'expected widget')
    },
  })
  push({
    fileId: '28-010-c', condition: '28-010', expected: 'pass', pairId: '28-010', control: false,
    mechanism: 'widget-under-p', lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: '28-010-c', place: 'Gemeinde Finkmulde', heading: 'Meldung Wasseranschluss'})
      addPara('body-1', ['Der Anschluss wird nach Eingang geprüft.', 'Strasse und Hausnummer:'])
      textField(doc, page, {id: 'adresse', rect: [180, 566, 470, 584], tu: 'Strasse und Hausnummer', name: 'adresse', wrapRole: 'Form'})
      doc.nodes.get('document').kids.push('tag-adresse')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.adresse, path: loc.annotPaths.adresse, detail: 'OBJR sits inside a Form element'}),
    why: 'The widget is nested inside a Form structure element, as required.',
    readerImpact: 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects['tag-adresse'], note: 'wrapper role P <-> Form'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Form', 'pass: widget must be under Form')
    },
  })
  const twoWidget = (fileId, expected) => {
    const base = {
      fileId, condition: '28-010', expected, pairId: '28-010b', control: false,
      mechanism: 'widget-not-referenced', lang: 'de-CH',
      build() {
        const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Talbruck', heading: 'Gesuch Baubewilligung'})
        addPara('body-1', ['Das Gesuch ist vollständig einzureichen.', 'Name der Bauherrschaft:'])
        textField(doc, page, {id: 'bauherr', rect: [180, 596, 470, 614], tu: 'Name der Bauherrschaft', name: 'bauherr', wrapRole: 'Form'})
        doc.node('form-block', 'Div', ['tag-bauherr', 'tag-kenntnis'])
        addPara('body-2', ['Ich habe die Bauordnung zur Kenntnis genommen:'])
        checkBox(doc, page, {id: 'kenntnis', rect: [320, 505, 334, 519], tu: 'Kenntnisnahme der Bauordnung', name: 'kenntnis', inTree: false})
        // Same skeleton in both members: the Form element for the checkbox exists in both
        // files; only its K array and the annotation's StructParent differ.
        doc.node('tag-kenntnis', 'Form', expected === 'pass' ? ['!kenntnis'] : [])
        doc.nodes.get('document').kids.push('form-block')
        const {bytes, loc} = doc.finish()
        return {bytes, loc}
      },
      where: loc => ({object: loc.annotObjects.kenntnis, path: expected === 'fail' ? 'page /Annots (no structure reference)' : loc.annotPaths.kenntnis}),
      why: expected === 'fail'
        ? 'The text field is correctly nested in a Form element, but the checkbox next to it never receives an OBJR anywhere in the structure tree.'
        : 'Both widgets are nested inside Form structure elements.',
      readerImpact: expected === 'fail'
        ? 'The confirmation checkbox is unreachable by keyboard and screen reader.'
        : 'none directly',
      repair: 'structure',
      pairDelta: (a, b) => ([
        {object: a.nodeObjects['tag-kenntnis'], note: 'checkbox OBJR added to its Form element'},
        {object: a.annotObjects.kenntnis, note: 'StructParent added'},
        {object: a.objects.ParentTree, note: 'ParentTree gains the checkbox entry'},
        {object: a.objects.StructTreeRoot, note: 'ParentTreeNextKey grows by one'},
      ]),
      check(T, entry) {
        const role = T.parentRoleOfAnnot(T, entry.where.object)
        if (expected === 'fail') T.assertEqual(role, null, 'fail: checkbox must not be in the tree')
        else T.assertEqual(role, 'Form', 'pass: checkbox must be under Form')
        const nameRole = T.parentRoleOfAnnot(T, T.annotationEntries.find(x => x.dict.T === 'bauherr').object)
        T.assertEqual(nameRole, 'Form', 'the text field must stay properly nested in both files')
      },
    }
    return push(base)
  }
  twoWidget('28-010-b', 'fail')
  twoWidget('28-010-d', 'pass')
  push({
    fileId: '28-010-e', condition: '28-010', expected: 'inapplicable', pairId: null, control: false,
    mechanism: 'no-widgets', lang: 'de-CH', boundary: 'document without widget annotations',
    build() {
      const {doc, addPara} = notice({id: '28-010-e', place: 'Gemeinde Kieslaterne', heading: 'Hochwassermeldeplan'})
      addPara('body-1', ['Die Sirenenprobe findet am ersten Mittwoch statt.', 'Weitere Signale sind im Merkblatt erklärt.'])
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: null, path: 'document contains no widget annotations'}),
    why: 'Without widgets the Form-nesting question does not arise; boundary case for over-eager checkers.',
    readerImpact: 'none directly',
    repair: 'source-only',
    check(T, entry) {
      T.assertEqual(T.annotationEntries.filter(a => a.subtype === '/Widget').length, 0, 'boundary: no widgets expected')
    },
  })

  // ---------------------------------------------------------------- 28-011
  const linkNest = (fileId, expected, role, pairId, mechanism, note) => push({
    fileId, condition: '28-011', expected, pairId, control: false, mechanism, lang: 'de-CH',
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Himmelsleiter', heading: 'Online-Dienst Passbestellung'})
      addPara('body-1', 'Der Pass kann neu online bestellt werden.')
      paintLinkText(doc, page, 'linktext', 'Zur Bestellplattform der Gemeinde', 48, 585)
      doc.draw(page, null, '0.027 0.314 0.349 RG 0.75 w 48 580 m 220 580 l S', {artifact: {type: 'Layout'}})
      simpleLink(doc, page, {id: 'verweis', rect: [48, 578, 224, 592], contents: 'Link zur Bestellplattform der Gemeinde (externer Dienst)', destY: 300, wrapRole: role, inTree: false})
      doc.node('wrap', role, ['@linktext', '!verweis'])
      doc.nodes.get('document').kids.push('wrap')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.verweis, path: loc.annotPaths.verweis}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'The link is announced as ordinary text or as a note; activating it by voice or keyboard navigation misses it.'
      : 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => ([{object: a.nodeObjects.wrap, note: 'wrapper role ' + role + ' <-> Link'}]),
    check(T, entry) {
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), role, 'wrapper role mismatch')
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/Link', 'expected Link subtype')
    },
  })
  linkNest('28-011-a', 'fail', 'P', '28-011', 'link-under-p',
    'The link annotation is nested in a P element together with its text; nowhere does a Link element exist for it.')
  linkNest('28-011-c', 'pass', 'Link', '28-011', 'link-under-p',
    'The link annotation and its anchor text live inside a Link structure element.')
  linkNest('28-011-b', 'fail', 'Annot', '28-011b', 'link-under-annot',
    'The link annotation is nested in an Annot element — the element type an author would choose after reading only 28-002, but link annotations require a Link element. Different wrong parent, same condition.')
  linkNest('28-011-d', 'pass', 'Link', '28-011b', 'link-under-annot',
    'The link annotation and its anchor text live inside a Link structure element.')
  push({
    fileId: '28-011-e', condition: '28-011', expected: 'inapplicable', pairId: null, control: false,
    mechanism: 'no-links', lang: 'de-CH', boundary: 'document without link annotations',
    build() {
      const {doc, addPara} = notice({id: '28-011-e', place: 'Gemeinde Talwiesen', heading: 'Stimmlokal Schützenhaus'})
      addPara('body-1', ['Das Stimmlokal ist ab 7 Uhr geöffnet.', 'Rollstuhlgängiger Zugang über die Rampe links.'])
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: null, path: 'document contains no link annotations'}),
    why: 'Without link annotations the Link-nesting question does not arise.',
    readerImpact: 'none directly',
    repair: 'source-only',
    check(T, entry) {
      T.assertEqual(T.annotationEntries.filter(a => a.subtype === '/Link').length, 0, 'boundary: no links expected')
    },
  })

  // ---------------------------------------------------------------- 28-012
  const linkContents = (fileId, expected, contents, pairId, mechanism, ambiguous, note) => push({
    fileId, condition: '28-012', expected, pairId, control: false, mechanism, lang: 'fr-CH',
    ...(ambiguous ? {ambiguous: true, ambiguityReason: 'Contents exists but is empty; most readers treat an empty string as missing. Fail by intent, letter-tolerant checkers may pass it.'} : {}),
    build() {
      const {doc, page, addPara} = notice({id: fileId, lang: 'fr-CH', place: 'Commune de Vallon-Lune', heading: 'Plateforme citoyenne'})
      addPara('body-1', 'La plateforme permet de suivre les demandes en ligne.')
      paintLinkText(doc, page, 'linktext', 'Suivi des demandes en ligne', 48, 585)
      doc.draw(page, null, '0.027 0.314 0.349 RG 0.75 w 48 580 m 180 580 l S', {artifact: {type: 'Layout'}})
      simpleLink(doc, page, {id: 'lien', rect: [48, 578, 184, 592], contents, uri: 'https://demandes.citoyen-brume.example', wrapRole: 'Link', inTree: false})
      doc.node('wrap', 'Link', ['@linktext', '!lien'])
      doc.nodes.get('document').kids.push('wrap')
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.lien, path: loc.annotObjects.lien + ' 0 R /Contents'}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'The screen reader says “link” and nothing else; the destination purpose is unknown.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.lien, note: 'Contents changed'}]),
    check(T, entry) {
      T.assertEqual(T.getObj(entry.where.object).Contents, contents === undefined ? undefined : contents, 'Contents mismatch')
      T.assertEqual(T.parentRoleOfAnnot(T, entry.where.object), 'Link', 'link must sit inside Link')
    },
  })
  linkContents('28-012-a', 'fail', undefined, '28-012', 'contents-absent', false,
    'The link annotation is correctly nested but has no Contents description at all.')
  linkContents('28-012-c', 'pass', 'Lien vers le suivi en ligne des demandes (portail citoyen de la commune)', '28-012', 'contents-absent', false,
    'The link annotation explains its destination in Contents.')
  linkContents('28-012-b', 'fail', '', '28-012b', 'contents-empty', true,
    'The link annotation has a Contents key, but it is the empty string.')
  linkContents('28-012-d', 'pass', 'Lien vers le portail de suivi des demandes de la commune', '28-012b', 'contents-empty', false,
    'Same nested link sporting a destination description in Contents.')
  push({
    fileId: '28-012-e', condition: '28-012', expected: 'inapplicable', pairId: null, control: false,
    mechanism: 'no-links', lang: 'fr-CH', boundary: 'document without link annotations',
    build() {
      const {doc, addPara} = notice({id: '28-012-e', lang: 'fr-CH', place: 'Commune de Merewisp', heading: 'Tri des emballages'})
      addPara('body-1', ['Les emballages en carton sont collectés le mardi.', 'Les déchets verts passent au vert le vendredi.'])
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: null, path: 'document contains no link annotations'}),
    why: 'Without link annotations the Contents question does not arise.',
    readerImpact: 'none directly',
    repair: 'source-only',
    check(T, entry) {
      T.assertEqual(T.annotationEntries.filter(a => a.subtype === '/Link').length, 0, 'boundary: no links expected')
    },
  })

  // ---------------------------------------------------------------- 28-013
  const MAP_URI = 'https://karten.amt-brume.example/lageplan'
  const isMapCase = (fileId, expected, {withAlternative, subtype, mechanism, control, note, ambiguous}) => push({
    fileId, condition: '28-013', expected, pairId: null, control, mechanism, lang: 'de-CH',
    ...(ambiguous ? {ambiguous: true, ambiguityReason: ambiguous} : {}),
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Brumefeuille', heading: 'Lageplan Sammelstelle Schurfmoos'})
      addPara('body-1', 'Die Sammelstelle liegt zwischen der Schule und dem Weiher.')
      doc.draw(page, 'lagekarte', [
        '0.919 0.961 0.956 rg 60 420 220 130 re f',
        '0.72 0.81 0.81 RG 0.75 w 60 420 220 130 re S',
        '0.72 0.81 0.81 RG 0.5 w 60 475 m 280 475 l S 60 500 m 280 500 l S 140 420 m 140 550 l S 210 420 m 210 550 l S',
        '0.59 0.12 0.25 rg 172 468 16 16 re f',
      ].join('\n'), {span: true})
      doc.node('karte', 'Figure', ['@lagekarte'], {alt: 'Karte: Schurfmoos mit Sammelstelle (rotes Quadrat) zwischen Schule und Weiher.'})
      doc.nodes.get('document').kids.push('karte')
      simpleLink(doc, page, {
        id: 'kartenlink', rect: [60, 420, 280, 550],
        contents: 'Interaktive Karte der Sammelstelle Schurfmoos auf dem kommunalen Kartenportal',
        uri: MAP_URI, isMap: fileId === '28-013-d' ? false : true, wrapRole: 'Link', inTree: false,
      })
      doc.node('wrap', 'Link', ['!kartenlink'])
      doc.nodes.get('document').kids.push('wrap')
      if (withAlternative) {
        addPara('alt-1', 'Die Sammelstelle finden Sie auch schriftlich: Schurfmoosweg 4, neben dem Schulhaus, 100 m vor dem Weiher.')
        paintLinkText(doc, page, 'alt-link', 'Textbeschrieb der Lage im Wochenplan', 48, 405)
        simpleLink(doc, page, {
          id: 'altlink', rect: [48, 398, 240, 412], contents: 'Textbeschrieb der Lage der Sammelstelle Schurfmoos',
          uri: 'https://amtsblatt.amt-brume.example/lage-text', wrapRole: 'Link', inTree: false,
        })
        doc.node('wrapalt', 'Link', ['@alt-link', '!altlink'])
        doc.nodes.get('document').kids.push('wrapalt')
      }
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.kartenlink, path: loc.annotObjects.kartenlink + ' 0 R /A (URI action with /IsMap)'}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'Clicking a map area sends raw coordinates to a server; without an alternative the feature is unusable without a pointing device.'
      : 'none directly',
    repair: 'content',
    ...(expected === 'pass' && !control ? {} : {}),
    check(T, entry) {
      const action = T.getObj(entry.where.object).A
      T.assert(action && action.S === '/URI', 'URI action expected')
      if (fileId === '28-013-d') T.assertEqual(action.IsMap, false, 'control: IsMap must be false here')
      else T.assertEqual(action.IsMap, true, 'IsMap must be true in the examined files')
    },
    ...(expected === 'pass' && fileId === '28-013-c' ? {
      check(T, entry) {
        const action = T.getObj(entry.where.object).A
        T.assertEqual(action.IsMap, true, 'IsMap must be true here')
        T.assert(T.annotationEntries.filter(a => a.subtype === '/Link').length >= 2, 'pass: an alternative tagged link must exist in the document')
      },
    } : {}),
  })
  isMapCase('28-013-a', 'fail', {mechanism: 'ismap-no-alternative', control: false,
    note: 'The map link is a server-side image map (IsMap true) and the document offers no equivalent way to use it.',
    ambiguous: 'Whether “the functionality is provided in some other way” is partly judged by the reader; here the file contains no alternative at all, which is the strongest possible fail shape.'})
  isMapCase('28-013-b', 'fail', {mechanism: 'ismap-on-figure-no-alternative', control: false,
    note: 'Same server-side image map, second context: the IsMap link covers a drawn map figure instead of a plain text area; still no alternative anywhere in the file.',
    ambiguous: 'Same judgement note as 28-013-a; context varied, single underlying mechanism (IsMap true without an alternative).'})
  isMapCase('28-013-c', 'pass', {mechanism: 'alternative-provided', control: false, withAlternative: true,
    note: 'The server-side image map remains, but the document also provides the same information as tagged text plus a regular tagged link, so the functionality is otherwise provided.'})
  isMapCase('28-013-d', 'pass', {mechanism: 'ismap-explicit-false', control: true,
    note: 'The link’s action dictionary carries IsMap explicitly as false; a naive checker that pattern-matches the key name will raise a false alarm, a careful one checks the value.'})

  return files
}
