import { existsSync, readFileSync } from 'node:fs'

const repoTwinsPdf = new URL('../../twins/pdf.mjs', import.meta.url)
const vendorPdf = new URL('./vendor/pdf.mjs', import.meta.url)
const twinsMod = await import(existsSync(repoTwinsPdf) ? repoTwinsPdf.href : vendorPdf.href)

export const { pageSize, palette, textBox, render: renderTwin } = twinsMod

export function loadBundledFontBytes(style) {
  const filename = `NoticeLab-${style}.ttf`
  const repoPath = new URL(`../../twins/${filename}`, import.meta.url)
  const vendorPath = new URL(`./vendor/${filename}`, import.meta.url)
  return readFileSync(existsSync(repoPath) ? repoPath : vendorPath)
}

export function loadBundledFontMeta(style) {
  const bytes = loadBundledFontBytes(style)
  const u16 = i => bytes.readUInt16BE(i)
  const s16 = i => bytes.readInt16BE(i)
  const u32 = i => bytes.readUInt32BE(i)
  const numTables = u16(4)
  const tables = new Map()
  for (let i = 0; i < numTables; i++) {
    const p = 12 + i * 16
    tables.set(bytes.toString('ascii', p, p + 4), { offset: u32(p + 8), length: u32(p + 12) })
  }
  const head = tables.get('head').offset
  const hhea = tables.get('hhea').offset
  const hmtx = tables.get('hmtx').offset
  const maxp = tables.get('maxp').offset
  const cmap = tables.get('cmap').offset
  const os2 = tables.get('OS/2').offset
  const post = tables.get('post').offset
  const upem = u16(head + 18)
  const scale = n => Math.round((n * 1000) / upem)
  const numGlyphs = u16(maxp + 4)
  const numHMetrics = u16(hhea + 34)

  // Parse format 4 (3,1) cmap
  const numSub = u16(cmap + 2)
  let fmt4 = null
  for (let i = 0; i < numSub; i++) {
    const rec = cmap + 4 + i * 8
    const pid = u16(rec), eid = u16(rec + 2), off = u32(rec + 4)
    if (pid === 3 && eid === 1 && u16(cmap + off) === 4) {
      fmt4 = cmap + off
      break
    }
  }
  if (!fmt4) throw new Error('Expected (3,1) format 4 cmap in bundled font')
  const segCount = u16(fmt4 + 6) / 2
  const endOff = fmt4 + 14
  const startOff = endOff + segCount * 2 + 2
  const deltaOff = startOff + segCount * 2
  const rangeOff = deltaOff + segCount * 2

  const glyphForUnicode = cp => {
    for (let i = 0; i < segCount; i++) {
      const s = u16(startOff + i * 2), e = u16(endOff + i * 2)
      if (cp < s || cp > e) continue
      const rPos = rangeOff + i * 2
      const rVal = u16(rPos)
      const idx = rVal ? u16(rPos + rVal + (cp - s) * 2) : cp
      return idx ? (idx + s16(deltaOff + i * 2)) & 0xffff : 0
    }
    return 0
  }

  const width = gid => {
    const idx = Math.min(gid, numHMetrics - 1)
    return scale(u16(hmtx + idx * 4))
  }
  const rawWidth = gid => {
    const idx = Math.min(gid, numHMetrics - 1)
    return u16(hmtx + idx * 4)
  }

  return {
    style,
    bytes,
    upem,
    numGlyphs,
    numHMetrics,
    glyphForUnicode,
    width,
    rawWidth,
    ascent: scale(s16(hhea + 4)),
    descent: scale(s16(hhea + 6)),
    capHeight: u16(os2) >= 2 ? scale(s16(os2 + 88)) : 700,
    fontBBox: [36, 38, 40, 42].map(o => scale(s16(head + o))),
    italicAngle: Number((bytes.readInt32BE(post + 4) / 65536).toFixed(3)),
    stemV: style === 'Bold' ? 120 : 80,
  }
}
