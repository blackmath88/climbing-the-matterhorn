// adversarial.mjs — correct files that look wrong: each one is tagged
// correctly but sits on the boundary of a check's evidence. If a check fires
// here, that check is too eager and gets weakened. All content is invented.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Doc, textOp, INK, MUTED, ACCENT, GREEN, RED, WASH, LINE } from './make-own.mjs'

const L = (x, y, x2, y2) => `${LINE} 0.75 w ${x} ${y} m ${x2} ${y2} l S`
const PANEL = (x, y, w, h) => `${WASH} ${x} ${y} ${w} ${h} re f`

function header(d, lp, place) {
  d.artDraw(lp, PANEL(48, 786, 499, 8), 'Layout')
  d.text(lp, 'mast', place, 84, 783, { size: 11, bold: true, color: ACCENT })
}
function title(d, lp, t) {
  d.text(lp, 'title', t, 48, 730, { size: 26, bold: true })
  d.artDraw(lp, L(48, 707, 547, 707), 'Layout')
  return d.tag(lp, 'H1', ['@title'])
}
function para(d, lp, id, lines, x, y, o = {}) {
  d.text(lp, id, lines, x, y, o)
  return d.tag(lp, 'P', ['@' + id])
}
function head2(d, lp, id, t, x, y) {
  d.text(lp, id, t, x, y, { size: 15, bold: true, color: ACCENT })
  return d.tag(lp, 'H2', ['@' + id])
}

const specs = []

// a standalone year in mid-page content, not a folio
specs.push({
  id: 'adv01', lang: 'de-CH', infoTitle: 'Gemeinde Grauwald | Jahresbericht', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Grauwald')
    d.text(p, 'year', '2027', 48, 500, { size: 40, bold: true })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Jahresbericht'), para(d, p, 'i', 'Das Jahr war trocken.', 48, 660), d.tag(p, 'yr', 'P', ['@year'])])]
  },
})

// a light watermark sentence inside a mid-page Layout artifact
specs.push({
  id: 'adv02', lang: 'de-CH', infoTitle: 'Gemeinde Hainfeld | Begrüssungsschreiben', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Hainfeld')
    const wm = 'BT /FR 26 Tf 0.85 0.87 0.88 rg 0.9858 0 0.1689 60 400 Tm (Diese Mitteilung ist nur für interne Zwecke bestimmt.) Tj ET'
    d.artDraw(p, wm, 'Layout')
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Begrüssungsschreiben'), para(d, p, 'i', 'Willkommen in der Gemeinde.', 48, 660)])]
  },
})

// a tagged footer-like note 'Kopie 2' as real content, and a Layout artifact
// header strip without pagination text
specs.push({
  id: 'adv03', lang: 'de-CH', infoTitle: 'Gemeinde Eichmoos | Auszug aus dem Register', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Eichmoos')
    d.text(p, 'copy', 'Kopie 2', 48, 90, { size: 10, color: MUTED })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Auszug aus dem Register'), para(d, p, 'i', 'Der Auszug gilt für das laufende Jahr.', 48, 660), d.tag(p, 'c', 'P', ['@copy'])])]
  },
})

// an ordinary quoted paragraph as plain P (no RoleMap involved)
specs.push({
  id: 'adv04', lang: 'en-CH', infoTitle: 'Borough of Marlowe Heath | Bus stop changes', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Borough of Marlowe Heath')
    d.text(p, 'q', ['“The stop outside the library moves', 'to the market square from June.”'], 65, 560)
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Bus stop changes'), para(d, p, 'i', 'The council has published the following notice.', 48, 660), d.tag(p, 'qt', 'P', ['@q'])])]
  },
})

// a multi-paragraph note where only the first paragraph carries the marker
specs.push({
  id: 'adv05', lang: 'de-CH', infoTitle: 'Gemeinde Steinbruck | Hallenbad Reglement', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Steinbruck')
    d.text(p, 'n1', '(1) Die Eintrittspreise gelten ohne Duschen.', 48, 560, { size: 11 })
    d.text(p, 'n2', 'Zuschläge werden an der Kasse erhoben.', 48, 540, { size: 11 })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Hallenbad Reglement'),
      d.tag(p, 'note', 'Note', [d.tag(p, 'np1', 'P', ['@n1']), d.tag(p, 'np2', 'P', ['@n2'])])])]
  },
})

// a block quote of three paragraphs, only the first with quotation marks
specs.push({
  id: 'adv06', lang: 'fr-CH', infoTitle: 'Commune de Vergelée | Règlement des feux', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Commune de Vergelée')
    d.text(p, 'q1', ['«Le brûlage des déchets verts', 'est interdit sur tout le territoire.»'], 65, 580)
    d.text(p, 'q2', 'Les barbecues restent autorisés le week-end.', 65, 540)
    d.text(p, 'q3', 'Lespropriétaires veillent au respect des distances.', 65, 520)
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Règlement des feux'),
      d.tag(p, 'bq', 'BlockQuote', [d.tag(p, 'q1e', 'P', ['@q1']), d.tag(p, 'q2e', 'P', ['@q2']), d.tag(p, 'q3e', 'P', ['@q3'])])])]
  },
})

