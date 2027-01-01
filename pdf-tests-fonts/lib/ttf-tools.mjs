// Pure-JS TrueType (SFNT) table parser, editor, and serializer.
// Recomputes all table checksums and head.checkSumAdjustment deterministically.

export function parseSFNT(buf) {
  const sfntVersion = buf.readUInt32BE(0)
  const numTables = buf.readUInt16BE(4)
  const tables = new Map()
  for (let i = 0; i < numTables; i++) {
    const p = 12 + i * 16
    const tag = buf.toString('ascii', p, p + 4)
    const offset = buf.readUInt32BE(p + 8)
    const length = buf.readUInt32BE(p + 12)
    tables.set(tag, Buffer.from(buf.subarray(offset, offset + length)))
  }
  return { sfntVersion, tables }
}

function tableChecksum(buf) {
  let sum = 0
  const paddedLen = (buf.length + 3) & ~3
  for (let i = 0; i < paddedLen; i += 4) {
    const b0 = i < buf.length ? buf[i] : 0
    const b1 = i + 1 < buf.length ? buf[i + 1] : 0
    const b2 = i + 2 < buf.length ? buf[i + 2] : 0
    const b3 = i + 3 < buf.length ? buf[i + 3] : 0
    sum = (sum + (((b0 << 24) >>> 0) | (b1 << 16) | (b2 << 8) | b3)) >>> 0
  }
  return sum
}

export function buildSFNT(sfntVersion, tablesMap) {
  const tags = [...tablesMap.keys()].sort()
  const numTables = tags.length
  let entrySelector = 0
  let searchRange = 16
  while (searchRange * 2 <= numTables * 16) {
    searchRange *= 2
    entrySelector++
  }
  const rangeShift = numTables * 16 - searchRange

  // Zero out head.checkSumAdjustment before computing checksums
  const cloned = new Map()
  for (const tag of tags) {
    const copy = Buffer.from(tablesMap.get(tag))
    if (tag === 'head' && copy.length >= 12) {
      copy.writeUInt32BE(0, 8)
    }
    cloned.set(tag, copy)
  }

  const headerSize = 12 + numTables * 16
  let offset = headerSize
  const records = []
  const chunks = []
  for (const tag of tags) {
    const data = cloned.get(tag)
    const padded = (data.length + 3) & ~3
    const pad = Buffer.alloc(padded - data.length)
    records.push({ tag, checksum: tableChecksum(data), offset, length: data.length })
    chunks.push(data, pad)
    offset += padded
  }

  const header = Buffer.alloc(headerSize)
  header.writeUInt32BE(sfntVersion, 0)
  header.writeUInt16BE(numTables, 4)
  header.writeUInt16BE(searchRange, 6)
  header.writeUInt16BE(entrySelector, 8)
  header.writeUInt16BE(rangeShift, 10)
  for (let i = 0; i < records.length; i++) {
    const r = records[i]
    const p = 12 + i * 16
    header.write(r.tag, p, 4, 'ascii')
    header.writeUInt32BE(r.checksum, p + 4)
    header.writeUInt32BE(r.offset, p + 8)
    header.writeUInt32BE(r.length, p + 12)
  }

  const out = Buffer.concat([header, ...chunks])
  const headRec = records.find(r => r.tag === 'head')
  if (headRec) {
    const wholeSum = tableChecksum(out)
    const adj = (0xb1b0afba - wholeSum) >>> 0
    out.writeUInt32BE(adj, headRec.offset + 8)
  }
  return out
}

// Build a format 4 cmap subtable from a Map<codePoint, gid> (BMP only).
export function buildCmapFormat4(map) {
  const entries = [...map.entries()]
    .filter(([cp, gid]) => cp >= 0 && cp <= 0xfffe && gid > 0)
    .sort((a, b) => a[0] - b[0])

  // Group into contiguous segments where (gid - cp) is constant
  const segs = []
  for (const [cp, gid] of entries) {
    const prev = segs[segs.length - 1]
    if (prev && cp === prev.end + 1 && ((gid - cp) & 0xffff) === prev.delta) {
      prev.end = cp
    } else {
      segs.push({ start: cp, end: cp, delta: (gid - cp) & 0xffff })
    }
  }
  segs.push({ start: 0xffff, end: 0xffff, delta: 1 })

  const segCount = segs.length
  const segCountX2 = segCount * 2
  let entrySelector = 0
  let searchRange = 2
  while (searchRange * 2 <= segCountX2) {
    searchRange *= 2
    entrySelector++
  }
  const rangeShift = segCountX2 - searchRange

  const length = 16 + segCount * 8
  const buf = Buffer.alloc(length)
  buf.writeUInt16BE(4, 0) // format
  buf.writeUInt16BE(length, 2)
  buf.writeUInt16BE(0, 4) // language
  buf.writeUInt16BE(segCountX2, 6)
  buf.writeUInt16BE(searchRange, 8)
  buf.writeUInt16BE(entrySelector, 10)
  buf.writeUInt16BE(rangeShift, 12)

  let p = 14
  for (const s of segs) { buf.writeUInt16BE(s.end, p); p += 2 }
  buf.writeUInt16BE(0, p); p += 2 // reservedPad
  for (const s of segs) { buf.writeUInt16BE(s.start, p); p += 2 }
  for (const s of segs) { buf.writeInt16BE((s.delta << 16) >> 16, p); p += 2 }
  for (let i = 0; i < segCount; i++) { buf.writeUInt16BE(0, p); p += 2 } // idRangeOffset = 0
  return buf
}

