// own-corpus.mjs — the 20 self-made, correct multi-page PDFs. All towns,
// offices and people are invented. Every file is deliberately tagged in a way
// every check in this folder should accept (no alarms), while exercising the
// reader: multiple pages, MCIDs restarting per page, two columns, Flate
// compression, and (o12, o20) object streams + xref streams and nested form
// XObjects.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Doc, textOp, PAGE, INK, MUTED, ACCENT, GREEN, RED, WASH, LINE, textWidth } from './make-own.mjs'

const L = (x, y, x2, y2) => `${LINE} 0.75 w ${x} ${y} m ${x2} ${y2} l S`
const PANEL = (x, y, w, h) => `${WASH} ${x} ${y} ${w} ${h} re f`
const PATH = (pts, w = 3) => `0.05 0.35 0.4 RG ${w} w ` + pts.map(([x, y], i) => `${x} ${y} ${i ? 'l' : 'm'}`).join(' ') + ' S'

function header(d, lp, place, folio, page) {
  d.artDraw(lp, PANEL(48, 786, 499, 8), 'Layout')
  d.text(lp, 'mast', place, 84, 783, { size: 11, bold: true, color: ACCENT })
  if (folio) d.artText(lp, textOp(458, 783, 10, true, MUTED, folio), { type: 'Pagination', subtype: 'Header' })
}
function footer(d, lp, label) {
  d.artText(lp, textOp(61, 60, 10, true, MUTED, label), { type: 'Pagination', subtype: 'Footer' })
}
function title(d, lp, t) {
  d.text(lp, 'title', t, 48, 730, { size: 26, bold: true })
  d.artDraw(lp, L(48, 707, 547, 707), 'Layout')
  d.tag(lp, 'H1', ['@title'])
}
function para(d, lp, id, lines, x, y, o = {}) {
  d.text(lp, id, lines, x, y, o)
  return d.tag(lp, 'P', ['@' + id])
}
function head2(d, lp, id, t, x, y) {
  d.text(lp, id, t, x, y, { size: 15, bold: true, color: ACCENT })
  return d.tag(lp, 'H2', ['@' + id])
}
function sect(d, lp, kids) {
  return d.tag(lp, 'Sect', kids)
}
function table(d, lp, { x, y, widths, rows, rowH = 32, rowHeaders = false }) {
  const total = widths.reduce((a, b) => a + b, 0)
  const rowIds = rows.map((cells, r) => {
    const top = y - r * rowH
    if (r === 0) d.artDraw(lp, PANEL(x, top - rowH, total, rowH), 'Layout')
    d.artDraw(lp, L(x, top - rowH, x + total, top - rowH), 'Layout')
    let left = x
    const ids = cells.map((s, c) => {
      const id = `cell-${r}-${c}`
      const scope = r === 0 ? 'Column' : (rowHeaders && c === 0 ? 'Row' : null)
      d.text(lp, id, s, left + 10, top - 21, { bold: !!scope })
      const t = d.tag(lp, scope ? 'TH' : 'TD', ['@' + id], scope ? { scope } : {})
      left += widths[c]
      return t
    })
    return d.tag(lp, `tr-${r}`, 'TR', ids)
  })
  return d.tag(lp, 'tbody', 'TBody', rowIds)
}
function list(d, lp, { items, x, y, numbering, numeric }) {
  const lis = items.map((s, i) => {
    const marker = numeric ? `${i + 1}.` : '•'
    d.text(lp, `lbl-${i}`, marker, x + 6, y - i * 30, { bold: true, color: ACCENT })
    d.text(lp, `body-${i}`, s, x + 34, y - i * 30)
    const l = d.tag(lp, `li-${i}`, 'Lbl', [`@lbl-${i}`])
    const b = d.tag(lp, `lb-${i}`, 'LBody', [`@body-${i}`])
    return d.tag(lp, `lii-${i}`, 'LI', [l, b])
  })
  return d.tag(lp, 'list', 'L', lis, { numbering })
}

// ------------------------------------------------------------------ files

const specs = []

specs.push({
  id: 'o01', lang: 'de-CH', infoTitle: 'Gemeinde Talgarten | Fundbüro Öffnungszeiten', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Gemeinde Talgarten', 'Seite 1 von 2')
    header(d, p2, 'Gemeinde Talgarten', 'Seite 2 von 2')
    footer(d, p1, 'Talgarten | 1'); footer(d, p2, 'Talgarten | 2')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Fundbüro Öffnungszeiten'),
      para(d, p1, 'intro', 'Das Fundbüro ist im Erdgeschoss des Verwaltungsgebäudes.', 48, 668),
      sect(d, p1, [
        head2(d, p1, 'h-left', '1. Fund abholen', 64, 585),
        para(d, p1, 'p-left', ['Bringen Sie einen Ausweis mit.', 'Die Aufbewahrungsfrist beträgt drei Monate.'], 64, 552),
      ]),
      sect(d, p1, [
        head2(d, p1, 'h-right', '2. Verlust melden', 328, 585),
        para(d, p1, 'p-right', ['Beschreiben Sie den Gegenstand.', 'Sie erhalten eine Eingangsnummer.'], 328, 552),
      ]),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Gebühren für Verwahrung'),
      para(d, p2, 'intro', 'Die folgenden Gebühren gelten ab März.', 48, 668),
      table(d, p2, { x: 48, y: 620, widths: [200, 160, 140], rows: [['Gegenstand', 'Frist', 'Gebühr'], ['Fahrrad', '3 Monate', 'CHF 5'], ['Schlüssel', '1 Monat', 'CHF 2']] }),
    ])]
  },
})

