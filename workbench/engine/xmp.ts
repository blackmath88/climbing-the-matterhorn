// Namespace-aware handling of XMP packets: change dc:title only, keep every other property byte for byte.
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const DC = 'http://purl.org/dc/elements/1.1/'

/** Characters XML 1.0 does not allow, including lone surrogates. */
export const XML_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

const escXml = (s: string) => s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const prefixesFor = (xml: string, uri: string) => [...xml.matchAll(/xmlns:([\w.-]+)\s*=\s*["']([^"']*)["']/g)].filter(m => m[2] === uri).map(m => m[1]!)

export type XmpEdit = { ok: true; xml: string } | { ok: false; reason: string }

/** Set dc:title in an existing packet. Refuses instead of guessing when the packet is not plainly structured. */
export function setXmpTitle(xml: string, title: string): XmpEdit {
  const parsed = parseXmp(xml)
  if (parsed.errors.length) return { ok: false, reason: `Vorhandene XMP-Metadaten nicht eindeutig lesbar (${parsed.errors[0]})` }
  if (parsed.titleAlternatives > 1) return { ok: false, reason: 'Titel in mehreren Sprachen: in der Quelle ändern' }
  if (XML_FORBIDDEN.test(title)) return { ok: false, reason: 'Titel enthält Steuerzeichen, die in XMP nicht zulässig sind' }
  const rdf = [...new Set(prefixesFor(xml, RDF))]
  if (rdf.length !== 1) return { ok: false, reason: 'XMP-Metadaten ohne eindeutigen RDF-Namensraum' }
  const r = rdf[0]!
  // Inserted elements declare their own namespace, so they are valid wherever they land.
  const altBound = (p: string) => `<${p}:title xmlns:${p}="${DC}"><${r}:Alt><${r}:li xml:lang="x-default">${escXml(title)}</${r}:li></${r}:Alt></${p}:title>`
  const alt = (p: string) => `<${p}:title><${r}:Alt><${r}:li xml:lang="x-default">${escXml(title)}</${r}:li></${r}:Alt></${p}:title>`
  for (const p of new Set(prefixesFor(xml, DC))) {
    const full = new RegExp(`<${escRe(p)}:title(\\s[^>]*)?>[\\s\\S]*?</${escRe(p)}:title>`, 'g')
    const empty = new RegExp(`<${escRe(p)}:title(\\s[^>]*)?/>`, 'g')
    const hits = (xml.match(full)?.length ?? 0) + (xml.match(empty)?.length ?? 0)
    if (hits > 1) return { ok: false, reason: 'Mehrere Titel in den XMP-Metadaten' }
    // A title in several languages is not replaced: translations would be lost.
    const existing = xml.match(full)?.[0] ?? ''
    if ((existing.match(new RegExp(`<${escRe(r)}:li[\\s>]`, 'g'))?.length ?? 0) > 1) return { ok: false, reason: 'Titel in mehreren Sprachen: in der Quelle ändern' }
    if (hits === 1) return verified(xml.replace(full, () => alt(p)).replace(empty, () => alt(p)), title)
  }
  // Prefer the existing Description that already declares Dublin Core.
  const dcPrefixes = [...new Set(prefixesFor(xml, DC))]
  const descClose = new RegExp(`</${escRe(r)}:Description>`, 'g')
  if (dcPrefixes.length >= 1 && (xml.match(descClose)?.length ?? 0) === 1 && (xml.match(new RegExp(`<${escRe(r)}:Description[\\s>]`, 'g'))?.length ?? 0) === 1)
    return verified(xml.replace(descClose, () => `${altBound('dc')}</${r}:Description>`), title)
  const close = new RegExp(`</${escRe(r)}:RDF>`, 'g')
  if ((xml.match(close)?.length ?? 0) !== 1) return { ok: false, reason: 'XMP-Metadaten ohne eindeutigen RDF-Block' }
  let p = 'dc'
  for (let i = 2; new RegExp(`xmlns:${p}\\s*=`).test(xml); i++) p = `dc${i}`
  const desc = `<${r}:Description ${r}:about="" xmlns:${p}="${DC}">${alt(p)}</${r}:Description>`
  return verified(xml.replace(close, () => `${desc}</${r}:RDF>`), title)
}

