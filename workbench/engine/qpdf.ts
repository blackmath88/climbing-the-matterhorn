// qpdf access: run the CLI with bounded time and output, read the JSON v2 object model, decode values.
import { execFile } from 'node:child_process'

export const QPDF = process.env.PASSHOEHE_QPDF ?? 'qpdf'
const TIMEOUT_MS = 60_000
const MAX_OUTPUT = 256 * 1024 * 1024

export type Run = { code: number; stdout: Buffer; stderr: string }

export function qpdf(args: ReadonlyArray<string>): Promise<Run> {
  return new Promise((resolve, reject) => {
    execFile(QPDF, args, { encoding: 'buffer', timeout: TIMEOUT_MS, maxBuffer: MAX_OUTPUT }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: unknown }).code === 'number' ? (err as { code: number }).code : err ? -1 : 0
      if (err && code === -1) return reject(new Error(`qpdf konnte nicht ausgeführt werden: ${err.message.slice(0, 200)}`))
      resolve({ code, stdout: stdout as Buffer, stderr: (stderr as Buffer).toString('utf8') })
    })
  })
}

export async function qpdfVersion(): Promise<string> {
  const r = await qpdf(['--version'])
  return r.stdout.toString('utf8').split('\n')[0]!.trim()
}

export type Json = null | boolean | number | string | ReadonlyArray<Json> | { readonly [k: string]: Json }
export type Dict = { readonly [k: string]: Json }
export type QpdfObject = { value?: Json; stream?: { dict: Dict; data?: string } }
export type QpdfDoc = {
  header: { maxobjectid: number }
  objects: Readonly<Record<string, QpdfObject>>
  trailer: Dict
  pages: ReadonlyArray<{ object: string }>
}

export async function readJson(path: string, opts: { streamData?: boolean } = {}): Promise<QpdfDoc> {
  const args = ['--json=2', '--json-key=qpdf', '--json-key=pages', ...(opts.streamData ? ['--json-stream-data=inline', '--decode-level=generalized'] : []), path]
  const r = await qpdf(args)
  if (r.code !== 0 && r.code !== 3) throw new Error(r.stderr.trim().slice(0, 300) || 'qpdf konnte die Datei nicht lesen')
  const parsed = JSON.parse(r.stdout.toString('utf8')) as { qpdf: [{ maxobjectid: number }, Record<string, QpdfObject>]; pages: Array<{ object: string }> }
  const [header, objects] = parsed.qpdf
  return { header, objects, trailer: (objects['trailer']?.value ?? {}) as Dict, pages: parsed.pages }
}

export const isRef = (v: Json | undefined): v is string => typeof v === 'string' && /^\d+ \d+ R$/.test(v)
export const objKey = (ref: string) => `obj:${ref}`

export function deref(doc: QpdfDoc, v: Json | undefined): Json | undefined {
  if (!isRef(v)) return v
  const o = doc.objects[objKey(v)]
  return o?.value ?? (o?.stream ? (o.stream.dict as Json) : undefined)
}
export const dict = (doc: QpdfDoc, v: Json | undefined): Dict | null => {
  const d = deref(doc, v)
  return d && typeof d === 'object' && !Array.isArray(d) ? (d as Dict) : null
}
/** An array value, following a reference only to an array container. A single indirect element keeps its reference. */
export const array = (doc: QpdfDoc, v: Json | undefined): ReadonlyArray<Json> => {
  if (v === undefined || v === null) return []
  if (Array.isArray(v)) return v
  const d = deref(doc, v)
  if (Array.isArray(d)) return d
  return d === undefined || d === null ? [] : [v]
}

/** Decode a qpdf JSON string value: "u:" unicode, "b:" hex bytes (UTF-16BE with BOM or PDFDocEncoding≈latin1). */
export function pdfText(v: Json | undefined): string | null {
  if (typeof v !== 'string') return null
  if (v.startsWith('u:')) return v.slice(2)
  if (v.startsWith('b:')) {
    const bytes = Buffer.from(v.slice(2), 'hex')
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return bytes.subarray(2).swap16().toString('utf16le')
    return bytes.toString('latin1')
  }
  return null
}
export const pdfName = (v: Json | undefined): string | null => (typeof v === 'string' && v.startsWith('/') ? v.slice(1) : null)

export function streamText(doc: QpdfDoc, ref: string): string | null {
  const data = doc.objects[objKey(ref)]?.stream?.data
  return typeof data === 'string' ? Buffer.from(data, 'base64').toString('utf8') : null
}
