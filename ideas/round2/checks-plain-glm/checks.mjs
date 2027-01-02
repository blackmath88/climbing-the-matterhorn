import { name as pdfName } from './reader.mjs'
// checks.mjs — the Matterhorn-condition checks. Each check inspects only the
// semantic model of the single input PDF (tags, geometry, text, colours,
// structure). No file names, no neighbouring files, no answer keys, no
// generator fingerprints, no network, no models. Each check states the
// evidence it needs and abstains when that evidence is absent.

const STOP = new Set(('und,oder,der,die,das,dem,den,des,ein,eine,the,and,for,with,from,that,this,these,those,les,des,une,' +
  'pour,dans,sur,est,sont,pas,avec,que,qui,vous,nous,leur,leurs,plus,tout,toute,tous,toutes,you,your,not,are,was,were,' +
  'have,has,will,can,must,after,before,when,where,which,been,ist,sind,für,mit,von,nach,vor,bei,sie,wir,man,aus,um,durch,' +
  'gegen,bis,auch,nur,noch,aber,wenn,dann,noch,schon,non,sans,des,del,una,para,por,con,como,son,del,los,las,elle,ils').split(','))

const QUOTE_CHARS = /^["\u201c\u201e\u00ab]/, QUOTE_END = /["\u201d\u00bb]$/

const words = t => ((t || '').toLowerCase()
  .replace(/[\u2018\u2019\u201c\u201d\u00ab\u00bb]/g, ' ')
  .split(/[^a-z0-9\u00c0-\u024f]+/)
  .filter(Boolean))
const contentWords = t => words(t).filter(w => w.length >= 4 && !STOP.has(w))
const wordCount = t => words(t).length
const isSentenceEnd = t => /[.!?]$/.test((t || '').trim())
const sentenceLike = t => wordCount(t) >= 6 && isSentenceEnd(t)
const quoteWrapped = t => QUOTE_CHARS.test((t || '').trim()) && QUOTE_END.test((t || '').trim())

const PAGE_ROLES = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'L', 'LI', 'Lbl', 'LBody', 'TD', 'TH', 'TR',
  'Table', 'THead', 'TBody', 'TFoot', 'Caption', 'Figure', 'Formula', 'Form', 'Link', 'Annot', 'Note', 'Reference',
  'BlockQuote', 'Div', 'Span', 'Sect', 'Document', 'TOC', 'TOCI', 'Index', 'NonStruct', 'Art', 'Part', 'Quote', 'Code'])

const pageOf = (model, el) => {
  if (el && el.pageNum) return el.pageNum
  if (el && el.pageObjNum) { const p = model.pages.find(p => p.objNum === el.pageObjNum); if (p) return p.index }
  return 1
}
const elPage = pageOf

const elText = el => (el && el.text) || ''
const firstLine = el => (el && el.lines && el.lines.length ? el.lines[0].text.trim() : elText(el).trim())
const boxArea = b => b ? Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]) : 0
const gapBetween = (a, b) => {
  if (!a || !b) return Infinity
  const dx = Math.max(a[0] - b[2], b[0] - a[2], 0)
  const dy = Math.max(a[1] - b[3], b[1] - a[3], 0)
  return Math.hypot(dx, dy)
}
const colorClose = (a, b) => !a || !b ? a === b : a.every((v, i) => Math.abs(v - b[i]) < 0.03)
const hueClass = c => {
  if (!c) return null
  const [r, g, b] = c
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
  if (mx - mn < 0.1 || mx < 0.15) return null // near grey or too dark to be a colour cue
  if (g > r + 0.04 && g > b + 0.04) return 'green'
  if (r > g + 0.04 && r > b + 0.04) return 'red'
  if (b > r + 0.04 && b > g + 0.04) return 'blue'
  if (r > 0.5 && g > 0.4 && b < 0.3) return 'yellow'
  return null
}
const COLOR_WORDS = {
  green: ['green', 'vert', 'grün', 'gruen', 'verde'], red: ['red', 'rouge', 'rot', 'burgundy', 'bordeaux', 'brown', 'brun', 'marron'],
  blue: ['blue', 'bleu', 'blau', 'azul'], yellow: ['yellow', 'jaune', 'gelb', 'amarillo', 'orange', 'orange'],
}
function legendPairs(text) {
  // "Green: cleared. Burgundy: access still required." → [['green','cleared'], ...]
  const out = []
  const re = /([A-Za-zà-ÿÀ-Ÿ]{3,15})\s*[:·]\s*([^.;:]{3,60})/g
  let m
  while ((m = re.exec(text))) {
    const name = m[1].toLowerCase()
    for (const [cls, list] of Object.entries(COLOR_WORDS)) {
      if (list.includes(name)) { out.push([cls, m[2].trim()]); break }
    }
  }
  return out
}

const hasFigureAncestor = el => {
  let p = el.parent
  while (p) { if (p.effRole === 'Figure' || p.role === 'Figure') return true; p = p.parent }
  return false
}
const leafTextElems = model => model.elements.filter(e => e.textRuns && e.textRuns.length)

// ---------------------------------------------------------------------------

