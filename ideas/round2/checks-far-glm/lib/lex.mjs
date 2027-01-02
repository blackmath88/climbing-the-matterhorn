// Lexical and geometric predicates shared by the condition checks.
// Everything here works on decoded text from the analyzed document model.

// ---------- text utilities ----------
export function deaccent(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}
const STOPWORDS = new Set(('the and of to in is for on with that this are be by or as at from it not have has was were ' +
  'der die das und ist den dem ein eine des mit von zu im am an auf sind als bei aus für sie bis um auch noch nur ' +
  'le la les de des un une du et est en au aux que qui dans pour par sur son sa leur avec ce cette mais sont ' +
  'di del della il lo gli per con che nel alla').split(' '))

export function contentWords(text, minLen = 4) {
  const out = []
  for (const w of deaccent(text.toLowerCase()).match(/[a-z0-9]+/g) ?? []) {
    if (w.length >= minLen && !STOPWORDS.has(w)) out.push(w)
  }
  return out
}

export function endsSentence(text) {
  return /[.!?]["»”’)\]]?\s*$/.test(text.trim())
}

// Page furniture: running heads, folios, series labels with page numbers.
export function looksLikeFurniture(text) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t || t.length > 44) return false
  if (endsSentence(t)) return false
  const letters = (t.match(/[A-Za-zÀ-ÿ]/g) ?? []).length
  if (letters > 30) return false
  if (!/\d/.test(t)) return false
  if (/^[^A-Za-zÀ-ÿ]*$/.test(t)) return true // digits, punctuation only ("1", "1/3", "– 1 –")
  if (t.includes('|')) return true // "Series label | 3"
  if (/\b(page|seite|blatt|pag\.|pag)\b/i.test(t)) return true
  if (/\b\d+\s+(of|von|de|sur|van)\s+\d+\b/i.test(t)) return true
  return false
}

// Ornament: three or more identical non-alphanumeric glyphs (bullets, dots, dashes).
export function looksLikeOrnament(text) {
  const t = text.replace(/\s+/g, '')
  if (t.length < 3 || t.length > 12) return false
  if (/[A-Za-z0-9À-ÿ]/.test(t)) return false
  const first = t[0]
  return [...t].every((c) => c === first)
}

