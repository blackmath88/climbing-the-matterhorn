import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Geometry regression check: every radius is a role token, a true circle, or zero.
const css = readFileSync(join(import.meta.dirname, '../ui/styles.css'), 'utf8')
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1]!.trim(), body: m[2]! }))

describe('radius system', () => {
  it('uses only role tokens, 50 % circles or derived concentric values', () => {
    const bad: string[] = []
    for (const r of rules) for (const m of r.body.matchAll(/border-radius:\s*([^;]+)/g)) {
      const v = m[1]!.trim()
      const ok = v.split(/\s+/).every(part => /^var\(--r-(mark|inner|control|surface|float|capsule)\)$/.test(part) || part === '50%' || part === '0' || /^\dpx$/.test(part) && Number(part[0]) <= 2) || /^calc\(var\(--r-[a-z]+\) - \d+px\)$/.test(v)
      if (!ok) bad.push(`${r.sel}: ${v}`)
    }
    expect(bad).toEqual([])
  })
  it('reserves the capsule for the floating document toolbar', () => {
    const capsule = rules.filter(r => /var\(--r-capsule\)/.test(r.body)).map(r => r.sel)
    expect(capsule.length).toBeGreaterThan(0)
    for (const sel of capsule) expect(sel).toMatch(/vp-toolbar/)
  })
  it('uses three font weights', () => {
    const weights = new Set([...css.matchAll(/font(?:-weight)?:\s*(\d{3})\b/g)].map(m => m[1]))
    expect([...weights].sort()).toEqual(['400', '500', '600'])
  })
})