export function runChecks(model) {
  const findings = []
  const abstained = []
  const F = (condition, object, page, why) => findings.push({ condition, object: object ?? null, page: page ?? 1, why })
  const A = (condition, why) => abstained.push({ condition, why })

  checkArtifactContent(model, F, A)
  checkPromotedArtifact(model, F, A)
  checkPaginationType(model, F, A)
  checkColorStatus(model, F, A)
  checkDocTitle(model, F, A)
  checkLanguage(model, F, A)
  checkNesting(model, F, A)
  checkCustomRoles(model, F, A)
  checkCaption(model, F, A)
  checkAltVsActual(model, F, A)
  checkFigureGroup(model, F, A)
  checkWordmark(model, F, A)
  checkHeading(model, F, A)
  checkTableHeaders(model, F, A)
  checkListFlattened(model, F, A)
  checkListNumbering(model, F, A)
  checkFigureRole(model, F, A)
  checkNumberSequence(model, F, A)
  checkPrintField(model, F, A)
  checkAnnotOrder(model, F, A)
  checkFormula(model, F, A)
  checkReference(model, F, A)
  checkNote(model, F, A)
  checkFalseTable(model, F, A)
  checkLinkBackground(model, F, A)

  return { findings, abstained }
}

// ------------------------------------------------------------- 01-002

function checkArtifactContent(model, F, A) {
  let seen = 0
  for (const art of model.artifacts) {
    const t = (art.text || '').trim()
    if (!t) continue
    seen++
    // watermark evidence: decoration-strength paint or rotated text is a
    // legitimate reason for a sentence to live in an artifact
    const paints = (art.runs || []).filter(r => r.kind === 'text' && r.color)
    if (paints.length && paints.every(r => r.color.every(c => c > 0.72))) continue
    const page = model.pages[art.page - 1]
    const mb = page ? page.mediaBox : [0, 0, 595, 842]
    const h = mb[3] - mb[1]
    const mid = art.bbox ? (art.bbox[1] + art.bbox[3]) / 2 : null
    const inMarginBand = mid === null || mid > mb[3] - h * 0.13 || mid < mb[1] + h * 0.13
    if (wordCount(t) >= 5 && isSentenceEnd(t) && !inMarginBand) {
      F('01-002', art.objNum, art.page,
        `An artifact on page ${art.page} carries the sentence "${t.slice(0, 60)}${t.length > 60 ? '…' : ''}" in the middle of the page; marked content that reads as a real instruction must stay tagged, not be demoted to an artifact.`)
    }
  }
  if (!seen) A('01-002', 'no artifact contains text; nothing to test for content demoted to artifact')
}

// ------------------------------------------------------------- 01-001

function checkPromotedArtifact(model, F, A) {
  let candidates = 0
  for (const el of model.elements) {
    if (el.effRole !== 'P' || !el.text) continue
    const t = el.text.trim()
    const page = model.pages[(elPage(model, el)) - 1]
    const mb = page ? page.mediaBox : [0, 0, 595, 842]
    const h = mb[3] - mb[1]
    const mid = el.bbox ? (el.bbox[1] + el.bbox[3]) / 2 : null
    const inMarginBand = mid !== null && (mid > mb[3] - h * 0.15 || mid < mb[1] + h * 0.15)
    const letters = /[a-zA-Zà-ÿÀ-Ÿ]/.test(t)
    const ornament = !letters && /^[•·▪‣◦*\-–—.\s]+$/.test(t)
    const bareNumber = !letters && /^\d{1,4}$/.test(t)
    const pipePage = /\|\s*\d{1,4}$/.test(t) || /^(page|seite|página|pagina|p\.)\s*\d+/i.test(t) || /^\d{1,4}\s*(\/|of|von|de|sur)\s*\d{1,4}$/i.test(t)
    if (ornament || (bareNumber && inMarginBand) || (pipePage && inMarginBand && t.length <= 45)) {
      candidates++
      F('01-001', el.objNum, elPage(model, el),
        `A paragraph on page ${elPage(model, el)} contains only "${t}" (${ornament ? 'ornament characters' : 'page-number-like text'}${inMarginBand ? ' in the page margin band' : ''}); decoration and pagination belong in artifacts, not in the content order.`)
    }
  }
  if (!candidates) A('01-001', 'no paragraph whose entire text is ornament or page-number-like; nothing promoted from artifact territory')
}

// ------------------------------------------------------------- 18-001

function checkPaginationType(model, F, A) {
  let seen = 0
  for (const art of model.artifacts) {
    const t = (art.text || '').trim()
    if (!t || !/\d/.test(t)) continue
    seen++
    const page = model.pages[art.page - 1]
    const mb = page ? page.mediaBox : [0, 0, 595, 842]
    const h = mb[3] - mb[1]
    const mid = art.bbox ? (art.bbox[1] + art.bbox[3]) / 2 : null
    const inBand = mid !== null && (mid > mb[3] - h * 0.15 || mid < mb[1] + h * 0.15)
    const paginationish = t.length <= 45 && (
      /^[\p{L}\s.\-|:]*\|\s*(seite|page|p\.)?\s*\d{1,4}$/iu.test(t) ||
      /^(seite|page|página|pagina|p\.)\s*\d{1,4}(\s*(\/|of|von|de|sur)\s*\d{1,4})?$/i.test(t) ||
      /^\d{1,4}\s*(\/|of|von|de|sur)\s*\d{1,4}$/i.test(t) ||
      /^[\p{L}\s.\-]*\d{1,4}$/.test(t))
    if (inBand && paginationish && art.type !== 'Pagination') {
      F('18-001', art.objNum, art.page,
        `"${t}" sits in the ${mid > (mb[1] + h / 2) ? 'top' : 'bottom'} margin band of page ${art.page} and looks like a header or footer, but its artifact is typed ${art.type ? '/' + art.type : 'without a type'} instead of /Pagination.`)
    }
  }
  if (!seen) A('18-001', 'no artifact with page-number-like text; header and footer classification not testable')
}