specs.push({
  id: 'o02', lang: 'fr-CH', infoTitle: 'Commune de Vallée-Brume | Accès au dépôt', pages: 3,
  fill(d, [p1, p2, p3]) {
    header(d, p1, 'Commune de Vallée-Brume'); header(d, p2, 'Commune de Vallée-Brume'); header(d, p3, 'Commune de Vallée-Brume')
    footer(d, p1, 'Vallée-Brume | 1'); footer(d, p2, 'Vallée-Brume | 2'); footer(d, p3, 'Vallée-Brume | 3')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Accès au dépôt communal'),
      para(d, p1, 'intro', 'Le dépôt est ouvert aux habitants du village.', 48, 668),
      list(d, p1, { items: ['Présentez votre carte de domicile.', 'Déposez les encombrants à droite.', 'Respectez les horaires affichés.'], x: 48, y: 610, numbering: 'Decimal', numeric: true }),
      para(d, p1, 'calc-head', 'Calcul de la redevance', 48, 500, { size: 15, bold: true, color: ACCENT }),
    ])]
    // formula on page 1
    d.text(p1, 'formula', 'C = 12 * N', 65, 460, { size: 19, bold: true })
    const f = d.tag(p1, 'formula-el', 'Formula', ['@formula'], { alt: 'C égale douze fois N.' })
    p1.roots[0].kids.push(d.tag(p1, 'fl', 'P', [f]))
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Plan du dépôt'),
      para(d, p2, 'intro', 'Le plan montre le chemin depuis la cour.', 48, 668),
      (() => {
        d.artDraw(p2, PANEL(48, 470, 499, 150), 'Layout')
        const g = PATH([[92, 500], [92, 570], [430, 570], [430, 520]], 4)
        p2.content.push(`/Span << /MCID ${p2.mcid++} >> BDC\n${g}\nEMC`)
        const fig = d.tag(p2, 'fig', 'Figure', [`@figure-mc`], { alt: 'De la cour, suivez le mur jusqu’au coin, puis tournez à droite vers la porte.' })
        p2.mcidOf.set('figure-mc', p2.mcid - 1)
        const cap = (() => { d.text(p2, 'caption', 'Figure 1 : chemin vers la porte du dépôt', 194, 440, { size: 11, bold: true }); return d.tag(p2, 'cap', 'Caption', ['@caption']) })()
        return d.tag(p2, 'illu', 'Div', [fig, cap])
      })(),
      para(d, p2, 'hours', 'Le dépôt ferme à midi le samedi.', 48, 400),
    ])]
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Statut des points de collecte'),
      para(d, p3, 'legend', 'Vert : ouvert. Bordeaux : fermé.', 48, 668),
      (() => {
        d.artDraw(p3, L(48, 645, 547, 645), 'Layout')
        d.text(p3, 'a-name', 'Point info cour', 48, 610, { bold: true, color: GREEN })
        const a = d.tag(p3, 'a', 'Span', ['@a-name'], { actual: 'Point info cour : ouvert.' })
        d.text(p3, 'b-name', 'Point info route', 48, 570, { bold: true, color: RED })
        const b = d.tag(p3, 'b', 'Span', ['@b-name'], { actual: 'Point info route : fermé.' })
        return [d.tag(p3, 'pa', 'P', [a]), d.tag(p3, 'pb', 'P', [b])]
      })(), 
    ])]
  },
})

specs.push({
  id: 'o03', lang: 'en-CH', infoTitle: 'Borough of Nettlemarsh | Winter gritting schedule', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Nettlemarsh'); header(d, p2, 'Borough of Nettlemarsh')
    footer(d, p1, 'Nettlemarsh | 1'); footer(d, p2, 'Nettlemarsh | 2')
    d.text(p1, 'fee', 'Season fee: GBP 20', 48, 620, { bold: true, size: 16 })
    d.text(p1, 'marker', '(1)', 230, 626, { size: 10, bold: true })
    const ref = d.tag(p1, 'ref', 'Reference', ['@marker'])
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Winter gritting schedule'),
      para(d, p1, 'intro', 'Gritting runs start in November.', 48, 668),
      d.tag(p1, 'feep', 'P', [d.tag(p1, 'feec', 'P', ['@fee']), ref]),
      para(d, p1, 'body', 'Register at the depot desk before the first frost.', 48, 560),
    ])]
    d.text(p2, 'note', '(1) The fee covers the whole winter season.', 48, 640, { size: 11 })
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Notes and deadlines'),
      para(d, p2, 'intro', 'The following note applies to the season fee.', 48, 668),
      d.tag(p2, 'note-el', 'Note', [d.tag(p2, 'note-p', 'P', ['@note'])]),
      para(d, p2, 'tail', 'Payment is due by the end of November.', 48, 560),
    ])]
  },
})

