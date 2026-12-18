// Writes the synthetic acceptance fixtures to workbench/fixtures/pdf/.
//   node workbench/fixtures/generate.ts
// All content is invented. Output is byte-for-byte reproducible (qpdf with static IDs for the encrypted case).
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PdfBuilder, name, raw, show, text, xmpPacket, type Ref } from './pdf-builder.ts'

const OUT = join(import.meta.dirname, 'pdf')
const W = 595
const H = 842

type Rgb = readonly [number, number, number]
type Img = { w: number; h: number; gray: boolean; data: Buffer }
type Block =
  | { kind: 'text'; tag: string; lines: ReadonlyArray<string>; x: number; y: number; size?: number; bold?: boolean; color?: Rgb }
  | { kind: 'image'; tag: 'Figure'; alt?: string; x: number; y: number; w: number; h: number; image: Img }
  | { kind: 'logo'; tag: 'Figure'; alt?: string; x: number; y: number; color: Rgb }
type Page = { blocks: ReadonlyArray<Block>; structOrder?: ReadonlyArray<number> }
type Doc = {
  pages: ReadonlyArray<Page>
  tagged: boolean
  title?: string
  xmpTitle?: string | false
  lang?: string
  displayDocTitle?: boolean
  pdfua?: boolean
  extraCatalog?: (b: PdfBuilder, pageRefs: ReadonlyArray<Ref>) => Record<string, unknown>
}

function barChart(): Img {
  const w = 240, h = 150, data = Buffer.alloc(w * h * 3, 255)
  const values = [1200, 1350, 1500, 1850, 2100]
  const px = (x: number, y: number, c: Rgb) => { const i = (y * w + x) * 3; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2] }
  for (let x = 20; x < w - 10; x++) px(x, h - 20, [40, 40, 40])
  for (let y = 10; y < h - 20; y++) px(20, y, [40, 40, 40])
  values.forEach((v, i) => {
    const top = h - 20 - Math.round((v / 2200) * (h - 35))
    for (let x = 32 + i * 42; x < 32 + i * 42 + 28; x++) for (let y = top; y < h - 20; y++) px(x, y, [31, 78, 140])
  })
  return { w, h, gray: false, data }
}

function scannedPage(): Img {
  const w = 600, h = 848, data = Buffer.alloc(w * h, 246)
  for (let line = 0; line < 34; line++) {
    const y0 = 90 + line * 21, len = line % 7 === 6 ? 260 : 440 - ((line * 37) % 90)
    if (line === 0) continue
    for (let y = y0; y < y0 + 8; y++) for (let x = 70; x < 70 + len; x++) if ((x * 7 + y * 3) % 11 > 2) data[y * w + x] = 40
  }
  for (let y = 40; y < 64; y++) for (let x = 70; x < 330; x++) if ((x + y) % 5 > 0) data[y * w + x] = 25
  return { w, h, gray: true, data }
}