// ------------------------------------------------------------- 04-001

function checkColorStatus(model, F, A) {
  const legend = []
  for (const el of leafTextElems(model)) {
    const pairs = legendPairs(el.text)
    if (pairs.length >= 2) legend.push({ el, pairs })
  }
  if (!legend.length) { A('04-001', 'no colour legend ("Green: …, Red: …") found; colour-coded meaning not testable'); return }
  const allPairs = legend.flatMap(l => l.pairs)
  let tested = 0
  for (const el of leafTextElems(model)) {
    if (legend.some(l => l.el === el)) continue
    if (el.style && el.style.hasText && el.text && wordCount(el.text) <= 6) {
      const cls = hueClass(el.style.color)
      if (!cls) continue
      const pair = allPairs.find(([c]) => c === cls)
      if (!pair) continue
      tested++
      const statusWords = contentWords(pair[1])
      if (!statusWords.length) continue
      const own = contentWords(el.text + ' ' + (el.alt || '') + ' ' + (el.actual || ''))
      if (!statusWords.some(w => own.includes(w))) {
        F('04-001', el.objNum, elPage(model, el),
          `The short label "${el.text}" is set in a colour the legend on the page assigns the meaning "${pair[1]}", and neither the label text nor an Alt/ActualText carries that meaning; the status is conveyed by colour alone.`)
      }
    }
  }
  if (!tested) A('04-001', 'a colour legend exists, but no separately tagged short label uses a legend colour')
}

// ------------------------------------------------------------- 06-004

const GENERIC_TITLE = new Set('untitled,document,dokument,documento,doc,notice,mitteilung,annonce,page,seite,archivo,file,datei,pdf,new,empty,unbenannt,sans,titre,ohne,titel'.split(','))
function checkDocTitle(model, F, A) {
  const xmp = model.xmp && model.xmp.title
  if (!xmp || !xmp.trim()) { A('06-004', 'no XMP dc:title stored; nothing to compare against the document itself'); return }
  const tw = words(xmp)
  const significant = tw.filter(w => w.length >= 3)
  if (significant.length && significant.every(w => GENERIC_TITLE.has(w))) {
    F('06-004', null, 1, `The XMP document title is "${xmp.trim()}", which uses only generic vocabulary; it does not identify this document the way the printed title on the page does.`)
  }
}

// ------------------------------------------------------------- 11-007

const FN = {
  en: 'the,and,for,you,your,with,from,this,that,are,not,can,will,must,have,has,was,were,when,where,which,who,what,does,before,after,they,them,their,there,here,out,off,its,our,one,two,all,any,may,should,would,could,than,then,also,into,over,under,again,once,only,very,just,about,ask,at,by,of,to,in,on,as,an,be,or,do,if,no,so,we,up,it'.split(','),
  de: 'der,die,das,ein,eine,und,oder,ist,sind,für,mit,von,dem,den,des,auf,im,in,an,am,bei,nach,vor,zu,zum,zur,nicht,kein,keine,sie,wir,es,man,aus,um,durch,gegen,bis,wenn,wo,was,wer,wie,hat,habe,hatte,kann,muss,soll,wird,werden,auch,nur,noch,schon,wieder,sehr,bei,seit,ohne,über,unter,zwischen,aber,denn,jedoch,deshalb,darum'.split(','),
  fr: 'le,la,les,un,une,des,du,de,et,ou,est,sont,pour,avec,dans,sur,sous,pas,ne,vous,nous,il,elle,ils,ce,cet,cette,aux,au,en,par,mais,donc,être,avoir,son,sa,ses,leur,leurs,plus,tout,toute,tous,toutes,dès,chez,que,qui,quoi,où,quand,si,non,oui,avant,après,être,cela,cette,ces,leur'.split(','),
}
Object.keys(FN).forEach(k => (FN[k] = new Set(FN[k])))
function langScore(text, lang) {
  const set = FN[lang]
  if (!set) return 0
  return words(text).filter(w => set.has(w)).length
}
function checkLanguage(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (!el.lang || !el.text || el.text.length < 12) continue
    const primary = el.lang.split('-')[0].toLowerCase()
    if (!FN[primary]) continue
    tested++
    const scores = { en: langScore(el.text, 'en'), de: langScore(el.text, 'de'), fr: langScore(el.text, 'fr') }
    const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]
    if (top[0] !== primary && top[1] >= 4 && scores[primary] <= 1) {
      F('11-007', el.objNum, elPage(model, el),
        `The passage "${el.text.slice(0, 50)}${el.text.length > 50 ? '…' : ''}" is declared ${el.lang}, but its function words (${top[1]} markers) read as ${top[0]}; the stored natural language does not fit the text.`)
    }
  }
  if (!tested) A('11-007', 'no structure element carries an explicit /Lang that this check has word lists for; language declarations not testable')
}

