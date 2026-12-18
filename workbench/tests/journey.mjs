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
const errors = []

async function axe(page, label) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  const serious = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
  check(`axe ${label}: keine ernsten Verstösse`, serious.length === 0, serious.map(v => `${v.id}(${v.nodes.length})`).join(', '))
}

async function desktop() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-CH' })
  const page = await ctx.newPage()
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'PDF prüfen' }).waitFor()
  check('pdf-check title and home link', (await page.title()).startsWith('pdf-check') && await page.getByRole('link', { name: 'pdf-check', exact: true }).isVisible())
  await page.screenshot({ path: join(OUT, 'a-open-desktop.png') })
  await axe(page, 'Öffnen')

  await page.getByRole('button', { name: 'Beispiel öffnen' }).click()
  await page.getByRole('button', { name: /Befunde prüfen/ }).waitFor({ timeout: 60_000 })
  const stages = await page.locator('.stages li').count()
  check('Analyse zeigt ausgeführte Schritte', stages === 6, `${stages} Schritte`)
  await page.screenshot({ path: join(OUT, 'b-analyse-desktop.png') })
  await axe(page, 'Analyse')

  await page.getByRole('button', { name: /Befunde prüfen/ }).click()
  await page.locator('.finding').first().waitFor()
  await page.waitForTimeout(800)
  const tally = await page.locator('.tally').innerText()
  check('Zähler getrennt angezeigt', /Entscheidungen offen/.test(tally) && /Befunde offen/.test(tally), tally.replace(/\s+/g, ' '))
  check('Kopie-Knopf ohne Freigabe gesperrt', await page.getByRole('button', { name: /Kopie erstellen/ }).isDisabled())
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
      if (!focusChecked) { check('Fokus nach Übernehmen auf «Zurücknehmen»', focused === 'reopen', String(focused)); focusChecked = true }
    }
  }
  const contrastNote = await page.locator('.finding', { hasText: /Kontrast/ }).count()
  if (contrastNote) {
    await page.locator('.finding', { hasText: /Kontrast/ }).first().click()
    check('Kontrast: Hinweis, keine Farbänderung', await page.locator('.cmp .note', { hasText: 'pdf-check verändert keine Farben' }).isVisible())
  }
  await page.getByRole('button', { name: /Kopie erstellen/ }).click()
  await page.getByRole('heading', { name: /Kopie|Verifizierte/ }).waitFor({ timeout: 120_000 })
  const h = await page.getByRole('heading', { level: 1 }).last().innerText()
  check('Ergebnis: verifizierte Kopie', h === 'Verifizierte Kopie erstellt', h)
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
  await page.getByRole('button', { name: /Befunde prüfen/ }).waitFor({ timeout: 60_000 })
  const tally2 = await page.locator('.tally').innerText()
  check('Neue Fassung: keine Freigabe übernommen', /0\s*übernommen/.test(tally2), tally2.replace(/\s+/g, ' '))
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

async function mobile(url) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-CH' })
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'PDF prüfen' }).waitFor()
  await page.screenshot({ path: join(OUT, 'a-open-mobile.png'), fullPage: true })
  await page.goto(url); await page.reload()
  await page.locator('.panes-switch').waitFor()
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(OUT, 'c-review-mobile-doc.png'), fullPage: true })
  await page.getByRole('button', { name: 'Befunde', exact: true }).click()
  await page.screenshot({ path: join(OUT, 'c-review-mobile-list.png'), fullPage: true })
  await page.locator('.finding').first().click()
  await page.screenshot({ path: join(OUT, 'c-review-mobile-decide.png'), fullPage: true })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  check('Mobil: kein horizontales Scrollen', !overflow)
  const focusedMobile = await page.evaluate(() => document.activeElement?.getAttribute('data-key'))
  check('Mobil: Fokus auf der Entscheidung nach Auswahl', focusedMobile === 'decide-h', String(focusedMobile))
  await axe(page, 'Prüfen mobil')
  await ctx.close()
}

try {
  const url = await desktop()
  await mobile(url)
} catch (e) { check('Journey ohne Abbruch', false, String(e).slice(0, 300)) }
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} bestanden`)
process.exit(failed.length ? 1 : 0)