specs.push({
  id: 'o04', lang: 'en-CH', infoTitle: 'Borough of Dappleford | Parking permits', pages: 2,
  roleMap: { QuotedRule: 'BlockQuote' },
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Dappleford'); header(d, p2, 'Borough of Dappleford')
    footer(d, p1, 'Dappleford | 1'); footer(d, p2, 'Dappleford | 2')
    const srcHead = head2(d, p1, 'src-h', 'Extract from the permit rules', 48, 600)
    d.text(p1, 'quote', ['“Permits are issued only for vehicles', 'registered at a Dappleford address.”'], 65, 550)
    const quote = d.tag(p1, 'q', 'QuotedRule', ['@quote'])
    const instruction = para(d, p1, 'office', 'Office instruction: apply at the desk with your logbook.', 48, 470, { bold: true })
    d.text(p1, 'btn-label', 'View the schedule', 116, 320, { bold: true })
    const linkAnnot = d.addAnnot('jump', 0, 'Link', [48, 300, 400, 360], 'View the schedule.')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Parking permits'),
      para(d, p1, 'intro', 'This page summarises the permit rules.', 48, 668),
      d.tag(p1, 'src', 'Sect', [srcHead, quote]),
      instruction,
      d.tag(p1, 'button', 'Link', [
        (() => {
          d.artDraw(p1, PANEL(48, 300, 60, 60), 'Layout')
          const arrow = PATH([[60, 330], [86, 330]]) + '\n' + PATH([[80, 336], [90, 330], [80, 324]], 2)
          p1.content.push(`/Span << /MCID ${p1.mcid} >> BDC\n${arrow}\nEMC`)
          p1.mcidOf.set('icon', p1.mcid++)
          return d.tag(p1, 'icon', 'Figure', ['@icon'], { alt: 'A right arrow points to the schedule.' })
        })(),
        d.tag(p1, 'btn', 'P', ['@btn-label']),
        '!jump',
      ], { alt: 'View the schedule. The arrow points to the schedule.' }),
    ])]
    d.text(p2, 'target', 'The schedule', 48, 700, { size: 20, bold: true })
    p2.roots = [d.tag(p2, 'Document', [d.tag(p2, 'th', 'H1', ['@target']), para(d, p2, 'td', 'Permits are processed on Tuesdays.', 48, 650)])]
  },
})

specs.push({
  id: 'o05', lang: 'de-CH', infoTitle: 'Gemeinde Heiderain | Abholung von Containern', pages: 4,
  fill(d, [p1, p2, p3, p4]) {
    header(d, p1, 'Gemeinde Heiderain'); header(d, p2, 'Gemeinde Heiderain'); header(d, p3, 'Gemeinde Heiderain'); header(d, p4, 'Gemeinde Heiderain')
    footer(d, p1, 'Heiderain | 1'); footer(d, p2, 'Heiderain | 2'); footer(d, p3, 'Heiderain | 3'); footer(d, p4, 'Heiderain | 4')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Abholung von Containern'),
      para(d, p1, 'intro', 'Gehen Sie nach den drei Schritten vor.', 48, 668),
      sect(d, p1, [head2(d, p1, 's1', '1. Termin buchen', 62, 590), para(d, p1, 's1b', 'Rufen Sie das Werkhofsekretariat an.', 62, 556)]),
      sect(d, p1, [head2(d, p1, 's2', '2. Schlüssel abholen', 326, 590), para(d, p1, 's2b', 'Der Schlüssel liegt im Briefkasten 12.', 326, 556)]),
    ])]
    d.text(p2, 'marker', '[A]', 260, 626, { size: 10, bold: true })
    d.text(p2, 'source', '[A] Containerreglement Heiderain, Ziffer 4.', 48, 360, { size: 11 })
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Regeln für die Nutzung'),
      para(d, p2, 'intro', 'Beachten Sie die nachstehende Regel.', 48, 668),
      para(d, p2, 'rule', 'Geben Sie den Schlüssel nie weiter.', 48, 620, { bold: true }),
      d.tag(p2, 'rule-marker', 'P', [d.tag(p2, 'ref', 'Reference', ['@marker'])]),
      d.tag(p2, 'src-el', 'P', ['@source']),
    ])]
    d.artDraw(p3, L(48, 660, 547, 660), 'Layout')
    d.text(p3, 'lbl-name', 'Name des Abholenden', 63, 600, { bold: true })
    d.artDraw(p3, L(63, 560, 320, 560), 'Layout')
    const formTag = d.tag(p3, 'form', 'Form', ['@lbl-name'], { printField: { role: 'tv', desc: 'Name des Abholenden' } })
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Formular'),
      para(d, p3, 'intro', 'Füllen Sie das Formular handschriftlich aus.', 48, 690),
      formTag,
      para(d, p3, 'tail', 'Geben Sie das Formular am Schalter ab.', 48, 500),
    ])]
    // wordmark on page 4: outlined letters drawn as rectangles, alt + ActualText
    const rects = []
    for (let i = 0; i < 4; i++) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if ((i === 0 && r < 3 && c === 0) || (i === 2 && (r === 0 || r === 2)) || (i === 3 && (c === 2 || r === 4))) rects.push(`0.1 0.15 0.2 rg ${215 + i * 50 + c * 11} ${503 + r * 11} 9 9 re f`)
    }
    p4.content.push(`/Span << /MCID ${p4.mcid} >> BDC\n${rects.join('\n')}\nEMC`)
    p4.mcidOf.set('sign', p4.mcid++)
    p4.roots = [d.tag(p4, 'Document', [
      title(d, p4, 'Kennzeichnung der Stelle'),
      para(d, p4, 'intro', 'Achten Sie auf das Schild am Tor.', 48, 690),
      d.tag(p4, 'sign', 'Figure', ['@sign'], { alt: 'Eine vierbuchstabige schwarze Aufschrift in Schablonenschrift.', actual: 'TORW' }),
      para(d, p4, 'tail', 'Melden Sie beschädigte Schilder dem Werkhof.', 48, 470),
    ])]
  },
})