// ------------------------------------------------------------- 09-002

const LABEL_START = /^\p{Lu}[\p{L}' ]{2,24}:/u
function checkNesting(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    const kids = el.kids || []
    if (!kids.length) continue
    if (el.effRole === 'Note') {
      const withMarker = kids.filter(k => /^\(\d{1,2}\)/.test(elText(k).trim()))
      if (withMarker.length) {
        tested++
        for (const k of kids) {
          const t = elText(k).trim()
          if (k === withMarker[0] || !t) continue
          if (!/^\(\d{1,2}\)/.test(t) && wordCount(t) >= 4 && LABEL_START.test(t)) {
            F('09-002', k.objNum, elPage(model, k),
              `"${t.slice(0, 55)}${t.length > 55 ? '…' : ''}" is nested inside a Note whose own text starts with a (number) marker; an independent instruction with a label of its own belongs outside the note, not inside it.`)
          }
        }
      }
    } else if (el.effRole === 'BlockQuote') {
      const quoted = kids.filter(k => quoteWrapped(elText(k)))
      if (quoted.length) {
        tested++
        for (const k of kids) {
          const t = elText(k).trim()
          if (!t || quoteWrapped(t)) continue
          if (LABEL_START.test(t) && wordCount(t) >= 4) {
            F('09-002', k.objNum, elPage(model, k),
              `"${t.slice(0, 55)}${t.length > 55 ? '…' : ''}" is nested inside a block quotation that otherwise holds verbatim quoted text; the labelled instruction is separate material and sits in the wrong container.`)
          }
        }
      }
    }
  }
  if (!tested) A('09-002', 'no Note or BlockQuote with a marker/quoted sibling; container nesting not testable')
}

// ------------------------------------------------------------- 02-002 / 09-003

const QUOTE_TYPE = new Set(['BlockQuote', 'Quote', 'Quotation'])
const PLAIN_TYPE = new Set(['P', 'Span', 'Div', 'Code', 'Text', 'Part', 'NonStruct'])
const QUOTE_ROOTS = ['quote', 'quot', 'zitat', 'exzerpt', 'excerpt', 'extract', 'extrait', 'cit', 'citation']
function checkCustomRoles(model, F, A) {
  const roleMap = model.roleMap
  if (!roleMap || !roleMap.size) { A('02-002', 'no /RoleMap; custom-type mapping not testable'); A('09-003', 'no /RoleMap; no custom types to judge after mapping'); return }
  let customCount = 0
  for (const el of model.elements) {
    if (!el.role || !roleMap.has(el.role)) continue
    customCount++
    const quoted = quoteWrapped(elText(el))
    const nameHasRoot = QUOTE_ROOTS.some(r => el.role.toLowerCase().includes(r))
    if (nameHasRoot && quoted && !QUOTE_TYPE.has(el.effRole)) {
      F('02-002', el.objNum, elPage(model, el),
        `The custom type /${el.role} names quoted material, yet the RoleMap maps it to ${el.effRole}; a verbatim quotation loses its quotation semantics under this mapping.`)
    }
    if (!nameHasRoot && quoted && PLAIN_TYPE.has(el.effRole) && wordCount(elText(el)) >= 5) {
      F('09-003', el.objNum, elPage(model, el),
        `After role mapping, the quoted passage "${elText(el).slice(0, 45)}…" is a plain ${el.effRole}; the structure type assigned to this quotation does not fit its meaning.`)
    }
  }
  if (!customCount) { A('02-002', 'RoleMap exists but no element uses a custom type'); A('09-003', 'RoleMap exists but no element uses a custom type'); return }
  // mixed BlockQuote set: some quote-wrapped, some not → flag the unquoted ones
  const bq = model.elements.filter(e => e.effRole === 'BlockQuote' && e.text)
  const quotedBq = bq.filter(e => quoteWrapped(elText(e)))
  if (quotedBq.length && quotedBq.length < bq.length) {
    for (const el of bq.filter(e => !quoteWrapped(elText(e)))) {
      F('09-003', el.objNum, elPage(model, el),
        `"${elText(el).slice(0, 50)}${elText(el).length > 50 ? '…' : ''}" is a BlockQuote, but it carries no quotation marks while other BlockQuotes in the document do; the type assignment does not fit this passage.`)
    }
  }
}

// ------------------------------------------------------------- 13-003

function checkCaption(model, F, A) {
  let tested = 0
  const figs = model.elements.filter(e => e.effRole === 'Figure')
  for (const el of model.elements) {
    if (el.effRole === 'Caption' || !el.text) continue
    const t = el.text.trim()
    if (!/^(figure|fig\.|abbildung|bild|grafik|image|tableau)\s*\d{1,2}\s*[:.\u2013-]/i.test(t)) continue
    if (t.length > 80 || wordCount(t) > 12 || isSentenceEnd(t)) continue
    tested++
    const near = figs.some(f => f !== el && (f.parent === el.parent || gapBetween(f.bbox, el.bbox) < 40))
    if (near) {
      F('13-003', el.objNum, elPage(model, el),
        `"${t}" names and describes a figure (${el.effRole}), but it is tagged as ${el.effRole} rather than Caption; a line that labels a graphic needs the caption role.`)
    }
  }
  if (!tested) A('13-003', 'no "Figure N: …"-style line next to a figure; caption tagging not testable')
}

