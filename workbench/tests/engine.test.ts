// Engine acceptance tests against the synthetic fixtures, with real qpdf, PDF.js, Poppler and veraPDF.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { chmod, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { analyse, type Analysis } from '../engine/analyse.ts'
import { buildCopy } from '../engine/build.ts'
import { writeRepair } from '../engine/repair.ts'
import { dict, readJson, streamText } from '../engine/qpdf.ts'
import { lostXmpFacts, parseXmp, setXmpTitle } from '../engine/xmp.ts'
import { readContentBounded } from '../engine/content.ts'
import { properties } from '../engine/inspect.ts'
import { aiStatus, suggestAltText } from '../engine/model-adapter.ts'
import type { ChangeOp } from '../domain/model.ts'

const FIX = join(import.meta.dirname, '../fixtures/pdf')
const TMP = join(import.meta.dirname, '../.data/test')
const fx = (name: string) => join(FIX, `${name}.pdf`)
const sha = async (p: string) => createHash('sha256').update(await readFile(p)).digest('hex')
const kinds = (a: Analysis) => a.findings.map(f => f.kind).sort()
const opsOf = (a: Analysis, ...tags: ChangeOp['_tag'][]) => a.suggestions.filter(s => tags.includes(s.op._tag)).map(s => s.op)

beforeAll(async () => { await rm(TMP, { recursive: true, force: true }); await mkdir(TMP, { recursive: true }) })
afterAll(async () => { await rm(TMP, { recursive: true, force: true }) })

describe('analysis of the acceptance fixtures', () => {
  const cases: ReadonlyArray<[string, ReadonlyArray<string>]> = [
    ['01-titelanzeige-fehlt', ['title-not-displayed']],
    ['02-metadaten-fehlen', ['language-missing', 'title-missing']],
    ['04-bild-ohne-alternativtext', ['figure-alt-missing']],
    ['05-ueberschrift-sprung', ['heading-skip']],
    ['06-zweispaltig', ['reading-order']],
    ['07-logo-und-kontrast', ['low-contrast']],
  ]
  for (const [name, expected] of cases) {
    it(`${name}: ${expected.join(', ')}`, async () => {
      const a = await analyse(fx(name), name, () => {}, { validator: false })
      for (const k of expected) expect(kinds(a)).toContain(k)
      expect(a.state._tag).toBe('Original')
    })
  }

  it('03 valid structure: no structural finding', async () => {
    const a = await analyse(fx('03-gueltige-struktur'), '03', () => {}, { validator: false })
    expect(kinds(a).filter(k => ['title-missing', 'title-not-displayed', 'language-missing', 'heading-skip', 'figure-alt-missing', 'untagged'].includes(k))).toEqual([])
  })

  it('02 suggests a title from the document and detects German', async () => {
    const a = await analyse(fx('02-metadaten-fehlen'), '02', () => {}, { validator: false })
    expect(opsOf(a, 'SetLanguage')).toEqual([{ _tag: 'SetLanguage', value: 'de-CH' }])
    const t = opsOf(a, 'SetTitle')[0]
    expect(t?._tag === 'SetTitle' && t.value.length > 5).toBe(true)
  })

  it('contrast is advice only: no suggestion that could change a colour', async () => {
    const a = await analyse(fx('07-logo-und-kontrast'), '07', () => {}, { validator: false })
    const f = a.findings.find(x => x.kind === 'low-contrast')!
    expect(f.repairClass).toBe('advisory')
    expect(a.suggestions.some(s => s.findingId === f.id)).toBe(false)
    expect(a.contrast[0]?.nearbyGraphic).toBe(true)
  })

  const blocked: ReadonlyArray<[string, string]> = [
    ['08-scan-ohne-text', 'scan'], ['09a-geschuetzt', 'encrypted'], ['09b-signiert', 'signed'], ['10a-defekt', 'malformed'], ['10b-kein-pdf', 'not-pdf'],
  ]
  for (const [name, category] of blocked) {
    it(`${name}: blocked as ${category}, original intact, no copy possible`, async () => {
      const before = await sha(fx(name))
      const a = await analyse(fx(name), name, () => {}, { validator: false })
      expect(a.state._tag).toBe('Blocked')
      expect(a.state._tag === 'Blocked' && a.state.category).toBe(category)
      expect(a.suggestions.length).toBe(0)
      const out = join(TMP, `${name}-copy.pdf`)
      await expect(buildCopy(fx(name), out, a, [{ _tag: 'SetDisplayDocTitle' }])).rejects.toThrow(/Gesperrt/)
      if (category !== 'scan') await expect(writeRepair(fx(name), out, [{ _tag: 'SetDisplayDocTitle' }])).rejects.toThrow()
      expect(existsSync(out)).toBe(false)
      expect(await sha(fx(name))).toBe(before)
    })
  }
})

