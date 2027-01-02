import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {readPDF} from '../upstream/reader.mjs';
import roleTermination from '../upstream/rules/02-001.mjs';
import reusedMarkedForm from '../upstream/rules/30-002.mjs';
import {rules} from '../findings.mjs';
import {auditVera} from '../../pdf-repair/easy-audit.mjs';

const checkMap=map=>roleTermination({root:{'/RoleMap':map},get:v=>v});
assert.equal(checkMap({'/Unbenutzt':'/Kette','/Kette':'/P'}).length,0);
assert.equal(checkMap({'/Unbenutzt':'/Fehlt'}).length,1);
assert.equal(checkMap({'/Unbenutzt':'/H7','/H7':'/H6'}).length,0);
assert.equal(checkMap({'/Unbenutzt':'/H7'}).length,1);
assert.equal(checkMap({'/Erste':'/Zweite','/Zweite':'/Erste'}).length,1);
assert.equal(checkMap({'/P':'/AndereStandardrolle'}).length,0); // 02-004, not 02-001
const form=(uses,marked)=>({pages:[{marks:[]}],formUses:new Map([['Form',uses.map(page=>({page}))]]),
  formsWithMCID:new Set(marked?['Form']:[])});
assert.equal(reusedMarkedForm(form([1],true)).length,0);
assert.equal(reusedMarkedForm(form([1,1],false)).length,0);
assert.equal(reusedMarkedForm(form([1,2],true)).length,1);

const watched=new Set(['02-001','30-002']);
let total=0;
for(const arg of process.argv.slice(2)){
  const dir=resolve(arg), key=JSON.parse(readFileSync(join(dir,'key.json')));
  const cases=(key.files??key).filter(k=>k.mistakes?
    !k.mistakes.length||k.mistakes.some(m=>watched.has(m.condition)):watched.has(k.condition));
  assert.ok(cases.length,'Keine passenden Dateien im Korpus.');
  assert.equal(auditVera(cases.map(k=>join(dir,k.file))).size,cases.length);
  for(const k of cases){
    const findings=rules(readPDF(join(dir,k.file))).filter(f=>watched.has(f.condition));
    const expected=k.mistakes?.filter(m=>watched.has(m.condition))??(k.expected==='fail'?[k]:[]);
    if(!expected.length)assert.deepEqual(findings,[],k.file);
    for(const m of expected)assert.ok(findings.some(f=>f.condition===m.condition&&
      (m.condition==='02-001'||!m.page||f.page===m.page)),k.file);
  }
  total+=cases.length;
}
if(!total)console.log('Nur die Regeln selbst geprüft. Mit erzeugten Korpusordnern als Argumente prüft der Test auch PDFs.');
else console.log('Regeln: unbenutzte Rollenzuordnungen und wiederholte Forms; '+total+' PDF-Prüfungen.');