function build(doc: Doc): Buffer {
  const b = new PdfBuilder()
  const catalog = b.reserve(), pagesRef = b.reserve(), font = b.reserve(), fontBold = b.reserve()
  b.set(font, { Type: 'Font', Subtype: 'Type1', BaseFont: 'Helvetica', Encoding: 'WinAnsiEncoding' })
  b.set(fontBold, { Type: 'Font', Subtype: 'Type1', BaseFont: 'Helvetica-Bold', Encoding: 'WinAnsiEncoding' })
  const structRoot = doc.tagged ? b.reserve() : null
  const docElem = doc.tagged ? b.reserve() : null
  const pageRefs: Ref[] = []
  const elems: Ref[] = []
  const parentTreeNums: Array<number | Ref[]> = []

  doc.pages.forEach((page, pageIndex) => {
    const pageRef = b.reserve()
    pageRefs.push(pageRef)
    const xobjects: Record<string, Ref> = {}
    const byMcid: Ref[] = []
    const pageElems: Array<{ elem: Ref; block: Block }> = []
    const ops: string[] = []
    page.blocks.forEach((block, i) => {
      const mcid = i
      const tagOpen = doc.tagged ? `/${block.tag} <</MCID ${mcid}>> BDC\n` : ''
      const tagClose = doc.tagged ? 'EMC\n' : ''
      if (block.kind === 'text') {
        const size = block.size ?? 11, lead = size * 1.35
        const c = block.color ?? [0, 0, 0]
        const body = block.lines.map((l, k) => `1 0 0 1 ${block.x} ${block.y - k * lead} Tm ${show(l)} Tj`).join('\n')
        ops.push(`${tagOpen}BT /${block.bold ? 'F2' : 'F1'} ${size} Tf ${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)} rg\n${body}\nET\n${tagClose}`)
      } else if (block.kind === 'image') {
        const im = block.image
        const ref = b.stream({ Type: 'XObject', Subtype: 'Image', Width: im.w, Height: im.h, ColorSpace: im.gray ? 'DeviceGray' : 'DeviceRGB', BitsPerComponent: 8 }, im.data)
        const key = `Im${i}`
        xobjects[key] = ref
        ops.push(`${tagOpen}q ${block.w} 0 0 ${block.h} ${block.x} ${block.y} cm /${key} Do Q\n${tagClose}`)
      } else {
        const { x, y, color: c } = block
        const rgb = `${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)} rg`
        ops.push(`${tagOpen}q ${rgb} ${x} ${y} m ${x + 18} ${y + 34} l ${x + 36} ${y} l h f ${x + 44} ${y} 70 9 re f ${x + 44} ${y + 13} 52 9 re f ${x + 44} ${y + 26} 36 8 re f Q\n${tagClose}`)
      }
      if (doc.tagged) {
        const elem = b.reserve()
        byMcid[mcid] = elem
        pageElems.push({ elem, block })
      }
    })
    const content = b.stream({}, ops.join(''))
    if (doc.tagged) {
      const order = page.structOrder ?? page.blocks.map((_, i) => i)
      order.forEach(i => {
        const { elem, block } = pageElems[i]!
        b.set(elem, { Type: 'StructElem', S: block.tag, P: docElem!, Pg: pageRef, K: i, ...(block.kind !== 'text' && block.alt ? { Alt: text(block.alt) } : {}) })
        elems.push(elem)
      })
      parentTreeNums.push(pageIndex, byMcid)
    }
    b.set(pageRef, {
      Type: 'Page', Parent: pagesRef, MediaBox: [0, 0, W, H], Contents: content,
      Resources: { Font: { F1: font, F2: fontBold }, ...(Object.keys(xobjects).length ? { XObject: xobjects } : {}) },
      ...(doc.tagged ? { StructParents: pageIndex, Tabs: 'S' } : {}),
    })
  })

  b.set(pagesRef, { Type: 'Pages', Kids: pageRefs, Count: pageRefs.length })
  if (doc.tagged) {
    const parentTree = b.add({ Nums: parentTreeNums.map(n => (typeof n === 'number' ? n : raw('[' + n.map(r => `${r.ref} 0 R`).join(' ') + ']'))) })
    b.set(docElem!, { Type: 'StructElem', S: 'Document', P: structRoot!, K: elems })
    b.set(structRoot!, { Type: 'StructTreeRoot', K: [docElem!], ParentTree: parentTree, ParentTreeNextKey: doc.pages.length })
  }
  const xmpTitle = doc.xmpTitle === false ? undefined : doc.xmpTitle ?? doc.title
  const metadata = xmpTitle || doc.pdfua ? b.stream({ Type: 'Metadata', Subtype: 'XML' }, Buffer.from(xmpPacket({ ...(xmpTitle ? { title: xmpTitle } : {}), pdfua: !!doc.pdfua }), 'utf8'), false) : null
  const info = b.add({ Producer: text('pdf-check Testvorlagen (synthetisch)'), ...(doc.title ? { Title: text(doc.title) } : {}) })
  b.set(catalog, {
    Type: 'Catalog', Pages: pagesRef,
    ...(doc.tagged ? { StructTreeRoot: structRoot!, MarkInfo: { Marked: true } } : {}),
    ...(doc.lang ? { Lang: text(doc.lang) } : {}),
    ...(doc.displayDocTitle !== undefined ? { ViewerPreferences: { DisplayDocTitle: doc.displayDocTitle } } : {}),
    ...(metadata ? { Metadata: metadata } : {}),
    ...((doc.extraCatalog?.(b, pageRefs) ?? {}) as Record<string, never>),
  })
  return b.build({ Root: catalog, Info: info })
}

// ---------- content ----------

const T = (tag: string, y: number, lines: ReadonlyArray<string>, extra: Partial<Extract<Block, { kind: 'text' }>> = {}): Block =>
  ({ kind: 'text', tag, lines, x: 64, y, size: tag === 'H1' ? 20 : tag === 'H2' ? 15 : tag === 'H3' ? 13 : 11, bold: /^H\d$/.test(tag), ...extra })

const intro = [
  'Die Fachstelle Muster berät Verwaltung und Bevölkerung zu digitalen Angeboten.',
  'Dieser Bericht fasst die Arbeit des Jahres 2026 zusammen. Alle Angaben sind',
  'frei erfunden und dienen ausschliesslich als Testvorlage.',
]
const body = [
  'Im Berichtsjahr wurden 214 Anfragen beantwortet. Die meisten betrafen Formulare,',
  'Merkblätter und Berichte im PDF-Format. Viele Dokumente entstehen in Word und',
  'werden ohne Prüfung veröffentlicht. Fehlende Titel und Sprachangaben sind häufig.',
]

