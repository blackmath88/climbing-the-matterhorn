// Page content via PDF.js: text per marked-content id, image and shape positions, fill colours.
// Coordinates are returned in points with the origin at the top-left of the page.
import { Worker } from 'node:worker_threads'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { Box } from '../domain/model.ts'

export type Rgb = readonly [number, number, number]
export type TextRun = { mcid: number | null; text: string; box: Box; color: Rgb | null; size: number }
export type Graphic = { mcid: number | null; kind: 'image' | 'shape'; box: Box; color: Rgb | null }
export type PageContent = {
  index: number
  width: number
  height: number
  runs: ReadonlyArray<TextRun>
  graphics: ReadonlyArray<Graphic>
  textChars: number
  /** Structure roles and Alt texts as PDF.js reads them, independent of the qpdf reader. */
  pdfjsStruct: unknown
}

type M = readonly [number, number, number, number, number, number]
const mul = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]
const apply = (m: M, x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] as const
const boxOf = (pts: ReadonlyArray<readonly [number, number]>, pageH: number): Box => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  const x = Math.min(...xs), y = Math.max(...ys)
  return { x, y: pageH - y, w: Math.max(...xs) - x, h: y - Math.min(...ys) }
}
const rgbOf = (a: unknown): Rgb | null => {
  if (a && typeof a === 'object' && '0' in (a as object)) { const o = a as Record<string, number>; return [o[0]!, o[1]!, o[2]!] }
  if (typeof a === 'string' && /^#[0-9a-f]{6}$/i.test(a)) return [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)]
  return null
}
const mcidOf = (id: unknown): number | null => {
  if (typeof id === 'number') return id
  const m = typeof id === 'string' ? id.match(/_mc(\d+)$/) : null
  return m ? Number(m[1]) : null
}

/** Upper bounds for reading untrusted files: total time and decoded image size. */
export const CONTENT_DEADLINE_MS = 120_000
export const MAX_IMAGE_PIXELS = 40_000_000

export async function readContent(bytes: Uint8Array, maxPages: number): Promise<ReadonlyArray<PageContent>> {
  const deadline = Date.now() + CONTENT_DEADLINE_MS
  const doc = await getDocument({ data: bytes.slice(), verbosity: 0, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false, maxImageSize: MAX_IMAGE_PIXELS }).promise
  try {
    const pages: PageContent[] = []
    for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
      if (Date.now() > deadline) throw new Error(`Seiteninhalt nicht innerhalb von ${CONTENT_DEADLINE_MS / 1000} s lesbar`)
      const page = await doc.getPage(i)
      const [x0, y0, x1, y1] = page.view as [number, number, number, number]
      const width = x1 - x0, height = y1 - y0
      // Text boxes by marked-content id, from the text layer.
      const tc = await page.getTextContent({ includeMarkedContent: true })
      const stack: Array<number | null> = []
      const textBoxes = new Map<number | null, { text: string[]; pts: Array<readonly [number, number]>; size: number }>()
      let chars = 0
      for (const item of tc.items as Array<Record<string, unknown>>) {
        if (item.type === 'beginMarkedContentProps' || item.type === 'beginMarkedContent') { stack.push(mcidOf(item.id) ?? stack.at(-1) ?? null); continue }
        if (item.type === 'endMarkedContent') { stack.pop(); continue }
        if (typeof item.str !== 'string') continue
        const str = item.str
        chars += str.replace(/\s/g, '').length
        const t = item.transform as number[]
        const mcid = stack.at(-1) ?? null
        const e = textBoxes.get(mcid) ?? { text: [], pts: [], size: 0 }
        e.text.push(str + (item.hasEOL ? '\n' : ''))
        const h = (item.height as number) || Math.abs(t[3]!)
        e.pts.push([t[4]!, t[5]!], [t[4]! + (item.width as number), t[5]! + h])
        e.size = Math.max(e.size, Math.abs(t[3]!))
        textBoxes.set(mcid, e)
      }
      // Colours and graphics from the operator list.
      const ol = await page.getOperatorList()
      let ctm: M = [1, 0, 0, 1, 0, 0]
      const ctmStack: M[] = []
      const mc: Array<number | null> = []
      let fill: Rgb | null = [0, 0, 0]
      const fillStack: Array<Rgb | null> = []
      const textColor = new Map<number | null, Rgb>()
      const graphics: Graphic[] = []
      ol.fnArray.forEach((fn, k) => {
        const args = ol.argsArray[k] as unknown[]
        const cur = mc.at(-1) ?? null
        if (fn === OPS.save) { ctmStack.push(ctm); fillStack.push(fill) }
        else if (fn === OPS.restore) { ctm = ctmStack.pop() ?? ctm; fill = fillStack.pop() ?? fill }
        else if (fn === OPS.transform) ctm = mul(args as unknown as M, ctm)
        else if (fn === OPS.beginMarkedContentProps) mc.push(mcidOf(args[1]) ?? cur)
        else if (fn === OPS.beginMarkedContent) mc.push(cur)
        else if (fn === OPS.endMarkedContent) mc.pop()
        else if (fn === OPS.setFillRGBColor) fill = rgbOf(args) ?? rgbOf(args?.[0])
        else if (fn === OPS.setFillGray) { const g = Math.round(Number(args[0]) * 255); fill = [g, g, g] }
        else if (fn === OPS.showText || fn === OPS.showSpacedText) { if (fill && !textColor.has(cur)) textColor.set(cur, fill) }
        else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) {
          graphics.push({ mcid: cur, kind: 'image', box: boxOf([apply(ctm, 0, 0), apply(ctm, 1, 0), apply(ctm, 0, 1), apply(ctm, 1, 1)], height), color: null })
        } else if (fn === OPS.constructPath) {
          const mm = args[2] as number[] | undefined
          if (mm && mm.length === 4) graphics.push({ mcid: cur, kind: 'shape', box: boxOf([apply(ctm, mm[0]!, mm[1]!), apply(ctm, mm[2]!, mm[3]!)], height), color: fill })
        }
      })
      const runs: TextRun[] = [...textBoxes].map(([mcid, e]) => ({ mcid, text: e.text.join('').replace(/\s+\n/g, '\n').trim(), box: boxOf(e.pts, height), color: textColor.get(mcid) ?? null, size: e.size }))
      const pdfjsStruct = await page.getStructTree().catch(() => null)
      pages.push({ index: i - 1, width, height, runs, graphics: mergeShapes(graphics), textChars: chars, pdfjsStruct })
      page.cleanup()
    }
    return pages
  } finally {
    await doc.destroy()
  }
}

