// Conditions 04-001, 06-004, 11-007.
//
// 04-001 borrows from electrical installation color-code inspection: every
// conductor whose color carries meaning must ALSO carry the decode at the
// point of use, because the color chart at the panel is not where the reader
// is. Here: if a legend maps color words to statuses, each colored text item
// must expose the status programmatically (ActualText/Alt) or print it.
//
// 06-004 borrows from rare-book cataloguing: a "title proper" must identify
// the item; placeholder titles (Untitled, Notice, New Document) are catalog
// access failures. A machine title that is a placeholder generic does not
// identify the document.
//
// 11-007 borrows from bird-song monitoring / spam language ID: classify a
// short passage by its function words (the "call"), not by trying to
// understand it; a declared language must agree with the dominant call.
import { legendColorWords, hueOf, hueMatches, contentWords, isGenericTitle, deaccent } from '../lib/lex.mjs'
import { detectLanguage, langPrimary } from '../lib/langid.mjs'

export const meaningChecks = [
  {
    condition: '04-001',
    title: 'Meaning carried by colour alone',
    evidence: (doc) => {
      const legends = doc.elements.filter((e) => legendColorWords(e.allText).length >= 1)
      if (!legends.length) return { ok: false, why: 'no colour legend mapping colour words to meanings' }
      if (!doc.elements.some((e) => e.allRuns.length && e.allRuns.every((r) => r.text != null)))
        return { ok: false, why: 'text could not be decoded' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      // collect legend colour entries and the elements that hold legends
      const legendEntries = []
      const legendElems = new Set()
      for (const el of doc.elements) {
        for (const entry of legendColorWords(el.allText)) {
          legendEntries.push(entry)
          legendElems.add(el)
        }
      }
      // dominant body colour = the most frequent run fill colour among text runs
      const tally = new Map()
      for (const r of doc.pages.flatMap((p) => p.runs)) {
        if (r.artifact || !r.color) continue
        const key = r.color.map((v) => v.toFixed(2)).join(',')
        tally.set(key, (tally.get(key) ?? 0) + (r.text?.length ?? 0))
      }
      let dominantKey = null
      for (const [k, n] of tally) if (!dominantKey || n > tally.get(dominantKey)) dominantKey = k
      const dominant = dominantKey?.split(',').map(Number)
      const seen = new Set()
      for (const page of doc.pages) {
        for (const run of page.runs) {
          if (run.artifact || !run.color || run.text == null) continue
          if (!run.element) continue
          if (legendElems.has(run.element)) continue
          const key = run.element.obj
          if (seen.has(key)) continue
          if (run.color.map((v) => v.toFixed(2)).join(',') === dominantKey) continue
          const h = hueOf(run.color)
          if (!h) continue
          const entry = legendEntries.find((e) => hueMatches(h.hue, e.range))
          if (!entry) continue
          const el = run.element
          // the item itself printing the status is also acceptable
          const itemWords = new Set(contentWords(run.text ?? '', 4))
          const statusWords = contentWords(entry.status, 4)
          const printed = statusWords.filter((w) => itemWords.has(w))
          if (printed.length) continue
          // ActualText/Alt on the element (or an ancestor) carrying the status
          let anc = el
          let covered = false
          while (anc && !covered) {
            const rep = anc.actualText ?? anc.alt
            if (rep) {
              const repWords = new Set(contentWords(rep, 4))
              if (statusWords.some((w) => repWords.has(w))) covered = true
            }
            anc = anc.parent
          }
          if (covered) continue
          seen.add(key)
          findings.push({
            object: el.obj, page: (el.pages[0] ?? 0) + 1,
            why: `coloured item ${JSON.stringify((run.text ?? '').trim())} (fill ${run.color.map((v) => v.toFixed(2))}) relies on the legend entry ${JSON.stringify(entry.word + ': ' + entry.status)}; the item and its tags expose no textual status`,
          })
        }
      }
      return findings
    },
  },
  {
    condition: '06-004',
    title: 'dc:title does not clearly identify the document',
    evidence: (doc) => {
      if (doc.xmp.title == null && doc.info.title == null) return { ok: false, why: 'no dc:title and no Info title' }
      const headings = doc.elements.filter((e) => /^H[1-6]$/.test(e.mappedRole ?? ''))
      if (!headings.length) return { ok: false, why: 'no visible heading to compare the title against' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      const machineTitle = doc.xmp.title ?? doc.info.title
      const headings = doc.elements.filter((e) => /^H[1-6]$/.test(e.mappedRole ?? '')).sort((a, b) => b.allRuns[0]?.size - a.allRuns[0]?.size)
      const mainHeading = headings[0]
      if (machineTitle == null) {
        findings.push({ object: null, page: 1, why: 'the document title metadata is empty although the page shows the heading ' + JSON.stringify((mainHeading?.allText ?? '').slice(0, 60)) })
        return findings
      }
      if (!isGenericTitle(machineTitle)) return findings
      // generic titles that literally repeat the visible heading are still identifying
      const titleWords = new Set(contentWords(machineTitle, 4))
      const headWords = new Set(contentWords(mainHeading?.allText ?? '', 4))
      let shared = 0
      for (const w of titleWords) if (headWords.has(w)) shared++
      if (titleWords.size && shared === titleWords.size) return findings
      findings.push({
        object: null, page: 1,
        why: `the machine-readable title ${JSON.stringify(machineTitle)} is a placeholder generic and shares none of the identifying words of the visible main heading ${JSON.stringify((mainHeading?.allText ?? '').slice(0, 60))}`,
      })
      return findings
    },
  },
  {
    condition: '11-007',
    title: 'Natural language is not appropriate',
    evidence: (doc) => {
      const withLang = doc.elements.filter((e) => e.lang && e.allRuns.length && e.decoded)
      const catLang = doc.catalog.lang
      if (!withLang.length && !catLang) return { ok: false, why: 'no explicit /Lang on any element or the catalog' }
      return { ok: true }
    },
    run: (doc) => {
      const findings = []
      for (const el of doc.elements) {
        if (!el.lang || !el.allRuns.length || !el.decoded) continue
        const detected = detectLanguage(el.allText)
        if (!detected) continue
        const declared = langPrimary(el.lang)
        if (declared === detected) continue
        findings.push({
          object: el.obj, page: (el.pages[0] ?? 0) + 1,
          why: `element declares /Lang ${el.lang} but its text reads as ${detected} (${JSON.stringify(el.allText.slice(0, 50))})`,
        })
      }
      // document-level language vs the dominant text
      if (doc.catalog.lang) {
        const allText = doc.elements.filter((e) => e.decoded).map((e) => e.allText).join(' ')
        const detected = detectLanguage(allText)
        const declared = langPrimary(doc.catalog.lang)
        if (detected && declared !== detected) {
          const overrideCount = doc.elements.filter((e) => e.lang).length
          // only flag when the document text is clearly one other language and
          // elements are not individually tagged with their own languages
          if (overrideCount === 0) {
            findings.push({
              object: null, page: 1,
              why: `the catalog /Lang is ${doc.catalog.lang} but the document text reads as ${detected}`,
            })
          }
        }
      }
      return findings
    },
  },
]
