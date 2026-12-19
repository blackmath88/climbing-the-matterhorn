// Browser journey through the real app: open the synthetic example, decide, build, check result.
// Needs a running server (npm run workbench) with a built UI. Writes screenshots to workbench/evidence/screens.
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const BASE = process.env.PASSHOEHE_URL ?? 'http://127.0.0.1:8740'
const OUT = process.env.PASSHOEHE_SCREENS ?? join(import.meta.dirname, '../evidence/screens')
await mkdir(OUT, { recursive: true })

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` · ${detail}` : ''}`) }
const browser = await chromium.launch()
// Screenshots wait until finite animations (sheet rise, thumb travel, settle) have finished, so captures never show a mid-transition frame.
const steady = page => { const shoot = page.screenshot.bind(page); page.screenshot = async o => { await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {}); return shoot(o) }; return page }
const errors = []

async function axe(page, label) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  const serious = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
  check(`axe ${label}: keine ernsten Verstösse`, serious.length === 0, serious.map(v => `${v.id}(${v.nodes.length})`).join(', '))
}

async function desktop() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-CH' })
  const page = steady(await ctx.newPage())
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'PDF prüfen' }).waitFor()
  check('pdf-check title and home link', (await page.title()).startsWith('pdf-check') && await page.getByRole('link', { name: 'pdf-check', exact: true }).isVisible())
  await page.screenshot({ path: join(OUT, 'a-open-desktop.png') })
  check('Zuletzt geprüft: höchstens drei', await page.locator('.recent-row').count() <= 3)
  await axe(page, 'Öffnen')

  await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
  // The finished analysis lands on the document: summary sentence, places marked on the page, list closed.
  await page.locator('.sum-text').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(800)
  check('Erster Blick: Dokument zuerst, Liste zu', !(await page.locator('.findings-panel').count()) && await page.locator('.paper canvas').isVisible())
  check('Erster Blick: ein Satz sagt, was zu tun ist', /Vorschläge? warte|Stellen? prüfen/.test(await page.locator('.sum-text').innerText()), await page.locator('.sum-text').innerText())
  check('Fokus nach der Analyse auf der Zusammenfassung', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'sum-h')
  // Markers and label appear with their page (never over a blank sheet): wait for the page to be drawn.
  await page.locator('.paper.painted').waitFor({ timeout: 15_000 })
  check('Erster Befund liegt auf der Seite', await page.locator('.hl').count() === 1 && await page.locator('.callout').isVisible())
  const marks = await page.locator('.mk').count()
  check('Weitere Stellen der Seite als Knöpfe markiert', marks >= 1, `${marks} Marker`)
  await page.screenshot({ path: join(OUT, 'c0-first-look-desktop.png') })
  await axe(page, 'Erster Blick')
  // A marker selects its place; the inspector follows.
  const mkLabel = await page.locator('.mk').first().getAttribute('aria-label')
  await page.locator('.mk').first().click()
  await page.waitForTimeout(300)
  check('Marker wählt die Stelle', mkLabel?.includes(await page.locator('.insp-head h2').innerText()) ?? false, String(mkLabel))
  // With the inspector hidden, a marker brings it back and moves focus to the explanation.
  await page.locator('[data-key="tg-inspector"]').click()
  await page.locator('.mk').first().focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  check('Marker per Tastatur bei verborgener Erklärung: Fokus auf der Erklärung', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'decide-h' && await page.locator('.inspector').isVisible())
  await page.keyboard.press('j')
  await page.waitForTimeout(200)
  check('J ohne Liste: Fokus bleibt auf einem vorhandenen Knopf', ['next-f', 'prev-f'].includes(await page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? '')), await page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? 'body'))
  await page.keyboard.press('k')
  await page.waitForTimeout(200)
  check('K zum ersten Befund: Fokus auf der Erklärung statt auf gesperrtem Knopf', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'decide-h', await page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? document.activeElement?.tagName ?? ''))

  await page.locator('[data-key="step-analyse"]').click()
  const stages = await page.locator('.stages li').count()
  check('Analyse zeigt ausgeführte Schritte', stages === 6, `${stages} Schritte`)
  await page.screenshot({ path: join(OUT, 'b-analyse-desktop.png') })
  await axe(page, 'Analyse')

  await page.getByRole('button', { name: /Befunde prüfen/ }).click()
  await page.locator('[data-key="sum-list"]').click()
  await page.locator('.finding').first().waitFor()
  check('«Alle Stellen» öffnet die Liste, Fokus auf der Suche', await page.evaluate(() => document.activeElement?.id) === 'q-find')
  check('Liste nach Ort gegliedert', (await page.locator('.group h2').allInnerTexts()).join('|').replace(/\s+/g, ' ').toLowerCase().startsWith('seite 1'), (await page.locator('.group h2').allInnerTexts()).join('|'))
  await page.waitForTimeout(800)
  const tally = await page.locator('.tally').innerText()
  check('Zähler getrennt angezeigt', /Entscheidungen offen/.test(tally) && /Befunde offen/.test(tally), tally.replace(/\s+/g, ' '))
  check('Tastenhinweis sichtbar am Desktop', await page.locator('.kbd').count() > 0 && await page.locator('.kbd').first().isVisible())
  check('Kopie-Knopf ohne Freigabe gesperrt', await page.locator('[data-key="build"]').isDisabled() && !(await page.locator('[data-key="sum-build"]').count()))
  await page.screenshot({ path: join(OUT, 'c-review-desktop.png') })
  await axe(page, 'Prüfen')

  // Walk every finding with a suggestion and accept it; screenshot each comparison type once.
  let focusChecked = false
  const titles = await page.locator('.finding .f-title').allInnerTexts()
  for (const t of titles) {
    await page.locator('.finding', { hasText: t }).click()
    await page.waitForTimeout(300)
    const slug = t.toLowerCase().replace(/[^a-z0-9äöü]+/g, '-').slice(0, 30)
    await page.screenshot({ path: join(OUT, `c-finding-${slug}.png`) })
    const accept = page.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ })
    if (await accept.count() && await accept.isEnabled()) {
      await accept.click(); await page.getByText('Übernommen', { exact: true }).first().waitFor()
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-key'))
      if (!focusChecked) { check('Fokus nach Übernehmen auf «Rückgängig»', focused === 'reopen', String(focused)); focusChecked = true }
    }
  }
  // Undo: take back the first approval, see it open again, approve again.
  await page.locator('.finding').first().click()
  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await page.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ }).waitFor()
  check('Rückgängig öffnet den Vorschlag wieder', await page.locator('.insp-head .status').innerText() === 'Offen')
  // Defer by keyboard: focus stays on the control after the inspector re-renders.
  await page.locator('[data-key="defer"]').focus()
  await page.keyboard.press('Enter')
  await page.locator('.tally', { hasText: 'zurückgestellt' }).waitFor()
  const fDefer = await page.evaluate(() => document.activeElement?.getAttribute('data-key'))
  check('Fokus bleibt nach Zurückstellen auf dem Knopf', fDefer === 'defer', String(fDefer))
  await page.screenshot({ path: join(OUT, 'c-review-deferred-desktop.png') })
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  check('Zurückstellen ist umkehrbar', !/zurückgestellt/.test(await page.locator('.tally').innerText()))
  await page.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ }).click()
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor()

  // Edit an approved suggestion: the approval lapses until the new text is approved again.
  await page.locator('.finding', { hasText: 'Abbildung ohne Alternativtext' }).click()
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByLabel('Alternativtext').fill('Balkendiagramm: Anfragen 2022 bis 2026, Anstieg von 1200 auf 2100 pro Jahr')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).waitFor()
  const lapsed = await page.locator('.insp-head .status').innerText()
  check('Bearbeiten hebt die Freigabe auf', lapsed !== 'Übernommen', lapsed)
  check('Vergleich zeigt die eigene Fassung', /Balkendiagramm/.test(await page.locator('.compare').innerText()))
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor()

  // Search and structure view.
  await page.getByLabel('Befunde durchsuchen').fill('Kontrast')
  check('Suche filtert die Befunde', await page.locator('.finding').count() === 1)
  await page.getByLabel('Befunde durchsuchen').fill('')
  await page.locator('.finding', { hasText: 'Dokumentsprache fehlt' }).click()
  check('Strukturansicht nennt den betroffenen Abschnitt in Worten', await page.locator('.st-sec.is-focus .st-here').count() === 1)
  check('Unsichtbare Angaben: Strukturansicht mit Dokumentangaben', await page.locator('.structure .st-sec.is-focus', { hasText: 'Dokumentangaben' }).isVisible())
  await page.screenshot({ path: join(OUT, 'c-structure-desktop.png') })
  const contrastNote = await page.locator('.finding', { hasText: /Kontrast/ }).count()
  if (contrastNote) {
    await page.locator('.finding', { hasText: /Kontrast/ }).first().click()
    check('Kontrast: Hinweis, keine Farbänderung', await page.locator('.cmp .note', { hasText: 'pdf-check verändert keine Farben' }).isVisible())
    // A manual place can be judged: a local note, never a verification, and undoable.
    await page.locator('[data-key="note-ok"]').click(); await page.waitForTimeout(200)
    check('Manuelle Stelle: Notiz «in Ordnung», ohne grünen Haken', /Ihre Notiz: in Ordnung/.test(await page.locator('.insp-head .status').innerText()) && !(await page.locator('.insp-head .mark-verified').count()), await page.locator('.insp-head .status').innerText())
    check('Manuelle Stelle: Fokus nach der Notiz auf «Nächster»', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'next-open')
    await page.locator('[data-key="unnote"]').click(); await page.waitForTimeout(200)
    check('Notiz ist umkehrbar', await page.locator('[data-key="note-ok"]').isVisible())
  }
  // Pages: the rail shows every page with its open places and moves the document and the selection together.
  if (await page.locator('.pages .pg').count() > 1) {
    await page.locator('[data-key="pg-1"]').click(); await page.waitForTimeout(400)
    const pageLabel = await page.locator('.tb-label').innerText()
    const inPage2 = await page.locator('#finding-groups section', { has: page.locator('#g-p1') }).locator('.finding[aria-current="true"]').count()
    const hasPlaces = await page.locator('#g-p1').count() > 0
    const honest = hasPlaces ? inPage2 === 1 && await page.locator('.hl').count() === 1 : /keine markierten Stellen/.test(await page.locator('.vp-note').innerText().catch(() => ''))
    check('Seitenleiste: Seite 2 zeigt Seite 2, Auswahl und Hinweis stimmen', /Seite 2/.test(pageLabel) && honest, `${pageLabel} · Stellen auf Seite 2: ${hasPlaces ? 'ja' : 'nein'} · gewählt dort: ${inPage2}`)
    await page.locator('[data-key="pg-0"]').click(); await page.waitForTimeout(300)
  }
  // Responsive: desktop -> phone -> desktop keeps the selected finding and every decision.
  const curBefore = await page.locator('.finding[aria-current="true"] .f-title').innerText()
  const tallyBefore = await page.locator('.tally').innerText()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.mobile-bar').waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('.finding').first().waitFor()
  const curAfter = await page.locator('.finding[aria-current="true"] .f-title').innerText()
  const tallyAfter = await page.locator('.tally').innerText()
  check('Auswahl und Entscheidungen überstehen den Layoutwechsel', curBefore === curAfter && tallyBefore === tallyAfter, `${curAfter} · ${tallyAfter.replace(/\s+/g, ' ')}`)
  check('Alles entschieden: Zusammenfassung bietet die Kopie an', await page.locator('[data-key="sum-build"]').isVisible() && /entschieden/.test(await page.locator('.sum-text').innerText()), await page.locator('.sum-text').innerText())
  await page.locator('[data-key="sum-build"]').click()
  await page.getByRole('heading', { name: /Kopie|Verifizierte/ }).waitFor({ timeout: 120_000 })
  const h = await page.getByRole('heading', { level: 1 }).last().innerText()
  check('Ergebnis: Kopie nachgeprüft, ohne Erfolgssiegel', h === 'Kopie erstellt und nachgeprüft' && await page.locator('.result-seal[data-signal="checked"]').count() === 1, h)
  const href = await page.getByRole('link', { name: /Verbesserte Kopie/ }).getAttribute('href')
  const dl = await page.request.get(new URL(href, BASE).toString())
  const body = await dl.body()
  check('Download der Kopie funktioniert', dl.ok() && body.subarray(0, 5).toString() === '%PDF-', `${dl.status()} · ${body.length} Bytes`)
  const summary = await page.locator('.summary').innerText()
  check('Bestätigte Verbesserungen gezählt', /^4 Verbesserungen bestätigt/.test(summary), summary)
  await page.screenshot({ path: join(OUT, 'd-result-desktop.png'), fullPage: true })
  await axe(page, 'Ergebnis')

  // Iteration: ask the source about a finding that needs the source file, answer, upload a revised version.
  await page.getByRole('button', { name: /Entscheidungen ändern/ }).click()
  await page.locator('.finding', { hasText: 'Schriften nicht eingebettet' }).click()
  await page.getByRole('button', { name: /Autorin oder Autor fragen/ }).click()
  await page.getByLabel('Kontext für die antwortende Person').fill('Bitte beim nächsten Export aus Word «Schriften einbetten» wählen.')
  await page.getByRole('button', { name: 'Rückfrage erstellen' }).click()
  await page.getByText(/1 offene, 0 beantwortete Rückfrage/).waitFor()
  await page.getByRole('button', { name: 'ansehen' }).click()
  await page.getByRole('button', { name: 'Antwort erfassen' }).click()
  await page.getByLabel('Antwort von').fill('Fachstelle Kommunikation')
  await page.getByLabel('Neue Quelle folgt').check()
  await page.getByLabel('Notiz').fill('Neuer Export folgt nächste Woche.')
  await page.getByRole('button', { name: 'Antwort speichern' }).click()
  await page.getByText(/Beantwortet von Fachstelle Kommunikation/).waitFor()
  check('Antwort erfasst, keine Freigabe', await page.getByText(/Beantwortet von Fachstelle Kommunikation/).isVisible())
  const revised = join(import.meta.dirname, '../evidence/example/verbessert.pdf')
  await page.locator('#version-file').setInputFiles(revised)
  await page.locator('.sum-text').waitFor({ timeout: 60_000 })
  await page.locator('.tally').waitFor()
  const tally2 = await page.locator('.tally').innerText()
  check('Neue Fassung: keine Freigabe übernommen', !/\d+ übernommen/.test(tally2), tally2.replace(/\s+/g, ' '))
  await page.getByRole('button', { name: /Rückfragen/ }).first().click()
  await page.locator('.vdiff').waitFor()
  const vdiff = await page.locator('.vdiff').innerText()
  check('Vergleich der Fassungen sichtbar', /Nicht mehr gefunden/.test(vdiff) && /Dokumentsprache fehlt/.test(vdiff), vdiff.replace(/\s+/g, ' ').slice(0, 160))
  await page.screenshot({ path: join(OUT, 'e-iterate-desktop.png'), fullPage: true })
  await axe(page, 'Rückfragen')
  const url = page.url()
  await ctx.close()
  return url
}

async function mobile() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-CH' })
  const page = steady(await ctx.newPage())
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'PDF prüfen' }).waitFor()
  await page.screenshot({ path: join(OUT, 'a-open-mobile.png'), fullPage: true })
  // The full workflow again on the phone, on a fresh example case.
  await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
  await page.locator('.sum-text').waitFor({ timeout: 60_000 })
  await page.locator('.mobile-bar').waitFor()
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(OUT, 'c-review-mobile-doc.png') })
  await page.locator('[data-key="m-list"]').click()
  await page.getByRole('dialog', { name: 'Befunde' }).waitFor()
  await page.screenshot({ path: join(OUT, 'c-review-mobile-list.png') })
  await page.locator('.finding').first().click()
  await page.getByRole('dialog', { name: 'Befund' }).waitFor()
  await page.screenshot({ path: join(OUT, 'c-review-mobile-decide.png') })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  check('Mobil: kein horizontales Scrollen', !overflow)
  const focusedMobile = await page.evaluate(() => document.activeElement?.getAttribute('data-key'))
  check('Mobil: Fokus auf der Entscheidung nach Auswahl', focusedMobile === 'decide-h', String(focusedMobile))
  await axe(page, 'Prüfen mobil')
  // Decide on the phone (version 2 has no approvals yet): approve, undo, approve again, close the sheet.
  const acceptM = page.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ })
  await acceptM.click()
  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await acceptM.click()
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor()
  check('Mobil: Blatt blendet nach Entscheidung nicht erneut ein', !(await page.locator('.sheet.sheet-enter').count()))
  check('Mobil: Übernehmen und Rückgängig im Blatt', await page.locator('.sheet .insp-head .status').innerText() === 'Übernommen')
  await page.screenshot({ path: join(OUT, 'c-review-mobile-accepted.png') })
  await page.keyboard.press('Escape')
  const back = await page.evaluate(() => document.activeElement?.getAttribute('data-key'))
  check('Mobil: Esc schliesst das Blatt, Fokus zurück', !(await page.locator('.sheet').count()) && back === 'm-list', String(back))
  await ctx.close()
}

async function unsupported() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'de-CH' })
  const page = steady(await ctx.newPage())
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.locator('#file').setInputFiles(join(import.meta.dirname, '../fixtures/adversarial/large-scan.pdf'))
  await page.getByRole('heading', { name: 'Diese Datei wird nicht verändert.' }).waitFor({ timeout: 60_000 })
  check('Nicht unterstützte Datei: gesperrt mit nächstem Schritt', await page.getByText('Nächster Schritt').isVisible())
  await page.screenshot({ path: join(OUT, 'b-blocked-desktop.png') })
  // A PDF without writable proposals: no impossible instruction, a concrete next step instead.
  for (const fx of ['03-gueltige-struktur.pdf', '07-logo-und-kontrast.pdf']) {
    await page.goto(BASE); await page.reload()
    await page.locator('#file').setInputFiles(join(import.meta.dirname, '../fixtures/pdf', fx))
    await page.locator('.sum-text, .blocked').first().waitFor({ timeout: 60_000 })
    const proposals = await page.locator('.sum-frac').count()
    if (proposals) continue
    const sentence = await page.locator('.sum-text').innerText()
    await page.locator('body').click({ position: { x: 600, y: 500 } })
    await page.keyboard.press('n'); await page.waitForTimeout(300)
    const said = (await page.locator('[aria-live]').allInnerTexts()).join(' ')
    await page.locator('[data-key="sum-list"]').click(); await page.waitForTimeout(200)
    const buildNote = await page.locator('#build-note').innerText()
    check(`Ohne Vorschläge (${fx}): klarer nächster Schritt, keine unmögliche Anweisung`, !/Übernehmen Sie mindestens/.test(said + buildNote) && (await page.locator('[data-key="sum-iterate"]').isVisible() || /nichts gefunden/.test(sentence)), `${sentence} · ${said.slice(0, 120)}`)
    await page.screenshot({ path: join(OUT, 'c-no-proposals-desktop.png') })
    break
  }
  await ctx.close()
}

// Regressions from the independent PX02 review (Codex): no false success, honest counts, visible focus.
async function regressions() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'de-CH' })
  const page = steady(await ctx.newPage())
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
  await page.locator('[data-key="sum-list"]').click({ timeout: 60_000 })
  await page.locator('.finding').first().waitFor()
  // Defer every open suggestion: header and tally agree, N does not promise a copy.
  for (let i = 0; i < 8; i++) {
    const d = page.locator('[data-key="defer"]')
    const st = await page.locator('.insp-head .status').innerText()
    if (st === 'Offen' && await d.count()) await d.click()
    await page.keyboard.press('j'); await page.waitForTimeout(120)
  }
  const stepOpen = await page.locator('.step-count > .num').innerText()
  const stepParked = await page.locator('.step-parked .num').innerText()
  const tallyOpen = await page.locator('.tally-item[data-signal="open"]').innerText()
  const tallyParked = await page.locator('.tally-item[data-signal="deferred"]').innerText()
  check('Alles zurückgestellt: die Zusammenfassung zeigt den Weg zurück', await page.locator('[data-key="sum-deferred"]').isVisible() && !(await page.locator('[data-key="sum-build"]').count()))
  // Both panels hidden: the way back still lands on the explanation, never on <main>.
  await page.locator('[data-key="tg-list"]').click(); await page.locator('[data-key="tg-inspector"]').click(); await page.waitForTimeout(200)
  await page.locator('[data-key="sum-deferred"]').click(); await page.waitForTimeout(300)
  check('Alles zurückgestellt, beide Bereiche zu: Fokus auf der Erklärung', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'decide-h' && await page.locator('.inspector').isVisible())
  await page.locator('[data-key="tg-list"]').click(); await page.waitForTimeout(200)
  check('Alles zurückgestellt: Kopfzeile und Zähler stimmen überein', stepOpen === '0' && /^0 offen/.test(tallyOpen) && tallyParked.startsWith(stepParked + ' '), `${stepOpen}/${stepParked} · ${tallyOpen} · ${tallyParked}`)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.waitForTimeout(300)
  const clipped = await page.evaluate(() => [...document.querySelectorAll('.steps button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim()))
  check('320 px: Schrittleiste ohne abgeschnittene Zähler', clipped.length === 0, clipped.join(' | '))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.waitForTimeout(300)
  await page.locator('body').click({ position: { x: 700, y: 500 } })
  await page.keyboard.press('n'); await page.waitForTimeout(200)
  const live = await page.locator('[aria-live]').allInnerTexts()
  await page.getByRole('button', { name: 'Offen', exact: true }).click()
  check('Filter «Offen» zeigt keine zurückgestellten', await page.locator('.finding').count() === 0)
  await page.getByRole('button', { name: 'Alle', exact: true }).click()
  check('N verspricht keine Kopie ohne Übernahme', live.some(t => /Übernehmen Sie mindestens einen Vorschlag/.test(t)), live.join(' | ').slice(0, 160))
  // Accept only an edited heading (H4: no verified improvement): no green check, honest download label.
  await page.locator('.finding', { hasText: 'Überschrift springt' }).click()
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByLabel('Überschriftenebene').selectOption('H4')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ }).click()
  await page.locator('[data-key="build"]').click()
  await page.locator('.result h1').waitFor({ timeout: 120_000 })
  const resolvedCount = await page.locator('.rblock', { has: page.getByRole('heading', { name: /Nachweislich behoben/ }) }).locator('li').count()
  const greenEmpty = resolvedCount === 0 && await page.locator('.rblock[data-signal="verified"]').count() > 0
  const alarmEmpty = await page.locator('.rblock[data-signal="failed"]:not(:has(li))').count()
  check('Leere Gruppen ohne Alarmzeichen', alarmEmpty === 0, String(alarmEmpty))
  const copyLabel = await page.locator('[data-key="dl-copy"]').count() ? await page.locator('[data-key="dl-copy"]').innerText() : '(keine Kopie)'
  check('Ohne behobenen Befund kein grüner Haken', !greenEmpty && (resolvedCount > 0 || !/Verbesserte/.test(copyLabel)), `${resolvedCount} behoben · ${copyLabel}`)
  await page.screenshot({ path: join(OUT, 'd-result-no-improvement.png') })
  // Undo after building: the list no longer claims the old result.
  await page.getByRole('button', { name: /Entscheidungen ändern/ }).click()
  await page.locator('.finding', { hasText: 'Überschrift springt' }).click()
  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await page.locator('.list-note').waitFor()
  check('Nach Änderung gelten alte Ergebnisse nicht mehr', !(await page.locator('.f-extra .mark-verified').count()))
  await page.getByRole('button', { name: 'Ergebnis' }).click()
  await page.locator('.result h1').waitFor()
  const oldH = await page.locator('.result h1').innerText()
  check('Frühere Prüfung deutlich gekennzeichnet, ohne grünen Haken', /Frühere|nicht verifiziert|Keine Kopie/.test(oldH) && !(await page.locator('.result [data-signal="verified"]').count()), oldH)
  await ctx.close()
  // Phone: Tab through the inspector, focus never hides behind the decision bar.
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'de-CH' })
  const mp = steady(await m.newPage())
  mp.on('pageerror', e => errors.push(String(e)))
  await mp.goto(BASE)
  await mp.getByRole('button', { name: 'Beispiel öffnen' }).click()
  await mp.locator('.sum-text').waitFor({ timeout: 60_000 })
  await mp.locator('[data-key="m-list"]').click()
  await mp.locator('.finding').first().click()
  await mp.getByRole('dialog', { name: 'Befund' }).waitFor()
  let hidden = []
  for (let i = 0; i < 14; i++) {
    await mp.keyboard.press('Tab'); await mp.waitForTimeout(60)
    const r = await mp.evaluate(() => {
      const a = document.activeElement, bar = document.querySelector('.sheet .decision-bar')
      if (!a || !bar || bar.contains(a) || !a.closest('.sheet')) return null
      const ar = a.getBoundingClientRect(), br = bar.getBoundingClientRect()
      return ar.bottom > br.top + 1 ? (a.textContent || a.tagName).trim().slice(0, 30) : null
    })
    if (r) hidden.push(r)
  }
  check('Mobil: Fokus nie unter der Entscheidungsleiste', hidden.length === 0, hidden.join(' | '))
  await m.close()
}

// Phone widths with touch: the layout keeps its width and the navigation stays reachable.
async function tablet820() {
  // Below 1100 px list and explanation take turns: the last one opened stays, the page keeps its room.
  for (const [w, h] of [[820, 1100], [1024, 768]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-CH' })
    const page = steady(await ctx.newPage())
    await page.goto(BASE); await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
    await page.locator('.sum-text').waitFor({ timeout: 60_000 })
    await page.locator('.paper.painted').waitFor({ timeout: 15_000 })
    const panels = async () => [await page.locator('.findings-panel').count(), await page.locator('.inspector').count()].join('/')
    if (await page.locator('.findings-panel').count()) await page.locator('[data-key="tg-list"]').click()
    if (!(await page.locator('.inspector').count())) await page.locator('[data-key="tg-inspector"]').click()
    await page.locator('[data-key="tg-list"]').click(); await page.waitForTimeout(300)
    const listTurn = await panels()
    await page.locator('[data-key="tg-inspector"]').click(); await page.waitForTimeout(300)
    const inspTurn = await panels()
    check(`${w} px: Liste und Erklärung wechseln sich ab`, listTurn === '1/0' && inspTurn === '0/1', `Liste ${listTurn} · Erklärung ${inspTurn}`)
    const paperW = (await page.locator('.paper').boundingBox())?.width ?? 0
    // The selected marker is visible: the topmost element at its centre belongs to the marker, nothing covers it.
    await page.locator('.mk').first().scrollIntoViewIfNeeded()
    const covered = await page.evaluate(() => { const m = document.querySelector('.mk'); const g = m?.querySelector('.mk-badge') ?? m; if (!m || !g) return 'keine Markierung'; const r = g.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && m.contains(t) ? '' : (t?.className || t?.tagName || 'nichts') })
    const sum = await page.locator('.vp-summary').boundingBox(), insp = await page.locator('.inspector').boundingBox()
    check(`${w} px: Seite lesbar, Markierung frei, nichts überlappt`, paperW >= 300 && !covered && !!sum && !!insp && sum.x + sum.width <= insp.x + 1, `Seite ${Math.round(paperW)} px ${covered}`)
    await ctx.close()
  }
  // Crossing breakpoints by resizing re-lays the panels: phone → wide with both panels → narrow tablet → wide again.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-CH' })
    const page = steady(await ctx.newPage())
    await page.goto(BASE); await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
    await page.locator('.sum-text').waitFor({ timeout: 60_000 })
    await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(500)
    if (!(await page.locator('.findings-panel').count())) await page.locator('[data-key="tg-list"]').click()
    if (!(await page.locator('.inspector').count())) await page.locator('[data-key="tg-inspector"]').click()
    const wide = (await page.locator('.findings-panel').count()) + (await page.locator('.inspector').count())
    await page.setViewportSize({ width: 820, height: 1100 }); await page.waitForTimeout(500)
    const tight = (await page.locator('.findings-panel').count()) + (await page.locator('.inspector').count())
    const paperW = (await page.locator('.paper').boundingBox())?.width ?? 0
    const clipped = await page.evaluate(() => { const vp = document.querySelector('.viewport')?.getBoundingClientRect(); return vp ? [...document.querySelectorAll('.vp-toolbar button')].filter(b => getComputedStyle(b).display !== 'none' && (b.getBoundingClientRect().right > vp.right + 1 || b.getBoundingClientRect().left < vp.left - 1)).length : 99 })
    await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(500)
    const back = (await page.locator('.findings-panel').count()) + (await page.locator('.inspector').count())
    check('Grösse ändern 390 → 1440 → 820 → 1440: ein Bereich bei 820, beide wieder bei 1440', wide === 2 && tight === 1 && paperW >= 300 && clipped === 0 && back === 2, `${wide}/${tight}/${back} Bereiche · Seite ${Math.round(paperW)} px · ${clipped} Knöpfe ausserhalb`)
    await ctx.close()
  }
  // From 1100 px both panels fit; the page toolbar follows the width of the page area and stays inside it.
  for (const [w, h] of [[1100, 800], [1200, 800], [1440, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-CH' })
    const page = steady(await ctx.newPage())
    await page.goto(BASE); await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
    await page.locator('.sum-text').waitFor({ timeout: 60_000 })
    if (!(await page.locator('.findings-panel').count())) await page.locator('[data-key="tg-list"]').click()
    if (!(await page.locator('.inspector').count())) await page.locator('[data-key="tg-inspector"]').click()
    await page.waitForTimeout(400)
    const bad = await page.evaluate(() => {
      const t = document.querySelector('.vp-toolbar')?.getBoundingClientRect(), vp = document.querySelector('.viewport')?.getBoundingClientRect()
      if (!t || !vp) return ['keine Leiste']
      const out = [...document.querySelectorAll('.vp-toolbar button')].filter(b => getComputedStyle(b).display !== 'none').filter(b => { const r = b.getBoundingClientRect(); return r.right > t.right + 1 || r.left < t.left - 1 || r.right > vp.right + 1 || r.left < vp.left - 1 }).map(b => b.getAttribute('aria-label') ?? b.textContent)
      if (t.left < vp.left - 1 || t.right > vp.right + 1) out.push('Leiste ragt aus der Seitenfläche')
      return out
    })
    const both = (await page.locator('.findings-panel').count()) + (await page.locator('.inspector').count())
    check(`${w} px, beide Bereiche offen: Seitenleiste passt in die Seitenfläche`, both === 2 && bad.length === 0, `${both} Bereiche ${bad.join(' | ')}`)
    await page.locator('.paper.painted').waitFor({ timeout: 15_000 })
    const sumBox = await page.locator('.vp-summary').boundingBox(), paperBox = await page.locator('.paper').boundingBox()
    check(`${w} px, beide Bereiche offen: Zusammenfassung lässt die Seite frei, Seite ≥ 300 px`, !!sumBox && !!paperBox && sumBox.y + sumBox.height <= paperBox.y + 1 && paperBox.width >= 300, sumBox && paperBox ? `Abstand ${Math.round(paperBox.y - sumBox.y - sumBox.height)} px · Seite ${Math.round(paperBox.width)} px` : '')
    await ctx.close()
  }
}

async function narrow320() {
  for (const [w, h] of [[320, 700], [401, 880], [412, 915], [430, 932], [600, 960]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'de-CH' })
    const page = steady(await ctx.newPage())
    page.on('pageerror', e => errors.push(String(e)))
    await page.goto(BASE); await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
    await page.locator('.sum-text').waitFor({ timeout: 60_000 }); await page.waitForTimeout(600)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    const bar = await page.locator('[data-key="m-list"]').boundingBox()
    check(`${w} px Touch: Layout bleibt ${w} px breit, Navigation erreichbar`, width <= w && !!bar && bar.y + bar.height <= h, `${width}px · Leiste ${bar ? Math.round(bar.y) : '–'}`)
    // Every toolbar control is fully inside the toolbar (nothing clipped away).
    const clippedTb = await page.evaluate(() => { const t = document.querySelector('.vp-toolbar')?.getBoundingClientRect(); return t ? [...document.querySelectorAll('.vp-toolbar button')].filter(b => getComputedStyle(b).display !== 'none' && (b.getBoundingClientRect().right > t.right + 1 || b.getBoundingClientRect().left < t.left - 1)).map(b => b.getAttribute('aria-label') ?? b.textContent) : ['keine Leiste'] })
    check(`${w} px Touch: alle Knöpfe der Seitenleiste sichtbar`, clippedTb.length === 0, clippedTb.join(' | '))
    if (w === 320) {
      await page.locator('[data-key="m-list"]').tap(); await page.locator('.sheet .finding').first().waitFor({ timeout: 5000 })
      check('320 px Touch: Liste öffnet als Blatt', await page.locator('.sheet .finding').count() > 0)
      // N inside the list sheet opens the next place's explanation; focus never drops to the page body.
      await page.keyboard.press('n'); await page.waitForTimeout(400)
      check('320 px: N im Listenblatt öffnet die Erklärung', await page.evaluate(() => document.activeElement?.getAttribute('data-key')) === 'decide-h', await page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? document.activeElement?.tagName ?? ''))
    }
    await ctx.close()
  }
}

try {
  await desktop()
  await narrow320()
  await tablet820()
  await mobile()
  await unsupported()
  await regressions()
} catch (e) { check('Journey ohne Abbruch', false, String(e).slice(0, 300)) }
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} bestanden`)
process.exit(failed.length ? 1 : 0)