specs.push({
  id: 'o06', lang: 'en-CH', infoTitle: 'Borough of Ashlingley | Lost property office', pages: 3,
  fill(d, [p1, p2, p3]) {
    header(d, p1, 'Borough of Ashlingley'); header(d, p2, 'Borough of Ashlingley'); header(d, p3, 'Borough of Ashlingley')
    footer(d, p1, 'Ashlingley | 1'); footer(d, p2, 'Ashlingley | 2'); footer(d, p3, 'Ashlingley | 3')
    d.text(p1, 'answer', 'There is no charge for lost property.', 48, 500, { size: 22, bold: true, color: ACCENT })
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Lost property office'),
      para(d, p1, 'intro', 'The office keeps found items for three months.', 48, 668),
      d.tag(p1, 'ans', 'P', ['@answer']),
    ])]
    const cards = [['Keys', 'Hand keys to the porter.'], ['Bags', 'Describe the bag at the desk.'], ['Bikes', 'Bring a proof of ownership.'], ['Books', 'Ask the library shelf.']]
    const cardTags = cards.map(([h, t], i) => {
      const x = i % 2 ? 312 : 48, y = i < 2 ? 640 : 500
      d.artDraw(p2, PANEL(x, y - 90, 236, 100), 'Layout')
      return d.tag(p2, `card-${i}`, 'Sect', [head2(d, p2, `ch-${i}`, h, x + 14, y - 20), para(d, p2, `cb-${i}`, t, x + 14, y - 52)])
    })
    p2.roots = [d.tag(p2, 'Document', [title(d, p2, 'How to reclaim items'), ...cardTags])]
    // decorative wave (artifact, untagged)
    const wave = PATH([[67, 523], [110, 563], [153, 523], [196, 563], [239, 523], [282, 563], [325, 523], [368, 563], [411, 523], [454, 563], [497, 523]])
    d.artDraw(p3, wave, 'Layout')
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Evening hours'),
      para(d, p3, 'h', 'The office closes at 18:00 on weekdays.', 48, 430),
      para(d, p3, 'd', 'The desk shuts fifteen minutes earlier.', 48, 400),
    ])]
  },
})

specs.push({
  id: 'o07', lang: 'fr-CH', infoTitle: 'Commune de Roche-Pâle | Inscriptions aux ateliers', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Commune de Roche-Pâle'); header(d, p2, 'Commune de Roche-Pâle')
    footer(d, p1, 'Roche-Pâle | 1'); footer(d, p2, 'Roche-Pâle | 2')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Inscriptions aux ateliers'),
      para(d, p1, 'intro', 'Les ateliers municipaux reprennent en automne.', 48, 668),
      d.tag(p1, 'main', 'Sect', [head2(d, p1, 'mh', 'Pour vous inscrire', 48, 600), para(d, p1, 'mb', ['Présentez votre carte au guichet.', 'Le paiement se fait sur place.'], 48, 566)]),
      d.tag(p1, 'side', 'Sect', [head2(d, p1, 'sh', 'Après l’inscription', 372, 600), para(d, p1, 'sb', ['Vous recevez un reçu.', 'Conservez-le pour l’entrée.'], 372, 566)]),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Ateliers proposés'),
      table(d, p2, { x: 48, y: 620, widths: [220, 160, 120], rows: [['Atelier', 'Jour', 'Salle'], ['Couture', 'Lundi', 'A2'], ['Menuiserie', 'Jeudi', 'B1']] }),
      para(d, p2, 'tail', 'Les places sont limitées à douze personnes.', 48, 480),
    ])]
  },
})

