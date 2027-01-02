import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {makeBaseNotice,renderDocument} from '../pdf-tests-meaning/pdf-writer.mjs';
import {inTemp,inspect,writeCandidate} from './pdf.mjs';
import {attempt,byRef,matching} from './grid-trial.mjs';
import {auditVera} from './easy-audit.mjs';
import {pageBox} from '../pdf-guide/reader.mjs';
import {nodeText} from './finding-repairs.mjs';

const block=(id,x,y,lines)=>({id,x,y,lines,size:10,font:'R'});
const mark=(role,id,extra={})=>({role,kids:['@'+id],...extra});
function file(tmp,name,nodes,blocks,kids){
  const path=join(tmp,name+'.pdf');
  const result=renderDocument(makeBaseNotice({place:'Materialkammer',title:'Interne Übersicht',intro:'Hier stehen die Einträge.',
    extraNodes:nodes,extraBlocks:blocks,extraDocKids:kids}));
  writeFileSync(path,result.bytes);
  return {d:inspect(path),r:id=>result.containers[id].object+' 0 R'};
}

function headers(tmp,shift,bad){
  const nodes={
    table:{role:'Table',kids:['thead','tbody']},
    thead:{role:'THead',kids:['r1','r2']},tbody:{role:'TBody',kids:['r3']},
    r1:{role:'TR',kids:['kind','season']},r2:{role:'TR',kids:['dry','wet']},r3:{role:'TR',kids:['stone','count','other']},
    kind:mark('TH','kind',{scope:'Column',rowSpan:2}),season:mark('TH','season',{scope:'Column',colSpan:bad?3:2}),
    dry:mark('TH','dry',{scope:'Column'}),wet:mark('TH','wet',{scope:'Column'}),
    stone:mark('TH','stone',{scope:'Row'}),count:mark('TD','count'),other:mark('TD','other'),
  };
  const blocks=[['kind',0,0,'Art'],['season',1,0,'Lager'],['dry',1,1,'Trocken'],['wet',2,1,'Nass'],
    ['stone',0,2,'Granit'],['count',1,2,'Vier'],['other',2,2,'Zwei']]
    .map(([id,x,y,label])=>block(id,60+x*140+shift,598-y*30-shift,[label]));
  const {d,r}=file(tmp,'faecher-'+shift,nodes,blocks,['table']);
  const finding={condition:'15-005',page:1,place:{object:r('count')}};
  if(bad){auditVera([d.file]);attempt(d,finding,tmp,{},true);return;}
  const after=attempt(d,finding,tmp), n=matching(after,byRef(d,r('count')));
  const ids=n.dict['/A']['/Headers'];
  assert.equal(ids.length,3);
  const names=after.c.get(after.c.root['/IDTree'])['/Names'];
  // Beiden Zellen fehlen die Angaben. Darum verknüpft die Reparatur die ganze Tabelle mit allen fünf Köpfen.
  assert.equal(names.length,10);
  assert.ok(ids.every(id=>names.includes(id)));
}
function row(tmp,bad){
  const nodes={table:{role:'Table',kids:['thead','tbody']},thead:{role:'THead',kids:['header']},
    tbody:{role:'TBody',kids:['top','middle','bottom']},header:{role:'TR',kids:['ha','hb','hc']},
    top:{role:'TR',kids:['a','c']},bottom:{role:'TR',kids:['d','e','f']}};
  const placements=[['ha',0,0,'Eintrag'],['hb',1,0,'Herkunft'],['hc',2,0,'Quartal'],
    ['a',0,1,'Sand'],['middle',bad?2:1,1,'Hang'],['c',2,1,'Q2'],
    ['d',0,2,'Ton'],['e',1,2,'Fluss'],['f',2,2,'Q3']];
  for(const [id,,y] of placements)nodes[id]=mark(y?'TD':'TH',id,y?{}:{scope:'Column'});
  const {d,r}=file(tmp,'lose-zelle',nodes,placements.map(([id,x,y,label])=>block(id,74+x*157,
    593-y*27,[label])),['table']);
  const f={condition:'09-004',page:1,place:{object:r('middle')}};
  if(bad){auditVera([d.file]);attempt(d,f,tmp,{},true);return;}
  const after=attempt(d,f,tmp), n=matching(after,byRef(d,r('middle')));
  assert.equal(n.parent.role,'/TR');
  assert.deepEqual(n.parent.children.map(nodeText),['Sand','Hang','Q2']);
}

