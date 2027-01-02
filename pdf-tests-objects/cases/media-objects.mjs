// Media clips (28-014, 28-015) and printer's marks (28-017, 28-018).
// Media payloads are honest: tiny PCM WAV tones generated here; nothing auto-plays —
// the Rendition action fires only when a user activates the Screen annotation's poster.
import {nm, ref, str, astr} from '../lib/core.mjs'
import {notice} from '../lib/notice.mjs'
import {wavTone} from '../lib/media.mjs'

// Play-poster appearance for Screen annotations (48x36).
function poster(doc) {
  return doc.appearance([0, 0, 48, 36], [
    '0.08 0.10 0.12 rg 0 0 48 36 re f',
    '0.919 0.961 0.956 rg 19 10 m 19 26 l 33 18 l h f',
    '0.72 0.81 0.81 RG 0.75 w 0.5 0.5 47 35 re S',
  ].join('\n'))
}

// Crop-mark / registration-mark appearance for PrinterMark annotations.
function printerMark(doc, paintWrapper) {
  const marks = [
    '0.255 0.31 0.34 RG 0.5 w',
    '0 20 m 20 20 l S 28 28 m 28 4 l S 28 28 m 4 28 l S',
    '14 10 m 14 4 l 20 10 l 14 16 l 8 10 l h S', // small register cross
  ].join('\n')
  const ap = doc.appearance([0, 0, 32, 32], paintWrapper ? paintWrapper(marks) : marks)
  return ap
}

function clipDoc(fileId, {place, heading, intro, body, ct, alt, selector}) {
  const {doc, page, addPara} = notice({id: fileId, place, heading, intro})
  addPara('body-1', body)
  const bytes = wavTone()
  const {specObj} = doc.embeddedFile(null, {f: 'ton-1.wav', uf: 'ton-hinweis.wav', bytes, subtype: 'audio#2Fx-wav'})
  const mcd = {
    Type: nm('MediaClip'), S: nm('MCD'), D: ref(specObj),
    P: {TF: astr('TEMPACCESS')},
    MH: {BE: {C: false}},
  }
  if (ct !== undefined) mcd.CT = astr(ct)
  if (alt !== undefined) mcd.Alt = [astr('de-CH'), str(alt)] // language and text pairs, ISO 32000-1 table 274
  const clip = {Type: nm('Rendition'), S: nm('MR'), N: str('Kurzer Hinweiston der Gemeinde'), C: mcd}
  const rendition = selector
    ? {Type: nm('Rendition'), S: nm('SR'), R: [clip]}
    : clip
  const ap = poster(doc)
  const klang = doc.annot(page, 'klang', {
    subtype: 'Screen', rect: [300, 540, 348, 576], ap, nmName: 'ton-1',
    contents: 'Kurzer Hinweiston zu den Sommeröffnungszeiten (Wiedergabe nur nach Aktivierung).',
    extra: {
      A: {S: nm('Rendition'), OP: 0, ...(selector ? {} : {}), R: rendition},
    },
  })
  klang.extra.A.AN = ref(klang.object) // required when OP is present
  doc.node('tag-klang', 'Annot', ['!klang'], {alt: 'Hinweiston der Gemeinde (Video/Audio, nur nach Klick).'})
  doc.nodes.get('document').kids.push('tag-klang')
  return doc
}

function clipChecks(T, entry, {selector}) {
  const a = T.getObj(entry.where.object)
  T.assertEqual(a.Subtype, '/Screen', 'expected Screen annotation')
  const action = a.A
  T.assertEqual(action.S, '/Rendition', 'rendition action expected')
  const rendition = selector ? action.R.R[0] : action.R
  T.assertEqual(rendition.S, '/MR', 'media rendition expected')
  return rendition.C
}