specs.push({
  id: 'o08', lang: 'de-CH', infoTitle: 'Gemeinde Buchenwall | Waldabholung', pages: 5, parentTreeKids: true,
  fill(d, [p1, p2, p3, p4, p5]) {
    for (const [i, p] of [p1, p2, p3, p4, p5].entries()) { header(d, p, 'Gemeinde Buchenwall', `Seite ${i + 1} von 5`); footer(d, p, `Buchenwall | ${i + 1}`) }
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Waldabholung im Herbst'),
      para(d, p1, 'intro', 'Brennholz kann ab Oktober abgeholt werden.', 48, 668),
      list(d, p1, { items: ['Sägen Sie die Stämme vor Ort.', 'Entfernen Sie Rinde und Äste.', 'Nehmen Sie nur die zugeteilte Menge.'], x: 48, y: 600, numbering: 'Decimal', numeric: true }),
    ])]
    d.text(p2, 'kern', ['Buchenwall vergibt', 'Holzlose pro Haushalt.'], 48, 620, { tj: ['Buchenwall', 12, ' vergibt ', 8, 'Holzlose pro Haushalt.'] })
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Zugeteilte Mengen'),
      d.tag(p2, 'k', 'P', ['@kern']),
      table(d, p2, { x: 48, y: 550, widths: [180, 160, 160], rows: [['Los-Typ', 'Raumeter', 'Preis'], ['Klein', '2', 'CHF 60'], ['Gross', '4', 'CHF 110']], rowHeaders: true }),
    ])]
    d.text(p3, 'note', '(1) Die Preise gelten für Mitglieder der Waldgenossenschaft.', 48, 620, { size: 11 })
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Hinweise zur Abrechnung'),
      para(d, p3, 'intro', 'Beachten Sie die nachstehende Anmerkung.', 48, 668),
      d.tag(p3, 'n', 'Note', [d.tag(p3, 'np', 'P', ['@note'])]),
      para(d, p3, 'tail', 'Die Rechnung kommt per Post.', 48, 560),
    ])]
    p4.roots = [d.tag(p4, 'Document', [
      title(d, p4, 'Wegbeschreibung'),
      para(d, p4, 'i', 'Der Waldweg beginnt hinter der Kläranlage.', 48, 668, { mode: 'hex' }),
      list(d, p4, { items: ['Folgen Sie dem Weg bis zur Brücke.', 'Biegen Sie danach links ab.'], x: 48, y: 600, numbering: 'Disc' }),
    ])]
    p5.roots = [d.tag(p5, 'Document', [
      title(d, p5, 'Kontakt'),
      para(d, p5, 'c', 'Werkhof Buchenwall, Telefon 031 000 00 00.', 48, 668),
    ])]
  },
})

specs.push({
  id: 'o09', lang: 'de-CH', infoTitle: 'Gemeinde Farnwiese | Regeln für den Lagerplatz', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Gemeinde Farnwiese'); header(d, p2, 'Gemeinde Farnwiese')
    footer(d, p1, 'Farnwiese | 1'); footer(d, p2, 'Farnwiese | 2')
    // a genuine two-column table whose cells are sentences (not prose-as-table)
    const cell = (id, text, x, y, bold) => { d.text(p2, id, text, x, y, { bold, lead: 15 }); return d.tag(p2, id + '-t', 'TD', ['@' + id]) }
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Regeln für den Lagerplatz'),
      para(d, p1, 'intro', 'Auf dem Lagerplatz gelten die nachstehenden Regeln.', 48, 668),
      table(d, p1, { x: 48, y: 620, widths: [250, 250], rows: [['Thema', 'Regel'], ['Zugang', 'Der Platz ist nur tagsüber offen.'], ['Feuer', 'Offenes Feuer ist verboten.']] }),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Häufige Fälle'),
      d.tag(p2, 'r0', 'TR', [cell('c0', 'Was ist mit Paletten?', 60, 640, true), cell('c1', 'Paletten dürfen nur gestapelt gelagert werden.', 320, 640, false)]),
      d.tag(p2, 'r1', 'TR', [cell('c2', 'Und mit Kartons?', 60, 590, true), cell('c3', 'Kartons gehören in die Presscontainer am Tor.', 320, 590, false)]),
    ])]
  },
})

