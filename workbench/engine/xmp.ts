// Namespace-aware handling of XMP packets: change dc:title only, keep every other property byte for byte.
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const DC = 'http://purl.org/dc/elements/1.1/'

const escXml = (s: string) => s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const prefixesFor = (xml: string, uri: string) => [...xml.matchAll(/xmlns:([\w.-]+)\s*=\s*["']([^"']*)["']/g)].filter(m => m[2] === uri).map(m => m[1]!)

export type XmpEdit = { ok: true; xml: string } | { ok: false; reason: string }

/** Set dc:title in an existing packet. Refuses instead of guessing when the packet is not plainly structured. */
export function setXmpTitle(xml: string, title: string): XmpEdit {
  const rdf = [...new Set(prefixesFor(xml, RDF))]
  if (rdf.length !== 1) return { ok: false, reason: 'XMP-Metadaten ohne eindeutigen RDF-Namensraum' }
  const r = rdf[0]!
  const alt = (p: string) => `<${p}:title><${r}:Alt><${r}:li xml:lang="x-default">${escXml(title)}</${r}:li></${r}:Alt></${p}:title>`
  for (const p of new Set(prefixesFor(xml, DC))) {
    const full = new RegExp(`<${escRe(p)}:title(\\s[^>]*)?>[\\s\\S]*?</${escRe(p)}:title>`, 'g')
    const empty = new RegExp(`<${escRe(p)}:title(\\s[^>]*)?/>`, 'g')
    const hits = (xml.match(full)?.length ?? 0) + (xml.match(empty)?.length ?? 0)
    if (hits > 1) return { ok: false, reason: 'Mehrere Titel in den XMP-Metadaten' }
    if (hits === 1) return { ok: true, xml: xml.replace(full, () => alt(p)).replace(empty, () => alt(p)) }
  }
  // Prefer the existing Description that already declares Dublin Core.
  const dcPrefixes = [...new Set(prefixesFor(xml, DC))]
  const descClose = new RegExp(`</${escRe(r)}:Description>`, 'g')
  if (dcPrefixes.length === 1 && (xml.match(descClose)?.length ?? 0) === 1 && (xml.match(new RegExp(`<${escRe(r)}:Description[\\s>]`, 'g'))?.length ?? 0) === 1)
    return { ok: true, xml: xml.replace(descClose, () => `${alt(dcPrefixes[0]!)}</${r}:Description>`) }
  const close = new RegExp(`</${escRe(r)}:RDF>`, 'g')
  if ((xml.match(close)?.length ?? 0) !== 1) return { ok: false, reason: 'XMP-Metadaten ohne eindeutigen RDF-Block' }
  let p = 'dc'
  for (let i = 2; new RegExp(`xmlns:${p}\\s*=`).test(xml); i++) p = `dc${i}`
  const desc = `<${r}:Description ${r}:about="" xmlns:${p}="${DC}">${alt(p)}</${r}:Description>`
  return { ok: true, xml: xml.replace(close, () => `${desc}</${r}:RDF>`) }
}

export const newXmp = (title: string) =>
  `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="${RDF}"><rdf:Description rdf:about="" xmlns:dc="${DC}">` +
  `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escXml(title)}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`

/**
 * Every leaf value and simple attribute property in the packet, keyed by namespace-resolved path.
 * Used to prove that a copy keeps all properties except the ones Passhöhe was asked to change.
 */
export function xmpFacts(xml: string): string[] {
  const facts: string[] = []
  const stack: Array<{ name: string; ns: Map<string, string>; text: string; hasChild: boolean }> = []
  const resolve = (qname: string, ns: Map<string, string>) => {
    const [p, l] = qname.includes(':') ? qname.split(':') as [string, string] : ['', qname]
    return `{${ns.get(p) ?? p}}${l}`
  }
  const path = () => stack.map(s => s.name).join('/')
  for (const m of xml.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const [, closing, qname, attrs, selfClose, text] = m
    if (text !== undefined) { if (stack.length) stack.at(-1)!.text += text; continue }
    if (closing) {
      const top = stack.pop()
      if (top && !top.hasChild && top.text.trim()) facts.push(`${path()}/${top.name}=${top.text.trim()}`)
      continue
    }
    const parentNs = stack.at(-1)?.ns ?? new Map([['xml', 'xml']])
    const ns = new Map(parentNs)
    const pairs = [...(attrs ?? '').matchAll(/([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(a => [a[1]!, a[2] ?? a[3] ?? ''] as const)
    for (const [k, v] of pairs) if (k.startsWith('xmlns:')) ns.set(k.slice(6), v); else if (k === 'xmlns') ns.set('', v)
    if (stack.length) stack.at(-1)!.hasChild = true
    const name = resolve(qname!, ns)
    stack.push({ name, ns, text: '', hasChild: false })
    for (const [k, v] of pairs) if (!k.startsWith('xmlns') && resolve(k, ns) !== `{${RDF}}about`) facts.push(`${path()}@${resolve(k, ns)}=${v}`)
    if (selfClose) stack.pop()
  }
  return facts.sort()
}

/** Facts of the original that are missing in the copy, ignoring the dc:title that was meant to change. */
export function lostXmpFacts(before: string, after: string, titleChanged: boolean): string[] {
  const isTitle = (f: string) => titleChanged && f.includes(`{${DC}}title`)
  const remaining = new Map<string, number>()
  for (const f of xmpFacts(after)) remaining.set(f, (remaining.get(f) ?? 0) + 1)
  // Facts are compared without the Description element they sit in, since a new Description may be added.
  const norm = (f: string) => f.replace(/\{http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#\}Description\//, '')
  const after2 = new Map<string, number>()
  for (const [f, n] of remaining) after2.set(norm(f), (after2.get(norm(f)) ?? 0) + n)
  const lost: string[] = []
  for (const f of xmpFacts(before)) {
    if (isTitle(f)) continue
    const k = norm(f), n = after2.get(k) ?? 0
    if (n > 0) after2.set(k, n - 1); else lost.push(f)
  }
  return lost
}