// ------------------------------------------------------------- 13-005

function checkAltVsActual(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Figure') continue
    if (!el.actual || el.alt) continue
    tested++
    if (wordCount(el.actual) >= 4) {
      F('13-005', el.objNum, elPage(model, el),
        `The figure carries /ActualText "${el.actual.slice(0, 50)}${el.actual.length > 50 ? '…' : ''}" with no /Alt; a description of a spatial graphic belongs in alternative text, not in literal replacement text.`)
    }
  }
  if (!tested) A('13-005', 'no figure with ActualText but no Alt; replacement-mechanism choice not testable')
}

// ------------------------------------------------------------- 13-006

const SHAPE_WORDS = ['line', 'lines', 'angle', 'trait', 'vertical', 'horizontal', 'stroke', 'circle', 'dot', 'bar',
  'arrowhead', 'segment', 'courbe', 'ligne', 'winkel', 'strich', 'bogen', 'spitze', 'liche']
function checkFigureGroup(model, F, A) {
  let tested = 0
  const byParent = new Map()
  for (const el of model.elements) {
    if (el.effRole !== 'Figure' || !el.alt || !el.parent) continue
    if (!byParent.has(el.parent)) byParent.set(el.parent, [])
    byParent.get(el.parent).push(el)
  }
  for (const [parent, figs] of byParent) {
    figs.sort((a, b) => (a.bbox ? a.bbox[0] : 0) - (b.bbox ? b.bbox[0] : 0))
    for (let i = 0; i + 1 < figs.length; i++) {
      const a = figs[i], b = figs[i + 1]
      const fragment = t => !!t && wordCount(t) <= 3 && SHAPE_WORDS.some(w => words(t).includes(w))
      if (fragment(a.alt) && fragment(b.alt)) {
        tested++
        if (gapBetween(a.bbox, b.bbox) <= 14) {
          F('13-006', b.objNum, elPage(model, b),
            `Two sibling figures describe only "${(a.alt || '').replace(/\.$/, '')}" and "${(b.alt || '').replace(/\.$/, '')}" and sit within ${Math.round(gapBetween(a.bbox, b.bbox))} pt of each other; strokes that only mean something together are tagged as separate graphics.`)
        }
      }
    }
  }
  if (!tested) A('13-006', 'no sibling figures whose alternatives describe bare shape fragments; figure grouping not testable')
}

// ------------------------------------------------------------- 13-008

function checkWordmark(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Figure' || !el.alt || el.actual) continue
    const alt = el.alt.toLowerCase()
    tested++
    const signals = []
    if (/stencil|schablonen/.test(alt)) signals.push('stencil')
    if (/(one|two|three|four|five|six|\d+)[\s-]?(letter|lettre)/.test(alt) || /(ein|zwei|drei|vier|fünf|sechs)buchstabig/.test(alt)) signals.push('letter count')
    if (/wordmark|wortmarke|lettering|lettering/.test(alt)) signals.push('wordmark')
    if (/\boutlined\b|\bkonturiert/.test(alt)) signals.push('outlined')
    if (signals.length >= 2) {
      F('13-008', el.objNum, elPage(model, el),
        `The figure alternative describes depicted lettering ("${el.alt.slice(0, 50)}${el.alt.length > 50 ? '…' : ''}") but the figure has no /ActualText; outlined lettering intended to be read as a word needs literal replacement text.`)
    }
  }
  if (!tested) A('13-008', 'no figure whose alternative describes lettering without ActualText; wordmark transcription not testable')
}

// ------------------------------------------------------------- 14-001

const HEADINGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
function checkHeading(model, F, A) {
  const headingEls = model.elements.filter(e => HEADINGS.has(e.effRole) && e.style && e.style.hasText)
  if (!headingEls.length) { A('14-001', 'the document has no heading elements to define its heading style; a paragraph cannot be compared against one'); return }
  let tested = 0
  const seq = model.sequence.filter(u => u.elem && u.elem.text)
  for (let i = 0; i < seq.length; i++) {
    const u = seq[i], el = u.elem
    if (el.effRole !== 'P' || !el.text || !el.style || !el.style.hasText) continue
    const t = el.text.trim()
    if (t.length > 60 || wordCount(t) > 8 || isSentenceEnd(t)) continue
    const match = headingEls.find(h => h.style.bold === el.style.bold && Math.abs(h.style.size - el.style.size) < 0.6 && colorClose(h.style.color, el.style.color))
    if (!match) continue
    // followed by content below
    const below = seq.slice(i + 1, i + 4).find(v => v.elem && v.elem.bbox && v.elem.effRole !== 'H1' && v.elem.bbox[3] < (el.bbox ? el.bbox[3] : 0) && (el.bbox ? el.bbox[1] - v.elem.bbox[3] : 0) < 160 && v.elem.bbox[1] < (el.bbox ? el.bbox[1] : 0))
    tested++
    if (below) {
      F('14-001', el.objNum, elPage(model, el),
        `"${t}" is set exactly like the document's ${match.effRole} headings (bold, ${Math.round(el.style.size)} pt, same colour) and is followed by body text, but it is tagged ${el.effRole}; the section it introduces is missing from heading navigation.`)
    }
  }
  if (!tested) A('14-001', 'no paragraph shares the exact style of a tagged heading; heading detection not applicable')
}