/** Reparse the edited packet: it must be well-formed, fully bound and carry exactly the new title. */
function verified(xml: string, title: string): XmpEdit {
  const { facts, errors } = parseXmp(xml)
  if (errors.length) return { ok: false, reason: `Geänderte XMP-Metadaten wären ungültig (${errors[0]})` }
  const titles = facts.filter(f => /\{http:\/\/purl\.org\/dc\/elements\/1\.1\/\}title\/.*\}li=/.test(f))
  if (titles.length !== 1 || !titles[0]!.endsWith(`=${title.trim()}`)) return { ok: false, reason: 'Titel in den geänderten XMP-Metadaten nicht eindeutig lesbar' }
  return { ok: true, xml }
}

export const newXmp = (title: string) =>
  `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="${RDF}"><rdf:Description rdf:about="" xmlns:dc="${DC}">` +
  `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escXml(title)}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`

/**
 * Every leaf value and simple attribute property in the packet, keyed by namespace-resolved path.
 * Used to prove that a copy keeps all properties except the ones pdf-check was asked to change.
 */
export const xmpFacts = (xml: string): string[] => parseXmp(xml).facts

export function parseXmp(xml: string): { facts: string[]; errors: string[]; titleAlternatives: number } {
  let titleAlternatives = 0
  const facts: string[] = []
  const errors: string[] = []
  const stack: Array<{ name: string; qname: string; ns: Map<string, string>; text: string; hasChild: boolean }> = []
  const resolve = (qname: string, ns: Map<string, string>) => {
    const [p, l] = qname.includes(':') ? qname.split(':') as [string, string] : ['', qname]
    if (p && !ns.has(p)) errors.push(`Präfix ${p} nicht gebunden`)
    return `{${ns.get(p) ?? p}}${l}`
  }
  if (XML_FORBIDDEN.test(xml)) errors.push('Unzulässiges Zeichen')
  for (const m of xml.matchAll(/&#(x[0-9a-fA-F]+|\d+);/g)) {
    const cp = m[1]!.startsWith('x') ? parseInt(m[1]!.slice(1), 16) : Number(m[1])
    if (cp > 0x10ffff || XML_FORBIDDEN.test(cp <= 0xffff ? String.fromCharCode(cp) : 'a')) { errors.push(`Unzulässige Zeichenreferenz ${m[0]}`); break }
  }
  for (const m of xml.matchAll(/&([^;\s<&]{0,12});?/g)) if (!/^(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+)$/.test(m[1]!) || !m[0].endsWith(';')) { errors.push(`Ungültige Entität ${m[0]}`); break }
  const decode = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  const path = () => stack.map(s => s.name).join('/')
  for (const m of xml.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const [, closing, qname, attrs, selfClose, text] = m
    if (text !== undefined) { if (stack.length) stack.at(-1)!.text += text; continue }
    if (closing) {
      const top = stack.pop()
      if (!top || top.qname !== qname) { errors.push(`Unerwartetes </${qname}>`); continue }
      if (!top.hasChild && top.text.trim()) facts.push(`${path()}/${top.name}=${decode(top.text.trim())}`)
      continue
    }
    const parentNs = stack.at(-1)?.ns ?? new Map([['xml', 'xml']])
    const ns = new Map(parentNs)
    const pairs = [...(attrs ?? '').matchAll(/([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(a => [a[1]!, a[2] ?? a[3] ?? ''] as const)
    for (const [k, v] of pairs) if (k.startsWith('xmlns:')) ns.set(k.slice(6), v); else if (k === 'xmlns') ns.set('', v)
    if (stack.length) stack.at(-1)!.hasChild = true
    const name = resolve(qname!, ns)
    // Every rdf:li inside dc:title is one language alternative, empty or not, whatever the prefixes.
    if (name === `{${RDF}}li` && stack.some(e => e.name === `{${DC}}title`)) titleAlternatives++
    stack.push({ name, qname: qname!, ns, text: '', hasChild: false })
    for (const [k, v] of pairs) if (!k.startsWith('xmlns') && resolve(k, ns) !== `{${RDF}}about`) facts.push(`${path()}@${resolve(k, ns)}=${v}`)
    if (selfClose) stack.pop()
  }
  if (stack.length) errors.push(`<${stack.at(-1)!.qname}> nicht geschlossen`)
  return { facts: facts.sort(), errors, titleAlternatives }
}

/** Facts of the original that are missing in the copy, ignoring the dc:title that was meant to change. */
export function lostXmpFacts(before: string, after: string, titleChanged: boolean): string[] {
  // Only a single-language title may change; translations are always compared.
  const titleEntries = parseXmp(before).titleAlternatives
  const isTitle = (f: string) => titleChanged && titleEntries <= 1 && f.includes(`{${DC}}title`)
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
