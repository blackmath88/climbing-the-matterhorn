// Base one-page municipal notice used as neutral carrier content. Structure:
// Document > P(masthead) + H1(title) + P intro + Sect(features the case adds).
// All places, names and texts are invented.
import {Doc, GRAY, PAGE} from './doc.mjs'
import {nm, ref, raw} from './core.mjs'

export function notice({id, lang = 'de-CH', place, heading, intro, footer}) {
  const doc = new Doc({id, lang, title: place + ' | ' + heading})
  const p = doc.page()
  // masthead: rule (artifact) + place line (P) + title (H1) + divider (artifact)
  doc.draw(p, null, GRAY.accent + ' rg 48 786 27 4 re f', {artifact: {type: 'Layout'}})
  doc.text(p, 'mast', place, {x: 84, y: 783, size: 11, font: 'B', color: 'accent'})
  doc.text(p, 'title', heading, {x: 48, y: 732, size: 26, font: 'B'})
  doc.draw(p, null, GRAY.line + ' RG 0.75 w 48 709 m 547 709 l S', {artifact: {type: 'Layout'}})
  doc.node('document', 'Document', ['mast', 'title'])
  doc.node('mast', 'P', ['@mast'])
  doc.node('title', 'H1', ['@title'])
  let y = 666
  const addPara = (bid, text, opts = {}) => {
    doc.text(p, bid, text, {x: 48, y, ...opts})
    doc.node(bid, 'P', ['@' + bid], opts.nodeAttrs ?? {})
    doc.nodes.get('document').kids.push(bid)
    y -= (Array.isArray(text) ? text.length : 1) * (opts.lead ?? 15) + 8
    return bid
  }
  if (intro) addPara('intro', intro)
  // footer artifacts
  doc.draw(p, null, GRAY.line + ' RG 0.75 w 48 72 m 300 72 l S', {artifact: {type: 'Layout'}})
  doc.text(p, 'folio', footer ?? 'Seite 1 von 1', {x: 48, y: 56, size: 9, color: 'muted',
    artifact: {type: 'Pagination', subtype: 'Footer'}, span: false})
  return {doc, page: p, addPara}
}

// Icon appearance (16x16): a small comment bubble, reused for Text/Popup-ish notes.
export function commentIcon(doc) {
  return doc.appearance([0, 0, 16, 16],
    GRAY.accent + ' RG 1 w 1 4 14 11 re S 4 11 m 12 11 l 4 8 m 10 8 l 5 4 m 5 1 l 9 4 l S')
}

// Push-pin appearance (12x14) for FileAttachment annotations.
export function pinIcon(doc) {
  return doc.appearance([0, 0, 12, 14],
    GRAY.burgundy + ' rg 6 10 3 m 9 4 3 0 l 5 -2 7 1 l 4 8 6 12 l f ' +
    GRAY.night + ' RG 6 7 m 2 1 l S')
}

// A drawn frame appearance for Square annotations.
export function squareIcon(doc) {
  return doc.appearance([0, 0, 10, 10], GRAY.burgundy + ' RG 2 w 0 0 10 10 re S')
}
