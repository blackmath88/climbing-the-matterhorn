import {pageBox} from '../pdf-guide/reader.mjs';
import {inbound, ordinaryTags} from './easy-entries.mjs';
import {isolated, nodeText, roleFor} from './finding-repairs.mjs';
import {fail, list, ref} from './pdf.mjs';

const blocks=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const slots=(d,k)=>Array.isArray(d.c.get(k))?d.c.get(k):list(k);
const kids=(d,n)=>slots(d,n.dict['/K']);
const shape=(d,n)=>n?.ref&&isolated(d,n)&&n.items.length===n.children.length&&
  kids(d,n).length===n.children.length&&kids(d,n).every((k,i)=>ref(k)&&k===n.children[i].ref)&&
  (!ref(n.dict['/K'])||!Array.isArray(d.c.get(n.dict['/K']))||inbound(d,n.dict['/K'])===1);
const leaf=n=>n.marks.length>0&&n.items.length===n.marks.length&&n.marks.every(m=>!m.artifact&&!m.children.length&&m.page===n.page&&
  m.events.length&&m.events.every(e=>e.kind==='text'&&!e.clipped&&e.box&&e.text));
const h=b=>b[3]-b[1];
function first(n){
  for(const item of n?.items??[]){
    const b=item.items?first(item):item.events?.[0]?.box;
    if(b)return b;
  }
}
const align=(a,b)=>a&&b&&Math.abs(a[0]-b[0])<.65*Math.min(h(a),h(b));
const follows=(a,b)=>a&&b&&a[1]>=b[3]&&a[1]-b[3]<4*Math.min(h(a),h(b));
const over=(a,b)=>a&&b&&a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const pair=n=>n?.role==='/LI'&&n.children.length===2&&n.items.length===2&&
  n.children[0].role==='/Lbl'&&n.children[1].role==='/LBody'?n.children:null;
const numeral=s=>s.match(/^\(?([1-9]\d{0,5})[.)]$/u)?.[1];
function sameLabels(a,b,step){
  const [x,y]=[nodeText(a),nodeText(b)];
  const [u,v]=[numeral(x),numeral(y)];
  return u&&v?Number(v)===Number(u)+step:/^[•◦▪‣–-]$/u.test(x)&&x===y;
}
function alignedItem(a){
  function content(n,page){
    return n.page===page&&!n.objects.length&&n.items.length>0&&n.items.every(x=>x.items?content(x,page):
      !x.artifact&&!x.children?.length&&x.page===page&&x.events?.length&&x.events.every(e=>e.kind==='text'&&!e.clipped));
  }
  if(!a||a[0]?.role!=='/Lbl'||a[1]?.role!=='/LBody'||!leaf(a[0])||!content(a[1],a[0].page))return false;
  const [x,y]=a.map(first);
  return x&&y&&y[0]>=x[2]&&Math.abs(x[1]-y[1])<.45*h(x);
}
function sameItem(a,b,step){
  if(!alignedItem(a)||!alignedItem(b))return false;
  const [x,y]=[first(a[0]),first(a[1])],[u,v]=[first(b[0]),first(b[1])];
  return sameLabels(a[0],b[0],step)&&align(x,u)&&align(y,v);
}
function tocLine(n){
  if(!leaf(n))return;
  const ev=n.marks.flatMap(m=>m.events);
  if(ev.length!==2||!/^\d{1,5}$/u.test(ev[1].text.trim())||
    !ev[0].text.trim()||ev[1].box[0]-ev[0].box[2]<.7*h(ev[0].box)||
    Math.abs(ev[0].box[1]-ev[1].box[1])>.35*h(ev[0].box))return;
  return ev.map(e=>e.box);
}
function sameToc(a,b){
  const x=tocLine(a),y=tocLine(b);
  return x&&y&&align(x[0],y[0])&&Math.abs(x[1][2]-y[1][2])<.65*Math.min(h(x[1]),h(y[1]));
}
const row=n=>n?.role==='/TR'&&n.items.length===n.children.length&&n.children.length>=2&&
  n.children.every(x=>['/TH','/TD'].includes(x.role)&&x.page===n.page&&x.box);
