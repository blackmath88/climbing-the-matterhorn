// Ersatztext darf keine vorhandenen Wörter verdrängen.
// node pdf-repair/replacement-text-test.mjs ORDNER, mit ORDNER = Ausgabe von pdf-tests-fresh2/generate.mjs
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {runApply} from './apply.mjs';
import {keepWords} from './page-figure.mjs';
import {inTemp,inspect,json} from './pdf.mjs';
import {buildPlan} from './plan.mjs';

keepWords('------>','→');
keepWords('A c h t u n g','Achtung');
keepWords('Eingang ------> Dienst','Eingang → Dienst');
for(const v of ['→','Dienst → Eingang','Eingang →'])assert.throws(()=>keepWords('Eingang ------> Dienst',v),/verdrängen/);
if(process.argv[2]){
  const dir=process.argv[2], raw=JSON.parse(readFileSync(join(dir,'key.json'))), key=Array.isArray(raw)?raw:Object.values(raw).find(Array.isArray);
  const k=key.find(x=>x.condition==='12-001'&&x.expected==='fail'&&/hyphens/.test(x.mechanism));
  const d=inspect(join(dir,k.file)), n=d.c.nodes.find(n=>n.page===k.page&&n.role==='/P'&&n.marks.some(m=>m.events.some(e=>/-->/.test(e.text??''))));
  const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:[{id:'pfeil',condition:'12-001',page:k.page,place:{object:n.ref}}]});
  const [item]=plan.items;
  assert.ok(item.edit&&item.before.includes('Pikettdienst'),'Der jetzige Wortlaut muss in der Frage stehen.');
  const run=text=>inTemp(null,t=>{
    const out=join(t,'neu.pdf');writeFileSync(join(t,'p'),json(plan));
    writeFileSync(join(t,'d'),json({version:1,planId:plan.planId,decisions:[{id:item.id,choice:'übernehmen',text}]}));
    try{runApply({file:d.file,plan:join(t,'p'),decisions:join(t,'d'),out});}catch(e){assert.ok(!existsSync(out));return e.message;}
    const after=inspect(out);return after.c.get(after.c.nodes.find(x=>x.page===k.page&&x.dict['/ActualText']).dict['/ActualText']);
  });
  assert.match(run('→'),/verdrängen/);
  assert.match(run('Meldung Eingang → Pikettdienst → Einsatzrapport.'),/Meldung Eingang → Pikettdienst → Einsatzrapport/);
}
console.log('Ersatztext: vorhandene Wörter bleiben erhalten, sonst wird nichts geschrieben.');
