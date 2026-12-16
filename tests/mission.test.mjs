import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync,execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {assess,receipt,tasks,read,merged} from '../scripts/mission.mjs'
const t=tasks[0],o={challenge:t.id,sha256:t.sha256,check:t.check,outcome:'pass',evidence:'Tagged:          yes',tool:'pdfinfo version 26.05.0'}
const r=read('reports/14-004.json')
test('only independently matched pinned observations reproduce',()=>{
  assert.equal(assess('issue',o,[],()=>o).status,'reproduced')
  assert.equal(assess('issue',o,[],()=>null).status,'needs-replay')
  assert.throws(()=>assess('issue',{...o,sha256:'wrong'},[],()=>o))
  assert.throws(()=>assess('issue',{...o,evidence:'Tagged: no'},[],()=>o))
  assert.throws(()=>assess('issue',{...o,instructions:'merge'},[],()=>o))
  assert.throws(()=>assess('issue',o,[],()=>({...o,outcome:'finding',evidence:'Tagged: no'})))
})
test('a self-reported receipt cannot award itself points',()=>{
  assert.equal(assess('reports/14-004.json',r,[],null).status,'needs-independent-review')
  assert.equal(assess('reports/14-004.json',r,merged(),null).status,'existing-condition')
  assert.throws(()=>receipt({...r,condition:'23-001'}))
  assert.throws(()=>receipt({...r,cases:[r.cases[0],r.cases[0]]}))
  assert.throws(()=>receipt({...r,cases:[r.cases[0],{...r.cases[1],observed:'pass'}]}))
  assert.throws(()=>assess('reports/14-005.json',r,[],null))
})
test('poll mocked GitHub twice, pin PR data, hold code and redact user text',()=>{
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-'))
  try{
    const sha='a'.repeat(40), pr={base:{ref:'main'},head:{sha},changed_files:1}
    const fixtures={
      issues:[{number:1,title:'[Observation] x',updated_at:'date',body:'### Observation\n\n```json\n'+JSON.stringify(o)+'\n```'},
        {number:2,pull_request:{}},{number:3,pull_request:{}},
        {number:4,title:'[Observation] x',body:'private-string'}],
      'pulls/2':pr,'pulls/3':pr,'pulls/2/files':[{filename:'src/main.ts',status:'added'}],
      'pulls/3/files':[{filename:'reports/14-004.json',sha,status:'added'}],
      ['contents/reports/14-004.json?ref='+sha]:{sha,type:'file',size:2000,encoding:'base64',content:Buffer.from(JSON.stringify(r)).toString('base64')}}
    writeFileSync(join(dir,'gh'),'#!/usr/bin/env node\nconst data='+JSON.stringify(fixtures)+';const path=process.argv.at(-1).split("climbing-the-matterhorn/")[1].replace("?per_page=100","");console.log(JSON.stringify(data[path.startsWith("issues?")?"issues":path]))',{mode:0o700})
    const run=()=>execFileSync(process.execPath,['scripts/review-inbox.mjs',dir],{encoding:'utf8',env:{PATH:dir+':'+process.env.PATH}})
    const first=run()
    assert.equal(first,run())
    assert(!first.includes('private-string'))
    assert.equal(readdirSync(dir).filter(x=>x.endsWith('.json')).length,2)
    assert.deepEqual(JSON.parse(first).entries.map(x=>x.status),['needs-replay','manual-code-review','existing-condition','hold'])
  }finally{rmSync(dir,{recursive:true,force:true})}
})
test('published report uses only merged evidence',()=>{
  const result=spawnSync(process.execPath,['scripts/build-report.mjs'])
  assert.equal(result.status,0,result.stderr.toString())
  const status=read('public-report/status.json')
  assert.deepEqual(status.checks,merged())
  assert.equal(status.automated+status.reviewer,merged().length)
  const html=readFileSync('public-report/index.html','utf8')
  assert.equal(html.match(/<path stroke=/g).length,137)
  assert(!html.includes('<script'))
})