// ------------------------------------------------------------- 15-001 / 15-002

function tableRows(tableEl) {
  const rows = []
  const walk = (el, depth) => {
    if (depth > 4) return
    for (const k of el.kids || []) {
      if (k.effRole === 'TR') rows.push(k)
      else if (!['TD', 'TH'].includes(k.effRole)) walk(k, depth + 1)
    }
  }
  walk(tableEl, 0)
  return rows
}
function rowCells(rowEl) {
  return (rowEl.kids || []).filter(k => k.effRole === 'TD' || k.effRole === 'TH')
}
function checkTableHeaders(model, F, A) {
  let tables = 0, tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Table') continue
    tables++
    const rows = tableRows(el)
    if (!rows.length) continue
    // header row: first row, or any row inside a THead
    const inHead = rows.find(r => r.parent && r.parent.effRole === 'THead')
    const headerRow = inHead || rows[0]
    const cells = rowCells(headerRow)
    const ths = cells.filter(c => c.effRole === 'TH')
    if (ths.length) {
      tested++
      for (const c of cells) {
        if (c.effRole === 'TD' && c.style && c.style.bold && c.text && wordCount(c.text) >= 1) {
          F('15-002', c.objNum, elPage(model, c),
            `In the header row of the table on page ${elPage(model, c)}, "${c.text}" is set in the same bold face as the surrounding TH cells but is tagged TD; the column header association for this cell is lost.`)
        }
      }
    }
    // row headers in the first column
    const TOTAL_LIKE = /^(total|summe|gesamt|sub-?total|somme|résultat|result|balance|totale?|endsumme)$/i
    const col0 = rows.map(r => rowCells(r)[0]).filter(Boolean)
    const thCol0 = col0.filter(c => c.effRole === 'TH')
    if (thCol0.length >= 2) {
      tested++
      for (const c of col0) {
        if (c.effRole === 'TD' && c.style && c.style.bold && c.text && wordCount(c.text) >= 1 && rowCells(c.parent).length >= 2 && !TOTAL_LIKE.test(c.text.trim())) {
          F('15-001', c.objNum, elPage(model, c),
            `In the first column of the table on page ${elPage(model, c)}, "${c.text}" is bold like the row-header cells in other rows but is tagged TD; the row header association for this cell is lost.`)
        }
      }
    }
  }
  if (!tables) { A('15-001', 'no table structure; row-header tagging not testable'); A('15-002', 'no table structure; column-header tagging not testable') }
  else if (!tested) { A('15-001', 'no table with TH cells; row-header comparison not applicable'); A('15-002', 'no table with TH cells; column-header comparison not applicable') }
}

// ------------------------------------------------------------- 16-003

const MARKER_RE = /^[•·▪‣◦\-–—]$|^\d{1,2}[.)]?$/
function checkListFlattened(model, F, A) {
  let hits = 0
  const flattenings = []
  for (const el of model.elements) {
    if (el.effRole !== 'P' || !el.mcidKids || el.mcidKids.length < 2) continue
    for (const a of el.mcidKids) {
      for (const b of el.mcidKids) {
        if (a === b) continue
        const ta = (a.runs || []).filter(r => r.kind === 'text').map(r => r.text).join('').trim()
        const tb = (b.runs || []).filter(r => r.kind === 'text').map(r => r.text).join('').trim()
        if (!ta || !tb || ta.length > 3) continue
        if (!MARKER_RE.test(ta)) continue
        const ra = (a.runs || []).find(r => r.kind === 'text'), rb = (b.runs || []).find(r => r.kind === 'text')
        if (!ra || !rb || ra.baseline === undefined || rb.baseline === undefined) continue
        if (Math.abs(ra.baseline - rb.baseline) > 1.5) continue
        if (rb.x0 - ra.x0 < 4) continue
        flattenings.push(el)
      }
    }
  }
  const uniq = [...new Set(flattenings)]
  for (const el of uniq) {
    hits++
    F('16-003', el.objNum, elPage(model, el),
      `The paragraph "${elText(el).slice(0, 40)}…" contains a separate list marker and its text on one baseline as two marked-content runs; the marker and body are collapsed into a paragraph, so the list and item structure is gone.`)
  }
  if (!hits) A('16-003', 'no paragraph merges a list marker with item text as separate marked-content runs; list flattening not testable')
}

// ------------------------------------------------------------- 01-006

