import {isDeepStrictEqual as equal} from 'node:util';
import {list,fail} from './pdf.mjs';
import {outline,outside,picture,ready} from './page-repairs.mjs';
import {markPairs,parseStream,semanticMark} from './page-stream.mjs';
import {copies,copyPlan,stageCopies} from './grid-form-copy.mjs';

const decor='Als Schmuck kennzeichnen';
const no=()=>outside('Entscheiden Sie, ob jede Verwendung Schmuck ist. Wenn die Zeichnung etwas mitteilt, geben Sie jeder Verwendung im Ausgangsprogramm eine eigene Zeichnung und eine eigene Kennzeichnung.');
function format(stream){
  if(!stream||stream.dict['/Subtype']!=='/Form'||stream.dict['/Filter']||
     stream.dict['/StructParents']!==undefined||stream.dict['/StructParent']!==undefined)return null;
  const bytes=Buffer.from(stream.data,'base64'), {ops}=parseStream(bytes);
  const pairs=markPairs([ops]);
  if(pairs.length!==1||pairs[0].index!==0||pairs[0].endIndex!==ops.length-1||ops.some(o=>o.op==='Do'))return null;
  const {o}=pairs[0], props=o.args[1];
  if(o.op!=='BDC'||!semanticMark(o)||Object.keys(props).length!==1||
     !Number.isSafeInteger(props['/MCID'])||props['/MCID']<0)return null;
  const replaced=Buffer.concat([bytes.subarray(0,o.start),Buffer.from('/Artifact BMC'),bytes.subarray(o.end)]);
  const paint=o=>o.op!=='BDC'&&o.op!=='BMC'&&o.op!=='EMC';
  if(!equal(ops.filter(paint).map(o=>o.bytes),parseStream(replaced).ops.filter(paint).map(o=>o.bytes)))return null;
  return replaced;
}
export function proposeGridForm(d,f){
  if(f.condition!=='30-002')return null;
  if(!ready(d)||d.c.issues.length||d.c.appearanceIssues.length)return no();
  const object=f.place.object, uses=d.c.formUses.get(object);
  if(!uses||uses.length<2||!uses.some(u=>u.page===f.page))return no();
  if(d.c.nodes.some(n=>list(d.c.get(n.dict['/K']))
    .some(k=>d.c.get(k)?.['/Stm']===object)))return no();
  const marks=d.c.marks.filter(m=>m.scope===object);
  if(marks.length!==uses.length||marks.some(m=>m.node||m.mcid===null||!m.box||m.events.some(e=>e.kind==='text')))return no();
  let edited;
  try{edited=format(d.raw['obj:'+object]?.stream);}catch{return no();}
  if(!edited)return no();
  const decorative=uses.every(u=>u.artifact&&!u.marked&&!u.appearance);
  let copy=null;
  if(!decorative)try{copy=copyPlan(d,object,uses,marks);}catch{return no();}
  if(!decorative&&!copy)return no();
  const boxes=marks.filter(m=>m.page===f.page).map(m=>m.box);
  const box=picture(d.c.pages[f.page-1],[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
    Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))]);
  if(!box)return no();
  return outline(d,f,{object,box,area:'zeichnung:'+object,title:'Ist diese wiederholte Zeichnung nur Schmuck?',
    before:'Die Zeichnung trägt innen eine Lesemarkierung. '+(decorative?'Jede Verwendung liegt bereits im Schmuckbereich.':
      'Jede Verwendung hat bereits eine eigene Stelle in der Lesestruktur.'),
    after:decorative?'Die Zeichnung ist auch innen als Schmuck gekennzeichnet.':'Jede Verwendung hat eine eigene Zeichnung und eine eigene Lesemarkierung.',
    change:decorative?'Wenn die Zeichnung doch etwas mitteilt, übernehmen Sie nichts. Weisen Sie im Ausgangsprogramm jeder Verwendung eine eigene Kennzeichnung zu.':
      'Wenn die Zeichnung eigentlich Schmuck ist, übernehmen Sie nichts. Kennzeichnen Sie die Verwendungen im Ausgangsprogramm als Schmuck.',
    ask:'Behandlung der Zeichnung',options:[decorative?decor:copies],edit:{op:'grid-form',object,...(copy?{copy}:{})}});
}
export function writeGridForm(d,raw,e,v){
  if(v===copies){stageCopies(d,raw,e);return;}
  const stream=raw['obj:'+e.object]?.stream, next=format(stream);
  if(v!==decor||!next)fail('Die Zeichnung kann nicht sicher als Schmuck gekennzeichnet werden.');
  stream.data=next.toString('base64');
}
export function gridFormPreflight(d,raw,selected){
  const item=selected.find(([a])=>a.edit.op==='grid-form');
  if(!item)return raw;
  const [a,v]=item, proof=structuredClone(d.raw);
  writeGridForm(d,proof,a.edit,v);
  const clean={...raw};
  for(const k of Object.keys(proof))if(!equal(proof[k],d.raw[k])){
    if(!equal(proof[k],raw[k]))fail('Die Zeichnung enthält nicht genau die freigegebenen Markierungen.');
    if(k in d.raw)clean[k]=d.raw[k];else delete clean[k];
  }
  return clean;
}