specs.push({
  id: 'o10', lang: 'en-CH', infoTitle: 'Borough of Elmshollow | Sack labels explained', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Elmshollow'); header(d, p2, 'Borough of Elmshollow')
    footer(d, p1, 'Elmshollow | 1'); footer(d, p2, 'Elmshollow | 2')
    d.artDraw(p1, PANEL(48, 530, 499, 80), 'Layout')
    d.text(p1, 'legend', 'GL = glass drop-off', 65, 560, { size: 20, bold: true })
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Sack labels explained'),
      para(d, p1, 'intro', 'Look for the printed label on replacement sacks.', 48, 668),
      d.tag(p1, 'lg', 'P', ['@legend']),
      para(d, p1, 'tail', 'The letters name the material, not a size.', 48, 480),
    ])]
    d.text(p2, 'f', 'A = 4 * B + 2', 65, 560, { size: 19, bold: true })
    const formula = d.tag(p2, 'fe', 'Formula', ['@f'], { alt: 'A equals four times B plus two.' })
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Container maths'),
      para(d, p2, 'intro', 'The depot computes container slots with this expression.', 48, 668),
      d.tag(p2, 'fl', 'P', [formula]),
    ])]
  },
})

specs.push({
  id: 'o11', lang: 'fr-CH', infoTitle: 'Commune de Brume-sur-Loth | Prêt de remorques', pages: 3,
  fill(d, [p1, p2, p3]) {
    header(d, p1, 'Commune de Brume-sur-Loth'); header(d, p2, 'Commune de Brume-sur-Loth'); header(d, p3, 'Commune de Brume-sur-Loth')
    footer(d, p1, 'Brume-sur-Loth | 1'); footer(d, p2, 'Brume-sur-Loth | 2'); footer(d, p3, 'Brume-sur-Loth | 3')
    d.text(p2, 'en', ['English instructions', 'Ask at the depot door.', 'Return the trailer by noon.'], 326, 600)
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Prêt de remorques'),
      para(d, p1, 'intro', 'La commune prête deux remorques aux habitants.', 48, 668),
      list(d, p1, { items: ['Réservez au guichet.', 'Vérifiez l’attelage avant de partir.'], x: 48, y: 600, numbering: 'Decimal', numeric: true }),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Modalités du prêt'),
      para(d, p2, 'intro', 'Le prêt est gratuit pour les particuliers.', 48, 668),
      d.tag(p2, 'en-el', 'P', ['@en'], { lang: 'en-CH' }),
    ])]
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Retour des remorques'),
      para(d, p3, 'intro', 'Rapportez la remorque propre.', 48, 668),
    ])]
  },
})

specs.push({
  id: 'o12', lang: 'de-CH', infoTitle: 'Gemeinde Steinigen | Kartenlesegeräte ausleihen', pages: 2, forms: true,
  fill(d, [p1, p2]) {
    header(d, p1, 'Gemeinde Steinigen'); header(d, p2, 'Gemeinde Steinigen')
    footer(d, p1, 'Steinigen | 1'); footer(d, p2, 'Steinigen | 2')
    // nested form XObjects: outer card /FmCard contains inner /FmIcon and text
    // the tagged text inside the card is referenced with an MCR
    p1.content.push('q 1 0 0 1 48 560 cm /FmCard Do Q')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Kartenlesegeräte ausleihen'),
      para(d, p1, 'intro', 'Die Bibliothek verleiht Kartenlesegeräte.', 48, 668),
      d.tag(p1, 'card', 'P', ['$FmCard:0']),
      para(d, p1, 'tail', 'Die Ausleihe dauert maximal zwei Wochen.', 48, 520),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Gebühren'),
      table(d, p2, { x: 48, y: 620, widths: [250, 160], rows: [['Dauer', 'Gebühr'], ['1 Woche', 'gratis'], ['2 Wochen', 'CHF 5']] }),
    ])]
  },
  makeForms(mkForm, doc) {
    // inner icon: a small vector, itself a form (nested one level)
    const inner = `q 0.05 0.35 0.4 RG 2 w 0 0 m 12 0 l S Q`
    const icon = mkForm('FmIcon', '/BBox [0 0 16 16] /Matrix [1 0 0 1 0 0]', inner)
    const outer = `q 0.92 0.96 0.95 rg 0 0 236 90 re f Q\nq 1 0 0 1 10 30 cm /FmIcon Do Q\n/Span << /MCID 0 >> BDC\nBT /FB 12 Tf 0.1 0.15 0.2 rg 1 0 0 1 40 40 Tm (Ausweis nicht vergessen.) Tj ET\nEMC`
    const card = mkForm('FmCard', `/BBox [0 0 236 90] /Matrix [1 0 0 1 0 0] /Resources << /Font << /FR ${doc.fonts[0]} /FB ${doc.fonts[1]} >> /XObject << /FmIcon ${doc.b.ref(icon)} >> >>`, outer)
  },
})

