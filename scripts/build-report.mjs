import { mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { catalogue, merged, observation, tasks, repo, read } from './mission.mjs'

const github='https://github.com/'+repo
const checks=merged()
const byKind=k=>catalogue.filter(x=>x.assessment===k).length
const n=catalogue.length
if(n!==137 || new Set(catalogue.map(x=>x.id)).size!==n || byKind('none')!==2 || byKind('machine')!==87 || byKind('human')!==48) throw Error('Review catalogue changes')
const observations=[]
if(existsSync('observations')) for(const f of readdirSync('observations').filter(x=>x.endsWith('.json')).sort()) {
  if(!/^[a-z0-9-]+\.json$/.test(f)) throw Error('Unexpected file')
  const r=read('observations/'+f),t=observation(r)
  if(f!==t.id+'.json') throw Error('Mismatched mission')
  observations.push({challenge:t.id,outcome:r.outcome,sha256:t.sha256})
}
const status={catalogue:n,machine:byKind('machine'),human:byKind('human'),exempt:byKind('none'),
  milestone:132,automated:checks.filter(r=>r.path==='automated').length,
  reviewer:checks.filter(r=>r.path==='reviewer').length,checks,observations}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const peaks=[[0,28],[21,55],[28,48],[40,91],[49,110],[55,151],[63,180],[70,238],[76,252],[80,224],[87,127],[94,102],[98,74],[110,60],[122,35],[136,20]]
const mountain=catalogue.map((c,i)=>{
  const j=Math.max(1,peaks.findIndex(p=>p[0]>=i))
  const [x,y]=peaks[j-1], [u,v]=peaks[j]
  const h=Math.round(y+(v-y)*(i-x)/(u-x)+3*Math.sin(1.6*i))
  const color=checks.some(t=>t.condition===c.id)?'#ffb06d':c.assessment==='none'?'#8f9a9a':c.assessment==='machine'?'#68d2c1':'#eef3ea'
  return '<path stroke="'+color+'" d="M'+(i*4+2)+' 260v-'+h+'"/>'
}).join('')
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none'">
<title>Climbing the Matterhorn · PDF accessibility research</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f7f2;color:#162e32;font:18px/1.5 system-ui,sans-serif}main,nav,footer{max-width:1180px;margin:auto;padding:0 5%}header{background:#112f33;color:#f5f6ef}nav,footer,.line{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;padding-block:22px}nav,small,footer{font:600 14px/1.5 monospace;letter-spacing:.03em}a{color:#006459;text-underline-offset:4px}header a{color:#95e1d4}a:focus-visible,summary:focus-visible{outline:3px solid #da6939;outline-offset:3px}h1,h2,h3,p{margin:0 0 .6em}h1,h2{line-height:1.04;letter-spacing:-.055em}h1{font-size:clamp(44px,6vw,84px)}h2{font-size:clamp(32px,4vw,52px)}h3{line-height:1.25}section,.hero{padding-block:clamp(38px,6vw,80px)}.hero,.grid{display:grid;grid-template-columns:1fr 1fr;gap:5%;align-items:center}.hero{max-width:1180px;padding-inline:5%;margin:auto}.hero p{max-width:36ch;color:#d0dedb}svg{width:100%;display:block}small{display:block;margin:0 0 16px;color:#a23e17}header small{color:#ffb06d}figcaption{font-size:14px;color:#d0dedb}section,footer,.line{border-top:1px solid #bdc9c4}.grid{align-items:start;gap:32px}.big{font-size:clamp(44px,6vw,74px);letter-spacing:-.05em;font-weight:700}summary{cursor:pointer;font-weight:600;padding:14px 0}p{max-width:66ch}.muted{font-size:16px;color:#445a57}details{border-top:1px solid #bdc9c4}code{overflow-wrap:anywhere}figure{margin:0}article{min-width:0}a{overflow-wrap:anywhere}@media(max-width:740px){.hero,.grid{grid-template-columns:1fr;gap:24px}.hero svg{max-height:205px}nav{font-size:12px}}
</style>
<header><nav><a href="#missions">Take a mission ↓</a><a href="${github}">GitHub ↗</a></nav>
<div class="hero"><div><small>PDF/UA-1 &nbsp; / &nbsp; OPEN RESEARCH</small><h1>Climbing the Matterhorn</h1><p>Can software tell when a PDF is accessible? We test the tools against known examples and record where people still need to decide.</p></div>
<figure><svg viewBox="0 0 548 270" aria-hidden="true" stroke-width="2.6">${mountain}</svg><figcaption>One line per catalogue entry. Orange marks a merged check, teal a machine condition, white human judgement and grey no separate test.</figcaption></figure></div></header>
<main><section class="grid"><div><small>01 / PUBLIC EVIDENCE</small><h2>${checks.length} checks on record</h2><p>${status.automated} automated · ${status.reviewer} reviewer-completed</p><p class="muted">Our milestone is 132 demonstrated paths. We document all 137 entries. Two have no separate test, so at most 135 can earn credit.</p></div>
<div><h3>What has been demonstrated?</h3>${checks.map(r=>`<div class="line"><a href="${github}/blob/main/reports/${r.condition}.json">${r.condition} ↗</a><span>${r.path} · ${r.controls} controls</span></div>`).join('')}
<p class="muted">These counts cover tested cases. A document’s usability requires separate evidence.</p><a href="status.json">Machine-readable report</a></div></section>
<section><small>02 / THE RESEARCH</small><h2>When the tools disagree</h2><p>In a comparison of 395 Basel PDFs, Horn and veraPDF disagreed 583 times. Those differences fell into 88 patterns. Each pattern raises a question we can test against an independent example.</p>
<details><summary>87 machine conditions · 48 human judgement calls · 2 exemptions</summary><p>The detailed tables of the Matterhorn Protocol 1.1 contain 137 distinct IDs. Software can follow a PDF role mapping, but deciding whether a custom tag was intended as a heading can require a person. Even an automated check for that tag only covers a particular case.</p><a href="${github}/blob/main/docs/STATUS.md">Research notes and counting method (DE)</a></details>
<details><summary>Where could AI help?</summary><p>A program can detect an alternative description. Can a model spot the comparison missing from a chart description? We want to measure missed defects, false alarms and cases where the model declines to decide against independently labelled examples.</p></details></section>
<section id="missions"><small>03 / OPEN MISSIONS</small><h2>Reproduce a finding</h2><p>Start with a pinned public document. Run the inspection locally and submit the JSON output. An observation records one document. A condition earns credit only through reviewed pass and fail controls.</p>
<div class="grid">${tasks.map(t=>`<article><h3>${esc(t.title)}</h3><p>${esc(t.check)}</p><p><code>${esc(t.id)}</code> · ${esc(observations.find(x=>x.challenge===t.id)?.outcome??'No merged observation')}</p><a href="${esc(new URL(t.url).protocol==='https:'?t.url:'#')}">Source PDF</a> · <a href="${github}/issues/new?template=observation.yml&title=%5BObservation%5D%20${encodeURIComponent(t.id)}">Submit observation</a></article>`).join('')}</div>
<p style="margin-top:32px"><a href="${github}#work-a-challenge">Inspection instructions</a> · <a href="${github}/blob/main/docs/MISSIONS.md">Agent missions and review</a></p></section></main>
<footer>Climbing the Matterhorn <a href="${github}/tree/main/reports">Evidence on GitHub ↗</a></footer></html>`
mkdirSync('public-report',{recursive:true})
if(readdirSync('public-report').some(f=>!['index.html','status.json'].includes(f))) throw Error('Unexpected public file')
writeFileSync('public-report/index.html',html)
writeFileSync('public-report/status.json',JSON.stringify(status,null,2)+'\n')