const report = (overrides: Partial<Doc> = {}): Doc => ({
  tagged: true, title: 'Jahresbericht 2026 der Fachstelle Muster', lang: 'de-CH', displayDocTitle: true,
  pages: [{ blocks: [T('H1', 760, ['Jahresbericht 2026']), T('P', 720, intro), T('H2', 650, ['Anfragen und Beratung']), T('P', 620, body)] }],
  ...overrides,
})

const fixtures: Record<string, Doc> = {
  '01-titelanzeige-fehlt': report({ displayDocTitle: false }),
  '02-metadaten-fehlen': {
    tagged: true,
    pages: [{ blocks: [T('H1', 760, ['Merkblatt Parkkarten für Anwohnende']), T('P', 720, [
      'Wer in einer Blauen Zone wohnt, kann eine Parkkarte beantragen. Die Karte gilt',
      'für ein Fahrzeug und ein Jahr. Für die Anmeldung braucht es den Fahrzeugausweis',
      'und eine gültige Wohnadresse in der Zone. Die Gebühr wird jährlich in Rechnung',
      'gestellt. Bei einem Umzug muss die Karte neu beantragt werden. Die Verwaltung',
      'prüft die Angaben und stellt die Karte innerhalb von zehn Arbeitstagen aus.',
    ]), T('H2', 610, ['Gebühren']), T('P', 580, ['Die Jahresgebühr beträgt 140 Franken. Für Fahrzeuge mit Elektroantrieb gilt', 'derselbe Betrag. Eine Rückerstattung ist bei Wegzug anteilmässig möglich.'])] }],
  },
  '03-gueltige-struktur': report({
    pdfua: true,
    pages: [{ blocks: [
      T('H1', 760, ['Jahresbericht 2026']), T('P', 720, intro), T('H2', 650, ['Anfragen und Beratung']), T('P', 620, body),
      { kind: 'image', tag: 'Figure', alt: 'Balkendiagramm: Anfragen pro Jahr von 2022 bis 2026, stetiger Anstieg von 1200 auf 2100.', x: 64, y: 360, w: 240, h: 150, image: barChart() },
      T('Caption', 340, ['Abbildung 1: Anfragen 2022 bis 2026']),
    ] }],
  }),
  '04-bild-ohne-alternativtext': report({
    pages: [{ blocks: [
      T('H1', 760, ['Jahresbericht 2026']), T('P', 720, intro), T('H2', 650, ['Entwicklung der Anfragen']),
      { kind: 'image', tag: 'Figure', x: 64, y: 470, w: 240, h: 150, image: barChart() },
      T('Caption', 450, ['Abbildung 1: Anfragen 2022 bis 2026, Anstieg von 1200 auf 2100 pro Jahr']),
      T('P', 410, body),
    ] }],
  }),
  '05-ueberschrift-sprung': report({
    title: 'Leitfaden Barrierefreie Dokumente',
    pages: [{ blocks: [
      T('H1', 760, ['Leitfaden Barrierefreie Dokumente']), T('P', 720, ['Dieser Leitfaden zeigt, wie Dokumente zugänglich werden. Er richtet sich an', 'Redaktionen und Fachstellen, die Berichte und Merkblätter veröffentlichen.']),
      T('H3', 670, ['Überschriften richtig setzen']), T('P', 645, ['Überschriften gliedern den Text. Hilfstechnologien nutzen sie zur Navigation.', 'Die Ebenen sollen ohne Sprung aufeinander folgen.']),
      T('H2', 590, ['Tabellen']), T('P', 565, ['Tabellen brauchen Kopfzellen, damit Werte richtig angesagt werden.']),
    ] }],
  }),
  '06-zweispaltig': (() => {
    const col = (x: number, y: number, tag: string, lines: ReadonlyArray<string>) => T(tag, y, lines, { x, size: 10 })
    return report({
      title: 'Quartiersinformation Frühling 2026',
      pages: [{
        blocks: [
          T('H1', 770, ['Quartiersinformation Frühling 2026']),
          col(64, 720, 'P', ['1 · Links oben. Der Quartiertreff öffnet', 'im April neu. Die Räume wurden', 'renoviert und sind stufenlos erreichbar.']),
          col(64, 640, 'P', ['2 · Links Mitte. Die Öffnungszeiten', 'bleiben gleich: Dienstag bis Samstag', 'von 9 bis 18 Uhr.']),
          col(64, 560, 'P', ['3 · Links unten. Für Kurse ist eine', 'Anmeldung nötig. Die Plätze werden', 'nach Eingang vergeben.']),
          col(320, 720, 'P', ['4 · Rechts oben. Ab Mai ist die', 'Hauptstrasse für Bauarbeiten gesperrt.', 'Der Bus fährt eine Umleitung.']),
          col(320, 640, 'P', ['5 · Rechts Mitte. Die Haltestelle', 'Marktplatz wird während der Bauzeit', 'um 100 Meter verschoben.']),
          col(320, 560, 'P', ['6 · Rechts unten. Fragen beantwortet', 'die Quartierkoordination per Telefon', 'oder am Schalter im Treff.']),
        ],
        structOrder: [0, 1, 4, 2, 5, 3, 6],
      }],
    })
  })(),
  '07-logo-und-kontrast': report({
    title: 'Einladung Informationsabend',
    pages: [{ blocks: [
      { kind: 'logo', tag: 'Figure', alt: 'Logo Fachstelle Muster', x: 64, y: 770, color: [160, 160, 160] },
      T('H1', 720, ['Einladung zum Informationsabend']),
      T('P', 685, ['Wir laden Sie herzlich zum Informationsabend über das neue Gebührenreglement ein.', 'Der Anlass findet am 12. März 2026 um 19 Uhr im Gemeindesaal statt.']),
      T('P', 640, ['Hinweis: Anmeldeschluss ist der 5. März 2026. Plätze sind beschränkt.'], { color: [160, 160, 160] }),
      T('P', 610, ['Wir freuen uns auf Ihre Teilnahme.']),
    ] }],
  }),
  '08-scan-ohne-text': {
    tagged: false, title: 'Scan',
    pages: [{ blocks: [{ kind: 'image', tag: 'Figure', x: 0, y: 0, w: W, h: H, image: scannedPage() }] }],
  },
  '09b-signiert': report({
    extraCatalog: (b, pageRefs) => {
      const sig = b.add({ Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached', ByteRange: [0, 0, 0, 0], Contents: raw('<' + '0'.repeat(64) + '>'), M: text('synthetisch') })
      const field = b.add({ FT: 'Sig', T: text('Unterschrift'), V: sig, Type: 'Annot', Subtype: 'Widget', Rect: [0, 0, 0, 0], F: 2, P: pageRefs[0]! })
      return { AcroForm: { Fields: [field], SigFlags: 3 } }
    },
  }),
}

// The guided example: one document that exercises every review type.
fixtures['00-beispiel-jahresbericht'] = report({
  displayDocTitle: false, lang: undefined, title: 'Jahresbericht 2026 der Fachstelle Muster',
  pages: [
    { blocks: [
      { kind: 'logo', tag: 'Figure', alt: 'Logo Fachstelle Muster', x: 64, y: 775, color: [150, 150, 150] },
      T('H1', 730, ['Jahresbericht 2026']), T('P', 695, intro),
      T('H3', 630, ['Anfragen und Beratung']), T('P', 605, body),
      T('P', 540, ['Hinweis: Die Zahlen für Dezember sind provisorisch.'], { color: [150, 150, 150] }),
      { kind: 'image', tag: 'Figure', x: 64, y: 300, w: 240, h: 150, image: barChart() },
      T('Caption', 280, ['Abbildung 1: Anfragen 2022 bis 2026, Anstieg von 1200 auf 2100 pro Jahr']),
    ] },
    { blocks: [
      T('H2', 770, ['Ausblick']),
      T('P', 740, ['Im kommenden Jahr prüft die Fachstelle alle Merkblätter vor der Veröffentlichung.', 'Vorlagen für Word werden überarbeitet, damit Titel, Sprache und Überschriften', 'bereits in der Quelle stimmen.']),
    ] },
  ],
})

mkdirSync(OUT, { recursive: true })
for (const [file, doc] of Object.entries(fixtures)) writeFileSync(join(OUT, `${file}.pdf`), build(doc))

// 09a: the title-display report, encrypted with an owner password and an empty user password.
execFileSync('qpdf', ['--static-id', '--static-aes-iv', '--encrypt', '', 'passhoehe-owner', '128', '--use-aes=y', '--modify=none', '--extract=n', '--',
  join(OUT, '01-titelanzeige-fehlt.pdf'), join(OUT, '09a-geschuetzt.pdf')])
// 10: a truncated file and a file that is not a PDF at all.
const sample = build(fixtures['01-titelanzeige-fehlt']!)
writeFileSync(join(OUT, '10a-defekt.pdf'), Buffer.concat([sample.subarray(0, Math.floor(sample.length * 0.55)), Buffer.from('\n%%abgeschnitten')]))
writeFileSync(join(OUT, '10b-kein-pdf.pdf'), Buffer.from('Dies ist eine Textdatei mit der Endung .pdf.\n', 'utf8'))
console.log(`fixtures written to ${OUT}`)
