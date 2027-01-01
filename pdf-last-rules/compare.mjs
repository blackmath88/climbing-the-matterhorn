// Generate the per-case clause comparison. Historical whole-file results remain in the JSON.
import {readFileSync,writeFileSync} from 'node:fs';
const [input,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node compare.mjs corpus-results.json disputes.md');
const {files,conditions}=JSON.parse(readFileSync(input,'utf8'));
const map={
 '02-003':['7.1-3','7.1-6'],'02-004':['7.1-4','7.1-7'],'06-002':['5','5-1'],
 '09-007':['7.2-1',null],'09-008':['7.2-1',null],'17-002':['7.7-1','7.7-1'],
 '19-004':['7.9-2','7.9-2'],'28-002':['7.18.1-2','7.18.1-1'],'28-007':['7.18.2-2','7.18.2-1'],
 '28-014':['7.18.6.2-1','7.18.6.2-1'],'28-015':['7.18.6.2-1','7.18.6.2-2'],
 '28-018':['7.18.8-2','7.18.8-2'],'31-003':['7.21.3.1-1','7.21.3.1-1'],
 '31-016':['7.21.5-1','7.21.5-1'],'31-030':['7.21.8-1','7.21.8-1'],
};
const stats={},rows=[];
for(const id of conditions){
  const [clause,veraCode]=map[id];
  const t=stats[id]={finds:0,misses:0,alarms:0,correct:0,negative:0,extra:0,
    veraFinds:0,veraAlarms:0,abstained:0,abstainedKeyed:0,disagreements:0};
  for(const f of files){
    const v=f.veraLive;
    const hits=f.findings.filter(x=>x.condition===id), abs=f.abstained.filter(x=>x.condition===id);
    const tested=f.key?.condition===id, secondary=f.key?.also.includes(id);
    const k=tested?f.key.expected:secondary?'secondary fail':null;
    const hit=hits.length>0;
    // veraPDF's 7.21.3.1-1 combines Registry, Ordering and Supplement.
    // Count only failures with comparable Supplements and matching strings.
    const vSupplement=Boolean(v?.cidSystemInfo?.some(a=>Array.isArray(a)&&a.length===6&&
      a.slice(0,4).every(x=>x!=null)&&a[0]===a[1]&&a[2]===a[3]&&a[4]!=null&&a[5]!=null&&+a[4]>+a[5]));
    const vv=v&&v.status!=='error'?(id==='31-003'?vSupplement:veraCode?v.rules.includes(veraCode):false):null;
    const relatedPrefix=id==='06-002'&&v?.rules.includes('5-3');
    if(abs.length)t.abstained++;
    if(tested){
      const fail=k==='fail';
      if(abs.length)t.abstainedKeyed++;
      if(fail){t.negative++;if(hit)t.finds++;else t.misses++;if(vv)t.veraFinds++;}
      else {t.correct++;if(hit)t.alarms++;if(vv||relatedPrefix)t.veraAlarms++;}
    }else if(hit)t.extra++;
    const unexpected=k&&((k.endsWith('fail')&&!hit)||(k==='pass'&&hit)||(k==='inapplicable'&&hit)||abs.length);
    const comparer=vv!==null&&hit!==vv&&(k||hit||vv);
    const undeclared=!k&&hit;
    if(unexpected||comparer||relatedPrefix||undeclared){
      const check=hit?hits.map(x=>x.why).join('; '):abs.length?'Abstains: '+abs.map(x=>x.why).join('; '):'No finding';
      const vText=vv?'Flags '+veraCode:relatedPrefix?'Flags related prefix rule 5-3':v?.status==='error'?'Unreadable':
        id==='31-003'&&v?.rules.includes(veraCode)?'Composite rule flagged; not an isolated Supplement failure':'No matching finding';
      rows.push([id+' / '+clause,'`'+f.corpus+'/'+f.file+'`',k??('not keyed'+(f.key?' ('+f.key.condition+')':'')),check,v?vText:'not run']);
      t.disagreements++;
    }
  }
}
const margin='<!-- generated case index -->';
const base=readFileSync(output,'utf8').split(margin)[0].trimEnd();
const escape=s=>s.replaceAll('|','\\|').replaceAll('\n',' ');
const table=rows.map(r=>'| '+r.map(escape).join(' | ')+' |').join('\n');
writeFileSync(output,base+'\n\n'+margin+'\n\n## Per-file comparison index\n\n'+
  'Automatically indexed from the final machine results. Includes relevant veraPDF profile-rule disagreements, undeclared checker findings, and keyed misses or abstentions. The curated analysis above gives the reason and interpretation; unrelated veraPDF clauses do not count as finds.\n\n'+
  '| Matterhorn / ISO clause | File | Pinned key for this rule | Checker | veraPDF 1.30.4 live |\n|---|---|---|---|---|\n'+table+'\n');
console.log(JSON.stringify(stats,null,2));