if(!process.argv[2]||process.argv[2]==='1'){
  for(const [shift,bad] of [[0,false],[33,false],[17,true]])inTemp(null,t=>headers(t,shift,bad));
  for(const bad of [false,true])inTemp(null,t=>row(t,bad));
  console.log('1: Raster, neue Kennungen, Umbenennung mit Versatz, ungültiges Raster und lose Zelle OK');
}
function order(tmp,bad){
  const nodes={outer:{role:'Div',kids:['section']},section:{role:'Sect',kids:['inner']},
    inner:{role:'Div',kids:bad?['right','centre','left']:['right','left']},
    right:{role:'Div',kids:['a']},left:{role:'Sect',kids:['b']},a:mark('P','a'),b:mark('P','b'),
    ...(bad?{centre:mark('P','c')}:{}),
  };
  const blocks=[block('b',85,540,['Keramik']),block('a',370,540,['Glas']),
    ...(bad?[block('c',225,540,['Holz'])]:[])];
  const {d,r}=file(tmp,'lesefolge',nodes,blocks,['outer']);
  const f={condition:'09-001',page:1,place:{object:r(bad?'centre':'right'),
    box:pageBox(d.c.pages[0],[70,530,465,565])}};
  if(bad){auditVera([d.file]);attempt(d,f,tmp,{},true);return;}
  const after=attempt(d,f,tmp,{order:[1,0]});
  const a=matching(after,byRef(d,r('right')));
  assert.deepEqual(a.parent.children.map(nodeText),['Keramik','Glas']);
}
if(!process.argv[2]||process.argv[2]==='2'){
  for(const bad of [false,true])inTemp(null,t=>order(t,bad));
  console.log('2: verschachtelte Blöcke und mehrdeutige Reihenfolge OK');
}
function layout(tmp,bad){
  const nodes={box:{role:'Table',kids:['row']},row:{role:'TR',kids:['one','two','three']},
    one:mark('TD','a'),two:mark('TD','b'),three:mark(bad?'TH':'TD','c',bad?{scope:'Column'}:{})};
  const {d,r}=file(tmp,'infokarten',nodes,[
    block('a',78,542,['Pforte','Am Steg']),block('b',215,535,['Lager','Im Hof']),
    block('c',362,545,['Fundstelle','Am Brunnen'])],['box']);
  const f={condition:'15-004',page:1,place:{object:r('box')}};
  if(bad){auditVera([d.file]);attempt(d,f,tmp,{},true);return;}
  const n=matching(attempt(d,f,tmp),byRef(d,r('box')),'/Div');
  assert.deepEqual(n.children.map(k=>k.role),['/P','/P','/P']);
}
if(!process.argv[2]||process.argv[2]==='3'){
  for(const bad of [false,true])inTemp(null,t=>layout(t,bad));
  console.log('3: drei Textkarten und Ablehnung einer echten Kopfzelle OK');
}
function form(tmp,bad){
  const b=makeBaseNotice({place:'Materialkammer',title:'Fensterzeichen',intro:'Hier stehen zwei kleine Zeichnungen.'});
  b.xobjects={Emblem:{bbox:[0,0,50,45],blocks:[{id:'ornament',artifact:null,draw:'0.3 g 5 5 m 25 36 l 42 5 l h f'}],
    place:(bad?'':'/Artifact BMC\n')+'q 1 0 0 1 114 490 cm /Emblem Do Q\nq 1 0 0 1 267 467 cm /Emblem Do Q'+(bad?'':'\nEMC')}};
  const base=join(tmp,'fenster.pdf'), sample=renderDocument(b);
  writeFileSync(base,sample.bytes);
  const first=inspect(base), raw=structuredClone(first.raw), r=sample.xobjects.Emblem.object+' 0 R', stream=raw['obj:'+r].stream;
  const paint=Buffer.from(stream.data,'base64').toString('latin1');
  const marker='/Artifact << /Type /Layout >> BDC';
  assert.ok(paint.includes(marker));
  stream.data=Buffer.from(paint.replace(marker,'/Span << /MCID 3 >> BDC'),'latin1').toString('base64');
  const d=inspect(writeCandidate(first,raw,tmp)), object=[...d.c.formUses.keys()][0];
  const f={condition:'30-002',page:1,place:{object}};
  if(bad){auditVera([d.file]);attempt(d,f,tmp,{},true);return;}
  const after=attempt(d,f,tmp,{text:'Als Schmuck kennzeichnen'});
  const form=[...after.c.formUses.keys()][0];
  assert.equal(after.c.marks.filter(m=>m.scope===form&&m.artifact&&m.mcid===null).length,2);
}
function formCopies(tmp){
  const b=makeBaseNotice({place:'Materialkammer',title:'Zwei Symbole',intro:'Hier stehen zwei wichtige Symbole.',
    extraDocKids:['eins','zwei'],extraNodes:{
      eins:mark('Figure','eins',{alt:'Symbol links'}),zwei:mark('Figure','zwei',{alt:'Symbol rechts'})},
    extraBlocks:[{id:'eins',draw:'1 0 0 1 124 491 cm /Formteil Do'},
      {id:'zwei',draw:'1 0 0 1 223 452 cm /Formteil Do'}]});
  b.xobjects={Formteil:{bbox:[0,0,50,45],blocks:[{id:'ornament',draw:'0.3 g 5 5 m 25 36 l 42 5 l h f'}],
    place:'% Die Aufrufe stehen in den markierten Blöcken.'}};
  const file=join(tmp,'zweimal.pdf'), sample=renderDocument(b);
  writeFileSync(file,sample.bytes);
  const base=inspect(file), raw=structuredClone(base.raw), form=sample.xobjects.Formteil.object+' 0 R',
    s=raw['obj:'+form].stream, paint=Buffer.from(s.data,'base64').toString('latin1');
  s.data=Buffer.from(paint.replace('/Artifact << /Type /Layout >> BDC','/Figure << /MCID 3 >> BDC'),'latin1').toString('base64');
  const d=inspect(writeCandidate(base,raw,tmp)), object=[...d.c.formUses.keys()][0];
  const after=attempt(d,{condition:'30-002',page:1,place:{object}},tmp,{text:'Eigene Zeichnung je Verwendung'});
  const used=[...after.c.formUses.entries()];
  assert.equal(used.length,2);
  assert.ok(used.every(([,calls])=>calls.length===1));
  const fixed=after.c.nodes.filter(n=>n.role==='/Figure');
  assert.deepEqual(fixed.map(n=>n.dict['/Alt']),['u:Symbol links','u:Symbol rechts']);
  const marks=fixed.map(n=>n.marks[0]);
  assert.equal(new Set(marks.map(m=>m.mcid)).size,2);
  assert.equal(new Set(marks.map(m=>m.scope)).size,2);
}
if(!process.argv[2]||process.argv[2]==='4'){
  for(const bad of [false,true])inTemp(null,t=>form(t,bad));
  inTemp(null,formCopies);
  console.log('4: Schmuck, getrennte Zeichnungen und Ablehnung ohne eindeutigen Einsatzort OK');
}
function actual(tmp,bad){
  const {d,r}=file(tmp,'schriftzug',{sign:{role:'Figure',kids:bad?['@draw','nested']:['@draw'],alt:'Ein gezeichnetes Zeichen'},
    ...(bad?{nested:mark('P','b')}:{})},
    [{id:'draw',draw:'2 w 97 511 m 110 537 l 124 511 l S'},...(bad?[block('b',85,498,['Bereits Text'])]:[])],['sign']);
  const f={condition:'13-008',page:1,place:{object:r('sign')}};
  if(bad){auditVera([d.file]);attempt(d,f,tmp,{},true);return;}
  const n=matching(attempt(d,f,tmp,{text:'A'}),byRef(d,r('sign')));
  assert.equal(n.dict['/ActualText'],'u:A');
  assert.equal(n.dict['/Alt'],undefined);
}
if(!process.argv[2]||process.argv[2]==='5'){
  for(const bad of [false,true])inTemp(null,t=>actual(t,bad));
  console.log('5: Textersatz und Ablehnung von gemischtem Inhalt OK');
}
