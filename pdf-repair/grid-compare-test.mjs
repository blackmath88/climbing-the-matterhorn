import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {makeBaseNotice,renderDocument} from '../pdf-tests-meaning/pdf-writer.mjs';
import {inTemp,inspect} from './pdf.mjs';
import {auditVera} from './easy-audit.mjs';
import {unchangedContent} from './grid-compare.mjs';

inTemp(null,tmp=>{
  const files=[];
  function make(label){
    const b=makeBaseNotice({place:'Materialkammer',title:'Karten',intro:'Hier stehen zwei Einträge.'});
    const p=(id,y,text)=>({id,x:60,y,size:11,font:'R',lines:[text]});
    const art={id:'ornament',artifact:'Layout',draw:'0.3 g 300 550 10 5 re f'};
    b.blocks.push(p('eins',555,label==='word'?'Runde':'Runde Steine'),p('zwei',523,'Kleine Plättchen'));
    if(label!=='decoration'){
      if(label==='before')b.blocks.splice(5,0,art);else b.blocks.push(art);
    }
    b.nodes.document.kids.push('sect',...(label==='parent'?['zwei']:[]));
    b.nodes.sect={role:'Sect',kids:label==='order'?['zwei','eins']:label==='parent'?['eins']:['eins','zwei']};
    b.nodes.eins={role:'P',kids:['@eins'],...(label==='attribute'?{lang:'it'}:{lang:'de-CH'})};
    b.nodes.zwei={role:'P',kids:['@zwei']};
    const f=join(tmp,label+'.pdf');
    files.push(f);writeFileSync(f,renderDocument(b).bytes);return inspect(f);
  }
  const original=make('before'), harmless=make('after');
  const planted=['word','order','parent','attribute','decoration'].map(label=>[label,make(label)]);
  assert.equal(auditVera(files).size,files.length);
  assert.equal(unchangedContent(original,harmless),null);
  for(const [label,sample] of planted)assert.ok(unchangedContent(original,sample),label);
  console.log('Vergleich: harmlose Umstellung erlaubt; fünf falsche Reparaturen erkannt.');
});
