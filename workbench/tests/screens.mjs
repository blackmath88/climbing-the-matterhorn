// Visual capture at the five review viewports: open screen and review workspace with the synthetic example.
// Needs a running server with a built UI. Usage: node workbench/tests/screens.mjs <outdir> [label]
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const BASE = process.env.PASSHOEHE_URL ?? 'http://127.0.0.1:8740'
const OUT = process.argv[2] ?? join(import.meta.dirname, '../evidence/screens/viewports')
const SCHEME = process.env.SCHEME ?? 'light'
await mkdir(OUT, { recursive: true })
const VIEWPORTS = [[1440, 1000], [1280, 800], [768, 1024], [390, 844], [320, 700]]
const browser = await chromium.launch()

// One case for all viewports: open the example once and reuse its URL.
const setup = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
await setup.goto(BASE)
await setup.getByRole('button', { name: 'Beispiel öffnen' }).click()
await setup.getByRole('button', { name: /Befunde prüfen/ }).waitFor({ timeout: 90_000 })
await setup.waitForTimeout(300)
await setup.getByRole('button', { name: /Befunde prüfen/ }).click()
await setup.waitForTimeout(500)
const caseUrl = setup.url()
await setup.close()

for (const [w, h] of VIEWPORTS) {
  const mobile = w < 800
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'de-CH', colorScheme: SCHEME })
  const page = await ctx.newPage()
  await page.goto(BASE)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(OUT, `${w}x${h}-open-${SCHEME}.png`) })
  await page.goto(caseUrl); await page.reload()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: join(OUT, `${w}x${h}-review-${SCHEME}.png`) })
  // Select the heading finding: a structural comparison.
  const heading = page.locator('[data-act="select"]', { hasText: /Überschrift/ }).first()
  if (!(await heading.isVisible().catch(() => false))) {
    await page.locator('[data-act="pane"][data-pane="list"], [data-act="sheet"][data-sheet="list"]').first().click().catch(() => {})
    await page.waitForTimeout(400)
    if (mobile) await page.screenshot({ path: join(OUT, `${w}x${h}-list-${SCHEME}.png`) })
  }
  if (await heading.count()) {
    await heading.click().catch(() => {})
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(OUT, `${w}x${h}-heading-${SCHEME}.png`) })
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  console.log(`${w}x${h} horizontal overflow: ${overflow}px`)
  await ctx.close()
}
await browser.close()