describe('copies', () => {
  let example: Analysis
  const original = join(TMP, 'original.pdf')
  beforeAll(async () => { await copyFile(fx('00-beispiel-jahresbericht'), original); example = await analyse(original, '00', () => {}) })

  it('rejecting everything writes nothing', async () => {
    const out = join(TMP, 'none.pdf')
    const r = await buildCopy(original, out, example, [])
    expect(r.copy).toBeNull()
    expect(existsSync(out)).toBe(false)
    expect(r.findings.some(f => f.state._tag === 'Resolved')).toBe(false)
  })

  it('accepting one change writes only that change', async () => {
    const out = join(TMP, 'one.pdf')
    const r = await buildCopy(original, out, example, opsOf(example, 'SetLanguage'))
    expect(r.applied.map(x => x.op._tag)).toEqual(['SetLanguage'])
    expect(r.preservation.every(c => c.status !== 'failed')).toBe(true)
    const [a, b] = await Promise.all([readJson(original), readJson(out)]).then(ds => ds.map(properties))
    expect(b!.lang).toBe('de-CH')
    expect({ ...b, lang: a!.lang }).toEqual(a)
    expect(r.original.unchanged).toBe(true)
    const resolved = r.findings.filter(f => f.state._tag === 'Resolved').map(f => f.kind)
    expect(resolved).toEqual(['language-missing'])
  })

  it('all approved changes give a verified copy with evidence, contrast stays unverified', async () => {
    const out = join(TMP, 'all.pdf')
    const r = await buildCopy(original, out, example, example.suggestions.map(s => s.op))
    expect(r.state._tag).toBe('VerifiedCopy')
    expect(r.preservation.find(c => c.id === 'content-streams')?.status).toBe('passed')
    expect(r.preservation.find(c => c.id === 'render')?.status).toBe('passed')
    const contrast = r.findings.find(f => f.kind === 'low-contrast')!
    expect(contrast.state._tag).toBe('Unverified')
    for (const f of r.findings.filter(x => x.state._tag === 'Resolved')) expect('evidence' in f.state && f.state.evidence.length > 0).toBe(true)
    expect('error' in r.validation ? 1 : r.validation.worse.length).toBe(0)
  })

  it('validator failure never yields a verified copy or a validator-backed resolution', async () => {
    process.env.PASSHOEHE_SIMULATE_VALIDATOR_FAILURE = '1'
    try {
      const out = join(TMP, 'novalidator.pdf')
      const r = await buildCopy(original, out, example, opsOf(example, 'SetLanguage', 'SetDisplayDocTitle'))
      expect(r.state._tag).toBe('Draft')
      expect('error' in r.validation).toBe(true)
      expect(r.findings.some(f => f.state._tag === 'Resolved' && f.state.verifier.includes('veraPDF'))).toBe(false)
    } finally { delete process.env.PASSHOEHE_SIMULATE_VALIDATOR_FAILURE }
  })

  it('invalid language codes are not written', async () => {
    const r = await writeRepair(original, join(TMP, 'badlang.pdf'), [{ _tag: 'SetLanguage', value: 'Deutsch; /JS (app.alert)' }])
    expect(r.applied).toEqual([])
    expect(r.skipped.length).toBe(1)
  })
})