// Build a format 0 (Mac Roman 1-byte) cmap subtable from Map<byte, gid>.
export function buildCmapFormat0(map) {
  const buf = Buffer.alloc(262)
  buf.writeUInt16BE(0, 0)
  buf.writeUInt16BE(262, 2)
  buf.writeUInt16BE(0, 4)
  for (const [code, gid] of map.entries()) {
    if (code >= 0 && code < 256 && gid >= 0 && gid < 256) {
      buf[6 + code] = gid
    }
  }
  return buf
}

// Assemble a full cmap table from [{ platformID, encodingID, subtable: Buffer }]
export function buildCmapTable(subtables) {
  const sorted = [...subtables].sort((a, b) => a.platformID - b.platformID || a.encodingID - b.encodingID)
  const headerLen = 4 + sorted.length * 8
  const header = Buffer.alloc(headerLen)
  header.writeUInt16BE(0, 0) // version
  header.writeUInt16BE(sorted.length, 2)
  let off = headerLen
  const chunks = [header]
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i]
    header.writeUInt16BE(s.platformID, 4 + i * 8)
    header.writeUInt16BE(s.encodingID, 6 + i * 8)
    header.writeUInt32BE(off, 8 + i * 8)
    chunks.push(s.subtable)
    off += s.subtable.length
  }
  return Buffer.concat(chunks)
}

export function listCmapSubtables(buf) {
  const { tables } = parseSFNT(buf)
  const cmap = tables.get('cmap')
  if (!cmap) return []
  const n = cmap.readUInt16BE(2)
  const out = []
  for (let i = 0; i < n; i++) {
    const pid = cmap.readUInt16BE(4 + i * 8)
    const eid = cmap.readUInt16BE(6 + i * 8)
    const off = cmap.readUInt32BE(8 + i * 8)
    const format = cmap.readUInt16BE(off)
    out.push({ platformID: pid, encodingID: eid, format, offset: off })
  }
  return out
}

export function readOs2FsType(buf) {
  const { tables } = parseSFNT(buf)
  const os2 = tables.get('OS/2')
  return os2 ? os2.readUInt16BE(8) : null
}

// Modify a TrueType font's advance width for a specific glyph (in font units).
export function setTtfGlyphWidth(buf, gid, newRawWidth) {
  const { sfntVersion, tables } = parseSFNT(buf)
  const hhea = tables.get('hhea')
  const hmtx = Buffer.from(tables.get('hmtx'))
  const numHMetrics = hhea.readUInt16BE(34)
  if (gid >= numHMetrics) throw new Error(`GID ${gid} >= numHMetrics ${numHMetrics}`)
  hmtx.writeUInt16BE(newRawWidth, gid * 4)
  tables.set('hmtx', hmtx)
  return buildSFNT(sfntVersion, tables)
}

// Replace cmap table in a TrueType font (or remove cmap table if subtables === null).
export function replaceTtfCmap(buf, subtables) {
  const { sfntVersion, tables } = parseSFNT(buf)
  if (subtables === null) {
    tables.delete('cmap')
  } else {
    tables.set('cmap', buildCmapTable(subtables))
  }
  return buildSFNT(sfntVersion, tables)
}

// Extract the (3,1) unicode->gid mapping from a TTF buffer.
export function extractUnicodeMap(buf) {
  const { tables } = parseSFNT(buf)
  const cmap = tables.get('cmap')
  if (!cmap) return new Map()
  const n = cmap.readUInt16BE(2)
  let fmt4 = null
  for (let i = 0; i < n; i++) {
    const pid = cmap.readUInt16BE(4 + i * 8)
    const eid = cmap.readUInt16BE(6 + i * 8)
    const off = cmap.readUInt32BE(8 + i * 8)
    if (pid === 3 && eid === 1 && cmap.readUInt16BE(off) === 4) {
      fmt4 = off
      break
    }
  }
  const map = new Map()
  if (fmt4 === null) return map
  const segCount = cmap.readUInt16BE(fmt4 + 6) / 2
  const endOff = fmt4 + 14
  const startOff = endOff + segCount * 2 + 2
  const deltaOff = startOff + segCount * 2
  const rangeOff = deltaOff + segCount * 2
  for (let i = 0; i < segCount; i++) {
    const start = cmap.readUInt16BE(startOff + i * 2)
    const end = cmap.readUInt16BE(endOff + i * 2)
    if (start === 0xffff) continue
    const delta = cmap.readInt16BE(deltaOff + i * 2)
    const rPos = rangeOff + i * 2
    const rVal = cmap.readUInt16BE(rPos)
    for (let cp = start; cp <= end; cp++) {
      const idx = rVal ? cmap.readUInt16BE(rPos + rVal + (cp - start) * 2) : cp
      const gid = idx ? (idx + delta) & 0xffff : 0
      if (gid) map.set(cp, gid)
    }
  }
  return map
}