// Quotation glyph sets.
const OPEN_Q = '\u201C\u201E\u00AB\u2039\u2018\u00BB'
const CLOSE_Q = '\u201D\u00BB\u203A\u2019'
export function isQuoteWrapped(text) {
  const t = text.trim()
  if (t.length < 8) return false
  const first = t[0], last = t[t.length - 1]
  const openOk = '\u201C\u201E\u00AB\u2039\u2018"'.includes(first)
  const closeOk = '\u201D\u00BB\u203A\u2019"'.includes(last)
  return openOk && closeOk
}
export function hasQuoteGlyphs(text) {
  return /["\u201C\u201D\u201E\u00AB\u00BB\u2039\u203A]/.test(text)
}

// Caption pattern: "Figure 3:", "Abb. 2 –", "Tabelle 1." …
export function captionPattern(text) {
  const t = text.trim()
  if (t.length > 110) return false
  return /^(abbildung|abb\.?|bild|fig\.?|figure|tableau|tab\.?|tabelle|table|graphique|grafik|graf)\s*\d{1,3}\s*[:.–—-]/i.test(t)
}

// Note/reference keys: "(1)", "[A]".
export function leadingKey(text) {
  const t = text.trim()
  let m = /^[(]\s*(\d{1,3}|[A-Z])\s*[)]/.exec(t)
  if (m) return { kind: 'paren', key: m[1] }
  m = /^[\[]\s*(\d{1,3}|[A-Z])\s*[\]]/.exec(t)
  if (m) return { kind: 'bracket', key: m[1] }
  return null
}
export function isOnlyKey(text) {
  const t = text.trim()
  return /^[([]\s*(\d{1,3}|[A-Z])\s*[)\]]$/.test(t)
}

// Arithmetic assignment: "A = 5 * P + R" with short operands on both sides.
export function isArithmeticAssignment(text) {
  const t = text.trim().replace(/[.;]\s*$/, '')
  return /^\s*[A-Za-z0-9]{1,4}\s*=\s*[A-Za-z0-9]{1,4}(\s*[+*×÷\-/]\s*[A-Za-z0-9]{1,4})+\s*$/.test(t)
}

// Shape vocabulary for part descriptions (13-006).
const SHAPE_WORDS = new Set(('line lines angle angles stroke strokes curve curves arc arcs dot dots point points circle circles ' +
  'square squares rectangle rectangles triangle triangles diagonal vertical horizontal oblique open closed single double ' +
  'trait traits ligne lignes courbe courbes cercle cercles carré carre triangle triangles point points angle angles ' +
  'strich striche linie linien winkel kurve kreis kreise punkt punkte gerade diagonalen senkrecht waagerecht offen ouvert ouverte fermee ferme').split(' '))
export function isShapeDescription(alt) {
  const words = (deaccent(alt.toLowerCase()).match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 1)
  if (!words.length || words.length > 8) return false
  return words.every((w) => SHAPE_WORDS.has(w))
}

// Decorative alt wording (icons that carry no meaning).
export function isDecorativeAlt(alt) {
  return /(dekorat|verzier|ornament|zierlinie|schmuck|deco[rn]?ative|decoration|bordure|bordüra|deko)/i.test(alt) || isShapeDescription(alt)
}

// Verbs that assert what a graphic indicates (for 13-002 cue extraction).
const INDICATIVE = /(identif|indiqu|indicate|zeigen|zeigt|zeigt|bedeutet|kennzeichnet|signifie|markiert|marks|signalisiert|signals|montre|représent|represent|définit|define)/i
export function indicativeCue(alt, minLen = 5) {
  // returns the content words after the indicative verb, or null
  const m = INDICATIVE.exec(alt)
  if (!m) return null
  const after = alt.slice(m.index + m[0].length)
  return contentWords(after, minLen)
}

// Color words for legends (04-001) mapped to hue buckets.
const COLOR_WORDS = [
  { re: /\b(green|vert|verte|grün|gruen)\b/i, hue: [90, 165] },
  { re: /\b(burgundy|bordeaux|wine)\b/i, hue: [320, 360] },
  { re: /\b(red|rot|rouge)\b/i, hue: [335, 21] },
  { re: /\b(blue|blau|bleu)\b/i, hue: [190, 255] },
  { re: /\b(yellow|gelb|jaune)\b/i, hue: [43, 70] },
  { re: /\b(orange)\b/i, hue: [18, 42] },
  { re: /\b(purple|lila|violett|violet|pourpre)\b/i, hue: [255, 300] },
  { re: /\b(pink|rosa|rose)\b/i, hue: [300, 345] },
]
export function hueOf(rgb) {
  if (!rgb) return null
  const [r, g, b] = rgb
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const sat = max === 0 ? 0 : (max - min) / max
  if (sat < 0.25) return null
  let h
  if (max === r) h = ((g - b) / (max - min)) * 60
  else if (max === g) h = ((b - r) / (max - min)) * 60 + 120
  else h = ((r - g) / (max - min)) * 60 + 240
  if (h < 0) h += 360
  return { hue: h, sat }
}
export function hueMatches(h1, range) {
  const [lo, hi] = range
  if (lo <= hi) return h1 >= lo && h1 <= hi
  return h1 >= lo || h1 <= hi
}
export function legendColorWords(text) {
  const found = []
  const clean = text.replace(/\s+/g, ' ')
  const re = /([A-Za-zÀ-ÿ]{3,12})\s*[:：]\s*([^.;:]{2,60})/g
  let m
  while ((m = re.exec(clean))) {
    for (const c of COLOR_WORDS) {
      if (c.re.test(m[1])) {
        found.push({ word: m[1], range: c.hue, status: m[2].trim() })
        break
      }
    }
  }
  return found
}

// Generic document titles (06-004).
const GENERIC_TITLE_WORDS = new Set(('untitled dokument document mitteilung notice new pdf scan output print druck seite page ' +
  'file datei entwurf draft kopie copy brief letter info information anlage anhang ohne titre sans name unbenannt').split(' '))
export function isGenericTitle(title) {
  const t = title.trim()
  if (!t) return true
  if (/untitled|ohne titel|sans titre|unbenannt/i.test(t)) return true
  const words = t.toLowerCase().match(/[a-zà-ÿäöüß]+/g) ?? []
  if (!words.length) return /^\d+$/.test(t)
  if (words.length > 3) return false
  return words.every((w) => GENERIC_TITLE_WORDS.has(w) || /^\d+$/.test(w))
}

// List marker shapes at the start of a text.
export function listMarker(text) {
  const t = text.trim()
  const m = /^(\d{1,2})[.)](?!\d)/.exec(t)
  if (m) return { type: 'decimal', n: parseInt(m[1], 10) }
  if (/^[•▪‣·●○◦–—]/.test(t)) return { type: 'disc' }
  return null
}

