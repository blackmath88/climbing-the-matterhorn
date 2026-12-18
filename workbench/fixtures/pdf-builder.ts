// Minimal deterministic PDF writer for synthetic test fixtures.
// Produces tagged or untagged PDFs with Helvetica text, vector shapes and raw images.
// No dates, no random IDs: the same input always yields the same bytes.
import { deflateSync } from 'node:zlib'

export type Ref = { readonly ref: number }
type PdfValue = string | number | boolean | Ref | ReadonlyArray<PdfValue> | { readonly [k: string]: PdfValue } | Raw
class Raw {
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}
export const raw = (text: string) => new Raw(text)
export const name = (n: string) => raw('/' + n)

const escapeLatin1 = (s: string) =>
  Array.from(s)
    .map(ch => {
      const code = ch.charCodeAt(0)
      if (ch === '(' || ch === ')' || ch === '\\') return '\\' + ch
      if (code < 32 || code > 126) return '\\' + (code > 255 ? 63 : code).toString(8).padStart(3, '0')
      return ch
    })
    .join('')

/** PDF text string; non-ASCII text is written as UTF-16BE with BOM. */
export const text = (s: string) =>
  /^[\x20-\x7e]*$/.test(s)
    ? raw('(' + escapeLatin1(s) + ')')
    : raw('<FEFF' + Array.from(s).map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>')

/** Literal string for content streams, WinAnsi-encoded (covers German umlauts). */
export const show = (s: string) => '(' + escapeLatin1(s) + ')'

const serialize = (v: PdfValue): string => {
  if (v instanceof Raw) return v.text
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/0+$/, '')
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'string') return '/' + v
  if (Array.isArray(v)) return '[' + v.map(serialize).join(' ') + ']'
  if ('ref' in (v as object) && Object.keys(v as object).length === 1) return `${(v as Ref).ref} 0 R`
  return '<<' + Object.entries(v as Record<string, PdfValue>).map(([k, x]) => `/${k} ${serialize(x)}`).join(' ') + '>>'
}

type Obj = { dict: Record<string, PdfValue>; stream?: Buffer } | { value: PdfValue }

export class PdfBuilder {
  private objects: Array<Obj | undefined> = []
  reserve(): Ref {
    this.objects.push(undefined)
    return { ref: this.objects.length }
  }
  set(r: Ref, value: PdfValue) {
    this.objects[r.ref - 1] = { value }
    return r
  }
  add(value: PdfValue): Ref {
    return this.set(this.reserve(), value)
  }
  stream(dict: Record<string, PdfValue>, data: Buffer | string, compress = true, at?: Ref): Ref {
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1')
    const body = compress ? deflateSync(bytes, { level: 9 }) : bytes
    const r = at ?? this.reserve()
    this.objects[r.ref - 1] = { dict: { ...dict, ...(compress ? { Filter: 'FlateDecode' } : {}), Length: body.length }, stream: body }
    return r
  }
  build(trailer: Record<string, PdfValue>): Buffer {
    const parts: Buffer[] = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')]
    const offsets: number[] = []
    let size = parts[0]!.length
    this.objects.forEach((o, i) => {
      if (!o) throw new Error(`object ${i + 1} reserved but never set`)
      offsets.push(size)
      const head = `${i + 1} 0 obj\n`
      const chunk =
        'value' in o
          ? Buffer.from(head + serialize(o.value) + '\nendobj\n', 'latin1')
          : Buffer.concat([Buffer.from(head + serialize(o.dict) + '\nstream\n', 'latin1'), o.stream!, Buffer.from('\nendstream\nendobj\n', 'latin1')])
      parts.push(chunk)
      size += chunk.length
    })
    const xref =
      `xref\n0 ${this.objects.length + 1}\n0000000000 65535 f \n` +
      offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
      `trailer\n${serialize({ ...trailer, Size: this.objects.length + 1, ID: [raw('<5061737368f6686546697874757265>'), raw('<5061737368f6686546697874757265>')] })}\nstartxref\n${size}\n%%EOF\n`
    parts.push(Buffer.from(xref, 'latin1'))
    return Buffer.concat(parts)
  }
}

export const xmpPacket = (opts: { title?: string; pdfua?: boolean; lang?: string }) =>
  `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"${opts.pdfua ? ' xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/"' : ''}>
${opts.title ? `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${opts.title}</rdf:li></rdf:Alt></dc:title>` : ''}
${opts.pdfua ? '<pdfuaid:part>1</pdfuaid:part>' : ''}
</rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`
