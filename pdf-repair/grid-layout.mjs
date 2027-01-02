import {isolated,locate,nodeText} from './finding-repairs.mjs';
import {outline,outside,ready} from './page-repairs.mjs';

const hosts=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const basic=new Set(['/Type','/S','/P','/Pg','/K']);
const plain=n=>Object.keys(n.dict).every(k=>basic.has(k));
const branches=n=>n.items.length===n.children.length&&n.children.every((k,i)=>n.items[i]===k);
function prose(n){
  if(n.children.length||n.objects.length||!n.marks.length||!nodeText(n))return false;
  const events=n.marks.flatMap(m=>m.events);
  return n.marks.every(m=>!m.artifact&&!m.children.length&&m.page===n.page)&&
    events.every(e=>e.kind==='text'&&e.straight&&!e.clipped&&e.text?.trim())&&
    new Set(events.map(e=>Math.round(e.y))).size>=2;
}
export function proposeGridLayout(d,f){
  if(f.condition!=='15-004'||!ready(d)||d.c.issues.length)return null;
  const hit=locate(d,f);
  if(!hit?.box||hit.n.role!=='/Table')return null;
  const {n,box}=hit, row=n.children[0];
  if(n.children.length!==1||row?.role!=='/TR'||row.children.some(c=>c.children.length))return null;
  const cells=row.children, map=d.c.get(d.c.root['/RoleMap']);
  const refuse=()=>outside('Prüfen Sie im Ausgangsprogramm, ob dies wirklich freier Text ist. Lösen Sie die Tabelle dort auf, wenn die Zellen keine Datenbeziehungen haben.');
  if(!hosts.has(n.parent?.role)||!branches(n)||!branches(row)||cells.length<2||cells.length>6||
     ['/P','/Div'].some(r=>Object.hasOwn(map??{},r))||!row.box||
     [n,row,...cells].some(k=>!plain(k)||!isolated(d,k)||k.page!==f.page)||
     cells.some((k,i)=>k.role!=='/TD'||!k.box||!prose(k)||(i>0&&cells[i-1].box[2]>=k.box[0])))return refuse();
  return outline(d,f,{object:n.ref,box,area:'layout:'+n.ref,title:'Sind diese Teile Text statt einer Datentabelle?',
    before:'Die getrennten Textteile werden als Tabelle angesagt.',
    after:'Die Textteile werden in derselben Reihenfolge als Absätze gelesen.',
    change:'Nur wenn die Teile keine Datenbeziehungen haben, übernehmen. Das Seitenbild bleibt gleich.',
    edit:{op:'grid-layout',object:n.ref,cells:cells.map(k=>k.ref)}});
}
export function writeGridLayout(e,at){
  const container=at(e.object);
  container['/S']='/Div';container['/K']=e.cells;
  for(const r of e.cells){const c=at(r);c['/P']=e.object;c['/S']='/P';}
}