describe('optional model', () => {
  it('is off by default and the workflow does not need it', async () => {
    for (const k of ['PASSHOEHE_AI_ENDPOINT', 'PASSHOEHE_AI_MODEL', 'PASSHOEHE_AI_KEY']) delete process.env[k]
    expect(aiStatus().enabled).toBe(false)
    const r = await suggestAltText({ caption: 'Abbildung', nearbyText: '' })
    expect(r.ok).toBe(false)
  })

  it('refuses a remote endpoint unless explicitly allowed', async () => {
    process.env.PASSHOEHE_AI_ENDPOINT = 'https://example.invalid/v1/chat/completions'
    process.env.PASSHOEHE_AI_MODEL = 'x'
    try { expect(aiStatus().enabled).toBe(false) } finally { delete process.env.PASSHOEHE_AI_ENDPOINT; delete process.env.PASSHOEHE_AI_MODEL }
  })
})

describe('adversarial fixtures from the independent review', () => {
  const adv = (name: string) => join(import.meta.dirname, '../fixtures/adversarial', `${name}.pdf`)

  it('identical headings get distinct findings, and one decision changes one object', async () => {
    const a = await analyse(adv('dup'), 'dup', () => {}, { validator: false })
    const ids = a.findings.filter(f => f.kind === 'heading-skip').map(f => f.id)
    expect(ids.length).toBe(2)
    expect(new Set(ids).size).toBe(2)
    expect(new Set(a.suggestions.map(s => s.id)).size).toBe(a.suggestions.length)
    const one = a.suggestions.find(s => s.op._tag === 'SetHeadingLevel')!.op
    const r = await writeRepair(adv('dup'), join(TMP, 'dup1.pdf'), [one])
    expect(r.applied.flatMap(x => x.objects)).toHaveLength(1)
  })

  it('a partial drop of a shared rule is not assigned to one occurrence', async () => {
    const a = await analyse(adv('two'), 'two', () => {})
    const op = a.suggestions.find(s => s.op._tag === 'SetHeadingLevel')!.op
    const r = await buildCopy(adv('two'), join(TMP, 'two1.pdf'), a, [op])
    const states = r.findings.filter(f => f.kind === 'heading-skip').map(f => f.state._tag)
    expect(states).not.toContain('Resolved')
    expect(states).toContain('Unverified')
  })

  it('setting a title keeps unrelated XMP properties', async () => {
    const a = await analyse(adv('rights2'), 'rights2', () => {})
    const out = join(TMP, 'rights.pdf')
    const r = await buildCopy(adv('rights2'), out, a, [{ _tag: 'SetTitle', value: 'Bericht & Rechte $& $1' }])
    expect(r.preservation.find(c => c.id === 'properties')?.status).toBe('passed')
    const d = await readJson(out, { streamData: true })
    const meta = streamText(d, String(dict(d, d.trailer['/Root'])?.['/Metadata']))!
    expect(meta).toContain('Copyright Example')
    expect(meta).toContain('Bericht &amp; Rechte $&amp; $1')
  })

  it('the preservation check notices lost XMP properties', () => {
    const before = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><r:Description r:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:rights><r:Alt><r:li xml:lang="x-default">Copyright Example</r:li></r:Alt></dc:rights></r:Description></r:RDF></x:xmpmeta>'
    const after = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">T</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>'
    expect(lostXmpFacts(before, after, true).some(f => f.endsWith('=Copyright Example'))).toBe(true)
    expect(lostXmpFacts(before, before.replace('</r:Description>', '<dc:title><r:Alt><r:li xml:lang="x-default">T</r:li></r:Alt></dc:title></r:Description>'), true)).toEqual([])
  })

  it('image strips without text are blocked as a scan', async () => {
    const a = await analyse(adv('tiled'), 'tiled', () => {}, { validator: false })
    expect(a.state._tag === 'Blocked' && a.state.category).toBe('scan')
    expect(a.stages.map(s => s.id)).toEqual(['read', 'metadata', 'structure', 'content', 'validator', 'recommendations'])
  })

  it('a nested signature field blocks the document', async () => {
    const a = await analyse(adv('sig'), 'sig', () => {}, { validator: false })
    expect(a.state._tag === 'Blocked' && a.state.category).toBe('signed')
  })

  it('a single-reference structure root still yields the headings', async () => {
    const a = await analyse(adv('single'), 'single', () => {})
    expect(a.outline.length).toBe(4)
    const covered = new Set(a.findings.flatMap(f => f.validatorRules))
    if (a.validator && 'failedRules' in a.validator) for (const r of a.validator.failedRules) expect(covered.has(r.rule)).toBe(true)
  })
})