specs.push({
  id: 'o13', lang: 'en-CH', infoTitle: 'Borough of Fenmorris | Sports hall bookings', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Fenmorris'); header(d, p2, 'Borough of Fenmorris')
    footer(d, p1, 'Fenmorris | 1'); footer(d, p2, 'Fenmorris | 2')
    const comment = d.addAnnot('note', 0, 'Text', [323, 560, 339, 576], 'For step 1: bring your own padlock.')
    d.text(p1, 'anchor', '1. Book the hall at the desk.', 48, 570)
    d.text(p1, 'next', '2. Collect the key from the porter.', 48, 500)
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Sports hall bookings'),
      para(d, p1, 'intro', 'Bookings open on the first Monday of the month.', 48, 668),
      d.tag(p1, 'a', 'P', ['@anchor']),
      d.tag(p1, 'comment', 'Annot', ['!note'], { alt: 'For step 1: bring your own padlock.' }),
      d.tag(p1, 'n', 'P', ['@next']),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Fees'),
      table(d, p2, { x: 48, y: 620, widths: [220, 160], rows: [['Hall', 'Per hour'], ['Main hall', 'GBP 12'], ['Studio', 'GBP 8']] }),
    ])]
  },
})

specs.push({
  id: 'o14', lang: 'en-CH', infoTitle: 'Borough of Quarrow | Depot exit', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Quarrow'); header(d, p2, 'Borough of Quarrow')
    footer(d, p1, 'Quarrow | 1'); footer(d, p2, 'Quarrow | 2')
    d.artDraw(p1, PANEL(48, 480, 499, 160), 'Layout')
    p1.content.push(`/Span << /MCID ${p1.mcid} >> BDC\n${PATH([[146, 557], [381, 557]])}\nEMC`)
    p1.mcidOf.set('stem', p1.mcid++)
    p1.content.push(`/Span << /MCID ${p1.mcid} >> BDC\n${PATH([[387, 590], [421, 557], [387, 524]])}\nEMC`)
    p1.mcidOf.set('head', p1.mcid++)
    const stem = d.tag(p1, 'stem', 'Span', ['@stem'])
    const head = d.tag(p1, 'head', 'Span', ['@head'])
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Depot exit'),
      para(d, p1, 'intro', 'Follow the arrow to reach the exit ramp.', 48, 690),
      d.tag(p1, 'arrow', 'Figure', [stem, head], { alt: 'Right arrow: the exit is to the right.' }),
      para(d, p1, 'tail', 'Keep the lane clear of pallets.', 48, 440),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Opening times'),
      para(d, p2, 'i', 'The depot opens at 07:00 on weekdays.', 48, 668),
    ])]
  },
})

specs.push({
  id: 'o15', lang: 'fr-CH', infoTitle: 'Commune de Pernis-le-Haut | Tarifs de la salle', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Commune de Pernis-le-Haut'); header(d, p2, 'Commune de Pernis-le-Haut')
    footer(d, p1, 'Pernis-le-Haut | 1'); footer(d, p2, 'Pernis-le-Haut | 2')
    d.text(p1, 'caption', 'Tarifs soir : location à partir de 18 h', 48, 630, { bold: true, size: 14, color: ACCENT })
    const cap = d.tag(p1, 'cap', 'Caption', ['@caption'])
    const body = table(d, p1, { x: 48, y: 590, widths: [240, 250], rows: [['Salle', 'Tarif soir'], ['Grande salle', 'CHF 120'], ['Petite salle', 'CHF 70']] })
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Tarifs de la salle'),
      para(d, p1, 'intro', 'Les tarifs du soir s’appliquent après 18 h.', 48, 668),
      d.tag(p1, 't', 'Table', [cap, body]),
      para(d, p1, 'tail', 'Demandez les tarifs de jour au guichet.', 48, 440),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Réservations'),
      para(d, p2, 'i', 'Les réservations se font par écrit.', 48, 668),
    ])]
  },
})

specs.push({
  id: 'o16', lang: 'de-CH', infoTitle: 'Gemeinde Rickenmoos | Wasserversorgung im Sommer', pages: 2,
  xmpTitle: 'Rickenmoos Wasserversorgung Sommer',
  fill(d, [p1, p2]) {
    header(d, p1, 'Gemeinde Rickenmoos', 'Seite 1 von 2')
    header(d, p2, 'Gemeinde Rickenmoos', 'Seite 2 von 2')
    footer(d, p1, 'Rickenmoos | 1'); footer(d, p2, 'Rickenmoos | 2')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Wasserversorgung im Sommer'),
      para(d, p1, 'intro', 'Bei anhaltender Trockenheit gilt ein Verbrauchsverbot.', 48, 668),
      sect(d, p1, [head2(d, p1, 'h1', '1. Garten bewässern', 62, 590), para(d, p1, 'b1', 'Bewässern Sie nur zwischen 19 und 21 Uhr.', 62, 556)]),
      sect(d, p1, [head2(d, p1, 'h2', '2. Pool füllen', 326, 590), para(d, p1, 'b2', 'Das Füllen ist nur mit Bewilligung erlaubt.', 326, 556)]),
    ])]
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Weitere Einschränkungen'),
      para(d, p2, 'i', 'Autowaschen ist auf öffentlichen Plätzen verboten.', 48, 668),
    ])]
  },
})