function sameRow(d,a,b){
  return row(a)&&row(b)&&a.page===b.page&&a.children.length===b.children.length&&
    a.children.every((x,i)=>align(x.box,b.children[i].box))&&[a,b].every(n=>n.children.every(x=>
      !d.c.attributes(x).some(z=>['/RowSpan','/ColSpan'].some(k=>z[k]!==undefined&&d.c.get(z[k])!==1))));
}

const actionsFor={'09-004':new Set(['/TR','/THead']),'09-005':new Set(['/LI']),'09-006':new Set(['/TOCI'])};
const name={'/LI':'Listenpunkt','/TOCI':'Eintrag','/TR':'Tabellenzeile','/THead':'Tabellenkopf'};
function candidates(d,condition){
  if(!actionsFor[condition]||!ordinaryTags(d))return [];
  const {c}=d,out=[];
  function offer(n,area,edit,targets=[n.ref]){
    const box=n.page&&pageBox(c.pages[n.page-1],area);
    if(!box)return;
    const type=name[edit.role??n.role];
    out.push({condition,object:n.ref,page:n.page,box,targets,anchor:'note-nesting:'+n.ref,kind:'clear',ask:null,
      title:'Gehört die markierte Stelle zu diesem '+(type==='Tabellenzeile'?'Tabellenbereich':type)+'?',
      before:'Die Stelle hat nicht die passende Kennzeichnung innerhalb ihrer Gruppe.',
      after:'Die Kennzeichnung und die zugehörige Gruppe stimmen überein.',
      change:'Der sichtbare Inhalt bleibt unverändert. Nur der Platz in der Lesestruktur wird korrigiert.',
      certainty:'Die markierte Stelle und ihre Nachbarn passen eindeutig zusammen.',
      edit:{op:'note-nesting',object:n.ref,...edit}});
  }
  for(const n of c.nodes){
    const p=n.parent;
    if(!n.page||!n.box||!p||!n.ref||!isolated(d,n))continue;
    const i=p.children.indexOf(n), before=p.children[i-1], after=p.children[i+1];
    if(condition==='09-005'&&n.role==='/LBody'&&before?.role==='/Lbl'&&p.role==='/L'&&
       before.page===n.page&&isolated(d,before)&&shape(d,p)&&leaf(before)&&
       !Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/LI')){
      const these=[before,n], previous=p.children[i-2];
      const left=pair(previous)??(previous?.role==='/LBody'?[p.children[i-3],previous]:null);
      const right=pair(after)??(after?.role==='/Lbl'?[after,p.children[i+2]]:null);
      const adjacent=[[left,-1],[right,1]].filter(([parts])=>parts?.every(x=>x?.page===n.page));
      if(alignedItem(these)&&(p.children.length===2||adjacent.length&&adjacent.every(([parts,dir])=>sameItem(these,parts,dir))))
        offer(n,union(before.box,n.box),{mode:'wrap',role:'/LI',row:p.ref,kids:[before.ref,n.ref]},[n.ref,before.ref,p.ref]);
      continue;
    }
    if(condition==='09-006'&&n.role==='/P'&&p.role==='/TOC'&&shape(d,p)&&
       !Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/TOCI')){
      const siblings=[before,after].filter(x=>x?.role==='/TOCI'&&x.page===n.page);
      if(siblings.length&&siblings.every(x=>sameToc(n,x)))
        offer(n,n.box,{mode:'rename',role:'/TOCI'},[n.ref,p.ref]);
      continue;
    }
    if(!actionsFor[condition].has(n.role)||!blocks.has(p.role)||!shape(d,p))continue;
    const matched=[];
    for(const [near,dir] of [[before,-1],[after,1]]){
      if(!near||near.page!==n.page||!shape(d,near))continue;
      const edge=xs=>xs[dir===-1?xs.length-1:0];
      let dest=near, model;
      if(n.role==='/LI'&&near.role==='/L'&&near.children.length&&near.children.every(x=>pair(x))){
        model=edge(near.children);
        if(!pair(n)||!sameItem(pair(n),pair(model),dir))continue;
      }else if(n.role==='/TOCI'&&near.role==='/TOC'&&near.children.length&&near.children.every(x=>x.role==='/TOCI')){
        model=edge(near.children);
        if(!sameToc(n,model))continue;
      }else if(n.role==='/TR'&&near.role==='/Table'){
        if(near.children.length&&near.children.every(row))model=edge(near.children);
        else{
          const groups=near.children.filter(x=>x.role==='/TBody');
          dest=edge(near.children);
          if(groups.length!==1||dest!==groups[0]||!shape(d,dest)||!dest.children.length||!dest.children.every(row))continue;
          model=edge(dest.children);
        }
        if(!sameRow(d,n,model))continue;
      }else if(n.role==='/THead'&&dir===1&&near.role==='/Table'&&near.children.length&&
        near.children.every(x=>['/TBody','/TFoot'].includes(x.role))&&near.children[0].role==='/TBody'&&shape(d,n)&&
        n.children.length&&n.children.every(row)){
        model=near.children[0].children[0];
        if(!n.children.every(x=>sameRow(d,x,model)))continue;
      }else continue;
      if(!model||model.page!==n.page||!(dir===-1?follows(model.box,n.box):follows(n.box,model.box)))continue;
      matched.push({mode:'move',row:p.ref,dest:dest.ref,atStart:dir===1});
    }
    if(matched.length===1)offer(n,n.box,matched[0]);
    else if(matched.length>1)out.push({blocked:true,object:n.ref,page:n.page,box:pageBox(c.pages[n.page-1],n.box),
      reason:'Ordnen Sie das Element im Ausgangsprogramm der richtigen Nachbargruppe zu und exportieren Sie neu.'});
  }
  return out;
}

