// Test-only adapter. The repair commands never read the answer key.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runApply} from './apply.mjs';
import {buildPlan} from './plan.mjs';
import {pageBox} from '../pdf-guide/reader.mjs';
import {nodeText} from './finding-repairs.mjs';
import {inTemp,inspect,json} from './pdf.mjs';

export function attempt(d,f,tmp,wish={},refuse=false){
  const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:[{id:'belegt',...f}]});
  const [a]=plan.items;
  assert.equal(plan.items.length,1);
  const p=join(tmp,'plan.json'), v=join(tmp,'wahl.json'), out=join(tmp,'neu.pdf');
  writeFileSync(p,json(plan));
  const decide=decisions=>writeFileSync(v,json({version:1,planId:plan.planId,decisions}));
  decide([]);
  const o={file:d.file,plan:p,decisions:v,out,verapdf:true};
  assert.equal(runApply(o).created,false);
  assert.ok(!existsSync(out));
  if(refuse){assert.ok(!a.edit&&a.change);return a.change;}
  assert.ok(a.edit,a.change);
  decide([{id:a.id,choice:'übernehmen',...wish}]);
  assert.ok(runApply(o).created);
  return inspect(out);
}
const geom=n=>JSON.stringify(n?.box?.map(x=>Math.round(x*100)));
export const byRef=(d,r)=>d.c.nodes.find(n=>n.ref===r);
export function matching(d,n,role=n.role){
  const found=d.c.nodes.filter(k=>k.page===n.page&&k.role===role&&geom(k)===geom(n)&&nodeText(k)===nodeText(n));
  assert.equal(found.length,1,'Kein eindeutiges Vergleichselement: '+role+' / '+nodeText(n).slice(0,40));
  return found[0];
}
const tableAttrs=(d,n)=>d.c.attributes(n).find(a=>a['/O']==='/Table');
const ids=(d,n)=>d.c.get(tableAttrs(d,n)?.['/Headers'])?.map(x=>d.c.get(x));
const identities=n=>n.children.map(x=>[x.role,geom(x),nodeText(x)]);
function verifyTable(d,twin,n,after,condition){
  const good=matching(twin,n), fixed=matching(after,n);
  if(condition==='15-005'){
    assert.ok(ids(twin,good)?.length);
    assert.deepEqual(ids(after,fixed),ids(twin,good));
  }else{
    assert.equal(fixed.parent.role,'/TR');
    assert.deepEqual(identities(fixed.parent),identities(good.parent));
    assert.deepEqual(identities(fixed.parent.parent),identities(good.parent.parent));
  }
}
const groups={
  1:[['doc12','15-005'],['doc07','15-005'],['doc07','09-004']],
  2:[['doc14','09-001'],['doc10','09-001'],['doc02','09-001']],
  3:[['doc09','15-004']],
  4:[['doc09','30-002']],
  5:[['doc09','13-008'],['doc09','04-001']],
};
const drawn=m=>[m.page,m.artifact,m.mcid,m.events.map(e=>[e.kind,e.paint,e.box,e.color])];
export function runTrial(dir,group){
  const key=JSON.parse(readFileSync(join(dir,'key.json')));
  const results=[];
  for(const [doc,c] of groups[group]){
    const bad=key.find(k=>k.documentId===doc&&k.mistakes.length),
      good=key.find(k=>k.documentId===doc&&!k.mistakes.length), m=bad.mistakes.find(k=>k.condition===c);
    const d=inspect(join(dir,bad.file)), twin=inspect(join(dir,good.file)), r=m.object+' 0 R', n=byRef(d,r);
    const f={condition:c,page:m.page,place:{object:r,box:pageBox(d.c.pages[m.page-1],m.box)}};
    try{
      let refusal=null;
      inTemp(null,tmp=>{
        const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:[f]});
        const edit=plan.items[0]?.edit;
        if(c==='09-001'){
          assert.ok(plan.items[0]?.orderFirst,'Keine eindeutige Auswahl zwischen zwei Teilen.');
          const first=edit.first, want=matching(twin,n), after=attempt(d,f,tmp,{order:[1,0]}), got=matching(after,n);
          assert.deepEqual(identities(got.parent).slice(first,first+2),identities(want.parent).slice(first,first+2));
        }else if(c==='15-004'){
          const want=matching(twin,n,'/Div'), got=matching(attempt(d,f,tmp),n,'/Div');
          assert.deepEqual(identities(got),identities(want));
        }else if(c==='30-002'){
          const fixed=attempt(d,f,tmp,{text:'Als Schmuck kennzeichnen'});
          const marks=x=>x.c.pages[m.page-1].marks.filter(k=>x.c.formUses.has(k.scope)).map(drawn);
          assert.ok(marks(twin).length>1);
          assert.deepEqual(marks(fixed),marks(twin));
        }else if(c==='13-008'){
          const want=matching(twin,n), text=want.dict['/ActualText'];
          assert.ok(text?.startsWith('u:'));
          const got=matching(attempt(d,f,tmp,{text:text.slice(2)}),n);
          assert.equal(got.dict['/ActualText'],text);
          assert.equal(got.dict['/Alt'],want.dict['/Alt']);
        }else if(c==='04-001'){
          refusal=attempt(d,f,tmp,{},true);
        }else verifyTable(d,twin,n,attempt(d,f,tmp),c);
      });
      results.push({doc,condition:c,page:m.page,result:refusal?'erwartet verweigert':'wie Zwilling',...(refusal?{reason:refusal}:{})});
    }catch(error){results.push({doc,condition:c,page:m.page,result:error.message});}
  }
  return results;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const results=runTrial(resolve(process.argv[2]),process.argv[3]);
  console.log(json(results));
  if(results.some(r=>!['wie Zwilling','erwartet verweigert'].includes(r.result)))process.exitCode=1;
}