specs.push({
  id: 'o17', lang: 'en-CH', infoTitle: 'Borough of Coppice End | Locker tariff', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Borough of Coppice End'); header(d, p2, 'Borough of Coppice End')
    footer(d, p1, 'Coppice End | 1'); footer(d, p2, 'Coppice End | 2')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Locker tariff'),
      para(d, p1, 'intro', 'The pool charges a small locker fee.', 48, 668),
      table(d, p1, { x: 48, y: 620, widths: [240, 200], rows: [['Format', 'Per visit'], ['Large locker', 'GBP 1'], ['Small locker', 'GBP 0.50']] }),
    ])]
    p2.roots = [d.tag(p2, 'Document', [title(d, p2, 'Lost keys'), para(d, p2, 'i', 'A lost key costs GBP 5.', 48, 668)])]
  },
})

specs.push({
  id: 'o18', lang: 'de-CH', infoTitle: 'Gemeinde Winterau | Schlüsselrückgabe', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Gemeinde Winterau'); header(d, p2, 'Gemeinde Winterau')
    footer(d, p1, 'Winterau | 1'); footer(d, p2, 'Winterau | 2')
    // numbered steps read out of geometric order (step 1 lower, step 2 higher)
    d.text(p1, 's2', '2. Schlüssel in den Briefkasten', 320, 640, { bold: true })
    d.text(p1, 's1', '1. Fenster schliessen', 320, 560, { bold: true })
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Schlüsselrückgabe'),
      para(d, p1, 'intro', 'Beim Verlassen des Vereinsheims gelten zwei Schritte.', 48, 668),
      d.tag(p1, 'st1', 'P', ['@s1']),
      d.tag(p1, 'st2', 'P', ['@s2']),
    ])]
    p2.roots = [d.tag(p2, 'Document', [title(d, p2, 'Öffnungszeiten'), para(d, p2, 'i', 'Das Heim ist bis 22 Uhr geöffnet.', 48, 668)])]
  },
})

specs.push({
  id: 'o19', lang: 'fr-CH', infoTitle: 'Commune de Sarcellebourg | Entretien des berges', pages: 2,
  fill(d, [p1, p2]) {
    header(d, p1, 'Commune de Sarcellebourg'); header(d, p2, 'Commune de Sarcellebourg')
    footer(d, p1, 'Sarcellebourg | 1'); footer(d, p2, 'Sarcellebourg | 2')
    d.text(p1, 'name', 'Le hangar Gutenbrunn reste accessible depuis la cour.', 48, 600)
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Entretien des berges'),
      para(d, p1, 'intro', 'Les travaux de printemps commencent en avril.', 48, 668),
      d.tag(p1, 'nm', 'P', ['@name']),
    ])]
    p2.roots = [d.tag(p2, 'Document', [title(d, p2, 'Accès au chantier'), para(d, p2, 'i', 'Le passage piéton reste ouvert.', 48, 668)])]
  },
})

specs.push({
  id: 'o20', lang: 'en-CH', infoTitle: 'Borough of Mistley Marsh | Recycling point rules', pages: 3, objstm: true, xrefStream: true,
  fill(d, [p1, p2, p3]) {
    header(d, p1, 'Borough of Mistley Marsh'); header(d, p2, 'Borough of Mistley Marsh'); header(d, p3, 'Borough of Mistley Marsh')
    footer(d, p1, 'Mistley Marsh | 1'); footer(d, p2, 'Mistley Marsh | 2'); footer(d, p3, 'Mistley Marsh | 3')
    p1.roots = [d.tag(p1, 'Document', [
      title(d, p1, 'Recycling point rules'),
      para(d, p1, 'intro', 'The recycling point is open during daylight.', 48, 668),
      sect(d, p1, [head2(d, p1, 'h1', '1. Sort your items', 62, 590), para(d, p1, 'b1', 'Glass goes into the green containers.', 62, 556)]),
      sect(d, p1, [head2(d, p1, 'h2', '2. Flatten cardboard', 326, 590), para(d, p1, 'b2', 'Flatten boxes before posting them.', 326, 556)]),
    ])]
    d.text(p2, 'f', 'P = 3 * Q + 1', 65, 560, { size: 19, bold: true })
    const formula = d.tag(p2, 'fe', 'Formula', ['@f'], { alt: 'P equals three times Q plus one.' })
    p2.roots = [d.tag(p2, 'Document', [
      title(d, p2, 'Container capacity'),
      para(d, p2, 'intro', 'The depot computes container slots with this expression.', 48, 668),
      d.tag(p2, 'fl', 'P', [formula]),
    ])]
    p3.roots = [d.tag(p3, 'Document', [
      title(d, p3, 'Contact'),
      para(d, p3, 'c', 'Ring the depot on 01600 000000.', 48, 668),
    ])]
  },
})


export function generate(dir) {
  mkdirSync(dir, { recursive: true })
  const written = []
  for (const spec of specs) {
    const d = new Doc(spec)
    const bytes = d.build(spec)
    writeFileSync(join(dir, spec.id + '.pdf'), bytes)
    written.push(spec.id + '.pdf')
  }
  return written
}

export { specs }