function checkListNumbering(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'L') continue
    const numbering = (el.attrs || []).filter(a => a.owner === 'List').map(a => {
      const v = a.dict && a.dict.get ? a.dict.get(pdfName('ListNumbering')) : null
      return v && v.v !== undefined ? v.v : (typeof v === 'string' ? v : null)
    })[0]
    if (!numbering) continue
    const lbls = (el.kids || []).filter(k => k.effRole === 'LI')
      .map(li => (li.kids || []).find(k => k.effRole === 'Lbl'))
      .filter(Boolean)
      .map(l => elText(l).trim())
    if (lbls.length < 2) continue
    tested++
    const numeric = lbls.filter(t => /^\d{1,2}[.)]?$/.test(t))
    const bullets = lbls.filter(t => /^[•·‣▪\-]$/.test(t))
    if (numbering === 'Disc' && numeric.length >= 2) {
      F('01-006', el.objNum, elPage(model, el),
        `The list prints numeric markers (${lbls.filter(t => /^\d/.test(t)).slice(0, 3).join(', ')}), but its /ListNumbering attribute is Disc (bullets); the attribute does not fit the printed enumeration.`)
    }
    if (numbering === 'Decimal' && bullets.length >= 2) {
      F('01-006', el.objNum, elPage(model, el),
        `The list prints bullet markers, but its /ListNumbering attribute is Decimal; the attribute does not fit the printed markers.`)
    }
  }
  if (!tested) A('01-006', 'no list with a /ListNumbering attribute; list attribute semantics not testable')
}

// ------------------------------------------------------------- 13-001

function checkFigureRole(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (!el.runs || !el.runs.length) continue
    if (el.effRole === 'Figure' || el.role === 'Figure') continue
    if (hasFigureAncestor(el)) continue
    const hasText = el.runs.some(r => r.kind === 'text' && r.text.trim())
    const hasGraphic = el.runs.some(r => (r.kind === 'graphic' || r.kind === 'image'))
    if (hasText || !hasGraphic) continue
    if (el.effRole === 'Form' || el.effRole === 'Artifact') continue
    tested++
    if (boxArea(el.bbox) >= 400) {
      F('13-001', el.objNum, elPage(model, el),
        `The element tagged ${el.effRole || el.role} on page ${elPage(model, el)} paints only vector graphics (${Math.round(el.bbox[2] - el.bbox[0])}×${Math.round(el.bbox[3] - el.bbox[1])} pt) with no text; meaningful graphics need a Figure tag${el.alt ? ' (its alternative text is already present)' : ''}.`)
    }
  }
  if (!tested) A('13-001', 'no text-free element that paints graphics outside a Figure; figure tagging not testable')
}

// ------------------------------------------------------------- 09-001

function checkNumberSequence(model, F, A) {
  const seq = model.sequence.filter(u => u.elem && u.elem.text)
  const markers = []
  for (const u of seq) {
    const m = /^\s*(\d{1,2})[.)]\s/.exec(firstLine(u.elem))
    if (m) markers.push({ num: Number(m[1]), el: u.elem })
  }
  if (markers.length < 2) { A('09-001', 'fewer than two numbered markers ("1. …", "2. …") in structure order; sequence order not testable'); return }
  for (let i = 0; i + 1 < markers.length; i++) {
    const a = markers[i], b = markers[i + 1]
    if (b.num < a.num && a.num - b.num <= 4) {
      F('09-001', b.el.objNum, elPage(model, b.el),
        `The tag order presents "${firstLine(a.el).slice(0, 40)}" (step ${a.num}) before "${firstLine(b.el).slice(0, 40)}" (step ${b.num}); the printed numbering ${a.num}→${b.num} runs backwards in the structure.`)
      break
    }
  }
}

// ------------------------------------------------------------- 24-001

function checkPrintField(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Form') continue
    tested++
    const pf = (el.attrs || []).find(a => a.owner === 'PrintField')
    if (!pf) {
      F('24-001', el.objNum, elPage(model, el),
        `The element "${elText(el).slice(0, 40)}" is tagged Form but carries no /PrintField attribute set; a non-interactive form field needs its field role and description.`)
    }
  }
  if (!tested) A('24-001', 'no Form elements; print-field attributes not testable')
}

// ------------------------------------------------------------- 28-001

function checkAnnotOrder(model, F, A) {
  const COMMENTY = new Set(['Text', 'Square', 'Circle', 'Ink', 'FreeText', 'Stamp', 'Highlight', 'Squiggly', 'Underline', 'StrikeOut'])
  let tested = 0
  for (let i = 0; i < model.sequence.length; i++) {
    const u = model.sequence[i]
    if (!u.isAnnot || !u.annot || !COMMENTY.has(u.annot.subtype)) continue
    const rect = u.annot.rect
    if (!rect) continue
    tested++
    // nearest preceding content unit with a box
    let prev = null
    for (let j = i - 1; j >= 0 && !prev; j--) {
      const e = model.sequence[j].elem
      if (e && e.bbox && e.text) prev = e
    }
    if (!prev) continue
    const overlaps = (b) => b && !(b[3] < rect[1] || rect[3] < b[1])
    if (!overlaps(prev.bbox)) {
      const earlier = model.sequence.slice(0, i - 1).map(x => x.elem).filter(e => e && e.text && overlaps(e.bbox))
      if (earlier.length) {
        F('28-001', u.annot.objNum, u.annot.page,
          `The comment annotation on page ${u.annot.page} is attached in structure order right after "${elText(prev).slice(0, 40)}", which it does not overlap, while it does overlap earlier content ("${elText(earlier[0]).slice(0, 40)}"); the annotation appears later in the reading order than its anchor.`)
      }
    }
  }
  if (!tested) A('28-001', 'no comment annotation linked into the structure; annotation order not testable')
}