/** Several path segments inside one marked-content sequence form one graphic. */
function mergeShapes(gs: ReadonlyArray<Graphic>): ReadonlyArray<Graphic> {
  const out: Graphic[] = []
  for (const g of gs) {
    const prev = out.at(-1)
    if (prev && g.kind === 'shape' && prev.kind === 'shape' && prev.mcid !== null && prev.mcid === g.mcid) {
      const x = Math.min(prev.box.x, g.box.x), y = Math.min(prev.box.y, g.box.y)
      out[out.length - 1] = { ...prev, box: { x, y, w: Math.max(prev.box.x + prev.box.w, g.box.x + g.box.w) - x, h: Math.max(prev.box.y + prev.box.h, g.box.y + g.box.h) - y } }
    } else out.push(g)
  }
  return out
}

export async function pageCount(bytes: Uint8Array): Promise<number> {
  const doc = await getDocument({ data: bytes.slice(), verbosity: 0, isEvalSupported: false }).promise
  try { return doc.numPages } finally { await doc.destroy() }
}

/** Memory ceiling for one reading job. */
export const CONTENT_MEMORY_MB = 1536

/**
 * readContent in a worker thread with a hard deadline and memory limit. A file that stalls PDF.js
 * inside a single page, or while loading, is stopped and reported instead of blocking the server.
 */
export function readContentBounded(bytes: Uint8Array, maxPages: number, deadlineMs = CONTENT_DEADLINE_MS): Promise<ReadonlyArray<PageContent>> {
  return new Promise((ok, fail) => {
    const worker = new Worker(new URL('./content-worker.ts', import.meta.url), { workerData: { bytes, maxPages }, resourceLimits: { maxOldGenerationSizeMb: CONTENT_MEMORY_MB } })
    let settled = false
    const done = (fn: () => void) => { if (settled) return; settled = true; clearTimeout(timer); fn(); void worker.terminate() }
    const timer = setTimeout(() => done(() => fail(new Error(`Seiteninhalt nicht innerhalb von ${deadlineMs / 1000} s lesbar`))), deadlineMs)
    worker.once('message', (r: ReadonlyArray<PageContent>) => done(() => ok(r)))
    worker.once('error', e => done(() => fail(new Error(/memory|heap/i.test(e.message) ? `Speichergrenze von ${CONTENT_MEMORY_MB} MB überschritten` : e.message))))
    worker.once('exit', code => done(() => fail(new Error(`Lesen abgebrochen (Code ${code})`))))
  })
}