// a table with a bold total row under row headers
specs.push({
  id: 'adv07', lang: 'en-CH', infoTitle: 'Borough of Tesselwood | Room hire fees', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Borough of Tesselwood')
    const rows = [['Room', 'Per hour', 'Deposit'], ['Reading room', 'GBP 14', 'GBP 20'], ['Small hall', 'GBP 23', 'GBP 40'], ['Total', 'GBP 37', 'GBP 60']]
    const trs = rows.map((cells, r) => {
      const y = 620 - r * 34
      d.artDraw(p, L(48, y - 34, 48 + 500, y), 'Layout')
      const tds = cells.map((c, ci) => {
        d.text(p, `c-${r}-${ci}`, c, 58 + ci * 170, y - 22, { bold: r === 0 || (ci === 0 && r < 3) || (r === 3 && ci === 0) })
        const role = (r === 0 || (ci === 0 && r < 3)) ? 'TH' : 'TD'
        return d.tag(p, `t-${r}-${ci}`, role, [`@c-${r}-${ci}`], r === 0 ? { scope: 'Column' } : (ci === 0 && r < 3 ? { scope: 'Row' } : {}))
      })
      return d.tag(p, `tr-${r}`, 'TR', tds)
    })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Room hire fees'), d.tag(p, 'tb', 'Table', trs)])]
  },
})

// a heading-styled paragraph at the very end of the page (nothing follows)
specs.push({
  id: 'adv08', lang: 'de-CH', infoTitle: 'Gemeinde Weidenau | Notfallnummern', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Weidenau')
    d.text(p, 'end', 'Weitere Auskünfte', 48, 120, { size: 15, bold: true, color: ACCENT })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Notfallnummern'),
      head2(d, p, 'h', 'Wichtige Nummern', 48, 600),
      para(d, p, 'i', 'Feuerwehr 118, Polizei 117.', 48, 560),
      d.tag(p, 'e', 'P', ['@end'])])]
  },
})

// a caption-like sentence that is a real sentence: “Figure 2 shows the route…”
specs.push({
  id: 'adv09', lang: 'en-CH', infoTitle: 'Borough of Ellersby | Footpath diversion', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Borough of Ellersby')
    d.text(p, 'fig', 'Figure 2 shows the diversion via the mill lane.', 48, 620)
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Footpath diversion'), d.tag(p, 'f', 'P', ['@fig'])])]
  },
})

// two adjacent terse icon figures that are genuinely separate
specs.push({
  id: 'adv10', lang: 'de-CH', infoTitle: 'Gemeinde Torfmoor | Sammelstellen', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Torfmoor')
    const icon = (x, pts) => `0.05 0.35 0.4 RG 3 w ` + pts.map(([px, py], i) => `${x + px} ${py + 10} ${i ? 'l' : 'm'}`).join(' ') + ' S'
    p.content.push(`/Span << /MCID ${p.mcid} >> BDC\n${icon(60, [[0, 0], [24, 0]])}\nEMC`); p.mcidOf.set('i1', p.mcid++)
    p.content.push(`/Span << /MCID ${p.mcid} >> BDC\n${icon(120, [[0, 10], [24, 10]])}\nEMC`); p.mcidOf.set('i2', p.mcid++)
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Sammelstellen'),
      d.tag(p, 'f1', 'Figure', ['@i1'], { alt: 'Pfeil nach rechts.' }),
      d.tag(p, 'f2', 'Figure', ['@i2'], { alt: 'Pfeil nach links.' }),
      para(d, p, 'i', 'Beide Symbole stehen an der Einfahrt.', 48, 500)])]
  },
})

// a bilingual document where the declared language matches only one section
specs.push({
  id: 'adv11', lang: 'de-CH', infoTitle: 'Gemeinde Birgelen | Zweisprachige Infos', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Gemeinde Birgelen')
    d.text(p, 'en', ['English summary', 'The office is open on Mondays.'], 48, 520)
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Zweisprachige Infos'),
      para(d, p, 'd1', 'Das Büro ist am Montag geöffnet.', 48, 600),
      d.tag(p, 'en-el', 'P', ['@en'], { lang: 'en-CH' })])]
  },
})

// a figure whose alt is terse and a nearby legend with colour words, and a
// coloured label whose status words appear in its own text
specs.push({
  id: 'adv12', lang: 'en-CH', infoTitle: 'Borough of Fallowmere | Ski trail status', pages: 1,
  fill(d, [p]) {
    header(d, p, 'Borough of Fallowmere')
    d.text(p, 'legend', 'Green: open. Burgundy: closed.', 48, 660)
    d.text(p, 'a', 'North loop (open)', 48, 610, { bold: true, color: GREEN })
    d.text(p, 'b', 'South loop (closed)', 48, 570, { bold: true, color: RED })
    p.roots = [d.tag(p, 'Document', [title(d, p, 'Ski trail status'),
      d.tag(p, 'lg', 'P', ['@legend']),
      d.tag(p, 'la', 'P', ['@a']),
      d.tag(p, 'lb', 'P', ['@b'])])]
  },
})

export function generate(dir) {
  mkdirSync(dir, { recursive: true })
  return specs.map(s => {
    const d = new Doc(s)
    writeFileSync(join(dir, s.id + '.pdf'), d.build(s))
    return s.id + '.pdf'
  })
}
export { specs }
