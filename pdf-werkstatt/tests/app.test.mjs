// Prüft die App ohne Browser: alle langen Dokumente, Zugriffsschutz, kein Vorschlag auf korrekten Dateien.
// Aufruf: node --test pdf-werkstatt/tests/app.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWerkstattServer} from '../start.mjs';
import {readerTextOrder} from '../lib/script.mjs';
import {read} from '../../pdf-guide/reader.mjs';

const call=(port,path,{method='GET',headers={},body}={})=>new Promise((ok,no)=>{
  const r=request({port,host:'127.0.0.1',path,method,headers},res=>{
    const c=[];res.on('data',x=>c.push(x));res.on('end',()=>{const b=Buffer.concat(c);let j=null;try{j=JSON.parse(b);}catch{}ok({status:res.statusCode,json:j,body:b});});
  });r.on('error',no);r.end(body);
});
test('Werkstatt: Schutz, 36 lange Dokumente',async()=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'werkstatt-')));
  const app=createWerkstattServer({port:0}), {port,url,token}=await app.start();
  const H={Origin:url,'X-Werkstatt-Token':token};
  try {
    assert.equal((await call(port,'/',{headers:{Host:'boese.example'}})).status,403);
    assert.equal((await call(port,'/api/examples',{headers:{...H,'X-Werkstatt-Token':'x'}})).status,403);
    assert.equal((await call(port,'/api/open-example',{method:'POST',headers:{...H,Origin:'https://boese.example'},body:'{}'})).status,403);
    assert.equal((await call(port,'/api/open-example',{method:'POST',headers:{'X-Werkstatt-Token':token},body:'{}'})).status,403);
    assert.equal((await call(port,'/api/open-upload',{method:'POST',headers:H,body:'kein PDF'})).status,400);
    execFileSync(process.execPath,[new URL('../../pdf-tests-long/generate.mjs',import.meta.url).pathname,dir],{stdio:'ignore'});
    const key=JSON.parse(readFileSync(new URL('../../pdf-tests-long/key.json',import.meta.url)));
    const files=readdirSync(dir,{recursive:true});
    for(const k of key) {
      const file=join(dir,files.find(f=>f.endsWith(k.file))), {document}=read(file);
      const s=await call(port,'/api/open-upload',{method:'POST',headers:{...H,'X-File-Name':k.file},body:readFileSync(file)});
      assert.equal(s.status,200,k.file);
      const id=s.json.sessionId;
      for(const [i,page] of document.pages.entries()) {
        const p=await call(port,`/api/session/${id}/page/${i+1}`,{headers:H});
        assert.equal(p.status,200,k.file+' Seite '+(i+1));
        const text=JSON.stringify(p.json);
        for(const t of readerTextOrder(page)) assert.ok(text.includes(JSON.stringify(t).slice(1,-1)),k.file+' '+(i+1)+': '+t.slice(0,80));
      }
      if(!k.mistakes.length) assert.equal(s.json.counts.repairable,0,'Keine Reparatur auf '+k.file);
    }
  } finally {await app.stop();rmSync(dir,{recursive:true,force:true});}
});