describe('second review round', () => {
  const adv = (name: string) => join(import.meta.dirname, '../fixtures/adversarial', `${name}.pdf`)

  it('an image above the decoding budget blocks the document instead of disappearing', async () => {
    const a = await analyse(adv('large-scan'), 'large', () => {}, { validator: false })
    expect(a.state._tag).toBe('Blocked')
    expect(a.suggestions).toEqual([])
  })

  it('a title next to a locally scoped Dublin Core namespace yields valid XMP', async () => {
    const out = join(TMP, 'localdc.pdf')
    await writeRepair(adv('localdc'), out, [{ _tag: 'SetTitle', value: 'Erstes Kapitel' }])
    const d = await readJson(out, { streamData: true })
    const x = streamText(d, String(dict(d, d.trailer['/Root'])?.['/Metadata']))!
    expect(parseXmp(x).errors).toEqual([])
    expect(x).toContain('Copyright Example')
  })

  it('an edit that would leave an unbound prefix is refused', () => {
    const r = setXmpTitle('<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><r:Description r:about=""><dc:title><r:Alt><r:li>Alt</r:li></r:Alt></dc:title></r:Description></r:RDF></x:xmpmeta>', 'Neu')
    expect(r.ok).toBe(false)
  })

  it('a heading jump that moves elsewhere is reported as new, and the copy is not verified', async () => {
    const a = await analyse(adv('shift'), 'shift', () => {})
    const op = a.suggestions.find(s => s.op._tag === 'SetHeadingLevel')!.op
    const r = await buildCopy(adv('shift'), join(TMP, 'shift1.pdf'), a, [op])
    expect(r.findings.some(f => f.state._tag === 'New')).toBe(true)
    expect(r.findings.filter(f => f.kind === 'heading-skip').map(f => f.state._tag)).not.toContain('Resolved')
    expect(r.state._tag).toBe('Draft')
  })

  it('PDF.js reading is stopped at the deadline', async () => {
    await expect(readContentBounded(new Uint8Array(await readFile(fx('00-beispiel-jahresbericht'))), 10, 1)).rejects.toThrow(/nicht innerhalb/)
  })

  it('a validator report that accounts for failed jobs is not a verification', async () => {
    const fake = join(TMP, 'fake-verapdf.mjs')
    await writeFile(fake, `#!/usr/bin/env node
if (process.argv[2] === '--version') { console.log('veraPDF 1.30.3'); process.exit(0) }
const names = process.argv.slice(6)
console.log(JSON.stringify({ report: { jobs: names.map(name => ({ itemDetails: { name }, validationResult: [{ jobEndStatus: 'normal', profileName: 'PDF/UA-1 validation profile', compliant: true, details: { passedRules: 0, passedChecks: 0, failedRules: 0, failedChecks: 0, ruleSummaries: [] } }] })), batchSummary: { totalJobs: names.length, validationSummary: { failedJobCount: names.length, successfulJobCount: 0, totalJobCount: names.length } } } }))
process.exit(2)
`)
    await chmod(fake, 0o755)
    process.env.PASSHOEHE_VERAPDF = fake
    try {
      const a = await analyse(fx('01-titelanzeige-fehlt'), '01', () => {}, { validator: false })
      const r = await buildCopy(fx('01-titelanzeige-fehlt'), join(TMP, 'fake.pdf'), a, [{ _tag: 'SetDisplayDocTitle' }])
      expect(r.state._tag).toBe('Draft')
      expect('error' in r.validation).toBe(true)
    } finally { delete process.env.PASSHOEHE_VERAPDF }
  })
})