// ------------------------------------------------------------- 17-001

function checkFormula(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole === 'Formula' || !el.text) continue
    const t = el.text.trim()
    if (t.length > 42 || !t.includes('=')) continue
    const tokens = t.split(/\s+/)
    if (!tokens.every(x => /^[\w.]+$/.test(x) || /^[-+*/=]$/.test(x))) continue
    const alnum = tokens.filter(x => /^[\w.]+$/.test(x))
    if (!alnum.length) continue
    if (!/[-+*/]/.test(t)) continue
    tested++
    if (alnum.every(x => x.length <= 3)) {
      F('17-001', el.objNum, elPage(model, el),
        `"${t}" is an arithmetic expression over single-letter variables, tagged ${el.effRole || el.role} instead of Formula; the expression loses formula semantics and its spoken alternative.`)
    }
  }
  if (!tested) A('17-001', 'no short arithmetic expression in a non-Formula element; formula tagging not testable')
}

// ------------------------------------------------------------- 19-002

function checkReference(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (!el.text || el.effRole === 'Reference') continue
    const m = /^(\[[A-Za-z0-9]{1,3}\]|\(\d{1,2}\))$/.exec(el.text.trim())
    if (!m) continue
    const marker = m[1]
    const src = model.elements.find(e => e !== el && e.text && e.text.trim().startsWith(marker + ' ') && e.text.trim().length > marker.length + 5)
    tested++
    if (src) {
      F('19-002', el.objNum, elPage(model, el),
        `"${marker}" stands alone as a ${el.effRole || el.role} while a source entry beginning "${marker} ${elText(src).slice(marker.length + 1, marker.length + 30)}…" exists elsewhere; the keyed citation marker needs the Reference role.`)
    }
  }
  if (!tested) A('19-002', 'no standalone bracketed or parenthesised marker element; reference tagging not testable')
}

// ------------------------------------------------------------- 19-001

function checkNote(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (!el.text) continue
    const t = el.text.trim()
    if (!/^\(\d{1,2}\)\s+\S/.test(t) || t.length < 12) continue
    if (el.effRole === 'Note') continue
    let p = el.parent, ok = false
    for (let d = 0; d < 3 && p; d++) { if (p.effRole === 'Note') { ok = true; break } p = p.parent }
    tested++
    if (!ok) {
      F('19-001', el.objNum, elPage(model, el),
        `"${t.slice(0, 50)}${t.length > 50 ? '…' : ''}" begins with a footnote marker, but neither it nor an ancestor is tagged Note (it is ${el.effRole || el.role}); the keyed note is not identifiable as a note.`)
    }
  }
  if (!tested) A('19-001', 'no text starting with a "(number)" footnote marker; note tagging not testable')
}

// ------------------------------------------------------------- 15-004

function checkFalseTable(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Table') continue
    const rows = tableRows(el)
    if (rows.length < 2) continue
    const cellCounts = rows.map(r => rowCells(r).length)
    if (!cellCounts.every(c => c === 1)) continue
    tested++
    const cells = rows.flatMap(r => rowCells(r))
    const sentenceCells = cells.filter(c => sentenceLike(elText(c)))
    if (sentenceCells.length >= Math.ceil(cells.length * 0.6)) {
      F('15-004', el.objNum, elPage(model, el),
        `The table on page ${elPage(model, el)} has ${rows.length} rows of exactly one cell each holding running prose (${sentenceCells.length} of ${cells.length} cells are full sentences); narrative paragraphs are exposed as a single-column table.`)
    }
  }
  if (!tested) A('15-004', 'no single-column table over prose-like cells; false table structure not testable')
}

// ------------------------------------------------------------- 13-002

function checkLinkBackground(model, F, A) {
  let tested = 0
  for (const el of model.elements) {
    if (el.effRole !== 'Link' || !el.alt) continue
    const figs = []
    const walk = n => { for (const k of n.kids || []) { if (k.effRole === 'Figure' && k.alt) figs.push(k); else walk(k) } }
    walk(el)
    if (!figs.length) continue
    tested++
    const linkWords = new Set(contentWords(el.alt))
    for (const fig of figs) {
      const figWords = contentWords(fig.alt)
      if (figWords.length < 3) continue
      const shared = figWords.filter(w => linkWords.has(w))
      const needed = figWords.length >= 4 ? 2 : 1
      if (shared.length < needed) {
        F('13-002', el.objNum, elPage(model, el),
          `The link alternative "${el.alt.slice(0, 60)}${el.alt.length > 60 ? '…' : ''}" shares ${shared.length} of the ${figWords.length} content words of the graphic behind the link ("${fig.alt.slice(0, 60)}${fig.alt.length > 60 ? '…' : ''}"); the link text conveys the destination but not what the background cue means.`)
      }
    }
  }
  if (!tested) A('13-002', 'no link with an alternative that also contains a described figure; link-background meaning not testable')
}
