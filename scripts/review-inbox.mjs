import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, existsSync, writeFileSync, mkdirSync, realpathSync, renameSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assess, repo, digest, merged } from './mission.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const privateDir=process.argv[2]
if (!privateDir) throw Error('Pass an external review directory')
process.umask(0o077)
mkdirSync(privateDir,{recursive:true,mode:0o700})
const dir=realpathSync(privateDir)
if ((dir+'/').startsWith(realpathSync(root)+'/')) throw Error('Keep the review folder outside this checkout')
const known=merged()
function api(path) {
  return JSON.parse(execFileSync('gh',['api','--hostname','github.com','repos/'+repo+'/'+path],{
    encoding:'utf8',timeout:30000,maxBuffer:12*1024*1024}))
}
const local=new Map()
function replay(task) {
  if(local.has(task.id)) return local.get(task.id)
  const pdf=join(dir,task.id+'.pdf')
  if(!existsSync(pdf)) return null
  const data=readFileSync(pdf)
  if(digest(data)!==task.sha256) throw Error('local-hash-mismatch')
  const out=execFileSync('pdfinfo',[resolve(pdf)],{timeout:15000,encoding:'utf8',
    env:{PATH:process.env.PATH,LC_ALL:'C'},maxBuffer:1024*1024})
  const version=spawnSync('pdfinfo',['-v'],{timeout:5000,env:{PATH:process.env.PATH,LC_ALL:'C'},
    stdio:['ignore','pipe','pipe'],encoding:'utf8'})
  if(version.status!==0) throw Error("version-unavailable")
  const value=out.match(/^Tagged:\s*(yes|no)$/m)
  if(!value) return null
  const result={challenge:task.id,check:task.check,sha256:task.sha256,evidence:value[0],
    outcome:value[1]==='yes'?'pass':'finding',tool:version.stderr.split("\n")[0].trim()}
  local.set(task.id,result)
  return result
}
const entries=[]
function add(number,revision,file,body) {
  const id={number,revision,contentHash:digest(body)}
  try {
    if(Buffer.byteLength(body)>65536) throw Error('too-large')
    entries.push({...id,...assess(file,JSON.parse(body),known,replay)})
  } catch(e) {
    const reason=/^[a-z-]{3,45}$/.test(e.message)?e.message:'invalid-json-or-local-tool-error'
    entries.push({...id,status:'hold',reason})
  }
}
for(let page=1;page<=50;page++) {
  const items=api('issues?state=open&per_page=100&sort=created&direction=asc&page='+page)
  for(const item of items) {
    const n=item.number
    if(!Number.isSafeInteger(n)) throw Error('Invalid issue number')
    if(!item.pull_request) {
      if(!item.title.startsWith('[Observation]')) continue
      const body=(item.body??'').trim().replace(/^### Observation\s*/,'').replace(/^\x60{3}(json)?\s*/,'').replace(/\s*\x60{3}$/,'')
      add(n,item.updated_at,'issue',body)
      continue
    }
    const pr=api('pulls/'+n)
    if(pr.base.ref!=='main') continue
    const head=pr.head.sha
    if(!/^[a-f0-9]{40}$/.test(head)) throw Error('Invalid revision')
    const files=api('pulls/'+n+'/files?per_page=100')
    if(files.length!==pr.changed_files || files.length!==1 || files[0].status!=='added' ||
       !/^(reports\/\d{2}-\d{3}|observations\/[a-z0-9-]+)\.json$/.test(files[0].filename)) {
      entries.push({number:n,revision:head,status:'manual-code-review'})
      continue
    }
    const file=files[0]
    const obj=api('contents/'+file.filename+'?ref='+head)
    if(obj.sha!==file.sha || obj.type!=='file' || obj.size>65536 || obj.encoding!=='base64') {
      entries.push({number:n,revision:head,status:'hold',reason:'bad-blob-or-stale-head'})
      continue
    }
    add(n,head,file.filename,Buffer.from(obj.content,'base64').toString('utf8'))
  }
  if(items.length<100) break
  if(page===50) throw Error('Pagination limit reached')
}
const snapshot=JSON.stringify({repo,entries},null,2)+'\n'
const hash=digest(snapshot)
const candidates=join(dir,hash)
mkdirSync(candidates,{recursive:true,mode:0o700})
for (const [challenge,result] of local) {
  if(entries.some(e=>e.challenge===challenge && e.status==='reproduced')) {
    writeFileSync(join(candidates,challenge+'.json'),JSON.stringify(result,null,2)+'\n')
  }
}
writeFileSync(join(dir,hash+'.json'),snapshot)
writeFileSync(join(dir,'inbox.tmp'),snapshot)
renameSync(join(dir,'inbox.tmp'),join(dir,'inbox.json'))
console.log(snapshot)
console.error('Private review directory: '+candidates)
