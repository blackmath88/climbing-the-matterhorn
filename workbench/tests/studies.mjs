// PX04 study capture: opening, review and completion for each visual direction (temporary, removed with the studies).
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
const BASE = process.env.PASSHOEHE_URL ?? 'http://127.0.0.1:8750'
const OUT = process.argv[2]
await mkdir(OUT, { recursive: true })
const b = await chromium.launch()
const steady = async p => { await p.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {}) }
// one case with a verified copy
const s = await b.newPage({ viewport: { width: 1440, height: 1000 } })
await s.goto(BASE); await s.getByRole('button', { name: 'Beispiel öffnen' }).click()
await s.locator('.sum-text').waitFor({ timeout: 90_000 })
for (let i = 0; i < 12; i++) {
  const acc = s.getByRole('button', { name: /^(Übernehmen|Änderung übernehmen)$/ })
  if (await acc.count() && await acc.first().isEnabled()) { await acc.first().click(); await s.waitForTimeout(250) }
  const next = s.locator('[data-key="next-open"]')
  if (await next.count()) { await next.click(); await s.waitForTimeout(250) } else break
  if (await s.locator('[data-key="sum-build"]').count()) break
}
await s.locator('[data-key="sum-build"], [data-key="build"]').first().click()
await s.locator('.result h1').waitFor({ timeout: 120_000 })
const hash = new URL(s.url()).hash
await s.close()
for (const study of (process.env.STUDIES ?? 'a,b,c').split(',')) for (const [w, h, scheme] of [[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'light']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: w < 800 ? 2 : 1, isMobile: w < 800, locale: 'de-CH' })
  const p = await ctx.newPage()
  const tag = `${study}-${w}-${scheme}`
  await p.goto(`${BASE}/?study=${study}`); await p.waitForTimeout(700); await steady(p)
  await p.screenshot({ path: join(OUT, `${tag}-1-open.png`) })
  await p.goto(`${BASE}/?study=${study}${hash}`); await p.reload(); await p.waitForTimeout(1800); await steady(p)
  await p.screenshot({ path: join(OUT, `${tag}-2-review.png`) })
  await p.locator('[data-key="step-result"]').click(); await p.waitForTimeout(900); await steady(p)
  await p.screenshot({ path: join(OUT, `${tag}-3-result.png`) })
  await ctx.close()
}
await b.close()
console.log('ok', OUT)
