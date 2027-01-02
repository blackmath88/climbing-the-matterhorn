// selftest.mjs — the two required tests plus robustness tests.
// 1. Two pages whose MCIDs are identical (both start at 0) must not mix:
//    every structure element must resolve to the runs of its own page.
// 2. A file copied under a random name, alone in an empty folder, must give
//    exactly the same answer as the original.
// 3. An unreadable file must produce a clear error, never a silent pass.
// Run: node selftest.mjs

import { mkdirSync, rmSync, writeFileSync, cpSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { Doc, textOp, INK, MUTED, ACCENT, WASH, LINE } from './make-own.mjs'
import { buildModel } from './docmodel.mjs'
import { runChecks } from './checks.mjs'

const here = new URL('.', import.meta.url).pathname
const work = join(tmpdir(), 'checks-selftest-' + process.pid)
mkdirSync(work, { recursive: true })

const run = (args) => {
  const r = spawnSync('node', args, { encoding: 'utf8' })
  return r.stdout
}

let failures = 0
const ok = (name, cond, detail) => {
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + name + (detail && !cond ? ' — ' + detail : ''))
  if (!cond) failures++
}

// ---- 1. two pages with the same MCIDs must not mix ------------------------
{
  // both pages use MCIDs 0..3 with page-specific text
  const spec = {
    id: 'mcid-test', lang: 'de-CH', infoTitle: 'Gemeinde Zweifels | Test', pages: 2,
    fill(d, [p1, p2]) {
      const fill = (p, tag, tagText) => {
        d.text(p, 'a', tag + ' A', 48, 660)
        d.text(p, 'b', tag + ' B', 48, 630)
        d.text(p, 'c', tag + ' C', 48, 600)
        d.text(p, 'd', tag + ' D', 48, 570)
        p.roots = [d.tag(p, 'Document', [
          d.tag(p, 'e1', 'P', ['@a']),
          d.tag(p, 'e2', 'P', ['@b']),
          d.tag(p, 'e3', 'P', ['@c']),
          d.tag(p, 'e4', 'P', ['@d']),
        ])]
      }
      fill(p1, 'Eins', 'page1')
      fill(p2, 'Zwei', 'page2')
    },
  }
  const bytes = new Doc(spec).build(spec)
  const file = join(work, 'mcid-test.pdf')
  writeFileSync(file, bytes)
  const model = buildModel(bytes)
  const texts = model.elements.filter(e => e.text).map(e => e.text)
  ok('both pages parsed', model.pages.length === 2)
  const pageOne = texts.filter(t => t.startsWith('Eins')).length
  const pageTwo = texts.filter(t => t.startsWith('Zwei')).length
  ok('MCIDs from page 1 stay on page 1', pageOne === 4, JSON.stringify(texts))
  ok('MCIDs from page 2 stay on page 2', pageTwo === 4, JSON.stringify(texts))
  // every element's runs come from its own page
  const e1 = model.elements.find(e => e.text === 'Eins A')
  const e2 = model.elements.find(e => e.text === 'Zwei A')
  ok('page-1 element reports page 1', e1 && e1.pageNum === 1, 'pageNum=' + (e1 && e1.pageNum))
  ok('page-2 element reports page 2', e2 && e2.pageNum === 2, 'pageNum=' + (e2 && e2.pageNum))
  const mixed = model.elements.filter(e => e.text && /Eins/.test(e.text) && e.pageNum === 2).length
    + model.elements.filter(e => e.text && /Zwei/.test(e.text) && e.pageNum === 1).length
  ok('no element mixes runs from both pages', mixed === 0)
}

// ---- 2. random name, alone in an empty folder, same answer ----------------
{
  const source = '/home/user/workspace/repo/out/13-002-hearing-loop-jump-good.pdf'
  const answer1 = run([join(here, 'check.mjs'), source])
  const alone = join(work, 'alone-' + Math.random().toString(36).slice(2))
  mkdirSync(alone, { recursive: true })
  const name = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '.pdf'
  cpSync(source, join(alone, name))
  ok('folder holds only the renamed copy', readdirSync(alone).length === 1 && readdirSync(alone)[0] === name)
  const answer2 = run([join(here, 'check.mjs'), join(alone, name)])
  ok('random name alone in empty folder gives the same answer', answer1 === answer2)
  // and a bad twin too: findings must survive renaming
  const bad = '/home/user/workspace/repo/out/13-002-hearing-loop-jump-bad.pdf'
  const b1 = run([join(here, 'check.mjs'), bad])
  writeFileSync(join(alone, 'x' + name), readFileSync(bad))
  const b3 = run([join(here, 'check.mjs'), join(alone, 'x' + name)])
  ok('bad twin keeps its findings under a random name', JSON.parse(b3).findings.length > 0 && JSON.parse(b1).findings.map(f => f.condition).join() === JSON.parse(b3).findings.map(f => f.condition).join())
}

// ---- 3. unreadable files give a clear message ------------------------------
{
  const junk = join(work, 'junk.pdf')
  writeFileSync(junk, 'this is not a pdf at all, just bytes')
  const out = run([join(here, 'check.mjs'), junk])
  const parsed = JSON.parse(out)
  ok('unreadable file reports an error', !!parsed.error && parsed.findings.length === 0)
  const truncated = join(work, 'truncated.pdf')
  const good = readFileSync('/home/user/workspace/repo/out/09-001-columns-good.pdf')
  writeFileSync(truncated, good.subarray(0, Math.floor(good.length / 3)))
  const out2 = JSON.parse(run([join(here, 'check.mjs'), truncated]))
  ok('truncated file never silently passes', out2.findings.length === 0 && (out2.error || out2.abstained.length > 0))
}

rmSync(work, { recursive: true, force: true })
console.log(failures === 0 ? '\nall self-tests passed' : `\n${failures} self-test(s) FAILED`)
process.exit(failures ? 1 : 0)