// ---------- geometry ----------
export function displayBox(page, box) {
  const [l, b, r, t] = box
  const w = page.width, h = page.height
  const rot = page.rotate ?? 0
  if (!rot) return [l, b, r, t]
  const pts = [[l, b], [r, b], [r, t], [l, t]].map(([x, y]) => {
    if (rot === 90) return [y, h - x]
    if (rot === 180) return [w - x, h - y]
    if (rot === 270) return [w - y, x]
    return [x, y]
  })
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

// Which margin band a box lives in, in display space (y=0 is the page bottom).
export function marginBand(page, box) {
  const [l, b, r, t] = displayBox(page, box)
  const h = page.height
  const band = Math.max(h * 0.09, 62)
  if (t >= h - band) return 'top'
  if (b <= band) return 'bottom'
  return null
}

// Separation between two boxes: dx/dy gap, 0 where they overlap.
export function boxSeparation(a, b) {
  const dx = a[0] > b[2] ? a[0] - b[2] : b[0] > a[2] ? b[0] - a[2] : 0
  const dy = a[3] < b[1] ? b[1] - a[3] : b[3] < a[1] ? a[1] - b[3] : 0
  return { dx, dy }
}
export function yOverlap(a, b) {
  return Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
}
export function xOverlap(a, b) {
  return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
}
export function boxArea(a) {
  return Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1])
}

// Element helper: the box on a given page (elements can span pages).
export function elementBoxOnPage(el, pageIdx) {
  const boxes = [...el.allRuns, ...el.allGraphics].filter((x) => x.page === pageIdx).map((x) => x.box)
  if (!boxes.length) return null
  const l = Math.min(...boxes.map((x) => x[0])), b = Math.min(...boxes.map((x) => x[1]))
  const r = Math.max(...boxes.map((x) => x[2])), t = Math.max(...boxes.map((x) => x[3]))
  return [l, b, r, t]
}

// Dominant run style of an element (bold, size, fill color).
export function elementStyle(el) {
  const runs = el.allRuns
  if (!runs.length) return null
  let best = null
  const tally = new Map()
  for (const r of runs) {
    const key = r.bold + '|' + Math.round(r.size) + '|' + (r.color ?? []).map((v) => v.toFixed(2)).join(',')
    tally.set(key, (tally.get(key) ?? 0) + (r.text?.length ?? 0))
    if (!best || tally.get(key) > tally.get(best)) best = key
  }
  const [bold, size, color] = best.split('|')
  return { bold: bold === 'true', size: parseFloat(size), color: color.split(',').map(Number) }
}

export function sameColor(a, b, tol = 0.12) {
  if (!a || !b) return false
  return a.every((v, i) => Math.abs(v - b[i]) <= tol)
}
