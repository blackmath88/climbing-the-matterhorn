import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {rules,merge} from '../pdf-guide/findings.mjs';
import {runFileRules} from '../pdf-guide/filerules.mjs';
import {readPDF} from '../pdf-guide/upstream/reader.mjs';
import {buildPlan} from './plan.mjs';
import {auditVera} from './easy-audit.mjs';
import {inspect,json} from './pdf.mjs';

const sets=process.argv.slice(2).map(p=>resolve(p));
if(!sets.length)throw Error('Bitte erzeugte Korpusordner mit Schlüsseln angeben.');
const summaries=[];
for(const directory of sets){
  const key=JSON.parse(readFileSync(join(directory,'key.json')));
  const controls=(key.files??key).filter(k=>k.file&&(k.mistakes?!k.mistakes.length:
    k.expected==='pass'||k.expected==='inapplicable'||k.expectedFail===false));
  const results={Satz:directory.split('/').at(-1),Dateien:controls.length,
    VeraGeprüft:0,ReparaturPlanGeprüft:0,NeueRegelalarme:[],SonstigeMeldungen:[],Vorschläge:[],NichtPrüfbar:[]};
  const audits=new Map();
  for(let i=0;i<controls.length;i+=20){
    const files=controls.slice(i,i+20).map(k=>join(directory,k.file));
    try {for(const [f,v] of auditVera(files))audits.set(f,v);}
    catch {
      for(const f of files)try{audits.set(f,auditVera([f]).get(f));}
      catch(e){results.NichtPrüfbar.push([f.split('/').at(-1),'veraPDF: '+e.message]);}
    }
  }
  for(const k of controls){
    const f=join(directory,k.file), audit=audits.get(f);
    if(audit)results.VeraGeprüft++;
    try{
      const core=readPDF(f), findings=rules(core);
      for(const h of findings.filter(h=>['02-001','30-002'].includes(h.condition)))
        results.NeueRegelalarme.push([k.file,h.condition]);
      const d=inspect(f);
      const all=merge([...findings,...runFileRules(f,undefined,core).findings,...(audit?.findings??[])]);
      if(all.length)results.SonstigeMeldungen.push([k.file,[...new Set(all.map(x=>x.condition))]]);
      const proposals=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:all}).items.filter(a=>a.edit);
      if(proposals.length)results.Vorschläge.push([k.file,proposals.map(p=>p.condition)]);
      results.ReparaturPlanGeprüft++;
    }catch(e){results.NichtPrüfbar.push([k.file,e.message]);}
  }
  summaries.push(results);
}
console.log(json(summaries));
if(summaries.some(s=>s.NeueRegelalarme.length||s.Vorschläge.length))process.exitCode=1;