describe('third review round', () => {
  const adv = (name: string) => join(import.meta.dirname, '../fixtures/adversarial', `${name}.pdf`)

  it('an oversized inline image blocks the document', async () => {
    const a = await analyse(adv('inline'), 'inline', () => {}, { validator: false })
    expect(a.state._tag).toBe('Blocked')
  })

  it('XML-forbidden characters never reach the XMP packet', async () => {
    const r = await writeRepair(adv('rights2'), join(TMP, 'vt.pdf'), [{ _tag: 'SetTitle', value: 'Bericht\u000bKosten' }])
    expect(r.applied).toEqual([])
    expect(setXmpTitle('<x/>', 'a\u0001b').ok).toBe(false)
    expect(parseXmp('<a>x\u000by</a>').errors.length).toBeGreaterThan(0)
    expect(parseXmp('<a>Tom &amp Jerry</a>').errors.length).toBeGreaterThan(0)
  })

  it('a validator report with missing counts is not a verification', async () => {
    const fake = join(TMP, 'fake-verapdf2.mjs')
    await writeFile(fake, `#!/usr/bin/env node
if (process.argv[2] === '--version') { console.log('veraPDF 1.30.3'); process.exit(0) }
const names = process.argv.slice(6)
console.log(JSON.stringify({ report: { jobs: names.map(name => ({ itemDetails: { name }, validationResult: [{ jobEndStatus: 'normal', profileName: 'PDF/UA-1 validation profile', compliant: true, details: { failedRules: 0, failedChecks: 0, ruleSummaries: [] } }] })), batchSummary: { totalJobs: names.length, validationSummary: { failedJobCount: 0, successfulJobCount: names.length, totalJobCount: names.length } } } }))
`)
    await chmod(fake, 0o755)
    process.env.PASSHOEHE_VERAPDF = fake
    try {
      const a = await analyse(fx('01-titelanzeige-fehlt'), '01', () => {}, { validator: false })
      const r = await buildCopy(fx('01-titelanzeige-fehlt'), join(TMP, 'fake2.pdf'), a, [{ _tag: 'SetDisplayDocTitle' }])
      expect(r.state._tag).toBe('Draft')
    } finally { delete process.env.PASSHOEHE_VERAPDF }
  })
})

describe('final acceptance round', () => {
  it('a title in several languages is not replaced, and lost translations are noticed', () => {
    const multi = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><r:Description r:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><r:Alt><r:li xml:lang="x-default">untitled</r:li><r:li xml:lang="fr">Rapport annuel</r:li></r:Alt></dc:title></r:Description></r:RDF></x:xmpmeta>'
    expect(setXmpTitle(multi, 'Jahresbericht').ok).toBe(false)
    const single = multi.replace('<r:li xml:lang="fr">Rapport annuel</r:li>', '')
    expect(lostXmpFacts(multi, single, true).some(f => f.endsWith('=Rapport annuel'))).toBe(true)
    expect(parseXmp('<a>x&#11;y</a>').errors.length).toBeGreaterThan(0)
    const defaultNs = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><r:Description r:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><r:Alt xmlns="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><li xml:lang="x-default"></li><li xml:lang="fr">Rapport annuel</li></r:Alt></dc:title></r:Description></r:RDF></x:xmpmeta>'
    expect(parseXmp(defaultNs).titleAlternatives).toBe(2)
    expect(setXmpTitle(defaultNs, 'Jahresbericht').ok).toBe(false)
    const after = defaultNs.replace('<li xml:lang="x-default"></li><li xml:lang="fr">Rapport annuel</li>', '<li xml:lang="x-default">Neu</li>')
    expect(lostXmpFacts(defaultNs, after, true).some(f => f.endsWith('=Rapport annuel'))).toBe(true)
  })

  it('a build with a skipped approved change is not a verified copy', async () => {
    const a = await analyse(fx('02-metadaten-fehlen'), '02', () => {}, { validator: false })
    const r = await buildCopy(fx('02-metadaten-fehlen'), join(TMP, 'partial.pdf'), a, [{ _tag: 'SetTitle', value: 'Merkblatt' }, { _tag: 'SetLanguage', value: 'de; bad' }])
    expect(r.skipped.length).toBe(1)
    expect(r.state._tag).toBe('Draft')
  })
})
