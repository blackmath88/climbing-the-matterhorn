#!/usr/bin/env node
/**
 * prepare.mjs
 *
 * Runs twins/generate.mjs into an isolated directory, copies every generated PDF
 * to a seeded random name, renders each page at 120 dpi (deduplicating identical
 * images by SHA-256), and extracts a clean tag-tree text representation per file
 * (stripping IDs, metadata, and author fields).
 *
 * Writes the secret mapping to .blind-map.json (DO NOT OPEN before Step 4).
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const SEED = process.env.BLIND_SEED || 'pdf-eyes-matterhorn-2027'
const REPO_DIR = resolve('/home/user/workspace/repo')
const RAW_DIR = resolve('/home/user/workspace/raw-twins')
const OUT_DIR = resolve('/home/user/workspace/pdf-eyes')
const BLIND_DIR = join(OUT_DIR, 'blind')
const PDF_DIR = join(BLIND_DIR, 'pdfs')
const PIC_DIR = join(BLIND_DIR, 'pics')
const TAG_DIR = join(BLIND_DIR, 'tags')
const TMP_DIR = join(OUT_DIR, '.tmp-render')

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex')
}

function seededPrng(seedStr) {
  const hash = createHash('sha256').update(seedStr).digest()
  let state = hash.readUInt32BE(0) || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rand) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// --- Minimal PDF parser tailored for standard uncompressed PDF structure trees ---

function parseObjects(buf) {
  const text = buf.toString('latin1')
  const objs = new Map()
  const re = /(\d+)\s+0\s+obj\r?\n([\s\S]*?)\r?\nendobj/g
  let m
  while ((m = re.exec(text)) !== null) {
    const num = Number(m[1])
    const body = m[2]
    const streamIdx = body.indexOf('\nstream\n')
    if (streamIdx !== -1) {
      const dictPart = body.slice(0, streamIdx)
      const endStreamIdx = body.lastIndexOf('\nendstream')
      const streamData = body.slice(streamIdx + 8, endStreamIdx === -1 ? body.length : endStreamIdx)
      objs.set(num, { dict: dictPart, stream: streamData, raw: body })
    } else {
      objs.set(num, { dict: body, stream: null, raw: body })
    }
  }
  const rootMatch = text.match(/\/Root\s+(\d+)\s+0\s+R/)
  const rootNum = rootMatch ? Number(rootMatch[1]) : null
  return { objs, rootNum }
}

function decodeHexString(hex) {
  const clean = hex.replace(/\s+/g, '')
  if (clean.toUpperCase().startsWith('FEFF')) {
    let out = ''
    for (let i = 4; i + 3 < clean.length; i += 4) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16))
    }
    return out
  }
  let out = ''
  for (let i = 0; i + 1 < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16))
  }
  return out
}

function decodePdfStringToken(str) {
  if (!str) return null
  const s = str.trim()
  if (s.startsWith('<') && s.endsWith('>')) {
    return decodeHexString(s.slice(1, -1))
  }
  if (s.startsWith('(') && s.endsWith(')')) {
    return s.slice(1, -1).replace(/\\([()\\])/g, '$1')
  }
  return s
}

function extractBalanced(str, startIdx, openChar, closeChar) {
  let depth = 0
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === openChar) depth++
    else if (str[i] === closeChar) {
      depth--
      if (depth === 0) return str.slice(startIdx, i + 1)
    }
  }
  return null
}

function extractBalancedDict(str, startIdx) {
  let depth = 0
  for (let i = startIdx; i < str.length - 1; i++) {
    if (str[i] === '<' && str[i + 1] === '<') {
      depth++
      i++
    } else if (str[i] === '>' && str[i + 1] === '>') {
      depth--
      i++
      if (depth === 0) return str.slice(startIdx, i + 1)
    }
  }
  return null
}

function findTopLevelKey(dictStr, key) {
  // Strip outer << >>
  const inner = dictStr.trim().replace(/^<</, '').replace(/>>$/, '')
  let depthDict = 0
  let depthArr = 0
  let inHex = false
  let inParen = false
  const target = '/' + key
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i]
    const n = inner[i + 1]
    if (inParen) {
      if (c === '\\') { i++; continue }
      if (c === ')') inParen = false
      continue
    }
    if (inHex) {
      if (c === '>') inHex = false
      continue
    }
    if (c === '<' && n === '<') { depthDict++; i++; continue }
    if (c === '>' && n === '>') { depthDict--; i++; continue }
    if (c === '<') { inHex = true; continue }
    if (c === '(') { inParen = true; continue }
    if (c === '[') { depthArr++; continue }
    if (c === ']') { depthArr--; continue }

    if (depthDict === 0 && depthArr === 0 && inner.startsWith(target, i)) {
      const after = inner[i + target.length]
      if (!after || /[\s/<\[(\]]/.test(after)) {
        // Parse value starting after whitespace
        let v = i + target.length
        while (v < inner.length && /\s/.test(inner[v])) v++
        if (inner[v] === '<' && inner[v + 1] === '<') {
          return extractBalancedDict(inner, v)
        }
        if (inner[v] === '<') {
          const end = inner.indexOf('>', v)
          return inner.slice(v, end + 1)
        }
        if (inner[v] === '(') {
          let end = v + 1
          while (end < inner.length && inner[end] !== ')') {
            if (inner[end] === '\\') end++
            end++
          }
          return inner.slice(v, end + 1)
        }
        if (inner[v] === '[') {
          return extractBalanced(inner, v, '[', ']')
        }
        // Check indirect ref: N 0 R
        const refMatch = inner.slice(v).match(/^(\d+)\s+0\s+R\b/)
        if (refMatch) return refMatch[0]
        // Name or scalar
        const tokMatch = inner.slice(v).match(/^\/[^\s/<>\[\]()]+|^[^\s/<>\[\]()]+/)
        return tokMatch ? tokMatch[0] : null
      }
    }
  }
  return null
}

function parseRef(val) {
  if (!val) return null
  const m = val.trim().match(/^(\d+)\s+0\s+R$/)
  return m ? Number(m[1]) : null
}

function parseToUnicodeCmap(stream) {
  const map = new Map()
  const bfcharRe = /beginbfchar\s*([\s\S]*?)endbfchar/g
  let m
  while ((m = bfcharRe.exec(stream)) !== null) {
    const lineRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let lm
    while ((lm = lineRe.exec(m[1])) !== null) {
      const code = lm[1].toUpperCase()
      const uni = lm[2].toUpperCase()
      let ch = ''
      for (let i = 0; i + 3 < uni.length; i += 4) {
        ch += String.fromCharCode(parseInt(uni.slice(i, i + 4), 16))
      }
      map.set(code, ch)
    }
  }
  return map
}

function parseFontsFromPage(objs, pageDict) {
  const fontMaps = new Map()
  const resVal = findTopLevelKey(pageDict, 'Resources')
  if (!resVal) return fontMaps
  const resDict = parseRef(resVal) ? objs.get(parseRef(resVal))?.dict : resVal
  if (!resDict) return fontMaps
  const fontVal = findTopLevelKey(resDict, 'Font')
  if (!fontVal) return fontMaps
  const fontDict = parseRef(fontVal) ? objs.get(parseRef(fontVal))?.dict : fontVal
  if (!fontDict) return fontMaps

  const fontRe = /\/([A-Za-z0-9_+-]+)\s+(\d+)\s+0\s+R/g
  let m
  while ((m = fontRe.exec(fontDict)) !== null) {
    const fontName = m[1]
    const fontObj = objs.get(Number(m[2]))
    if (!fontObj) continue
    const toUniRef = parseRef(findTopLevelKey(fontObj.dict, 'ToUnicode'))
    if (toUniRef && objs.get(toUniRef)?.stream) {
      fontMaps.set(fontName, parseToUnicodeCmap(objs.get(toUniRef).stream))
    }
  }
  return fontMaps
}

function decodeContentStream(stream, fontMaps) {
  const mcidBlocks = new Map()
  const artifacts = []

  // Split into marked-content blocks: /(Span|Artifact) << ... >> BDC ... EMC
  const blockRe = /\/(Span|Artifact)\s+(<<[\s\S]*?>>)\s+BDC([\s\S]*?)EMC/g
  let m
  while ((m = blockRe.exec(stream)) !== null) {
    const kind = m[1]
    const props = m[2]
    const body = m[3]

    // Extract text lines via /FontName size Tf ... <HEX> Tj
    const lines = []
    let currentFont = null
    const opRe = /\/([A-Za-z0-9_+-]+)\s+[\d.]+\s+Tf|<([0-9A-Fa-f]+)>\s+Tj/g
    let om
    while ((om = opRe.exec(body)) !== null) {
      if (om[1]) {
        currentFont = om[1]
      } else if (om[2]) {
        const hex = om[2].toUpperCase()
        const cmap = fontMaps.get(currentFont)
        let str = ''
        for (let i = 0; i + 3 < hex.length; i += 4) {
          const gid = hex.slice(i, i + 4)
          str += cmap?.get(gid) ?? '?'
        }
        lines.push(str)
      }
    }

    const content = lines.length ? lines : null
    if (kind === 'Span') {
      const mcidVal = findTopLevelKey(props, 'MCID')
      if (mcidVal !== null) {
        mcidBlocks.set(Number(mcidVal), content)
      }
    } else {
      const artType = findTopLevelKey(props, 'Type')?.replace(/^\//, '') || 'Unknown'
      const artSubtype = findTopLevelKey(props, 'Subtype')?.replace(/^\//, '') || null
      artifacts.push({ type: artType, subtype: artSubtype, content })
    }
  }
  return { mcidBlocks, artifacts }
}

function parseKArray(kVal) {
  if (!kVal) return []
  const s = kVal.trim()
  if (!s.startsWith('[')) {
    return [s]
  }
  const inner = s.slice(1, -1).trim()
  const items = []
  let i = 0
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner[i])) i++
    if (i >= inner.length) break
    if (inner[i] === '<' && inner[i + 1] === '<') {
      const d = extractBalancedDict(inner, i)
      items.push(d)
      i += d.length
    } else {
      const refM = inner.slice(i).match(/^(\d+)\s+0\s+R\b/)
      if (refM) {
        items.push(refM[0])
        i += refM[0].length
      } else {
        const numM = inner.slice(i).match(/^\d+/)
        if (numM) {
          items.push(numM[0])
          i += numM[0].length
        } else {
          i++
        }
      }
    }
  }
  return items
}

function parseRoleMap(roleMapVal) {
  const map = new Map()
  if (!roleMapVal) return map
  const inner = roleMapVal.trim().replace(/^<</, '').replace(/>>$/, '')
  const re = /\/([^\s/<>\[\]()]+)\s+\/([^\s/<>\[\]()]+)/g
  let m
  while ((m = re.exec(inner)) !== null) {
    map.set(m[1], m[2])
  }
  return map
}

function formatAttributes(aVal) {
  if (!aVal) return []
  const attrs = []
  const owner = findTopLevelKey(aVal, 'O')?.replace(/^\//, '')
  if (owner === 'Table') {
    const scope = findTopLevelKey(aVal, 'Scope')?.replace(/^\//, '')
    if (scope) attrs.push(`Scope=${scope}`)
    const rowSpan = findTopLevelKey(aVal, 'RowSpan')
    if (rowSpan) attrs.push(`RowSpan=${rowSpan}`)
    const colSpan = findTopLevelKey(aVal, 'ColSpan')
    if (colSpan) attrs.push(`ColSpan=${colSpan}`)
  } else if (owner === 'List') {
    const ln = findTopLevelKey(aVal, 'ListNumbering')?.replace(/^\//, '')
    if (ln) attrs.push(`ListNumbering=${ln}`)
  } else if (owner === 'PrintField') {
    const role = findTopLevelKey(aVal, 'Role')?.replace(/^\//, '')
    const desc = decodePdfStringToken(findTopLevelKey(aVal, 'Desc'))
    const checked = findTopLevelKey(aVal, 'checked')?.replace(/^\//, '')
    if (role) attrs.push(`PrintField.Role=${role}`)
    if (desc !== null) attrs.push(`PrintField.Desc=${JSON.stringify(desc)}`)
    if (checked) attrs.push(`PrintField.checked=${checked}`)
  } else if (owner) {
    attrs.push(`O=${owner}`)
  }
  return attrs
}

function extractTagsText(pdfBuf) {
  const { objs, rootNum } = parseObjects(pdfBuf)
  const catalog = objs.get(rootNum)
  if (!catalog) throw new Error('Missing PDF Catalog')

  const docLang = decodePdfStringToken(findTopLevelKey(catalog.dict, 'Lang'))
  const pagesRef = parseRef(findTopLevelKey(catalog.dict, 'Pages'))
  const pagesObj = objs.get(pagesRef)
  const kidsArr = parseKArray(findTopLevelKey(pagesObj.dict, 'Kids'))
  const pageRef = parseRef(kidsArr[0])
  const pageObj = objs.get(pageRef)
  const fontMaps = parseFontsFromPage(objs, pageObj.dict)
  const contentsRef = parseRef(findTopLevelKey(pageObj.dict, 'Contents'))
  const contentsStream = objs.get(contentsRef)?.stream || ''
  const { mcidBlocks, artifacts } = decodeContentStream(contentsStream, fontMaps)

  const structRootRef = parseRef(findTopLevelKey(catalog.dict, 'StructTreeRoot'))
  const structRootObj = objs.get(structRootRef)
  const roleMap = parseRoleMap(findTopLevelKey(structRootObj.dict, 'RoleMap'))

  const lines = []
  lines.push(`Document-Lang: ${docLang ?? '(none)'}`)
  if (roleMap.size > 0) {
    const pairs = [...roleMap.entries()].map(([k, v]) => `${k} -> ${v}`).join(', ')
    lines.push(`RoleMap: ${pairs}`)
  }
  lines.push('')
  lines.push('Tag-Tree:')

  function walkStruct(objNum, depth) {
    const obj = objs.get(objNum)
    if (!obj) return
    const d = obj.dict
    const rawRole = findTopLevelKey(d, 'S')?.replace(/^\//, '') || 'Unknown'
    const mappedRole = roleMap.get(rawRole)
    const roleLabel = mappedRole ? `${rawRole} (-> ${mappedRole})` : rawRole

    const props = []
    const lang = decodePdfStringToken(findTopLevelKey(d, 'Lang'))
    if (lang !== null) props.push(`Lang=${JSON.stringify(lang)}`)
    const alt = decodePdfStringToken(findTopLevelKey(d, 'Alt'))
    if (alt !== null) props.push(`Alt=${JSON.stringify(alt)}`)
    const actual = decodePdfStringToken(findTopLevelKey(d, 'ActualText'))
    if (actual !== null) props.push(`ActualText=${JSON.stringify(actual)}`)
    const aVal = findTopLevelKey(d, 'A')
    if (aVal) props.push(...formatAttributes(aVal))
    // Intentionally strip /ID, object numbers, MCIDs, metadata, and author fields.

    const indent = '  '.repeat(depth)
    const header = props.length ? `${indent}<${roleLabel} ${props.join(' ')}>` : `${indent}<${roleLabel}>`
    lines.push(header)

    const kVal = findTopLevelKey(d, 'K')
    const kids = parseKArray(kVal)
    for (const kid of kids) {
      const refNum = parseRef(kid)
      if (refNum !== null) {
        walkStruct(refNum, depth + 1)
      } else if (/^\d+$/.test(kid)) {
        const mcid = Number(kid)
        const block = mcidBlocks.get(mcid)
        if (block === undefined) {
          lines.push(`${'  '.repeat(depth + 1)}[missing content]`)
        } else if (block === null) {
          lines.push(`${'  '.repeat(depth + 1)}[graphic]`)
        } else {
          lines.push(`${'  '.repeat(depth + 1)}${JSON.stringify(block.join(' '))}`)
        }
      } else if (kid.startsWith('<<')) {
        const objrType = findTopLevelKey(kid, 'Type')?.replace(/^\//, '')
        if (objrType === 'OBJR') {
          const annotRef = parseRef(findTopLevelKey(kid, 'Obj'))
          const annotObj = objs.get(annotRef)
          if (annotObj) {
            const sub = findTopLevelKey(annotObj.dict, 'Subtype')?.replace(/^\//, '') || 'Annot'
            const contents = decodePdfStringToken(findTopLevelKey(annotObj.dict, 'Contents'))
            const dest = findTopLevelKey(annotObj.dict, 'Dest')
            const annotProps = [`Subtype=${sub}`]
            if (contents !== null) annotProps.push(`Contents=${JSON.stringify(contents)}`)
            if (dest) {
              const yMatch = dest.match(/\/XYZ\s+\S+\s+([\d.]+)/)
              if (yMatch) annotProps.push(`DestY=${yMatch[1]}`)
            }
            lines.push(`${'  '.repeat(depth + 1)}[OBJR ${annotProps.join(' ')}]`)
          }
        }
      }
    }
  }

  const rootKids = parseKArray(findTopLevelKey(structRootObj.dict, 'K'))
  for (const rk of rootKids) {
    const r = parseRef(rk)
    if (r !== null) walkStruct(r, 0)
  }

  lines.push('')
  lines.push('Artifacts:')
  if (artifacts.length === 0) {
    lines.push('  (none)')
  } else {
    for (const art of artifacts) {
      const label = art.subtype ? `${art.type}/${art.subtype}` : art.type
      const body = art.content === null ? '[graphic]' : JSON.stringify(art.content.join(' '))
      lines.push(`  [${label}] ${body}`)
    }
  }

  return lines.join('\n') + '\n'
}

// --- Main pipeline ---

function main() {
  rmSync(RAW_DIR, { recursive: true, force: true })
  rmSync(BLIND_DIR, { recursive: true, force: true })
  rmSync(TMP_DIR, { recursive: true, force: true })
  mkdirSync(RAW_DIR, { recursive: true })
  mkdirSync(PDF_DIR, { recursive: true })
  mkdirSync(PIC_DIR, { recursive: true })
  mkdirSync(TAG_DIR, { recursive: true })
  mkdirSync(TMP_DIR, { recursive: true })

  // Run generator silently (do not leak filenames)
  execFileSync('node', [join(REPO_DIR, 'twins', 'generate.mjs'), RAW_DIR], {
    stdio: 'ignore',
  })

  const rawPdfs = readdirSync(RAW_DIR)
    .filter(f => f.endsWith('.pdf'))
    .sort()

  const rand = seededPrng(SEED)
  const shuffledPdfs = shuffle(rawPdfs, rand)

  // First pass: render each PDF to 120 dpi PNG and collect unique image hashes
  const hashToPng = new Map()
  const fileRecords = []

  for (let i = 0; i < shuffledPdfs.length; i++) {
    const origFile = shuffledPdfs[i]
    const blindId = 'f-' + String(i + 1).padStart(3, '0')
    const srcPath = join(RAW_DIR, origFile)
    const dstPdfPath = join(PDF_DIR, blindId + '.pdf')
    copyFileSync(srcPath, dstPdfPath)

    // Render at 120 dpi
    const outPrefix = join(TMP_DIR, blindId)
    execFileSync('pdftoppm', ['-png', '-r', '120', '-singlefile', dstPdfPath, outPrefix], {
      stdio: 'ignore',
    })
    const pngPath = outPrefix + '.png'
    const pngBuf = readFileSync(pngPath)
    const imgHash = sha256(pngBuf)
    if (!hashToPng.has(imgHash)) {
      hashToPng.set(imgHash, pngBuf)
    }

    // Extract clean tag tree
    const pdfBuf = readFileSync(srcPath)
    const tagsText = extractTagsText(pdfBuf)
    writeFileSync(join(TAG_DIR, blindId + '.txt'), tagsText, 'utf8')

    fileRecords.push({
      blindId,
      origFile,
      origId: origFile.replace(/\.pdf$/, ''),
      imgHash,
      pdfSha256: sha256(pdfBuf),
    })
  }

  // Shuffle unique picture hashes so picture IDs don't leak file order either
  const uniqueHashes = shuffle([...hashToPng.keys()].sort(), rand)
  const hashToPicId = new Map()
  for (let i = 0; i < uniqueHashes.length; i++) {
    const picId = 'pic-' + String(i + 1).padStart(3, '0')
    hashToPicId.set(uniqueHashes[i], picId)
    writeFileSync(join(PIC_DIR, picId + '.png'), hashToPng.get(uniqueHashes[i]))
  }

  // Write SAFE manifest (blindId -> picId only)
  const manifest = {
    seed: SEED,
    totalFiles: fileRecords.length,
    uniquePictures: uniqueHashes.length,
    files: fileRecords.map(r => ({
      fileId: r.blindId,
      picId: hashToPicId.get(r.imgHash),
    })),
  }
  writeFileSync(join(BLIND_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')

  // Write SECRET mapping (DO NOT OPEN before Step 4)
  const secretMap = {
    seed: SEED,
    totalFiles: fileRecords.length,
    uniquePictures: uniqueHashes.length,
    files: fileRecords.map(r => ({
      fileId: r.blindId,
      picId: hashToPicId.get(r.imgHash),
      origId: r.origId,
      origFile: r.origFile,
      pdfSha256: r.pdfSha256,
    })),
  }
  writeFileSync(join(OUT_DIR, '.blind-map.json'), JSON.stringify(secretMap, null, 2) + '\n', 'utf8')

  rmSync(TMP_DIR, { recursive: true, force: true })

  console.log(
    `Prepared ${fileRecords.length} blinded files and ${uniqueHashes.length} unique 120 dpi pictures (seed: ${SEED}).`
  )
}

main()