export function make() {
  const files = []
  const push = f => { files.push(f); return f }
  const clipWhere = loc => ({object: loc.annotObjects.klang, path: 'annotation /A /R /C (media clip data dictionary)'})
  const CT = 'audio/x-wav'
  const ALT = 'Ansage des Bauamts: verkürzte Öffnung am ersten Samstag im Juli.'

  // ---------------------------------------------------------------- 28-014
  const clipCT = (fileId, expected, {ct, selector, pairId}) => push({
    fileId, condition: '28-014', expected, pairId, control: false,
    mechanism: selector ? 'ct-missing-nested' : 'ct-missing', lang: 'de-CH',
    build() {
      const doc = clipDoc(fileId, {
        place: 'Gemeinde Talwiesen', heading: 'Sommeröffnung der Verwaltung',
        intro: 'Im Sommer gelten verkürzte Abendzeiten.',
        body: ['Der Hinweiston meldet die geänderten Zeiten per Klick.', 'Schriftlich finden Sie sie im Amtsblatt.'],
        ct, alt: ALT, selector,
      })
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: clipWhere,
    why: expected === 'fail'
      ? (selector
        ? 'The content type is present on none of the clip dictionaries — the only media clip data dictionary lives inside a selector rendition, where a shallow checker never looks, and it lacks CT.'
        : 'The media clip data dictionary behind the screen annotation has no CT content-type entry, so the player cannot tell what kind of clip it is asked to play.')
      : (selector
        ? 'The selector rendition’s inner media clip data dictionary carries a CT content type.'
        : 'The media clip data dictionary carries a CT content type.'),
    readerImpact: expected === 'fail'
      ? 'Playback software refuses or misplays the clip; assistive tooling cannot classify the media.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.klang, note: 'CT added to the media clip data dictionary' + (selector ? ' (nested in the selector)' : '')}]),
    check(T, entry) {
      const c = clipChecks(T, entry, {selector})
      if (expected === 'fail') T.assertEqual(c.CT, undefined, 'fail: CT must be absent')
      else T.assertEqual(c.CT, CT, 'pass: CT must be ' + CT)
    },
  })
  clipCT('28-014-a', 'fail', {ct: undefined, selector: false, pairId: '28-014'})
  clipCT('28-014-c', 'pass', {ct: CT, selector: false, pairId: '28-014'})
  clipCT('28-014-b', 'fail', {ct: undefined, selector: true, pairId: '28-014b'})
  clipCT('28-014-d', 'pass', {ct: CT, selector: true, pairId: '28-014b'})

  // ---------------------------------------------------------------- 28-015
  const clipAlt = (fileId, expected, {alt, selector, pairId}) => push({
    fileId, condition: '28-015', expected, pairId, control: false,
    mechanism: selector ? 'alt-missing-nested' : 'alt-missing', lang: 'de-CH',
    build() {
      const doc = clipDoc(fileId, {
        place: 'Gemeinde Finkmulde', heading: 'Notfallmeldung per Ton',
        intro: 'Der Meldekanal ist während des Unterhalts kurz per Ton erklärt.',
        body: ['Der Ton sagt die alternative Rufnummer an.', 'Bei Störungen gilt das schriftliche Prozedere.'],
        ct: CT, alt, selector,
      })
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: clipWhere,
    why: expected === 'fail'
      ? (selector
        ? 'The alternate description is missing on the media clip data dictionary, hidden inside a selector rendition for extra depth.'
        : 'The media clip data dictionary has no Alt alternate description, so nothing names the clip for users who cannot hear it.')
      : (selector
        ? 'The selector rendition’s inner media clip data dictionary provides an Alt description.'
        : 'The media clip data dictionary provides an Alt description of the clip.'),
    readerImpact: expected === 'fail'
      ? 'Users who cannot play the audio learn that a clip exists but not what it says.'
      : 'none directly',
    repair: 'content',
    pairDelta: (a, b) => ([{object: a.annotObjects.klang, note: 'Alt added to the media clip data dictionary' + (selector ? ' (nested in the selector)' : '')}]),
    check(T, entry) {
      const c = clipChecks(T, entry, {selector})
      if (expected === 'fail') T.assertEqual(c.Alt, undefined, 'fail: Alt must be absent')
      else T.assert(Array.isArray(c.Alt) && c.Alt.length === 2 && c.Alt[1].length > 0, 'pass: Alt description required')
    },
  })
  clipAlt('28-015-a', 'fail', {alt: undefined, selector: false, pairId: '28-015'})
  clipAlt('28-015-c', 'pass', {alt: ALT, selector: false, pairId: '28-015'})
  clipAlt('28-015-b', 'fail', {alt: undefined, selector: true, pairId: '28-015b'})
  clipAlt('28-015-d', 'pass', {alt: ALT, selector: true, pairId: '28-015b'})

  // ---------------------------------------------------------------- 28-017
  const PM_CONTENTS = 'Passer- und Schnittmarke der Druckerei für den Falzplan des zweiten Bogens.'
  const pm17 = (fileId, expected, {target, rect, pairId, control, detail, note, deltaNote}) => push({
    fileId, condition: '28-017', expected, pairId, control, lang: 'de-CH',
    mechanism: target === 'document' ? 'printermark-in-tree-root' : 'printermark-in-tree-element',
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Kieslaterne', heading: 'Drucksache Einwohnerjournal'})
      addPara('body-1', ['Das Journal erscheint vierzehntäglich.', 'Inserate nimmt das Gemeindeamt bis Donnerstag entgegen.'])
      const ap = printerMark(doc)
      doc.annot(page, 'marke', {
        subtype: 'PrinterMark', rect, ap, nmName: 'druckmarke-1', contents: PM_CONTENTS,
      })
      if (target === 'element') doc.nodes.get('body-1').kids.push('!marke') // inline OBJR inside an existing P
      else if (target === 'document') doc.nodes.get('document').kids.push('!marke') // inline OBJR at the root
      // target === 'none': annotation stays in /Annots only
      const {bytes, loc} = doc.finish()
      return {bytes, loc}
    },
    where: loc => ({object: loc.annotObjects.marke, path: target === 'none' ? 'page /Annots (no structure reference)' : loc.annotPaths.marke, detail}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'Print-shop machinery appears in the reader’s document flow as if it were content.'
      : 'none directly',
    repair: 'structure',
    pairDelta: (a, b) => {
      const host = target === 'element' ? a.nodeObjects['body-1'] : a.nodeObjects.document
      const out = [
        {object: host, note: deltaNote + ' (host element K)'},
        {object: a.annotObjects.marke, note: 'StructParent added/removed' + (control ? '; rect also moves outside the crop box' : '')},
        {object: a.objects.ParentTree, note: 'ParentTree entry for the annotation'},
        {object: a.objects.StructTreeRoot, note: 'ParentTreeNextKey'},
      ]
      return out
    },
    check(T, entry) {
      const role = T.parentRoleOfAnnot(T, entry.where.object)
      if (expected === 'fail') T.assert(role !== null, 'fail: printermark must be inside the logical structure')
      else T.assertEqual(role, null, 'pass: printermark must stay outside the structure tree')
      T.assertEqual(T.getObj(entry.where.object).Subtype, '/PrinterMark', 'expected PrinterMark subtype')
    },
  })
  pm17('28-017-a', 'fail', {target: 'element', rect: [520, 30, 552, 62], pairId: '28-017', control: false,
    detail: 'PrinterMark nested in an existing paragraph element',
    note: 'The printer’s mark is part of the logical structure (inline OBJR inside a paragraph), where it has no business.',
    deltaNote: 'inline OBJR removed from the paragraph element'})
  pm17('28-017-c', 'pass', {target: 'none', rect: [520, 30, 552, 62], pairId: '28-017', control: false,
    detail: 'PrinterMark present on the page, outside the tree',
    note: 'The printer’s mark sits on the page but is kept out of the logical structure, as the rule wants.',
    deltaNote: 'inline OBJR removed from the paragraph element'})
  pm17('28-017-b', 'fail', {target: 'document', rect: [520, 30, 552, 62], pairId: '28-017b', control: false,
    detail: 'PrinterMark referenced directly under the Document element',
    note: 'The printer’s mark is anchored at the very root of the structure tree. Same condition, second placement: not nested in a wrong element but dangling at the top level.',
    deltaNote: 'inline OBJR removed from the Document element'})
  pm17('28-017-d', 'pass', {target: 'none', rect: [560, 850, 612, 892], pairId: '28-017b', control: true,
    detail: 'PrinterMark bleeds off the crop box and stays out of the tree',
    note: 'The mark hangs completely off the page edge (typical prepress behaviour) and stays out of the tree; a checker that flags off-page annotations has not read the PrintMark clause.',
    deltaNote: 'inline OBJR removed from the Document element'})

  // ---------------------------------------------------------------- 28-018
  const PM_PAINT = '0.255 0.31 0.34 RG 0.5 w 0 20 m 20 20 l S 28 28 m 28 4 l S 28 28 m 4 28 l S'
  const pm18 = (fileId, expected, {wrap, pairId, control, mechanism, note}) => push({
    fileId, condition: '28-018', expected, pairId, control, lang: 'de-CH', mechanism,
    build() {
      const {doc, page, addPara} = notice({id: fileId, place: 'Gemeinde Himmelsleiter', heading: 'Drucksache Amtsblatt Ost'})
      addPara('body-1', ['Das Amtsblatt erscheint wöchentlich.', 'Anzeigen schliessen am Dienstagmittag.'])
      let ap = null
      if (wrap !== 'none') {
        const inner = wrap === 'raw' ? PM_PAINT
          : wrap === 'artifact' ? '/Artifact << /Type /Pagination >> BDC\n' + PM_PAINT + '\nEMC'
          : '/Span << /MCID 0 >> BDC\n' + PM_PAINT + '\nEMC'
        ap = printerMark(doc, () => inner)
        if (wrap === 'span') {
          // The appearance stream carries its own StructParents entry; its MCID resolves
          // to the existing paragraph through parentExtra — the mark is presented as
          // REAL CONTENT of the notice.
          const attrs = {StructParents: 40}
          const pdf = doc.pdf
          pdf.objects[ap] = {...pdf.objects[ap], value: {...pdf.objects[ap].value, ...attrs}}
        }
      }
      doc.annot(page, 'marke', {
        subtype: 'PrinterMark', rect: [520, 30, 552, 62], ap, nmName: 'druckmarke-1', contents: PM_CONTENTS,
      })
      // not referenced in the structure tree: 28-017 stays clean here
      const {bytes, loc} = doc.finish({
        ...(wrap === 'span' ? {parentExtra: [{key: 40, node: 'body-1'}]} : {}),
      })
      loc.named.AP = ap
      return {bytes, loc}
    },
    where: loc => ({object: wrap === 'none' ? loc.annotObjects.marke : loc.named.AP, path: wrap === 'none'
      ? 'PrinterMark annotation has no appearance stream at all'
      : 'appearance stream of the PrinterMark annotation'}),
    why: note,
    readerImpact: expected === 'fail'
      ? 'The printer’s mark is exposed as part of the notice’s content: reader software reads the crop marks aloud as text-positioned marks.'
      : 'none directly',
    repair: 'content',
    pairDelta: wrap === 'raw'
      ? (a, b) => ([{object: a.named.AP, note: 'appearance stream wrapped in an Artifact marked-content sequence'}])
      : null,
    check(T, entry) {
      const annot = T.annotationEntries.find(x => x.subtype === '/PrinterMark')
      if (wrap === 'none') {
        T.assertEqual(annot.dict.AP, undefined, 'boundary-pass: no appearance stream expected')
        return
      }
      const stream = T.getStream(annot.dict.AP.N).toString('latin1')
      if (wrap === 'raw') {
        T.assert(!/\b(BDC|BMC|EMC)\b/.test(stream), 'fail: appearance must contain no marked content at all')
      } else if (wrap === 'span') {
        T.assert(stream.includes('/Span << /MCID 0 >> BDC'), 'fail: appearance must be tagged as real content')
        T.assertEqual(T.getObj(annot.dict.AP.N).StructParents, 40, 'fail: appearance StructParents must resolve key 40')
      } else if (wrap === 'artifact') {
        T.assert(stream.includes('/Artifact << /Type /Pagination >> BDC'), 'pass: appearance must be wrapped as pagination artifact')
      }
    },
  })
  pm18('28-018-a', 'fail', {wrap: 'raw', pairId: '28-018', control: false, mechanism: 'ap-unmarked',
    note: 'The PrinterMark appearance stream contains bare drawing operators with no marked-content wrapper, so the mark is not identified as an artifact.'})
  pm18('28-018-c', 'pass', {wrap: 'artifact', pairId: '28-018', control: false, mechanism: 'ap-unmarked',
    note: 'The PrinterMark appearance stream is fully wrapped in an Artifact sequence of type Pagination — exactly what the rule asks for.'})
  pm18('28-018-b', 'fail', {wrap: 'span', pairId: null, control: false, mechanism: 'ap-tagged-real-content',
    note: 'The PrinterMark appearance is not merely unmarked; it is tagged as real content (its MCID resolves to a paragraph via a StructParents entry on the form). Stronger failure than the plain omission.'})
  pm18('28-018-d', 'pass', {wrap: 'none', pairId: null, control: true, mechanism: 'no-appearance',
    note: 'The PrinterMark has no appearance stream at all, so there is nothing to mark as an artifact; the condition about appearance streams cannot fail. A checker that demands marked content here is inventing a requirement.'})

  return files
}