export function nestingActions(d,condition){return candidates(d,condition).filter(a=>a.edit);}
export function nestingAction(d,f){
  const hits=candidates(d,f.condition).filter(a=>(!f.page||a.page===f.page)&&(!f.place.object||
    a.object===f.place.object||a.targets?.includes(f.place.object))&&(!f.place.box||over(f.place.box,a.box)));
  if(hits.length===1)return hits[0];
  return hits.length>1?{blocked:true,reason:'Grenzen Sie im Ausgangsprogramm genau eine Stelle in der Liste, im Inhaltsverzeichnis oder in der Tabelle ab.'}:null;
}
export function writeNesting(d,e,at,allocate){
  const obj=at(e.object), n=d.c.nodes.find(x=>x.ref===e.object);
  if(e.mode==='rename'){
    obj['/S']=roleFor(d,n,e.role);
    return;
  }
  const from=at(e.row), source=slots(d,from['/K']).slice();
  if(e.mode==='wrap'){
    const i=source.indexOf(e.kids[0]);
    if(i<0||!e.kids.every((x,j)=>source[i+j]===x&&at(x)['/P']===e.row))fail('Die Teile des Listenpunkts stehen nicht mehr nebeneinander.');
    const id=allocate({'/Type':'/StructElem','/S':roleFor(d,null,e.role),'/P':e.row,'/K':e.kids});
    for(const x of e.kids)at(x)['/P']=id;
    source.splice(i,e.kids.length,id);
  }else if(e.mode==='move'){
    const i=source.indexOf(e.object),dest=at(e.dest), into=slots(d,dest['/K']).slice();
    if(i<0||into.includes(e.object)||obj['/P']!==e.row)fail('Die Stelle hat nicht mehr die gezeigten Nachbarn.');
    source.splice(i,1);into.splice(e.atStart?0:into.length,0,e.object);
    obj['/P']=e.dest;dest['/K']=into;
  }else fail('Unbekannte Änderung der Gruppierung.');
  from['/K']=source;
}
