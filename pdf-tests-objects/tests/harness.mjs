// Test-side loader + assertions. makeT(path, entry) parses one generated file and builds
// annotation/structure indexes the family checks run against.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parsePDF, normalizePdf, canonicalObjects, isRef, refId} from './parser.mjs'

export function makeT(filePath, entry = {}) {
  const bytes = readFileSync(filePath)
  const parsed = parsePDF(bytes)
  const norm = normalizePdf(parsed, entry.cryptoP !== undefined ? {p: entry.cryptoP} : null)

  const getObj = v => {
    if (typeof v === 'number') return norm.objects[v].value
    return norm.deref(v)
  }
  const getStream = v => norm.objects[typeof v === 'number' ? v : refId(v)].stream

  const root = norm.deref(norm.trailer.Root)
  const pagesNode = norm.deref(root.Pages)
  const pageRefs = pagesNode.Kids
  const pages = pageRefs.map(r => norm.deref(r))

  // Walk the structure tree, collecting annotation parents.
  const annotParents = new Map() // annotObjNum -> {role, elemObj, path}
  const elementIndex = new Map() // elemObjNum -> {role, path, alt}
  const structRoot = root.StructTreeRoot ? norm.deref(root.StructTreeRoot) : null
  function walkElem(elemRef, path) {
    const n = refId(elemRef)
    const el = norm.objects[n].value
    const role = el.S
    elementIndex.set(n, {role, path, alt: el.Alt})
    const kids = Array.isArray(el.K) ? el.K : [el.K]
    kids.forEach((k, i) => {
      if (isRef(k)) walkElem(k, path + '/K[' + i + ']')
      else if (k && typeof k === 'object' && k.Type === '/OBJR') {
        annotParents.set(refId(k.Obj), {role, elemObj: n, path: path + '/K[' + i + ']'})
      }
    })
  }
  if (structRoot) {
    const ks = Array.isArray(structRoot.K) ? structRoot.K : [structRoot.K]
    ks.forEach((r, i) => walkElem(r, 'StructTreeRoot/K[' + i + ']'))
  }

  const annotationEntries = []
  pages.forEach((pg, idx) => {
    for (const ar of pg.Annots ?? []) {
      const num = refId(ar)
      const dict = norm.objects[num].value
      annotationEntries.push({
        object: num, dict, subtype: dict.Subtype, pageIdx: idx,
        parent: annotParents.get(num) ?? null,
      })
    }
  })

  const T = {
    bytes, norm, parsed, root, pages, pageRefs,
    annotationEntries, annotParents, elementIndex,
    assert: (cond, msg) => assert.ok(cond, msg),
    assertEqual: (actual, expected, msg) => assert.equal(actual, expected,
      (msg ?? 'value mismatch') + ' (expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual) + ')'),
    assertDeepEqual: (a, b, msg) => assert.deepEqual(a, b, msg),
    getObj, deref: v => norm.deref(v), getStream,
    isRef, refId,
    parentRoleOfAnnot: (T2, objNum) => annotParents.get(objNum)?.role?.slice(1) ?? null,
    elemAlt: (T2, objNum) => {
      const p = annotParents.get(objNum)
      if (!p) return undefined
      return norm.objects[p.elemObj].value.Alt
    },
    contentText: pageIdx => getStream(pages[pageIdx].Contents).toString('latin1'),
    canon: canonicalObjects(norm),
  }
  return T
}
